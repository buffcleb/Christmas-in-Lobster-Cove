// boatShow.js — the boats' role (round 33): all three boats fill up like a
// glass from the score's low curve — top = 0.7 + 6.4 * min(1, low * 1.15),
// each bulb's factor 0.22 + 1.5 * clamp((top - y)/0.6 + 0.5, 0, 1) *
// (0.35 + 0.65 * low) — and the roll grows with the score's bass, up to
// double the free sway, smoothed over a second so it never jumps. No beat
// turn, no loudness levels, no pulses: one idea, read every frame.
// Deterministic: no Math.random in here.
const ZONES = ['boatKR', 'boatSL', 'boatGF'];

export function createBoatShow({ lightShow }) {
  // roll = the current roll multiplier on the free sway (1 = untouched);
  // lastT paces the 1 s smoothing; the roll starts and ends at 1 so it
  // never jumps.
  let roll = 1, lastT = -99;

  function reset() {
    roll = 1;
    lastT = -99;
  }

  // low: the score's low curve (musicPlayer reads it like the bass); bass:
  // the bass curve that grows the roll.
  function update(t, low, bass) {
    // Round 33: the boats fill up like a glass — the low curve raises the
    // waterline `top`, bulbs below it light through a soft 0.6 m meniscus,
    // and the louder the music the brighter the fill: the bass climbs the
    // rigging, masthead last.
    const top = 0.7 + 6.4 * Math.min(1, low * 1.15);
    const fill = 0.35 + 0.65 * low;
    for (const z of ZONES) {
      lightShow.setZoneShape(z, (pos) => {
        const u = Math.max(0, Math.min(1, (top - pos.y) / 0.6 + 0.5));
        return 0.22 + 1.5 * u * fill;
      });
    }
    // Roll: up to double with the bass, exponential over 1 s (tau = 1 s),
    // starting from wherever it is — never a jump, whatever the bass does.
    const dt = lastT < 0 ? 0 : Math.max(0, t - lastT);
    lastT = t;
    const target = 1 + Math.max(0, Math.min(1, bass));
    roll += (target - roll) * (1 - Math.exp(-dt));
  }

  return { reset, update, get rollScale() { return roll; } };
}