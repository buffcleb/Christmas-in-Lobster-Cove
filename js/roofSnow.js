// roofSnow.js — the snow a roof slope carries, shaped by slope and wind.
// Thin at the ridge, deepest near the eave, deeper on the lee side, with a
// rounded overhang along the eave and places where a piece has slid off.
import * as THREE from 'three';
import { snowNoise } from './snowShapes.js';

const ease = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const dome = (t) => { t = 1 - Math.min(1, Math.max(0, t)); return Math.sqrt(1 - t * t); };

export const WIND = [0.8, -0.6]; // blows toward +x, -z: the harbour side drifts deep

let seed = 0;
// eave, ridge: middle of the slope's lower and upper edge, on top of the
// shingles; span: width of the slope; h: mean depth. World-axis geometry.
export function roofSnow(eave, ridge, span, h = 0.25) {
  const k = (seed += 1) * 7.31;
  const d = new THREE.Vector3(...eave).sub(new THREE.Vector3(...ridge));
  const L = d.length(); d.divideScalar(L);
  const S = new THREE.Vector3(-d.z, 0, d.x).normalize(); // along the eave
  const N = new THREE.Vector3().crossVectors(S, d);
  const flat = Math.hypot(d.x, d.z);
  const lee = (d.x * WIND[0] + d.z * WIND[1]) / flat, side = S.x * WIND[0] + S.z * WIND[1];

  const across = [0, 0.03, 0.09, 0.18];
  const n = Math.max(3, Math.min(30, Math.round((span - 0.36) / 0.34)));
  for (let i = 1; i < n; i++) across.push(0.18 + (span - 0.36) * i / n);
  across.push(span - 0.18, span - 0.09, span - 0.03, span);
  const rows = Math.max(4, Math.min(12, Math.round(L / 0.4)));

  const pos = [], idx = [];
  const p = new THREE.Vector3();
  let R = 0;
  for (const c of across) {
    const s = c - span / 2, rim = dome(Math.min(c, span - c) / 0.18);
    const slip = ease((snowNoise(0.55 * s + k, 3.7) - (lee > 0 ? 0.76 : 0.66)) / 0.16);
    const over = 0.03 + (0.06 + 0.03 * lee) * snowNoise(1.3 * s + k, 8.1);
    const end = L + over - Math.min(1.1, 0.35 * L) * slip * (0.6 + 0.8 * snowNoise(2.3 * s + k, 1.9));
    const depth = (a) => {
      const n1 = snowNoise(0.55 * s + k, 0.7 * a), n2 = snowNoise(1.9 * s + k, 1.5 * a + 5);
      const t = h * (0.5 + 0.7 * a / L) * (1 + 0.35 * lee) * (0.45 + 1.1 * n1)
        * (1 + 0.5 * side * s / span) + 0.13 * (n2 - 0.5);
      return Math.max(0.012, t * (0.3 + 0.7 * ease((a + 0.2 + 0.2 * lee) / 0.7))) * rim;
    };
    const line = [];
    for (let r = 0; r < rows; r++) { const a = (end - 0.2) * r / rows; line.push([a, depth(a)]); }
    const D = depth(end);
    for (const [back, f] of [[0.2, 1], [0.1, 0.9], [0.035, 0.68], [0, 0.4]]) line.push([end - back, D * f]);
    line.push([end - 0.012, -0.03 * rim], [end - 0.09, -0.02]);
    R = line.length;
    for (const [a, y] of line) {
      p.set(...ridge).addScaledVector(d, a).addScaledVector(S, s).addScaledVector(N, y - 0.01);
      pos.push(p.x, p.y, p.z);
    }
  }
  for (let i = 0; i < across.length - 1; i++) for (let r = 0; r < R - 1; r++) {
    const a = i * R + r, b = a + R;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
