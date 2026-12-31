#!/usr/bin/env python3
"""Separate MP3 stems with demucs and extract light-show sync data.

Usage:
    .venv-audio/bin/python tools/separate.py [files...]

Without arguments, processes every mp3/wav/flac/m4a in assets/music/.

Outputs per track:
    assets/stems/<name>/htdemucs/<name>/{drums,bass,vocals,other}.wav
    assets/analysis/<name>.json
    assets/analysis/manifest.json   (playlist, alphabetical by filename)

The JSON contains everything the browser needs to sync lights to the
recording: bpm, beat times, onsets with strength, and 20 Hz bass /
overall-energy envelopes for wash-light intensity.
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
import soundfile as sf  # noqa: F401  (librosa backend check)
import librosa

ROOT = Path(__file__).resolve().parent.parent
MUSIC = ROOT / "assets" / "music"
STEMS = ROOT / "assets" / "stems"
ANALYSIS = ROOT / "assets" / "analysis"

AUDIO_EXTS = (".mp3", ".wav", ".flac", ".m4a", ".ogg")
ENV_FPS = 20  # envelope resolution (Hz)


def stem_path(stems_dir: Path, name: str, track: Path):
    """Locate a demucs stem. demucs writes <outdir>/htdemucs/<track name>/<stem>.wav."""
    p = stems_dir / "htdemucs" / track.stem / f"{name}.wav"
    if p.exists():
        return p
    p = stems_dir / "htdemucs" / f"{name}.wav"  # legacy flat layout
    return p if p.exists() else None


def separate_stems(track: Path) -> Path:
    """Run demucs (htdemucs, 4 stems) into assets/stems/<name>/."""
    outdir = STEMS / track.stem
    drums = stem_path(outdir, "drums", track)
    if drums is not None:
        print(f"  stems already exist, skipping demucs")
        return outdir
    print(f"  demucs: separating {track.name} ...")
    subprocess.run(
        [sys.executable, "-m", "demucs", "-n", "htdemucs",
         "-o", str(outdir), str(track)],
        check=True,
    )
    return outdir


def envelope(y: np.ndarray, sr: int) -> list:
    """RMS energy envelope normalized to 0..1 at ENV_FPS."""
    hop = max(1, sr // ENV_FPS)
    rms = librosa.feature.rms(y=y, hop_length=hop, frame_length=2048)[0]
    peak = float(rms.max()) or 1.0
    return [round(float(v) / peak, 4) for v in rms]


def analyze(track: Path, stems_dir: Path) -> dict:
    print(f"  analyzing {track.name} ...")
    y, sr = librosa.load(track, sr=22050, mono=True)
    duration = float(len(y) / sr)

    # --- beats (run on the mix; refine with the drums stem if present) ---
    drums_path = stem_path(stems_dir, "drums", track)
    beat_src, beat_src_sr = y, sr
    if drums_path is not None:
        try:
            beat_src, beat_src_sr = librosa.load(drums_path, sr=22050, mono=True)
        except Exception:
            pass
    tempo, beat_frames = librosa.beat.beat_track(y=beat_src, sr=beat_src_sr)
    beat_times = librosa.frames_to_time(np.asarray(beat_frames), sr=beat_src_sr)
    bpm = float(np.atleast_1d(tempo)[0])

    # --- onsets with strength ---
    onset_env = librosa.onset.onset_strength(y=y, sr=sr)
    onset_frames = librosa.onset.onset_detect(
        onset_envelope=onset_env, sr=sr, backtrack=True,
        pre_avg=1.0, wait=0.15,
    )
    onset_times = librosa.frames_to_time(onset_frames, sr=sr)
    peak = float(onset_env.max()) or 1.0
    onsets = [
        {"t": round(float(t), 4), "s": round(float(onset_env[i]) / peak, 3)}
        for i, t in zip(onset_frames, onset_times)
    ]

    # --- envelopes ---
    # Energy = full mix. Bass = bass stem (falls back to drums, then to a
    # low-passed mix below ~150 Hz — with a warning, never a silent copy).
    energy = envelope(y, sr)
    bass_path = stem_path(stems_dir, "bass", track)
    if bass_path is None:
        bass_path = stem_path(stems_dir, "drums", track)
        if bass_path is not None:
            print(f"  WARNING: no bass stem for {track.name}; using drums stem for bass")
    if bass_path is not None:
        try:
            yb, srb = librosa.load(bass_path, sr=22050, mono=True)
            bass = envelope(yb, srb)
        except Exception:
            bass_path = None
    if bass_path is None:
        print(f"  WARNING: no bass/drums stems for {track.name}; "
              f"low-passing the mix (<150 Hz) for the bass envelope")
        from scipy.signal import butter, sosfilt
        sos = butter(4, 150, btype="low", fs=sr, output="sos")
        y_low = sosfilt(sos, y)
        bass = envelope(y_low, sr)

    return {
        "id": track.stem,
        "title": track.stem.replace("_", " ").replace("-", " ").title(),
        "file": track.name,
        "duration": round(duration, 3),
        "bpm": round(bpm, 2),
        "beats": [round(float(t), 4) for t in beat_times],
        "onsets": onsets,
        "envFps": ENV_FPS,
        "bass": bass,
        "energy": energy,
        "stems": str(stems_dir.relative_to(ROOT)),
    }


def main() -> None:
    args = [Path(a) for a in sys.argv[1:]]
    tracks = sorted(args) if args else sorted(
        p for p in MUSIC.iterdir() if p.suffix.lower() in AUDIO_EXTS
    )
    if not tracks:
        print(f"No audio files found in {MUSIC}/ — drop some mp3s there first.")
        sys.exit(1)

    ANALYSIS.mkdir(parents=True, exist_ok=True)
    manifest = []
    for track in tracks:
        print(f"== {track.name}")
        stems_dir = separate_stems(track)
        data = analyze(track, stems_dir)
        out = ANALYSIS / f"{track.stem}.json"
        out.write_text(json.dumps(data))
        manifest.append({
            "id": data["id"], "title": data["title"],
            "file": data["file"], "analysis": f"/assets/analysis/{out.name}",
        })
        print(f"  -> {out.relative_to(ROOT)}  (bpm {data['bpm']}, "
              f"{len(data['beats'])} beats, {len(data['onsets'])} onsets)")

    manifest_path = ANALYSIS / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2))
    print(f"\nWrote {manifest_path.relative_to(ROOT)} with {len(manifest)} track(s).")
    print("Restart the app (npm start) — the show now plays your recordings.")


if __name__ == "__main__":
    main()