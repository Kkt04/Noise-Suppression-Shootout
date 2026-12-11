"use client";

import React, { useEffect, useRef } from "react";
import { useTheme } from "@/lib/themeContext";
export { createAudioLevel } from "@/lib/audioLevel";

export type AsciiOrbPreset = "lilac" | "ice";

const ASCII_CHARS = " .:-=+*#%@";

const PRESET_COLORS: Record<
  AsciiOrbPreset,
  {
    light: { primary: string; secondary: string; glow: string };
    dark: { primary: string; secondary: string; glow: string };
  }
> = {
  lilac: {
    light: { primary: "#5B42AD", secondary: "#9D88D9", glow: "rgba(169, 148, 232, 0.28)" },
    dark: { primary: "#D8CEF8", secondary: "#8B74D6", glow: "rgba(169, 148, 232, 0.26)" },
  },
  ice: {
    light: { primary: "#2E6A88", secondary: "#7BB4CF", glow: "rgba(123, 180, 207, 0.28)" },
    dark: { primary: "#CBEAF8", secondary: "#64A8C7", glow: "rgba(123, 180, 207, 0.26)" },
  },
};

export interface AsciiVoiceOrbProps {
  size?: number;
  preset?: AsciiOrbPreset;
  getAudioLevel?: () => number;
  isPlaying?: boolean;
  className?: string;
}

export function AsciiVoiceOrb({
  size = 240,
  preset = "lilac",
  getAudioLevel,
  isPlaying = false,
  className = "",
}: AsciiVoiceOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { theme } = useTheme();

  const levelFnRef = useRef(getAudioLevel);
  const playingRef = useRef(isPlaying);

  useEffect(() => {
    levelFnRef.current = getAudioLevel;
  }, [getAudioLevel]);

  useEffect(() => {
    playingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const palette = PRESET_COLORS[preset][theme === "dark" ? "dark" : "light"];
    const cell = size >= 240 ? 10 : 8;
    const cols = Math.floor(size / cell);
    const rows = Math.floor(size / cell);

    let rafId = 0;
    let inViewport = true;
    let time = 0;
    let smoothLevel = 0;

    const renderFrame = () => {
      if (!inViewport) {
        rafId = 0;
        return;
      }

      const active = playingRef.current;
      const rawLevel = active && levelFnRef.current ? levelFnRef.current() : 0;
      const target = active ? Math.max(0.06, rawLevel) : 0;
      smoothLevel += (target - smoothLevel) * 0.16;

      if (!prefersReduced) {
        time += 0.025 + smoothLevel * 0.055;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      const grad = ctx.createRadialGradient(
        size / 2,
        size / 2,
        size * 0.06,
        size / 2,
        size / 2,
        size * 0.48
      );
      grad.addColorStop(0, palette.glow);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      ctx.font = `600 ${cell}px "SF Mono", ui-monospace, Menlo, monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const baseRadius = 0.72 + smoothLevel * 0.14;

      for (let r = 0; r < rows; r++) {
        const ny = (r / (rows - 1)) * 2 - 1;
        for (let c = 0; c < cols; c++) {
          const nx = (c / (cols - 1)) * 2 - 1;
          const dist2 = nx * nx + ny * ny;

          const ripple =
            Math.sin(nx * 4.2 + time * 1.4) *
            Math.cos(ny * 4.2 - time * 1.1) *
            (0.05 + smoothLevel * 0.18);

          const rad = baseRadius + ripple;
          if (dist2 > rad * rad) continue;

          const nz = Math.sqrt(Math.max(0, rad * rad - dist2));
          const light = Math.max(
            0.08,
            Math.min(1, (nx * -0.35 + ny * -0.45 + nz * 0.85) / rad + smoothLevel * 0.25)
          );

          const charIdx = Math.min(
            ASCII_CHARS.length - 1,
            Math.max(1, Math.floor(light * (ASCII_CHARS.length - 1)))
          );
          const ch = ASCII_CHARS[charIdx];

          ctx.fillStyle = light > 0.55 ? palette.primary : palette.secondary;
          ctx.globalAlpha = 0.35 + light * 0.65;
          ctx.fillText(ch, (c + 0.5) * cell, (r + 0.5) * cell);
        }
      }
      ctx.globalAlpha = 1;

      if (!prefersReduced) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries[0]?.isIntersecting ?? true;
        inViewport = visible;
        if (visible && !rafId) {
          rafId = requestAnimationFrame(renderFrame);
        }
      },
      { threshold: 0.05 }
    );
    observer.observe(canvas);
    rafId = requestAnimationFrame(renderFrame);

    return () => {
      observer.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [size, preset, theme]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      className={`block select-none ${className}`}
      aria-label="ASCII Voice Orb audio visualizer"
    />
  );
}
