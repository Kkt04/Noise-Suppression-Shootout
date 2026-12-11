import fs from "node:fs";
import { NextResponse } from "next/server";
import {
  METHOD_DESCRIPTIONS,
  getAvailableMethods,
  getPaths,
  loadConfig,
  parseCsv,
  toFloat,
} from "@/lib/serverData";

export const dynamic = "force-dynamic";

export async function GET() {
  const cfg = loadConfig();
  const paths = getPaths();
  const exists = fs.existsSync(paths.findings_md);
  const markdown = exists ? fs.readFileSync(paths.findings_md, "utf-8") : "";

  const clips = parseCsv(paths.clips_csv);
  const manifest = parseCsv(paths.manifest);
  const metricsRows = parseCsv(paths.metrics_csv);
  const asrRows = parseCsv(paths.asr_csv);
  const { available } = getAvailableMethods(cfg, paths, manifest);

  const methods = cfg.methods
    .filter((m) => m !== "clean")
    .map((m) => {
      const meta = METHOD_DESCRIPTIONS[m] || { label: m, short: "", type: "Denoiser" };
      const isAvail = available.includes(m);
      return {
        id: m,
        label: meta.label,
        short: meta.short,
        type: meta.type,
        available: isAvail,
        reason: isAvail ? null : "Missing dependency / not run",
      };
    });

  return NextResponse.json({
    markdown,
    exists,
    methods,
    pesq_available: metricsRows.some((r) => toFloat(r.pesq) !== null),
    asr_clips_evaluated: new Set(asrRows.filter((r) => r.method !== "clean").map((r) => r.clip)).size,
    total_clips: clips.length,
  });
}
