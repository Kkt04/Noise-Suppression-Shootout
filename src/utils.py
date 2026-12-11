"""Shared helpers: config, paths, audio IO, text normalisation, logging."""
from __future__ import annotations

import logging
import re
from pathlib import Path

import librosa
import numpy as np
import soundfile as sf
import yaml

ROOT = Path(__file__).resolve().parents[1]


def get_logger(name: str) -> logging.Logger:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s",
                        datefmt="%H:%M:%S")
    return logging.getLogger(name)


def load_config(path: str | Path | None = None) -> dict:
    p = Path(path or "config.yaml")
    if not p.exists():
        p = ROOT / p
    with open(p, "r", encoding="utf-8") as f:
        return yaml.safe_load(f)


class Paths:
    """All project paths, derived from the config."""

    def __init__(self, cfg: dict):
        pr = cfg.get("paths", {})
        self.data = ROOT / pr.get("data", "data")
        self.clean_dir = self.data / "clean"
        self.noise_dir = self.data / "noise"
        self.noisy_dir = self.data / "noisy"
        self.clips_csv = self.data / "clips.csv"
        self.manifest = self.data / "manifest.csv"
        self.outputs = ROOT / pr.get("outputs", "outputs")
        self.results = ROOT / pr.get("results", "results")
        self.charts = self.results / "charts"
        self.metrics_csv = self.results / "metrics.csv"
        self.asr_csv = self.results / "asr.csv"
        self.summary_csv = self.results / "summary.csv"
        self.stats_csv = self.results / "stats.csv"
        self.findings_md = self.results / "findings.md"
        self.listening_csv = self.results / "listening_test.csv"

    def rel(self, p: Path) -> str:
        """Path relative to project root (posix) so CSVs are portable."""
        try:
            return Path(p).resolve().relative_to(ROOT).as_posix()
        except ValueError:
            return str(p)

    def abs(self, p: str | Path) -> Path:
        p = Path(p)
        return p if p.is_absolute() else ROOT / p

    def audio_path(self, method: str, row) -> Path:
        """Location of the audio for (method, manifest row)."""
        if method == "clean":
            return self.abs(row["clean_path"])
        if method == "noisy":
            return self.abs(row["noisy_path"])
        return self.outputs / method / str(int(row["snr"])) / f"{row['clip']}.wav"


def load_audio(path: str | Path, sr: int = 16000) -> np.ndarray:
    y, _ = librosa.load(str(path), sr=sr, mono=True)
    return y.astype(np.float32)


def save_audio(path: str | Path, y: np.ndarray, sr: int = 16000) -> None:
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    sf.write(str(path), np.asarray(y, dtype=np.float32), sr)


def normalize_text(text: str) -> str:
    """Lowercase, drop punctuation (keep apostrophes), collapse whitespace."""
    text = str(text).lower()
    text = re.sub(r"[^a-z0-9' ]+", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def fix_length(y: np.ndarray, n: int) -> np.ndarray:
    return np.pad(y, (0, n - len(y))) if len(y) < n else y[:n]
