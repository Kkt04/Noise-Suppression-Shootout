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
      <header className="sticky top-0 z-40 backdrop-blur-md bg-[#f7f4eb]/85 border-b border-[#8da38e]/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <span className="w-3 h-3 rounded-full bg-[#c7e46d] ring-4 ring-[#1f3a2b]/10" />
            <span className="font-serif-display text-xl tracking-tight text-[#1f3a2b]">
              Noise Shootout
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-1 bg-[#ede9dc]/70 p-1 rounded-full">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-3.5 py-1.5 rounded-full text-sm font-medium transition-all ${
                    active
                      ? "bg-[#1f3a2b] text-[#f7f4eb] shadow-sm"
                      : "text-[#556259] hover:text-[#1c231f]"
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
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#c7e46d]/50 text-[#1f3a2b] text-xs font-medium hover:bg-[#c7e46d]/75 transition-colors"
                title="Stop audio playback"
              >
                <Volume2 className="w-3.5 h-3.5 animate-pulse" />
                <span className="max-w-[120px] truncate">{activeLabel || "Playing"}</span>
                <Pause className="w-3 h-3 ml-0.5" />
              </button>
            )}
            <button
              onClick={() => setGlossaryOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#fdfcf7] border border-[#8da38e]/30 text-xs font-medium text-[#1f3a2b] hover:bg-[#ede9dc]/60 transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Glossary</span>
            </button>
          </div>
        </div>

        {/* Mobile nav */}
        <div className="md:hidden flex items-center gap-1 overflow-x-auto px-4 pb-2.5">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap ${
                  active ? "bg-[#1f3a2b] text-[#f7f4eb]" : "bg-[#ede9dc]/70 text-[#556259]"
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
