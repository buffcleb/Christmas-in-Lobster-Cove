// wonders/wood.js — No. 10, the house with the blue-green door: behind the
// coats in the hall begins a winter wood by night, with a lamp, a frozen pond,
// deer that are not afraid, and northern lights over it all.
import * as THREE from 'three';
import { createStage } from './stage.js';
import { roomGround, round } from './ground.js';
import { stuff } from './stuff.js';
import { nightSky } from './sky.js';
import { luck } from './sparks.js';
import { bevelBox, bar } from '../bevel.js';
import { standingDeer } from './deer.js';

const TAU = 2 * Math.PI, POND = { x: 1.5, z: -7.5, r: 5.4 }, OUT = 15;
const bump = (x, z) => { const d = Math.hypot(x - POND.x, (z - POND.z) * 1.25) / POND.r, bank = Math.min(1, Math.max(0, (d - 1) / 0.9)), path = Math.min(1, Math.abs(x + 1.2 * Math.sin(z * 0.35)) / 2.4); return bank * (0.10 + 0.30 * Math.sin(0.42 * x + 1.3) * Math.sin(0.36 * z) + 0.12 * Math.sin(1.1 * x - 0.6 * z)) * (0.25 + 0.75 * path) + Math.max(0, Math.hypot(x, z) - OUT) * 0.10; };

export function build(renderer) {
  const s = createStage('wood', { sky: 0x0a1c30, near: 9, far: 40 }), { add, kit } = s, random = luck(1010), lights = [];
  nightSky(s, { aurora: 1.15, milky: 0.8, stars: 900, floor: 0.02, low: [0.018, 0.060, 0.10], high: [0.003, 0.008, 0.024], moon: [-0.75, 0.40, -0.5], moonSize: 2.6 });
  const snow = new THREE.PlaneGeometry(90, 90, 150, 150); snow.rotateX(-Math.PI / 2); const p = snow.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, bump(p.getX(i), p.getZ(i))); snow.computeVertexNormals(); add('snow', snow, 0xdfe8f4);
  // the pond, black ice that mirrors the sky
  const ice = s.put(new THREE.CircleGeometry(POND.r * 1.06, 64).scale(1, 0.84, 1), stuff('ice', { color: 0x16324a, vertexColors: false, roughness: 0.06, metalness: 0.55 }), POND.x, 0.035, POND.z); ice.rotation.x = -Math.PI / 2;
  // trees: near ones full of snow, far ones only shapes in the haze
  const trees = [], near = [[-5.2, 1.5, 6.5], [5.6, 2.5, 7.5], [-6.6, -5.2, 8.4], [9.2, -3.6, 7.8], [-3.6, -14.5, 9.6], [6.8, -14.2, 8.8], [-10.5, 3.2, 8.8], [10.6, 6.0, 8.2], [-4.4, 9.4, 7.0], [4.6, 9.8, 6.4], [-11.8, -9.5, 9.8], [12.6, -10.8, 9.4]];
  for (const [x, z, h] of near) { s.fir.tree(x, bump(x, z), z, h, h * 0.27, 1100, 0.62); trees.push({ x, z, r: h * 0.17 }); add('oak', new THREE.CylinderGeometry(0.1, 0.2, h * 0.5, 9), 0x2c2018, x, bump(x, z) + h * 0.25, z); }
  for (let i = 0; i < 46; i++) { const a = (i + 0.7 * random()) / 46 * TAU, r = OUT + 2.5 + 7 * random(), x = r * Math.sin(a), z = r * Math.cos(a), h = 7 + 5 * random(); s.fir.tree(x, bump(x, z), z, h, h * 0.25, 300, 0.6); }
  const cone = []; for (let i = 0; i < 170; i++) { const a = random() * TAU, r = OUT + 9 + 16 * Math.sqrt(random()), x = r * Math.sin(a), z = r * Math.cos(a), h = 6 + 7 * random(); cone.push([x, bump(x, z) - 0.4, z, h, a, 0xffffff]); }
  const tier = []; for (let i = 0; i < 9; i++) { const t = i / 9, g = new THREE.ConeGeometry(0.21 * (1 - t) + 0.02, 0.24, 11, 1, true), q = g.attributes.position; for (let j = 0; j < q.count; j++) { const low = q.getY(j) < 0; q.setXYZ(j, q.getX(j) * (low ? 1 + 0.2 * Math.sin(j * 2.4 + i) : 1), q.getY(j) + (low ? 0.025 * Math.sin(j * 1.7) : 0) + 0.13 + t * 0.84, q.getZ(j) * (low ? 1 + 0.2 * Math.sin(j * 2.4 + i) : 1)); } tier.push(g); }
  const far = tier.reduce((all, g) => { const f = g.toNonIndexed(), q = f.attributes.position; for (let j = 0; j < q.count; j++) { all.p.push(q.getX(j), q.getY(j), q.getZ(j)); const k = q.getY(j) - Math.floor((q.getY(j) - 0.01) / 0.0933) * 0.0933, w = random() * 0.35 + (j % 3 === 0 ? 0.5 : 0.05); all.c.push(0.010 + 0.15 * w, 0.024 + 0.17 * w, 0.028 + 0.22 * w); } return all; }, { p: [], c: [] }), fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(far.p, 3)); fg.setAttribute('color', new THREE.Float32BufferAttribute(far.c, 3)); fg.computeVertexNormals(); s.many(fg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), cone).castShadow = false;
  // candles on one tree
  const [tx, tz, th] = near[1]; for (let i = 0; i < 150; i++) { const up = 1 - Math.sqrt(1 - i / 150 * 0.96), a = i * 2.39996, r = th * 0.275 * (1 - up) ** 0.92; lights.push([tx + r * Math.sin(a), bump(tx, tz) + th * (0.08 + 0.92 * up), tz + r * Math.cos(a), 0.26, 2.6, 1.6, 0.6]); } lights.push([tx, th + 0.45, tz, 1.8, 2.4, 1.9, 1.0]);
  // the lamp in the wood
  const lx = -2.4, lz = -1.2; kit.within(lx, bump(lx, lz), lz, 0.4, () => { add('iron', new THREE.LatheGeometry([[0.2, 0], [0.2, 0.1], [0.12, 0.2], [0.09, 0.6], [0.055, 0.75], [0.045, 2.5], [0.09, 2.56], [0.04, 2.62], [0.16, 2.78]].map(([r, y]) => new THREE.Vector2(r, y)), 16), 0x1c2624); add('iron', bevelBox(0.62, 0.03, 0.03, 0.005), 0x1c2624, 0, 2.38, 0); for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + TAU / 8; add('iron', bar([0.17 * Math.sin(a), 2.78, 0.17 * Math.cos(a)], [0.24 * Math.sin(a), 3.24, 0.24 * Math.cos(a)], 0.012, 5), 0x1c2624); } add('iron', new THREE.ConeGeometry(0.3, 0.24, 4), 0x1c2624, 0, 3.36, 0, 0, TAU / 8); add('snow', new THREE.ConeGeometry(0.27, 0.17, 4), 0xeef4fb, 0, 3.44, 0, 0, TAU / 8); });
  lights.push([lx, bump(lx, lz) + 3.0, lz, 1.1, 3.4, 2.0, 0.75], [lx, bump(lx, lz) + 3.0, lz, 4.5, 0.42, 0.26, 0.10]); const lampGlow = s.lamp(0xffb45e, 46, lx, bump(lx, lz) + 3.0, lz);
  // the wardrobe one came out of, with coats on both sides
  kit.within(0, bump(0, OUT - 1.4), OUT - 1.2, Math.PI, () => { for (const k of [-1, 1]) { add('oak', bevelBox(0.16, 3.0, 1.0, 0.03), 0x5a341c, k * 1.0, 1.5, 0); add('oak', bevelBox(0.95, 2.75, 0.07, 0.02), 0x6a4024, k * 1.42, 1.45, 0.72, 0, -k * 1.15); for (let i = 0; i < 4; i++) add('cloth', new THREE.CapsuleGeometry(0.13, 1.15, 4, 12).scale(1, 1, 1.4), [0x5a1c20, 0x3a3028, 0x24402e, 0x6a5030][i], k * (0.36 + 0.15 * i), 1.65, -0.12 + 0.05 * i, 0, 0, k * 0.05); } add('oak', bevelBox(2.4, 0.3, 1.15, 0.05), 0x5a341c, 0, 3.1, 0); add('oak', new THREE.CylinderGeometry(1.0, 1.0, 0.1, 32, 1, false, 0, Math.PI), 0x5a341c, 0, 3.2, 0.5, Math.PI / 2, Math.PI / 2, 0, 0); add('oak', bevelBox(2.1, 3.0, 0.08, 0.02), 0x3a2212, 0, 1.5, -0.45); add('snow', bevelBox(2.3, 0.16, 1.05, 0.07), 0xeef4fb, 0, 3.3, 0); });
  lights.push([0, 1.6, OUT - 1.15, 3, 0.5, 0.3, 0.12]); s.lamp(0xffa850, 7, 0, 2.2, OUT - 2.6, 8);
  const herd = [[-4.3, -3.6, 1.2, 1], [5.4, -2.6, -2.1, 0.9], [6.8, -3.4, -1.5, 0.72], [-2.2, -12.8, 0.4, 1.05]].map(([x, z, ry, k], i) => standingDeer(s, x, bump(x, z), z, ry, k, i));
  // fireflies of ice, falling snow, light of the moon
  const flakes = [], fly = []; for (let i = 0; i < 2600; i++) flakes.push([26 * (random() - 0.5), 12 * random(), 26 * (random() - 0.5), 0.028 + 0.02 * random(), 0.75, 0.85, 1.05]); for (let i = 0; i < 150; i++) { const a = random() * TAU, r = 3 + 11 * random(); fly.push([r * Math.sin(a), 0.5 + 3 * random(), r * Math.cos(a), 0.13, 0.7, 2.0, 1.7]); }
  s.sparks(flakes, { move: 'p.y = mod(p.y - 0.55 * t * (0.7 + 0.6 * k), 12.0); p.x += 0.5 * sin(0.5 * t + 60.0 * k); p.z += 0.4 * cos(0.4 * t + 90.0 * k);', blink: 0.2, hard: 0.5, air: true }); const flies = s.sparks(fly, { move: 'p += vec3(0.8 * sin(0.31 * t + 60.0 * k), 0.4 * sin(0.47 * t + 20.0 * k), 0.8 * cos(0.27 * t + 80.0 * k));', blink: 0.95, speed: 1.6, air: true });
  s.sparks(lights, { blink: 0.12, speed: 7 }); const north = s.sky(0x4a9a9a, 0x24405a, 0.75); s.beam(0xa8c4ff, 5200, [-30, 24, -16], [0, 0, -3], 0.5, 0.5);
  s.build({ snow: stuff('snow', { roughness: 0.85, glow: 'outgoingLight += vec3(0.6, 0.8, 1.0) * step(0.9972, n3(vec3(floor(vStuff * 55.0)) * 7.0)) * 0.9 * (0.5 + 0.5 * sin(uTime * 1.5 + 90.0 * h31(floor(vStuff * 55.0))));' }), oak: stuff('timber', { roughness: 0.7 }), iron: stuff('plain', { roughness: 0.4, metalness: 0.7 }), cloth: stuff('cloth', { roughness: 1 }), fur: stuff('cloth', { roughness: 0.95 }), horn: stuff('timber', { roughness: 0.7 }) });
  s.mirror(renderer, [POND.x, 1, POND.z], 0.8);
  return { ...s, snow: true, start: { x: 0, z: OUT - 3.6, yaw: 0 }, exit: { x: 0, z: OUT - 1.6, y: 0 }, ground: roomGround({ inside: round(OUT), floor: (x, z) => bump(x, z), blocks: [...trees, { x: lx, z: lz, r: 0.25 }, { x: 0, z: OUT - 0.7, w: 3.4, d: 1.2 }, ...herd.map((d) => ({ x: d.x, z: d.z, r: 0.75 }))] }),
    update(now) { for (const f of s.live) f(now); for (const d of herd) d.update(now); north.intensity = 0.6 + 0.4 * now.music.loud; flies.gain(0.6 + 1.2 * now.music.loud); lampGlow.intensity = 46 * (1 + 0.04 * Math.sin(9 * now.t) * Math.sin(5.3 * now.t)); } };
}
