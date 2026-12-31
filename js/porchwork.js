// porchwork.js — posts, braces, balustrades, decks, steps and columns, shared
// by the hero house, the town houses and the west houses; merged by the caller.
import * as THREE from 'three';
import { bevelBox, bar, put } from './bevel.js';

// post: turned | square | tapered; brace: knee braces under the beam;
// rail: turned | square balusters; door: six | four | glazed | light;
// head: flat | pediment; hand: iron handrail beside the steps
export const PORCH = {
  hero: { post: 'turned', brace: true, rail: 'turned', door: 'glazed', head: 'pediment', hand: 0 },
  W: { post: 'square', brace: false, rail: 'square', door: 'six', head: 'flat', hand: 1 },
  E1: { post: 'tapered', brace: false, rail: 'square', door: 'six', head: 'pediment', hand: 0 },
  E2: { post: 'square', brace: true, rail: 'turned', door: 'four', head: 'flat', hand: -1 },
  CW: { post: 'turned', brace: true, rail: 'turned', door: 'light', head: 'flat', hand: 2 },
  GR: { door: 'six', head: 'flat', hand: 0 },
  GM: { post: 'tapered', brace: false, rail: 'square', door: 'light', head: 'flat', hand: 1 },
  NF: { post: 'square', brace: true, rail: 'square', door: 'four', head: 'flat', hand: 0 },
};

const lathe = (pts, n = 12) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);

// one porch post from y0, H tall
export function post(g, mat, style, x, y0, z, H) {
  const at = (geo, y) => put(g, geo, mat, x, y0 + y, z);
  at(bevelBox(0.2, 0.09, 0.2, 0.012), 0.045);
  at(bevelBox(0.2, 0.07, 0.2, 0.016), H - 0.035);
  if (style === 'turned') {
    at(bevelBox(0.14, 0.82, 0.14, 0.012), 0.5);
    at(bevelBox(0.14, 0.3, 0.14, 0.012), H - 0.22);
    const a = 0.91, b = H - 0.37;
    at(lathe([[0.068, a], [0.045, a + 0.03], [0.068, a + 0.07], [0.05, a + 0.11], [0.066, a + 0.3],
      [0.052, b - 0.14], [0.046, b - 0.11], [0.066, b - 0.07], [0.045, b - 0.03], [0.068, b]]), 0);
  } else if (style === 'tapered') {
    const c = new THREE.CylinderGeometry(0.075 * Math.SQRT2, 0.1 * Math.SQRT2, H - 0.16, 4, 1).toNonIndexed();
    c.rotateY(Math.PI / 4); c.computeVertexNormals();
    at(c, H / 2);
    at(bevelBox(0.18, 0.03, 0.18, 0.01), H - 0.2);
  } else {
    at(bevelBox(0.135, H - 0.1, 0.135, 0.022), H / 2);
    at(bevelBox(0.17, 0.03, 0.17, 0.01), H - 0.24);
    at(bevelBox(0.17, 0.03, 0.17, 0.01), 0.86);
  }
}

// a knee brace from a post to the beam above it; s = -1 or 1 along x
export function brace(g, mat, x, y, z, s) {
  const c = bevelBox(0.07, 0.52, 0.06, 0.01);
  c.rotateZ(-s * Math.PI / 4);
  put(g, c, mat, x + s * 0.21, y - 0.2, z);
}

// a balustrade between x0 and x1 with newels at the ends named in caps
export function balustrade(g, mats, style, x0, x1, z, y0, caps = []) {
  const L = x1 - x0, mid = (x0 + x1) / 2, T = mats.white;
  put(g, bevelBox(L + 0.1, 0.06, 0.07, 0.01), T, mid, y0 + 0.1, z);
  put(g, bevelBox(L + 0.12, 0.05, 0.12, 0.018), T, mid, y0 + 0.73, z);
  put(g, bevelBox(L + 0.1, 0.05, 0.06, 0.01), T, mid, y0 + 0.685, z);
  put(g, bevelBox(L + 0.04, 0.04, 0.1, 0.015), mats.snow, mid, y0 + 0.772, z, false);
  const n = Math.max(3, Math.round(L / 0.125));
  for (let i = 0; i < n; i++) {
    const x = x0 + (i + 0.5) / n * L;
    if (style === 'turned') {
      put(g, lathe([[0.02, 0.12], [0.012, 0.2], [0.024, 0.32], [0.012, 0.5], [0.02, 0.56], [0.018, 0.67]], 6), T, x, y0, z);
    } else put(g, new THREE.BoxGeometry(0.032, 0.56, 0.032), T, x, y0 + 0.4, z);
  }
  for (const x of caps) {
    put(g, bevelBox(0.13, 0.86, 0.13, 0.014), T, x, y0 + 0.43, z);
    put(g, bevelBox(0.18, 0.04, 0.18, 0.012), T, x, y0 + 0.88, z);
    put(g, new THREE.SphereGeometry(0.055, 10, 8), T, x, y0 + 0.945, z);
  }
}

// deck: boards with gaps, a skirt board and a nosing; top at y .25
export function deck(g, mats, cx, z0, w, d) {
  const n = Math.round(w / 0.145);
  for (let i = 0; i < n; i++) {
    put(g, bevelBox(w / n - 0.008, 0.035, d + 0.04, 0.006), mats.deck, cx - w / 2 + (i + 0.5) * w / n, 0.2325, z0 + d / 2, false).receiveShadow = true;
  }
  put(g, bevelBox(w - 0.04, 0.215, d - 0.03, 0.01), mats.white, cx, 0.1075, z0 + d / 2);
}

// two steps down from the deck edge z (towards -z): treads with a nosing,
// white risers, side blocks; hand: 0 none, -1/1 one rail, 2 both
export function steps(g, mats, cx, z, w, hand = 0) {
  for (const [y, dz, ww] of [[0.17, 0.14, w], [0.085, 0.42, w + 0.2]]) {
    put(g, bevelBox(ww - 0.06, y - 0.03, 0.29, 0.008), mats.white, cx, (y - 0.03) / 2, z - dz);
    put(g, bevelBox(ww, 0.035, 0.34, 0.012), mats.step, cx, y - 0.0175, z - dz - 0.015).receiveShadow = true;
    // trodden snow: left on both sides of the tread, worn off in the middle
    for (const s of [-1, 1]) {
      const sw = ww * (s < 0 ? 0.27 : 0.33);
      put(g, bevelBox(sw, 0.036, 0.25, 0.014), mats.snow, cx + s * (ww - sw) / 2, y + 0.012, z - dz, false);
    }
  }
  const iron = mats.dark;
  for (const s of [-1, 1]) {
    if (hand !== 2 && hand !== s) continue;
    const x = cx + s * (w / 2 - 0.06), a = [x, 0.97, z - 0.5], b = [x, 1.12, z + 0.06];
    put(g, bar([x, 0.05, z - 0.5], a, 0.016, 6), iron);
    put(g, bar([x, 0.25, z + 0.06], b, 0.016, 6), iron);
    put(g, bar(a, b, 0.02, 6), iron);
    put(g, bar([x, 0.9, z - 0.62], a, 0.018, 6), iron);
    put(g, bar([x, 0.5, z - 0.5], [x, 0.65, z + 0.06], 0.011, 6), iron);
  }
}

// a round Greek column with a swelling shaft, from y0, H tall
export function column(g, mat, x, y0, z, H, r = 0.15) {
  put(g, bevelBox(0.42, 0.09, 0.42, 0.012), mat, x, y0 + 0.045, z);
  put(g, bevelBox(0.42, 0.09, 0.42, 0.012), mat, x, y0 + H - 0.045, z);
  put(g, lathe([[r * 1.3, 0.09], [r * 1.36, 0.12], [r * 1.25, 0.16], [r * 1.02, 0.19], [r, 0.25], [r * 0.99, H * 0.4],
    [r * 0.93, H * 0.7], [r * 0.83, H - 0.27], [r * 0.95, H - 0.25], [r * 0.83, H - 0.22], [r * 0.85, H - 0.17],
    [r * 1.2, H - 0.09]], 20), mat, x, y0, z);
}
