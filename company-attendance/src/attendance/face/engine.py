"""Face detection + embedding.

The only module that knows about a specific model/library. Everything above
this (API, attendance rules, UI) talks to the `FaceEngine` protocol, so a GPU
or OpenVINO implementation can be dropped in later without touching them.

Models: YuNet (detection, ~230 KB) + SFace (recognition, 128-d embeddings).
Both ship inside opencv-contrib-python; no CUDA, no PyTorch. This matters on a
dual-core AMD E1.
"""

from __future__ import annotations

import hashlib
from dataclasses import dataclass
from pathlib import Path
from typing import Protocol, runtime_checkable

import cv2
import numpy as np


@dataclass(slots=True)
class DetectedFace:
    box: np.ndarray  # 15 floats: x, y, w, h, 5 landmarks, score
    score: float

    @property
    def area(self) -> float:
        return float(self.box[2] * self.box[3])


@runtime_checkable
class FaceEngine(Protocol):
    model_version: str

    def detect(self, image_bgr: np.ndarray) -> list[DetectedFace]: ...

    def embed(self, image_bgr: np.ndarray, face: DetectedFace) -> np.ndarray: ...


def cosine(a: np.ndarray, b: np.ndarray) -> float:
    a = np.asarray(a, dtype=np.float32).ravel()
    b = np.asarray(b, dtype=np.float32).ravel()
    na, nb = np.linalg.norm(a), np.linalg.norm(b)
    if na == 0 or nb == 0:
        return 0.0
    return float(np.dot(a, b) / (na * nb))


def _sha12(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()[:12]


class OpenCVFaceEngine:
    def __init__(self, detector_path: Path, recognizer_path: Path) -> None:
        detector_path, recognizer_path = Path(detector_path), Path(recognizer_path)
        for p in (detector_path, recognizer_path):
            if not p.is_file():
                raise FileNotFoundError(
                    f"Missing model: {p}\nRun ./scripts/download_models.sh"
                )
        self._detector = cv2.FaceDetectorYN.create(str(detector_path), "", (320, 320), 0.6, 0.3, 5000)
        self._recognizer = cv2.FaceRecognizerSF.create(str(recognizer_path), "")
        self._input_size: tuple[int, int] | None = None

        # Hash both models so templates recorded with a different model are
        # never silently compared against new embeddings.
        self.model_version = f"yunet2023mar+sface2021dec:{_sha12(recognizer_path)}"

    def detect(self, image_bgr: np.ndarray) -> list[DetectedFace]:
        if image_bgr is None or image_bgr.size == 0:
            return []
        h, w = image_bgr.shape[:2]
        if self._input_size != (w, h):
            self._detector.setInputSize((w, h))
            self._input_size = (w, h)
        _, faces = self._detector.detect(image_bgr)
        if faces is None:
            return []
        out: list[DetectedFace] = []
        for row in faces:
            box = np.asarray(row, dtype=np.float32)
            out.append(DetectedFace(box=box, score=float(box[-1])))
        return out

    def embed(self, image_bgr: np.ndarray, face: DetectedFace) -> np.ndarray:
        row = face.box.reshape(1, -1).astype(np.float32)
        aligned = self._recognizer.alignCrop(image_bgr, row)
        feat = self._recognizer.feature(aligned)
        vec = np.asarray(feat, dtype=np.float32).ravel()
        norm = np.linalg.norm(vec)
        return vec / norm if norm else vec


def to_bytes(vec: np.ndarray) -> bytes:
    return np.asarray(vec, dtype=np.float32).tobytes()


def from_bytes(blob: bytes) -> np.ndarray:
    return np.frombuffer(blob, dtype=np.float32)
