// santa/team.js — eight reindeer in four pairs, Rudolph in front of them with
// his glowing nose, their harness, the sleigh and Santa. One mesh per material; body, front and hind legs of the reindeer are
// instanced. The middle of the whole team lies at the origin.
import * as THREE from 'three';
import { createKit } from '../harbor/kit.js';
import { makeGlowTexture } from '../environment.js';
import { cord } from './loft.js';
import { deerBody, frontLeg, hindLeg } from './deer.js';
import { sleighBody, sack, santa } from './sleigh.js';

const PAIRS = [3.75, 6.05, 8.35, 10.65], LEAD = 12.95, ASIDE = 0.68, HIGH = 0.98, MIDDLE = 6.25;

export function buildTeam(parent) {
  const vc = (roughness, glow = 1, more = {}) => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness, ...more });
    // up here only the moon and the sky shine: the faint light of the snow below
    m.onBeforeCompile = (p) => { p.fragmentShader = p.fragmentShader.replace('#include <opaque_fragment>', `outgoingLight += diffuseColor.rgb * vec3(0.46, 0.43, 0.43) * ${glow.toFixed(2)};\n#include <opaque_fragment>`); };
    m.customProgramCacheKey = () => `santa${glow}`;
    return m;
  };
  const mats = {
    fur: vc(0.9), horn: vc(0.7), strap: vc(0.5), cloth: vc(0.85), skin: vc(0.7), paint: vc(0.35, 1.1),
    gold: vc(0.32, 1.5, { metalness: 0.35 }), brass: vc(0.3, 1.5, { metalness: 0.35 }),
    lamp: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.9, 0.75), toneMapped: false }),
    nose: new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 0.22, 0.12), toneMapped: false, fog: false }),
  };
  const team = new THREE.Group();
  team.position.set(-MIDDLE, -1, 0);
  parent.add(team);

  const deer = PAIRS.flatMap((x, i) => [-1, 1].map((s) => ({ x: x - 0.24 * s, z: s * ASIDE, phase: i * 1.7 + (s > 0 ? 0.55 : 0) })));
  const rudolph = { x: LEAD, z: 0, phase: 7.1 };
  deer.push(rudolph);
  // ---- the reindeer: every part once, drawn nine (or eighteen) times ----
  const herds = [];
  function herd(make, places) {
    const kit = createKit(), at = new THREE.Group();
    make(kit); kit.build(at, mats, 'deer');
    for (const m of at.children) {
      const inst = new THREE.InstancedMesh(m.geometry, m.material, places.length); // speed/settle.js gives it a material of its own
      inst.name = m.name;
      team.add(inst); herds.push({ inst, places });
    }
  }
  herd(deerBody, deer.map((d) => ({ d })));
  herd(frontLeg, deer.flatMap((d) => [-1, 1].map((s) => ({ d, hip: [0.37, -0.16, s * 0.145], lag: 0.35 * s, reach: 0.55, rest: 0.45 }))));
  herd(hindLeg, deer.flatMap((d) => [-1, 1].map((s) => ({ d, hip: [-0.47, -0.14, s * 0.14], lag: 2.5 + 0.35 * s, reach: 0.5, rest: -0.3 }))));
  herd((kit) => kit.add('nose', new THREE.SphereGeometry(0.062, 14, 10)), [{ d: rudolph, hip: [1.225, 0.405, 0], lag: 0, reach: 0, rest: 0 }]);
  // the glow round it; plain blending, so that it stays red before the moon too
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeGlowTexture(), color: new THREE.Color(2.4, 0.12, 0.06), transparent: true, opacity: 0.75, depthWrite: false, toneMapped: false, fog: false }));
  glow.frustumCulled = false;
  team.add(glow);

  // ---- the sleigh and the harness ----
  const kit = createKit();
  sleighBody(kit); sack(kit); santa(kit);
  kit.add('strap', cord([[1.3, 0.55, 0], [2.6, 0.72, 0], [6, 0.80, 0], [10.2, 0.84, 0], [LEAD - 0.86, HIGH - 0.17, 0]], 0.022), 0x4a0d0a); // the long trace between the pairs
  for (const x of PAIRS) kit.add('strap', cord([[x - 0.80, HIGH - 0.08, -ASIDE - 0.2], [x - 0.86, HIGH - 0.17, 0], [x - 0.80, HIGH - 0.08, ASIDE + 0.2]], 0.024), 0x3b2415);
  kit.add('strap', cord([[LEAD - 0.80, HIGH - 0.08, -0.2], [LEAD - 0.86, HIGH - 0.17, 0], [LEAD - 0.80, HIGH - 0.08, 0.2]], 0.024), 0x3b2415);
  for (const s of [-1, 1]) { // the reins, over every collar to Rudolph
    kit.add('strap', cord([[0.40, 1.21, s * 0.24], [2.4, 1.12, s * 0.34], ...PAIRS.map((x) => [x + 0.45, HIGH + 0.40, s * (ASIDE - 0.19)]), [LEAD + 0.45, HIGH + 0.40, s * 0.19]], 0.012), 0x4a0d0a);
  }
  kit.build(team, mats, 'santa');
  team.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = o.frustumCulled = false; }); // far outside the moon's shadow map

  const body = new THREE.Matrix4(), leg = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  const P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
  function gallop(t) {
    for (const d of deer) {
      const w = t * 7.5 + d.phase;
      d.y = HIGH + 0.05 * Math.sin(w); d.pitch = 0.055 * Math.sin(w + 1.1);
    }
    for (const { inst, places } of herds) {
      places.forEach(({ d, hip, lag, reach, rest }, i) => {
        body.compose(P.set(d.x, d.y, d.z), Q.setFromEuler(E.set(0, 0, d.pitch)), ONE);
        if (hip) body.multiply(leg.compose(P.set(...hip), Q.setFromEuler(E.set(0, 0, rest + reach * Math.sin(t * 7.5 + d.phase + lag))), ONE));
        inst.setMatrixAt(i, body);
      });
      inst.instanceMatrix.needsUpdate = true;
    }
    glow.position.setFromMatrixPosition(body); // the nose is the last part placed
    glow.scale.setScalar(0.78 + 0.09 * Math.sin(t * 2.2));
  }
  gallop(0);
  return { gallop, sleigh: team.getObjectByName('santa:paint') };
}
