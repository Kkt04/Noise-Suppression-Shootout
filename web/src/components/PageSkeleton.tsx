import React from "react";

export function PageSkeleton() {
  return (
    <div className="space-y-8 animate-pulse" aria-busy="true" aria-label="Loading page content">
      <div className="space-y-3">
        <div className="h-3 w-32 rounded-full bg-[var(--bg-subtle)]" />
        <div className="h-10 w-72 rounded-2xl bg-[var(--bg-subtle)]" />
        <div className="h-4 w-96 max-w-full rounded-full bg-[var(--bg-subtle)] opacity-70" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-3xl pastel-card p-5 h-28 space-y-3">
            <div className="h-3 w-20 rounded-full bg-[var(--bg-subtle)]" />
            <div className="h-7 w-16 rounded-xl bg-[var(--bg-subtle)]" />
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-3xl pastel-card p-6 h-80 space-y-4">
          <div className="h-6 w-48 rounded-xl bg-[var(--bg-subtle)]" />
          <div className="h-56 w-full rounded-2xl bg-[var(--bg-subtle)] opacity-60" />
        </div>
        <div className="rounded-3xl pastel-card p-6 h-80 space-y-4">
          <div className="h-6 w-48 rounded-xl bg-[var(--bg-subtle)]" />
          <div className="h-56 w-full rounded-2xl bg-[var(--bg-subtle)] opacity-60" />
        </div>
      </div>
    </div>
  );
}
