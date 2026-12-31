// wonders/smooth.js — one seamless skin over a few rounded limbs, for animals:
// the limbs melt into each other like clay, a fine grid finds the surface.
// limbs: [ax, ay, az, bx, by, bz, radius at a, at b, flatness in z, melt];
// only the side z >= 0 is given, the other one mirrors it.
import * as THREE from 'three';

export function smoothBody(limbs, [x0, y0, z0], [x1, y1, z1], step, coat) {
  const ls = limbs.map(([ax, ay, az, bx, by, bz, ra, rb, flat = 1, melt = 0.04]) => { const ux = bx - ax, uy = by - ay, uz = bz - az; return { ax, ay, az, ux, uy, uz, ll: ux * ux + uy * uy + uz * uz, ra, rb, flat, melt }; });
  // how far from the skin, below 0 inside
  const field = (x, y, zz) => {
    const z = Math.abs(zz); let d = 9;
    for (const l of ls) {
      const px = x - l.ax, py = y - l.ay, pz = z - l.az, t = Math.min(1, Math.max(0, (px * l.ux + py * l.uy + pz * l.uz) / l.ll));
      const qz = (pz - t * l.uz) / l.flat, e = Math.sqrt((px - t * l.ux) ** 2 + (py - t * l.uy) ** 2 + qz * qz) - l.ra - (l.rb - l.ra) * t;
      const h = Math.max(l.melt - Math.abs(d - e), 0) / l.melt; d = Math.min(d, e) - h * h * l.melt / 4;
    }
    return d;
  };
  const nx = Math.ceil((x1 - x0) / step) + 1, ny = Math.ceil((y1 - y0) / step) + 1, nz = Math.ceil((z1 - z0) / step) + 1, v = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[at(i, j, k)] = field(x0 + i * step, y0 + j * step, z0 + k * step);
  // one point in every cell the skin passes through, at the middle of its cuts
  const own = new Int32Array(v.length).fill(-1), pos = [], tri = [], edges = [];
  for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) edges.push([a, a | b]);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let n = 0, sx = 0, sy = 0, sz = 0; const c = (q) => v[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))];
    for (const [a, b] of edges) { const va = c(a), vb = c(b); if (va < 0 === vb < 0) continue; const t = va / (va - vb); n++; sx += (a & 1) + t * ((b & 1) - (a & 1)); sy += (a >> 1 & 1) + t * ((b >> 1 & 1) - (a >> 1 & 1)); sz += (a >> 2) + t * ((b >> 2) - (a >> 2)); }
    if (n) { own[at(i, j, k)] = pos.length / 3; pos.push(x0 + (i + sx / n) * step, y0 + (j + sy / n) * step, z0 + (k + sz / n) * step); }
  }
  const quad = (a, b, c, d, turn) => { if (Math.min(a, b, c, d) < 0) return; if (turn) tri.push(a, c, b, a, d, c); else tri.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = v[at(i, j, k)] < 0;
    if (s !== v[at(i + 1, j, k)] < 0) quad(own[at(i, j - 1, k - 1)], own[at(i, j, k - 1)], own[at(i, j, k)], own[at(i, j - 1, k)], !s);
    if (s !== v[at(i, j + 1, k)] < 0) quad(own[at(i - 1, j, k - 1)], own[at(i - 1, j, k)], own[at(i, j, k)], own[at(i, j, k - 1)], !s);
    if (s !== v[at(i, j, k + 1)] < 0) quad(own[at(i - 1, j - 1, k)], own[at(i, j - 1, k)], own[at(i, j, k)], own[at(i - 1, j, k)], !s);
  }
  const nor = [], col = [], e = 0.004;
  for (let i = 0; i < pos.length; i += 3) {
    const [x, y, z] = pos.slice(i, i + 3), gx = field(x + e, y, z) - field(x - e, y, z), gy = field(x, y + e, z) - field(x, y - e, z), gz = field(x, y, z + e) - field(x, y, z - e), l = Math.hypot(gx, gy, gz) || 1;
    nor.push(gx / l, gy / l, gz / l); col.push(...coat(x, y, z, gy / l));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(tri);
  return g;
}
