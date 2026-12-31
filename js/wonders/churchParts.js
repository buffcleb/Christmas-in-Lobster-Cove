// wonders/churchParts.js — what stands in the church: columns, pews, the
// organ, the altar under its cross, and the manger.
import * as THREE from 'three';
import { bevelBox, bar } from '../bevel.js';
import { figure } from './people.js';

const lathe = (pts, n = 28) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);
const OAK = 0x6b4124, DARK = 0x4a2c18, GILT = 0xd9a441;

export function column(kit, high, white, gilt) {
  kit.add('white', bevelBox(0.72, 0.22, 0.72, 0.03), white, 0, 0.11, 0);
  kit.add('white', lathe([[0.32, 0.22], [0.34, 0.28], [0.32, 0.36], [0.25, 0.42], [0.24, 0.6], [0.22, high - 0.5], [0.23, high - 0.46], [0.22, high - 0.42], [0.27, high - 0.22], [0.36, high - 0.06], [0.36, high]]), white);
  kit.add('gilt', new THREE.TorusGeometry(0.235, 0.025, 8, 28), gilt, 0, high - 0.46, 0, Math.PI / 2);
  kit.add('white', bevelBox(0.78, 0.12, 0.78, 0.03), white, 0, high + 0.05, 0);
}
export function pew(kit, wide) {
  kit.add('oak', bevelBox(wide, 0.05, 0.42, 0.012), OAK, 0, 0.46, 0); kit.add('oak', bevelBox(wide, 0.56, 0.04, 0.012), OAK, 0, 0.74, 0.21, 0.12); kit.add('oak', bevelBox(wide, 0.05, 0.09, 0.012), DARK, 0, 1.03, 0.25);
  for (const k of [-1, 1]) { kit.add('oak', bevelBox(0.06, 0.98, 0.52, 0.015), DARK, k * wide / 2, 0.49, 0.04); kit.add('oak', new THREE.CylinderGeometry(0.09, 0.09, 0.065, 16), DARK, k * wide / 2, 1.0, 0.2, 0, 0, Math.PI / 2); }
}
export function organ(kit) {
  kit.add('oak', bevelBox(3.0, 2.0, 0.9, 0.03), DARK, 0, 1.0, 0); kit.add('oak', bevelBox(3.2, 0.14, 1.0, 0.03), OAK, 0, 2.05, 0);
  for (let i = -8; i <= 8; i++) { const long = 2.3 + 1.6 * Math.cos(i * 0.78) ** 2 + (Math.abs(i) < 2 ? 0.7 : 0); kit.add('silver', new THREE.CylinderGeometry(0.075, 0.075, long, 14), 0xd9d6cc, i * 0.172, 2.4 + long / 2, 0.22); kit.add('silver', new THREE.ConeGeometry(0.075, 0.28, 14), 0xd9d6cc, i * 0.172, 2.26, 0.22, Math.PI); }
  for (const k of [-1, 1]) { kit.add('oak', bevelBox(0.16, 3.7, 0.5, 0.02), OAK, k * 1.52, 3.9, 0.15); kit.add('gilt', new THREE.SphereGeometry(0.12, 14, 10), GILT, k * 1.52, 5.85, 0.15); }
  kit.add('linen', bevelBox(1.2, 0.05, 0.24, 0.01), 0xf0ead8, 0, 1.12, 0.6); kit.add('oak', bevelBox(1.4, 0.08, 0.4, 0.02), OAK, 0, 1.06, 0.62);
}

export function altar(s, z0, deep, flames, fairy) {
  const { add } = s, z = z0 - 0.5;
  for (let i = 0; i < 2; i++) add('marble', bevelBox(6.2 - i * 0.7, 0.16, 5.2 - i * 0.7, 0.02), 0xded6c6, 0, 0.08 + i * 0.16, z0 - 0.75 - i * 0.05);
  // the table, its white cloth, the cross behind and high above it
  add('marble', bevelBox(2.4, 0.95, 0.85, 0.03), 0xe8e0d0, 0, 0.79, z); add('linen', bevelBox(2.56, 0.05, 0.98, 0.015), 0xf7f2e6, 0, 1.29, z); add('linen', bevelBox(0.66, 0.7, 0.02, 0.005), 0xf7f2e6, 0, 0.94, z + 0.49);
  add('gilt', bevelBox(0.06, 0.36, 0.02, 0.005), GILT, 0, 0.96, z + 0.505); add('gilt', bevelBox(0.22, 0.06, 0.02, 0.005), GILT, 0, 1.03, z + 0.505);
  for (const k of [-1, 1]) for (let i = 0; i < 3; i++) { const x = k * (0.55 + i * 0.27), h = 0.34 + i * 0.13; add('gilt', new THREE.CylinderGeometry(0.03, 0.07, 0.16, 12), GILT, x, 1.4, z - 0.12); add('wax', new THREE.CylinderGeometry(0.026, 0.03, h, 10), 0xf6eed8, x, 1.48 + h / 2, z - 0.12); flames.push([x, 1.57 + h, z - 0.12, 0.5, 2.9, 1.5, 0.5]); }
  add('gilt', new THREE.CylinderGeometry(0.09, 0.03, 0.14, 16), GILT, 0.0, 1.55, z); add('gilt', new THREE.CylinderGeometry(0.015, 0.07, 0.16, 12), GILT, 0, 1.4, z); add('linen', bevelBox(0.5, 0.06, 0.36, 0.015), 0xf3ead2, -0.3, 1.36, z + 0.2, 0.25);
  const back = z0 - deep + 0.45, high = 5.1;
  add('oak', bevelBox(0.26, 4.2, 0.2, 0.03), DARK, 0, high, back); add('oak', bevelBox(2.3, 0.26, 0.2, 0.03), DARK, 0, high + 0.85, back);
  add('light', bevelBox(0.05, 4.24, 0.05, 0.01), 0xffffff, 0, high, back - 0.13); add('light', bevelBox(2.34, 0.05, 0.05, 0.01), 0xffffff, 0, high + 0.85, back - 0.13);
  for (let i = 0; i < 48; i++) { const a = i / 48 * 2 * Math.PI, r = i & 1 ? 2.0 : 2.7; add('gilt', bar([0.75 * Math.cos(a), high + 0.85 + 0.75 * Math.sin(a), back - 0.2], [r * Math.cos(a), high + 0.85 + r * Math.sin(a), back - 0.2], 0.018, 5), GILT); }
  fairy.push([0, high + 0.85, back + 0.2, 4.2, 0.55, 0.36, 0.14]);
  // two trees with white lights, and the wreath of Advent on its stand
  for (const k of [-1, 1]) {
    const x = k * 2.35, tz = z0 - 1.6;
    s.fir.tree(x, 0.3, tz, 3.8, 1.15, 1100);
    for (let i = 0; i < 130; i++) { const t = i / 130, r = 0.93 * (1 - t) + 0.05, a = i * 2.39996; fairy.push([x + r * Math.cos(a), 0.75 + 3.2 * t, tz + r * Math.sin(a), 0.15, 2.2, 1.6, 0.9]); }
    fairy.push([x, 4.1, tz, 0.8, 2.6, 1.9, 0.8]);
  }
  add('gilt', new THREE.CylinderGeometry(0.03, 0.16, 1.0, 12), GILT, -1.95, 0.82, z0 + 0.7); for (let i = 0; i < 12; i++) s.fir.bunch(-1.95 + 0.32 * Math.cos(i * 0.5236), 1.36, z0 + 0.7 + 0.32 * Math.sin(i * 0.5236), 0.17, 5);
  for (let i = 0; i < 5; i++) { const a = i * Math.PI / 2, r = i < 4 ? 0.32 : 0, h = i < 4 ? 0.26 : 0.4; add('wax', new THREE.CylinderGeometry(0.035, 0.035, h, 10), i === 4 ? 0xffffff : i === 2 ? 0xd98aa0 : 0x5a2a7a, -1.95 + r * Math.cos(a), 1.4 + h / 2, z0 + 0.7 + r * Math.sin(a)); flames.push([-1.95 + r * Math.cos(a), 1.47 + h, z0 + 0.7 + r * Math.sin(a), 0.4, 2.8, 1.45, 0.48]); }
}

// a small stable with the holy family, a shepherd, sheep and the star
export function manger(s, x, z, ry, flames) {
  const { kit, add } = s;
  kit.within(x, 0, z, ry, () => {
    add('straw', new THREE.CylinderGeometry(1.55, 1.7, 0.12, 24), 0xa88a4a, 0, 0.06, 0);
    for (const k of [-1, 1]) { for (const d of [-0.7, 0.5]) add('oak', bar([k * 1.15, 0.1, d], [k * 1.1, 1.75, d], 0.06, 7), DARK); add('oak', bevelBox(1.5, 0.06, 1.7, 0.015), OAK, k * 0.62, 2.02, -0.1, 0, 0, -k * 0.5); }
    add('oak', bevelBox(2.2, 1.5, 0.05, 0.01), DARK, 0, 0.85, -0.72);
    for (const k of [-1, 1]) add('oak', bar([k * 0.26, 0.14, 0.34], [-k * 0.26, 0.5, 0.34], 0.03, 6), OAK), add('oak', bar([k * 0.26, 0.14, -0.06], [-k * 0.26, 0.5, -0.06], 0.03, 6), OAK);
    add('straw', new THREE.SphereGeometry(0.3, 14, 8), 0xc9a75a, 0, 0.44, 0.14); add('linen', new THREE.CapsuleGeometry(0.085, 0.2, 4, 12), 0xf6f0e2, 0, 0.7, 0.16, Math.PI / 2 - 0.25); add('skin', new THREE.SphereGeometry(0.07, 14, 10), 0xd9a583, 0, 0.77, -0.02);
    figure(kit, { x: -0.55, z: 0.1, ry: 1.25, y: 0.08, size: 0.72, robe: 0x2b5aa8, veil: 0x3a6cc0, kneel: true }); figure(kit, { x: 0.58, z: 0.0, ry: -1.2, y: 0.08, size: 0.8, robe: 0x6a4526, veil: 0x8a6a40, staff: true, beard: 0x3a2618 });
    figure(kit, { x: 1.05, z: 0.85, ry: -2.2, y: 0.05, size: 0.74, robe: 0x7a6a4a, veil: 0xa89878, staff: true });
    for (const [sx, sz, sr] of [[-1.0, 0.95, 2.2], [-0.45, 1.15, 2.9], [0.4, 1.2, -2.7]]) kit.within(sx, 0.05, sz, sr, () => { add('linen', new THREE.IcosahedronGeometry(0.19, 2), 0xe6ddc8, 0, 0.3, 0); add('linen', new THREE.IcosahedronGeometry(0.16, 2), 0xe6ddc8, 0, 0.3, -0.14); add('cloth', new THREE.SphereGeometry(0.08, 10, 8), 0x3a3028, 0, 0.42, 0.22); for (const a of [-1, 1]) for (const b of [-1, 1]) add('cloth', new THREE.CylinderGeometry(0.02, 0.02, 0.2, 6), 0x3a3028, a * 0.08, 0.1, b * 0.11); });
  });
  const at = (lx, ly, lz) => [x + lx * Math.cos(ry) + lz * Math.sin(ry), ly, z - lx * Math.sin(ry) + lz * Math.cos(ry)];
  flames.push([...at(0, 2.62, -0.1), 1.5, 2.6, 2.0, 1.0], [...at(0, 0.95, 0.1), 1.1, 0.7, 0.42, 0.16]);
  s.lamp(0xffb868, 5, ...at(0, 1.35, 0.55), 7);
}
