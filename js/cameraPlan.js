// cameraPlan.js — round 34: every camera cut of a scored song is planned
// BEFORE the first note. Pure data, no THREE: buildCameraPlan(score,
// launches, duration) returns { shots: [{ t, end, name, flip }], sleighAt }
// — or null for a song with fewer than 16 beats. All times are song seconds;
// score.loud carries one value per 1/fps second.
//
// Cuts: section starts (snapped to beats) and loudness-lift bars split any
// gap over 13 s, so no shot runs past ~15 s; names rotate by loudest
// mid-level, never twice in a row, postcard first and last, sleigh at the
// cut nearest 0.78 * duration (round 34 step 2 wires the launch to it).

const POOL_BURST = ['postcard', 'coast'];
const POOL_LOUD = ['row', 'hero', 'postcard'];
const POOL_QUIET = ['lighthouse', 'street', 'hero', 'dock', 'row'];

export function buildCameraPlan(score, launches = [], duration = score.duration) {
  if (!score || !score.beats || score.beats.length < 16) return null;
  const beats = score.beats;
  const loud = score.loud || [];
  const fps = score.fps || 20;

  const mean = (a, b) => {
    const i0 = Math.max(0, Math.round(a * fps));
    const i1 = Math.min(loud.length, Math.round(b * fps));
    if (i1 <= i0) return 0;
    let s = 0;
    for (let i = i0; i < i1; i++) s += loud[i];
    return s / (i1 - i0);
  };
  const lift = (t) => Math.abs(mean(t, t + 1.5) - mean(t - 1.5, t));
  const inBurst = (t) => launches.some((l) => l < t && t < l + 3);
  const nearestBeat = (t) => {
    let best = beats[0], bd = Infinity;
    for (const b of beats) {
      const d = Math.abs(b - t);
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  };

  // Edges: section starts strictly inside the song (snapped to beats), then
  // the duration itself as the closing edge (never a cut — it is an end).
  const edges = [];
  for (const sec of score.sections || []) {
    if (sec.t0 > 4 && sec.t0 < duration - 4) edges.push({ t: nearestBeat(sec.t0), section: true });
  }
  edges.push({ t: duration, section: false });

  // Split each edge: bars = every 4th beat counted from the previous edge
  // (the first edge counts from the first beat). While the gap past the last
  // cut is over 13 s, fill with the highest-lift bar that is not under a
  // burst; then take the edge itself if it is a section edge > 3 s on.
  const cuts = [0];
  let startIdx = 0;
  for (const e of edges) {
    const bars = [];
    for (let i = startIdx; i < beats.length && beats[i] <= e.t; i += 4) bars.push(beats[i]);
    while (e.t - cuts[cuts.length - 1] > 13) {
      const last = cuts[cuts.length - 1];
      let cand = bars.filter((t) => t > last + 6 && t < last + 13 && t < e.t - 5);
      if (!cand.length) break;
      const quiet = cand.filter((t) => !inBurst(t));
      if (quiet.length) cand = quiet;
      let best = cand[0];
      for (const t of cand) if (lift(t) > lift(best)) best = t;
      cuts.push(best);
    }
    let i = startIdx;
    while (i < beats.length && beats[i] < e.t) i++;
    startIdx = i;
    if (e.section && e.t - cuts[cuts.length - 1] > 3) cuts.push(e.t);
  }

  // Sleigh: the cut (not the first) nearest 0.78 * duration; the cuts it
  // swallows go, and the first beat 8 s later ends the ride (if early enough).
  let sleighAt = null;
  const rest = cuts.slice(1);
  if (rest.length) {
    const target = duration * 0.78;
    sleighAt = rest.reduce((a, b) => (Math.abs(b - target) < Math.abs(a - target) ? b : a));
    const bi = beats.findIndex((b) => b >= sleighAt + 8);
    const back = bi >= 0 ? beats[bi] : null;
    for (let i = cuts.length - 1; i >= 0; i--) {
      const t = cuts[i];
      if (t > sleighAt && (back === null || t < back + 4)) cuts.splice(i, 1);
    }
    if (back !== null && back < duration - 4) cuts.push(back);
  }
  cuts.sort((a, b) => a - b);

  // The sleigh drop can swallow the cuts that used to split a tail: any gap
  // left over 13 s is split again with the same window (a bar > 6 s and
  // < 13 s past the cut, never within 5 s of the next end).
  for (let i = 0; i + 1 < cuts.length; i++) {
    while (cuts[i + 1] - cuts[i] > 13) {
      const last = cuts[i], next = cuts[i + 1];
      const cand = beats.filter((t) => t > last + 6 && t < last + 13 && t < next - 5);
      if (!cand.length) break;
      let best = cand[0];
      for (const t of cand) if (lift(t) > lift(best)) best = t;
      cuts.push(best);
      cuts.sort((a, b) => a - b);
    }
  }

  // Names: a shot's level is mean(t, end); middle is the median. Burst shots
  // (a launch l with l > t - 2 and l < end - 1) get ['postcard','coast'],
  // loud shots ['row','hero','postcard'], quiet ['lighthouse','street','hero','dock','row'];
  // the previous name goes, the second-last also loses 'postcard' (it is the
  // ending), and the longest-unused name wins. First and last are always
  // 'postcard'; the shot at sleighAt is always 'sleigh'.
  const shots = cuts.map((t, i) => ({ t, end: i + 1 < cuts.length ? cuts[i + 1] : duration }));
  const levels = shots.map((s) => mean(s.t, s.end));
  const sorted = [...levels].sort((a, b) => a - b);
  const n = sorted.length;
  const middle = n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
  const lastUsed = new Map();
  const uses = new Map();
  const pick = (pool, prevName) => {
    let names = pool.filter((x) => x !== prevName);
    if (!names.length) names = pool; // safety: never return nothing
    let best = names[0], bt = Infinity;
    for (const x of names) {
      const u = lastUsed.has(x) ? lastUsed.get(x) : -1; // never used comes first
      if (u < bt) { bt = u; best = x; }
    }
    return best;
  };
  shots.forEach((s, i) => {
    if (i === 0 || i === shots.length - 1) s.name = 'postcard';
    else if (sleighAt !== null && s.t === sleighAt) s.name = 'sleigh';
    else {
      const burst = launches.some((l) => l > s.t - 2 && l < s.end - 1);
      const pool = burst ? POOL_BURST : levels[i] >= middle ? POOL_LOUD : POOL_QUIET;
      const pool2 = i === shots.length - 2 ? pool.filter((x) => x !== 'postcard') : pool;
      s.name = pick(pool2, i > 0 ? shots[i - 1].name : null);
    }
    const c = (uses.get(s.name) || 0) + 1;
    uses.set(s.name, c);
    lastUsed.set(s.name, s.t);
    s.flip = c % 2 === 0; // true on every second use of a name
  });

  return { shots, sleighAt };
}