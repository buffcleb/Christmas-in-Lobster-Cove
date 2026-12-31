// people/head.js — the whole head of one person as a single merged geometry
// (round 15): sculpted shape + face + hair + hat or hood + neck, origin at
// the head centre, face toward −z. Adult sizes; figure.js scales by s and
// children get every part ×1.12 here (faceParts already enlarges eyes ×1.2
// and shrinks noses ×0.75 inside that). Hat lower edges sit at y 0.045,
// above the eyebrows (y 0.027), with ~0.008 clearance over the head shape
// (half extents 0.078 / 0.114 / 0.098).
import * as THREE from 'three';
import { colorize, merge, COATS } from './defs.js';
import { headShape, faceParts } from './face.js';
import { hairParts } from './hair.js';
import { knitCuff } from './details.js';

// neck: radius 0.05, from inside the jaw down into the scarf ring
function neck(o) {
  const g = new THREE.CylinderGeometry(0.05, 0.056, 0.17, 12);
  g.translate(0, -0.105, 0.004);
  return colorize(g, o.skin);
}

// flat ring brim: 0.03 wide in front, 0.075 at the back, closed with a rim
function brimGeo() {
  const N = 28, K = 2 * (N + 1), pos = [], idx = [];
  for (const y of [0.04, 0.036]) for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2, w = 0.0525 + 0.0225 * Math.sin(a);
    pos.push(Math.cos(a) * 0.087, y, Math.sin(a) * 0.107);
    pos.push(Math.cos(a) * (0.087 + w), y, Math.sin(a) * (0.107 + w));
  }
  for (let i = 0; i < N; i++) {
    const p = 2 * i; // p inner, p+1 outer, p+2 next inner, p+3 next outer
    idx.push(p, p + 1, p + 3, p, p + 3, p + 2); // top face
    idx.push(K + p, K + p + 3, K + p + 1, K + p, K + p + 2, K + p + 3); // bottom
    idx.push(p + 1, K + p + 1, K + p + 3, p + 1, K + p + 3, p + 3); // outer rim
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// hat or hood, baked in its own colour (no instance tint any more)
function hatParts(o) {
  const tint = o.hatHex ?? 0xffffff;
  if (o.hood) {
    // hood up: shell over top, back and sides, open at the face (−z), pale
    // fur ring at the opening. Sphere 0.115×(1,1.06,1.05): clearance
    // y 0.008, x 0.037, z 0.023 over the head shape.
    const open = 1.12; // half-angle of the face opening
    const shell = new THREE.SphereGeometry(0.115, 20, 14,
      Math.PI * 1.5 + open, Math.PI * 2 - open * 2, 0, Math.PI * 0.82);
    shell.scale(1, 1.06, 1.05);
    const fur = new THREE.TorusGeometry(0.100, 0.016, 10, 20);
    fur.translate(0, 0.008, -0.045);
    return [colorize(shell, COATS[o.coat]), colorize(fur, 0xe9e2d2)];
  }
  // narrow half-sphere crown for both hats: flat side at y 0.040, above the brows
  const cap = () => {
    const g = new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2);
    g.scale(0.087, 0.092, 0.107);
    g.translate(0, 0.04, 0);
    return g;
  };
  if (o.hat === 'beanie') {
    const dome = cap();
    const cuff = knitCuff(); // ribbed: 56 segments, every other one 4% out
    cuff.rotateX(Math.PI / 2);
    cuff.scale(0.91, 1, 1.11);
    cuff.translate(0, 0.046, 0);
    const pom = new THREE.SphereGeometry(0.022, 10, 8);
    pom.translate(0, 0.148, 0);
    for (const g of [dome, cuff, pom]) g.rotateX(0.09); // back sits 0.02 lower
    return [colorize(dome, tint), colorize(cuff, tint), colorize(pom, tint)];
  }
  if (o.hat === 'souwest') {
    const crown = cap(), brim = brimGeo();
    for (const g of [crown, brim]) g.rotateX(0.09); // one piece, no scalp gap
    return [colorize(crown, tint), colorize(brim, tint)];
  }
  return null;
}

// buildHead(o) → one merged geometry. o carries skin/hairHex/hairStyle/
// beard/eyeHex/sing/ears/hat/hood/hatHex/coat/kid (see placements.js).
export function buildHead(o) {
  const parts = [headShape(o), neck(o), ...faceParts(o), ...hairParts(o)];
  const hat = hatParts(o);
  if (hat) parts.push(...hat);
  if (o.kid) for (const g of parts) g.scale(1.12, 1.12, 1.12);
  return merge(parts);
}
