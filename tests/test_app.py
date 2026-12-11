"""Loads every Streamlit page headlessly against the demo results (skipped if demo results are absent)."""
import os
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]


@pytest.mark.skipif(not (ROOT / "results_demo" / "summary.csv").exists(), reason="run the demo pipeline first")
def test_all_pages_render(monkeypatch):
    from streamlit.testing.v1 import AppTest
    monkeypatch.setenv("NS_CONFIG", "config.demo.yaml")
    at = AppTest.from_file(str(ROOT / "app" / "streamlit_app.py"), default_timeout=60).run()
    assert not at.exception
    for page in ["Overview", "Results Explorer", "Listen & Compare", "Blind Listening Test", "Findings"]:
        at.sidebar.radio[0].set_value(page).run()
        assert not at.exception, (page, at.exception)
