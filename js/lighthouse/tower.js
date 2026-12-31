// lighthouse/tower.js — the tapered white round tower: body, three small
// dark windows with sills and lintels, and the west-north-west door with its
// wreath (the postcard camera looks straight at it). The gallery/lantern/roof
// live in top.js; the plinth is born with the ledge.
import * as THREE from 'three';
import { bake, place, colorize, towerR, LH, TOWER, DOOR_N, DOOR_TH } from './defs.js';

const WINDOWS = [
  { y: 4.6, n: [0, -1] },        // north — straight at the postcard
  { y: 7.6, n: [-0.71, -0.71] }, // north-west
  { y: 10.4, n: [-1, 0] },       // west
];

export function addTower(ctx) {
  // body: r 1.95 at y 0.95 (sunk 0.19 into the ledge snow) → r 1.4 at 12.0
  ctx.push('white', bake(new THREE.CylinderGeometry(TOWER.r1, TOWER.r0,
    TOWER.y1 - TOWER.y0, 22), [LH.x, (TOWER.y0 + TOWER.y1) / 2, LH.z]));

  // windows: dark glass + white sill and lintel, facing their normal
  for (const w of WINDOWS) {
    const th = Math.atan2(w.n[0], w.n[1]);
    const r = towerR(w.y) + 0.02;
    const px = LH.x + w.n[0] * r, pz = LH.z + w.n[1] * r;
    ctx.push('darkGlass', bake(new THREE.BoxGeometry(0.55, 0.85, 0.05),
      [px, w.y, pz], [0, th, 0]));
    ctx.push('white', place(new THREE.BoxGeometry(0.72, 0.09, 0.16),
      [0, -0.48, 0.02], th, [px, w.y, pz]));
    ctx.push('white', place(new THREE.BoxGeometry(0.66, 0.08, 0.1),
      [0, 0.47, 0.02], th, [px, w.y, pz]));
  }

  // door: frame + step (white), panel + knob + wreath (accent), all in a
  // local +z frame swung by DOOR_TH onto the west-north-west face
  const r = towerR(2.0) + 0.01;
  const px = LH.x + DOOR_N.x * r, pz = LH.z + DOOR_N.z * r;
  const at = (geo, local) => place(geo, local, DOOR_TH, [px, 0, pz]);
  ctx.push('white', at(new THREE.BoxGeometry(1.0, 2.05, 0.14), [0, 2.0, 0]));
  ctx.push('white', at(new THREE.BoxGeometry(1.15, 0.13, 0.65), [0, 1.06, 0.42]));
  // deep evergreen door panel + brass knob
  ctx.push('accent', colorize(at(new THREE.BoxGeometry(0.76, 1.82, 0.09), [0, 1.98, 0.07]), 0x1f3b2c));
  ctx.push('accent', colorize(at(new THREE.SphereGeometry(0.045, 8, 6), [0.24, 1.9, 0.13]), 0xc8a860));

  // wreath: green torus, red berries, red ribbon, on the door face
  const wy = 1.95;
  ctx.push('accent', colorize(at(new THREE.TorusGeometry(0.27, 0.065, 8, 18), [0, wy, 0.18]), 0x2d5a33));
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + 0.4;
    ctx.push('accent', colorize(at(new THREE.SphereGeometry(0.042, 6, 5),
      [Math.cos(a) * 0.27, wy + Math.sin(a) * 0.27, 0.21]), 0xc23b30));
  }
  ctx.push('accent', colorize(at(new THREE.BoxGeometry(0.16, 0.11, 0.05), [0, wy - 0.3, 0.2]), 0xc23b30));
}
