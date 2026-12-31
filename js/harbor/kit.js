// harbor/kit.js — collects the many small parts of a boat or a dock and folds
// them into one mesh per material. A colour is a hex number or a function
// (x, y, z) => [r, g, b] of the finished position (for light baked into a part);
// null keeps the colours the part has.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const C = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
const ONE = new THREE.Vector3(1, 1, 1), AT = new THREE.Vector3();

export function createKit() {
  const buckets = new Map();
  let frame = null; // an extra matrix for a group of parts, see within()
  function add(bucket, geo, colour, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(M.compose(AT.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), ONE));
    if (frame) g.applyMatrix4(frame);
    const p = g.attributes.position, n = p.count, col = new Float32Array(n * 3), keep = colour === null;
    if (!keep) for (let i = 0; i < n; i++) {
      if (typeof colour === 'function') col.set(colour(p.getX(i), p.getY(i), p.getZ(i)), i * 3);
      else C.set(colour ?? 0xffffff).toArray(col, i * 3);
    }
    if (!keep) g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    if (!g.attributes.normal) g.computeVertexNormals();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    if (!buckets.has(bucket)) buckets.set(bucket, []);
    buckets.get(bucket).push(g);
  }
  return {
    add,
    // everything fn adds is placed as one piece at x, y, z, turned by ry
    within(x, y, z, ry, fn) {
      const old = frame;
      frame = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
      if (old) frame.premultiply(old);
      fn(); frame = old;
    },
    // materials: { bucket: material }; name: prefix of the meshes
    build(parent, materials, name) {
      for (const [bucket, list] of buckets) {
        const m = new THREE.Mesh(mergeGeometries(list), materials[bucket]);
        m.name = `${name}:${bucket}`;
        m.castShadow = !materials[bucket].transparent && !materials[bucket].isMeshBasicMaterial;
        m.receiveShadow = m.castShadow;
        parent.add(m);
      }
    },
  };
}

// a surface from rows of points: rows[i][j] = [x, y, z]; flat: hard edges
export function skin(rows, flat = false, uv = null) {
  const w = rows[0].length, pos = rows.flat(2), idx = [];
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < w - 1; j++) {
    const a = i * w + j, b = a + w;
    idx.push(a, b, b + 1, a, b + 1, a + 1);
  }
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv ?? new Array(pos.length / 3 * 2).fill(0), 2));
  g.setIndex(idx);
  if (flat) g = g.toNonIndexed();
  g.computeVertexNormals();
  return g;
}

// settled snow: a height field that dives under the boards where h is below 0.
// half(z): half its width there, about the middle line x
export function snowField(x, half, z0, z1, step, h) {
  const nx = Math.ceil(2 * Math.max(half(z0), half(z1), half((z0 + z1) / 2)) / step), nz = Math.ceil((z1 - z0) / step), rows = [];
  for (let i = 0; i <= nz; i++) {
    const z = z1 - (z1 - z0) * i / nz, row = [];
    for (let j = 0; j <= nx; j++) { const a = x + half(z) * (2 * j / nx - 1); row.push([a, Math.max(-0.05, h(a, z)), z]); }
    rows.push(row);
  }
  const g = skin(rows), idx = [], p = g.attributes.position, old = g.index;
  for (let i = 0; i < old.count; i += 3) {     // what lies under the boards is not kept
    const t = [old.getX(i), old.getX(i + 1), old.getX(i + 2)];
    if (t.some((k) => p.getY(k) > 0)) idx.push(...t.reverse());
  }
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
