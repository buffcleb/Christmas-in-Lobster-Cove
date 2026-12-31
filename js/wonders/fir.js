// wonders/fir.js — evergreen for the rooms: one twig with real needles, drawn
// some thousand times, as whole trees, garlands and wreaths.
import * as THREE from 'three';
import { luck } from './sparks.js';

// a twig 1 long along +z, needles to both sides and up, paler at the tips
function twig() {
  const pos = [], col = [], tip = [0.115, 0.245, 0.105], old = [0.018, 0.070, 0.036], wood = [0.030, 0.034, 0.018];
  const tri = (a, b, c, ca, cb) => { pos.push(...a, ...b, ...c); col.push(...ca, ...ca, ...cb); };
  tri([-0.018, 0, 0], [0.018, 0, 0], [0, 0, 1], wood, wood); tri([0, -0.018, 0], [0, 0.018, 0], [0, 0, 1], wood, wood);
  for (let i = 0; i < 17; i++) {
    const z = 0.04 + i * 0.057, long = 0.27 * (1 - 0.45 * i / 17), k = i / 17, near = old.map((v, j) => v + (tip[j] - v) * k * 0.5), far = old.map((v, j) => v + (tip[j] - v) * (0.45 + 0.55 * k));
    for (const a of [0.12, Math.PI - 0.12, i & 1 ? 0.95 : Math.PI - 0.95]) tri([0, 0, z - 0.016], [0, 0, z + 0.016], [long * Math.cos(a), long * Math.sin(a), z + long * 0.75], near, far);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const n = []; for (let i = 0; i < pos.length; i += 3) n.push(0, 1, 0); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); // lit like one soft branch
  return g;
}

export function createFir() {
  const all = [], random = luck(77), o = new THREE.Object3D(); o.rotation.order = 'YXZ';
  const one = (x, y, z, yaw, pitch, size, tint = 1, white = 0) => { o.position.set(x, y, z); o.rotation.set(pitch, yaw, (random() - 0.5) * 0.9); o.scale.setScalar(size); o.updateMatrix(); all.push([o.matrix.clone(), tint, white]); };
  return {
    one,
    // a handful of twigs round one spot, for garlands and wreaths
    bunch(x, y, z, size, n = 6) { for (let i = 0; i < n; i++) one(x, y, z, random() * 6.28, (random() - 0.5) * 2.2, size * (0.7 + 0.5 * random()), 0.75 + 0.4 * random()); },
    // a tree: foot at y, height, radius, twigs, how much
    // of it carries snow. Branches hang in tiers, the inner ones are dark
    tree(x, y, z, high, wide, n = 900, white = 0) {
      const big = Math.max(1, (700 / n) ** 0.4); // few twigs: larger ones
      for (let i = 0; i < n; i++) {
        const t = (i + random()) / n, up = 1 - Math.sqrt(1 - t * 0.997), a = i * 2.39996 + random(), tier = 0.80 + 0.20 * Math.cos(up * high / Math.max(0.34, wide * 0.24) * 6.28);
        const r = wide * (1 - up) ** 0.92 * tier, deep = random() ** 2 * 0.55, size = (0.30 + 0.42 * (1 - up)) * Math.min(1.5, wide * 0.52) * big, d = Math.max(0, r * (1 - deep) - size * 0.55);
        one(x + d * Math.sin(a), y + high * (0.05 + 0.92 * up), z + d * Math.cos(a), a + (random() - 0.5) * 0.7, 0.05 + 0.30 * random() - 0.75 * up ** 3, size, 1.05 - 0.85 * deep - 0.25 * random(), random() < white * (1.15 - deep * 1.6) ? 1 : 0);
      }
      for (let i = 0; i < 6; i++) one(x, y + high * 0.885, z, i * 1.05, -1.15 - 0.3 * (i === 0), 0.13 * high ** 0.75, 1, white > 0 && i & 1 ? 1 : 0);
    },
    build(scene) {
      if (!all.length) return;
      const m = new THREE.InstancedMesh(twig(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }), all.length), c = new THREE.Color();
      all.forEach(([matrix, tint, white], i) => { m.setMatrixAt(i, matrix); m.setColorAt(i, white ? c.setRGB(7.5 * tint, 3.9 * tint, 8.6 * tint) : c.setScalar(tint)); });
      m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.name = 'fir'; scene.add(m);
    },
  };
}
