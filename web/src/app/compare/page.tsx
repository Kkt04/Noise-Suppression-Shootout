"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Pause, Play, Shuffle, Volume2 } from "lucide-react";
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

  const pickRandom = () => {
    if (clips.length === 0) return;
    const c = clips[Math.floor(Math.random() * clips.length)];
    setSelectedClip(c.clip);
    setSelectedSnr(c.snrs[Math.floor(Math.random() * c.snrs.length)] ?? 0);
  };

  const currentClipMeta = clips.find((c) => c.clip === selectedClip);

  if (loading) {
    return <div className="py-20 text-center text-sm text-[#9b968d]">Loading audio clips...</div>;
  }

  return (
    <div className="space-y-8">
      {/* Header + Live Orb */}
      <div className="rounded-3xl ink-card p-6 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <h1 className="font-serif-display text-4xl text-[#f4f1ea]">Listen & Compare</h1>
          <p className="text-sm text-[#9b968d]">
            Pick any speech recording and noise level below, then press <strong className="text-[#f6ba77]">Play</strong> on each card to hear the original clean voice, the noisy version, and each denoiser side by side.
          </p>
        </div>
        <div className="flex items-center gap-4 shrink-0">
          <AudioOrb size={120} compact />
          <div className="text-xs text-[#9b968d] max-w-[150px]">
            <div className="flex items-center gap-1.5 font-semibold text-[#f6ba77] mb-0.5">
              <Volume2 className="w-3.5 h-3.5" />
              <span>Live Orb</span>
            </div>
            Reacts to whichever audio card you play below.
          </div>
        </div>
      </div>

      {/* Clear 1-2-3 Controls */}
      <div className="rounded-2xl ink-card p-5 grid md:grid-cols-12 gap-4 items-end">
        <div className="md:col-span-6">
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-medium text-[#f6ba77]">
              1. Pick a Speech Recording ({clips.length} clips · ★ has Whisper transcript)
            </label>
            <button
              type="button"
              onClick={pickRandom}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#9b968d] hover:text-[#f6ba77]"
            >
              <Shuffle className="w-3 h-3" /> Random clip
            </button>
          </div>
          <select
            value={selectedClip}
            onChange={(e) => setSelectedClip(e.target.value)}
            className="w-full rounded-xl bg-[#0b0b0e] border border-white/[0.12] px-3.5 py-2.5 text-sm text-[#f4f1ea] focus:outline-none focus:ring-2 focus:ring-[#e89149]"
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
          <label className="block text-xs font-medium text-[#f6ba77] mb-1.5">
            2. Pick Noise Level (SNR) <MetricInfoBadge term="SNR" />
          </label>
          <div className="flex flex-wrap gap-1.5">
            {(currentClipMeta?.snrs || [0, 5, 10, 20]).map((s) => (
              <button
                key={s}
                onClick={() => setSelectedSnr(s)}
                className={`px-3.5 py-2 rounded-xl font-mono-metric text-xs font-semibold transition-colors ${
                  selectedSnr === s
                    ? "bg-[#e89149] text-[#09090b]"
                    : "bg-white/[0.05] text-[#9b968d] hover:text-[#f4f1ea]"
                }`}
              >
                {s} dB
              </button>
            ))}
          </div>
        </div>

        <div className="md:col-span-2 text-xs text-[#9b968d]">
          <span className="block font-medium text-[#f4f1ea]">3. Compare Cards</span>
          <span className="font-mono-metric text-[11px]">{detail?.noise_file || "—"}</span>
        </div>
      </div>

      {/* Ground-truth reference */}
      {detail && (
        <div className="rounded-2xl bg-[#e89149]/10 border border-[#e89149]/30 p-5">
          <span className="text-[11px] uppercase tracking-wider text-[#f6ba77] font-semibold">
            Ground-Truth Human Transcript (What Was Actually Spoken)
          </span>
          <p className="mt-1 text-base font-medium leading-relaxed text-[#f4f1ea]">
            {detail.transcript}
          </p>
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
                className="rounded-3xl ink-card p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-base text-[#f4f1ea]">{m.label}</h3>
                      <span className="text-[11px] text-[#9b968d]">{m.type}</span>
                    </div>
                    <button
                      onClick={() => playUrl(m.audio_url, `${m.label} @ ${detail.snr} dB`)}
                      className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                        playingThis
                          ? "bg-[#f6ba77] text-[#09090b] shadow-[0_0_18px_rgba(232,145,73,0.5)]"
                          : "bg-[#e89149] text-[#09090b] hover:bg-[#f6ba77]"
                      }`}
                      aria-label={playingThis ? `Pause ${m.label}` : `Play ${m.label}`}
                    >
                      {playingThis ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                    </button>
                  </div>

                  <audio controls preload="none" src={m.audio_url} className="w-full h-9" />

                  <AudioVisualizer audioUrl={m.audio_url} title={m.label} />
                </div>

                <div className="pt-3 border-t border-white/[0.08] space-y-2.5 text-xs">
                  {m.metrics && (
                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-2.5">
                        <span className="text-[#9b968d] block">
                          STOI <MetricInfoBadge term="STOI" />
                        </span>
                        <span className="font-mono-metric font-semibold text-sm text-[#f4f1ea]">
                          {m.metrics.stoi !== null ? m.metrics.stoi.toFixed(3) : "n/a"}
                        </span>
                      </div>
                      <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-2.5">
                        <span className="text-[#9b968d] block">
                          SI-SDR <MetricInfoBadge term="SI-SDR" />
                        </span>
                        <span className="font-mono-metric font-semibold text-sm text-[#f4f1ea]">
                          {m.metrics.sisdr !== null ? `${m.metrics.sisdr.toFixed(1)} dB` : "n/a"}
                        </span>
                      </div>
                    </div>
                  )}

                  {m.asr ? (
                    <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-3 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#f6ba77]">Whisper Transcript</span>
                        <span className="font-mono-metric px-2 py-0.5 rounded-full bg-[#e89149]/20 text-[#f6ba77] font-semibold">
                          WER {m.asr.wer !== null ? `${(m.asr.wer * 100).toFixed(1)}%` : "n/a"}
                        </span>
                      </div>
                      <p className="leading-relaxed text-[#f4f1ea]/90">
                        {m.asr.diff.map((tok, i) =>
                          tok.type === "equal" ? (
                            <span key={i}>{tok.text} </span>
                          ) : tok.type === "del" ? (
                            <span key={i} className="text-rose-400 line-through mr-1">
                              {tok.text}
                            </span>
                          ) : (
                            <span key={i} className="text-[#09090b] bg-[#f6ba77] px-1 rounded mr-1 font-medium">
                              {tok.text}
                            </span>
                          )
                        )}
                      </p>
                    </div>
                  ) : (
                    <p className="text-[11px] text-[#9b968d] italic">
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
