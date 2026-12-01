"""Attendance rules.

Raw punches are facts; days are opinions. Everything here can be recomputed
for any past date once the client changes their mind about grace periods.
"""

from __future__ import annotations

import csv
import io
from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from ..models import AttendanceDay, Correction, Employee, PunchEvent, utcnow
from ..settings import Settings

RULE_VERSION = "v1"


def tz_for(settings: Settings) -> ZoneInfo:
    return ZoneInfo(settings.timezone)


def local(settings: Settings, dt_utc: datetime | None) -> datetime | None:
    if dt_utc is None:
        return None
    return dt_utc.replace(tzinfo=timezone.utc).astimezone(tz_for(settings))


def to_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt
    return dt.astimezone(timezone.utc).replace(tzinfo=None)


def day_bounds_utc(settings: Settings, work_date: date) -> tuple[datetime, datetime]:
    tz = tz_for(settings)
    start = datetime.combine(work_date, time(0, 0), tzinfo=tz)
    return to_utc(start), to_utc(start + timedelta(days=1))  # type: ignore[return-value]


def today_local(settings: Settings) -> date:
    return datetime.now(tz_for(settings)).date()


def punches_for_day(session: Session, employee_id: int, settings: Settings, work_date: date) -> list[PunchEvent]:
    start, end = day_bounds_utc(settings, work_date)
    return list(
        session.scalars(
            select(PunchEvent)
            .where(
                PunchEvent.employee_id == employee_id,
                PunchEvent.ts >= start,
                PunchEvent.ts < end,
            )
            .order_by(PunchEvent.ts)
        )
    )


def record_punch(
    session: Session,
    settings: Settings,
    employee: Employee,
    *,
    source: str,
    score: float | None = None,
    second_best: float | None = None,
    snapshot_path: str | None = None,
    note: str | None = None,
) -> tuple[PunchEvent, str]:
    """Insert a punch, alternating IN/OUT.

    Returns (event, "ok" | "cooldown"). A cooldown returns the *previous*
    event so the UI can still show "already checked in at 09:02".
    """
    now = utcnow()
    work_date = local(settings, now).date()  # type: ignore[union-attr]
    today = punches_for_day(session, employee.id, settings, work_date)

    if today:
        last = today[-1]
        if (now - last.ts).total_seconds() < settings.punch_cooldown_seconds:
            return last, "cooldown"

    direction = "IN" if len(today) % 2 == 0 else "OUT"
    event = PunchEvent(
        employee_id=employee.id,
        ts=now,
        direction=direction,
        score=score,
        second_best=second_best,
        device_id=settings.device_id,
        snapshot_path=snapshot_path,
        source=source,
        note=note,
    )
    session.add(event)
    session.flush()
    return event, "ok"


def _shift_minutes(settings: Settings, hhmm: str) -> int:
    h, m = hhmm.split(":")
    return int(h) * 60 + int(m)


def derive_day(session: Session, settings: Settings, employee: Employee, work_date: date) -> AttendanceDay:
    """Recompute one employee-day from raw punches."""
    existing = session.scalar(
        select(AttendanceDay).where(
            AttendanceDay.employee_id == employee.id,
            AttendanceDay.work_date == work_date,
        )
    )
    # A human correction outranks the rules engine.
    corrected = session.scalar(
        select(Correction).where(
            Correction.employee_id == employee.id,
            Correction.work_date == work_date,
        )
    )

    punches = punches_for_day(session, employee.id, settings, work_date)
    pending_in: datetime | None = None
    worked = 0
    first_in: datetime | None = None
    last_out: datetime | None = None

    for p in punches:
        if p.direction == "IN" and pending_in is None:
            pending_in = p.ts
            first_in = first_in or p.ts
        elif p.direction == "OUT" and pending_in is not None:
            worked += int((p.ts - pending_in).total_seconds() // 60)
            pending_in = None
            last_out = p.ts

    is_workday = work_date.weekday() in settings.workdays
    late = 0
    if first_in is not None:
        in_local = local(settings, first_in)
        shift = _shift_minutes(settings, settings.shift_start) + settings.grace_minutes
        late = max(0, (in_local.hour * 60 + in_local.minute) - shift)  # type: ignore[union-attr]

    if not punches:
        status = "absent" if is_workday else "off"
    elif pending_in is not None:
        status = "incomplete"
    elif worked >= int(settings.full_day_hours * 60):
        status = "present"
    elif worked >= int(settings.half_day_hours * 60):
        status = "half_day"
    else:
        status = "short"

    if corrected:
        # Keep human values, keep the computed audit trail in `corrections`.
        return existing or AttendanceDay(
            employee_id=employee.id,
            work_date=work_date,
            status=status,
            worked_minutes=worked,
        )

    day = existing or AttendanceDay(employee_id=employee.id, work_date=work_date)
    day.first_in = first_in
    day.last_out = last_out
    day.worked_minutes = worked
    day.late_minutes = late
    day.status = status
    day.rule_version = RULE_VERSION
    day.computed_at = utcnow()
    session.add(day)
    session.flush()
    return day


def derive_range(
    session: Session,
    settings: Settings,
    start: date,
    end: date,
    employees: list[Employee] | None = None,
) -> int:
    if employees is None:
        employees = list(session.scalars(select(Employee).where(Employee.active.is_(True))))
    # Never invent the future: deriving a whole month must not mark the rest of
    # it absent. Nor should anyone be absent before their joining date.
    end = min(end, today_local(settings))
    if start > end:
        return 0

    count = 0
    current = start
    while current <= end:
        for emp in employees:
            if emp.joined_on and current < emp.joined_on:
                continue
            derive_day(session, settings, emp, current)
            count += 1
        current += timedelta(days=1)
    session.commit()
    return count


def month_rows(session: Session, settings: Settings, year: int, month: int) -> list[dict]:
    start = date(year, month, 1)
    end = (date(year + (month == 12), month % 12 + 1, 1)) - timedelta(days=1)
    today = today_local(settings)
    derive_range(session, settings, start, min(end, today))

    rows = session.execute(
        select(AttendanceDay, Employee)
        .join(Employee, Employee.id == AttendanceDay.employee_id)
        .where(
            AttendanceDay.work_date >= start,
            AttendanceDay.work_date <= min(end, today),  # hide future days
        )
        .order_by(Employee.name, AttendanceDay.work_date)
    ).all()

    out = []
    for day, emp in rows:
        out.append(
            {
                "code": emp.code,
                "name": emp.name,
                "date": day.work_date.isoformat(),
                "first_in": local(settings, day.first_in).strftime("%H:%M") if day.first_in else "",
                "last_out": local(settings, day.last_out).strftime("%H:%M") if day.last_out else "",
                "worked_hours": round(day.worked_minutes / 60, 2),
                "late_minutes": day.late_minutes,
                "status": day.status,
            }
        )
    return out


def rows_to_csv(rows: list[dict]) -> str:
    buf = io.StringIO()
    if not rows:
        return ""
    writer = csv.DictWriter(buf, fieldnames=list(rows[0].keys()))
    writer.writeheader()
    writer.writerows(rows)
    return buf.getvalue()


def employees_with_template_counts(session: Session) -> list[tuple[Employee, int]]:
    emps = list(
        session.scalars(
            select(Employee).options(selectinload(Employee.templates)).order_by(Employee.name)
        )
    )
    return [(e, len(e.templates)) for e in emps]
