// water/shoreMap.js — how far every point of the harbour is from the nearest
// thing standing in it. Cuts the solid things (walls, rocks, pilings, hulls)
// at the waterline once at load and spreads the distance outward from the cut.
import * as THREE from 'three';
import { WATER_Y } from './waves.js';

export const MAP = { x: -64, z: -52, w: 128, d: 36, nx: 1024, nz: 288 }; // 12.5 cm a point
const FAR = 12;

export function buildShoreMap(roots) {
  const { x: X, z: Z, nx, nz } = MAP, sx = nx / MAP.w, sz = nz / MAP.d;
  const dist = new Float32Array(nx * nz).fill(FAR * sx);
  const mark = (ax, az, bx, bz) => {
    const n = Math.ceil(Math.hypot((bx - ax) * sx, (bz - az) * sz) * 1.5) + 1;
    for (let i = 0; i <= n; i++) {
      const u = Math.floor((ax + (bx - ax) * i / n - X) * sx), v = Math.floor((az + (bz - az) * i / n - Z) * sz);
      if (u >= 0 && v >= 0 && u < nx && v < nz) dist[v * nx + u] = 0;
    }
  };
  const m = new THREE.Matrix4(), box = new THREE.Box3(), P = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const cut = (geo) => {
    if (!geo.boundingBox) geo.computeBoundingBox();
    box.copy(geo.boundingBox).applyMatrix4(m);
    if (box.min.y > WATER_Y || box.max.y < WATER_Y || box.min.z > Z + MAP.d || box.max.x < X || box.min.x > X + MAP.w) return;
    const pos = geo.attributes.position, idx = geo.index, n = idx ? idx.count : pos.count;
    for (let i = 0; i < n; i += 3) {
      for (let k = 0; k < 3; k++) P[k].fromBufferAttribute(pos, idx ? idx.getX(i + k) : i + k).applyMatrix4(m);
      const hit = [];
      for (let k = 0; k < 3; k++) {
        const a = P[k], b = P[(k + 1) % 3];
        if ((a.y > WATER_Y) === (b.y > WATER_Y)) continue;
        const s = (WATER_Y - a.y) / (b.y - a.y);
        hit.push(a.x + (b.x - a.x) * s, a.z + (b.z - a.z) * s);
      }
      if (hit.length === 4) mark(...hit);
    }
  };
  const one = new THREE.Matrix4();
  for (const root of roots) {
    root.updateWorldMatrix(true, true);
    root.traverse((o) => {
      if (!o.isMesh || !o.material || o.material.transparent) return;
      if (!o.isInstancedMesh) { m.copy(o.matrixWorld); cut(o.geometry); return; }
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, one); m.multiplyMatrices(o.matrixWorld, one); cut(o.geometry); }
    });
  }
  // the shore itself, where no wall stands
  mark(X, -16.2, X + MAP.w, -16.2);
  // spread: down and up once each, straight 1, diagonal 1.4142
  const D = Math.SQRT2;
  const near = (i, j, k, c) => { const v = dist[k] + c; if (v < dist[j * nx + i]) dist[j * nx + i] = v; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i;
    if (i) near(i, j, k - 1, 1);
    if (j) { near(i, j, k - nx, 1); if (i) near(i, j, k - nx - 1, D); if (i < nx - 1) near(i, j, k - nx + 1, D); }
  }
  for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) {
    const k = j * nx + i;
    if (i < nx - 1) near(i, j, k + 1, 1);
    if (j < nz - 1) { near(i, j, k + nx, 1); if (i) near(i, j, k + nx - 1, D); if (i < nx - 1) near(i, j, k + nx + 1, D); }
  }
  const half = new Uint16Array(dist.length);
  for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(dist[i] / sx);
  const tex = new THREE.DataTexture(half, nx, nz, THREE.RedFormat, THREE.HalfFloatType);
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
