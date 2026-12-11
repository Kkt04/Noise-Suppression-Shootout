"""Step 3: apply every available denoiser to every noisy clip -> outputs/<method>/<snr>/<clip>.wav (resumable)."""
from __future__ import annotations

import argparse

import pandas as pd
from tqdm import tqdm

from .denoisers import REGISTRY
from .utils import Paths, get_logger, load_audio, load_config, save_audio

log = get_logger("run_denoisers")


def main(cfg: dict) -> list[str]:
    paths, sr = Paths(cfg), cfg["sample_rate"]
    manifest = pd.read_csv(paths.manifest)
    done_methods = []
    for name in cfg["methods"]:
        if name in ("noisy", "clean"):
            continue
        if name not in REGISTRY:
            log.warning("Unknown method '%s' - skipped", name)
            continue
        den = REGISTRY[name]()
        ok, why = den.available()
        if not ok:
            log.warning("SKIPPING %s: %s", name, why)
            continue
        try:
            for r in tqdm(manifest.to_dict("records"), desc=name):
                out = paths.audio_path(name, r)
                if out.exists():
                    continue
                y = load_audio(paths.abs(r["noisy_path"]), sr)
                save_audio(out, den.process(y, sr), sr)
            done_methods.append(name)
        except Exception as e:  # keep pipeline alive if a wrapper breaks at runtime
            log.error("%s FAILED at runtime and is skipped: %r", name, e)
    log.info("Denoisers completed: %s", done_methods)
    return done_methods


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--config", default="config.yaml")
    main(load_config(ap.parse_args().config))
