"""Operator CLI.

Enrollment has to be usable on the target machine without a desktop, so this
is the primary way employees get registered and verified.
"""

from __future__ import annotations

import argparse
import sys
import time
from datetime import date, timedelta
from pathlib import Path

import cv2
import numpy as np
from sqlalchemy import func, select

from .db import init_db, make_engine, make_session_factory
from .face.engine import OpenCVFaceEngine, from_bytes
from .face.quality import check_face_quality
from .models import Employee, FaceTemplate
from .security import hash_pin
from .services import attendance as svc
from .services.enrollment import clear_templates, create_employee, enroll_image
from .services.recognition import rank_templates
from .settings import Settings, load_settings

IMAGE_SUFFIXES = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}


def _ctx(settings: Settings):
    engine = make_engine(settings)
    init_db(engine)
    return settings, make_session_factory(engine)


def _load_face_engine(settings: Settings) -> OpenCVFaceEngine:
    return OpenCVFaceEngine(
        settings.path(settings.detector_model), settings.path(settings.recognizer_model)
    )


def _capture_frames(settings: Settings, shots: int, interval: float, camera: str | None) -> list[np.ndarray]:
    device = camera or settings.camera_device or "0"
    cap = cv2.VideoCapture(device)
    if not cap.isOpened():
        raise SystemExit(
            f"Cannot open camera {device!r}.\n"
            "Set [camera] device in config.toml, or pass --camera /dev/video0"
        )
    cap.set(cv2.CAP_PROP_FRAME_WIDTH, settings.camera_width)
    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, settings.camera_height)

    for _ in range(6):  # let auto-exposure settle
        cap.read()

    frames: list[np.ndarray] = []
    try:
        for i in range(shots):
            print(f"  shot {i + 1}/{shots} — look straight at the camera...", flush=True)
            time.sleep(interval if i else 1.0)
            ok, frame = cap.read()
            if not ok:
                print("  camera returned no frame, skipping")
                continue
            frames.append(frame)
    finally:
        cap.release()
    return frames


def cmd_init_db(args: argparse.Namespace) -> int:
    settings = load_settings(args.config)
    init_db(make_engine(settings))
    print(f"Database ready: {settings.db_url}")
    return 0


def cmd_employee_add(args: argparse.Namespace) -> int:
    settings = load_settings(args.config)
    settings, factory = _ctx(settings)
    with factory() as session:
        joined = date.fromisoformat(args.joined_on) if args.joined_on else None
        try:
            emp = create_employee(
                session, code=args.code, name=args.name, pin=args.pin, joined_on=joined
            )
        except ValueError as exc:
            print(f"Error: {exc}", file=sys.stderr)
            print(
                "Use 'attendance employee-list' to see existing codes, or "
                "'attendance employee-update --code E001 ...' to change one.",
                file=sys.stderr,
            )
            return 2
        session.commit()
        print(f"Created employee #{emp.id}: {emp.code} — {emp.name} (joined {emp.joined_on})")
    return 0


def cmd_employee_update(args: argparse.Namespace) -> int:
    settings = load_settings(args.config)
    settings, factory = _ctx(settings)
    with factory() as session:
        emp = session.scalar(select(Employee).where(Employee.code == args.code))
        if emp is None:
            print(f"No employee with code {args.code!r}", file=sys.stderr)
            return 2
        if args.name:
            emp.name = args.name
        if args.pin:
            emp.pin_hash = hash_pin(args.pin)
        if args.joined_on:
            emp.joined_on = date.fromisoformat(args.joined_on)
        if args.deactivate:
            emp.active = False
        if args.activate:
            emp.active = True
        session.commit()
        print(
            f"Updated {emp.code}: name={emp.name!r} active={emp.active} "
            f"joined={emp.joined_on} pin={'set' if emp.pin_hash else 'none'}"
        )
    return 0


def cmd_employee_list(args: argparse.Namespace) -> int:
    settings = load_settings(args.config)
    settings, factory = _ctx(settings)
    with factory() as session:
        rows = svc.employees_with_template_counts(session)
        if not rows:
            print("No employees yet.")
            return 0
        print(f"{'ID':>4}  {'CODE':<10} {'NAME':<24} {'PHOTOS':>6}  ACTIVE")
        for emp, count in rows:
            print(f"{emp.id:>4}  {emp.code:<10} {emp.name:<24} {count:>6}  {'yes' if emp.active else 'no'}")
    return 0


def cmd_enroll(args: argparse.Namespace) -> int:
    settings = load_settings(args.config)
    settings, factory = _ctx(settings)
    face_engine = _load_face_engine(settings)

    with factory() as session:
        emp = session.scalar(select(Employee).where(Employee.code == args.code))
        if emp is None:
            print(f"No employee with code {args.code!r}. Add them first.", file=sys.stderr)
            return 2

        existing = len(emp.templates)
        had = existing
        if args.reset and existing:
            removed = clear_templates(session, emp)
            existing = 0
            print(f"Cleared {removed} existing template(s) for {emp.code}.")
        elif existing:
            print(f"{emp.code} already has {existing} photo(s); capturing more to improve matching.")

        accepted = rejected = 0
        if args.images:
            folder = Path(args.images)
            files = sorted(p for p in folder.iterdir() if p.suffix.lower() in IMAGE_SUFFIXES)
            if not files:
                print(f"No images in {folder}", file=sys.stderr)
                return 2
            for path in files:
                img = cv2.imread(str(path))
                if img is None:
                    print(f"  {path.name}: unreadable")
                    rejected += 1
                    continue
                ok, msg = enroll_image(session, face_engine, settings, emp, img)
                print(f"  {path.name}: {'OK' if ok else 'REJECTED'} — {msg}")
                accepted, rejected = (accepted + 1, rejected) if ok else (accepted, rejected + 1)
        else:
            frames = _capture_frames(settings, args.shots, args.interval, args.camera)
            for i, frame in enumerate(frames, 1):
                ok, msg = enroll_image(session, face_engine, settings, emp, frame)
                print(f"  shot {i}: {'OK' if ok else 'REJECTED'} — {msg}")
                accepted, rejected = (accepted + 1, rejected) if ok else (accepted, rejected + 1)

        session.commit()
        # Sessions are expire_on_commit=False, so emp.templates would still show
        # the pre-insert collection. Count from the database instead.
        n = session.scalar(
            select(func.count())
            .select_from(FaceTemplate)
            .where(FaceTemplate.employee_id == emp.id)
        ) or 0
        print(
            f"\n{emp.code} {emp.name}: accepted {accepted}, rejected {rejected}; "
            f"{n} template(s) stored (was {had})"
        )
        if n == 0:
            print("WARNING: no templates — this employee cannot use face check-in.", file=sys.stderr)
            return 1
    return 0


def cmd_verify(args: argparse.Namespace) -> int:
    """Sanity-check enrolled templates without needing new photos.

    - self-similarity: templates of one person should match each other
    - cross-similarity: no template should look like a different person
    """
    settings = load_settings(args.config)
    settings, factory = _ctx(settings)
    face_engine = _load_face_engine(settings)

    with factory() as session:
        rows = session.execute(
            select(FaceTemplate, Employee)
            .join(Employee, Employee.id == FaceTemplate.employee_id)
            .where(FaceTemplate.model_version == face_engine.model_version)
        ).all()
        if not rows:
            print("No templates for the current model. Enroll employees first.")
            return 1

        by_emp: dict[int, tuple[str, list[np.ndarray]]] = {}
        for tpl, emp in rows:
            by_emp.setdefault(emp.id, (emp.code, []))[1].append(from_bytes(tpl.embedding))

        warnings = 0
        print(f"Model: {face_engine.model_version}")
        print(f"Threshold {settings.face_threshold} / margin {settings.face_margin}\n")
        for emp_id, (code, vectors) in by_emp.items():
            intra = []
            for i in range(len(vectors)):
                for j in range(i + 1, len(vectors)):
                    intra.append(float(np.dot(vectors[i], vectors[j])))
            worst_cross, worst_code = 0.0, ""
            for other_id, (other_code, others) in by_emp.items():
                if other_id == emp_id:
                    continue
                for v in vectors:
                    for o in others:
                        s = float(np.dot(v, o))
                        if s > worst_cross:
                            worst_cross, worst_code = s, other_code
            intra_min = f"{min(intra):.3f}" if intra else "n/a (1 photo)"
            flag = ""
            if worst_cross >= settings.face_threshold - settings.face_margin:
                flag = f"  <-- WARNING: too close to {worst_code}"
                warnings += 1
            print(f"{code:<10} templates={len(vectors)} self_min={intra_min:<14} "
                  f"closest_other={worst_cross:.3f} {worst_code:<10}{flag}")

        if warnings:
            print(f"\n{warnings} employee(s) risk misidentification. Re-shoot with better lighting.")
            return 1
        print("\nAll employees are safely separated.")
    return 0


def cmd_check(args: argparse.Namespace) -> int:
    """Explain, frame by frame, why a real capture does or does not match.

    No punch is recorded. This is the tool to run at the doorway when someone
    says "it doesn't recognise me" — it shows the gate that rejected the frame
    and the actual similarity scores instead of guessing.
    """
    settings = load_settings(args.config)
    settings, factory = _ctx(settings)
    face_engine = _load_face_engine(settings)

    if args.image:
        frame = cv2.imread(args.image)
        if frame is None:
            print(f"Cannot read image: {args.image}", file=sys.stderr)
            return 2
        frames = [frame]
        label = args.image
    else:
        frames = _capture_frames(settings, args.shots, 1.0, args.camera)
        label = f"{len(frames)} camera frame(s)"

    with factory() as session:
        template_count = session.scalar(
            select(func.count()).select_from(FaceTemplate).where(
                FaceTemplate.model_version == face_engine.model_version
            )
        ) or 0
        print(f"Model: {face_engine.model_version}")
        print(f"Templates for this model: {template_count}")
        print(
            f"Threshold: {settings.face_threshold}  margin: {settings.face_margin}  "
            f"min face: {settings.min_face_px}px\n"
        )
        if template_count == 0:
            print("Nothing to match against — enroll someone first.")
            return 1

        hits = 0
        for index, frame in enumerate(frames, 1):
            print(f"[{index}] {label} {frame.shape[1]}x{frame.shape[0]}")
            faces = face_engine.detect(frame)
            if not faces:
                print("    no face detected")
                continue
            face = max(faces, key=lambda f: f.area)
            quality = check_face_quality(
                frame,
                face.box,
                min_face_px=settings.min_face_px,
                min_sharpness=settings.min_sharpness,
                min_luma=settings.min_luma,
                max_luma=settings.max_luma,
            )
            print(
                f"    {len(faces)} face(s); largest {quality.face_px}px  "
                f"luma {quality.luma:.0f}  sharpness {quality.sharpness:.0f}"
            )
            if not quality.ok:
                print(f"    REJECTED by quality gate: {quality.reason}")
                continue

            probe = face_engine.embed(frame, face)
            scored = rank_templates(session, face_engine.model_version, probe)
            if not scored:
                print("    no active templates")
                continue

            # Collapse to one best score per person: templates are shots, not people.
            per_employee: dict[int, tuple[float, Employee]] = {}
            for score, emp in scored:
                if emp.id not in per_employee:
                    per_employee[emp.id] = (score, emp)
            ranked = sorted(per_employee.values(), key=lambda t: t[0], reverse=True)

            for rank, (score, emp) in enumerate(ranked[:3], 1):
                print(f"    {rank}. {emp.code:<10} {emp.name:<24} {score:.3f}")
            best, best_emp = ranked[0]
            second = ranked[1][0] if len(ranked) > 1 else 0.0
            if best < settings.face_threshold:
                verdict = f"NO MATCH — {best:.3f} is below {settings.face_threshold}"
            elif second and (best - second) < settings.face_margin:
                verdict = (
                    f"TOO CLOSE — {best_emp.name} {best:.3f} vs next {second:.3f} "
                    f"(margin {settings.face_margin})"
                )
            else:
                verdict = f"MATCH — {best_emp.name} ({best:.3f})"
                hits += 1
            print(f"    {verdict}")

        print(f"\n{hits}/{len(frames)} frame(s) would have checked someone in.")
    return 0 if hits else 1


def cmd_derive(args: argparse.Namespace) -> int:
    settings = load_settings(args.config)
    settings, factory = _ctx(settings)
    with factory() as session:
        if args.month:
            year, month = (int(x) for x in args.month.split("-"))
            start = date(year, month, 1)
            end = (date(year + (month == 12), month % 12 + 1, 1)) - timedelta(days=1)
        else:
            start = end = date.fromisoformat(args.date) if args.date else svc.today_local(settings)
        count = svc.derive_range(session, settings, start, end)
        print(f"Derived {count} employee-days for {start} .. {end}")
    return 0


def cmd_purge_snapshots(args: argparse.Namespace) -> int:
    settings = load_settings(args.config)
    cutoff = svc.today_local(settings) - timedelta(days=settings.snapshot_retention_days)
    removed = 0
    if settings.snapshots_dir.is_dir():
        for folder in settings.snapshots_dir.iterdir():
            if not folder.is_dir():
                continue
            try:
                day = date.fromisoformat(folder.name)
            except ValueError:
                continue
            if day >= cutoff:
                continue
            for f in folder.iterdir():
                f.unlink(missing_ok=True)
                removed += 1
            folder.rmdir()
    print(f"Removed {removed} snapshot(s) older than {cutoff}")
    return 0


def cmd_benchmark(args: argparse.Namespace) -> int:
    """Measure detect/embed cost on THIS machine.

    Run this on the target laptop before trusting any latency assumption.
    """
    import time as _time

    settings = load_settings(args.config)
    face_engine = _load_face_engine(settings)

    if args.images:
        folder = Path(args.images)
        paths = sorted(p for p in folder.iterdir() if p.suffix.lower() in IMAGE_SUFFIXES)
        frames = [f for f in (cv2.imread(str(p)) for p in paths) if f is not None]
        label = f"{len(frames)} image(s) from {folder}"
    else:
        frames = _capture_frames(settings, args.shots, 0.2, args.camera)
        label = f"{len(frames)} camera frame(s)"

    if not frames:
        print("No frames to benchmark.", file=sys.stderr)
        return 2

    print(f"Benchmarking {face_engine.model_version}")
    print(f"Input: {label}, {frames[0].shape[1]}x{frames[0].shape[0]}\n")

    face_engine.detect(frames[0])  # warm up ONNX runtime

    detect_times: list[float] = []
    embed_times: list[float] = []
    found = 0
    for _ in range(args.repeat):
        for frame in frames:
            t0 = _time.perf_counter()
            faces = face_engine.detect(frame)
            detect_times.append((_time.perf_counter() - t0) * 1000)
            for face in faces[:1]:  # recognise the first face only
                t1 = _time.perf_counter()
                face_engine.embed(frame, face)
                embed_times.append((_time.perf_counter() - t1) * 1000)
                found += 1

    def stats(name: str, values: list[float]) -> None:
        if not values:
            print(f"{name}: no samples")
            return
        ordered = sorted(values)
        print(
            f"{name}: avg {sum(values) / len(values):6.1f} ms   "
            f"median {ordered[len(ordered) // 2]:6.1f} ms   "
            f"p95 {ordered[int(len(ordered) * 0.95)]:6.1f} ms"
        )

    stats("detect ", detect_times)
    stats("embed  ", embed_times)
    total = (sum(detect_times) / len(detect_times)) + (
        sum(embed_times) / len(embed_times) if embed_times else 0
    )
    print(f"\nOne full punch ≈ {total:.0f} ms per attempt (detect + embed)")
    if found == 0:
        print("Note: no faces found in these images, so embed timing is missing.")
        print("Use photos that actually contain a face for a meaningful number.")
    verdict = "comfortable" if total < 1500 else "tight" if total < 3000 else "too slow"
    print(f"Verdict for button-press capture: {verdict}")
    return 0


def cmd_serve(args: argparse.Namespace) -> int:
    import uvicorn

    settings = load_settings(args.config)
    host = args.host or settings.host
    port = args.port or settings.port
    print(f"Serving on http://{host}:{port}  (kiosk at /, admin at /admin)")
    uvicorn.run(
        "attendance.main:create_app",
        factory=True,
        host=host,
        port=port,
        reload=args.reload,
        log_level=args.log_level,
    )
    return 0


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="attendance", description="Company attendance kiosk")
    p.add_argument("--config", default=None, help="path to config.toml")
    sub = p.add_subparsers(dest="command", required=True)

    sp = sub.add_parser("init-db", help="create database tables")
    sp.set_defaults(func=cmd_init_db)

    sp = sub.add_parser("serve", help="run the API + kiosk server")
    sp.add_argument("--host")
    sp.add_argument("--port", type=int)
    sp.add_argument("--reload", action="store_true")
    sp.add_argument("--log-level", default="info")
    sp.set_defaults(func=cmd_serve)

    sp = sub.add_parser("employee-add", help="add an employee")
    sp.add_argument("--code", required=True)
    sp.add_argument("--name", required=True)
    sp.add_argument("--pin", help="PIN used as a fallback when the face is not recognised")
    sp.add_argument("--joined-on", help="YYYY-MM-DD; days before this are never marked absent")
    sp.set_defaults(func=cmd_employee_add)

    sp = sub.add_parser("employee-list", help="list employees and template counts")
    sp.set_defaults(func=cmd_employee_list)

    sp = sub.add_parser("employee-update", help="change name, PIN, joining date or active flag")
    sp.add_argument("--code", required=True)
    sp.add_argument("--name")
    sp.add_argument("--pin")
    sp.add_argument("--joined-on")
    sp.add_argument("--deactivate", action="store_true")
    sp.add_argument("--activate", action="store_true")
    sp.set_defaults(func=cmd_employee_update)

    sp = sub.add_parser("enroll", help="capture face templates for an employee")
    sp.add_argument("--code", required=True)
    sp.add_argument("--images", help="folder of photos instead of the live camera")
    sp.add_argument("--shots", type=int, default=5)
    sp.add_argument("--interval", type=float, default=1.5)
    sp.add_argument("--camera", help="override camera device")
    sp.add_argument("--reset", action="store_true", help="delete existing photos first")
    sp.set_defaults(func=cmd_enroll)

    sp = sub.add_parser("verify", help="check template separation between employees")
    sp.set_defaults(func=cmd_verify)

    sp = sub.add_parser("check", help="explain why a capture matches or fails (records nothing)")
    sp.add_argument("--image", help="photo to check instead of the camera")
    sp.add_argument("--shots", type=int, default=3)
    sp.add_argument("--camera", help="override camera device")
    sp.set_defaults(func=cmd_check)

    sp = sub.add_parser("derive", help="recompute attendance days from punches")
    sp.add_argument("--date", help="YYYY-MM-DD (default today)")
    sp.add_argument("--month", help="YYYY-MM")
    sp.set_defaults(func=cmd_derive)

    sp = sub.add_parser("purge-snapshots", help="delete snapshots past the retention window")
    sp.set_defaults(func=cmd_purge_snapshots)

    sp = sub.add_parser("benchmark", help="measure detect/embed latency on this machine")
    sp.add_argument("--images", help="folder of photos to use")
    sp.add_argument("--shots", type=int, default=10)
    sp.add_argument("--repeat", type=int, default=3)
    sp.add_argument("--camera", help="override camera device")
    sp.set_defaults(func=cmd_benchmark)

    return p


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        return int(args.func(args) or 0)
    except FileNotFoundError as exc:
        # Almost always a missing model or config file: an operator problem,
        # not a crash worth a traceback.
        print(f"Error: {exc}", file=sys.stderr)
        return 2
    except KeyboardInterrupt:
        print("\nStopped.", file=sys.stderr)
        return 130


if __name__ == "__main__":
    raise SystemExit(main())
