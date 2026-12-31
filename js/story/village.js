// story/village.js — where everything stands, and why. Nothing on a trodden
// path, nothing in front of a door, all of it by hand: the same on every load.
import * as THREE from 'three';
import { createKit } from '../harbor/kit.js';
import { barrel, buoy, coil, crate, trap } from '../harbor/gear.js';
import { driftHeight } from '../snowDrifts.js';
import { bevelBox } from '../bevel.js';
import { heroLampRig } from '../lamps.js';
import { bench, bin, mailbox, postBox, shovel, ladder } from './pieces.js';
import { woodRack, stoneWall, dory } from './yard.js';
import { truck } from './truck.js';
import { sign, buildSigns } from './signs.js';
import { pastimes } from './pastimes.js';
import { tyreTracks } from './tracks.js';

export const TRUCK = { x: 17.4, z: -7.6 };
// house, its number, the door's middle and the wall's face
export const DOORS = [['12', 25, -4.2], ['8', 9.6, -2.9], ['4', -9.2, 2.0], ['3', -25.9, 0.1], ['10', 15.9, 10.4], ['21', -22.7, 12.0], ['17', -15.1, 15.2], ['25', 24, 19]];

export function buildVillage(scene) {
  const group = new THREE.Group(), kit = createKit();
  group.name = 'village';
  const floor = (x, z) => driftHeight(x, z);
  const post = (x, z, h, hex = 0x4a3f30, w = 0.09) => kit.add('wood', bevelBox(w, h, w, 0.01), hex, x, h / 2, z);

  // the quay: two benches looking out over the harbour, a bin, the post box
  bench(kit, 6.6, 0, -11.1); bin(kit, 5.35, 0, -11.1); bench(kit, -6.2, 0, -11.1, 0.04);
  postBox(kit, 4.2, 0, -11.05); sign('post', 4.2, 0.74, -11.33, 0.4);
  // the corner of Main Street
  post(-3.75, -11.15, 2.58, 0x2a3430, 0.07);
  for (const [n, y, ry] of [['main', 2.5, Math.PI / 2], ['wharf', 2.24, 0]]) {
    kit.add('wood', bevelBox(0.8, 0.165, 0.15, 0.005), 0x1f3b2e, -3.75, y, -11.15, 0, ry); // a sleeve around the post
    for (const k of [-0.072, 0.072]) sign(n, -3.75 + (ry ? k : 0), y, -11.15 + (ry ? 0 : k), 0.78, ry + (k < 0 ? 0 : Math.PI));
  }
  // little stakes carry the lights along the promenade
  for (const [z, a, b] of [[-12.3, -28, 28], [-14.9, -28, -20.8], [-14.9, -13.8, 28]]) for (let i = 0, n = Math.round((b - a) / 1.1); i <= n; i++) kit.add('iron', new THREE.CylinderGeometry(0.012, 0.016, 0.72, 5), 0x20262a, a + i * (b - a) / n, 0.3, z + 0.012);

  // the gold house: a field-stone wall, the ladder still up from hanging lights
  stoneWall(kit, [20.4, -10.5], [23.5, -10.4]); stoneWall(kit, [26.4, -10.4], [29.6, -10.6]);
  mailbox(kit, 26.2, 0, -11.05, 0.08); ladder(kit, 28.6, floor(28.6, -5.6), -5.62, 0, 0.2, 4.6);
  shovel(kit, 22.35, floor(22.35, -4.6), -4.72, 0, 0.17); woodRack(kit, 20.72, floor(20.6, -1.9), -1.9, Math.PI / 2);
  // the tree has just come home
  truck(kit, TRUCK.x, 0.02, TRUCK.z, Math.PI, 0x4a6b70);
  // the grey house: its path half dug, the shovel left standing in the bank
  mailbox(kit, 10.7, 0, -11.0, -0.1, 0x2d3b44); shovel(kit, 8.25, floor(8.25, -6.3) - 0.12, -6.3, 0.7, 0.12, 0x7a2f24);
  // the red house: a tumbled bit of old wall
  stoneWall(kit, [-14.7, -10.5], [-11.0, -10.35], 0.42); mailbox(kit, -10.65, 0, -11.05, 0.05, 0x7c2b23);
  shovel(kit, -6.35, floor(-6.35, 1.7), 1.78, 0, 0.17);
  // west lane and the houses behind
  mailbox(kit, -20.2, 0, 10.25, 0.1, 0x3b4a3c, false); mailbox(kit, -13.35, 0, 10.35, -0.06); mailbox(kit, 13.6, 0, 9.05, 0.05); mailbox(kit, 22.7, floor(22.7, 16.4), 16.4, 0, 0x2d3b44, false);
  woodRack(kit, -18.95, floor(-19, 17), 17.4, -Math.PI / 2, 1.5);
  // the shops: a board out front, signs on iron arms, the yard's clutter
  for (const s of [-1, 1]) kit.add('wood', bevelBox(0.62, 0.98, 0.03, 0.006), 0x3c3226, -29.0, 0.49, -11.0 + s * 0.16, s * -0.17);
  sign('chowder', -29.0, 0.52, -11.18, 0.55, 0);
  for (const [n, x, y, wz] of [['petes', -25.35, 2.0, -10.3], ['bait', -20.2, 1.85, -9.9]]) {
    kit.add('iron', new THREE.BoxGeometry(0.03, 0.03, 0.78), 0x1b1f22, x, y + 0.36, wz - 0.37);
    kit.add('iron', new THREE.BoxGeometry(0.02, 0.02, 0.55), 0x1b1f22, x, y + 0.2, wz - 0.17, 0.75);
    for (const z of [-0.2, -0.62]) kit.add('iron', new THREE.BoxGeometry(0.012, 0.1, 0.012), 0x1b1f22, x, y + 0.3, wz + z);
    kit.add('wood', bevelBox(0.03, 0.48, 0.58, 0.006), 0x3c3226, x, y + 0.02, wz - 0.41);
    sign(n, x - 0.008, y + 0.02, wz - 0.41, 0.56, Math.PI / 2, true);
  }
  bin(kit, -30.3, 0, -10.9);
  trap(kit, -31.1, 0, -9.3, 0.2); trap(kit, -31.05, 0.42, -9.28, 0.28, 0x7a6a2c); trap(kit, -31.2, 0, -8.5, 0.1, 0x3f5b66);
  buoy(kit, -30.5, 0.05, -8.9, 0xc8c2b0, 0xb5341f, 1.4, 0.4); coil(kit, -30.55, 0, -9.5);
  crate(kit, -24.35, 0, -8.1, 0.2); crate(kit, -24.4, 0.35, -8.1, -0.1, 0x6b5a40); barrel(kit, -19.35, 0, -8.7);
  dory(kit, -33.4, floor(-33.4, -8) - 0.03, -8.0, 0.35);
  // the church notice
  post(-4.35, 12.07, 1.7, 0xd9d3c4); post(-5.45, 12.07, 1.7, 0xd9d3c4);
  kit.add('wood', bevelBox(1.12, 0.8, 0.05, 0.01), 0xd9d3c4, -4.9, 1.3, 12.0); sign('church', -4.9, 1.3, 11.95, 0.98);
  kit.add('snow', new THREE.BoxGeometry(1.2, 0.05, 0.12), 0xffffff, -4.9, 1.73, 12);

  pastimes(kit); // the parcel stand, the snowballs
  for (const [n, x, z] of DOORS) sign(`no${n}`, x - 0.74, 1.72, z - 0.055, 0.2);

  const vc = (roughness, name = '', more = {}) => Object.assign(new THREE.MeshStandardMaterial({ vertexColors: true, roughness, ...more }), { name });
  const mats = {
    wood: vc(0.88), iron: vc(0.6), stone: vc(0.9, 'stone'), car: vc(0.42), glass: vc(0.12, '', { envMapIntensity: 1.4 }),
    paint: vc(0.8), snow: new THREE.MeshStandardMaterial({ color: 0xdfe9f7, roughness: 0.92 }),
  };
  for (const [k, m] of Object.entries(mats)) {
    heroLampRig.apply(m);
    if (k === 'snow' || k === 'glass') continue;
    const before = m.onBeforeCompile; // like the people's clothes: the sky's own faint light
    m.onBeforeCompile = (p, r) => { before.call(m, p, r); p.fragmentShader = p.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * vec3(0.105, 0.120, 0.150);\n#include <opaque_fragment>'); };
  }
  kit.build(group, mats, 'village');
  buildSigns(group);
  scene.add(group);
  tyreTracks(scene, [[[17.4, -5.6], [17.4, -9.0], [17.9, -11.4], [20.4, -13.3], [24, -13.8], [29.5, -13.7]]]);
  return group;
}
