"""Tests the ASR stage plumbing (caching, WER merge, report verdicts) with a FAKE transcriber.
This does NOT test Whisper itself (model download needed) - it only checks the surrounding code."""
import numpy as np
import pandas as pd

from src import aggregate, asr_eval, make_demo_data, metrics, mix_noise, prepare_data, report, run_denoisers
from src.asr_eval import score
from src.utils import load_config


def test_score_basic():
    assert score("the cat sat", "the cat sat")[0] == 0.0
    assert score("the cat sat", "")[0] == 1.0
    assert abs(score("the cat sat", "the cat")[0] - 1 / 3) < 1e-9
    assert np.isnan(score("", "x")[0])


def test_asr_stage_with_fake_transcriber(tmp_path, monkeypatch):
    cfg = load_config("config.demo.yaml")
    cfg.update(n_clips=6, snrs_db=[0, 10], methods=["noisy", "spectral_subtraction"], bootstrap_samples=100)
    cfg["paths"] = {"data": str(tmp_path / "d"), "outputs": str(tmp_path / "o"), "results": str(tmp_path / "r")}
    make_demo_data.main(cfg); prepare_data.main(cfg); mix_noise.main(cfg); run_denoisers.main(cfg); metrics.main(cfg)

    calls = []

    def fake_tr(_cfg):
        def tr(y):
            calls.append(1)
            words = "this is synthetic demo utterance number".split()
            k = int(abs(float(np.mean(np.abs(y)))) * 1e4) % 4  # drop a few words depending on audio
            return " ".join(words[: len(words) - k])
        return tr

    monkeypatch.setattr(asr_eval, "get_transcriber", fake_tr)
    df = asr_eval.main(cfg)
    n_first = len(calls)
    assert n_first == 6 + 2 * 6 * 2 and len(df) == n_first     # clean + (noisy, spectral) x clips x snrs
    asr_eval.main(cfg)
    assert len(calls) == n_first                                # second run fully cached
    aggregate.main(cfg)
    text = report.main(cfg)
    assert "Whisper WER (%)" in text and "paired difference" in text and "Hypothesis check" in text
    assert not pd.read_csv(tmp_path / "r" / "stats.csv").empty
    assert (tmp_path / "r" / "charts" / "wer_vs_snr.png").exists()
    assert (tmp_path / "r" / "charts" / "delta_wer_heatmap.png").exists()
