#!/usr/bin/env python3
"""Build per-song light-show scores from the separated stems.

Usage:
    .venv-audio/bin/python tools/score.py

Reads the track ids from assets/analysis/manifest.json and writes
assets/scores/<id>.json for each song: 20 Hz curves (loud / voice /
bass) plus, in later steps, melody notes, drums, beats and sections.
The stems must already exist (tools/separate.py); demucs is never run
here. Four songs are analysed in parallel.
"""
import json
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
import librosa
from scipy.signal import butter, sosfilt

from scoreparts import SR, FPS, notes, drum_hits, pick_beats, sections
from melody import melody

ROOT = Path(__file__).resolve().parent.parent
ANALYSIS = ROOT / "assets" / "analysis"
STEMS = ROOT / "assets" / "stems"
SCORES = ROOT / "assets" / "scores"
STEM_NAMES = ("vocals", "other", "drums", "bass")


def stem(song_id: str, name: str) -> Path:
    p = STEMS / song_id / "htdemucs" / song_id / f"{name}.wav"
    return p if p.exists() else STEMS / song_id / "htdemucs" / f"{name}.wav"


def load_stem(song_id: str, name: str) -> np.ndarray:
    y, _ = librosa.load(stem(song_id, name), sr=SR, mono=True)
    return y


def curve(y: np.ndarray, avg_s: float) -> np.ndarray:
    """RMS at FPS, averaged over avg_s seconds (centred), normalised."""
    hop = max(1, SR // FPS)
    rms = librosa.feature.rms(y=y, hop_length=hop, frame_length=2048)[0]
    w = max(1, round(avg_s * FPS))
    return np.convolve(rms, np.ones(w) / w, mode="same")


def norm(curve_: np.ndarray) -> list:
    p95 = float(np.percentile(curve_, 95)) or 1.0
    return [round(float(v), 3) for v in np.clip(curve_ / p95, 0, 1.2)]


def analyse(song_id: str) -> dict:
    v = load_stem(song_id, "vocals")
    o = load_stem(song_id, "other")
    d = load_stem(song_id, "drums")
    b = load_stem(song_id, "bass")
    n = min(len(v), len(o), len(d), len(b))
    mix = v[:n] + o[:n] + d[:n] + b[:n]
    duration = n / SR

    loud = curve(mix, 2.0)
    voice = curve(v[:n], 0.15)
    bass = curve(b[:n], 0.15)
    mix_p95 = float(np.percentile(loud, 95)) or 1.0
    # a stem that never rises above 5% of the mix gets silence, not noise
    if float(np.percentile(voice, 95)) < 0.05 * mix_p95:
        voice = np.zeros_like(voice)
    if float(np.percentile(bass, 95)) < 0.05 * mix_p95:
        bass = np.zeros_like(bass)
    ana = json.loads((ANALYSIS / f"{song_id}.json").read_text())
    kicks, snares = drum_hits(d[:n])
    nl = norm(loud)
    # low: the mix through a 4th-order 150 Hz lowpass, RMS at 20 Hz
    low = librosa.feature.rms(y=sosfilt(butter(4, 150, btype="low", fs=SR,
                                               output="sos"), mix),
                              hop_length=SR // FPS, frame_length=2048)[0]
    return {
        "id": song_id,
        "duration": round(duration, 3),
        "fps": FPS,
        "loud": nl,
        "voice": norm(voice),
        "bass": norm(bass),
        "low": norm(low),
        "notes": notes(v[:n] + o[:n]),
        "melody": melody(v[:n], o[:n]),
        "kicks": kicks,
        "snares": snares,
        "beats": pick_beats(ana, mix, nl),
        "sections": sections(mix, nl, duration),
    }


def main() -> None:
    manifest = json.loads((ANALYSIS / "manifest.json").read_text())
    ids = [e["id"] for e in manifest]
    SCORES.mkdir(parents=True, exist_ok=True)
    with ProcessPoolExecutor(max_workers=4) as pool:
        for data in pool.map(analyse, ids):
            out = SCORES / f"{data['id']}.json"
            out.write_text(json.dumps(data))
            print(f"  -> {out.relative_to(ROOT)}  ({data['duration']} s)")
    print(f"Wrote {len(ids)} score file(s) to {SCORES.relative_to(ROOT)}/")


if __name__ == "__main__":
    main()
