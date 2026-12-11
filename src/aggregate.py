"""Step 6: aggregate results -> summary.csv (mean + 95% bootstrap CI), stats.csv (paired tests), charts."""
from __future__ import annotations

import argparse
import itertools

import matplotlib
matplotlib.use("Agg")
import librosa  # noqa: E402
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402
from scipy.stats import wilcoxon  # noqa: E402

from .utils import Paths, get_logger, load_audio, load_config  # noqa: E402

log = get_logger("aggregate")
METRICS = ["stoi", "sisdr", "pesq", "wer", "cer"]


def boot_ci(x, n: int = 2000, seed: int = 0):
    x = np.asarray(x, float)
    x = x[~np.isnan(x)]
    if len(x) == 0:
        return np.nan, np.nan, np.nan
    if len(x) < 2:
        return float(x[0]), np.nan, np.nan
    rng = np.random.default_rng(seed)
    means = rng.choice(x, (n, len(x))).mean(axis=1)
    return float(x.mean()), float(np.percentile(means, 2.5)), float(np.percentile(means, 97.5))


def load_full(paths: Paths) -> tuple[pd.DataFrame, pd.DataFrame | None]:
    m = pd.read_csv(paths.metrics_csv)
    asr = None
    if paths.asr_csv.exists():
        asr = pd.read_csv(paths.asr_csv)
        a = asr[asr["method"] != "clean"][["method", "clip", "snr", "wer", "cer"]]
        m = m.merge(a, on=["method", "clip", "snr"], how="left")
    else:
        m["wer"], m["cer"] = np.nan, np.nan
    return m, asr


def summarize(full: pd.DataFrame, n_boot: int, seed: int) -> pd.DataFrame:
    recs = []
    for (method, snr), g in full.groupby(["method", "snr"]):
        rec = dict(method=method, snr=snr, n=len(g))
        for met in METRICS:
            mu, lo, hi = boot_ci(g[met].values, n_boot, seed)
            rec.update({met: mu, met + "_lo": lo, met + "_hi": hi})
        recs.append(rec)
    return pd.DataFrame(recs)


def pairwise(full: pd.DataFrame, n_boot: int, seed: int) -> pd.DataFrame:
    """Paired per-clip WER differences (a - b) with bootstrap CI and Wilcoxon signed-rank p."""
    if full["wer"].isna().all():
        return pd.DataFrame()
    piv = full.pivot_table(index=["clip", "snr"], columns="method", values="wer")
    others = [m for m in piv.columns if m != "noisy"]
    pairs = ([(m, "noisy") for m in others if "noisy" in piv.columns]
             + list(itertools.combinations(others, 2)))
    recs = []
    for snr in sorted(full["snr"].unique()):
        sub = piv.xs(snr, level="snr")
        for a, b in pairs:
            d = (sub[a] - sub[b]).dropna()
            if len(d) < 2:
                continue
            mu, lo, hi = boot_ci(d.values, n_boot, seed)
            try:
                p = float(wilcoxon(d.values).pvalue) if (d.values != 0).any() and len(d) >= 5 else np.nan
            except ValueError:
                p = np.nan
            recs.append(dict(snr=snr, method_a=a, method_b=b, n=len(d), mean_diff=mu, lo=lo, hi=hi, p_wilcoxon=p))
    return pd.DataFrame(recs)


# ----------------------------------------------------------------------------- charts
def _order(methods):
    return (["noisy"] if "noisy" in methods else []) + sorted(m for m in methods if m != "noisy")


def charts(paths: Paths, cfg: dict, full: pd.DataFrame, summ: pd.DataFrame, asr: pd.DataFrame | None):
    paths.charts.mkdir(parents=True, exist_ok=True)
    methods = _order(summ["method"].unique())
    snrs = sorted(summ["snr"].unique())
    has_wer = not summ["wer"].isna().all()

    if has_wer:
        fig, ax = plt.subplots(figsize=(7, 4.5))
        for m in methods:
            s = summ[summ["method"] == m].sort_values("snr")
            ax.errorbar(s["snr"], s["wer"] * 100, yerr=[(s["wer"] - s["wer_lo"]) * 100, (s["wer_hi"] - s["wer"]) * 100],
                        marker="o", capsize=3, label=m)
        if asr is not None and (asr["method"] == "clean").any():
            ax.axhline(asr[asr["method"] == "clean"]["wer"].mean() * 100, ls="--", c="k", label="clean (reference)")
        ax.set_xlabel("SNR (dB)"); ax.set_ylabel("Mean WER (%)"); ax.set_xticks(snrs)
        ax.set_title("Whisper WER vs SNR (95% bootstrap CI)"); ax.legend(); ax.grid(alpha=.3)
        fig.tight_layout(); fig.savefig(paths.charts / "wer_vs_snr.png", dpi=150); plt.close(fig)

        # delta WER heatmap (denoised - noisy)
        d = summ.pivot(index="method", columns="snr", values="wer")
        if "noisy" in d.index:
            delta = (d.sub(d.loc["noisy"], axis=1) * 100).drop(index="noisy")
            if len(delta):
                fig, ax = plt.subplots(figsize=(1.6 + 1.1 * len(snrs), 1.4 + .6 * len(delta)))
                v = np.nanmax(np.abs(delta.values)) or 1
                im = ax.imshow(delta.values, cmap="RdYlGn_r", vmin=-v, vmax=v, aspect="auto")
                ax.set_xticks(range(len(snrs))); ax.set_xticklabels([f"{s} dB" for s in delta.columns])
                ax.set_yticks(range(len(delta))); ax.set_yticklabels(delta.index)
                for i in range(delta.shape[0]):
                    for j in range(delta.shape[1]):
                        ax.text(j, i, f"{delta.values[i, j]:+.1f}", ha="center", va="center", fontsize=9)
                ax.set_title("Change in WER vs noisy (pts; red = worse)")
                fig.colorbar(im, ax=ax); fig.tight_layout()
                fig.savefig(paths.charts / "delta_wer_heatmap.png", dpi=150); plt.close(fig)

    for met, label, fn in (("stoi", "STOI (higher = more intelligible)", "stoi_bars.png"),
                           ("sisdr", "SI-SDR (dB, higher = better)", "sisdr_bars.png")):
        fig, ax = plt.subplots(figsize=(7, 4.5))
        w = 0.8 / len(methods)
        for i, m in enumerate(methods):
            s = summ[summ["method"] == m].set_index("snr").reindex(snrs)
            ax.bar(np.arange(len(snrs)) + i * w, s[met], w, label=m,
                   yerr=[(s[met] - s[met + "_lo"]).fillna(0), (s[met + "_hi"] - s[met]).fillna(0)], capsize=2)
        ax.set_xticks(np.arange(len(snrs)) + w * (len(methods) - 1) / 2); ax.set_xticklabels([f"{s} dB" for s in snrs])
        ax.set_ylabel(label); ax.set_title(label.split(" (")[0] + " by SNR"); ax.legend(); ax.grid(axis="y", alpha=.3)
        fig.tight_layout(); fig.savefig(paths.charts / fn, dpi=150); plt.close(fig)

    # spectrogram before/after for one clip at the lowest SNR
    try:
        man = pd.read_csv(paths.manifest)
        r = man[man["snr"] == min(snrs)].iloc[0].to_dict()
        panels = [("clean", paths.audio_path("clean", r))] + [(m, paths.audio_path(m, r)) for m in methods]
        panels = [(n, p) for n, p in panels if p.exists()]
        fig, axes = plt.subplots(1, len(panels), figsize=(3.2 * len(panels), 3.2), sharey=True)
        axes = np.atleast_1d(axes)
        for ax, (n, p) in zip(axes, panels):
            y = load_audio(p, cfg["sample_rate"])
            S = librosa.amplitude_to_db(np.abs(librosa.stft(y, n_fft=512, hop_length=128)), ref=np.max)
            ax.imshow(S, origin="lower", aspect="auto", cmap="magma", vmin=-80, vmax=0)
            ax.set_title(n, fontsize=9); ax.set_xticks([]); ax.set_yticks([])
        fig.suptitle(f"Spectrograms - clip {r['clip']} @ {min(snrs)} dB SNR", fontsize=10)
        fig.tight_layout(); fig.savefig(paths.charts / "spectrograms.png", dpi=150); plt.close(fig)
    except Exception as e:  # pragma: no cover
        log.warning("spectrogram chart skipped: %r", e)


def main(cfg: dict) -> None:
    paths = Paths(cfg)
    full, asr = load_full(paths)
    n_boot, seed = cfg.get("bootstrap_samples", 2000), cfg["seed"]
    summ = summarize(full, n_boot, seed)
    summ.to_csv(paths.summary_csv, index=False)
    stats = pairwise(full, n_boot, seed)
    stats.to_csv(paths.stats_csv, index=False)
    group_col = "noise_group" if "noise_group" in full.columns and not full["noise_group"].isna().all() else "noise_category"
    cat = (
        full.groupby(["method", group_col])
        .agg(n=("clip", "count"), n_clips=("clip", "nunique"), stoi=("stoi", "mean"), sisdr=("sisdr", "mean"), wer=("wer", "mean"))
        .reset_index()
        .rename(columns={group_col: "noise_category"})
    )
    cat.to_csv(paths.results / "summary_by_category.csv", index=False)
    charts(paths, cfg, full, summ, asr)
    log.info("Wrote summary.csv, stats.csv, summary_by_category.csv and charts in %s", paths.charts)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--config", default="config.yaml")
    main(load_config(ap.parse_args().config))
