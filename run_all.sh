#!/usr/bin/env bash
# Full pipeline then open the app.   Usage: ./run_all.sh [--skip-asr]
set -e
python -m src.run_all "$@"
streamlit run app/streamlit_app.py
