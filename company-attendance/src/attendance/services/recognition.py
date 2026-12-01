"""Identification: image bytes -> employee (or a reason we could not)."""

from __future__ import annotations

from dataclasses import asdict, dataclass, field

import cv2
import numpy as np
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..face.engine import FaceEngine, from_bytes
from ..face.quality import check_face_quality
from ..models import Employee, FaceTemplate
from ..settings import Settings


@dataclass(slots=True)
class MatchResult:
    status: str  # ok | retry | unknown | not_enrolled
    message: str
    employee: Employee | None = None
    score: float = 0.0
    second_best: float = 0.0
    details: dict = field(default_factory=dict)


def decode_image(data: bytes) -> np.ndarray | None:
    arr = np.frombuffer(data, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None or img.size == 0:
        return None
    return img


def largest_face(faces):  # noqa: ANN001, ANN201
    return max(faces, key=lambda f: f.area)


def rank_templates(
    session: Session, model_version: str, probe: np.ndarray
) -> list[tuple[float, Employee]]:
    """Score one probe vector against every active template for this model.

    Shared by `identify` and the `check` diagnostic so both always agree on
    which templates are eligible and how the ranking is done.
    """
    rows = session.execute(
        select(FaceTemplate.embedding, Employee)
        .join(Employee, Employee.id == FaceTemplate.employee_id)
        .where(
            FaceTemplate.model_version == model_version,
            Employee.active.is_(True),
        )
    ).all()
    scored = [
        (float(np.dot(probe, from_bytes(blob))), employee) for blob, employee in rows
    ]
    scored.sort(key=lambda t: t[0], reverse=True)
    return scored


def identify(session: Session, engine: FaceEngine, image_bgr: np.ndarray, settings: Settings) -> MatchResult:
    faces = engine.detect(image_bgr)
    if not faces:
        return MatchResult("retry", "No face detected — look at the camera")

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
        return MatchResult("retry", quality.reason, details={"quality": asdict(quality)})

    # Never compare embeddings produced by different model bytes.
    probe = engine.embed(image_bgr, face)
    scored = rank_templates(session, engine.model_version, probe)
    if not scored:
        return MatchResult("not_enrolled", "No enrolled employees — ask an admin")

    best_score, best_emp = scored[0]
    # "Runner-up" means the best score belonging to a DIFFERENT employee.
    # Multiple photos of one person are expected to be similar; comparing
    # against them would reject the very person who enrolled several shots.
    second = max(
        (score for score, emp in scored if emp.id != best_emp.id), default=0.0
    )

    details = {
        "face_px": quality.face_px,
        "sharpness": round(quality.sharpness, 1),
        "luma": round(quality.luma, 1),
    }

    # Two conditions, both required: an absolute floor, and a clear winner.
    # Without the margin, lookalike colleagues silently swap identities.
    if best_score < settings.face_threshold:
        return MatchResult(
            "unknown",
            "Not recognised — use your code and PIN",
            score=best_score,
            second_best=second,
            details=details,
        )
    if second and (best_score - second) < settings.face_margin:
        return MatchResult(
            "unknown",
            "Not sure which person this is — use your code and PIN",
            score=best_score,
            second_best=second,
            details=details,
        )

    return MatchResult(
        "ok",
        "Recognised",
        employee=best_emp,
        score=best_score,
        second_best=second,
        details=details,
    )
