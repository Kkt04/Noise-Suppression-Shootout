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
      {/* Hero Section */}
      <section className="grid lg:grid-cols-12 gap-10 items-center pt-2 md:pt-6">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="lg:col-span-6 space-y-6"
        >
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#e89149]/15 border border-[#e89149]/30 text-[#f6ba77] text-xs font-semibold tracking-wide uppercase">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Interactive Audio Research Lab</span>
          </div>

          <h1 className="font-serif-display text-4xl sm:text-5xl lg:text-6xl leading-[1.05] text-[#f4f1ea] tracking-tight">
            Not all clean audio is better audio.
          </h1>

          <p className="text-base sm:text-lg text-[#9b968d] leading-relaxed max-w-xl">
            Discover how noise suppression changes speech quality, intelligibility,
            and machine understanding.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/results"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#e89149] text-[#09090b] text-sm font-semibold hover:bg-[#f6ba77] transition-all shadow-[0_0_25px_rgba(232,145,73,0.3)]"
            >
              <span>Explore the Experiment</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href="#how-it-works"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white/[0.04] border border-white/[0.12] text-[#f4f1ea] text-sm font-semibold hover:bg-white/[0.09] transition-colors"
            >
              <span>How It Works</span>
            </a>
          </div>

          {/* Quick Orb Audio Preview */}
          <div className="pt-2">
            <div className="inline-flex flex-wrap items-center gap-2 p-2 rounded-2xl ink-card">
              <button
                onClick={() => playUrl(sampleUrl, `${sampleMethod} @ 0 dB`)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#e89149] text-[#09090b] text-xs font-semibold hover:bg-[#f6ba77] transition-colors"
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
                        ? "bg-white/[0.14] text-[#f6ba77] font-semibold"
                        : "text-[#9b968d] hover:text-[#f4f1ea]"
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
          className="lg:col-span-6 flex justify-center"
        >
          <div className="relative rounded-[2.5rem] ink-card p-6 sm:p-10">
            {data && (
              <>
                <motion.div
                  animate={{ y: [0, -6, 0] }}
                  transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
                  className="hidden sm:flex items-center gap-2 absolute -left-4 top-10 z-20 px-3.5 py-2 rounded-2xl bg-[#18181e]/90 backdrop-blur-md border border-white/[0.1] shadow-xl text-xs"
                >
                  <span className="w-2 h-2 rounded-full bg-[#e89149]" />
                  <span className="font-mono-metric font-semibold text-[#f4f1ea]">
                    {data.counts.clean_clips}
                  </span>
                  <span className="text-[#9b968d]">clean clips</span>
                </motion.div>

                <motion.div
                  animate={{ y: [0, 6, 0] }}
                  transition={{ duration: 5.2, repeat: Infinity, ease: "easeInOut" }}
                  className="hidden sm:flex items-center gap-2 absolute -right-4 bottom-16 z-20 px-3.5 py-2 rounded-2xl bg-[#18181e]/90 backdrop-blur-md border border-[#e89149]/30 shadow-xl text-xs"
                >
                  <span className="font-mono-metric font-semibold text-[#f6ba77]">
                    {data.counts.metric_rows.toLocaleString()}
                  </span>
                  <span className="text-[#9b968d]">metric rows</span>
                </motion.div>
              </>
            )}
            <AudioOrb size={330} />
          </div>
        </motion.div>
      </section>

      {/* Experiment Overview Numbers */}
      {data && (
        <section aria-label="Experiment overview">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl ink-card p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-[#9b968d]">Clean Clips</p>
              <p className="mt-2 text-3xl font-semibold text-[#f4f1ea]">
                <AnimatedCounter value={data.counts.clean_clips} />
              </p>
              <p className="mt-1 text-xs text-[#9b968d]">LibriSpeech test-clean utterances</p>
            </div>

            <div className="rounded-2xl ink-card p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-[#9b968d]">Noisy Recordings</p>
              <p className="mt-2 text-3xl font-semibold text-[#f4f1ea]">
                <AnimatedCounter value={data.counts.noisy_recordings} />
              </p>
              <p className="mt-1 text-xs text-[#9b968d]">
                4 SNRs ({data.snrs_db.join(", ")} dB) · {data.counts.noise_files.toLocaleString()} noise WAVs
              </p>
            </div>

            <div className="rounded-2xl ink-card p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-[#9b968d]">Available Methods</p>
              <p className="mt-2 text-3xl font-semibold text-[#f4f1ea]">
                <AnimatedCounter value={data.counts.available_methods} />
                <span className="text-base font-normal text-[#9b968d]"> / {data.counts.configured_methods}</span>
              </p>
              <p className="mt-1 text-xs text-[#9b968d]">
                {data.skipped_methods.length} skipped (missing deps)
              </p>
            </div>

            <div className="rounded-2xl ink-card p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-[#9b968d]">Completed Evaluations</p>
              <p className="mt-2 text-3xl font-semibold text-[#f4f1ea]">
                <AnimatedCounter value={data.counts.metric_rows} />
              </p>
              <p className="mt-1 text-xs text-[#9b968d]">
                Quality rows · {data.counts.asr_rows} Whisper ASR rows ({data.counts.asr_clips_evaluated} clips)
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Smooth 4-Step Pipeline Interactive Explorer */}
      <section id="how-it-works" className="space-y-6">
        <div className="max-w-2xl">
          <h2 className="font-serif-display text-3xl sm:text-4xl text-[#f4f1ea]">
            How the Experiment Works
          </h2>
          <p className="mt-2 text-sm sm:text-base text-[#9b968d]">
            This is an evaluation and benchmarking study—not a model-training project. Select any step to inspect what happens to the audio.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {STEPS.map((step, idx) => {
            const isSelected = activeStep === idx;
            return (
              <button
                key={step.num}
                type="button"
                onClick={() => setActiveStep(idx)}
                className={`text-left rounded-2xl p-5 border transition-all duration-200 ${
                  isSelected
                    ? "bg-[#e89149]/15 border-[#e89149]/60 shadow-[0_0_24px_rgba(232,145,73,0.15)]"
                    : "ink-card hover:border-white/20"
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <span
                    className={`font-mono-metric text-xs px-2.5 py-1 rounded-full ${
                      isSelected
                        ? "bg-[#e89149] text-[#09090b] font-semibold"
                        : "bg-white/[0.06] text-[#9b968d]"
                    }`}
                  >
                    Step {step.num}
                  </span>
                </div>
                <h3 className="font-semibold text-base text-[#f4f1ea] mb-1.5">{step.title}</h3>
                <p className="text-xs leading-relaxed text-[#9b968d]">{step.summary}</p>
              </button>
            );
          })}
        </div>

        {/* Dedicated Smooth Detail Stage (no grid jumping!) */}
        <div className="rounded-2xl ink-card p-6 border-l-2 border-l-[#e89149]">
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
                <span className="font-mono-metric text-xs text-[#e89149] uppercase tracking-wider">
                  Step {STEPS[activeStep].num} — {STEPS[activeStep].title}
                </span>
                <p className="mt-1.5 text-sm text-[#f4f1ea]/90 leading-relaxed max-w-3xl">
                  {STEPS[activeStep].detail}
                </p>
              </div>
              <Link
                href="/compare"
                className="shrink-0 text-xs font-semibold text-[#f6ba77] hover:underline underline-offset-4"
              >
                Hear this in Listen & Compare →
              </Link>
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* Denoising Methods & Current Status */}
      {data && (
        <section className="grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-serif-display text-3xl text-[#f4f1ea]">Denoising Methods</h2>
            <p className="text-sm text-[#9b968d]">
              Configured methods in <code className="font-mono-metric bg-white/[0.06] px-1.5 py-0.5 rounded text-[#f6ba77]">config.yaml</code>. Missing dependencies are skipped safely rather than faked.
            </p>
            <div className="grid sm:grid-cols-2 gap-3.5">
              {data.methods.map((m) => (
                <motion.div
                  key={m.id}
                  whileHover={{ y: -2 }}
                  transition={{ duration: 0.15 }}
                  className={`rounded-2xl p-4 border ${
                    m.available ? "ink-card" : "bg-white/[0.02] border-white/[0.05] opacity-70"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="font-semibold text-sm text-[#f4f1ea]">{m.label}</span>
                    {m.available ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
                        <CheckCircle2 className="w-3 h-3" /> Tested
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/25">
                        <AlertTriangle className="w-3 h-3" /> Skipped
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#9b968d]">{m.short}</p>
                  {m.reason && (
                    <p className="mt-2 text-[11px] text-amber-300/90 font-medium">{m.reason}</p>
                  )}
                </motion.div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 rounded-3xl ink-card p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#f6ba77]">
              <Sliders className="w-4 h-4" />
              <h3 className="font-serif-display text-2xl text-[#f4f1ea]">Key Metrics & Pipeline Status</h3>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between py-2 border-b border-white/[0.07]">
                <span className="text-[#9b968d]">
                  STOI <MetricInfoBadge term="STOI" />
                </span>
                <span className="font-medium text-emerald-300">Available (1,200 rows)</span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-white/[0.07]">
                <span className="text-[#9b968d]">
                  SI-SDR <MetricInfoBadge term="SI-SDR" />
                </span>
                <span className="font-medium text-emerald-300">Available (1,200 rows)</span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-white/[0.07]">
                <span className="text-[#9b968d]">
                  Whisper WER ({data.whisper_model}) <MetricInfoBadge term="WER" />
                </span>
                <span className="font-medium text-[#f6ba77]">
                  Partial ({data.counts.asr_clips_evaluated} / {data.counts.clean_clips} clips)
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-white/[0.07]">
                <span className="text-[#9b968d]">
                  PESQ <MetricInfoBadge term="PESQ" />
                </span>
                <span className="font-medium text-amber-300">
                  {data.pesq_available ? "Available" : "Unavailable (missing package)"}
                </span>
              </div>
            </div>

            {data.noise_category_note && (
              <p className="text-xs text-[#9b968d] bg-white/[0.03] p-3 rounded-xl border border-white/[0.06]">
                <strong className="text-[#f4f1ea]">Note:</strong> {data.noise_category_note}
              </p>
            )}

            <div className="pt-1 flex items-center justify-between">
              <Link
                href="/findings"
                className="text-xs font-semibold text-[#f6ba77] underline underline-offset-4 hover:text-[#e89149]"
              >
                Read full Findings report →
              </Link>
              <Link
                href="/compare"
                className="text-xs font-semibold text-[#f6ba77] underline underline-offset-4 hover:text-[#e89149]"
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
