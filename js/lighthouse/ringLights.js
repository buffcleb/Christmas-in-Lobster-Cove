// lighthouse/ringLights.js — the two lantern-room rings (round 29 step 1).
// One ring below the light beam (y 12.06, r 1.84, zone 'lanternLow') and one
// above it (y 13.38, r 1.70, zone 'lanternHigh'), around the lantern room.
// 27 bulbs a ring. lineBulbs always makes at least 3 bulbs per segment (both
// ends included), so each ring goes in as 9 chords of two steps each — from
// point i to point i+2 for i = 0, 3, 6, …, 24 — with the segment spacing set
// to one step's arc length, radius * sin(2*PI/27): every chord yields exactly
// 3 bulbs (end, sagging mid, end) and the chords never share an endpoint, so
// no bulb ever sits on top of another. Same facing as the garland.
import { LH } from './defs.js';

const TH0 = Math.PI * 0.9; // spiral.js's THETA0 — the wrap faces the water
const N = 27;

function ring(zone, y, R) {
  const segs = [];
  const spacing = R * Math.sin(2 * Math.PI / N);
  const pt = (j) => {
    const th = TH0 + j * 2 * Math.PI / N;
    return [LH.x + R * Math.cos(th), y, LH.z + R * Math.sin(th)];
  };
  for (let i = 0; i < N; i += 3) {
    segs.push({ zone, a: pt(i), b: pt(i + 2), spacing });
  }
  return segs;
}

export function lanternRingLayouts() {
  return [...ring('lanternLow', 12.06, 1.84), ...ring('lanternHigh', 13.38, 1.70)];
}
