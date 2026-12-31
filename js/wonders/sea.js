// wonders/sea.js — No. 8, the pale house by the quay: behind its door one
// stands on the bottom of the sea, in a dome of glass. Whales pass, lanterns
// are jellyfish, and the Christmas tree is made of coral.
import * as THREE from 'three';
import { createStage } from './stage.js';
import { roomGround, round } from './ground.js';
import { stuff } from './stuff.js';
import { luck } from './sparks.js';
import { bevelBox } from '../bevel.js';
import { whale, shoal, jellies, lobster } from './seaLife.js';

const R = 7.6, TAU = 2 * Math.PI, FAR = 62;
// light that wanders over everything, as at the bottom of clear water
export const RIPPLE = `{ vec2 q = vStuff.xz * 0.55 + 0.12 * vStuff.y; float v = 0.0; for (int i = 0; i < 3; i++) { float f = float(i); q += 0.55 * vec2(sin(1.9 * q.y + 0.55 * uTime + f), cos(1.7 * q.x - 0.47 * uTime + 2.0 * f)); v += pow(1.0 - abs(sin(q.x + q.y)), 5.0); }
  outgoingLight += diffuseColor.rgb * vec3(0.20, 0.75, 0.95) * v * 0.30 * clamp(0.35 + 0.65 * vUp.y, 0.0, 1.0); }`;

export function build(renderer) {
  const s = createStage('sea', { sky: 0x06405f, near: 4, far: FAR }), { add, kit } = s, random = luck(808);
  // the water: bright above, where the day of the deep comes from
  const water = new THREE.Mesh(new THREE.SphereGeometry(58, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uTime: stuff.time }, vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vD; uniform float uTime; void main() { vec3 d = normalize(vD); float a = atan(d.x, d.z), up = smoothstep(0.05, 1.0, d.y), ray = pow(0.5 + 0.5 * sin(a * 9.0 + 0.15 * uTime + 2.0 * sin(a * 4.0 - 0.1 * uTime)), 3.0); gl_FragColor = vec4(mix(vec3(0.0018, 0.051, 0.114), vec3(0.03, 0.42, 0.55), up * up) + vec3(0.02, 0.14, 0.17) * ray * smoothstep(0.0, 0.5, d.y) * (1.0 - 0.6 * up), 1.0); }' })); water.renderOrder = -2; s.scene.add(water);
  // the sea floor: dunes, stones, weed
  const ground = new THREE.PlaneGeometry(110, 110, 110, 110); ground.rotateX(-Math.PI / 2); const p = ground.attributes.position;
  const dune = (x, z) => { const r = Math.hypot(x, z); return Math.max(0, Math.min(1, (r - R - 0.4) / 6)) * (0.9 * Math.sin(0.23 * x + 1) * Math.cos(0.19 * z) + 0.35 * Math.sin(0.7 * x + 0.5 * z)) + Math.max(0, r - 24) * 0.12 - 0.12; };
  for (let i = 0; i < p.count; i++) p.setY(i, dune(p.getX(i), p.getZ(i))); ground.computeVertexNormals(); add('sand', ground, 0xb49a6c);
  for (let i = 0; i < 90; i++) { const a = random() * TAU, r = R + 1.5 + 26 * random(), k = 0.3 + 1.5 * random() ** 2, g = new THREE.IcosahedronGeometry(k, 2), q = g.attributes.position; for (let j = 0; j < q.count; j++) { const f = 1 + 0.22 * Math.sin(5 * q.getX(j) / k + i) * Math.cos(4 * q.getZ(j) / k); q.setXYZ(j, q.getX(j) * f, q.getY(j) * f * 0.7, q.getZ(j) * f); } g.computeVertexNormals(); add('sand', g, [0x4a5a5c, 0x3a4c58, 0x6a5a58][i % 3], r * Math.sin(a), dune(r * Math.sin(a), r * Math.cos(a)), r * Math.cos(a), 0, a); }
  // kelp that sways: one blade, many times
  const blade = new THREE.PlaneGeometry(0.055, 1, 2, 30); blade.translate(0, 0.5, 0); const bp = blade.attributes.position, bc = []; for (let i = 0; i < bp.count; i++) { const y = bp.getY(i); bp.setX(i, bp.getX(i) * (1 - y ** 3) * (0.85 + 0.25 * Math.sin(y * 60))); bc.push(0.05 + 0.10 * y, 0.16 + 0.22 * y, 0.05 + 0.05 * y); } blade.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3));
  const weed = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.6 }); weed.onBeforeCompile = (m) => { m.uniforms.uTime = stuff.time; m.vertexShader = m.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat wk = instanceMatrix[3].x + instanceMatrix[3].z, wy = position.y; transformed.xz += wy * wy * vec2(0.16 * sin(0.8 * uTime + wk + 3.0 * wy), 0.10 * cos(0.63 * uTime + wk + 2.4 * wy)) ;'); };
  const blades = []; for (let i = 0; i < 46; i++) { const a = random() * TAU, r = R + 2 + 15 * random(); if (Math.abs(Math.sin(a)) < 0.25 && Math.cos(a) < 0) continue; for (let j = 0; j < 16; j++) { const x = r * Math.sin(a) + 1.2 * (random() - 0.5), z = r * Math.cos(a) + 1.2 * (random() - 0.5); blades.push([x, dune(x, z) - 0.1, z, 3 + 5.5 * random(), random() * 6]); } }
  s.many(blade, weed, blades).castShadow = false;
  // coral gardens: branches, fans and brains
  const HUE = [0xe0486a, 0xf08a3c, 0xc05ad0, 0xf0c04a, 0x38b8a8, 0xf07a90];
  const branch = (x, y, z, dx, dy, dz, long, r, c, n) => { const e = [x + dx * long, y + dy * long, z + dz * long], g = new THREE.CylinderGeometry(r * 0.72, r, long, 7), up = new THREE.Vector3(dx, dy, dz); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up)); add('coral', g, c, x + dx * long / 2, y + dy * long / 2, z + dz * long / 2); if (!n) { add('coral', new THREE.SphereGeometry(r * 1.05, 7, 5), 0xfff0dc, ...e); return; } for (let i = 0; i < 2 + (random() < 0.45); i++) { const v = new THREE.Vector3(dx + 1.1 * (random() - 0.5), dy + 0.35 * random(), dz + 1.1 * (random() - 0.5)).normalize(); branch(...e, v.x, v.y, v.z, long * 0.76, r * 0.72, c, n - 1); } };
  for (let i = 0; i < 22; i++) { const a = i / 22 * TAU + 0.2 * random(), r = R + 1.0 + 3.2 * random(), x = r * Math.sin(a), z = r * Math.cos(a), y = dune(x, z), c = HUE[i % 6]; if (i % 3 < 2) { for (let j = 0; j < 3; j++) branch(x, y - 0.1, z, 0.5 * (random() - 0.5), 0.9, 0.5 * (random() - 0.5), 0.55, 0.09, c, 3); } else { const g = new THREE.SphereGeometry(0.42 + 0.3 * random(), 56, 36), q = g.attributes.position; for (let j = 0; j < q.count; j++) { const [u, v, w] = [q.getX(j), q.getY(j), q.getZ(j)], f = 1 + 0.07 * Math.sin(17 * u + 3 * Math.sin(9 * w)) * Math.sin(15 * w + 3 * Math.sin(8 * v)); q.setXYZ(j, u * f, v * f * 0.8, w * f); } g.computeVertexNormals(); add('coral', g, c, x, y, z); } }
  // the dome: ribs of old brass, and the floor with a star of shells
  for (let i = 0; i < 12; i++) add('brass', new THREE.TorusGeometry(R, 0.075, 8, 48, Math.PI / 2), 0x8fae8c, 0, 0, 0, 0, i / 12 * TAU); for (const e of [0.42, 0.86]) add('brass', new THREE.TorusGeometry(R * Math.cos(e), 0.06, 8, 80), 0x8fae8c, 0, R * Math.sin(e), 0, Math.PI / 2);
  add('brass', new THREE.TorusGeometry(R, 0.2, 10, 90), 0x8fae8c, 0, 0.05, 0, Math.PI / 2); add('floor', new THREE.CylinderGeometry(R, R, 0.1, 64), 0x2c565e, 0, -0.05, 0);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, g = new THREE.BufferGeometry(), at = (r, t) => [r * Math.sin(t), 0.008, r * Math.cos(t)]; g.setAttribute('position', new THREE.Float32BufferAttribute([...at(2.3, a - 0.35), ...at(2.3, a + 0.35), ...at(5.2, a)], 3)); g.computeVertexNormals(); add('floor', g, i & 1 ? 0x7c7058 : 0x123848); }
  const glass = s.put(new THREE.SphereGeometry(R - 0.05, 48, 24, 0, TAU, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0xbfeaf5, transparent: true, opacity: 0.10, roughness: 0.03, side: THREE.BackSide, depthWrite: false, fog: false })); glass.renderOrder = 3;
  kit.within(0, 0, R - 0.25, Math.PI, () => { add('brass', bevelBox(1.9, 2.8, 0.3, 0.06), 0x8fae8c, 0, 1.4, 0); add('oak', bevelBox(1.4, 2.4, 0.1, 0.04), 0x7a3b20, 0, 1.2, 0.17); add('brass', new THREE.TorusGeometry(0.3, 0.05, 8, 28), 0xd8b050, 0, 1.6, 0.24); for (let i = 0; i < 3; i++) add('brass', new THREE.CylinderGeometry(0.022, 0.022, 0.6, 8), 0xd8b050, 0, 1.6, 0.24, 0, 0, i * Math.PI / 3); });
  // the tree: coral in seven tiers, pearls and starfish on it
  const pearls = [], glow = []; add('coral', new THREE.CylinderGeometry(0.10, 0.24, 5.0, 12), 0xf6d8cc, 0, 2.5, 0);
  for (let t = 0; t < 8; t++) { const y = 0.85 + t * 0.55, r = 1.75 * (1 - t / 8.6), n = 12 - t; for (let i = 0; i < n; i++) { const a = i / n * TAU + t * 0.4; branch(0.1 * Math.sin(a), y, 0.1 * Math.cos(a), 0.94 * Math.sin(a), 0.30, 0.94 * Math.cos(a), r * 0.42, 0.062, [0xe8506c, 0xf07a68, 0xf49a7c][t % 3], 2); pearls.push([0.98 * r * Math.sin(a + 0.2), y + 0.12 * r, 0.98 * r * Math.cos(a + 0.2), 0.075, 0, [0xfff4e4, 0xd8ecff, 0xffe0ea][i % 3]]); glow.push([r * Math.sin(a), y + 0.42 * r + 0.1, r * Math.cos(a), 0.3, ...[[0.4, 1.9, 2.1], [2.2, 1.5, 0.6], [1.9, 0.6, 1.5]][(i + t) % 3]]); } }
  s.many(new THREE.SphereGeometry(1, 18, 12), new THREE.MeshStandardMaterial({ roughness: 0.12, metalness: 0.35 }), pearls);
  const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, r = i & 1 ? 0.17 : 0.44; star[i ? 'lineTo' : 'moveTo'](r * Math.sin(a), r * Math.cos(a)); } add('coral', new THREE.ExtrudeGeometry(star, { depth: 0.06, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.05, bevelSegments: 3 }), 0xffa93c, 0, 5.35, -0.03); glow.push([0, 5.35, 0, 3.2, 1.0, 0.6, 0.2]);
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.6; kit.within(3.6 * Math.sin(a), 0, 3.6 * Math.cos(a), a + 2.2, () => lobster(kit, i)); }
  const life = [whale(s, 15, 10.5, 0.085, 0.4), whale(s, 21, 14, -0.06, 2.6, 0.7), whale(s, 17.5, 9.2, 0.085, 0.03, 0.42), shoal(s, 260, 10.5, 3.6, 0.22, [0xf0a030, 0xe8e0d0]), shoal(s, 340, 14, 6.2, -0.17, [0x7ac8e8, 0xc8e4f0]), shoal(s, 130, 9.4, 7.0, 0.28, [0xe04858, 0xf0c050]), jellies(s, 26, R, random)];
  // bubbles and drifting grains, rays from above, lights
  const grains = []; for (let i = 0; i < 900; i++) { const a = random() * TAU, r = R + 14 * Math.sqrt(random()); grains.push([r * Math.sin(a), 14 * random(), r * Math.cos(a), i % 4 ? 0.035 : 0.11, 0.35, 0.75, 0.9]); }
  s.sparks(grains, { move: 'p.y = mod(p.y + t * (aKind.x > 0.08 ? 0.9 : -0.04), 14.0); p.x += 0.2 * sin(0.6 * t + 40.0 * k);', blink: 0.4, air: true }); const tree = s.sparks(glow, { blink: 0.35, speed: 2.2 });
  s.sky(0x58c4e8, 0x0a3040, 1.1); s.beam(0x9fe6ff, 900, [6, 26, -8], [0, 0, 0], 0.75, 1); s.lamp(0xffb080, 16, 0, 3.4, 2.6, 14); s.lamp(0x30e0d0, 40, -11, 4, -9, 26); s.lamp(0xe060d0, 34, 11, 3, -8, 24); s.lamp(0x4090ff, 40, 0, 5, 14, 26);
  s.build({ sand: stuff('snow', { roughness: 0.95, glow: RIPPLE }), coral: stuff('dough', { roughness: 0.55, glow: RIPPLE }), brass: stuff('plaster', { roughness: 0.35, metalness: 0.8 }), floor: stuff('marble', { roughness: 0.34, glow: RIPPLE, side: THREE.DoubleSide }), oak: stuff('timber', { roughness: 0.5 }), shell: stuff('dough', { roughness: 0.35, glow: RIPPLE }) });
  s.mirror(renderer, [0, 2.5, 3], 0.9);
  return { ...s, start: { x: 0, z: R - 1.7, yaw: 0 }, exit: { x: 0, z: R - 0.7, y: 0 }, ground: roomGround({ inside: round(R - 0.45), blocks: [{ x: 0, z: 0, r: 1.5 }, ...[0, 1, 2, 3, 4].map((i) => ({ x: 3.6 * Math.sin(i / 5 * TAU + 0.6), z: 3.6 * Math.cos(i / 5 * TAU + 0.6), r: 0.35 }))] }),
    update(now) { for (const f of s.live) f(now); for (const f of life) f(now); tree.gain(0.6 + 1.3 * now.music.loud); } };
}
