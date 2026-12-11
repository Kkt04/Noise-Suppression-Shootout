"""Step 2: create noisy versions of each clean clip at the target SNRs."""
from __future__ import annotations

import argparse

import numpy as np
import pandas as pd
from tqdm import tqdm

from .utils import Paths, get_logger, load_audio, load_config, save_audio

log = get_logger("mix_noise")


def trim_noise(n: np.ndarray, thr: float = 1e-4) -> np.ndarray:
    """ESC-50 clips are zero-padded to 5 s; drop the digital-silence padding."""
    idx = np.where(np.abs(n) > thr)[0]
    return n[idx[0]: idx[-1] + 1] if len(idx) else n


def mix_at_snr(clean: np.ndarray, noise: np.ndarray, snr_db: float,
               rng: np.random.Generator) -> tuple[np.ndarray, float]:
    """Return (noisy, gain). Noise is looped/cropped to length and scaled so that
    10*log10(P_clean / P_noise_scaled) == snr_db. If the mixture would clip, the whole
    mixture is scaled by `gain` (<1); gain is recorded in the manifest.
    """
    if len(noise) < len(clean):
        noise = np.tile(noise, int(np.ceil(len(clean) / len(noise))))
    start = int(rng.integers(0, len(noise) - len(clean) + 1))
    noise = noise[start: start + len(clean)]
    p_c = float(np.mean(clean ** 2)) + 1e-12
    p_n = float(np.mean(noise ** 2)) + 1e-12
    scale = np.sqrt(p_c / (p_n * 10 ** (snr_db / 10)))
    noisy = clean + scale * noise
    peak = float(np.max(np.abs(noisy)))
    gain = 0.99 / peak if peak > 0.99 else 1.0
    return (noisy * gain).astype(np.float32), gain


def noise_catalog(paths: Paths, cats: list[str]) -> list[tuple]:
    meta = paths.noise_dir / "meta" / "esc50.csv"
    if meta.exists():
        df = pd.read_csv(meta)
        if cats:
            df = df[df["category"].isin(cats)]
        return [(paths.noise_dir / "audio" / r.filename, r.category) for r in df.itertuples()]
    return [(f, f.parent.name) for f in sorted(paths.noise_dir.rglob("*.wav"))]


def main(cfg: dict) -> pd.DataFrame:
    paths, sr = Paths(cfg), cfg["sample_rate"]
    rng = np.random.default_rng(cfg["seed"])
    clips = pd.read_csv(paths.clips_csv)
    noises = noise_catalog(paths, cfg.get("noise_categories", []))
    if not noises:
        raise SystemExit(f"No noise files found under {paths.noise_dir}. Download ESC-50 there. See README.")
    log.info("%d noise files available", len(noises))
    rows = []
    for c in tqdm(clips.itertuples(), total=len(clips), desc="mixing"):
        clean = load_audio(paths.abs(c.clean_path), sr)
        nf, cat = noises[int(rng.integers(0, len(noises)))]
        noise = trim_noise(load_audio(nf, sr))
        if len(noise) < sr // 2:
            log.warning("noise %s too short after trimming, skipped", nf)
            continue
        for snr in cfg["snrs_db"]:
            noisy, gain = mix_at_snr(clean, noise, snr, rng)
            out = paths.noisy_dir / f"{c.clip}_snr{snr}.wav"
            save_audio(out, noisy, sr)
            rows.append(dict(clip=c.clip, clean_path=c.clean_path, noise_file=nf.name, noise_category=cat,
                             snr=snr, gain=round(gain, 4), noisy_path=paths.rel(out), transcript=c.transcript))
    df = pd.DataFrame(rows)
    df.to_csv(paths.manifest, index=False)
    log.info("Wrote %d noisy clips + %s", len(df), paths.manifest)
    return df


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--config", default="config.yaml")
    main(load_config(ap.parse_args().config))
