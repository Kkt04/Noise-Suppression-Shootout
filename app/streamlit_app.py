"""Noise Suppression Shootout - Streamlit app.   Run:  streamlit run app/streamlit_app.py
Use another config:  NS_CONFIG=config.demo.yaml streamlit run app/streamlit_app.py
"""
from __future__ import annotations

import datetime as dt
import difflib
import os
import random
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import matplotlib  # noqa: E402
matplotlib.use("Agg")
import librosa  # noqa: E402
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402
import streamlit as st  # noqa: E402

from src.utils import Paths, load_audio, load_config, normalize_text  # noqa: E402

st.set_page_config(page_title="Noise Suppression Shootout", layout="wide")
CFG = load_config(os.environ.get("NS_CONFIG", "config.yaml"))
P = Paths(CFG)
SR = CFG["sample_rate"]


@st.cache_data
def read_csv(path: str, mtime: float):
    return pd.read_csv(path)


def csv(path: Path):
    return read_csv(str(path), path.stat().st_mtime) if path.exists() else None


def methods_available(manifest: pd.DataFrame) -> list[str]:
    out = []
    for m in ["noisy"] + [x for x in CFG["methods"] if x not in ("noisy", "clean")]:
        r = manifest.iloc[0].to_dict()
        if P.audio_path(m, r).exists():
            out.append(m)
    return out


def audio_bytes(p: Path) -> bytes:
    return Path(p).read_bytes()


def spec_fig(y: np.ndarray, title: str):
    fig, ax = plt.subplots(figsize=(4, 2.2))
    S = librosa.amplitude_to_db(np.abs(librosa.stft(y, n_fft=512, hop_length=128)), ref=np.max)
    ax.imshow(S, origin="lower", aspect="auto", cmap="magma", vmin=-80, vmax=0)
    ax.set_title(title, fontsize=9); ax.set_xticks([]); ax.set_yticks([])
    fig.tight_layout()
    return fig


def wave_fig(y: np.ndarray):
    fig, ax = plt.subplots(figsize=(4, 1.2))
    ax.plot(y, lw=.4); ax.set_ylim(-1, 1); ax.axis("off"); fig.tight_layout()
    return fig


def word_diff(ref: str, hyp: str) -> str:
    r, h = normalize_text(ref).split(), normalize_text(hyp).split()
    out = []
    for op, a0, a1, b0, b1 in difflib.SequenceMatcher(None, r, h).get_opcodes():
        if op == "equal":
            out.append(" ".join(r[a0:a1]))
        else:
            if a1 > a0:
                out.append(f"<span style='color:#c0392b;text-decoration:line-through'>{' '.join(r[a0:a1])}</span>")
            if b1 > b0:
                out.append(f"<span style='color:#1e8449;font-weight:600'>{' '.join(h[b0:b1])}</span>")
    return " ".join(out)


manifest = csv(P.manifest)
page = st.sidebar.radio("Page", ["Overview", "Results Explorer", "Listen & Compare", "Blind Listening Test", "Findings"])
st.sidebar.caption(f"config: {os.environ.get('NS_CONFIG', 'config.yaml')}")

if manifest is None and page != "Overview":
    st.warning("No data yet. Run the pipeline first: `python -m src.run_all` (see README).")
    st.stop()

# ----------------------------------------------------------------------------- 1. Overview
if page == "Overview":
    st.title("Noise Suppression Shootout")
    st.markdown("**Question:** which speech denoiser works best at which noise level - and does denoising always help ASR? "
                "Hypothesis to *test* (not assume): denoisers can improve perceived quality yet **increase Whisper WER** "
                "because of artifacts. All conclusions on the Findings page are computed from real runs.")
    st.caption("Evaluation study with open-source baselines; no models were trained.")
    c1, c2, c3 = st.columns(3)
    c1.metric("Clean clips", int(manifest["clip"].nunique()) if manifest is not None else 0)
    c2.metric("SNRs (dB)", ", ".join(map(str, CFG["snrs_db"])))
    c3.metric("ASR model", f"whisper-{CFG['whisper_model']}")
    if manifest is not None:
        have = methods_available(manifest)
        st.write("**Methods with audio available:**", ", ".join(have) or "none")
        miss = [m for m in CFG["methods"] if m not in have and m != "clean"]
        if miss:
            st.warning("Configured but unavailable (dependency missing or not run yet): " + ", ".join(miss))
        st.write("**Noise categories used:**", ", ".join(sorted(manifest["noise_category"].unique())))
    st.write("Results files present:", {n: p.exists() for n, p in
                                       [("metrics", P.metrics_csv), ("asr", P.asr_csv), ("summary", P.summary_csv),
                                        ("findings", P.findings_md)]})

# ----------------------------------------------------------------------------- 2. Results Explorer
elif page == "Results Explorer":
    st.title("Results Explorer")
    summ, full = csv(P.summary_csv), csv(P.metrics_csv)
    if summ is None or full is None:
        st.warning("Run the aggregate step first."); st.stop()
    asr = csv(P.asr_csv)
    if asr is not None:
        a = asr[asr["method"] != "clean"][["method", "clip", "snr", "wer", "cer"]]
        full = full.merge(a, on=["method", "clip", "snr"], how="left")
    sel_m = st.sidebar.multiselect("Methods", sorted(full["method"].unique()), default=sorted(full["method"].unique()))
    sel_s = st.sidebar.multiselect("SNR (dB)", sorted(full["snr"].unique()), default=sorted(full["snr"].unique()))
    sel_c = st.sidebar.multiselect("Noise category", sorted(full["noise_category"].unique()),
                                   default=sorted(full["noise_category"].unique()))
    f = full[full["method"].isin(sel_m) & full["snr"].isin(sel_s) & full["noise_category"].isin(sel_c)]
    st.subheader("Mean metrics (filtered)")
    cols = [c for c in ["stoi", "sisdr", "pesq", "wer", "cer"] if c in f and not f[c].isna().all()]
    st.dataframe(f.groupby(["method", "snr"])[cols].mean().round(3))
    if "wer" in f and not f["wer"].isna().all():
        st.subheader("WER vs SNR (95% bootstrap CI, from summary.csv)")
        s = summ[summ["method"].isin(sel_m) & summ["snr"].isin(sel_s)]
        fig, ax = plt.subplots(figsize=(7, 4))
        for m, g in s.groupby("method"):
            g = g.sort_values("snr")
            ax.errorbar(g["snr"], g["wer"] * 100, yerr=[(g["wer"] - g["wer_lo"]) * 100, (g["wer_hi"] - g["wer"]) * 100],
                        marker="o", capsize=3, label=m)
        ax.set_xlabel("SNR (dB)"); ax.set_ylabel("WER (%)"); ax.legend(); ax.grid(alpha=.3)
        st.pyplot(fig)
        hm = P.charts / "delta_wer_heatmap.png"
        if hm.exists():
            st.subheader("Change in WER vs noisy"); st.image(str(hm))
    else:
        st.info("No WER yet - run `python -m src.asr_eval`, then `python -m src.aggregate`.")
    st.subheader("Metric by noise category (mean over SNRs)")
    cat = csv(P.results / "summary_by_category.csv")
    if cat is not None:
        st.dataframe(cat.round(3))
    st.download_button("Download metrics.csv", P.metrics_csv.read_bytes(), "metrics.csv")

# ----------------------------------------------------------------------------- 3. Listen & Compare
elif page == "Listen & Compare":
    st.title("Listen & Compare")
    clip = st.selectbox("Clip", sorted(manifest["clip"].unique()))
    snr = st.selectbox("SNR (dB)", sorted(manifest["snr"].unique()))
    row = manifest[(manifest["clip"] == clip) & (manifest["snr"] == snr)].iloc[0].to_dict()
    st.caption(f"Noise: {row['noise_category']} ({row['noise_file']})")
    metrics_df, asr = csv(P.metrics_csv), csv(P.asr_csv)
    methods = ["clean"] + methods_available(manifest)
    cols = st.columns(len(methods))
    for col, m in zip(cols, methods):
        p = P.audio_path(m, row)
        with col:
            st.markdown(f"**{m}**")
            if not p.exists():
                st.write("n/a"); continue
            st.audio(audio_bytes(p), format="audio/wav" if p.suffix == ".wav" else "audio/flac")
            y = load_audio(p, SR)
            st.pyplot(wave_fig(y)); st.pyplot(spec_fig(y, m))
            if metrics_df is not None and m != "clean":
                r = metrics_df[(metrics_df["method"] == m) & (metrics_df["clip"] == clip) & (metrics_df["snr"] == snr)]
                if len(r):
                    st.write(f"STOI {r['stoi'].iloc[0]:.3f} | SI-SDR {r['sisdr'].iloc[0]:.1f} dB")
            if asr is not None:
                q = asr[(asr["method"] == m) & (asr["clip"] == clip) & ((asr["snr"] == snr) | asr["snr"].isna())]
                if len(q):
                    st.write(f"WER {q['wer'].iloc[0] * 100:.1f}%")
                    st.markdown(word_diff(q["reference"].iloc[0], str(q["hypothesis"].iloc[0])), unsafe_allow_html=True)
    if asr is None:
        st.info("Transcripts/WER appear here after the ASR stage.")

# ----------------------------------------------------------------------------- 4. Blind Listening Test
elif page == "Blind Listening Test":
    st.title("Blind Listening Test")
    tab_test, tab_res = st.tabs(["Take the test", "Results"])
    avail = methods_available(manifest)
    ARTS = ["musical noise", "thin voice", "word cut", "robotic", "other"]
    with tab_test:
        if len(avail) < 2:
            st.warning("Need at least two methods with audio."); st.stop()
        rater = st.text_input("Rater name").strip()
        n_pairs = st.number_input("Number of pairs", 3, 30, 10)
        if rater:
            key = f"pairs_{rater}_{n_pairs}"
            if key not in st.session_state:
                rng = random.Random(f"{rater}-{n_pairs}")
                pairs = []
                for _ in range(int(n_pairs)):
                    r = manifest.iloc[rng.randrange(len(manifest))].to_dict()
                    a, b = rng.sample(avail, 2)
                    pairs.append(dict(clip=r["clip"], snr=int(r["snr"]), A=a, B=b))
                st.session_state[key] = pairs
                st.session_state[key + "_i"] = 0
            pairs, i = st.session_state[key], st.session_state[key + "_i"]
            if i >= len(pairs):
                st.success("All done - thank you!")
            else:
                pr = pairs[i]
                row = manifest[(manifest["clip"] == pr["clip"]) & (manifest["snr"] == pr["snr"])].iloc[0].to_dict()
                st.progress(i / len(pairs), text=f"Pair {i + 1} of {len(pairs)}")
                ca, cb = st.columns(2)
                for col, lab in ((ca, "A"), (cb, "B")):
                    with col:
                        st.markdown(f"### Sample {lab}")
                        st.audio(audio_bytes(P.audio_path(pr[lab], row)), format="audio/wav")
                with st.form(f"f{key}{i}"):
                    less = st.radio("Which has less noise?", ["A", "B", "tie"], horizontal=True)
                    nat = st.radio("Which sounds more natural?", ["A", "B", "tie"], horizontal=True)
                    art_a = st.radio("Artifacts in A?", ["no", "yes"], horizontal=True)
                    art_b = st.radio("Artifacts in B?", ["no", "yes"], horizontal=True)
                    tags = st.multiselect("Artifact type(s), if any", ARTS)
                    pref = st.radio("Overall preference", ["A", "B", "tie"], horizontal=True)
                    if st.form_submit_button("Submit & next"):
                        rec = dict(timestamp=dt.datetime.now().isoformat(timespec="seconds"), rater=rater,
                                   clip=pr["clip"], snr=pr["snr"], method_A=pr["A"], method_B=pr["B"],
                                   less_noise=less, more_natural=nat, artifacts_A=art_a, artifacts_B=art_b,
                                   artifact_tags="|".join(tags), preference=pref)
                        P.results.mkdir(parents=True, exist_ok=True)
                        pd.DataFrame([rec]).to_csv(P.listening_csv, mode="a", header=not P.listening_csv.exists(), index=False)
                        st.session_state[key + "_i"] = i + 1
                        st.rerun()
        else:
            st.info("Enter a name to start. Method names are hidden; A/B order is randomised.")
    with tab_res:
        lt = pd.read_csv(P.listening_csv) if P.listening_csv.exists() else None
        if lt is None or lt.empty:
            st.info("No responses yet.")
        else:
            st.write(f"{len(lt)} responses from {lt['rater'].nunique()} rater(s)")
            wins = {}
            for r in lt.itertuples():
                for lab, m in (("A", r.method_A), ("B", r.method_B)):
                    w = wins.setdefault(m, [0.0, 0])
                    w[1] += 1
                    w[0] += 1.0 if r.preference == lab else (0.5 if r.preference == "tie" else 0.0)
            wr = pd.DataFrame([dict(method=m, win_rate=v[0] / v[1], appearances=v[1]) for m, v in wins.items()])
            st.subheader("Win-rate per method (tie = 0.5)")
            st.dataframe(wr.sort_values("win_rate", ascending=False).round(3))
            tags = lt["artifact_tags"].fillna("").astype(str).str.split("|").explode()
            tags = tags[tags != ""]
            if len(tags):
                st.subheader("Artifact tag counts"); st.bar_chart(tags.value_counts())
            mdf = csv(P.metrics_csv)
            if mdf is not None:
                agree, n = 0, 0
                for r in lt[lt["preference"] != "tie"].itertuples():
                    get = lambda m: mdf[(mdf["method"] == m) & (mdf["clip"] == r.clip) & (mdf["snr"] == r.snr)]["stoi"]
                    ga, gb = get(r.method_A), get(r.method_B)
                    if len(ga) and len(gb) and ga.iloc[0] != gb.iloc[0]:
                        n += 1
                        agree += (ga.iloc[0] > gb.iloc[0]) == (r.preference == "A")
                if n:
                    st.subheader("Human vs objective metric")
                    st.write(f"Human preference agreed with higher STOI in **{agree}/{n}** ({agree / n:.0%}) non-tie comparisons.")
            st.download_button("Download listening_test.csv", P.listening_csv.read_bytes(), "listening_test.csv")

# ----------------------------------------------------------------------------- 5. Findings
else:
    st.title("Findings")
    if P.findings_md.exists():
        text = P.findings_md.read_text(encoding="utf-8")
        st.markdown(text.split("## Charts")[0])
        for n in ("wer_vs_snr", "delta_wer_heatmap", "stoi_bars", "sisdr_bars", "spectrograms"):
            p = P.charts / f"{n}.png"
            if p.exists():
                st.image(str(p), caption=n)
        if "## Limitations" in text:
            st.markdown("## Limitations" + text.split("## Limitations")[1])
        st.download_button("Download findings.md", text, "findings.md")
        if P.summary_csv.exists():
            st.download_button("Download summary.csv", P.summary_csv.read_bytes(), "summary.csv")
    else:
        st.warning("Run `python -m src.report` first.")
