// conifers.js — evergreen archetypes. Every level of detail grows from the
// same branch list, so a tree keeps its shape when its detail changes.
import * as THREE from 'three';
import { mulberry32 } from './atlas.js';
import { TreeParts, SPRAY } from './parts.js';

// h height, r crown radius, base bare trunk (share of h), whorls of n branches,
// rise = angle of the top and bottom branches, sag/lift = curve of a branch
export const CONIFERS = {
  spruce: { seed: 11, h: 10.5, r: 2.35, base: 0.1, whorls: 23, n: 7, rise: [0.75, -0.2], sag: 0.36, lift: 0.2, shape: 0.8, wide: 0.33, row: 0, trunk: 0.19 },
  old: { seed: 23, h: 13.5, r: 2.9, base: 0.2, whorls: 24, n: 6, rise: [0.6, -0.34], sag: 0.4, lift: 0.26, shape: 0.66, wide: 0.31, row: 0, trunk: 0.27, dead: 7 },
  fir: { seed: 37, h: 8, r: 1.5, base: 0.05, whorls: 23, n: 7, rise: [0.85, 0.02], sag: 0.2, lift: 0.1, shape: 0.85, wide: 0.36, row: 0, trunk: 0.12 },
  windblown: { seed: 41, h: 8.2, r: 2.3, base: 0.16, whorls: 17, n: 6, rise: [0.5, -0.24], sag: 0.36, lift: 0.18, shape: 0.6, wide: 0.32, row: 0, trunk: 0.17, wind: 0.5, dead: 5, broken: true },
  pine: { seed: 53, h: 14, r: 3.5, base: 0.3, whorls: 11, n: 5, rise: [0.95, 0.12], sag: 0.12, lift: 0.22, shape: 0.45, wide: 0.36, row: 1, trunk: 0.27, dead: 6 },
  sapling: { seed: 67, h: 2.1, r: 0.72, base: 0.03, whorls: 8, n: 5, rise: [0.8, 0], sag: 0.35, lift: 0.1, shape: 0.9, wide: 0.36, row: 0, trunk: 0.03 },
  juniper: { seed: 71, h: 0.85, r: 0.95, base: 0, whorls: 5, n: 9, rise: [1.2, 0.2], sag: 0.25, lift: 0.05, shape: 0.35, wide: 0.34, row: 0, trunk: 0.03 },
};

const clamp01 = (v) => Math.min(0.985, Math.max(0, v));

function branchList(o) {
  const rng = mulberry32(o.seed), out = [];
  let spin = rng() * 6;
  for (let w = 0; w < o.whorls; w++) {
    const f0 = (w + 0.2) / o.whorls; // 0 lowest whorl, 1 the top
    const n = Math.max(3, Math.round(o.n * (0.8 + 0.5 * rng()) * (1 - 0.35 * f0)));
    spin += 1.1 + rng();
    for (let i = 0; i < n; i++) {
      const f = clamp01(f0 + (rng() - 0.35) * 1.1 / o.whorls);
      const a = spin + (i + 0.6 * (rng() - 0.5)) / n * Math.PI * 2;
      // the lowest branches are shorter: shaded out
      let len = o.r * Math.pow(1 - f, o.shape) * (0.68 + 0.5 * rng()) * Math.min(1, 0.72 + 2.4 * f);
      if (o.wind) len *= 1 + o.wind * Math.cos(a - 0.64);
      if (o.broken && f > 0.9) len *= 1.5;
      out.push({ f, a, len: Math.max(len, 0.07 * o.r), y: o.h * (o.base + (1 - o.base) * f),
        rise: o.rise[1] + (o.rise[0] - o.rise[1]) * Math.pow(f, 1.3) + 0.22 * (rng() - 0.5),
        id: rng(), shade: rng(), roll: rng(), dead: false });
    }
  }
  for (let i = 0; i < (o.dead || 0); i++) // bare stubs below the crown
    out.push({ f: 0, a: rng() * 6.28, len: o.r * (0.2 + 0.4 * rng()), y: o.h * o.base * (0.35 + 0.7 * rng()), rise: -0.1 - 0.3 * rng(), id: rng(), shade: 0.2, roll: rng(), dead: true });
  return out;
}

// n + 1 points along a branch: out and up, sagging, the tip lifting again
function curve(b, o, n, s0 = 0, s1 = 1) {
  const pts = [], cx = Math.cos(b.a), cz = Math.sin(b.a);
  for (let i = 0; i <= n; i++) {
    const s = s0 + (s1 - s0) * i / n;
    const out = b.len * s * Math.cos(b.rise * (1 - 0.3 * s));
    const y = b.y + b.len * (Math.sin(b.rise) * s - o.sag * s * s + o.lift * s * s * s * s);
    pts.push(new THREE.Vector3(cx * out, Math.max(0.02, y), cz * out));
  }
  return pts;
}

// one point on every living branch, at the share of its length that at(i) gives
export function branchPoints(name, at) {
  const o = CONIFERS[name];
  return branchList(o).filter((b) => !b.dead).map((b, i) => curve(b, o, 1, 0, at(i))[1]);
}

export function coniferGeometry(name, lod) {
  const o = CONIFERS[name], P = new TreeParts(), rng = mulberry32(o.seed + 5);
  const bend = 0.012 * o.h, top = o.broken ? 0.95 : 1.0, trunk = [];
  const N = [7, 4, 2][lod];
  for (let i = 0; i <= N; i++) {
    const t = (i / N) ** 1.5; // rings closer together at the foot
    trunk.push(new THREE.Vector3(bend * Math.sin(3 * t + o.seed), o.h * top * t - 0.3 * (1 - t), bend * Math.sin(2.3 * t)));
  }
  P.tube(trunk, o.trunk, 0.012 + 0.0008 * o.h, [9, 6, 3][lod], { id: -1, y: 0, shade: 0.5, len: 1 });

  branchList(o).forEach((b, i) => {
    if (lod === 2 && (i % 2 || b.dead)) return;
    if (lod === 0 || (lod === 1 && b.dead)) {
      const r = 0.012 + 0.017 * b.len;
      P.tube(curve(b, o, b.dead ? 2 : 3, 0, b.dead ? 1 : 0.8), r, 0.35 * r, 3, b);
    }
    if (b.dead) return;
    const w = b.len * o.wide * (0.85 + 0.4 * b.roll) + 0.05;
    if (lod === 2) { // half the branches, each wider
      P.strip(curve(b, o, 1, 0.02, 1), w * 1.65, 0.5, o.row, b, { dark: 0.5 });
      return;
    }
    P.strip(curve(b, o, lod ? 2 : 4, 0.03, 1), w, 0.42, o.row, b);
    // side sprays leave the branch at an angle and hang a little lower
    const count = lod ? 2 : Math.min(7, 3 + Math.round(b.len * 1.7));
    const main = curve(b, o, 12);
    for (let k = 0; k < count; k++) {
      const t = lod ? 0.3 + 0.28 * k : 0.16 + 0.66 * (k + 0.5 * rng()) / count, sideOf = (k + i) % 2 ? 1 : -1;
      const at = main[Math.round(t * 12)], len = b.len * (0.62 - 0.4 * t) * (0.8 + 0.4 * rng()) * (lod ? 1.15 : 1);
      const a = b.a + sideOf * (0.75 + 0.3 * rng()), drop = 0.1 + 0.3 * rng(), pts = [];
      for (let j = 0, J = lod ? 1 : 2; j <= J; j++) {
        const s = j / J;
        pts.push(new THREE.Vector3(at.x + Math.cos(a) * len * s, Math.max(0.01, at.y - 0.02 - len * (drop * s + 0.18 * s * s)), at.z + Math.sin(a) * len * s));
      }
      P.strip(pts, len * o.wide * (lod ? 1.25 : 1.05) + 0.03, 0.5, o.row, b, { out0: b.len * t, kind: SPRAY });
    }
    // real pads of snow on the stronger branches of near trees
    if (lod === 0 && b.len > 0.3 * o.r && b.roll > 0.4) {
      const s0 = 0.12 + 0.15 * b.shade, s1 = s0 + 0.25 + 0.2 * b.roll; // the flat part, not the hanging tip
      P.pad(curve(b, o, 4, s0, s1), w * (0.08 + 0.1 * b.shade), 0.02 + 0.014 * b.len, b, b.len * s0);
    }
  });

  if (!o.broken && lod < 2) for (let k = 0; k < 3; k++) { // the leader: upright sprays round the tip
    const a = k * 2.1, b = { id: -1, y: o.h, shade: 0.5, len: 0.3 }, l = 0.055 * o.h;
    P.strip([new THREE.Vector3(0, o.h - l, 0), new THREE.Vector3(0, o.h + 0.35 * l, 0)], 0.12 * l + 0.04, 0, o.row, b,
      { side: new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), t0: 0.55 });
  }
  return P.geometry();
}
