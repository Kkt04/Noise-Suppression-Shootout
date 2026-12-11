import { NextResponse } from "next/server";
import { getPaths, parseCsv, toFloat, toInt } from "@/lib/serverData";

export const dynamic = "force-dynamic";

export async function GET() {
  const paths = getPaths();
  const summaryRaw = parseCsv(paths.summary_csv);
  const statsRaw = parseCsv(paths.stats_csv);
  const catRaw = parseCsv(paths.summary_by_category_csv);
  const metricsRaw = parseCsv(paths.metrics_csv);
  const asrRaw = parseCsv(paths.asr_csv);

  const asrLookup = new Map<string, { wer: number | null; cer: number | null }>();
  const cleanWerVals: number[] = [];

  for (const r of asrRaw) {
    if (r.method === "clean") {
      const w = toFloat(r.wer);
      if (w !== null) cleanWerVals.push(w);
    } else {
      const snr = toInt(r.snr);
      if (snr !== null) {
        asrLookup.set(`${r.method}__${r.clip}__${snr}`, {
          wer: toFloat(r.wer),
          cer: toFloat(r.cer),
        });
      }
    }
  }

  return NextResponse.json({
    summary: summaryRaw.map((r) => ({
      method: r.method,
      snr: toInt(r.snr),
      n: toInt(r.n),
      stoi: toFloat(r.stoi),
      stoi_lo: toFloat(r.stoi_lo),
      stoi_hi: toFloat(r.stoi_hi),
      sisdr: toFloat(r.sisdr),
      sisdr_lo: toFloat(r.sisdr_lo),
      sisdr_hi: toFloat(r.sisdr_hi),
      pesq: toFloat(r.pesq),
      pesq_lo: toFloat(r.pesq_lo),
      pesq_hi: toFloat(r.pesq_hi),
      wer: toFloat(r.wer),
      wer_lo: toFloat(r.wer_lo),
      wer_hi: toFloat(r.wer_hi),
      cer: toFloat(r.cer),
      cer_lo: toFloat(r.cer_lo),
      cer_hi: toFloat(r.cer_hi),
    })),
    stats: statsRaw.map((r) => ({
      snr: toInt(r.snr),
      method_a: r.method_a,
      method_b: r.method_b,
      n: toInt(r.n),
      mean_diff: toFloat(r.mean_diff),
      lo: toFloat(r.lo),
      hi: toFloat(r.hi),
      p_wilcoxon: toFloat(r.p_wilcoxon),
    })),
    by_category: catRaw.map((r) => ({
      method: r.method,
      noise_category: r.noise_category,
      stoi: toFloat(r.stoi),
      sisdr: toFloat(r.sisdr),
      wer: toFloat(r.wer),
    })),
    rows: metricsRaw.map((r) => {
      const snr = toInt(r.snr);
      const asrMatch = snr !== null ? asrLookup.get(`${r.method}__${r.clip}__${snr}`) : undefined;
      return {
        method: r.method,
        clip: r.clip,
        snr,
        noise_category: r.noise_group || r.noise_category,
        stoi: toFloat(r.stoi),
        sisdr: toFloat(r.sisdr),
        pesq: toFloat(r.pesq),
        wer: asrMatch?.wer ?? null,
        cer: asrMatch?.cer ?? null,
      };
    }),
    clean_wer: cleanWerVals.length
      ? cleanWerVals.reduce((a, b) => a + b, 0) / cleanWerVals.length
      : null,
    clean_wer_n: cleanWerVals.length,
  });
}
