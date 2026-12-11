# Noise Suppression Shootout — Interactive Audio Research Lab

**Research Question:** *Does removing background noise always improve speech recognition?*

Noise Suppression Shootout is an open-source **evaluation and benchmarking study** (no models are trained). It measures how different noise suppression algorithms affect both **human-perceived speech quality** and **machine speech recognition (Whisper ASR)**.

> **Core Hypothesis to Test:** Noise suppressors can make audio *sound* cleaner to human ears while accidentally introducing subtle distortions ("artifacts") that **increase Whisper's Word Error Rate (WER)**. All conclusions are computed directly from your local experiment CSVs—never assumed or fabricated.

---

## How the Experiment Works (Beginner-Friendly Guide)

1. **Start with Clean Speech** — Select 100 studio-clean human speech recordings from **LibriSpeech `test-clean`** (2–15 seconds each, paired with verified human transcripts).
2. **Add Real-World Background Noise** — Mix the clean speech with background sounds across **all 50 ESC-50 classes** (**42 distinct classes** appear in `data/manifest.csv`, grouped into 5 major semantic groups: `animals`, `natural_soundscapes`, `human_nonspeech`, `domestic`, `urban`).
3. **Test Multiple Noise Levels (SNR)** — Create 400 noisy mixtures at **0, 5, 10, and 20 dB SNR**.
   - *What is SNR?* **Signal-to-Noise Ratio** tells us how loud the voice is compared to the noise. `0 dB` means the noise is just as loud as the speech; `20 dB` means the speech is much louder.
4. **Run Noise Suppressors** — Process the 400 noisy recordings through each available denoiser (`noisereduce`, `spectral_subtraction`, and optionally `rnnoise` / `deepfilternet`). Missing dependencies are skipped safely.
5. **Compare the Audio Side-by-Side** — Listen to the original clean, noisy, and denoised recordings and inspect their waveforms and spectrograms.
6. **Measure Quality & Intelligibility** — Score every clip against the clean original using objective metrics:
   - **STOI (0 to 1, higher is better):** Measures how understandable the words remain.
   - **SI-SDR (dB, higher is better):** Measures how closely the denoised waveform matches the clean recording.
   - **PESQ (optional, higher is better):** ITU perceptual quality score (requires optional `pesq` C package).
7. **Run Whisper Speech Recognition (ASR)** — Transcribe clean, noisy, and denoised audio with OpenAI Whisper and measure **WER** (Word Error Rate — percentage of words Whisper got wrong; **lower is better**).
8. **Generate Statistics, Charts & Findings** — Compute 95% bootstrap confidence intervals, paired Wilcoxon tests, interactive charts, and an auto-generated `results/findings.md` report.

---

## Architecture Overview

The project pairs the **Python evaluation pipeline (`src/*.py`)** with a **standalone Next.js / React Research Lab (`web/`)** that reads your local CSVs, Markdown report, and audio files directly via built-in Next.js API Route Handlers (`web/src/app/api/*`, no database or separate API server required):

```text
src/*.py (Python Pipeline) ──▶ data/ & outputs/ & results/*.csv + findings.md
                                              │
                                              ▼
                       web/ Next.js App + Built-in API (Port 3000)
                       • Overview (/) — Flower-Meadow Hero + 3D Audio Orb
                       • Results Explorer (/results) — Recharts + 95% CI + Heatmap
                       • Listen & Compare (/compare) — ASCII Voice Orb + Waveforms + Spectrograms
                       • Blind Listening Test (/blind-test) — Randomized A/B + Win Rates
                       • Methodology & Findings (/findings) — Setup + Live Charts + Report
```

*(The Next.js dashboard in `web/` is strictly a **viewer** of the generated CSVs and audio files; all audio mixing, denoising, metric scoring, Whisper ASR evaluation, and statistical analysis live in `src/`.)*

### Dashboard Pages
1. **Overview (`/`):** Flower-meadow hero with an interactive 3D Audio Orb, live experiment counters, a smooth 4-step pipeline explanation, and honest method/metric status.
2. **Results Explorer (`/results`):** Interactive filters (Method, SNR, Noise Category), WER vs SNR, Delta-WER heatmap, STOI & SI-SDR charts with 95% bootstrap confidence intervals, comparison tables, and CSV downloads.
3. **Listen & Compare (`/compare`):** Side-by-side audio players for available methods, reactive ASCII Voice Orb, live waveforms, interactive FFT spectrograms, objective metrics, and word-level Whisper transcript diffs.
4. **Blind Listening Test (`/blind-test`):** Randomized A/B listening experiment with hidden method names, artifact tags, preference win rates, and human-vs-STOI agreement saved to `results/listening_test.csv`.
5. **Methodology & Findings (`/findings`):** Dataset, noise conditions, methods, evaluation metrics, live summary charts, tested/skipped status cards, and the rendered `results/findings.md` report.

---

## Current Project Status

See [`PROJECT_STATUS.md`](PROJECT_STATUS.md) for the full breakdown:
- **Evaluated & Committed (`results/`):**
  - **100** clean LibriSpeech clips × **4** SNRs (`0, 5, 10, 20 dB`) = **400** noisy mixtures across **42** ESC-50 classes (**5** major groups).
  - **Methods run:** `noisy` (baseline), `noisereduce`, `spectral_subtraction`, `rnnoise` (`pyrnnoise`).
  - **Metrics (`results/metrics.csv`):** **1,600** rows with **STOI**, **SI-SDR**, and **PESQ** (`pesq 0.0.4`).
  - **Whisper ASR (`results/asr.csv`):** **1,700** rows (100 `clean` + 400 × 4 methods; `whisper base`).
  - **Aggregates & stats:** `results/summary.csv` (**16** rows), `results/stats.csv` (**24** rows), `results/summary_by_category.csv` (**20** rows).
  - **Error analysis (`src/analysis.py`):** `results/worst_cases.csv` (**20**), `results/by_category.csv` (**15**), `results/error_types.csv` (**16**), `results/confused_words.csv` (**60**), `results/artifact_catalogue.md`, and `results/samples/`.
  - **Human listening test:** **2** responses recorded in `results/listening_test.csv` from **2** raters (not conclusive; requires ≥5 raters and ≥50 responses).
- **Skipped / Not Implemented & Why:**
  - `deepfilternet`: `pip install deepfilternet` (`0.5.6`) downgraded `numpy` to `1.26.4` and `packaging` to `23.2` (breaking `pandas 3.1.2`, `scipy 1.18.1`, `librosa 1.0.1`, `pytest 9.2.0`) and failed import with `ModuleNotFoundError: No module named 'torchaudio'`. Left skipped and uninstalled.
  - `DNSMOS`: Not implemented (out of scope; requires external ONNX model download).
  - Raw datasets (`data/clean/`, `data/noise/`, `data/noisy/`) and full denoised audio (`outputs/`) are **git-ignored** to keep the repository lightweight.

### Dashboard Previews

| Overview | Results Explorer | Blind Listening Test |
|---|---|---|
| ![Overview](docs/dashboard_overview.png) | ![Results Explorer](docs/dashboard_results.png) | ![Blind Listening Test](docs/dashboard_blind_test.png) |

---

## Key Findings (From `results/findings.md`, n = 100 clips per cell)

- **Clean-speech Whisper WER:** **9.6%** (`n = 100`).
- **Hypothesis Verdict (Supported):** Denoising **significantly increased** Whisper WER relative to the unprocessed `noisy` baseline in **9 of 12** `(method, SNR)` pairs (95% bootstrap CI of paired difference strictly above 0):
  - `noisereduce` hurt WER at every SNR: **+12.7 pts** `[+8.7, +16.7]` at 0 dB (`p < 0.001`), **+8.5 pts** `[+5.3, +11.9]` at 5 dB (`p < 0.001`), **+7.5 pts** `[+5.1, +10.1]` at 10 dB (`p < 0.001`), and **+4.5 pts** `[+2.5, +6.8]` at 20 dB (`p < 0.001`).
  - `rnnoise` hurt WER at every SNR: **+5.9 pts** `[+1.5, +10.1]` at 0 dB (`p < 0.001`), **+4.8 pts** `[+1.8, +7.8]` at 5 dB (`p = 0.001`), **+5.5 pts** `[+2.7, +8.4]` at 10 dB (`p < 0.001`), and **+2.1 pts** `[+0.9, +3.5]` at 20 dB (`p = 0.003`).
  - `spectral_subtraction` hurt WER at 0 dB (**+7.9 pts** `[+1.2, +17.6]`, `p = 0.007`), and showed **no significant change** at 5 dB (`+0.9 pts [-1.1, +2.9]`, `p = 0.126`), 10 dB (`+0.7 pts [-0.4, +2.0]`, `p = 0.231`), or 20 dB (`-0.2 pts [-0.9, +0.5]`, `p = 0.689`).
- **PESQ vs WER Paradox:** `rnnoise` achieved the highest PESQ at 0, 5, and 10 dB (`1.506`, `1.704`, `1.963` vs `noisy` `1.196`, `1.352`, `1.595`), yet worsened Whisper WER (`31.4%`, `21.1%`, `17.9%` vs `noisy` `25.5%`, `16.4%`, `12.4%`) and scored lower STOI (`0.600`–`0.651`).
- **Objective Metrics vs ASR Agreement:** Spearman rank correlation between `delta_stoi` (`stoi_denoised - stoi_noisy`) and `delta_wer` (`wer_denoised - wer_noisy`) across all denoised clips is **weak** (**rho = -0.130**, 95% bootstrap CI `[-0.186, -0.075]`, `p = 6.56e-06`, `n = 1200`). Negative `rho` means: when STOI improves more, WER tends to improve (or worsen less). Per method (`n = 400` each): `spectral_subtraction` `rho = -0.166 [-0.272, -0.052]`, `noisereduce` `rho = -0.091 [-0.192, 0.009]`, `rnnoise` `rho = +0.103 [-0.003, +0.216]`.

## Limitations

- **Sample size:** 100 utterances per `(method, SNR)` cell; individual category/clip extremes can have wide intervals.
- **Synthetic noise mixing:** ESC-50 clips (short, looped if needed) are mixed additively across all 50 ESC-50 classes (42 distinct classes sampled in `data/manifest.csv`, including non-office sounds such as animals and outdoor scenes); real-world call-centre audio, reverberation, and microphone coloration differ.
- **Single ASR model:** Only Whisper `base` (`openai-whisper`) was evaluated; larger or fine-tuned ASR models may behave differently.
- **Small human listening test:** Only 2 responses from 2 raters exist so far; not yet conclusive (requires ≥5 raters and ≥50 responses).
- **Objective metrics are proxies:** STOI, SI-SDR, and PESQ do not fully predict either human preference or ASR accuracy.
- **Evaluation only:** No denoising or ASR models were trained.

## Dataset Licences

Raw datasets are not committed to this repository; download them yourself and check their terms:
- **LibriSpeech (`test-clean`):** [OpenSLR 12](https://www.openslr.org/12) — **CC BY 4.0**
- **ESC-50:** [karolpiczak/ESC-50](https://github.com/karolpiczak/ESC-50) — **CC BY-NC 3.0**

---

## Quick Start on macOS

### 1. Prerequisites
- **Python 3.10+** (`python3 --version`)
- **Node.js 18+ & npm** (`node --version && npm --version`)
- **ffmpeg** (recommended for Whisper):
  ```bash
  brew install ffmpeg
  ```

### 2. Install Python Dependencies
```bash
# Create and activate a virtual environment
python3 -m venv .venv
source .venv/bin/activate

# Install core pipeline dependencies
pip install -r requirements.txt

# Optional denoisers & metrics (pipeline skips them gracefully if omitted)
pip install pyrnnoise       # RNNoise
pip install deepfilternet   # DeepFilterNet (pulls PyTorch)
pip install pesq            # PESQ metric (requires Xcode Command Line Tools)
```

### 3. Install Frontend Dependencies
```bash
cd web
npm install
npm run build
cd ..
```

---

## Launching the Interactive Dashboard

### Option A: One-Command Launcher (Recommended)
```bash
chmod +x run_dashboard.sh
./run_dashboard.sh
```
Then open **[http://localhost:3000](http://localhost:3000)** in your browser.

### Option B: Development Mode
```bash
cd web
npm run dev
```
Open **[http://localhost:3000](http://localhost:3000)**.

---

## Running the Experiment Pipeline

This repository commits generated evaluation outputs in `results/` (CSVs, charts, `findings.md`, `artifact_catalogue.md`, and the 5 worst-case WAV samples in `results/samples/`). Raw datasets (`data/clean/`, `data/noise/`), mixed audio (`data/noisy/`), and full denoised audio (`outputs/`) are **git-ignored** to keep the repository lightweight. You do **not** need to re-run the pipeline just to inspect the results in the dashboard (note: full-clip playback in `/compare` requires local `data/` & `outputs/`).

If you want to run or extend the experiment yourself:

```bash
# 1. Fast run without Whisper ASR (computes STOI & SI-SDR, summaries, charts, findings.md)
python3 -m src.run_all --skip-asr

# 2. Quick Whisper ASR test on the first 10 clips (resumable & cached)
python3 -m src.run_all --skip-prepare --asr-limit 10

# 3. Full run including Whisper ASR on all 100 clips
python3 -m src.run_all --skip-prepare

# 4. Run pipeline + automatically launch the React dashboard
./run_all.sh --skip-asr
```

### Run Individual Pipeline Stages
```bash
python3 -m src.prepare_data --config config.yaml
python3 -m src.mix_noise --config config.yaml
python3 -m src.run_denoisers --config config.yaml
python3 -m src.metrics --config config.yaml
python3 -m src.asr_eval --config config.yaml --limit 10
python3 -m src.aggregate --config config.yaml
python3 -m src.report --config config.yaml
```

### Test With Synthetic Demo Data (No Downloads Required)
```bash
python3 -m src.make_demo_data
python3 -m src.run_all --config config.demo.yaml --skip-asr
NS_CONFIG=config.demo.yaml python3 api/server.py --port 8000
```

---

## How to Interpret the Results

| Metric | What It Measures | Better Direction |
|---|---|---|
| **STOI** | Speech intelligibility (0.0 to 1.0) | **Higher is better** |
| **SI-SDR** | Waveform fidelity vs clean speech (dB) | **Higher is better** |
| **WER** | Whisper Word Error Rate (%) | **Lower is better** |
| **Delta-WER** | `Denoised WER - Noisy WER` (percentage points) | **Negative is better** (positive means denoising hurt ASR) |
| **95% Bootstrap CI** | Uncertainty range across clips | Narrower = more certain; if Delta-WER CI crosses `0`, the change is not statistically significant |

---

## Running Tests

```bash
# Python unit & smoke tests (inside your activated .venv)
python3 -m pytest -q

# Frontend TypeScript & production build check
cd web && npm run build
```
