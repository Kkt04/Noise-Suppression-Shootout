"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { AlertCircle, Pause, Play, Shuffle } from "lucide-react";
import { AsciiVoiceOrb, createAudioLevel } from "@/components/ui/ascii-voice-orb";
import { AudioVisualizer } from "@/components/AudioVisualizer";
import { RevealFromLeft, RevealFromRight, RevealUp } from "@/components/DesignSystem";
import { MetricInfoBadge } from "@/components/TooltipGlossary";
import { PageSkeleton } from "@/components/PageSkeleton";
import type { ClipDetailData, ClipItem } from "@/lib/types";

export default function ListenComparePage() {
  const [clips, setClips] = useState<ClipItem[]>([]);
  const [selectedClip, setSelectedClip] = useState<string>("");
  const [selectedSnr, setSelectedSnr] = useState<number>(0);
  const [detail, setDetail] = useState<ClipDetailData | null>(null);
  const [loadingClips, setLoadingClips] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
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
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((d) => {
        const list: ClipItem[] = d.clips || [];
        setClips(list);
        if (list.length > 0) {
          setSelectedClip(list[0].clip);
          setSelectedSnr(list[0].snrs[0] ?? 0);
        }
        setLoadingClips(false);
      })
      .catch(() => setLoadingClips(false));
  }, []);

  useEffect(() => {
    if (!selectedClip) return;
    const controller = new AbortController();
    setLoadingDetail(true);
    setDetailError(null);
    setDetail(null);

    fetch(
      `/api/clip-detail?clip=${encodeURIComponent(selectedClip)}&snr=${selectedSnr}`,
      { signal: controller.signal }
    )
      .then(async (r) => {
        if (!r.ok) {
          const err = await r.json().catch(() => ({}));
          throw new Error(err.error || `Failed to load clip (${r.status})`);
        }
        return r.json();
      })
      .then((d: ClipDetailData) => {
        setDetail(d);
        setLoadingDetail(false);
      })
      .catch((err) => {
        if (err.name === "AbortError") return;
        setDetailError(err.message || "Could not load recording details.");
        setLoadingDetail(false);
      });

    return () => controller.abort();
  }, [selectedClip, selectedSnr]);

  const handleClipChange = (nextClip: string) => {
    setSelectedClip(nextClip);
    const meta = clips.find((c) => c.clip === nextClip);
    if (meta && meta.snrs.length > 0 && !meta.snrs.includes(selectedSnr)) {
      setSelectedSnr(meta.snrs[0]);
    }
  };

  const pickRandom = () => {
    if (clips.length === 0) return;
    const c = clips[Math.floor(Math.random() * clips.length)];
    setSelectedClip(c.clip);
    setSelectedSnr(c.snrs[Math.floor(Math.random() * c.snrs.length)] ?? 0);
  };

  const currentClipMeta = clips.find((c) => c.clip === selectedClip);

  if (loadingClips) {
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
        <RevealFromRight className="flex items-center justify-center shrink-0">
          <AsciiVoiceOrb
            size={165}
            preset="lilac"
            getAudioLevel={getOrbLevel}
            isPlaying={Boolean(playingUrl)}
          />
        </RevealFromRight>
      </div>

      <RevealUp>
        <div className="rounded-3xl pastel-card p-5 grid md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-6">
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="clip-selector" className="text-xs font-semibold text-[var(--accent)]">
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
              id="clip-selector"
              value={selectedClip}
              onChange={(e) => handleClipChange(e.target.value)}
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
                  type="button"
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
            <span className="font-mono-metric text-[11px] break-all">
              {loadingDetail ? "Loading..." : detail?.noise_file || "—"}
            </span>
          </div>
        </div>
      </RevealUp>

      {/* Loading State for Clip Switch */}
      {loadingDetail && (
        <div className="space-y-6 animate-pulse" aria-busy="true">
          <div className="rounded-3xl bg-[var(--bg-subtle)] border border-[var(--accent)]/20 p-5 h-20" />
          <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-5">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="rounded-3xl pastel-card p-5 h-80 space-y-3">
                <div className="h-5 w-32 rounded-lg bg-[var(--bg-subtle)]" />
                <div className="h-9 w-full rounded-xl bg-[var(--bg-subtle)]" />
                <div className="h-36 w-full rounded-xl bg-[var(--bg-subtle)] opacity-60" />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Error State */}
      {!loadingDetail && detailError && (
        <div className="rounded-3xl pastel-card p-8 flex items-center gap-3 text-sm text-[var(--blush-text)]">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <div>
            <p className="font-semibold">Unable to load recording {selectedClip}</p>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">{detailError}. Please pick another recording above.</p>
          </div>
        </div>
      )}

      {/* Loaded Recording Details */}
      {!loadingDetail && detail && (
        <motion.div
          key={`${detail.clip}-${detail.snr}`}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24 }}
          className="space-y-6"
        >
          <div className="rounded-3xl bg-[var(--bg-subtle)] border border-[var(--accent)]/25 p-5">
            <span className="text-[11px] uppercase tracking-wider text-[var(--accent)] font-semibold">
              Ground-Truth Human Transcript (What Was Actually Spoken)
            </span>
            <p className="mt-1 text-base font-medium leading-relaxed text-[var(--text-primary)] break-words">
              {detail.transcript || "Not available"}
            </p>
          </div>

          <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-5">
            {detail.methods.map((m) => {
              const playingThis = playingUrl === m.audio_url;
              return (
                <div
                  key={m.audio_url}
                  className="rounded-3xl pastel-card p-5 h-full flex flex-col justify-between gap-4"
                >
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
                    {m.method !== "clean" && (
                      <div className="grid grid-cols-2 gap-2">
                        <div className="rounded-2xl bg-[var(--bg-input)] border border-[var(--hairline)] p-2.5">
                          <span className="text-[var(--text-muted)] block">
                            STOI <MetricInfoBadge term="STOI" />
                          </span>
                          <span className="font-mono-metric font-semibold text-sm text-[var(--text-primary)]">
                            {m.metrics?.stoi !== null && m.metrics?.stoi !== undefined
                              ? m.metrics.stoi.toFixed(3)
                              : "Not available"}
                          </span>
                        </div>
                        <div className="rounded-2xl bg-[var(--bg-input)] border border-[var(--hairline)] p-2.5">
                          <span className="text-[var(--text-muted)] block">
                            SI-SDR <MetricInfoBadge term="SI-SDR" />
                          </span>
                          <span className="font-mono-metric font-semibold text-sm text-[var(--text-primary)]">
                            {m.metrics?.sisdr !== null && m.metrics?.sisdr !== undefined
                              ? `${m.metrics.sisdr.toFixed(1)} dB`
                              : "Not available"}
                          </span>
                        </div>
                      </div>
                    )}

                    {m.asr ? (
                      <div className="rounded-2xl bg-[var(--bg-input)] border border-[var(--hairline)] p-3 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[var(--accent)]">Whisper Transcript</span>
                          <span className="font-mono-metric px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[var(--accent)] font-semibold">
                            WER {m.asr.wer !== null ? `${(m.asr.wer * 100).toFixed(1)}%` : "n/a"}
                          </span>
                        </div>
                        <p className="leading-relaxed text-[var(--text-primary)] break-words">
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
                        Whisper transcript: Not available for this clip.
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>
      )}
    </div>
  );
}
