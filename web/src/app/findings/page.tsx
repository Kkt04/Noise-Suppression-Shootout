"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Download, FileText, XCircle } from "lucide-react";
import type { FindingsData } from "@/lib/types";

function renderMarkdownBlocks(md: string) {
  const lines = md.split("\n");
  const elements: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (line.startsWith("# ")) {
      elements.push(
        <h2 key={i} className="font-serif-display text-3xl text-[#f4f1ea] mt-6 mb-2">
          {line.slice(2)}
        </h2>
      );
      i++;
    } else if (line.startsWith("## ")) {
      elements.push(
        <h3 key={i} className="font-serif-display text-2xl text-[#f6ba77] mt-8 mb-3 pt-4 border-t border-white/[0.08]">
          {line.slice(3)}
        </h3>
      );
      i++;
    } else if (line.startsWith("### ")) {
      elements.push(
        <h4 key={i} className="font-semibold text-base text-[#f4f1ea] mt-5 mb-2">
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
                <tr className="border-b border-white/[0.12] text-left text-[#9b968d]">
                  {headers.map((h, hi) => (
                    <th key={hi} className="py-2 pr-4 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, ri) => (
                  <tr key={ri} className="border-b border-white/[0.05]">
                    {r.map((cell, ci) => (
                      <td
                        key={ci}
                        className={`py-2.5 pr-4 ${
                          ci === 0 ? "font-semibold text-[#f6ba77]" : "font-mono-metric text-xs text-[#f4f1ea]"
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
        <ul key={`ul-${i}`} className="list-disc pl-5 space-y-1.5 text-sm text-[#f4f1ea]/90 my-3">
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
        <p key={i} className="text-sm text-[#9b968d] leading-relaxed my-2">
          {line.replace(/\*\*/g, "").replace(/^_|_$/g, "")}
        </p>
      );
      i++;
    }
  }

  return elements;
}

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
    return <div className="py-20 text-center text-sm text-[#9b968d]">Loading findings report...</div>;
  }

  if (!data || !data.exists) {
    return (
      <div className="rounded-3xl ink-card p-10 text-center">
        <h1 className="font-serif-display text-3xl text-[#f4f1ea]">Findings Report Not Generated</h1>
        <p className="mt-2 text-sm text-[#9b968d]">
          Run <code className="font-mono-metric bg-white/[0.06] px-2 py-0.5 rounded text-[#f6ba77]">python3 -m src.report</code> to generate{" "}
          <code className="font-mono-metric">results/findings.md</code>.
        </p>
      </div>
    );
  }

  const tested = data.methods.filter((m) => m.available);
  const skipped = data.methods.filter((m) => !m.available);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-serif-display text-4xl text-[#f4f1ea]">Research Findings</h1>
          <p className="mt-1 text-sm text-[#9b968d]">
            Auto-generated directly from <code className="font-mono-metric bg-white/[0.06] px-1.5 py-0.5 rounded text-[#f6ba77]">results/findings.md</code>. No numbers are hand-written or fabricated.
          </p>
        </div>
        <div className="flex gap-2">
          <a
            href="/api/download?file=findings.md"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#e89149] text-[#09090b] text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            <span>findings.md</span>
          </a>
          <a
            href="/api/download?file=summary.csv"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/[0.05] border border-white/[0.1] text-xs font-semibold text-[#f4f1ea]"
          >
            <Download className="w-3.5 h-3.5 text-[#e89149]" />
            <span>summary.csv</span>
          </a>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        <div className="rounded-2xl ink-card p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300 mb-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>Tested Methods ({tested.length})</span>
          </div>
          <p className="text-xs text-[#9b968d]">{tested.map((m) => m.id).join(", ")}</p>
        </div>

        <div className="rounded-2xl ink-card p-4 border-amber-500/30">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-300 mb-2">
            <AlertTriangle className="w-4 h-4" />
            <span>Configured but Skipped ({skipped.length})</span>
          </div>
          <p className="text-xs text-amber-200/80">
            {skipped.length > 0 ? skipped.map((m) => m.id).join(", ") : "None"}
          </p>
        </div>

        <div className="rounded-2xl ink-card p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#f4f1ea] mb-2">
            <XCircle className="w-4 h-4 text-[#9b968d]" />
            <span>Unavailable / Partial Metrics</span>
          </div>
          <p className="text-xs text-[#9b968d]">
            PESQ: {data.pesq_available ? "Available" : "Unavailable"} · Whisper WER:{" "}
            {data.asr_clips_evaluated}/{data.total_clips} clips evaluated
          </p>
        </div>
      </div>

      <article className="rounded-3xl ink-card p-6 sm:p-10">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#9b968d] mb-2">
          <FileText className="w-3.5 h-3.5 text-[#e89149]" />
          <span>results/findings.md</span>
        </div>
        {renderMarkdownBlocks(data.markdown)}
      </article>
    </div>
  );
}
