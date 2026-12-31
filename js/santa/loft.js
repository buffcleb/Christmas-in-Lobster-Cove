// santa/loft.js — rounded bodies for Santa's team. The team flies towards +x.
import * as THREE from 'three';
import { skin } from '../harbor/kit.js';

// a tube of changing thickness along points in the x-y plane.
// rows: [x, y, half height, half width]; its ends are closed; z: beside the middle
export function loft(rows, sides = 14, z = 0) {
  const first = rows[0], last = rows[rows.length - 1];
  const all = [[first[0], first[1], 0.001, 0.001], ...rows, [last[0], last[1], 0.001, 0.001]];
  const pts = all.map(([x, y, a, b], i) => {
    const p = rows[Math.max(0, i - 2)], q = rows[Math.min(rows.length - 1, i)];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, ux = -(q[1] - p[1]) / l, uy = (q[0] - p[0]) / l;
    return Array.from({ length: sides + 1 }, (_, k) => {
      const t = Math.PI + k / sides * 2 * Math.PI, c = Math.cos(t) * a, s = Math.sin(t) * b;
      return [x + ux * c, y + uy * c, z + s];
    });
  });
  return skin(pts);
}
// a round cord or bar through points [x, y, z]
export function cord(points, r, sides = 6, steps = 6) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return new THREE.TubeGeometry(curve, points.length * steps, r, sides);
}
