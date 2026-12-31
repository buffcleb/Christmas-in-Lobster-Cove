// lighthouseMoves.js — the tower's four movements (round 29 step 3).
// Pure maths, no state: every value is a function of the beat position P
// (the score-beat index plus its fraction), the loudness follower m, and the
// bulb's own height, angle and strand. lighthouseShow.js paints them onto the
// two candy-stripe zones every frame — the tower still fills with loudness
// (0.2 of the meter), the movement rides on top.
export const MOVES = ['climb', 'stripe', 'swap', 'spin'];

// A soft bright lobe: cos^3, clipped at zero.
export function bump(x) {
  const c = Math.cos(x);
  return c <= 0 ? 0 : c * c * c;
}

// Which movement a section gets (round 31): quiet sections (level under 0.25)
// only stripe; the others rotate [climb, stripe, swap, spin] by section index.
// The movement changes only with the section — never within it.
export function moveForSection(level, secIdx) {
  if (level < 0.25) return 'stripe';
  return MOVES[Math.max(0, secIdx) % 4];
}

// One movement's multiplier for one bulb: s is the bulb's height along the
// garland (y 2.2..11.75 maps to 0..1), ang its angle around the tower axis,
// strand 0 for 'lighthouse', 1 for 'lighthouseB'.
export function moveValue(name, P, y, ang, strand) {
  const frac = P - Math.floor(P);
  const s = (y - 2.2) / 9.55;
  if (name === 'climb') {
    // a light runs up the tower on every beat: sharp above the runner, an
    // exponential tail below it
    const d = frac * 1.25 - s;
    return d < 0 ? 1.3 * Math.max(0, 1 + d / 0.05) : 1.3 * Math.exp(-d / 0.12);
  }
  if (name === 'stripe') {
    // one colour runs up while the other runs down
    return bump(2 * Math.PI * (2 * s + (strand === 0 ? -P / 2 : P / 2)));
  }
  if (name === 'swap') {
    // the two colours take turns: the idle strand rests at 0.05, the active
    // one flashes on the beat and decays
    return (Math.floor(P) + strand) % 2 === 1
      ? 0.05
      : 0.35 + 0.65 * Math.exp(-3 * frac);
  }
  // spin: the light circles the tower
  return bump(2 * ang - 2 * Math.PI * P / 2);
}
