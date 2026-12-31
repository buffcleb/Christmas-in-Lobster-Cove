// walk/player.js — a person on foot: speed that builds up and dies away,
// sliding along walls, stairs and slopes under the feet, never off the map.
// Knows nothing of keys or cameras: give it wishes, read back where it is.
import { BODY } from './ground.js';

export const EYE = 1.62, WALK = 1.75, BRISK = 3.4; // metres, metres per second
const PITCH = 1.35;

export function createPlayer(ground, { others = () => [] } = {}) {
  const me = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, speed: 0, travel: 0, step: 0 };
  const safe = { x: 0, y: 0, z: 0 };
  let vx = 0, vz = 0, stuck = 0, feet = 0; // feet: the floor itself; me.y follows it softly

  function place(x, z, yaw = me.yaw, pitch = 0) {
    const p = ground.nearest(x, z);
    if (!p) return false;
    me.x = safe.x = p.x; me.z = safe.z = p.z; me.y = feet = safe.y = p.y;
    me.yaw = yaw; me.pitch = pitch; vx = vz = me.speed = 0; stuck = 0;
    return true;
  }

  // one short step; what stands in the way pushes sideways, so one slides on
  function step(dx, dz) {
    let x = me.x + dx, z = me.z + dz;
    for (let k = 0; k < 3; k++) {
      const c = ground.room(x, z);
      if (c >= BODY) break;
      const gx = ground.room(x + 0.1, z) - ground.room(x - 0.1, z), gz = ground.room(x, z + 0.1) - ground.room(x, z - 0.1), l = Math.hypot(gx, gz);
      if (l < 1e-4) break;
      x += gx / l * (BODY - c); z += gz / l * (BODY - c);
    }
    for (const o of others()) { // other people
      const ox = x - o.x, oz = z - o.z, d = Math.hypot(ox, oz), r = 0.55;
      if (d < r && d > 1e-3 && Math.abs(o.y - feet) < 1) { x += ox / d * (r - d); z += oz / d * (r - d); }
    }
    for (const [tx, tz] of [[x, z], [x, me.z], [me.x, z]]) {
      if (!ground.open(tx, tz, feet)) continue;
      const h = ground.heightAt(tx, tz, feet);
      if (Number.isNaN(h)) continue;
      me.x = tx; me.z = tz; feet = h;
      return true;
    }
    return false;
  }

  // wish: { forward, side: -1..1, turn, look: radians, brisk }
  function update(dt, wish) {
    me.yaw = (me.yaw + wish.turn) % (2 * Math.PI);
    me.pitch = Math.max(-PITCH, Math.min(PITCH, me.pitch + wish.look));
    const l = Math.max(1, Math.hypot(wish.forward, wish.side)), top = wish.brisk ? BRISK : WALK;
    const f = wish.forward / l * top, s = wish.side / l * top, sin = Math.sin(me.yaw), cos = Math.cos(me.yaw);
    const k = 1 - Math.exp(-dt * (f || s ? 7 : 11));
    vx += (-sin * f + cos * s - vx) * k; vz += (-cos * f - sin * s - vz) * k;
    const x0 = me.x, z0 = me.z, want = Math.hypot(vx, vz) * dt;
    if (want > 1e-5) {
      const n = Math.ceil(want / 0.08);
      for (let i = 0; i < n; i++) if (!step(vx * dt / n, vz * dt / n)) break;
    }
    const went = Math.hypot(me.x - x0, me.z - z0);
    if (dt > 0) me.speed = went / dt;
    if (want > 1e-5 && went < want * 0.5) { const q = Math.max(0.2, went / want); vx *= q; vz *= q; } // a wall takes the speed
    me.y += (feet - me.y) * (1 - Math.exp(-dt * 12));
    me.travel += went;
    // held fast although trying to walk, in a place where nobody could stand: back to safety
    if (ground.open(me.x, me.z, feet) && ground.room(me.x, me.z) >= BODY) { safe.x = me.x; safe.y = feet; safe.z = me.z; }
    stuck = want > 0.2 * dt && went < 0.02 * dt && !ground.open(me.x, me.z, feet) ? stuck + dt : 0;
    if (stuck > 0.6 || !Number.isFinite(me.x + me.z + feet)) place(safe.x, safe.z, me.yaw, me.pitch);
    return went;
  }
  return { me, place, update, get feet() { return feet; } };
}
