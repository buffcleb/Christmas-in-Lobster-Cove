// bareTrees.js — leafless hardwoods, thickets and dry grass. Limbs fork
// three or four times in real wood; the finest twigs are atlas fans.
import * as THREE from 'three';
import { mulberry32 } from './atlas.js';
import { TreeParts, WOOD, BIRCH, TWIG, GRASS, BERRY } from './parts.js';

// first = share of the height where the first limb leaves, spread = limb angle
export const BARE = {
  maple: { seed: 5, h: 10.5, trunk: 0.24, stems: 1, first: 0.24, limbs: 11, spread: 0.75, limb: 0.46, up: 0.35, kind: WOOD },
  oak: { seed: 9, h: 9.5, trunk: 0.32, stems: 1, first: 0.22, limbs: 10, spread: 1.1, limb: 0.58, up: 0.22, kind: WOOD, crook: 1.7 },
  birch: { seed: 15, h: 9, trunk: 0.1, stems: 3, first: 0.36, limbs: 7, spread: 0.6, limb: 0.26, up: 0.1, kind: BIRCH },
  thicket: { seed: 21, h: 1.5, trunk: 0.017, stems: 11, first: 0.3, limbs: 3, spread: 0.55, limb: 0.38, up: 0.3, kind: WOOD, splay: 0.5, berries: true },
};

export function bareGeometry(name, lod) {
  const o = BARE[name], P = new TreeParts(), rng = mulberry32(o.seed);
  const crook = 0.16 * (o.crook || 1), small = o.h < 3;

  // one wandering limb; returns its points
  const grow = (from, dir, len, n) => {
    const pts = [from.clone()], d = dir.clone(), step = len / n;
    for (let i = 0; i < n; i++) {
      d.x += crook * (rng() - 0.5) * 2; d.z += crook * (rng() - 0.5) * 2; d.y += o.up * 0.35 + crook * (rng() - 0.5);
      d.normalize();
      pts.push(pts[i].clone().addScaledVector(d, step));
    }
    return pts;
  };
  const turned = (dir, angle) => { // dir bent away by angle, to a random side
    const s = new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).cross(dir).normalize();
    return dir.clone().multiplyScalar(Math.cos(angle)).addScaledVector(s, Math.sin(angle)).normalize();
  };
  const fans = (pts, b, out, size) => { // twig fans at the end and along a limb
    const n = lod === 2 ? 1 : 2, last = pts.length - 1, r = [rng(), rng(), rng(), rng()];
    for (let k = 0; k < n; k++) {
      const at = pts[last - k], dir = at.clone().sub(pts[Math.max(0, last - k - 1)]).normalize();
      if (k) dir.copy(dir.clone().multiplyScalar(0.7).add(new THREE.Vector3(r[0] - 0.5, 0.35, r[1] - 0.5))).normalize();
      const side = new THREE.Vector3(r[2] - 0.5, 0.2, r[3] - 0.5).cross(dir).normalize();
      if (k) side.cross(dir).normalize();
      const l = size * (lod === 2 ? 1.5 : 1);
      P.strip([at, at.clone().addScaledVector(dir, l)], 0.5 * l, 0.15, 2, b, { out0: out, side, kind: TWIG, dark: 0.8 });
    }
  };
  const limb = (from, dir, len, r, depth, b, out) => {
    const n = depth > 1 ? 4 : 3, pts = grow(from, dir, len, lod === 0 ? n : 2);
    if (!(lod === 2 && depth < 2)) P.tube(pts, r, r * 0.45, [depth > 1 ? 5 : 3, 3, 3][lod], b, o.kind === BIRCH && depth > 1 ? BIRCH : WOOD, out);
    if (depth === 0 || (lod && depth === 1)) { fans(pts, b, out + len, small ? 0.42 * o.h : (lod ? 1.5 : 0.95) * Math.max(0.6, len * 0.55)); return; }
    const kids = depth > 1 ? 4 : 3;
    for (let k = 0; k < kids; k++) {
      const s = k === kids - 1 ? 1 : 0.35 + 0.6 * (k + rng() * 0.6) / kids;
      const at = pts[Math.max(1, Math.round(s * (pts.length - 1)))];
      const away = turned(dir, k === kids - 1 ? 0.25 : 0.55 + 0.4 * rng()); away.y += 0.18;
      limb(at, away.normalize(), len * (0.62 - 0.22 * s + 0.12 * rng()), r * (0.62 - 0.2 * s), depth - 1, b, out + len * s);
    }
  };

  for (let s = 0; s < o.stems; s++) {
    const a = s * 2.4 + rng(), lean = o.stems > 1 ? (o.splay || 0.13) * (0.5 + rng()) : 0.04, h = o.h * (o.stems > 1 ? 0.75 + 0.3 * rng() : 1);
    const stem = { id: o.stems > 1 ? rng() : -1, y: 0, shade: rng(), len: h };
    const off = o.stems > 1 ? (small ? 0.12 : 0.22) : 0, pts = [], N = lod ? 4 : 8, w1 = rng() * 6, w2 = rng() * 6;
    for (let i = 0; i <= N; i++) {
      const t = i / N, wob = 0.022 * h * (o.crook || 1);
      pts.push(new THREE.Vector3(Math.cos(a) * (off + lean * h * t * (0.6 + 0.4 * t)) + wob * (Math.sin(4 * t + w1) - Math.sin(w1)),
        h * 0.92 * t - (i ? 0 : 0.3), Math.sin(a) * (off + lean * h * t * (0.6 + 0.4 * t)) + wob * (Math.sin(3.3 * t + w2) - Math.sin(w2))));
    }
    if (!small || lod < 2) P.tube(pts, o.trunk, o.trunk * 0.12, small ? 3 : [9, 5, 3][lod], stem, o.kind);
    if (small && lod === 2) { fans([pts[0], pts[1]], stem, 0, 0.62 * h); continue; } // far off: one fan per stem
    fans(pts, stem, 0, small ? 0.4 * h : 1.1);
    for (let i = 0; i < o.limbs; i++) {
      const f = (i + 0.7 * rng()) / o.limbs, t = o.first + (0.94 - o.first) * f, la = i * 2.4 + rng() * 0.9 + s;
      const k = Math.min(N - 1, Math.floor(t * N)), at = pts[k].clone().lerp(pts[k + 1], t * N - k);
      const tilt = o.spread * (1 - 0.45 * f), dir = new THREE.Vector3(Math.cos(la) * Math.sin(tilt), Math.cos(tilt), Math.sin(la) * Math.sin(tilt));
      const len = h * o.limb * (1 - 0.62 * f) * (0.75 + 0.45 * rng());
      const b = stem.id < 0 ? { id: rng(), y: at.y, shade: rng(), len } : stem;
      limb(at, dir, len, Math.max(0.006, o.trunk * (0.42 - 0.26 * f)), small ? 0 : 2, b, 0);
      if (o.berries && lod === 0) for (let q = 0; q < 5; q++) { // winterberries: tiny red beads
        const c = at.clone().addScaledVector(dir, len * (0.5 + 0.7 * rng()));
        c.x += 0.1 * (rng() - 0.5); c.z += 0.1 * (rng() - 0.5);
        P.tube([c, c.clone().add(new THREE.Vector3(0, 0.03, 0))], 0.017, 0.012, 4, b, BERRY);
      }
    }
  }
  return P.geometry();
}

// dry grass standing through the snow
export function grassGeometry(lod) {
  const P = new TreeParts(), rng = mulberry32(31), n = [34, 16, 7][lod];
  for (let i = 0; i < n; i++) {
    const a = rng() * 6.28, r = 0.2 * Math.sqrt(rng()), h = 0.35 + 0.45 * rng(), lean = 0.12 + 0.4 * rng();
    const at = new THREE.Vector3(Math.cos(a) * r, -0.05, Math.sin(a) * r), pts = [];
    for (let j = 0; j <= (lod ? 1 : 2); j++) {
      const t = j / (lod ? 1 : 2);
      pts.push(new THREE.Vector3(at.x + lean * h * t * t * 0.85 + 0.06 * Math.cos(a) * t, at.y + h * t * (1 - 0.25 * lean * t), at.z - lean * h * t * t * 0.4 + 0.06 * Math.sin(a) * t));
    }
    P.tube(pts, 0.007 * (1 + lod), 0.002, 3, { id: rng(), y: 0, shade: rng(), len: h }, GRASS);
  }
  return P.geometry();
}
