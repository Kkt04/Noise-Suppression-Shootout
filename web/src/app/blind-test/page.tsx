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

export default function BlindTestPage() {
  const [tab, setTab] = useState<"test" | "results">("test");
  const [clips, setClips] = useState<ClipItem[]>([]);
  const [availMethods, setAvailMethods] = useState<string[]>([]);
  const [summary, setSummary] = useState<ListeningSummary | null>(null);

  const [rater, setRater] = useState("");
  const [nPairs, setNPairs] = useState(5);
  const [pairs, setPairs] = useState<PairItem[]>([]);
  const [idx, setIdx] = useState(0);
  const [started, setStarted] = useState(false);

  // Current form answers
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
      });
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

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-serif-display text-4xl text-[#1c231f]">Blind Listening Test</h1>
          <p className="mt-1 text-sm text-[#556259]">
            Compare randomized A/B audio pairs without knowing which denoiser produced them. Responses save to{" "}
            <code className="font-mono-metric bg-[#ede9dc] px-1.5 py-0.5 rounded">results/listening_test.csv</code>.
          </p>
        </div>

        <div className="inline-flex bg-[#ede9dc] p-1 rounded-full self-start">
          <button
            onClick={() => setTab("test")}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${
              tab === "test" ? "bg-[#1f3a2b] text-[#f7f4eb]" : "text-[#556259]"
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
              tab === "results" ? "bg-[#1f3a2b] text-[#f7f4eb]" : "text-[#556259]"
            }`}
          >
            Results ({summary?.total_responses ?? 0})
          </button>
        </div>
      </div>

      {tab === "test" ? (
        availMethods.length < 2 ? (
          <div className="rounded-3xl bg-[#fdfcf7] p-8 border border-[#8da38e]/25 text-sm text-[#556259]">
            At least two audio methods are required for a blind A/B test.
          </div>
        ) : !started ? (
          <div className="rounded-3xl bg-[#fdfcf7] p-6 sm:p-8 border border-[#8da38e]/25 shadow-sm max-w-xl space-y-5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#1f3a2b]">
              <EyeOff className="w-4 h-4" />
              <span>Method Names Hidden During Rating</span>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#556259] mb-1.5">Rater Name</label>
              <input
                type="text"
                value={rater}
                onChange={(e) => setRater(e.target.value)}
                placeholder="e.g. Kalash"
                className="w-full rounded-xl bg-[#f7f4eb] border border-[#8da38e]/30 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1f3a2b]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#556259] mb-1.5">
                Number of A/B Pairs ({nPairs})
              </label>
              <input
                type="range"
                min={3}
                max={20}
                value={nPairs}
                onChange={(e) => setNPairs(Number(e.target.value))}
                className="w-full accent-[#1f3a2b]"
              />
            </div>
            <button
              onClick={startSession}
              disabled={!rater.trim()}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#1f3a2b] text-[#f7f4eb] text-sm font-semibold disabled:opacity-40 hover:bg-[#2e523d] transition-colors"
            >
              <Shuffle className="w-4 h-4" />
              <span>Start Blind Session</span>
            </button>
          </div>
        ) : idx >= pairs.length ? (
          <div className="rounded-3xl bg-[#fdfcf7] p-8 border border-[#8da38e]/25 shadow-sm space-y-6">
            <div className="flex items-center gap-3 text-[#1f3a2b]">
              <CheckCircle2 className="w-7 h-7" />
              <div>
                <h2 className="font-serif-display text-3xl">Session Complete — Thank You!</h2>
                <p className="text-sm text-[#556259]">
                  Your {pairs.length} blind ratings have been saved. Here is the hidden method reveal:
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#8da38e]/20 text-left text-[#556259]">
                    <th className="py-2 pr-4">Pair</th>
                    <th className="py-2 pr-4">Clip</th>
                    <th className="py-2 pr-4">SNR</th>
                    <th className="py-2 pr-4">Sample A</th>
                    <th className="py-2">Sample B</th>
                  </tr>
                </thead>
                <tbody>
                  {pairs.map((p, i) => (
                    <tr key={i} className="border-b border-[#8da38e]/10">
                      <td className="py-2 pr-4 font-mono-metric">#{i + 1}</td>
                      <td className="py-2 pr-4 font-mono-metric">{p.clip}</td>
                      <td className="py-2 pr-4 font-mono-metric">{p.snr} dB</td>
                      <td className="py-2 pr-4 font-semibold text-[#1f3a2b]">{p.methodA}</td>
                      <td className="py-2 font-semibold text-[#1f3a2b]">{p.methodB}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setStarted(false)}
                className="px-5 py-2.5 rounded-full bg-[#1f3a2b] text-[#f7f4eb] text-xs font-semibold"
              >
                Run Another Session
              </button>
              <button
                onClick={() => {
                  loadSummary();
                  setTab("results");
                }}
                className="px-5 py-2.5 rounded-full bg-[#ede9dc] text-[#1f3a2b] text-xs font-semibold"
              >
                View Aggregate Results
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="flex items-center justify-between text-xs text-[#556259]">
              <span className="font-semibold text-[#1f3a2b]">
                Pair {idx + 1} of {pairs.length} · {currentPair.snr} dB SNR
              </span>
              <div className="w-48 h-2 rounded-full bg-[#ede9dc] overflow-hidden">
                <div
                  className="h-full bg-[#1f3a2b] transition-all"
                  style={{ width: `${((idx + 1) / pairs.length) * 100}%` }}
                />
              </div>
            </div>

            {/* Audio Players A & B */}
            <div className="grid md:grid-cols-12 gap-5 items-center">
              {(["A", "B"] as const).map((lab) => {
                const m = lab === "A" ? currentPair.methodA : currentPair.methodB;
                const url = `/api/audio?method=${m}&clip=${currentPair.clip}&snr=${currentPair.snr}`;
                const playingThis = isPlaying && activeUrl === url;
                return (
                  <div
                    key={lab}
                    className="md:col-span-5 rounded-3xl bg-[#fdfcf7] p-6 border border-[#8da38e]/25 shadow-sm space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="font-serif-display text-2xl text-[#1c231f]">Sample {lab}</h3>
                      <button
                        type="button"
                        onClick={() => playUrl(url, `Blind Sample ${lab}`)}
                        className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors ${
                          playingThis ? "bg-[#c7e46d] text-[#1f3a2b]" : "bg-[#1f3a2b] text-[#f7f4eb]"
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

            {/* Rating Questions */}
            <div className="rounded-3xl bg-[#fdfcf7] p-6 border border-[#8da38e]/25 shadow-sm space-y-5">
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 text-sm">
                {[
                  { label: "Which has less noise?", val: lessNoise, set: setLessNoise, opts: ["A", "B", "tie"] },
                  { label: "Which sounds more natural?", val: moreNatural, set: setMoreNatural, opts: ["A", "B", "tie"] },
                  { label: "Overall preference", val: preference, set: setPreference, opts: ["A", "B", "tie"] },
                  { label: "Artifacts heard in A?", val: artifactsA, set: setArtifactsA, opts: ["no", "yes"] },
                  { label: "Artifacts heard in B?", val: artifactsB, set: setArtifactsB, opts: ["no", "yes"] },
                ].map((q) => (
                  <div key={q.label} className="space-y-2">
                    <p className="font-medium text-[#1c231f] text-xs">{q.label} *</p>
                    <div className="flex gap-2">
                      {q.opts.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => q.set(opt)}
                          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
                            q.val === opt
                              ? "bg-[#1f3a2b] text-[#f7f4eb]"
                              : "bg-[#f7f4eb] text-[#556259] hover:bg-[#ede9dc]"
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-[#8da38e]/15">
                <p className="font-medium text-[#1c231f] text-xs mb-2">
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
                          ? "bg-[#c7e46d] text-[#1f3a2b] font-semibold"
                          : "bg-[#f7f4eb] text-[#556259] hover:bg-[#ede9dc]"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {submitError && <p className="text-xs text-rose-700 font-medium">{submitError}</p>}

              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-[#556259]">
                  {canSubmit ? "Ready to submit" : "Answer all required (*) questions to continue"}
                </span>
                <button
                  type="submit"
                  disabled={!canSubmit}
                  className="px-6 py-3 rounded-full bg-[#1f3a2b] text-[#f7f4eb] text-sm font-semibold disabled:opacity-40 hover:bg-[#2e523d] transition-colors"
                >
                  {submitting ? "Saving..." : "Submit & Next Pair"}
                </button>
              </div>
            </div>
          </form>
        )
      ) : (
        /* Results View */
        <div className="space-y-6">
          {!summary || summary.total_responses === 0 ? (
            <div className="rounded-3xl bg-[#fdfcf7] p-10 text-center border border-[#8da38e]/25 text-sm text-[#556259]">
              No blind listening responses recorded yet. Switch to &ldquo;Take the Test&rdquo; to submit your first evaluation!
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#fdfcf7] p-5 border border-[#8da38e]/20">
                <div className="flex gap-8">
                  <div>
                    <span className="text-xs text-[#556259] block">Total Ratings</span>
                    <span className="font-mono-metric text-2xl font-semibold text-[#1f3a2b]">
                      {summary.total_responses}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-[#556259] block">Unique Raters</span>
                    <span className="font-mono-metric text-2xl font-semibold text-[#1f3a2b]">
                      {summary.unique_raters}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-[#556259] block">Human vs Higher STOI Agreement</span>
                    <span className="font-mono-metric text-2xl font-semibold text-[#1f3a2b]">
                      {summary.stoi_agreement.rate !== null
                        ? `${Math.round(summary.stoi_agreement.rate * 100)}% (${summary.stoi_agreement.agree}/${summary.stoi_agreement.total})`
                        : "n/a"}
                    </span>
                  </div>
                </div>
                <a
                  href="/api/download?file=listening_test.csv"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1f3a2b] text-[#f7f4eb] text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download listening_test.csv</span>
                </a>
              </div>

              <div className="grid lg:grid-cols-2 gap-6">
                <div className="rounded-3xl bg-[#fdfcf7] p-6 border border-[#8da38e]/20">
                  <h2 className="font-serif-display text-2xl text-[#1c231f] mb-4">
                    Preference Win Rate (tie = 0.5)
                  </h2>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={summary.win_rates.map((w) => ({ ...w, pct: Math.round(w.win_rate * 100) }))}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e4dfd1" />
                        <XAxis dataKey="method" tick={{ fontSize: 12, fill: "#556259" }} />
                        <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12, fill: "#556259" }} />
                        <Tooltip />
                        <Bar dataKey="pct" name="Win Rate %" fill="#1f3a2b" radius={[8, 8, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="rounded-3xl bg-[#fdfcf7] p-6 border border-[#8da38e]/20">
                  <h2 className="font-serif-display text-2xl text-[#1c231f] mb-4">
                    Artifact Tag Frequency
                  </h2>
                  {summary.artifact_counts.length === 0 ? (
                    <p className="text-sm text-[#556259]">No artifact tags reported yet.</p>
                  ) : (
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={summary.artifact_counts}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e4dfd1" />
                          <XAxis dataKey="tag" tick={{ fontSize: 12, fill: "#556259" }} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#556259" }} />
                          <Tooltip />
                          <Bar dataKey="count" name="Reports" fill="#98B83C" radius={[8, 8, 0, 0]} />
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
