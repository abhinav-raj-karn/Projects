"""Application factory.

The kiosk reaches this only over HTTP, so moving the server to another machine
later is a config change (`[server] url`), not a refactor.
"""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, Response
from fastapi.responses import RedirectResponse
from fastapi.staticfiles import StaticFiles

from .api import admin, punch
from .db import init_db, make_engine, make_session_factory
from .face.engine import OpenCVFaceEngine
from .settings import Settings, load_settings

log = logging.getLogger("attendance")


def create_app(settings: Settings | None = None, *, load_engine: bool = True) -> FastAPI:
    settings = settings or load_settings()
    engine = make_engine(settings)
    session_factory = make_session_factory(engine)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        init_db(engine)
        if load_engine:
            try:
                app.state.face_engine = OpenCVFaceEngine(
                    settings.path(settings.detector_model),
                    settings.path(settings.recognizer_model),
                )
                app.state.face_engine_error = None
                log.info("Face engine ready: %s", app.state.face_engine.model_version)
            except Exception as exc:  # noqa: BLE001 - kiosk must still boot
                app.state.face_engine = None
                app.state.face_engine_error = str(exc)
                log.error("Face engine unavailable: %s", exc)
        yield

    app = FastAPI(title="Company Attendance", version="0.1.0", lifespan=lifespan)
    app.state.settings = settings
    app.state.db_engine = engine
    app.state.session_factory = session_factory
    app.state.pin_failures = {}
    app.state.face_engine = None
    app.state.face_engine_error = None

    app.include_router(punch.router)
    app.include_router(admin.router)

    web = settings.home / "web"
    if (web / "kiosk").is_dir():
        app.mount("/kiosk", StaticFiles(directory=web / "kiosk", html=True), name="kiosk")
    if (web / "admin").is_dir():
        app.mount("/admin-ui", StaticFiles(directory=web / "admin", html=True), name="admin-ui")

    @app.get("/", include_in_schema=False)
    def root() -> RedirectResponse:
        return RedirectResponse("/kiosk/")

    @app.get("/admin", include_in_schema=False)
    def admin_redirect() -> RedirectResponse:
        return RedirectResponse("/admin-ui/")

    @app.get("/health", include_in_schema=False)
    def health(request: Request) -> dict:
        """Cheap liveness probe: no DB access, safe to poll from monitoring."""
        engine = getattr(request.app.state, "face_engine", None)
        return {
            "ok": engine is not None,
            "device_id": settings.device_id,
            "model_version": getattr(engine, "model_version", None),
            "error": request.app.state.face_engine_error,
        }

    @app.get("/favicon.ico", include_in_schema=False)
    def favicon() -> Response:
        # Browsers ask for this; a 204 keeps the kiosk logs readable.
        return Response(status_code=204)

    return app
