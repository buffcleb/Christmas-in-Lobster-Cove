// people/pets.js — the dog and the snowman (round 15 file split out of
// people.js). Both share the people material; the dog's legs are instanced
// by animate.js on a diagonal gait.
import * as THREE from 'three';
import { colorize, bake, merge } from './defs.js';

// ---- the dog: brown, facing −z like its owner; longer muzzle, floppy ears,
// thick chest, and a leash baked back to the dog-side mitten of the owner (the
// dog holds a fixed offset in the owner's frame and that arm swings only 0.2
// as much, so the static leash stays within ~3 cm of the hand all lap) ----
export function buildDog(mat) {
  const B = 0x6a4a32, D = 0x4a3222;
  const ear = (sx) => {
    const g = new THREE.SphereGeometry(0.042, 10, 7);
    g.scale(0.55, 1.6, 0.9);
    return colorize(bake(g, [sx * 0.095, 0.40, -0.22], [0.2, 0, sx * 0.30]), D);
  };
  const la = new THREE.Vector3(0, 0.40, -0.32);          // collar
  // the dog-side mitten (right hand) at rest, y centred in the hand's range
  const lb = new THREE.Vector3(-0.225, 0.885, 1.284);   // dog-local
  const ldir = lb.clone().sub(la);
  const lq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), ldir.clone().normalize());
  const leash = new THREE.CylinderGeometry(0.009, 0.009, ldir.length(), 8);
  leash.applyQuaternion(lq);
  const lmid = la.clone().add(lb).multiplyScalar(0.5);
  leash.translate(lmid.x, lmid.y, lmid.z);
  const body = merge([
    colorize(bake(new THREE.CylinderGeometry(0.115, 0.13, 0.46, 12), [0, 0.30, 0.02], [Math.PI / 2, 0, 0]), B),
    colorize(bake(new THREE.SphereGeometry(0.145, 12, 9), [0, 0.31, -0.17]), B),   // thick chest
    colorize(bake(new THREE.SphereGeometry(0.10, 12, 9), [0, 0.44, -0.27]), B),    // head
    colorize(bake(new THREE.CylinderGeometry(0.048, 0.062, 0.17, 10), [0, 0.41, -0.42], [Math.PI / 2, 0, 0]), B),
    colorize(bake(new THREE.SphereGeometry(0.026, 10, 7), [0, 0.41, -0.51]), D),   // nose
    ear(-1), ear(1),
    colorize(bake(new THREE.CylinderGeometry(0.02, 0.032, 0.17, 8), [0, 0.44, 0.26], [-0.9, 0, 0]), B),
    colorize(leash, 0x7a1e18),
  ]);
  const legGeo = colorize(bake(new THREE.CylinderGeometry(0.028, 0.032, 0.20, 10), [0, -0.10, 0]), D);
  return { mesh: new THREE.Mesh(body, mat), legGeo };
}

export function buildSnowman(mat) {
  const snow = 0xeef4ff;
  const geo = merge([
    colorize(bake(new THREE.SphereGeometry(0.30, 18, 13), [0, 0.28, 0]), snow),
    colorize(bake(new THREE.SphereGeometry(0.21, 18, 13), [0, 0.66, 0]), snow),
    colorize(bake(new THREE.ConeGeometry(0.032, 0.13, 12), [0, 0.66, -0.22], [-Math.PI / 2, 0, 0]), 0xd96a1a),
    colorize(bake(new THREE.SphereGeometry(0.02, 8, 6), [0.07, 0.72, -0.17]), 0x1a1a1a),
    colorize(bake(new THREE.SphereGeometry(0.02, 8, 6), [-0.07, 0.72, -0.17]), 0x1a1a1a),
  ]);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = m.receiveShadow = false;
  return m;
}
