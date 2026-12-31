// lighthouse/defs.js — shared measurements and geometry helpers for the east
// point lighthouse (round 12 job 2). Every part module imports from here so
// the tower, cottage and beam all agree on where things stand.
import * as THREE from 'three';

// tower centre on the east headland; the ledge grows out of the riprap that
// spans x 29..56, z −16.5..−22 (environment.js), so the ledge bottom sits
// below the waterline (−0.45) and nothing floats.
export const LH = { x: 37, z: -22 };
export const LEDGE = { x0: 29.5, x1: 42, z0: -27, z1: -16.5, topY: 1.0 };

export const TOWER = { y0: 0.95, y1: 12.0, r0: 1.95, r1: 1.4 };
export const GALLERY_Y = 12.14;                       // platform top
export const LANTERN = { y0: 12.24, y1: 13.34, r: 1.5, lensY: 12.79 };
export const DOME = { y: 13.34, r: 1.58, squash: 0.72 }; // apex ~14.48, rod to ~15.6

export const COTTAGE = {
  x: 32.3, z: -20.6, hw: 2.2, hd: 1.7,
  y0: 1.0, wallTop: 3.5, ridgeY: 4.62,
};

// tower door faces west-north-west so the postcard camera sees it head-on
export const DOOR_N = { x: -0.87, z: -0.5 };
export const DOOR_TH = Math.atan2(DOOR_N.x, DOOR_N.z);

export const BEAM_PERIOD = 11;   // one calm turn per 11 s, clock-driven
export const BEAM_PHASE0 = 2.27; // at t=0 the beam points at the postcard camera

export const WARM = [1.0, 0.76, 0.48];

// deterministic jitter (the ledge must not depend on Math.random ordering)
let _seed = 987654321;
export function rnd() {
  _seed = (_seed * 1103515245 + 12345) & 0x7fffffff;
  return _seed / 0x7fffffff;
}

// tower radius at height y (linear taper)
export function towerR(y) {
  return TOWER.r0 + (TOWER.r1 - TOWER.r0) * (y - TOWER.y0) / (TOWER.y1 - TOWER.y0);
}

// One compose transform per part; vertex colours baked at creation for the
// vc merges (rock, accent).
export function bake(geo, p = [0, 0, 0], rot = [0, 0, 0], s = [1, 1, 1], color = null) {
  const g = geo.clone();
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...p),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
    new THREE.Vector3(...s),
  );
  g.applyMatrix4(m);
  if (color !== null) {
    const c = new THREE.Color(color);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  }
  return g;
}

// Parts built in a local frame (facing +z, or along +x): translate to the
// local offset, rotate about the local origin, translate out to world.
export function place(geo, local, rotY = 0, world = [0, 0, 0]) {
  const g = geo.clone();
  g.translate(local[0], local[1], local[2]);
  if (rotY) g.rotateY(rotY);
  g.translate(world[0], world[1], world[2]);
  return g;
}

// Vertex colour baked at creation (for the vc merges) — transforms first,
// colour last, so a part is never recoloured after the fact.
export function colorize(geo, color) {
  const c = new THREE.Color(color);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}
