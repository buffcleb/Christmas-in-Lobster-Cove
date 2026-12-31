// story/yard.js — what stands in the yards: a wood rack, field-stone walls, an
// upturned dory. Used like pieces.js; buckets wood, stone, snow.
import * as THREE from 'three';
import { bevelBox } from '../bevel.js';
import { skin } from '../harbor/kit.js';
import { snowSlab, snowNoise } from '../snowShapes.js';
import { dice } from './pieces.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const rod = (r0, r1, h, n = 8) => new THREE.CylinderGeometry(r0, r1, h, n);
const H = Math.PI / 2;

// split logs under a lean-to of boards
export function woodRack(kit, x, y, z, ry, w = 1.8) {
  kit.within(x, y, z, ry, () => {
    for (const s of [-1, 1]) for (const c of [-0.2, 0.2]) kit.add('wood', bevelBox(0.08, c < 0 ? 1.2 : 1.34, 0.08, 0.01), 0x584833, s * (w / 2 + 0.05), 0.62, c);
    kit.add('wood', box(w + 0.4, 0.03, 0.72), 0x4b3f30, 0, 1.3, 0, -0.17);
    kit.add('snow', snowSlab(w + 0.38, 0.13, 0.7), 0xffffff, 0, 1.38, 0, -0.17);
    for (let r = 0, i = 0; r < 6; r++) for (let a = -w / 2 + 0.09 + 0.08 * (r % 2); a < w / 2 - 0.05; a += 0.172, i++) {
      if (r === 5 && dice(i, 2) < 0.45) continue; // some already burnt
      const k = 0.075 + 0.018 * dice(i, 1);
      kit.add('wood', rod(k, k, 0.42 + 0.05 * dice(i, 4), dice(i, 3) < 0.5 ? 3 : 7).rotateX(H).rotateZ(6 * dice(i, 5)),
        (px, py, pz) => new THREE.Color(0x8a6a45).multiplyScalar(0.6 + 0.5 * dice(i, 6)).toArray(), a, 0.12 + 0.165 * r, 0.03 * (dice(i, 7) - 0.5));
    }
  });
}
// snow lying along something narrow: round on top, uneven, thin at the ends
function snowRidge(L, w, h, id) {
  const rows = [], n = Math.ceil(L / 0.14);
  for (let i = 0; i <= n; i++) {
    const x = L * i / n, k = (0.65 + 0.7 * snowNoise(1.3 * x + id, 4)) * Math.min(1, 0.25 + 3 * Math.min(i, n - i) / n * L);
    rows.push(Array.from({ length: 9 }, (_, j) => {
      const a = Math.PI * j / 8, m = 0.9 + 0.25 * snowNoise(4 * x + id, j);
      return [x, h * k * Math.sin(a) * m - 0.03 * Math.abs(Math.cos(a)), 0.5 * w * (0.8 + 0.2 * k) * Math.cos(a) * m];
    }));
  }
  const g = skin(rows); g.computeVertexNormals();
  return g;
}
// a low field-stone wall from a to b, a stone or two fallen, snow along the top
export function stoneWall(kit, [ax, az], [bx, bz], tall = 0.5) {
  const L = Math.hypot(bx - ax, bz - az), ry = Math.atan2(-(bz - az), bx - ax), id = ax * 3.1 + az;
  kit.within(ax, 0, az, ry, () => {
    const stone = (x, y, z, w, h, d, i) => {
      const g = new THREE.IcosahedronGeometry(0.5, 1), p = g.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const v = new THREE.Vector3().fromBufferAttribute(p, k), n = 0.86 + 0.34 * snowNoise(2.3 * v.x + i * 3, 2.3 * v.y + 2 * v.z + i);
        p.setXYZ(k, Math.sign(v.x) * Math.min(0.5, 1.25 * Math.abs(v.x)) * n * w, Math.sign(v.y) * Math.min(0.5, 1.35 * Math.abs(v.y)) * n * h, Math.sign(v.z) * Math.min(0.5, 1.25 * Math.abs(v.z)) * n * d);
      }
      g.computeVertexNormals();
      const c = new THREE.Color([0x9a9da2, 0x83878e, 0xa8a294, 0x8f8a80][Math.floor(4 * dice(i, 9))]).multiplyScalar(0.8 + 0.4 * dice(i, 8));
      kit.add('stone', g, c.getHex(), x, y, z, 0.1 * (dice(i, 3) - 0.5), 0.3 * (dice(i, 4) - 0.5), 0.12 * (dice(i, 5) - 0.5));
    };
    let i = Math.floor(40 * dice(id));
    let y = 0;
    for (let row = 0; y < tall - 0.1; row++) {
      const h = 0.2 + 0.05 * dice(row, id);
      for (let x = 0.15 * (row % 2); x < L;) { const w = 0.3 + 0.3 * dice(++i, 1); stone(x + w / 2, y + h / 2 - 0.02, 0.05 * (dice(i, 2) - 0.5), w * 1.2, h * 1.35, 0.42 - 0.05 * row, i); x += w; }
      y += h;
    }
    stone(L + 0.35, 0.08, -0.3, 0.32, 0.2, 0.28, i + 7);
    kit.add('snow', snowRidge(L, 0.46, 0.17, id), 0xffffff, 0, y - 0.05, 0);
  });
}
// an upturned dory on two trestles, put up for the winter
export function dory(kit, x, y, z, ry, hex = 0x4d6b5e) {
  kit.within(x, y, z, ry, () => {
    const rows = [], N = 16;
    for (let i = 0; i <= N; i++) {
      const s = i / N * 2 - 1, k = Math.sqrt(Math.max(0, 1 - Math.abs(s) ** 2.6)), w = 0.66 * k + 0.02, b = 0.36 * k + 0.01, r = 0.09 * s * s;
      rows.push([[-w, 0.55 - r, s * 2.1], [-(w + b) / 2 - 0.05 * k, 0.74 - r, s * 2.03], [-b, 0.95 - r, s * 1.92], [b, 0.95 - r, s * 1.92], [(w + b) / 2 + 0.05 * k, 0.74 - r, s * 2.03], [w, 0.55 - r, s * 2.1]]);
    }
    const g = new THREE.BufferGeometry(), pos = rows.flat(2), idx = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < 5; j++) { const a = i * 6 + j; idx.push(a, a + 1, a + 6, a + 1, a + 7, a + 6, a, a + 6, a + 1, a + 1, a + 6, a + 7); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const flat = g.toNonIndexed(); flat.computeVertexNormals();
    kit.add('wood', flat, (px, py) => new THREE.Color(py > y + 0.72 ? hex : 0xb9b3a2).toArray());
    for (const s of [-1, 1]) {
      kit.add('wood', bevelBox(1.5, 0.08, 0.1, 0.01), 0x5a4a36, 0, 0.5, s * 1.05);
      for (const a of [-1, 1]) for (const c of [-1, 1]) kit.add('wood', bevelBox(0.06, 0.55, 0.06, 0.008), 0x5a4a36, a * 0.6, 0.24, s * 1.05 + c * 0.13, c * 0.3);
    }
    kit.add('snow', snowSlab(0.66, 0.12, 2.9), 0xffffff, 0, 0.97, 0);
  });
}
