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
| Aggregation & Charts (`src/aggregate.py`) | Implemented + Run | `results/summary.csv` (16 rows), `results/stats.csv` (24 rows), `results/summary_by_category.csv` (4 rows), and 5 PNG charts in `results/charts/`. |
| Error Analysis (`src/analysis.py`) | Implemented + Run | `results/worst_cases.csv` (20), `results/by_category.csv`, `results/error_types.csv` (16), `results/confused_words.csv` (60), `results/artifact_catalogue.md`, `results/samples/`, and Spearman correlation (`rho = -0.130`, `n = 1200`). |
| Research Report (`src/report.py`) | Implemented + Run | `results/findings.md` auto-generated from all CSVs. |
| Next.js Dashboard (`web/`) | Implemented + Built | 5 pages (`/`, `/results`, `/compare`, `/blind-test`, `/findings`) + 8 built-in API Route Handlers (`web/src/app/api/*`); `npm run build` passes. |
| Blind Listening Test (`results/listening_test.csv`) | Implemented + Partial | 1 response recorded from 1 rater; ready for multi-rater study. |

## What Is Skipped or Unavailable (Honest Limitations)

| Component | Status | Exact Reason |
|---|---|---|
| `deepfilternet` | Skipped | `pip install deepfilternet` failed during metadata generation: `Cargo, the Rust package manager, is not installed or is not on PATH. This package requires Rust and Cargo to compile extensions.` |
| ESC-50 Noise Categories | Collapsed to `"noise"` | `data/noise/meta/esc50.csv` is absent and WAVs sit directly in `data/noise/`, so `noise_catalog()` fell back to parent folder name (`"noise"`). |
| DNSMOS | Not implemented | Requires external ONNX model download; out of scope. |
