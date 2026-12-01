"""Admin endpoints. Everything here requires the X-Admin-Token header."""

from __future__ import annotations

import json
from datetime import date

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile
from fastapi.responses import PlainTextResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import AttendanceDay, Correction, Employee, PunchEvent
from ..schemas import CorrectionIn, EmployeeIn, EmployeeOut
from ..security import hash_pin
from ..services import attendance as svc
from ..services.enrollment import create_employee, enroll_bytes
from ..settings import Settings
from .deps import get_face_engine, get_session, get_settings, require_admin

router = APIRouter(prefix="/api/v1/admin", tags=["admin"], dependencies=[Depends(require_admin)])


def _get_employee(session: Session, employee_id: int) -> Employee:
    emp = session.get(Employee, employee_id)
    if emp is None:
        raise HTTPException(status_code=404, detail="Employee not found")
    return emp


def _out(emp: Employee) -> EmployeeOut:
    return EmployeeOut(
        id=emp.id,
        code=emp.code,
        name=emp.name,
        active=emp.active,
        templates=len(emp.templates),
        consent_at=emp.consent_at,
        joined_on=emp.joined_on,
    )


@router.get("/employees", response_model=list[EmployeeOut])
def list_employees(session: Session = Depends(get_session)) -> list[EmployeeOut]:
    return [_out(e) for e, _ in svc.employees_with_template_counts(session)]


@router.post("/employees", response_model=EmployeeOut, status_code=201)
def add_employee(body: EmployeeIn, session: Session = Depends(get_session)) -> EmployeeOut:
    try:
        emp = create_employee(
            session, code=body.code, name=body.name, pin=body.pin, joined_on=body.joined_on
        )
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return _out(emp)


@router.patch("/employees/{employee_id}", response_model=EmployeeOut)
def update_employee(
    employee_id: int, body: EmployeeIn, session: Session = Depends(get_session)
) -> EmployeeOut:
    emp = _get_employee(session, employee_id)
    emp.name = body.name
    emp.active = body.active
    if body.joined_on:
        emp.joined_on = body.joined_on
    if body.pin:
        emp.pin_hash = hash_pin(body.pin)
    session.flush()
    return _out(emp)


@router.delete("/employees/{employee_id}", status_code=204)
def delete_employee(employee_id: int, session: Session = Depends(get_session)) -> None:
    emp = _get_employee(session, employee_id)
    session.delete(emp)


@router.post("/employees/{employee_id}/enroll")
async def enroll_employee(
    employee_id: int,
    request: Request,
    files: list[UploadFile] = File(...),
    session: Session = Depends(get_session),
    settings: Settings = Depends(get_settings),
) -> dict:
    engine = get_face_engine(request)
    emp = _get_employee(session, employee_id)
    payloads = [await f.read() for f in files]
    outcome = enroll_bytes(session, engine, settings, emp, payloads)
    return {
        "employee_id": emp.id,
        "accepted": outcome.accepted,
        "rejected": outcome.rejected,
        "messages": outcome.messages,
    }


@router.get("/punches")
def list_punches(
    day: date | None = None,
    session: Session = Depends(get_session),
    settings: Settings = Depends(get_settings),
) -> list[dict]:
    work_date = day or svc.today_local(settings)
    start, end = svc.day_bounds_utc(settings, work_date)
    rows = session.execute(
        select(PunchEvent, Employee)
        .join(Employee, Employee.id == PunchEvent.employee_id)
        .where(PunchEvent.ts >= start, PunchEvent.ts < end)
        .order_by(PunchEvent.ts)
    ).all()
    out = []
    for event, emp in rows:
        local = svc.local(settings, event.ts)
        out.append(
            {
                "id": event.id,
                "code": emp.code,
                "name": emp.name,
                "time": local.strftime("%H:%M:%S"),
                "direction": event.direction,
                "source": event.source,
                "score": round(event.score, 3) if event.score else None,
            }
        )
    return out


@router.get("/report")
def report(
    year: int | None = None,
    month: int | None = None,
    session: Session = Depends(get_session),
    settings: Settings = Depends(get_settings),
) -> list[dict]:
    today = svc.today_local(settings)
    return svc.month_rows(session, settings, year or today.year, month or today.month)


@router.get("/report.csv", response_class=PlainTextResponse)
def report_csv(
    year: int | None = None,
    month: int | None = None,
    session: Session = Depends(get_session),
    settings: Settings = Depends(get_settings),
) -> PlainTextResponse:
    today = svc.today_local(settings)
    rows = svc.month_rows(session, settings, year or today.year, month or today.month)
    body = svc.rows_to_csv(rows)
    filename = f"attendance-{year or today.year}-{month or today.month:02d}.csv"
    return PlainTextResponse(
        body,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("/corrections")
def add_correction(
    body: CorrectionIn,
    session: Session = Depends(get_session),
) -> dict:
    emp = _get_employee(session, body.employee_id)
    day = session.scalar(
        select(AttendanceDay).where(
            AttendanceDay.employee_id == body.employee_id,
            AttendanceDay.work_date == body.work_date,
        )
    )
    before = None
    if day:
        before = json.dumps(
            {
                "first_in": day.first_in.isoformat() if day.first_in else None,
                "last_out": day.last_out.isoformat() if day.last_out else None,
                "status": day.status,
            }
        )
    if day is None:
        day = AttendanceDay(employee_id=emp.id, work_date=body.work_date)
        session.add(day)
    if body.first_in is not None:
        day.first_in = svc.to_utc(body.first_in)
    if body.last_out is not None:
        day.last_out = svc.to_utc(body.last_out)
    if body.status:
        day.status = body.status
    session.flush()
    session.add(
        Correction(
            employee_id=emp.id,
            work_date=body.work_date,
            before=before,
            after=json.dumps(
                {
                    "first_in": day.first_in.isoformat() if day.first_in else None,
                    "last_out": day.last_out.isoformat() if day.last_out else None,
                    "status": day.status,
                }
            ),
            reason=body.reason,
        )
    )
    return {"ok": True}


@router.post("/derive")
def derive(
    day: date | None = None,
    session: Session = Depends(get_session),
    settings: Settings = Depends(get_settings),
) -> dict:
    work_date = day or svc.today_local(settings)
    count = svc.derive_range(session, settings, work_date, work_date)
    return {"ok": True, "days": count}
