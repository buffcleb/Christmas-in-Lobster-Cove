// boatLights.js — the three boats join the light show (round 27 step 2).
// Each boat gets its OWN zone: a centreline string bow → masthead → stern,
// one string down each side, and a string across the stern — seven spans per
// boat at 0.34 m spacing, the same rhythm as the old always-on bead string
// this replaces. Positions are BOAT-LOCAL (the hull frame of
// lobsterBoat.js: waterline y 0, bow −4.6, stern +4.5, masthead 6.6/−2.3),
// so updateBoatLights() rides every bulb on the boat's matrix each frame and
// the strings bob and roll with the hull. The bulbs are additive (NOT in the
// town bead set) and paint warm idle in lights.js; the deck lamp of the
// KATHLEEN ROSE and water columns 4..6 follow their own boat's zone glow.
import { sheer, shell } from './boat/hull.js';
import { MAST_TOP } from './boat/rig.js';

export const BOAT_ZONES = ['boatKR', 'boatSL', 'boatGF'];

const SPACING = 0.34;

export function boatLightLayouts() {
  const segs = [];
  const add = (zone, a, b, sag) => segs.push({ zone, a, b, spacing: SPACING, sag });
  const boat = (zone) => {
    // centreline: bow → masthead → stern (the old always-lit path)
    add(zone, [0, 1.55, -4.6], MAST_TOP);
    add(zone, MAST_TOP, [0, 1.1, 4.5]);
    // both sides: along the gunwale from the bow to the stern
    for (const s of [-1, 1]) {
      const at = (z) => [s * (shell(z, sheer(z))[0] - 0.03), sheer(z) + 0.14, z];
      const Z = [-4.4, -3.4, -2.2, -0.6, 2.0, 4.3];
      for (let i = 1; i < Z.length; i++) add(zone, at(Z[i - 1]), at(Z[i]), 0.02);
    }
    // stern: across the transom, joining the two side ends
    add(zone, [-1.2, 1.12, 4.6], [1.2, 1.12, 4.6], 0.02);
  };
  boat('boatKR'); // KATHLEEN ROSE, moored at the wharf
  boat('boatSL'); // SEA LEGS, at anchor south-west
  boat('boatGF'); // GOOD FORTUNE, at anchor south-east
  return segs;
}

// Ride each boat's zone on its hull: snapshot happens lazily inside
// lightShow.moveZoneBulbs (first call stores the boat-local positions), then
// every frame writes anchor × matrixWorld back into the shared bulb buffer.
// Called from main.js right after waterfront.update(t) so the strings land
// on the freshly-bobbed hulls before the frame renders.
export function updateBoatLights(lightShow, waterfront) {
  for (let i = 0; i < waterfront.boats.length && i < BOAT_ZONES.length; i++) {
    const g = waterfront.boats[i].group;
    g.updateWorldMatrix(true, false); // parents first; the hull's own children don't matter
    lightShow.moveZoneBulbs(BOAT_ZONES[i], g.matrixWorld);
  }
}
