import fs from "node:fs";
import { NextRequest, NextResponse } from "next/server";
import {
  METHOD_DESCRIPTIONS,
  audioPathFor,
  getPaths,
  loadConfig,
  parseCsv,
  toFloat,
  toInt,
  wordDiffTokens,
} from "@/lib/serverData";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const clipId = req.nextUrl.searchParams.get("clip") || "";
  const snrVal = toInt(req.nextUrl.searchParams.get("snr"));
  if (!clipId || snrVal === null) {
    return NextResponse.json({ error: "Missing clip or snr parameter" }, { status: 400 });
  }

  const cfg = loadConfig();
  const paths = getPaths();
  const manifest = parseCsv(paths.manifest);
  const match = manifest.find((r) => r.clip === clipId && toInt(r.snr) === snrVal);
  if (!match) {
    return NextResponse.json({ error: "Clip/SNR not found in manifest" }, { status: 404 });
  }

  const metricsRows = parseCsv(paths.metrics_csv);
  const asrRows = parseCsv(paths.asr_csv);

  const metricsByMethod = new Map<
    string,
    { stoi: number | null; sisdr: number | null; pesq: number | null }
  >();
  for (const r of metricsRows) {
    if (r.clip === clipId && toInt(r.snr) === snrVal) {
      metricsByMethod.set(r.method, {
        stoi: toFloat(r.stoi),
        sisdr: toFloat(r.sisdr),
        pesq: toFloat(r.pesq),
      });
    }
  }

  const asrByMethod = new Map<
    string,
    {
      reference: string;
      hypothesis: string;
      wer: number | null;
      cer: number | null;
      diff: ReturnType<typeof wordDiffTokens>;
    }
  >();
  for (const r of asrRows) {
    if (r.clip !== clipId) continue;
    if (r.method === "clean" || toInt(r.snr) === snrVal) {
      const ref = r.reference || match.transcript;
      const hyp = r.hypothesis || "";
      asrByMethod.set(r.method, {
        reference: ref,
        hypothesis: hyp,
        wer: toFloat(r.wer),
        cer: toFloat(r.cer),
        diff: wordDiffTokens(ref, hyp),
      });
    }
  }

  const candidates = ["clean", ...cfg.methods.filter((m) => m !== "clean")];
  const methods = [];
  for (const m of candidates) {
    const p = audioPathFor(paths, m, match);
    if (!fs.existsSync(p)) continue;
    const meta = METHOD_DESCRIPTIONS[m] || { label: m, short: "", type: "Reference" };
    methods.push({
      method: m,
      label: m === "clean" ? "Clean Reference" : meta.label,
      type: m === "clean" ? "Reference" : meta.type,
      audio_url: `/api/audio?method=${encodeURIComponent(m)}&clip=${encodeURIComponent(clipId)}&snr=${snrVal}`,
      metrics: metricsByMethod.get(m) ?? null,
      asr: asrByMethod.get(m) ?? null,
    });
  }

  return NextResponse.json({
    clip: clipId,
    snr: snrVal,
    transcript: match.transcript,
    noise_file: match.noise_file,
    noise_category: match.noise_category,
    gain: toFloat(match.gain),
    methods,
  });
}
