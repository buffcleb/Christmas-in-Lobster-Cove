// wonders/toys.js — No. 4, the red house of the children: whoever steps in is
// as small as a tin soldier. Nutcrackers like towers, a doll's house one could
// live in, blocks, a rocking horse, and the train rolls overhead.
import * as THREE from 'three';
import { createStage } from './stage.js';
import { roomGround, box } from './ground.js';
import { stuff } from './stuff.js';
import { luck } from './sparks.js';
import { bevelBox, bar } from '../bevel.js';
import { train } from './train.js';
import { nutcracker, bear, horse } from './toyFolk.js';

const W = 15, D = 13, HIGH = 19, TAU = 2 * Math.PI, HUE = [0xb0202a, 0x1f5fa8, 0xe0a82c, 0x2c7a45, 0xe8e0cc, 0x7a3a8c];
const words = (text, hue) => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#ecdcb8'; g.fillRect(0, 0, 256, 256); g.strokeStyle = hue; g.lineWidth = 16; g.strokeRect(20, 20, 216, 216); g.fillStyle = hue; g.font = 'bold 176px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 140); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

export function build(renderer) {
  const s = createStage('toys', { sky: 0x05060c }), { add, kit } = s, random = luck(44), lights = [];
  // the nursery: boards two metres wide, a skirting board as high as a wall
  add('floor', new THREE.PlaneGeometry(2 * W, 2 * D), 0x8a5a30, 0, 0, 0, -Math.PI / 2);
  for (const [x, z, ry, w] of [[0, -D, 0, W], [0, D, Math.PI, W], [-W, 0, Math.PI / 2, D], [W, 0, -Math.PI / 2, D]]) kit.within(x, 0, z, ry, () => { add('paper', new THREE.PlaneGeometry(2 * w, HIGH), 0x32506e, 0, HIGH / 2, 0); add('white', bevelBox(2 * w, 2.6, 0.3, 0.1), 0xe6dcc6, 0, 1.3, 0.15); add('white', bevelBox(2 * w, 0.3, 0.5, 0.1), 0xf0e6d0, 0, 2.7, 0.2); for (let i = -w + 1; i < w; i += 2.2) for (let y = 4; y < HIGH; y += 2.4) add('gilt', new THREE.CircleGeometry(0.17, 5), 0xd8b050, i + (Math.round(y / 2.4) % 2) * 1.1, y, 0.02, 0, 0, 0.3); });
  add('white', new THREE.PlaneGeometry(2 * W, 2 * D), 0xc8bca4, 0, HIGH, 0, Math.PI / 2);
  add('rug', new THREE.CylinderGeometry(8.6, 8.6, 0.05, 72), 0x9c2430, 0, 0.02, 0); add('rug', new THREE.CylinderGeometry(7.6, 7.6, 0.06, 72), 0xe0cfa8, 0, 0.02, 0); add('rug', new THREE.CylinderGeometry(7.0, 7.0, 0.07, 72), 0x24523c, 0, 0.02, 0);
  // the way out: a mouse hole with a door in it
  kit.within(0, 0, D - 0.3, Math.PI, () => { add('white', new THREE.CylinderGeometry(1.35, 1.35, 0.14, 32, 1, false, 0, TAU), 0x8a5a30, 0, 1.3, 0.05, Math.PI / 2); add('white', bevelBox(2.7, 1.3, 0.14, 0.02), 0x8a5a30, 0, 0.65, 0.05); add('lacquer', new THREE.CylinderGeometry(1.1, 1.1, 0.1, 32), 0x8c2430, 0, 1.3, 0.12, Math.PI / 2); add('lacquer', bevelBox(2.2, 1.3, 0.1, 0.02), 0x8c2430, 0, 0.65, 0.12); add('gilt', new THREE.SphereGeometry(0.09, 14, 10), 0xe0b040, 0.7, 1.1, 0.24); });
  // a window as big as a church, with the moon in it
  kit.within(-W + 0.1, 0, -2, Math.PI / 2, () => { for (const k of [-1, 0, 1]) add('white', bevelBox(0.35, 10, 0.4, 0.06), 0xf0e6d0, k * 3.4, 9, 0.1); for (const y of [4, 9, 14]) add('white', bevelBox(7.2, 0.4, 0.5, 0.06), 0xf0e6d0, 0, y, 0.15); add('white', bevelBox(8, 0.3, 1.8, 0.08), 0xf0e6d0, 0, 3.8, 0.8); });
  s.put(new THREE.PlaneGeometry(6.8, 10), new THREE.ShaderMaterial({ vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 v; void main() { vec2 p = (v - vec2(0.62, 0.70)) * vec2(6.8, 10.0); float d = length(p), hill = 0.24 + 0.05 * sin(v.x * 7.0) + 0.02 * sin(v.x * 19.0); vec3 c = mix(vec3(0.05, 0.10, 0.26), vec3(0.01, 0.02, 0.08), v.y) + vec3(0.30, 0.32, 0.36) * exp(-0.8 * d); c = mix(vec3(1.7, 1.6, 1.3), c, smoothstep(0.95, 1.0, d)); c = mix(c, vec3(0.16, 0.22, 0.36), step(v.y, hill)); gl_FragColor = vec4(c, 1.0); }' }), -W + 0.12, 9, -2).rotation.y = Math.PI / 2;
  // nutcrackers on guard, left and right of the way to the tree
  const guards = [-1, 1].flatMap((k) => [0, 1, 2].map((i) => nutcracker(s, k * 4.6, 4.6 - i * 4.2, -k * 0.95 + (k > 0 ? 0 : 0), HUE[(i * 2 + (k > 0 ? 1 : 0)) % 4], 1)));
  // blocks in towers, letters on every side
  const block = (x, y, z, t, ry, w = 1.7) => { const i = t.charCodeAt(0), m = s.put(bevelBox(w, w, w, 0.07), new THREE.MeshStandardMaterial({ color: HUE[i % 6], roughness: 0.4 }), x, y + w / 2, z); m.rotation.y = ry; const map = words(t, `#${HUE[(i + 1) % 4].toString(16).padStart(6, '0')}`); for (let j = 0; j < 5; j++) { const f = s.put(new THREE.PlaneGeometry(w * 0.86, w * 0.86), new THREE.MeshStandardMaterial({ map, roughness: 0.45 }), 0, 0, 0, m); if (j < 4) { f.rotation.y = j * Math.PI / 2; f.position.set(Math.sin(f.rotation.y), 0, Math.cos(f.rotation.y)).multiplyScalar(w / 2 + 0.005); } else { f.rotation.x = -Math.PI / 2; f.position.y = w / 2 + 0.005; } f.castShadow = false; } };
  [['N', -11.6, 0, 6.5, 0.5], ['O', -9.7, 0, 7.6, 0.25], ['E', -10.7, 1.7, 7.0, 0.42], ['L', -9.0, 0, 9.6, 1.1], ['J', 11.5, 0, 5.4, -0.6], ['O', 10.4, 0, 7.4, -0.3], ['Y', 11.1, 1.7, 6.4, -0.5]].forEach(([t, x, y, z, ry]) => block(x, y, z, t, ry));
  bear(s, -9.4, -5.6, 0.75, 2.5); horse(s, 10.2, -1.2, -1.0, 2.3);
  // presents as big as houses, ribbons one could walk on
  for (const [x, z, w, h, ry, c] of [[-6.6, -9.8, 3.6, 3.0, 0.3, 1], [7.0, -9.6, 4.0, 3.8, -0.25, 0], [11.6, -8.8, 2.8, 2.2, 0.4, 2], [10.6, 10.0, 3.2, 2.6, 0.2, 3], [-12.4, -10.0, 3.0, 4.6, -0.1, 5]]) kit.within(x, 0, z, ry, () => { add('lacquer', bevelBox(w, h, w, 0.05), HUE[c], 0, h / 2, 0); add('lacquer', bevelBox(w + 0.12, 0.5, w + 0.12, 0.05), HUE[c], 0, h - 0.2, 0); const b = c === 2 ? 0xb0202a : 0xe8c050; for (const [p, q] of [[0.4, w + 0.16], [w + 0.16, 0.4]]) add('silk', bevelBox(p, h + 0.1, q, 0.03), b, 0, h / 2 + 0.03, 0); for (const k of [-1, 1]) add('silk', new THREE.TorusGeometry(0.55, 0.13, 8, 26).scale(1, 0.75, 1.7), b, k * 0.5, h + 0.42, 0, 0, 0.3, k * 0.5); add('silk', new THREE.SphereGeometry(0.22, 14, 10), b, 0, h + 0.28, 0); });
  // the foot of a tree so high that its top is lost, with baubles like moons
  s.fir.tree(0, 2.6, -8.2, 17, 6.2, 2600); add('oak', new THREE.CylinderGeometry(0.5, 0.75, 4.4, 18), 0x3a2414, 0, 2.0, -8.2); add('lacquer', new THREE.CylinderGeometry(1.7, 1.3, 1.6, 28), 0x8c2430, 0, 0.8, -8.2); add('gilt', new THREE.TorusGeometry(1.68, 0.09, 8, 40), 0xe0b040, 0, 1.55, -8.2, Math.PI / 2);
  const balls = []; for (let i = 0; i < 70; i++) { const up = 1 - Math.sqrt(1 - (i + 0.5) / 70 * 0.9), a = i * 2.39996, r = 6.2 * (1 - up) ** 0.92; balls.push([r * Math.sin(a), 3.0 + 16 * up, -8.2 + r * Math.cos(a), 0.34 + 0.22 * random(), a, HUE[i % 6]]); } s.many(new THREE.SphereGeometry(1, 32, 22), new THREE.MeshStandardMaterial({ metalness: 0.7, roughness: 0.12 }), balls);
  for (let i = 0; i < 420; i++) { const up = 1 - Math.sqrt(1 - i / 420 * 0.95), a = i * 2.39996 + 0.4, r = 6.35 * (1 - up) ** 0.92, c = [[2.4, 0.5, 0.3], [2.4, 1.5, 0.4], [0.5, 1.9, 0.7], [0.5, 0.9, 2.5]][i % 4]; lights.push([r * Math.sin(a), 3.4 + 16 * up, -8.2 + r * Math.cos(a), 0.5, ...c]); }
  // the railway on its trestle, right round the room
  const TR = 11.0, TY = 5.2; for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; kit.within(TR * Math.sin(a), 0, TR * Math.cos(a), a, () => { for (const k of [-1, 1]) add('oak', bar([k * 1.0, 0, 0], [k * 0.45, TY - 0.1, 0], 0.09, 8), HUE[i % 4]); for (const y of [1.7, 3.4]) add('oak', bevelBox(1.75 - y * 0.16, 0.14, 0.14, 0.02), 0xd8b880, 0, y, 0); }); } add('oak', new THREE.RingGeometry(TR - 0.75, TR + 0.75, 90).rotateX(-Math.PI / 2), 0xb08850, 0, TY - 0.04, 0); add('oak', new THREE.RingGeometry(TR - 0.75, TR + 0.75, 90).rotateX(Math.PI / 2), 0x7a5a34, 0, TY - 0.08, 0);
  const run = train(s, TR, TY, 3.6, 2.4), dust = []; for (let i = 0; i < 420; i++) dust.push([2 * W * (random() - 0.5), 12 * random(), 2 * D * (random() - 0.5), 0.05, 0.9, 0.75, 0.5]);
  s.sparks(dust, { move: 'p.y = mod(p.y - 0.10 * t * (0.5 + k), 12.0); p.x += 0.6 * sin(0.2 * t + 40.0 * k);', blink: 0.8, air: true }); const tree = s.sparks(lights, { blink: 0.4, speed: 2.4 });
  s.lamp(0xffb868, 90, 0, 9, 2.5); s.lamp(0xff9a50, 26, 6, 3.2, 8); s.lamp(0xff9a50, 26, -6, 3.2, 8); s.lamp(0xffc880, 60, 0, 5, -2.5); s.beam(0x9db8ff, 1500, [-14, 13, -1], [2, 0, 3], 0.55, 0.7); s.sky(0x6078b8, 0x5a3416, 0.4);
  s.build({ floor: stuff('timber', { roughness: 0.35 }), paper: stuff('plaster', { roughness: 0.9 }), white: stuff('plaster', { roughness: 0.5 }), gilt: stuff('plain', { roughness: 0.25, metalness: 0.9, side: THREE.DoubleSide }), rug: stuff('cloth', { roughness: 1 }), lacquer: stuff('plain', { roughness: 0.2 }), silk: stuff('plain', { roughness: 0.3, metalness: 0.3 }), oak: stuff('timber', { roughness: 0.45 }), plush: stuff('snow', { roughness: 1 }), brass: stuff('plain', { roughness: 0.2, metalness: 1 }) });
  s.mirror(renderer, [0, 4, 3], 0.9);
  return { ...s, start: { x: 0, z: D - 2.2, yaw: 0 }, exit: { x: 0, z: D - 0.8, y: 0 }, ground: roomGround({ inside: box(-W + 0.4, W - 0.4, -D + 0.4, D - 0.4), blocks: [...[-1, 1].flatMap((k) => [0, 1, 2].map((i) => ({ x: k * 4.6, z: 4.6 - i * 4.2, r: 0.95 }))), { x: 0, z: -8.2, r: 1.9 }, { x: -10.6, z: 7.6, w: 5, d: 5.4 }, { x: 11, z: 6.4, w: 3.4, d: 4.2 }, { x: -9.4, z: -5.6, r: 2.4 }, { x: 10.2, z: -1.2, r: 2.3 }, { x: -6.6, z: -9.8, r: 2.3 }, { x: 7, z: -9.6, r: 2.6 }, { x: 11.6, z: -8.8, r: 1.8 }, { x: 10.6, z: 10, r: 2.0 }, { x: -12.4, z: -10, r: 2.0 }] }),
    update(now) { for (const f of s.live) f(now); run(now); guards.forEach((g, i) => g(now, i)); tree.gain(0.6 + 1.1 * now.music.loud); } };
}
