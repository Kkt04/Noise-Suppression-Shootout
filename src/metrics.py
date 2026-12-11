"""Step 4: objective metrics vs the clean reference: STOI, SI-SDR, PESQ (optional)."""
from __future__ import annotations

import argparse

import numpy as np
import pandas as pd
from pystoi import stoi
from tqdm import tqdm

from .utils import Paths, get_logger, load_audio, load_config

log = get_logger("metrics")


def si_sdr(ref: np.ndarray, est: np.ndarray, eps: float = 1e-8) -> float:
    """Scale-invariant SDR in dB (zero-mean, optimal scaling of the reference)."""
    ref = ref - ref.mean()
    est = est - est.mean()
    alpha = np.dot(est, ref) / (np.dot(ref, ref) + eps)
    target = alpha * ref
    noise = est - target
    return float(10 * np.log10((np.sum(target ** 2) + eps) / (np.sum(noise ** 2) + eps)))


def stoi_score(ref: np.ndarray, est: np.ndarray, sr: int = 16000) -> float:
    return float(stoi(ref, est, sr, extended=False))


def pesq_score(ref: np.ndarray, est: np.ndarray, sr: int = 16000) -> float:
    try:
        from pesq import pesq
        return float(pesq(sr, ref, est, "wb"))
    except Exception:
        return float("nan")


def align(a: np.ndarray, b: np.ndarray):
    n = min(len(a), len(b))
    return a[:n], b[:n]


def main(cfg: dict) -> pd.DataFrame:
    paths, sr = Paths(cfg), cfg["sample_rate"]
    manifest = pd.read_csv(paths.manifest)
    have_pesq = not np.isnan(pesq_score(np.random.randn(sr).astype(np.float32) * .1,
                                        np.random.randn(sr).astype(np.float32) * .1, sr))
    if not have_pesq:
        log.warning("PESQ unavailable (pip install pesq) - column will be NaN")
    rows = []
    for method in [m for m in cfg["methods"] if m != "clean"]:
        todo = [r for r in manifest.to_dict("records") if paths.audio_path(method, r).exists()]
        if not todo:
            log.warning("No audio for method '%s' - not in metrics", method)
            continue
        for r in tqdm(todo, desc=f"metrics:{method}"):
            ref = load_audio(paths.abs(r["clean_path"]), sr)
            est = load_audio(paths.audio_path(method, r), sr)
            ref, est = align(ref, est)
            rows.append(dict(method=method, clip=r["clip"], snr=r["snr"], noise_category=r["noise_category"],
                             stoi=stoi_score(ref, est, sr), sisdr=si_sdr(ref, est),
                             pesq=pesq_score(ref, est, sr) if have_pesq else float("nan")))
    df = pd.DataFrame(rows)
    paths.results.mkdir(parents=True, exist_ok=True)
    df.to_csv(paths.metrics_csv, index=False)
    log.info("Wrote %d metric rows -> %s", len(df), paths.metrics_csv)
    return df


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--config", default="config.yaml")
    main(load_config(ap.parse_args().config))
