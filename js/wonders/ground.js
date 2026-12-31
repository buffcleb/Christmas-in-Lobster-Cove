// wonders/ground.js — the floor of a wonder room, for walk/player.js: the same
// questions as walk/ground.js, answered by sums and not by a map.
import { BODY } from '../walk/ground.js';

// how far from the nearest wall or thing; blocks: { x, z, r } round, or
// { x, z, w, d } square; at: only for feet at about this height
const away = (b, x, z) => {
  if (b.r) return Math.hypot(x - b.x, z - b.z) - b.r;
  const dx = Math.abs(x - b.x) - b.w / 2, dz = Math.abs(z - b.z) - b.d / 2;
  return Math.hypot(Math.max(0, dx), Math.max(0, dz)) + Math.min(0, Math.max(dx, dz));
};

// inside(x, z): metres to the outer wall, below 0 outside of it.
// floor(x, z, y): how high the floor is there for someone at height y
export function roomGround({ inside, floor = () => 0, blocks = [] }) {
  const room = (x, z) => blocks.reduce((m, b) => Math.min(m, away(b, x, z)), inside(x, z));
  let level = 0; // where the feet were last: a winding stair has many floors over one spot
  return {
    room,
    heightAt: (x, z, y) => floor(x, z, y),
    open(x, z, y) {
      const h = floor(x, z, y), ok = room(x, z) >= BODY - 0.08 && Math.abs(h - y) < 0.5;
      if (ok) level = h;
      return ok;
    },
    nearest: (x, z) => ({ x, z, y: floor(x, z, level) }),
    from(y) { level = y; return this; },
    solid: () => false,
  };
}
export const box = (x0, x1, z0, z1) => (x, z) => Math.min(x - x0, x1 - x, z - z0, z1 - z);
export const round = (r, cx = 0, cz = 0) => (x, z) => r - Math.hypot(x - cx, z - cz);

// a winding stair round the middle: `up` metres a turn, from angle a0 (0 is
// +z, growing towards +x) at height 0 to the height `top`, flat before and after
export function winding({ up, a0 = 0, top }) {
  return (x, z, y) => {
    const a = ((Math.atan2(x, z) - a0) / (2 * Math.PI) % 1 + 1) % 1;
    return Math.max(0, Math.min(top, (a + Math.round(y / up - a)) * up));
  };
}
