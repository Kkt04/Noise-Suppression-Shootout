import { NextResponse } from "next/server";
import { getAvailableMethods, getPaths, loadConfig, parseCsv, toInt } from "@/lib/serverData";

export const dynamic = "force-dynamic";

export async function GET() {
  const cfg = loadConfig();
  const paths = getPaths();
  const manifest = parseCsv(paths.manifest);
  const asrRows = parseCsv(paths.asr_csv);
  const asrClips = new Set(asrRows.map((r) => r.clip));
  const { available } = getAvailableMethods(cfg, paths, manifest);

  const byClip = new Map<
    string,
    {
      clip: string;
      transcript: string;
      noise_file: string;
      noise_category: string;
      snrs: number[];
      has_asr: boolean;
    }
  >();

  for (const r of manifest) {
    let entry = byClip.get(r.clip);
    if (!entry) {
      entry = {
        clip: r.clip,
        transcript: r.transcript,
        noise_file: r.noise_file,
        noise_category: r.noise_category,
        snrs: [],
        has_asr: asrClips.has(r.clip),
      };
      byClip.set(r.clip, entry);
    }
    const snr = toInt(r.snr);
    if (snr !== null && !entry.snrs.includes(snr)) {
      entry.snrs.push(snr);
    }
  }

  const clips = Array.from(byClip.values())
    .map((c) => ({ ...c, snrs: c.snrs.sort((a, b) => a - b) }))
    .sort((a, b) => Number(b.has_asr) - Number(a.has_asr) || a.clip.localeCompare(b.clip));

  return NextResponse.json({
    clips,
    available_methods: ["clean", ...available],
  });
}
