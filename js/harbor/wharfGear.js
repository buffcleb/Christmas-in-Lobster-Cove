// harbor/wharfGear.js — the working clutter of the wharf: trap stacks, crates,
// bait barrels, nets, buoys, coils and the life ring. Everything keeps clear
// of the trodden path down the middle (x -19.7..-17.8) and the lamp posts.
import * as THREE from 'three';
import { skin } from './kit.js';
import { barrel, buoy, coil, crate, lifeRing, netHeap, trap } from './gear.js';
import { snowSlab } from '../snowShapes.js';

const WIRE = [0x8a7424, 0x5b6a3a, 0x4a5a34];
const PAIRS = [[0xd8d2c0, 0xb03a1e], [0xc89a2a, 0x20603a], [0xd8d2c0, 0x2a4a80]];

export function wharfGear(kit, { y, west, east, south, railTop }) {
  const cap = (x, h, z, w, d) => kit.add('snow', snowSlab(w, 0.07, d), 0xffffff, x, h + 0.035, z);
  // stacks of traps: x, z, how high, heading
  for (const [i, [x, z, n, ry]] of [[-21.5, -20.4, 3, 0.08], [-21.45, -21.1, 2, -0.05], [-21.5, -26.4, 4, -0.1], [-21.4, -27.1, 3, 0.06], [-21.5, -33.4, 3, 0.1], [-16.3, -22.8, 3, -0.09], [-16.35, -30.4, 4, 0.12], [-16.3, -31.1, 2, 0.02]].entries()) {
    for (let k = 0; k < n; k++) trap(kit, x + 0.03 * Math.sin(k * 3 + i), y + 0.41 * k, z + 0.02 * Math.cos(k * 5 + i), ry + 0.06 * Math.sin(k * 7 + i), WIRE[(i + (k > 1)) % 3]);
    cap(x, y + 0.41 * n, z, 0.84, 0.48);
  }
  // crates and bait barrels
  crate(kit, -21.6, y, -24.2, 0.1, 0x9a5a22); crate(kit, -21.55, y + 0.35, -24.22, -0.12, 0x9a5a22); crate(kit, -21.0, y, -24.35, 0.5);
  crate(kit, -16.1, y, -34.6, -0.2); crate(kit, -16.15, y + 0.35, -34.55, 0.15, 0x9a5a22); crate(kit, -16.75, y, -34.8, 0.7);
  cap(-21.55, y + 0.69, -24.22, 0.56, 0.38); cap(-16.15, y + 0.69, -34.55, 0.56, 0.38);
  for (const [x, z, hex] of [[-21.75, -29.6, 0x2d5578], [-21.2, -29.9, 0x2d5578], [-21.6, -30.25, 0x7a7f7c], [-15.95, -21.7, 0x2d5578]]) {
    barrel(kit, x, y, z, hex, 0.26, 0.8); cap(x, y + 0.8, z, 0.42, 0.42);
  }
  // rope and loose buoys
  coil(kit, -20.8, y, -20.6, 0.24, 5); coil(kit, -16.75, y, -26.2, 0.22, 4); coil(kit, -20.75, y, -33.0, 0.2, 3, 0x4f7a68); coil(kit, -16.0, y, -28.9, 0.24, 4);
  for (let i = 0; i < 7; i++) {
    const [a, b] = PAIRS[i % 3];
    buoy(kit, -20.72 + 0.16 * (i % 3), y + 0.09, -26.0 - 0.24 * i, a, b, 1.5, 0.9 * i);
    // a row hung on the seaward rail by their lines
    buoy(kit, -20.6 + 0.3 * i, railTop - 0.62 - 0.05 * (i % 2), south + 0.1, a, b);
    kit.add('paint', new THREE.CylinderGeometry(0.006, 0.006, 0.2, 4), 0x8f7f5e, -20.6 + 0.3 * i, railTop - 0.1, south + 0.1);
  }
  // a net heaped to dry, another hung over the west rail with its floats
  netHeap(kit, -16.45, y, -25.1, 0.6, 0.42); netHeap(kit, -21.35, y, -22.9, 0.5, 0.34, 0x5a4a34);
  const rows = [], uv = [], n = 26;
  for (let i = 0; i <= n; i++) {
    const t = i / n, z = -32.6 + 3.0 * t - 0.0, drop = 0.60 + 0.12 * Math.sin(t * 9) - 0.10 * Math.sin(t * 23), row = [];
    for (let j = 0; j <= 10; j++) {
      const s = j / 10, over = Math.abs(s - 0.4), out = s < 0.4 ? 1 : -1; // over the rail, down both sides
      const fold = 0.05 * Math.sin(t * 40 + 3 * s) * Math.min(1, over * 6);
      row.push([west + out * Math.min(0.06, over * 0.6) + fold, railTop + 0.05 - (s < 0.4 ? over / 0.4 * 0.45 : over / 0.6 * drop), z + 0.02 * Math.sin(9 * s)]);
      uv.push(t * 0.9, s * 1.1);
    }
    rows.push(row);
    if (i % 3 === 0) kit.add('paint', new THREE.CapsuleGeometry(0.035, 0.05, 3, 7), 0xb8632a, west - 0.07, railTop + 0.05 - drop, z, Math.PI / 2);
  }
  kit.add('openNet', skin(rows, false, uv), 0x3a5a4a);
  // the life ring on its board at the seaward end
  kit.add('paint', new THREE.BoxGeometry(0.72, 0.78, 0.04), 0xc9c4b4, -17.4, railTop - 0.02, south + 0.07);
  lifeRing(kit, -17.4, railTop - 0.04, south + 0.13, 0, 0.26);
  coil(kit, -17.0, y, south + 0.4, 0.16, 3, 0xc8b070);
}
