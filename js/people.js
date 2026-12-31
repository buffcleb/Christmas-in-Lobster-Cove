// people.js — assembles the bundled-up townsfolk (round 15). One shared
// vertex-colour material + one 8-slot lamp rig (lamps.js — no PointLights),
// per-person merged bodies AND per-person merged heads for the standers (the
// head turns as a unit, parented to its body), InstancedMesh limbs for the
// walkers, dog and snowman (people/pets.js). Motion lives in
// people/animate.js; walker kinematics in people/motion.js; every spot in
// people/placements.js.
import * as THREE from 'three';
import { heroLampRig } from './lamps.js';
import { SCARVES } from './people/defs.js';
import { buildPerson } from './people/figure.js';
import { buildDog, buildSnowman } from './people/pets.js';
import { PLANS, WALKERS, DOG, SNOWMAN } from './people/placements.js';
import { animatePeople, peopleStates } from './people/animate.js';
import { buildBlobShadows, syncBlobShadows } from './people/shadows.js';

// eight virtual lamps, one per lit spot the groups stand near (world space)
const PEOPLE_LAMPS = [
  { p: [0, 3.1, 15.2], r: 5.5, c: [1, 0.78, 0.52], i: 1.5, tint: 0.35, ph: 0.0 },   // church stoop lamp
  { p: [2.75, 2.8, 0], r: 6.0, c: [1, 0.80, 0.55], i: 1.3, tint: 0.35, ph: 1.1 },   // Main St lamp (mid)
  { p: [-2.75, 2.8, -7], r: 5.5, c: [1, 0.80, 0.55], i: 1.3, tint: 0.35, ph: 2.3 }, // Main St lamp (north)
  { p: [-27.4, 1.6, -10.35], r: 4.5, c: [1, 0.74, 0.45], i: 1.5, tint: 0.4, ph: 3.1 }, // Pete's lit window
  { p: [-12, 2.2, 0.4], r: 4.5, c: [1, 0.76, 0.48], i: 1.4, tint: 0.4, ph: 4.2 },   // house W porch
  { p: [25.72, 1.95, -4.7], r: 5.5, c: [1, 0.78, 0.5], i: 1.5, tint: 0.4, ph: 5.0 }, // the gold house porch
  { p: [-9.5, 0.9, -13.6], r: 8.0, c: [1, 0.80, 0.55], i: 1.1, tint: 0.3, ph: 5.8 }, // esplanade strings
  { p: [-16.9, 2.4, -20], r: 6.0, c: [1, 0.76, 0.46], i: 1.4, tint: 0.45, ph: 0.6 }, // the trap tree
];

const opts = (p) => ({
  h: p.h, build: p.build, coat: p.coat, hood: p.hood, hat: p.hat, hatHex: p.hatHex,
  skin: p.skinHex, scarf: SCARVES[p.scarf], pants: p.pants,
  boot: p.boot, mitt: p.mitt, pose: p.pose || 'down',
  sing: p.group === 'carolers', ears: !p.hood, kid: p.h < 1.4,
  hairHex: p.hairHex, hairStyle: p.hairStyle, beard: p.beard, eyeHex: p.eyeHex,
});

export function buildPeople(scene) {
  const group = new THREE.Group();
  group.name = 'people';
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: false, roughness: 0.88 });
  const rig = heroLampRig.createRig(PEOPLE_LAMPS);
  // static warm pools, filled once like mainStreet's rig (never music-driven)
  for (let i = 0; i < rig.lamps.length; i++) {
    const L = rig.lamps[i];
    rig.uniforms.uLampCol.value[i].set(L.c[0] * L.i, L.c[1] * L.i, L.c[2] * L.i);
  }
  rig.apply(mat, 0.55);
  // a small emissive share of each garment's own colour (the hull trick):
  // clothes read from the postcard camera without glowing. Chain after the
  // rig's onBeforeCompile so both chunks land.
  mat.emissive = new THREE.Color(0xffffff);
  mat.emissiveIntensity = 0.16;
  const rigCompile = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader) => {
    rigCompile(shader);
    shader.fragmentShader = shader.fragmentShader.replace(
      'vec3 totalEmissiveRadiance = emissive;',
      'vec3 totalEmissiveRadiance = emissive * vColor;');
  };

  // unit bodies (h 1.7, build 1) for the instanced walker limbs
  const base = { h: 1.7, build: 1, coat: 'navy', skin: 0xffffff, scarf: 0x808080,
    pants: 0x2c3038, boot: 0x1e1a16, mitt: 0x808080 };
  const unitSplit = buildPerson({ ...base }, true);
  const unitArmOf = (coat) => buildPerson({ ...base, coat }, true).armL;

  const records = [];
  const stands = [];

  // ---- the standers: one merged body mesh + one merged head mesh each.
  // The head is parented to its body: it rides the sway and turns about its
  // own centre (animate.js sets head.rotation.y). ----
  PLANS.forEach((plan, i) => {
    const parts = buildPerson(opts(plan), false);
    const mesh = new THREE.Mesh(parts.body, mat);
    mesh.position.set(plan.x, plan.gy, plan.z);
    mesh.rotation.y = plan.yaw;
    mesh.castShadow = mesh.receiveShadow = false;
    const head = new THREE.Mesh(parts.head, mat);
    head.position.y = parts.meta.headY;
    mesh.add(head);
    group.add(mesh);
    stands.push({ plan, mesh, head, phase: i * 1.93 });
    records.push({ name: plan.name, group: plan.group, kind: 'stand',
      x: plan.x, y: plan.gy, z: plan.z, gy: plan.gy, yaw: plan.yaw });
  });

  // ---- the walkers: merged bodies, instanced swinging limbs ----
  const walkers = WALKERS.map((w) => {
    const parts = buildPerson(opts({ ...w, pose: 'down' }), true);
    const mesh = new THREE.Mesh(parts.body, mat);
    mesh.rotation.order = 'YXZ'; // yaw first, then the forward lean about local x
    mesh.castShadow = mesh.receiveShadow = false;
    group.add(mesh);
    records.push({ name: w.name, group: w.group, kind: 'walk',
      x: w.fixed, y: w.gy, z: w.a, gy: w.gy, yaw: 0 });
    return { w, mesh, s: parts.meta.s, b: w.build, hipY: parts.meta.hipY,
      shoulderY: parts.meta.shoulderY, rec: records[records.length - 1] };
  });
  // four instanced meshes per leg pair: thigh (hip pivot), shin (knee
  // pivot), knee ball and the level boot (ankle)
  const insts = {};
  for (const part of ['thigh', 'shin', 'knee', 'boot']) {
    const im = new THREE.InstancedMesh(unitSplit[part], mat, walkers.length * 2);
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.frustumCulled = false;
    group.add(im);
    insts[part] = im;
  }
  const armInsts = {};
  for (const coat of ['green', 'plaid', 'red']) {
    const n = walkers.filter((wk) => wk.w.coat === coat).length * 2;
    if (!n) continue;
    const im = new THREE.InstancedMesh(unitArmOf(coat), mat, n);
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.frustumCulled = false;
    group.add(im);
    armInsts[coat] = { im, next: 0 };
  }

  // ---- the dog (diagonal-gait instanced legs) + the snowman ----
  const dog = buildDog(mat);
  group.add(dog.mesh);
  const dogLegs = new THREE.InstancedMesh(dog.legGeo, mat, 4);
  dogLegs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  dogLegs.frustumCulled = false;
  group.add(dogLegs);
  const snowman = buildSnowman(mat);
  snowman.position.set(SNOWMAN.x, SNOWMAN.gy, SNOWMAN.z);
  group.add(snowman);
  // soft blob shadows: standers + snowman placed once here, walkers + dog
  // synced from their records right after animatePeople runs
  const blobs = buildBlobShadows(stands);
  group.add(blobs);

  scene.add(group);
  const world = { group, mat, rig, stands, walkers, ...insts,
    armInsts, dog, dogLegs, records, blobIm: blobs };
  return { group, records,
    update: (t, lightShow, beatPhase) => { animatePeople(world, t, beatPhase); syncBlobShadows(world); },
    debugState: (t) => peopleStates(world, t) };
}
