// bevel.js — small solid helpers for the exterior trim (round 41):
// bevelBox cuts a box's 12 edges off, bar lays a cylinder between two
// points, put makes and parents a mesh. All sizes in metres.
import * as THREE from 'three';

// a box whose 12 edges are cut off: 6 faces + 12 edge quads + 8 corner
// triangles = 44 triangles, flat normals, non-indexed, uv all 0
export function bevelBox(w, h, d, b = .012) {
  b = Math.min(b, .3 * Math.min(w, h, d));
  const half = [w / 2, h / 2, d / 2];
  const P = (s, a) => half.map((half_i, i) => s[i] * (half_i - (i === a ? 0 : b)));
  const polys = [];
  for (let a = 0; a < 3; a++) for (const q of [1, -1]) { // 6 faces
    const face = [];
    for (const [o1, o2] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
      const t = [0, 0, 0]; t[a] = q; t[(a + 1) % 3] = o1; t[(a + 2) % 3] = o2;
      face.push(P(t, a));
    }
    polys.push(face);
  }
  for (let a = 0; a < 3; a++) { // 12 edges
    const u = (a + 1) % 3, v = (a + 2) % 3;
    for (const su of [1, -1]) for (const sv of [1, -1]) {
      const s = [0, 0, 0]; s[u] = su; s[v] = sv;
      const up = [...s]; up[a] = 1;
      const um = [...s]; um[a] = -1;
      polys.push([P(up, u), P(up, v), P(um, v), P(um, u)]);
    }
  }
  for (const sx of [1, -1]) for (const sy of [1, -1]) for (const sz of [1, -1]) {
    const s = [sx, sy, sz];
    polys.push([P(s, 0), P(s, 1), P(s, 2)]); // 8 corners
  }
  const pos = [], nor = [], uv = [];
  for (const poly of polys) {
    const n = new THREE.Vector3();
    // flat normal from the first triangle; face the outside
    const e1 = new THREE.Vector3(...poly[1]).sub(new THREE.Vector3(...poly[0]));
    const e2 = new THREE.Vector3(...poly[2]).sub(new THREE.Vector3(...poly[0]));
    n.crossVectors(e1, e2).normalize();
    let pts = poly;
    if (n.dot(new THREE.Vector3(...poly[0])) < 0) { n.negate(); pts = [...poly].reverse(); }
    for (let k = 1; k < pts.length - 1; k++) {
      for (const p of [pts[0], pts[k], pts[k + 1]]) {
        pos.push(p[0], p[1], p[2]); nor.push(n.x, n.y, n.z); uv.push(0, 0);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

// a cylinder from point p to point q
export function bar(p, q, r, sides = 8) {
  const a = new THREE.Vector3(...p), b = new THREE.Vector3(...q);
  const len = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(r, r, len, sides);
  const m = new THREE.Matrix4();
  const dir = b.clone().sub(a).normalize();
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  m.compose(a.clone().add(b).multiplyScalar(.5), quat, new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(m);
  return g;
}

export function put(parent, geo, mat, x = 0, y = 0, z = 0, shadow = true) {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  parent.add(mesh);
  return mesh;
}
