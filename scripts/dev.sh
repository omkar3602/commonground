#!/bin/bash
# Starts everything. `dev.sh` is for this computer only; `dev.sh phone` also lets phones on the same Wi-Fi connect.
set -euo pipefail
cd "$(dirname "$0")/.."
HOST=127.0.0.1; IP=localhost
if [ "${1:-}" = phone ]; then HOST=0.0.0.0; IP=$(ipconfig getifaddr en0); fi
NEW=0; [ -d .local/pg ] || NEW=1
./scripts/db.sh start >/dev/null 2>&1 || true
if [ $NEW = 1 ]; then ./scripts/db.sh load commonground; else ./scripts/db.sh update; fi
.local/bin/redis-cli -p 6390 ping >/dev/null 2>&1 || ./scripts/redis.sh start
.venv/bin/uvicorn app.main:app --app-dir server --host $HOST --port 8100 --workers 2 --log-level warning &
trap 'kill %1; ./scripts/redis.sh stop; ./scripts/db.sh stop' EXIT
(cd mobile && EXPO_PUBLIC_API_URL=http://$IP:8100 npx expo start)
