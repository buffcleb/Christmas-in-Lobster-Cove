// story/truck.js — an old pickup home with the Christmas tree in its bed.
// Local frame: nose to -z, 4.5 m long, wheels on y 0. Buckets: car, glass,
// wood, snow (materials in village.js).
import * as THREE from 'three';
import { bevelBox } from '../bevel.js';
import { skin } from '../harbor/kit.js';
import { snowSlab } from '../snowShapes.js';
import { garland } from '../deco/greens.js';

const H = Math.PI / 2, DARK = 0x15181b, CHROME = 0x8b9196;
// a rounded outline: half sizes a, b, its corners more or less square (n)
const ring = (a, b, n, count = 28) => Array.from({ length: count + 1 }, (_, i) => {
  const t = i / count * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t);
  return [a * Math.sign(c) * Math.abs(c) ** (2 / n), b * Math.sign(s) * Math.abs(s) ** (2 / n)];
});

export function truck(kit, x, y, z, ry, hex = 0x2f5660) {
  kit.within(x, y, z, ry, () => {
    // the bonnet: outlines standing up, one behind the other, nose to cab
    const nose = [[-2.12, 0.30, 0.24, 0.80], [-2.08, 0.36, 0.33, 0.80], [-1.9, 0.42, 0.37, 0.82], [-1.4, 0.52, 0.41, 0.85], [-0.86, 0.66, 0.44, 0.88]];
    kit.add('car', skin(nose.map(([pz, a, b, cy]) => ring(a, b, 3).map(([u, v]) => [u, cy + v, pz])).reverse()), hex);
    kit.add('car', new THREE.CircleGeometry(0.29, 20), DARK, 0, 0.8, -2.121, 0, Math.PI);
    for (let i = -4; i <= 4; i++) kit.add('car', new THREE.BoxGeometry(0.014, 0.4 - 0.022 * i * i, 0.02), CHROME, i * 0.058, 0.8, -2.13);
    // the cab: outlines lying flat, one above the other
    const cab = [[0.46, 0.76, 0.66, -0.2], [0.6, 0.80, 0.70, -0.2], [1.16, 0.79, 0.69, -0.2], [1.24, 0.76, 0.66, -0.19], [1.60, 0.67, 0.53, -0.13], [1.72, 0.58, 0.45, -0.12], [1.78, 0.4, 0.3, -0.12], [1.795, 0.02, 0.02, -0.12]];
    kit.add('car', skin(cab.map(([py, a, b, cz]) => ring(a, b, 4.5).map(([u, v]) => [u, py, cz - v])).reverse()), hex);
    for (const s of [-1, 1]) {
      kit.add('glass', bevelBox(0.5, 0.29, 0.02, 0.008), 0x0b1016, s * 0.275, 1.42, -0.80, -0.33);
      kit.add('glass', bevelBox(0.02, 0.28, 0.62, 0.008), 0x0b1016, s * 0.732, 1.415, -0.17, 0, 0, s * 0.235);
      kit.add('car', new THREE.BoxGeometry(0.015, 0.03, 0.12), CHROME, s * 0.805, 1.06, 0.18);
      // mudguards: half a ring, wide; the wheels inside them
      for (const pz of [-1.42, 1.32]) {
        kit.add('car', new THREE.TorusGeometry(0.4, 0.13, 9, 18, Math.PI * 1.06).rotateY(H).scale(1.35, 1, 1), hex, s * 0.74, 0.36, pz, -0.1);
        kit.add('car', new THREE.CylinderGeometry(0.34, 0.34, 0.17, 20).rotateZ(H), DARK, s * 0.75, 0.34, pz);
        kit.add('car', new THREE.CylinderGeometry(0.15, 0.17, 0.19, 14).rotateZ(H), 0x8c2a22, s * 0.755, 0.34, pz);
        kit.add('snow', snowSlab(0.24, 0.05, 0.42), 0xffffff, s * 0.76, 0.87, pz);
      }
      kit.add('car', new THREE.BoxGeometry(0.24, 0.04, 1.5), DARK, s * 0.8, 0.38, -0.1);
      kit.add('car', new THREE.SphereGeometry(0.115, 14, 10).scale(1, 1, 1.25), hex, s * 0.52, 0.86, -1.86);
      kit.add('glass', new THREE.CircleGeometry(0.095, 16), 0x9aa3a6, s * 0.52, 0.86, -2.0, 0, Math.PI);
      kit.add('car', new THREE.SphereGeometry(0.035, 8, 6), 0x7a1712, s * 0.7, 0.72, 2.12);
      // the bed's sides: three boards on stakes
      for (let i = 0; i < 3; i++) kit.add('wood', bevelBox(0.035, 0.15, 1.62, 0.006), 0x6a5236, s * 0.68, 0.72 + 0.17 * i, 1.32);
      for (const pz of [0.6, 1.32, 2.04]) kit.add('wood', bevelBox(0.05, 0.6, 0.06, 0.006), 0x54422e, s * 0.71, 0.86, pz);
    }
    for (let i = 0; i < 3; i++) kit.add('wood', bevelBox(1.32, 0.15, 0.035, 0.006), 0x6a5236, 0, 0.72 + 0.17 * i, 0.54);
    kit.add('car', new THREE.BoxGeometry(1.4, 0.08, 1.66), DARK, 0, 0.58, 1.32);
    kit.add('wood', new THREE.BoxGeometry(1.34, 0.03, 1.62), 0x5a4730, 0, 0.635, 1.32);
    kit.add('car', bevelBox(1.5, 0.1, 0.06, 0.02), CHROME, 0, 0.46, -2.22);
    kit.add('car', bevelBox(1.3, 0.1, 0.06, 0.02), DARK, 0, 0.46, 2.2);
    kit.add('snow', snowSlab(1.05, 0.13, 0.82), 0xffffff, 0, 1.83, -0.12);
    kit.add('snow', snowSlab(0.82, 0.09, 0.95), 0xffffff, 0, 1.27, -1.36, -0.05);
    kit.add('wood', new THREE.CylinderGeometry(0.045, 0.06, 0.5, 8).rotateX(H), 0x4a3826, 0.1, 0.86, 0.68);
  });
  // the tree, tied with string, its tip out over the tailgate
  const c = Math.cos(ry), s = Math.sin(ry), at = (a, b, d) => [x + a * c + d * s, y + b, z - a * s + d * c];
  const tree = [[0.1, 0.92, 0.85, 0.34], [0.08, 0.95, 1.35, 0.31], [0.05, 0.99, 1.85, 0.25], [0.02, 1.02, 2.35, 0.17], [0, 1.03, 2.75, 0.08]];
  for (let i = 1; i < tree.length; i++) {
    const [a, b] = [tree[i - 1], tree[i]];
    for (const k of [1, 0.6]) garland([at(a[0], a[1], a[2]), at(b[0], b[1], b[2])], { sag: 0, r: a[3] * k, snow: 0.12, berry: false, size: 0.13 });
  }
}
