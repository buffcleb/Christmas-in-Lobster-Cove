// boat/hull.js — the shape of a lobster boat. One smooth set of curves gives
// the shell, its thickness, the gunwale, the decks and everything painted on
// it. Local frame: waterline y 0, bow -z, stern +z, starboard +x.
import * as THREE from 'three';
import { skin } from '../harbor/kit.js';

// z, half beam, keel, sheer (the edge of the deck)
const K = [
  [4.70, 1.30, -0.30, 0.99], [3.60, 1.46, -0.46, 0.93], [2.00, 1.53, -0.54, 0.90], [0.20, 1.50, -0.52, 0.92],
  [-1.40, 1.36, -0.46, 1.00], [-2.80, 1.08, -0.38, 1.12], [-3.90, 0.64, -0.28, 1.27], [-4.86, 0.025, -0.16, 1.44],
];
export const STERN = K[0][0], BOW = K[K.length - 1][0], DECK = 0.58, WALL = 0.07;
const step = THREE.MathUtils.smoothstep;

// the three curves at z, smooth through all stations
function at(z) {
  let i = 0;
  while (i < K.length - 2 && z < K[i + 1][0]) i++;
  const a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(K.length - 1, i + 2)];
  const h = c[0] - b[0], t = (z - b[0]) / h, t2 = t * t, t3 = t2 * t;
  return [1, 2, 3].map((k) => {
    const m0 = i ? (c[k] - a[k]) / (c[0] - a[0]) * h : c[k] - b[k];
    const m1 = i < K.length - 2 ? (d[k] - b[k]) / (d[0] - b[0]) * h : c[k] - b[k];
    return (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c[k] + (t3 - t2) * m1;
  });
}
export const sheer = (z) => at(z)[2];
// a point of the shell's starboard side at station z and height y; grow moves it outward
export function shell(z, y, grow = 0) {
  const [beam, keel, top] = at(z);
  const u = Math.min(1, Math.max(0, (y - keel) / (top - keel)));
  const sharp = 1 - step(z, -4.8, -1.5);              // round bilge aft, a flared V at the bow
  const w = Math.sin(u * Math.PI / 2) ** 0.52 * (1 - sharp) + (0.5 * u + 0.5 * u ** 1.8) * sharp;
  const rake = 0.75 * (1 - step(z, -4.86, -2.6)) * (1 - u) ** 1.6; // the stem leans forward
  return [Math.max(0, beam * w + grow), y, z + rake];
}
const zs = (z0, z1, n) => Array.from({ length: n + 1 }, (_, i) => z0 + (z1 - z0) * i / n);
const flip = ([x, y, z]) => [-x, y, z];

export function hullShell() {
  const rows = zs(STERN, BOW, 34).map((z) => {
    const [, keel, top] = at(z), side = [];
    for (let j = 0; j <= 11; j++) side.push(shell(z, keel + (top - keel) * (j / 11) ** 1.35));
    return [...side.slice(1).reverse().map(flip), ...side];
  });
  return skin(rows);
}
export function transom() {
  const [, keel, top] = at(STERN), rows = [];
  for (let j = 0; j <= 10; j++) { const p = shell(STERN, top - (top - keel) * (j / 10) ** 0.8); rows.push([flip(p), p]); }
  return skin(rows, true);
}
// what is painted or nailed along both sides between two heights; proud: how far it stands out
export function band(z0, z1, y0, y1, proud, side, n = 24) {
  const uv = [], rows = zs(z0, z1, n).map((z, i) => {
    const lo = shell(z, y0(z), proud), hi = shell(z, y1(z), proud), t = i / n;
    uv.push(...(side > 0 ? [t, 0, t, 1] : [1 - t, 1, 1 - t, 0])); // a name reads left to right from outside
    return side > 0 ? [lo, hi] : [flip(hi), flip(lo)];
  });
  return skin(rows, false, uv);
}
// the inside of the bulwark, from the deck up to the sheer
export function lining(side) {
  const rows = zs(STERN - WALL, -4.5, 26).map((z) => {
    const p = [DECK - 0.02, (DECK + sheer(z)) / 2, sheer(z)].map((y) => shell(z, y, -WALL));
    return side > 0 ? p.reverse() : p.map(flip);
  });
  return skin(rows);
}
// a flat board bent along the sheer: x from the edge outward (a) and inward (b), y from the sheer
export function rail(a, b, y0, y1, side, z0 = STERN, z1 = BOW) {
  const rows = zs(z0, z1, 34).map((z) => {
    const s = sheer(z), out = shell(z, s, a)[0], inn = shell(z, s, -b)[0];
    const loop = [[out, s + y0, z], [out, s + y1, z], [inn, s + y1, z], [inn, s + y0, z], [out, s + y0, z]];
    return side > 0 ? loop : loop.map(flip).reverse();
  });
  return skin(rows, true);
}
// a deck that fills the hull between two stations, crowned in the middle
export function deck(z0, z1, y, crown = 0.03) {
  const rows = zs(z0, z1, 18).map((z) => {
    const h = typeof y === 'function' ? y(z) : y, w = shell(z, h, -WALL + 0.02)[0];
    return [-1, -0.6, -0.2, 0.2, 0.6, 1].map((k) => [k * w, h + crown * (1 - k * k), z]).reverse();
  });
  return skin(rows);
}
export const inside = (z, y = DECK) => shell(z, y, -WALL)[0];
