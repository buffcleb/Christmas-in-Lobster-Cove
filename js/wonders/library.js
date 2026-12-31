// wonders/library.js — No. 3, the house with the white columns: a round
// library without a roof. The shelves reach up into the stars, candles float,
// books fly from shelf to shelf, and the planets turn in the middle.
import * as THREE from 'three';
import { createStage } from './stage.js';
import { roomGround, round } from './ground.js';
import { stuff } from './stuff.js';
import { nightSky } from './sky.js';
import { luck } from './sparks.js';
import { bevelBox } from '../bevel.js';

const R = 8.6, SIDES = 14, FLOORS = 6, TALL = 3.3, TAU = 2 * Math.PI, OAK = 0x5c3518, GILT = 0xd8a440;
export function build(renderer) {
  const s = createStage('library', { sky: 0x03050f }), { add, kit } = s, random = luck(303), books = [], flames = [], HUE = [0x6a1c20, 0x1c3a5a, 0x24482e, 0x7a5a24, 0x3c2446, 0x8a3a1c, 0x2a2a30, 0xa08850];
  nightSky(s, { milky: 1.7, stars: 1300, floor: 0.1, moon: null, low: [0.03, 0.04, 0.12] });
  add('floor', new THREE.CircleGeometry(R + 1, 64), 0x6e4522, 0, 0, 0, -Math.PI / 2); add('rug', new THREE.CylinderGeometry(4.3, 4.3, 0.03, 64), 0x16264e, 0, 0.015, 0); for (const [r, c] of [[4.15, 0.05], [3.5, 0.02], [2.4, 0.03]]) add('gilt', new THREE.TorusGeometry(r, c * 0.4, 5, 100), GILT, 0, 0.032, 0, Math.PI / 2);
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; add('gilt', new THREE.CircleGeometry(i % 2 ? 0.035 : 0.08, i % 2 ? 8 : 4), GILT, 3.82 * Math.sin(a), 0.034, 3.82 * Math.cos(a), -Math.PI / 2, 0, a); }
  // storey over storey of shelves, each with a walk and a rail
  const wide = 2 * R * Math.tan(Math.PI / SIDES);
  for (let f = 0; f < FLOORS; f++) for (let i = 0; i < SIDES; i++) {
    const a = i / SIDES * TAU, y = f * TALL, door = i === 0 && f === 0;
    kit.within(R * Math.sin(a), y, R * Math.cos(a), a + Math.PI, () => {
      add('oak', new THREE.BoxGeometry(wide, TALL, 0.1), 0x2c180b, 0, TALL / 2, -0.42); for (const k of [-1, 1]) add('oak', bevelBox(0.17, TALL, 0.5, 0.02), OAK, k * (wide / 2 - 0.04), TALL / 2, -0.12); add('gilt', bevelBox(0.05, TALL - 0.6, 0.03, 0.01), GILT, wide / 2 - 0.04, TALL / 2, 0.14);
      if (door) { add('oak', bevelBox(2.3, 3.0, 0.2, 0.04), OAK, 0, 1.5, 0.02); for (const k of [-1, 1]) { add('oak', bevelBox(0.92, 2.6, 0.08, 0.03), 0x24482e, k * 0.48, 1.32, 0.14); add('gilt', new THREE.SphereGeometry(0.05, 12, 8), GILT, k * 0.1, 1.15, 0.22); } } else for (let h = 0; h < 7; h++) add('oak', bevelBox(wide - 0.2, 0.045, 0.42, 0.01), OAK, 0, 0.12 + h * 0.47, -0.16);
      add('oak', bevelBox(wide + 0.1, 0.12, f ? 1.15 : 0.6, 0.03), OAK, 0, 0.0, f ? 0.32 : -0.1);
      if (f) { add('gilt', new THREE.BoxGeometry(wide, 0.05, 0.05), GILT, 0, 0.95, 0.84); for (let k = -4; k <= 4; k++) add('gilt', new THREE.CylinderGeometry(0.012, 0.012, 0.9, 6), GILT, k * wide / 9, 0.5, 0.84); }
    });
    if (door) continue;
    for (let h = 0; h < 6 + (f < 2); h++) for (let x = -wide / 2 + 0.14; x < wide / 2 - 0.16;) { const w = 0.035 + 0.05 * random(), high = 0.24 + 0.15 * random(), d = R - 0.0, bx = x + w / 2; x += w + 0.004 + (random() < 0.05 ? 0.12 : 0); const lx = bx, lz = -0.14; books.push([d * Math.sin(a) + -lx * Math.cos(a) - lz * Math.sin(a), y + 0.145 + h * 0.47 + high / 2, d * Math.cos(a) + lx * Math.sin(a) - lz * Math.cos(a), [w, high, 0.27], a, HUE[Math.floor(random() * 8)]]); }
  }
  const book = new THREE.BoxGeometry(1, 1, 1), shelf = new THREE.InstancedMesh(book, stuff('plain', { roughness: 0.55 }), books.length), o = new THREE.Object3D(), c = new THREE.Color(); book.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(72).fill(1), 3));
  books.forEach(([x, y, z, [w, h, d], a, hue], i) => { o.position.set(x, y, z); o.rotation.set(0, a, 0); o.scale.set(w, h, d); o.updateMatrix(); shelf.setMatrixAt(i, o.matrix); shelf.setColorAt(i, c.set(hue).multiplyScalar(0.7 + 0.7 * random())); }); shelf.frustumCulled = false; s.scene.add(shelf);
  // the planets on their brass arms
  add('oak', new THREE.CylinderGeometry(0.62, 0.8, 0.5, 32), OAK, 0, 0.28, 0); add('gilt', new THREE.LatheGeometry([[0.5, 0], [0.42, 0.1], [0.12, 0.25], [0.08, 0.8], [0.14, 1.0], [0.05, 1.2], [0.05, 2.6]].map(([x, y]) => new THREE.Vector2(x, y)), 24), GILT, 0, 0.52, 0);
  const sun = s.put(new THREE.SphereGeometry(0.42, 40, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 2.1, 0.8), toneMapped: false }), 0, 3.4, 0), planets = [];
  for (const [r, size, hue, speed, tilt, ring] of [[0.85, 0.07, 0xa89888, 0.62, 0.1], [1.2, 0.11, 0xe0b878, 0.45, -0.08], [1.62, 0.13, 0x3a78c8, 0.35, 0.06], [2.02, 0.09, 0xc05a34, 0.28, -0.1], [2.65, 0.30, 0xd0a070, 0.17, 0.05], [3.35, 0.25, 0xe0cc98, 0.12, -0.05, true]]) {
    const g = new THREE.Group(); g.position.y = 3.4; g.rotation.set(tilt, 0, tilt * 0.7); s.scene.add(g); const turn = new THREE.Group(); g.add(turn), s.put(new THREE.TorusGeometry(r, 0.010, 6, 110), new THREE.MeshStandardMaterial({ color: GILT, metalness: 1, roughness: 0.25 }), 0, 0, 0, g).rotation.x = Math.PI / 2;
    const m = stuff('ice', { roughness: 0.6 }), ball = new THREE.SphereGeometry(size, 30, 20); ball.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(ball.attributes.position.count * 3).fill(1), 3)); m.color.set(hue); s.put(ball, m, r, 0, 0, turn); if (ring) { const q = s.put(new THREE.RingGeometry(size * 1.35, size * 2.1, 48), new THREE.MeshStandardMaterial({ color: 0xd8c090, side: THREE.DoubleSide, roughness: 0.6 }), r, 0, 0, turn); q.rotation.x = 1.25; } planets.push([turn, speed]);
  }
  // reading places, and a tall ladder
  for (const k of [-1, 1]) kit.within(k * 5.3, 0, -1.2, -k * 1.1, () => { add('leather', bevelBox(0.85, 0.42, 0.8, 0.08), 0x6a2418, 0, 0.3, 0); add('leather', bevelBox(0.85, 0.95, 0.24, 0.09), 0x6a2418, 0, 0.72, -0.4, -0.15); for (const q of [-1, 1]) add('leather', bevelBox(0.2, 0.62, 0.85, 0.07), 0x6a2418, q * 0.48, 0.42, 0); add('oak', new THREE.CylinderGeometry(0.3, 0.3, 0.04, 24), OAK, 1.0, 0.62, 0.2); add('oak', new THREE.CylinderGeometry(0.04, 0.12, 0.6, 12), OAK, 1.0, 0.3, 0.2); for (let j = 0; j < 4; j++) add('leather', bevelBox(0.3 - 0.02 * j, 0.055, 0.22, 0.01), HUE[j * 2], 1.0, 0.67 + j * 0.056, 0.2, 0, j * 0.4); });
  s.fir.tree(0, 0, -6.2, 4.6, 1.5, 1500); const tree = []; for (let i = 0; i < 260; i++) { const t = i / 260, a = i * 2.39996, r = 1.42 * (1 - t) + 0.05; tree.push([r * Math.sin(a), 0.3 + 4.15 * t, -6.2 + r * Math.cos(a), 0.17, 1.3, 1.5, 2.4]); } tree.push([0, 4.75, -6.2, 1.6, 2.2, 2.0, 1.6]);
  for (let i = 0; i < SIDES; i++) { const a = (i + 0.5) / SIDES * TAU; for (let f = 0; f < FLOORS; f++) flames.push([(R - 0.55) * Math.sin(a), 2.3 + f * TALL, (R - 0.55) * Math.cos(a), 0.42, 2.7, 1.45, 0.5]), add('gilt', new THREE.SphereGeometry(0.05, 10, 8), GILT, (R - 0.5) * Math.sin(a), 2.2 + f * TALL, (R - 0.5) * Math.cos(a)); }
  // floating candles
  const wax = [], light = []; for (let i = 0; i < 170; i++) { const a = i * 2.39996, r = 1.6 + 5.4 * Math.sqrt(random()), y = 4.6 + 13 * random(), l = 0.16 + 0.16 * random(); wax.push([r * Math.sin(a), y, r * Math.cos(a), l]); light.push([r * Math.sin(a), y + l + 0.05, r * Math.cos(a), 0.46, 2.8, 1.5, 0.5]); }
  const sway = 'p.y += 0.12 * sin(0.7 * t + 2.0 * (p.x + p.z));', wm = new THREE.MeshStandardMaterial({ color: 0xf4ead0, emissive: 0x8a5a24, emissiveIntensity: 0.7 }); wm.onBeforeCompile = (m) => { m.uniforms.uTime = stuff.time; m.vertexShader = m.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y += 0.12 * sin(0.7 * uTime + 2.0 * (instanceMatrix[3].x + instanceMatrix[3].z)) / instanceMatrix[1].y;'); };
  s.many(new THREE.CylinderGeometry(0.13, 0.15, 2, 10), wm, wax).castShadow = false; s.sparks(light, { move: sway, blink: 0.3, speed: 8 }); s.sparks(flames, { blink: 0.25, speed: 8 }); const lit = s.sparks(tree, { blink: 0.4, speed: 2 });
  // books that fly: two covers that beat like wings
  const half = new THREE.BoxGeometry(0.26, 0.02, 0.36); half.translate(0.13, 0, 0); const n = 26, wing = [-1, 1].map(() => { const m = s.many(half, new THREE.MeshStandardMaterial({ roughness: 0.6 }), Array.from({ length: n }, (_, i) => [0, 0, 0, 1, 0, HUE[i % 8]])); m.castShadow = false; return m; }), page = [-1, 1].map(() => s.many(half.clone().scale(0.9, 1.1, 0.92).translate(0, 0.02, 0), new THREE.MeshStandardMaterial({ color: 0xf0e4c8, roughness: 0.8 }), Array.from({ length: n }, () => [0, 0, 0]))), body = new THREE.Object3D(), flap = new THREE.Object3D(); body.add(flap);
  s.lamp(0xffc070, 34, 0, 3.4, 0); s.lamp(0xffb060, 26, 0, 9.5, 0); s.lamp(0xffa850, 22, 0, 15.5, 0); s.lamp(0x90a0ff, 8, 0, 2.6, -4.2); s.sky(0x6070c0, 0x40240c, 0.35);
  s.build({ floor: stuff('wood', { roughness: 0.3 }), rug: stuff('cloth', { roughness: 0.95 }), gilt: stuff('plain', { roughness: 0.25, metalness: 1 }), oak: stuff('timber', { roughness: 0.42 }), leather: stuff('dough', { roughness: 0.4 }) });
  s.mirror(renderer, [0, 2, 3], 0.9);
  return { ...s, start: { x: 0, z: R - 1.7, yaw: 0 }, exit: { x: 0, z: R - 0.7, y: 0 }, ground: roomGround({ inside: round(R - 0.35), blocks: [{ x: 0, z: 0, r: 0.8 }, { x: 0, z: -6.2, r: 1.2 }, { x: 5.2, z: -1.2, w: 1.7, d: 2.6 }, { x: -5.2, z: -1.2, w: 1.7, d: 2.6 }] }),
    update(now) {
      for (const f of s.live) f(now); planets.forEach(([g, v], i) => { g.rotation.y = now.t * v + i * 1.9; }); sun.scale.setScalar(1 + 0.10 * now.music.hit); lit.gain(0.5 + 1.4 * now.music.loud);
      for (let i = 0; i < n; i++) { const v = (i * 0.61803) % 1, dir = i & 1 ? 1 : -1, a = dir * now.t * (0.22 + 0.16 * v) + i * 2.4, r = 3 + 3.6 * v + 0.8 * Math.sin(0.4 * now.t + i); body.position.set(r * Math.sin(a), 3.2 + 13 * ((i * 0.7548) % 1) + 0.6 * Math.sin(0.6 * now.t + i), r * Math.cos(a)); body.rotation.set(-0.15, a + dir * Math.PI / 2, dir * 0.25, 'YXZ'); for (const k of [0, 1]) { flap.rotation.z = (k ? 1 : -1) * 0 + (k ? Math.PI : 0) + (k ? -1 : 1) * (0.35 + 0.65 * Math.sin(now.t * (6 + 3 * v) + i)); flap.scale.set(1, k ? -1 : 1, 1); body.updateMatrixWorld(true); wing[k].setMatrixAt(i, flap.matrixWorld); page[k].setMatrixAt(i, flap.matrixWorld); } }
      for (const m of [...wing, ...page]) m.instanceMatrix.needsUpdate = true;
    } };
}
