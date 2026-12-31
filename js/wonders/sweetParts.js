// wonders/sweetParts.js — gingerbread houses, canes, lollipops, gumdrops and
// biscuits for wonders/sweets.js.
import * as THREE from 'three';
import { bevelBox, bar } from '../bevel.js';

const TAU = 2 * Math.PI, HUE = [0xe03048, 0x38b060, 0xf0b428, 0x4878d8, 0xb050c8, 0xf07828, 0xf088b0], WHITE = 0xffffff;
export function gumdrop(kit, x, y, z, r, c) { kit.add('jelly', new THREE.LatheGeometry([[0, 0], [1, 0], [1.02, 0.12], [0.86, 0.75], [0.62, 1.12], [0.3, 1.28], [0, 1.32]].map(([a, b]) => new THREE.Vector2(a * r, b * r)), 22), c, x, y, z); }
// red and white, wound round a hook
export function cane(kit, x, y, z, h, ry) {
  const r = h * 0.15, pts = [[0, 0], [0, h * 0.35], [0, h - r * 1.6]]; for (let i = 1; i <= 8; i++) { const a = i / 8 * Math.PI * 1.06; pts.push([r - r * Math.cos(a), h - r * 1.6 + r * Math.sin(a) * 1.15]); }
  const curve = new THREE.CatmullRomCurve3(pts.map(([a, b]) => new THREE.Vector3(a, b, 0))), n = 96, round = 14, g = new THREE.TubeGeometry(curve, n, h * 0.038, round), p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const u = Math.floor(i / (round + 1)) / n, v = (i % (round + 1)) / round, red = ((u * h * 2.6 + v) % 1 + 1) % 1 < 0.45; c.set(red ? [0.72, 0.02, 0.05] : [0.92, 0.88, 0.86], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); kit.within(x, y, z, ry, () => { kit.add('sweet', g, null); kit.add('icing', new THREE.SphereGeometry(h * 0.085, 16, 10).scale(1.3, 0.5, 1.3), WHITE); });
}
export function lolly(kit, x, y, z, h, ry, hue) {
  const r = h * 0.21, disc = new THREE.SphereGeometry(r, 64, 32).scale(1, 1, 0.26), p = disc.attributes.position, c = new Float32Array(p.count * 3), a = new THREE.Color(hue);
  for (let i = 0; i < p.count; i++) { const px = p.getX(i) / r, py = p.getY(i) / r, t = (((Math.atan2(py, px) / TAU + Math.hypot(px, py) * 1.7) * 3) % 1 + 1) % 1; c.set(t < 0.5 ? [a.r, a.g, a.b] : [0.94, 0.90, 0.88], i * 3); }
  disc.setAttribute('color', new THREE.BufferAttribute(c, 3)); kit.within(x, y, z, ry, () => { kit.add('icing', new THREE.CylinderGeometry(0.035, 0.035, h, 10), 0xf4ece0, 0, h / 2, 0); kit.add('sweet', disc, null, 0, h + r * 0.6, 0); kit.add('jelly', new THREE.TorusGeometry(0.1, 0.03, 8, 16), hue, 0, h - r * 0.45, 0.05); });
}
export function cookie(kit, x, y, z, r, i) {
  kit.add('ginger', new THREE.CylinderGeometry(r * 0.96, r, 0.09, 32), 0xb87436, x, y, z); if (i % 2) { kit.add('icing', new THREE.CylinderGeometry(r * 0.78, r * 0.82, 0.03, 30), [0xf8c8d8, 0xffffff, 0xc8ecd4][i % 3], x, y + 0.05, z); for (let k = 0; k < 11; k++) { const a = k * 2.4, q = r * 0.68 * Math.sqrt((k + 0.5) / 11); kit.add('sweet', new THREE.CapsuleGeometry(0.018, 0.05, 3, 6), HUE[k % 7], x + q * Math.sin(a), y + 0.07, z + q * Math.cos(a), Math.PI / 2, 0, a); } } else for (let k = 0; k < 9; k++) { const a = k * 2.4 + i, q = r * 0.76 * Math.sqrt((k + 0.5) / 9); kit.add('choc', new THREE.SphereGeometry(0.055, 10, 8).scale(1.2, 0.7, 1), 0x34150a, x + q * Math.sin(a), y + 0.05, z + q * Math.cos(a)); }
}
// a house: dough, icing that drips from the eaves, a roof of biscuits, panes of sugar
export function ginger(s, x, y, z, ry, w, hue, lights, random) {
  const { kit, add } = s, h = w * 0.72, d = w * 1.1, up = w * 0.62, D = 0xac6430, slope = Math.atan2(up, w / 2 + 0.22), long = Math.hypot(up, w / 2 + 0.22);
  kit.within(x, y, z, ry, () => {
    const face = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, h], [0, h + up * 0.92], [-w / 2, h]].map(([a, b]) => new THREE.Vector2(a, b))); add('ginger', new THREE.ExtrudeGeometry(face, { depth: d, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }), D, 0, 0, -d / 2);
    for (const k of [-1, 1]) kit.within(0, 0, 0, 0, () => { const mx = k * (w / 4 + 0.11), my = h + up / 2 + 0.03; add('ginger', bevelBox(long + 0.1, 0.13, d + 0.5, 0.05), 0x8a4a1e, mx, my, 0, 0, 0, -k * slope); add('icing', bevelBox(long * 0.99, 0.09, d + 0.42, 0.045), WHITE, mx + k * 0.03, my + 0.085, 0, 0, 0, -k * slope);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) { const t = (i + 0.6) / 4.2, zz = -d / 2 + (j + 0.5) * d / 6 + (i & 1 ? 0.12 : -0.08); add('sweet', new THREE.SphereGeometry(0.10, 14, 8).scale(1, 0.55, 1), HUE[(i * 2 + j + (k > 0 ? 3 : 0)) % 7], k * (w / 2 + 0.22) * t, h + up * (1 - t) + 0.19, zz, 0, 0, -k * slope); }
      for (let i = 0; i < 13; i++) add('icing', new THREE.CapsuleGeometry(0.055, 0.08 + 0.26 * random(), 4, 8), WHITE, k * (w / 2 + 0.24), h - 0.06, -d / 2 - 0.15 + i * (d + 0.3) / 12); });
    for (const k of [-1, 1]) add('icing', bar([k * (w / 2 + 0.2), h + 0.02, d / 2 + 0.2], [0, h + up + 0.06, d / 2 + 0.2], 0.075, 10), WHITE); gumdrop(kit, 0, h + up + 0.05, d / 2 + 0.12, 0.15, hue);
    add('choc', bevelBox(w * 0.27, h * 0.62, 0.09, 0.03), 0x3c1a0c, 0, h * 0.31, d / 2 + 0.05); add('icing', new THREE.TorusGeometry(w * 0.17, 0.045, 8, 26, Math.PI), WHITE, 0, h * 0.58, d / 2 + 0.07); add('sweet', new THREE.SphereGeometry(0.045, 10, 8), 0xf0b428, w * 0.09, h * 0.3, d / 2 + 0.11);
    for (const k of [-1, 1]) { add('pane', bevelBox(w * 0.2, h * 0.32, 0.05, 0.02), 0xffa030, k * w * 0.32, h * 0.55, d / 2 + 0.04); add('icing', bevelBox(w * 0.27, 0.07, 0.12, 0.03), WHITE, k * w * 0.32, h * 0.36, d / 2 + 0.07); add('icing', bevelBox(w * 0.24, 0.05, 0.08, 0.02), WHITE, k * w * 0.32, h * 0.72, d / 2 + 0.06); add('icing', bevelBox(0.03, h * 0.32, 0.07, 0.01), WHITE, k * w * 0.32, h * 0.55, d / 2 + 0.05); add('pane', bevelBox(0.05, h * 0.34, d * 0.2, 0.02), 0xffa030, k * (w / 2 + 0.03), h * 0.5, 0); cane(kit, k * w * 0.62, 0, d / 2 + 0.35, h * 0.95, k > 0 ? Math.PI : 0); }
    add('pane', new THREE.CylinderGeometry(w * 0.09, w * 0.09, 0.05, 24), hue, 0, h + up * 0.36, d / 2 + 0.05, Math.PI / 2); add('icing', new THREE.TorusGeometry(w * 0.1, 0.035, 8, 26), WHITE, 0, h + up * 0.36, d / 2 + 0.07); add('choc', bevelBox(0.36, 0.9, 0.36, 0.05), 0x4a2210, -w * 0.24, h + up * 0.95, -d * 0.2); add('icing', new THREE.SphereGeometry(0.25, 16, 10).scale(1, 0.5, 1), WHITE, -w * 0.24, h + up * 0.95 + 0.46, -d * 0.2);
  });
  const cs = Math.cos(ry), sn = Math.sin(ry); for (let i = 0; i <= 14; i++) for (const k of [-1, 1]) { const t = i / 14, lx = k * (w / 2 + 0.24) * (1 - t), ly = h + (up + 0.06) * t, lz = d / 2 + 0.3; lights.push([x + lx * cs + lz * sn, y + ly, z - lx * sn + lz * cs, 0.17, ...[[2.6, 1.5, 0.5], [2.4, 0.4, 0.5], [0.5, 1.9, 0.8], [0.7, 1.0, 2.6]][i % 4]]); }
}
