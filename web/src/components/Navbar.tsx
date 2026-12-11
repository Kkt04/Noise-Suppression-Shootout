"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Pause, Volume2 } from "lucide-react";
import { useSharedAudio } from "@/lib/audioContext";
import { GlossaryModal } from "./TooltipGlossary";

const NAV_ITEMS = [
  { href: "/", label: "Overview" },
  { href: "/results", label: "Results Explorer" },
  { href: "/compare", label: "Listen & Compare" },
  { href: "/blind-test", label: "Blind Listening Test" },
  { href: "/findings", label: "Findings" },
];

export function Navbar() {
  const pathname = usePathname();
  const { isPlaying, activeLabel, stop } = useSharedAudio();
  const [glossaryOpen, setGlossaryOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-[#09090b]/80 border-b border-white/[0.08]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <span className="w-2.5 h-2.5 rounded-full bg-[#e89149] shadow-[0_0_12px_#e89149]" />
            <span className="font-serif-display text-xl tracking-tight text-[#f4f1ea]">
              Noise Shootout
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-1 bg-white/[0.04] border border-white/[0.07] p-1 rounded-full">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-3.5 py-1.5 rounded-full text-sm font-medium transition-all ${
                    active
                      ? "bg-[#e89149] text-[#09090b] shadow-sm font-semibold"
                      : "text-[#9b968d] hover:text-[#f4f1ea]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {isPlaying && (
              <button
                onClick={stop}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#e89149]/20 border border-[#e89149]/40 text-[#f6ba77] text-xs font-medium hover:bg-[#e89149]/30 transition-colors"
                title="Stop audio playback"
              >
                <Volume2 className="w-3.5 h-3.5 animate-pulse" />
                <span className="max-w-[120px] truncate">{activeLabel || "Playing"}</span>
                <Pause className="w-3 h-3 ml-0.5" />
              </button>
            )}
            <button
              onClick={() => setGlossaryOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.05] border border-white/[0.1] text-xs font-medium text-[#f4f1ea] hover:bg-white/[0.1] transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#e89149]" />
              <span>Glossary</span>
            </button>
          </div>
        </div>

        <div className="md:hidden flex items-center gap-1 overflow-x-auto px-4 pb-2.5">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap ${
                  active
                    ? "bg-[#e89149] text-[#09090b] font-semibold"
                    : "bg-white/[0.05] text-[#9b968d]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      </header>
      <GlossaryModal open={glossaryOpen} onClose={() => setGlossaryOpen(false)} />
    </>
  );
}
