// lighthouse.js: assembles the
// lighthouse from the part modules in lighthouse/ (defs, materials, ledge,
// tower, top, cottage, beam, spiral). Each part pushes vertex-coloured-at-
// creation geometries into buckets; one merged mesh per bucket keeps the
// whole point around 10 draw calls. Returns { group, mats, rig, keeperRig,
// update, pose }: the beam turns on the clock via update(t, camera); rig is
// the tower's virtual lamplight (step 5) fed the averaged glow of BOTH tower
// bulb zones, keeperRig (round 27) the keeper's house's, fed 'keeper' — both
// ride the town.houses loop in main.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeLHMaterials } from './lighthouse/materials.js';
import { addLedge } from './lighthouse/ledge.js';
import { buildWalkway } from './lighthouse/walkway.js';
import { addTower } from './lighthouse/tower.js';
import { addTop } from './lighthouse/top.js';
import { addCottage } from './lighthouse/cottage.js';
import { addBeam } from './lighthouse/beam.js';
import { lighthouseLamps } from './lighthouse/spiral.js';
import { keeperLamps } from './lighthouse/keeperLights.js';
import { heroLampRig } from './lamps.js';

// bucket order = merge order; [castShadow, receiveShadow] per bucket
const BUCKETS = [
  ['rock', true, true],
  ['snow', false, true],
  ['white', true, true],
  ['cwhite', true, true],
  ['cwall', true, true],
  ['cstone', true, true],
  ['accent', true, false],
  ['darkGlass', false, false],
  ['iron', true, false],
  ['lanternGlass', false, false],
  ['lens', false, false],
  ['litGlass', false, false],
];

export function buildLighthouse(scene) {
  const mats = makeLHMaterials();
  const parts = new Map(BUCKETS.map(([b]) => [b, []]));
  const ctx = { push(bucket, geo) { parts.get(bucket).push(geo); } };

  addLedge(ctx);
  addTower(ctx);
  addTop(ctx);
  addCottage(ctx);

  const group = new THREE.Group();
  group.name = 'lighthouse';
  for (const [bucket, cast, receive] of BUCKETS) {
    const list = parts.get(bucket);
    if (!list.length) continue;
    // mergeGeometries needs a uniform index state: Box/Cylinder/Sphere/Torus
    // are indexed, Dodecahedron/Icosahedron are not
    const merged = mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)), false);
    const mesh = new THREE.Mesh(merged, mats[bucket]);
    mesh.name = `lh${bucket[0].toUpperCase()}${bucket.slice(1)}`;
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    group.add(mesh);
  }
  const beam = addBeam(group, mats);
  // virtual lamplight (step 5): the tower's white walls and ledge snow compute
  // the garland's cool light themselves, like every town house does — gains
  // tuned down for granite and snow so the tower stays a quiet zone.
  const rig = heroLampRig.createRig(lighthouseLamps());
  rig.apply(mats.white, 0.9);
  rig.apply(mats.snow, 0.4);
  rig.apply(mats.rock, 0.45);
  // the keeper's house (round 27): its own rig on its own walls, driven by
  // the 'keeper' zone's averaged glow through the town.houses loop (key 'K')
  const keeperRig = heroLampRig.createRig(keeperLamps());
  keeperRig.apply(mats.cwhite, 0.85);
  keeperRig.apply(mats.cwall, 0.85);
  keeperRig.apply(mats.cstone, 0.85);
  buildWalkway(group, keeperRig);
  scene.add(group);
  return { group, mats, rig, keeperRig, beam, update: beam.update, pose: beam.pose };
}
