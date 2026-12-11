import numpy as np

from src.denoisers import RNNoise, SpectralSubtraction
from src.metrics import si_sdr, stoi_score


def _sig(n=32000, seed=0):
    rng = np.random.default_rng(seed)
    t = np.arange(n) / 16000
    return (0.3 * np.sin(2 * np.pi * 220 * t) * (1 + np.sin(2 * np.pi * 3 * t)) + 0.01 * rng.standard_normal(n)).astype(np.float32)


def test_sisdr_identical_is_very_high_and_noise_lowers_it():
    x = _sig()
    assert si_sdr(x, x) > 50
    assert si_sdr(x, x + 0.3 * np.random.default_rng(1).standard_normal(len(x)).astype(np.float32)) < 20


def test_stoi_identical_is_one():
    x = _sig()
    assert stoi_score(x, x) > 0.99


def test_denoisers_preserve_length():
    x = _sig(31999)
    assert len(SpectralSubtraction().process(x, 16000)) == len(x)
    r = RNNoise()
    if r.available()[0]:
        assert len(r.process(x, 16000)) == len(x)
