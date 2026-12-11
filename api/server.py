"""Lightweight local API server for the Noise Suppression Shootout dashboard.

Reads existing CSVs, Markdown, and audio files from the repository as the single
source of truth. Uses only Python standard library + PyYAML so it runs reliably
without extra web framework dependencies.

Usage:
    python3 api/server.py [--port 8000] [--config config.yaml]
"""
from __future__ import annotations

import argparse
import csv
import datetime as dt
import difflib
import json
import math
import mimetypes
import os
import re
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlparse

import yaml

ROOT = Path(__file__).resolve().parents[1]

METHOD_DESCRIPTIONS = {
    "noisy": {
        "label": "Noisy Baseline",
        "short": "Unprocessed speech + background noise",
        "type": "Baseline",
    },
    "noisereduce": {
        "label": "NoiseReduce",
        "short": "Non-stationary spectral gating (classical DSP)",
        "type": "Classical DSP",
    },
    "spectral_subtraction": {
        "label": "Spectral Subtraction",
        "short": "Over-subtraction with spectral floor (10% lowest-energy frames)",
        "type": "Classical DSP",
    },
    "rnnoise": {
        "label": "RNNoise",
        "short": "Recurrent neural network denoiser at 48 kHz",
        "type": "Neural",
    },
    "deepfilternet": {
        "label": "DeepFilterNet",
        "short": "Deep filtering neural speech enhancer at 48 kHz",
        "type": "Neural",
    },
}


def load_cfg(config_path: str = "config.yaml") -> dict[str, Any]:
    p = Path(config_path)
    if not p.exists():
        p = ROOT / p
    with open(p, "r", encoding="utf-8") as f:
        return yaml.safe_load(f)


def resolve_paths(cfg: dict[str, Any]) -> dict[str, Path]:
    pr = cfg.get("paths", {})
    data = ROOT / pr.get("data", "data")
    outputs = ROOT / pr.get("outputs", "outputs")
    results = ROOT / pr.get("results", "results")
    return {
        "data": data,
        "clean_dir": data / "clean",
        "noise_dir": data / "noise",
        "noisy_dir": data / "noisy",
        "clips_csv": data / "clips.csv",
        "manifest": data / "manifest.csv",
        "outputs": outputs,
        "results": results,
        "charts": results / "charts",
        "metrics_csv": results / "metrics.csv",
        "asr_csv": results / "asr.csv",
        "summary_csv": results / "summary.csv",
        "stats_csv": results / "stats.csv",
        "summary_by_category_csv": results / "summary_by_category.csv",
        "findings_md": results / "findings.md",
        "listening_csv": results / "listening_test.csv",
    }


def read_csv_rows(path: Path) -> list[dict[str, str]]:
    if not path.exists():
        return []
    with open(path, "r", encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def to_float(val: Any) -> float | None:
    if val is None or val == "":
        return None
    try:
        x = float(val)
        return None if math.isnan(x) or math.isinf(x) else x
    except (TypeError, ValueError):
        return None


def to_int(val: Any) -> int | None:
    if val is None or val == "":
        return None
    try:
        return int(float(val))
    except (TypeError, ValueError):
        return None


def normalize_text(text: str) -> str:
    text = str(text).lower()
    text = re.sub(r"[^a-z0-9' ]+", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def word_diff_tokens(ref: str, hyp: str) -> list[dict[str, str]]:
    r = normalize_text(ref).split()
    h = normalize_text(hyp).split()
    tokens: list[dict[str, str]] = []
    for op, a0, a1, b0, b1 in difflib.SequenceMatcher(None, r, h).get_opcodes():
        if op == "equal":
            tokens.append({"type": "equal", "text": " ".join(r[a0:a1])})
        else:
            if a1 > a0:
                tokens.append({"type": "del", "text": " ".join(r[a0:a1])})
            if b1 > b0:
                tokens.append({"type": "ins", "text": " ".join(h[b0:b1])})
    return tokens


def audio_path_for(paths: dict[str, Path], method: str, row: dict[str, str]) -> Path:
    if method == "clean":
        p = Path(row["clean_path"])
        return p if p.is_absolute() else ROOT / p
    if method == "noisy":
        p = Path(row["noisy_path"])
        return p if p.is_absolute() else ROOT / p
    snr_val = str(int(float(row["snr"])))
    return paths["outputs"] / method / snr_val / f"{row['clip']}.wav"


def get_available_methods(cfg: dict[str, Any], paths: dict[str, Path], manifest: list[dict[str, str]]) -> tuple[list[str], list[str]]:
    if not manifest:
        return [], [m for m in cfg.get("methods", []) if m != "clean"]
    sample_row = manifest[0]
    available: list[str] = []
    skipped: list[str] = []
    for m in cfg.get("methods", []):
        if m == "clean":
            continue
        p = audio_path_for(paths, m, sample_row)
        if p.exists():
            available.append(m)
        else:
            skipped.append(m)
    return available, skipped


def build_overview(cfg: dict[str, Any], paths: dict[str, Path]) -> dict[str, Any]:
    clips = read_csv_rows(paths["clips_csv"])
    manifest = read_csv_rows(paths["manifest"])
    metrics_rows = read_csv_rows(paths["metrics_csv"])
    asr_rows = read_csv_rows(paths["asr_csv"])
    summary_rows = read_csv_rows(paths["summary_csv"])
    listening_rows = read_csv_rows(paths["listening_csv"])

    available, skipped = get_available_methods(cfg, paths, manifest)

    noise_wav_count = 0
    if paths["noise_dir"].exists():
        noise_wav_count = sum(1 for _ in paths["noise_dir"].rglob("*.wav"))

    pesq_available = any(to_float(r.get("pesq")) is not None for r in metrics_rows)
    categories = sorted({r["noise_category"] for r in manifest if r.get("noise_category")})

    asr_non_clean = [r for r in asr_rows if r.get("method") != "clean"]
    asr_clean = [r for r in asr_rows if r.get("method") == "clean"]

    clean_wer = None
    if asr_clean:
        vals = [to_float(r.get("wer")) for r in asr_clean]
        vals = [v for v in vals if v is not None]
        if vals:
            clean_wer = sum(vals) / len(vals)

    methods_info = []
    for m in cfg.get("methods", []):
        if m == "clean":
            continue
        meta = METHOD_DESCRIPTIONS.get(m, {"label": m, "short": "", "type": "Denoiser"})
        is_avail = m in available
        reason = None
        if not is_avail:
            if m == "rnnoise":
                reason = "Skipped: pyrnnoise dependency not installed"
            elif m == "deepfilternet":
                reason = "Skipped: deepfilternet / torch dependencies not installed"
            else:
                reason = "Audio output not generated"
        methods_info.append({
            "id": m,
            "label": meta["label"],
            "short": meta["short"],
            "type": meta["type"],
            "available": is_avail,
            "reason": reason,
        })

    return {
        "counts": {
            "clean_clips": len(clips),
            "noise_files": noise_wav_count,
            "noisy_recordings": len(manifest),
            "available_methods": len(available),
            "configured_methods": len([m for m in cfg.get("methods", []) if m != "clean"]),
            "metric_rows": len(metrics_rows),
            "asr_rows": len(asr_rows),
            "asr_clips_evaluated": len({r["clip"] for r in asr_non_clean}),
            "listening_responses": len(listening_rows),
        },
        "snrs_db": cfg.get("snrs_db", []),
        "whisper_model": cfg.get("whisper_model", "base"),
        "asr_backend": cfg.get("asr_backend", "whisper"),
        "clean_wer": clean_wer,
        "methods": methods_info,
        "available_methods": available,
        "skipped_methods": skipped,
        "pesq_available": pesq_available,
        "noise_categories": categories,
        "configured_noise_categories": cfg.get("noise_categories", []),
        "noise_category_note": (
            "ESC-50 metadata (data/noise/meta/esc50.csv) is absent, so all noise files are grouped under 'noise'."
            if categories == ["noise"]
            else None
        ),
        "artifacts_present": {
            "clips_csv": paths["clips_csv"].exists(),
            "manifest_csv": paths["manifest"].exists(),
            "metrics_csv": paths["metrics_csv"].exists(),
            "asr_csv": paths["asr_csv"].exists(),
            "summary_csv": paths["summary_csv"].exists(),
            "stats_csv": paths["stats_csv"].exists(),
            "findings_md": paths["findings_md"].exists(),
            "listening_csv": paths["listening_csv"].exists(),
        },
        "summary_preview": [
            {
                "method": r["method"],
                "snr": to_int(r["snr"]),
                "n": to_int(r["n"]),
                "stoi": to_float(r.get("stoi")),
                "sisdr": to_float(r.get("sisdr")),
                "wer": to_float(r.get("wer")),
            }
            for r in summary_rows
        ],
    }


def build_results(cfg: dict[str, Any], paths: dict[str, Path]) -> dict[str, Any]:
    summary_raw = read_csv_rows(paths["summary_csv"])
    stats_raw = read_csv_rows(paths["stats_csv"])
    cat_raw = read_csv_rows(paths["summary_by_category_csv"])
    metrics_raw = read_csv_rows(paths["metrics_csv"])
    asr_raw = read_csv_rows(paths["asr_csv"])

    asr_lookup: dict[tuple[str, str, int], dict[str, float | None]] = {}
    clean_wer_vals: list[float] = []
    for r in asr_raw:
        if r.get("method") == "clean":
            w = to_float(r.get("wer"))
            if w is not None:
                clean_wer_vals.append(w)
        else:
            snr_i = to_int(r.get("snr"))
            if snr_i is not None:
                asr_lookup[(r["method"], r["clip"], snr_i)] = {
                    "wer": to_float(r.get("wer")),
                    "cer": to_float(r.get("cer")),
                }

    summary = []
    for r in summary_raw:
        summary.append({
            "method": r["method"],
            "snr": to_int(r["snr"]),
            "n": to_int(r["n"]),
            "stoi": to_float(r.get("stoi")),
            "stoi_lo": to_float(r.get("stoi_lo")),
            "stoi_hi": to_float(r.get("stoi_hi")),
            "sisdr": to_float(r.get("sisdr")),
            "sisdr_lo": to_float(r.get("sisdr_lo")),
            "sisdr_hi": to_float(r.get("sisdr_hi")),
            "pesq": to_float(r.get("pesq")),
            "pesq_lo": to_float(r.get("pesq_lo")),
            "pesq_hi": to_float(r.get("pesq_hi")),
            "wer": to_float(r.get("wer")),
            "wer_lo": to_float(r.get("wer_lo")),
            "wer_hi": to_float(r.get("wer_hi")),
            "cer": to_float(r.get("cer")),
            "cer_lo": to_float(r.get("cer_lo")),
            "cer_hi": to_float(r.get("cer_hi")),
        })

    stats = []
    for r in stats_raw:
        stats.append({
            "snr": to_int(r["snr"]),
            "method_a": r["method_a"],
            "method_b": r["method_b"],
            "n": to_int(r["n"]),
            "mean_diff": to_float(r.get("mean_diff")),
            "lo": to_float(r.get("lo")),
            "hi": to_float(r.get("hi")),
            "p_wilcoxon": to_float(r.get("p_wilcoxon")),
        })

    by_category = []
    for r in cat_raw:
        by_category.append({
            "method": r["method"],
            "noise_category": r["noise_category"],
            "stoi": to_float(r.get("stoi")),
            "sisdr": to_float(r.get("sisdr")),
            "wer": to_float(r.get("wer")),
        })

    rows = []
    for r in metrics_raw:
        snr_i = to_int(r.get("snr"))
        asr_match = asr_lookup.get((r["method"], r["clip"], snr_i)) if snr_i is not None else None
        rows.append({
            "method": r["method"],
            "clip": r["clip"],
            "snr": snr_i,
            "noise_category": r["noise_category"],
            "stoi": to_float(r.get("stoi")),
            "sisdr": to_float(r.get("sisdr")),
            "pesq": to_float(r.get("pesq")),
            "wer": asr_match["wer"] if asr_match else None,
            "cer": asr_match["cer"] if asr_match else None,
        })

    return {
        "summary": summary,
        "stats": stats,
        "by_category": by_category,
        "rows": rows,
        "clean_wer": (sum(clean_wer_vals) / len(clean_wer_vals)) if clean_wer_vals else None,
        "clean_wer_n": len(clean_wer_vals),
    }


def build_clips(cfg: dict[str, Any], paths: dict[str, Path]) -> dict[str, Any]:
    manifest = read_csv_rows(paths["manifest"])
    asr_rows = read_csv_rows(paths["asr_csv"])
    asr_clips = {r["clip"] for r in asr_rows}
    available, _ = get_available_methods(cfg, paths, manifest)

    by_clip: dict[str, dict[str, Any]] = {}
    for r in manifest:
        c = r["clip"]
        if c not in by_clip:
            by_clip[c] = {
                "clip": c,
                "transcript": r["transcript"],
                "noise_file": r["noise_file"],
                "noise_category": r["noise_category"],
                "snrs": [],
                "has_asr": c in asr_clips,
            }
        snr_i = to_int(r["snr"])
        if snr_i is not None and snr_i not in by_clip[c]["snrs"]:
            by_clip[c]["snrs"].append(snr_i)

    clips_list = sorted(by_clip.values(), key=lambda x: (not x["has_asr"], x["clip"]))
    for c in clips_list:
        c["snrs"].sort()

    return {
        "clips": clips_list,
        "available_methods": ["clean"] + available,
    }


def build_clip_detail(cfg: dict[str, Any], paths: dict[str, Path], clip_id: str, snr: int) -> dict[str, Any] | None:
    manifest = read_csv_rows(paths["manifest"])
    match = None
    for r in manifest:
        if r["clip"] == clip_id and to_int(r["snr"]) == snr:
            match = r
            break
    if match is None:
        return None

    metrics_rows = read_csv_rows(paths["metrics_csv"])
    asr_rows = read_csv_rows(paths["asr_csv"])

    metrics_by_method: dict[str, dict[str, float | None]] = {}
    for r in metrics_rows:
        if r["clip"] == clip_id and to_int(r["snr"]) == snr:
            metrics_by_method[r["method"]] = {
                "stoi": to_float(r.get("stoi")),
                "sisdr": to_float(r.get("sisdr")),
                "pesq": to_float(r.get("pesq")),
            }

    asr_by_method: dict[str, dict[str, Any]] = {}
    for r in asr_rows:
        if r["clip"] != clip_id:
            continue
        r_snr = to_int(r.get("snr"))
        if r["method"] == "clean" or r_snr == snr:
            hyp = r.get("hypothesis", "")
            ref = r.get("reference", match["transcript"])
            asr_by_method[r["method"]] = {
                "reference": ref,
                "hypothesis": hyp,
                "wer": to_float(r.get("wer")),
                "cer": to_float(r.get("cer")),
                "diff": word_diff_tokens(ref, hyp),
            }

    candidate_methods = ["clean"] + [m for m in cfg.get("methods", []) if m != "clean"]
    methods_data = []
    for m in candidate_methods:
        p = audio_path_for(paths, m, match)
        if not p.exists():
            continue
        meta = METHOD_DESCRIPTIONS.get(
            m,
            {"label": "Clean Original" if m == "clean" else m, "short": "Original clean speech", "type": "Reference"},
        )
        methods_data.append({
            "method": m,
            "label": "Clean Reference" if m == "clean" else meta["label"],
            "type": "Reference" if m == "clean" else meta["type"],
            "audio_url": f"/api/audio?method={m}&clip={clip_id}&snr={snr}",
            "metrics": metrics_by_method.get(m),
            "asr": asr_by_method.get(m),
        })

    return {
        "clip": clip_id,
        "snr": snr,
        "transcript": match["transcript"],
        "noise_file": match["noise_file"],
        "noise_category": match["noise_category"],
        "gain": to_float(match.get("gain")),
        "methods": methods_data,
    }


def build_listening_summary(paths: dict[str, Path]) -> dict[str, Any]:
    rows = read_csv_rows(paths["listening_csv"])
    metrics_rows = read_csv_rows(paths["metrics_csv"])

    wins: dict[str, list[float]] = {}
    tag_counts: dict[str, int] = {}
    raters = set()

    for r in rows:
        if r.get("rater"):
            raters.add(r["rater"])
        pref = r.get("preference", "")
        for lab, m_key in (("A", "method_A"), ("B", "method_B")):
            m = r.get(m_key, "")
            if not m:
                continue
            entry = wins.setdefault(m, [0.0, 0])
            entry[1] += 1
            if pref == lab:
                entry[0] += 1.0
            elif pref == "tie":
                entry[0] += 0.5
        raw_tags = r.get("artifact_tags", "")
        for t in raw_tags.split("|"):
            t = t.strip()
            if t:
                tag_counts[t] = tag_counts.get(t, 0) + 1

    win_rates = sorted(
        [
            {"method": m, "win_rate": round(v[0] / v[1], 4), "wins": v[0], "appearances": v[1]}
            for m, v in wins.items()
            if v[1] > 0
        ],
        key=lambda x: x["win_rate"],
        reverse=True,
    )

    stoi_lookup: dict[tuple[str, str, int], float] = {}
    for mrow in metrics_rows:
        s_val = to_float(mrow.get("stoi"))
        snr_i = to_int(mrow.get("snr"))
        if s_val is not None and snr_i is not None:
            stoi_lookup[(mrow["method"], mrow["clip"], snr_i)] = s_val

    agree = 0
    compared = 0
    for r in rows:
        pref = r.get("preference")
        if pref not in ("A", "B"):
            continue
        snr_i = to_int(r.get("snr"))
        if snr_i is None:
            continue
        sa = stoi_lookup.get((r.get("method_A", ""), r.get("clip", ""), snr_i))
        sb = stoi_lookup.get((r.get("method_B", ""), r.get("clip", ""), snr_i))
        if sa is not None and sb is not None and sa != sb:
            compared += 1
            if (sa > sb) == (pref == "A"):
                agree += 1

    return {
        "total_responses": len(rows),
        "unique_raters": len(raters),
        "win_rates": win_rates,
        "artifact_counts": [{"tag": k, "count": v} for k, v in sorted(tag_counts.items(), key=lambda x: -x[1])],
        "stoi_agreement": {
            "agree": agree,
            "total": compared,
            "rate": round(agree / compared, 4) if compared > 0 else None,
        },
        "recent": rows[-10:][::-1],
    }


def make_handler(config_path: str):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, format: str, *args: Any) -> None:
            return

        def _cors(self) -> None:
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")

        def _json(self, code: int, payload: Any) -> None:
            body = json.dumps(payload).encode("utf-8")
            self.send_response(code)
            self._cors()
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def do_OPTIONS(self) -> None:
            self.send_response(204)
            self._cors()
            self.end_headers()

        def do_GET(self) -> None:
            cfg = load_cfg(config_path)
            paths = resolve_paths(cfg)
            parsed = urlparse(self.path)
            qs = parse_qs(parsed.query)

            if parsed.path == "/api/health":
                self._json(200, {"status": "ok"})
                return

            if parsed.path == "/api/overview":
                self._json(200, build_overview(cfg, paths))
                return

            if parsed.path == "/api/results":
                self._json(200, build_results(cfg, paths))
                return

            if parsed.path == "/api/clips":
                self._json(200, build_clips(cfg, paths))
                return

            if parsed.path == "/api/clip-detail":
                clip_id = qs.get("clip", [""])[0]
                snr_val = to_int(qs.get("snr", [""])[0])
                if not clip_id or snr_val is None:
                    self._json(400, {"error": "Missing clip or snr parameter"})
                    return
                detail = build_clip_detail(cfg, paths, clip_id, snr_val)
                if detail is None:
                    self._json(404, {"error": "Clip/SNR not found in manifest"})
                    return
                self._json(200, detail)
                return

            if parsed.path == "/api/audio":
                method = qs.get("method", [""])[0]
                clip_id = qs.get("clip", [""])[0]
                snr_val = to_int(qs.get("snr", [""])[0])
                if not method or not clip_id or snr_val is None:
                    self._json(400, {"error": "Missing method, clip, or snr"})
                    return
                manifest = read_csv_rows(paths["manifest"])
                row = next((r for r in manifest if r["clip"] == clip_id and to_int(r["snr"]) == snr_val), None)
                if row is None:
                    self._json(404, {"error": "Manifest entry not found"})
                    return
                audio_file = audio_path_for(paths, method, row)
                if not audio_file.exists():
                    self._json(404, {"error": f"Audio file missing for method {method}"})
                    return
                data = audio_file.read_bytes()
                ctype = mimetypes.guess_type(str(audio_file))[0] or "audio/wav"
                range_hdr = self.headers.get("Range")
                if range_hdr and range_hdr.startswith("bytes="):
                    start_s, _, end_s = range_hdr[6:].partition("-")
                    start = int(start_s) if start_s else 0
                    end = int(end_s) if end_s else len(data) - 1
                    end = min(end, len(data) - 1)
                    if start > end or start >= len(data):
                        self.send_response(416)
                        self._cors()
                        self.end_headers()
                        return
                    chunk = data[start: end + 1]
                    self.send_response(206)
                    self._cors()
                    self.send_header("Content-Type", ctype)
                    self.send_header("Accept-Ranges", "bytes")
                    self.send_header("Content-Range", f"bytes {start}-{end}/{len(data)}")
                    self.send_header("Content-Length", str(len(chunk)))
                    self.end_headers()
                    self.wfile.write(chunk)
                    return

                self.send_response(200)
                self._cors()
                self.send_header("Content-Type", ctype)
                self.send_header("Accept-Ranges", "bytes")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
                return

            if parsed.path == "/api/listening":
                self._json(200, build_listening_summary(paths))
                return

            if parsed.path == "/api/findings":
                md_text = paths["findings_md"].read_text(encoding="utf-8") if paths["findings_md"].exists() else ""
                overview = build_overview(cfg, paths)
                self._json(200, {
                    "markdown": md_text,
                    "exists": paths["findings_md"].exists(),
                    "methods": overview["methods"],
                    "pesq_available": overview["pesq_available"],
                    "asr_clips_evaluated": overview["counts"]["asr_clips_evaluated"],
                    "total_clips": overview["counts"]["clean_clips"],
                })
                return

            if parsed.path == "/api/download":
                fn = qs.get("file", [""])[0]
                allowed = {
                    "metrics.csv": paths["metrics_csv"],
                    "summary.csv": paths["summary_csv"],
                    "stats.csv": paths["stats_csv"],
                    "asr.csv": paths["asr_csv"],
                    "summary_by_category.csv": paths["summary_by_category_csv"],
                    "findings.md": paths["findings_md"],
                    "listening_test.csv": paths["listening_csv"],
                }
                target = allowed.get(fn)
                if not target or not target.exists():
                    self._json(404, {"error": "File not found"})
                    return
                content = target.read_bytes()
                self.send_response(200)
                self._cors()
                self.send_header("Content-Type", "application/octet-stream")
                self.send_header("Content-Disposition", f'attachment; filename="{fn}"')
                self.send_header("Content-Length", str(len(content)))
                self.end_headers()
                self.wfile.write(content)
                return

            self._json(404, {"error": "Not found"})

        def do_POST(self) -> None:
            cfg = load_cfg(config_path)
            paths = resolve_paths(cfg)
            parsed = urlparse(self.path)

            if parsed.path != "/api/listening":
                self._json(404, {"error": "Not found"})
                return

            try:
                length = int(self.headers.get("Content-Length", "0"))
                payload = json.loads(self.rfile.read(length).decode("utf-8"))
            except Exception:
                self._json(400, {"error": "Invalid JSON body"})
                return

            required = ["rater", "clip", "snr", "method_A", "method_B", "less_noise", "more_natural", "artifacts_A", "artifacts_B", "preference"]
            for field in required:
                val = payload.get(field)
                if val is None or str(val).strip() == "":
                    self._json(400, {"error": f"Missing required field: {field}"})
                    return

            if payload["method_A"] == payload["method_B"]:
                self._json(400, {"error": "method_A and method_B must be different"})
                return

            snr_val = to_int(payload["snr"])
            manifest = read_csv_rows(paths["manifest"])
            row = next((r for r in manifest if r["clip"] == payload["clip"] and to_int(r["snr"]) == snr_val), None)
            if row is None:
                self._json(400, {"error": "Clip/SNR pair not found in manifest"})
                return

            for m_key in ("method_A", "method_B"):
                if not audio_path_for(paths, payload[m_key], row).exists():
                    self._json(400, {"error": f"Audio file missing for {payload[m_key]}"})
                    return

            paths["results"].mkdir(parents=True, exist_ok=True)
            write_header = not paths["listening_csv"].exists()
            tags = payload.get("artifact_tags", [])
            if isinstance(tags, list):
                tags_str = "|".join(str(t) for t in tags if str(t).strip())
            else:
                tags_str = str(tags)

            rec = {
                "timestamp": dt.datetime.now().isoformat(timespec="seconds"),
                "rater": str(payload["rater"]).strip(),
                "clip": payload["clip"],
                "snr": snr_val,
                "method_A": payload["method_A"],
                "method_B": payload["method_B"],
                "less_noise": payload["less_noise"],
                "more_natural": payload["more_natural"],
                "artifacts_A": payload["artifacts_A"],
                "artifacts_B": payload["artifacts_B"],
                "artifact_tags": tags_str,
                "preference": payload["preference"],
            }
            fieldnames = list(rec.keys())
            with open(paths["listening_csv"], "a", encoding="utf-8", newline="") as f:
                writer = csv.DictWriter(f, fieldnames=fieldnames)
                if write_header:
                    writer.writeheader()
                writer.writerow(rec)

            self._json(201, {"saved": rec, "summary": build_listening_summary(paths)})

    return Handler


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8000)
    ap.add_argument("--host", default="127.0.0.1")
    ap.add_argument("--config", default=os.environ.get("NS_CONFIG", "config.yaml"))
    args = ap.parse_args()
    server = ThreadingHTTPServer((args.host, args.port), make_handler(args.config))
    print(f"Noise Shootout API listening on http://{args.host}:{args.port} (config={args.config})", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
