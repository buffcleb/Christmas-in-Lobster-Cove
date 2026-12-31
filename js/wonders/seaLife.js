// wonders/seaLife.js — what swims and walks round the glass dome.
import * as THREE from 'three';
import { stuff } from './stuff.js';
import { bar } from '../bevel.js';
import { skin } from '../harbor/kit.js';

const TAU = 2 * Math.PI;
// a humpback that swims rounds: radius, height, radians a second, where it starts
export function whale(s, r, y, speed, start, size = 1) {
  const long = 11, rows = 40, round = 26, pos = [], col = [], idx = [], up = new THREE.Color(0x1d2c3a), low = new THREE.Color(0xb8c6cc), c = new THREE.Color();
  const wide = (t) => 1.45 * Math.sin(Math.min(1, t * 1.9 + 0.06) * Math.PI / 2) * (1 - Math.max(0, t - 0.32) / 0.68) ** 1.15 + 0.07; // t: 0 nose, 1 tail
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= round; j++) { const t = i / rows, a = j / round * TAU, w = wide(t), belly = Math.sin(a) < 0; pos.push(w * Math.cos(a), w * Math.sin(a) * (belly ? 0.92 : 0.78) + 0.25 * t * t, long * (0.42 - t)); const k = Math.max(0, Math.min(1, (-Math.sin(a) - 0.25) * 3)) * (1 - t * 1.25) , line = belly && t < 0.5 ? 0.72 + 0.28 * Math.cos(a * 34) : 1; c.copy(up).lerp(low, Math.max(0, k)).multiplyScalar(line); col.push(c.r, c.g, c.b); }
  for (let i = 0; i < rows; i++) for (let j = 0; j < round; j++) { const a = i * (round + 1) + j, b = a + round + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const add = (pts, tris) => { const n = pos.length / 3; for (const q of pts) { pos.push(...q); col.push(up.r * 1.2, up.g * 1.2, up.b * 1.2); } for (const q of tris) idx.push(...q.map((v) => v + n), ...q.map((v) => v + n).reverse()); };
  const z = long * -0.57; for (const k of [-1, 1]) { add([[0, 0.25, z + 0.5], [k * 0.9, 0.28, z + 0.15], [k * 1.9, 0.34, z - 0.75], [k * 1.0, 0.28, z - 0.55], [0, 0.26, z - 0.2]], [[0, 1, 4], [1, 3, 4], [1, 2, 3]]); add([[k * 1.2, -0.5, 2.5], [k * 1.15, -0.55, 1.6], [k * 2.7, -1.0, 0.9], [k * 3.9, -1.5, -0.5], [k * 2.6, -1.0, 0.0]], [[0, 1, 2], [1, 4, 2], [2, 4, 3]]); } add([[0, 0.72, -1.5], [0, 1.25, -2.5], [0, 0.62, -2.6]], [[0, 1, 2]]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide }); m.onBeforeCompile = (p) => { p.uniforms.uTime = stuff.time; p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat back = (4.6 - position.z) / 11.0; transformed.y += back * back * 0.95 * sin(1.1 * uTime - 2.6 * back) + step(1.25, abs(position.x)) * step(-2.0, position.z) * 0.32 * (abs(position.x) - 1.2) * sin(0.7 * uTime);'); };
  const w = s.put(g, m); w.castShadow = false; w.frustumCulled = false; w.scale.setScalar(size);
  return (now) => { const a = start + speed * now.t; w.position.set(r * Math.sin(a), y + 0.9 * Math.sin(0.2 * now.t + start), r * Math.cos(a)); w.rotation.set(0.06 * Math.sin(0.2 * now.t), a + (speed > 0 ? 1 : -1) * Math.PI / 2, (speed > 0 ? -1 : 1) * 0.16); };
}
// a school of fish on a wandering ring
export function shoal(s, n, r, y, speed, hues) {
  const rows = [[0.21, 0.004, 0.006], [0.17, 0.022, 0.042], [0.08, 0.042, 0.085], [-0.03, 0.036, 0.075], [-0.13, 0.014, 0.03], [-0.17, 0.007, 0.018], [-0.27, 0.002, 0.095]], fish = []; // z, half its width, half its height
  for (const [z, w, h] of rows) fish.push(Array.from({ length: 9 }, (_, j) => [w * Math.sin(j * Math.PI / 4), h * Math.cos(j * Math.PI / 4), z]));
  const g = skin(fish); const m = s.many(g, new THREE.MeshStandardMaterial({ roughness: 0.25, metalness: 0.35, side: THREE.DoubleSide }), Array.from({ length: n }, (_, i) => [0, 0, 0, 1, 0, hues[i % hues.length]])), o = new THREE.Object3D(); m.castShadow = false;
  return (now) => { for (let i = 0; i < n; i++) { const h = (i * 0.61803) % 1, v = (i * 0.75487) % 1, w = (i * 0.56984) % 1, a = speed * now.t * (1 + 0.04 * w) + 1.25 * (h - 0.5) + 0.12 * Math.sin(now.t * 0.7 + 9 * v), rr = r + 1.5 * (v - 0.5) + 0.5 * Math.sin(now.t * 0.5 + 6 * h); o.position.set(rr * Math.sin(a), y + 1.7 * (w - 0.5) + 0.5 * Math.sin(0.3 * now.t + 3 * h), rr * Math.cos(a)); o.rotation.y = a + Math.sign(speed) * Math.PI / 2 + 0.22 * Math.sin(9 * now.t + 40 * h); o.scale.setScalar(0.7 + 0.7 * v); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.instanceMatrix.needsUpdate = true; };
}
// jellyfish: lanterns that breathe with the song
export function jellies(s, n, near, random) {
  const bell = new THREE.SphereGeometry(0.5, 24, 12, 0, TAU, 0, Math.PI * 0.55), pos = [], HUE = [[0.25, 1.3, 1.6], [1.6, 0.5, 1.3], [1.7, 1.0, 0.35], [0.6, 0.6, 1.9]];
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; for (let j = 0; j < 14; j++) for (const [k, q] of [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]]) { const y = -(j + k) / 14 * 1.9, r = 0.34 + 0.05 * Math.sin(4 * y + i); pos.push(r * Math.sin(a + (q - 0.5) * 0.10), y, r * Math.cos(a + (q - 0.5) * 0.10)); } }
  const arms = new THREE.BufferGeometry(); arms.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); arms.computeVertexNormals();
  const mat = (edge) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: stuff.time, uLoud: { value: 0 } },
    vertexShader: 'varying vec3 vN, vC, vV; varying float vY; uniform float uTime; void main() { float k = instanceMatrix[3].x * 3.0 + instanceMatrix[3].z, b = sin(1.7 * uTime + k); vec3 p = position; float low = clamp(0.4 - p.y, 0.0, 1.0); p.xz *= 1.0 + 0.16 * b * low; p.y *= 1.0 - 0.08 * b; if (p.y < 0.0) p.xz += vec2(0.13 * sin(2.0 * p.y + 1.3 * uTime + k), 0.13 * cos(1.7 * p.y + uTime + k)) * -p.y; vec4 mv = modelViewMatrix * instanceMatrix * vec4(p, 1.0); vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vV = normalize(-mv.xyz); vC = instanceColor; vY = position.y; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `varying vec3 vN, vC, vV; varying float vY; uniform float uLoud; void main() { float e = 1.0 - abs(dot(normalize(vN), vV)); gl_FragColor = vec4(vC * (0.55 + 0.9 * uLoud) * ${edge ? '(0.16 + 0.95 * e * e)' : '0.34 * (1.0 + vY / 2.0)'}, 1.0); }` });
  const spots = Array.from({ length: n }, (_, i) => { const a = random() * TAU, r = near + 1.6 + 8 * random(); return [r * Math.sin(a), 2.2 + 7.5 * random(), r * Math.cos(a), 0.7 + 1.1 * random(), 0, 0xffffff]; }), one = [s.many(bell, mat(true), spots), s.many(arms, mat(false), spots)], o = new THREE.Object3D(), c = new THREE.Color();
  for (const m of one) { m.castShadow = m.receiveShadow = false; m.renderOrder = 2; spots.forEach((_, i) => m.setColorAt(i, c.setRGB(...HUE[i % 4]))); }
  return (now) => { spots.forEach(([x, y, z, k], i) => { o.position.set(x + 0.7 * Math.sin(0.13 * now.t + i), y + 0.8 * Math.sin(0.21 * now.t + 2 * i), z + 0.7 * Math.cos(0.11 * now.t + i)); o.scale.setScalar(k); o.updateMatrix(); for (const m of one) m.setMatrixAt(i, o.matrix); }); for (const m of one) { m.instanceMatrix.needsUpdate = true; m.material.uniforms.uLoud.value = now.music.loud; } };
}
// a lobster on the floor, with a Santa hat, claws up
export function lobster(kit, i) {
  const RED = [0xb0281c, 0xc23a20, 0x9c2418][i % 3], add = (g, c, ...at) => kit.add('shell', g, c, ...at), oval = (a, b, c) => new THREE.SphereGeometry(1, 16, 12).scale(a, b, c);
  add(oval(0.13, 0.115, 0.24), RED, 0, 0.17, 0.08); for (let k = 0; k < 6; k++) add(oval(0.115 - k * 0.010, 0.085 - k * 0.006, 0.07), RED, 0, 0.155 - 0.012 * k, -0.15 - k * 0.085); for (const a of [-0.7, -0.35, 0, 0.35, 0.7]) add(oval(0.05, 0.014, 0.11), RED, 0.15 * Math.sin(a), 0.09, -0.68 - 0.05 * Math.cos(a), 0, a);
  for (const k of [-1, 1]) {
    for (let j = 0; j < 4; j++) { add(bar([k * 0.1, 0.15, 0.14 - j * 0.08], [k * 0.27, 0.2, 0.18 - j * 0.12], 0.014, 6), RED); add(bar([k * 0.27, 0.2, 0.18 - j * 0.12], [k * 0.35, 0.01, 0.2 - j * 0.14], 0.010, 6), RED); }
    add(bar([k * 0.09, 0.18, 0.24], [k * 0.23, 0.26, 0.40], 0.03, 8), RED); add(bar([k * 0.23, 0.26, 0.40], [k * 0.21, 0.36, 0.50], 0.034, 8), RED); add(oval(0.075, 0.15, 0.05), RED, k * 0.21, 0.49, 0.53, 0.3, 0, k * 0.15); add(oval(0.032, 0.11, 0.03), RED, k * 0.13, 0.52, 0.56, 0.3, 0, k * -0.2);
    add(bar([k * 0.03, 0.22, 0.3], [k * 0.26, 0.62, 0.32], 0.006, 5), RED); add(new THREE.SphereGeometry(0.02, 10, 8), 0x050505, k * 0.055, 0.25, 0.3);
  }
  add(new THREE.ConeGeometry(0.075, 0.2, 14), 0xb8141c, 0, 0.37, 0.18, -0.25); add(new THREE.TorusGeometry(0.076, 0.024, 8, 18), 0xf4f0e6, 0, 0.28, 0.2, Math.PI / 2 - 0.25); add(new THREE.SphereGeometry(0.034, 10, 8), 0xf4f0e6, 0, 0.475, 0.153);
}
