// stand.js — draws every tree: one instanced mesh per archetype and level of
// detail. As the camera moves each tree is put in the mesh that suits its
// distance; trees behind the camera are not drawn at all.
import * as THREE from 'three';
import { CONIFERS, coniferGeometry } from './conifers.js';
import { BARE, bareGeometry, grassGeometry } from './bareTrees.js';
import { treeMaterial } from './material.js';

const NEAR = 34, MID = 105; // metres for a 10 m tree at full detail
// per quality "detail": how far the levels reach, and the finest one allowed
const REACH = [[0.45, 1], [0.8, 0], [1.15, 0]];
const UP = new THREE.Vector3(0, 1, 0);

export function createStand(scene) {
  const kinds = new Map(), trees = [];
  let detail = 2, dirty = true;
  const seen = { p: new THREE.Vector3(1e9, 0, 0), d: new THREE.Vector3(), fov: 0 };
  const dir = new THREE.Vector3(), tilt = new THREE.Quaternion(), axis = new THREE.Vector3();

  function plant(kind, x, y, z, { size = 1, wide = 1, yaw = 0, lean = 0, load = 0.6, thin = 0.12, tint = 0.3, seed = 0 } = {}) {
    if (!CONIFERS[kind] && !BARE[kind] && kind !== 'grass') throw new Error(`no tree kind ${kind}`);
    const q = new THREE.Quaternion().setFromAxisAngle(UP, yaw);
    q.premultiply(tilt.setFromAxisAngle(axis.set(Math.cos(yaw * 3), 0, Math.sin(yaw * 3)), lean));
    const h = (CONIFERS[kind] || BARE[kind] || { h: 0.8 }).h * size;
    const t = { kind, x, y, z, h, lod: 2, m: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(size * wide, size, size * wide)), a: [seed, load, thin, tint] };
    trees.push(t); dirty = true;
    return t;
  }

  function build() { // after the last plant()
    const mat = treeMaterial(), count = {};
    for (const t of trees) count[t.kind] = (count[t.kind] || 0) + 1;
    for (const kind of Object.keys(count)) {
      kinds.set(kind, [0, 1, 2].map((lod) => {
        const g = kind === 'grass' ? grassGeometry(lod) : CONIFERS[kind] ? coniferGeometry(kind, lod) : bareGeometry(kind, lod);
        const extra = new THREE.InstancedBufferAttribute(new Float32Array(count[kind] * 4), 4);
        g.setAttribute('aTree', extra);
        const mesh = new THREE.InstancedMesh(g, mat, count[kind]);
        mesh.name = `tree-${kind}-${lod}`; mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false;
        scene.add(mesh);
        return { mesh, extra, n: 0 };
      }));
    }
  }

  function update(camera, force = false) {
    camera.getWorldDirection(dir);
    if (!force && !dirty && seen.p.distanceToSquared(camera.position) < 1 && seen.d.dot(dir) > 0.9995 && seen.fov === camera.fov * camera.aspect) return;
    dirty = false; seen.p.copy(camera.position); seen.d.copy(dir); seen.fov = camera.fov * camera.aspect;
    const flat = Math.hypot(dir.x, dir.z), fx = dir.x / flat, fz = dir.z / flat;
    // half the width of the view plus a margin; looking steeply up or down: everything
    const half = Math.atan(Math.tan(camera.fov * Math.PI / 360) * Math.max(1, camera.aspect)) + 0.3;
    const cut = flat < 0.6 || half > 1.4 ? -1 : Math.cos(half);
    const [reach, finest] = REACH[detail];
    for (const l of kinds.values()) for (const k of l) k.n = 0;
    for (const t of trees) {
      const dx = t.x - camera.position.x, dz = t.z - camera.position.z, d = Math.hypot(dx, dz);
      if (d > 14 && (dx * fx + dz * fz) / d < cut) continue;
      const far = Math.hypot(d, t.y + 0.5 * t.h - camera.position.y) / (reach * Math.sqrt(Math.max(1.4, t.h) / 10));
      if (t.h < 3 && far > 210) continue; // undergrowth too small to see
      // 6 % slack each way, so a tree on the line does not flicker between levels
      const a = NEAR * (t.lod === 0 ? 1.06 : 0.94), b = MID * (t.lod < 2 ? 1.06 : 0.94);
      t.lod = Math.max(finest, far < a ? 0 : far < b ? 1 : 2);
      const k = kinds.get(t.kind)[t.lod];
      t.m.toArray(k.mesh.instanceMatrix.array, k.n * 16);
      k.extra.array.set(t.a, k.n * 4);
      k.n++;
    }
    for (const l of kinds.values()) for (const k of l) {
      k.mesh.count = k.n; k.mesh.visible = k.n > 0;
      if (k.n) { k.mesh.instanceMatrix.needsUpdate = true; k.extra.needsUpdate = true; }
    }
  }

  return { plant, build, update, trees, kinds, setQuality(level) { detail = level.detail; dirty = true; } };
}
