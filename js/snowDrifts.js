// snowDrifts.js — the snow that lies on the ground: a shallow uneven cover,
// drifts banked against walls and trees, low ploughed banks along the trodden
// paths, and flat trodden snow where people walk (they stand at y 0).
import * as THREE from 'three';
import { snowNoise } from './snowShapes.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// building footprints (x0, x1, z0, z1): drifts bank against these
const WALLS = [
  [21.2, 28.8, -4.2, 2], [-13.3, -5.1, 2, 8.2], [5.6, 13.6, -3.4, 3.3],
  [11.9, 19.9, 9.9, 16.5], [-25.2, -20.2, 12, 19.6], [-29.5, -22.3, 0.1, 6.3],
  [-18.6, -11.6, 15.2, 21.4], [21, 27, 19, 25], [-4.1, 4.1, 16.8, 28.1],
  [-29.7, -25.1, -10.3, -6.1], [-23.9, -19.9, -10.2, -6.6],
];
// wide cleared ground: Main Street, the lane, the quay, the shacks' yard
const CLEAR = [
  [-3.3, 3.3, -16, 15.4], [-29, -3.2, 5.9, 10], [-40, 40, -16, -11.5],
  [-29.5, -19.5, -12, -10.1], [13.2, 18.6, 8.6, 9.9], [-24.6, -20.9, 9.8, 12],
  [-16.2, -14, 13, 15.2], [23, 25, 16.8, 19], [16.2, 18.8, -12, -5.2], // the last: where the truck stands
];
// trodden paths, x0 z0 x1 z1 half width: doorstep to quay, and side tracks
export const PATHS = [
  [25, -5.6, 24.8, -11.6, 0.85], [9.6, -5, 9.4, -11.6, 0.8], [-9.2, -0.2, -9.5, -11.6, 0.85],
  [-9.4, -4.6, -1.9, -8.7, 0.6], [9.5, -8, 1.9, -9.7, 0.55], [-26, -0.1, -20.6, -5.2, 0.55],
  [-20.6, -5.2, -18.2, -11.6, 0.6],
  [-17, 7.4, -17, 3.2, 0.6], [-17, 3.2, -19.2, -8, 0.55],         // through the gate to the lane
  [-3.6, 8.05, -1.9, 8.05, 0.95],                                 // the lane into Main Street
  [1.9, 8, 15.9, 8, 0.8], [15.9, 8, 20.8, 8.2, 0.7], [20.8, 8.2, 23.6, 12, 0.7], [23.6, 12, 24, 17, 0.7], // the houses behind
  [16.2, 8, 15.1, -1.5, 0.6], [15.1, -1.5, 14.8, -11.6, 0.6],     // and down to the quay
];
// trodden patches round the people, the snowman and the props: x z radius
const SPOTS = [[24.4, -8.5, 1.3], [-11.8, -2.1, 1.7], [-10.1, -2.7, 1]];
// trunks of the common's spruces: a mound with a tail down the wind
const TRUNKS = [[-26.8, 21.8], [-23, 23.4], [-27.4, 14.8], [-17, 23.6], [-8.8, 23], [-7.2, 12.6]];

const distBox = (x, z, [x0, x1, z0, z1]) =>
  Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
const depthBox = (x, z, [x0, x1, z0, z1]) =>
  Math.min(x1 - x, x - x0, z1 - z, z - z0);
export function distPath(x, z, [x0, z0, x1, z1, hw]) {
  const dx = x1 - x0, dz = z1 - z0;
  const t = clamp(((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(x - x0 - t * dx, z - z0 - t * dz) - hw;
}

// Snow height at (x, z), metres above the trodden ground.
export function driftHeight(x, z) {
  const n = snowNoise(0.5 * x + 3, 0.5 * z), m = snowNoise(1.7 * x, 1.7 * z + 8);
  const wob = 0.35 * (snowNoise(1.1 * x, 1.1 * z + 20) - 0.5); // no ruler-straight edges
  let box = 9, q = 9;
  for (const c of CLEAR) box = Math.min(box, distBox(x, z, c));
  for (const p of PATHS) q = Math.min(q, distPath(x, z, p) + wob);
  for (const [sx, sz, r] of SPOTS) q = Math.min(q, Math.hypot(x - sx, z - sz) - r + 2 * wob);
  const clear = Math.min(ease(box / 0.9), ease(q / 0.55));

  let bank = 0;
  for (const w of WALLS) {
    const d = distBox(x, z, w);
    if (d < 3) bank = Math.max(bank, (0.2 + 0.5 * n) * Math.exp(-d / (0.45 + 0.5 * n)) * (0.85 + 0.3 * m));
  }
  for (const [tx, tz] of TRUNKS) {
    const u = x - tx, v = z - tz, along = u * 0.8 - v * 0.6, r = Math.hypot(u, v);
    if (r < 4) bank = Math.max(bank, 0.42 * Math.exp(-r / (along > 0 ? 1.3 : 0.7)));
  }
  const shovel = 0.2 * Math.exp(-(((q - 0.7) / 0.5) ** 2)) * (0.35 + 1.1 * m) * ease(box / 1.2);
  const swell = 0.34 * snowNoise(0.16 * x + 5, 0.27 * z + 0.05 * x) ** 2 * ease((z + 11) / 5);
  const cover = 0.05 + 0.09 * n + 0.06 * (m - 0.5);
  return Math.max(0, clear * (Math.max(bank, cover + swell) + shovel) - 0.02);
}

// One mesh on a grid that is fine in front of the houses and coarse behind.
export function buildSnowDrifts(scene, material) {
  const line = (a, mid, b, fine, coarse) => {
    const out = [];
    for (let v = a; v < mid; v += fine) out.push(v);
    for (let v = mid; v < b; v += coarse) out.push(v);
    return out.concat(b);
  };
  const xs = line(-31, 31, 38, 0.24, 0.5), zs = line(-12, 5, 31, 0.24, 0.42);
  for (let x = -31.5; x >= -38; x -= 0.5) xs.unshift(x);
  const NX = xs.length, NZ = zs.length, h = new Float32Array(NX * NZ);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const fade = ease(Math.min(xs[i] + 38, 38 - xs[i], 31 - zs[j]) / 4.5);
    h[j * NX + i] = driftHeight(xs[i], zs[j]) * fade;
  }
  const pos = [], idx = [], pointOf = new Map();
  const vert = (v) => { // neighbouring cells share their corner points
    if (!pointOf.has(v)) {
      pointOf.set(v, pos.length / 3);
      pos.push(xs[v % NX], h[v] > 0 ? h[v] : -0.04, zs[Math.floor(v / NX)]);
    }
    return pointOf.get(v);
  };
  for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) {
    const cx = (xs[i] + xs[i + 1]) / 2, cz = (zs[j] + zs[j + 1]) / 2;
    if (WALLS.some((w) => depthBox(cx, cz, w) > 0.5)) continue;
    const a = j * NX + i, b = a + 1, c = a + NX, d = c + 1;
    if (h[a] <= 0 && h[b] <= 0 && h[c] <= 0 && h[d] <= 0) continue;
    idx.push(vert(a), vert(c), vert(d), vert(a), vert(d), vert(b)); // faces up
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'snowDrifts';
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}
