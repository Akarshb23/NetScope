#!/bin/sh
set -eu
cd "$(dirname "$0")"
test -f client/dist/index.html || { echo "Build client first. See README.md"; exit 1; }
cd backend
if [ ! -x .venv/bin/python ]; then python3 -m venv .venv; fi
.venv/bin/python -c "import psutil; assert 6 <= psutil.version_info[0] < 8" 2>/dev/null || .venv/bin/python -m pip install -r requirements.txt
exec .venv/bin/python -m app.main --open
