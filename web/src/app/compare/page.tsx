"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Pause, Play, Shuffle, Volume2 } from "lucide-react";
import { AsciiVoiceOrb, createAudioLevel } from "@/components/ui/ascii-voice-orb";
import { AudioVisualizer } from "@/components/AudioVisualizer";
import {
  RevealFromLeft,
  RevealFromRight,
  RevealUp,
  StaggerGrid,
  StaggerItem,
} from "@/components/DesignSystem";
import { MetricInfoBadge } from "@/components/TooltipGlossary";
import { PageSkeleton } from "@/components/PageSkeleton";
import type { ClipDetailData, ClipItem } from "@/lib/types";

export default function ListenComparePage() {
  const [clips, setClips] = useState<ClipItem[]>([]);
  const [selectedClip, setSelectedClip] = useState<string>("");
  const [selectedSnr, setSelectedSnr] = useState<number>(0);
  const [detail, setDetail] = useState<ClipDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [playingUrl, setPlayingUrl] = useState<string | null>(null);

  const audioRefs = useRef<Record<string, HTMLAudioElement | null>>({});
  const levelCleanupRef = useRef<(() => void) | null>(null);
  const levelGetterRef = useRef<(() => number) | null>(null);
  const attachedElRef = useRef<HTMLAudioElement | null>(null);

  const handleAudioPlay = useCallback((url: string, el: HTMLAudioElement) => {
    Object.entries(audioRefs.current).forEach(([k, other]) => {
      if (k !== url && other && !other.paused) {
        other.pause();
      }
    });
    if (attachedElRef.current !== el) {
      levelCleanupRef.current?.();
      const { getLevel, cleanup } = createAudioLevel(el);
      levelGetterRef.current = getLevel;
      levelCleanupRef.current = cleanup;
      attachedElRef.current = el;
    }
    setPlayingUrl(url);
  }, []);

  const toggleCardPlay = useCallback((url: string) => {
    const el = audioRefs.current[url];
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, []);

  useEffect(() => {
    setPlayingUrl(null);
    return () => {
      levelCleanupRef.current?.();
    };
  }, [selectedClip, selectedSnr]);

  const getOrbLevel = useCallback(() => {
    if (playingUrl && levelGetterRef.current) {
      return levelGetterRef.current();
    }
    return 0;
  }, [playingUrl]);

  useEffect(() => {
    fetch("/api/clips")
      .then((r) => r.json())
      .then((d) => {
        const list: ClipItem[] = d.clips || [];
        setClips(list);
        if (list.length > 0) {
          setSelectedClip(list[0].clip);
          setSelectedSnr(list[0].snrs[0] ?? 0);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedClip) return;
    fetch(`/api/clip-detail?clip=${encodeURIComponent(selectedClip)}&snr=${selectedSnr}`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setDetail)
      .catch(() => setDetail(null));
  }, [selectedClip, selectedSnr]);

  const pickRandom = () => {
    if (clips.length === 0) return;
    const c = clips[Math.floor(Math.random() * clips.length)];
    setSelectedClip(c.clip);
    setSelectedSnr(c.snrs[Math.floor(Math.random() * c.snrs.length)] ?? 0);
  };

  const currentClipMeta = clips.find((c) => c.clip === selectedClip);

  if (loading) {
    return <PageSkeleton />;
  }

  return (
    <div className="space-y-8">
      <div className="rounded-3xl pastel-card p-6 flex flex-col md:flex-row items-center justify-between gap-6">
        <RevealFromLeft className="space-y-2 max-w-xl">
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">
            Audio Exploration
          </span>
          <h1 className="font-serif-display text-4xl text-[var(--text-primary)]">Listen & Compare</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Pick any speech recording and noise level below, then press <strong className="text-[var(--text-primary)]">Play</strong> on each card to hear clean speech, noisy input, and each denoiser side by side.
          </p>
        </RevealFromLeft>
        <RevealFromRight className="flex items-center gap-4 shrink-0">
          <AsciiVoiceOrb
            size={165}
            preset="lilac"
            getAudioLevel={getOrbLevel}
            isPlaying={Boolean(playingUrl)}
          />
          <div className="text-xs text-[var(--text-muted)] max-w-[155px]">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--accent)] mb-0.5">
              <Volume2 className="w-3.5 h-3.5" />
              <span>ASCII Voice Orb</span>
            </div>
            Reacts to real audio amplitude from any player below.
          </div>
        </RevealFromRight>
      </div>

      <RevealUp>
        <div className="rounded-3xl pastel-card p-5 grid md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-6">
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-[var(--accent)]">
                1. Pick a Speech Recording ({clips.length} clips · ★ has Whisper transcript)
              </label>
              <button
                type="button"
                onClick={pickRandom}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--accent)]"
              >
                <Shuffle className="w-3 h-3" /> Random clip
              </button>
            </div>
            <select
              value={selectedClip}
              onChange={(e) => setSelectedClip(e.target.value)}
              className="w-full rounded-2xl bg-[var(--bg-input)] border border-[var(--hairline)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            >
              {clips.map((c) => (
                <option key={c.clip} value={c.clip}>
                  {c.has_asr ? "★ " : ""}
                  {c.clip} — &ldquo;{c.transcript.slice(0, 48)}...&rdquo;
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-semibold text-[var(--accent)] mb-1.5">
              2. Pick Noise Level (SNR) <MetricInfoBadge term="SNR" />
            </label>
            <div className="flex flex-wrap gap-1.5">
              {(currentClipMeta?.snrs || [0, 5, 10, 20]).map((s) => (
                <button
                  key={s}
                  onClick={() => setSelectedSnr(s)}
                  className={`px-3.5 py-2 rounded-xl font-mono-metric text-xs font-semibold transition-colors ${
                    selectedSnr === s
                      ? "bg-[var(--text-primary)] text-[var(--bg-page)]"
                      : "bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {s} dB
                </button>
              ))}
            </div>
          </div>

          <div className="md:col-span-2 text-xs text-[var(--text-muted)]">
            <span className="block font-semibold text-[var(--text-primary)]">3. Compare Cards</span>
            <span className="font-mono-metric text-[11px]">{detail?.noise_file || "—"}</span>
          </div>
        </div>
      </RevealUp>

      {detail && (
        <RevealUp>
          <div className="rounded-3xl bg-[var(--bg-subtle)] border border-[var(--accent)]/25 p-5">
            <span className="text-[11px] uppercase tracking-wider text-[var(--accent)] font-semibold">
              Ground-Truth Human Transcript (What Was Actually Spoken)
            </span>
            <p className="mt-1 text-base font-medium leading-relaxed text-[var(--text-primary)]">
              {detail.transcript}
            </p>
          </div>
        </RevealUp>
      )}

      {detail && (
        <StaggerGrid className="grid md:grid-cols-2 xl:grid-cols-4 gap-5">
          {detail.methods.map((m) => {
            const playingThis = playingUrl === m.audio_url;
            return (
              <StaggerItem key={m.audio_url}>
                <div className="rounded-3xl pastel-card p-5 h-full flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="font-semibold text-base text-[var(--text-primary)]">{m.label}</h3>
                        <span className="text-[11px] text-[var(--text-muted)]">{m.type}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleCardPlay(m.audio_url)}
                        className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                          playingThis
                            ? "bg-[var(--accent)] text-[var(--accent-contrast)] shadow-md"
                            : "bg-[var(--text-primary)] text-[var(--bg-page)] hover:opacity-85"
                        }`}
                        aria-label={playingThis ? `Pause ${m.label}` : `Play ${m.label}`}
                      >
                        {playingThis ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                      </button>
                    </div>

                    <audio
                      ref={(el) => {
                        audioRefs.current[m.audio_url] = el;
                      }}
                      controls
                      preload="metadata"
                      src={m.audio_url}
                      crossOrigin="anonymous"
                      onPlay={(e) => handleAudioPlay(m.audio_url, e.currentTarget)}
                      onPause={() => setPlayingUrl((cur) => (cur === m.audio_url ? null : cur))}
                      onEnded={() => setPlayingUrl((cur) => (cur === m.audio_url ? null : cur))}
                      className="w-full h-9"
                    />

                    <AudioVisualizer audioUrl={m.audio_url} title={m.label} />
                  </div>

                  <div className="pt-3 border-t border-[var(--hairline)] space-y-2.5 text-xs">
                    {m.metrics && (
                      <div className="grid grid-cols-2 gap-2">
                        <div className="rounded-2xl bg-[var(--bg-input)] border border-[var(--hairline)] p-2.5">
                          <span className="text-[var(--text-muted)] block">
                            STOI <MetricInfoBadge term="STOI" />
                          </span>
                          <span className="font-mono-metric font-semibold text-sm text-[var(--text-primary)]">
                            {m.metrics.stoi !== null ? m.metrics.stoi.toFixed(3) : "n/a"}
                          </span>
                        </div>
                        <div className="rounded-2xl bg-[var(--bg-input)] border border-[var(--hairline)] p-2.5">
                          <span className="text-[var(--text-muted)] block">
                            SI-SDR <MetricInfoBadge term="SI-SDR" />
                          </span>
                          <span className="font-mono-metric font-semibold text-sm text-[var(--text-primary)]">
                            {m.metrics.sisdr !== null ? `${m.metrics.sisdr.toFixed(1)} dB` : "n/a"}
                          </span>
                        </div>
                      </div>
                    )}

                    {m.asr ? (
                      <div className="rounded-2xl bg-[var(--bg-input)] border border-[var(--hairline)] p-3 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[var(--accent)]">Whisper Transcript</span>
                          <span className="font-mono-metric px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[var(--accent)] font-semibold">
                            WER {m.asr.wer !== null ? `${(m.asr.wer * 100).toFixed(1)}%` : "n/a"}
                          </span>
                        </div>
                        <p className="leading-relaxed text-[var(--text-primary)]">
                          {m.asr.diff.map((tok, i) =>
                            tok.type === "equal" ? (
                              <span key={i}>{tok.text} </span>
                            ) : tok.type === "del" ? (
                              <span key={i} className="text-[var(--blush-text)] line-through mr-1">
                                {tok.text}
                              </span>
                            ) : (
                              <span key={i} className="text-[var(--sage-text)] bg-[var(--sage-bg)] px-1 rounded mr-1 font-medium">
                                {tok.text}
                              </span>
                            )
                          )}
                        </p>
                      </div>
                    ) : (
                      <p className="text-[11px] text-[var(--text-muted)] italic">
                        Whisper ASR not yet run for this clip.
                      </p>
                    )}
                  </div>
                </div>
              </StaggerItem>
            );
          })}
        </StaggerGrid>
      )}
    </div>
  );
}
