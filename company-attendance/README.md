# Company Attendance

Face-recognition attendance kiosk for a single entrance, built to run on very
modest hardware (tested target: Lenovo G45-50, AMD E1, 10 GB RAM) and to move
to any other x86-64 Linux machine without a code change.

Attendance is a button press, not a live video feed: the camera opens only when
someone presses **Check In / Out**, a few frames are captured, quality-checked,
matched against enrolled faces, and the camera is released. On a dual-core CPU
that is the difference between "works" and "melts".

```
browser kiosk  ──HTTP──▶  FastAPI server  ──▶  SQLite
   (capture)              (detect → match)      (punches, days, templates)
                                 ▲
                          YuNet + SFace (OpenCV, CPU only)
```

## What works today

- Face check-in/out with an explicit IN/OUT alternation and a duplicate-punch cooldown
- PIN fallback for the inevitable failed match
- Capture quality gates (too dark / too bright / blurry / too far / off-centre) with automatic retry
- Enrollment CLI (live camera or a folder of photos) + a `verify` command that detects lookalike risk
- Admin console: today's punches, employee management, monthly report, CSV export
- Derived attendance days (present / half-day / short / incomplete / absent / off) with late minutes.
  Reports never invent the future or mark anyone absent before their `joined_on` date.
- Manual corrections recorded in an audit table
- 16 tests covering the rules and the HTTP flows

## Quickstart

```bash
./install.sh                 # uv, Python 3.12, deps, models, config.toml, database
$EDITOR config.toml          # set [camera] device and [admin] token

uv run attendance employee-add --code E001 --name "Asha Rao" --pin 1234 --joined-on 2026-01-06
uv run attendance enroll --code E001          # 5 shots from the webcam
uv run attendance verify                      # are people safely separated?

uv run attendance serve --host 0.0.0.0 --port 8000
# admin: http://localhost:8000/admin
#   -> paste the [admin] token from config.toml, then press Save
```

Changing someone later (rename, reset PIN, mark a leaver):

```bash
uv run attendance employee-update --code E001 --name "Asha Rao" --pin 4321
uv run attendance employee-update --code E099 --deactivate
```

Re-shoot a bad enrollment (bad light, haircut, glasses):

```bash
uv run attendance enroll --code E001 --reset
```

Enrollment from photos (no camera needed):

```bash
uv run attendance enroll --code E001 --images ~/photos/asha
```

## Measure before you trust it

The whole design rests on one number: how long one detect+embed takes on the
*kiosk* machine. Measure it there, not on your fast laptop:

```bash
uv run attendance benchmark --images ~/photos/test-faces --repeat 5
uv run attendance benchmark --shots 10          # or straight from the camera
```

Reference point: on a Ryzen 5 5625U this is **~19 ms per attempt** (8.7 ms
detect + 10 ms embed). A 2-core AMD E1 is roughly 6–10x slower per core, so
expect ~150–250 ms — still comfortably inside a 1-second button-press
interaction. If the number comes out above ~1.5 s, revisit thresholds before
blaming the code.

The OpenCV 5 build prints `setPreferableTarget ... not supported by the new
graph engine` warnings on startup. They are harmless.

`GET /health` is a cheap liveness probe (no DB access) for a watchdog or uptime
monitor; `GET /api/v1/health` reports the detailed engine/DB state.

## How a punch is decided

1. **Detect** — YuNet at the capture resolution. No face → ask to try again.
2. **Quality gate** — face size, centring, luma, Laplacian sharpness. A bad
   frame is retried client-side up to 3 times instead of being matched.
3. **Embed** — SFace produces a normalised 128-d vector.
4. **Match** — cosine similarity against every enrolled template whose
   `model_version` matches the loaded model.
5. **Two conditions** — best score ≥ `threshold` (0.363) **and** best beats the
   best score of any *other employee* by ≥ `margin` (0.05). Without the margin,
   two similar colleagues quietly swap identities. Multiple photos of the same
   person are expected to look alike and do not count as a runner-up.
6. **Record** — alternate IN/OUT, ignore repeats inside the cooldown, and save
   an audit snapshot (retention-controlled).

Raw punches (`punch_events`) are immutable. `attendance_days` is derived from
them and can be recomputed for any past month after a rule change. A human
correction outranks the rules engine.

## When it doesn't recognise someone

Do not guess, and do not lower the threshold. Run the diagnostic at the
doorway — it records nothing and explains the decision frame by frame:

```bash
uv run attendance check --shots 3          # straight from the camera
uv run attendance check --image photo.jpg  # or a still
```

It prints the face size, luma and sharpness, the quality gate that rejected
the frame if any, and the actual similarity scores per person with the
threshold/margin verdict. Typical fixes:

| Diagnostic says | Fix |
|---|---|
| no face detected | camera aimed too high/low; adjust the stand |
| face smaller than `min_face_px` | move the camera closer or ask people to step up |
| `Too dark` | add light on the face; a backlit doorway fails |
| `NO MATCH — 0.31 below 0.363` | re-enroll with `enroll --code E001 --reset` in that lighting |
| `TOO CLOSE — 0.71 vs next 0.69` | two people really do look alike; keep the PIN fallback |

## Layout

```
src/attendance/
  settings.py        all machine-specific config, env-overridable
  db.py / models.py  SQLAlchemy 2.0 (SQLite now, Postgres by URL later)
  face/engine.py     the ONLY model-aware code; swap it for a GPU impl later
  face/quality.py    capture-quality gates
  services/          recognition, enrollment, attendance rules
  api/               kiosk + admin HTTP endpoints
  cli.py             enroll / check / verify / derive / benchmark / serve
web/kiosk/           the kiosk screen (vanilla JS, no build step)
web/admin/           admin console (vanilla JS, no build step)
deploy/              systemd units + udev rule
scripts/             model download
tests/               rules + API tests with a stub face engine
```

## Portability rules this project follows

1. The kiosk talks to the server **only over HTTP**, even on localhost.
2. No machine facts in code — camera, paths, timezone, thresholds, DB URL and
   admin token live in `config.toml` (env overrides available).
3. Camera resolved by `/dev/v4l/by-id/...`, never `/dev/videoN`.
4. One pinned interpreter (3.12, via `uv`) on every machine.
5. Embeddings carry a `model_version`; a changed model cannot silently corrupt
   matching.

Moving the server to another box = copy the directory + `data/`, run
`./install.sh`, point the kiosk at it. See `docs/DEPLOY.md`.

## API

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/api/v1/health` | – | engine + DB status |
| POST | `/api/v1/punch` | – | multipart `file`, face punch |
| POST | `/api/v1/punch/pin` | – | `{code, pin}` fallback |
| GET/POST | `/api/v1/admin/employees` | token | list / create |
| PATCH/DELETE | `/api/v1/admin/employees/{id}` | token | update / delete |
| POST | `/api/v1/admin/employees/{id}/enroll` | token | multipart `files[]` |
| GET | `/api/v1/admin/punches?day=YYYY-MM-DD` | token | punches for a day |
| GET | `/api/v1/admin/report?year&month` | token | derived month rows |
| GET | `/api/v1/admin/report.csv?year&month` | token | CSV export |
| POST | `/api/v1/admin/corrections` | token | manual override + audit |
| POST | `/api/v1/admin/derive?day=` | token | recompute days |

Admin token header: `X-Admin-Token`.

## Privacy / policy (decide before collecting data)

- Ask for consent; `employees.consent_at` records it.
- Store embeddings, not faces, as the primary record. Snapshots exist for audit
  only and are auto-purged after `snapshot_retention_days` (default 90) by
  `attendance purge-snapshots` — put that in cron.
- Face matching is convenience, not strong authentication: a printed photo can
  pass it. Keep the PIN fallback, and if this ever drives payroll deductions,
  require a second factor.
- Back up `data/attendance.db` nightly (`sqlite3 ... ".backup ..."`), and test a
  restore once.

## Not done yet (deliberately)

Payroll export formats, leave/holiday calendars, rotational shifts, multi-site,
liveness/anti-spoofing, and an admin user system beyond a shared token. The
schema and the API boundary are shaped so each of those is additive.
