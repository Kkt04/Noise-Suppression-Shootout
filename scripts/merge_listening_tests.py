"""Merge multiple listening_test.csv files from different raters into results/listening_test.csv without duplicates."""
from __future__ import annotations

import argparse
from pathlib import Path

import pandas as pd

DEDUP_COLS = ["timestamp", "rater", "clip", "snr", "method_A", "method_B"]


def merge_files(inputs: list[Path], output: Path) -> pd.DataFrame:
    frames = []
    if output.exists() and output.stat().st_size > 5:
        frames.append(pd.read_csv(output))
    for p in inputs:
        if p.exists() and p.stat().st_size > 5:
            frames.append(pd.read_csv(p))
    if not frames:
        return pd.DataFrame()
    merged = pd.concat(frames, ignore_index=True)
    merged = merged.drop_duplicates(subset=DEDUP_COLS, keep="first")
    output.parent.mkdir(parents=True, exist_ok=True)
    merged.to_csv(output, index=False)
    return merged


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("inputs", nargs="+", type=Path, help="Input listening_test CSV files to merge")
    ap.add_argument("-o", "--output", type=Path, default=Path("results/listening_test.csv"))
    args = ap.parse_args()
    df = merge_files(args.inputs, args.output)
    print(f"Merged {len(df)} unique listening test rows -> {args.output}")
