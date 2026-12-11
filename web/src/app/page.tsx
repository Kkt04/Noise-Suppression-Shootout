"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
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
      "Each recording is 2 to 15 seconds long and comes with a verified human transcript so we know the exact words spoken.",
  },
  {
    num: "02",
    title: "Add Noise",
    summary: "Mix in real-world background sounds at 0, 5, 10, and 20 dB SNR.",
    detail:
      "Using 2,000 ESC-50 noise clips, we create 400 noisy mixtures across four Signal-to-Noise Ratios—from very loud noise (0 dB) to subtle noise (20 dB).",
  },
  {
    num: "03",
    title: "Remove Noise",
    summary: "Run open-source noise suppression algorithms on every noisy clip.",
    detail:
      "Each available denoiser attempts to strip out the background noise while keeping the human voice intact. Unavailable methods are skipped gracefully.",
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
  const [error, setError] = useState<string | null>(null);
  const [expandedStep, setExpandedStep] = useState<number | null>(0);
  const [sampleMethod, setSampleMethod] = useState<string>("noisy");
  const { playUrl, isPlaying, activeUrl } = useSharedAudio();

  useEffect(() => {
    fetch("/api/overview")
      .then((r) => {
        if (!r.ok) throw new Error(`API returned ${r.status}`);
        return r.json();
      })
      .then(setData)
      .catch((err) => setError(err.message));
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
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="lg:col-span-6 space-y-6"
        >
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#c7e46d]/40 text-[#1f3a2b] text-xs font-semibold tracking-wide uppercase">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Interactive Audio Research Lab</span>
          </div>

          <h1 className="font-serif-display text-4xl sm:text-5xl lg:text-6xl leading-[1.06] text-[#1c231f] tracking-tight">
            Not all clean audio is better audio.
          </h1>

          <p className="text-base sm:text-lg text-[#556259] leading-relaxed max-w-xl">
            Discover how noise suppression changes speech quality, intelligibility,
            and machine understanding.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/results"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#1f3a2b] text-[#f7f4eb] text-sm font-semibold hover:bg-[#2e523d] transition-all shadow-md hover:shadow-lg"
            >
              <span>Explore the Experiment</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href="#how-it-works"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#fdfcf7] border border-[#8da38e]/35 text-[#1f3a2b] text-sm font-semibold hover:bg-[#ede9dc]/70 transition-colors"
            >
              <span>How It Works</span>
            </a>
          </div>

          {/* Quick Orb Audio Preview */}
          <div className="pt-2">
            <div className="inline-flex flex-wrap items-center gap-2 p-2 rounded-2xl bg-[#fdfcf7]/90 border border-[#8da38e]/20 shadow-sm">
              <button
                onClick={() => playUrl(sampleUrl, `${sampleMethod} @ 0 dB`)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#c7e46d] text-[#1f3a2b] text-xs font-semibold hover:bg-[#b5d957] transition-colors"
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
                        ? "bg-[#1f3a2b] text-[#f7f4eb]"
                        : "text-[#556259] hover:bg-[#ede9dc]"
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
          transition={{ duration: 0.6, delay: 0.1 }}
          className="lg:col-span-6 flex justify-center"
        >
          <div className="relative rounded-[2.5rem] bg-gradient-to-b from-[#fdfcf7]/90 via-[#f7f4eb]/70 to-[#ede9dc]/50 p-6 sm:p-10 shadow-sm border border-[#8da38e]/20">
            {/* Floating glassmorphic data pills inspired by botanical 3D hero */}
            {data && (
              <>
                <motion.div
                  animate={{ y: [0, -6, 0] }}
                  transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
                  className="hidden sm:flex items-center gap-2 absolute -left-4 top-10 z-20 px-3.5 py-2 rounded-2xl bg-[#fdfcf7]/90 backdrop-blur-md border border-[#8da38e]/25 shadow-sm text-xs"
                >
                  <span className="w-2 h-2 rounded-full bg-[#c7e46d]" />
                  <span className="font-mono-metric font-semibold text-[#1f3a2b]">
                    {data.counts.clean_clips}
                  </span>
                  <span className="text-[#556259]">clean clips</span>
                </motion.div>

                <motion.div
                  animate={{ y: [0, 6, 0] }}
                  transition={{ duration: 5.2, repeat: Infinity, ease: "easeInOut" }}
                  className="hidden sm:flex items-center gap-2 absolute -right-4 bottom-16 z-20 px-3.5 py-2 rounded-2xl bg-[#1f3a2b]/95 backdrop-blur-md text-[#f7f4eb] shadow-md text-xs"
                >
                  <span className="font-mono-metric font-semibold text-[#c7e46d]">
                    {data.counts.metric_rows.toLocaleString()}
                  </span>
                  <span className="text-[#cddbc9]">metric rows</span>
                </motion.div>
              </>
            )}
            <AudioOrb size={330} />
          </div>
        </motion.div>
      </section>

      {/* API Error Notice */}
      {error && (
        <div className="rounded-2xl bg-[#fdfcf7] border border-amber-300 p-5 text-sm text-[#1c231f]">
          <strong>API connection error:</strong> Could not reach the Python backend ({error}). Start it with{" "}
          <code className="font-mono-metric bg-[#ede9dc] px-2 py-0.5 rounded">python3 api/server.py</code>.
        </div>
      )}

      {/* Actual Experiment Overview Numbers */}
      {data && (
        <section aria-label="Experiment overview">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-[#fdfcf7] p-5 border border-[#8da38e]/20 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wider text-[#556259]">Clean Clips</p>
              <p className="mt-2 text-3xl font-semibold text-[#1f3a2b]">
                <AnimatedCounter value={data.counts.clean_clips} />
              </p>
              <p className="mt-1 text-xs text-[#556259]">LibriSpeech test-clean utterances</p>
            </div>

            <div className="rounded-2xl bg-[#fdfcf7] p-5 border border-[#8da38e]/20 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wider text-[#556259]">Noisy Recordings</p>
              <p className="mt-2 text-3xl font-semibold text-[#1f3a2b]">
                <AnimatedCounter value={data.counts.noisy_recordings} />
              </p>
              <p className="mt-1 text-xs text-[#556259]">
                4 SNRs ({data.snrs_db.join(", ")} dB) · {data.counts.noise_files.toLocaleString()} noise WAVs
              </p>
            </div>

            <div className="rounded-2xl bg-[#fdfcf7] p-5 border border-[#8da38e]/20 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wider text-[#556259]">Available Methods</p>
              <p className="mt-2 text-3xl font-semibold text-[#1f3a2b]">
                <AnimatedCounter value={data.counts.available_methods} />
                <span className="text-base font-normal text-[#556259]"> / {data.counts.configured_methods}</span>
              </p>
              <p className="mt-1 text-xs text-[#556259]">
                {data.skipped_methods.length} skipped (missing deps)
              </p>
            </div>

            <div className="rounded-2xl bg-[#fdfcf7] p-5 border border-[#8da38e]/20 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wider text-[#556259]">Completed Evaluations</p>
              <p className="mt-2 text-3xl font-semibold text-[#1f3a2b]">
                <AnimatedCounter value={data.counts.metric_rows} />
              </p>
              <p className="mt-1 text-xs text-[#556259]">
                Quality rows · {data.counts.asr_rows} Whisper ASR rows ({data.counts.asr_clips_evaluated} clips)
              </p>
            </div>
          </div>
        </section>
      )}

      {/* 4-Step Visual Explanation */}
      <section id="how-it-works" className="space-y-6">
        <div className="max-w-2xl">
          <h2 className="font-serif-display text-3xl sm:text-4xl text-[#1c231f]">
            How the Experiment Works
          </h2>
          <p className="mt-2 text-sm sm:text-base text-[#556259]">
            This is an evaluation and benchmarking study—not a model-training project. Click any step below to see what happens to the audio.
          </p>
        </div>

        <div className="grid md:grid-cols-4 gap-4">
          {STEPS.map((step, idx) => {
            const isOpen = expandedStep === idx;
            return (
              <button
                key={step.num}
                type="button"
                onClick={() => setExpandedStep(isOpen ? null : idx)}
                className={`text-left rounded-2xl p-5 border transition-all flex flex-col justify-between ${
                  isOpen
                    ? "bg-[#1f3a2b] text-[#f7f4eb] border-[#1f3a2b] shadow-md"
                    : "bg-[#fdfcf7] text-[#1c231f] border-[#8da38e]/20 hover:border-[#8da38e]/50"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span
                      className={`font-mono-metric text-xs px-2.5 py-1 rounded-full ${
                        isOpen ? "bg-[#c7e46d] text-[#1f3a2b]" : "bg-[#ede9dc] text-[#556259]"
                      }`}
                    >
                      Step {step.num}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 transition-transform ${isOpen ? "rotate-180" : ""}`}
                    />
                  </div>
                  <h3 className="font-semibold text-base mb-1.5">{step.title}</h3>
                  <p className={`text-xs leading-relaxed ${isOpen ? "text-[#cddbc9]" : "text-[#556259]"}`}>
                    {step.summary}
                  </p>
                </div>

                <AnimatePresence>
                  {isOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <p className="mt-3 pt-3 border-t border-[#8da38e]/30 text-xs text-[#f7f4eb]/90 leading-relaxed">
                        {step.detail}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </button>
            );
          })}
        </div>
      </section>

      {/* Denoising Methods & Current Status */}
      {data && (
        <section className="grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-serif-display text-3xl text-[#1c231f]">Denoising Methods</h2>
            <p className="text-sm text-[#556259]">
              Configured methods in <code className="font-mono-metric bg-[#ede9dc] px-1.5 py-0.5 rounded">config.yaml</code>. Missing dependencies are skipped safely rather than faked.
            </p>
            <div className="grid sm:grid-cols-2 gap-3.5">
              {data.methods.map((m) => (
                <motion.div
                  key={m.id}
                  whileHover={{ y: -2 }}
                  className={`rounded-2xl p-4 border transition-shadow ${
                    m.available
                      ? "bg-[#fdfcf7] border-[#8da38e]/25 shadow-sm"
                      : "bg-[#f3efe3]/70 border-[#8da38e]/15 opacity-80"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="font-semibold text-sm text-[#1c231f]">{m.label}</span>
                    {m.available ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#c7e46d]/45 text-[#1f3a2b]">
                        <CheckCircle2 className="w-3 h-3" /> Tested
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">
                        <AlertTriangle className="w-3 h-3" /> Skipped
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#556259]">{m.short}</p>
                  {m.reason && (
                    <p className="mt-2 text-[11px] text-amber-800 font-medium">{m.reason}</p>
                  )}
                </motion.div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 rounded-3xl bg-[#fdfcf7] p-6 border border-[#8da38e]/25 shadow-sm space-y-4">
            <div className="flex items-center gap-2 text-[#1f3a2b]">
              <Sliders className="w-4 h-4" />
              <h3 className="font-serif-display text-2xl">Key Metrics & Pipeline Status</h3>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between py-1.5 border-b border-[#8da38e]/15">
                <span className="text-[#556259]">
                  STOI <MetricInfoBadge term="STOI" />
                </span>
                <span className="font-medium text-[#1f3a2b]">Available (1,200 rows)</span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-[#8da38e]/15">
                <span className="text-[#556259]">
                  SI-SDR <MetricInfoBadge term="SI-SDR" />
                </span>
                <span className="font-medium text-[#1f3a2b]">Available (1,200 rows)</span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-[#8da38e]/15">
                <span className="text-[#556259]">
                  Whisper WER ({data.whisper_model}) <MetricInfoBadge term="WER" />
                </span>
                <span className="font-medium text-amber-800">
                  Partial ({data.counts.asr_clips_evaluated} / {data.counts.clean_clips} clips)
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-[#8da38e]/15">
                <span className="text-[#556259]">
                  PESQ <MetricInfoBadge term="PESQ" />
                </span>
                <span className="font-medium text-amber-800">
                  {data.pesq_available ? "Available" : "Unavailable (missing package)"}
                </span>
              </div>
            </div>

            {data.noise_category_note && (
              <p className="text-xs text-[#556259] bg-[#f7f4eb] p-3 rounded-xl">
                <strong>Note:</strong> {data.noise_category_note}
              </p>
            )}

            <div className="pt-1 flex items-center justify-between">
              <Link
                href="/findings"
                className="text-xs font-semibold text-[#1f3a2b] underline underline-offset-4 hover:text-[#2e523d]"
              >
                Read full Findings report →
              </Link>
              <Link
                href="/compare"
                className="text-xs font-semibold text-[#1f3a2b] underline underline-offset-4 hover:text-[#2e523d]"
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
