# Project Status — Noise Suppression Shootout

_Last audited: 2026-12-11_

## What Works (Completed & Verified Data)

| Component | Status | Details |
|---|---|---|
| Clean Speech Selection (`src/prepare_data.py`) | Working | `data/clips.csv` has **100** LibriSpeech `test-clean` clips (2.0–15.0s, seed 42). |
| Noise Mixing (`src/mix_noise.py`) | Working | `data/noisy/` and `data/manifest.csv` contain **400** mixed clips (100 clips × 4 SNRs: 0, 5, 10, 20 dB) using 2,000 WAVs in `data/noise/`. |
| Denoising: `noisereduce` (`src/denoisers.py`) | Working | **400** denoised WAVs generated in `outputs/noisereduce/{0,5,10,20}/`. |
| Denoising: `spectral_subtraction` (`src/denoisers.py`) | Working | **400** denoised WAVs generated in `outputs/spectral_subtraction/{0,5,10,20}/`. |
| Objective Metrics (`src/metrics.py`) | Working (partial metrics) | `results/metrics.csv` has **1,200** rows (3 methods × 100 clips × 4 SNRs) with **STOI** and **SI-SDR**. |
| Whisper ASR (`src/asr_eval.py`) | Partially completed | `results/asr.csv` has **130** rows (10 clips × 3 methods × 4 SNRs + 10 clean references). Remaining 90 clips have not been transcribed. |
| Aggregation & Charts (`src/aggregate.py`) | Working | `results/summary.csv`, `results/stats.csv`, `results/summary_by_category.csv`, and 5 PNG charts in `results/charts/` are generated. |
| Research Report (`src/report.py`) | Working | `results/findings.md` is auto-generated from the CSVs. |

## What Is Incomplete, Unavailable, or Needs Fixing

| Component | Issue | Impact |
|---|---|---|
| `rnnoise` (`pyrnnoise`) | Dependency not installed | Skipped by `run_denoisers.py`; no audio or metrics generated. |
| `deepfilternet` | Dependency (`deepfilternet` / `torch`) not installed | Skipped by `run_denoisers.py`; no audio or metrics generated. |
| `pesq` metric | Dependency not installed (needs C compiler) | `pesq` column in `results/metrics.csv` and `results/summary.csv` is empty (`NaN`). |
| Whisper ASR (remaining 90 clips) | SSL certificate verification error when downloading model on this machine | Only 10 of 100 clips have WER/CER scores; `stats.csv` and WER tables reflect `n=10` per cell. |
| ESC-50 Noise Categories | `data/noise/meta/esc50.csv` is missing and WAVs are directly in `data/noise/` rather than `data/noise/audio/` | `noise_catalog()` fell back to parent folder name, so `noise_category` is `"noise"` for all 400 manifest rows and `summary_by_category.csv` has only one category (`noise`). |
| Python Environment (`pandas` / `pytest`) | `/usr/local/bin/python3` (3.12) is missing `python-dateutil`, causing `import pandas` and `pytest` to fail. | Existing test suite cannot run until `python-dateutil` (or a clean `.venv`) is installed. |
| Streamlit Dashboard (`app/streamlit_app.py`) | `streamlit` is not installed in the Python environment; basic Streamlit UI lacks 3D audio orb, smooth animations, interactive waveform/spectrograms, and modern design. | Dashboard cannot currently be launched and does not meet the interactive research lab UX goals. |
| Blind Listening Test (`results/listening_test.csv`) | Not yet created | No human listening evaluations recorded yet. |
