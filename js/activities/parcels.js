// activities/parcels.js — five Christmas parcels, each one mesh: paper, ribbon,
// a bow and a label. `flat` is the height of its middle above the floor.
import * as THREE from 'three';
import { createKit } from '../harbor/kit.js';
import { bevelBox } from '../bevel.js';
import { glass } from '../adventure/ornamentShapes.js';
import { STAND } from '../story/pastimes.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
// name, dot in the sign, paper, ribbon, width, height, depth
export const PARCELS = [
  { name: 'the red parcel', dot: '#d23b2c', paper: 0xa8231a, ribbon: 0xe2b85a, size: [0.4, 0.26, 0.3] },
  { name: 'the green parcel', dot: '#3f9a62', paper: 0x1f5c3c, ribbon: 0xf0e9d8, size: [0.32, 0.32, 0.3] },
  { name: 'the brown parcel', dot: '#b98a54', paper: 0x9a7346, ribbon: 0xb3261c, size: [0.46, 0.2, 0.3] },
  { name: 'the blue parcel', dot: '#5b8fd0', paper: 0x2c5488, ribbon: 0xd5dce4, size: [0.3, 0.24, 0.28] },
  { name: 'the white parcel', dot: '#f0eadb', paper: 0xddd5c2, ribbon: 0x2a6b46, size: [0.36, 0.22, 0.32] },
];
// on the stand: x and z beside its middle, height of the floor it lies on, turn
const PILE = [[-0.4, 0.05, 0, 0.1], [0.1, 0.08, 0, -0.15], [0.52, -0.02, 0, 0.3], [-0.42, 0.04, 0.26, -0.3], [0.1, 0.08, 0.32, 0.35]];

export function parcel({ paper, ribbon, size: [w, h, d] }) {
  const kit = createKit(), group = new THREE.Group(), material = glass();
  const put = (geo, hex, ...at) => kit.add('paper', geo, hex, ...at);
  material.emissiveIntensity = 0.16; material.roughness = 0.5;
  put(bevelBox(w, h, d, 0.012), paper);
  put(box(0.045, h + 0.008, d + 0.008), ribbon); put(box(w + 0.008, h + 0.008, 0.045), ribbon);
  for (const s of [-1, 1]) { // the bow: two loops, two ends
    put(new THREE.TorusGeometry(0.045, 0.013, 6, 14).scale(1, 0.72, 1.7), ribbon, s * 0.045, h / 2 + 0.032, 0, 0, 0, s * 0.35);
    put(box(0.085, 0.006, 0.03), ribbon, s * 0.055, h / 2 + 0.01, 0.045, 0, s * 0.7, 0);
  }
  put(new THREE.SphereGeometry(0.022, 8, 6), ribbon, 0, h / 2 + 0.03, 0);
  put(box(0.1, 0.004, 0.06), 0xf2ead6, -w * 0.28, h / 2 + 0.005, -d * 0.28, 0, 0.2);
  kit.build(group, { paper: material }, 'parcel');
  const [mesh] = group.children;
  mesh.layers.set(1); // too small for the harbour mirror
  return { mesh, flat: h / 2 + 0.004 };
}
export const onStand = (i, flat) => { const [x, z, y, ry] = PILE[i]; return { x: STAND.x + x, y: STAND.top + y + flat, z: STAND.z + z, ry }; };
