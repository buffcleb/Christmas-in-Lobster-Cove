// exterior.js — walls, foundations, gutters, chimneys (round 41):
// FINISH keeps one row per house so no two are kept alike; the builders
// below lay foundations, corner boards, gutters with downspouts and
// chimneys with crowns, pots and a snow cap. All sizes in metres.
import * as THREE from 'three';
import { bevelBox, bar, put } from './bevel.js';
import { bricks, painted } from './heroHouse.js';
import { chimneyTops } from './atmosphere.js';
import { snowSlab } from './snowShapes.js';

export const FINISH = {
  hero: { age: 0.25, chimney: 'brick', base: 'field', gutter: 0xd9dde1, sides: 'EW', end: 1, pots: 2 },
  W: { age: 0.65, chimney: 'brick', base: 'field', gutter: 0x3a3530, sides: 'NS', end: 1, pots: 1 },
  E1: { age: 0.30, chimney: 'lime', base: 'brick', gutter: 0xcfc9b8, sides: 'N', end: -1, pots: 1 },
  E2: { age: 0.95, chimney: 'field', base: 'field', gutter: 0x8b9298, sides: 'N', end: 1, pots: 0 },
  CW: { age: 0.35, chimney: 'brick', base: 'brick', gutter: 0x4f7a68, sides: 'NS', end: -1, pots: 2 },
  GR: { age: 0.40, chimney: 'brick', base: 'brick', gutter: 0xe0d6bd, sides: 'EW', end: 1, pots: 2 },
  GM: { age: 0.75, chimney: 'field', base: 'field', gutter: 0x2f332e, sides: 'E', end: -1, pots: 1 },
  NF: { age: 0.85, chimney: 'brick', base: 'field', gutter: 0x6a4a38, sides: 'W', end: 1, pots: 0 },
  C: { age: 0.20, base: 'field' },
};

// a masonry material: brick draws its own map; lime and field are painted
export function masonry(kind, top = 99) {
  const material = kind === 'brick'
    ? new THREE.MeshStandardMaterial({ map: bricks(), roughness: 0.95 })
    : painted(kind === 'lime' ? 0xb9b3a6 : 0x6b675f, 0.95);
  material.name = kind === 'field' ? 'field' : 'brick';
  material.userData.top = top;
  return material;
}

// the stone course under a house, with its capping trim
export function foundation(g, stone, trim, x0, x1, z0, z1, h = .36) {
  const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  put(g, bevelBox(w + .10, h, d + .10, .02), stone, cx, h / 2, cz);
  put(g, bevelBox(w + .13, .07, d + .13, .025), trim, cx, h + .03, cz);
}

// a corner board on its plinth, capped under the eave
export function cornerBoard(g, trim, x, z, y0, y1) {
  put(g, bevelBox(.17, y1 - y0, .17, .014), trim, x, (y0 + y1) / 2, z);
  put(g, bevelBox(.21, .2, .21, .014), trim, x, y0 + .1, z);
  put(g, bevelBox(.21, .09, .21, .02), trim, x, y1 - .12, z);
}

// a gutter run with straps, a downspout to the ground and two brackets;
// a and b share y; wall is the plane the downspout lands on
export function gutter(g, mat, a, b, end, wall) {
  put(g, bar(a, b, .062, 10), mat);
  const ux = b[0] - a[0], uz = b[2] - a[2];
  const L = Math.hypot(ux, uz);
  const dx = ux / L, dz = uz / L;
  for (let s = .4; s < L; s += 1.15) { // straps around the run
    put(g, bar([a[0] + dx * (s - .014), a[1], a[2] + dz * (s - .014)],
      [a[0] + dx * (s + .014), a[1], a[2] + dz * (s + .014)], .07, 10), mat);
  }
  const s = end > 0 ? L - .55 : .55; // the downspout takes the low end
  const x = a[0] + dx * s, z = a[2] + dz * s, y = a[1];
  const wx = ux ? x : wall, wz = ux ? wall : z; // (ux is exactly 0 along z)
  const ox = Math.sign(x - wx), oz = Math.sign(z - wz);
  const pts = [[x, y - .03, z], [x, y - .14, z], [wx, y - .42, wz], [wx, .34, wz], [wx + .2 * ox, .2, wz + .2 * oz]];
  for (let k = 0; k < 4; k++) put(g, bar(pts[k], pts[k + 1], .036, 8), mat);
  for (const h of [.28, .72]) put(g, bevelBox(.11, .03, .11, .008), mat, wx, .34 + (y - .8) * h, wz);
}

// the chimney: shaft, three-step crown, dark cap, clay pots, snow, smoke top
export function chimney(g, mats, x, z, footY, topY, pots) {
  const h = topY - .3 - footY;
  put(g, bevelBox(.84, h, .84, .012), mats.brick, x, footY + h / 2, z).receiveShadow = true;
  put(g, bevelBox(.92, .075, .92, .01), mats.brick, x, topY - .262, z);
  put(g, bevelBox(1, .15, 1, .01), mats.brick, x, topY - .15, z);
  put(g, bevelBox(.92, .075, .92, .01), mats.brick, x, topY - .037, z);
  put(g, bevelBox(.86, .07, .86, .03), mats.dark, x, topY + .02, z);
  for (let k = 0; k < pots; k++) {
    const px = x + (pots === 1 ? 0 : k ? .2 : -.2);
    put(g, new THREE.CylinderGeometry(.115, .14, .36, 12), mats.clay, px, topY + .2, z);
    put(g, new THREE.CylinderGeometry(.14, .14, .05, 12), mats.clay, px, topY + .38, z);
  }
  // round 45: two drifts on the cap, north and south of the pots
  put(g, snowSlab(.96, .13, .3), mats.snow, x - .02, topY + .1, z - .33, false);
  put(g, snowSlab(.7, .1, .28), mats.snow, x - .12, topY + .09, z + .33, false);
  chimneyTops.push([x, topY + (pots ? .42 : .08), z]);
}
