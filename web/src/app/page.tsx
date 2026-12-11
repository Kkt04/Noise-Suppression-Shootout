"use client";

import React, { useEffect, useState } from "react";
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
import { MeadowBackdrop } from "@/components/MeadowHeroArt";
import { SectionHeader } from "@/components/DesignSystem";
import { AnimatedCounter, MetricInfoBadge } from "@/components/TooltipGlossary";
import { useSharedAudio } from "@/lib/audioContext";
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
  const { playUrl, isPlaying, activeUrl } = useSharedAudio();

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
  const isSamplePlaying = isPlaying && activeUrl === sampleUrl;

  return (
    <div className="space-y-20">
      {/* Flower-Meadow Inspired Hero */}
      <section className="rounded-[2.5rem] pastel-card overflow-hidden relative">
        <div className="p-6 sm:p-10 lg:p-14 grid lg:grid-cols-12 gap-10 items-center relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-7 space-y-6"
          >
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#efeafb] border border-[#6b54b8]/20 text-[#6b54b8] text-[11px] font-semibold tracking-[0.14em] uppercase">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Audio Intelligence · Research Lab</span>
            </div>

            <h1 className="font-serif-display text-4xl sm:text-5xl lg:text-[3.75rem] leading-[1.03] text-[#181622] tracking-tight">
              Cleaner Audio.
              <br />
              Clearer Conversations.
            </h1>

            <p className="text-base sm:text-lg text-[#5d586e] leading-relaxed max-w-xl">
              An experimental benchmarking platform that measures how effectively noise
              suppression algorithms remove background noise while preserving the human voice.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/results"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#181622] text-[#faf7f2] text-sm font-semibold hover:bg-[#2d293e] transition-all shadow-md"
              >
                <span>Explore the Benchmark</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/findings"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#fdfbf8] border border-[#181622]/15 text-[#181622] text-sm font-semibold hover:bg-[#efeafb] transition-colors"
              >
                <span>View Methodology</span>
              </Link>
            </div>

            {/* Interactive Audio Preview Pill */}
            <div className="pt-2">
              <div className="inline-flex flex-wrap items-center gap-2 p-2 rounded-2xl bg-[#faf7f2]/90 border border-[#181622]/[0.08] shadow-xs">
                <button
                  onClick={() => playUrl(sampleUrl, `${sampleMethod} @ 0 dB`)}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#6b54b8] text-[#faf7f2] text-xs font-semibold hover:bg-[#5942a3] transition-colors"
                >
                  {isSamplePlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isSamplePlaying ? "Pause Sample" : "Hear 0 dB Sample"}</span>
                </button>
                <div className="flex items-center gap-1 text-xs">
                  {["clean", "noisy", "noisereduce", "spectral_subtraction"].map((m) => (
                    <button
                      key={m}
                      onClick={() => {
                        setSampleMethod(m);
                        playUrl(`/api/audio?method=${m}&clip=${sampleClip}&snr=${sampleSnr}`, `${m} @ 0 dB`);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg transition-colors ${
                        sampleMethod === m
                          ? "bg-[#efeafb] text-[#6b54b8] font-semibold"
                          : "text-[#5d586e] hover:text-[#181622]"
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
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="lg:col-span-5 flex justify-center relative"
          >
            <div className="relative rounded-[2rem] bg-gradient-to-b from-[#efeafb]/70 via-[#fdfbf8]/80 to-[#f8e3eb]/50 p-6 border border-[#181622]/[0.06] shadow-sm">
              {data && (
                <>
                  <motion.div
                    animate={{ y: [0, -6, 0] }}
                    transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
                    className="hidden sm:flex items-center gap-2 absolute -left-5 top-8 z-20 px-3.5 py-2 rounded-2xl bg-[#fdfbf8]/95 backdrop-blur-md border border-[#181622]/[0.08] shadow-md text-xs"
                  >
                    <span className="w-2 h-2 rounded-full bg-[#375a45]" />
                    <span className="font-mono-metric font-semibold text-[#181622]">
                      {data.counts.clean_clips}
                    </span>
                    <span className="text-[#5d586e]">clean clips</span>
                  </motion.div>

                  <motion.div
                    animate={{ y: [0, 6, 0] }}
                    transition={{ duration: 5.2, repeat: Infinity, ease: "easeInOut" }}
                    className="hidden sm:flex items-center gap-2 absolute -right-5 bottom-14 z-20 px-3.5 py-2 rounded-2xl bg-[#181622] text-[#faf7f2] shadow-lg text-xs"
                  >
                    <span className="font-mono-metric font-semibold text-[#c8b8f0]">
                      {data.counts.metric_rows.toLocaleString()}
                    </span>
                    <span className="text-[#faf7f2]/80">evaluations</span>
                  </motion.div>
                </>
              )}
              <AudioOrb size={300} />
            </div>
          </motion.div>
        </div>

        {/* Flower Meadow Horizon + Chrome Acoustic Discs */}
        <MeadowBackdrop />
      </section>

      {/* Experiment Overview Numbers */}
      {data && (
        <section aria-label="Experiment overview">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-3xl pastel-card p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-[#5d586e]">Clean Clips</p>
              <p className="mt-2 text-3xl font-semibold text-[#181622]">
                <AnimatedCounter value={data.counts.clean_clips} />
              </p>
              <p className="mt-1 text-xs text-[#5d586e]">LibriSpeech test-clean utterances</p>
            </div>

            <div className="rounded-3xl pastel-card p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-[#5d586e]">Noisy Recordings</p>
              <p className="mt-2 text-3xl font-semibold text-[#181622]">
                <AnimatedCounter value={data.counts.noisy_recordings} />
              </p>
              <p className="mt-1 text-xs text-[#5d586e]">
                4 SNRs ({data.snrs_db.join(", ")} dB) · {data.counts.noise_files.toLocaleString()} noise WAVs
              </p>
            </div>

            <div className="rounded-3xl pastel-card p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-[#5d586e]">Available Methods</p>
              <p className="mt-2 text-3xl font-semibold text-[#181622]">
                <AnimatedCounter value={data.counts.available_methods} />
                <span className="text-base font-normal text-[#5d586e]"> / {data.counts.configured_methods}</span>
              </p>
              <p className="mt-1 text-xs text-[#5d586e]">
                {data.skipped_methods.length} skipped (missing deps)
              </p>
            </div>

            <div className="rounded-3xl pastel-card p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-[#5d586e]">Completed Evaluations</p>
              <p className="mt-2 text-3xl font-semibold text-[#181622]">
                <AnimatedCounter value={data.counts.metric_rows} />
              </p>
              <p className="mt-1 text-xs text-[#5d586e]">
                Quality rows · {data.counts.asr_rows} Whisper ASR rows ({data.counts.asr_clips_evaluated} clips)
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Smooth 4-Step Pipeline */}
      <section id="how-it-works" className="space-y-6">
        <SectionHeader
          eyebrow="Benchmarking Pipeline"
          title="How the Experiment Works"
          subtitle="An evaluation and benchmarking study—no models are trained. Select any step below to see what happens to the audio."
        />

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {STEPS.map((step, idx) => {
            const isSelected = activeStep === idx;
            return (
              <button
                key={step.num}
                type="button"
                onClick={() => setActiveStep(idx)}
                className={`text-left rounded-3xl p-5 border transition-all duration-200 ${
                  isSelected
                    ? "bg-[#efeafb] border-[#6b54b8]/45 shadow-sm"
                    : "pastel-card hover:border-[#6b54b8]/25"
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <span
                    className={`font-mono-metric text-xs px-2.5 py-1 rounded-full ${
                      isSelected
                        ? "bg-[#181622] text-[#faf7f2] font-semibold"
                        : "bg-[#faf7f2] text-[#5d586e] border border-[#181622]/[0.08]"
                    }`}
                  >
                    Step {step.num}
                  </span>
                </div>
                <h3 className="font-semibold text-base text-[#181622] mb-1.5">{step.title}</h3>
                <p className="text-xs leading-relaxed text-[#5d586e]">{step.summary}</p>
              </button>
            );
          })}
        </div>

        <div className="rounded-3xl pastel-card p-6 border-l-4 border-l-[#6b54b8]">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeStep}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div>
                <span className="font-mono-metric text-xs text-[#6b54b8] font-semibold uppercase tracking-wider">
                  Step {STEPS[activeStep].num} — {STEPS[activeStep].title}
                </span>
                <p className="mt-1.5 text-sm text-[#181622] leading-relaxed max-w-3xl">
                  {STEPS[activeStep].detail}
                </p>
              </div>
              <Link
                href="/compare"
                className="shrink-0 text-xs font-semibold text-[#6b54b8] hover:underline underline-offset-4"
              >
                Hear this in Listen & Compare →
              </Link>
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* Denoising Methods & Pipeline Status */}
      {data && (
        <section className="flex flex-col lg:flex-row gap-8 items-start">
          <div className="lg:w-7/12 min-w-0 space-y-4">
            <h2 className="font-serif-display text-3xl text-[#181622]">Denoising Methods</h2>
            <p className="text-sm text-[#5d586e]">
              Configured methods in <code className="font-mono-metric bg-[#efeafb] px-1.5 py-0.5 rounded text-[#6b54b8]">config.yaml</code>. Missing dependencies are skipped safely rather than faked.
            </p>
            <div className="grid sm:grid-cols-2 gap-3.5">
              {data.methods.map((m) => (
                <motion.div
                  key={m.id}
                  whileHover={{ y: -2 }}
                  transition={{ duration: 0.15 }}
                  className={`rounded-3xl p-4 border ${
                    m.available ? "pastel-card" : "bg-[#faf7f2]/60 border-[#181622]/[0.06] opacity-75"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="font-semibold text-sm text-[#181622]">{m.label}</span>
                    {m.available ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#e2ede0] text-[#375a45]">
                        <CheckCircle2 className="w-3 h-3" /> Tested
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#f8e3eb] text-[#8f3b58]">
                        <AlertTriangle className="w-3 h-3" /> Skipped
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#5d586e]">{m.short}</p>
                  {m.reason && (
                    <p className="mt-2 text-[11px] text-[#8f3b58] font-medium">{m.reason}</p>
                  )}
                </motion.div>
              ))}
            </div>
          </div>

          <div className="lg:w-5/12 min-w-0 rounded-3xl pastel-card p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#6b54b8]">
              <Sliders className="w-4 h-4" />
              <h3 className="font-serif-display text-2xl text-[#181622]">Key Metrics & Pipeline Status</h3>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between py-2 border-b border-[#181622]/[0.07]">
                <span className="text-[#5d586e]">
                  STOI <MetricInfoBadge term="STOI" />
                </span>
                <span className="font-medium text-[#375a45]">Available (1,200 rows)</span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-[#181622]/[0.07]">
                <span className="text-[#5d586e]">
                  SI-SDR <MetricInfoBadge term="SI-SDR" />
                </span>
                <span className="font-medium text-[#375a45]">Available (1,200 rows)</span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-[#181622]/[0.07]">
                <span className="text-[#5d586e]">
                  Whisper WER ({data.whisper_model}) <MetricInfoBadge term="WER" />
                </span>
                <span className="font-medium text-[#6b54b8]">
                  Partial ({data.counts.asr_clips_evaluated} / {data.counts.clean_clips} clips)
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-[#181622]/[0.07]">
                <span className="text-[#5d586e]">
                  PESQ <MetricInfoBadge term="PESQ" />
                </span>
                <span className="font-medium text-[#8f3b58]">
                  {data.pesq_available ? "Available" : "Unavailable (missing package)"}
                </span>
              </div>
            </div>

            {data.noise_category_note && (
              <p className="text-xs text-[#5d586e] bg-[#efeafb]/60 p-3 rounded-2xl border border-[#6b54b8]/15">
                <strong className="text-[#181622]">Note:</strong> {data.noise_category_note}
              </p>
            )}

            <div className="pt-1 flex items-center justify-between">
              <Link
                href="/findings"
                className="text-xs font-semibold text-[#6b54b8] underline underline-offset-4 hover:text-[#181622]"
              >
                Methodology & Findings →
              </Link>
              <Link
                href="/compare"
                className="text-xs font-semibold text-[#6b54b8] underline underline-offset-4 hover:text-[#181622]"
              >
                Listen & Compare audio →
              </Link>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
