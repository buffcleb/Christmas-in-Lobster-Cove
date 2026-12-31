# melody.py — the melody notes for tools/score.py (round 30).
# melody(vocals, other) -> [[start, duration, house, strength], ...]
# Mono arrays at SR 22050, hop 512: salience stack -> 48-pitch Viterbi,
# singing detector picks the stem, attacks and rises of "on" cut notes,
# houses are the 8 steps of the song's own major scale.
import numpy as np
import librosa

SR = 22050
HOP = 512
FMIN = librosa.note_to_hz("G2")  # MIDI 43
N_PITCH = 48
SCALE = (0, 2, 4, 5, 7, 9, 11)  # major scale degrees
HARM = ((0, 1.0), (12, 0.6), (19, 0.4), (24, 0.3), (28, 0.2))


def salience(y):
    """C = sqrt(|cqt|), 79 bins 12/octave from MIDI 43; S[p] stacks bins
    0/12/19/24/28 above p minus 0.35 one octave below, clipped at 0."""
    c = np.sqrt(np.abs(librosa.cqt(y=y, sr=SR, fmin=FMIN, n_bins=79,
                                   bins_per_octave=12)))
    s = np.zeros((N_PITCH, c.shape[1]))
    for k, w in HARM:
        s += w * c[k:k + N_PITCH]
    s[12:] -= 0.35 * c[:N_PITCH - 12]
    return np.maximum(s, 0.0)


def viterbi(s):
    """Pitch track: score 4*S / max(frame max, 0.15*p95 of the frame maxima);
    staying costs 0, changing costs 1.2 + 0.06*distance."""
    maxima = s.max(axis=0)
    denom = np.maximum(maxima, 0.15 * np.percentile(maxima, 95))
    sc = 4.0 * s / np.maximum(denom, 1e-12)
    d = np.abs(np.arange(N_PITCH)[:, None] - np.arange(N_PITCH)[None, :])
    trans = np.where(d == 0, 0.0, 1.2 + 0.06 * d)
    T = sc.shape[1]
    dp = sc[:, 0].copy()
    back = np.zeros((T, N_PITCH), dtype=np.int16)
    for t in range(1, T):
        m = dp[None, :] - trans  # m[i, j]: dp[i] minus the i->j cost
        back[t] = m.argmax(axis=1)
        dp = sc[:, t] + m.max(axis=1)
    path = np.zeros(T, dtype=np.int16)
    path[-1] = int(dp.argmax())
    for t in range(T - 1, 0, -1):
        path[t - 1] = back[t, path[t]]
    return path


def _step(m, k):
    """Nearest scale step of MIDI note m in key k's major scale, oct*7+index."""
    best_d, best_s = None, 0
    for j in range(7):
        s = k + SCALE[j]
        o = int(round((m - s) / 12))
        d = abs(m - (s + 12 * o))
        if best_d is None or d < best_d:
            best_d, best_s = d, 7 * o + j
    return best_s


def melody(vocals, other):
    n = min(len(vocals), len(other))
    v, o = vocals[:n], other[:n]
    sv, so = salience(v), salience(o)
    gain = np.zeros(N_PITCH)  # the bass line stays out of "other"
    gain[12:] = 1.0 + 0.05 * np.arange(12, N_PITCH)
    so *= gain[:, None]
    rv = librosa.feature.rms(y=v, hop_length=HOP)[0]
    ro = librosa.feature.rms(y=o, hop_length=HOP)[0]
    T = min(sv.shape[1], so.shape[1], rv.size, ro.size)
    sv, so, rv, ro = sv[:, :T], so[:, :T], rv[:T], ro[:T]

    # singing: the vocals' RMS averaged over 0.6 s above 0.12 * ref
    ref = float(np.percentile(rv + ro, 95)) or 1.0
    w = round(0.6 * SR / HOP)
    singing = np.convolve(rv, np.ones(w) / w, mode="same") > 0.12 * ref
    rms = np.where(singing, rv, ro)
    track = np.where(singing, viterbi(sv), viterbi(so))

    # attacks per stem (the vocals' while singing, "other" else) plus every
    # rise of on = RMS above max(0.18 * the max within 65 frames, 0.03*ref)
    av = librosa.onset.onset_detect(y=v, sr=SR, wait=4, delta=0.07)
    ao = librosa.onset.onset_detect(y=o, sr=SR, wait=4, delta=0.07)
    cuts = [int(f) for f in av if f < T and singing[f]]
    cuts += [int(f) for f in ao if f < T and not singing[f]]
    loc = np.lib.stride_tricks.sliding_window_view(
        np.pad(rms, 65, mode="edge"), 131).max(axis=1)
    on = rms > np.maximum(0.18 * loc, 0.03 * ref)
    cuts += [i for i in range(T) if on[i] and (i == 0 or not on[i - 1])]
    kept = []
    for f in sorted(cuts):  # min 4 frames apart
        if not kept or f - kept[-1] >= 4:
            kept.append(f)

    # one note per cut: to the next cut or where on ends, min 3 frames;
    # within it a different pitch held 12+ frames (not at the head) splits
    notes = []
    for i, c in enumerate(kept):
        j = c
        while j < (kept[i + 1] if i + 1 < len(kept) else T) and on[j]:
            j += 1
        if j - c >= 3:
            notes.append((c, j))
    pieces, stack = [], list(notes)
    while stack:
        c, e = stack.pop()
        if e - c < 3:
            continue
        p = int(np.bincount(track[c + 2:e], minlength=N_PITCH).argmax())
        q = track[c:e] != p
        d = np.diff(q.view(np.int8))
        rises = np.flatnonzero(d > 0) + 1
        falls = np.flatnonzero(d < 0) + 1
        starts = np.concatenate(([0], rises)) if q[0] else rises
        ends = np.concatenate((falls, [q.size])) if q[-1] else falls
        runs = [int(a) for a, b in zip(starts, ends) if b - a >= 12 and a > 0]
        if not runs:
            pieces.append((c, e, p))
            continue
        for a, b in zip([0] + runs, runs + [q.size]):
            stack.append((c + a, c + b))
    if not pieces: return []
    pieces.sort()

    # houses: the major key covering the most note time (40 frames per note
    # max); base = the start of the 8 steps covering the most time;
    # house = step - base when 0..7, else mod 7
    midis = 43 + np.array([p for _, _, p in pieces])
    capped = np.minimum([e - c for c, e, _ in pieces], 40)
    pcs = midis % 12
    covs = [float(capped[np.isin(pcs, [(k + d) % 12 for d in SCALE])].sum())
            for k in range(12)]
    best_k = int(np.argmax(covs))
    steps = np.array([_step(int(m), best_k) for m in midis])
    lo, hi = int(steps.min()) - 7, int(steps.max()) + 1
    covs = [float(capped[(steps >= b) & (steps < b + 8)].sum())
            for b in range(lo, hi)]
    best_b = lo + int(np.argmax(covs))

    # strength: the note's highest RMS over the p95 of all those, at most 1
    peaks = np.array([rms[c:e].max() for c, e, _ in pieces])
    p95 = float(np.percentile(peaks, 95)) or 1.0
    out = []
    for (c, e, p), h in zip(pieces, steps - best_b):
        house = int(h) if 0 <= h <= 7 else int(h) % 7
        s, en = round(c * HOP / SR, 3), round(e * HOP / SR, 3)
        out.append([s, round(en - s, 3), house,
                    round(min(1.0, float(rms[c:e].max()) / p95), 3)])
    return out