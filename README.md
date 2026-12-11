# Noise Suppression Shootout — Interactive Audio Research Lab

**Research Question:** *Does removing background noise always improve speech recognition?*

Noise Suppression Shootout is an open-source **evaluation and benchmarking study** (no models are trained). It measures how different noise suppression algorithms affect both **human-perceived speech quality** and **machine speech recognition (Whisper ASR)**.

> **Core Hypothesis to Test:** Noise suppressors can make audio *sound* cleaner to human ears while accidentally introducing subtle distortions ("artifacts") that **increase Whisper's Word Error Rate (WER)**. All conclusions are computed directly from your local experiment CSVs—never assumed or fabricated.

---

## How the Experiment Works (Beginner-Friendly Guide)

1. **Start with Clean Speech** — Select 100 studio-clean human speech recordings from **LibriSpeech `test-clean`** (2–15 seconds each, paired with verified human transcripts).
2. **Add Real-World Background Noise** — Mix the clean speech with background sounds (rain, engines, keyboards, vacuum cleaners, etc.) from **ESC-50**.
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

The project separates the **Python evaluation pipeline** from the **Interactive Research Lab UI**, using your local CSVs and audio files as the single source of truth (no database required):

```text
src/*.py (Python Pipeline) ──▶ data/ & outputs/ & results/*.csv + findings.md
                                              │
                                              ▼
                                 api/server.py (Port 8000)
                                 Serves CSVs, audio streams,
                                 and saves listening_test.csv
                                              │
                                              ▼
                                 web/ Next.js App (Port 3000)
                                 • Overview + 3D Reactive Audio Orb
                                 • Results Explorer (Recharts + CI)
                                 • Listen & Compare (Waveforms + Spectrograms)
                                 • Blind Listening Test (A/B + Win Rates)
                                 • Findings Report
```

*(The interactive dashboard is built with **Next.js / React + TypeScript + Tailwind CSS + Three.js + Recharts**, served alongside `api/server.py`.)*

### Dashboard Pages
1. **Overview (`/`):** Hero with an interactive 3D Audio Orb that reacts to audio playback, live experiment counters, a 4-step visual pipeline explanation, and honest method/metric status.
2. **Results Explorer (`/results`):** Interactive filters (Method, SNR, Noise Category), WER vs SNR, Delta-WER heatmap, STOI & SI-SDR charts with 95% bootstrap confidence intervals, and CSV downloads.
3. **Listen & Compare (`/compare`):** Side-by-side audio players for available methods, live waveforms, interactive FFT spectrograms, objective metrics, and word-level Whisper transcript diffs.
4. **Blind Listening Test (`/blind-test`):** Randomized A/B listening experiment with hidden method names, artifact tags, preference win rates, and human-vs-STOI agreement saved to `results/listening_test.csv`.
5. **Findings (`/findings`):** Renders `results/findings.md` with clear separation of tested methods, skipped methods, and unavailable/partial metrics.

---

## Current Project Status

See [`PROJECT_STATUS.md`](PROJECT_STATUS.md) for the full audit:
- **Completed:** 100 clean clips, 2,000 noise WAVs, 400 noisy mixtures, `noisereduce` (400 WAVs), `spectral_subtraction` (400 WAVs), 1,200 quality metric rows (`STOI`, `SI-SDR`), 130 Whisper ASR rows (10 clips evaluated), `summary.csv`, `stats.csv`, charts, and `results/findings.md`.
- **Skipped / Incomplete:** `rnnoise` and `deepfilternet` (missing optional packages), `pesq` (missing package), and the remaining 90 Whisper clips (blocked by local SSL certificate error during model download).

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

### Option B: Two Terminals (Development Mode)
**Terminal 1 — Start the Python API:**
```bash
python3 api/server.py --port 8000
```

**Terminal 2 — Start the Next.js Frontend:**
```bash
cd web
npm run dev
```
Open **[http://localhost:3000](http://localhost:3000)**.

---

## Running the Experiment Pipeline

Your repository already contains generated data in `data/`, `outputs/`, and `results/`. You do **not** need to re-run the pipeline just to use the dashboard.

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
