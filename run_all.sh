#!/usr/bin/env bash
# Full pipeline then open the React/Next.js dashboard.   Usage: ./run_all.sh [--skip-asr]
set -e
python3 -m src.run_all "$@"
./run_dashboard.sh
