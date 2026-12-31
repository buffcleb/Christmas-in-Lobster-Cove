// wonders/stable.js — No. 17, the house with the roof like a barn: so this is
// where they live! Nine reindeer in their stalls, the sleigh ready to go, and
// at the open gate the sky.
import * as THREE from 'three';
import { createStage } from './stage.js';
import { roomGround, box } from './ground.js';
import { stuff } from './stuff.js';
import { nightSky } from './sky.js';
import { luck } from './sparks.js';
import { bevelBox, bar } from '../bevel.js';
import { standingDeer } from './deer.js';
import { sleighBody, sack } from '../santa/sleigh.js';

const W = 7.2, D = 12.5, WALL = 4.0, TOP = 9.6, TAU = 2 * Math.PI, OAK = 0x6e4626, DARK = 0x3c2514, GOLD = 0xd8a440;
const NAMES = ['Dasher', 'Dancer', 'Prancer', 'Vixen', 'Comet', 'Cupid', 'Donner', 'Blitzen'];
const board = (name) => { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#5a1418'; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#d8a848'; g.lineWidth = 7; g.strokeRect(12, 12, 488, 104); g.fillStyle = '#f0cc78'; g.font = 'italic bold 74px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, 256, 68); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

export function build(renderer) {
  const s = createStage('stable', { sky: 0x060a18 }), { add, kit } = s, random = luck(1823), lights = [], herd = [];
  nightSky(s, { milky: 1.2, stars: 900, floor: -0.05, aurora: 0.35, moon: [0.22, 0.36, -0.9], moonSize: 5, low: [0.035, 0.06, 0.14] });
  const field = new THREE.PlaneGeometry(120, 52, 60, 40).rotateX(-Math.PI / 2), fp = field.attributes.position; for (let i = 0; i < fp.count; i++) { const x = fp.getX(i), z = fp.getZ(i) - 26, far = Math.max(0, -z - 6); fp.setY(i, 0.012 * far * (1.6 + Math.sin(0.12 * x + 1) + 0.8 * Math.sin(0.31 * x + 0.1 * z)) * Math.min(6, far * 0.3)); } field.computeVertexNormals(); add('field', field, 0xccd8ee, 0, -0.03, -D - 26);
  for (let i = 0; i < 34; i++) { const x = (i % 2 ? 1 : -1) * (5 + 22 * random()), z = -D - 9 - 24 * random(), h = 4 + 4 * random(); s.fir.tree(x, 0.3, z, h, h * 0.27, 240, 0.75); }
  add('floor', new THREE.PlaneGeometry(2 * W, 2 * D), 0x5a4a38, 0, 0, 0, -Math.PI / 2);
  // walls of boards, a gambrel roof on great frames
  const roof = [[-W, WALL], [-5.3, 7.4], [0, TOP], [5.3, 7.4], [W, WALL]];
  for (const k of [-1, 1]) add('boards', new THREE.PlaneGeometry(2 * D, WALL), 0x6a3a22, k * W, WALL / 2, 0, 0, -k * Math.PI / 2);
  for (let i = 0; i < 4; i++) { const [x0, y0] = roof[i], [x1, y1] = roof[i + 1], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([x0, y0, D, x1, y1, D, x1, y1, -D, x0, y0, D, x1, y1, -D, x0, y0, -D], 3)); g.computeVertexNormals(); add('boards', g, 0x4e2f1a); }
  const gable = new THREE.Shape([[-W, 0], [W, 0], ...roof.slice().reverse()].map(([x, y]) => new THREE.Vector2(x, y))), gate = new THREE.Path([[-3.1, 0], [-3.1, 4.2], [0, 6.0], [3.1, 4.2], [3.1, 0]].map(([x, y]) => new THREE.Vector2(x, y))), front = gable.clone(); front.holes.push(gate); add('boards', new THREE.ShapeGeometry(gable), 0x6a3a22, 0, 0, D, 0, Math.PI); add('boards', new THREE.ExtrudeGeometry(front, { depth: 0.2, bevelEnabled: false }), 0x6a3a22, 0, 0, -D - 0.1);
  for (const k of [-1, 1]) { add('oak', bevelBox(0.3, 4.3, 0.4, 0.04), OAK, k * 3.2, 2.1, -D + 0.1); add('oak', bar([k * 3.2, 4.2, -D + 0.1], [0, 6.1, -D + 0.1], 0.18, 4), OAK); kit.within(k * 3.3, 0, -D - 0.3, -k * 1.0, () => { add('boards', bevelBox(0.14, 4.0, 0.1, 0.02), OAK, k * 3.0, 2.0, 0); add('boards', new THREE.BoxGeometry(3.0, 4.0, 0.08), 0x7c1f22, k * 1.5, 2.05, 0); add('oak', bar([k * 0.1, 0.2, 0.08], [k * 2.9, 3.9, 0.08], 0.08, 4), 0xe0d4bc); add('oak', bar([k * 0.1, 3.9, 0.08], [k * 2.9, 0.2, 0.08], 0.08, 4), 0xe0d4bc); }); }
  for (let z = -D + 0.3; z <= D; z += 4.06) { for (let i = 0; i < 4; i++) add('oak', bar([...roof[i], z], [...roof[i + 1], z], 0.17, 6), OAK); add('oak', bevelBox(2 * W, 0.28, 0.26, 0.03), OAK, 0, WALL + 0.9, z); for (const k of [-1, 1]) { add('oak', bevelBox(0.32, WALL + 0.9, 0.32, 0.04), OAK, k * 3.75, (WALL + 0.9) / 2, z); add('oak', bar([k * 3.75, 3.2, z], [k * 2.4, WALL + 0.8, z], 0.09, 6), OAK); } }
  // stalls: four a side, straw, a half door, a name, a lantern, a wreath
  const stall = 4.06; for (let i = 0; i < 8; i++) { const k = i < 4 ? -1 : 1, z = -D + 0.3 + stall * (0.5 + i % 4) + stall, name = NAMES[i], x = k * 3.75; add('straw', new THREE.BoxGeometry(3.4, 0.14, stall - 0.2), 0xb08c48, k * 5.45, 0.07, z);
    for (let y = 0.35; y < 1.7; y += 0.3) add('oak', bevelBox(3.3, 0.22, 0.09, 0.02), OAK, k * 5.45, y, z + stall / 2); for (const y of [0.35, 0.72, 1.05]) add('oak', bevelBox(0.09, 0.16, stall - 0.35, 0.02), OAK, x, y, z); add('oak', bar([x, 0.3, z - 1.75], [x, 1.1, z + 1.75], 0.05, 4), DARK);
    const sign = s.put(new THREE.PlaneGeometry(1.5, 0.375), new THREE.MeshStandardMaterial({ map: board(name), roughness: 0.5 }), k * 3.62, 2.95, z); sign.rotation.y = -k * Math.PI / 2; add('oak', bevelBox(0.07, 0.46, 1.6, 0.02), DARK, k * 3.67, 2.95, z); for (const q of [-0.6, 0.6]) add('iron', new THREE.CylinderGeometry(0.01, 0.01, 1.7, 5), 0x1a1a1a, k * 3.67, 4.0, z + q);
    for (let j = 0; j < 9; j++) { const a = j / 9 * TAU; s.fir.bunch(k * 3.6, 0.72 + 0.24 * Math.sin(a), z + 0.24 * Math.cos(a), 0.15, 5); } add('red', new THREE.SphereGeometry(0.07, 12, 8).scale(1, 0.8, 1.8), 0xb01c28, k * 3.52, 0.5, z);
    herd.push(standingDeer(s, k * 4.75, 0.12, z + 0.15 * Math.sin(i * 3), k > 0 ? Math.PI : 0, 1, i, { harness: i % 2 === 0 })); lights.push([k * 3.75, 2.45, z + stall / 2 - 0.1, 0.9, 3.0, 1.6, 0.5]); add('iron', new THREE.CylinderGeometry(0.08, 0.1, 0.24, 8), 0x3a3428, k * 3.55, 2.45, z + stall / 2); }
  // the sleigh with its sack, runners on a carpet of snow, and Rudolph in front of it
  kit.within(0, 0.08, 1.4, Math.PI / 2, () => { sleighBody(kit); sack(kit); });
  herd.push(standingDeer(s, -0.9, 0, -4.6, 1.0, 0.95, 9, { nose: true, harness: true }));
  // hay above, bales, bells on a beam, tools, the gift list
  for (let i = 0; i < 26; i++) { const k = i & 1 ? 1 : -1; add('straw', bevelBox(1.1, 0.5, 0.62, 0.07), [0xc09a50, 0xb08c44, 0xcaa65c][i % 3], k * (4.7 + 1.0 * (i % 3 === 0 ? 1 : 0)), WALL + 1.35 + 0.5 * (i % 5 > 2 ? 1 : 0), -9 + i * 0.75, 0, 0.12 * Math.sin(i * 5)); } for (const k of [-1, 1]) add('boards', new THREE.BoxGeometry(3.5, 0.1, 2 * D), 0x5a3820, k * 5.5, WALL + 1.06, 0);
  for (const [x, z, r] of [[2.4, 8.6, 0.2], [2.2, 9.4, -0.1], [-2.5, 9.0, 1.4]]) add('straw', bevelBox(1.1, 0.5, 0.62, 0.07), 0xc09a50, x, 0.25, z, 0, r); add('straw', bevelBox(1.1, 0.5, 0.62, 0.07), 0xb89248, 2.3, 0.75, 9.0, 0, 0.3);
  for (let i = -6; i <= 6; i++) { add('gold', new THREE.SphereGeometry(0.11, 16, 12), GOLD, i * 0.42, WALL + 0.55 + 0.012 * i * i, -D + 0.3 + 4.06 + 0.2); s.fir.bunch(i * 0.42, WALL + 0.72, -D + 4.55, 0.28, 8); }
  for (let j = 0; j < 7; j++) { const z = -D + 0.3 + j * 4.06; if (z > D) break; for (let i = 0; i <= 26; i++) { const t = i / 26, x = -3.6 + 7.2 * t; lights.push([x, WALL + 0.75 - 1.5 * t * (1 - t), z + 0.18, 0.2, 2.7, 1.5, 0.5]); } }
  kit.within(0, 0, D - 0.1, Math.PI, () => { add('oak', bevelBox(1.7, 2.7, 0.16, 0.03), OAK, 0, 1.35, 0); add('red', bevelBox(1.3, 2.35, 0.1, 0.03), 0x7c1f22, 0, 1.18, 0.08); add('gold', new THREE.SphereGeometry(0.05, 12, 8), GOLD, 0.5, 1.15, 0.18); });
  // snow blows in at the gate, gold dust under the roof
  const flakes = [], dust = []; for (let i = 0; i < 1100; i++) flakes.push([24 * (random() - 0.5), 10 * random(), -D - 14 * random() + 1.5, 0.04 + 0.03 * random(), 0.8, 0.9, 1.1]); for (let i = 0; i < 380; i++) dust.push([10 * (random() - 0.5), 7 * random(), 24 * (random() - 0.5), 0.05, 1.3, 0.9, 0.4]);
  s.sparks(flakes, { move: 'p.y = mod(p.y - 0.6 * t * (0.7 + 0.6 * k), 10.0); p.x += 0.5 * sin(0.5 * t + 60.0 * k);', blink: 0.1, hard: 0.5, air: true }); s.sparks(dust, { move: 'p.y = mod(p.y - 0.12 * t * (0.4 + k), 7.0); p.x += 0.5 * sin(0.21 * t + 60.0 * k);', blink: 0.9, air: true }); const lit = s.sparks(lights, { blink: 0.2, speed: 7 });
  s.lamp(0xffa850, 32, 0, 4.0, 5.4, 18); s.lamp(0xffa850, 30, 0, 4.0, -2.0, 18); s.lamp(0xffa850, 20, 0, 4.0, -8.6, 16); s.lamp(0xffb060, 14, 0, 7.6, 1.5, 14); s.beam(0xa8c0ff, 2600, [5, 15, -34], [0, 0, -9], 0.62, 0.7); s.sky(0x5a74b8, 0x5a3416, 0.6);
  s.build({ field: stuff('snow', { roughness: 0.95, envMapIntensity: 0 }), floor: stuff('stone', { roughness: 0.9 }), boards: stuff('wood', { roughness: 0.8, side: THREE.DoubleSide }), oak: stuff('timber', { roughness: 0.65 }), straw: stuff('cloth', { roughness: 1 }), snow: stuff('snow', { roughness: 0.9 }), iron: stuff('plain', { roughness: 0.5, metalness: 0.6 }), red: stuff('plain', { roughness: 0.35 }), gold: stuff('plain', { roughness: 0.22, metalness: 1 }), brass: stuff('plain', { roughness: 0.22, metalness: 1 }), paint: stuff('plain', { roughness: 0.2 }), cloth: stuff('cloth', { roughness: 0.9 }), fur: stuff('cloth', { roughness: 1 }), strap: stuff('plain', { roughness: 0.5 }), skin: stuff('plain', {}), lamp: stuff('plain', { emissive: 0xffb050 }) });
  s.mirror(renderer, [0, 2.5, 0], 0.8);
  return { ...s, start: { x: 0, z: D - 1.7, yaw: 0 }, exit: { x: 0, z: D - 0.6, y: 0 }, ground: roomGround({ inside: box(-3.6, 3.6, -D + 0.5, D - 0.2), blocks: [{ x: 0, z: 1.4, w: 1.5, d: 3.4 }, { x: -0.8, z: -4.7, r: 0.75 }, { x: 2.35, z: 9.0, w: 1.3, d: 1.6 }, { x: -2.5, z: 9.0, w: 0.8, d: 1.2 }] }),
    update(now) { for (const f of s.live) f(now); for (const d of herd) d.update(now); lit.gain(0.7 + 0.7 * now.music.loud); } };
}
