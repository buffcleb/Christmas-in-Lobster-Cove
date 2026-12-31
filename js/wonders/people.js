// wonders/people.js — simple still figures in robes for the rooms: the holy
// family, shepherds and the choir. Feet at y, the face looks along +z.
import * as THREE from 'three';
import { bar } from '../bevel.js';
import { buildHead } from '../people/head.js';

const lathe = (pts, n = 24) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);
export function figure(kit, { x, y = 0, z, ry = 0, size = 1, robe, veil, kneel = false, staff = false, beard, book = false, hair, long = false, skin = 0xd3a07e }) {
  kit.within(x, y, z, ry, () => {
    const k = size, low = kneel ? 0.62 : 1, add = (b, g, c, px, py, pz, rx, r2, rz) => { g.scale(k, k, k); kit.add(b, g, c, px * k, py * k, pz * k, rx, r2, rz); }, h = 1.38 * low;
    const body = lathe([[0.30, 0], [0.275, 0.2 * low], [0.21, 0.72 * low], [0.185, 0.95 * low], [0.205, 1.18 * low], [0.17, 1.32 * low], [0.07, h], [0, h + 0.01]], 32), p = body.attributes.position;
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), f = 1 + 0.07 * Math.cos(9 * a) * (1 - p.getY(i) / h); p.setXYZ(i, p.getX(i) * f, p.getY(i), p.getZ(i) * f * 0.82); } // folds
    body.computeVertexNormals(); add('cloth', body, robe, 0, 0, 0);
    const head = buildHead({ skin, hairHex: hair ?? beard ?? 0x2a1a10, hairStyle: long ? 'long' : 'short', beard: beard !== undefined, eyeHex: 0x3a2a1c, sing: book }); head.scale(1.08, 1.08, 1.08); head.rotateY(Math.PI);
    add('skin', head, null, 0, h + 0.17, 0.01);
    if (hair !== undefined) { const v = new THREE.SphereGeometry(1, 24, 12, 0, 2 * Math.PI, 0, Math.PI * 0.47); v.scale(0.096, 0.118, 0.12); v.rotateX(-0.42); add('cloth', v, hair, 0, h + 0.185, 0.002); }
    if (veil !== undefined) { const v = new THREE.SphereGeometry(0.135, 20, 14, Math.PI * 0.5 + 0.95, 2 * Math.PI - 1.9, 0, Math.PI * 0.78); add('cloth', v, veil, 0, h + 0.17, -0.005); add('cloth', lathe([[0.20, 0], [0.165, 0.16], [0.12, 0.26]], 20), veil, 0, h - 0.18, -0.03); }
    // the arms meet in front
    for (const s of [-1, 1]) { add('cloth', bar([s * 0.17, h - 0.13, 0], [s * 0.2, h - 0.4, 0.09], 0.055, 10), robe, 0, 0, 0); add('cloth', bar([s * 0.2, h - 0.4, 0.09], [s * 0.05, h - 0.32, 0.25], 0.05, 10), robe, 0, 0, 0); add('skin', new THREE.SphereGeometry(0.04, 10, 8), skin, s * 0.04, h - 0.315, 0.27); }
    if (staff) add('oak', bar([0.17, 0, 0.27], [0.12, h + 0.35, 0.27], 0.016, 7), 0x5a3a1e, 0, 0, 0);
    if (book) { add('linen', new THREE.BoxGeometry(0.26, 0.015, 0.17), 0xf6f0e0, 0, h - 0.28, 0.33, -0.5); add('red', new THREE.BoxGeometry(0.28, 0.012, 0.19), 0x7a1420, 0, h - 0.293, 0.332, -0.5); }
  });
}
// a choir: red robes, white collars, open books. place(i) => [x, y, z, ry]
export function singers(s, n, place) {
  const HAIR = [0x2a1a10, 0x6a4020, 0xb08a4a, 0x1a1412, 0x8a8078], SKIN = [0xd3a07e, 0xe0b594, 0x8a5a3c, 0xc08a64, 0x5e3b26];
  for (let i = 0; i < n; i++) { const [x, y, z, ry] = place(i); figure(s.kit, { x, y, z, ry, size: 0.98 + 0.06 * Math.sin(i * 2.7), robe: 0x8c1622, hair: HAIR[i % 5], long: i % 2 === 0, skin: SKIN[(i * 3) % 5], book: true }); }
}
