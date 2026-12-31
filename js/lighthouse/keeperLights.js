// lighthouse/keeperLights.js — the keeper's house joins the light show
// (round 27 step 1). Its strings live in their OWN zone ('keeper'): the
// north eave, both gable edges (up from the north eave corner over the
// ridge and down to the south eave corner), and an outline around each of
// the two lit north windows. Positions are baked at creation from COTTAGE;
// keeperLamps() feeds the keeper's virtual-lamp rig (lamps.js createRig)
// so the cottage's white walls compute the string's warm light themselves
// — no PointLight is added. The tower's four strands are in spiral.js.
import { COTTAGE } from './defs.js';

export function keeperLayouts() {
  const { x: cx, z: cz, hw, hd } = COTTAGE;
  const EAVE_Y = 3.42;              // just under the wall top (3.5)
  const NZ = cz - hd - 0.32;        // north face, 0.32 m out from the wall
  const SX = cz + hd + 0.32;        // ...and the same out on the south face
  const segs = [];
  const add = (a, b, spacing) => segs.push({ zone: 'keeper', a, b, spacing });

  // north eave string, full width plus 0.3 m past each corner
  add([cx - hw - 0.3, EAVE_Y, NZ], [cx + hw + 0.3, EAVE_Y, NZ], 0.36);

  // both gables: up from the north eave corner, over the ridge point
  // (4.7, cz), down to the south eave corner — at x = cx ± (hw + 0.3)
  for (const gx of [cx - hw - 0.3, cx + hw + 0.3]) {
    add([gx, EAVE_Y, NZ], [gx, 4.7, cz], 0.36);
    add([gx, 4.7, cz], [gx, EAVE_Y, SX], 0.36);
  }

  // around each lit north window (centres cx ± 1, half width 0.5,
  // y 2.0..3.1, 0.12 m out from the wall): bottom, right, top, left
  const WZ = cz - hd - 0.12;
  for (const wx of [cx - 1, cx + 1]) {
    add([wx - 0.5, 2.0, WZ], [wx + 0.5, 2.0, WZ], 0.25);
    add([wx + 0.5, 2.0, WZ], [wx + 0.5, 3.1, WZ], 0.25);
    add([wx + 0.5, 3.1, WZ], [wx - 0.5, 3.1, WZ], 0.25);
    add([wx - 0.5, 3.1, WZ], [wx - 0.5, 2.0, WZ], 0.25);
  }
  return segs;
}

// Virtual lamps for the keeper's rig: one on the north face catching the
// eave string and both window outlines, one on the west face for the lit
// west window. Warm base, tinted toward the 'keeper' zone's paint so the
// cottage follows the music like the town houses do.
export function keeperLamps() {
  return [
    { p: [COTTAGE.x, 2.6, COTTAGE.z - COTTAGE.hd - 0.6], r: 4.0,
      c: [1.0, 0.78, 0.5], i: 0.9, tint: 0.7, ph: 1.5 },
    { p: [COTTAGE.x - COTTAGE.hw - 0.5, 2.6, COTTAGE.z], r: 3.2,
      c: [1.0, 0.78, 0.5], i: 0.7, tint: 0.7, ph: 3.9 },
  ];
}
