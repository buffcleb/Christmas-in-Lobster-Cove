// Round 24 step 2: field spruces. ~60 more snowy spruces beside the town —
// the two side fields and a loose row at the foot of the hills. They sit
// where buildForest's accept() never looks (z < 34), so they get their own
// rules here and are handed back as plain {x, z, gy, h, yaw, tilt, variant}
// records; js/trees/forest.js pushes them into the EXISTING instanced meshes, so the
// whole addition costs zero new draw calls. Seeded — the forest never moves.
import { KEEP_OUT } from './camera.js';

// Same generator as js/trees/forest.js mulberry32, inlined so js/trees/forest.js can import this
// module one-way (no js/trees/forest.js ↔ fieldTrees.js cycle).
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SINK = 0.15;    // same as js/trees/forest.js fill(): trunk foot under the snow
const SPACING = 4;    // m between any two trunks, the old forest included
const KO_PAD = 2;     // keep-out boxes grown by 2 m (spec)

const MOON = [31.9, 80.9, 212.9]; // js/trees/forest.js MOON_POS (not exported from there)

// The postcard shot (camera.js SHOTS[0]): both ends of the drift, looking
// back at the shore. A tree blocks the picture if its top falls inside the
// angular cone from a pose to a target while standing in front of it.
const POSTCARD_POSES = [[-3, 9.5, -67], [3, 10.5, -65.5]];
const POSTCARD_TARGETS = [
  [[3, 8.5, -8], 3],    // the look-at: town centre
  [[25, 5, -2], 3],     // hero house
  [[0, 12, 22], 3],     // church steeple
  [MOON, 4.5],          // the moon, same corridor angle js/trees/forest.js uses
];

// westLane.js extents — lane slab + field-side snowbank, the two porch spurs
// and the two fence sections at z 4.55 — hardcoded (with ~1 m margin) so this
// file stays dependency-light. All sit inside the town, none overlap the field
// zones; the check runs anyway so a future zone edit can't drop one on them.
const LANE_RECTS = [
  [-26.8, -2.2, 5.7, 10.2],   // slab x −25.8..−3.2 z 6.8..9.2 + bank z 6.2..7.2
  [-23.7, -21.7, 8.7, 10.9],  // spur to CW porch (x −23.3..−22.1, z 9.2..10.5)
  [-16.1, -14.1, 8.7, 14.0],  // spur to GM porch (x −15.7..−14.5, z 9.2..13.6)
  [-17.0, -13.9, 4.1, 5.0],   // fence A (x −16.6..−14.3 at z 4.55)
  [-22.3, -17.0, 4.1, 5.0],   // fence B (x −21.9..−17.4 at z 4.55)
];

// Two side fields flanking the town, then a loose row along the foot of the
// hills (both sides). n is the quota per zone; tries are capped so a crowded
// zone degrades gracefully instead of spinning.
const ZONES = [
  { x0: -95, x1: -36, z0: -8, z1: 32, n: 20 },   // west field
  { x0: 46, x1: 105, z0: -8, z1: 32, n: 20 },    // east field
  { row: true, x0: 30, x1: 110, z0: 30, z1: 38, n: 20 }, // hill foot, |x| 30..110
];

function inRect(x, z, [x0, x1, z0, z1]) {
  return x > x0 && x < x1 && z > z0 && z < z1;
}

// True if the tree top hides a postcard target (house line or the moon).
function blocksPostcard(x, topY, z) {
  for (const [px, py, pz] of POSTCARD_POSES) {
    for (const [[tx, ty, tz], deg] of POSTCARD_TARGETS) {
      const dtx = tx - px, dty = ty - py, dtz = tz - pz;
      const ddx = x - px, ddy = topY - py, ddz = z - pz;
      const lt = Math.hypot(dtx, dty, dtz);
      const ld = Math.hypot(ddx, ddy, ddz);
      if (ld === 0 || ld >= lt) continue; // behind or on the target: no block
      const cos = (dtx * ddx + dty * ddy + dtz * ddz) / (lt * ld);
      if (cos > Math.cos((deg * Math.PI) / 180)) return true;
    }
  }
  return false;
}

function clearOf(x, z, topY, taken) {
  const s2 = SPACING * SPACING;
  for (const t of taken) {
    const dx = x - t.x, dz = z - t.z;
    if (dx * dx + dz * dz < s2) return false;
  }
  for (const box of KEEP_OUT) if (inRect(x, z, box)) return false;
  for (const r of LANE_RECTS) if (inRect(x, z, r)) return false;
  return !blocksPostcard(x, topY, z);
}

// Room for undergrowth: off the buildings, the lane, the streets and the sea.
export function freeGround(x, z) {
  if (z < -8 || (Math.abs(x) < 31 && z < 26)) return false;
  return !KEEP_OUT.some((k) => inRect(x, z, k)) && !LANE_RECTS.some((r) => inRect(x, z, r));
}

/**
 * Fixed spots for the field spruces. `taken` is every already-placed tree
 * ({x, z, ...}) so the 4 m rule holds against the old forest too. Returns
 * records ready for js/trees/forest.js; the caller's fill() does the sinking.
 */
export function fieldTreeSpots(heightAt, taken) {
  const rng = mulberry32(20241226);
  const out = [];
  const all = taken.slice();
  for (const zone of ZONES) {
    let placed = 0;
    for (let tries = 0; placed < zone.n && tries < zone.n * 60; tries++) {
      let x = zone.x0 + rng() * (zone.x1 - zone.x0);
      if (zone.row && rng() < 0.5) x = -x; // the row runs both sides of town
      const z = zone.z0 + rng() * (zone.z1 - zone.z0);
      const h = 7.5 + rng() * 6;           // same height band as the near forest
      const gy = heightAt(x, z);
      const topY = gy - SINK + h;
      if (!clearOf(x, z, topY, all)) continue;
      const t = {
        x, z, gy, h,
        yaw: rng() * Math.PI * 2,
        tilt: (rng() - 0.5) * 0.07,
        variant: Math.floor(rng() * 3),
      };
      out.push(t);
      all.push(t);
      placed++;
    }
  }
  return out;
}
