"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Pause, Play, Volume2 } from "lucide-react";
import { AudioOrb } from "@/components/AudioOrb";
import { AudioVisualizer } from "@/components/AudioVisualizer";
import { MetricInfoBadge } from "@/components/TooltipGlossary";
import { useSharedAudio } from "@/lib/audioContext";
import type { ClipDetailData, ClipItem } from "@/lib/types";

export default function ListenComparePage() {
  const [clips, setClips] = useState<ClipItem[]>([]);
  const [selectedClip, setSelectedClip] = useState<string>("");
  const [selectedSnr, setSelectedSnr] = useState<number>(0);
  const [detail, setDetail] = useState<ClipDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const { activeUrl, isPlaying, playUrl } = useSharedAudio();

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

  const currentClipMeta = clips.find((c) => c.clip === selectedClip);

  if (loading) {
    return <div className="py-20 text-center text-sm text-[#556259]">Loading audio clips...</div>;
  }

  return (
    <div className="space-y-8">
      {/* Header + Live Orb */}
      <div className="rounded-3xl bg-[#fdfcf7] p-6 border border-[#8da38e]/20 shadow-sm flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <h1 className="font-serif-display text-4xl text-[#1c231f]">Listen & Compare</h1>
          <p className="text-sm text-[#556259]">
            Hear the difference between the original clean speech, the noisy mixture, and each denoiser output. Only methods with existing audio files are shown.
          </p>
        </div>
        <div className="flex items-center gap-4 shrink-0">
          <AudioOrb size={120} compact />
          <div className="text-xs text-[#556259] max-w-[140px]">
            <div className="flex items-center gap-1.5 font-semibold text-[#1f3a2b] mb-0.5">
              <Volume2 className="w-3.5 h-3.5" />
              <span>Live Orb</span>
            </div>
            Reacts to whichever audio player you trigger below.
          </div>
        </div>
      </div>

      {/* Selectors */}
      <div className="rounded-2xl bg-[#fdfcf7] p-5 border border-[#8da38e]/20 shadow-sm grid md:grid-cols-12 gap-4 items-center">
        <div className="md:col-span-6">
          <label className="block text-xs font-medium text-[#556259] mb-1.5">
            Speech Clip ({clips.length} total — ★ indicates Whisper transcript available)
          </label>
          <select
            value={selectedClip}
            onChange={(e) => setSelectedClip(e.target.value)}
            className="w-full rounded-xl bg-[#f7f4eb] border border-[#8da38e]/30 px-3.5 py-2.5 text-sm text-[#1c231f] focus:outline-none focus:ring-2 focus:ring-[#1f3a2b]"
          >
            {clips.map((c) => (
              <option key={c.clip} value={c.clip}>
                {c.has_asr ? "★ " : ""}
                {c.clip} — {c.transcript.slice(0, 52)}...
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-4">
          <label className="block text-xs font-medium text-[#556259] mb-1.5">
            Noise Level (SNR) <MetricInfoBadge term="SNR" />
          </label>
          <div className="flex flex-wrap gap-1.5">
            {(currentClipMeta?.snrs || [0, 5, 10, 20]).map((s) => (
              <button
                key={s}
                onClick={() => setSelectedSnr(s)}
                className={`px-3.5 py-2 rounded-xl font-mono-metric text-xs font-semibold transition-colors ${
                  selectedSnr === s
                    ? "bg-[#1f3a2b] text-[#f7f4eb]"
                    : "bg-[#f7f4eb] text-[#556259] hover:bg-[#ede9dc]"
                }`}
              >
                {s} dB
              </button>
            ))}
          </div>
        </div>

        <div className="md:col-span-2 text-xs text-[#556259]">
          <span className="block font-medium text-[#1c231f]">Noise File</span>
          <span className="font-mono-metric text-[11px]">{detail?.noise_file || "—"}</span>
        </div>
      </div>

      {/* Ground-truth reference */}
      {detail && (
        <div className="rounded-2xl bg-[#1f3a2b] text-[#f7f4eb] p-5 shadow-sm">
          <span className="text-[11px] uppercase tracking-wider text-[#c7e46d] font-semibold">
            Ground-Truth Human Transcript
          </span>
          <p className="mt-1 text-base font-medium leading-relaxed">{detail.transcript}</p>
        </div>
      )}

      {/* Side-by-side Audio Cards */}
      {detail && (
        <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-5">
          {detail.methods.map((m) => {
            const playingThis = isPlaying && activeUrl === m.audio_url;
            return (
              <motion.div
                key={m.method}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-3xl bg-[#fdfcf7] p-5 border border-[#8da38e]/25 shadow-sm flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-base text-[#1c231f]">{m.label}</h3>
                      <span className="text-[11px] text-[#556259]">{m.type}</span>
                    </div>
                    <button
                      onClick={() => playUrl(m.audio_url, `${m.label} @ ${detail.snr} dB`)}
                      className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                        playingThis
                          ? "bg-[#c7e46d] text-[#1f3a2b]"
                          : "bg-[#1f3a2b] text-[#f7f4eb] hover:bg-[#2e523d]"
                      }`}
                      aria-label={playingThis ? `Pause ${m.label}` : `Play ${m.label}`}
                    >
                      {playingThis ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                    </button>
                  </div>

                  {/* Native scrubber */}
                  <audio controls preload="none" src={m.audio_url} className="w-full h-9" />

                  {/* Waveform + Interactive Spectrogram */}
                  <AudioVisualizer audioUrl={m.audio_url} title={m.label} />
                </div>

                {/* Objective & ASR Metrics */}
                <div className="pt-3 border-t border-[#8da38e]/15 space-y-2.5 text-xs">
                  {m.metrics && (
                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-xl bg-[#f7f4eb] p-2.5">
                        <span className="text-[#556259] block">
                          STOI <MetricInfoBadge term="STOI" />
                        </span>
                        <span className="font-mono-metric font-semibold text-sm text-[#1f3a2b]">
                          {m.metrics.stoi !== null ? m.metrics.stoi.toFixed(3) : "n/a"}
                        </span>
                      </div>
                      <div className="rounded-xl bg-[#f7f4eb] p-2.5">
                        <span className="text-[#556259] block">
                          SI-SDR <MetricInfoBadge term="SI-SDR" />
                        </span>
                        <span className="font-mono-metric font-semibold text-sm text-[#1f3a2b]">
                          {m.metrics.sisdr !== null ? `${m.metrics.sisdr.toFixed(1)} dB` : "n/a"}
                        </span>
                      </div>
                    </div>
                  )}

                  {m.asr ? (
                    <div className="rounded-xl bg-[#f7f4eb] p-3 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#1f3a2b]">Whisper Transcript</span>
                        <span className="font-mono-metric px-2 py-0.5 rounded-full bg-[#c7e46d]/50 text-[#1f3a2b] font-semibold">
                          WER {m.asr.wer !== null ? `${(m.asr.wer * 100).toFixed(1)}%` : "n/a"}
                        </span>
                      </div>
                      <p className="leading-relaxed text-[#1c231f]">
                        {m.asr.diff.map((tok, i) =>
                          tok.type === "equal" ? (
                            <span key={i}>{tok.text} </span>
                          ) : tok.type === "del" ? (
                            <span key={i} className="text-rose-700 line-through mr-1">
                              {tok.text}
                            </span>
                          ) : (
                            <span key={i} className="text-[#1f3a2b] bg-[#c7e46d]/45 px-1 rounded mr-1 font-medium">
                              {tok.text}
                            </span>
                          )
                        )}
                      </p>
                    </div>
                  ) : (
                    <p className="text-[11px] text-[#556259] italic">
                      Whisper ASR not yet run for this clip.
                    </p>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
