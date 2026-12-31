// adventure/ornaments.js — the twelve ornaments the wind took off the trap
// tree: name, colour of its dot, the clue, where it lies now (middle of the
// figure, turn, lean) and, from the tree's own traps, where it belongs.
import { TREE, treeTraps } from '../traps.js';

export const ORNAMENTS = [
  { id: 'schooner', name: 'the schooner', dot: '#6f8fb8', at: [-6.2, 0.58, -11.1, 0.35, 0], clue: 'The schooner has come ashore, and sits looking out over the harbor.' },
  { id: 'lobster', name: 'the lobster', dot: '#e0483a', at: [-24.45, 1.03, -9.0, 0.2, -0.25], clue: 'The lobster crept into the gap between the two shops, as lobsters do.' },
  { id: 'star', name: 'the star', dot: '#a8c8ea', at: [-17.9, 1.13, 4.55, 0.15, 0], clue: 'The star keeps watch where a gate leads up to West Lane.' },
  { id: 'snowman', name: 'the snowman', dot: '#f2ede0', at: [-10.1, 0.27, -2.7, 0.35, 0], clue: 'The little snowman hopes someone will pull him, close to his big brother.' },
  { id: 'bell', name: 'the bell', dot: '#e2b04a', at: [3.4, 0.78, 15.85, 0.3, 0.1], clue: 'The bell fell among red berries, below a much larger bell.' },
  { id: 'pinecone', name: 'the pine cone', dot: '#a8703f', at: [17.4, 0.92, -10.46, 0, 0], clue: 'The pine cone found a tree again, and rode home on its tip.' },
  { id: 'mitten', name: 'the mitten', dot: '#4a9a68', at: [20.5, 1.84, -1.75, -1.4, -0.2], clue: 'The mitten lies on next week’s firewood, beside the gold house.' },
  { id: 'house', name: 'the gingerbread house', dot: '#c98544', at: [23.2, 0.5, 18.3, 0.2, 0], clue: 'The gingerbread house waits at the last door in the village.' },
  { id: 'cardinal', name: 'the cardinal', dot: '#d8332a', at: [-19.7, 2.36, 26, 2.6, 0], clue: 'The cardinal took the smallest tree on the Common, right at the top.' },
  { id: 'anchor', name: 'the anchor', dot: '#e8a060', at: [-33.3, 1.39, -8.0, 1.2, -0.45], clue: 'The anchor stays with a boat that will not go out before spring.' },
  { id: 'buoy', name: 'the buoy', dot: '#ef8a3a', at: [-16.15, 1.55, -34.55, 0.4, 0], clue: 'The buoy got as far as the wharf goes. One more gust and it would have been afloat.' },
  { id: 'lighthouse', name: 'the little lighthouse', dot: '#ffdc7a', at: [38.6, 2.46, -25.49, 0, 0], clue: 'The little lighthouse went to see the big one, and stayed for the view.' },
];

// twelve places on the side of the tree that looks out along the wharf, low to high:
// beside the buoy where a trap has one, else at either end of its front
const FACES = 4.65, PER_COURSE = [0, 2, 3, 3, 2, 1, 1]; // radians; how many on each course
export function treePlaces() {
  const out = [];
  for (const [c, n] of PER_COURSE.entries()) {
    const slots = treeTraps().filter((t) => t.c === c).flatMap((t) => {
      const buoy = (t.k + t.c) % 2 === 0, side = t.k % 3 - 1;
      return (buoy ? [side > 0 ? -0.26 : 0.26] : [-0.2, 0.2]).map((q) => {
        const e = 0.36, cos = Math.cos(t.a), sin = Math.sin(t.a);
        return { x: t.x + e * cos - q * sin, y: t.y + 0.22, z: t.z + e * sin + q * cos, ry: Math.PI / 2 - t.a, off: Math.abs(Math.atan2(Math.sin(t.a - FACES), Math.cos(t.a - FACES)) + 0.35 * q) };
      });
    });
    out.push(...slots.sort((p, q) => p.off - q.off).slice(0, n));
  }
  return out;
}
export const TREE_SPOT = { x: TREE.x - 0.4, z: TREE.z - 1.9 };
