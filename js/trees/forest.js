// forest.js — where every tree stands and what it is. Seeded: the same
// forest every time. Pines, spruce and hardwoods keep to their own ground,
// stands differ in age, and saplings, thickets and grass fill the edges.
import * as THREE from 'three';
import { mulberry32 } from './atlas.js';
import { createStand } from './stand.js';
import { CONIFERS } from './conifers.js';
import { BARE } from './bareTrees.js';
import { fieldTreeSpots, freeGround } from '../fieldTrees.js';
import { snowNoise } from '../snowShapes.js';
import { driftHeight } from '../snowDrifts.js';

// No treetop within 4.5 degrees of the moon, seen from the ends of the shots.
const MOON = new THREE.Vector3(31.9, 80.9, 212.9);
const POSES = [[-3, 9.5, -67], [3, 10.5, -65.5], [14, 5, -22], [26, 5.6, -23],
  [0, 4.5, -28], [-32.4, 57.4, 134], [27.6, 57.4, 134]].map((p) => new THREE.Vector3(...p));
const a = new THREE.Vector3(), b = new THREE.Vector3();
const hidesMoon = (x, y, z) => POSES.some((p) => {
  b.set(x, y, z).sub(p);
  return b.lengthSq() > 4 && THREE.MathUtils.radToDeg(a.copy(MOON).sub(p).angleTo(b)) < 4.5;
});

// open snow: x z radius
const CLEARINGS = [[-95, 85, 30], [70, 130, 26], [-15, 200, 34], [150, 95, 22]];
// stands on the hills: x z spread count
const STANDS = [[-120, 95, 26, 26], [-175, 150, 24, 20], [-75, 165, 22, 16], [110, 95, 26, 26],
  [165, 150, 24, 20], [75, 175, 22, 16], [-10, 105, 20, 14], [20, 122, 18, 12],
  [-140, 225, 30, 18], [140, 235, 30, 18], [0, 245, 34, 16]];
// the common's six trees: x z height kind
const COMMON = [[-26.8, 21.8, 8.5, 'spruce'], [-23, 23.4, 7, 'windblown'], [-27.4, 14.8, 6, 'fir'],
  [-17, 23.6, 8, 'spruce'], [-8.8, 23, 6.5, 'fir'], [-7.2, 12.6, 6, 'spruce']];
// planted against the houses: x z radius
const GARDEN = [[6.3, -3.5, .55], [12.9, -3.5, .6], [13.5, -3.9, .4], [-12.6, 1.4, .6],
  [-5.7, 1.5, .55], [21.5, -4.8, .5], [28.5, -4.8, .6], [12.4, 9.3, .6],
  [19.4, 9.4, .5], [-25, 11.4, .5], [-20.6, 11.5, .55], [-18.2, 14.6, .5],
  [-12.1, 14.6, .6], [-3.5, 16.2, .6], [3.5, 16.2, .55]];

export function buildForest(scene, heightAt) {
  const stand = createStand(scene), rng = mulberry32(20241225), taken = [];
  const ground = (x, z) => Math.max(0, heightAt(x, z)) + (Math.abs(x) < 38 && z < 31 ? driftHeight(x, z) : 0);
  const heightOf = (kind) => (CONIFERS[kind] || BARE[kind] || { h: 0.8 }).h;

  // one tree, h metres tall, its foot a little under the snow
  const plant = (kind, x, z, h, more = {}) => {
    const size = h / heightOf(kind), sink = more.sink ?? 0.12;
    return stand.plant(kind, x, ground(x, z) - sink, z, {
      size, wide: 0.85 + 0.38 * rng(), yaw: rng() * 6.283, lean: 0.09 * (rng() - 0.5),
      load: 0.3 + 0.6 * rng(), thin: 0.04 + 0.26 * rng() * rng(), tint: rng(), seed: rng(), ...more });
  };
  // what grows here: broad patches of pine and of hardwood among the spruce
  const kindAt = (x, z, h) => {
    const pine = snowNoise(0.021 * x + 40, 0.021 * z), hard = snowNoise(0.027 * x + 7, 0.027 * z + 90), r = rng();
    if (hard > 0.6 ? r < 0.7 : r < 0.07) return ['maple', 'birch', 'oak'][Math.floor(rng() * 3)];
    if (h > 9 && (pine > 0.6 ? r > 0.35 : r > 0.93)) return 'pine';
    if (h > 11.5) return 'old';
    if (h < 7.5) return rng() < 0.7 ? 'fir' : 'spruce';
    return ['spruce', 'spruce', 'fir', 'windblown', 'old'][Math.floor(rng() * 5)];
  };
  const age = (x, z) => 0.62 + 0.75 * snowNoise(0.034 * x, 0.034 * z + 20); // stands of one age

  const tryTree = (x, z, gap) => {
    if (z < 34 || z > 330 || Math.abs(x) > 300) return;
    if (CLEARINGS.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r * (0.75 + 0.5 * snowNoise(0.1 * x, 0.1 * z)))) return;
    const h = Math.min(16, (6 + 7.5 * rng()) * age(x, z) * 1.12);
    if (taken.some((t) => Math.hypot(t.x - x, t.z - z) < gap * (0.5 + h / 16)) || hidesMoon(x, ground(x, z) + h, z)) return;
    const kind = kindAt(x, z, h);
    taken.push(plant(kind, x, z, BARE[kind] ? Math.min(h * 1.05, 12) : h));
  };
  const clump = (cx, cz, spread, n) => {
    const g = () => (rng() + rng() + rng() - 1.5) / 1.5 * spread * 1.6;
    for (let k = 0; k < n; k++) tryTree(cx + g(), cz + g(), 2.4);
  };
  for (const s of STANDS) clump(...s);
  for (let i = 0; i < 14; i++) clump((rng() * 2 - 1) * 220, 50 + rng() * 250, 14 + rng() * 22, 8 + Math.floor(rng() * 12));
  // the wood between the stands, thick and thin by a slow noise
  for (let i = 0; i < 1600; i++) {
    const x = (rng() * 2 - 1) * 270, z = 36 + rng() * 285;
    if (rng() < 1.7 * snowNoise(0.03 * x + 60, 0.03 * z) - 0.5) tryTree(x, z, 3.2);
  }
  // beside the town, by fieldTrees.js's own rules (sight lines, keep-outs)
  for (const t of fieldTreeSpots(heightAt, taken))
    taken.push(plant(kindAt(t.x, t.z, t.h), t.x, t.z, t.h));
  for (const [x, z, h, kind] of COMMON) taken.push(plant(kind, x, z, h, { thin: 0.08 }));

  // undergrowth: young trees near old ones, thickets and grass in the open
  const small = (x, z) => {
    if (!freeGround(x, z) || taken.some((t) => Math.hypot(t.x - x, t.z - z) < 1.1)) return;
    const r = rng(), bury = rng() * rng();
    if (r < 0.4) plant('sapling', x, z, 0.9 + 2.4 * rng() * rng() + 0.5, { sink: 0.1 + 0.5 * bury, load: 0.5 + 0.5 * rng() });
    else if (r < 0.52) plant('juniper', x, z, 0.5 + 0.5 * rng(), { sink: 0.05 + 0.3 * bury, load: 0.6 + 0.4 * rng() });
    else if (r < 0.72) plant('thicket', x, z, 0.9 + 0.9 * rng(), { sink: 0.1 + 0.6 * bury });
    else for (let k = 0; k < 3; k++) plant('grass', x + 1.3 * (rng() - 0.5), z + 1.3 * (rng() - 0.5), 0.5 + 0.4 * rng(), { sink: 0.02 + 0.2 * bury });
  };
  for (const t of taken.slice()) if (t.z < 100) for (let k = 0; k < 2; k++) if (rng() < 0.55) {
    const d = 1.5 + 4 * rng(), q = rng() * 6.283;
    small(t.x + d * Math.cos(q), t.z + d * Math.sin(q));
  }
  for (let i = 0; i < 260; i++) {
    const x = (rng() * 2 - 1) * 100, z = -8 + rng() * 60;
    if (snowNoise(0.11 * x + 3, 0.11 * z) > 0.56) small(x, z);
  }
  GARDEN.forEach(([x, z, r], i) => plant(i % 4 === 2 ? 'thicket' : 'juniper', x, z, (i % 4 === 2 ? 1.7 : 1.35) * r, { sink: 0.05, load: 0.55, thin: 0.02, wide: 0.9, tint: -1, seed: i / 15 }));
  stand.build();
  return stand;
}
