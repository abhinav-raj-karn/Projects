from __future__ import annotations

from datetime import date, datetime, timedelta

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from attendance.db import Base
from attendance.models import AttendanceDay, FaceTemplate, PunchEvent
from attendance.services.attendance import derive_day, local, month_rows, record_punch
from attendance.services.enrollment import clear_templates, create_employee
from attendance.settings import Settings


@pytest.fixture()
def settings(tmp_path):
    return Settings(
        home=tmp_path,
        db_url=f"sqlite:///{tmp_path / 'rules.db'}",
        timezone="Asia/Kolkata",
        shift_start="09:00",
        shift_end="18:00",
        grace_minutes=10,
        full_day_hours=8.0,
        half_day_hours=4.0,
        workdays=(0, 1, 2, 3, 4),
        punch_cooldown_seconds=60,
        admin_token="test",
        save_snapshots=False,
    )


@pytest.fixture()
def session(settings):
    engine = create_engine(settings.db_url, connect_args={"check_same_thread": False})
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine, expire_on_commit=False)
    with factory() as s:
        yield s


def _punch(session, emp, utc_dt, direction):
    event = PunchEvent(employee_id=emp.id, ts=utc_dt, direction=direction, device_id="test")
    session.add(event)
    session.flush()
    return event


def test_full_day_is_present_and_not_late(settings, session):
    emp = create_employee(session, code="E001", name="Asha", joined_on=date(2026, 1, 1))
    # 09:05 -> 18:05 IST == 03:35 -> 12:35 UTC
    _punch(session, emp, datetime(2026, 3, 2, 3, 35), "IN")
    _punch(session, emp, datetime(2026, 3, 2, 12, 35), "OUT")

    day = derive_day(session, settings, emp, date(2026, 3, 2))

    assert day.status == "present"
    assert day.worked_minutes == 540
    assert day.late_minutes == 0
    assert local(settings, day.first_in).strftime("%H:%M") == "09:05"


def test_late_arrival_is_counted(settings, session):
    emp = create_employee(session, code="E002", name="Ravi", joined_on=date(2026, 1, 1))
    _punch(session, emp, datetime(2026, 3, 2, 4, 10), "IN")  # 09:40 IST
    _punch(session, emp, datetime(2026, 3, 2, 12, 35), "OUT")

    day = derive_day(session, settings, emp, date(2026, 3, 2))

    assert day.late_minutes == 30  # 09:40 vs 09:10 grace


def test_half_day(settings, session):
    emp = create_employee(session, code="E003", name="Meera", joined_on=date(2026, 1, 1))
    _punch(session, emp, datetime(2026, 3, 2, 4, 30), "IN")   # 10:00 IST
    _punch(session, emp, datetime(2026, 3, 2, 9, 0), "OUT")   # 14:30 IST

    day = derive_day(session, settings, emp, date(2026, 3, 2))
    assert day.status == "half_day"
    assert day.worked_minutes == 270


def test_missing_checkout_is_incomplete(settings, session):
    emp = create_employee(session, code="E004", name="Kiran", joined_on=date(2026, 1, 1))
    _punch(session, emp, datetime(2026, 3, 2, 3, 35), "IN")

    day = derive_day(session, settings, emp, date(2026, 3, 2))
    assert day.status == "incomplete"
    assert day.last_out is None


def test_absence_on_workday_and_off_on_weekend(settings, session):
    emp = create_employee(session, code="E005", name="Sana", joined_on=date(2026, 1, 1))

    monday = derive_day(session, settings, emp, date(2026, 3, 2))
    saturday = derive_day(session, settings, emp, date(2026, 3, 7))

    assert monday.status == "absent"
    assert saturday.status == "off"


def test_record_punch_alternates_and_respects_cooldown(settings, session):
    emp = create_employee(session, code="E006", name="Dev", joined_on=date(2026, 1, 1))

    first, outcome = record_punch(session, settings, emp, source="pin")
    assert outcome == "ok" and first.direction == "IN"

    # Immediately again -> cooldown, returns the previous event
    again, outcome = record_punch(session, settings, emp, source="pin")
    assert outcome == "cooldown" and again.id == first.id

    # Pretend the cooldown elapsed (but stay inside the same local day)
    first.ts = first.ts - timedelta(seconds=120)
    second, outcome = record_punch(session, settings, emp, source="pin")
    assert outcome == "ok" and second.direction == "OUT"


def test_month_rows_and_report_shape(settings, session):
    emp = create_employee(session, code="E007", name="Ira", joined_on=date(2026, 1, 1))
    _punch(session, emp, datetime(2026, 3, 2, 3, 35), "IN")
    _punch(session, emp, datetime(2026, 3, 2, 12, 35), "OUT")

    rows = month_rows(session, settings, 2026, 3)
    row = next(r for r in rows if r["code"] == "E007" and r["date"] == "2026-03-02")

    assert row["worked_hours"] == 9.0
    assert row["status"] == "present"
    assert row["first_in"] == "09:05"


def test_recompute_is_idempotent(settings, session):
    emp = create_employee(session, code="E008", name="Tara", joined_on=date(2026, 1, 1))
    _punch(session, emp, datetime(2026, 3, 2, 3, 35), "IN")
    _punch(session, emp, datetime(2026, 3, 2, 12, 35), "OUT")

    derive_day(session, settings, emp, date(2026, 3, 2))
    derive_day(session, settings, emp, date(2026, 3, 2))

    count = session.query(AttendanceDay).filter_by(employee_id=emp.id).count()
    assert count == 1


def test_future_days_are_never_marked_absent(settings, session):
    create_employee(session, code="E009", name="Nisha", joined_on=date(2020, 1, 1))

    # A month entirely in the future must produce nothing at all.
    assert month_rows(session, settings, 2030, 1) == []


def test_days_before_joining_are_not_absent(settings, session):
    create_employee(session, code="E010", name="Omar", joined_on=date(2026, 3, 10))

    rows = [r for r in month_rows(session, settings, 2026, 3) if r["code"] == "E010"]

    assert min(r["date"] for r in rows) == "2026-03-10"
    assert all(r["date"] >= "2026-03-10" for r in rows)


def test_clear_templates_wipes_only_that_employee(settings, session):
    keep = create_employee(session, code="E011", name="Keep", joined_on=date(2020, 1, 1))
    reset = create_employee(session, code="E012", name="Reset", joined_on=date(2020, 1, 1))
    for emp, count in ((keep, 1), (reset, 3)):
        session.add_all(
            FaceTemplate(
                employee_id=emp.id,
                embedding=b"\x00" * 512,
                dims=128,
                model_version="m1",
                quality=100.0,
            )
            for _ in range(count)
        )
    session.commit()

    assert clear_templates(session, reset) == 3
    session.commit()

    remaining = session.query(FaceTemplate).all()
    assert len(remaining) == 1
    assert remaining[0].employee_id == keep.id
