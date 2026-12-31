# Generated output — do not edit by hand

`npm run separate` (after dropping MP3s into `assets/music/`) writes:

- `<track>.json` — per-track sync data (bpm, beats, onsets, bass/energy envelopes)
- `manifest.json` — the playlist the app reads at startup

An empty `manifest.json` (`[]`) means "no recordings yet — use the built-in
synth arrangements".