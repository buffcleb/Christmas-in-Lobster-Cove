// wonders/train.js — a toy steam train on a round track: engine, tender and
// four wagons with presents. size 1: 0.42 m high.
import * as THREE from 'three';
import { createKit } from '../harbor/kit.js';
import { stuff } from './stuff.js';
import { bevelBox, bar } from '../bevel.js';

export function train(s, r, y, size = 1, speed = 0.9) {
  const { add } = s, g = 0.13 * size, n = Math.round(r * 14 / size), TAU = 2 * Math.PI;
  for (const k of [-1, 1]) add('gilt', new THREE.TorusGeometry(r + k * g, 0.014 * size, 6, 160), 0xc9a050, 0, y + 0.045 * size, 0, Math.PI / 2);
  for (let i = 0; i < n; i++) { const a = i / n * TAU; add('oak', new THREE.BoxGeometry(0.40 * size, 0.03 * size, 0.07 * size), 0x5a3a20, r * Math.sin(a), y + 0.015 * size, r * Math.cos(a), 0, a + Math.PI / 2); }
  const mats = { paint: stuff('plain', { roughness: 0.25 }), brass: stuff('plain', { roughness: 0.2, metalness: 1 }), wood: stuff('timber', { roughness: 0.5 }) }, cars = [];
  for (let c = 0; c < 6; c++) {
    const kit = createKit(), one = new THREE.Group(), wheels = (list, w) => { for (const z of list) for (const k of [-1, 1]) { kit.add('paint', new THREE.CylinderGeometry(w, w, 0.03, 18), 0x8c1420, k * 0.135, 0.06 + w, z, 0, 0, Math.PI / 2); kit.add('brass', new THREE.TorusGeometry(w, 0.009, 6, 20), 0xd8a640, k * 0.152, 0.06 + w, z, 0, Math.PI / 2); } };
    if (c === 0) { // the engine runs towards +z
      kit.add('paint', new THREE.CylinderGeometry(0.105, 0.105, 0.5, 22), 0x174a34, 0, 0.27, 0.1, Math.PI / 2); for (const z of [-0.05, 0.12, 0.3]) kit.add('brass', new THREE.TorusGeometry(0.107, 0.008, 6, 24), 0xd8a640, 0, 0.27, z);
      kit.add('paint', new THREE.CylinderGeometry(0.11, 0.11, 0.05, 22), 0x1a1a1c, 0, 0.27, 0.36, Math.PI / 2); kit.add('paint', new THREE.CylinderGeometry(0.055, 0.03, 0.15, 14), 0x1a1a1c, 0, 0.43, 0.28); kit.add('brass', new THREE.SphereGeometry(0.045, 14, 10), 0xd8a640, 0, 0.38, 0.08);
      kit.add('paint', bevelBox(0.26, 0.26, 0.2, 0.01), 0x8c1420, 0, 0.33, -0.22); kit.add('paint', bevelBox(0.31, 0.025, 0.28, 0.008), 0x1a1a1c, 0, 0.475, -0.22); kit.add('paint', bevelBox(0.22, 0.05, 0.68, 0.01), 0x8c1420, 0, 0.15, 0.02);
      kit.add('brass', new THREE.SphereGeometry(0.03, 12, 8), 0xffe0a0, 0, 0.36, 0.38); for (let i = -3; i <= 3; i++) kit.add('brass', bar([i * 0.03, 0.14, 0.38], [i * 0.045, 0.05, 0.47], 0.008, 5), 0xd8a640); wheels([-0.2, 0.0], 0.085); wheels([0.2, 0.31], 0.055);
    } else {
      const hue = [0, 0x174a34, 0xb0761c, 0x24468c, 0x8c1420, 0x5a2a62][c]; kit.add('paint', bevelBox(0.25, 0.05, 0.46, 0.01), 0x1a1a1c, 0, 0.14, 0); for (const k of [-1, 1]) { kit.add('wood', bevelBox(0.02, 0.13, 0.46, 0.005), hue, k * 0.125, 0.22, 0); kit.add('wood', bevelBox(0.25, 0.13, 0.02, 0.005), hue, 0, 0.22, k * 0.22); }
      for (let i = 0; i < 5; i++) { const w = 0.09 + 0.02 * (i % 3), x = (i % 2 - 0.5) * 0.11, z = -0.15 + i * 0.075; kit.add('paint', bevelBox(w, w, w, 0.006), [0xb31c28, 0xe8e0cc, 0x1d5a3a, 0xd9a030, 0x2a55a8][(i + c) % 5], x, 0.24 + w / 2 + 0.03 * (i & 1), z, 0, i); kit.add('brass', bevelBox(w + 0.004, w + 0.004, 0.014, 0.002), 0xf0d070, x, 0.24 + w / 2 + 0.03 * (i & 1), z, 0, i); } wheels([-0.14, 0.14], 0.05);
    }
    kit.build(one, mats, 'train'); one.scale.setScalar(size); s.scene.add(one); cars.push(one);
  }
  let a = 0;
  return (now) => { a += now.dt * speed * (0.75 + 0.5 * now.music.loud) / r; cars.forEach((c, i) => { const b = a - (i ? 0.56 + (i - 1) * 0.52 : 0) * size / r; c.position.set(r * Math.sin(b), y, r * Math.cos(b)); c.rotation.y = b + Math.PI / 2; }); };
}
