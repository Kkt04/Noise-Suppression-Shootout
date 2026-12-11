"""End-to-end smoke test on synthetic data in a temp dir (ASR skipped: needs model download)."""
import pandas as pd

from src import aggregate, make_demo_data, metrics, mix_noise, prepare_data, report, run_denoisers
from src.utils import load_config


def test_pipeline_runs_end_to_end(tmp_path, monkeypatch):
    cfg = load_config("config.demo.yaml")
    cfg["n_clips"], cfg["snrs_db"] = 6, [0, 10]
    cfg["methods"] = ["noisy", "spectral_subtraction"]
    cfg["bootstrap_samples"] = 100
    cfg["paths"] = {"data": str(tmp_path / "d"), "outputs": str(tmp_path / "o"), "results": str(tmp_path / "r")}
    make_demo_data.main(cfg)
    assert len(prepare_data.main(cfg)) == 6
    assert len(mix_noise.main(cfg)) == 12
    assert run_denoisers.main(cfg) == ["spectral_subtraction"]
    m = metrics.main(cfg)
    assert set(m["method"]) == {"noisy", "spectral_subtraction"} and len(m) == 24
    aggregate.main(cfg)
    text = report.main(cfg)
    assert "ASR was not run" in text
    assert (tmp_path / "r" / "charts" / "stoi_bars.png").exists()
    assert not pd.read_csv(tmp_path / "r" / "summary.csv").empty
