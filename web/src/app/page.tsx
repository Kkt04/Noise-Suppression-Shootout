"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  Play,
  Pause,
  Sliders,
  Sparkles,
} from "lucide-react";
import { AudioOrb } from "@/components/AudioOrb";
import { createAudioLevel } from "@/lib/audioLevel";
import { MeadowBackdrop, HeroAtmosphere } from "@/components/MeadowHeroArt";
import {
  RevealFromLeft,
  RevealFromRight,
  RevealUp,
  SectionHeader,
  StaggerGrid,
  StaggerItem,
} from "@/components/DesignSystem";
import { AnimatedCounter, MetricInfoBadge } from "@/components/TooltipGlossary";
import type { OverviewData } from "@/lib/types";

const STEPS = [
  {
    num: "01",
    title: "Clean Speech",
    summary: "Start with 100 studio-clean human speech recordings from LibriSpeech.",
    detail:
      "Each recording is 2 to 15 seconds long and comes with a verified human transcript so we know the exact words spoken before any noise is added.",
  },
  {
    num: "02",
    title: "Add Noise",
    summary: "Mix in real-world background sounds at 0, 5, 10, and 20 dB SNR.",
    detail:
      "Using 2,000 ESC-50 noise clips, we create 400 noisy mixtures across four Signal-to-Noise Ratios—from very loud background noise (0 dB) to subtle noise (20 dB).",
  },
  {
    num: "03",
    title: "Remove Noise",
    summary: "Run open-source noise suppression algorithms on every noisy clip.",
    detail:
      "Each available denoiser attempts to strip out the background noise while keeping the human voice intact. Methods with missing dependencies are skipped gracefully.",
  },
  {
    num: "04",
    title: "Evaluate Results",
    summary: "Score audio quality (STOI, SI-SDR) and Whisper speech recognition (WER).",
    detail:
      "We test whether making audio sound cleaner to humans actually helps Whisper transcribe it—or if denoising artifacts cause more word errors.",
  },
];

export default function OverviewPage() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [activeStep, setActiveStep] = useState<number>(0);
  const [sampleMethod, setSampleMethod] = useState<string>("noisy");
  const [isSamplePlaying, setIsSamplePlaying] = useState(false);

  const heroSectionRef = useRef<HTMLElement | null>(null);
  const heroAudioRef = useRef<HTMLAudioElement | null>(null);
  const levelGetterRef = useRef<(() => number) | null>(null);
  const levelCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    fetch("/api/overview")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setData(d);
      })
      .catch(() => {});
  }, []);

  const sampleClip = "1089-134686-0001";
  const sampleSnr = 0;
  const sampleUrl = `/api/audio?method=${sampleMethod}&clip=${sampleClip}&snr=${sampleSnr}`;

  useEffect(() => {
    const el = heroAudioRef.current;
    if (!el) return;
    const { getLevel, cleanup } = createAudioLevel(el);
    levelGetterRef.current = getLevel;
    levelCleanupRef.current = cleanup;
    return () => cleanup();
  }, []);

  const toggleSample = useCallback(() => {
    const el = heroAudioRef.current;
    if (!el) return;
    if (el.paused) el.play().catch(() => {});
    else el.pause();
  }, []);

  const switchSampleMethod = useCallback((m: string) => {
    setSampleMethod(m);
    const el = heroAudioRef.current;
    if (!el) return;
    el.src = `/api/audio?method=${m}&clip=${sampleClip}&snr=${sampleSnr}`;
    el.play().catch(() => {});
  }, []);

  const getHeroLevel = useCallback(() => {
    return isSamplePlaying && levelGetterRef.current ? levelGetterRef.current() : 0;
  }, [isSamplePlaying]);

  return (
    <div className="space-y-20">
      {/* Flower-Meadow Inspired Hero */}
      <section ref={heroSectionRef} className="rounded-[2.5rem] pastel-card overflow-hidden relative">
        <HeroAtmosphere heroRef={heroSectionRef} />
        <div className="p-6 sm:p-10 lg:p-14 grid lg:grid-cols-12 gap-10 items-center relative z-10">
          <motion.div
            initial={{ opacity: 0, x: -24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-7 space-y-6"
          >
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[var(--bg-subtle)] border border-[var(--accent)]/25 text-[var(--accent)] text-[11px] font-semibold tracking-[0.14em] uppercase">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Audio Intelligence · Research Lab</span>
            </div>

            <h1 className="font-serif-display text-4xl sm:text-5xl lg:text-[3.75rem] leading-[1.03] text-[var(--text-primary)] tracking-tight">
              Cleaner Audio.
              <br />
              Clearer Conversations.
            </h1>

            <p className="text-base sm:text-lg text-[var(--text-muted)] leading-relaxed max-w-xl">
              An experimental benchmarking platform that measures how effectively noise
              suppression algorithms remove background noise while preserving the human voice.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/results"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[var(--text-primary)] text-[var(--bg-page)] text-sm font-semibold hover:opacity-90 transition-all shadow-md"
              >
                <span>Explore the Benchmark</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/findings"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[var(--bg-card)] border border-[var(--hairline)] text-[var(--text-primary)] text-sm font-semibold hover:bg-[var(--bg-subtle)] transition-colors"
              >
                <span>View Methodology</span>
              </Link>
            </div>

            {/* Interactive Audio Preview Pill + Compact ASCII Orb */}
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <audio
                ref={heroAudioRef}
                src={sampleUrl}
                preload="none"
                crossOrigin="anonymous"
                onPlay={() => setIsSamplePlaying(true)}
                onPause={() => setIsSamplePlaying(false)}
                onEnded={() => setIsSamplePlaying(false)}
                className="hidden"
              />
              <div className="inline-flex flex-wrap items-center gap-2 p-2 rounded-2xl bg-[var(--bg-input)] border border-[var(--hairline)] shadow-xs">
                <button
                  type="button"
                  onClick={toggleSample}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-contrast)] text-xs font-semibold hover:opacity-90 transition-opacity"
                >
                  {isSamplePlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isSamplePlaying ? "Pause Sample" : "Hear 0 dB Sample"}</span>
                </button>
                <div className="flex items-center gap-1 text-xs">
                  {["clean", "noisy", "noisereduce", "spectral_subtraction"].map((m) => (
                    <button
                      type="button"
                      key={m}
                      onClick={() => switchSampleMethod(m)}
                      className={`px-2.5 py-1.5 rounded-lg transition-colors ${
                        sampleMethod === m
                          ? "bg-[var(--bg-subtle)] text-[var(--accent)] font-semibold"
                          : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {m === "spectral_subtraction" ? "spectral sub" : m}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.65, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-5 flex justify-center relative"
          >
            <div className="relative rounded-[2rem] bg-[var(--bg-subtle)]/60 p-6 border border-[var(--hairline)] shadow-sm">
              {data && (
                <>
                  <motion.div
                    animate={{ y: [0, -6, 0] }}
                    transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
                    className="hidden sm:flex items-center gap-2 absolute -left-5 top-8 z-20 px-3.5 py-2 rounded-2xl pastel-card backdrop-blur-md text-xs"
                  >
                    <span className="w-2 h-2 rounded-full bg-[var(--sage-text)]" />
                    <span className="font-mono-metric font-semibold text-[var(--text-primary)]">
                      {data.counts.clean_clips}
                    </span>
                    <span className="text-[var(--text-muted)]">clean clips</span>
                  </motion.div>

                  <motion.div
                    animate={{ y: [0, 6, 0] }}
                    transition={{ duration: 5.2, repeat: Infinity, ease: "easeInOut" }}
                    className="hidden sm:flex items-center gap-2 absolute -right-5 bottom-14 z-20 px-3.5 py-2 rounded-2xl bg-[var(--text-primary)] text-[var(--bg-page)] shadow-lg text-xs"
                  >
                    <span className="font-mono-metric font-semibold text-[var(--accent-soft)]">
                      {data.counts.metric_rows.toLocaleString()}
                    </span>
                    <span className="opacity-80">evaluations</span>
                  </motion.div>
                </>
              )}
              <AudioOrb
                size={300}
                getAudioLevel={getHeroLevel}
                isPlaying={isSamplePlaying}
                activeLabel={`${sampleMethod} @ 0 dB`}
              />
            </div>
          </motion.div>
        </div>

        <MeadowBackdrop heroRef={heroSectionRef} />
      </section>

      {/* Staggered Experiment Overview Numbers */}
      {data && (
        <section aria-label="Experiment overview">
          <StaggerGrid className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StaggerItem>
              <div className="rounded-3xl pastel-card p-5 h-full">
                <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">Clean Clips</p>
                <p className="mt-2 text-3xl font-semibold text-[var(--text-primary)]">
                  <AnimatedCounter value={data.counts.clean_clips} />
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">LibriSpeech test-clean utterances</p>
              </div>
            </StaggerItem>

            <StaggerItem>
              <div className="rounded-3xl pastel-card p-5 h-full">
                <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">Noisy Recordings</p>
                <p className="mt-2 text-3xl font-semibold text-[var(--text-primary)]">
                  <AnimatedCounter value={data.counts.noisy_recordings} />
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  4 SNRs ({data.snrs_db.join(", ")} dB) · {data.counts.noise_files.toLocaleString()} noise WAVs
                </p>
              </div>
            </StaggerItem>

            <StaggerItem>
              <div className="rounded-3xl pastel-card p-5 h-full">
                <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">Available Methods</p>
                <p className="mt-2 text-3xl font-semibold text-[var(--text-primary)]">
                  <AnimatedCounter value={data.counts.available_methods} />
                  <span className="text-base font-normal text-[var(--text-muted)]"> / {data.counts.configured_methods}</span>
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  {data.skipped_methods.length} skipped (missing deps)
                </p>
              </div>
            </StaggerItem>

            <StaggerItem>
              <div className="rounded-3xl pastel-card p-5 h-full">
                <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">Completed Evaluations</p>
                <p className="mt-2 text-3xl font-semibold text-[var(--text-primary)]">
                  <AnimatedCounter value={data.counts.metric_rows} />
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Quality rows · {data.counts.asr_rows} Whisper ASR rows ({data.counts.asr_clips_evaluated} clips)
                </p>
              </div>
            </StaggerItem>
          </StaggerGrid>
        </section>
      )}

      {/* Smooth 4-Step Pipeline */}
      <section id="how-it-works" className="space-y-6">
        <SectionHeader
          eyebrow="Benchmarking Pipeline"
          title="How the Experiment Works"
          subtitle="An evaluation and benchmarking study—no models are trained. Select any step below to see what happens to the audio."
        />

        <StaggerGrid className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {STEPS.map((step, idx) => {
            const isSelected = activeStep === idx;
            return (
              <StaggerItem key={step.num}>
                <button
                  type="button"
                  onClick={() => setActiveStep(idx)}
                  className={`w-full h-full text-left rounded-3xl p-5 border transition-all duration-200 ${
                    isSelected
                      ? "bg-[var(--bg-subtle)] border-[var(--accent)]/50 shadow-sm"
                      : "pastel-card hover:border-[var(--accent)]/30"
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <span
                      className={`font-mono-metric text-xs px-2.5 py-1 rounded-full ${
                        isSelected
                          ? "bg-[var(--text-primary)] text-[var(--bg-page)] font-semibold"
                          : "bg-[var(--bg-input)] text-[var(--text-muted)] border border-[var(--hairline)]"
                      }`}
                    >
                      Step {step.num}
                    </span>
                  </div>
                  <h3 className="font-semibold text-base text-[var(--text-primary)] mb-1.5">{step.title}</h3>
                  <p className="text-xs leading-relaxed text-[var(--text-muted)]">{step.summary}</p>
                </button>
              </StaggerItem>
            );
          })}
        </StaggerGrid>

        <RevealUp>
          <div className="rounded-3xl pastel-card p-6 border-l-4 border-l-[var(--accent)]">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeStep}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <span className="font-mono-metric text-xs text-[var(--accent)] font-semibold uppercase tracking-wider">
                    Step {STEPS[activeStep].num} — {STEPS[activeStep].title}
                  </span>
                  <p className="mt-1.5 text-sm text-[var(--text-primary)] leading-relaxed max-w-3xl">
                    {STEPS[activeStep].detail}
                  </p>
                </div>
                <Link
                  href="/compare"
                  className="shrink-0 text-xs font-semibold text-[var(--accent)] hover:underline underline-offset-4"
                >
                  Hear this in Listen & Compare →
                </Link>
              </motion.div>
            </AnimatePresence>
          </div>
        </RevealUp>
      </section>

      {/* Left-to-Right Methods & Right-to-Left Pipeline Status */}
      {data && (
        <section className="flex flex-col lg:flex-row gap-8 items-start">
          <RevealFromLeft className="lg:w-7/12 min-w-0 space-y-4">
            <h2 className="font-serif-display text-3xl text-[var(--text-primary)]">Denoising Methods</h2>
            <p className="text-sm text-[var(--text-muted)]">
              Configured methods in <code className="font-mono-metric bg-[var(--bg-subtle)] px-1.5 py-0.5 rounded text-[var(--accent)]">config.yaml</code>. Missing dependencies are skipped safely rather than faked.
            </p>
            <div className="grid sm:grid-cols-2 gap-3.5">
              {data.methods.map((m) => (
                <motion.div
                  key={m.id}
                  whileHover={{ y: -2 }}
                  transition={{ duration: 0.15 }}
                  className={`rounded-3xl p-4 border ${
                    m.available ? "pastel-card" : "bg-[var(--bg-card)]/60 border-[var(--hairline)] opacity-75"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="font-semibold text-sm text-[var(--text-primary)]">{m.label}</span>
                    {m.available ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[var(--sage-bg)] text-[var(--sage-text)]">
                        <CheckCircle2 className="w-3 h-3" /> Tested
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[var(--blush-bg)] text-[var(--blush-text)]">
                        <AlertTriangle className="w-3 h-3" /> Skipped
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">{m.short}</p>
                  {m.reason && (
                    <p className="mt-2 text-[11px] text-[var(--blush-text)] font-medium">{m.reason}</p>
                  )}
                </motion.div>
              ))}
            </div>
          </RevealFromLeft>

          <RevealFromRight className="lg:w-5/12 min-w-0 rounded-3xl pastel-card p-6 space-y-4">
            <div className="flex items-center gap-2 text-[var(--accent)]">
              <Sliders className="w-4 h-4" />
              <h3 className="font-serif-display text-2xl text-[var(--text-primary)]">Key Metrics & Pipeline Status</h3>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between py-2 border-b border-[var(--hairline)]">
                <span className="text-[var(--text-muted)]">
                  STOI <MetricInfoBadge term="STOI" />
                </span>
                <span className="font-medium text-[var(--sage-text)]">Available (1,200 rows)</span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-[var(--hairline)]">
                <span className="text-[var(--text-muted)]">
                  SI-SDR <MetricInfoBadge term="SI-SDR" />
                </span>
                <span className="font-medium text-[var(--sage-text)]">Available (1,200 rows)</span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-[var(--hairline)]">
                <span className="text-[var(--text-muted)]">
                  Whisper WER ({data.whisper_model}) <MetricInfoBadge term="WER" />
                </span>
                <span className="font-medium text-[var(--accent)]">
                  Partial ({data.counts.asr_clips_evaluated} / {data.counts.clean_clips} clips)
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-[var(--hairline)]">
                <span className="text-[var(--text-muted)]">
                  PESQ <MetricInfoBadge term="PESQ" />
                </span>
                <span className="font-medium text-[var(--blush-text)]">
                  {data.pesq_available ? "Available" : "Unavailable (missing package)"}
                </span>
              </div>
            </div>

            {data.noise_category_note && (
              <p className="text-xs text-[var(--text-muted)] bg-[var(--bg-subtle)] p-3 rounded-2xl border border-[var(--accent)]/15">
                <strong className="text-[var(--text-primary)]">Note:</strong> {data.noise_category_note}
              </p>
            )}

            <div className="pt-1 flex items-center justify-between">
              <Link
                href="/findings"
                className="text-xs font-semibold text-[var(--accent)] underline underline-offset-4 hover:opacity-80"
              >
                Methodology & Findings →
              </Link>
              <Link
                href="/compare"
                className="text-xs font-semibold text-[var(--accent)] underline underline-offset-4 hover:opacity-80"
              >
                Listen & Compare audio →
              </Link>
            </div>
          </RevealFromRight>
        </section>
      )}
    </div>
  );
}
