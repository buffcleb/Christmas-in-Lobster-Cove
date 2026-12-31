// lighthouse/ledge.js — the low granite ledge the point stands on. A flat
// slab plus dodecahedron chunks break the silhouette; its bottom (y −0.7)
// sits below the waterline (−0.45) with the existing riprap headland lapping
// its shore side, so nothing floats. Snow caps the top (y 1.14) with a few
// wind drifts. The tower plinth is born here too (rock-coloured).
import * as THREE from 'three';
import { bake, rnd, LH } from './defs.js';
import { boulderGeometry } from '../boulder.js';
import { snowSlab } from '../snowShapes.js';

const CHUNKS = [
  // the chunk at 30.3,-25.9 sat on the postcard sightline to the cottage
  // door; lowered to a knee-high stone so door and windows read
  [30.1, 0.15, -26.2, 2.2, 0.7, 1.8],
  [41.2, 0.45, -25.6, 2.0, 1.2, 1.8],
  [41.9, 0.4, -18.3, 1.8, 1.05, 1.6],
  [29.9, -0.1, -17.7, 1.9, 0.9, 1.7],   // lies under the boardwalk
  [36.6, -0.05, -27.7, 1.5, 0.9, 1.3],
  [42.7, -0.05, -22.0, 1.35, 0.85, 1.2],
  [33.0, -0.1, -27.2, 1.2, 0.8, 1.1],
  [38.6, -0.15, -26.9, 1.1, 0.75, 1.0],
];

const DRIFTS = [
  [32.4, 1.05, -26.3, 2.2, 0.3, 0.6],   // seaward of the boardwalk
  [39.5, 1.12, -20.0, 2.8, 0.45, 2.0],
  [36.4, 1.05, -26.5, 2.0, 0.3, 0.5],
  [36.0, 1.08, -18.1, 1.5, 0.35, 1.1],
];

export function addLedge(ctx) {
  // slab: top y 1.0, x 29.5..42, z −27..−16.5
  ctx.push('rock', bake(new THREE.BoxGeometry(12.5, 1.7, 10.5),
    [35.75, 0.15, -21.75], [0, 0, 0], [1, 1, 1], 0x3a4048));
  // chunks: uneven granite, cool greys with the occasional warm patch —
  // round 35: the seeded boulder shape replaces the dodecahedron chunks
  const rock = boulderGeometry(5);
  for (const [cx, cy, cz, sx, sy, sz] of CHUNKS) {
    const l = 0.2 + rnd() * 0.12;
    const col = new THREE.Color().setHSL(rnd() < 0.25 ? 0.08 : 0.58, 0.06, l);
    ctx.push('rock', bake(rock, [cx, cy, cz],
      [rnd() * 0.6, rnd() * Math.PI, rnd() * 0.6], [sx, sy, sz], col));
  }
  // stone plinth where the tower meets the snow
  ctx.push('rock', bake(new THREE.CylinderGeometry(2.02, 2.14, 0.55, 20),
    [LH.x, 1.22, LH.z], [0, 0, 0], [1, 1, 1], 0x4a505a));
  // snow cap + drifts
  ctx.push('snow', bake(snowSlab(11.9, 0.2, 9.9), [35.75, 1.06, -21.75]));
  const ico = new THREE.IcosahedronGeometry(1, 3);
  for (const [cx, cy, cz, sx, sy, sz] of DRIFTS) {
    ctx.push('snow', bake(ico, [cx, cy, cz], [0, rnd() * Math.PI, 0], [sx, sy, sz]));
  }
}
