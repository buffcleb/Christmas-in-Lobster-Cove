// walk/places.js — where walking starts, where it ends although the ground
// goes on, what the places are called, and how thick a tree is.
import { CONIFERS } from '../trees/conifers.js';
import { BARE } from '../trees/bareTrees.js';

export const START = { x: 0, z: -9.4, yaw: Math.PI }; // foot of Main Street, looking up it to the church
export const STARTS = [[0, 0, -13.6]];
export function closed(x, z) {
  if (x < -40 || x > 41.5 || z > 33) return true;             // open snow: nothing more to see
  if (x > -28.6 && x < 28.8 && z < -15.7) return !(x > -22.6 && x < -14.6); // the sea wall, open at the gangway
  return x <= -28.6 && z < -14.6;                              // the western rocks
}

// what one cannot walk through: the trunk and the low branches, not the crown
export function treeCircles(trees) {
  const out = [];
  for (const t of trees) {
    const c = CONIFERS[t.kind], b = BARE[t.kind];
    if (c) out.push({ x: t.x, z: t.z, r: Math.max(0.25, (c.base > 0.25 ? 0.4 : 0.95) * c.r * t.h / c.h) });
    else if (b) out.push({ x: t.x, z: t.z, r: t.kind === 'thicket' ? 0.4 : 0.35 });
  }
  return out;
}

// name, middle, reach in metres
export const PLACES = [
  ['Main Street', 0, 2, 7], ['The Meetinghouse', 0, 13, 5.5], ['The Promenade', 14, -13, 7], ['The Promenade', -9, -13, 6],
  ['The Town Wharf', -18.7, -26, 9.5], ['Pete’s Lobster Shack', -27.4, -11.4, 3], ['Bait & Tackle', -21.9, -11.2, 2.6],
  ['Lighthouse Point', 34, -20, 8], ['West Lane', -14, 8, 7], ['The Common', -24, 24, 9],
  ['12 Harbor Row', 25, -7.6, 4.5], ['8 Harbor Row', 9.6, -6.4, 4], ['The Snowball Range', 13, -10.7, 2.6],
];
export function placeAt(x, z) {
  let best = null, near = 1;
  for (const [name, px, pz, r] of PLACES) {
    const d = Math.hypot(x - px, z - pz) / r;
    if (d < near) { near = d; best = name; }
  }
  return best;
}
