import fs from "node:fs";
import { NextRequest, NextResponse } from "next/server";
import { audioPathFor, buildListeningSummary, getPaths, parseCsv, toInt } from "@/lib/serverData";

export const dynamic = "force-dynamic";

function csvEscape(v: string | number) {
  const s = String(v);
  return s.includes(",") || s.includes('"') || s.includes("\n")
    ? `"${s.replace(/"/g, '""')}"`
    : s;
}

export async function GET() {
  const paths = getPaths();
  return NextResponse.json(buildListeningSummary(paths));
}

export async function POST(req: NextRequest) {
  const paths = getPaths();
  let payload: Record<string, unknown>;
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const required = [
    "rater",
    "clip",
    "snr",
    "method_A",
    "method_B",
    "less_noise",
    "more_natural",
    "artifacts_A",
    "artifacts_B",
    "preference",
  ];
  for (const field of required) {
    const val = payload[field];
    if (val === undefined || val === null || String(val).trim() === "") {
      return NextResponse.json({ error: `Missing required field: ${field}` }, { status: 400 });
    }
  }

  if (payload.method_A === payload.method_B) {
    return NextResponse.json({ error: "method_A and method_B must be different" }, { status: 400 });
  }

  const snrVal = toInt(payload.snr);
  const manifest = parseCsv(paths.manifest);
  const row = manifest.find((r) => r.clip === payload.clip && toInt(r.snr) === snrVal);
  if (!row || snrVal === null) {
    return NextResponse.json({ error: "Clip/SNR pair not found in manifest" }, { status: 400 });
  }

  for (const key of ["method_A", "method_B"] as const) {
    const m = String(payload[key]);
    if (!fs.existsSync(audioPathFor(paths, m, row))) {
      return NextResponse.json({ error: `Audio file missing for ${m}` }, { status: 400 });
    }
  }

  fs.mkdirSync(paths.results, { recursive: true });
  const writeHeader = !fs.existsSync(paths.listening_csv);

  const tags = Array.isArray(payload.artifact_tags)
    ? payload.artifact_tags.map((t) => String(t).trim()).filter(Boolean).join("|")
    : String(payload.artifact_tags || "");

  const rec = {
    timestamp: new Date().toISOString().slice(0, 19),
    rater: String(payload.rater).trim(),
    clip: String(payload.clip),
    snr: snrVal,
    method_A: String(payload.method_A),
    method_B: String(payload.method_B),
    less_noise: String(payload.less_noise),
    more_natural: String(payload.more_natural),
    artifacts_A: String(payload.artifacts_A),
    artifacts_B: String(payload.artifacts_B),
    artifact_tags: tags,
    preference: String(payload.preference),
  };

  const keys = Object.keys(rec) as Array<keyof typeof rec>;
  const line = keys.map((k) => csvEscape(rec[k])).join(",") + "\n";
  const prefix = writeHeader ? keys.join(",") + "\n" : "";
  fs.appendFileSync(paths.listening_csv, prefix + line, "utf-8");

  return NextResponse.json({ saved: rec, summary: buildListeningSummary(paths) }, { status: 201 });
}
