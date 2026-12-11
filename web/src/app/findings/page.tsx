"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Download, FileText, XCircle } from "lucide-react";
import { RevealUp, StaggerGrid, StaggerItem } from "@/components/DesignSystem";
import type { FindingsData } from "@/lib/types";

function renderMarkdownBlocks(md: string) {
  const lines = md.split("\n");
  const elements: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (line.startsWith("# ")) {
      elements.push(
        <h2 key={i} className="font-serif-display text-3xl text-[var(--text-primary)] mt-6 mb-2">
          {line.slice(2)}
        </h2>
      );
      i++;
    } else if (line.startsWith("## ")) {
      elements.push(
        <h3 key={i} className="font-serif-display text-2xl text-[var(--accent)] mt-8 mb-3 pt-4 border-t border-[var(--hairline)]">
          {line.slice(3)}
        </h3>
      );
      i++;
    } else if (line.startsWith("### ")) {
      elements.push(
        <h4 key={i} className="font-semibold text-base text-[var(--text-primary)] mt-5 mb-2">
          {line.slice(4)}
        </h4>
      );
      i++;
    } else if (line.startsWith("|")) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].startsWith("|")) {
        tableLines.push(lines[i]);
        i++;
      }
      if (tableLines.length >= 2) {
        const headers = tableLines[0]
          .split("|")
          .slice(1, -1)
          .map((s) => s.trim());
        const rows = tableLines.slice(2).map((row) =>
          row
            .split("|")
            .slice(1, -1)
            .map((s) => s.trim())
        );
        elements.push(
          <div key={`tbl-${i}`} className="overflow-x-auto my-4">
            <table className="w-full text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-[var(--hairline)] text-left text-[var(--text-muted)]">
                  {headers.map((h, hi) => (
                    <th key={hi} className="py-2 pr-4 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, ri) => (
                  <tr key={ri} className="border-b border-[var(--hairline)]">
                    {r.map((cell, ci) => (
                      <td
                        key={ci}
                        className={`py-2.5 pr-4 ${
                          ci === 0 ? "font-semibold text-[var(--accent)]" : "font-mono-metric text-xs text-[var(--text-primary)]"
                        }`}
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }
    } else if (line.startsWith("- ")) {
      const listItems: string[] = [];
      while (i < lines.length && lines[i].startsWith("- ")) {
        listItems.push(lines[i].slice(2));
        i++;
      }
      elements.push(
        <ul key={`ul-${i}`} className="list-disc pl-5 space-y-1.5 text-sm text-[var(--text-primary)] my-3">
          {listItems.map((item, li) => (
            <li key={li} className="leading-relaxed">
              {item.replace(/\*\*/g, "")}
            </li>
          ))}
        </ul>
      );
    } else if (line.startsWith("![")) {
      i++;
    } else if (line.trim() === "") {
      i++;
    } else {
      elements.push(
        <p key={i} className="text-sm text-[var(--text-muted)] leading-relaxed my-2">
          {line.replace(/\*\*/g, "").replace(/^_|_$/g, "")}
        </p>
      );
      i++;
    }
  }

  return elements;
}

const METHODOLOGY_CARDS = [
  {
    title: "Dataset",
    body: "100 clean English speech utterances sampled from LibriSpeech test-clean (2–15 seconds each, 16 kHz, seed 42) with verified transcripts.",
  },
  {
    title: "Noise Conditions",
    body: "2,000 ESC-50 background noise WAVs mixed at 0, 5, 10, and 20 dB SNR, producing 400 noisy test mixtures.",
  },
  {
    title: "Denoising Methods",
    body: "Benchmarks NoiseReduce (spectral gating) and Spectral Subtraction against the noisy baseline; RNNoise and DeepFilterNet are skipped when dependencies are absent.",
  },
  {
    title: "Evaluation Metrics",
    body: "Measures intelligibility (STOI), waveform fidelity (SI-SDR in dB), optional PESQ, and Whisper ASR Word Error Rate (WER) with 95% bootstrap CIs.",
  },
];

export default function FindingsPage() {
  const [data, setData] = useState<FindingsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/findings")
      .then((r) => r.json())
      .then((d) => {
        setData(d);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="py-20 text-center text-sm text-[var(--text-muted)]">Loading methodology & findings...</div>;
  }

  if (!data || !data.exists) {
    return (
      <div className="rounded-3xl pastel-card p-10 text-center">
        <h1 className="font-serif-display text-3xl text-[var(--text-primary)]">Findings Report Not Generated</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          Run <code className="font-mono-metric bg-[var(--bg-subtle)] px-2 py-0.5 rounded text-[var(--accent)]">python3 -m src.report</code> to generate{" "}
          <code className="font-mono-metric">results/findings.md</code>.
        </p>
      </div>
    );
  }

  const tested = data.methods.filter((m) => m.available);
  const skipped = data.methods.filter((m) => !m.available);

  return (
    <div className="space-y-8">
      <RevealUp className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">
            Methodology & Report
          </span>
          <h1 className="font-serif-display text-4xl text-[var(--text-primary)]">Methodology & Findings</h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Experimental design and auto-generated findings from <code className="font-mono-metric bg-[var(--bg-subtle)] px-1.5 py-0.5 rounded text-[var(--accent)]">results/findings.md</code>.
          </p>
        </div>
        <div className="flex gap-2">
          <a
            href="/api/download?file=findings.md"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--text-primary)] text-[var(--bg-page)] text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            <span>findings.md</span>
          </a>
          <a
            href="/api/download?file=summary.csv"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--bg-card)] border border-[var(--hairline)] text-xs font-semibold text-[var(--text-primary)]"
          >
            <Download className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>summary.csv</span>
          </a>
        </div>
      </RevealUp>

      <StaggerGrid className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {METHODOLOGY_CARDS.map((card) => (
          <StaggerItem key={card.title}>
            <div className="rounded-3xl pastel-card p-5 space-y-2 h-full">
              <h2 className="font-semibold text-sm text-[var(--accent)]">{card.title}</h2>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">{card.body}</p>
            </div>
          </StaggerItem>
        ))}
      </StaggerGrid>

      <StaggerGrid className="grid md:grid-cols-3 gap-4">
        <StaggerItem>
          <div className="rounded-3xl pastel-card p-4 h-full">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--sage-text)] mb-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>Tested Methods ({tested.length})</span>
            </div>
            <p className="text-xs text-[var(--text-muted)]">{tested.map((m) => m.id).join(", ")}</p>
          </div>
        </StaggerItem>

        <StaggerItem>
          <div className="rounded-3xl pastel-card p-4 h-full">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--blush-text)] mb-2">
              <AlertTriangle className="w-4 h-4" />
              <span>Configured but Skipped ({skipped.length})</span>
            </div>
            <p className="text-xs text-[var(--blush-text)]">
              {skipped.length > 0 ? skipped.map((m) => m.id).join(", ") : "None"}
            </p>
          </div>
        </StaggerItem>

        <StaggerItem>
          <div className="rounded-3xl pastel-card p-4 h-full">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)] mb-2">
              <XCircle className="w-4 h-4 text-[var(--text-muted)]" />
              <span>Unavailable / Partial Metrics</span>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              PESQ: {data.pesq_available ? "Available" : "Unavailable"} · Whisper WER:{" "}
              {data.asr_clips_evaluated}/{data.total_clips} clips evaluated
            </p>
          </div>
        </StaggerItem>
      </StaggerGrid>

      <RevealUp>
        <article className="rounded-3xl pastel-card p-6 sm:p-10">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
            <FileText className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>results/findings.md</span>
          </div>
          {renderMarkdownBlocks(data.markdown)}
        </article>
      </RevealUp>
    </div>
  );
}
