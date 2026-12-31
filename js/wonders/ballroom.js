// wonders/ballroom.js — No. 12, the gold house: a hall of marble and gold, and
// in it a tree as high as the church. Its lights play the song: every step of
// the scale has its own ring of them.
import * as THREE from 'three';
import { createStage } from './stage.js';
import { roomGround, round } from './ground.js';
import { stuff } from './stuff.js';
import { luck } from './sparks.js';
import { bevelBox } from '../bevel.js';
import { column } from './churchParts.js';
import { train } from './train.js';

const R = 12.5, HIGH = 9.4, TREE = 12.6, WIDE = 4.4, SIDES = 16, TAU = 2 * Math.PI, WHITE = 0xf0e6d2, GILT = 0xe0a63c;
const NOTES = [[1.0, 0.16, 0.10], [1.0, 0.45, 0.08], [1.0, 0.78, 0.18], [0.30, 0.95, 0.25], [0.12, 0.85, 0.80], [0.20, 0.42, 1.0], [0.66, 0.28, 1.0], [1.0, 0.95, 0.85]];

export function build(renderer) {
  const s = createStage('ballroom', { sky: 0x050308 }), { add, kit } = s, random = luck(1225), flames = [];
  // floor: a star of three marbles under the tree, rings of brass
  add('floor', new THREE.CircleGeometry(R + 0.5, 64), 0x9c8e78, 0, 0, 0, -Math.PI / 2);
  for (let i = 0; i < 32; i++) { const a = i / 32 * TAU, w = TAU / 64, r1 = i & 1 ? 8.4 : 10.4, p = (r, t) => [r * Math.sin(t), 0.006 + 0.002 * (i & 1), r * Math.cos(t)], q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([...p(5.2, a - w), ...p(5.2, a + w), ...p(r1, a)], 3)); q.computeVertexNormals(); add('floor', q, i & 1 ? 0x6a1f28 : 0x1f4438); }
  for (const r of [5.15, 10.6]) add('gilt', new THREE.TorusGeometry(r, 0.04, 6, 120), GILT, 0, 0.005, 0, Math.PI / 2);
  // round the wall: pillars, arches with mirrors of gold glass, a gallery above
  for (let i = 0; i < SIDES; i++) {
    const a = i / SIDES * TAU, b = a + TAU / SIDES / 2, wide = 2 * R * Math.tan(TAU / SIDES / 2) + 0.05;
    kit.within((R - 0.35) * Math.sin(a + TAU / SIDES / 2), 0, (R - 0.35) * Math.cos(a + TAU / SIDES / 2), a, () => column(kit, 4.6, WHITE, GILT));
    kit.within(R * Math.sin(a), 0, R * Math.cos(a), a + Math.PI, () => {
      add('white', new THREE.BoxGeometry(wide, HIGH, 0.2), 0xc9b48e, 0, HIGH / 2, -0.1);
      if (i === 0) { // the way out
        add('white', bevelBox(2.6, 3.7, 0.2, 0.04), WHITE, 0, 1.85, 0.06); for (const k of [-1, 1]) { add('oak', bevelBox(1.0, 3.1, 0.12, 0.03), 0x7c1f22, k * 0.52, 1.6, 0.18); add('gilt', bevelBox(0.7, 1.1, 0.03, 0.01), GILT, k * 0.52, 2.2, 0.25); add('oak', bevelBox(0.6, 1.0, 0.035, 0.01), 0x7c1f22, k * 0.52, 2.2, 0.26); add('gilt', new THREE.SphereGeometry(0.06, 14, 10), GILT, k * 0.12, 1.35, 0.3); }
      } else {
        const arch = new THREE.Shape(); arch.moveTo(-1.25, 0); arch.lineTo(1.25, 0); arch.lineTo(1.25, 2.7); arch.absarc(0, 2.7, 1.25, 0, Math.PI); arch.lineTo(-1.25, 0);
        add('mirror', new THREE.ShapeGeometry(arch, 20), 0xb08a58, 0, 0.5, 0.03); add('gilt', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arch.getPoints(20).map((p) => new THREE.Vector3(p.x, p.y, 0)), false, 'catmullrom', 0.05), 80, 0.07, 8), GILT, 0, 0.5, 0.05);
        for (const k of [-1, 1]) { add('gilt', new THREE.TorusGeometry(0.14, 0.018, 6, 16, Math.PI), GILT, k * 1.62, 2.5, 0.28, 0, 0, Math.PI); add('wax', new THREE.CylinderGeometry(0.03, 0.03, 0.24, 8), 0xf6eed8, k * 1.62, 2.62, 0.42); }
      }
      add('white', bevelBox(wide, 0.28, 1.5, 0.05), WHITE, 0, 4.85, 0.75); add('gilt', bevelBox(wide, 0.08, 0.1, 0.02), GILT, 0, 5.0, 1.5); add('gilt', bevelBox(wide, 0.09, 0.12, 0.03), GILT, 0, 5.95, 1.42);
      for (let k = -5; k <= 5; k++) add('white', new THREE.LatheGeometry([[0.03, 0], [0.07, 0.2], [0.03, 0.45], [0.06, 0.8], [0.03, 0.9]].map(([x, y]) => new THREE.Vector2(x, y)), 10), WHITE, k * wide / 11, 5.0, 1.42);
      add('gilt', bevelBox(wide, 0.3, 0.5, 0.06), GILT, 0, HIGH, 0.2);
    });
    for (const k of [-1, 1]) { const x = -k * 1.62, d = 0.42 - R; flames.push([-(x * Math.cos(a) + d * Math.sin(a)) , 2.86, -(-x * Math.sin(a) + d * Math.cos(a)), 0.5, 2.8, 1.5, 0.5]); }
    for (let j = 0; j < 14; j++) { const t = j / 14, c = a - TAU / SIDES / 2 + t * TAU / SIDES, r = R - 1.58, y = 5.85 - 1.2 * t * (1 - t) * 2; s.fir.bunch(r * Math.sin(c), y, r * Math.cos(c), 0.36, 8); if (j & 1) flames.push([(r - 0.12) * Math.sin(c), y, (r - 0.12) * Math.cos(c), 0.2, 2.2, 1.3, 0.5]); }
  }
  // the roof: a dome of ribs on deep blue, with an eye of light
  add('dome', new THREE.SphereGeometry(R + 0.3, 48, 16, 0, TAU, 0, Math.PI / 2).scale(1, 0.62, 1), 0x2348a8, 0, HIGH, 0);
  for (let i = 0; i < SIDES; i++) add('gilt', new THREE.TorusGeometry(R, 0.09, 6, 40, Math.PI / 2).scale(1, 0.62, 1), GILT, 0, HIGH, 0, 0, i / SIDES * TAU);
  // the tree
  s.fir.tree(0, 0.7, 0, TREE, WIDE, 5200); add('oak', new THREE.CylinderGeometry(0.2, 0.42, 2.4, 14), 0x3a2414, 0, 0.9, 0); add('red', new THREE.CylinderGeometry(3.0, 3.3, 0.12, 40), 0x8c1420, 0, 0.06, 0); add('gilt', new THREE.TorusGeometry(3.15, 0.06, 8, 60), GILT, 0, 0.1, 0, Math.PI / 2);
  const rings = NOTES.map(() => []), balls = [], HUES = [0xb3121c, 0xd99a1e, 0xe8e2d6, 0x14613a, 0x1d4fa0, 0xc9641a];
  const skin = (up) => WIDE * (1 - up) ** 0.92 * 0.97 + 0.08, high = (up) => 0.7 + TREE * (0.05 + 0.92 * up);
  for (let i = 0; i < 1500; i++) { const up = 1 - Math.sqrt(1 - (i / 1500) * 0.975), a = i * 2.39996, r = skin(up), ring = Math.min(7, Math.floor(up * 8.4)); rings[ring].push([r * Math.sin(a), high(up) + 0.03, r * Math.cos(a), 0.20, ...NOTES[ring].map((v, c) => 1.3 * v + 0.45 * [1, 0.72, 0.36][c])]); }
  for (let i = 0; i < 330; i++) { const up = 1 - Math.sqrt(1 - ((i + 0.5) / 330) * 0.93), a = i * 2.39996 + 0.5, r = skin(up) * 0.97; balls.push([r * Math.sin(a), high(up) - 0.14, r * Math.cos(a), (0.10 + 0.11 * random()) * (1.1 - 0.5 * up), a, HUES[Math.floor(random() * 6)]]); }
  s.many(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshStandardMaterial({ metalness: 0.75, roughness: 0.16 }), balls);
  const star = new THREE.Shape(); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, r = i & 1 ? 0.22 : i % 4 ? 0.5 : 0.85; star[i ? 'lineTo' : 'moveTo'](r * Math.sin(a), r * Math.cos(a)); }
  const top = s.put(new THREE.ExtrudeGeometry(star, { depth: 0.08, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.08, bevelSegments: 1 }), new THREE.MeshStandardMaterial({ color: GILT, metalness: 1, roughness: 0.2, emissive: 0xffb040, emissiveIntensity: 1.6 }), 0, TREE + 1.05, 0);
  flames.push([0, TREE + 1.05, 0, 5.5, 1.1, 0.72, 0.3]);
  // presents, and a train on its way round them
  const WRAP = [0x9c1a24, 0x1d5a3a, 0xe9dfca, 0x24468c, 0xcf9430, 0x6a2c6c];
  for (let i = 0; i < 34; i++) { const a = i * 2.39996, r = 1.5 + 1.35 * random(), w = 0.4 + 0.55 * random(), h = 0.3 + 0.5 * random(), c = i % 6; kit.within(r * Math.sin(a), 0.12, r * Math.cos(a), random() * 3, () => { add('paper', bevelBox(w, h, w * 0.8, 0.012), WRAP[c], 0, h / 2, 0); const b = [0xe8c050, 0xf2ead8, 0xb31c28][i % 3]; add('silk', bevelBox(w + 0.01, h + 0.01, 0.07, 0.004), b, 0, h / 2, 0); add('silk', bevelBox(0.07, h + 0.012, w * 0.8 + 0.01, 0.004), b, 0, h / 2, 0); for (const k of [-1, 1]) add('silk', new THREE.TorusGeometry(0.09, 0.028, 6, 14), b, k * 0.08, h + 0.07, 0, 0.4, k * 0.6); }); }
  const run = train(s, 4.15, 0.02, 1);
  for (let i = 0; i < 260; i++) { const a = random() * TAU, e = Math.asin(0.12 + 0.86 * random()), r = R * 0.985; flames.push([r * Math.cos(e) * Math.sin(a), HIGH + 0.62 * r * Math.sin(e), r * Math.cos(e) * Math.cos(a), 0.12 + 0.2 * random() ** 3, 1.7, 1.3, 0.6]); }
  // light: candles, stars on the dome, gold dust in the air
  const dust = []; for (let i = 0; i < 700; i++) { const a = random() * TAU, r = 4 + 8 * random(); dust.push([r * Math.sin(a), 13 * random(), r * Math.cos(a), 0.05 + 0.05 * random(), 1.5, 1.05, 0.45]); }
  s.sparks(dust, { move: 'p.y = mod(p.y - 0.22 * t * (0.5 + k), 13.0); p.x += 0.3 * sin(0.4 * t + 30.0 * k); p.z += 0.3 * cos(0.33 * t + 50.0 * k);', blink: 0.9, speed: 3, air: true });
  s.sparks(flames, { blink: 0.25, speed: 8 });
  const lights = rings.map((l) => s.sparks(l, { blink: 0.2, speed: 2 }));
  for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + 0.6; s.lamp(0xffb060, 14, 8.6 * Math.sin(a), 5.0, 8.6 * Math.cos(a)); }
  s.lamp(0xffd9a0, 30, 0, HIGH + 5.0, 0); s.beam(0xffe0b0, 210, [4, HIGH + 5, 9], [0, 3, 0], 0.62, 0.9); s.sky(0x6a7cc0, 0x6a4420, 0.16);
  s.build({ floor: stuff('marble', { roughness: 0.2, metalness: 0.1, envMapIntensity: 0.6, side: THREE.DoubleSide }), white: stuff('plaster', { roughness: 0.5 }), gilt: stuff('plain', { roughness: 0.22, metalness: 1 }), mirror: stuff('plain', { roughness: 0.22, metalness: 1, side: THREE.DoubleSide }), oak: stuff('timber', { roughness: 0.35 }), wax: stuff('plain', { emissive: 0x7a4818 }), dome: stuff('plaster', { roughness: 0.8, side: THREE.BackSide }), red: stuff('cloth', {}), paper: stuff('plain', { roughness: 0.32 }), silk: stuff('plain', { roughness: 0.28, metalness: 0.35 }) });
  s.mirror(renderer, [0, 3, 8], 1.1);
  return {
    ...s, start: { x: 0, z: R - 1.6, yaw: 0 }, exit: { x: 0, z: R - 0.6, y: 0 },
    ground: roomGround({ inside: round(R - 0.9), blocks: [{ x: 0, z: 0, r: 4.6 }] }),
    update(now) { for (const f of s.live) f(now); run(now); top.rotation.y = 0.5 * now.t; lights.forEach((l, i) => l.gain(0.7 + 0.35 * now.music.loud + 2.4 * now.music.notes[i])); },
  };
}
