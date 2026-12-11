"use client";

import React, { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { useTheme } from "@/lib/themeContext";

export function MeadowBackdrop() {
  const ref = useRef<HTMLDivElement | null>(null);
  const { theme } = useTheme();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const hillY = useTransform(scrollYProgress, [0, 1], [12, -12]);

  const hillBack = theme === "dark" ? "#1E2A24" : "#E2EDE0";
  const hillFront = theme === "dark" ? "#211B33" : "#EFEAFB";
  const stemColor = theme === "dark" ? "#5A8A70" : "#5A7D66";
  const centerDot = theme === "dark" ? "#151320" : "#FDFBF8";

  return (
    <div ref={ref} className="pointer-events-none select-none overflow-hidden rounded-b-[2.5rem] relative">
      <motion.div
        animate={{ y: [0, -8, 0], rotate: [0, 4, 0] }}
        transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
        className="hidden sm:flex items-center justify-center w-14 h-14 rounded-full chrome-disc absolute top-5 right-8 z-10"
        aria-hidden="true"
      >
        <div className="w-6 h-6 rounded-full border border-[var(--accent)]/40 flex items-center justify-center">
          <div className="w-2 h-2 rounded-full bg-[var(--accent)]/70" />
        </div>
      </motion.div>

      <motion.div
        animate={{ y: [0, 7, 0], rotate: [0, -5, 0] }}
        transition={{ duration: 7.5, repeat: Infinity, ease: "easeInOut" }}
        className="hidden sm:flex items-center justify-center w-10 h-10 rounded-full chrome-disc absolute bottom-20 left-6 z-10"
        aria-hidden="true"
      >
        <div className="w-4 h-4 rounded-full border border-[var(--sage-text)]/40" />
      </motion.div>

      <motion.div style={{ y: hillY }}>
        <svg
          viewBox="0 0 800 180"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-28 sm:h-36 block"
          aria-hidden="true"
        >
          <path
            d="M0 130 C 160 80, 320 155, 500 105 C 640 68, 740 110, 800 95 L800 180 L0 180 Z"
            fill={hillBack}
            fillOpacity="0.88"
          />
          <path
            d="M0 150 C 190 115, 380 165, 560 125 C 680 100, 750 135, 800 125 L800 180 L0 180 Z"
            fill={hillFront}
            fillOpacity="0.75"
          />
          {[
            { x: 85, h: 52, petal: theme === "dark" ? "#C77D98" : "#F2C6D4" },
            { x: 145, h: 64, petal: theme === "dark" ? "#9D88D9" : "#C8B8F0" },
            { x: 240, h: 48, petal: theme === "dark" ? "#D595AD" : "#F8E3EB" },
            { x: 350, h: 58, petal: theme === "dark" ? "#9D88D9" : "#C8B8F0" },
            { x: 470, h: 66, petal: theme === "dark" ? "#C77D98" : "#F2C6D4" },
            { x: 585, h: 50, petal: theme === "dark" ? "#9D88D9" : "#C8B8F0" },
            { x: 695, h: 62, petal: theme === "dark" ? "#D595AD" : "#F8E3EB" },
          ].map((f, idx) => (
            <g key={idx}>
              <path
                d={`M${f.x} 165 Q${f.x + (idx % 2 === 0 ? 6 : -6)} ${165 - f.h / 2} ${f.x} ${165 - f.h}`}
                stroke={stemColor}
                strokeWidth="2"
                strokeLinecap="round"
              />
              <circle cx={f.x} cy={165 - f.h} r="6.5" fill={f.petal} />
              <circle cx={f.x - 5} cy={165 - f.h + 3} r="4.5" fill={f.petal} fillOpacity="0.85" />
              <circle cx={f.x + 5} cy={165 - f.h + 3} r="4.5" fill={f.petal} fillOpacity="0.85" />
              <circle cx={f.x} cy={165 - f.h} r="2.3" fill={centerDot} />
            </g>
          ))}
        </svg>
      </motion.div>
    </div>
  );
}
