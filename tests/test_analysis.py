"""Unit tests for M3 error analysis functions using small synthetic fixtures."""
import pandas as pd

from src.analysis import (
    compute_by_category_flat,
    compute_error_types,
    compute_spearman,
    compute_worst_cases,
)


def _synthetic_paired() -> pd.DataFrame:
    return pd.DataFrame(
        [
            dict(
                clip="c1", method="noisereduce", snr=0, noise_category="rain",
                stoi=0.70, sisdr=1.0, pesq=1.8, noisy_wer=0.10, wer=0.50,
                delta_wer=0.40, delta_stoi=-0.05, delta_sisdr=1.0,
                reference="HELLO WORLD", noisy_transcript="HELLO WORLD", hypothesis="YELLOW WORD",
            ),
            dict(
                clip="c2", method="spectral_subtraction", snr=5, noise_category="engine",
                stoi=0.85, sisdr=6.0, pesq=2.3, noisy_wer=0.30, wer=0.10,
                delta_wer=-0.20, delta_stoi=0.04, delta_sisdr=1.5,
                reference="GOOD MORNING", noisy_transcript="GOOD MOANING", hypothesis="GOOD MORNING",
            ),
            dict(
                clip="c3", method="rnnoise", snr=10, noise_category="rain",
                stoi=0.88, sisdr=8.0, pesq=2.5, noisy_wer=0.20, wer=0.25,
                delta_wer=0.05, delta_stoi=0.01, delta_sisdr=0.8,
                reference="TESTING ONE TWO", noisy_transcript="TESTING ONE", hypothesis="TESTING ONE TOO",
            ),
        ]
    )


def test_worst_cases_sorted_descending():
    w = compute_worst_cases(_synthetic_paired(), top_n=2)
    assert len(w) == 2
    assert w.iloc[0]["clip"] == "c1"
    assert w.iloc[0]["delta_wer"] == 0.40


def test_by_category_aggregation():
    cat = compute_by_category_flat(_synthetic_paired())
    assert set(cat["noise_category"]) == {"rain", "engine"}
    assert len(cat) == 3


def test_error_types_and_confused_words():
    asr = pd.DataFrame(
        [
            dict(method="clean", clip="c1", snr=None, reference="hello world", hypothesis="hello world"),
            dict(method="noisereduce", clip="c1", snr=0, reference="hello world", hypothesis="yellow word"),
            dict(method="noisereduce", clip="c2", snr=0, reference="hello there", hypothesis="yellow"),
        ]
    )
    err_df, conf_df = compute_error_types(asr)
    assert len(err_df) == 1
    assert err_df.iloc[0]["substitutions"] == 3
    assert err_df.iloc[0]["deletions"] == 1
    assert not conf_df.empty
    assert conf_df.iloc[0]["reference_word"] == "hello"
    assert conf_df.iloc[0]["predicted_word"] == "yellow"


def test_spearman_correlation():
    sp = compute_spearman(_synthetic_paired())
    assert sp["n"] == 3
    assert -1.0 <= sp["rho"] <= 1.0
