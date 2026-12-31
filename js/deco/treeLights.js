// deco/treeLights.js — evergreens in town with lights all through them. The
// bulbs sit on the trees' own branches (trees/conifers.js), some at the tips,
// some deep inside, wound upward so the music can climb them.
import * as THREE from 'three';
import { branchPoints } from '../trees/conifers.js';
import { chance } from './hang.js';

// the tree standing nearest to each spot is the one that gets lights
export const SPOTS = [[-7.2, 12.6, 160], [-27.4, 14.8, 130], [-8.8, 23, 120]];

export function treeLightBulbs(trees) {
  const out = [];
  for (const [x, z, n] of SPOTS) {
    const near = trees.filter((t) => t.h > 4 && Math.hypot(t.x - x, t.z - z) < 1.5)[0];
    if (!near) continue;
    const pts = branchPoints(near.kind, (i) => 0.62 + 0.42 * Math.sqrt(chance(i, x))).map((p) => p.applyMatrix4(near.m));
    pts.sort((a, b) => a.y - b.y);
    for (let i = 0; i < n; i++) {
      const p = pts[Math.min(pts.length - 1, Math.floor((i + 0.8 * chance(i, z)) / n * pts.length))];
      out.push([new THREE.Vector3(p.x, p.y + 0.02, p.z), (p.y - near.y) / near.h]);
    }
  }
  return out;
}
