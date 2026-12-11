"""Step 6b: error analysis from real CSVs (worst cases, category deltas, error types, artifact catalogue, Spearman)."""
from __future__ import annotations

import argparse
from collections import Counter
from pathlib import Path

import jiwer
import librosa
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402
from scipy.stats import spearmanr  # noqa: E402

from .utils import Paths, get_logger, load_audio, load_config, normalize_text, save_audio  # noqa: E402

log = get_logger("analysis")


def build_paired_df(paths: Paths) -> pd.DataFrame:
    """Merge metrics.csv and asr.csv and attach noisy baseline WER/STOI/transcript per (clip, snr)."""
    if not paths.metrics_csv.exists() or not paths.asr_csv.exists():
        return pd.DataFrame()
    m = pd.read_csv(paths.metrics_csv)
    asr = pd.read_csv(paths.asr_csv)
    asr_nc = asr[asr["method"] != "clean"][["method", "clip", "snr", "reference", "hypothesis", "wer", "cer"]].copy()
    df = m.merge(asr_nc, on=["method", "clip", "snr"], how="inner")

    noisy = df[df["method"] == "noisy"][["clip", "snr", "wer", "stoi", "sisdr", "hypothesis"]].rename(
        columns={
            "wer": "noisy_wer",
            "stoi": "noisy_stoi",
            "sisdr": "noisy_sisdr",
            "hypothesis": "noisy_transcript",
        }
    )
    den = df[df["method"] != "noisy"].merge(noisy, on=["clip", "snr"], how="inner")
    den["delta_wer"] = den["wer"] - den["noisy_wer"]
    den["delta_stoi"] = den["stoi"] - den["noisy_stoi"]
    den["delta_sisdr"] = den["sisdr"] - den["noisy_sisdr"]
    return den


def compute_worst_cases(paired: pd.DataFrame, top_n: int = 20) -> pd.DataFrame:
    if paired.empty:
        return pd.DataFrame()
    cols = [
        "clip", "method", "snr", "noise_category", "stoi", "sisdr", "pesq",
        "noisy_wer", "wer", "delta_wer", "delta_stoi", "reference", "noisy_transcript", "hypothesis",
    ]
    out = paired.sort_values(["delta_wer", "delta_stoi"], ascending=[False, False]).head(top_n).copy()
    out = out.rename(columns={"wer": "denoised_wer", "hypothesis": "denoised_transcript"})
    keep = [c if c != "wer" else "denoised_wer" for c in cols]
    keep = [c if c != "hypothesis" else "denoised_transcript" for c in keep]
    return out[keep].reset_index(drop=True)


def compute_by_category(paired: pd.DataFrame) -> pd.DataFrame:
    if paired.empty:
        return pd.DataFrame()
    return (
        paired.groupby(["method", "noise_category"])[["delta_wer", "delta_stoi", "delta_sisdr", "wer", "stoi", "sisdr"]]
        .agg(["mean", "count"])
        .reset_index()
    )


def compute_by_category_flat(paired: pd.DataFrame) -> pd.DataFrame:
    if paired.empty:
        return pd.DataFrame()
    group_col = "noise_group" if "noise_group" in paired.columns and not paired["noise_group"].isna().all() else "noise_category"
    g = (
        paired.groupby(["method", group_col])
        .agg(
            n=("delta_wer", "count"),
            n_clips=("clip", "nunique"),
            mean_delta_wer=("delta_wer", "mean"),
            mean_delta_stoi=("delta_stoi", "mean"),
            mean_wer=("wer", "mean"),
            mean_stoi=("stoi", "mean"),
        )
        .reset_index()
        .rename(columns={group_col: "noise_category"})
    )
    return g


def compute_error_types(asr: pd.DataFrame) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Return (error_types_per_method_snr, top_15_confused_words_per_method)."""
    if asr.empty or "method" not in asr.columns:
        return pd.DataFrame(), pd.DataFrame()
    sub_df = asr[asr["method"] != "clean"].copy()
    if sub_df.empty:
        return pd.DataFrame(), pd.DataFrame()

    rows = []
    confusions: dict[str, Counter] = {}
    for r in sub_df.itertuples():
        ref = normalize_text(str(r.reference))
        hyp = normalize_text(str(r.hypothesis))
        if not ref:
            continue
        out = jiwer.process_words(ref, hyp)
        rows.append(
            dict(
                method=r.method,
                snr=int(r.snr),
                substitutions=out.substitutions,
                deletions=out.deletions,
                insertions=out.insertions,
                hits=out.hits,
            )
        )
        c = confusions.setdefault(str(r.method), Counter())
        for chunk in out.alignments[0]:
            if chunk.type == "substitute":
                ref_slice = out.references[0][chunk.ref_start_idx:chunk.ref_end_idx]
                hyp_slice = out.hypotheses[0][chunk.hyp_start_idx:chunk.hyp_end_idx]
                for rw, hw in zip(ref_slice, hyp_slice):
                    c[(rw, hw)] += 1

    err_df = pd.DataFrame(rows)
    if not err_df.empty:
        err_df = (
            err_df.groupby(["method", "snr"])[["substitutions", "deletions", "insertions", "hits"]]
            .sum()
            .reset_index()
        )

    conf_rows = []
    for method, counter in sorted(confusions.items()):
        for (rw, hw), cnt in counter.most_common(15):
            conf_rows.append(dict(method=method, reference_word=rw, predicted_word=hw, count=cnt))
    return err_df, pd.DataFrame(conf_rows)


def _spearman_ci(x: np.ndarray, y: np.ndarray, n_boot: int = 1000, seed: int = 42) -> dict[str, float | int]:
    """Spearman rank correlation between delta_stoi and delta_wer with bootstrap 95% CI.

    Definitions per (clip, method, snr) unit:
      delta_stoi = stoi_denoised - stoi_noisy  (positive = intelligibility improved)
      delta_wer  = wer_denoised  - wer_noisy   (negative = ASR improved; positive = ASR got worse)
    Negative rho means: when STOI improves more, WER tends to improve (or worsen less).
    """
    n = len(x)
    if n < 3 or len(np.unique(x)) < 2 or len(np.unique(y)) < 2:
        return {"rho": float("nan"), "lo": float("nan"), "hi": float("nan"), "p_value": float("nan"), "n": int(n)}
    res = spearmanr(x, y)
    rng = np.random.default_rng(seed)
    boots = []
    for _ in range(n_boot):
        idx = rng.integers(0, n, n)
        bx, by = x[idx], y[idx]
        if len(np.unique(bx)) < 2 or len(np.unique(by)) < 2:
            continue
        r = spearmanr(bx, by).statistic
        if not np.isnan(r):
            boots.append(float(r))
    lo = float(np.percentile(boots, 2.5)) if boots else float("nan")
    hi = float(np.percentile(boots, 97.5)) if boots else float("nan")
    return {"rho": float(res.statistic), "lo": lo, "hi": hi, "p_value": float(res.pvalue), "n": int(n)}


def compute_spearman(paired: pd.DataFrame) -> dict[str, float | int]:
    if paired.empty:
        return {"rho": float("nan"), "lo": float("nan"), "hi": float("nan"), "p_value": float("nan"), "n": 0}
    sub = paired[["delta_stoi", "delta_wer"]].dropna()
    return _spearman_ci(sub["delta_stoi"].values, sub["delta_wer"].values)


def compute_spearman_by_method(paired: pd.DataFrame) -> list[dict]:
    if paired.empty:
        return []
    out = []
    for method, g in paired.groupby("method"):
        sub = g[["delta_stoi", "delta_wer"]].dropna()
        sp = _spearman_ci(sub["delta_stoi"].values, sub["delta_wer"].values)
        out.append({"method": str(method), **sp})
    return sorted(out, key=lambda r: r["method"])


def plot_by_category(by_cat: pd.DataFrame, out_path: Path) -> None:
    if by_cat.empty or by_cat["mean_delta_wer"].isna().all():
        return
    piv = by_cat.pivot(index="noise_category", columns="method", values="mean_delta_wer") * 100
    fig, ax = plt.subplots(figsize=(7.5, 4.2))
    piv.plot(kind="bar", ax=ax)
    ax.axhline(0, color="k", linewidth=0.8, linestyle="--")
    ax.set_ylabel("Mean Delta WER vs noisy (pts; negative = better)")
    ax.set_xlabel("Noise category")
    ax.set_title("Change in Whisper WER by Noise Category & Method")
    ax.grid(axis="y", alpha=0.3)
    plt.xticks(rotation=15, ha="right")
    fig.tight_layout()
    out_path.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(out_path, dpi=150)
    plt.close(fig)


def build_artifact_catalogue(paths: Paths, cfg: dict, worst: pd.DataFrame, top_k: int = 5) -> str:
    sr = cfg["sample_rate"]
    manifest = pd.read_csv(paths.manifest)
    samples_dir = paths.results / "samples"
    samples_dir.mkdir(parents=True, exist_ok=True)

    lines = [
        "# Artifact Catalogue — Top 5 Worst WER Regressions",
        "",
        "_Auto-generated by `src/analysis.py` from `results/worst_cases.csv`. "
        "Each factual summary is computed from the CSVs; hypotheses are explicitly labeled as hypotheses._",
        "",
    ]

    for rank, row in enumerate(worst.head(top_k).itertuples(), start=1):
        m_match = manifest[(manifest["clip"] == row.clip) & (manifest["snr"] == row.snr)]
        if m_match.empty:
            continue
        mrow = m_match.iloc[0].to_dict()

        panels = []
        for tag in ("clean", "noisy", row.method):
            src_p = paths.audio_path(tag, mrow)
            if src_p.exists():
                y = load_audio(src_p, sr)
                dst_wav = samples_dir / f"case{rank}_{row.clip}_snr{int(row.snr)}_{tag}.wav"
                save_audio(dst_wav, y, sr)
                panels.append((tag, y, dst_wav.name))

        spec_name = f"case{rank}_{row.clip}_snr{int(row.snr)}_{row.method}_spec.png"
        spec_path = samples_dir / spec_name
        if panels:
            fig, axes = plt.subplots(1, len(panels), figsize=(3.4 * len(panels), 2.8), sharey=True)
            axes = np.atleast_1d(axes)
            for ax, (tag, y, _) in zip(axes, panels):
                S = librosa.amplitude_to_db(np.abs(librosa.stft(y, n_fft=512, hop_length=128)), ref=np.max)
                ax.imshow(S, origin="lower", aspect="auto", cmap="magma", vmin=-80, vmax=0)
                ax.set_title(tag, fontsize=9)
                ax.set_xticks([])
                ax.set_yticks([])
            fig.suptitle(f"Case {rank}: {row.clip} @ {int(row.snr)} dB ({row.method})", fontsize=10)
            fig.tight_layout()
            fig.savefig(spec_path, dpi=130)
            plt.close(fig)

        d_stoi = f"{row.delta_stoi:+.3f}" if pd.notna(row.delta_stoi) else "n/a"
        d_wer = f"{row.delta_wer * 100:+.1f}"
        lines.extend(
            [
                f"## Case {rank}: `{row.clip}` @ {int(row.snr)} dB — `{row.method}`",
                "",
                f"- **Factual summary:** STOI changed by **{d_stoi}** while WER changed by **{d_wer} pts** "
                f"(noisy WER {row.noisy_wer * 100:.1f}% -> denoised WER {row.denoised_wer * 100:.1f}%; "
                f"hypothesis: denoising distortion or over-suppression may have altered phoneme cues).",
                f"- **Reference:** {row.reference}",
                f"- **Noisy Whisper:** {row.noisy_transcript}",
                f"- **Denoised Whisper:** {row.denoised_transcript}",
                f"- **Audio samples:** " + ", ".join(f"`samples/{fn}`" for _, _, fn in panels),
                f"- **Spectrogram:** `samples/{spec_name}`",
                "",
            ]
        )

    out_md = paths.results / "artifact_catalogue.md"
    text = "\n".join(lines)
    out_md.write_text(text, encoding="utf-8")
    return text


def main(cfg: dict) -> dict:
    paths = Paths(cfg)
    paired = build_paired_df(paths)
    asr = pd.read_csv(paths.asr_csv) if paths.asr_csv.exists() else pd.DataFrame()

    worst = compute_worst_cases(paired, top_n=20)
    worst.to_csv(paths.results / "worst_cases.csv", index=False)

    by_cat = compute_by_category_flat(paired)
    by_cat.to_csv(paths.results / "by_category.csv", index=False)
    plot_by_category(by_cat, paths.charts / "delta_wer_by_category.png")

    err_df, conf_df = compute_error_types(asr)
    err_df.to_csv(paths.results / "error_types.csv", index=False)
    conf_df.to_csv(paths.results / "confused_words.csv", index=False)

    if not worst.empty:
        build_artifact_catalogue(paths, cfg, worst, top_k=5)

    sp = compute_spearman(paired)
    log.info(
        "Wrote worst_cases.csv (%d), by_category.csv (%d), error_types.csv (%d), confused_words.csv (%d), "
        "artifact_catalogue.md; Spearman delta_stoi vs delta_wer: rho=%.3f (n=%d)",
        len(worst), len(by_cat), len(err_df), len(conf_df),
        sp["rho"] if not np.isnan(sp["rho"]) else 0.0, sp["n"],
    )
    return {"spearman": sp, "worst_count": len(worst)}


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--config", default="config.yaml")
    main(load_config(ap.parse_args().config))
