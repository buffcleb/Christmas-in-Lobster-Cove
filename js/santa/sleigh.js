// santa/sleigh.js — the sleigh, the sack and Santa himself. Runners on y 0,
// the front towards +x, 2.9 m long.
import * as THREE from 'three';
import { bevelBox } from '../bevel.js';
import { loft, cord } from './loft.js';

const RED = 0x7d120e, GOLD = 0xc2933c, WHITE = 0xe6e2da, SUIT = 0x96130f, H = Math.PI / 2;

// the outline of a side panel: a high back, a low waist, a curled front
function side() {
  const s = new THREE.Shape();
  s.moveTo(-1.05, 0.38);
  s.bezierCurveTo(-1.32, 0.55, -1.36, 1.05, -1.42, 1.42);
  s.bezierCurveTo(-1.02, 1.42, -0.92, 1.02, -0.45, 0.93);
  s.bezierCurveTo(0.05, 0.84, 0.42, 0.80, 0.72, 0.98);
  s.bezierCurveTo(0.92, 1.12, 1.18, 1.30, 1.36, 1.16);
  s.bezierCurveTo(1.42, 0.78, 1.12, 0.40, 0.72, 0.38);
  s.lineTo(-1.05, 0.38);
  return s;
}
export function sleighBody(kit) {
  const panel = side(), edge = panel.getPoints(14).slice(15, 57);
  for (const s of [-1, 1]) {
    kit.add('paint', new THREE.ExtrudeGeometry(panel, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 14 }), RED, 0, 0, s * 0.52 - 0.025);
    kit.add('gold', cord(edge.filter((_, i) => i % 3 === 0).map((p) => [p.x, p.y, s * 0.52]), 0.028, 8, 2), GOLD);
    // a scroll painted on the side
    kit.add('gold', cord(Array.from({ length: 16 }, (_, i) => { const t = i * 0.42, r = 0.17 - 0.0095 * i; return [-0.72 + r * Math.cos(t + 2.4), 0.72 + r * Math.sin(t + 2.4), s * 0.567]; }), 0.011, 5, 2), GOLD);
    kit.add('gold', cord([[-0.60, 0.60, s * 0.567], [-0.2, 0.62, s * 0.567], [0.3, 0.56, s * 0.567], [0.75, 0.68, s * 0.567], [0.95, 0.88, s * 0.567]], 0.011, 5), GOLD);
    // the runner, curling up in front, on three bowed stays
    kit.add('gold', cord([[-1.45, 0.05, s * 0.44], [-1.0, 0.0, s * 0.44], [0.6, 0.0, s * 0.44], [1.25, 0.06, s * 0.44], [1.66, 0.34, s * 0.44], [1.72, 0.68, s * 0.44], [1.52, 0.80, s * 0.44], [1.42, 0.66, s * 0.44]], 0.032, 8, 8), GOLD);
    for (const x of [-0.85, 0, 0.75]) kit.add('gold', cord([[x - 0.06, 0, s * 0.44], [x + 0.05, 0.2, s * 0.48], [x, 0.42, s * 0.44]], 0.021, 7), GOLD);
  }
  // floor, curved back, curved front, seat
  const sheet = (pts) => { for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [c, d] = pts[i], l = Math.hypot(c - a, d - b); kit.add('paint', new THREE.BoxGeometry(l + 0.02, 0.05, 1.02), RED, (a + c) / 2, (b + d) / 2, 0, 0, 0, Math.atan2(d - b, c - a)); } };
  sheet([[-1.40, 1.38], [-1.33, 1.0], [-1.22, 0.62], [-1.05, 0.41], [0.72, 0.41], [1.02, 0.52], [1.22, 0.75], [1.34, 1.13]]);
  kit.add('cloth', bevelBox(0.55, 0.16, 0.98, 0.05), 0x3a0c0a, -0.12, 0.74, 0);
  kit.add('cloth', bevelBox(0.14, 0.62, 0.98, 0.05), 0x3a0c0a, -0.42, 1.0, 0, 0, 0, 0.14);
  // a lantern on the tail
  kit.add('gold', cord([[-1.40, 1.36, 0.3], [-1.55, 1.46, 0.3], [-1.62, 1.38, 0.3]], 0.012, 5), GOLD);
  kit.add('lamp', new THREE.CylinderGeometry(0.055, 0.065, 0.16, 8), 0xffffff, -1.62, 1.26, 0.3);
  kit.add('gold', new THREE.ConeGeometry(0.09, 0.08, 8), GOLD, -1.62, 1.375, 0.3);
}
export function sack(kit) {
  // a full sack, tied at the neck, and parcels beside it
  const g = new THREE.SphereGeometry(0.5, 22, 16), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.07 * Math.sin(7 * x + 3 * y) * Math.cos(6 * z - 2 * y);
    p.setXYZ(i, x * k * 0.82, y * k * 1.02, z * k * 0.92);
  }
  g.computeVertexNormals();
  kit.add('cloth', g, 0x5b4128, -0.88, 1.12, 0.02);
  kit.add('cloth', new THREE.CylinderGeometry(0.17, 0.10, 0.2, 12, 1), 0x5b4128, -0.92, 1.68, 0.02, 0, 0, 0.15);
  kit.add('strap', new THREE.TorusGeometry(0.115, 0.022, 6, 14), 0x8c1a14, -0.91, 1.59, 0.02, H);
  const parcel = (x, y, z, w, h, d, hex, band, ry) => kit.within(x, y, z, ry, () => {
    kit.add('cloth', bevelBox(w, h, d, 0.012), hex);
    kit.add('cloth', new THREE.BoxGeometry(w + 0.008, h + 0.008, 0.04), band);
    kit.add('cloth', new THREE.BoxGeometry(0.04, h + 0.008, d + 0.008), band);
  });
  parcel(-0.98, 1.36, -0.36, 0.30, 0.26, 0.26, 0x1f5a37, 0xd6b45a, 0.4);
  parcel(-0.76, 1.42, 0.38, 0.24, 0.30, 0.22, 0x9b2a24, 0xe5ded0, -0.3);
  parcel(-1.12, 1.44, 0.34, 0.24, 0.20, 0.24, 0x2c4a78, 0xe5ded0, 0.7);
}
export function santa(kit) {
  // coat, belt, fur; he sits at x -0.1, leaning a little back
  kit.add('cloth', loft([[-0.10, 0.78, 0.33, 0.35], [-0.10, 0.95, 0.36, 0.38], [-0.12, 1.12, 0.345, 0.365], [-0.15, 1.30, 0.28, 0.315], [-0.17, 1.44, 0.20, 0.25], [-0.17, 1.53, 0.12, 0.15]], 20), SUIT);
  kit.add('strap', loft([[-0.10, 0.955, 0.372, 0.392], [-0.105, 1.035, 0.368, 0.388]], 20), 0x0e0c0b);
  kit.add('gold', bevelBox(0.03, 0.10, 0.13, 0.01), GOLD, 0.262, 0.995, 0);
  kit.add('fur', loft([[0.185, 1.03, 0.03, 0.05], [0.15, 1.2, 0.035, 0.05], [0.06, 1.42, 0.035, 0.05]], 8), WHITE);
  for (const s of [-1, 1]) {
    // knees and boots
    kit.add('cloth', loft([[-0.02, 0.86, 0.14, 0.13], [0.24, 0.88, 0.135, 0.125], [0.44, 0.83, 0.115, 0.11], [0.52, 0.70, 0.10, 0.10]], 12, s * 0.17), SUIT);
    kit.add('strap', loft([[0.50, 0.74, 0.115, 0.11], [0.54, 0.58, 0.095, 0.09], [0.58, 0.49, 0.085, 0.085], [0.70, 0.475, 0.055, 0.07]], 10, s * 0.17), 0x0e0c0b);
    // arms held out to the reins
    const arm = [[-0.16, 1.39, 0.29], [-0.06, 1.20, 0.40], [0.12, 1.13, 0.37], [0.30, 1.19, 0.27]].map(([x, y, z]) => [x, y, s * z]);
    kit.add('cloth', cord(arm, 0.088, 10), SUIT);
    kit.add('cloth', new THREE.SphereGeometry(0.115, 10, 8), SUIT, -0.16, 1.39, s * 0.27);
    kit.add('fur', new THREE.SphereGeometry(0.108, 10, 8).scale(0.6, 1, 1), WHITE, 0.30, 1.19, s * 0.27, 0, s * 0.4);
    kit.add('strap', new THREE.SphereGeometry(0.072, 10, 8), 0x14110f, 0.38, 1.205, s * 0.24);
  }
  // head, beard, moustache, hat
  kit.add('skin', new THREE.SphereGeometry(0.15, 16, 12).scale(0.95, 1.08, 0.92), 0xc98a68, -0.13, 1.68, 0);
  kit.add('skin', new THREE.SphereGeometry(0.032, 8, 6), 0xc4745a, 0.015, 1.675, 0);
  for (const s of [-1, 1]) {
    kit.add('skin', new THREE.SphereGeometry(0.014, 6, 5), 0x0a0807, 0.0, 1.72, s * 0.05);
    kit.add('fur', new THREE.SphereGeometry(0.045, 8, 6).scale(0.7, 0.55, 1.4), WHITE, 0.005, 1.64, s * 0.05, s * 0.35);
  }
  kit.add('fur', loft([[-0.055, 1.66, 0.12, 0.145], [-0.015, 1.57, 0.12, 0.15], [0.01, 1.46, 0.10, 0.125], [0.02, 1.35, 0.05, 0.06]], 14), WHITE);
  kit.add('fur', new THREE.SphereGeometry(0.15, 12, 10), WHITE, -0.17, 1.655, 0);
  kit.add('fur', new THREE.TorusGeometry(0.145, 0.042, 8, 20), WHITE, -0.14, 1.77, 0, H, 0.12);
  kit.add('cloth', loft([[-0.14, 1.77, 0.142, 0.142], [-0.17, 1.88, 0.115, 0.115], [-0.25, 1.98, 0.08, 0.08], [-0.37, 2.01, 0.048, 0.048], [-0.47, 1.95, 0.022, 0.022]], 14), SUIT);
  kit.add('fur', new THREE.SphereGeometry(0.058, 10, 8), WHITE, -0.49, 1.92, 0);
}
