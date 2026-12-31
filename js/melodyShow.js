// melodyShow.js — the houses' role (round 31): each house is ONE melodic
// voice with ONE fixed colour, and the tune is the only thing that drives it.
// The score's "melody" list carries [start, duration, house 0-7, strength];
// at song time t a note's level is a pure function of how long ago it began —
// an attack to full, a relax towards a sustain while it sounds, a decay once
// it ends — so the same t always gives the same show and a seek needs no
// clock resets. The house level is the highest of its recent notes; the roof
// strings ride it as a zone shape while the zone itself stays at level 1, and
// the hero windows belong to house 0. No pulses anywhere: everything here is
// read from song time, every frame, from scratch.
import { KEYS } from './scoreColors.js';

// One fixed colour per house, in KEYS order: red, gold, green, ice — and
// then the same four again for the second half of the keyboard.
const HOUSE_COLORS = [
  [1.6, 0.15, 0.12], // red
  [1.5, 0.95, 0.3],  // gold
  [0.2, 1.4, 0.4],   // green
  [0.35, 0.9, 1.7],  // ice
  [1.6, 0.15, 0.12], // red
  [1.5, 0.95, 0.3],  // gold
  [0.2, 1.4, 0.4],   // green
  [0.35, 0.9, 1.7],  // ice
];
const LOOKBACK = 24;  // notes considered for the house levels
const DIP = 0.45;     // how far a note relaxes while it sounds
const FAST_DIP = 0.2; // ... unless the same house spoke less than FAST_GAP ago
const FAST_GAP = 0.34;
const ATTACK = 0.15;  // s — the relax time constant during the note
const RELEASE = 0.13; // s — the decay time constant after the note ends

export function createMelodyShow({ lightShow, houses = [] }) {
  let melody = null; // the score's melody list, null for scores without one
  const levels = new Float64Array(8); // house levels, refilled every frame

  // The eight houses in KEYS order ({ group, glow }, from main.js). Each
  // house's lit window panes are the MeshBasicMaterials with a map inside its
  // group — the glassLit pair; the unlit glass is MeshStandardMaterial and the
  // lamp material carries no map, so neither is caught. Collected once at
  // construction: the materials never change.
  const panes = houses.map((h) => {
    const out = [];
    h.group.traverse((o) => {
      const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      for (const m of mats) if (m.isMeshBasicMaterial && m.map && !out.includes(m)) out.push(m);
    });
    return out;
  });

  function attach(score) { melody = score.melody || null; }

  // After the show, or for a song without a melody: the panes go back to
  // white, every house's glow gain and tint back to the built-in look.
  function reset() {
    for (const ps of panes) for (const m of ps) m.color.setScalar(1);
    for (const h of houses) { h.glow.gain = 1; h.glow.tint = null; }
  }

  // The dip for note i: FAST_DIP when the previous note on the same house
  // started less than FAST_GAP earlier, else DIP. Scans back at most a second
  // — anything older cannot be "fast" — and stops at the first same-house note.
  function dipOf(i) {
    const start = melody[i][0];
    const h = melody[i][2];
    for (let j = i - 1; j >= 0 && start - melody[j][0] <= 1; j--) {
      if (melody[j][2] === h) return start - melody[j][0] < FAST_GAP ? FAST_DIP : DIP;
    }
    return DIP;
  }

  // One note's level at song time t (0 while it has not started yet).
  function noteLevel(i, t) {
    const start = melody[i][0];
    const u = t - start;
    if (u < 0) return 0;
    const dip = dipOf(i);
    const dur = melody[i][1];
    let lv = (0.6 + 0.4 * melody[i][3]) * (1 - dip + dip * Math.exp(-Math.min(u, dur) / ATTACK));
    if (u > dur) lv *= Math.exp(-(u - dur) / RELEASE);
    return lv;
  }

  // Round 33 finale: home = how far the song has come through its last 1.5 s
  // (0 before the last note starts, 1 at its start + 1.5). Over that tail
  // every house's level rests at no less than 0.75 * home, so the whole town
  // stands in its colours into the final bar.
  function homeAt(t) {
    if (!melody) return 0;
    const last = melody[melody.length - 1][0];
    return Math.max(0, Math.min(1, (t - last + 1.5) / 1.5));
  }

  // House k's level at song time t — the same rules as frame(): the highest
  // of its recent notes, floored by the finale. The roofline's six delays
  // read it at past times (round 32), so a seek lands right without any
  // clock state.
  function levelAt(k, t) {
    if (!melody) return 0;
    let lo = 0, hi = melody.length - 1, cur = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (melody[mid][0] <= t) { cur = mid; lo = mid + 1; } else hi = mid - 1;
    }
    let best = 0;
    for (let i = Math.max(0, cur - LOOKBACK + 1); i <= cur; i++) {
      if (melody[i][2] !== k) continue;
      const lv = noteLevel(i, t);
      if (lv > best) best = lv;
    }
    return Math.max(best, 0.75 * homeAt(t));
  }

  // Round 32: each roofline's peak, worked out once — the zone's highest
  // bulb; when that sits more than 1 m from the middle in x (a flat eave),
  // the middle x stands in. maxDist is the farthest bulb from the peak in x
  // and y — the scale each bulb's distance divides by for its delay step.
  const peaks = new Map();
  function peakOf(zone) {
    const ps = lightShow.zonePositions(zone);
    if (!ps.length) return null;
    let pk = ps[0];
    let minX = pk.x, maxX = pk.x;
    for (const p of ps) {
      if (p.y > pk.y) pk = p;
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
    }
    const midX = (minX + maxX) / 2;
    const px = Math.abs(pk.x - midX) > 1 ? midX : pk.x;
    let maxDist = 0;
    for (const p of ps) {
      const d = Math.hypot(p.x - px, p.y - pk.y);
      if (d > maxDist) maxDist = d;
    }
    return { x: px, y: pk.y, maxDist: Math.max(maxDist, 1e-6) };
  }

  // One frame of the houses: the eight levels from song time alone, then the
  // roof strings' shapes, levels and fixed tints — the hero windows, which
  // belong to house 0 and get a slightly gentler shape — and the five wash
  // lights (round 32): lights 0-3 each pair a front and a behind house,
  // light 4 belongs to the church's voice.
  function frame(t, voice = 0, voicelessSong = false) {
    if (!melody) return;
    // the last note with start <= t (the list ascends)
    let lo = 0, hi = melody.length - 1, cur = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (melody[mid][0] <= t) { cur = mid; lo = mid + 1; } else hi = mid - 1;
    }
    levels.fill(0);
    for (let i = Math.max(0, cur - LOOKBACK + 1); i <= cur; i++) {
      const lv = noteLevel(i, t);
      const h = melody[i][2];
      if (lv > levels[h]) levels[h] = lv;
    }
    // Round 33 finale: through the last 1.5 s every house rests at no less
    // than 0.75 * home — the eight houses stand in their colours together.
    const floorLv = 0.75 * homeAt(t);
    if (floorLv > 0) for (let k = 0; k < 8; k++) if (levels[k] < floorLv) levels[k] = floorLv;
    for (let k = 0; k < KEYS.length; k++) {
      const l = levels[k];
      // Round 32: the note runs down the roofline — six delays of 35 ms,
      // and each bulb takes the delay its distance from the peak earns
      // (step = round(5 * dist / maxDist), at most 5). The peak and the
      // distances are worked out once; only the six factors move.
      const fac = [];
      for (let j = 0; j < 6; j++) fac.push(0.14 + 3.2 * levelAt(k, t - j * 0.035));
      let pk = peaks.get(KEYS[k]);
      if (pk === undefined) { pk = peakOf(KEYS[k]); peaks.set(KEYS[k], pk); }
      lightShow.setZoneShape(KEYS[k], (pos) => {
        if (!pk) return fac[0];
        const j = Math.min(5, Math.round(5 * Math.sqrt((pos.x - pk.x) ** 2 + (pos.y - pk.y) ** 2) / pk.maxDist));
        return fac[j];
      });
      lightShow.setZoneLevel(KEYS[k], 1);
      lightShow.setZoneTint(KEYS[k], HOUSE_COLORS[k], 1.0);
      // the lit panes glow white × (0.22 + 2.3 l) ...
      const h = houses[k];
      if (h) {
        for (const m of panes[k]) m.color.setScalar(0.22 + 2.3 * l);
        // ... the walls take the house's colour (tint 0.8 toward its own glow)
        // at gain 0.4 + 2.4 l — E1, the white saltbox, on a gentler curve so
        // its walls never blow out
        h.glow.tint = 0.8;
        h.glow.gain = k === 3 ? 0.35 + 0.5 * l : 0.4 + 2.4 * l;
      }
    }
    // The wash lights (round 32): lights 0-3 from house pairs [front, behind]
    // — a = the front's level, b = 0.6 × the behind's; the colour mixes the
    // two house colours weighted by a and b, the intensity rises with both.
    const PAIRS = [[0, 1], [3, 2], [4, 5], [7, 6]];
    for (let i = 0; i < PAIRS.length; i++) {
      const [f, b] = PAIRS[i];
      const a = levels[f];
      const bb = 0.6 * levels[b];
      const sum = a + bb;
      const cf = HOUSE_COLORS[f];
      const cb = HOUSE_COLORS[b];
      const col = sum > 0
        ? [(cf[0] * a + cb[0] * bb) / sum,
           (cf[1] * a + cb[1] * bb) / sum,
           (cf[2] * a + cb[2] * bb) / sum]
        : cf;
      lightShow.setWashLight(i, col, 1.5 + 34 * Math.min(1.2, sum));
    }
    // Light 4 belongs to the church: warm gold on its voice, 6 flat when the
    // song has none.
    lightShow.setWashLight(4, [1.5, 1, 0.5], voicelessSong ? 6 : 3 + 22 * voice);
    const f0 = 0.14 + 2.2 * levels[0];
    lightShow.setZoneShape('heroWindows', () => f0);
    lightShow.setZoneTint('heroWindows', HOUSE_COLORS[0], 0.8);
  }

  return { attach, frame, reset, get active() { return !!melody; } };
}
