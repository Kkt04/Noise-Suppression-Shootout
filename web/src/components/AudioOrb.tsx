"use client";

import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { useSharedAudio } from "@/lib/audioContext";
import { useTheme } from "@/lib/themeContext";

interface AudioOrbProps {
  size?: number;
  compact?: boolean;
  getAudioLevel?: () => number;
  isPlaying?: boolean;
  activeLabel?: string | null;
}

export function AudioOrb({
  size = 320,
  compact = false,
  getAudioLevel,
  isPlaying: externalPlaying,
  activeLabel: externalLabel,
}: AudioOrbProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const shared = useSharedAudio();
  const isPlaying = externalPlaying !== undefined ? externalPlaying : shared.isPlaying;
  const activeLabel = externalLabel !== undefined ? externalLabel : shared.activeLabel;
  const amplitude = getAudioLevel && isPlaying ? getAudioLevel() : shared.amplitude;
  const bins = shared.bins;
  const { theme } = useTheme();

  const audioStateRef = useRef({ isPlaying, amplitude, bins, getAudioLevel });
  useEffect(() => {
    audioStateRef.current = { isPlaying, amplitude, bins, getAudioLevel };
  }, [isPlaying, amplitude, bins, getAudioLevel]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return;
    }

    const width = container.clientWidth || size;
    const height = container.clientHeight || size;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const isDark = theme === "dark";
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.z = 4.2;

    const ambient = new THREE.AmbientLight(isDark ? 0x262136 : 0xfaf7f2, 1.8);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(isDark ? 0xc8b8f0 : 0xffffff, 2.4);
    keyLight.position.set(3, 3, 4);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(isDark ? 0x6b54b8 : 0xc8b8f0, 2.2);
    rimLight.position.set(-3, -2, -2);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight(0xf2c6d4, 2.4, 10);
    fillLight.position.set(0, 1.5, 2.8);
    scene.add(fillLight);

    const geo = new THREE.IcosahedronGeometry(1.15, 5);
    const basePos = geo.attributes.position.array.slice() as Float32Array;

    const mat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(isDark ? "#2d2647" : "#dcd4f2"),
      emissive: new THREE.Color(isDark ? "#4a3880" : "#6b54b8"),
      emissiveIntensity: isDark ? 0.35 : 0.16,
      roughness: 0.16,
      metalness: 0.68,
      clearcoat: 0.95,
      clearcoatRoughness: 0.1,
    });
    const orb = new THREE.Mesh(geo, mat);
    scene.add(orb);

    const wireGeo = new THREE.IcosahedronGeometry(1.3, 2);
    const wireMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(isDark ? "#a994e8" : "#6b54b8"),
      wireframe: true,
      transparent: true,
      opacity: 0.18,
    });
    const halo = new THREE.Mesh(wireGeo, wireMat);
    scene.add(halo);

    const coreGeo = new THREE.SphereGeometry(0.6, 32, 32);
    const coreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#f2c6d4"),
      transparent: true,
      opacity: isDark ? 0.3 : 0.4,
    });
    const core = new THREE.Mesh(coreGeo, coreMat);
    scene.add(core);

    let rafId = 0;
    let t = 0;
    let smoothAmp = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const { isPlaying: playing, amplitude: amp, bins: curBins, getAudioLevel: levelFn } = audioStateRef.current;
      const liveAmp = playing && levelFn ? levelFn() : amp;
      const targetAmp = playing ? Math.max(0.08, liveAmp) : 0;
      smoothAmp += (targetAmp - smoothAmp) * 0.14;

      if (!prefersReduced) {
        t += 0.016 + smoothAmp * 0.035;
      }

      const posAttr = geo.attributes.position;
      const count = posAttr.count;
      const dispScale = 0.04 + smoothAmp * 0.24;

      for (let i = 0; i < count; i++) {
        const ix = i * 3;
        const bx = basePos[ix];
        const by = basePos[ix + 1];
        const bz = basePos[ix + 2];

        const binIdx = i % curBins.length;
        const binBoost = playing ? (curBins[binIdx] || 0) * 0.14 : 0;

        const wave =
          Math.sin(bx * 2.6 + t * 1.6) *
          Math.cos(by * 2.4 - t * 1.2) *
          Math.sin(bz * 2.2 + t * 0.9);

        const factor = 1 + wave * dispScale + binBoost;
        posAttr.setXYZ(i, bx * factor, by * factor, bz * factor);
      }
      posAttr.needsUpdate = true;
      geo.computeVertexNormals();

      const scale = 1 + smoothAmp * 0.16 + Math.sin(t * 0.8) * 0.02;
      orb.scale.setScalar(scale);
      orb.rotation.y += prefersReduced ? 0 : 0.003 + smoothAmp * 0.014;
      orb.rotation.x += prefersReduced ? 0 : 0.0015 + smoothAmp * 0.006;

      halo.scale.setScalar(1.02 + smoothAmp * 0.22);
      halo.rotation.y -= prefersReduced ? 0 : 0.002 + smoothAmp * 0.01;
      wireMat.opacity = 0.14 + smoothAmp * 0.34;

      core.scale.setScalar(0.85 + smoothAmp * 0.45);
      coreMat.opacity = 0.24 + smoothAmp * 0.4;

      renderer!.render(scene, camera);
    };

    animate();

    const handleResize = () => {
      if (!container || !renderer) return;
      const w = container.clientWidth || size;
      const h = container.clientHeight || size;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
      geo.dispose();
      mat.dispose();
      wireGeo.dispose();
      wireMat.dispose();
      coreGeo.dispose();
      coreMat.dispose();
      renderer?.dispose();
    };
  }, [size, theme]);

  return (
    <div className="relative flex flex-col items-center justify-center select-none">
      <div
        className="relative flex items-center justify-center"
        style={{ width: size, height: size }}
      >
        <div
          className="absolute inset-4 rounded-full transition-transform duration-300 pointer-events-none"
          style={{
            background:
              theme === "dark"
                ? "radial-gradient(circle, rgba(169,148,232,0.28) 0%, rgba(107,84,184,0.12) 55%, rgba(14,13,20,0) 76%)"
                : "radial-gradient(circle, rgba(200,184,240,0.45) 0%, rgba(242,198,212,0.22) 55%, rgba(250,247,242,0) 76%)",
            transform: `scale(${1 + amplitude * 0.22})`,
          }}
        />
        <div
          className="absolute inset-10 rounded-full border border-[var(--accent)]/25 transition-transform duration-200 pointer-events-none"
          style={{ transform: `scale(${1 + amplitude * 0.32})` }}
        />
        <div
          ref={containerRef}
          className="relative z-10 w-full h-full cursor-pointer"
          aria-label="Interactive 3D audio visualization orb"
        />
      </div>

      {!compact && (
        <div className="mt-1 flex flex-col items-center gap-2">
          <div className="flex items-end justify-center gap-1 h-7" aria-hidden="true">
            {bins.slice(0, 20).map((b, idx) => {
              const h = isPlaying ? Math.max(4, Math.round(b * 26)) : 4 + Math.round(Math.sin(idx * 0.6) * 2 + 2);
              return (
                <span
                  key={idx}
                  className="w-1 rounded-full transition-all duration-75"
                  style={{
                    height: `${h}px`,
                    backgroundColor: "var(--accent)",
                    opacity: isPlaying ? 0.95 : 0.4,
                  }}
                />
              );
            })}
          </div>
          <span className="text-xs tracking-wide uppercase text-[var(--text-muted)] font-medium">
            {isPlaying ? `Reacting to ${activeLabel || "audio"}` : "Idle — play any clip to animate"}
          </span>
        </div>
      )}
    </div>
  );
}
