import fs from "node:fs";
import path from "node:path";

// Resolve repository root (supports running from repo root, web/, or Vercel serverless bundle)
export const REPO_ROOT = fs.existsSync(path.join(process.cwd(), "results"))
  ? process.cwd()
  : path.resolve(process.cwd(), "..");

export const METHOD_DESCRIPTIONS: Record<
  string,
  { label: string; short: string; type: string }
> = {
  noisy: {
    label: "Noisy Baseline",
    short: "Unprocessed speech + background noise",
    type: "Baseline",
  },
  noisereduce: {
    label: "NoiseReduce",
    short: "Non-stationary spectral gating (classical DSP)",
    type: "Classical DSP",
  },
  spectral_subtraction: {
    label: "Spectral Subtraction",
    short: "Over-subtraction with spectral floor (10% lowest-energy frames)",
    type: "Classical DSP",
  },
  rnnoise: {
    label: "RNNoise",
    short: "Recurrent neural network denoiser at 48 kHz",
    type: "Neural",
  },
  deepfilternet: {
    label: "DeepFilterNet",
    short: "Deep filtering neural speech enhancer at 48 kHz",
    type: "Neural",
  },
};

export function parseCsv(filePath: string): Record<string, string>[] {
  if (!fs.existsSync(filePath)) return [];
  const text = fs.readFileSync(filePath, "utf-8");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(field);
        field = "";
      } else if (ch === "\n") {
        row.push(field);
        if (row.some((c) => c !== "")) rows.push(row);
        row = [];
        field = "";
      } else if (ch !== "\r") {
        field += ch;
      }
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    if (row.some((c) => c !== "")) rows.push(row);
  }
  if (rows.length < 2) return [];
  const headers = rows[0];
  return rows.slice(1).map((r) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = r[idx] ?? "";
    });
    return obj;
  });
}

export function toFloat(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

export function toInt(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  const n = Number(val);
  return Number.isFinite(n) ? Math.trunc(n) : null;
}

export function loadConfig() {
  const cfgPath = path.join(REPO_ROOT, process.env.NS_CONFIG || "config.yaml");
  const fallback = {
    snrs_db: [0, 5, 10, 20],
    methods: ["noisy", "noisereduce", "spectral_subtraction", "rnnoise", "deepfilternet"],
    whisper_model: "base",
    asr_backend: "whisper",
    noise_categories: ["keyboard_typing", "vacuum_cleaner", "engine", "rain", "door_wood_knock"],
  };
  if (!fs.existsSync(cfgPath)) return fallback;
  const raw = fs.readFileSync(cfgPath, "utf-8");

  const getList = (key: string, def: string[]) => {
    const m = raw.match(new RegExp(`^${key}:\\s*\\[(.*?)\\]`, "m"));
    if (!m) return def;
    return m[1]
      .split(",")
      .map((s) => s.trim().replace(/^['"]|['"]$/g, ""))
      .filter(Boolean);
  };
  const getScalar = (key: string, def: string) => {
    const m = raw.match(new RegExp(`^${key}:\\s*([^\\s#]+)`, "m"));
    return m ? m[1].replace(/^['"]|['"]$/g, "") : def;
  };

  return {
    snrs_db: getList("snrs_db", ["0", "5", "10", "20"]).map(Number),
    methods: getList("methods", fallback.methods),
    whisper_model: getScalar("whisper_model", "base"),
    asr_backend: getScalar("asr_backend", "whisper"),
    noise_categories: getList("noise_categories", fallback.noise_categories),
  };
}

export function getPaths() {
  const data = path.join(REPO_ROOT, "data");
  const outputs = path.join(REPO_ROOT, "outputs");
  const results = path.join(REPO_ROOT, "results");
  return {
    data,
    noise_dir: path.join(data, "noise"),
    clips_csv: path.join(data, "clips.csv"),
    manifest: path.join(data, "manifest.csv"),
    outputs,
    results,
    metrics_csv: path.join(results, "metrics.csv"),
    asr_csv: path.join(results, "asr.csv"),
    summary_csv: path.join(results, "summary.csv"),
    stats_csv: path.join(results, "stats.csv"),
    summary_by_category_csv: path.join(results, "summary_by_category.csv"),
    findings_md: path.join(results, "findings.md"),
    listening_csv: path.join(results, "listening_test.csv"),
  };
}

export function audioPathFor(
  paths: ReturnType<typeof getPaths>,
  method: string,
  row: Record<string, string>
): string {
  if (method === "clean") {
    return path.isAbsolute(row.clean_path) ? row.clean_path : path.join(REPO_ROOT, row.clean_path);
  }
  if (method === "noisy") {
    return path.isAbsolute(row.noisy_path) ? row.noisy_path : path.join(REPO_ROOT, row.noisy_path);
  }
  const snrVal = String(Math.trunc(Number(row.snr)));
  return path.join(paths.outputs, method, snrVal, `${row.clip}.wav`);
}

export function getAvailableMethods(
  cfg: ReturnType<typeof loadConfig>,
  paths: ReturnType<typeof getPaths>,
  manifest: Record<string, string>[]
) {
  if (manifest.length === 0) {
    return {
      available: [] as string[],
      skipped: cfg.methods.filter((m) => m !== "clean"),
    };
  }
  const sampleRow = manifest[0];
  const available: string[] = [];
  const skipped: string[] = [];
  for (const m of cfg.methods) {
    if (m === "clean") continue;
    if (fs.existsSync(audioPathFor(paths, m, sampleRow))) {
      available.push(m);
    } else {
      skipped.push(m);
    }
  }
  return { available, skipped };
}

export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9' ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function wordDiffTokens(ref: string, hyp: string) {
  const r = normalizeText(ref).split(" ").filter(Boolean);
  const h = normalizeText(hyp).split(" ").filter(Boolean);
  // Simple LCS diff for clear word comparison
  const dp: number[][] = Array.from({ length: r.length + 1 }, () =>
    new Array(h.length + 1).fill(0)
  );
  for (let i = r.length - 1; i >= 0; i--) {
    for (let j = h.length - 1; j >= 0; j--) {
      dp[i][j] =
        r[i] === h[j] ? 1 + dp[i + 1][j + 1] : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const tokens: Array<{ type: "equal" | "del" | "ins"; text: string }> = [];
  let i = 0;
  let j = 0;
  while (i < r.length && j < h.length) {
    if (r[i] === h[j]) {
      tokens.push({ type: "equal", text: r[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      tokens.push({ type: "del", text: r[i] });
      i++;
    } else {
      tokens.push({ type: "ins", text: h[j] });
      j++;
    }
  }
  while (i < r.length) tokens.push({ type: "del", text: r[i++] });
  while (j < h.length) tokens.push({ type: "ins", text: h[j++] });
  return tokens;
}

export function buildListeningSummary(paths: ReturnType<typeof getPaths>) {
  const rows = parseCsv(paths.listening_csv);
  const metricsRows = parseCsv(paths.metrics_csv);

  const wins = new Map<string, [number, number]>();
  const tagCounts = new Map<string, number>();
  const raters = new Set<string>();

  for (const r of rows) {
    if (r.rater) raters.add(r.rater);
    const pref = r.preference;
    for (const [lab, key] of [
      ["A", "method_A"],
      ["B", "method_B"],
    ] as const) {
      const m = r[key];
      if (!m) continue;
      const cur = wins.get(m) || [0, 0];
      cur[1] += 1;
      if (pref === lab) cur[0] += 1;
      else if (pref === "tie") cur[0] += 0.5;
      wins.set(m, cur);
    }
    for (const t of (r.artifact_tags || "").split("|")) {
      const clean = t.trim();
      if (clean) tagCounts.set(clean, (tagCounts.get(clean) || 0) + 1);
    }
  }

  const win_rates = Array.from(wins.entries())
    .filter(([, v]) => v[1] > 0)
    .map(([method, v]) => ({
      method,
      win_rate: Number((v[0] / v[1]).toFixed(4)),
      wins: v[0],
      appearances: v[1],
    }))
    .sort((a, b) => b.win_rate - a.win_rate);

  const stoiLookup = new Map<string, number>();
  for (const mr of metricsRows) {
    const s = toFloat(mr.stoi);
    const snr = toInt(mr.snr);
    if (s !== null && snr !== null) {
      stoiLookup.set(`${mr.method}__${mr.clip}__${snr}`, s);
    }
  }

  let agree = 0;
  let total = 0;
  for (const r of rows) {
    if (r.preference !== "A" && r.preference !== "B") continue;
    const snr = toInt(r.snr);
    if (snr === null) continue;
    const sa = stoiLookup.get(`${r.method_A}__${r.clip}__${snr}`);
    const sb = stoiLookup.get(`${r.method_B}__${r.clip}__${snr}`);
    if (sa !== undefined && sb !== undefined && sa !== sb) {
      total += 1;
      if ((sa > sb) === (r.preference === "A")) agree += 1;
    }
  }

  return {
    total_responses: rows.length,
    unique_raters: raters.size,
    win_rates,
    artifact_counts: Array.from(tagCounts.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count),
    stoi_agreement: {
      agree,
      total,
      rate: total > 0 ? Number((agree / total).toFixed(4)) : null,
    },
    recent: rows.slice(-10).reverse(),
  };
}
