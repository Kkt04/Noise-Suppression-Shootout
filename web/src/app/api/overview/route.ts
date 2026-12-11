import fs from "node:fs";
import { NextResponse } from "next/server";
import {
  METHOD_DESCRIPTIONS,
  getAvailableMethods,
  getPaths,
  loadConfig,
  parseCsv,
  toFloat,
  toInt,
} from "@/lib/serverData";

export const dynamic = "force-dynamic";

export async function GET() {
  const cfg = loadConfig();
  const paths = getPaths();

  const clips = parseCsv(paths.clips_csv);
  const manifest = parseCsv(paths.manifest);
  const metricsRows = parseCsv(paths.metrics_csv);
  const asrRows = parseCsv(paths.asr_csv);
  const summaryRows = parseCsv(paths.summary_csv);
  const listeningRows = parseCsv(paths.listening_csv);

  const { available, skipped } = getAvailableMethods(cfg, paths, manifest);

  let noiseWavCount = 0;
  if (fs.existsSync(paths.noise_dir)) {
    const stack = [paths.noise_dir];
    while (stack.length > 0) {
      const dir = stack.pop()!;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.isDirectory()) stack.push(`${dir}/${entry.name}`);
        else if (entry.name.endsWith(".wav")) noiseWavCount++;
      }
    }
  }

  const pesqAvailable = metricsRows.some((r) => toFloat(r.pesq) !== null);
  const categories = Array.from(
    new Set(manifest.map((r) => r.noise_category).filter(Boolean))
  ).sort();

  const asrNonClean = asrRows.filter((r) => r.method !== "clean");
  const asrClean = asrRows.filter((r) => r.method === "clean");
  const cleanVals = asrClean.map((r) => toFloat(r.wer)).filter((v): v is number => v !== null);
  const cleanWer = cleanVals.length
    ? cleanVals.reduce((a, b) => a + b, 0) / cleanVals.length
    : null;

  const methodsInfo = cfg.methods
    .filter((m) => m !== "clean")
    .map((m) => {
      const meta = METHOD_DESCRIPTIONS[m] || { label: m, short: "", type: "Denoiser" };
      const isAvail = available.includes(m);
      let reason: string | null = null;
      if (!isAvail) {
        if (m === "rnnoise") reason = "Skipped: pyrnnoise dependency not installed";
        else if (m === "deepfilternet") reason = "Skipped: deepfilternet / torch dependencies not installed";
        else reason = "Audio output not generated";
      }
      return {
        id: m,
        label: meta.label,
        short: meta.short,
        type: meta.type,
        available: isAvail,
        reason,
      };
    });

  return NextResponse.json({
    counts: {
      clean_clips: clips.length,
      noise_files: noiseWavCount,
      noisy_recordings: manifest.length,
      available_methods: available.length,
      configured_methods: cfg.methods.filter((m) => m !== "clean").length,
      metric_rows: metricsRows.length,
      asr_rows: asrRows.length,
      asr_clips_evaluated: new Set(asrNonClean.map((r) => r.clip)).size,
      listening_responses: listeningRows.length,
    },
    snrs_db: cfg.snrs_db,
    whisper_model: cfg.whisper_model,
    asr_backend: cfg.asr_backend,
    clean_wer: cleanWer,
    methods: methodsInfo,
    available_methods: available,
    skipped_methods: skipped,
    pesq_available: pesqAvailable,
    noise_categories: categories,
    configured_noise_categories: cfg.noise_categories,
    noise_category_note:
      categories.length === 1 && categories[0] === "noise"
        ? "ESC-50 metadata (data/noise/meta/esc50.csv) is absent, so all noise files are grouped under 'noise'."
        : null,
    artifacts_present: {
      clips_csv: fs.existsSync(paths.clips_csv),
      manifest_csv: fs.existsSync(paths.manifest),
      metrics_csv: fs.existsSync(paths.metrics_csv),
      asr_csv: fs.existsSync(paths.asr_csv),
      summary_csv: fs.existsSync(paths.summary_csv),
      stats_csv: fs.existsSync(paths.stats_csv),
      findings_md: fs.existsSync(paths.findings_md),
      listening_csv: fs.existsSync(paths.listening_csv),
    },
    summary_preview: summaryRows.map((r) => ({
      method: r.method,
      snr: toInt(r.snr),
      n: toInt(r.n),
      stoi: toFloat(r.stoi),
      sisdr: toFloat(r.sisdr),
      wer: toFloat(r.wer),
    })),
  });
}
