// snowShapes.js — round 36 step 1 (realism round 2): snow that lies like
// snow. Geometry only — no scene changes here. snowSlab(w,h,d) takes the
// same arguments and position as BoxGeometry(w,h,d) so it can replace one
// wherever a blanket lies; snowBank is the ploughed bank (axis z, foot at
// y 0); the house builders push their eave lines into eaveRows and
// buildIcicles turns the whole set into ONE merged icicle mesh.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const fract = (v) => v - Math.floor(v);
const hash = (x, z) => fract(Math.sin(127.1 * x + 311.7 * z) * 43758.5453);
const ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// 2D value noise 0..1: hash on the lattice, ease on both fractions
export function snowNoise(x, z) {
  const i = Math.floor(x), j = Math.floor(z);
  const u = ease(x - i), v = ease(z - j);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
  const top = a + (b - a) * u, bot = c + (d - c) * u;
  return top + (bot - top) * v;
}

let slabSeed = 0; // a new seed per slab, so no two blankets match
export function snowSlab(w, h, d) {
  const seed = (++slabSeed) * 17.3;
  const nx = clamp(Math.ceil(w / .35), 4, 24), nz = clamp(Math.ceil(d / .35), 4, 24);
  const geo = new THREE.BoxGeometry(w, h, d, nx, 2, nz);
  const puff = Math.min(.11, .75 * h, .12 * Math.min(w, d));
  const round = Math.min(.28, .4 * Math.min(w, d));
  const pos = geo.attributes.position;
  for (let k = 0; k < pos.count; k++) {
    let x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k);
    const n = snowNoise(1.1 * x + seed, 1.1 * z);
    const m = snowNoise(3.1 * x + seed, 3.1 * z + 9);
    const edge = Math.max(0, Math.min(w / 2 - Math.abs(x), d / 2 - Math.abs(z)));
    const up = y / h + .5; // 0 at the foot, 1 at the top face
    const t = Math.min(1, edge / round);
    const dome = Math.sqrt(1 - (1 - t) * (1 - t));
    y += up * (puff * dome * (.55 + .9 * n)
      - .55 * h * Math.min(1, .5 * Math.min(w, d)) * (1 - dome));
    if (edge < 1e-4) { // the rim sags outward a little (the top face barely)
      const out = Math.min(.05, .4 * h) * (1.6 * m - .5) * (up >= .99 ? .2 : 1);
      if (w / 2 - Math.abs(x) < 1e-4) x += Math.sign(x) * out;
      else z += Math.sign(z) * out;
    }
    if (up < .01) y -= Math.min(.07, .5 * h) * m; // the foot sinks into what it lies on
    pos.setXYZ(k, x, y, z);
  }
  geo.computeVertexNormals();
  return geo; // the BoxGeometry's uvs stay — the houses merge their parts
}

// A ploughed bank along z, foot at y 0: rows every .2 m, 10 segments across,
// ends tapered by ease over 1.4 m, the crown lumpy and leaning off-centre.
export function snowBank(length, width, height, seed = 1) {
  const nl = Math.max(1, Math.round(length / .2));
  const cols = 11;
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= nl; i++) {
    const z = (i / nl - .5) * length;
    const end = ease(Math.min(i, nl - i) * .2 / 1.4);
    const a = snowNoise(.55 * z + 7 * seed, seed);
    const b = snowNoise(1.05 * z + 3 * seed, seed + 5);
    const H = height * end * (.55 + .6 * a + .35 * b);
    const W = width * (.35 + .65 * end) * (.8 + .4 * b);
    const off = .18 * (a - .5);
    for (let j = 0; j < cols; j++) {
      const s = -1 + j * .2;
      const lump = .72 + .56 * snowNoise(2.3 * z + seed, 2.1 * s + 4);
      pos.push(off + s * W / 2,
        H * Math.pow(Math.max(0, Math.cos(s * Math.PI / 2)), 1.35) * lump - .02, z);
      uv.push(0, 0);
    }
  }
  for (let i = 0; i < nl; i++) { // all nl gaps, row i to row i + 1
    for (let j = 0; j < cols - 1; j++) {
      const q = i * cols + j, r = q + cols; // r = q + 11: one row down
      idx.push(q, r, q + 1, q + 1, r, r + 1); // wound so the faces look up
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// The house builders push [x0, y, z0, x1, z1] rows here; buildIcicles hangs
// the spikes under them.
export const eaveRows = [];

export function buildIcicles(scene, rows = eaveRows) {
  const geos = [];
  for (const [x0, y, z0, x1, z1] of rows) {
    const run = Math.hypot(x1 - x0, z1 - z0);
    if (run < .01) continue;
    for (let s = .1; s <= run; s += .09 + .3 * hash(s, y + x0)) {
      const grp = snowNoise(1.3 * s + x0, z0);
      if (grp < .3) continue; // gaps where the eave never froze
      const len = .05 + .42 * grp * grp * (.4 + .6 * hash(s, z0 + 3));
      const cone = new THREE.ConeGeometry(.012 + .045 * len, len, 5, 1, true);
      cone.rotateX(Math.PI); // point down ...
      cone.translate(x0 + (x1 - x0) * s / run, y - len / 2, z0 + (z1 - z0) * s / run); // ... top at y
      geos.push(cone);
    }
  }
  if (!geos.length) return null;
  const mesh = new THREE.Mesh(mergeGeometries(geos), new THREE.MeshStandardMaterial({
    color: 0xa9c4e4, roughness: .18, emissive: 0x24384f, emissiveIntensity: .7,
  }));
  mesh.name = 'icicles';
  scene.add(mesh);
  return mesh;
}
