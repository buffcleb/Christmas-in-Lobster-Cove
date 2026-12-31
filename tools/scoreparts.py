# scoreparts.py — the melody, drum-hit and beat analyses for tools/score.py.
# Loaded stem arrays go in, plain JSON-ready lists come out. Shared with
# score.py, which owns the CLI, the stems and the 20 Hz curves.
import numpy as np
import librosa
from scipy.signal import butter, sosfilt

SR = 22050
FPS = 20
HOP = 512  # librosa's default frame hop for onset_strength and cqt


def notes(lead: np.ndarray) -> list:
    """Melody: [time, pitch rank 0..1, strength] per onset of vocals+other."""
    env = librosa.onset.onset_strength(y=lead, sr=SR)
    frames = librosa.onset.onset_detect(y=lead, sr=SR, wait=4)
    if len(frames) == 0:
        return []
    order = np.argsort(env[frames])[::-1][: len(frames) // 2]  # stronger half
    frames = np.sort(frames[order])
    cqt = np.abs(librosa.cqt(y=lead, sr=SR, fmin=librosa.note_to_hz("C3"),
                             n_bins=48, bins_per_octave=12))
    pitch, times = [], []
    for f in frames:
        j = min(cqt.shape[1] - 1, f + round(0.06 * SR / HOP))  # 60 ms after
        pitch.append(int(np.argmax(cqt[:, j])))
        times.append(float(f * HOP / SR))
    uniq = sorted(set(pitch))
    rank = {p: i / (len(uniq) - 1) if len(uniq) > 1 else 0.0
            for i, p in enumerate(uniq)}
    # p95 of the kept notes' own strengths (the full envelope's p95 sits
    # below every onset peak, which would clip them all to 1)
    p95 = float(np.percentile([env[f] for f in frames], 95)) or 1.0
    return [[round(t, 3), round(rank[p], 3), round(min(1.0, float(env[f]) / p95), 3)]
            for t, p, f in zip(times, pitch, frames)]


def drum_hits(d: np.ndarray):
    """(kicks, snares): drum onsets split by band energy in the next 50 ms."""
    env = librosa.onset.onset_strength(y=d, sr=SR)
    frames = librosa.onset.onset_detect(y=d, sr=SR, wait=4)
    cut = 0.15 * (float(np.percentile(env, 95)) or 1.0)
    keep = [f for f in frames if env[f] >= cut]
    lo = sosfilt(butter(4, 150, btype="low", fs=SR, output="sos"), d)
    hi = sosfilt(butter(4, 1500, btype="high", fs=SR, output="sos"), d)
    w = round(0.05 * SR)
    kicks, snares = [], []
    for f in keep:
        a = int(f * HOP)
        b = min(len(d), a + w)
        low_e = float(np.sum(lo[a:b] ** 2))
        high_e = float(np.sum(hi[a:b] ** 2))
        (kicks if low_e > high_e else snares).append(round(a / SR, 3))
    return kicks, snares


def pick_beats(ana: dict, mix: np.ndarray, loud: list) -> list:
    """Beat times: analysis beats (halved/thirded above 150 bpm), then gaps
    over 3 beats filled by beat_track on the mix, quiet fills dropped."""
    env = librosa.onset.onset_strength(y=mix, sr=SR)

    def strength(ts):
        if not ts:
            return -1.0
        fs = [min(len(env) - 1, round(t * SR / HOP)) for t in ts]
        return float(np.mean([env[f] for f in fs]))

    beats, bpm = list(ana["beats"]), float(ana["bpm"])
    if bpm > 150:  # try every 2nd / every 3rd beat from each start point
        best, best_k, best_s = beats, 1, strength(beats)
        for k in (2, 3):
            for o in range(k):
                s = strength(beats[o::k])
                if s > best_s:
                    best, best_k, best_s = beats[o::k], k, s
        beats = best
    eff_bpm = bpm / best_k if bpm > 150 else bpm

    med = float(np.median(np.diff(beats))) if len(beats) > 1 else 60.0 / eff_bpm
    pts = [0.0] + beats + [float(ana["duration"])]  # song start and end
    out = list(beats)
    for a, b in zip(pts, pts[1:]):
        if b - a <= 3 * med or b - a < 0.5:
            continue
        seg = mix[int(a * SR):int(b * SR)]
        _, fr = librosa.beat.beat_track(y=seg, sr=SR, start_bpm=eff_bpm)
        for f in fr:
            t = a + float(f) * HOP / SR
            if loud[min(len(loud) - 1, round(t * FPS))] >= 0.05:
                out.append(t)
    # an audible stretch still without a beat (a cappella intro, a fade-out)
    # gets a steady grid at the song's beat rate, so no loud gap runs 4 s
    pts = sorted(set([0.0] + out + [float(ana["duration"])]))
    step = 60.0 / eff_bpm
    extra = []
    for a, b in zip(pts, pts[1:]):
        if b - a <= 4.0:
            continue
        i0, i1 = max(0, round(a * FPS)), min(len(loud) - 1, round(b * FPS))
        if max(loud[i0:i1 + 1]) < 0.05:
            continue  # silence needs no beat
        t = a + step
        while t < b:
            if loud[min(len(loud) - 1, round(t * FPS))] >= 0.05:
                extra.append(t)
            t += step
    out = sorted(out + extra)
    tight = []
    for t in out:  # never closer than 0.25 s
        if not tight or t - tight[-1] >= 0.25:
            tight.append(round(t, 3))
    return tight


def sections(mix: np.ndarray, loud: list, duration: float) -> list:
    """{t0, t1, level} covering the song: agglomerative on chroma+loudness,
    short sections merged, level = rank of the section's mean loudness."""
    k = max(1, round(duration / 22))
    chroma = librosa.feature.chroma_cqt(y=mix, sr=SR)
    times = librosa.frames_to_time(np.arange(chroma.shape[1]), sr=SR)
    row = np.interp(times, np.arange(len(loud)) / FPS, loud)
    bounds = librosa.segment.agglomerative(np.vstack([chroma, row]), k)
    edges = ([0.0] + [float(t) for t in
                      librosa.frames_to_time(np.asarray(bounds[1:]), sr=SR)]
             + [duration])
    secs = [[edges[i], edges[i + 1]] for i in range(len(edges) - 1)]
    i = 0
    while i < len(secs) and len(secs) > 1:  # merge anything under 8 s
        if secs[i][1] - secs[i][0] < 8.0:
            if i == 0:
                secs[1][0] = secs[0][0]
            else:
                secs[i - 1][1] = secs[i][1]
            secs.pop(i)
        else:
            i += 1
    means = [float(np.mean(loud[round(a * FPS):round(b * FPS) + 1]))
             for a, b in secs]
    order = sorted(range(len(means)), key=means.__getitem__)
    out = []
    for n, (a, b) in enumerate(secs):
        lvl = order.index(n) / (len(secs) - 1) if len(secs) > 1 else 0.0
        out.append({"t0": round(a, 3), "t1": round(b, 3), "level": round(lvl, 3)})
    return out
