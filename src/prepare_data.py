"""Step 1: pick LibriSpeech utterances + transcripts -> data/clips.csv

Expected layout: data/clean/<...>/<spk>-<chap>.trans.txt next to <spk>-<chap>-<utt>.flac
(i.e. extract LibriSpeech test-clean into data/clean/).
"""
from __future__ import annotations

import argparse
import random

import pandas as pd
import soundfile as sf

from .utils import Paths, get_logger, load_config

log = get_logger("prepare_data")


def main(cfg: dict) -> pd.DataFrame:
    paths = Paths(cfg)
    rng = random.Random(cfg["seed"])
    items = []
    for trans in sorted(paths.clean_dir.rglob("*.trans.txt")):
        for line in trans.read_text(encoding="utf-8").splitlines():
            uid, _, text = line.partition(" ")
            for ext in (".flac", ".wav"):
                f = trans.parent / (uid + ext)
                if f.exists():
                    items.append((uid, f, text.strip()))
                    break
    if not items:
        raise SystemExit(f"No LibriSpeech utterances found under {paths.clean_dir}. "
                         "Download test-clean (openslr.org/12) and extract it there. See README.")
    keep = []
    for uid, f, text in items:
        d = sf.info(str(f)).duration
        if cfg["min_dur"] <= d <= cfg["max_dur"]:
            keep.append((uid, f, text, d))
    rng.shuffle(keep)
    keep = sorted(keep[: cfg["n_clips"]], key=lambda x: x[0])
    df = pd.DataFrame([dict(clip=u, clean_path=paths.rel(f), transcript=t, duration=round(d, 2))
                       for u, f, t, d in keep])
    paths.data.mkdir(parents=True, exist_ok=True)
    df.to_csv(paths.clips_csv, index=False)
    log.info("Selected %d clips (of %d candidates) -> %s", len(df), len(items), paths.clips_csv)
    return df


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--config", default="config.yaml")
    main(load_config(ap.parse_args().config))
