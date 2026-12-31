// deco/greens.js — cut greens: wreaths, garlands and ribbon bows. The house
// builders hang them with wreath() / garland() / bow(); buildGreens makes the
// whole town's greens in three instanced meshes. Thousands of little sprigs
// give them depth; the ones on top carry snow.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { chance } from './hang.js';

const sprigs = [], berries = [], bows = [];
const UP = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();

function sprig(p, out, size, snow) {
  const i = sprigs.length, dir = new THREE.Vector3(...out);
  dir.x += 0.9 * (chance(i, 1) - 0.5); dir.y += 0.9 * (chance(i, 2) - 0.5); dir.z += 0.9 * (chance(i, 3) - 0.5);
  sprigs.push({ p, dir: dir.normalize(), size: size * (0.75 + 0.5 * chance(i, 4)), snow });
}

// a ribbon bow; yaw turns its face (0 looks to -z, the harbour)
export function bow(x, y, z, size = 1, yaw = 0) { bows.push([x, y, z, size, yaw]); }

// a wreath of radius r, flat against a wall that faces -z (yaw 0)
export function wreath(x, y, z, r = 0.24, yaw = 0, ribbon = true) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), n = Math.round(1050 * r), id = x + 3 * z;
  const at = (dx, dy, dz) => [x + dx * cy + dz * sy, y + dy, z - dx * sy + dz * cy];
  const to = (dx, dy, dz) => [dx * cy + dz * sy, dy, -dx * sy + dz * cy];
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996, ring = 6.2832 * chance(i, id), thick = 0.3 * r * (0.8 + 0.4 * chance(i, id + 5));
    const R = r + thick * Math.cos(ring), ca = Math.cos(a), sa = Math.sin(a);
    const front = Math.max(-0.2, Math.sin(ring)) * thick;
    sprig(at(ca * R, sa * R, -front), to(ca * Math.cos(ring) - 0.9 * sa, sa * Math.cos(ring) + 0.9 * ca, -0.7 * Math.sin(ring)),
      0.27 * r + 0.018, sa * R > 0.45 * r && chance(i, id + 8) > 0.55);
  }
  for (let k = 0; k < 5; k++) for (let j = 0; j < 3; j++) { // berries in threes
    const a = 0.5 + k * 1.2566 + 0.12 * j, R = r * (1 + 0.12 * (j - 1));
    berries.push([...at(Math.cos(a) * R, Math.sin(a) * R, -0.34 * r), 0.055 * r + 0.007]);
  }
  if (ribbon) bow(...at(0, -r, -0.3 * r), r / 0.24, yaw);
}

// a garland through the points (arrays), sagging between each pair
export function garland(points, { sag = 0.06, r = 0.055, snow = 0.5, bows: tied = 0, face = [0, -1], berry = true, size = 0.06 } = {}) {
  for (let k = 1; k < points.length; k++) {
    const a = new THREE.Vector3(...points[k - 1]), b = new THREE.Vector3(...points[k]);
    const len = a.distanceTo(b), n = Math.round(len * 190), t = b.clone().sub(a).normalize();
    const side = Math.abs(t.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3().crossVectors(t, UP).normalize();
    const lift = new THREE.Vector3().crossVectors(side, t);
    for (let i = 0; i < n; i++) {
      const s = (i + chance(i, k)) / n, a1 = i * 2.39996, R = r * (0.5 + 0.5 * chance(i, k + 20));
      const o = side.clone().multiplyScalar(Math.cos(a1)).addScaledVector(lift, Math.sin(a1));
      const p = a.clone().lerp(b, s).addScaledVector(o, R); p.y -= sag * 4 * s * (1 - s);
      sprig(p.toArray(), o.addScaledVector(t, 0.8).toArray(), size, o.y > 0.25 && chance(i, k + 40) < snow);
      if (berry && i % 46 === 20) berries.push([p.x + face[0] * r, p.y, p.z + face[1] * r, 0.015]);
    }
    if (tied) bow(b.x + face[0] * r, b.y - 0.02, b.z + face[1] * r, tied);
  }
}

function sprigGeometry() { // nine flat needles round a short stem, 1 long, along +y
  const pos = [];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.39996, y0 = 0.45 * i / 9, spread = 0.75 - 0.05 * i, c = Math.cos(a), s = Math.sin(a), w = 0.085;
    pos.push(-s * w, y0, c * w, s * w, y0, -c * w, c * spread * 0.6, y0 + 0.55, s * spread * 0.6);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

function ribbon(points, across) { // a strip along the points
  const pos = [], index = [];
  points.forEach(([x, y, z], i) => {
    const [ax, ay, az] = across(i / (points.length - 1));
    pos.push(x - ax, y - ay, z - az, x + ax, y + ay, z + az);
    if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals();
  return g;
}
function bowGeometry() {
  const parts = [];
  for (const s of [-1, 1]) {
    const loop = [], tail = [];
    for (let i = 0; i <= 10; i++) { // out and round and back to the knot
      const a = i / 10 * Math.PI * 2, r = 0.5 - 0.5 * Math.cos(a);
      loop.push([s * 0.115 * r, 0.02 * r + 0.036 * Math.sin(a), -0.012 - 0.022 * r]);
    }
    parts.push(ribbon(loop, (t) => { const w = 0.012 + 0.014 * Math.sin(Math.PI * t); return [0, 0.5 * w, -w]; }));
    for (let i = 0; i <= 5; i++) { const t = i / 5; tail.push([s * (0.012 + 0.055 * t), -0.17 * t, -0.012 - 0.014 * Math.sin(5 * t + s)]); }
    parts.push(ribbon(tail, (t) => [0.012 + 0.009 * t, 0.006 * s * t, 0]));
  }
  const knot = new THREE.SphereGeometry(0.02, 7, 5); knot.deleteAttribute('uv'); knot.scale(1, 0.9, 0.8); knot.translate(0, 0, -0.022);
  return mergeGeometries([...parts, knot]);
}

export function buildGreens(scene) {
  const group = new THREE.Group(); group.name = 'greens';
  const m = new THREE.Matrix4(), s = new THREE.Vector3(), colour = new THREE.Color();
  // the porch lamps they hang beside: a little steady warmth of their own
  const material = (o) => {
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.72, side: THREE.DoubleSide, ...o });
    mat.onBeforeCompile = (p) => {
      p.fragmentShader = p.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * vec3(0.42, 0.28, 0.16);\n#include <opaque_fragment>');
    };
    return mat;
  };
  const add = (name, geo, mat, list, place) => {
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((o, i) => { place(o, i, mesh); mesh.setMatrixAt(i, m); });
    mesh.name = name; mesh.receiveShadow = true; mesh.computeBoundingSphere();
    group.add(mesh);
    return mesh;
  };
  // in a mixed order, so that drawing only the first part thins them evenly
  const mixed = sprigs.map((o, i) => [chance(i, 11), o]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const leaves = add('sprigs', sprigGeometry(), material({ color: 0xffffff }), mixed, (o, i, mesh) => {
    m.compose(v.set(...o.p), q.setFromUnitVectors(UP, o.dir), s.setScalar(o.size));
    if (o.snow) colour.setRGB(0.36, 0.42, 0.50); else colour.setHSL(0.36 + 0.05 * chance(i, 6), 0.42, 0.055 + 0.085 * chance(i, 7) ** 1.5);
    mesh.setColorAt(i, colour);
  });
  add('berries', new THREE.SphereGeometry(1, 6, 5), material({ color: 0xb01c18, roughness: 0.35 }), berries, ([x, y, z, r]) => m.makeScale(r, r, r).setPosition(x, y, z));
  add('bows', bowGeometry(), material({ color: 0xa81a1c, roughness: 0.6 }), bows, ([x, y, z, k, yaw], i) =>
    m.compose(v.set(x, y, z), q.setFromEuler(e.set(0, yaw, 0.12 * (chance(i, 9) - 0.5))), s.setScalar(k)));
  scene.add(group);
  return { group, setQuality(level) { leaves.count = Math.round(mixed.length * level.greens); } };
}
