"""Run the whole pipeline:  python -m src.run_all [--config config.yaml] [--skip-asr] [--asr-limit N]"""
from __future__ import annotations

import argparse

from . import aggregate, analysis, asr_eval, metrics, mix_noise, prepare_data, report, run_denoisers
from .utils import get_logger, load_config

log = get_logger("run_all")

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--config", default="config.yaml")
    ap.add_argument("--skip-asr", action="store_true", help="skip Whisper (WER) stage")
    ap.add_argument("--asr-limit", type=int, default=None, help="ASR on first N clips only")
    ap.add_argument("--skip-prepare", action="store_true", help="reuse existing clips.csv / noisy audio")
    a = ap.parse_args()
    cfg = load_config(a.config)
    if not a.skip_prepare:
        prepare_data.main(cfg)
        mix_noise.main(cfg)
    run_denoisers.main(cfg)
    metrics.main(cfg)
    if not a.skip_asr:
        asr_eval.main(cfg, a.asr_limit)
    aggregate.main(cfg)
    analysis.main(cfg)
    report.main(cfg)
    log.info("Done. Open the app: streamlit run app/streamlit_app.py")
