// people/motion.js — walker kinematics, fully analytic in t so the check
// script can sample any instant and the feet never slide: the leg phase is
// derived from distance travelled, and the stroll speed equals
// stepLength × steps-per-second by construction. Turns at the path ends ease
// the yaw through a half circle while the speed eases to zero.
const smooth = (u) => u * u * (3 - 2 * u);

// leg swing amplitude; step length follows from hip-to-boot length
export const SWING = 0.28;
export function stepLen(s) {
  return 2 * 0.8 * s * Math.sin(SWING); // hip ≈ 0.86·s, boot sole at 0
}

// One leg's gait cycle, q = 0 at heel strike. During stance (q < π) the foot
// travels straight back at exactly walking speed, so a planted foot never
// slides; swing (q ≥ π) returns it on a smoothstep. The hip angle follows the
// foot over thigh + shin reach (0.66·s — the boot stays level, so the boot's
// own length does not reach); the knee bends backward, peaking mid-swing, and
// is scaled by (0.35 + 0.65·amp) so turning is two small steps in place.
export function legGait(travel, s, phase0, st) {
  const U = st.step / 2, L = 0.66 * s;
  const TAU = 2 * Math.PI;
  const q = ((Math.PI * travel / st.step + phase0 + st.extra) % TAU + TAU) % TAU;
  let f = q < Math.PI ? U * (1 - 2 * q / Math.PI)
    : -U + 2 * U * smooth((q - Math.PI) / Math.PI);
  f *= st.amp;
  const hip = Math.asin(Math.max(-1, Math.min(1, f / L)));
  const knee = 0.95 * Math.max(0, Math.cos(q - 1.5 * Math.PI)) ** 1.5
    * (0.35 + 0.65 * st.amp);
  return { hip, knee, f, stance: q < Math.PI };
}

// state of one walker at time t: position, yaw, distance travelled, speed,
// plus the gait shaping: step (a whole lap is a whole number of strides),
// amp (0 while turning, ramping in near the path ends) and extra (the half
// turn added to the leg phase while turning, so the legs shuffle in place)
export function walkState(w, t) {
  const L = Math.abs(w.b - w.a);
  const T1 = L / w.v, Tt = w.turn;
  const T = 2 * T1 + 2 * Tt;
  const tc = ((t % T) + T) % T;
  const step = L / Math.round(L / stepLen(w.h / 1.7));
  // yaw of the +axis direction (figure faces −z at yaw 0)
  const yawPlus = w.axis === 'x' ? -Math.PI / 2 : Math.PI;
  const ampAt = (along) => smooth(Math.min(1, Math.min(along, L - along) / 0.4));
  let along, yaw, speed, travel, amp, extra;
  if (tc < T1) {                       // walking a → b
    along = w.v * tc; yaw = yawPlus; speed = w.v; travel = along;
    amp = ampAt(along); extra = 0;
  } else if (tc < T1 + Tt) {          // turning at b
    const p = (tc - T1) / Tt;
    along = L; yaw = yawPlus + Math.PI * smooth(p); speed = 0; travel = L;
    amp = 0; extra = 2 * Math.PI * smooth(p);
  } else if (tc < 2 * T1 + Tt) {      // walking b → a
    const u = tc - T1 - Tt;
    along = L - w.v * u; yaw = yawPlus + Math.PI; speed = w.v;
    travel = L + w.v * u;
    amp = ampAt(along); extra = 0;
  } else {                            // turning at a
    const p = (tc - 2 * T1 - Tt) / Tt;
    along = 0; yaw = yawPlus + Math.PI + Math.PI * smooth(p);
    speed = 0; travel = 2 * L;
    amp = 0; extra = 2 * Math.PI * smooth(p);
  }
  const dir = w.b >= w.a ? 1 : -1;
  const x = w.axis === 'x' ? w.a + along * dir : w.fixed + w.lane;
  const z = w.axis === 'z' ? w.a + along * dir : w.fixed + w.lane;
  return { x, z, yaw, travel, speed, along, step, amp, extra };
}

// arm swing from distance travelled, in cosine phase with the legs (the left
// foot is furthest forward at phase 0); the leg gait lives in legGait above
export function swingAngles(travel, s, phase0, st) {
  const ph = Math.PI * travel / st.step + phase0 + st.extra;
  const a = SWING * 0.7 * Math.cos(ph) * st.amp;
  return { armL: -a, armR: a };
}

// the dog trots a stride ahead of its owner on the same path, diagonal gait
export function dogState(w, dog, t) {
  const st = walkState(w, t);
  const fx = w.axis === 'x' ? Math.sign(Math.cos(st.yaw)) : 0;
  // forward unit vector from the yaw: (−sin yaw, −cos yaw) in (x, z)
  const fwdX = -Math.sin(st.yaw), fwdZ = -Math.cos(st.yaw);
  const sideX = -fwdZ, sideZ = fwdX;
  return {
    x: st.x + fwdX * dog.ahead + sideX * dog.side,
    z: st.z + fwdZ * dog.ahead + sideZ * dog.side,
    yaw: st.yaw,
    travel: st.travel + dog.ahead,
    speed: st.speed,
  };
}

// dog legs: diagonal pairs (front-left + back-right together)
export function dogSwing(travel) {
  const ph = Math.PI * travel / 0.30;
  const a = 0.5 * Math.sin(ph);
  return { fl: a, br: a, fr: -a, bl: -a };
}
