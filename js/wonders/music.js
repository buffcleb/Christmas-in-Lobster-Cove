// wonders/music.js — what the song is doing right now, for the rooms: how loud
// (0..1), the beat with its fraction, how fresh the last drum is, and how
// brightly each of the eight steps of the scale sounds.
export function createMusic(player) {
  const now = { on: false, loud: 0, beat: 0, hit: 0, notes: new Float32Array(8) };
  let score = null, low = 0, span = 1, slow = 0;
  const last = (list, t) => { let a = 0, b = list.length; while (a < b) { const m = (a + b) >> 1; if (list[m] <= t) a = m + 1; else b = m; } return a - 1; };
  function read(dt) {
    if (score !== player.score) {
      score = player.score;
      const s = (score?.loud ?? []).filter((v) => v > 0.05).sort((a, b) => a - b);
      low = s[s.length * 0.1 | 0] ?? 0; span = Math.max(0.15, (s[s.length * 0.9 | 0] ?? 1) - low);
    }
    now.on = Boolean(player.playing && score); now.notes.fill(0);
    if (!now.on) { slow += (0.35 - slow) * Math.min(1, dt); now.loud = slow; now.hit = 0; return now; }
    const t = player.time(), { beats, melody = [], kicks, snares } = score;
    slow += (Math.max(0, Math.min(1, ((score.loud[t * (score.fps || 20) | 0] ?? 0) - low) / span)) - slow) * Math.min(1, dt * 6);
    now.loud = slow;
    const i = last(beats, t);
    now.beat = i < 0 ? 0 : i + Math.min(0.999, (t - beats[i]) / Math.max(0.2, (beats[i + 1] ?? beats[i] + 0.6) - beats[i]));
    now.hit = Math.exp(-(t - Math.max(kicks[last(kicks, t)] ?? -9, snares[last(snares, t)] ?? -9)) / 0.18);
    for (const [start, long, house] of melody) {
      if (start > t) break;
      if (t < start + long + 1.2) now.notes[house] = Math.max(now.notes[house], t < start + long ? 1 : Math.exp((start + long - t) / 0.25));
    }
    return now;
  }
  return { read };
}
