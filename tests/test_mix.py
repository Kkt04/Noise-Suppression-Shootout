import numpy as np

from src.mix_noise import mix_at_snr, trim_noise


def _snr(clean, noisy, gain):
    n = noisy / gain - clean
    return 10 * np.log10(np.mean(clean ** 2) / np.mean(n ** 2))


def test_measured_snr_matches_target():
    rng = np.random.default_rng(0)
    clean = (0.1 * rng.standard_normal(32000)).astype(np.float32)
    noise = (0.2 * rng.standard_normal(16000)).astype(np.float32)  # shorter -> gets looped
    for target in (0, 5, 10, 20):
        noisy, gain = mix_at_snr(clean, noise, target, np.random.default_rng(1))
        assert abs(_snr(clean, noisy, gain) - target) < 0.1
        assert np.max(np.abs(noisy)) <= 0.99 + 1e-6


def test_trim_noise_removes_zero_padding():
    x = np.concatenate([np.zeros(100), np.ones(50) * 0.1, np.zeros(100)]).astype(np.float32)
    assert len(trim_noise(x)) == 50
