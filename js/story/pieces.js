// story/pieces.js — the ordinary things of a village street. Every function
// puts its parts into a kit (harbor/kit.js) round its own base; ry 0 faces the
// harbour (-z). Buckets: wood, iron, stone, snow.
import * as THREE from 'three';
import { bevelBox } from '../bevel.js';
import { snowSlab } from '../snowShapes.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const rod = (r0, r1, h, n = 8) => new THREE.CylinderGeometry(r0, r1, h, n);
const H = Math.PI / 2, IRON = 0x23282d;
export const dice = (i, k = 0) => { const v = Math.sin(i * 91.7 + k * 47.3) * 43758.5453; return v - Math.floor(v); };

// slats on two cast-iron ends; snow left on the seat but not where someone sat
export function bench(kit, x, y, z, ry = 0) {
  kit.within(x, y, z, ry, () => {
    for (const s of [-1, 1]) {
      kit.add('iron', box(0.05, 0.42, 0.05), IRON, s * 0.72, 0.21, -0.2, 0.08);
      kit.add('iron', box(0.05, 0.86, 0.05), IRON, s * 0.72, 0.42, 0.22, 0.16);
      kit.add('iron', box(0.05, 0.05, 0.5), IRON, s * 0.72, 0.42, 0);
      kit.add('iron', box(0.045, 0.04, 0.42), IRON, s * 0.72, 0.64, -0.03);
    }
    for (let i = 0; i < 4; i++) kit.add('wood', bevelBox(1.6, 0.03, 0.085, 0.008), 0x5a4a36, 0, 0.46, -0.17 + 0.105 * i, 0, 0.004 * (i - 1));
    for (let i = 0; i < 3; i++) kit.add('wood', bevelBox(1.6, 0.085, 0.028, 0.008), 0x5a4a36, 0, 0.58 + 0.115 * i, 0.225 + 0.02 * i, 0.16);
    kit.add('snow', snowSlab(0.62, 0.08, 0.36), 0xffffff, 0.45, 0.51, 0);
    kit.add('snow', snowSlab(1.55, 0.05, 0.06), 0xffffff, 0, 0.88, 0.29);
  });
}
// a slatted litter bin with a snowy lid
export function bin(kit, x, y, z) {
  kit.add('iron', rod(0.2, 0.18, 0.66, 12), 0x1c2522, x, y + 0.36, z);
  for (let i = 0; i < 14; i++) { const a = i / 14 * 2 * Math.PI; kit.add('wood', box(0.065, 0.7, 0.02), 0x3f4a3c, x + 0.215 * Math.sin(a), y + 0.37, z + 0.215 * Math.cos(a), 0, a); }
  kit.add('iron', rod(0.12, 0.25, 0.09, 14), IRON, x, y + 0.77, z);
  kit.add('snow', new THREE.SphereGeometry(0.23, 12, 5, 0, 7, 0, H).scale(1, 0.5, 1), 0xffffff, x, y + 0.78, z);
}
// a rural mailbox on its post: a loaf-shaped tin, a door, a red flag
export function mailbox(kit, x, y, z, ry = 0, hex = 0x8d9499, flag = true) {
  const lean = 0.05 * (dice(x, z) - 0.5);
  kit.within(x, y, z, ry, () => {
    kit.add('wood', bevelBox(0.1, 1.12, 0.1, 0.012), 0x5d4f3c, 0, 0.5, 0, 0, 0, lean);
    kit.add('wood', bevelBox(0.09, 0.05, 0.5, 0.01), 0x5d4f3c, 0, 1.03, -0.05);
    const loaf = new THREE.Shape(); loaf.moveTo(-0.09, 0); loaf.lineTo(-0.09, 0.12); loaf.absarc(0, 0.12, 0.09, Math.PI, 0, true); loaf.lineTo(0.09, 0); loaf.closePath();
    kit.add('iron', new THREE.ExtrudeGeometry(loaf, { depth: 0.48, bevelEnabled: false, curveSegments: 8 }), hex, 0, 1.06, -0.3);
    kit.add('iron', new THREE.ExtrudeGeometry(loaf, { depth: 0.015, bevelEnabled: false, curveSegments: 8 }).scale(1.08, 1.05, 1), hex, 0, 1.055, -0.315);
    kit.add('iron', box(0.03, 0.03, 0.03), IRON, 0, 1.24, -0.325);
    if (flag) { kit.add('iron', box(0.012, 0.17, 0.025), 0xa3201a, 0.1, 1.2, -0.02); kit.add('iron', box(0.012, 0.06, 0.09), 0xa3201a, 0.1, 1.27, -0.05); }
    kit.add('snow', snowSlab(0.17, 0.07, 0.44), 0xffffff, 0, 1.29, -0.06);
  });
}
// the olive post-office box on the corner
export function postBox(kit, x, y, z) {
  for (const a of [-1, 1]) for (const c of [-1, 1]) kit.add('iron', box(0.06, 0.24, 0.06), 0x2f3a28, x + a * 0.21, y + 0.12, z + c * 0.2);
  kit.add('iron', bevelBox(0.54, 0.78, 0.52, 0.03), 0x3a4930, x, y + 0.6, z);
  kit.add('iron', new THREE.CylinderGeometry(0.26, 0.26, 0.54, 14, 1, false, -H, Math.PI).rotateZ(H).rotateX(0), 0x3a4930, x, y + 0.98, z, 0, 0, 0);
  kit.add('iron', bevelBox(0.38, 0.1, 0.03, 0.01), 0x4b5c3e, x, y + 0.99, z - 0.26, -0.5);
  kit.add('snow', snowSlab(0.5, 0.1, 0.42), 0xffffff, x, y + 1.25, z);
}
// lean: against a wall behind it; otherwise standing in the snow
export function shovel(kit, x, y, z, ry = 0, lean = 0.2, hex = 0x33506a) {
  kit.within(x, y, z, ry, () => {
    const at = (geo, h, col, bucket = 'wood') => kit.add(bucket, geo, col, 0, h * Math.cos(lean), h * Math.sin(lean), lean);
    at(rod(0.016, 0.018, 1.1, 7), 0.85, 0x8a6f4c);
    at(box(0.14, 0.025, 0.025), 1.42, 0x8a6f4c);
    const blade = new THREE.CylinderGeometry(0.42, 0.42, 0.36, 8, 1, true, -0.42, 0.84).translate(0, 0, -0.4);
    at(blade, 0.17, hex, 'iron');
  });
}
export function ladder(kit, x, y, z, ry, lean, long) {
  kit.within(x, y, z, ry, () => {
    const at = (geo, px, h) => kit.add('wood', geo, 0x7c674a, px, h * Math.cos(lean), h * Math.sin(lean), lean);
    for (const s of [-1, 1]) at(bevelBox(0.035, long, 0.07, 0.006), s * (0.2 - 0.0), long / 2);
    for (let h = 0.3; h < long - 0.1; h += 0.3) at(rod(0.015, 0.015, 0.4, 6).rotateZ(H), 0, h);
  });
}
