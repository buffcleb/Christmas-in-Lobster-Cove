// people/defs.js — shared helpers + palette for the bundled-up townsfolk
// (round 13 job: people). Vertex colours are baked at creation and never
// recoloured after, same rule as the lighthouse. Everything is built around
// the origin with the feet at y = 0 and the person facing −z (north, the
// postcard side); placement rotates and translates from there.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ---- coat profile: taper at the waist, flare at the hem, per coat style ----
const V2 = (r, y) => new THREE.Vector2(r, y);
export function coatProfile(coat, R, s) {
  if (coat === 'oilskin') return [V2(R(0.26), 0.34 * s), V2(R(0.23), 0.60 * s), V2(R(0.18), 0.98 * s),
    V2(R(0.21), 1.20 * s), V2(R(0.185), 1.30 * s), V2(R(0.165), 1.38 * s), V2(R(0.10), 1.45 * s),
    V2(R(0.06), 1.49 * s), V2(0, 1.51 * s)];
  if (coat === 'red') return [V2(R(0.27), 0.42 * s), V2(R(0.22), 0.72 * s), V2(R(0.175), 0.98 * s),
    V2(R(0.215), 1.20 * s), V2(R(0.185), 1.30 * s), V2(R(0.165), 1.38 * s), V2(R(0.10), 1.45 * s),
    V2(R(0.06), 1.49 * s), V2(0, 1.51 * s)];
  return [V2(R(0.25), 0.46 * s), V2(R(0.22), 0.72 * s), V2(R(0.17), 0.98 * s),
    V2(R(0.21), 1.20 * s), V2(R(0.185), 1.30 * s), V2(R(0.165), 1.38 * s), V2(R(0.10), 1.45 * s),
    V2(R(0.06), 1.49 * s), V2(0, 1.51 * s)];
}

// ---- geometry helpers (same shape as lighthouse/defs.js) ----
export function colorize(geo, hex, mul = 1) {
  if (typeof hex !== 'number' || !Number.isFinite(hex)) {
    throw new Error('colorize: expected a hex number, got ' + hex);
  }
  const c = new THREE.Color(hex);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r * mul; arr[i * 3 + 1] = c.g * mul; arr[i * 3 + 2] = c.b * mul;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

// rotate (euler xyz) then translate, returning the geometry
export function bake(geo, pos, rot = null) {
  if (rot) geo.rotateX(rot[0]), geo.rotateY(rot[1]), geo.rotateZ(rot[2]);
  geo.translate(pos[0], pos[1], pos[2]);
  return geo;
}

export function merge(list) {
  return mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)), false);
}

// ---- the palette: New England winter clothes ----
export const COATS = {
  plaid: 0x7a2e28,   // dark red wool, banded below into a tartan read
  navy: 0x2a3550,    // pea coat
  oilskin: 0xd9a520, // yellow oilskin (the lobsterman)
  red: 0x9c2f26,     // parka
  green: 0x3a5240,
  charcoal: 0x3c4048,
  mustard: 0xb8862d,
};
export const PANTS = [0x2c3038, 0x3a3226, 0x26303e];
export const BOOTS = [0x1e1a16, 0x4a3428];
export const SKINS = [0xe8b89a, 0xd9a07a, 0xc08858, 0x8a5a3a, 0xf0c8a8];
export const HATCOLS = [0xa03028, 0x2e5238, 0x2a3550, 0xc8952d, 0x7a2e28];
export const SCARVES = [0xa03028, 0xd9a520, 0x3a5240, 0xc8b89a, 0x2a3550];
export const MITTENS = [0xa03028, 0xc8952d, 0x2e5238, 0x3c4048];

// Tartan read without a texture. The coat arrives indexed; convert to
// non-indexed FIRST. Both emitters used here (LatheGeometry, CylinderGeometry;
// index order verified against the three r160 sources) push triangles in
// per-quad pairs, so triangles (2q, 2q+1) are the two halves of ONE quad.
// The whole quad gets one flat square from whole-number grid coords —
// segment around the axis + row up the axis — so the halves can never
// disagree (colouring per triangle centre split quads whose two triangles
// fell on different rows, turning the checks into slanted zebra at the
// waist). Parity alternation makes every edge-adjacent check differ.
// rows = quad rows up the axis: lathe coat gets profile.length − 1
// (densified ~0.15 m apart), sleeves get their heightSegments.
// segPerCheck = radial segments sharing one check column: the 24-segment
// coat passes 2 (12 checks around, each two segments wide); the 12-segment
// sleeves pass 1. Returns the (possibly new) geometry.
export function plaidBands(geo, rows, segPerCheck = 1) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  const red = new THREE.Color(0x8a2e26);
  const black = new THREE.Color(0x241e1c);
  for (let q = 0; q * 6 < n; q++) {
    const seg = Math.floor(q / rows);
    const row = q % rows;
    const c = (Math.floor(seg / segPerCheck) + row) % 2 === 0 ? red : black;
    for (let k = q * 6; k < q * 6 + 6; k++) {
      arr[k * 3] = c.r; arr[k * 3 + 1] = c.g; arr[k * 3 + 2] = c.b;
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

// Collinear points every ~step along a lathe profile: more height steps for
// the plaid rows without moving the silhouette (the lathe is a polyline, so
// points on the lines between the originals keep the shape exactly).
export function densifyProfile(profile, step) {
  const out = [profile[0]];
  for (let i = 1; i < profile.length; i++) {
    const a = profile[i - 1], b = profile[i];
    const dy = b.y - a.y;
    const n = Math.floor(dy / step);
    for (let k = 1; k <= n; k++) {
      const t = k / (n + 1);
      out.push(new THREE.Vector2(a.x + (b.x - a.x) * t, a.y + dy * t));
    }
    out.push(b);
  }
  return out;
}

// winter-coat width factor: bodies are ~27% wider and deeper than the old
// mannequin radii. Instanced limb pivots must use the same factor.
export const COAT_W = 1.27;

// deterministic per-person rng so a reload places the same townsfolk
export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
