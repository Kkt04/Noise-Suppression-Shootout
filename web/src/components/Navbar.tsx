"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { BookOpen, Moon, Pause, Sun, Volume2 } from "lucide-react";
import { useSharedAudio } from "@/lib/audioContext";
import { useTheme } from "@/lib/themeContext";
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
  const { theme, toggleTheme } = useTheme();
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const reduced = useReducedMotion();

  return (
    <>
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-[var(--bg-page)]/85 border-b border-[var(--hairline)] transition-colors duration-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <span className="w-3 h-3 rounded-full chrome-disc" />
            <span className="font-serif-display text-xl tracking-tight text-[var(--text-primary)]">
              Noise Shootout
            </span>
          </Link>

          <nav
            aria-label="Main navigation"
            className="hidden md:flex items-center gap-1 bg-[var(--bg-subtle)] border border-[var(--hairline)] p-1 rounded-full relative"
          >
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative px-3.5 py-1.5 rounded-full text-sm font-medium transition-colors duration-200 ${
                    active
                      ? "text-[var(--bg-page)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card)]/50"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="nav-active-pill"
                      transition={
                        reduced
                          ? { duration: 0 }
                          : { type: "spring", stiffness: 380, damping: 32 }
                      }
                      className="absolute inset-0 rounded-full bg-[var(--text-primary)] shadow-sm -z-0"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {isPlaying && (
              <button
                onClick={stop}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--bg-subtle)] border border-[var(--accent)]/30 text-[var(--accent)] text-xs font-medium hover:opacity-85 transition-opacity"
                title="Stop audio playback"
              >
                <Volume2 className="w-3.5 h-3.5 animate-pulse" />
                <span className="max-w-[120px] truncate">{activeLabel || "Playing"}</span>
                <Pause className="w-3 h-3 ml-0.5" />
              </button>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
              className="w-9 h-9 rounded-full bg-[var(--bg-card)] border border-[var(--hairline)] flex items-center justify-center text-[var(--text-primary)] hover:border-[var(--accent)]/40 transition-colors shadow-xs"
            >
              <AnimatePresence mode="wait" initial={false}>
                {theme === "light" ? (
                  <motion.span
                    key="moon"
                    initial={{ rotate: -45, scale: 0.7, opacity: 0 }}
                    animate={{ rotate: 0, scale: 1, opacity: 1 }}
                    exit={{ rotate: 45, scale: 0.7, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <Moon className="w-4 h-4 text-[var(--accent)]" />
                  </motion.span>
                ) : (
                  <motion.span
                    key="sun"
                    initial={{ rotate: 45, scale: 0.7, opacity: 0 }}
                    animate={{ rotate: 0, scale: 1, opacity: 1 }}
                    exit={{ rotate: -45, scale: 0.7, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <Sun className="w-4 h-4 text-[var(--accent)]" />
                  </motion.span>
                )}
              </AnimatePresence>
            </button>

            <button
              onClick={() => setGlossaryOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--bg-card)] border border-[var(--hairline)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors shadow-xs"
            >
              <BookOpen className="w-3.5 h-3.5 text-[var(--accent)]" />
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
                className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                  active
                    ? "bg-[var(--text-primary)] text-[var(--bg-page)]"
                    : "bg-[var(--bg-subtle)] text-[var(--text-muted)]"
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
