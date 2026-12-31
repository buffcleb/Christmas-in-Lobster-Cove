// The main wharf: weathered planks on pilings
// running from the sea wall out over the inlet, stairs along the
// wall and a landing over it, railings strung for the light show, a ladder,
// bollards and cleats; the gear on it is in harbor/wharfGear.js. Placement cleared scripts/vischeck.mjs BEFORE building:
// the whole structure sits west of the Main Street corridor (x −22.5..−8) so
// the church door and every protected sightline stay clear; it may cover the
// sea wall, which it does at the far west end. Built in code only, no
// PointLights — the lamp lenses are emissive fakes.
import * as THREE from 'three';
import { snowNoise, snowSlab } from './snowShapes.js';
import { createKit, snowField } from './harbor/kit.js';
import { cleat, fender } from './harbor/gear.js';
import { netMaterial } from './harbor/net.js';
import { wharfGear } from './harbor/wharfGear.js';
import { BOLLARDS, PILES } from './harbor/mooring.js';
import { boards, railing, stairs } from './harbor/timber.js';

const DECK_Y = 0.62;          // plank top
const PLANK_T = 0.09;
const RAIL_TOP = 1.37;
// Round 6 job 2: the deck was a 14 m-wide slab; a working lobster wharf is a
// narrow finger, so the east rail moved in to 7.2 m width.
const WEST = -22.35, EAST = -15.15;     // rail lines
const NORTH = -17.6, SOUTH = -36.15;   // deck extent (seaward end)

// the landing over the sea wall (wall top ~1.5) and the stairs up to it,
// which run along the wall
const BRIDGE = { x0: -20.3, x1: -17.2, z0: -17.3, z1: -14.05, top: 1.94 };
const STAIR = { z: -14.75, width: 1.2, steps: 10, run: 0.28, rails: [true, false] };

export function wharfLightLayout() {
  const y = RAIL_TOP + 0.05, by = 2.72;
  return [
    // west edge + seaward end + inner edge: the strings main.js feeds the show
    { zone: 'wharf', a: [WEST + 0.03, y, NORTH], b: [WEST + 0.03, y, SOUTH + 0.05], spacing: 0.5 },
    { zone: 'wharf', a: [WEST + 0.25, y, SOUTH + 0.03], b: [EAST - 0.15, y, SOUTH + 0.03], spacing: 0.5 },
    { zone: 'wharf', a: [EAST - 0.03, y, NORTH], b: [EAST - 0.03, y, SOUTH + 0.05], spacing: 0.5 },
    // the bridge's two handrails, answered by the boat mast strings
    { zone: 'wharf', a: [BRIDGE.x0 + 0.1, by, BRIDGE.z1 - 0.1], b: [BRIDGE.x0 + 0.1, by, BRIDGE.z0 + 0.1], spacing: 0.45 },
    { zone: 'wharf', a: [BRIDGE.x1 - 0.1, by, STAIR.z - STAIR.width / 2 - 0.05], b: [BRIDGE.x1 - 0.1, by, BRIDGE.z0 + 0.1], spacing: 0.45 },
  ];
}

export function buildWharf() {
  const group = new THREE.Group(), kit = createKit();
  group.name = 'wharf';
  const box = (hex, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0, bucket = 'timber') =>
    kit.add(bucket, new THREE.BoxGeometry(sx, sy, sz), hex, x, y, z, rx, ry, rz);
  const H = (i) => snowNoise(i * 7.31, i * 3.17 + 0.5); // 0..1, the same every time

  // ---- deck: boards across it, two lengths each with the joints staggered.
  // The seams fall on the lines the 'dock' surface draws its nails on (0.29 m)
  const mid = (WEST + EAST) / 2, W = 0.29, tones = [0x6b5a44, 0x5d4f3d, 0x77654a, 0x655844];
  for (let k = Math.ceil((SOUTH - 0.2) / W); (k + 1) * W <= NORTH + 0.65; k++) {
    const z = (k + 0.5) * W, joint = mid + (k % 2 ? 0.9 : -0.9);
    const x0 = WEST - 0.06 - 0.05 * H(k), x1 = EAST + 0.02 + 0.05 * H(k + 40);
    for (const [a, b, q] of [[x0, joint - 0.004, 0], [joint + 0.004, x1, 9]])
      box(tones[Math.floor(4 * H(k * 2 + q)) % 4], b - a, PLANK_T, W - 0.014, (a + b) / 2, DECK_Y - PLANK_T / 2 + 0.012 * (H(k + q) - 0.5), z, 0, 0.004 * (H(k + 5 + q) - 0.5), 0, 'dock');
  }
  // ---- under it: stringers, a cap beam on every row of piles, cross braces ----
  const len = NORTH - SOUTH + 0.7, zc = (NORTH + SOUTH) / 2 + 0.2, under = DECK_Y - PLANK_T;
  for (const x of [WEST + 0.3, mid - 1.8, mid, mid + 1.8, EAST - 0.3]) box(0x4a3f30, 0.15, 0.2, len, x, under - 0.1, zc);
  const pile = (x, z, r, top, hex = 0x4a3f33) => kit.add('piling', new THREE.CylinderGeometry(r * 0.94, r * 1.08, top + 1.9, 11, 5), hex, x, (top - 1.9) / 2, z, 0.012 * (H(z + x) - 0.5), H(x - z) * 6, 0.02 * (H(x + 2 * z) - 0.5));
  for (let z = NORTH + 0.4, i = 0; z >= SOUTH - 0.1; z -= 3.05, i++) {
    box(0x43382b, EAST - WEST + 0.1, 0.22, 0.24, mid, under - 0.3, z);
    for (const x of [WEST + 0.3, mid, EAST - 0.3]) pile(x, z, 0.14 + 0.03 * H(i + x), under - 0.38);
    for (const s of [-1, 1]) box(0x43382b, 3.6, 0.13, 0.05, mid + s * 1.75, -0.12, z + s * 0.17, 0, 0, s * (i % 2 ? 0.2 : -0.2));
  }
  // the tall piles the boat's lines go to, their heads worn round; rope turns
  for (const [x, y, z] of PILES) {
    pile(x, z, 0.17, 1.42);
    kit.add('snow', new THREE.SphereGeometry(0.16, 12, 5, 0, 7, 0, Math.PI / 2), 0xffffff, x, 1.41, z);
    for (let k = 0; k < 3; k++) kit.add('paint', new THREE.TorusGeometry(0.175, 0.021, 6, 16), 0x9a8a66, x, y - 0.04 + 0.04 * k, z, Math.PI / 2 + 0.05 * (k - 1));
  }

  // ---- curb timbers and railings: posts, top rail, middle rail ----
  const RAIL = 0x55483a;
  const rail = (x0, z0, x1, z1) => {
    const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), a = Math.atan2(dx, dz), n = Math.max(2, Math.round(L / 1.5));
    for (let k = 0; k <= n; k++) box(RAIL, 0.095, RAIL_TOP - DECK_Y + 0.03, 0.095, x0 + dx * k / n, (RAIL_TOP + DECK_Y) / 2, z0 + dz * k / n, 0, 0.1 * (H(k + L) - 0.5));
    box(RAIL, 0.13, 0.05, L + 0.1, (x0 + x1) / 2, RAIL_TOP, (z0 + z1) / 2, 0, a);
    box(RAIL, 0.04, 0.10, L, (x0 + x1) / 2, (RAIL_TOP + DECK_Y) / 2 + 0.03, (z0 + z1) / 2, 0, a);
    box(0x4d4132, 0.15, 0.13, L, (x0 + x1) / 2, DECK_Y + 0.065, (z0 + z1) / 2, 0, a);
  };
  rail(WEST, NORTH, WEST, SOUTH);
  rail(WEST, SOUTH, EAST, SOUTH);
  rail(EAST, NORTH, EAST, SOUTH);

  // ---- the way over the sea wall: stairs along the wall up from the
  // promenade, a landing across it, five steps down to the deck. The whole
  // boardwalk stays free (there used to be a ramp right across it) ----
  const bx = (BRIDGE.x0 + BRIDGE.x1) / 2, turnZ = STAIR.z - STAIR.width / 2 - 0.05;
  boards(kit, BRIDGE.x0, BRIDGE.x1, BRIDGE.z0, BRIDGE.z1, BRIDGE.top);
  stairs(kit, BRIDGE.x1 + (STAIR.steps - 1) * STAIR.run, 0.01, STAIR.z, Math.PI / 2, { rise: BRIDGE.top - 0.01, ...STAIR });
  const up = BRIDGE.top, x0 = BRIDGE.x0 + 0.06, x1 = BRIDGE.x1 - 0.06;
  railing(kit, [x0, up, BRIDGE.z0 + 0.1], [x0, up, BRIDGE.z1 - 0.06]);
  railing(kit, [x0, up, BRIDGE.z1 - 0.06], [x1, up, BRIDGE.z1 - 0.06]);
  railing(kit, [x1, up, BRIDGE.z0 + 0.1], [x1, up, turnZ]);
  // legs: land side to the ground, seaward side down past the wall
  for (const x of [BRIDGE.x0 + 0.2, BRIDGE.x1 - 0.2]) {
    box(0x3d342a, 0.16, up, 0.16, x, up / 2 - 0.06, BRIDGE.z1 - 0.2);
    box(0x3d342a, 0.16, 3.4, 0.16, x, up / 2 - 1.4, BRIDGE.z0 + 0.25);
  }
  // slats close the space below: the walking map knows one floor per place
  for (let x = BRIDGE.x0 + 0.1; x < BRIDGE.x1; x += 0.17) box(tones[Math.floor(4 * H(x * 9)) % 4], 0.14, up - 0.12, 0.03, x, up / 2 - 0.05, BRIDGE.z1 - 0.06);
  for (let z = BRIDGE.z1 - 0.15; z > -15.6; z -= 0.17) box(tones[Math.floor(4 * H(z * 9)) % 4], 0.03, up - 0.12, 0.14, BRIDGE.x0 + 0.04, up / 2 - 0.05, z);
  for (let k = 0; k < 5; k++) box(RAIL, 2.1, 0.07, 0.32, bx, up - (k + 1) * ((up - DECK_Y) / 5), BRIDGE.z0 - 0.16 - k * 0.3);
  for (const s of [-1, 1]) railing(kit, [bx + s * 1.1, DECK_Y + 0.25, BRIDGE.z0 - 1.5], [bx + s * 1.1, up, BRIDGE.z0 - 0.1], false);

  // ---- ladder over the seaward end ----
  for (const dx of [-0.22, 0.22]) box(0x4a3f30, 0.06, 2.0, 0.06, -16 + dx, DECK_Y - 0.55, SOUTH - 0.3);
  for (let k = 0; k < 6; k++) box(0x4a3f30, 0.44, 0.05, 0.05, -16, 0.45 - k * 0.27, SOUTH - 0.3);

  // ---- bollards, cleats, fenders on the boat's side ----
  const IRON = 0x2f333a, iron = (r0, r1, h, x, y, z, a = 0) => kit.add('paint', new THREE.CylinderGeometry(r0, r1, h, 12), IRON, x, y, z, a);
  for (const [x, z, line] of [[WEST + 0.75, NORTH - 1.4], [WEST + 0.75, SOUTH + 1.2], ...BOLLARDS.map(([a, , c]) => [a, c, true])]) {
    iron(0.17, 0.2, 0.05, x, DECK_Y + 0.025, z); iron(0.085, 0.1, 0.34, x, DECK_Y + 0.2, z); iron(0.14, 0.1, 0.09, x, DECK_Y + 0.41, z);
    if (line) for (let k = 0; k < 3; k++) kit.add('paint', new THREE.TorusGeometry(0.108, 0.021, 6, 14), 0x9a8a66, x, DECK_Y + 0.24 + 0.04 * k, z, Math.PI / 2);
  }
  for (const [x, z] of [[WEST + 0.35, -24.9], [WEST + 0.35, -28.6], [EAST - 0.35, -21.2], [EAST - 0.35, -31.9]]) cleat(kit, x, DECK_Y + 0.01, z, 0, 1.6);
  for (const z of [-23.1, -26.4, -29.9]) fender(kit, EAST + 0.06, DECK_Y + 0.06, z, 0.7, 0x2a2c2e);

  // ---- three lamp posts with emissive lenses (no PointLights) ----
  for (const [x, z] of [[WEST + 0.8, -22.5], [WEST + 0.8, -31.5], [EAST - 0.8, -27]]) {
    iron(0.04, 0.06, 2.6, x, DECK_Y + 1.3, z); iron(0.02, 0.17, 0.09, x, DECK_Y + 2.76, z); iron(0.09, 0.05, 0.05, x, DECK_Y + 2.48, z);
    kit.add('glow', new THREE.SphereGeometry(0.11, 12, 8), 0xffd9a0, x, DECK_Y + 2.6, z);
  }

  wharfGear(kit, { y: DECK_Y, west: WEST, east: EAST, south: SOUTH, railTop: RAIL_TOP });

  // ---- snow: trodden off the middle, drifted against the rails ----
  const n = (x, z) => 0.7 * snowNoise(x * 0.9, z * 0.9) + 0.3 * snowNoise(x * 3.3 + 5, z * 3.3);
  kit.add('snow', snowField(mid, () => (EAST - WEST) / 2 + 0.05, SOUTH - 0.1, NORTH - 1.0, 0.17, (x, z) => {
    const edge = Math.min(x - WEST, EAST - x, z - SOUTH), path = Math.exp(-(((x - mid + 0.5 * Math.sin(0.4 * z)) / 1.25) ** 2));
    return 0.34 * n(x, z) - 0.17 + 0.15 * Math.exp(-Math.max(0, edge) * 1.8) - 0.34 * path;
  }), 0xffffff, 0, DECK_Y + 0.005);
  const cap = (x, z, sx, sz) => kit.add('snow', snowSlab(sx, 0.05 + 0.05 * H(x + z), sz), 0xffffff, x, RAIL_TOP + 0.055, z);
  for (const x of [WEST, EAST]) for (let z = NORTH - 0.2, k = 0; z > SOUTH + 0.6; k++) {
    const L = 0.5 + 1.9 * H(k * 1.7 + x);
    if (H(k * 3.1 + x) > 0.22) cap(x, Math.max(z - L / 2, SOUTH + L / 2), 0.13, L);
    z -= L + 0.05;
  }
  for (let x = WEST + 0.7, k = 0; x < EAST - 0.8; k++, x += 1.25) if (H(k * 5.3) > 0.3) cap(x, SOUTH, 1.1, 0.13);
  for (const s of [-1, 1]) kit.add('snow', snowSlab(0.7, 0.07, 1.9), 0xffffff, bx + s * 1.05, BRIDGE.top + 0.03, s < 0 ? -15.3 : -16.4); // trodden off the middle
  // icicles under the edge of the deck
  for (let k = 0; k < 110; k++) {
    const h = 0.06 + 0.24 * H(k * 2.9) ** 2, side = k % 2 ? WEST - 0.08 : EAST + 0.03;
    kit.add('snow', new THREE.ConeGeometry(0.018, h, 5), 0xffffff, side, under - h / 2 + 0.01, SOUTH + (NORTH - SOUTH) * H(k * 1.37 + 3), Math.PI);
  }

  // ---- one mesh per material ----
  const vc = (roughness, name = '') => Object.assign(new THREE.MeshStandardMaterial({ vertexColors: true, roughness }), { name });
  kit.build(group, {
    dock: vc(0.88, 'dock'), piling: vc(0.92, 'piling'), timber: vc(0.9), paint: vc(0.72),
    net: netMaterial(), openNet: netMaterial(true), glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
    snow: new THREE.MeshStandardMaterial({ color: 0xdfe9f7, roughness: 0.92 }),
  }, 'wharf');
  return { group };
}
