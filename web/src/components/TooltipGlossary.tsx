"use client";

import React, { useEffect, useState } from "react";
import { BookOpen, HelpCircle, X } from "lucide-react";
import { GLOSSARY } from "@/lib/types";

export function MetricInfoBadge({ term }: { term: keyof typeof GLOSSARY | string }) {
  const [open, setOpen] = useState(false);
  const entry = GLOSSARY[term];
  if (!entry) return null;

  return (
    <span className="relative inline-flex items-center ml-1.5 align-middle">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        className="text-[#5d586e] hover:text-[#6b54b8] transition-colors focus:outline-none"
        aria-label={`Explain ${term}`}
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>
      {open && (
        <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 w-64 rounded-2xl bg-[#181622] text-[#faf7f2] p-3.5 text-xs shadow-2xl pointer-events-none leading-relaxed">
          <span className="block font-semibold text-[#c8b8f0] mb-1">{entry.title}</span>
          <span className="block opacity-90">{entry.simple}</span>
          <span className="block mt-1.5 text-[11px] text-[#f2c6d4] font-medium">{entry.direction}</span>
        </span>
      )}
    </span>
  );
}

export function GlossaryModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#181622]/40 backdrop-blur-sm p-4">
      <div className="bg-[#fdfbf8] rounded-3xl max-w-2xl w-full p-6 md:p-8 shadow-2xl border border-[#181622]/10 max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-[#efeafb] flex items-center justify-center text-[#6b54b8]">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-serif-display text-2xl text-[#181622]">Audio Research Glossary</h2>
              <p className="text-xs text-[#5d586e]">Plain-English guide to every metric in this lab</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-[#efeafb] text-[#5d586e] transition-colors"
            aria-label="Close glossary"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3">
          {Object.entries(GLOSSARY).map(([key, item]) => (
            <div key={key} className="rounded-2xl bg-[#faf7f2] p-4 border border-[#181622]/[0.07]">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-semibold text-sm text-[#181622]">
                  {key} — {item.title}
                </span>
                <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#efeafb] text-[#6b54b8]">
                  {item.direction}
                </span>
              </div>
              <p className="text-sm text-[#5d586e] leading-relaxed">{item.simple}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AnimatedCounter({
  value,
  suffix = "",
  decimals = 0,
}: {
  value: number;
  suffix?: string;
  decimals?: number;
}) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      setDisplay(value);
      return;
    }
    let raf = 0;
    const duration = 650;
    const start = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(value * eased);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return (
    <span className="font-mono-metric">
      {decimals > 0 ? display.toFixed(decimals) : Math.round(display).toLocaleString()}
      {suffix}
    </span>
  );
}
