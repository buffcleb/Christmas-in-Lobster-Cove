// walk/ground.js — asks the map from walk/scan.js: how high is the floor
// here, is there room to stand, and where is the nearest safe place.
import { AREA, BITS, CELL } from './scan.js';

export const BODY = 0.3; // half the width of a person in a winter coat

export function createGround({ floor, clear, full, nx, nz }) {
  const cell = (x, z) => {
    const gx = Math.floor((x - AREA.x0) / CELL), gz = Math.floor((z - AREA.z0) / CELL);
    return gx < 0 || gz < 0 || gx >= nx || gz >= nz ? -1 : gz * nx + gx;
  };
  // the floor between the four squares round a point; squares a storey higher
  // or lower than y (the ground beside a bridge) do not count
  function heightAt(x, z, y) {
    const u = (x - AREA.x0) / CELL - 0.5, v = (z - AREA.z0) / CELL - 0.5, gx = Math.floor(u), gz = Math.floor(v);
    let sum = 0, weight = 0;
    for (let k = 0; k < 4; k++) {
      const ix = gx + (k & 1), iz = gz + (k >> 1);
      if (ix < 0 || iz < 0 || ix >= nx || iz >= nz) continue;
      const h = floor[iz * nx + ix];
      if (Number.isNaN(h) || Math.abs(h - y) > 0.55) continue;
      const w = (k & 1 ? u - gx : 1 - u + gx) * (k >> 1 ? v - gz : 1 - v + gz) + 1e-4;
      sum += w * h; weight += w;
    }
    return weight ? sum / weight : NaN;
  }
  // metres to the next thing in the way (from the middles of the squares)
  function room(x, z) {
    const u = (x - AREA.x0) / CELL - 0.5, v = (z - AREA.z0) / CELL - 0.5, gx = Math.floor(u), gz = Math.floor(v);
    if (gx < 0 || gz < 0 || gx >= nx - 1 || gz >= nz - 1) return 0;
    const i = gz * nx + gx, a = u - gx, b = v - gz;
    return (clear[i] * (1 - a) + clear[i + 1] * a) * (1 - b) + (clear[i + nx] * (1 - a) + clear[i + nx + 1] * a) * b;
  }
  // can one stand at x z, coming from floor height y?
  function open(x, z, y) {
    const c = cell(x, z);
    return c >= 0 && Math.abs(floor[c] - y) < 0.5 && room(x, z) >= BODY - 0.08; // NaN fails too
  }
  // the nearest place with elbow room, for a start or a rescue
  function nearest(x, z, elbow = 0.5) {
    let best = null, near = Infinity;
    for (let i = 0; i < floor.length; i++) {
      if (clear[i] < elbow) continue;
      const cx = AREA.x0 + (i % nx + 0.5) * CELL, cz = AREA.z0 + (Math.floor(i / nx) + 0.5) * CELL, d = (cx - x) ** 2 + (cz - z) ** 2;
      if (d < near) { near = d; best = { x: cx, y: floor[i], z: cz }; }
    }
    return best;
  }
  // is there something at this very point? For what flies, not for feet
  function solid(x, y, z) {
    const c = cell(x, z), q = Math.floor((y - BITS.y0) / BITS.dy);
    return c >= 0 && q >= 0 && q < BITS.n && Boolean((full[q >> 5][c] >>> (q & 31)) & 1);
  }
  return { heightAt, room, open, nearest, solid };
}
