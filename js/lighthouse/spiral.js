// lighthouse/spiral.js — the tower's Christmas garland (round 12 job 2 step
// 5, round 27 step 1). FOUR helices of bulbs a quarter-turn apart — a candy
// stripe around the taper from y 2.2 to 11.75 — so the postcard reads a
// wrapped tower and the close-up reads strands, not one stripe. Strands 1
// and 3 live in 'lighthouse', strands 2 and 4 in 'lighthouseB', so the show
// can tint the stripes differently. Positions are baked at creation; the
// lamp table below feeds the tower's virtual-lamp rig (lamps.js createRig)
// so the white and snow compute the string's cool light themselves — no
// PointLight is added. The keeper's house strings live in keeperLights.js.
import { DOOR_N, LH, towerR } from './defs.js';

const Y0 = 2.2;          // garland starts above the door lintel
const Y1 = 11.75;        // ...and stops just under the gallery platform
const TURNS = 1.6;       // calm wraps, not a corkscrew
const SPACING = 0.45;    // bulb-to-bulb arc length
const THETA0 = Math.PI * 0.9; // start the wrap facing the postcard water
const DOOR = Math.atan2(DOOR_N.z, DOOR_N.x) + 2 * Math.PI; // strand 1 is hung over the door, not across it

export function lighthouseLayouts() {
  const segs = [];
  for (let k = 0; k < 4; k++) {
    // strands 1+3 (k even) in 'lighthouse', strands 2+4 (k odd) in 'lighthouseB'
    const zone = k % 2 === 0 ? 'lighthouse' : 'lighthouseB';
    // dense walk of this strand, then resample at SPACING: a garland, evenly lit
    const dense = [];
    const N = 400;
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      const th = THETA0 + k * Math.PI / 2 + Math.PI * 2 * TURNS * s;
      const y = Y0 + (Y1 - Y0) * s + (k ? 0 : 0.62 * Math.exp(-(((th - DOOR) / 0.55) ** 2)));
      const r = towerR(y) + 0.18;
      dense.push([LH.x + r * Math.cos(th), y, LH.z + r * Math.sin(th)]);
    }
    const pts = [dense[0]];
    let acc = 0;
    let last = dense[0];
    for (let i = 1; i < dense.length; i++) {
      const p = dense[i];
      acc += Math.hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]);
      last = p;
      if (acc >= SPACING) { pts.push(p); acc = 0; }
    }
    // createLightShow's contract is straight segments {zone, a, b, spacing}
    // (heroLines etc.), so each helix goes in as one short chord per resampled
    // point — each chord is ~0.45 m, its sag ≤ 0.04 m, and the wrap reads as
    // a continuous garland of evenly spaced bulbs.
    for (let i = 0; i < pts.length - 1; i++) {
      segs.push({ zone, a: pts[i], b: pts[i + 1], spacing: SPACING });
    }
  }
  return segs;
}

// Virtual lamps for the tower's rig (round 29 step 2): four on the side
// facing the village and the water (angles −2.7 / −1.9 rad), 0.9 m off the
// wall, each following the LOCAL glow of the bulbs beside it (glowNear,
// wired in main.js) so the white wall lights up where the garland next to it
// is bright. The keeper's house has its own rig (keeperLights.js
// keeperLamps). Cool-white base, heavily tinted by the zone's paint so the
// tower follows the music like the houses do.
export function lighthouseLamps() {
  const at = (y, th, off) => {
    const r = towerR(y) + off;
    return [LH.x + r * Math.cos(th), y, LH.z + r * Math.sin(th)];
  };
  return [
    { p: at(3.2, -2.7, 0.9),  r: 4.2, c: [0.72, 0.82, 1.0], i: 1.5, tint: 0.95, ph: 0.4 },
    { p: at(5.9, -1.9, 0.9),  r: 4.2, c: [0.72, 0.82, 1.0], i: 1.5, tint: 0.95, ph: 1.97 },
    { p: at(8.6, -2.7, 0.9),  r: 4.2, c: [0.72, 0.82, 1.0], i: 1.5, tint: 0.95, ph: 3.54 },
    { p: at(11.0, -1.9, 0.9), r: 4.0, c: [0.72, 0.82, 1.0], i: 1.5, tint: 0.95, ph: 5.11 },
  ];
}
