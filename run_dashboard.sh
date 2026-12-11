#!/usr/bin/env bash
# Launch the Noise Suppression Shootout React/Next.js dashboard (port 3000)
set -e

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT_DIR/web"

echo "Starting Noise Shootout dashboard on http://localhost:3000 ..."
if [ -d ".next" ]; then
  npm run start
else
  npm run dev
fi
