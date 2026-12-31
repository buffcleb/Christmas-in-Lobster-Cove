// The working waterfront (round 5 job 2): lobster boats at anchor/mooring,
// the main wharf with its gangway over the sea wall, the lobster shack + bait
// shop, and stacked traps with the trap Christmas tree. Assembled here so
// main.js adds the group once and drives the bobbing; the light-string
// layouts are exported statically for createLightShow's 'wharf' zone.
// Placement was chosen by scripts/vischeck.mjs BEFORE building: every
// protected sightline (gold-house front, church door, Main Street, the other
// house fronts, the hero reflection column, burst volume, moon) stays clear
// from both postcard cameras. Boats are NOT added to env.occluders (the
// townBursts raycast test needs the burst volume clear) — the wharf and
// buildings stand where the check proved the town stays visible.
import * as THREE from 'three';
import { buildLobsterBoat } from './lobsterBoat.js';
import { buildWharf, wharfLightLayout } from './wharf.js';
import { buildShacks } from './shacks.js';
import { buildTraps, trapTreeLayout } from './traps.js';
import { heroLampRig } from './lamps.js';
import { buildMoorings } from './harbor/mooring.js';

// Virtual lamplight for the whole waterfront (round 6 job 1): the same rig
// technique as the houses (lamps.js) — no PointLights — so the wharf lamps,
// the shop windows and the bulb strings light the planks, shingles, signs
// and hulls around them. Driven from the 'wharf' bulb zone's averaged glow
// (townGlow.F) in main.js, so it follows the music and the idle base mode.
// World-space positions (the waterfront group sits at the origin).
const WF_LAMPS = [
  { p: [-21.55, 3.3, -22.5], r: 5.5, c: [1.00, 0.78, 0.50], i: 2.2, tint: 0.55, ph: 0.4 },
  { p: [-21.55, 3.3, -31.5], r: 5.5, c: [1.00, 0.78, 0.50], i: 2.2, tint: 0.55, ph: 2.2 },
  { p: [-15.95, 3.3, -27.0], r: 5.5, c: [1.00, 0.78, 0.50], i: 2.2, tint: 0.55, ph: 4.0 },
  { p: [-18.75, 1.5, -26.7], r: 7.5, c: [1.00, 0.76, 0.48], i: 2.3, tint: 0.60, ph: 1.1 }, // string centre
  { p: [-27.4, 2.0, -10.6], r: 4.5, c: [1.00, 0.74, 0.45], i: 2.1, tint: 0.45, ph: 3.3 }, // Pete's windows
  { p: [-21.9, 1.9, -10.2], r: 4.5, c: [1.00, 0.74, 0.45], i: 2.1, tint: 0.45, ph: 5.0 }, // bait shop windows
  { p: [-18.75, 2.8, -16.3], r: 4.0, c: [1.00, 0.78, 0.52], i: 1.4, tint: 0.55, ph: 0.9 }, // bridge rails
  { p: [-13.3, 1.3, -26.5], r: 4.5, c: [1.00, 0.76, 0.48], i: 1.6, tint: 0.55, ph: 2.8 }, // KATHLEEN ROSE deck
];

export function waterfrontLightLayout() {
  return [...wharfLightLayout(), ...trapTreeLayout()];
}

const BOATS = [
  // round 7 job 2: the hero boat moored along the EAST side of the main
  // wharf (left of the postcard picture), bow turned toward the church on
  // shore, stern + transom name board facing the postcard camera; hull 0.3 m
  // clear of the wharf's east rail, bow angled a touch seaward of the rail
  { name: 'KATHLEEN ROSE', port: 'GULL HAVEN', hull: 0x8a2318, trim: 0x1e3a2c,
    cabin: 0xe9e4d6, scale: 1, hauler: true, traps: 0x8a7424, colours: [0xd8d2c0, 0xb03a1e], seed: 1,
    pos: [-13.3, -26.5], rotY: Math.PI + 0.06 },
  // green boat at anchor in the open harbour south-west, lying broadside so
  // the postcard camera reads her side and hull-side name board
  { name: 'SEA LEGS', port: 'GULL HAVEN', hull: 0x3f6b52, trim: 0x24303a,
    cabin: 0xd8cdb4, scale: 0.9, hauler: false, traps: 0x4a5a34, colours: [0xc89a2a, 0x20603a], seed: 2,
    pos: [-12, -41], rotY: Math.PI / 2 },
  // navy boat at anchor in the open harbour south-east, angled for variety
  { name: 'GOOD FORTUNE', port: 'GULL HAVEN', hull: 0x35507a, trim: 0x3a2e22,
    cabin: 0xe9e4d6, scale: 0.96, hauler: true, traps: 0x5b6a3a, colours: [0xd8d2c0, 0x2a4a80], seed: 3,
    pos: [6, -39], rotY: 0.35 },
];

export function buildWaterfront(scene) {
  const group = new THREE.Group();
  group.name = 'waterfront';

  const wharf = buildWharf();
  const shacks = buildShacks();
  const traps = buildTraps();
  group.add(wharf.group, shacks.group, traps.group);

  const boats = [];
  for (const d of BOATS) {
    const b = buildLobsterBoat(d);
    b.group.position.x = d.pos[0];
    b.group.position.z = d.pos[1];
    b.group.rotation.y = d.rotY;
    group.add(b.group);
    boats.push(b);
  }

  const moorings = buildMoorings(group, boats); // the lines that hold them, and how far they give

  // one waterfront rig for every standard material here (wharf planks, shop
  // walls/roofs/signs, boat hulls/decks/cabins); near-white snow keeps a
  // lower gain so it doesn't clip, like the hero's porch snow
  const rig = heroLampRig.createRig(WF_LAMPS);
  group.traverse((o) => {
    const m = o.material;
    if (!o.isMesh || !m || !m.isMeshStandardMaterial) return;
    const lum = 0.2126 * m.color.r + 0.7152 * m.color.g + 0.0722 * m.color.b;
    rig.apply(m, lum > 0.7 ? 0.5 : 1.0);
  });

  scene.add(group);
  return {
    group,
    boats,
    rig,
    update: moorings.update,
  };
}
