"use client";

import React, { useEffect, useRef, useState } from "react";
import { useTheme } from "@/lib/themeContext";

interface AudioVisualizerProps {
  audioUrl: string;
  title: string;
}

function fftMagnitude(real: Float32Array, imag: Float32Array) {
  const n = real.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [real[i], real[j]] = [real[j], real[i]];
      [imag[i], imag[j]] = [imag[j], imag[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wlenR = Math.cos(ang);
    const wlenI = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let wR = 1;
      let wI = 0;
      for (let j = 0; j < len / 2; j++) {
        const uR = real[i + j];
        const uI = imag[i + j];
        const vR = real[i + j + len / 2] * wR - imag[i + j + len / 2] * wI;
        const vI = real[i + j + len / 2] * wI + imag[i + j + len / 2] * wR;
        real[i + j] = uR + vR;
        imag[i + j] = uI + vI;
        real[i + j + len / 2] = uR - vR;
        imag[i + j + len / 2] = uI - vI;
        const nextWR = wR * wlenR - wI * wlenI;
        wI = wR * wlenI + wI * wlenR;
        wR = nextWR;
      }
    }
  }
}

export function AudioVisualizer({ audioUrl, title }: AudioVisualizerProps) {
  const waveRef = useRef<HTMLCanvasElement | null>(null);
  const specRef = useRef<HTMLCanvasElement | null>(null);
  const [hoverInfo, setHoverInfo] = useState<string | null>(null);
  const [duration, setDuration] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const { theme } = useTheme();

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    async function renderAudio() {
      try {
        const res = await fetch(audioUrl);
        const buf = await res.arrayBuffer();
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        const decoded = await ctx.decodeAudioData(buf);
        ctx.close();
        if (cancelled) return;

        const samples = decoded.getChannelData(0);
        setDuration(decoded.duration);

        const wCanvas = waveRef.current;
        if (wCanvas) {
          const w = wCanvas.width;
          const h = wCanvas.height;
          const wctx = wCanvas.getContext("2d");
          if (wctx) {
            wctx.clearRect(0, 0, w, h);
            wctx.fillStyle = theme === "dark" ? "#14121d" : "#faf7f2";
            wctx.fillRect(0, 0, w, h);
            const step = Math.max(1, Math.floor(samples.length / w));
            wctx.fillStyle = theme === "dark" ? "#a994e8" : "#6b54b8";
            for (let x = 0; x < w; x++) {
              let min = 1;
              let max = -1;
              const start = x * step;
              for (let j = 0; j < step && start + j < samples.length; j++) {
                const v = samples[start + j];
                if (v < min) min = v;
                if (v > max) max = v;
              }
              const yTop = ((1 - max) / 2) * h;
              const yBot = ((1 - min) / 2) * h;
              wctx.fillRect(x, yTop, 1, Math.max(1, yBot - yTop));
            }
          }
        }

        const sCanvas = specRef.current;
        if (sCanvas) {
          const w = sCanvas.width;
          const h = sCanvas.height;
          const sctx = sCanvas.getContext("2d");
          if (sctx) {
            const nFft = 512;
            const bins = nFft / 2;
            const cols = Math.min(w, 180);
            const hop = Math.max(1, Math.floor((samples.length - nFft) / cols));
            const win = new Float32Array(nFft);
            for (let i = 0; i < nFft; i++) {
              win[i] = 0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (nFft - 1));
            }

            const real = new Float32Array(nFft);
            const imag = new Float32Array(nFft);
            const colW = w / cols;

            for (let c = 0; c < cols; c++) {
              const offset = c * hop;
              for (let i = 0; i < nFft; i++) {
                real[i] = (samples[offset + i] || 0) * win[i];
                imag[i] = 0;
              }
              fftMagnitude(real, imag);

              for (let y = 0; y < h; y++) {
                const bin = Math.min(bins - 1, Math.floor(((h - 1 - y) / h) * bins));
                const mag = Math.sqrt(real[bin] * real[bin] + imag[bin] * imag[bin]) / nFft;
                const db = 20 * Math.log10(mag + 1e-6);
                const norm = Math.max(0, Math.min(1, (db + 85) / 65));

                const r = Math.round((theme === "dark" ? 16 : 28) + norm * 222);
                const g = Math.round((theme === "dark" ? 14 : 24) + Math.pow(norm, 1.3) * 195);
                const b = Math.round((theme === "dark" ? 28 : 48) + Math.pow(norm, 0.9) * 198);
                sctx.fillStyle = `rgb(${r},${g},${b})`;
                sctx.fillRect(c * colW, y, Math.ceil(colW), 1);
              }
            }
          }
        }
      } catch {
        // Ignore decode errors
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    renderAudio();
    return () => {
      cancelled = true;
    };
  }, [audioUrl, theme]);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
        <span>Waveform</span>
        <span className="font-mono-metric">{loading ? "Rendering..." : `${duration.toFixed(2)}s`}</span>
      </div>
      <canvas
        ref={waveRef}
        width={320}
        height={52}
        className="w-full h-13 rounded-xl border border-[var(--hairline)] bg-[var(--bg-input)]"
        aria-label={`${title} waveform`}
      />

      <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
        <span>Spectrogram (0–8 kHz)</span>
        <span className="font-mono-metric text-[10px] text-[var(--accent)]">
          {hoverInfo || "Hover to inspect"}
        </span>
      </div>
      <canvas
        ref={specRef}
        width={320}
        height={96}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const xFrac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
          const yFrac = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
          const sec = (xFrac * duration).toFixed(2);
          const hz = Math.round(yFrac * 8000);
          setHoverInfo(`${sec}s · ${hz} Hz`);
        }}
        onMouseLeave={() => setHoverInfo(null)}
        className="w-full h-24 rounded-xl border border-[var(--hairline)] cursor-crosshair"
        aria-label={`${title} spectrogram`}
      />
    </div>
  );
}
