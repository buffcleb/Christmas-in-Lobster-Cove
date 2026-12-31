// snowPaths.js — trodden snow, and the snow caps on small things. The path
// strips lie just above the ground; the drifts' banks cover their edges.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { heroLampRig } from './lamps.js';
import { PATHS } from './snowDrifts.js';
import { snowNoise } from './snowShapes.js';

export function buildSnowPaths(scene) {
  const strips = PATHS.map(([x0, z0, x1, z1, hw], i) => {
    const L = Math.hypot(x1 - x0, z1 - z0);
    return new THREE.PlaneGeometry(2 * hw + 0.5, L + 0.5).rotateX(-Math.PI / 2)
      .rotateY(Math.atan2(x1 - x0, z1 - z0)).translate((x0 + x1) / 2, 0.01 + 0.0015 * i, (z0 + z1) / 2);
  });
  strips.push(new THREE.PlaneGeometry(62, 4.2).rotateX(-Math.PI / 2).translate(0, 0.008, -13.55)); // the quay
  const mat = new THREE.MeshStandardMaterial({ color: 0xc7d2e6, roughness: 0.75 });
  mat.name = 'packed';
  heroLampRig.apply(mat);
  const mesh = new THREE.Mesh(mergeGeometries(strips), mat);
  mesh.name = 'snowPaths';
  mesh.receiveShadow = true;
  scene.add(mesh);
}

// caps: x, y (top of the thing), z, radius along x, height, radius along z
const CAPS = [];
for (const [x, z] of [[-2.75, -7], [2.75, 0], [-2.75, 7], [2.75, 13], [-16, 5.95], [-17, 9.55], [-4, 9.55]])
  CAPS.push([x, 3.0, z, 0.19, 0.2, 0.19]);                                  // street lamps
for (let i = 0; i < 25; i++) CAPS.push([-29 + i / 24 * 58, 1.28, -18.1, 0.21, 0.17, 0.21]); // pilings
for (const [a, b, n] of [[-16.1, -14.3, 3], [-21.9, -17.9, 6]])
  for (let i = 0; i < n; i++) CAPS.push([a + (b - a) * i / (n - 1), 0.93, 4.55, 0.085, 0.12, 0.085]); // fence posts
for (const [x, z] of [[-24.5, -9.7], [-24.45, -9], [-19.4, -9.6]]) CAPS.push([x, 0.78, z, 0.25, 0.13, 0.25]); // barrels
for (const [x, z] of [[-21.55, -22.5], [-21.55, -31.5], [-15.95, -27]]) CAPS.push([x, 3.35, z, 0.16, 0.13, 0.16]); // wharf lamps

export function buildSnowCaps(scene) {
  const g = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.62);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { // lumpy, drooping over the edge
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.86 + 0.28 * snowNoise(1.7 * x + 4, 1.7 * z + y);
    p.setXYZ(i, x * k, y < 0 ? y * 0.5 : y * k, z * k);
  }
  g.computeVertexNormals();
  const mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0xe9f0fb, roughness: 0.6 }), CAPS.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  CAPS.forEach(([x, y, z, rx, h, rz], i) => {
    const n = 0.75 + 0.5 * snowNoise(5.3 * i, 2.1);
    m.compose(new THREE.Vector3(x + 0.02, y, z - 0.015), q.setFromAxisAngle(up, 2.4 * i), new THREE.Vector3(rx, h * n, rz));
    mesh.setMatrixAt(i, m);
  });
  mesh.name = 'snowCaps';
  mesh.receiveShadow = true;
  scene.add(mesh);
}
