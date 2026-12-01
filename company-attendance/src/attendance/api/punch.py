"""Kiosk-facing endpoints: punch by face, punch by PIN, health."""

from __future__ import annotations

import time
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..face.engine import FaceEngine
from ..models import Employee, FaceTemplate, PunchEvent
from ..schemas import PinPunch, PunchResult
from ..security import verify_pin
from ..services import attendance as svc
from ..services.recognition import decode_image, identify
from ..settings import Settings
from .deps import get_face_engine, get_session, get_settings

router = APIRouter(prefix="/api/v1", tags=["kiosk"])

_MAX_PIN_FAILURES = 5
_PIN_LOCK_SECONDS = 60


def _local_iso(settings: Settings, dt: datetime | None) -> str | None:
    local = svc.local(settings, dt)
    return local.isoformat(timespec="seconds") if local else None


def _save_snapshot(settings: Settings, image, employee: Employee) -> str | None:
    if not settings.save_snapshots or image is None:
        return None
    import cv2

    day = svc.today_local(settings)
    folder = settings.snapshots_dir / day.isoformat()
    folder.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%H%M%S_%f")
    path = folder / f"{employee.code}_{stamp}.jpg"
    cv2.imwrite(str(path), image, [int(cv2.IMWRITE_JPEG_QUALITY), 85])
    return str(path.relative_to(settings.data_dir.parent))


def _ok_result(settings: Settings, employee: Employee, event: PunchEvent, message: str) -> PunchResult:
    local = svc.local(settings, event.ts)
    label = "IN" if event.direction == "IN" else "OUT"
    return PunchResult(
        status="ok",
        message=f"{message} — {label} at {local.strftime('%H:%M')}",
        employee_id=employee.id,
        code=employee.code,
        name=employee.name,
        direction=event.direction,
        ts=local,
        score=event.score,
    )


@router.get("/health")
def health(
    request: Request,
    session: Session = Depends(get_session),
    settings: Settings = Depends(get_settings),
) -> dict:
    engine = getattr(request.app.state, "face_engine", None)
    employees = session.scalar(select(func.count(Employee.id))) or 0
    templates = session.scalar(select(func.count(FaceTemplate.id))) or 0
    return {
        "ok": engine is not None,
        "device_id": settings.device_id,
        "time": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "timezone": settings.timezone,
        "model_version": getattr(engine, "model_version", None),
        "employees": employees,
        "templates": templates,
        "error": getattr(request.app.state, "face_engine_error", None),
    }


@router.post("/punch", response_model=PunchResult)
async def punch_by_face(
    file: UploadFile = File(...),
    session: Session = Depends(get_session),
    settings: Settings = Depends(get_settings),
    engine: FaceEngine = Depends(get_face_engine),
) -> PunchResult:
    payload = await file.read()
    if not payload:
        raise HTTPException(status_code=400, detail="Empty image")
    image = decode_image(payload)
    if image is None:
        return PunchResult(status="retry", message="Camera frame could not be read — try again")

    match = identify(session, engine, image, settings)
    if match.status != "ok" or match.employee is None:
        return PunchResult(
            status=match.status,
            message=match.message,
            score=round(match.score, 4) if match.score else None,
        )

    event, outcome = svc.record_punch(
        session,
        settings,
        match.employee,
        source="face",
        score=match.score,
        second_best=match.second_best,
        snapshot_path=_save_snapshot(settings, image, match.employee),
    )
    if outcome == "cooldown":
        when = svc.local(settings, event.ts)
        return PunchResult(
            status="cooldown",
            message=f"Already recorded at {when.strftime('%H:%M')} — no need to scan twice",
            employee_id=match.employee.id,
            code=match.employee.code,
            name=match.employee.name,
            direction=event.direction,
            ts=when,
            score=match.score,
        )

    return _ok_result(settings, match.employee, event, f"Hello {match.employee.name}")


@router.post("/punch/pin", response_model=PunchResult)
def punch_by_pin(
    body: PinPunch,
    request: Request,
    session: Session = Depends(get_session),
    settings: Settings = Depends(get_settings),
) -> PunchResult:
    failures: dict = request.app.state.pin_failures
    key = body.code.strip().lower()
    now = time.monotonic()
    locked_until, count = failures.get(key, (0.0, 0))
    if now < locked_until:
        wait = int(locked_until - now) + 1
        return PunchResult(status="retry", message=f"Too many wrong PINs — wait {wait}s")

    employee = session.scalar(select(Employee).where(Employee.code == body.code.strip()))
    if employee is None or not employee.active:
        return PunchResult(status="unknown", message="Unknown employee code")

    if not verify_pin(body.pin, employee.pin_hash):
        count += 1
        failures[key] = (now + _PIN_LOCK_SECONDS, count) if count >= _MAX_PIN_FAILURES else (0.0, count)
        return PunchResult(
            status="unknown",
            message="Wrong PIN" if count < _MAX_PIN_FAILURES else "Too many wrong PINs — wait a minute",
        )

    failures.pop(key, None)
    event, outcome = svc.record_punch(session, settings, employee, source="pin")
    if outcome == "cooldown":
        when = svc.local(settings, event.ts)
        return PunchResult(
            status="cooldown",
            message=f"Already recorded at {when.strftime('%H:%M')}",
            employee_id=employee.id,
            code=employee.code,
            name=employee.name,
            direction=event.direction,
            ts=when,
        )
    return _ok_result(settings, employee, event, f"Hello {employee.name}")
