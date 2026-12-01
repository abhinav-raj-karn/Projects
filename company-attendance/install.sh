#!/usr/bin/env bash
# One-shot installer. Works on Debian 12 minimal and on Arch/Omarchy.
# Idempotent: safe to re-run after `git pull` on any machine.
set -euo pipefail

cd "$(dirname "$0")"
HOME_DIR="$(pwd)"

echo "== Company Attendance installer =="
echo "project: $HOME_DIR"

if ! command -v uv >/dev/null 2>&1; then
  echo "Installing uv..."
  curl -LsSf https://astral.sh/uv/install.sh | sh
  export PATH="$HOME/.local/bin:$PATH"
fi

# Pin one interpreter so the dev machine and the target machine agree.
uv python install 3.12
uv venv --python 3.12 --allow-existing
uv sync --extra dev

if [[ ! -f config.toml ]]; then
  cp config.example.toml config.toml
  echo
  echo "Created config.toml from the example."
  echo "  -> set [camera] device and [admin] token before starting."
fi

mkdir -p data/snapshots models
./scripts/download_models.sh

echo
echo "Initialising database..."
uv run attendance init-db

cat <<'EOF'

== Next steps ==
  1. Edit config.toml (camera device, admin token, timezone)
  2. Add people:
       uv run attendance employee-add --code E001 --name "Asha Rao" --pin 1234
       uv run attendance enroll --code E001
  3. Verify separation:
       uv run attendance verify
  4. Run:
       uv run attendance serve --host 0.0.0.0 --port 8000
     Kiosk: http://localhost:8000/    Admin: http://localhost:8000/admin

For the kiosk machine (systemd units): see docs/DEPLOY.md
EOF
