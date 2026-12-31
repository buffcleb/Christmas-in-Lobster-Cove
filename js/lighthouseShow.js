// lighthouseShow.js — the lighthouse's role in the show (round 28).
//
// The tower is the town's loudness meter. It fills with light from the bottom
// up as the music grows loud and drains as it quiets: a follower m eases toward
// the score's loudness L (0..1) — quick to rise (0.12 s time constant) and slow
// to fall (0.55 s), so a burst lights the tower and it empties gracefully. The
// fill height h maps m onto the garland's own span (the tower wraps y 2.2..11.75,
// spiral.js), and every tower bulb is scaled by how far the fill has risen past
// it: bright below the line, dim above, easing across a soft 0.7 m edge.
//
// The fill rides lights.js setZoneShape — a per-bulb position multiplier applied
// after the tints and before effects/pulses — so the meter reads over whatever
// colour the tints have painted the stripes with. Both candy-stripe tower zones
// ('lighthouse' and 'lighthouseB', spiral.js) carry the fill so the whole taper
// reads as one meter. The beam's turn (round 28 step 4) and the song-part
// announcement (step 5) follow below.
import { LH } from './lighthouse/defs.js';
import { moveValue, bump } from './lighthouseMoves.js';

export function createLighthouseShow({ lightShow, beam }) {
  // The two helices that wrap the tower (spiral.js): strands 1+3 and 2+4.
  const ZONES = ['lighthouse', 'lighthouseB'];
  // The two lantern-room rings (ringLights.js) and each one's turn direction:
  // the low ring's lobe goes one way, the high ring's the other (round 29).
  const RINGS = [['lanternLow', 1], ['lanternHigh', -1]];
  // Fill geometry. The garland runs y 2.2..11.75; h maps the follower m onto
  // that span with a little headroom either side, so a quiet tower still shows
  // a low fill and a loud one fills to the gallery.
  const H_MIN = 2.2;
  const H_SPAN = 9.7;
  const EDGE = 0.7;   // soft transition width at the fill line (metres)
  const DIM = 0.45;   // bulb multiplier above the fill line
  const GAIN = 1.25;  // extra multiplier below it (peak = DIM + GAIN = 1.7)
  // Follower time constants (seconds): rise fast, fall slow.
  const TAU_RISE = 0.12;
  const TAU_FALL = 0.55;
  // The beam's turn during a scored song (round 28 step 4): one revolution per
  // 16 beats — never less than 7 s — reached by changing the beam's SPEED over
  // 1 s (beam.js keeps the angle continuous), colour 60% toward the melody.
  const BEAM_BEATS = 16;
  const BEAM_MIN_PERIOD = 7;
  const MELODY_MIX = 0.6;

  let m = 0;        // the fill follower, 0..1, easing toward L
  let lastT = null; // last update time, for this frame's dt

  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

  // Fill height for a follower value m (also the public readout).
  function fillHeight(mv) {
    return H_MIN + H_SPAN * (0.2 + 0.8 * mv);
  }

  // One frame: ease m toward L, then paint both tower zones' shapes — the
  // round-28 meter still fills (0.2 of it) with the movement riding on top.
  // P is the beat position (score-beat index + fraction) and `move` the
  // section's movement (round 31: scoreShow picks it with moveForSection —
  // it changes only with the section, never within it). dt comes from the
  // song time the caller passes (scoreShow paces against song time). No
  // clamp: the exponential step is bounded — m only ever moves toward L, so
  // it can never overshoot or leap out of range even after a stall.
  function update(t, L, P = 0, move = 'stripe') {
    const dt = lastT === null ? 0 : Math.max(0, t - lastT);
    lastT = t;
    const tau = L >= m ? TAU_RISE : TAU_FALL;
    m += (L - m) * (1 - Math.exp(-dt / tau));
    const h = fillHeight(m);
    const ride = 0.5 + 1.7 * m;
    for (const z of ZONES) {
      const strand = z === 'lighthouse' ? 0 : 1;
      lightShow.setZoneShape(z, (pos) => {
        const k = (h - pos.y) / EDGE + 0.5;
        const meter = DIM + GAIN * (k < 0 ? 0 : k > 1 ? 1 : k);
        const ang = Math.atan2(pos.z - LH.z, pos.x - LH.x);
        return meter * 0.2 + ride * moveValue(move, P, pos.y, ang, strand);
      });
    }
    // Round 29: the lantern rings chase the beat — a lobe circles each ring
    // (low one with dir +1, high one with −1) and on every fourth beat the
    // whole ring flashes (hit). The lens rides the meter too: steady strength
    // 0.75 + 0.5*m plus a per-fourth-beat kick; the announcement still
    // multiplies on top (beam.js).
    const frac = P - Math.floor(P);
    const onBeat = Math.floor(P) % 4 === 0;
    const ringHit = onBeat ? Math.exp(-3 * frac) : 0;
    for (const [z, d] of RINGS) {
      lightShow.setZoneShape(z, (pos) => {
        const ang = Math.atan2(pos.z - LH.z, pos.x - LH.x);
        return 0.15 + (1.0 + 1.8 * m) * bump(2 * (ang - d * 2 * Math.PI * P / 4)) + 1.8 * m * ringHit;
      });
    }
    if (beam) beam.setLens(0.75 + 0.5 * m, onBeat ? 1.2 * m * Math.exp(-4 * frac) : 0);
  }

  // Jump the meter straight to a loudness. scoreShow calls this on a seek so
  // the tower starts at the new position's loudness instead of easing over from
  // wherever the old position left it.
  function snap(L) {
    m = clamp01(L);
    lastT = null;
  }

  // A fresh start (song start / stop): no follower memory. The shapes go with
  // scoreShow.stop's clearZoneShapes; this only resets m and the clock.
  function reset() {
    m = 0;
    lastT = null;
  }

  // A new song part (round 28 step 5): the tower announces it — the lens blazes
  // to 3× and falls back over 1.2 s (the beam owns the envelope); scoreShow
  // holds the house sweep 0.15 s behind it. Round 29: together with the lens
  // flash both lantern rings get one pulse.
  function announce() {
    if (beam) beam.announce();
    for (const [z] of RINGS) {
      lightShow.pulseZone(z, [1.5, 1.4, 1.2], { duration: 1.2, brightness: 2.0, attack: 0.3 });
    }
  }

  // One frame of the beam's turn: the target rate from the song's beat grid,
  // this frame's melody colour, and the loudness the beam's opacity follows
  // (0.3 s smoothing inside beam.js). scoreShow calls this every frame of a
  // scored song; the beam owns the 1 s ramp and the continuous angle.
  function beamFrame(spb, melody, L = null) {
    if (!beam) return;
    beam.setRate((Math.PI * 2) / Math.max(BEAM_BEATS * spb, BEAM_MIN_PERIOD));
    beam.tint(melody, MELODY_MIX);
    beam.setLoud(L);
  }

  // Outside a scored song the beam goes home: the round-12 clock turn, warm
  // white (beam.home ramps the speed back over the same 1 s).
  function beamHome() {
    if (beam) beam.home();
  }

  return {
    update,
    snap,
    reset,
    announce,
    beamFrame,
    beamHome,
    get m() { return m; },
    get fill() { return fillHeight(m); },
  };
}
