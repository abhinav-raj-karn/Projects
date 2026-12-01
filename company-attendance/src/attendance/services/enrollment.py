"""Enrollment: turn photos into stored embeddings.

Enrollment is the single biggest determinant of recognition accuracy. Each
person gets several templates captured under slightly different conditions.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date

import numpy as np
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..face.engine import FaceEngine, to_bytes
from ..face.quality import check_face_quality
from ..models import Employee, FaceTemplate, utcnow
from ..security import hash_pin
from ..settings import Settings
from .recognition import decode_image, largest_face


@dataclass(slots=True)
class EnrollOutcome:
    accepted: int = 0
    rejected: int = 0
    messages: list[str] | None = None

    def __post_init__(self) -> None:
        if self.messages is None:
            self.messages = []


def create_employee(
    session: Session,
    *,
    code: str,
    name: str,
    pin: str | None = None,
    consent: bool = True,
    joined_on: date | None = None,
) -> Employee:
    code = code.strip()
    if not code:
        raise ValueError("Employee code is required")
    if session.scalar(select(Employee).where(Employee.code == code)):
        raise ValueError(f"Employee code already exists: {code}")
    emp = Employee(
        code=code,
        name=name.strip(),
        pin_hash=hash_pin(pin) if pin else None,
        consent_at=utcnow() if consent else None,
        joined_on=joined_on or date.today(),
    )
    session.add(emp)
    session.flush()
    return emp


def enroll_image(
    session: Session,
    engine: FaceEngine,
    settings: Settings,
    employee: Employee,
    image_bgr: np.ndarray,
    *,
    max_templates: int = 5,
) -> tuple[bool, str]:
    faces = engine.detect(image_bgr)
    if not faces:
        return False, "no face found"
    # Enrollment must be unambiguous: one person in frame.
    if len(faces) > 1:
        return False, f"{len(faces)} faces in frame — only the employee should be visible"

    face = largest_face(faces)
    quality = check_face_quality(
        image_bgr,
        face.box,
        min_face_px=settings.min_face_px,
        min_sharpness=settings.min_sharpness,
        min_luma=settings.min_luma,
        max_luma=settings.max_luma,
    )
    if not quality.ok:
        return False, quality.reason

    existing = list(
        session.scalars(
            select(FaceTemplate).where(
                FaceTemplate.employee_id == employee.id,
                FaceTemplate.model_version == engine.model_version,
            )
        )
    )
    if len(existing) >= max_templates:
        # Keep the best-scoring templates; replace the weakest if this is better.
        weakest = min(existing, key=lambda t: t.quality)
        if quality.sharpness <= weakest.quality:
            return False, (
                f"skipped — already have {max_templates} photos and none is worse "
                "than this one (use better light or a closer shot)"
            )
        session.delete(weakest)

    vec = engine.embed(image_bgr, face)
    session.add(
        FaceTemplate(
            employee_id=employee.id,
            embedding=to_bytes(vec),
            dims=int(vec.shape[0]),
            model_version=engine.model_version,
            quality=quality.sharpness,
        )
    )
    session.flush()
    return True, f"accepted (sharpness {quality.sharpness:.0f})"


def clear_templates(session: Session, employee: Employee) -> int:
    """Drop every stored template for one employee (used by `enroll --reset`)."""
    existing = list(
        session.scalars(
            select(FaceTemplate).where(FaceTemplate.employee_id == employee.id)
        )
    )
    for tpl in existing:
        session.delete(tpl)
    session.flush()
    return len(existing)


def enroll_bytes(
    session: Session,
    engine: FaceEngine,
    settings: Settings,
    employee: Employee,
    payloads: list[bytes],
) -> EnrollOutcome:
    outcome = EnrollOutcome()
    for i, payload in enumerate(payloads, 1):
        img = decode_image(payload)
        if img is None:
            outcome.rejected += 1
            outcome.messages.append(f"photo {i}: not a valid image")
            continue
        ok, msg = enroll_image(session, engine, settings, employee, img)
        if ok:
            outcome.accepted += 1
        else:
            outcome.rejected += 1
        outcome.messages.append(f"photo {i}: {msg}")
    return outcome
