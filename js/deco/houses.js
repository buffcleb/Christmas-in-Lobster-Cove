// deco/houses.js — which greens each house hangs: every family did it its own
// way. x of the door, the wreath's height, the wall's z, the porch rail's z and
// half the porch's width.
import { wreath, garland, bow } from './greens.js';

const STYLE = {
  hero: { r: 0.27, rail: 2, post: true }, W: { r: 0.24, rail: 1 }, E1: { r: 0.22, post: true }, E2: { r: 0.25, rail: 3 },
  CW: { r: 0.23, rail: 2 }, GR: { r: 0.26 }, GM: { r: 0.24, post: true }, NF: { r: 0.25, rail: 1 },
};

export function hangGreens(key, cx, y, wallZ, railZ, half) {
  const s = STYLE[key];
  wreath(cx, y, wallZ - 0.1, s.r);
  if (railZ === undefined) return;
  for (const side of [-1, 1]) {
    const x0 = cx + side * 0.95, x1 = cx + side * (half - 0.05);
    if (s.rail) { // swags along the porch rail, tied with bows
      const pts = [];
      for (let i = 0; i <= s.rail; i++) pts.push([x0 + (x1 - x0) * i / s.rail, 1.0, railZ - 0.075]);
      garland(pts, { sag: 0.13, bows: s.rail > 1 ? 0.7 : 0 });
      bow(x0, 0.99, railZ - 0.14, 0.9);
    }
    if (s.post) { // wound round the porch post
      const pts = [], x = cx + side * half;
      for (let i = 0; i <= 22; i++) pts.push([x + 0.13 * Math.cos(i * 0.9), 0.45 + 1.9 * i / 22, railZ + 0.13 * Math.sin(i * 0.9)]);
      garland(pts, { sag: 0, r: 0.035, snow: 0.25 });
    }
  }
}
