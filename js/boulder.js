// boulder.js — round 35 step 2: one seeded boulder shape for every rock in
// the village. An icosahedron (detail 3) welded to shared vertices, then cut
// by seven seeded half-space planes (r = min over the directions that face
// the vertex) so clusters read as chopped granite, and rippled by two
// low-frequency sines so no two faces are identical. computeVertexNormals
// gives smooth shading — the old flat-shaded dodecahedrons read as polyhedral
// toys; this reads as stone. The zero uv attribute exists so the geometry
// merges with the BoxGeometries around it (uniform attribute sets).
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export function boulderGeometry(seed) {
  let g = new THREE.IcosahedronGeometry(1, 3);
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  g = mergeVertices(g, 1e-4);

  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    let r = 1;
    // seven seeded cut directions (evenly spread in y, seeded azimuth):
    // a vertex facing one is pulled in to about 0.74..0.90 of its radius
    for (let k = 0; k <= 6; k++) {
      const a = seed * 2.4 + k * 2.399;
      const y = 1 - (2 * (k + 0.5)) / 7;
      const q = Math.sqrt(1 - y * y);
      const d = v.x * (Math.cos(a) * q) + v.y * y + v.z * (Math.sin(a) * q);
      if (d > 0.2) r = Math.min(r, (0.74 + 0.16 * Math.sin(5 * seed + 3.7 * k)) / d);
    }
    // the low-frequency ripple: breaks the cut planes' ruler-straight edges
    r *= 1 + 0.05 * Math.sin(7 * v.x + seed) * Math.sin(6 * v.y + 5 * v.z);
    pos.setXYZ(i, v.x * r, v.y * r, v.z * r);
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  // zero uvs: the material never samples a texture, but mergeGeometries
  // needs the attribute set to match the boxes it merges with
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
  return g;
}
