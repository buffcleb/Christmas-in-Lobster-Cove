// walk/scan.js — reads the finished village once and makes a simple map of
// it for walking: per 20 cm square the height of the floor, or nothing where
// one cannot stand. What blocks the way is therefore always what is really
// there, and walking costs no more than a look into a table. The work (about a
// second) is a generator, so it can be done in small pieces between pictures.
import * as THREE from 'three';

export const BITS = { y0: -1, dy: 0.1, n: 64 }; // heights -1 .. 5.4 m in 64 steps
export const AREA = { x0: -46, x1: 46, z0: -38, z1: 38 }; // metres
export const CELL = 0.2;
const NX = Math.round((AREA.x1 - AREA.x0) / CELL), NZ = Math.round((AREA.z1 - AREA.z0) / CELL);
const { y0: Y0, dy: DY, n: NY } = BITS;
const STEP_UP = 0.36, STEP_DOWN = 0.5;  // a stair, a kerb, a doorstep
const KNEE = 0.38, HEAD = 1.75;         // what stands between these heights blocks
// things one walks through, over or never reaches
const SKIP = /^(water$|mirror|bulbs|greens|people|footprints|tyreTracks|quayWire|lhBeam|deer|santa|snowfall|halos|icicles|mooring|boat:|tree-|ornament|parcel|pastime)/;
// things low enough to climb that nobody would: walls, up to the sky
const WALL = /^trap/;

const solid = (o) => {
  if (!o.isMesh || !o.geometry.attributes.position) return false;
  for (let q = o; q; q = q.parent) if (SKIP.test(q.name) || q.visible === false) return false;
  const m = Array.isArray(o.material) ? o.material[0] : o.material;
  return !(m.isShaderMaterial || m.blending === THREE.AdditiveBlending || m.depthWrite === false || m.side === THREE.BackSide);
};

// marks every 8 cm along each triangle: bits for "something is here", and the
// exact height of every surface flat enough to stand on
function* sample(scene, circles) {
  const n = NX * NZ, full = [new Uint32Array(n), new Uint32Array(n)], flat = new Uint8Array(n * NY);
  const M = new THREE.Matrix4(), box = new THREE.Box3(), at = new THREE.Vector3();
  let v = new Float32Array(0);
  let work = 0;
  function* mesh(geo, matrix, wall) {
    if (!geo.boundingBox) geo.computeBoundingBox();
    box.copy(geo.boundingBox).applyMatrix4(matrix);
    if (box.max.x < AREA.x0 || box.min.x > AREA.x1 || box.max.z < AREA.z0 || box.min.z > AREA.z1 || box.min.y > 5.4) return;
    const p = geo.attributes.position, idx = geo.index;
    if (v.length < p.count * 3) v = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) at.fromBufferAttribute(p, i).applyMatrix4(matrix).toArray(v, i * 3);
    const from = geo.drawRange.start, to = Math.min(idx ? idx.count : p.count, from + geo.drawRange.count);
    for (let i = from; i + 2 < to; i += 3) {
      const a = 3 * (idx ? idx.getX(i) : i), b = 3 * (idx ? idx.getX(i + 1) : i + 1), c = 3 * (idx ? idx.getX(i + 2) : i + 2);
      const ax = v[a], ay = v[a + 1], az = v[a + 2];
      if (ay > 5.4 && v[b + 1] > 5.4 && v[c + 1] > 5.4) continue;
      const ux = v[b] - ax, uy = v[b + 1] - ay, uz = v[b + 2] - az, wx = v[c] - ax, wy = v[c + 1] - ay, wz = v[c + 2] - az;
      const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, l = Math.hypot(nx, ny, nz);
      if (l < 1e-9) continue;
      if (++work % 1500 === 0) yield;
      const level = ny > 0.6 * l; // tops only, not the underside of a rail
      const k = Math.max(1, Math.ceil(Math.sqrt(Math.max(ux * ux + uy * uy + uz * uz, wx * wx + wy * wy + wz * wz)) / 0.08));
      for (let r = 0; r <= k; r++) for (let s = 0; s <= k - r; s++) {
        const f = r / k, g = s / k, gx = Math.floor((ax + ux * f + wx * g - AREA.x0) / CELL), gz = Math.floor((az + uz * f + wz * g - AREA.z0) / CELL);
        if (gx < 0 || gz < 0 || gx >= NX || gz >= NZ) continue;
        const h = (ay + uy * f + wy * g - Y0) / DY, q = Math.floor(h);
        if (q < 0 || q >= NY) continue;
        const cell = gz * NX + gx;
        if (wall) { full[0][cell] = full[1][cell] = 0xffffffff; continue; }
        full[q >> 5][cell] |= 1 << (q & 31);
        if (level) { const o = cell * NY + q, part = 1 + Math.floor((h - q) * 254); if (part > flat[o]) flat[o] = part; }
      }
    }
  }
  scene.updateMatrixWorld(true);
  const all = [];
  scene.traverse((o) => { if (solid(o)) all.push(o); });
  for (const o of all) {
    if (!o.isInstancedMesh) yield* mesh(o.geometry, o.matrixWorld, WALL.test(o.name));
    else for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); yield* mesh(o.geometry, M.premultiply(o.matrixWorld)); }
  }
  // trees change their shape with the distance: a round pillar stands for each
  for (const { x, z, r } of circles) {
    for (let gz = Math.floor((z - r - AREA.z0) / CELL); gz <= (z + r - AREA.z0) / CELL; gz++) for (let gx = Math.floor((x - r - AREA.x0) / CELL); gx <= (x + r - AREA.x0) / CELL; gx++) {
      if (gx < 0 || gz < 0 || gx >= NX || gz >= NZ || Math.hypot(AREA.x0 + (gx + 0.5) * CELL - x, AREA.z0 + (gz + 0.5) * CELL - z) > r) continue;
      full[0][gz * NX + gx] = full[1][gz * NX + gx] = 0xffffffff;
    }
  }
  return { full, flat };
}

// from the starting places, step by step to everywhere one can walk
function* spread({ full, flat }, starts, closed) {
  const floor = new Float32Array(NX * NZ).fill(NaN), queue = [];
  const bit = (cell, q) => q >= 0 && q < NY && (full[q >> 5][cell] >>> (q & 31)) & 1;
  const free = (cell, y) => {
    for (let q = Math.ceil((y + KNEE - Y0) / DY); q < (y + HEAD - Y0) / DY; q++) if (bit(cell, q)) return false;
    return true;
  };
  const stand = (cell, y, up, down) => { // the highest floor within a step
    for (let q = Math.min(NY - 1, Math.floor((y + up - Y0) / DY)); q >= Math.max(0, Math.floor((y - down - Y0) / DY)); q--) {
      const part = flat[cell * NY + q];
      if (part) { const h = Y0 + DY * (q + (part - 1) / 254); if (h <= y + up && free(cell, h)) return h; }
    }
    return NaN;
  };
  const visit = (cell, y, up, down) => {
    if (!Number.isNaN(floor[cell]) || closed(AREA.x0 + (cell % NX + 0.5) * CELL, AREA.z0 + (Math.floor(cell / NX) + 0.5) * CELL)) return;
    const h = stand(cell, y, up, down);
    if (!Number.isNaN(h)) { floor[cell] = h; queue.push(cell); }
  };
  for (const [x, y, z] of starts) visit(Math.floor((z - AREA.z0) / CELL) * NX + Math.floor((x - AREA.x0) / CELL), y, 0.6, 0.8);
  for (let i = 0; i < queue.length; i++) {
    if (i % 4000 === 0) yield;
    const c = queue[i], x = c % NX, z = (c / NX) | 0, y = floor[c];
    if (x > 0) visit(c - 1, y, STEP_UP, STEP_DOWN);
    if (x < NX - 1) visit(c + 1, y, STEP_UP, STEP_DOWN);
    if (z > 0) visit(c - NX, y, STEP_UP, STEP_DOWN);
    if (z < NZ - 1) visit(c + NX, y, STEP_UP, STEP_DOWN);
  }
  return floor;
}

// how far it is from every square to the next place one cannot stand
function clearance(floor) {
  const d = new Float32Array(NX * NZ), A = CELL, B = CELL * Math.SQRT2;
  const get = (x, z) => (x < 0 || z < 0 || x >= NX || z >= NZ ? 0 : d[z * NX + x]);
  for (let i = 0; i < d.length; i++) d[i] = Number.isNaN(floor[i]) ? 0 : 99;
  for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) { const i = z * NX + x; if (d[i]) d[i] = Math.min(d[i], get(x - 1, z) + A, get(x, z - 1) + A, get(x - 1, z - 1) + B, get(x + 1, z - 1) + B); }
  for (let z = NZ - 1; z >= 0; z--) for (let x = NX - 1; x >= 0; x--) { const i = z * NX + x; if (d[i]) d[i] = Math.min(d[i], get(x + 1, z) + A, get(x, z + 1) + A, get(x + 1, z + 1) + B, get(x - 1, z + 1) + B); }
  return d;
}

export function* scanVillage(scene, { starts, closed, circles = [] }) {
  const marks = yield* sample(scene, circles), floor = yield* spread(marks, starts, closed);
  yield;
  return { floor, clear: clearance(floor), full: marks.full, nx: NX, nz: NZ };
}
