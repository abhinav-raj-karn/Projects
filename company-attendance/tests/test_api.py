from __future__ import annotations

import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient

from attendance.face.engine import DetectedFace
from attendance.main import create_app
from attendance.settings import Settings

ADMIN = {"X-Admin-Token": "test"}


class StubEngine:
    """Deterministic stand-in for the ONNX models.

    Detection is faked; embedding is whatever vector the test hands it. This
    keeps the API tests fast and lets us test 'unknown person' exactly.
    """

    def __init__(self, vector: np.ndarray, faces: int = 1) -> None:
        self.vector = vector / np.linalg.norm(vector)
        self.faces = faces
        self.model_version = "stub-v1"

    def detect(self, image):
        if self.faces == 0:
            return []
        box = np.array([220, 140, 200, 200, *([0.0] * 10), 0.99], dtype=np.float32)
        return [DetectedFace(box=box, score=0.99)] * self.faces

    def embed(self, image, face):
        return self.vector


def noise_jpeg() -> bytes:
    img = np.random.randint(60, 200, (480, 640, 3), dtype=np.uint8)
    ok, buf = cv2.imencode(".jpg", img, [int(cv2.IMWRITE_JPEG_QUALITY), 92])
    assert ok
    return buf.tobytes()


def dark_jpeg() -> bytes:
    img = np.zeros((480, 640, 3), dtype=np.uint8)
    ok, buf = cv2.imencode(".jpg", img)
    return buf.tobytes()


def build_client(tmp_path, engine: StubEngine, cooldown: int = 0) -> TestClient:
    settings = Settings(
        home=tmp_path,
        db_url=f"sqlite:///{tmp_path / 'api.db'}",
        timezone="Asia/Kolkata",
        punch_cooldown_seconds=cooldown,
        min_face_px=50,
        min_sharpness=10.0,
        min_luma=20.0,
        max_luma=250.0,
        face_threshold=0.363,
        face_margin=0.05,
        admin_token="test",
        save_snapshots=False,
    )
    app = create_app(settings, load_engine=False)
    app.state.face_engine = engine
    return TestClient(app)


@pytest.fixture()
def vector_a() -> np.ndarray:
    v = np.zeros(128, dtype=np.float32)
    v[0] = 1.0
    return v


def test_admin_requires_token(tmp_path, vector_a):
    with build_client(tmp_path, StubEngine(vector_a)) as client:
        assert client.get("/api/v1/admin/employees").status_code == 401
        assert client.get("/api/v1/admin/employees", headers=ADMIN).status_code == 200


def test_full_face_punch_cycle(tmp_path, vector_a):
    with build_client(tmp_path, StubEngine(vector_a)) as client:
        created = client.post(
            "/api/v1/admin/employees",
            headers=ADMIN,
            json={"code": "E001", "name": "Asha", "pin": "1234"},
        )
        assert created.status_code == 201
        emp_id = created.json()["id"]

        enrolled = client.post(
            f"/api/v1/admin/employees/{emp_id}/enroll",
            headers=ADMIN,
            files=[("files", ("a.jpg", noise_jpeg(), "image/jpeg"))],
        )
        assert enrolled.status_code == 200
        assert enrolled.json()["accepted"] == 1

        first = client.post("/api/v1/punch", files={"file": ("f.jpg", noise_jpeg(), "image/jpeg")})
        body = first.json()
        assert body["status"] == "ok"
        assert body["name"] == "Asha"
        assert body["direction"] == "IN"

        second = client.post("/api/v1/punch", files={"file": ("f.jpg", noise_jpeg(), "image/jpeg")})
        assert second.json()["direction"] == "OUT"

        punches = client.get("/api/v1/admin/punches", headers=ADMIN).json()
        assert [p["direction"] for p in punches] == ["IN", "OUT"]


def test_multiple_photos_of_same_person_still_match(tmp_path, vector_a):
    """Extra enrolment shots are not 'a second person' for the margin check."""
    with build_client(tmp_path, StubEngine(vector_a)) as client:
        emp = client.post(
            "/api/v1/admin/employees", headers=ADMIN, json={"code": "E010", "name": "Asha"}
        ).json()
        enrolled = client.post(
            f"/api/v1/admin/employees/{emp['id']}/enroll",
            headers=ADMIN,
            files=[
                ("files", (f"{i}.jpg", noise_jpeg(), "image/jpeg")) for i in range(4)
            ],
        )
        assert enrolled.json()["accepted"] == 4

        body = client.post(
            "/api/v1/punch", files={"file": ("f.jpg", noise_jpeg(), "image/jpeg")}
        ).json()

        assert body["status"] == "ok"
        assert body["name"] == "Asha"


def test_lookalike_employees_are_not_guessed(tmp_path, vector_a):
    """Two different people with the same face vector must hit the margin rule."""
    with build_client(tmp_path, StubEngine(vector_a)) as client:
        for code, name in (("E011", "Asha"), ("E012", "Asha Twin")):
            emp = client.post(
                "/api/v1/admin/employees", headers=ADMIN, json={"code": code, "name": name}
            ).json()
            client.post(
                f"/api/v1/admin/employees/{emp['id']}/enroll",
                headers=ADMIN,
                files=[("files", ("a.jpg", noise_jpeg(), "image/jpeg"))],
            )

        body = client.post(
            "/api/v1/punch", files={"file": ("f.jpg", noise_jpeg(), "image/jpeg")}
        ).json()

        assert body["status"] == "unknown"
        assert "Not sure" in body["message"]


def test_cooldown_prevents_double_punch(tmp_path, vector_a):
    with build_client(tmp_path, StubEngine(vector_a), cooldown=60) as client:
        emp = client.post(
            "/api/v1/admin/employees", headers=ADMIN, json={"code": "E002", "name": "Ravi"}
        ).json()
        client.post(
            f"/api/v1/admin/employees/{emp['id']}/enroll",
            headers=ADMIN,
            files=[("files", ("a.jpg", noise_jpeg(), "image/jpeg"))],
        )

        client.post("/api/v1/punch", files={"file": ("f.jpg", noise_jpeg(), "image/jpeg")})
        again = client.post("/api/v1/punch", files={"file": ("f.jpg", noise_jpeg(), "image/jpeg")})

        assert again.json()["status"] == "cooldown"
        punches = client.get("/api/v1/admin/punches", headers=ADMIN).json()
        assert len(punches) == 1


def test_unknown_face_is_rejected(tmp_path, vector_a):
    stranger = np.zeros(128, dtype=np.float32)
    stranger[1] = 1.0  # orthogonal to enrolled template

    with build_client(tmp_path, StubEngine(vector_a)) as client:
        emp = client.post(
            "/api/v1/admin/employees", headers=ADMIN, json={"code": "E003", "name": "Meera"}
        ).json()
        client.post(
            f"/api/v1/admin/employees/{emp['id']}/enroll",
            headers=ADMIN,
            files=[("files", ("a.jpg", noise_jpeg(), "image/jpeg"))],
        )

    # Same database, different engine: this person is not enrolled.
    with build_client(tmp_path, StubEngine(stranger)) as client:
        res = client.post("/api/v1/punch", files={"file": ("f.jpg", noise_jpeg(), "image/jpeg")})
        assert res.json()["status"] == "unknown"


def test_bad_lighting_asks_for_retry(tmp_path, vector_a):
    with build_client(tmp_path, StubEngine(vector_a)) as client:
        res = client.post("/api/v1/punch", files={"file": ("f.jpg", dark_jpeg(), "image/jpeg")})
        body = res.json()
        assert body["status"] == "retry"
        assert "dark" in body["message"].lower() or "face" in body["message"].lower()


def test_pin_fallback(tmp_path, vector_a):
    with build_client(tmp_path, StubEngine(vector_a)) as client:
        client.post(
            "/api/v1/admin/employees",
            headers=ADMIN,
            json={"code": "E004", "name": "Kiran", "pin": "4321"},
        )

        wrong = client.post("/api/v1/punch/pin", json={"code": "E004", "pin": "0000"})
        assert wrong.json()["status"] == "unknown"

        right = client.post("/api/v1/punch/pin", json={"code": "E004", "pin": "4321"})
        body = right.json()
        assert body["status"] == "ok"
        assert body["direction"] == "IN"


def test_report_endpoint_and_csv(tmp_path, vector_a):
    with build_client(tmp_path, StubEngine(vector_a)) as client:
        emp = client.post(
            "/api/v1/admin/employees", headers=ADMIN, json={"code": "E005", "name": "Sana"}
        ).json()
        client.post(
            f"/api/v1/admin/employees/{emp['id']}/enroll",
            headers=ADMIN,
            files=[("files", ("a.jpg", noise_jpeg(), "image/jpeg"))],
        )
        client.post("/api/v1/punch", files={"file": ("f.jpg", noise_jpeg(), "image/jpeg")})

        report = client.get("/api/v1/admin/report", headers=ADMIN)
        assert report.status_code == 200
        assert any(row["code"] == "E005" for row in report.json())

        csv_res = client.get("/api/v1/admin/report.csv", headers=ADMIN)
        assert csv_res.status_code == 200
        assert "code,name,date" in csv_res.text


def test_health_reports_engine(tmp_path, vector_a):
    with build_client(tmp_path, StubEngine(vector_a)) as client:
        health = client.get("/api/v1/health").json()
        assert health["ok"] is True
        assert health["model_version"] == "stub-v1"

        # Bare /health is a cheap probe for monitoring and the kiosk watchdog.
        probe = client.get("/health")
        assert probe.status_code == 200
        assert probe.json()["ok"] is True


def test_favicon_does_not_404(tmp_path, vector_a):
    with build_client(tmp_path, StubEngine(vector_a)) as client:
        assert client.get("/favicon.ico").status_code == 204
