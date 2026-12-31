// harbor/gear.js — the things lying about a working harbour. Every function
// puts its parts into a kit (kit.js) around its own base centre.
import * as THREE from 'three';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const rod = (r0, r1, h, n = 7) => new THREE.CylinderGeometry(r0, r1, h, n);
const ring = (r, tube, n = 14) => new THREE.TorusGeometry(r, tube, 6, n);
const ROPE = 0x8f7f5e, IRON = 0x2f343b;
const H = Math.PI / 2;

// a horn cleat
export function cleat(kit, x, y, z, ry = 0, s = 1) {
  kit.within(x, y, z, ry, () => {
    for (const k of [-1, 1]) kit.add('paint', rod(0.018 * s, 0.026 * s, 0.09 * s, 6), IRON, 0, 0.045 * s, k * 0.05 * s);
    kit.add('paint', rod(0.012 * s, 0.022 * s, 0.17 * s, 6), IRON, 0, 0.1 * s, 0.085 * s, H);
    kit.add('paint', rod(0.022 * s, 0.012 * s, 0.17 * s, 6), IRON, 0, 0.1 * s, -0.085 * s, H);
  });
}
// a coil of rope: uneven turns, the end left lying
export function coil(kit, x, y, z, r = 0.2, turns = 3, hex = ROPE) {
  for (let i = 0; i < turns; i++)
    kit.add('paint', ring(r - 0.018 * (i % 2) - 0.012 * i, 0.024), hex, x + 0.012 * Math.sin(i * 2.3), y + 0.024 + 0.038 * i, z + 0.012 * Math.cos(i * 1.7), H);
  kit.add('paint', ring(r * 0.8, 0.022, 8), hex, x + r * 0.55, y + 0.022, z + r * 0.5, H, 0, 1);
}
// a wire lobster trap with its wooden runners and the twine head inside
export function trap(kit, x, y, z, ry = 0, wire = 0x5b6a3a) {
  const W = 0.9, T = 0.36, D = 0.52, r = 0.012;
  kit.within(x, y, z, ry, () => {
    const bar = (w, h, d, a, b, c) => kit.add('paint', box(w, h, d), wire, a, b, c);
    for (const c of [-D / 2, D / 2]) {
      for (const b of [0.05, 0.05 + T]) bar(W, 2 * r, 2 * r, 0, b, c);
      for (const b of [0.14, 0.23, 0.32]) bar(W, r, r, 0, b, c);
      for (let i = 0; i <= 6; i++) bar(i % 3 ? r : 2 * r, T, i % 3 ? r : 2 * r, -W / 2 + W * i / 6, 0.05 + T / 2, c);
    }
    for (const b of [0.05, 0.05 + T]) for (let i = 0; i <= 6; i++) bar(i % 3 ? r : 2 * r, r, D, -W / 2 + W * i / 6, b, 0);
    for (const a of [-W / 2, W / 2]) for (const b of [0.17, 0.29]) bar(r, r, D, a, b, 0);
    for (const c of [-0.17, 0.17]) kit.add('paint', box(W + 0.04, 0.04, 0.05), 0x54432f, 0, 0.02, c);
    kit.add('paint', new THREE.ConeGeometry(0.15, 0.3, 6, 1, true), 0x2f4a3a, -0.2, 0.23, 0, 0, 0, H);
    kit.add('paint', box(0.12, 0.08, 0.1), 0x7a4a30, 0.18, 0.1, 0.05);
  });
}
// a lobster buoy: a painted bullet on a stick, in its owner's two colours
export function buoy(kit, x, y, z, a, b, rx = 0, rz = 0) {
  const g = new THREE.LatheGeometry([[0, 0], [0.055, 0.01], [0.085, 0.06], [0.088, 0.13], [0.09, 0.2], [0.07, 0.28], [0.03, 0.32], [0, 0.325]].map(([r, h]) => new THREE.Vector2(r, h)), 9);
  const q = new THREE.Euler(rx, 0, rz), v = new THREE.Vector3(), c0 = new THREE.Color(a), c1 = new THREE.Color(b);
  for (let i = 0; i < 2; i++) { // the lower half in one colour, the upper half in the other
    const part = g.toNonIndexed(), p = part.attributes.position, keep = [];
    for (let k = 0; k < p.count; k += 3) if (((p.getY(k) + p.getY(k + 1) + p.getY(k + 2)) / 3 > 0.12) === !!i) for (let m = 0; m < 3; m++) keep.push(p.getX(k + m), p.getY(k + m), p.getZ(k + m));
    const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3)); out.computeVertexNormals();
    kit.add('paint', out, (i ? c1 : c0).getHex(), x, y, z, rx, 0, rz);
  }
  v.set(0, 0.36, 0).applyEuler(q);
  kit.add('paint', rod(0.012, 0.012, 0.16, 5), 0x6b5a40, x + v.x, y + v.y, z + v.z, rx, 0, rz);
}
// a slatted crate; full: something dark inside
export function crate(kit, x, y, z, ry = 0, hex = 0x7a6242, w = 0.62, h = 0.34, d = 0.42) {
  kit.within(x, y, z, ry, () => {
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
      const b = h * (i + 0.5) / 3;
      kit.add('paint', box(w, h / 3 - 0.025, 0.02), hex, 0, b, s * d / 2);
      kit.add('paint', box(0.02, h / 3 - 0.025, d), hex, s * w / 2, b, 0);
    }
    for (const a of [-1, 1]) for (const c of [-1, 1]) kit.add('paint', box(0.045, h + 0.02, 0.045), hex, a * (w / 2 - 0.03), h / 2, c * (d / 2 - 0.03));
    kit.add('paint', box(w - 0.04, 0.02, d - 0.04), 0x2a2520, 0, h * 0.62, 0);
  });
}
export function barrel(kit, x, y, z, hex = 0x2d5578, r = 0.24, h = 0.72) {
  kit.add('paint', rod(r, r * 0.96, h, 14), hex, x, y + h / 2, z);
  for (const b of [0.06, 0.5, 0.94]) kit.add('paint', ring(r, 0.016), hex, x, y + h * b, z, H);
}
// a life ring standing in the plane its ry looks at
export function lifeRing(kit, x, y, z, ry, r = 0.27) {
  kit.within(x, y, z, ry, () => {
    for (let i = 0; i < 8; i++)
      kit.add('paint', new THREE.TorusGeometry(r, 0.055, 7, 3, Math.PI / 4), i % 2 ? 0xe6e0d2 : 0xb8371f, 0, 0, 0, 0, 0, i * Math.PI / 4 + 0.39);
    kit.add('paint', new THREE.TorusGeometry(r + 0.065, 0.008, 4, 20), ROPE);
  });
}
// a fender hanging on its line from the point given
export function fender(kit, x, y, z, long = 0.52, hex = 0x8a8f92) {
  kit.add('paint', new THREE.CapsuleGeometry(0.085, long - 0.17, 4, 9), hex, x, y - 0.34 - long / 2, z);
  kit.add('paint', rod(0.012, 0.012, 0.36, 5), ROPE, x, y - 0.17, z);
}
// a heap of net: folds, with a row of cork floats across it
export function netHeap(kit, x, y, z, r = 0.55, h = 0.32, hex = 0x2c4a40) {
  const g = new THREE.SphereGeometry(1, 26, 9, 0, Math.PI * 2, 0, H), p = g.attributes.position;
  const wob = (a, b) => 0.82 + 0.12 * Math.sin(a * 5 + b * 7) + 0.09 * Math.sin(a * 11 - b * 13);
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)), u = p.getY(i), w = wob(a, u);
    p.setXYZ(i, p.getX(i) * r * w * 1.15, u * h * (0.75 + 0.35 * wob(a * 2, u + 2)), p.getZ(i) * r * w);
  }
  g.computeVertexNormals();
  kit.add('net', g, hex, x, y, z);
  for (let i = 0; i < 9; i++) {
    const t = i / 8 - 0.5;
    kit.add('paint', new THREE.CapsuleGeometry(0.035, 0.05, 3, 7), 0xb8632a, x + t * 1.5 * r, y + h * (0.98 - 3.2 * t * t) - 0.02, z + 0.14 * Math.sin(i * 1.9), 0, i * 0.7, H);
  }
}
