// boat/rig.js — what stands on the boat: mast, radar, antennas, exhaust,
// navigation lights, the pot hauler, and her gear on the working deck.
import * as THREE from 'three';
import { barrel, buoy, cleat, coil, crate, fender, lifeRing, netHeap, trap } from '../harbor/gear.js';
import { DECK, STERN, inside, sheer, shell } from './hull.js';
import { HOUSE } from './wheelhouse.js';

const rod = (r0, r1, h, n = 7) => new THREE.CylinderGeometry(r0, r1, h, n);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const H = Math.PI / 2, STEEL = 0x565e66, DARK = 0x2c3138;
export const MAST_TOP = [0, 6.6, -2.3]; // the bulb strings end here (boatLights.js)

function navLights(kit) {
  const y = HOUSE.roof + 0.26, x = HOUSE.w / 2 + 0.05;
  const lamp = (hex, a, b, c, r) => {
    kit.add('glow', rod(r, r, r * 2, 9), hex, a, b, c);
    kit.add('paint', rod(r * 1.25, r * 1.25, 0.02, 9), DARK, a, b + r * 1.15, c);
    kit.add('paint', rod(r * 1.3, r * 1.3, 0.03, 9), DARK, a, b - r * 1.2, c);
  };
  // red to port, green to starboard, each on its board; white at the masthead and astern
  for (const [s, hex, board] of [[-1, 0xff2a18, 0x6e1a12], [1, 0x18d860, 0x124a2a]]) {
    kit.add('paint', box(0.03, 0.2, 0.34), board, s * (x - 0.07), y, HOUSE.z - 0.5);
    lamp(hex, s * x, y, HOUSE.z - 0.5, 0.04);
  }
  lamp(0xffe9b8, MAST_TOP[0], MAST_TOP[1] + 0.1, MAST_TOP[2], 0.06);
  lamp(0xfff0d0, 0, HOUSE.roof + 0.3, HOUSE.z + 0.86, 0.035);
}

function mast(kit) {
  const [, top, z] = MAST_TOP, foot = HOUSE.roof;
  kit.add('paint', rod(0.035, 0.065, top - foot, 9), 0x8d8f8c, 0, (top + foot) / 2, z);
  kit.add('paint', rod(0.022, 0.022, 1.3, 7), 0x8d8f8c, 0, 5.5, z, 0, 0, H);
  kit.add('paint', rod(0.09, 0.11, 0.1, 9), STEEL, 0, foot + 0.16, z);
  // radar: a scanner bar turned a little, on its bracket
  kit.add('paint', box(0.3, 0.04, 0.34), STEEL, 0, foot + 1.0, z + 0.2);
  kit.add('paint', rod(0.13, 0.15, 0.17, 12), 0xd9d8d0, 0, foot + 1.1, z + 0.26);
  kit.add('paint', box(1.05, 0.09, 0.12), 0xd9d8d0, 0, foot + 1.25, z + 0.26, 0, 0.5);
  // two whips, a mushroom for the satellites, a floodlight over the deck
  for (const [x, h, c] of [[-0.72, 2.3, 0xcfd2d0], [0.7, 1.7, 0xcfd2d0]]) {
    kit.add('paint', rod(0.006, 0.014, h, 5), c, x, foot + 0.2 + h / 2, HOUSE.z + 0.55, 0.05, 0, x * -0.06);
    kit.add('paint', rod(0.025, 0.03, 0.18, 6), DARK, x, foot + 0.2, HOUSE.z + 0.55);
  }
  kit.add('paint', new THREE.SphereGeometry(0.075, 9, 5, 0, 7, 0, H), 0xe4e2d8, 0.42, foot + 0.32, HOUSE.z + 0.5);
  kit.add('paint', rod(0.02, 0.02, 0.2, 5), STEEL, 0.42, foot + 0.23, HOUSE.z + 0.5);
  kit.add('paint', box(0.2, 0.13, 0.1), DARK, -0.35, foot + 0.3, HOUSE.z + 0.8, 0.5);
}

function exhaust(kit) {
  const x = -HOUSE.w / 2 - 0.13, z = HOUSE.z + 0.6, top = HOUSE.roof + 0.75;
  kit.add('paint', rod(0.055, 0.055, top - DECK, 10), 0x5a4a40, x, (top + DECK) / 2, z);
  kit.add('paint', rod(0.085, 0.085, 0.95, 10), 0x74787a, x, DECK + 1.0, z);         // the heat shield
  kit.add('paint', rod(0.057, 0.057, 0.22, 10), 0x171412, x, top - 0.1, z);          // soot
  kit.add('paint', rod(0.075, 0.075, 0.015, 10), 0x3a3029, x - 0.05, top + 0.05, z, 0, 0, 0.7); // the rain flap
  for (const y of [DECK + 0.6, DECK + 1.4]) kit.add('paint', box(0.12, 0.03, 0.05), DARK, x + 0.08, y, z);
}

function hauler(kit) {
  const x = inside(0.6) - 0.1, z = 0.6, y = sheer(z);
  kit.add('paint', box(0.34, y - DECK + 0.2, 0.3), 0x8d8f8c, x - 0.12, (y + DECK) / 2 + 0.1, z);
  for (const s of [-1, 1]) kit.add('paint', rod(0.2, 0.13, 0.05, 16), STEEL, x + 0.1 + s * 0.045, y + 0.28, z, 0, 0, s * H);
  kit.add('paint', rod(0.05, 0.05, 0.2, 8), DARK, x + 0.08, y + 0.28, z, 0, 0, H);
  kit.add('paint', rod(0.035, 0.045, 1.35, 7), STEEL, x, y + 0.62, z - 0.42, 0, 0, -0.12); // the davit and its block
  kit.add('paint', rod(0.03, 0.03, 0.5, 6), STEEL, x + 0.26, y + 1.3, z - 0.42, 0, 0, H - 0.2);
  kit.add('paint', rod(0.09, 0.09, 0.05, 12), 0x9a7a2a, x + 0.46, y + 1.2, z - 0.42, H);
}

export function rigging(kit, { hasHauler, trapHex, colours, seed }) {
  mast(kit); exhaust(kit); navLights(kit);
  if (hasHauler) hauler(kit);
  // cleats along the rails, a sampson post and the anchor on the foredeck
  for (const s of [-1, 1]) for (const z of [4.2, 0.0, -3.75]) cleat(kit, s * (shell(z, sheer(z))[0] - 0.05), sheer(z) + 0.04, z);
  kit.add('paint', rod(0.05, 0.06, 0.34, 8), 0x54432f, 0, sheer(-3.9) + 0.1, -3.9);
  kit.add('paint', rod(0.02, 0.02, 0.22, 6), STEEL, 0, sheer(-3.9) + 0.2, -3.9, 0, 0, H);
  coil(kit, 0.24, sheer(-3.6) - 0.04, -3.55, 0.17, 3);
  // the working deck: traps aft, bait barrels, a crate, a net, warp and buoys
  const [a, b] = colours;
  trap(kit, -0.62, DECK + 0.03, 3.72, 0.06, trapHex); trap(kit, -0.60, DECK + 0.45, 3.68, -0.07, trapHex);
  trap(kit, 0.52, DECK + 0.03, 3.78, -0.1, trapHex); trap(kit, -0.66, DECK + 0.03, 3.06, 0.12, trapHex);
  if (seed % 2) trap(kit, 0.54, DECK + 0.45, 3.74, 0.12, trapHex);
  barrel(kit, -0.98, DECK + 0.02, -0.55); barrel(kit, -1.02, DECK + 0.02, -0.02, 0x7a7f7c, 0.2, 0.55);
  crate(kit, 0.86, DECK + 0.03, -0.5, 0.12, seed % 2 ? 0x9a5a22 : 0x7a6242);
  crate(kit, 0.84, DECK + 0.38, -0.52, -0.08);
  if (seed % 3) netHeap(kit, -0.75, DECK + 0.02, 1.35, 0.42, 0.3);
  coil(kit, 0.72, DECK + 0.03, 2.55, 0.2, 4); coil(kit, -0.35, DECK + 0.03, 2.3, 0.15, 2, 0x4f7a68);
  for (let i = 0; i < 4; i++) buoy(kit, 0.62 + 0.21 * (i % 2), DECK + 0.1, 1.55 + 0.24 * i, a, b, H * 0.96, 0.5 * i);
  // buoys hung to dry beside the door, a life ring, fenders on the rail
  for (let i = 0; i < 3; i++) buoy(kit, -HOUSE.w / 2 - 0.1, DECK + 0.72 - 0.02 * i, HOUSE.z - 0.5 + 0.2 * i, a, b);
  lifeRing(kit, HOUSE.w / 2 + 0.06, DECK + 0.62, HOUSE.z - 0.28, H, 0.22);
  for (const z of [3.1, 0.9, -1.5]) for (const s of [-1, 1]) fender(kit, s * (shell(z, 0.5)[0] + 0.095), sheer(z) + 0.02, z);
  // mufflers of old tyre along the transom
  kit.add('paint', new THREE.TorusGeometry(0.2, 0.075, 8, 18), 0x1b1d20, -0.98, 0.42, STERN + 0.08);
}
