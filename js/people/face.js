// people/face.js — the sculpted head: deformed sphere, jaw, chin, eye sockets.
// Origin at head centre, face toward −z, +y up; adult sizes, scaled outside.
import * as THREE from 'three';
import { colorize } from './defs.js';
const RX = 0.078, RY = 0.114, RZ = 0.098;

export function headShape(o, segX = 28, segY = 20) {
  const g = new THREE.SphereGeometry(1, segX, segY);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    p.setXYZ(i, p.getX(i) * RX, p.getY(i) * RY, p.getZ(i) * RZ);
  }
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const v = y / RY;
    // jaw + chin: taper below v = −0.1, strongest at the very bottom
    if (v < -0.1) {
      const k = (-0.1 - v) / 0.9;
      p.setX(i, x * (1 - 0.38 * k * k));
      p.setZ(i, z * (1 - 0.18 * k));
    }
  }
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    const v = y / RY;
    // chin tip: the front of the lower face pushes out a touch
    if (p.getZ(i) < 0 && v > -0.95 && v < -0.65) p.setZ(i, p.getZ(i) - 0.008);
    // eye sockets: shallow, fading to 0 at 0.022 from each eye centre
    for (const sx of [-1, 1]) {
      const d = Math.hypot(x - sx * 0.031, y - 0.004);
      if (d < 0.022 && p.getZ(i) < 0) {
        p.setZ(i, p.getZ(i) + 0.007 * (1 - d / 0.022));
      }
    }
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
  // skin, with 25% blush blended near the front cheeks only
  const base = new THREE.Color(o.skin);
  const blush = new THREE.Color(0xd0605a);
  const n = p.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    let r = base.r, g2 = base.g, b = base.b;
    const x = p.getX(i), y = p.getY(i);
    if (p.getZ(i) < 0) {
      for (const sx of [-1, 1]) {
        const d = Math.hypot(x - sx * 0.045, y + 0.03);
        if (d < 0.025) {
          const w = 0.25 * (1 - d / 0.025);
          r = r + (blush.r - r) * w; g2 = g2 + (blush.g - g2) * w; b = b + (blush.b - b) * w;
        }
      }
    }
    arr[i * 3] = r; arr[i * 3 + 1] = g2; arr[i * 3 + 2] = b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

// ---- the features, all placed by ray-casting the head shape from the front
// so nothing floats or sinks. faceParts(o) → coloured geometries;
// o = { skin, hairHex, ears, sing, eyeHex, kid }. Adult sizes, scaled outside.
const _ray = new THREE.Raycaster(), _org = new THREE.Vector3(), _dir = new THREE.Vector3(0, 0, 1);
function surfaceZ(shape, x, y) {
  _ray.set(_org.set(x, y, -0.5), _dir);
  const hits = _ray.intersectObject(new THREE.Mesh(shape));
  let z = null;
  for (const h of hits) if (z === null || h.point.z < z) z = h.point.z;
  return z === null ? 0 : z;
}
const mixHex = (a, b, w) => new THREE.Color(a).lerp(new THREE.Color(b), w).getHex();

export function faceParts(o) {
  const shape = headShape(o);
  const parts = [];
  const ek = o.kid ? 1.2 : 1, nk = o.kid ? 0.75 : 1; // kids: bigger eyes, smaller noses
  const lipHex = mixHex(o.skin, 0x9c4038, 0.3);
  const hairHex = o.hairHex ?? 0x2a1c14;
  // ---- eyes: ball sunk 0.0095, spherical-cap iris + pupil, two lids ----
  for (const sx of [-1, 1]) {
    const ex = sx * 0.031, ey = 0.004;
    const ez = surfaceZ(shape, ex, ey) + 0.0095;
    const ball = new THREE.SphereGeometry(0.0125 * ek, 12, 9);
    ball.translate(ex, ey, ez); parts.push(colorize(ball, 0xe9e4da));
    const cap = (r, ang) => {
      const g = new THREE.SphereGeometry(r * ek, 16, 5, 0, Math.PI * 2, 0, ang);
      g.rotateX(-Math.PI / 2); // pole to −z
      g.translate(ex, ey, ez); return g;
    };
    parts.push(colorize(cap(0.0127, 0.63), o.eyeHex ?? 0x4a3626));
    parts.push(colorize(cap(0.0129, 0.28), 0x101010));
    const glint = new THREE.SphereGeometry(0.0011, 6, 5);
    glint.translate(ex - 0.0025, ey + 0.003, ez - 0.0126); parts.push(colorize(glint, 0xf5f2ea));
    const lidC = mixHex(o.skin, 0x000000, 0.1);
    const lid = new THREE.SphereGeometry(0.0136 * ek, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.42);
    lid.rotateX(-0.1); lid.translate(ex, ey + 0.0012, ez); parts.push(colorize(lid, lidC));
    const low = new THREE.SphereGeometry(0.0133 * ek, 12, 8, 0, Math.PI * 2, Math.PI * 0.7, Math.PI * 0.3);
    low.translate(ex, ey, ez); parts.push(colorize(low, lidC));
    // ---- eyebrow: flattened box, almost level (round 18 step 2) ----
    const brow = new THREE.BoxGeometry(0.028, 0.005, 0.005);
    brow.rotateZ(-sx * 0.03);
    brow.translate(ex + sx * 0.002, 0.027, surfaceZ(shape, ex, 0.027) - 0.001);
    parts.push(colorize(brow, hairHex));
  }
  const tilt = Math.asin(0.017 * nk / 0.038);
  const bz = surfaceZ(shape, 0, 0.008) + 0.004; // sunk into the face
  const dirY = -Math.cos(tilt), dirZ = -Math.sin(tilt);
  const nose = new THREE.CylinderGeometry(0.0045 * nk, 0.009 * nk, 0.038, 10);
  nose.rotateX(tilt);
  nose.translate(0, 0.008 + dirY * 0.019, bz + dirZ * 0.019);
  parts.push(colorize(nose, o.skin));
  const ty = 0.008 + dirY * 0.038, tz = bz + dirZ * 0.038;
  const tip = new THREE.SphereGeometry(0.0075 * nk, 10, 8);
  tip.translate(0, ty, tz); parts.push(colorize(tip, mixHex(o.skin, 0xd0605a, 0.1)));
  for (const sx of [-1, 1]) { // nostril wings beside the tip
    const no = new THREE.SphereGeometry(0.0055 * nk, 8, 6);
    no.translate(sx * 0.0075 * nk, ty, tz); parts.push(colorize(no, o.skin));
  }
  // ---- mouth: thin lip spheres + dark closed line; singing adds an oval ----
  const mz = surfaceZ(shape, 0, -0.055);
  const lip = (y) => {
    const g = new THREE.SphereGeometry(0.017, 12, 8);
    g.scale(1, 0.3, 0.28); g.translate(0, y, mz); return colorize(g, lipHex);
  };
  if (o.sing) {
    const open = new THREE.SphereGeometry(0.009, 10, 8);
    open.scale(1, 0.89, 0.35); open.translate(0, -0.055, mz - 0.002);
    parts.push(colorize(open, 0x3a1512));
  } else {
    // small smile: middle box level, outer two up 20°, 0.030 wide in total
    const seam = (g) => { g.translate(0, -0.055, mz - 0.004); parts.push(colorize(g, mixHex(o.skin, 0x000000, 0.55))); };
    seam(new THREE.BoxGeometry(0.010, 0.0012, 0.004));
    for (const sx of [-1, 1]) {
      const seg = new THREE.BoxGeometry(0.010, 0.0012, 0.004);
      seg.rotateZ(sx * 0.349);
      seg.translate(sx * (0.005 + 0.005 * Math.cos(0.349)), 0.005 * Math.sin(0.349), 0);
      seam(seg);
    }
  }
  parts.push(lip(o.sing ? -0.049 : -0.052), lip(o.sing ? -0.061 : -0.058));
  // ---- ears: flattened spheres, only when no hat or hood covers them ----
  if (o.ears) for (const sx of [-1, 1]) {
    const g = new THREE.SphereGeometry(0.015, 10, 8);
    g.scale(0.45, 1, 0.75); g.translate(sx * 0.077, -0.005, -0.004);
    parts.push(colorize(g, mixHex(o.skin, 0xd0605a, 0.08)));
  }
  return parts;
}
