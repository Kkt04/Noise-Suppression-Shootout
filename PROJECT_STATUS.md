# Project Status — Noise Suppression Shootout

_Last updated: 2026-12-11_

## What Works (Completed & Verified Data)

| Component | Status | Details |
|---|---|---|
| Clean Speech Selection (`src/prepare_data.py`) | Implemented + Run | `data/clips.csv` has **100** LibriSpeech `test-clean` clips (2.0–15.0s, seed 42). |
| Noise Mixing (`src/mix_noise.py`) | Implemented + Run | `data/noisy/` and `data/manifest.csv` contain **400** mixed clips (100 clips × 4 SNRs: 0, 5, 10, 20 dB) using 2,000 WAVs in `data/noise/`. |
| Denoising: `noisereduce` (`src/denoisers.py`) | Implemented + Run | **400** denoised WAVs generated in `outputs/noisereduce/{0,5,10,20}/`. |
| Denoising: `spectral_subtraction` (`src/denoisers.py`) | Implemented + Run | **400** denoised WAVs generated in `outputs/spectral_subtraction/{0,5,10,20}/`. |
| Denoising: `rnnoise` (`src/denoisers.py`) | Implemented + Run | Installed `pyrnnoise`; **400** denoised WAVs generated in `outputs/rnnoise/{0,5,10,20}/`. |
| Objective Metrics (`src/metrics.py`) | Implemented + Run | `results/metrics.csv` has **1,600** rows (4 methods × 100 clips × 4 SNRs) with **STOI**, **SI-SDR**, and **PESQ** (`pesq 0.0.4`). |
| Whisper ASR (`src/asr_eval.py`) | Implemented + Run | `results/asr.csv` has **1,700** rows (100 `clean` + 400 × 4 methods); `certifi` SSL auto-config + `whisper_model_path` / `faster-whisper` fallback added. |
| Aggregation & Charts (`src/aggregate.py`) | Implemented + Run | `results/summary.csv` (16 rows), `results/stats.csv` (24 rows), `results/summary_by_category.csv` (20 rows across 5 ESC-50 major groups), and 5 PNG charts in `results/charts/`. |
| Error Analysis (`src/analysis.py`) | Implemented + Run | `results/worst_cases.csv` (20), `results/by_category.csv` (15), `results/error_types.csv` (16), `results/confused_words.csv` (60), `results/artifact_catalogue.md`, `results/samples/`, and Spearman correlation (`rho = -0.130`, 95% CI `[-0.186, -0.075]`, `p = 6.56e-06`, `n = 1200`). |
| Research Report (`src/report.py`) | Implemented + Run | `results/findings.md` auto-generated from all CSVs. |
| Next.js Dashboard (`web/`) | Implemented + Built | 5 pages (`/`, `/results`, `/compare`, `/blind-test`, `/findings`) + 8 built-in API Route Handlers (`web/src/app/api/*`); `npm run build` passes. |
| Blind Listening Test (`results/listening_test.csv`) | Implemented + Partial | **2** responses recorded from **2** raters (not conclusive; requires ≥5 raters and ≥50 responses). |
| Test Suite (`tests/`, `web/`) | Verified | `.venv/bin/python -m pytest -q`: **14 passed, 1 skipped**; `cd web && npm run build`: **passed**. |

## What Is Skipped or Unavailable (Honest Limitations)

| Component | Status | Exact Reason |
|---|---|---|
| `deepfilternet` | Skipped | After installing Rust (`rust 1.100.1`), `pip install deepfilternet` (`0.5.6`) downgraded `numpy` to `1.26.4` and `packaging` to `23.2` (breaking `pandas 3.1.2`, `scipy 1.18.1`, `librosa 1.0.1`, `pytest 9.2.0`) and failed import with `ModuleNotFoundError: No module named 'torchaudio'`. Left skipped and uninstalled so the rest of the pipeline stays intact. |
| ESC-50 Noise Categories | Fixed post-hoc (no re-mixing) | Originally collapsed to `"noise"` because `data/noise/meta/esc50.csv` was absent. `esc50.csv` was downloaded and all 400 `data/manifest.csv` rows + 1,600 `results/metrics.csv` rows were mapped to **42** distinct ESC-50 classes across **5** major groups (`animals`, `natural_soundscapes`, `human_nonspeech`, `domestic`, `urban`). `src/mix_noise.py` now raises an error if `meta/esc50.csv` is missing. |
| DNSMOS | Not implemented | Requires external ONNX model download; out of scope. |
