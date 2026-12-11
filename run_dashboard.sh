#!/usr/bin/env bash
# Launch the Python API server (port 8000) and Next.js dashboard (port 3000)
set -e

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT_DIR"

cleanup() {
  echo ""
  echo "Stopping Noise Shootout servers..."
  [ -n "$API_PID" ] && kill "$API_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

echo "Starting Python API on http://127.0.0.1:8000 ..."
python3 api/server.py --port 8000 &
API_PID=$!

sleep 1
echo "Starting Next.js dashboard on http://localhost:3000 ..."
cd "$ROOT_DIR/web"
if [ -d ".next" ]; then
  npm run start
else
  npm run dev
fi
