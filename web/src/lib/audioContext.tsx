"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

interface AudioContextState {
  activeUrl: string | null;
  activeLabel: string | null;
  isPlaying: boolean;
  amplitude: number;
  bins: number[];
  playUrl: (url: string, label?: string) => void;
  stop: () => void;
}

const SharedAudioContext = createContext<AudioContextState>({
  activeUrl: null,
  activeLabel: null,
  isPlaying: false,
  amplitude: 0,
  bins: new Array(24).fill(0),
  playUrl: () => {},
  stop: () => {},
});

export function SharedAudioProvider({ children }: { children: React.ReactNode }) {
  const [activeUrl, setActiveUrl] = useState<string | null>(null);
  const [activeLabel, setActiveLabel] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [amplitude, setAmplitude] = useState(0);
  const [bins, setBins] = useState<number[]>(() => new Array(24).fill(0));

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setAmplitude(0);
    setBins(new Array(24).fill(0));
  }, []);

  const startLoop = useCallback(() => {
    const analyser = analyserRef.current;
    if (!analyser) return;
    const data = new Uint8Array(analyser.frequencyBinCount);

    const tick = () => {
      analyser.getByteFrequencyData(data);
      let sum = 0;
      const nextBins: number[] = [];
      const step = Math.max(1, Math.floor(data.length / 24));
      for (let i = 0; i < 24; i++) {
        let b = 0;
        for (let j = 0; j < step; j++) {
          b += data[i * step + j] || 0;
        }
        const norm = b / (step * 255);
        nextBins.push(norm);
        sum += norm;
      }
      setAmplitude(Math.min(1, (sum / 24) * 1.8));
      setBins(nextBins);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const ensureAudioGraph = useCallback(() => {
    if (!audioElRef.current) {
      const el = new Audio();
      el.crossOrigin = "anonymous";
      el.addEventListener("ended", () => {
        setIsPlaying(false);
        stopLoop();
      });
      el.addEventListener("pause", () => {
        setIsPlaying(false);
        stopLoop();
      });
      el.addEventListener("play", () => {
        setIsPlaying(true);
        startLoop();
      });
      audioElRef.current = el;
    }
    if (!ctxRef.current) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.82;
      const src = ctx.createMediaElementSource(audioElRef.current);
      src.connect(analyser);
      analyser.connect(ctx.destination);
      ctxRef.current = ctx;
      analyserRef.current = analyser;
      sourceRef.current = src;
    }
  }, [startLoop, stopLoop]);

  const playUrl = useCallback(
    (url: string, label?: string) => {
      ensureAudioGraph();
      const el = audioElRef.current!;
      const ctx = ctxRef.current!;
      if (ctx.state === "suspended") {
        ctx.resume();
      }
      if (activeUrl === url && isPlaying) {
        el.pause();
        return;
      }
      if (activeUrl !== url) {
        el.src = url;
        setActiveUrl(url);
      }
      setActiveLabel(label || null);
      el.play().catch(() => {
        setIsPlaying(false);
      });
    },
    [activeUrl, ensureAudioGraph, isPlaying]
  );

  const stop = useCallback(() => {
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.currentTime = 0;
    }
    setIsPlaying(false);
    stopLoop();
  }, [stopLoop]);

  useEffect(() => {
    return () => {
      stopLoop();
      audioElRef.current?.pause();
    };
  }, [stopLoop]);

  return (
    <SharedAudioContext.Provider
      value={{ activeUrl, activeLabel, isPlaying, amplitude, bins, playUrl, stop }}
    >
      {children}
    </SharedAudioContext.Provider>
  );
}

export function useSharedAudio() {
  return useContext(SharedAudioContext);
}
