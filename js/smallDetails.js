// smallDetails.js (round 38 step 3): the town's small props — snow-capped
// shrubs, split-wood piles, barrels, a sled and the lamp fittings — as ONE
// merged vertex-coloured mesh. Everything is code geometry only: no new
// textures, no PointLights, materials and the melody code untouched.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { driftHeight } from './snowDrifts.js';
import { snowNoise } from './snowShapes.js';

const parts = [];

// tint(geo, fn): non-index the geo, then fn(color, x, y, z) per point in the
// part's own space; the colour attribute rides along for the merge.
function tint(geo, fn) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const pos = g.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    fn(c, pos.getX(i), pos.getY(i), pos.getZ(i));
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

// add(geo, paint, x, y, z, rotY = 0): tint, turn, move, push.
function add(geo, paint, x, y, z, rotY = 0) {
  const g = tint(geo, paint);
  if (rotY) g.rotateY(rotY);
  g.translate(x, y, z);
  parts.push(g);
}

// ---- woodpiles: split logs stacked six rows high, cut ends to the town ----
for (const [x, z0, z1] of [[5.2, -1.6, 1.4], [-4.7, 3.2, 5.8]]) {
  const side = Math.sign(-x);
  const y = .1 + .16 * 0 + .4 * driftHeight(x + .3 * side, (z0 + z1) / 2);
  for (let row = 0; row < 6; row++) {
    for (let z = z0 + (row % 2) * .09; z <= z1; z += .185) {
      const r = .08 + .025 * snowNoise(9 * z, 3 * row);
      const geo = new THREE.CylinderGeometry(r, r, .42, 7);
      geo.rotateZ(Math.PI / 2);
      geo.rotateX(7 * z);
      const v = .7 + .5 * snowNoise(13 * z, 5 * row);
      add(geo, (c, px) => {
        c.set(px * side > .2 ? 0x9a7650 : 0x4a3524).multiplyScalar(v);
      }, x + side * .05 * snowNoise(5 * z, row),
        y + .16 * row, z);
    }
  }
}

// ---- barrels at the quay: a lathe belly with two dark hoops ----
const PROFILE = [[0, 0], [.24, 0], [.285, .2], [.3, .4], [.285, .6], [.24, .8], [.22, .78], [0, .78]]
  .map(([px, py]) => new THREE.Vector2(px, py));
for (const [x, z] of [[-24.5, -9.7], [-24.45, -9.0], [-19.4, -9.6]]) {
  add(new THREE.LatheGeometry(PROFILE, 14), (c, px, py) => {
    c.set(Math.abs(py - .2) < .03 || Math.abs(py - .6) < .03 ? 0x2b2d30 : 0x6a4c30);
  }, x, 0, z);
}

// ---- the sled by the west house: red runners, warm boards ----
for (const [sx, sy, sz, yy, off, hex] of [
  [1.2, .1, .035, .06, -.2, 0x7a1f1c], [1.2, .1, .035, .06, .2, 0x7a1f1c],
  [1.0, .025, .13, .125, -.17, 0x8a4a2c], [1.0, .025, .13, .125, 0, 0x8a4a2c],
  [1.0, .025, .13, .125, .17, 0x8a4a2c],
]) {
  const geo = new THREE.BoxGeometry(sx, sy, sz);
  geo.translate(0, yy, off); // the part's own space: runners and boards first
  add(geo, (c) => c.set(hex), -10.1, 0, -2.7, .35);
}

// ---- lamp fittings: base, collar, crossbar, socket, cap ----
for (const [x, z] of [[-2.75, -7], [2.75, 0], [-2.75, 7], [2.75, 13],
  [-16, 5.95], [-17, 9.55], [-4, 9.55]]) {
  const dark = (c) => c.set(0x23272d);
  add(new THREE.CylinderGeometry(.1, .17, .34, 10), dark, x, .17, z);
  add(new THREE.CylinderGeometry(.125, .125, .05, 10), dark, x, .37, z);
  const bar = new THREE.CylinderGeometry(.03, .03, .62, 6);
  bar.rotateZ(Math.PI / 2);
  add(bar, dark, x, 2.45, z);
  add(new THREE.CylinderGeometry(.11, .075, .09, 10), dark, x, 2.66, z);
  add(new THREE.ConeGeometry(.15, .16, 10), dark, x, 3.05, z);
}

// ---- footprints (round 38 step 4): transparent fans along nine trails ----
const TRAIL = [[-9.2, -11.6, -9.2, -.5], [9.6, -11.6, 9.4, -5], [25, -11.4, 25, -6.8],
  [-9.6, -1.2, -11.6, -2.3], [-13.2, -.6, -10.6, -3.4], [-.7, -10.4, -.9, 13],
  [.9, 12.6, .5, -10.2], [-22.6, -11.4, -24.6, -10.9], [24.6, -8.9, 13, -11.8],
  [16.1, -5.4, 11.2, -4.9], [18.9, -9.6, 24.2, -7.2], [6.4, -11.6, 3.4, -13], [-6.3, -11.7, -9, -13], [-27.6, 7.4, -5.4, 7.2]];

export function buildSmallDetails(scene) {
  const mesh = new THREE.Mesh(
    mergeGeometries(parts, false),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }));
  mesh.name = 'smallDetails'; mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
  // footprints: fans on nine trails, dark centres to clear rims, +.018 up
  const pos = [], col = [], idx = [];
  for (const [x0, z0, x1, z1] of TRAIL) {
    const L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L;
    for (let s = 0, k = 0; s < L; s += .58 + .14 * snowNoise(3 * s, x0), k++) {
      const w = (snowNoise(.35 * s, z0 + x1) - .5) * 1.1 + (k % 2 ? .11 : -.11);
      const cx = x0 + ux * s - uz * w, cz = z0 + uz * s + ux * w;
      const y = (Math.abs(cx) < 2.2 && cz > -11 && cz < 15.2 ? .06 : driftHeight(cx, cz)) + .018;
      const b = pos.length / 3; pos.push(cx, y, cz); col.push(.02, .04, .10, .5);
      for (let q = 0; q < 10; q++) {
        const a = q / 5 * Math.PI, f = .2 * Math.cos(a), t = .095 * Math.sin(a);
        pos.push(cx + ux * f - uz * t, y, cz + uz * f + ux * t); col.push(.02, .04, .10, 0);
        idx.push(b, b + 1 + (q + 1) % 10, b + 1 + q);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  const fm = new THREE.Mesh(g, new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  fm.name = 'footprints'; fm.renderOrder = 1; scene.add(fm);
  return mesh;
}
