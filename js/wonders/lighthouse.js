// wonders/lighthouse.js — inside the tower: a stone well with a stair winding
// up along its wall, and down the middle, on a hundred cords, the glass floats
// of all the boats that ever came home. The door at the top leads outside.
import * as THREE from 'three';
import { createStage } from './stage.js';
import { roomGround, round, winding } from './ground.js';
import { stuff, lamp } from './stuff.js';
import { luck } from './sparks.js';
import { bevelBox, bar } from '../bevel.js';

const R = 4.4, WELL = 2.5, UP = 4.2, TOP = 16.8, HIGH = 21, STEPS = 24, TURN = 2 * Math.PI;
const LAND = 2.75, DOOR = 2.0; // the landing: from the last step to this angle, and the door on it
const GLASS = [[0.10, 0.75, 0.55], [0.12, 0.45, 1.0], [1.0, 0.55, 0.12], [0.30, 0.95, 0.85], [1.0, 0.18, 0.12], [0.75, 0.9, 1.0]];
// a piece of a ring between two radii, two angles and two heights
function wedge(r0, r1, a0, a1, y0, y1) {
  const p = [[r0, a0], [r1, a0], [r1, a1], [r0, a1]], quad = (a, b, c, d) => [...a, ...b, ...c, ...a, ...c, ...d], lo = p.map(([r, a]) => at(r, a, y0)), hi = p.map(([r, a]) => at(r, a, y1)), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([quad(...hi), quad(lo[3], lo[2], lo[1], lo[0]), ...[0, 1, 2, 3].map((i) => quad(lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]))].flat(), 3));
  g.computeVertexNormals(); return g;
}
const at = (r, a, y) => [r * Math.sin(a), y, r * Math.cos(a)];

export function build(renderer) {
  const s = createStage('lighthouse', { sky: 0x02040a }), { add } = s, random = luck(1921);
  // the wall, the floor with its compass, the roof
  add('wall', new THREE.CylinderGeometry(R + 0.01, R + 0.01, HIGH, 72, 1, true), 0xb9b4a6, 0, HIGH / 2, 0);
  add('floor', new THREE.CircleGeometry(R, 64), 0x6f6a60, 0, 0, 0, -Math.PI / 2);
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * TURN, long = i % 4 === 0 ? 1.9 : i % 2 === 0 ? 1.35 : 0.8, g = new THREE.BufferGeometry(), w = 0.17;
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, ...at(long * 0.34, a - w * 2, 0), ...at(long, a, 0), 0, 0, 0, ...at(long, a, 0), ...at(long * 0.34, a + w * 2, 0)], 3));
    g.computeVertexNormals();
    add('inlay', g, i % 4 === 0 ? 0xd8a640 : i % 2 === 0 ? 0x2f6f7a : 0x8c3b2a, 0, 0.012 + 0.002 * (i % 4 === 0), 0);
  }
  add('brass', new THREE.TorusGeometry(2.08, 0.03, 8, 80), 0xd8a640, 0, 0.02, 0, Math.PI / 2);
  add('wood', new THREE.CircleGeometry(R, 48), 0x4a3524, 0, HIGH, 0, Math.PI / 2);
  // the stair: a tread, its face, a brass nosing; posts and a handrail inside
  const rail = [], under = [];
  for (let i = 0; i < TOP / UP * STEPS; i++) {
    const a = (i + 0.5) / STEPS * TURN, y = (i + 1) / STEPS * UP, w = TURN / STEPS;
    add('wood', wedge(WELL, R, a - w / 2 - 0.03, a + w / 2, y - 0.06, y), 0x8a6238);
    add('iron', wedge(WELL, R, a - w / 2 - 0.004, a - w / 2 + 0.004, y - UP / STEPS, y - 0.06), 0x1f2a30);
    add('brass', wedge(WELL, R, a - w / 2 - 0.036, a - w / 2 - 0.03, y - 0.05, y - 0.005), 0xd8a640);
    add('iron', new THREE.CylinderGeometry(0.014, 0.014, 0.98, 6), 0x1f2a30, ...at(WELL + 0.05, a, y + 0.47));
    rail.push(new THREE.Vector3(...at(WELL + 0.05, a, y + 0.97))); under.push(new THREE.Vector3(...at(WELL + 0.03, a, y - 0.16)));
  }
  // the landing at the top goes on from the last step, with the same rail
  for (let i = 0; i < 12; i++) {
    const w = LAND / 12, a = (i + 0.5) * w;
    add('wood', wedge(WELL, R, i * w, (i + 1) * w - 0.008, TOP - 0.08, TOP), 0x8a6238);
    add('iron', wedge(WELL, WELL + 0.06, i * w, (i + 1) * w, TOP - 0.22, TOP - 0.08), 0x1f2a30);
    add('iron', new THREE.CylinderGeometry(0.014, 0.014, 0.98, 6), 0x1f2a30, ...at(WELL + 0.05, a, TOP + 0.47));
    rail.push(new THREE.Vector3(...at(WELL + 0.05, a, TOP + 0.97)));
  }
  for (let r = WELL + 0.35; r < R; r += 0.3) add('iron', new THREE.CylinderGeometry(0.014, 0.014, 0.98, 6), 0x1f2a30, ...at(r, LAND - 0.03, TOP + 0.47));
  add('brass', bar(at(WELL + 0.05, LAND - 0.03, TOP + 0.97), at(R, LAND - 0.03, TOP + 0.97), 0.032, 8), 0xd8a640);
  add('brass', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rail), 400, 0.032, 8), 0xd8a640);
  add('iron', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(under), 400, 0.05, 6), 0x1f2a30);
  // windows: deep, with the night in them, each with a candle on the sill
  const candles = [], nights = [];
  for (let i = 0; i < 9; i++) {
    const a = 0.9 + i * 2.4, y = 1.9 + i * 1.92 + [0, 2.2, 0.9][Math.max(0, i - 6)], turn = a + Math.PI;
    s.kit.within(...at(R - 0.02, a, y), turn, () => {
      add('white', bevelBox(1.0, 0.1, 0.42, 0.02), 0xd8d2c4, 0, -0.78, 0.12); add('white', bevelBox(1.0, 0.12, 0.2, 0.02), 0xd8d2c4, 0, 0.8, 0.06);
      for (const k of [-1, 1]) add('white', bevelBox(0.1, 1.5, 0.2, 0.02), 0xd8d2c4, k * 0.45, 0, 0.06);
      add('white', new THREE.BoxGeometry(0.035, 1.46, 0.04), 0xd8d2c4, 0, 0, 0.08); add('white', new THREE.BoxGeometry(0.8, 0.035, 0.04), 0xd8d2c4, 0, 0.1, 0.08);
      add('night', new THREE.PlaneGeometry(0.82, 1.5), 0xffffff, 0, 0, 0.045);
      add('wax', new THREE.CylinderGeometry(0.035, 0.04, 0.2, 10), 0xf4ead2, 0.26, -0.63, 0.2);
    });
    const c = at(R - 0.22, a, y - 0.47); c[0] += 0.26 * Math.cos(turn); c[2] -= 0.26 * Math.sin(turn);
    candles.push([...c, 0.5, 2.6, 1.3, 0.42]); nights.push(a);
  }
  // the floats: hollow glass on cords, thick as a school of fish
  const floats = [], cores = [], cords = [];
  for (let i = 0; i < 150; i++) {
    const r = 0.25 + 1.75 * Math.sqrt(random()), a = i * 2.39996, y = 2.7 + 16.6 * ((i * 0.61803) % 1), size = 0.10 + 0.17 * random() ** 1.6, g = GLASS[Math.floor(random() * GLASS.length)], p = at(r, a, y);
    floats.push([...p, size, a, new THREE.Color(...g).multiplyScalar(0.9)]); cores.push([...p, size * 4.6, ...g.map((v) => v * 0.85)]);
    cords.push(...p, p[0], HIGH, p[2]);
  }
  const ball = s.many(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshPhysicalMaterial({ roughness: 0.08, metalness: 0, transparent: true, opacity: 0.55, envMapIntensity: 1.6, clearcoat: 1 }), floats);
  ball.castShadow = false;
  const line = new THREE.BufferGeometry(); line.setAttribute('position', new THREE.Float32BufferAttribute(cords, 3));
  s.scene.add(new THREE.LineSegments(line, new THREE.LineBasicMaterial({ color: 0x5a5248, transparent: true, opacity: 0.45 })));
  const glow = s.sparks(cores, { blink: 0.4, speed: 1.1 });
  // the way in, and the light that comes down from the lantern
  s.kit.within(0, 0, R - 0.05, Math.PI, () => {
    add('white', bevelBox(1.5, 2.5, 0.16, 0.02), 0xd8d2c4, 0, 1.25, 0); add('green', bevelBox(1.12, 2.2, 0.1, 0.02), 0x1f4a38, 0, 1.1, 0.07); add('brass', new THREE.SphereGeometry(0.05, 12, 8), 0xd8a640, 0.42, 1.05, 0.16);
  });
  // the door to the gallery stands open: the night outside, snow on the sill, two lanterns
  s.kit.within(...at(R - 0.06, DOOR, TOP), DOOR + Math.PI, () => {
    for (const k of [-1, 1]) add('white', bevelBox(0.16, 2.3, 0.22, 0.02), 0xd8d2c4, k * 0.6, 1.15, 0.02);
    add('white', bevelBox(1.5, 0.18, 0.26, 0.02), 0xd8d2c4, 0, 2.35, 0.02); add('night', new THREE.PlaneGeometry(1.06, 2.26), 0xffffff, 0, 1.13, 0.02);
    add('white', bevelBox(1.1, 0.05, 0.3, 0.02), 0xf4f8ff, 0, 0.03, 0.1); add('green', bevelBox(1.0, 2.2, 0.06, 0.02), 0x1f4a38, 1.24, 1.12, 0.21, 0, -0.286);
    for (const y of [0.62, 1.62]) add('green', bevelBox(0.7, 0.72, 0.03, 0.01), 0x2a6048, 1.23, y, 0.248, 0, -0.286);
    add('brass', new THREE.SphereGeometry(0.045, 12, 8), 0xd8a640, 1.59, 1.08, 0.37);
    for (const k of [-1, 1]) { add('iron', new THREE.CylinderGeometry(0.1, 0.12, 0.05, 8), 0x1f2a30, k * 0.92, 1.88 + 0.5 * (k > 0), 0.24); add('iron', new THREE.ConeGeometry(0.13, 0.12, 8), 0x1f2a30, k * 0.92, 2.2 + 0.5 * (k > 0), 0.24); add('wax', new THREE.CylinderGeometry(0.04, 0.04, 0.2, 10), 0xf4ead2, k * 0.92, 2.0 + 0.5 * (k > 0), 0.24); }
  });
  for (const k of [-1, 1]) { const p = at(R - 0.3, DOOR, TOP + 2.02 + 0.5 * (k > 0)), turn = DOOR + Math.PI; candles.push([p[0] + k * 0.92 * Math.cos(turn), p[1], p[2] - k * 0.92 * Math.sin(turn), 0.9, 2.8, 1.5, 0.5]); }
  const board = document.createElement('canvas'); board.width = 512; board.height = 112;
  const g = board.getContext('2d'); g.fillStyle = '#1f3a34'; g.fillRect(0, 0, 512, 112); g.strokeStyle = '#d8a848'; g.lineWidth = 6; g.strokeRect(10, 10, 492, 92); g.fillStyle = '#f4d68c'; g.font = 'italic bold 58px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('To the Gallery', 256, 58);
  const map = new THREE.CanvasTexture(board); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  s.put(new THREE.PlaneGeometry(1.4, 0.306), new THREE.MeshStandardMaterial({ map, roughness: 0.5, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.35 }), ...at(R - 0.16, DOOR, TOP + 2.66)).rotation.y = DOOR + Math.PI;
  s.sparks(candles, { blink: 0.35, speed: 9 });
  s.lamp(0xffd9a0, 26, 0, HIGH - 1.2, 0); s.lamp(0xffa860, 9, 0, 2.4, 0); s.lamp(0x6fd8c8, 9, 0, 8, 0); s.lamp(0xffb878, 10, 0, 13.5, 0);
  s.sky(0x5a78b8, 0x2a1c10, 0.16);
  s.build({
    wall: stuff('stone', { round: R, roughness: 0.85, side: THREE.DoubleSide }), floor: stuff('stone', { roughness: 0.45 }), inlay: stuff('marble', { roughness: 0.25, side: THREE.DoubleSide }),
    wood: stuff('timber', { roughness: 0.6, side: THREE.DoubleSide }), iron: stuff('plain', { roughness: 0.45, metalness: 0.7 }), brass: stuff('plain', { roughness: 0.22, metalness: 1 }),
    white: stuff('plaster', { roughness: 0.6 }), green: stuff('plain', { roughness: 0.4 }), wax: stuff('plain', { roughness: 0.4, emissive: 0x6a3a10 }), night: lamp(0.006, 0.012, 0.032),
  });
  s.mirror(renderer, [0, 7, 0], 0.8);
  const start = Math.PI / 2 * 0; // the stair begins to the right of the door
  const climb = winding({ up: UP, a0: start, top: TOP });
  return {
    ...s, start: { x: 0.3, z: 1.6, yaw: 0 }, exit: { x: 0, z: R - 0.4, y: 0 },
    hatch: { x: at(R - 0.5, DOOR, 0)[0], z: at(R - 0.5, DOOR, 0)[2], y: TOP },
    // the middle is flat; the stair starts at its foot, beside the door
    ground: roomGround({ inside: round(R), floor: (x, z, y) => climbFloor(climb, x, z, y) }),
    update(now) { for (const f of s.live) f(now); glow.gain(0.9 + 1.3 * now.music.loud); },
  };
}
// on the ground one crosses the whole floor; the stair is entered over its
// first steps, and from there the well is closed by its rail
function climbFloor(climb, x, z, y) {
  const r = Math.hypot(x, z);
  if (r < WELL + 0.28) return y < 0.6 ? 0 : NaN;
  const h = climb(x, z, y);
  if (h >= TOP && (Math.atan2(x, z) + TURN) % TURN > LAND - 0.3) return NaN; // the landing ends at its rail
  return h > 2.2 || y > 0.12 || h < 0.45 ? h : NaN;
}
