import fs from "node:fs";
import { NextRequest, NextResponse } from "next/server";
import { getPaths } from "@/lib/serverData";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const fn = req.nextUrl.searchParams.get("file") || "";
  const paths = getPaths();
  const allowed: Record<string, string> = {
    "metrics.csv": paths.metrics_csv,
    "summary.csv": paths.summary_csv,
    "stats.csv": paths.stats_csv,
    "asr.csv": paths.asr_csv,
    "summary_by_category.csv": paths.summary_by_category_csv,
    "findings.md": paths.findings_md,
    "listening_test.csv": paths.listening_csv,
  };

  const target = allowed[fn];
  if (!target || !fs.existsSync(target)) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const content = fs.readFileSync(target);
  return new NextResponse(content, {
    status: 200,
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="${fn}"`,
      "Content-Length": String(content.length),
    },
  });
}
