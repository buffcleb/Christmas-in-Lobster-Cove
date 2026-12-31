// wonders/church.js — inside the meetinghouse: a high white nave with a
// ribbed vault under the stars, windows of coloured glass, pews with candles,
// the choir with its organ, the manger, and the altar under the cross.
import * as THREE from 'three';
import { createStage } from './stage.js';
import { roomGround, box } from './ground.js';
import { stuff, lamp } from './stuff.js';
import { luck } from './sparks.js';
import { bevelBox } from '../bevel.js';
import { windowGlass } from './churchGlass.js';
import { altar, organ, pew, column, manger } from './churchParts.js';
import { singers } from './people.js';

const W = 6.4, NAVE = 3.5, BAYS = 6, BAY = 4.4, Z0 = -BAYS * BAY / 2, Z1 = -Z0, SPRING = 6.6, APSE = 4.2;

// a pointed arch over a span, as points from left to right: [x, y]
function pointed(half, rise, n = 12) {
  const out = [];
  for (let i = 0; i <= 2 * n; i++) { const k = i / n - 1, u = 1 - Math.abs(k); out.push([half * k, rise * Math.sin(u * Math.PI / 2) ** 0.78 * (0.88 + 0.12 * u)]); }
  return out;
}
export function build(renderer) {
  const s = createStage('church', { sky: 0x020308 }), { add, kit } = s, random = luck(1741);
  const WHITE = 0xe9e3d4, GILT = 0xd9a441, flames = [], fairy = [];
  add('floor', new THREE.PlaneGeometry(2 * W, Z1 - Z0 + APSE), 0x9a8f80, 0, 0, -APSE / 2, -Math.PI / 2);
  add('carpet', new THREE.BoxGeometry(1.9, 0.02, Z1 - Z0), 0x7a1420, 0, 0.01, 0); for (const k of [-1, 1]) add('gilt', new THREE.BoxGeometry(0.05, 0.022, Z1 - Z0), GILT, k * 0.88, 0.012, 0);
  // the vault, and stars on its blue
  const arch = pointed(NAVE, 3.4), pos = [], face = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i < arch.length - 1; i++) { const [x0, y0] = arch[i], [x1, y1] = arch[i + 1]; face([x0, SPRING + 1.7 + y0, Z1], [x1, SPRING + 1.7 + y1, Z1], [x1, SPRING + 1.7 + y1, Z0 - APSE], [x0, SPRING + 1.7 + y0, Z0 - APSE]); }
  const vault = new THREE.BufferGeometry(); vault.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); vault.computeVertexNormals(); add('vault', vault, 0x1c3a78);
  for (let i = 0; i < 420; i++) { const [x, y] = arch[1 + Math.floor(random() * (arch.length - 2))]; fairy.push([x * 0.97, SPRING + 1.66 + y * 0.985, Z0 - APSE + 0.2 + random() * (Z1 - Z0 + APSE - 0.4), 0.05 + 0.10 * random() ** 3, 1.5, 1.15, 0.6]); }
  // bays: columns, arches between them, ribs across, aisle windows
  for (let b = 0; b <= BAYS; b++) {
    const z = Z0 + b * BAY;
    kit.add('white', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arch.map(([x, y]) => new THREE.Vector3(x, SPRING + 1.66 + y, z))), 40, 0.10, 8), WHITE);
    for (const k of [-1, 1]) {
      kit.within(k * NAVE, 0, z, 0, () => column(kit, SPRING - 1.6, WHITE, GILT));
      add('white', new THREE.BoxGeometry(0.34, 3.4, 0.34), WHITE, k * NAVE, SPRING + 0.1, z);
      if (b === BAYS) continue;
      const c = z + BAY / 2, o = pointed(BAY / 2 - 0.2, 1.9), wall = new THREE.Shape([[-BAY / 2, -1.6], [-BAY / 2, 1.7], [BAY / 2, 1.7], [BAY / 2, -1.6], ...o.map(([x, y]) => [-x, y - 1.6])].map(([x, y]) => new THREE.Vector2(x, y)));
      add('white', new THREE.ExtrudeGeometry(wall, { depth: 0.3, bevelEnabled: false }), WHITE, k * NAVE - 0.15, SPRING, c, 0, Math.PI / 2);
      add('gilt', new THREE.BoxGeometry(0.06, 0.06, BAY), GILT, k * (NAVE - 0.17), SPRING + 0.75, c);
      // aisle: wall, sloping ceiling, the window and its colours on the floor
      add('wall', new THREE.PlaneGeometry(BAY, SPRING + 0.9), 0xd8d0be, k * W, SPRING / 2 + 0.45, c, 0, -k * Math.PI / 2);
      add('white', new THREE.PlaneGeometry(BAY, W - NAVE + 0.1), WHITE, k * (W + NAVE) / 2, SPRING + 0.8, c, Math.PI / 2, 0, Math.PI / 2);
      windowGlass(s, (b * 2 + (k > 0 ? 1 : 0)), k * (W - 0.03), 1.5, c, -k * Math.PI / 2, 1.05, 3.6);
      kit.within(k * (W - 0.2), 1.35, c, 0, () => { add('white', bevelBox(0.36, 0.1, 2.5, 0.02), WHITE, 0, -0.08, 0); for (let j = -2; j <= 2; j++) { add('wax', new THREE.CylinderGeometry(0.03, 0.035, 0.22 + 0.1 * (j & 1), 8), 0xf6eed8, 0, 0.1, j * 0.42); s.fir.bunch(k * (W - 0.25), 1.36, c + j * 0.42 + 0.2, 0.26, 5); flames.push([k * (W - 0.2), 1.35 + 0.29 + 0.05 * (j & 1), c + j * 0.42, 0.34, 2.6, 1.35, 0.45]); } });
      // garland from column to column
      for (let j = 0; j <= 16; j++) { const t = j / 16, y = SPRING - 2.4 - 1.5 * t * (1 - t) * 1.6, gz = z + BAY * t; s.fir.bunch(k * (NAVE - 0.05), y, gz, 0.32, 13); if (j % 2) fairy.push([k * (NAVE - 0.2), y - 0.03, gz, 0.16, 2.0, 1.2, 0.5]); }
    }
  }
  for (const k of [-1, 1]) { // beside the altar
    add('wall', new THREE.PlaneGeometry(APSE, SPRING + 0.9), 0xd8d0be, k * W, SPRING / 2 + 0.45, Z0 - APSE / 2, 0, -k * Math.PI / 2);
    add('white', new THREE.PlaneGeometry(APSE, W - NAVE + 0.1), WHITE, k * (W + NAVE) / 2, SPRING + 0.8, Z0 - APSE / 2, Math.PI / 2, 0, Math.PI / 2);
    add('white', new THREE.BoxGeometry(0.3, 2.7, APSE), WHITE, k * NAVE, SPRING + 0.4, Z0 - APSE / 2);
  }
  // the end walls, the great round window over the door, the door
  for (const [z, turn] of [[Z1, Math.PI], [Z0 - APSE, 0]]) add('wall', new THREE.PlaneGeometry(2 * W, 13), 0xd8d0be, 0, 6.5, z, 0, turn);
  windowGlass(s, 20, 0, 5.4, Z1 - 0.04, Math.PI, 2.1, 0);
  kit.within(0, 0, Z1 - 0.1, Math.PI, () => { add('oak', bevelBox(2.6, 3.3, 0.14, 0.03), 0x4a2c18, 0, 1.65, 0); for (const k of [-1, 1]) { add('oak', bevelBox(1.05, 2.8, 0.12, 0.03), 0x6a4022, k * 0.56, 1.42, 0.08); add('gilt', new THREE.SphereGeometry(0.05, 12, 8), GILT, k * 0.12, 1.15, 0.18); } });
  // the pews, with a candle at the end of every second one
  for (let i = 0; i < 9; i++) for (const k of [-1, 1]) {
    const z = 8.6 - i * 1.35; kit.within(k * 2.15, 0, z, 0, () => pew(kit, 2.05)); kit.within(k * 4.9, 0, z, 0, () => pew(kit, 2.0));
    if (i % 2 === 0) { add('gilt', new THREE.CylinderGeometry(0.014, 0.014, 0.75, 6), GILT, k * 1.08, 1.25, z); add('wax', new THREE.CylinderGeometry(0.028, 0.03, 0.2, 8), 0xf6eed8, k * 1.08, 1.7, z); flames.push([k * 1.08, 1.87, z, 0.42, 2.8, 1.45, 0.48]); add('green', new THREE.TorusGeometry(0.1, 0.05, 6, 12), 0x20502e, k * 1.08, 1.0, z, Math.PI / 2); add('red', new THREE.SphereGeometry(0.06, 8, 6), 0xa01820, k * 1.02, 0.95, z); }
  }
  altar(s, Z0, APSE, flames, fairy); kit.within(4.75, 0, Z0 + 1.2, -0.45, () => organ(kit));
  manger(s, -4.7, Z0 + 1.6, 0.55, flames);
  singers(s, 9, (i) => [3.0 + (i % 5) * 0.62 - (i > 4 ? -0.3 : 0), i > 4 ? 0.62 : 0.32, Z0 + 2.9 - (i > 4 ? 0.75 : 0), -0.35]);
  // two rings of light under the vault
  for (const z of [-4.4, 4.4]) { add('gilt', new THREE.TorusGeometry(1.15, 0.035, 8, 48), GILT, 0, 6.2, z, Math.PI / 2); add('gilt', new THREE.CylinderGeometry(0.012, 0.012, 5, 6), GILT, 0, 8.7, z); for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * Math.PI; add('wax', new THREE.CylinderGeometry(0.025, 0.028, 0.18, 8), 0xf6eed8, 1.15 * Math.cos(a), 6.32, z + 1.15 * Math.sin(a)); flames.push([1.15 * Math.cos(a), 6.48, z + 1.15 * Math.sin(a), 0.4, 2.7, 1.4, 0.46]); } s.lamp(0xffb868, 34, 0, 5.9, z); }
  s.lamp(0xffc074, 24, 0, 3.6, Z0 + 1.0); s.lamp(0x86a0ff, 14, 0, 6.5, Z0 - 1.5);
  s.beam(0xffd9a8, 160, [0, 9.4, Z0 + 7], [0, 1.4, Z0 - 1.5], 0.42, 0.8); s.sky(0x6a86c8, 0x5a3a20, 0.22);
  const candle = s.sparks(flames, { blink: 0.3, speed: 9, move: 'p.x += 0.006 * sin(5.0 * t + 40.0 * k);' }), tiny = s.sparks(fairy, { blink: 0.55, speed: 1.6 });
  s.build({
    floor: stuff('marble', { roughness: 0.16 }), carpet: stuff('cloth', { roughness: 0.95 }), gilt: stuff('plain', { roughness: 0.28, metalness: 1 }), vault: stuff('plaster', { roughness: 0.9, side: THREE.DoubleSide }),
    white: stuff('plaster', { roughness: 0.6, side: THREE.DoubleSide }), wall: stuff('plaster', { roughness: 0.85 }), green: stuff('cloth', { roughness: 0.9 }), red: stuff('plain', { roughness: 0.3 }), wax: stuff('plain', { roughness: 0.5, emissive: 0x7a4818 }),
    oak: stuff('timber', { roughness: 0.42 }), marble: stuff('marble', { roughness: 0.2 }), linen: stuff('cloth', { roughness: 0.9 }), silver: stuff('plain', { roughness: 0.2, metalness: 1 }), straw: stuff('timber', { roughness: 1 }), cloth: stuff('cloth', { roughness: 0.9 }), skin: stuff('plain', { roughness: 0.6 }), light: lamp(3.2, 2.3, 1.1),
  });
  s.mirror(renderer, [0, 2.4, 0], 0.9);
  return {
    ...s, start: { x: 0, z: Z1 - 1.6, yaw: 0 }, exit: { x: 0, z: Z1 - 0.4, y: 0 },
    ground: roomGround({ inside: box(-W + 0.3, W - 0.3, Z0 - 0.6, Z1 - 0.1), floor: (x, z) => (Math.abs(x) < 3.1 ? Math.max(0, Math.min(0.32, (Z0 + 1.9 - z) * 0.45)) : 0),
      blocks: [...[-1, 1].flatMap((k) => [{ x: k * 2.15, z: 3.2, w: 2.1, d: 11.6 }, { x: k * 4.9, z: 3.2, w: 2.05, d: 11.6 }, ...Array.from({ length: BAYS + 1 }, (_, b) => ({ x: k * NAVE, z: Z0 + b * BAY, r: 0.36 }))]), { x: 0, z: Z0 - 0.5, w: 2.9, d: 1.6 }, { x: 4.6, z: Z0 + 1.8, w: 3.6, d: 3.4 }, { x: -4.7, z: Z0 + 1.5, w: 3.3, d: 2.9 }] }),
    update(now) { for (const f of s.live) f(now); candle.gain(0.95 + 0.3 * now.music.loud); tiny.gain(0.6 + 1.0 * now.music.loud); },
  };
}
