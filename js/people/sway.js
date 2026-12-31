// sway.js — the carolers' beat-locked sway. musicShow serves beatPhase: the
// number of score beats passed plus the fraction of the way to the next one
// (null unless a scored song is playing). The sway is
// amp * sin(PI * phase + 0.35 * caroler number) — one sway to each side per
// beat pair. Above FAST bpm the phase is halved so fast songs don't look
// rushed. When the phase appears or goes away the beat sway and the free
// 1.9 s sway cross-fade over BLEND seconds so nobody jumps.
const AMP = 0.035; // the carolers' sway amplitude (radians)
const BLEND = 1;   // seconds to cross-fade between the two sways
const FAST = 110;  // bpm above which the beat phase is halved

// The phase at song time t: beats passed (the current one included) plus the
// fraction of the way to the next. Continuous across every beat — as t passes
// a beat the count goes up by one exactly as the fraction wraps to zero.
// Before the first beat the phase extrapolates backwards on the first gap so
// the sway does not jump when the first beat lands; after the last beat it
// holds its final value.
function beatPhase(beats, t) {
  const n = beats.length;
  if (!n) return 0;
  if (t < beats[0]) return 1 + (t - beats[0]) / (n > 1 ? beats[1] - beats[0] : 1);
  let i = -1;
  while (i + 1 < n && beats[i + 1] <= t) i++;
  if (i + 1 >= n) return n;
  return i + 1 + (t - beats[i]) / (beats[i + 1] - beats[i]);
}

// The song's tempo in bpm from its own beat times (0 when undecidable).
function tempo(beats) {
  const n = beats.length;
  return n > 1 ? (60 * (n - 1)) / (beats[n - 1] - beats[0]) : 0;
}

// The phase musicShow's beatPhase getter serves: the song's own phase,
// halved above FAST bpm so the sway doesn't look rushed.
export function showPhase(beats, t) {
  const ph = beatPhase(beats, t);
  return tempo(beats) > FAST ? ph / 2 : ph;
}

// One instance for the whole town: the cross-fade state is per show, not per
// caroler. angle(st, t, beat) returns this frame's sway angle for one
// caroler stand: a blend of the free 1.9 s sway (what the other standers
// still do) and the beat sway, held constant while blending out.
export const beatSway = (() => {
  let blend = 0; // 0 = free sway, 1 = beat sway
  let phase = 0; // last beat phase (held while blending out)
  let lastT = null;
  return {
    angle(st, t, beat) {
      const dt = lastT === null ? 0 : t - lastT;
      lastT = t;
      if (beat !== null) phase = beat;
      blend = Math.max(0, Math.min(1, blend + (beat === null ? -dt : dt) / BLEND));
      const free = AMP * Math.sin((t * Math.PI * 2) / 1.9 + st.phase);
      const n = +st.plan.name.split('-')[1]; // caroler-1..4
      const locked = AMP * Math.sin(Math.PI * phase + 0.35 * n);
      return free + (locked - free) * blend;
    },
  };
})();
