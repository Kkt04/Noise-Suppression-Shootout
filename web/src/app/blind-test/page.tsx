"use client";

import React, { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CheckCircle2, Download, EyeOff, Pause, Play, Shuffle } from "lucide-react";
import { AudioOrb } from "@/components/AudioOrb";
import { useSharedAudio } from "@/lib/audioContext";
import type { ClipItem, ListeningSummary } from "@/lib/types";

interface PairItem {
  clip: string;
  snr: number;
  methodA: string;
  methodB: string;
}

const ARTIFACT_TAGS = ["musical noise", "thin voice", "word cut", "robotic sound", "other"];

const TOOLTIP_STYLE = {
  backgroundColor: "#18181e",
  border: "1px solid rgba(255,255,255,0.12)",
  borderRadius: "12px",
  color: "#f4f1ea",
  fontSize: "12px",
};

export default function BlindTestPage() {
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

  const { activeUrl, isPlaying, playUrl, stop } = useSharedAudio();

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
    stop();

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
    return <div className="py-20 text-center text-sm text-[#9b968d]">Loading listening test...</div>;
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-serif-display text-4xl text-[#f4f1ea]">Blind Listening Test</h1>
          <p className="mt-1 text-sm text-[#9b968d]">
            Compare randomized A/B audio pairs without knowing which denoiser produced them. Responses save to{" "}
            <code className="font-mono-metric bg-white/[0.06] px-1.5 py-0.5 rounded text-[#f6ba77]">results/listening_test.csv</code>.
          </p>
        </div>

        <div className="inline-flex bg-white/[0.05] border border-white/[0.08] p-1 rounded-full self-start">
          <button
            onClick={() => setTab("test")}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${
              tab === "test" ? "bg-[#e89149] text-[#09090b]" : "text-[#9b968d]"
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
              tab === "results" ? "bg-[#e89149] text-[#09090b]" : "text-[#9b968d]"
            }`}
          >
            Results ({summary?.total_responses ?? 0})
          </button>
        </div>
      </div>

      {tab === "test" ? (
        availMethods.length < 2 ? (
          <div className="rounded-3xl ink-card p-8 text-sm text-[#9b968d]">
            At least two audio methods are required for a blind A/B test.
          </div>
        ) : !started ? (
          <div className="rounded-3xl ink-card p-6 sm:p-8 max-w-xl space-y-5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#f6ba77]">
              <EyeOff className="w-4 h-4" />
              <span>Method Names Hidden During Rating</span>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#9b968d] mb-1.5">Your Name (Rater)</label>
              <input
                type="text"
                value={rater}
                onChange={(e) => setRater(e.target.value)}
                placeholder="e.g. Kalash"
                className="w-full rounded-xl bg-[#0b0b0e] border border-white/[0.12] px-4 py-2.5 text-sm text-[#f4f1ea] focus:outline-none focus:ring-2 focus:ring-[#e89149]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#9b968d] mb-1.5">
                Number of A/B Pairs ({nPairs})
              </label>
              <input
                type="range"
                min={3}
                max={20}
                value={nPairs}
                onChange={(e) => setNPairs(Number(e.target.value))}
                className="w-full accent-[#e89149]"
              />
            </div>
            <button
              onClick={startSession}
              disabled={!rater.trim()}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#e89149] text-[#09090b] text-sm font-semibold disabled:opacity-40 hover:bg-[#f6ba77] transition-colors"
            >
              <Shuffle className="w-4 h-4" />
              <span>Start Blind Session</span>
            </button>
          </div>
        ) : idx >= pairs.length ? (
          <div className="rounded-3xl ink-card p-8 space-y-6">
            <div className="flex items-center gap-3 text-[#f6ba77]">
              <CheckCircle2 className="w-7 h-7" />
              <div>
                <h2 className="font-serif-display text-3xl text-[#f4f1ea]">Session Complete — Thank You!</h2>
                <p className="text-sm text-[#9b968d]">
                  Your {pairs.length} blind ratings have been saved. Here is the hidden method reveal:
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-white/[0.1] text-left text-[#9b968d]">
                    <th className="py-2 pr-4">Pair</th>
                    <th className="py-2 pr-4">Clip</th>
                    <th className="py-2 pr-4">SNR</th>
                    <th className="py-2 pr-4">Sample A</th>
                    <th className="py-2">Sample B</th>
                  </tr>
                </thead>
                <tbody>
                  {pairs.map((p, i) => (
                    <tr key={i} className="border-b border-white/[0.06]">
                      <td className="py-2 pr-4 font-mono-metric text-[#9b968d]">#{i + 1}</td>
                      <td className="py-2 pr-4 font-mono-metric text-[#f4f1ea]">{p.clip}</td>
                      <td className="py-2 pr-4 font-mono-metric text-[#9b968d]">{p.snr} dB</td>
                      <td className="py-2 pr-4 font-semibold text-[#f6ba77]">{p.methodA}</td>
                      <td className="py-2 font-semibold text-[#5cc8a1]">{p.methodB}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setStarted(false)}
                className="px-5 py-2.5 rounded-full bg-[#e89149] text-[#09090b] text-xs font-semibold"
              >
                Run Another Session
              </button>
              <button
                onClick={() => {
                  loadSummary();
                  setTab("results");
                }}
                className="px-5 py-2.5 rounded-full bg-white/[0.08] text-[#f4f1ea] text-xs font-semibold"
              >
                View Aggregate Results
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="flex items-center justify-between text-xs text-[#9b968d]">
              <span className="font-semibold text-[#f6ba77]">
                Pair {idx + 1} of {pairs.length} · {currentPair.snr} dB SNR
              </span>
              <div className="w-48 h-2 rounded-full bg-white/[0.08] overflow-hidden">
                <div
                  className="h-full bg-[#e89149] transition-all"
                  style={{ width: `${((idx + 1) / pairs.length) * 100}%` }}
                />
              </div>
            </div>

            <div className="grid md:grid-cols-12 gap-5 items-center">
              {(["A", "B"] as const).map((lab) => {
                const m = lab === "A" ? currentPair.methodA : currentPair.methodB;
                const url = `/api/audio?method=${m}&clip=${currentPair.clip}&snr=${currentPair.snr}`;
                const playingThis = isPlaying && activeUrl === url;
                return (
                  <div key={lab} className="md:col-span-5 rounded-3xl ink-card p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-serif-display text-2xl text-[#f4f1ea]">Sample {lab}</h3>
                      <button
                        type="button"
                        onClick={() => playUrl(url, `Blind Sample ${lab}`)}
                        className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors ${
                          playingThis ? "bg-[#f6ba77] text-[#09090b]" : "bg-[#e89149] text-[#09090b]"
                        }`}
                      >
                        {playingThis ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                      </button>
                    </div>
                    <audio controls preload="none" src={url} className="w-full h-10" />
                  </div>
                );
              })}

              <div className="md:col-span-2 flex justify-center">
                <AudioOrb size={120} compact />
              </div>
            </div>

            <div className="rounded-3xl ink-card p-6 space-y-5">
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 text-sm">
                {[
                  { label: "Which has less noise?", val: lessNoise, set: setLessNoise, opts: ["A", "B", "tie"] },
                  { label: "Which sounds more natural?", val: moreNatural, set: setMoreNatural, opts: ["A", "B", "tie"] },
                  { label: "Overall preference", val: preference, set: setPreference, opts: ["A", "B", "tie"] },
                  { label: "Artifacts heard in A?", val: artifactsA, set: setArtifactsA, opts: ["no", "yes"] },
                  { label: "Artifacts heard in B?", val: artifactsB, set: setArtifactsB, opts: ["no", "yes"] },
                ].map((q) => (
                  <div key={q.label} className="space-y-2">
                    <p className="font-medium text-[#f4f1ea] text-xs">{q.label} *</p>
                    <div className="flex gap-2">
                      {q.opts.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => q.set(opt)}
                          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
                            q.val === opt
                              ? "bg-[#e89149] text-[#09090b]"
                              : "bg-white/[0.05] text-[#9b968d] hover:text-[#f4f1ea]"
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-white/[0.08]">
                <p className="font-medium text-[#f4f1ea] text-xs mb-2">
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
                          ? "bg-[#e89149] text-[#09090b] font-semibold"
                          : "bg-white/[0.05] text-[#9b968d] hover:text-[#f4f1ea]"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {submitError && <p className="text-xs text-rose-400 font-medium">{submitError}</p>}

              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-[#9b968d]">
                  {canSubmit ? "Ready to submit" : "Answer all required (*) questions to continue"}
                </span>
                <button
                  type="submit"
                  disabled={!canSubmit}
                  className="px-6 py-3 rounded-full bg-[#e89149] text-[#09090b] text-sm font-semibold disabled:opacity-40 hover:bg-[#f6ba77] transition-colors"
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
            <div className="rounded-3xl ink-card p-10 text-center text-sm text-[#9b968d]">
              No blind listening responses recorded yet. Switch to &ldquo;Take the Test&rdquo; to submit your first evaluation!
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl ink-card p-5">
                <div className="flex gap-8">
                  <div>
                    <span className="text-xs text-[#9b968d] block">Total Ratings</span>
                    <span className="font-mono-metric text-2xl font-semibold text-[#f4f1ea]">
                      {summary.total_responses}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-[#9b968d] block">Unique Raters</span>
                    <span className="font-mono-metric text-2xl font-semibold text-[#f4f1ea]">
                      {summary.unique_raters}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-[#9b968d] block">Human vs Higher STOI Agreement</span>
                    <span className="font-mono-metric text-2xl font-semibold text-[#f6ba77]">
                      {summary.stoi_agreement.rate !== null
                        ? `${Math.round(summary.stoi_agreement.rate * 100)}% (${summary.stoi_agreement.agree}/${summary.stoi_agreement.total})`
                        : "n/a"}
                    </span>
                  </div>
                </div>
                <a
                  href="/api/download?file=listening_test.csv"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#e89149] text-[#09090b] text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download listening_test.csv</span>
                </a>
              </div>

              <div className="grid lg:grid-cols-2 gap-6">
                <div className="rounded-3xl ink-card p-6">
                  <h2 className="font-serif-display text-2xl text-[#f4f1ea] mb-4">
                    Preference Win Rate (tie = 0.5)
                  </h2>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={summary.win_rates.map((w) => ({ ...w, pct: Math.round(w.win_rate * 100) }))}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                        <XAxis dataKey="method" tick={{ fontSize: 12, fill: "#9b968d" }} />
                        <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12, fill: "#9b968d" }} />
                        <Tooltip contentStyle={TOOLTIP_STYLE} />
                        <Bar dataKey="pct" name="Win Rate %" fill="#e89149" radius={[8, 8, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="rounded-3xl ink-card p-6">
                  <h2 className="font-serif-display text-2xl text-[#f4f1ea] mb-4">
                    Artifact Tag Frequency
                  </h2>
                  {summary.artifact_counts.length === 0 ? (
                    <p className="text-sm text-[#9b968d]">No artifact tags reported yet.</p>
                  ) : (
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={summary.artifact_counts}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                          <XAxis dataKey="tag" tick={{ fontSize: 12, fill: "#9b968d" }} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#9b968d" }} />
                          <Tooltip contentStyle={TOOLTIP_STYLE} />
                          <Bar dataKey="count" name="Reports" fill="#5cc8a1" radius={[8, 8, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
