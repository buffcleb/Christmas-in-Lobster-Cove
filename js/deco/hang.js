// deco/hang.js — how a light string hangs. Bulbs sit on a wire held by hooks
// about a metre apart: the wire sags a little between them, no two gaps are
// quite the same, and no bulb is exactly in line. Also the kinds of bulb.
import * as THREE from 'three';

const fract = (v) => v - Math.floor(v);
export const chance = (a, b = 0) => fract(Math.sin(127.1 * a + 311.7 * b) * 43758.5453);

// zone: length of a bulb in metres, how round it is (0 a pointed cone, 1 a globe)
export const BULBS = {
  heroRoof: [0.085, 0], heroWindows: [0.05, 0.35], houseW: [0.06, 0.1], houseE1: [0.085, 0], houseE2: [0.05, 0.4],
  houseCW: [0.042, 0.7], houseGR: [0.05, 0.9], houseGM: [0.075, 0], houseNF: [0.06, 0.2], church: [0.042, 0.5],
  wharf: [0.085, 1], trapTree: [0.075, 0], trapTreeB: [0.075, 0], seawall: [0.095, 1], promenade: [0.09, 1], treeLights: [0.055, 0.1],
  lighthouse: [0.075, 0.8], lighthouseB: [0.075, 0.8], lanternLow: [0.07, 1], lanternHigh: [0.07, 1], keeper: [0.055, 0.2],
  boatKR: [0.075, 0], boatSL: [0.075, 0], boatGF: [0.075, 0],
};
export const bulbKind = (zone) => BULBS[zone] || [0.06, 0.3];

// bulbs from a to b, and the wire they hang on. sag: one swag of that depth;
// boats keep the single swag their masts are rigged for
export function hang(a, b, spacing, zone, sag) {
  const dir = new THREE.Vector3().subVectors(b, a), len = dir.length();
  const n = Math.max(2, Math.round(len / spacing));
  const flat = Math.hypot(dir.x, dir.z) / len, seed = 3.1 * a.x + 1.7 * a.y + 2.3 * a.z + b.y;
  const boat = zone.startsWith('boat'), one = sag !== undefined || boat;
  const hooks = one ? 1 : Math.max(1, Math.round(len / 1.1));
  const at = (s) => {
    const u = Math.min(hooks - 1e-6, s * hooks), k = Math.floor(u), f = u - k;
    const deep = sag ?? (boat ? Math.min(0.3, Math.max(0.04, len * 0.05))
      : flat * Math.min(1, len / hooks) * (0.025 + 0.055 * chance(seed, k)));
    const p = new THREE.Vector3().lerpVectors(a, b, s);
    p.y -= deep * 4 * f * (1 - f);
    return p;
  };
  const bulbs = [], [size] = bulbKind(zone);
  for (let i = 0; i <= n; i++) {
    const end = i === 0 || i === n;
    const s = end ? i / n : (i + 0.42 * (chance(seed, i + 9) - 0.5)) / n;
    const p = at(s);
    if (!end) p.y += 0.02 * (chance(seed, i + 50) - 0.5);
    bulbs.push([p, i / n]);
  }
  const wire = [], m = one ? Math.max(8, n) : Math.max(2, hooks * 5);
  for (let i = 0; i <= m; i++) wire.push(at(i / m).add(new THREE.Vector3(0, 0.75 * size, 0)));
  return { bulbs, wire };
}
