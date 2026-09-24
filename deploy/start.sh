#!/usr/bin/env bash
set -euo pipefail

cd /app

# Start FastAPI in the background; Node is the public-facing process.
python3 -m uvicorn app.main:app --host 0.0.0.0 --port 8000 &
PY_PID=$!

cleanup() {
  kill "$PY_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

exec node gateway-node/server.js
