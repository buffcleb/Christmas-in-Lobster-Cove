// activities/targets.js — what the snowballs are thrown at: six empty cans on
// the sea wall and three brass bells on a line between two lamp posts. A can
// that is hit flies off and is back on the wall a little later; a bell swings.
import * as THREE from 'three';
import { createKit } from '../harbor/kit.js';
import { glass } from '../adventure/ornamentShapes.js';
import { WALL, CRATE } from '../story/pastimes.js';
import { QUAY_X0, QUAY_DX, QUAY_Z } from '../quayLights.js';

const TIN = 0xaeb4b8, G = 9.8, AWAY = 2.6, UP = WALL.y + CRATE.h + 0.005;
// x, floor, radius, height, label, stripe
const CANS = [
  [12.62, WALL.y, 0.066, 0.17, 0xb3271d, 0xf0e6cf], [13.18, WALL.y, 0.08, 0.2, 0x2a5f8a, 0xf0e6cf], [CRATE.x - 0.16, UP, 0.062, 0.15, 0xd9a32e, 0x7a1f1a],
  [CRATE.x + 0.17, UP, 0.07, 0.18, 0x2c7a4b, 0xf0e6cf], [14.82, WALL.y, 0.074, 0.18, 0xe6dcc2, 0xb3271d], [15.4, WALL.y, 0.062, 0.16, 0xc7602a, 0xf0e6cf],
];
const BELLS = [0.24, 0.5, 0.76], HANG = 2.62, SAG = 0.2; // along the line; its height, how far it sinks
const rod = (a, b, h, n = 18) => new THREE.CylinderGeometry(a, b, h, n);

function can(r, h, label, stripe) {
  const kit = createKit(), put = (geo, hex, ...at) => kit.add('tin', geo, hex, ...at);
  put(rod(r, r, h), TIN); put(rod(r + 0.002, r + 0.002, h * 0.72, 18), label); put(rod(r + 0.003, r + 0.003, h * 0.16), stripe, 0, h * 0.06, 0);
  for (const s of [-1, 1]) put(new THREE.TorusGeometry(r, 0.004, 5, 18), 0xc8ced2, 0, s * h / 2, 0, Math.PI / 2);
  return kit;
}
function bell() { // its origin is where it hangs
  const kit = createKit(), put = (geo, hex, ...at) => kit.add('tin', geo, hex, ...at);
  const p = [[0.125, -0.33], [0.118, -0.31], [0.092, -0.26], [0.078, -0.16], [0.06, -0.12], [0, -0.1]].map(([r, y]) => new THREE.Vector2(r, y));
  put(new THREE.LatheGeometry(p, 22), 0xc9973a); put(new THREE.TorusGeometry(0.122, 0.009, 7, 24), 0xe6bd62, 0, -0.325, 0, Math.PI / 2);
  put(rod(0.006, 0.006, 0.11, 6), 0x8f7f5e, 0, -0.05, 0); put(new THREE.SphereGeometry(0.028, 10, 8), 0x8a6a26, 0, -0.34, 0);
  return kit;
}
export function createTargets(scene, sounds) {
  const group = new THREE.Group(), list = [], a = QUAY_X0 - 4 * QUAY_DX, b = QUAY_X0 - 3 * QUAY_DX;
  group.name = 'pastime'; scene.add(group);
  const add = (kit, more) => {
    const own = new THREE.Group(), material = glass(); material.emissiveIntensity = 0.26; material.roughness = 0.32;
    kit.build(own, { tin: material }, 'pastime');
    const [mesh] = own.children; mesh.layers.set(1); mesh.castShadow = false; group.add(mesh);
    const t = { mesh, material, t: -1, ...more }; list.push(t); return t;
  };
  for (const [x, y, r, h, label, stripe] of CANS) add(can(r, h, label, stripe), { kind: 'can', home: [x, y + h / 2, WALL.z - (y > WALL.y ? 0.06 : 0)], r, half: h / 2, v: new THREE.Vector3(), spin: new THREE.Vector3() });
  const rope = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((i) => new THREE.Vector3(a + (b - a) * i / 12, HANG - SAG * 4 * (i / 12) * (1 - i / 12), QUAY_Z + 0.08));
  const line = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rope), 40, 0.009, 5), new THREE.MeshStandardMaterial({ color: 0x8f7f5e, roughness: 0.95 }));
  line.name = 'pastime:line'; line.layers.set(1); group.add(line);
  for (const [i, s] of BELLS.entries()) add(bell(), { kind: 'bell', i, home: [a + (b - a) * s, HANG - SAG * 4 * s * (1 - s), QUAY_Z + 0.08], r: 0.115, half: 0.11, swing: 0, speed: 0, quiet: 0 });

  function rest(o) { o.t = -1; o.mesh.position.set(...o.home); o.mesh.rotation.set(0, 0.7 * o.home[0], 0); o.mesh.scale.setScalar(1); if (o.kind === 'bell') { o.swing = o.speed = o.quiet = 0; o.mesh.rotation.y = 0; } }
  list.forEach(rest);
  return {
    list, group,
    reset() { list.forEach(rest); },
    // is something at p (a ball of radius r)? The thing, if it can be hit now
    at(p, r) {
      for (const o of list) {
        if (o.kind === 'can' ? o.t >= 0 : o.quiet > 0) continue;
        const [x, y, z] = o.home, low = o.kind === 'bell' ? 0.23 : 0; // a bell's body hangs below its ring
        if (Math.abs(p.y - (y - low)) < o.half + r && Math.hypot(p.x - x, p.z - z - (low ? low * Math.sin(o.swing) : 0)) < o.r + r) return o;
      }
      return null;
    },
    hit(o, v, pan) {
      o.flash = 1;
      if (o.kind === 'bell') { o.speed -= 5.2; o.quiet = 0.5; sounds.bell(o.i, pan); return; }
      o.t = 0; o.v.set(0.22 * v.x + 0.9 * (Math.random() - 0.5), 1.6 + 1.1 * Math.random(), 0.26 * v.z); o.spin.set(-6 - 7 * Math.random(), 2 * Math.random(), 9 * (Math.random() - 0.5));
      sounds.can(o.r / 0.07, pan);
    },
    update(dt) {
      for (const o of list) {
        if (o.flash > 0) { o.flash = Math.max(0, o.flash - 2.5 * dt); o.material.emissiveIntensity = 0.26 + 0.9 * o.flash; }
        if (o.kind === 'bell') {
          if (!o.speed && !o.swing) continue;
          o.quiet = Math.max(0, o.quiet - dt); o.speed += (-G / 0.27 * Math.sin(o.swing) - 0.9 * o.speed) * dt; o.swing += o.speed * dt;
          if (Math.abs(o.speed) + Math.abs(o.swing) < 0.004) o.speed = o.swing = 0;
          o.mesh.rotation.x = -o.swing;
        } else if (o.t >= 0) {
          o.t += dt;
          if (o.t < AWAY) {
            o.v.y -= G * dt; o.mesh.position.addScaledVector(o.v, dt);
            o.mesh.rotation.x += o.spin.x * dt; o.mesh.rotation.z += o.spin.z * dt;
            o.mesh.visible = o.mesh.position.y > -0.5; // the harbour takes it
          } else { const u = (o.t - AWAY) / 0.35; rest2(o, u); }
        }
      }
    },
  };
  function rest2(o, u) { const t = o.t; rest(o); o.mesh.visible = true; if (u < 1) { o.t = t; o.mesh.scale.setScalar(0.2 + 0.8 * u); } }
}
