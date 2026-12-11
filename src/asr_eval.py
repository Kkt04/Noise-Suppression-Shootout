"""Step 5: Whisper transcription + WER/CER for clean, noisy and every denoised version (resumable)."""
from __future__ import annotations

import argparse
import os

import jiwer
import numpy as np
import pandas as pd
from tqdm import tqdm

from .utils import Paths, get_logger, load_audio, load_config, normalize_text

log = get_logger("asr_eval")


def _configure_ssl_certs() -> None:
    """Use certifi CA bundle if SSL_CERT_FILE is not set (fixes macOS python.org SSL errors)."""
    if "SSL_CERT_FILE" not in os.environ:
        try:
            import certifi
            ca = certifi.where()
            os.environ["SSL_CERT_FILE"] = ca
            os.environ.setdefault("REQUESTS_CA_BUNDLE", ca)
        except Exception:
            pass


def get_transcriber(cfg: dict):
    _configure_ssl_certs()
    backend, name = cfg.get("asr_backend", "whisper"), cfg.get("whisper_model", "base")
    model_path = cfg.get("whisper_model_path") or name
    try:
        if backend == "faster-whisper":
            from faster_whisper import WhisperModel
            m = WhisperModel(model_path, compute_type="int8")

            def tr(y):
                segs, _ = m.transcribe(y, language="en", beam_size=1)
                return " ".join(s.text for s in segs)
        else:
            import torch
            import whisper
            m = whisper.load_model(model_path)
            fp16 = torch.cuda.is_available()

            def tr(y):
                return m.transcribe(y.astype(np.float32), language="en", fp16=fp16)["text"]
        return tr
    except Exception as e:
        msg = str(e)
        if any(k in msg for k in ("SSL", "CERTIFICATE_VERIFY_FAILED", "URLError", "urlopen")):
            raise RuntimeError(
                f"Whisper model download failed with SSL/network error: {e}\n"
                "Fix on macOS:\n"
                "  1) Run: pip install --upgrade certifi && export SSL_CERT_FILE=$(python3 -c 'import certifi; print(certifi.where())')\n"
                "  2) Or run: '/Applications/Python 3.12/Install Certificates.command'\n"
                "  3) Or set `asr_backend: faster-whisper` or `whisper_model_path: ~/.cache/whisper/base.pt` in config.yaml."
            ) from e
        raise


def score(ref: str, hyp: str) -> tuple[float, float]:
    ref, hyp = normalize_text(ref), normalize_text(hyp)
    if not ref:
        return float("nan"), float("nan")
    if not hyp:
        return 1.0, 1.0
    return float(jiwer.wer(ref, hyp)), float(jiwer.cer(ref, hyp))


def main(cfg: dict, limit: int | None = None) -> pd.DataFrame:
    paths, sr = Paths(cfg), cfg["sample_rate"]
    manifest = pd.read_csv(paths.manifest)
    if limit:
        keep = manifest["clip"].drop_duplicates().head(limit)
        manifest = manifest[manifest["clip"].isin(keep)]
    done = pd.read_csv(paths.asr_csv) if paths.asr_csv.exists() else pd.DataFrame(
        columns=["method", "clip", "snr", "reference", "hypothesis", "wer", "cer"])
    seen = {(r.method, r.clip, r.snr) for r in done.itertuples()}  # NaN snr for clean never matches -> use -1
    seen = {(m, c, -1 if pd.isna(s) else int(s)) for m, c, s in seen}

    jobs = []  # (method, clip, snr, path, transcript)
    for r in manifest.drop_duplicates("clip").to_dict("records"):
        jobs.append(("clean", r["clip"], -1, paths.abs(r["clean_path"]), r["transcript"]))
    for method in [m for m in cfg["methods"] if m != "clean"]:
        for r in manifest.to_dict("records"):
            p = paths.audio_path(method, r)
            if p.exists():
                jobs.append((method, r["clip"], int(r["snr"]), p, r["transcript"]))
    jobs = [j for j in jobs if (j[0], j[1], j[2]) not in seen]
    log.info("%d ASR jobs to run (%d already cached)", len(jobs), len(seen))
    if not jobs:
        return done

    tr = get_transcriber(cfg)
    rows = done.to_dict("records")
    paths.results.mkdir(parents=True, exist_ok=True)
    for i, (method, clip, snr, p, ref) in enumerate(tqdm(jobs, desc="whisper")):
        hyp = tr(load_audio(p, sr)).strip()
        w, c = score(ref, hyp)
        rows.append(dict(method=method, clip=clip, snr=np.nan if snr == -1 else snr,
                         reference=ref, hypothesis=hyp, wer=w, cer=c))
        if (i + 1) % 25 == 0:
            pd.DataFrame(rows).to_csv(paths.asr_csv, index=False)
    out = pd.DataFrame(rows)
    out.to_csv(paths.asr_csv, index=False)
    log.info("Wrote %s", paths.asr_csv)
    return out


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--config", default="config.yaml")
    ap.add_argument("--limit", type=int, default=None, help="only first N clips (quick test)")
    a = ap.parse_args()
    main(load_config(a.config), a.limit)
