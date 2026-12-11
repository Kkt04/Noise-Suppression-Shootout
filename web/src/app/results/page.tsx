"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ErrorBar,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChevronLeft, ChevronRight, Download, Filter, Info } from "lucide-react";
import { RevealFromLeft, RevealFromRight, RevealUp } from "@/components/DesignSystem";
import { PageSkeleton } from "@/components/PageSkeleton";
import { MetricInfoBadge } from "@/components/TooltipGlossary";
import { useTheme } from "@/lib/themeContext";
import { METHOD_COLORS, type ResultsData } from "@/lib/types";

function ChartExplainer({
  what,
  why,
  direction,
}: {
  what: string;
  why: string;
  direction: string;
}) {
  return (
    <div className="mb-4 rounded-2xl bg-[var(--bg-input)] p-3 text-xs text-[var(--text-muted)] grid sm:grid-cols-3 gap-2 border border-[var(--hairline)]">
      <div>
        <span className="font-semibold text-[var(--accent)]">What am I looking at? </span>
        {what}
      </div>
      <div>
        <span className="font-semibold text-[var(--accent)]">Why does it matter? </span>
        {why}
      </div>
      <div>
        <span className="font-semibold text-[var(--accent)]">Better direction: </span>
        <span className="font-medium text-[var(--text-primary)]">{direction}</span>
      </div>
    </div>
  );
}

const CATEGORY_LABELS: Record<string, string> = {
  animals: "Animals",
  domestic: "Domestic",
  human_nonspeech: "Human Non-Speech",
  natural_soundscapes: "Natural Soundscapes",
  urban: "Urban",
};

function formatCategoryLabel(cat: string): string {
  return (
    CATEGORY_LABELS[cat] ||
    cat
      .split("_")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ")
  );
}

const CATEGORY_PAGE_SIZE = 5;

export default function ResultsExplorerPage() {
  const { theme } = useTheme();
  const [data, setData] = useState<ResultsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selMethods, setSelMethods] = useState<string[]>([]);
  const [selSnrs, setSelSnrs] = useState<number[]>([]);
  const [selCats, setSelCats] = useState<string[]>([]);
  const [catPage, setCatPage] = useState(1);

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
  const strokePrimary = isDark ? "#f3f0fa" : "#181622";

  useEffect(() => {
    fetch("/api/results")
      .then((r) => r.json())
      .then((d: ResultsData) => {
        setData(d);
        const methods = Array.from(new Set(d.rows.map((r) => r.method))).sort();
        const snrs = Array.from(new Set(d.rows.map((r) => r.snr))).sort((a, b) => a - b);
        const cats = Array.from(new Set(d.rows.map((r) => r.noise_category))).sort();
        setSelMethods(methods);
        setSelSnrs(snrs);
        setSelCats(cats);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const allMethods = useMemo(
    () => (data ? Array.from(new Set(data.rows.map((r) => r.method))).sort() : []),
    [data]
  );
  const allSnrs = useMemo(
    () => (data ? Array.from(new Set(data.rows.map((r) => r.snr))).sort((a, b) => a - b) : []),
    [data]
  );
  const allCats = useMemo(
    () => (data ? Array.from(new Set(data.rows.map((r) => r.noise_category))).sort() : []),
    [data]
  );

  const filteredRows = useMemo(() => {
    if (!data) return [];
    return data.rows.filter(
      (r) =>
        selMethods.includes(r.method) &&
        selSnrs.includes(r.snr) &&
        selCats.includes(r.noise_category)
    );
  }, [data, selMethods, selSnrs, selCats]);

  const tableRows = useMemo(() => {
    const groups = new Map<string, typeof filteredRows>();
    for (const r of filteredRows) {
      const k = `${r.method}__${r.snr}`;
      const arr = groups.get(k) || [];
      arr.push(r);
      groups.set(k, arr);
    }
    const out: Array<{
      method: string;
      snr: number;
      n: number;
      stoi: number | null;
      sisdr: number | null;
      wer: number | null;
      werN: number;
    }> = [];
    for (const [, arr] of groups) {
      const avg = (vals: Array<number | null>) => {
        const v = vals.filter((x): x is number => x !== null);
        return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
      };
      const werVals = arr.map((x) => x.wer).filter((x): x is number => x !== null);
      out.push({
        method: arr[0].method,
        snr: arr[0].snr,
        n: arr.length,
        stoi: avg(arr.map((x) => x.stoi)),
        sisdr: avg(arr.map((x) => x.sisdr)),
        wer: werVals.length ? werVals.reduce((a, b) => a + b, 0) / werVals.length : null,
        werN: werVals.length,
      });
    }
    return out.sort((a, b) => a.snr - b.snr || a.method.localeCompare(b.method));
  }, [filteredRows]);

  const allCatsSelected = allCats.length > 0 && selCats.length === allCats.length;
  const allSnrsSelected = allSnrs.length > 0 && selSnrs.length === allSnrs.length;

  const meanOf = (vals: Array<number | null>): number | null => {
    const valid = vals.filter((v): v is number => v !== null);
    return valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : null;
  };

  const werChartData = useMemo(() => {
    if (!data) return [];
    const sortedSnrs = [...selSnrs].sort((a, b) => a - b);
    return sortedSnrs.map((snr) => {
      const row: Record<string, number | string | null> = { snr: `${snr} dB` };
      for (const m of selMethods) {
        if (allCatsSelected) {
          const match = data.summary.find((s) => s.method === m && s.snr === snr);
          if (match && match.wer !== null) {
            row[m] = Number((match.wer * 100).toFixed(1));
          }
        } else {
          const slice = filteredRows.filter((r) => r.method === m && r.snr === snr);
          const avgWer = meanOf(slice.map((r) => r.wer));
          if (avgWer !== null) {
            row[m] = Number((avgWer * 100).toFixed(1));
          }
        }
      }
      return row;
    });
  }, [data, selMethods, selSnrs, allCatsSelected, filteredRows]);

  const qualityChartData = useMemo(() => {
    if (!data) return [];
    const sortedSnrs = [...selSnrs].sort((a, b) => a - b);
    return sortedSnrs.map((snr) => {
      const row: Record<string, number | string | number[] | null> = { snr: `${snr} dB` };
      for (const m of selMethods) {
        if (allCatsSelected) {
          const match = data.summary.find((s) => s.method === m && s.snr === snr);
          if (match) {
            row[`${m}_stoi`] = match.stoi !== null ? Number(match.stoi.toFixed(3)) : null;
            if (match.stoi !== null && match.stoi_lo !== null && match.stoi_hi !== null) {
              row[`${m}_stoi_err`] = [
                Number((match.stoi - match.stoi_lo).toFixed(3)),
                Number((match.stoi_hi - match.stoi).toFixed(3)),
              ];
            }
            row[`${m}_sisdr`] = match.sisdr !== null ? Number(match.sisdr.toFixed(2)) : null;
            if (match.sisdr !== null && match.sisdr_lo !== null && match.sisdr_hi !== null) {
              row[`${m}_sisdr_err`] = [
                Number((match.sisdr - match.sisdr_lo).toFixed(2)),
                Number((match.sisdr_hi - match.sisdr).toFixed(2)),
              ];
            }
          }
        } else {
          const slice = filteredRows.filter((r) => r.method === m && r.snr === snr);
          const avgStoi = meanOf(slice.map((r) => r.stoi));
          const avgSisdr = meanOf(slice.map((r) => r.sisdr));
          row[`${m}_stoi`] = avgStoi !== null ? Number(avgStoi.toFixed(3)) : null;
          row[`${m}_sisdr`] = avgSisdr !== null ? Number(avgSisdr.toFixed(2)) : null;
        }
      }
      return row;
    });
  }, [data, selMethods, selSnrs, allCatsSelected, filteredRows]);

  const deltaWerGrid = useMemo(() => {
    if (!data) return [];
    const sortedSnrs = [...selSnrs].sort((a, b) => a - b);
    const denoisers = selMethods.filter((m) => m !== "noisy");
    return denoisers.map((m) => {
      const cells = sortedSnrs.map((snr) => {
        if (allCatsSelected) {
          const dRow = data.summary.find((s) => s.method === m && s.snr === snr);
          const nRow = data.summary.find((s) => s.method === "noisy" && s.snr === snr);
          if (dRow?.wer != null && nRow?.wer != null) {
            return { snr, delta: (dRow.wer - nRow.wer) * 100 };
          }
          return { snr, delta: null };
        }
        const dWer = meanOf(filteredRows.filter((r) => r.method === m && r.snr === snr).map((r) => r.wer));
        const nWer = meanOf(
          data.rows
            .filter((r) => r.method === "noisy" && r.snr === snr && selCats.includes(r.noise_category))
            .map((r) => r.wer)
        );
        if (dWer !== null && nWer !== null) {
          return { snr, delta: (dWer - nWer) * 100 };
        }
        return { snr, delta: null };
      });
      return { method: m, cells };
    });
  }, [data, selMethods, selSnrs, selCats, allCatsSelected, filteredRows]);

  const hasWer = werChartData.some((r) => selMethods.some((m) => r[m] !== undefined));

  const filteredCategoryRows = useMemo(() => {
    if (!data) return [];
    if (allSnrsSelected) {
      return data.by_category.filter(
        (c) => selMethods.includes(c.method) && selCats.includes(c.noise_category)
      );
    }
    const groups = new Map<string, typeof filteredRows>();
    for (const r of filteredRows) {
      const k = `${r.method}__${r.noise_category}`;
      const arr = groups.get(k) || [];
      arr.push(r);
      groups.set(k, arr);
    }
    return Array.from(groups.values())
      .map((arr) => ({
        method: arr[0].method,
        noise_category: arr[0].noise_category,
        stoi: meanOf(arr.map((x) => x.stoi)),
        sisdr: meanOf(arr.map((x) => x.sisdr)),
        wer: meanOf(arr.map((x) => x.wer)),
      }))
      .sort((a, b) => a.method.localeCompare(b.method) || a.noise_category.localeCompare(b.noise_category));
  }, [data, selMethods, selCats, allSnrsSelected, filteredRows]);

  const totalCatPages = Math.max(1, Math.ceil(filteredCategoryRows.length / CATEGORY_PAGE_SIZE));

  const pagedCategoryRows = useMemo(() => {
    const start = (catPage - 1) * CATEGORY_PAGE_SIZE;
    return filteredCategoryRows.slice(start, start + CATEGORY_PAGE_SIZE);
  }, [filteredCategoryRows, catPage]);

  useEffect(() => {
    setCatPage(1);
  }, [selMethods, selSnrs, selCats]);

  if (loading) {
    return <PageSkeleton />;
  }

  if (!data || data.rows.length === 0) {
    return (
      <div className="rounded-3xl pastel-card p-10 text-center">
        <h1 className="font-serif-display text-3xl text-[var(--text-primary)]">No Results Yet</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          Run <code className="font-mono-metric bg-[var(--bg-subtle)] px-2 py-0.5 rounded text-[var(--accent)]">python3 -m src.run_all</code> to generate metrics and summaries.
        </p>
      </div>
    );
  }

  const toggle = <T,>(arr: T[], val: T, setter: (v: T[]) => void) => {
    setter(arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val]);
  };

  return (
    <div className="space-y-8">
      <RevealUp className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">
            Benchmark Dashboard
          </span>
          <h1 className="font-serif-display text-4xl text-[var(--text-primary)]">Results Explorer</h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Interactive benchmark across {data.rows.length.toLocaleString()} evaluated clips with 95% bootstrap confidence intervals.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {["metrics.csv", "summary.csv", "stats.csv", "asr.csv"].map((fn) => (
            <a
              key={fn}
              href={`/api/download?file=${fn}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--bg-card)] border border-[var(--hairline)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>{fn}</span>
            </a>
          ))}
        </div>
      </RevealUp>

      <RevealUp>
        <div className="rounded-3xl pastel-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
              <Filter className="w-3.5 h-3.5" />
              <span>Filter Experiment Slice</span>
            </div>
            <span className="text-[11px] font-mono-metric text-[var(--text-muted)]">
              {filteredRows.length.toLocaleString()} / {data.rows.length.toLocaleString()} clips
            </span>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 text-xs">
            <div>
              <p className="font-medium text-[var(--text-muted)] mb-2">Methods</p>
              <div className="flex flex-wrap gap-1.5">
                {allMethods.map((m) => (
                  <button
                    key={m}
                    onClick={() => toggle(selMethods, m, setSelMethods)}
                    className={`px-3 py-1.5 rounded-full font-medium transition-colors ${
                      selMethods.includes(m)
                        ? "bg-[var(--text-primary)] text-[var(--bg-page)]"
                        : "bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="font-medium text-[var(--text-muted)] mb-2">
                SNR Levels <MetricInfoBadge term="SNR" />
              </p>
              <div className="flex flex-wrap gap-1.5">
                {allSnrs.map((s) => (
                  <button
                    key={s}
                    onClick={() => toggle(selSnrs, s, setSelSnrs)}
                    className={`px-3 py-1.5 rounded-full font-mono-metric font-medium transition-colors ${
                      selSnrs.includes(s)
                        ? "bg-[var(--text-primary)] text-[var(--bg-page)]"
                        : "bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {s} dB
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--hairline)] text-xs">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <p className="font-medium text-[var(--text-muted)]">Noise Categories</p>
              <span className="text-[11px] text-[var(--text-muted)]">
                {selCats.length} of {allCats.length} selected
              </span>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {allCats.map((c) => {
                const active = selCats.includes(c);
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => toggle(selCats, c, setSelCats)}
                    aria-pressed={active}
                    className={`shrink-0 whitespace-nowrap inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl border text-xs font-medium transition-all ${
                      active
                        ? "bg-[var(--bg-subtle)] border-[var(--accent)]/45 text-[var(--text-primary)] shadow-xs"
                        : "bg-[var(--bg-subtle)]/30 border-[var(--hairline)] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]/60 hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full transition-colors ${
                        active ? "bg-[var(--accent)]" : "bg-[var(--text-muted)]/40"
                      }`}
                    />
                    <span>{formatCategoryLabel(c)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </RevealUp>

      {filteredRows.length === 0 ? (
        <div className="rounded-3xl pastel-card p-10 text-center text-sm text-[var(--text-muted)]">
          No rows match your current filter selection. Select at least one method, SNR, and category.
        </div>
      ) : (
        <>
          <div className="flex flex-col lg:flex-row gap-6">
            <RevealFromLeft className="lg:w-7/12 min-w-0 rounded-3xl pastel-card p-6">
              <h2 className="font-serif-display text-2xl text-[var(--text-primary)] mb-1">
                Whisper WER vs SNR <MetricInfoBadge term="WER" />
              </h2>
              <p className="text-xs text-[var(--text-muted)] mb-3">
                Based on {data.clean_wer_n} evaluated clips in <code className="font-mono-metric text-[var(--accent)]">asr.csv</code>.
              </p>
              <ChartExplainer
                what="Word Error Rate (%) across noise levels."
                why="Tests if denoising helps or hurts Whisper speech recognition."
                direction="Lower is better"
              />
              {hasWer ? (
                <div className="w-full h-[290px]">
                  <ResponsiveContainer width="100%" height={290}>
                    <LineChart data={werChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                      <XAxis dataKey="snr" tick={axisTick} />
                      <YAxis unit="%" tick={axisTick} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Legend />
                      {data.clean_wer !== null && (
                        <ReferenceLine
                          y={Number((data.clean_wer * 100).toFixed(1))}
                          stroke={strokePrimary}
                          strokeDasharray="4 4"
                          label={{ value: `Clean (${(data.clean_wer * 100).toFixed(1)}%)`, fontSize: 11, fill: strokePrimary }}
                        />
                      )}
                      {selMethods.map((m) => (
                        <Line
                          key={m}
                          type="monotone"
                          dataKey={m}
                          stroke={METHOD_COLORS[m] || "#6b54b8"}
                          strokeWidth={2.5}
                          dot={{ r: 4 }}
                          isAnimationActive={false}
                        />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-56 flex items-center justify-center rounded-2xl bg-[var(--bg-input)] text-xs text-[var(--text-muted)] p-4 text-center">
                  No WER data available for the selected filters.
                </div>
              )}
            </RevealFromLeft>

            <RevealFromRight className="lg:w-5/12 min-w-0 rounded-3xl pastel-card p-6">
              <h2 className="font-serif-display text-2xl text-[var(--text-primary)] mb-1">
                Delta-WER Heatmap (vs Noisy)
              </h2>
              <p className="text-xs text-[var(--text-muted)] mb-3">
                Percentage-point change in WER after denoising.
              </p>
              <ChartExplainer
                what="Denoised WER minus Noisy WER."
                why="Negative values mean denoising helped Whisper; positive means it hurt."
                direction="Negative (sage) is better"
              />
              {deltaWerGrid.length > 0 && hasWer ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-separate border-spacing-1.5">
                    <thead>
                      <tr>
                        <th className="text-left text-[var(--text-muted)] font-medium py-1">Method</th>
                        {selSnrs.map((s) => (
                          <th key={s} className="text-center font-mono-metric text-[var(--text-muted)] py-1">
                            {s} dB
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {deltaWerGrid.map((row) => (
                        <tr key={row.method}>
                          <td className="font-medium text-[var(--text-primary)] pr-2">{row.method}</td>
                          {row.cells.map((c) => {
                            const val = c.delta;
                            const bg =
                              val === null
                                ? "bg-[var(--bg-input)] text-[var(--text-muted)]"
                                : val < -0.5
                                ? "bg-[var(--sage-bg)] text-[var(--sage-text)]"
                                : val > 0.5
                                ? "bg-[var(--blush-bg)] text-[var(--blush-text)]"
                                : "bg-[var(--bg-subtle)] text-[var(--text-primary)]";
                            return (
                              <td
                                key={c.snr}
                                className={`text-center font-mono-metric py-3 px-2 rounded-xl font-semibold ${bg}`}
                              >
                                {val === null ? "n/a" : `${val > 0 ? "+" : ""}${val.toFixed(1)}`}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="h-44 flex items-center justify-center rounded-2xl bg-[var(--bg-input)] text-xs text-[var(--text-muted)] p-4 text-center">
                  Select a denoiser (other than noisy) with WER data to view Delta-WER.
                </div>
              )}
            </RevealFromRight>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <RevealFromLeft className="rounded-3xl pastel-card p-6">
              <h2 className="font-serif-display text-2xl text-[var(--text-primary)] mb-2">
                STOI Intelligibility <MetricInfoBadge term="STOI" />
              </h2>
              <ChartExplainer
                what="Mean STOI with 95% bootstrap CI error bars."
                why="Estimates how intelligible the words remain to human listeners."
                direction="Higher is better (max 1.0)"
              />
              <div className="w-full h-[290px]">
                <ResponsiveContainer width="100%" height={290}>
                  <BarChart data={qualityChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="snr" tick={axisTick} />
                    <YAxis domain={[0.5, 1]} tick={axisTick} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend />
                    {selMethods.map((m) => (
                      <Bar
                        key={m}
                        dataKey={`${m}_stoi`}
                        name={m}
                        fill={METHOD_COLORS[m] || "#6b54b8"}
                        radius={[6, 6, 0, 0]}
                        isAnimationActive={false}
                      >
                        <ErrorBar dataKey={`${m}_stoi_err`} width={4} strokeWidth={1.5} stroke={strokePrimary} />
                      </Bar>
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </RevealFromLeft>

            <RevealFromRight className="rounded-3xl pastel-card p-6">
              <h2 className="font-serif-display text-2xl text-[var(--text-primary)] mb-2">
                SI-SDR Signal Fidelity (dB) <MetricInfoBadge term="SI-SDR" />
              </h2>
              <ChartExplainer
                what="Mean SI-SDR (dB) with 95% bootstrap CI error bars."
                why="Shows how cleanly noise was removed without distorting the speech waveform."
                direction="Higher is better"
              />
              <div className="w-full h-[290px]">
                <ResponsiveContainer width="100%" height={290}>
                  <BarChart data={qualityChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="snr" tick={axisTick} />
                    <YAxis unit=" dB" tick={axisTick} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend />
                    {selMethods.map((m) => (
                      <Bar
                        key={m}
                        dataKey={`${m}_sisdr`}
                        name={m}
                        fill={METHOD_COLORS[m] || "#6b54b8"}
                        radius={[6, 6, 0, 0]}
                        isAnimationActive={false}
                      >
                        <ErrorBar dataKey={`${m}_sisdr_err`} width={4} strokeWidth={1.5} stroke={strokePrimary} />
                      </Bar>
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </RevealFromRight>
          </div>

          <div className="grid lg:grid-cols-12 gap-6 items-stretch">
            <RevealFromLeft className="lg:col-span-7 min-w-0 rounded-3xl pastel-card p-6 flex flex-col">
              <h2 className="font-serif-display text-2xl text-[var(--text-primary)] mb-4">
                Filtered Comparison Table
              </h2>
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[var(--hairline)] text-left text-xs uppercase text-[var(--text-muted)]">
                      <th className="py-2 pr-4">Method</th>
                      <th className="py-2 pr-4">SNR</th>
                      <th className="py-2 pr-4">Clips (n)</th>
                      <th className="py-2 pr-4">STOI</th>
                      <th className="py-2 pr-4">SI-SDR (dB)</th>
                      <th className="py-2">Whisper WER</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tableRows.map((r) => (
                      <tr key={`${r.method}-${r.snr}`} className="border-b border-[var(--hairline)]">
                        <td className="py-2.5 pr-4 font-medium text-[var(--text-primary)]">{r.method}</td>
                        <td className="py-2.5 pr-4 font-mono-metric text-xs text-[var(--text-muted)]">{r.snr} dB</td>
                        <td className="py-2.5 pr-4 font-mono-metric text-xs text-[var(--text-muted)]">{r.n}</td>
                        <td className="py-2.5 pr-4 font-mono-metric text-xs text-[var(--text-primary)]">
                          {r.stoi !== null ? r.stoi.toFixed(3) : "n/a"}
                        </td>
                        <td className="py-2.5 pr-4 font-mono-metric text-xs text-[var(--text-primary)]">
                          {r.sisdr !== null ? r.sisdr.toFixed(2) : "n/a"}
                        </td>
                        <td className="py-2.5 font-mono-metric text-xs text-[var(--accent)] font-semibold">
                          {r.wer !== null ? `${(r.wer * 100).toFixed(1)}% (n=${r.werN})` : "n/a"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </RevealFromLeft>

            <RevealFromRight className="lg:col-span-5 min-w-0 rounded-3xl pastel-card p-6 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">By Noise Category</h2>
                  <span className="text-[11px] font-mono-metric px-2.5 py-1 rounded-full bg-[var(--bg-subtle)] text-[var(--accent)]">
                    {filteredCategoryRows.length} rows
                  </span>
                </div>

                {allCats.length === 1 && allCats[0] === "noise" && (
                  <div className="flex items-start gap-2 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--accent)]/20 p-3 text-xs text-[var(--text-muted)]">
                    <Info className="w-4 h-4 shrink-0 text-[var(--accent)] mt-0.5" />
                    <span>
                      All mixtures are labeled <code className="font-mono-metric text-[var(--accent)]">noise</code> because{" "}
                      <code className="font-mono-metric text-[var(--accent)]">esc50.csv</code> was not present during mixing.
                    </span>
                  </div>
                )}

                {pagedCategoryRows.length === 0 ? (
                  <div className="rounded-2xl bg-[var(--bg-subtle)]/40 border border-[var(--hairline)] p-6 text-center text-xs text-[var(--text-muted)]">
                    No category records match the current method and category filters.
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-2xl bg-[var(--bg-subtle)]/35 border border-[var(--hairline)]">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-[var(--hairline)] bg-[var(--bg-subtle)]/65 text-left text-[11px] uppercase text-[var(--text-muted)]">
                          <th className="py-2.5 pl-3.5 pr-2">Method</th>
                          <th className="py-2.5 px-2">Category</th>
                          <th className="py-2.5 px-2 text-right">STOI</th>
                          <th className="py-2.5 px-2 text-right">SI-SDR</th>
                          <th className="py-2.5 pl-2 pr-3.5 text-right">WER</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pagedCategoryRows.map((c) => (
                          <tr
                            key={`${c.method}-${c.noise_category}`}
                            className="border-b last:border-b-0 border-[var(--hairline)] hover:bg-[var(--bg-subtle)]/40 transition-colors"
                          >
                            <td className="py-3 pl-3.5 pr-2 font-medium text-[var(--text-primary)] whitespace-nowrap">
                              {c.method}
                            </td>
                            <td className="py-3 px-2 text-[var(--accent)] font-medium">
                              {formatCategoryLabel(c.noise_category)}
                            </td>
                            <td className="py-3 px-2 text-right font-mono-metric text-[var(--text-primary)]">
                              {c.stoi?.toFixed(3) ?? "n/a"}
                            </td>
                            <td className="py-3 px-2 text-right font-mono-metric text-[var(--text-primary)]">
                              {c.sisdr?.toFixed(2) ?? "n/a"}
                            </td>
                            <td className="py-3 pl-2 pr-3.5 text-right font-mono-metric font-semibold text-[var(--accent)]">
                              {c.wer != null ? `${(c.wer * 100).toFixed(1)}%` : "n/a"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {filteredCategoryRows.length > 0 && (
                <div className="mt-4 pt-3 border-t border-[var(--hairline)] flex items-center justify-between gap-2 text-xs">
                  <span className="text-[var(--text-muted)] font-mono-metric">
                    Page {catPage} of {totalCatPages}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCatPage((p) => Math.max(1, p - 1))}
                      disabled={catPage === 1}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--bg-subtle)]/60 border border-[var(--hairline)] text-[var(--text-primary)] font-medium hover:bg-[var(--bg-subtle)] disabled:opacity-40 disabled:pointer-events-none transition-colors"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Prev</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCatPage((p) => Math.min(totalCatPages, p + 1))}
                      disabled={catPage === totalCatPages}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--bg-subtle)]/60 border border-[var(--hairline)] text-[var(--text-primary)] font-medium hover:bg-[var(--bg-subtle)] disabled:opacity-40 disabled:pointer-events-none transition-colors"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </RevealFromRight>
          </div>
        </>
      )}
    </div>
  );
}
