"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CheckCircle2, Download, EyeOff, Pause, Play, Shuffle } from "lucide-react";
import { AudioOrb } from "@/components/AudioOrb";
import { createAudioLevel } from "@/lib/audioLevel";
import { RevealFromLeft, RevealFromRight, RevealUp } from "@/components/DesignSystem";
import { PageSkeleton } from "@/components/PageSkeleton";
import { useTheme } from "@/lib/themeContext";
import type { ClipItem, ListeningSummary } from "@/lib/types";

interface PairItem {
  clip: string;
  snr: number;
  methodA: string;
  methodB: string;
}

const ARTIFACT_TAGS = ["musical noise", "thin voice", "word cut", "robotic sound", "other"];

export default function BlindTestPage() {
  const { theme } = useTheme();
  const [tab, setTab] = useState<"test" | "results">("test");
  const [clips, setClips] = useState<ClipItem[]>([]);
  const [availMethods, setAvailMethods] = useState<string[]>([]);
  const [summary, setSummary] = useState<ListeningSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const [rater, setRater] = useState("");
  const [nPairs, setNPairs] = useState(5);
  const [pairs, setPairs] = useState<PairItem[]>([]);
  const [idx, setIdx] = useState(0);
  const [started, setStarted] = useState(false);

  const [lessNoise, setLessNoise] = useState<string>("");
  const [moreNatural, setMoreNatural] = useState<string>("");
  const [artifactsA, setArtifactsA] = useState<string>("");
  const [artifactsB, setArtifactsB] = useState<string>("");
  const [tags, setTags] = useState<string[]>([]);
  const [preference, setPreference] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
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

  const toggleSamplePlay = useCallback((url: string) => {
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
  }, [idx, started]);

  const getOrbLevel = useCallback(() => {
    if (playingUrl && levelGetterRef.current) {
      return levelGetterRef.current();
    }
    return 0;
  }, [playingUrl]);

  const isDark = theme === "dark";
  const gridStroke = isDark ? "rgba(255,255,255,0.08)" : "rgba(24,22,34,0.08)";
  const axisTick = { fontSize: 12, fill: isDark ? "#a69fb8" : "#5d586e" };
  const tooltipStyle = {
    backgroundColor: isDark ? "#181622" : "#fdfbf8",
    border: isDark ? "1px solid rgba(255,255,255,0.12)" : "1px solid rgba(24,22,34,0.12)",
    borderRadius: "14px",
    color: isDark ? "#f3f0fa" : "#181622",
    fontSize: "12px",
  };

  const loadSummary = () => {
    fetch("/api/listening")
      .then((r) => r.json())
      .then(setSummary)
      .catch(() => {});
  };

  useEffect(() => {
    fetch("/api/clips")
      .then((r) => r.json())
      .then((d) => {
        setClips(d.clips || []);
        const methods = (d.available_methods || []).filter((m: string) => m !== "clean");
        setAvailMethods(methods);
        setLoading(false);
      })
      .catch(() => setLoading(false));
    loadSummary();
  }, []);

  const startSession = () => {
    if (!rater.trim() || clips.length === 0 || availMethods.length < 2) return;
    const generated: PairItem[] = [];
    for (let i = 0; i < nPairs; i++) {
      const c = clips[Math.floor(Math.random() * clips.length)];
      const snr = c.snrs[Math.floor(Math.random() * c.snrs.length)];
      const shuffled = [...availMethods].sort(() => Math.random() - 0.5);
      generated.push({
        clip: c.clip,
        snr,
        methodA: shuffled[0],
        methodB: shuffled[1],
      });
    }
    setPairs(generated);
    setIdx(0);
    setStarted(true);
    resetForm();
  };

  const resetForm = () => {
    setLessNoise("");
    setMoreNatural("");
    setArtifactsA("");
    setArtifactsB("");
    setTags([]);
    setPreference("");
    setSubmitError(null);
  };

  const currentPair = pairs[idx];
  const canSubmit =
    Boolean(lessNoise && moreNatural && artifactsA && artifactsB && preference) && !submitting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || !currentPair) return;
    setSubmitting(true);
    setSubmitError(null);
    Object.values(audioRefs.current).forEach((el) => {
      if (el && !el.paused) el.pause();
    });
    setPlayingUrl(null);

    try {
      const res = await fetch("/api/listening", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rater: rater.trim(),
          clip: currentPair.clip,
          snr: currentPair.snr,
          method_A: currentPair.methodA,
          method_B: currentPair.methodB,
          less_noise: lessNoise,
          more_natural: moreNatural,
          artifacts_A: artifactsA,
          artifacts_B: artifactsB,
          artifact_tags: tags,
          preference,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setSubmitError(json.error || "Failed to save response");
        setSubmitting(false);
        return;
      }
      setSummary(json.summary);
      setIdx((i) => i + 1);
      resetForm();
    } catch {
      setSubmitError("Network error while saving response.");
    } finally {
      setSubmitting(false);
    }
  };

  const toggleTag = (t: string) => {
    setTags((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  };

  if (loading) {
    return <PageSkeleton />;
  }

  return (
    <div className="space-y-8">
      <RevealUp className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">
            Human Evaluation
          </span>
          <h1 className="font-serif-display text-4xl text-[var(--text-primary)]">Blind Listening Test</h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Compare randomized A/B audio pairs without knowing which denoiser produced them.
          </p>
        </div>

        <div className="inline-flex bg-[var(--bg-subtle)] border border-[var(--hairline)] p-1 rounded-full self-start">
          <button
            onClick={() => setTab("test")}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${
              tab === "test" ? "bg-[var(--text-primary)] text-[var(--bg-page)]" : "text-[var(--text-muted)]"
            }`}
          >
            Take the Test
          </button>
          <button
            onClick={() => {
              loadSummary();
              setTab("results");
            }}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${
              tab === "results" ? "bg-[var(--text-primary)] text-[var(--bg-page)]" : "text-[var(--text-muted)]"
            }`}
          >
            Results ({summary?.total_responses ?? 0})
          </button>
        </div>
      </RevealUp>

      {tab === "test" ? (
        availMethods.length < 2 ? (
          <div className="rounded-3xl pastel-card p-8 text-sm text-[var(--text-muted)]">
            At least two audio methods are required for a blind A/B test.
          </div>
        ) : !started ? (
          <RevealFromLeft>
            <div className="rounded-3xl pastel-card p-6 sm:p-8 max-w-xl space-y-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
                <EyeOff className="w-4 h-4" />
                <span>Method Names Hidden During Rating</span>
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">Your Name (Rater)</label>
                <input
                  type="text"
                  value={rater}
                  onChange={(e) => setRater(e.target.value)}
                  placeholder="e.g. Kalash"
                  className="w-full rounded-2xl bg-[var(--bg-input)] border border-[var(--hairline)] px-4 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                  Number of A/B Pairs ({nPairs})
                </label>
                <input
                  type="range"
                  min={3}
                  max={20}
                  value={nPairs}
                  onChange={(e) => setNPairs(Number(e.target.value))}
                  className="w-full accent-[var(--accent)]"
                />
              </div>
              <button
                onClick={startSession}
                disabled={!rater.trim()}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[var(--text-primary)] text-[var(--bg-page)] text-sm font-semibold disabled:opacity-40 hover:opacity-90 transition-opacity"
              >
                <Shuffle className="w-4 h-4" />
                <span>Start Blind Session</span>
              </button>
            </div>
          </RevealFromLeft>
        ) : idx >= pairs.length ? (
          <RevealUp>
            <div className="rounded-3xl pastel-card p-8 space-y-6">
              <div className="flex items-center gap-3 text-[var(--sage-text)]">
                <CheckCircle2 className="w-7 h-7" />
                <div>
                  <h2 className="font-serif-display text-3xl text-[var(--text-primary)]">Session Complete — Thank You!</h2>
                  <p className="text-sm text-[var(--text-muted)]">
                    Your {pairs.length} blind ratings have been saved. Here is the hidden method reveal:
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-[var(--hairline)] text-left text-[var(--text-muted)]">
                      <th className="py-2 pr-4">Pair</th>
                      <th className="py-2 pr-4">Clip</th>
                      <th className="py-2 pr-4">SNR</th>
                      <th className="py-2 pr-4">Sample A</th>
                      <th className="py-2">Sample B</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pairs.map((p, i) => (
                      <tr key={i} className="border-b border-[var(--hairline)]">
                        <td className="py-2 pr-4 font-mono-metric text-[var(--text-muted)]">#{i + 1}</td>
                        <td className="py-2 pr-4 font-mono-metric text-[var(--text-primary)]">{p.clip}</td>
                        <td className="py-2 pr-4 font-mono-metric text-[var(--text-muted)]">{p.snr} dB</td>
                        <td className="py-2 pr-4 font-semibold text-[var(--accent)]">{p.methodA}</td>
                        <td className="py-2 font-semibold text-[var(--sage-text)]">{p.methodB}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setStarted(false)}
                  className="px-5 py-2.5 rounded-full bg-[var(--text-primary)] text-[var(--bg-page)] text-xs font-semibold"
                >
                  Run Another Session
                </button>
                <button
                  onClick={() => {
                    loadSummary();
                    setTab("results");
                  }}
                  className="px-5 py-2.5 rounded-full bg-[var(--bg-subtle)] text-[var(--text-primary)] text-xs font-semibold"
                >
                  View Aggregate Results
                </button>
              </div>
            </div>
          </RevealUp>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span className="font-semibold text-[var(--accent)]">
                Pair {idx + 1} of {pairs.length} · {currentPair.snr} dB SNR
              </span>
              <div className="w-48 h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                <div
                  className="h-full bg-[var(--accent)] transition-all"
                  style={{ width: `${((idx + 1) / pairs.length) * 100}%` }}
                />
              </div>
            </div>

            <div className="grid md:grid-cols-12 gap-5 items-center">
              {(["A", "B"] as const).map((lab) => {
                const m = lab === "A" ? currentPair.methodA : currentPair.methodB;
                const url = `/api/audio?method=${m}&clip=${currentPair.clip}&snr=${currentPair.snr}`;
                const playingThis = playingUrl === url;
                return (
                  <div key={`${idx}-${lab}-${url}`} className="md:col-span-5 rounded-3xl pastel-card p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-serif-display text-2xl text-[var(--text-primary)]">Sample {lab}</h3>
                      <button
                        type="button"
                        onClick={() => toggleSamplePlay(url)}
                        className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors ${
                          playingThis
                            ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                            : "bg-[var(--text-primary)] text-[var(--bg-page)]"
                        }`}
                      >
                        {playingThis ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                      </button>
                    </div>
                    <audio
                      ref={(el) => {
                        audioRefs.current[url] = el;
                      }}
                      controls
                      preload="metadata"
                      src={url}
                      crossOrigin="anonymous"
                      onPlay={(e) => handleAudioPlay(url, e.currentTarget)}
                      onPause={() => setPlayingUrl((cur) => (cur === url ? null : cur))}
                      onEnded={() => setPlayingUrl((cur) => (cur === url ? null : cur))}
                      className="w-full h-10"
                    />
                  </div>
                );
              })}

              <div className="md:col-span-2 flex justify-center">
                <AudioOrb
                  size={120}
                  compact
                  getAudioLevel={getOrbLevel}
                  isPlaying={Boolean(playingUrl)}
                />
              </div>
            </div>

            <div className="rounded-3xl pastel-card p-6 space-y-5">
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 text-sm">
                {[
                  { label: "Which has less noise?", val: lessNoise, set: setLessNoise, opts: ["A", "B", "tie"] },
                  { label: "Which sounds more natural?", val: moreNatural, set: setMoreNatural, opts: ["A", "B", "tie"] },
                  { label: "Overall preference", val: preference, set: setPreference, opts: ["A", "B", "tie"] },
                  { label: "Artifacts heard in A?", val: artifactsA, set: setArtifactsA, opts: ["no", "yes"] },
                  { label: "Artifacts heard in B?", val: artifactsB, set: setArtifactsB, opts: ["no", "yes"] },
                ].map((q) => (
                  <div key={q.label} className="space-y-2">
                    <p className="font-medium text-[var(--text-primary)] text-xs">{q.label} *</p>
                    <div className="flex gap-2">
                      {q.opts.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => q.set(opt)}
                          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
                            q.val === opt
                              ? "bg-[var(--text-primary)] text-[var(--bg-page)]"
                              : "bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-[var(--hairline)]">
                <p className="font-medium text-[var(--text-primary)] text-xs mb-2">
                  Artifact tags (optional — select any distortion you noticed)
                </p>
                <div className="flex flex-wrap gap-2">
                  {ARTIFACT_TAGS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => toggleTag(t)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                        tags.includes(t)
                          ? "bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold"
                          : "bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {submitError && <p className="text-xs text-[var(--blush-text)] font-medium">{submitError}</p>}

              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-[var(--text-muted)]">
                  {canSubmit ? "Ready to submit" : "Answer all required (*) questions to continue"}
                </span>
                <button
                  type="submit"
                  disabled={!canSubmit}
                  className="px-6 py-3 rounded-full bg-[var(--text-primary)] text-[var(--bg-page)] text-sm font-semibold disabled:opacity-40 hover:opacity-90 transition-opacity"
                >
                  {submitting ? "Saving..." : "Submit & Next Pair"}
                </button>
              </div>
            </div>
          </form>
        )
      ) : (
        <div className="space-y-6">
          {!summary || summary.total_responses === 0 ? (
            <div className="rounded-3xl pastel-card p-10 text-center text-sm text-[var(--text-muted)]">
              No blind listening responses recorded yet. Switch to &ldquo;Take the Test&rdquo; to submit your first evaluation!
            </div>
          ) : (
            <>
              <RevealUp className="flex flex-wrap items-center justify-between gap-4 rounded-3xl pastel-card p-5">
                <div className="flex gap-8">
                  <div>
                    <span className="text-xs text-[var(--text-muted)] block">Total Ratings</span>
                    <span className="font-mono-metric text-2xl font-semibold text-[var(--text-primary)]">
                      {summary.total_responses}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-[var(--text-muted)] block">Unique Raters</span>
                    <span className="font-mono-metric text-2xl font-semibold text-[var(--text-primary)]">
                      {summary.unique_raters}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-[var(--text-muted)] block">Human vs Higher STOI Agreement</span>
                    <span className="font-mono-metric text-2xl font-semibold text-[var(--accent)]">
                      {summary.stoi_agreement.rate !== null
                        ? `${Math.round(summary.stoi_agreement.rate * 100)}% (${summary.stoi_agreement.agree}/${summary.stoi_agreement.total})`
                        : "n/a"}
                    </span>
                  </div>
                </div>
                <a
                  href="/api/download?file=listening_test.csv"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--text-primary)] text-[var(--bg-page)] text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download listening_test.csv</span>
                </a>
              </RevealUp>

              {summary.unique_raters < 5 || summary.total_responses < 50 ? (
                <div className="rounded-3xl pastel-card p-8 text-center space-y-2">
                  <p className="text-base font-semibold text-[var(--text-primary)]">
                    Human listening test not conclusive: {summary.total_responses} response(s) from {summary.unique_raters} rater(s)
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    At least 5 raters and 50 responses are required before win-rates are presented as a finding.
                  </p>
                </div>
              ) : (
                <div className="grid lg:grid-cols-2 gap-6">
                  <RevealFromLeft className="rounded-3xl pastel-card p-6">
                    <h2 className="font-serif-display text-2xl text-[var(--text-primary)] mb-4">
                      Preference Win Rate (tie = 0.5)
                    </h2>
                    <div className="w-full h-[260px]">
                      <ResponsiveContainer width="100%" height={260}>
                        <BarChart data={summary.win_rates.map((w) => ({ ...w, pct: Math.round(w.win_rate * 100) }))}>
                          <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                          <XAxis dataKey="method" tick={axisTick} />
                          <YAxis domain={[0, 100]} unit="%" tick={axisTick} />
                          <Tooltip contentStyle={tooltipStyle} />
                          <Bar dataKey="pct" name="Win Rate %" fill={isDark ? "#a994e8" : "#6b54b8"} radius={[8, 8, 0, 0]} isAnimationActive={false} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </RevealFromLeft>

                  <RevealFromRight className="rounded-3xl pastel-card p-6">
                    <h2 className="font-serif-display text-2xl text-[var(--text-primary)] mb-4">
                      Artifact Tag Frequency
                    </h2>
                    {summary.artifact_counts.length === 0 ? (
                      <p className="text-sm text-[var(--text-muted)]">No artifact tags reported yet.</p>
                    ) : (
                      <div className="w-full h-[260px]">
                        <ResponsiveContainer width="100%" height={260}>
                          <BarChart data={summary.artifact_counts}>
                            <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                            <XAxis dataKey="tag" tick={axisTick} />
                            <YAxis allowDecimals={false} tick={axisTick} />
                            <Tooltip contentStyle={tooltipStyle} />
                            <Bar dataKey="count" name="Reports" fill={isDark ? "#8dd4ac" : "#375a45"} radius={[8, 8, 0, 0]} isAnimationActive={false} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </RevealFromRight>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
