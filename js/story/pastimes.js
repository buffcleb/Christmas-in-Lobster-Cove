// story/pastimes.js — what the two activities of a walk need and what stands
// there all the time: the parcel stand by the bait shop, and on the promenade
// two heaps of snowballs with a crate on the sea wall for the cans.
import * as THREE from 'three';
import { bevelBox } from '../bevel.js';
import { crate } from '../harbor/gear.js';
import { snowSlab } from '../snowShapes.js';
import { sign } from './signs.js';
import { dice } from './pieces.js';

export const STAND = { x: -20.9, z: -10.85, top: 0.78 };
export const HEAPS = { practice: { x: 13.8, z: -11.35 }, challenge: { x: 12.15, z: -11.35 } };
export const WALL = { y: 1.48, z: -16.24 }; // the flat top of the sea wall
export const CRATE = { x: 14.05, h: 0.34 };

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const WOOD = 0x6a5236, OLD = 0x54432f;

function stand(kit) {
  const { x, z, top } = STAND;
  kit.within(x, 0, z, 0, () => {
    for (let i = 0; i < 5; i++) kit.add('wood', bevelBox(1.62, 0.035, 0.135, 0.006), i % 2 ? WOOD : 0x735a3c, 0, top - 0.018, -0.29 + 0.145 * i, 0, 0.003 * (i - 2));
    for (const a of [-1, 1]) {
      for (const c of [-1, 1]) kit.add('wood', bevelBox(0.07, top - 0.03, 0.07, 0.008), OLD, a * 0.72, top / 2 - 0.015, c * 0.27);
      kit.add('wood', bevelBox(0.05, 0.08, 0.6, 0.008), OLD, a * 0.72, top - 0.09, 0);
      kit.add('wood', bevelBox(0.055, 1.02, 0.055, 0.008), OLD, a * 0.56, top + 0.46, 0.33);
    }
    kit.add('wood', bevelBox(1.44, 0.07, 0.04, 0.008), OLD, 0, top - 0.09, -0.31);
    kit.add('wood', bevelBox(1.24, 0.36, 0.03, 0.008), 0x274a38, 0, top + 0.79, 0.3);
    kit.add('snow', snowSlab(1.28, 0.06, 0.12), 0xffffff, 0, top + 0.98, 0.32);
    // a few more, still waiting for their labels, on the ground below
    for (const [px, w, h, d, paper, ribbon, ry] of [[-0.35, 0.44, 0.3, 0.34, 0x7a1f1a, 0xd8cfb8, 0.2], [0.28, 0.36, 0.22, 0.3, 0x8d6a42, 0x2a5b3c, -0.3]]) kit.within(px, h / 2 + 0.01, 0.04, ry, () => {
      kit.add('wood', bevelBox(w, h, d, 0.01), paper);
      kit.add('wood', box(0.04, h + 0.008, d + 0.008), ribbon); kit.add('wood', box(w + 0.008, h + 0.008, 0.04), ribbon);
    });
  });
  sign('parcels', x, top + 0.79, z + 0.28, 1.18);
}
// snowballs piled like cannonballs in a low crate, and a board that says what for
function heap(kit, name, { x, z }) {
  crate(kit, x, 0.02, z, 0, 0x7a6242, 0.7, 0.26, 0.5);
  for (const [n, m, y] of [[5, 4, 0.27], [4, 3, 0.34], [3, 2, 0.41], [2, 1, 0.48]]) for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) {
    const r = 0.052 + 0.008 * dice(i + 7 * k, y);
    kit.add('snow', new THREE.IcosahedronGeometry(r, 2), 0xffffff, x + 0.118 * (i - (n - 1) / 2) + 0.012 * (dice(i, k) - 0.5), y, z + 0.108 * (k - (m - 1) / 2) + 0.012 * (dice(k, i) - 0.5));
  }
  kit.add('wood', bevelBox(0.05, 1.12, 0.05, 0.008), OLD, x, 0.56, z - 0.31);
  kit.add('wood', bevelBox(0.68, 0.36, 0.028, 0.006), WOOD, x, 1.02, z - 0.27);
  sign(name, x, 1.02, z - 0.252, 0.64, Math.PI);
}
export function pastimes(kit) {
  stand(kit);
  for (const [name, at] of Object.entries(HEAPS)) heap(kit, name, at);
  crate(kit, CRATE.x, WALL.y - 0.01, WALL.z - 0.06, 0.05, 0x6b5a40, 0.66, CRATE.h);
}
