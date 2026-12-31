// atlas.js — the one picture every tree uses, drawn once in code. Three rows
// of 512 x 256: a spruce spray, a pine spray, a fan of bare twigs. The stem
// runs along x. red = brightness, green = where snow settles, blue = wood,
// alpha = cover.
import * as THREE from 'three';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const W = 512, H = 256, ROWS = 3;

export function treeAtlas() {
  const data = new Uint8Array(W * H * ROWS * 4);
  const rng = mulberry32(77);
  // a soft-edged line, r0 to r1 pixels thick, inside one row
  const line = (row, x0, y0, x1, y1, r0, r1, light, wood) => {
    const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1, pad = Math.max(r0, r1) + 1;
    const xa = Math.max(0, Math.floor(Math.min(x0, x1) - pad)), xb = Math.min(W - 1, Math.ceil(Math.max(x0, x1) + pad));
    const ya = Math.max(2, Math.floor(Math.min(y0, y1) - pad)), yb = Math.min(H - 3, Math.ceil(Math.max(y0, y1) + pad));
    for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
      const t = Math.min(1, Math.max(0, ((x - x0) * dx + (y - y0) * dy) / l2));
      const a = r0 + (r1 - r0) * t + 0.5 - Math.hypot(x - x0 - t * dx, y - y0 - t * dy);
      if (a <= 0) continue;
      const k = ((row * H + y) * W + x) * 4, c = Math.min(1, a) * 255;
      if (c < data[k + 3] * 0.6) continue;
      data[k] = light * (0.75 + 0.35 * t) * 200; data[k + 2] = wood * 255;
      data[k + 3] = Math.max(data[k + 3], c);
    }
  };
  const snow = (row, cx, cy, rx, ry) => { // a soft blob in the green channel
    for (let y = Math.max(0, Math.floor(cy - ry)); y < Math.min(H, cy + ry); y++)
      for (let x = Math.max(0, Math.floor(cx - rx)); x < Math.min(W, cx + rx); x++) {
        const d = 1 - Math.hypot((x - cx) / rx, (y - cy) / ry);
        const k = ((row * H + y) * W + x) * 4 + 1;
        if (d > 0) data[k] = Math.max(data[k], 255 * Math.min(1, 1.5 * d));
      }
  };
  const M = H / 2;

  // row 0, spruce: twigs swept forward, each thick with short needles
  const needles = (row, x0, y0, x1, y1, len, step) => {
    const L = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0);
    for (let s = 0; s < L; s += step) for (const side of [-1, 1]) {
      const b = a + side * (0.75 + 0.35 * rng()), n = len * (0.7 + 0.5 * rng()) * (1 - 0.35 * s / L);
      const x = x0 + (x1 - x0) * s / L, y = y0 + (y1 - y0) * s / L;
      line(row, x, y, x + Math.cos(b) * n, y + Math.sin(b) * n, 1.25, 0.6, 0.45 + 0.6 * rng(), 0);
    }
  };
  needles(0, 4, M, 500, M, 15, 3.4);
  for (let x = 14, i = 0; x < 470; x += 11 + 5 * rng(), i++) {
    const side = i % 2 ? 1 : -1, t = x / 512;
    const len = 118 * Math.min(1, 0.5 + 2.2 * t) * Math.pow(1 - t, 0.62) * (0.72 + 0.36 * rng());
    const a = side * (0.82 + 0.2 * rng()), x1 = x + Math.cos(a) * len, y1 = M + Math.sin(a) * len;
    needles(0, x, M, x1, y1, 12, 3.1);
    line(0, x, M, x1, y1, 1.3, 0.7, 0.5, 1);
    for (const f of [0.3, 0.62]) snow(0, x + (x1 - x) * f, M + (y1 - M) * f, 30, 22 - 10 * f);
  }
  line(0, 0, M, 490, M, 3.4, 1, 0.55, 1);
  for (let x = 20; x < 470; x += 22) snow(0, x, M + 8 * (rng() - 0.5), 34, 26 * (1 - x / 700));

  // row 1, pine: long soft needles in tufts at the twig ends
  const tuft = (x, y, a, r) => {
    for (let i = 0; i < 46; i++) {
      const b = a + (rng() + rng() - 1) * 1.9, n = r * (0.65 + 0.45 * rng());
      line(1, x, y, x + Math.cos(b) * n, y + Math.sin(b) * n, 1.2, 0.6, 0.5 + 0.6 * rng(), 0);
    }
    snow(1, x + Math.cos(a) * r * 0.35, y + Math.sin(a) * r * 0.35, r * 1.15, r * 0.95);
  };
  line(1, 0, M, 470, M, 4, 1.4, 0.5, 1);
  for (let x = 90, i = 0; x < 470; x += 24 + 14 * rng(), i++) {
    const side = i % 2 ? 1 : -1, len = (78 - 62 * Math.pow(x / 512, 2)) * (0.5 + 0.55 * rng());
    const a = side * (0.7 + 0.35 * rng()), x1 = x + Math.cos(a) * len, y1 = M + Math.sin(a) * len;
    line(1, x, M, x1, y1, 2, 1, 0.5, 1);
    tuft(x1, y1, a * 0.6, 42); tuft(x + (x1 - x) * 0.5, M + (y1 - M) * 0.5, a * 0.5, 34);
  }
  tuft(462, M, 0, 46);

  // row 2, bare twigs: forks of forks
  const fork = (x, y, a, len, r, depth) => {
    const x1 = x + Math.cos(a) * len, y1 = y + Math.sin(a) * len;
    line(2, x, y, x1, y1, r, r * 0.7, 0.6 + 0.4 * rng(), 1);
    snow(2, (x + x1) / 2, (y + y1) / 2, 6 + 9 * rng(), 5);
    if (depth === 0 || x1 > 500) return;
    const n = depth > 3 ? 3 : 2;
    for (let i = 0; i < n; i++)
      fork(x1, y1, a * 0.8 + (i - (n - 1) / 2) * (0.42 + 0.25 * rng()) + 0.24 * (rng() - 0.5), len * (0.74 + 0.2 * rng()), r * 0.72, depth - 1);
  };
  fork(0, M, 0, 104, 3, 5);
  for (const [x, a] of [[70, 0.7], [110, -0.75], [160, 0.6]]) fork(x, M, a, 74, 2.2, 3);

  const tex = new THREE.DataTexture(data, W, H * ROWS, THREE.RGBAFormat);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}
