# Deploying to the Lenovo G45-50 (or any other machine)

Target: Debian 12 minimal, no desktop environment, Xorg + openbox + Chromium
kiosk. Both the dev machine (Arch/Omarchy) and the target are x86-64 Linux, so
the same `install.sh` works on both.

## 0. Before anything: benchmark the target

```bash
uv run attendance benchmark --images ~/test-faces --repeat 5
```

If one attempt is under ~1.5 s you are fine. This is the number that decides
whether the design holds; do not skip it.

## 1. Base system

```bash
sudo apt update
sudo apt install -y --no-install-recommends \
  xorg openbox chromium v4l-utils curl ca-certificates \
  alsa-utils unclutter sqlite3 ntpsec

sudo systemctl enable --now ntpsec      # attendance timestamps must be right
timedatectl                              # confirm "System clock synchronized: yes"
```

Do **not** install `python3-opencv` or any distro Python packages — the project
uses wheels from its own pinned lockfile.

## 2. Install the application

```bash
sudo mkdir -p /opt/company-attendance
sudo chown "$USER:$USER" /opt/company-attendance
git clone <your-repo> /opt/company-attendance
cd /opt/company-attendance
./install.sh
```

`install.sh` installs `uv`, Python 3.12, dependencies, the two ONNX models,
creates `config.toml` and initialises the database. Re-running it is safe.

## 3. Pin the camera

Video indices shuffle across reboots. Find the stable path:

```bash
ls -l /dev/v4l/by-id/
v4l2-ctl --list-devices
```

Put the `by-id` path in `config.toml`:

```toml
[camera]
device = "/dev/v4l/by-id/usb-Your_Camera_Serial-video-index0"
width  = 640
height = 480
```

Optional but recommended: install `deploy/99-attendance-camera.rules` (edit the
vendor/product IDs first) to get `/dev/attendance-camera`.

Check the camera actually delivers frames:

```bash
ffmpeg -f v4l2 -i /dev/v4l/by-id/...  -frames:v 1 /tmp/test.jpg && ls -l /tmp/test.jpg
```

## 4. Configure

```toml
# config.toml
device_id = "entrance-01"
timezone  = "Asia/Kolkata"

[admin]
token = "<long random string>"    # CHANGE THIS

[attendance]
shift_start = "09:00"
grace_minutes = 10
```

Full reference: `config.example.toml`.

## 5. Enrol people

Enrol on the target camera, not on your dev laptop — different lens, exposure
and colour make a measurable difference.

```bash
cd /opt/company-attendance
uv run attendance employee-add --code E001 --name "Asha Rao" --pin 1234
uv run attendance enroll --code E001 --shots 5
uv run attendance verify
```

`verify` prints each employee's self-similarity and closest other employee. If
it warns about two people being close, re-shoot with better lighting; do not
lower the threshold.

## 6. Services

```bash
sudo useradd -r -m -G video -d /opt/company-attendance attendance || true
sudo chown -R attendance:attendance /opt/company-attendance

sudo cp deploy/attendance-server.service /etc/systemd/system/
sudo cp deploy/attendance-kiosk.service  /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now attendance-server
sudo systemctl enable --now attendance-kiosk
```

For the kiosk to draw anything you need an X session. Minimal approach on a
fresh Debian install: autologin on tty1 and `startx`.

`/etc/systemd/system/getty@tty1.service.d/autologin.conf`:

```ini
[Service]
ExecStart=
ExecStart=-/sbin/agetty --autologin attendance --noclear %I $TERM
```

`~attendance/.xinitrc`:

```sh
#!/bin/sh
xset -dpms s off s noblank
unclutter -idle 0 &
exec openbox-session
```

and make sure the kiosk unit starts inside that X session (`DISPLAY=:0` plus
`XAUTHORITY`) — either add `Environment=DISPLAY=:0` to the unit or run Chromium
from `openbox`'s autostart. The simplest reliable variant is autostart:

`~attendance/.config/openbox/autostart`:

```sh
xset -dpms s off s noblank
unclutter -idle 0 &
chromium --kiosk \
  --no-first-run --noerrdialogs --disable-infobars \
  --disable-session-crashed-bubble \
  --use-fake-ui-for-media-stream --password-store=basic \
  http://127.0.0.1:8000/kiosk/ &
```

`--use-fake-ui-for-media-stream` auto-accepts the camera prompt so the kiosk
never shows a browser dialog.

## 7. Verify the install

```bash
curl -s http://127.0.0.1:8000/api/v1/health | python3 -m json.tool
```

Expect `"ok": true` and a `model_version`. Then:

1. Press the kiosk button, confirm a punch appears in the admin console.
2. Test the PIN fallback.
3. Run `uv run attendance check --shots 3` and confirm every frame says
   `MATCH` — this is the same decision the kiosk makes, with the numbers shown.
4. Reboot and confirm the kiosk comes back up on its own.
5. Unplug and replug the camera, press the button again.

## 8. Maintenance

```bash
# nightly backup (cron / systemd timer)
sqlite3 /opt/company-attendance/data/attendance.db \
  ".backup /opt/backups/attendance-$(date +%F).db"

# purge audit snapshots past the retention window
uv run attendance purge-snapshots

# recompute derived days after changing shift rules
uv run attendance derive --month 2026-03

systemctl restart attendance-server
journalctl -u attendance-server -f
```

## Moving to a bigger machine later

Because the kiosk talks to the server over HTTP only:

1. Copy the project **and `data/`** (the database contains the embeddings).
2. Run `./install.sh` and `uv run attendance verify`.
3. Point the kiosk at the new host — in `config.toml` `[server] url`, or simply
   change the Chromium URL to `http://<new-host>:8000/kiosk/`.
4. Re-run `attendance benchmark` on the new box.

Embeddings are portable because they come from a fixed model: the model version
is stamped on every template, so a changed recognizer cannot silently produce
wrong matches — it will simply show as "not enrolled" until people are re-shot.

### Adding a second entrance

Run a second kiosk unit on another machine pointing at the same server. Punches
carry a `device_id`, so you can tell them apart. Nothing else changes.
