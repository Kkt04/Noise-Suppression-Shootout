"""Create SYNTHETIC demo data (fake 'speech' + fake noise) to smoke-test the pipeline without downloads.
Use with:  python -m src.make_demo_data && python -m src.run_all --config config.demo.yaml --skip-asr
WARNING: synthetic tones are not speech; Whisper results on them are meaningless.
"""
from __future__ import annotations

import argparse

import numpy as np
import soundfile as sf
import pandas as pd

from .utils import Paths, load_config


def fake_speech(rng, sr, dur):
    t = np.arange(int(sr * dur)) / sr
    f0 = rng.uniform(100, 220) * (1 + 0.1 * np.sin(2 * np.pi * 0.7 * t))
    ph = 2 * np.pi * np.cumsum(f0) / sr
    y = sum(np.sin(h * ph) / h for h in range(1, 12))
    env = np.clip(np.sin(2 * np.pi * rng.uniform(3, 5) * t), 0, None) ** 0.7
    env *= (np.sin(2 * np.pi * 0.4 * t + rng.uniform(0, 6)) > -0.6)
    y = y * env
    return (0.3 * y / (np.max(np.abs(y)) + 1e-9)).astype(np.float32)


def fake_noise(rng, sr, kind, dur=5.0):
    n = int(sr * dur)
    w = rng.standard_normal(n)
    if kind == "vacuum_cleaner":
        y = np.convolve(w, np.ones(8) / 8, "same") + 0.5 * np.sin(2 * np.pi * 120 * np.arange(n) / sr)
    elif kind == "engine":
        y = np.sin(2 * np.pi * 60 * np.arange(n) / sr) + 0.5 * np.sin(2 * np.pi * 180 * np.arange(n) / sr) + 0.2 * w
    elif kind == "rain":
        y = np.diff(w, prepend=0)
    elif kind == "keyboard_typing":
        y = 0.02 * w
        for i in rng.integers(0, n - 400, 25):
            y[i:i + 400] += rng.standard_normal(400) * np.exp(-np.arange(400) / 60)
    else:  # door_wood_knock
        y = 0.01 * w
        for i in rng.integers(0, n - 2000, 6):
            y[i:i + 2000] += np.sin(2 * np.pi * 200 * np.arange(2000) / sr) * np.exp(-np.arange(2000) / 300)
    return (0.3 * y / (np.max(np.abs(y)) + 1e-9)).astype(np.float32)


def main(cfg: dict):
    paths, sr = Paths(cfg), cfg["sample_rate"]
    rng = np.random.default_rng(cfg["seed"])
    n = cfg["n_clips"]
    d = paths.clean_dir / "demo" / "1" / "1"
    d.mkdir(parents=True, exist_ok=True)
    lines = []
    for i in range(n):
        uid = f"1-1-{i:04d}"
        sf.write(str(d / f"{uid}.flac"), fake_speech(rng, sr, rng.uniform(3, 8)), sr)
        lines.append(f"{uid} THIS IS SYNTHETIC DEMO UTTERANCE NUMBER {i}")
    (d / "1-1.trans.txt").write_text("\n".join(lines), encoding="utf-8")
    (paths.noise_dir / "audio").mkdir(parents=True, exist_ok=True)
    (paths.noise_dir / "meta").mkdir(parents=True, exist_ok=True)
    meta = []
    for cat in cfg["noise_categories"]:
        for k in range(2):
            fn = f"demo-{cat}-{k}.wav"
            sf.write(str(paths.noise_dir / "audio" / fn), fake_noise(rng, sr, cat), sr)
            meta.append(dict(filename=fn, category=cat))
    pd.DataFrame(meta).to_csv(paths.noise_dir / "meta" / "esc50.csv", index=False)
    print(f"Demo data written under {paths.data}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--config", default="config.demo.yaml")
    main(load_config(ap.parse_args().config))
