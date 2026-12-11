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
        <h2 key={i} className="font-serif-display text-3xl text-[#1c231f] mt-6 mb-2">
          {line.slice(2)}
        </h2>
      );
      i++;
    } else if (line.startsWith("## ")) {
      elements.push(
        <h3 key={i} className="font-serif-display text-2xl text-[#1f3a2b] mt-8 mb-3 pt-4 border-t border-[#8da38e]/20">
          {line.slice(3)}
        </h3>
      );
      i++;
    } else if (line.startsWith("### ")) {
      elements.push(
        <h4 key={i} className="font-semibold text-base text-[#1c231f] mt-5 mb-2">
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
                <tr className="border-b border-[#8da38e]/30 text-left text-[#556259]">
                  {headers.map((h, hi) => (
                    <th key={hi} className="py-2 pr-4 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, ri) => (
                  <tr key={ri} className="border-b border-[#8da38e]/10">
                    {r.map((cell, ci) => (
                      <td
                        key={ci}
                        className={`py-2.5 pr-4 ${ci === 0 ? "font-semibold text-[#1f3a2b]" : "font-mono-metric text-xs text-[#1c231f]"}`}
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
        <ul key={`ul-${i}`} className="list-disc pl-5 space-y-1.5 text-sm text-[#1c231f] my-3">
          {listItems.map((item, li) => (
            <li key={li} className="leading-relaxed">
              {item.replace(/\*\*/g, "")}
            </li>
          ))}
        </ul>
      );
    } else if (line.startsWith("![")) {
      // Skip raw image links since interactive charts live in Results Explorer
      i++;
    } else if (line.trim() === "") {
      i++;
    } else {
      elements.push(
        <p key={i} className="text-sm text-[#556259] leading-relaxed my-2">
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
    return <div className="py-20 text-center text-sm text-[#556259]">Loading findings report...</div>;
  }

  if (!data || !data.exists) {
    return (
      <div className="rounded-3xl bg-[#fdfcf7] p-10 text-center border border-[#8da38e]/25">
        <h1 className="font-serif-display text-3xl text-[#1c231f]">Findings Report Not Generated</h1>
        <p className="mt-2 text-sm text-[#556259]">
          Run <code className="font-mono-metric bg-[#ede9dc] px-2 py-0.5 rounded">python3 -m src.report</code> to generate{" "}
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
          <h1 className="font-serif-display text-4xl text-[#1c231f]">Research Findings</h1>
          <p className="mt-1 text-sm text-[#556259]">
            Auto-generated directly from <code className="font-mono-metric bg-[#ede9dc] px-1.5 py-0.5 rounded">results/findings.md</code>. No numbers are hand-written or fabricated.
          </p>
        </div>
        <div className="flex gap-2">
          <a
            href="/api/download?file=findings.md"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1f3a2b] text-[#f7f4eb] text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            <span>findings.md</span>
          </a>
          <a
            href="/api/download?file=summary.csv"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#fdfcf7] border border-[#8da38e]/30 text-xs font-semibold text-[#1f3a2b]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>summary.csv</span>
          </a>
        </div>
      </div>

      {/* Transparency Banner: Tested vs Skipped vs Unavailable */}
      <div className="grid md:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-[#fdfcf7] p-4 border border-[#8da38e]/25">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#1f3a2b] mb-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>Tested Methods ({tested.length})</span>
          </div>
          <p className="text-xs text-[#556259]">{tested.map((m) => m.id).join(", ")}</p>
        </div>

        <div className="rounded-2xl bg-[#fdfcf7] p-4 border border-amber-200">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-900 mb-2">
            <AlertTriangle className="w-4 h-4" />
            <span>Configured but Skipped ({skipped.length})</span>
          </div>
          <p className="text-xs text-amber-800">
            {skipped.length > 0 ? skipped.map((m) => m.id).join(", ") : "None"}
          </p>
        </div>

        <div className="rounded-2xl bg-[#fdfcf7] p-4 border border-[#8da38e]/25">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#1c231f] mb-2">
            <XCircle className="w-4 h-4 text-[#556259]" />
            <span>Unavailable / Partial Metrics</span>
          </div>
          <p className="text-xs text-[#556259]">
            PESQ: {data.pesq_available ? "Available" : "Unavailable"} · Whisper WER:{" "}
            {data.asr_clips_evaluated}/{data.total_clips} clips evaluated
          </p>
        </div>
      </div>

      {/* Rendered Markdown Report */}
      <article className="rounded-3xl bg-[#fdfcf7] p-6 sm:p-10 border border-[#8da38e]/20 shadow-sm">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#556259] mb-2">
          <FileText className="w-3.5 h-3.5" />
          <span>results/findings.md</span>
        </div>
        {renderMarkdownBlocks(data.markdown)}
      </article>
    </div>
  );
}
