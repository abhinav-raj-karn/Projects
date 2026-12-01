"""Configuration loading.

Single source of truth for anything machine-specific: paths, camera, DB URL,
face thresholds, shift rules. Read from config.toml, overridable by
ATTENDANCE_* environment variables so deployment never needs a code change.
"""

from __future__ import annotations

import os
import tomllib
from dataclasses import dataclass, field
from pathlib import Path

HOME = Path(__file__).resolve().parents[2]


def _bool(value: str) -> bool:
    return value.strip().lower() in {"1", "true", "yes", "on"}


@dataclass(slots=True)
class Settings:
    home: Path = HOME
    device_id: str = "entrance-01"
    timezone: str = "Asia/Kolkata"

    host: str = "127.0.0.1"
    port: int = 8000
    server_url: str = ""

    db_url: str = ""
    models_dir: Path = HOME / "models"
    data_dir: Path = HOME / "data"
    snapshots_dir: Path = HOME / "data" / "snapshots"

    camera_device: str = ""
    camera_width: int = 640
    camera_height: int = 480

    detector_model: str = "models/face_detection_yunet_2023mar.onnx"
    recognizer_model: str = "models/face_recognition_sface_2021dec.onnx"
    face_threshold: float = 0.363
    face_margin: float = 0.05
    min_face_px: int = 100
    min_sharpness: float = 60.0
    min_luma: float = 40.0
    max_luma: float = 225.0

    punch_cooldown_seconds: int = 60
    shift_start: str = "09:00"
    shift_end: str = "18:00"
    grace_minutes: int = 10
    full_day_hours: float = 8.0
    half_day_hours: float = 4.0
    workdays: tuple[int, ...] = (0, 1, 2, 3, 4)

    save_snapshots: bool = True
    snapshot_retention_days: int = 90

    admin_token: str = "change-me"

    extra: dict = field(default_factory=dict)

    def path(self, value: str | Path) -> Path:
        """Resolve a config path relative to the project home."""
        p = Path(value)
        return p if p.is_absolute() else (self.home / p)


def load_settings(config_path: Path | str | None = None) -> Settings:
    home = Path(os.environ.get("ATTENDANCE_HOME", HOME)).resolve()
    path = Path(config_path) if config_path else home / "config.toml"

    raw: dict = {}
    if path.is_file():
        with path.open("rb") as fh:
            raw = tomllib.load(fh)

    def section(name: str) -> dict:
        value = raw.get(name, {})
        return value if isinstance(value, dict) else {}

    server, database = section("server"), section("database")
    camera, face = section("camera"), section("face")
    att, privacy, admin = (
        section("attendance"),
        section("privacy"),
        section("admin"),
    )

    s = Settings(home=home)

    s.device_id = raw.get("device_id", s.device_id)
    s.timezone = raw.get("timezone", s.timezone)

    s.host = server.get("host", s.host)
    s.port = int(server.get("port", s.port))
    s.server_url = server.get("url", s.server_url)

    s.db_url = database.get("url", f"sqlite:///{home / 'data' / 'attendance.db'}")
    s.models_dir = Path(face.get("models_dir", s.models_dir))

    s.camera_device = camera.get("device", s.camera_device)
    s.camera_width = int(camera.get("width", s.camera_width))
    s.camera_height = int(camera.get("height", s.camera_height))

    s.face_threshold = float(face.get("threshold", s.face_threshold))
    s.face_margin = float(face.get("margin", s.face_margin))
    s.min_face_px = int(face.get("min_face_px", s.min_face_px))
    s.min_sharpness = float(face.get("min_sharpness", s.min_sharpness))
    s.min_luma = float(face.get("min_luma", s.min_luma))
    s.max_luma = float(face.get("max_luma", s.max_luma))
    if face.get("detector"):
        s.detector_model = face["detector"]
    if face.get("recognizer"):
        s.recognizer_model = face["recognizer"]

    s.punch_cooldown_seconds = int(att.get("punch_cooldown_seconds", s.punch_cooldown_seconds))
    s.shift_start = att.get("shift_start", s.shift_start)
    s.shift_end = att.get("shift_end", s.shift_end)
    s.grace_minutes = int(att.get("grace_minutes", s.grace_minutes))
    s.full_day_hours = float(att.get("full_day_hours", s.full_day_hours))
    s.half_day_hours = float(att.get("half_day_hours", s.half_day_hours))
    s.workdays = tuple(int(d) for d in att.get("workdays", s.workdays))

    s.save_snapshots = bool(privacy.get("save_snapshots", s.save_snapshots))
    s.snapshot_retention_days = int(
        privacy.get("snapshot_retention_days", s.snapshot_retention_days)
    )
    s.admin_token = admin.get("token", s.admin_token)

    # Environment overrides (useful in systemd units and CI)
    s.device_id = os.environ.get("ATTENDANCE_DEVICE_ID", s.device_id)
    s.db_url = os.environ.get("ATTENDANCE_DB_URL", s.db_url)
    s.admin_token = os.environ.get("ATTENDANCE_ADMIN_TOKEN", s.admin_token)
    s.port = int(os.environ.get("ATTENDANCE_PORT", s.port))
    s.host = os.environ.get("ATTENDANCE_HOST", s.host)
    if "ATTENDANCE_SAVE_SNAPSHOTS" in os.environ:
        s.save_snapshots = _bool(os.environ["ATTENDANCE_SAVE_SNAPSHOTS"])

    s.data_dir = s.path(os.environ.get("ATTENDANCE_DATA_DIR", s.data_dir))
    s.snapshots_dir = s.data_dir / "snapshots"
    s.models_dir = s.path(s.models_dir)

    s.data_dir.mkdir(parents=True, exist_ok=True)
    return s
