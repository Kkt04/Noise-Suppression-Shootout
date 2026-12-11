# Noise Suppression Shootout

**Question:** which speech denoiser works best at which noise level - and does denoising always help ASR?

Clean LibriSpeech utterances are mixed with ESC-50 noise at several SNRs, run through several denoisers, then scored with
objective metrics (STOI, SI-SDR, optional PESQ) **and** with Whisper WER. A Streamlit app lets you inspect results, listen
side by side, and run a blind A/B listening test.

> **Hypothesis to test (not assumed):** denoisers can make audio *sound* cleaner yet *increase* Whisper WER because of artifacts.
> `results/findings.md` is generated from the data and states whether the data supports this.
>
> *Evaluation study with open-source baselines. No models are trained.*

## Methods
| name | what | extra install |
|---|---|---|
| `noisy` | no denoising (baseline) | - |
| `noisereduce` | spectral gating (`noisereduce` package) | included |
| `spectral_subtraction` | small own baseline: over-subtraction + spectral floor | none |
| `rnnoise` | RNNoise via `pyrnnoise` | `pip install pyrnnoise` |
| `deepfilternet` | DeepFilterNet | `pip install deepfilternet` (needs torch) |

Methods whose dependency is missing are **skipped with a warning**; they never crash the pipeline.

## 1. Install
```bash
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
pip install pyrnnoise            # optional
pip install deepfilternet        # optional (pulls torch)
pip install pesq                 # optional (may need a C compiler)
```
ffmpeg is recommended (Whisper uses it): `sudo apt install ffmpeg` / `brew install ffmpeg`.

## 2. Get the data (manual - ~350 MB + ~600 MB)
1. **LibriSpeech test-clean**: https://www.openslr.org/12 -> `test-clean.tar.gz`. Extract so that `*.trans.txt` and `*.flac`
   files live somewhere under `data/clean/` (e.g. `data/clean/LibriSpeech/test-clean/...`).
2. **ESC-50**: https://github.com/karolpiczak/ESC-50 (download ZIP). Copy its `audio/` and `meta/` folders into `data/noise/`
   so you have `data/noise/audio/*.wav` and `data/noise/meta/esc50.csv`.

Check the licences/terms of both datasets yourself before redistributing anything.

## 3. Run
```bash
python -m src.run_all --skip-asr              # fast first result: STOI / SI-SDR (no Whisper)
python -m src.run_all --skip-prepare --asr-limit 10   # add Whisper on 10 clips as a quick test
python -m src.run_all --skip-prepare          # full run incl. Whisper WER (resumable, cached)
streamlit run app/streamlit_app.py
```
Stages can also be run one by one: `prepare_data`, `mix_noise`, `run_denoisers`, `metrics`, `asr_eval`, `aggregate`, `report`
(`python -m src.<name> [--config config.yaml]`). Everything is configured in `config.yaml` (SNRs, #clips, methods, Whisper size,
noise classes, seed). Whisper `base` on CPU is slow for 100 clips x 4 SNRs x methods - start with `--asr-limit`, or use a GPU /
`asr_backend: faster-whisper`.

### Try the pipeline without any download (synthetic data)
```bash
python -m src.make_demo_data && python -m src.run_all --config config.demo.yaml --skip-asr
NS_CONFIG=config.demo.yaml streamlit run app/streamlit_app.py
```
Demo audio is synthetic tones, **not speech**: use it only to check that the plumbing works, never to draw conclusions.

## 4. Outputs
- `results/metrics.csv` per clip x method x SNR; `results/asr.csv` transcripts + WER/CER
- `results/summary.csv` mean + 95% bootstrap CI; `results/stats.csv` paired WER differences (bootstrap CI + Wilcoxon)
- `results/charts/*.png`, `results/findings.md` (auto-generated), `results/listening_test.csv` (from the app)

## 5. App pages
Overview - Results Explorer (filters, CI charts, per-category table) - Listen & Compare (players, waveform, spectrogram, word diff
vs reference) - Blind Listening Test (hidden method names, randomised A/B, artifact tags, win-rate, agreement with STOI) - Findings.

## 6. Tests
`python -m pytest -q` (SNR accuracy, metric sanity, denoiser lengths, end-to-end smoke test on synthetic data, ASR-stage plumbing
with a fake transcriber, all app pages render).

## Key findings
_Fill this in from `results/findings.md` after your real run. Do not copy numbers from anywhere else._

## Limitations
Small sample; synthetic mixing (ESC-50 clips are short and looped); one ASR model; objective metrics are proxies; WER is the
mean of per-utterance WERs.

## Implementation status
| feature | status | notes |
|---|---|---|
| data prep, noise mixing (exact SNR, tested) | implemented + tested | tested on synthetic data and unit tests |
| noisereduce, spectral_subtraction, RNNoise | implemented + tested | RNNoise tested via pyrnnoise on Linux |
| DeepFilterNet | implemented, **untested** | written to its documented API; verify on your machine |
| STOI, SI-SDR | implemented + tested | |
| PESQ | optional, **untested** | NaN if `pesq` missing |
| DNSMOS | **not implemented** | needs external ONNX model download |
| Whisper ASR stage (WER/CER, caching) | implemented; plumbing tested with a fake transcriber, **Whisper itself never run here** | first real run is on you |
| aggregate (bootstrap CI, Wilcoxon, charts), findings.md | implemented + tested | |
| Streamlit app (5 pages, blind test) | implemented + tested headlessly | audio playback not checked in a real browser |
# Noise-Suppression-Shootout
