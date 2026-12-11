import fs from "node:fs";
import { NextRequest, NextResponse } from "next/server";
import { audioPathFor, getPaths, parseCsv, toInt } from "@/lib/serverData";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const method = req.nextUrl.searchParams.get("method") || "";
  const clipId = req.nextUrl.searchParams.get("clip") || "";
  const snrVal = toInt(req.nextUrl.searchParams.get("snr"));

  if (!method || !clipId || snrVal === null) {
    return NextResponse.json({ error: "Missing method, clip, or snr" }, { status: 400 });
  }

  const paths = getPaths();
  const manifest = parseCsv(paths.manifest);
  const row = manifest.find((r) => r.clip === clipId && toInt(r.snr) === snrVal);
  if (!row) {
    return NextResponse.json({ error: "Manifest entry not found" }, { status: 404 });
  }

  const audioFile = audioPathFor(paths, method, row);
  if (!fs.existsSync(audioFile)) {
    return NextResponse.json({ error: `Audio file missing for method ${method}` }, { status: 404 });
  }

  const buf = fs.readFileSync(audioFile);
  const ctype = audioFile.endsWith(".flac") ? "audio/flac" : "audio/wav";
  const rangeHdr = req.headers.get("range");

  if (rangeHdr && rangeHdr.startsWith("bytes=")) {
    const [startStr, endStr] = rangeHdr.slice(6).split("-");
    const start = startStr ? parseInt(startStr, 10) : 0;
    const end = Math.min(endStr ? parseInt(endStr, 10) : buf.length - 1, buf.length - 1);
    if (start > end || start >= buf.length) {
      return new NextResponse(null, { status: 416 });
    }
    const chunk = buf.subarray(start, end + 1);
    return new NextResponse(chunk, {
      status: 206,
      headers: {
        "Content-Type": ctype,
        "Accept-Ranges": "bytes",
        "Content-Range": `bytes ${start}-${end}/${buf.length}`,
        "Content-Length": String(chunk.length),
      },
    });
  }

  return new NextResponse(buf, {
    status: 200,
    headers: {
      "Content-Type": ctype,
      "Accept-Ranges": "bytes",
      "Content-Length": String(buf.length),
    },
  });
}
