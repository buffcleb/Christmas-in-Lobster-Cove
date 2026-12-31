// boat/wheelhouse.js — a wheelhouse you can look into: walls with real
// openings, framed panes, and a lit cabin behind them whose lamplight is
// worked out once and kept in the colours (no lights are added).
import * as THREE from 'three';
import { bevelBox } from '../bevel.js';
import { snowSlab } from '../snowShapes.js';
import { DECK } from './hull.js';

export const HOUSE = { w: 1.7, d: 1.6, z: -1.75, h: 1.82, roof: DECK + 1.82 };
const T = 0.06;
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const LAMP = [0.1, HOUSE.roof - 0.25, HOUSE.z + 0.1];

// the cabin's lamp on a surface of this colour
const lit = (hex, gain = 1) => {
  const c = new THREE.Color(hex);
  return (x, y, z) => {
    const d2 = (x - LAMP[0]) ** 2 + (y - LAMP[1]) ** 2 + (z - LAMP[2]) ** 2, e = gain * (0.10 + 1.0 / (0.55 + 1.5 * d2));
    return [c.r * e * 1.7, c.g * e * 1.32, c.b * e * 0.86];
  };
};

// one wall in its own plane (u along, v up), looking along +z of its frame.
// holes: [u, v, width, height, panes]; a hole that starts at the floor is the door
function wall(kit, width, holes, paint, trim) {
  const top = HOUSE.h, us = [-width / 2, ...holes.flatMap(([u, , w]) => [u - w / 2, u + w / 2]), width / 2];
  const both = (u0, u1, v0, v1) => {
    if (u1 - u0 < 0.01 || v1 - v0 < 0.01) return;
    const u = (u0 + u1) / 2, v = (v0 + v1) / 2;
    kit.add('paint', box(u1 - u0, v1 - v0, T), paint, u, v, -T / 2);
    kit.add('cabin', new THREE.PlaneGeometry(u1 - u0, v1 - v0, 4, 4), lit(0xb8a583), u, v, -T - 0.004, 0, Math.PI);
  };
  for (let i = 0; i < us.length; i += 2) both(us[i], us[i + 1], 0, top);
  for (const [u, v, w, h, panes] of holes) {
    both(u - w / 2, u + w / 2, 0, v); both(u - w / 2, u + w / 2, v + h, top);
    const f = 0.045, my = v + h / 2;
    for (const s of [-1, 1]) {
      kit.add('paint', box(f, h + f, 0.05), trim, u + s * w / 2, my, 0.01);
      kit.add('paint', box(w + f, f, s < 0 ? 0.09 : 0.05), trim, u, my + s * h / 2, s < 0 ? 0.025 : 0.01);
    }
    for (let i = 1; i < panes; i++) kit.add('paint', box(0.032, h, 0.045), trim, u - w / 2 + w * i / panes, my, 0);
    kit.add('glass', new THREE.PlaneGeometry(w, h), 0xffffff, u, my, -0.02);
  }
}

export function wheelhouse(kit, { cabin, trim }) {
  const { w, d, z, h, roof } = HOUSE;
  kit.within(0, DECK, z - d / 2, Math.PI, () => wall(kit, w, [[0, 0.98, 1.56, 0.56, 3]], cabin, trim));
  kit.within(w / 2, DECK, z, Math.PI / 2, () => wall(kit, d - 0.02, [[0.32, 0.98, 0.62, 0.54, 1], [-0.42, 0.98, 0.5, 0.54, 1]].reverse(), cabin, trim));
  kit.within(-w / 2, DECK, z, -Math.PI / 2, () => wall(kit, d - 0.02, [[-0.32, 0.98, 0.62, 0.54, 1], [0.42, 0.98, 0.5, 0.54, 1]], cabin, trim));
  kit.within(0, DECK, z + d / 2, 0, () => wall(kit, w, [[-0.42, 1.0, 0.56, 0.5, 1], [0.36, 0.12, 0.62, 1.5, 1]], cabin, trim));
  // corner posts, roof with a lip, a visor over the windscreen
  for (const a of [-1, 1]) for (const b of [-1, 1]) kit.add('paint', box(0.075, h, 0.075), trim, a * w / 2, DECK + h / 2, z + b * d / 2);
  kit.add('paint', bevelBox(w + 0.34, 0.08, d + 0.5, 0.025), trim, 0, roof + 0.04, z + 0.04);
  kit.add('paint', bevelBox(w + 0.24, 0.06, d + 0.4, 0.02), cabin, 0, roof + 0.1, z + 0.04);
  // inside: floor, ceiling, the console with its screens, the wheel, a stool
  const flat = (y, rx, hex) => kit.add('cabin', new THREE.PlaneGeometry(w - 0.1, d - 0.1, 6, 6), lit(hex), 0, y, z, rx);
  flat(DECK + 0.05, -Math.PI / 2, 0x5a4632); flat(roof - 0.01, Math.PI / 2, 0xd8c8a4);
  const zf = z - d / 2 + T;
  kit.add('cabin', new THREE.BoxGeometry(w - 0.16, 0.86, 0.34, 6, 3, 2), lit(0x86745a), 0, DECK + 0.45, zf + 0.18);
  kit.add('cabin', box(0.34, 0.24, 0.05), lit(0x23272c), -0.42, DECK + 1.02, zf + 0.2, 0.2);
  kit.add('cabin', new THREE.PlaneGeometry(0.29, 0.19), () => [0.05, 0.34, 0.24], -0.42, DECK + 1.02, zf + 0.232, -0.2);
  kit.add('cabin', box(0.24, 0.2, 0.05), lit(0x23272c), 0.02, DECK + 1.0, zf + 0.2);
  kit.add('cabin', new THREE.PlaneGeometry(0.2, 0.15), () => [0.08, 0.22, 0.5], 0.02, DECK + 1.0, zf + 0.23);
  kit.add('cabin', new THREE.TorusGeometry(0.2, 0.018, 6, 18), lit(0x9a6a3a, 1.3), 0.46, DECK + 1.0, zf + 0.44, -0.35);
  for (let i = 0; i < 3; i++) kit.add('cabin', new THREE.CylinderGeometry(0.01, 0.01, 0.38, 5), lit(0x9a6a3a, 1.3), 0.46, DECK + 1.0, zf + 0.44, -0.35, 0, i * Math.PI / 3);
  kit.add('cabin', new THREE.CylinderGeometry(0.17, 0.17, 0.07, 10), lit(0x7a3020, 1.2), 0.46, DECK + 0.7, z + 0.25);
  kit.add('cabin', new THREE.CylinderGeometry(0.03, 0.05, 0.62, 6), lit(0x555a60), 0.46, DECK + 0.36, z + 0.25);
  kit.add('cabin', box(0.3, 0.44, 0.09), lit(0xc09a30), -w / 2 + 0.2, DECK + 0.98, z + d / 2 - T - 0.06); // oilskins on a hook
  kit.add('glow', new THREE.SphereGeometry(0.06, 8, 6), 0xffd090, ...LAMP);
  // the snow on the roof
  kit.add('snow', snowSlab(w + 0.26, 0.17, d + 0.4), 0xffffff, 0, roof + 0.2, z + 0.04);
}
