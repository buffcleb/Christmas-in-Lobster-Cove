// people/hair.js — hair and beard shells for the sculpted head (round 15).
// Both are copies of the head shape scaled slightly larger, trimmed to the
// region they cover (hair: back and sides, clear of the face; beard: jaw and
// chin, clear of the mouth), welded and smooth-shaded. Local frame: origin at
// head centre, face toward −z; adult sizes, scaled by s outside.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { colorize } from './defs.js';
import { headShape } from './face.js';

// head shape at w times scale, non-indexed (triangles are the unit we keep);
// 56 x 40 segments so a trimmed shell edge reads smooth, not faceted
function shell(o, w) {
  const g = headShape(o, 56, 40).toNonIndexed();
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    p.setXYZ(i, p.getX(i) * w, p.getY(i) * w, p.getZ(i) * w);
  }
  return g;
}

// keep every triangle whose three vertices pass ok(x,y,z); weld the survivors
// and recompute smooth normals so the trimmed edge does not read as facets
function trim(g, ok) {
  const p = g.attributes.position;
  const keep = [];
  for (let t = 0; t + 2 < p.count; t += 3) {
    let all = true;
    for (let k = 0; k < 3; k++) {
      const i = t + k;
      if (!ok(p.getX(i), p.getY(i), p.getZ(i))) { all = false; break; }
    }
    if (all) keep.push(t);
  }
  const pos = new Float32Array(keep.length * 9);
  keep.forEach((t, j) => { for (let k = 0; k < 9; k++) pos[j * 9 + k] = p.array[t * 3 + k]; });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  // zero uv: the welded shell has no texture, but every other head part
  // carries uv and merge() needs identical attribute sets
  out.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(keep.length * 6), 2));
  const welded = mergeVertices(out, 1e-6);
  welded.computeVertexNormals();
  return welded;
}

// hairParts(o) → coloured geometries. o = { hairHex, style, beard, hood }.
// Hair covers the back and sides, the temples come forward (|x| > 0.055) and
// long hair frames the neck to y −0.13; a hooded fringe reaches y 0.062.
// The beard is a 1.09 jaw shell with the mouth window left clear, plus a
// mustache of two flattened spheres.
export function hairParts(o) {
  const out = [];
  const style = o.hairStyle ?? o.style; // the wiring calls it hairStyle
  if (style) {
    const g = shell(o, 1.06);
    const p = g.attributes.position;
    if (style === 'long') {
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i);
        if (y < -0.04) p.setY(i, y - 0.030 * Math.min(1, (-0.04 - y) / 0.08));
      }
    }
    const minY = style === 'short' ? -0.045 : -0.151;
    const g2 = trim(g, (x, y, z) => {
      if (y < minY) return false;
      // temples: hair comes forward at the sides so the hat never floats bald
      if (Math.abs(x) > 0.055 && y >= (style === 'long' ? -0.13 : -0.02)) return z >= -0.05;
      // under a hood the fringe covers the forehead down to y 0.062, no part
      if (o.hood && y >= 0.062) return z >= -0.085;
      return z >= (y > 0.025 ? -0.03 : 0.01) - 1e-6;
    });
    if (g2.attributes.position.count) out.push(colorize(g2, o.hairHex));
  }
  if (o.beard) {
    // 1.09 shell over the jaw from y −0.03; the mouth window doubles as the
    // mustache line above the lip
    const g = trim(shell(o, 1.09), (x, y, z) => {
      const hx = x / 1.09, hy = y / 1.09, hz = z / 1.09;
      return hz < 0 && hy < -0.03 && !(Math.abs(hx) < 0.019 && hy > -0.061 && hy < -0.045);
    });
    if (g.attributes.position.count) out.push(colorize(g, o.hairHex));
    // mustache: flattened spheres over the mouth, outer ends turned down 15°
    for (const sx of [-1, 1]) {
      const m = new THREE.SphereGeometry(0.013, 10, 8);
      m.scale(1, 0.35, 0.6);
      m.rotateZ(-sx * 0.2618);
      m.translate(sx * 0.011, -0.041, -0.096);
      out.push(colorize(m, o.hairHex));
    }
  }
  return out;
}
