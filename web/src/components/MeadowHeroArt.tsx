"use client";

import React, { useEffect, useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { useTheme } from "@/lib/themeContext";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseSpeedX: number;
  baseSpeedY: number;
  radius: number;
  depth: number;
  phase: number;
  freq: number;
  alpha: number;
  colorIdx: number;
}

const LIGHT_COLORS = [
  "155, 134, 214", // soft lavender
  "235, 178, 198", // blush pink
  "148, 189, 158", // muted sage
  "255, 250, 242", // warm cream highlight
];

const DARK_COLORS = [
  "186, 168, 240", // luminous lavender
  "224, 152, 180", // dusty rose
  "128, 182, 148", // sage glow
  "235, 228, 250", // soft pearl
];

interface HeroAtmosphereProps {
  heroRef: React.RefObject<HTMLElement | null>;
}

/**
 * Unified hero particle field + two independent floating bubbles.
 * Uses a single requestAnimationFrame loop with ref-based pointer tracking
 * (zero React re-renders on mouse move), IntersectionObserver pause, and
 * prefers-reduced-motion support.
 */
export function HeroAtmosphere({ heroRef }: HeroAtmosphereProps) {
  const { theme } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bubble1Ref = useRef<HTMLDivElement | null>(null);
  const bubble2Ref = useRef<HTMLDivElement | null>(null);
  const themeRef = useRef(theme);
  themeRef.current = theme;

  useEffect(() => {
    const hero = heroRef.current;
    const canvas = canvasRef.current;
    if (!hero || !canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reducedMotion = motionQuery.matches;

    let width = hero.clientWidth || 960;
    let height = hero.clientHeight || 520;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = hero.clientWidth || 960;
      height = hero.clientHeight || 520;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    // Deterministic-feel seeded organic particles (count scales gently with width)
    const count = width < 640 ? 18 : 30;
    const particles: Particle[] = Array.from({ length: count }, (_, i) => {
      const angle = ((i * 137.5) % 360) * (Math.PI / 180);
      const speed = 0.08 + (i % 5) * 0.032;
      return {
        x: ((i * 73 + 29) % 100) * 0.01 * width,
        y: ((i * 47 + 17) % 100) * 0.01 * height,
        vx: 0,
        vy: 0,
        baseSpeedX: Math.cos(angle) * speed,
        baseSpeedY: Math.sin(angle) * speed - 0.03,
        radius: 1.5 + (i % 4) * 0.72,
        depth: 0.45 + (i % 5) * 0.16,
        phase: i * 0.85,
        freq: 0.4 + (i % 4) * 0.14,
        alpha: 0.22 + (i % 4) * 0.075,
        colorIdx: i % 4,
      };
    });

    // Pointer state in refs (no React state updates)
    const pointer = {
      active: false,
      x: width * 0.5,
      y: height * 0.5,
      lastX: width * 0.5,
      lastY: height * 0.5,
      rawVx: 0,
      rawVy: 0,
      smoothVx: 0,
      smoothVy: 0,
      normX: 0, // -1..1 relative to hero center
      normY: 0,
      smoothNormX: 0,
      smoothNormY: 0,
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const rect = hero.getBoundingClientRect();
      const nx = e.clientX - rect.left;
      const ny = e.clientY - rect.top;
      if (!pointer.active) {
        pointer.lastX = nx;
        pointer.lastY = ny;
        pointer.active = true;
      }
      pointer.rawVx = Math.max(-28, Math.min(28, nx - pointer.lastX));
      pointer.rawVy = Math.max(-28, Math.min(28, ny - pointer.lastY));
      pointer.lastX = nx;
      pointer.lastY = ny;
      pointer.x = nx;
      pointer.y = ny;
      pointer.normX = (nx / Math.max(1, rect.width) - 0.5) * 2;
      pointer.normY = (ny / Math.max(1, rect.height) - 0.5) * 2;
    };

    const onPointerLeave = () => {
      pointer.active = false;
      pointer.rawVx = 0;
      pointer.rawVy = 0;
      pointer.normX = 0;
      pointer.normY = 0;
    };

    hero.addEventListener("pointermove", onPointerMove, { passive: true });
    hero.addEventListener("pointerleave", onPointerLeave, { passive: true });

    const ro = new ResizeObserver(resize);
    ro.observe(hero);

    let inViewport = true;
    const io = new IntersectionObserver(
      (entries) => {
        inViewport = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.02 }
    );
    io.observe(hero);

    let rafId = 0;
    let time = 0;

    const drawStatic = () => {
      ctx.clearRect(0, 0, width, height);
      const palette = themeRef.current === "dark" ? DARK_COLORS : LIGHT_COLORS;
      for (const p of particles) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${palette[p.colorIdx]}, ${p.alpha})`;
        ctx.fill();
      }
    };

    const tick = () => {
      rafId = requestAnimationFrame(tick);
      if (!inViewport) return;

      if (reducedMotion) {
        drawStatic();
        return;
      }

      time += 0.016;

      // Smooth pointer velocity & parallax coordinates
      pointer.smoothVx += (pointer.rawVx - pointer.smoothVx) * 0.12;
      pointer.smoothVy += (pointer.rawVy - pointer.smoothVy) * 0.12;
      pointer.rawVx *= 0.86;
      pointer.rawVy *= 0.86;

      const targetNormX = pointer.active ? pointer.normX : 0;
      const targetNormY = pointer.active ? pointer.normY : 0;
      pointer.smoothNormX += (targetNormX - pointer.smoothNormX) * 0.055;
      pointer.smoothNormY += (targetNormY - pointer.smoothNormY) * 0.055;

      ctx.clearRect(0, 0, width, height);
      const isDark = themeRef.current === "dark";
      const palette = isDark ? DARK_COLORS : LIGHT_COLORS;

      for (const p of particles) {
        // 1. Slow organic ambient wandering
        const wanderX = Math.sin(time * p.freq + p.phase) * 0.14;
        const wanderY = Math.cos(time * p.freq * 0.85 + p.phase) * 0.12;

        // 2. Same-direction reaction to pointer movement (left-to-right or right-to-left, vertical too)
        const followX = pointer.smoothVx * 0.18 * p.depth;
        const followY = pointer.smoothVy * 0.18 * p.depth;

        // 3. Gentle proximity repel when pointer is nearby
        let repelX = 0;
        let repelY = 0;
        if (pointer.active) {
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const distSq = dx * dx + dy * dy;
          const influenceR = 135;
          if (distSq > 1 && distSq < influenceR * influenceR) {
            const dist = Math.sqrt(distSq);
            const force = (1 - dist / influenceR) * 0.42 * p.depth;
            repelX = (dx / dist) * force;
            repelY = (dy / dist) * force;
          }
        }

        // Smooth velocity interpolation + damping back to ambient
        p.vx = p.vx * 0.91 + (followX + repelX) * 0.24;
        p.vy = p.vy * 0.91 + (followY + repelY) * 0.24;

        p.x += p.baseSpeedX + wanderX + p.vx;
        p.y += p.baseSpeedY + wanderY + p.vy;

        // Wrap softly around hero bounds
        const pad = 16;
        if (p.x < -pad) p.x = width + pad;
        else if (p.x > width + pad) p.x = -pad;
        if (p.y < -pad) p.y = height + pad;
        else if (p.y > height + pad) p.y = -pad;

        // Subtle soft halo + crisp core
        const glowR = p.radius * 2.6;
        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, glowR);
        const rgb = palette[p.colorIdx];
        grad.addColorStop(0, `rgba(${rgb}, ${p.alpha})`);
        grad.addColorStop(0.55, `rgba(${rgb}, ${p.alpha * 0.35})`);
        grad.addColorStop(1, `rgba(${rgb}, 0)`);

        ctx.beginPath();
        ctx.arc(p.x, p.y, glowR, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
      }

      // Independent organic floating + subtle pointer parallax for the two bubbles
      if (bubble1Ref.current) {
        const b1FloatX = Math.sin(time * 0.46) * 7;
        const b1FloatY = Math.cos(time * 0.38) * 9;
        const b1Rot = Math.sin(time * 0.3) * 5;
        const b1ParaX = pointer.smoothNormX * 14;
        const b1ParaY = pointer.smoothNormY * 10;
        bubble1Ref.current.style.transform = `translate3d(${(b1FloatX + b1ParaX).toFixed(2)}px, ${(
          b1FloatY + b1ParaY
        ).toFixed(2)}px, 0) rotate(${b1Rot.toFixed(2)}deg)`;
      }

      if (bubble2Ref.current) {
        const b2FloatX = Math.cos(time * 0.34 + 1.9) * 6;
        const b2FloatY = Math.sin(time * 0.42 + 0.8) * 8;
        const b2Rot = Math.cos(time * 0.25 + 1.1) * -6;
        const b2ParaX = pointer.smoothNormX * -10;
        const b2ParaY = pointer.smoothNormY * -8;
        bubble2Ref.current.style.transform = `translate3d(${(b2FloatX + b2ParaX).toFixed(2)}px, ${(
          b2FloatY + b2ParaY
        ).toFixed(2)}px, 0) rotate(${b2Rot.toFixed(2)}deg)`;
      }
    };

    const onMotionChange = () => {
      reducedMotion = motionQuery.matches;
      if (reducedMotion) {
        if (bubble1Ref.current) bubble1Ref.current.style.transform = "none";
        if (bubble2Ref.current) bubble2Ref.current.style.transform = "none";
        drawStatic();
      }
    };
    motionQuery.addEventListener("change", onMotionChange);

    if (reducedMotion) {
      drawStatic();
    }
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      hero.removeEventListener("pointermove", onPointerMove);
      hero.removeEventListener("pointerleave", onPointerLeave);
      ro.disconnect();
      io.disconnect();
      motionQuery.removeEventListener("change", onMotionChange);
    };
  }, [heroRef]);

  return (
    <div
      className="pointer-events-none select-none absolute inset-0 overflow-hidden rounded-[2.5rem] z-0"
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="block w-full h-full" />

      {/* Bubble 1: Top-right luminous lavender-pearl bubble (clear of text & orb) */}
      <div
        ref={bubble1Ref}
        className="hidden lg:flex items-center justify-center w-16 h-16 rounded-full absolute top-5 right-7 will-change-transform backdrop-blur-[6px]"
        style={{
          background:
            theme === "dark"
              ? "radial-gradient(circle at 30% 28%, rgba(226, 214, 255, 0.34), rgba(138, 114, 212, 0.22) 52%, rgba(44, 36, 72, 0.38) 100%)"
              : "radial-gradient(circle at 30% 28%, rgba(255, 255, 255, 0.92), rgba(214, 200, 246, 0.56) 54%, rgba(168, 148, 224, 0.34) 100%)",
          border:
            theme === "dark"
              ? "1px solid rgba(214, 198, 255, 0.24)"
              : "1px solid rgba(255, 255, 255, 0.82)",
          boxShadow:
            theme === "dark"
              ? "inset 0 2px 6px rgba(255,255,255,0.22), 0 14px 32px -10px rgba(138, 114, 212, 0.42)"
              : "inset 0 2px 6px rgba(255,255,255,0.95), 0 16px 34px -12px rgba(107, 84, 184, 0.26)",
        }}
      >
        <div className="w-7 h-7 rounded-full border border-[var(--accent)]/35 flex items-center justify-center">
          <div className="w-2.5 h-2.5 rounded-full bg-[var(--accent)]/60 blur-[0.5px]" />
        </div>
      </div>

      {/* Bubble 2: Bottom-left translucent sage-blush dewdrop bubble (clear of buttons) */}
      <div
        ref={bubble2Ref}
        className="hidden sm:flex items-center justify-center w-11 h-11 rounded-full absolute bottom-10 left-6 lg:left-8 will-change-transform backdrop-blur-[5px]"
        style={{
          background:
            theme === "dark"
              ? "radial-gradient(circle at 32% 30%, rgba(242, 198, 212, 0.28), rgba(114, 166, 134, 0.20) 58%, rgba(30, 38, 36, 0.36) 100%)"
              : "radial-gradient(circle at 32% 30%, rgba(255, 253, 250, 0.92), rgba(242, 214, 226, 0.52) 55%, rgba(196, 222, 200, 0.42) 100%)",
          border:
            theme === "dark"
              ? "1px solid rgba(196, 222, 200, 0.20)"
              : "1px solid rgba(255, 255, 255, 0.85)",
          boxShadow:
            theme === "dark"
              ? "inset 0 1px 4px rgba(255,255,255,0.18), 0 12px 26px -10px rgba(90, 146, 114, 0.32)"
              : "inset 0 1px 4px rgba(255,255,255,0.9), 0 12px 26px -10px rgba(90, 125, 102, 0.20)",
        }}
      >
        <div className="w-4 h-4 rounded-full border border-[var(--sage-text)]/35" />
      </div>
    </div>
  );
}

const FLOWERS = [
  { x: 85, h: 52, phase: 0.0, speed: 0.72, lightPetal: "#F2C6D4", darkPetal: "#C77D98" },
  { x: 175, h: 64, phase: 1.1, speed: 0.64, lightPetal: "#C8B8F0", darkPetal: "#9D88D9" },
  { x: 270, h: 48, phase: 2.3, speed: 0.80, lightPetal: "#F8E3EB", darkPetal: "#D595AD" },
  { x: 375, h: 58, phase: 0.6, speed: 0.68, lightPetal: "#C8B8F0", darkPetal: "#9D88D9" },
  { x: 490, h: 66, phase: 1.8, speed: 0.60, lightPetal: "#F2C6D4", darkPetal: "#C77D98" },
  { x: 600, h: 50, phase: 2.9, speed: 0.76, lightPetal: "#C8B8F0", darkPetal: "#9D88D9" },
  { x: 710, h: 62, phase: 1.4, speed: 0.66, lightPetal: "#F8E3EB", darkPetal: "#D595AD" },
];

export function MeadowBackdrop({ heroRef }: { heroRef?: React.RefObject<HTMLElement | null> }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const stemRefs = useRef<(SVGPathElement | null)[]>([]);
  const headRefs = useRef<(SVGGElement | null)[]>([]);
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

  useEffect(() => {
    const targetEl = heroRef?.current ?? ref.current;
    if (!targetEl) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reducedMotion = motionQuery.matches;

    const pointer = {
      active: false,
      normX: 0.5, // 0..1 across hero width
      lastClientX: 0,
      lastClientY: 0,
      rawVx: 0,
      rawVy: 0,
      smoothVx: 0,
      smoothVy: 0,
    };

    const swayState = FLOWERS.map(() => ({ bendX: 0, nodY: 0 }));

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const rect = targetEl.getBoundingClientRect();
      if (!pointer.active) {
        pointer.lastClientX = e.clientX;
        pointer.lastClientY = e.clientY;
        pointer.active = true;
      }
      pointer.rawVx = Math.max(-32, Math.min(32, e.clientX - pointer.lastClientX));
      pointer.rawVy = Math.max(-24, Math.min(24, e.clientY - pointer.lastClientY));
      pointer.lastClientX = e.clientX;
      pointer.lastClientY = e.clientY;
      pointer.normX = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    };

    const onPointerLeave = () => {
      pointer.active = false;
      pointer.rawVx = 0;
      pointer.rawVy = 0;
    };

    targetEl.addEventListener("pointermove", onPointerMove, { passive: true });
    targetEl.addEventListener("pointerleave", onPointerLeave, { passive: true });

    let inViewport = true;
    const io = new IntersectionObserver(
      (entries) => {
        inViewport = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.02 }
    );
    io.observe(targetEl);

    let rafId = 0;
    let time = 0;

    const applyRestPose = () => {
      FLOWERS.forEach((f, idx) => {
        const stem = stemRefs.current[idx];
        const head = headRefs.current[idx];
        const topY = 165 - f.h;
        const curve = idx % 2 === 0 ? 5 : -5;
        if (stem) stem.setAttribute("d", `M${f.x} 165 Q${f.x + curve} ${165 - f.h / 2} ${f.x} ${topY}`);
        if (head) head.setAttribute("transform", `translate(0, 0) rotate(0 ${f.x} ${topY})`);
      });
    };

    const tick = () => {
      rafId = requestAnimationFrame(tick);
      if (!inViewport || reducedMotion) return;

      time += 0.016;
      pointer.smoothVx += (pointer.rawVx - pointer.smoothVx) * 0.12;
      pointer.smoothVy += (pointer.rawVy - pointer.smoothVy) * 0.12;
      pointer.rawVx *= 0.86;
      pointer.rawVy *= 0.86;

      const pointerSvgX = pointer.normX * 800;

      FLOWERS.forEach((f, idx) => {
        // Gentle continuous organic breeze
        const breezeX = Math.sin(time * f.speed + f.phase) * 4.5 + Math.sin(time * 0.35 + f.phase * 1.7) * 2.0;
        const breezeY = Math.cos(time * f.speed * 0.8 + f.phase) * 1.2;

        // Proximity-weighted reaction to pointer horizontal & vertical velocity
        let targetWindX = 0;
        let targetNodY = 0;
        if (pointer.active) {
          const dist = Math.abs(f.x - pointerSvgX);
          const proximity = Math.max(0.28, 1 - dist / 460);
          targetWindX = pointer.smoothVx * 1.15 * proximity;
          targetNodY = pointer.smoothVy * 0.28 * proximity;
        }

        const st = swayState[idx];
        const desiredX = Math.max(-18, Math.min(18, breezeX + targetWindX));
        const desiredY = Math.max(-5, Math.min(5, breezeY + targetNodY));
        st.bendX += (desiredX - st.bendX) * 0.085;
        st.nodY += (desiredY - st.nodY) * 0.085;

        const baseTopY = 165 - f.h;
        const tipX = f.x + st.bendX;
        const tipY = baseTopY + st.nodY;
        const ctrlX = f.x + st.bendX * 0.42 + (idx % 2 === 0 ? 4 : -4);
        const ctrlY = 165 - f.h * 0.52;
        const tiltDeg = st.bendX * 1.35;

        const stem = stemRefs.current[idx];
        const head = headRefs.current[idx];
        if (stem) {
          stem.setAttribute(
            "d",
            `M${f.x} 165 Q${ctrlX.toFixed(2)} ${ctrlY.toFixed(2)} ${tipX.toFixed(2)} ${tipY.toFixed(2)}`
          );
        }
        if (head) {
          head.setAttribute(
            "transform",
            `translate(${st.bendX.toFixed(2)}, ${st.nodY.toFixed(2)}) rotate(${tiltDeg.toFixed(2)} ${f.x} ${baseTopY})`
          );
        }
      });
    };

    const onMotionChange = () => {
      reducedMotion = motionQuery.matches;
      if (reducedMotion) applyRestPose();
    };
    motionQuery.addEventListener("change", onMotionChange);

    if (reducedMotion) applyRestPose();
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      targetEl.removeEventListener("pointermove", onPointerMove);
      targetEl.removeEventListener("pointerleave", onPointerLeave);
      io.disconnect();
      motionQuery.removeEventListener("change", onMotionChange);
    };
  }, [heroRef]);

  return (
    <div ref={ref} className="pointer-events-none select-none overflow-hidden rounded-b-[2.5rem] relative z-0">
      <motion.div style={{ y: hillY }}>
        <svg
          ref={svgRef}
          viewBox="0 0 800 180"
          preserveAspectRatio="xMidYMax slice"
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
          {FLOWERS.map((f, idx) => {
            const petal = theme === "dark" ? f.darkPetal : f.lightPetal;
            const topY = 165 - f.h;
            return (
              <g key={idx}>
                <path
                  ref={(el) => {
                    stemRefs.current[idx] = el;
                  }}
                  d={`M${f.x} 165 Q${f.x + (idx % 2 === 0 ? 4 : -4)} ${165 - f.h / 2} ${f.x} ${topY}`}
                  stroke={stemColor}
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <g
                  ref={(el) => {
                    headRefs.current[idx] = el;
                  }}
                >
                  <circle cx={f.x} cy={topY} r="6.5" fill={petal} />
                  <circle cx={f.x - 5} cy={topY + 3} r="4.5" fill={petal} fillOpacity="0.85" />
                  <circle cx={f.x + 5} cy={topY + 3} r="4.5" fill={petal} fillOpacity="0.85" />
                  <circle cx={f.x} cy={topY} r="2.3" fill={centerDot} />
                </g>
              </g>
            );
          })}
        </svg>
      </motion.div>
    </div>
  );
}
