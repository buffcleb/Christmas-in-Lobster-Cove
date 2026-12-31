// people/details.js — coat-surface details (round 18 step 3). Everything here
// is placed through coatPoint, which reproduces the coat's own shape (the
// lathe scaled 1.06 sideways, depth 0.76 above the waist easing linearly to
// dHem at the hem for walkers, plus the folds below the waist), so details
// sit 0.003 in front of the surface and tilt with it. All geometries merge
// into the body: no new draw calls.
import * as THREE from 'three';
import { colorize, bake } from './defs.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// lathe radius at height y, linear along the profile polyline; throws outside.
// The tolerance covers Float32 geometry vertices rounding just past the ends.
function latheR(profile, y) {
  const y0 = profile[0].y, y1 = profile[profile.length - 1].y;
  if (y < y0 - 1e-5 || y > y1 + 1e-5) {
    throw new Error(`coatPoint: y ${y.toFixed(3)} outside the coat profile`);
  }
  const yy = clamp(y, y0, y1);
  for (let k = 0; k < profile.length - 1; k++) {
    const a = profile[k], c = profile[k + 1];
    if (yy >= a.y && yy <= c.y) return a.x + (c.x - a.x) * (yy - a.y) / (c.y - a.y);
  }
  throw new Error(`coatPoint: y ${y.toFixed(3)} outside the coat profile`);
}

// fold strength: 0 at the waist, 1 at the hem. Every coat style puts its
// waist point at 0.98·s (profile[2]) and its hem at profile[0].
function foldK(profile, y) {
  const top = profile[2].y, hem = profile[0].y;
  return clamp((top - y) / (top - hem), 0, 1);
}

// z of the coat front at (x, y), folds included. The lathe circle of radius
// r·(1+0.04·k·sin6φ), φ the lathe angle, is scaled 1.06 sideways and by d(y)
// front-to-back — 0.76 above the waist, easing linearly to dHem at the hem —
// so the front half solves x = 1.06·ρ(ψ)·sinψ with ρ(ψ) = r·(1 − 0.04·k·sin6ψ)
// (there sin6φ = −sin6ψ), and z = −d·ρ·cosψ. The fold term is ≤ 4%, so the
// equation is bracketed by sampling and then bisected.
export function coatPoint(profile, x, y, dHem) {
  const r = latheR(profile, y), k = foldK(profile, y);
  const d = y >= profile[2].y ? 0.76 : 0.76 + (dHem - 0.76) * (profile[2].y - y) / (profile[2].y - profile[0].y);
  const rho = (psi) => r * (1 - 0.04 * k * Math.sin(6 * psi));
  const fx = (psi) => 1.06 * rho(psi) * Math.sin(psi);
  const H = Math.PI / 2, N = 64;
  let lo = -H, hi = H;
  for (let i = 0; i < N; i++) {
    const a = -H + (2 * H * i) / N, bb = a + (2 * H) / N;
    if ((fx(a) - x) * (fx(bb) - x) <= 0) { lo = a; hi = bb; break; }
  }
  for (let n = 0; n < 40; n++) {
    const mid = (lo + hi) / 2;
    if (fx(mid) < x) lo = mid; else hi = mid;
  }
  const psi = (lo + hi) / 2;
  return -d * rho(psi) * Math.cos(psi);
}

// the coat geometry itself: below the waist push every vertex radially by
// 1 + 0.04·k·sin(6φ) (φ = atan2(x, z), the lathe's own angle) and redo the
// normals so the folds shade. figure.js scales the coat afterwards.
export function applyFolds(geo, hemY, topY) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y >= topY) continue;
    const k = clamp((topY - y) / (topY - hemY), 0, 1);
    const x = p.getX(i), z = p.getZ(i);
    const f = 1 + 0.04 * k * Math.sin(6 * Math.atan2(x, z));
    p.setXYZ(i, x * f, y, z * f);
  }
  p.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

export function coatDetails(o, profile, R, s, coatHex, dHem) {
  const plaid = o.coat === 'plaid';
  const trimHex = plaid ? 0x241e1c : coatHex;
  const parts = [];
  // ---- front edge: 0.028·s wide strip, y 0.52→1.30·s, a point every 0.08·s,
  // following the surface (front-facing winding, zero uvs so merge() works)
  const ys = [];
  for (let y = 0.52 * s; y < 1.30 * s - 1e-9; y += 0.08 * s) ys.push(y);
  ys.push(1.30 * s);
  const pos = [], idx = [];
  ys.forEach((y, i) => {
    for (const ex of [-0.014 * s, 0.014 * s]) pos.push(ex, y, coatPoint(profile, ex, y, dHem) - 0.003);
    if (i) { const p = 2 * i; idx.push(p - 2, p + 1, p - 1, p - 2, p, p + 1); }
  });
  const strip = new THREE.BufferGeometry();
  strip.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  strip.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  strip.setIndex(idx);
  strip.computeVertexNormals();
  parts.push(colorize(strip, trimHex, plaid ? 1 : 0.7));
  // ---- buttons: flattened spheres, two brass columns on navy/charcoal, one
  // dark column elsewhere, tilted with the surface slope
  const navy = o.coat === 'navy' || o.coat === 'charcoal';
  const bxs = navy ? [-0.055 * s, 0.055 * s] : [0];
  const bHex = navy ? 0x9a7838 : 0x3a2a1c;
  const slope = (x, y) => Math.atan((coatPoint(profile, x, y + 0.02 * s, dHem)
    - coatPoint(profile, x, y - 0.02 * s, dHem)) / (0.04 * s));
  for (const by of [1.14, 1.00, 0.86, 0.72]) for (const bx of bxs) {
    const y = by * s, g = new THREE.SphereGeometry(0.014 * s, 10, 8);
    g.scale(1, 1, 0.5); // half-thickness 0.007·s: the back face sits 0.003 clear
    parts.push(colorize(bake(g, [bx, y, coatPoint(profile, bx, y, dHem) - 0.003 - 0.007 * s],
      [slope(bx, y), 0, 0]), bHex));
  }
  // ---- pocket flaps: 0.11 × 0.035 × 0.010 ·s boxes at x ±0.12·s, y 0.90·s,
  // wrapped around the ellipse and tilted with the slope
  for (const sx of [-1, 1]) {
    const x = sx * 0.12 * s, y = 0.90 * s;
    const psi = Math.asin(clamp(x / (1.06 * latheR(profile, y)), -1, 1));
    const d = 0.76 + (dHem - 0.76) * (profile[2].y - y) / (profile[2].y - profile[0].y);
    const wrap = Math.atan((d / 1.06) * Math.tan(psi));
    const g = new THREE.BoxGeometry(0.11 * s, 0.035 * s, 0.010 * s);
    parts.push(colorize(bake(g, [x, y, coatPoint(profile, x, y, dHem) - 0.008],
      [slope(x, y), -wrap, 0]), trimHex, plaid ? 1 : 0.7));
  }
  return parts;
}

// knitted beanie cuff (head.js): 56 segments around the ring, every other one
// 4% further out so the cuff shows ribs. Vertex i of TorusGeometry runs
// j·57 + i with i around the ring, so i % 57 picks the segment.
export function knitCuff() {
  const g = new THREE.TorusGeometry(0.096, 0.011, 10, 56);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (i % 57 % 2) continue;
    p.setXYZ(i, p.getX(i) * 1.04, p.getY(i) * 1.04, p.getZ(i));
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

// scarf fringe: five strips under each flat scarf end (ends centred x ±0.03·s;
// yAttach is the tilted end's bottom-face centre, z = zBot), 0.008 wide ×
// 0.035 long × 0.006 thick, tops embedded 0.005·s into the end
export function scarfFringe(s, zBot, yAttach) {
  const out = [];
  for (const cx of [-0.03, 0.03]) for (let i = -2; i <= 2; i++) {
    const g = new THREE.BoxGeometry(0.008 * s, 0.035 * s, 0.006 * s);
    out.push(bake(g, [(cx + i * 0.0165) * s, yAttach - 0.0125 * s, zBot]));
  }
  return out;
}
