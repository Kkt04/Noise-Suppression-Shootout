"use client";

import React from "react";
import { motion } from "framer-motion";

export const FADE_UP = {
  initial: { opacity: 0, y: 14 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.15 },
  transition: { duration: 0.45, ease: "easeOut" },
};

export function SectionHeader({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="space-y-2 max-w-2xl">
      {eyebrow && (
        <span className="inline-block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6b54b8]">
          {eyebrow}
        </span>
      )}
      <h2 className="font-serif-display text-3xl sm:text-4xl text-[#181622] tracking-tight">
        {title}
      </h2>
      {subtitle && <p className="text-sm sm:text-base text-[#5d586e] leading-relaxed">{subtitle}</p>}
    </div>
  );
}

export function EditorialCard({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      {...FADE_UP}
      className={`rounded-3xl pastel-card p-6 ${className}`}
    >
      {children}
    </motion.div>
  );
}
