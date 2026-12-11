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
  { href: "/findings", label: "Methodology & Findings" },
];

export function Navbar() {
  const pathname = usePathname();
  const { isPlaying, activeLabel, stop } = useSharedAudio();
  const [glossaryOpen, setGlossaryOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-[#faf7f2]/85 border-b border-[#181622]/[0.08]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <span className="w-3 h-3 rounded-full chrome-disc" />
            <span className="font-serif-display text-xl tracking-tight text-[#181622]">
              Noise Shootout
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-1 bg-[#efeafb]/80 border border-[#181622]/[0.06] p-1 rounded-full">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-3.5 py-1.5 rounded-full text-sm font-medium transition-all ${
                    active
                      ? "bg-[#181622] text-[#faf7f2] shadow-sm"
                      : "text-[#5d586e] hover:text-[#181622]"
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
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#efeafb] border border-[#6b54b8]/25 text-[#6b54b8] text-xs font-medium hover:bg-[#e3daf8] transition-colors"
                title="Stop audio playback"
              >
                <Volume2 className="w-3.5 h-3.5 animate-pulse" />
                <span className="max-w-[120px] truncate">{activeLabel || "Playing"}</span>
                <Pause className="w-3 h-3 ml-0.5" />
              </button>
            )}
            <button
              onClick={() => setGlossaryOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#fdfbf8] border border-[#181622]/10 text-xs font-medium text-[#181622] hover:bg-[#efeafb] transition-colors shadow-xs"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#6b54b8]" />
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
                    ? "bg-[#181622] text-[#faf7f2]"
                    : "bg-[#efeafb] text-[#5d586e]"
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
