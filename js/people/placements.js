// people/placements.js — where everyone stands and what they wear.
// Ground truth used here (verified against the built geometry):
//   town snowfield y 0 · Main Street path y 0.06 (x ±2.2, z −11..15.2)
//   wharf deck y 0.62 (rails x −22.35..−15.15, z −17.6..−36.15)
//   church stoop top 0.19 at z 15.0, door face z 15.28 (tower front)
//   house W porch z 0..1.5 (x −14.7..−9.3) · hero porch front z −6.0
//   Pete's shack footprint x −29.7..−25.1 z −10.3..−6.1 · bait −23.85..−19.95
//   trap tree (−16.9, −20.0) on the deck · esplanade bulb lines z −12.3/−14.9
// Nobody sits inside a wall, rail, trap or snowbank; walkers keep clear of
// each other and of the carolers on the street.
import { makeRng } from './defs.js';

const rng = makeRng(20251224);
const pick = (arr) => arr[Math.floor(rng() * arr.length)];

// face from (x,z) toward (tx,tz); the figure faces −z at yaw 0
export function faceTo(x, z, tx, tz) {
  return Math.atan2(-(tx - x), -(tz - z));
}

const S = 0.94 + rng() * 0.12; // gentle build variation

// ---- the townsfolk: 15 people, 3 walkers, 1 dog, 1 snowman ----
export const PLANS = [
  // -- carolers on the Main Street path before the church stoop --
  { name: 'caroler-1', group: 'carolers', x: -1.6, z: 13.8, gy: 0.06, h: 1.74, build: S,
    coat: 'navy', hat: 'beanie', hatHex: 0x2a3550, skin: 0, scarf: 0, pose: 'book',
    face: [0.2, 14.1] },
  { name: 'caroler-2', group: 'carolers', x: -0.5, z: 14.4, gy: 0.06, h: 1.65, build: S,
    coat: 'plaid', hat: 'beanie', hatHex: 0xa03028, skin: 1, scarf: 2, pose: 'book',
    face: [-1.2, 13.9] },
  { name: 'caroler-3', group: 'carolers', x: 0.7, z: 13.6, gy: 0.06, h: 1.80, build: S,
    coat: 'red', hood: true, hat: null, skin: 2, scarf: 1, pose: 'book',
    face: [1.4, 14.2] },
  { name: 'caroler-4', group: 'carolers', x: 1.7, z: 14.3, gy: 0.06, h: 1.60, build: S,
    coat: 'plaid', hat: 'beanie', hatHex: 0x2e5238, skin: 3, scarf: 4, pose: 'lantern',
    face: [0.4, 14.0] },

  // -- lobsterman + helper on the wharf deck by the trap tree --
  { name: 'fisherman', group: 'wharf', x: -16.3, z: -17.95, gy: 0.62, h: 1.76, build: S,
    coat: 'oilskin', hat: 'souwest', hatHex: 0xd9a520, skin: 1, scarf: 3, pose: 'pocket',
    face: [-16.9, -20.0] },
  { name: 'helper', group: 'wharf', x: -18.4, z: -22.2, gy: 0.62, h: 1.68, build: S,
    coat: 'navy', hat: 'beanie', hatHex: 0xc8952d, skin: 4, scarf: 1, pose: 'down',
    face: [-17.2, -19.0] },

  // -- parent + child looking at the gold house's lights --
  { name: 'parent', group: 'hero', x: 24.0, z: -8.3, gy: 0, h: 1.75, build: S,
    coat: 'charcoal', hat: 'beanie', hatHex: 0x3c4048, skin: 2, scarf: 0, pose: 'shoulder',
    face: [25.0, -6.2] },
  { name: 'child-hero', group: 'hero', x: 24.9, z: -8.7, gy: 0, h: 1.22, build: S,
    coat: 'red', hood: true, hat: null, skin: 2, scarf: 1, pose: 'down',
    face: [25.0, -6.2] },

  // -- two talking outside Pete's Lobster Shack --
  { name: 'pete-1', group: 'petes', x: -25.9, z: -10.9, gy: 0, h: 1.69, build: S,
    coat: 'mustard', hat: 'beanie', hatHex: 0x7a2e28, skin: 0, scarf: 4, pose: 'raise',
    face: [-24.5, -11.5] },
  { name: 'pete-2', group: 'petes', x: -24.5, z: -11.5, gy: 0, h: 1.74, build: S,
    coat: 'green', hat: 'souwest', hatHex: 0xd9a520, skin: 3, scarf: 2, pose: 'down',
    face: [-25.9, -10.9] },

  // -- two children building a snowman beside the red house (W) --
  { name: 'kid-1', group: 'redhouse', x: -11.2, z: -1.5, gy: 0, h: 1.15, build: S,
    coat: 'plaid', hat: 'beanie', hatHex: 0xc8952d, skin: 1, scarf: 1, pose: 'crouch',
    face: [-11.9, -2.6] },
  { name: 'kid-2', group: 'redhouse', x: -12.6, z: -1.9, gy: 0, h: 1.25, build: S,
    coat: 'navy', hat: 'beanie', hatHex: 0x2e5238, skin: 4, scarf: 3, pose: 'down',
    face: [-11.9, -2.6] },

  // -- home with the tree: one ready to lift it down, one telling them how --
  { name: 'tree-1', group: 'truck', x: 18.9, z: -10.3, gy: 0, h: 1.78, build: S,
    coat: 'plaid', hat: 'beanie', hatHex: 0x2a3550, skin: 4, scarf: 2, pose: 'down',
    face: [17.6, -10.2] },
  { name: 'tree-2', group: 'truck', x: 16.0, z: -10.7, gy: 0, h: 1.66, build: S,
    coat: 'green', hat: 'beanie', hatHex: 0xc8952d, skin: 1, scarf: 0, pose: 'raise',
    face: [17.6, -9.6] },
];

// ---- walkers: analytic back-and-forth paths, feet never slide ----
export const WALKERS = [
  { name: 'couple-a', group: 'couple', axis: 'x', a: -12.4, b: 0.9, fixed: -13.05,
    lane: 0, v: 0.55, gy: 0, h: 1.72, build: S, coat: 'green', hat: 'beanie', hatHex: 0x2a3550,
    skin: 0, scarf: 1, turn: 1.5 },
  { name: 'couple-b', group: 'couple', axis: 'x', a: -12.4, b: 0.9, fixed: -13.65,
    lane: 0, v: 0.55, gy: 0, h: 1.64, build: S, coat: 'plaid', hat: 'souwest', hatHex: 0xd9a520,
    skin: 4, scarf: 4, turn: 1.5 },
  { name: 'dog-walker', group: 'street', axis: 'z', a: -8.0, b: 6.0, fixed: 0.9,
    lane: 0, v: 0.6, gy: 0.06, h: 1.73, build: S, coat: 'red', hood: true, hat: null,
    skin: 2, scarf: 2, turn: 1.5 },
  { name: 'lane-walker', group: 'lane', axis: 'x', a: -26.5, b: -6.0, fixed: 7.7,
    lane: 0, v: 0.62, gy: 0, h: 1.76, build: S, coat: 'charcoal', hat: 'beanie', hatHex: 0x7a2e28,
    skin: 3, scarf: 3, turn: 1.8 },
];

export const DOG = { name: 'dog', owner: 'dog-walker', ahead: 1.35, side: 0.45, gy: 0.06 };
export const SNOWMAN = { x: -11.9, z: -2.6, gy: 0 };

// every plan gets the deterministic palette picks the figure needs
for (const p of [...PLANS, ...WALKERS]) {
  p.pants = pick([0x2c3038, 0x3a3226, 0x26303e]);
  p.boot = pick([0x1e1a16, 0x4a3428]);
  p.mitt = pick([0xa03028, 0xc8952d, 0x2e5238, 0x3c4048]);
  if (p.face) p.yaw = faceTo(p.x, p.z, p.face[0], p.face[1]);
}
const SKIN_HEX = [0xe8b89a, 0xd9a07a, 0xc08858, 0x8a5a3a, 0xf0c8a8];
for (const p of [...PLANS, ...WALKERS]) p.skinHex = SKIN_HEX[p.skin];

// ---- faces (round 15): hair colour + style, eye colour, beard. Hair styles:
// 'short' and 'long' (shoulder length); 0xa8a49c is the gray. ----
const FACE = {
  'caroler-1': { hair: [0x2a1c14, 'short'], eye: 0x4a6a8a },
  'caroler-2': { hair: [0x8c3f1e, 'long'], eye: 0x4a3626 },
  'caroler-3': { hair: [0x5a3a22, 'short'], eye: 0x4a6a4a },
  'caroler-4': { hair: [0x2a1c14, 'short'], eye: 0x4a3626 },
  fisherman: { hair: [0xa8a49c, 'short'], eye: 0x6a6a6a, beard: true },
  helper: { hair: [0xa8a49c, 'short'], eye: 0x4a6a8a },
  parent: { hair: [0x5a3a22, 'long'], eye: 0x4a3626 },
  'child-hero': { hair: [0x2a1c14, 'short'], eye: 0x4a6a4a },
  'pete-1': { hair: [0x8a6236, 'short'], eye: 0x4a3626 },
  'pete-2': { hair: [0x2a1c14, 'short'], eye: 0x6a6a6a },
  'kid-1': { hair: [0x8c3f1e, 'short'], eye: 0x4a3626 },
  'kid-2': { hair: [0x5a3a22, 'short'], eye: 0x4a6a8a },
  'tree-1': { hair: [0x5a3a22, 'short'], eye: 0x4a6a4a, beard: true },
  'tree-2': { hair: [0x8a6236, 'long'], eye: 0x4a6a8a },
  'lane-walker': { hair: [0x2a1c14, 'short'], eye: 0x4a3626 },
  'couple-a': { hair: [0x2a1c14, 'short'], eye: 0x4a3626 },
  'couple-b': { hair: [0x8a6236, 'long'], eye: 0x4a6a4a },
  'dog-walker': { hair: [0x2a1c14, 'short'], eye: 0x4a3626 },
};
for (const p of [...PLANS, ...WALKERS]) {
  const f = FACE[p.name];
  p.hairHex = f.hair[0];
  p.hairStyle = f.hair[1];
  p.beard = !!f.beard;
  p.eyeHex = f.eye;
}
