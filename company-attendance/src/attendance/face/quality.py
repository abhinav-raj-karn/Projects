"""Capture-quality gates.

These run BEFORE recognition. Rejecting a bad frame and retrying is far
cheaper (and more accurate) than handing a blurry face to the matcher.
Tuned for a 640x480 cooperative capture at a doorway.
"""

from __future__ import annotations

from dataclasses import dataclass

import cv2
import numpy as np


@dataclass(slots=True)
class QualityResult:
    ok: bool
    reason: str = ""
    sharpness: float = 0.0
    luma: float = 0.0
    face_px: int = 0


def check_face_quality(
    image_bgr: np.ndarray,
    face_row: np.ndarray,
    *,
    min_face_px: int = 100,
    min_sharpness: float = 60.0,
    min_luma: float = 40.0,
    max_luma: float = 225.0,
) -> QualityResult:
    h, w = image_bgr.shape[:2]
    x, y, fw, fh = (float(v) for v in face_row[:4])
    face_px = int(min(fw, fh))

    gray = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2GRAY)
    sharpness = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    luma = float(gray.mean())

    res = QualityResult(True, "", sharpness, luma, face_px)

    if face_px < min_face_px:
        return QualityResult(False, "Move closer to the camera", sharpness, luma, face_px)

    # Face should be roughly centred — corners mean they are walking past.
    cx, cy = x + fw / 2, y + fh / 2
    if abs(cx - w / 2) > w * 0.32 or abs(cy - h / 2) > h * 0.32:
        return QualityResult(False, "Look straight at the camera", sharpness, luma, face_px)

    # Lighting before sharpness: a near-black frame has a low Laplacian too,
    # and "too dark" is the message that actually helps the person.
    if luma < min_luma:
        return QualityResult(False, "Too dark — face the light", sharpness, luma, face_px)

    if luma > max_luma:
        return QualityResult(False, "Too bright — step out of the glare", sharpness, luma, face_px)

    if sharpness < min_sharpness:
        return QualityResult(False, "Hold still — photo was blurry", sharpness, luma, face_px)

    return res
