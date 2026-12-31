// Lobster traps + the trap Christmas tree. The heap by the shacks is built from
// trapParts; the tree on the wharf is what coastal towns really put up: wire
// traps stacked in rings, a string of lights along every trap, buoys hung on
// them, a star on the mast. Its bulbs are two zones of the show, 'trapTree' and
// 'trapTreeB', course by course.
import * as THREE from 'three';
import { mergeStaticParts } from './heroHouse.js';
import { createKit } from './harbor/kit.js';
import { buoy, trap } from './harbor/gear.js';
import { snowSlab } from './snowShapes.js';

// one wire trap, local origin at its base centre
function trapParts(parts, painted, x, y, z, ry, opts = {}) {
  const W = 0.82, H = 0.5, D = 0.52;
  const frameMat = painted;
  const bar = (sx, sy, sz, px, py, pz) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), frameMat);
    m.position.set(px, py, pz);
    m.rotation.y = ry;
    // offset in the trap's local frame
    const c = Math.cos(ry), s = Math.sin(ry);
    m.position.set(x + px * c + pz * s, y + py, z - px * s + pz * c);
    parts.add(m);
    return m;
  };
  // corner posts + top/bottom rails
  for (const [cx, cz] of [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2]]) {
    bar(0.05, H, 0.05, cx, H / 2, cz);
  }
  for (const yy of [0.03, H - 0.03]) {
    bar(W, 0.05, 0.05, 0, yy, -D / 2);
    bar(W, 0.05, 0.05, 0, yy, D / 2);
    bar(0.05, 0.05, D, -W / 2, yy, 0);
    bar(0.05, 0.05, D, W / 2, yy, 0);
  }
  // wire mesh: a wireframed box reads as expanded metal at show distance
  const meshMat = new THREE.MeshStandardMaterial({
    color: 0x59626e, wireframe: true, roughness: 0.6,
  });
  const mw = new THREE.Mesh(new THREE.BoxGeometry(W - 0.06, H - 0.08, D - 0.06, 4, 2, 2), meshMat);
  const c = Math.cos(ry), s = Math.sin(ry);
  mw.position.set(x, y + H / 2, z);
  mw.rotation.y = ry;
  parts.add(mw);
  // float on the top + optional buoy + rope coil
  const floatMat = new THREE.MeshStandardMaterial({ color: 0x8a2f22, roughness: 0.75 });
  const fl = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.5, 7), floatMat);
  fl.rotation.z = Math.PI / 2;
  fl.rotation.y = ry;
  fl.position.set(x, y + H + 0.07, z);
  parts.add(fl);
  if (opts.buoy) {
    const bm = new THREE.MeshStandardMaterial({ color: opts.buoy, roughness: 0.7 });
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.1, 7, 5), bm);
    b.scale.set(1, 0.75, 0.55);
    b.position.set(x + 0.3 * c, y + H * 0.6, z - 0.3 * s + D / 2 + 0.06);
    parts.add(b);
  }
  if (opts.rope) {
    const rm = new THREE.MeshStandardMaterial({ color: 0x8a7a5c, roughness: 0.95 });
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.035, 5, 10), rm);
    r.rotation.x = Math.PI / 2;
    r.position.set(x - 0.2 * c, y + H + 0.05, z + 0.2 * s);
    parts.add(r);
  }
  return { meshMat, floatMat };
}

// ---- the tree ----
export const TREE = { x: -16.9, z: -20.0, y: 0.62, courses: [7, 6, 6, 5, 4, 3, 2, 1], h: 0.46 };
const LONG = 0.9, DEEP = 0.52, TOP = 0.43; // one trap of harbor/gear.js

// every trap: its middle, floor height, the way its long front faces, its course
export function treeTraps() {
  const out = [];
  TREE.courses.forEach((n, c) => {
    const r = n === 1 ? 0 : n === 2 ? DEEP / 2 + 0.01 : LONG / 2 / Math.tan(Math.PI / n) + DEEP / 2 + 0.02;
    for (let k = 0; k < n; k++) {
      const a = 2 * Math.PI * (k + (c % 2) / 2) / n + 0.3 + 0.13 * c + 0.05 * Math.sin(7 * c + 3 * k); // no two rows in line
      out.push({ x: TREE.x + r * Math.cos(a), y: TREE.y + 0.05 + c * TREE.h, z: TREE.z + r * Math.sin(a), a, c, k });
    }
  });
  return out;
}

export function trapTreeLayout() {
  const out = [];
  for (const { x, y, z, a, c } of treeTraps()) {
    const cos = Math.cos(a), sin = Math.sin(a), y1 = y + TOP - 0.03;
    // along the front's upper edge, and for the slim top courses round the back too
    for (const s of c > 5 ? [1, -1] : [1]) {
      const e = s * (DEEP / 2 + 0.07), l = LONG / 2 - 0.02;
      out.push({ zone: c % 2 ? 'trapTreeB' : 'trapTree', a: [x + e * cos - l * sin, y1, z + e * sin + l * cos], b: [x + e * cos + l * sin, y1, z + e * sin - l * cos], spacing: 0.22, sag: 0.05 });
    }
    // and three lamps inside each: the wire stands dark before them
    out.push({ zone: c % 2 ? 'trapTreeB' : 'trapTree', a: [x + 0.1 * cos - 0.28 * sin, y + 0.27, z + 0.1 * sin + 0.28 * cos], b: [x + 0.1 * cos + 0.28 * sin, y + 0.27, z + 0.1 * sin - 0.28 * cos], spacing: 0.28, sag: 0.02 });
  }
  // the star's rays
  for (const s of [-1, 1]) out.push({ zone: 'trapTree', a: [TREE.x + s * 0.1, STAR - 0.42, TREE.z], b: [TREE.x + s * 0.42, STAR - 0.1, TREE.z], spacing: 0.3, sag: 0 });
  return out;
}
const STAR = 4.95;

function buildTree(group) {
  const kit = createKit(), wires = [0x46683a, 0x8a7626, 0x3a5f6b, 0x7a3327], floats = [[0xc23b22, 0xe6dfcd], [0x2f5d8a, 0xe0b23a], [0xe6dfcd, 0x2a7a4a], [0xd87a2a, 0x24303a]];
  for (const { x, y, z, a, c, k } of treeTraps()) {
    trap(kit, x, y, z, Math.PI / 2 - a, wires[(k * 3 + c * 5) % 4]);
    if ((k + c) % 2 === 0 && c < 7) { // a buoy hung on every other trap
      const e = DEEP / 2 + 0.11, q = 0.24 * (k % 3 - 1), [p, r] = floats[(k + 2 * c) % 4];
      buoy(kit, x + e * Math.cos(a) - q * Math.sin(a), y + 0.02, z + e * Math.sin(a) + q * Math.cos(a), p, r);
    }
    // snow only where nothing stands on it: the outer edge of each course
    const e = c === 7 ? 0 : 0.13;
    kit.within(x + e * Math.cos(a), y + TOP + 0.02, z + e * Math.sin(a), Math.PI / 2 - a, () => kit.add('snow', snowSlab(LONG * 0.92, 0.045, c === 7 ? DEEP : DEEP * 0.5), 0xffffff));
  }
  const mast = STAR - 0.2 - TREE.y;
  kit.add('paint', new THREE.CylinderGeometry(0.05, 0.075, mast, 9), 0x4a3b2b, TREE.x, TREE.y + mast / 2, TREE.z);
  const points = Array.from({ length: 10 }, (_, i) => new THREE.Vector2(0, i % 2 ? 0.15 : 0.36).rotateAround(new THREE.Vector2(), i * Math.PI / 5));
  kit.add('glow', new THREE.ExtrudeGeometry(new THREE.Shape(points), { depth: 0.03, bevelThickness: 0.05, bevelSize: 0.05, bevelOffset: -0.05, bevelSegments: 1 }), 0xd9b36a, TREE.x, STAR, TREE.z);
  kit.build(group, {
    paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }),
    snow: new THREE.MeshStandardMaterial({ color: 0xdfe9f7, roughness: 0.92 }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
  }, 'trapTree');
}

export function buildTraps() {
  const group = new THREE.Group();
  group.name = 'traps';
  const parts = new THREE.Group();
  group.add(parts);

  // shared materials — every trap folds into these families
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x4a3b2b, roughness: 0.9 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xdfe9f7, roughness: 0.92 });
  const extraMesh = [], extraFloat = [];

  const snow = (x, y, z, sx, sz) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), snowMat);
    m.scale.set(sx, 0.14, sz);
    m.position.set(x, y, z);
    m.rotation.y = Math.random() * Math.PI;
    parts.add(m);
  };

  // ---- the pile: two courses by the shacks ----
  const pile = [
    [-17.6, 0, -6.9, 0.3, { rope: true, buoy: 0xd8b62a }],
    [-16.7, 0, -7.2, -0.2, {}],
    [-17.1, 0.5, -6.7, 0.9, { rope: true }],
    [-16.3, 0, -6.3, 0.5, { buoy: 0x2a7a4a }],
    [-18.3, 0, -6.4, -0.5, {}],
    [-17.7, 0.5, -7.4, 0.1, {}],
  ];
  for (const [x, y, z, ry, opts] of pile) {
    const { meshMat, floatMat } = trapParts(parts, frameMat, x, y, z, ry, opts);
    extraMesh.push(meshMat); extraFloat.push(floatMat);
    snow(x, y + 0.56, z, 0.75, 0.5);
  }

  // ---- merge: painted-ish families + per-trap meshes/floats stay separate
  // (they were built with distinct materials; fold the duplicates by route)
  const routes = new Map();
  const vcColors = new Map();
  const uniq = (list) => [...new Set(list)];
  // trapParts created one meshMat/floatMat per trap — they share look, so
  // mergeStaticParts still folds each into its own bucket; to keep the
  // family count down we only route the shared ones and let the rest stay.
  routes.set(frameMat, 'frame');
  routes.set(snowMat, 'snow');
  for (const m of uniq(extraMesh)) routes.set(m, 'mesh');
  for (const m of uniq(extraFloat)) routes.set(m, 'float');
  mergeStaticParts(parts, routes, vcColors, {
    frame: [frameMat, true, false],
    mesh: [extraMesh[0], false, false],
    float: [extraFloat[0], true, false],
    snow: [snowMat, true, false],
  }, 'traps');
  buildTree(group);

  return { group };
}
