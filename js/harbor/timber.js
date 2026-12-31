// harbor/timber.js — plank stairs, landings and railings, built alike for the
// town wharf and the lighthouse point. Everything goes into a kit (kit.js):
// 'dock' for the boards one walks on, 'timber' for the frame, 'snow'.
import * as THREE from 'three';
import { snowNoise, snowSlab } from '../snowShapes.js';

const TONES = [0x6b5a44, 0x5d4f3d, 0x77654a, 0x655844], FRAME = 0x55483a, DARK = 0x43382b;
export const RAIL = 0.92; // a hand's height above the boards
const box = (kit, bucket, hex, w, h, d, x, y, z, rx = 0, ry = 0) => kit.add(bucket, new THREE.BoxGeometry(w, h, d), hex, x, y, z, rx, ry);
const some = (i) => snowNoise(i * 7.31, i * 3.17 + 0.5);

// a floor of boards, its top at y; along: which way the boards lie, 'x' or 'z'
export function boards(kit, x0, x1, z0, z1, y, along = 'x') {
  const W = 0.19, long = along === 'x', a = long ? z0 : x0, b = long ? z1 : x1, n = Math.max(1, Math.round((b - a) / W)), w = (b - a) / n;
  for (let i = 0; i < n; i++) {
    const c = a + (i + 0.5) * w, dy = 0.008 * (some(i + x0) - 0.5), hex = TONES[Math.floor(4 * some(i * 2 + z0)) % 4];
    if (long) box(kit, 'dock', hex, x1 - x0, 0.055, w - 0.012, (x0 + x1) / 2, y - 0.028 + dy, c);
    else box(kit, 'dock', hex, w - 0.012, 0.055, z1 - z0, c, y - 0.028 + dy, (z0 + z1) / 2);
  }
  // two beams underneath, the other way
  for (const t of [0.12, 0.88]) {
    if (long) box(kit, 'timber', DARK, 0.1, 0.16, z1 - z0, x0 + (x1 - x0) * t, y - 0.135, (z0 + z1) / 2);
    else box(kit, 'timber', DARK, x1 - x0, 0.16, 0.1, (x0 + x1) / 2, y - 0.135, z0 + (z1 - z0) * t);
  }
}

// posts, a hand rail and a middle rail from a to b: [x, floor height, z] each
export function railing(kit, a, b, snowy = true) {
  const [ax, ay, az] = a, dx = b[0] - ax, dy = b[1] - ay, dz = b[2] - az, flat = Math.hypot(dx, dz), L = Math.hypot(flat, dy);
  const n = Math.max(1, Math.round(flat / 1.3)), turn = Math.atan2(dx, dz);
  for (let i = 0; i <= n; i++) box(kit, 'timber', FRAME, 0.085, RAIL + 0.1, 0.085, ax + dx * i / n, ay + dy * i / n + RAIL / 2 - 0.05, az + dz * i / n, 0, turn);
  kit.within(ax + dx / 2, ay + dy / 2, az + dz / 2, turn, () => {
    const tilt = -Math.atan2(dy, flat);
    box(kit, 'timber', FRAME, 0.12, 0.045, L + 0.08, 0, RAIL, 0, tilt);
    box(kit, 'timber', FRAME, 0.035, 0.09, L, 0, RAIL * 0.52, 0, tilt);
    if (snowy && Math.abs(dy) < 0.01) kit.add('snow', snowSlab(0.11, 0.06, L * 0.86), 0xffffff, 0, RAIL + 0.05, 0);
  });
}

// a flight of stairs. Its foot stands at x, z on floor y; it climbs `rise`
// metres in `steps` steps the way `ry` points (0: towards -z). rails: which
// sides have one, as [left, right] seen going up.
export function stairs(kit, x, y, z, ry, { rise, steps, width, run = 0.28, rails = [true, true] }) {
  const long = steps * run, slope = Math.atan2(rise, long), L = Math.hypot(rise, long);
  kit.within(x, y, z, ry, () => {
    for (let k = 0; k < steps; k++) {
      const top = rise * (k + 1) / steps, c = -(k + 0.5) * run;
      if (k < steps - 1) for (const s of [-1, 1]) box(kit, 'dock', TONES[(k + (s > 0)) % 4], width, 0.05, run / 2 + 0.008, 0, top - 0.025, c + s * run / 4);
      if (k % 2 && k < steps - 1) kit.add('snow', snowSlab(width * 0.3, 0.035, run * 0.8), 0xffffff, (k % 4 > 1 ? 1 : -1) * width * 0.33, top + 0.012, c); // trodden off the middle
    }
    for (const s of [-1, 1]) {
      box(kit, 'timber', FRAME, 0.06, 0.24, L, s * (width / 2 + 0.03), rise / 2 - 0.02, -long / 2, slope);
      if (rails[s < 0 ? 0 : 1]) railing(kit, [s * (width / 2 + 0.03), rise / steps, 0], [s * (width / 2 + 0.03), rise, -long + run], false);
    }
  });
}
