// santa/deer.js — one reindeer in its harness, 1.9 m from nose to tail, in
// full gallop. The body is one piece; the legs are apart so that they can swing.
import * as THREE from 'three';
import { loft, cord } from './loft.js';

const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const BACK = [0.150, 0.080, 0.042], PALE = [0.44, 0.35, 0.25], DARK = [0.035, 0.022, 0.016];
// brown back, pale belly, a pale ruff on the neck and a dark muzzle
const coat = (x, y) => {
  let c = mix(PALE, BACK, step(-0.26, -0.02, y));
  c = mix(c, PALE, 0.8 * step(0.50, 0.66, x) * (1 - step(0.80, 0.90, x)) * (1 - step(0.34, 0.50, y)));
  return mix(c, DARK, 0.8 * step(1.10, 1.22, x));
};
const LEATHER = 0x5a0f0c, BRASS = 0xb98a34;

export function deerBody(kit) {
  // rump, belly, chest
  kit.add('fur', loft([[-0.70, 0.04, 0.10, 0.09], [-0.64, 0.03, 0.20, 0.16], [-0.48, 0.01, 0.255, 0.205], [-0.2, -0.01, 0.245, 0.215],
    [0.1, -0.02, 0.255, 0.22], [0.36, 0.0, 0.265, 0.205], [0.52, 0.05, 0.21, 0.165], [0.60, 0.09, 0.12, 0.10]], 18), coat);
  // neck, reaching forward, thick with winter hair
  kit.add('fur', loft([[0.36, 0.04, 0.21, 0.145], [0.54, 0.17, 0.19, 0.13], [0.70, 0.33, 0.145, 0.105], [0.82, 0.47, 0.105, 0.085], [0.88, 0.54, 0.075, 0.07]], 14), coat);
  // head
  kit.add('fur', loft([[0.78, 0.53, 0.07, 0.065], [0.85, 0.54, 0.105, 0.088], [0.95, 0.515, 0.10, 0.082], [1.06, 0.465, 0.072, 0.06], [1.16, 0.42, 0.058, 0.052], [1.21, 0.40, 0.045, 0.042]], 12), coat);
  kit.add('fur', loft([[-0.66, 0.12, 0.05, 0.04], [-0.75, 0.16, 0.045, 0.04], [-0.81, 0.15, 0.015, 0.015]], 8), () => PALE);
  for (const s of [-1, 1]) {
    kit.add('fur', loft([[0.83, 0.60, 0.018, 0.012], [0.77, 0.655, 0.034, 0.016], [0.70, 0.68, 0.008, 0.006]], 8, s * 0.095), coat);
    kit.add('fur', new THREE.SphereGeometry(0.016, 8, 6), 0x050403, 0.955, 0.548, s * 0.075);
    // the shoulder and the thigh the legs hang from
    kit.add('fur', loft([[0.40, 0.08, 0.10, 0.06], [0.39, -0.07, 0.115, 0.075], [0.36, -0.22, 0.075, 0.055]], 10, s * 0.145), coat);
    kit.add('fur', loft([[-0.50, 0.10, 0.12, 0.06], [-0.50, -0.06, 0.15, 0.08], [-0.46, -0.22, 0.085, 0.055]], 10, s * 0.14), coat);
    // antlers: a beam sweeping back, up and forward again, with its tines
    const a = (x, y, z) => [x, y, s * z];
    kit.add('horn', cord([a(0.82, 0.63, 0.045), a(0.72, 0.76, 0.12), a(0.63, 0.95, 0.21), a(0.66, 1.14, 0.25), a(0.77, 1.27, 0.22)], 0.017), 0x8d7a5e);
    kit.add('horn', cord([a(0.79, 0.67, 0.065), a(0.90, 0.75, 0.085), a(0.99, 0.84, 0.07)], 0.012), 0x8d7a5e);
    kit.add('horn', cord([a(0.67, 0.86, 0.17), a(0.77, 0.94, 0.20), a(0.86, 1.05, 0.18)], 0.011), 0x8d7a5e);
    kit.add('horn', cord([a(0.635, 1.03, 0.235), a(0.54, 1.12, 0.26), a(0.50, 1.23, 0.24)], 0.010), 0x8d7a5e);
    kit.add('horn', cord([a(0.67, 1.16, 0.25), a(0.64, 1.27, 0.25), a(0.66, 1.36, 0.22)], 0.009), 0x8d7a5e);
    // the trace along its flank
    kit.add('strap', cord([a(0.48, 0.0, 0.205), a(0.1, -0.03, 0.235), a(-0.45, -0.02, 0.225), a(-0.80, -0.08, 0.17)], 0.011), LEATHER);
  }
  // collar, girth and bells
  const ring = (x, y, a, b, tilt, r) => cord(Array.from({ length: 17 }, (_, k) => {
    const t = k / 16 * 2 * Math.PI, c = a * Math.cos(t);
    return [x - c * Math.sin(tilt), y + c * Math.cos(tilt), b * Math.sin(t)];
  }), r, 6, 2);
  kit.add('strap', ring(0.49, 0.11, 0.245, 0.185, 0.62, 0.026), LEATHER);
  kit.add('strap', ring(0.12, -0.02, 0.268, 0.234, 0, 0.018), LEATHER);
  for (let k = -3; k <= 3; k++) {
    const t = Math.PI + k * 0.42, c = 0.265 * Math.cos(t);
    kit.add('brass', new THREE.SphereGeometry(0.027, 8, 6), BRASS, 0.49 - c * Math.sin(0.62) + 0.015, 0.11 + c * Math.cos(0.62), 0.205 * Math.sin(t));
  }
}
// legs from the hip or shoulder down: the front one folded, the hind one pushing off
export function frontLeg(kit) {
  kit.add('fur', loft([[0, 0, 0.075, 0.055], [0.07, -0.16, 0.055, 0.042], [0.13, -0.32, 0.036, 0.032], [0.09, -0.46, 0.026, 0.024], [0.02, -0.60, 0.027, 0.025]], 9), (x, y) => mix(DARK, BACK, step(-0.42, -0.12, y)));
  kit.add('fur', loft([[0.025, -0.59, 0.028, 0.026], [-0.015, -0.655, 0.036, 0.034]], 8), 0x0c0a09);
}
export function hindLeg(kit) {
  kit.add('fur', loft([[0, 0, 0.09, 0.06], [0.04, -0.17, 0.065, 0.045], [-0.06, -0.33, 0.040, 0.034], [-0.14, -0.41, 0.032, 0.028], [-0.15, -0.55, 0.026, 0.024], [-0.17, -0.67, 0.027, 0.025]], 9), (x, y) => mix(DARK, BACK, step(-0.42, -0.12, y)));
  kit.add('fur', loft([[-0.168, -0.66, 0.028, 0.026], [-0.20, -0.725, 0.036, 0.034]], 8), 0x0c0a09);
}
