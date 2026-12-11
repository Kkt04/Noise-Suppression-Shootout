"""Denoiser wrappers. Each has .name, .available() -> (ok, reason), .process(y16k) -> y16k (same length).
Unavailable methods are skipped by run_denoisers instead of crashing the pipeline.
"""
from __future__ import annotations

import librosa
import numpy as np

from .utils import fix_length


class Denoiser:
    name = "base"

    def available(self) -> tuple[bool, str]:
        return True, ""

    def process(self, y: np.ndarray, sr: int) -> np.ndarray:
        raise NotImplementedError


class NoiseReduce(Denoiser):
    """Classical spectral gating (noisereduce package), non-stationary mode."""
    name = "noisereduce"

    def available(self):
        try:
            import noisereduce  # noqa: F401
            return True, ""
        except Exception as e:  # pragma: no cover
            return False, f"noisereduce not installed ({e})"

    def process(self, y, sr):
        import noisereduce as nr
        return fix_length(nr.reduce_noise(y=y, sr=sr, stationary=False).astype(np.float32), len(y))


class SpectralSubtraction(Denoiser):
    """Minimal dependency-free baseline: over-subtraction with spectral floor.
    Noise PSD is estimated from the lowest-energy 10% of frames (no VAD needed)."""
    name = "spectral_subtraction"

    def __init__(self, n_fft=512, hop=128, alpha=2.0, beta=0.02):
        self.n_fft, self.hop, self.alpha, self.beta = n_fft, hop, alpha, beta

    def process(self, y, sr):
        S = librosa.stft(y, n_fft=self.n_fft, hop_length=self.hop)
        mag, phase = np.abs(S), np.angle(S)
        energy = mag.sum(axis=0)
        k = max(1, int(0.1 * mag.shape[1]))
        noise = mag[:, np.argsort(energy)[:k]].mean(axis=1, keepdims=True)
        clean_mag = np.maximum(mag - self.alpha * noise, self.beta * mag)
        out = librosa.istft(clean_mag * np.exp(1j * phase), hop_length=self.hop, length=len(y))
        return out.astype(np.float32)


class RNNoise(Denoiser):
    """RNNoise via pyrnnoise's low-level ctypes API (48 kHz, 480-sample frames)."""
    name = "rnnoise"

    def available(self):
        try:
            from pyrnnoise import rnnoise  # noqa: F401
            return True, ""
        except Exception as e:
            return False, f"pyrnnoise not available ({e})"

    def process(self, y, sr):
        from pyrnnoise import rnnoise
        y48 = librosa.resample(y, orig_sr=sr, target_sr=48000)
        pcm = (np.clip(y48, -1, 1) * 32767).astype(np.int16)
        fs = rnnoise.FRAME_SIZE
        pad = (-len(pcm)) % fs
        pcm = np.pad(pcm, (0, pad))
        state = rnnoise.create()
        try:
            frames = [rnnoise.process_mono_frame(state, pcm[i:i + fs])[0] for i in range(0, len(pcm), fs)]
        finally:
            rnnoise.destroy(state)
        den = np.concatenate(frames).astype(np.float32) / 32767.0
        den = den[: len(den) - pad] if pad else den
        return fix_length(librosa.resample(den, orig_sr=48000, target_sr=sr).astype(np.float32), len(y))


class DeepFilterNet(Denoiser):
    """DeepFilterNet (pip install deepfilternet; needs torch). Runs at 48 kHz."""
    name = "deepfilternet"

    def __init__(self):
        self._model = None

    def available(self):
        try:
            import torch  # noqa: F401
            from df.enhance import enhance, init_df  # noqa: F401
            return True, ""
        except Exception as e:
            return False, f"deepfilternet/torch not available ({e})"

    def process(self, y, sr):
        import torch
        from df.enhance import enhance, init_df
        if self._model is None:
            self._model = init_df()
        model, df_state, _ = self._model
        tsr = df_state.sr()
        y48 = librosa.resample(y, orig_sr=sr, target_sr=tsr)
        out = enhance(model, df_state, torch.from_numpy(y48).float().unsqueeze(0))
        out = out.squeeze(0).cpu().numpy()
        return fix_length(librosa.resample(out, orig_sr=tsr, target_sr=sr).astype(np.float32), len(y))


REGISTRY: dict[str, type[Denoiser]] = {
    c.name: c for c in (NoiseReduce, SpectralSubtraction, RNNoise, DeepFilterNet)
}
