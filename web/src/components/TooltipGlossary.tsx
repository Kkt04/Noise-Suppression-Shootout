"use client";

import React, { useEffect, useRef, useState } from "react";
import { useInView } from "framer-motion";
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
        className="text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors focus:outline-none"
        aria-label={`Explain ${term}`}
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>
      {open && (
        <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 w-64 rounded-2xl bg-[#181622] text-[#faf7f2] border border-white/10 p-3.5 text-xs shadow-2xl pointer-events-none leading-relaxed">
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-[var(--bg-page)] rounded-3xl max-w-2xl w-full p-6 md:p-8 shadow-2xl border border-[var(--hairline)] max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--accent)]">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">Audio Research Glossary</h2>
              <p className="text-xs text-[var(--text-muted)]">Plain-English guide to every metric in this lab</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-[var(--bg-subtle)] text-[var(--text-muted)] transition-colors"
            aria-label="Close glossary"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3">
          {Object.entries(GLOSSARY).map(([key, item]) => (
            <div key={key} className="rounded-2xl pastel-card p-4">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-semibold text-sm text-[var(--text-primary)]">
                  {key} — {item.title}
                </span>
                <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[var(--accent)]">
                  {item.direction}
                </span>
              </div>
              <p className="text-sm text-[var(--text-muted)] leading-relaxed">{item.simple}</p>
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
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0.3 });
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!inView) return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      setDisplay(value);
      return;
    }
    let raf = 0;
    const duration = 680;
    const start = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(value * eased);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, inView]);

  return (
    <span ref={ref} className="font-mono-metric">
      {decimals > 0 ? display.toFixed(decimals) : Math.round(display).toLocaleString()}
      {suffix}
    </span>
  );
}
