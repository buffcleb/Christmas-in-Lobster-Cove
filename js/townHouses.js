// The three town houses: W (barn-red cape, west of Main
// St), E1 (white saltbox) and E2 (weathered-grey two-storey with dormers),
// east of the hero. Same construction language as the hero house — canvas
// clapboard/shingle/brick textures, snow lips on every upward face, lit
// windows with muntins in the texture, a north-facing shed porch, and the
// final mergeStaticParts() pass that lands each house at ~13 renderable
// objects (the ≤15 budget). The hero keeps the steep north-south ridge and
// the biggest strings; these are east-west ridges, smaller palettes and
// ~1/3 the bulbs each, so the hero stays the star of the postcard.
//
// Each house owns a lamp RIG (lamps.js createRig): its own 8-slot uniform
// set, refilled from its own music zone's averaged glow, so its surfaces
// compute only their own house's lamplight. No PointLights here (the scene
// holds exactly 5, show.test.js).
import * as THREE from 'three';
import { hangGreens } from './deco/houses.js';
import {
  TILE, clapboard, shingles, glass, sized, painted, mergeStaticParts,
} from './heroHouse.js';
import { heroLampRig } from './lamps.js';
import { snowSlab, eaveRows } from './snowShapes.js';
import { roofSnow } from './roofSnow.js';
import { bevelBox, put } from './bevel.js';
import { FINISH, masonry, foundation, cornerBoard, gutter, chimney } from './exterior.js';
import { SASH, buildWindow, hangWindow } from './windows.js';
import { room } from './rooms.js';
import { PORCH, post, brace, balustrade, deck, steps, column } from './porchwork.js';
import { door, lantern } from './doors.js';

const WHITE = 0xf3e5c2;      // the hero's warm-white trim, town-wide
const DARK = 0x2a2e34;       // ridge caps, chimney caps

// ---- the three specs (footprints from the town plan, verified gaps) ----
// All east-west ridges (gables face east/west), so the postcard sees eave
// lines + porch gables instead of a fourth north gable like the hero's.
// Coordinates below are the original lot coordinates; LAYOUT staggers the
// three houses into hillside rows (verified by scripts/layout-search.mjs:
// every front ≥ 50% visible from the postcard camera at start/mid/end).
const LAYOUT = { W: [2.8, 0.5], E1: [-2.9, -0.3], E2: [3.4, 0.9], CW: [-1, 0] };
// r9 job 1: GR steps 3 m back (northZ 0.1), GM steps 4 m back and 1.5 m
// west (cx −14.1) — owner-tested positions, applied through the same
// stagger() shift as the town houses.
const WEST_LAYOUT = { GR: [0, 3.0], GM: [-2.5, 4.0], NF: [0, 0] };
const BASE_SPECS = [
  {
    key: 'W', zone: 'houseW', name: 'houseW',
    cx: -12, wallW: 8.2,               // x −16.1..−7.9 (lot −16.5..−7.5)
    northZ: 1.5, southZ: 7.7,          // porch occupies z 0..1.5
    ridgeZ: 4.6, eaveN: 3.9, eaveS: 3.9, ridgeY: 7.4, // steep cape + roof dormer
    ov: 0.35, rake: 0.4,
    porchW: 5.4, porchD: 1.5,
    siding: { base: '#6e241a', lap: [146, 52, 38], shadow: [40, 14, 10],
              grainDark: [70, 26, 18], grainLight: [255, 170, 140], hi: [255, 200, 170] },
    door: 0x1e4a34, shutter: 0x1e3229, // evergreen door + shutters on the red
    chimney: { x: -8.9, z: 5.8, yC: 7.3, h: 3.4 },
    // one centre gabled dormer on the north slope — W's front signature
    dormers: [{ x: -12, dz: 3.4, bodyTop: 6.7, apexY: 7.3, lit: 1 }],
    // face, x/z on the wall plane, y centre, lit variant, shutters
    windows: [
      ['N', -14.3, 1.6, 2, true], ['N', -9.7, 1.6, 1, true],
      ['E', 4.6, 4.7, 0], ['W', 4.6, 4.7, 1],
      ['S', -14.0, 1.6, 0], ['S', -10.0, 1.6, 1],
    ],
    // lamp rig slots: lit windows + porch lamp + the eave string midpoint
    lamps: [
      { p: [-14.3, 1.6, 1.1], r: 5.2, c: [1.00, 0.74, 0.45], i: 2.6, tint: 0.45, ph: 0.4 },
      { p: [-9.7, 1.6, 1.1], r: 4.8, c: [1.00, 0.74, 0.45], i: 2.4, tint: 0.45, ph: 2.6 },
      { p: [-11.28, 1.95, 1.0], r: 3.4, c: [1.00, 0.80, 0.55], i: 1.5, tint: 0.30, ph: 3.3 },
      { p: [-12, 3.2, 0.7], r: 5.4, c: [1.00, 0.78, 0.50], i: 1.8, tint: 0.70, ph: 5.1 },
    ],
  },
  {
    key: 'E1', zone: 'houseE1', name: 'houseE1',
    cx: 12.5, wallW: 8.2,              // x 8.4..16.6 (lot 8..17)
    northZ: -2.6, southZ: 3.6,         // porch occupies z −4.0..−2.6
    ridgeZ: -0.6, eaveN: 4.5, eaveS: 2.9, ridgeY: 7.6, // saltbox: steep north, long south
    ov: 0.35, rake: 0.4,
    porchW: 4.6, porchD: 1.4,
    siding: { base: '#d8d5c8', lap: [226, 224, 214], shadow: [120, 118, 108],
              grainDark: [160, 158, 148], grainLight: [255, 255, 246], hi: [255, 255, 250] },
    door: 0x9e3524, shutter: 0x23262b, // barn-red door, near-black shutters
    chimney: { x: 14.8, z: 2.6, yC: 6.4, h: 3.6 }, // top clears the ridge for front views
    // one OFF-CENTRE dormer on the north slope (W's is centred): breaks the
    // saltbox's blank roof outline so E1 never reads as a white House W
    dormers: [{ x: 10.3, dz: -1.4, bodyTop: 6.7, apexY: 7.3, lit: 1 }],
    windows: [
      ['N', 10.4, 1.7, 1], ['N', 14.6, 1.7, 1, true],
      ['E', -1.2, 3.3, 2], ['W', -1.2, 3.3, 0],
      ['S', 12.5, 1.5, 0],
    ],
    lamps: [
      { p: [10.4, 1.7, -2.95], r: 5.0, c: [1.00, 0.74, 0.45], i: 2.6, tint: 0.45, ph: 1.1 },
      { p: [14.6, 1.7, -2.95], r: 4.6, c: [1.00, 0.74, 0.45], i: 2.2, tint: 0.45, ph: 5.3 },
      { p: [16.9, 3.3, -1.2], r: 4.4, c: [1.00, 0.74, 0.45], i: 2.2, tint: 0.45, ph: 3.9 },
      { p: [13.22, 1.95, -3.0], r: 3.2, c: [1.00, 0.80, 0.55], i: 1.4, tint: 0.30, ph: 0.8 },
      { p: [12.5, 4.15, -3.35], r: 5.2, c: [1.00, 0.78, 0.50], i: 1.7, tint: 0.70, ph: 2.2 },
    ],
  },
  {
    key: 'E2', zone: 'houseE2', name: 'houseE2',
    cx: 12.5, wallW: 8.2,              // x 8.4..16.6 (lot 8..17)
    northZ: 9.5, southZ: 15.7,         // porch occupies z 8.0..9.5
    ridgeZ: 12.6, eaveN: 5.2, eaveS: 5.2, ridgeY: 9.9, // two and a half storeys — tall enough to read over E1 from the water
    ov: 0.35, rake: 0.4,
    porchW: 5.4, porchD: 1.5,
    siding: { base: '#7d8288', lap: [132, 137, 142], shadow: [52, 56, 60],
              grainDark: [90, 95, 100], grainLight: [212, 217, 222], hi: [232, 237, 242] },
    door: 0x2e4a66, shutter: 0x39424e, // slate-blue door, blue-grey shutters
    chimney: { x: 9.2, z: 14.5, yC: 8.6, h: 4.0 },
    // two north-slope dormers at cx ± 2.0, front face 1.15 m proud, both lit
    dormers: [
      { x: 10.5, dz: 10.9, bodyTop: 8.4, apexY: 9.2, lit: 1 },
      { x: 14.5, dz: 10.9, bodyTop: 8.4, apexY: 9.2, lit: 2 },
    ],
    windows: [
      ['N', 10.6, 4.1, 1, true], ['N', 14.4, 4.1, 2, true],
      ['N', 10.8, 1.6, 0], ['N', 14.2, 1.6, 2],
      ['E', 12.6, 4.1, 0], ['E', 12.6, 1.6, 0],
      ['W', 12.6, 4.1, 1], ['W', 12.6, 1.6, 0],
      ['S', 10.6, 4.1, 0], ['S', 14.4, 4.1, 1],
      ['S', 10.6, 1.6, 0], ['S', 14.4, 1.6, 0],
    ],
    lamps: [
      { p: [10.6, 4.1, 9.15], r: 4.4, c: [1.00, 0.74, 0.45], i: 2.2, tint: 0.45, ph: 0.9 },
      { p: [14.4, 4.1, 9.15], r: 4.4, c: [1.00, 0.74, 0.45], i: 2.2, tint: 0.45, ph: 3.1 },
      { p: [14.2, 1.6, 9.15], r: 4.0, c: [1.00, 0.74, 0.45], i: 2.0, tint: 0.45, ph: 5.2 },
      { p: [10.5, 7.85, 9.6], r: 3.2, c: [1.00, 0.76, 0.48], i: 1.6, tint: 0.50, ph: 1.7 },
      { p: [13.22, 1.95, 9.0], r: 2.8, c: [1.00, 0.80, 0.55], i: 1.0, tint: 0.30, ph: 4.4 },
      { p: [10.4, 4.85, 8.85], r: 3.8, c: [1.00, 0.78, 0.50], i: 1.3, tint: 0.70, ph: 0.3 },
      { p: [14.6, 4.85, 8.85], r: 3.8, c: [1.00, 0.78,0.50], i: 1.3, tint: 0.70, ph: 2.8 },
    ],
  },
  {
    // CW — the captain's house (round 8, west side): tall and narrow, east-west
    // ridge, and a widow's-walk platform on the ridge instead of dormers.
    // Coordinates are world coords (LAYOUT offset [-1, 0]: r12 1 m west).
    key: 'CW', zone: 'houseCW', name: 'houseCW',
    cx: -21.7, wallW: 5.0,              // x −24.2..−19.2
    northZ: 12.0, southZ: 19.6,        // porch occupies z 10.6..12.0
    ridgeZ: 15.8, eaveN: 5.6, eaveS: 5.6, ridgeY: 7.9, // two full storeys
    ov: 0.3, rake: 0.35,
    porchW: 3.4, porchD: 1.4,
    siding: { base: '#48627a', lap: [96, 124, 150], shadow: [28, 40, 52],
              grainDark: [48, 66, 84], grainLight: [168, 192, 214], hi: [196, 216, 232] },
    door: 0xc89a3a, shutter: 0x23262b, // ochre door, near-black shutters on the harbour blue
    chimney: { x: -20.2, z: 17.6, yC: 7.6, h: 3.2 }, // south slope, east end
    widow: { d: 2.2, railH: 1.0 },     // platform on the ridge, rail + snow
    windows: [
      ['N', -23.0, 2.1, 2, true], ['N', -20.4, 2.1, 1, true],
      ['N', -23.0, 4.6, 1], ['N', -20.4, 4.6, 2],
      ['E', 14.6, 4.6, 2], ['E', 14.6, 2.1, 1],
      ['W', 14.6, 4.6, 1], ['W', 14.6, 2.1, 0],
      ['S', -21.7, 2.1, 0],
    ],
    lamps: [
      { p: [-23.0, 2.1, 11.65], r: 4.6, c: [1.00, 0.74, 0.45], i: 2.4, tint: 0.45, ph: 0.6 },
      { p: [-20.4, 2.1, 11.65], r: 4.6, c: [1.00, 0.74, 0.45], i: 2.4, tint: 0.45, ph: 2.9 },
      { p: [-21.7, 4.6, 11.65], r: 4.2, c: [1.00, 0.78, 0.50], i: 1.8, tint: 0.40, ph: 4.7 },
      { p: [-20.98, 1.95, 11.8], r: 3.0, c: [1.00, 0.80, 0.55], i: 1.3, tint: 0.30, ph: 1.4 },
      { p: [-21.7, 8.7, 14.7], r: 3.4, c: [1.00, 0.78, 0.50], i: 1.2, tint: 0.45, ph: 3.6 },
    ],
  },
];

// Shift every world coordinate of a spec (walls/roof derive from cx/northZ/
// southZ/ridgeZ; windows, dormers, chimney and lamp-rig slots are explicit)
// so geometry, the virtual lamp rig and the bulb lines all move together.
function stagger(spec, layout = LAYOUT) {
  // r12: no silent [0, 0] fallback — a house missing from its layout table
  // is a bug that used to hide behind the default (and behind .map passing
  // the index as `layout`), sliding the house back to its base lot.
  const entry = layout[spec.key];
  if (!entry) throw new Error(`stagger(): no layout entry for house '${spec.key}'`);
  const [ox, oz] = entry;
  const s = {
    ...spec,
    cx: spec.cx + ox,
    northZ: spec.northZ + oz, southZ: spec.southZ + oz, ridgeZ: spec.ridgeZ + oz,
  };
  if (spec.chimney) {
    s.chimney = { ...spec.chimney, x: spec.chimney.x + ox, z: spec.chimney.z + oz };
  }
  // [face, a, b, ...]: on E/W faces `a` is a z coordinate, else an x
  s.windows = spec.windows.map(([face, a, b, ...rest]) =>
    [face, (face === 'E' || face === 'W') ? a + oz : a + ox, b, ...rest]);
  if (spec.dormers) {
    s.dormers = spec.dormers.map((d) =>
      ({ ...d, x: d.x + ox, dz: (d.dz ?? 10.9) + oz }));
  }
  // the west houses' gable attic light carries an x like any other window
  if (spec.attic) {
    s.attic = { ...spec.attic, x: spec.attic.x + ox };
  }
  s.lamps = spec.lamps.map((l) => ({ ...l, p: [l.p[0] + ox, l.p[1], l.p[2] + oz] }));
  return s;
}
// r12: an explicit arrow — .map(stagger) would pass the array index as
// `layout`, every lookup failed and the || [0, 0] default hid it.
const SPECS = BASE_SPECS.map((s) => stagger(s));

// ---- shared materials (one set per house; buckets stay ≤ 13) ----
function houseMaterials(spec) {
  const cladTex = clapboard(spec.siding);
  const shiPanel = shingles(true);   // courses parallel to the eaves (x)
  const shiPorch = shingles(false);
  const fin = FINISH[spec.key];
  const mats = {
    clad: new THREE.MeshStandardMaterial({ map: cladTex, roughness: 0.92 }),
    cladTex,
    panel: new THREE.MeshStandardMaterial({ map: shiPanel, roughness: 0.9 }),
    porchShi: new THREE.MeshStandardMaterial({ map: shiPorch, roughness: 0.9 }),
    snow: new THREE.MeshStandardMaterial({ color: 0xe9f0fb, roughness: 0.55 }),
    white: painted(WHITE),
    dark: painted(DARK),
    deck: painted(0x666b70, 0.9),
    step: painted(0x777c82, 0.9),
    door: painted(spec.door, 0.7),
    knob: painted(0xc8a860, 0.4),
    shutter: painted(spec.shutter, 0.8),
    // the eave fascia gets its own muted slate, NOT the white trim: under the
    // eave-string lamp the white board blew out into a straight gold gutter
    // strip along the lower edge of the roof snow (postcard close-up)
    fascia: painted(0x4a515c, 0.85),
    brick: masonry(fin.chimney, spec.chimney.yC + spec.chimney.h / 2),
    base: masonry(fin.base),
    clay: painted(0x8a4a34),
    gutter: painted(fin.gutter),
    lamp: new THREE.MeshBasicMaterial({ color: 0xffd9a0 }),
    glassUnlit: new THREE.MeshStandardMaterial({ map: glass(0), roughness: 0.25, metalness: 0.15 }),
    glassLit: [1, 2].map((v) => {
      const m = new THREE.MeshBasicMaterial({ map: glass(v) });
      m.name = 'room';
      return m;
    }),
  };
  mats.clad.name = 'clap';
  mats.clad.userData.age = fin.age;
  return mats;
}
// ---- geometry helpers ----

// Box with the hero's per-face clapboard UV baking (laps land on world-y
// multiples); `vOff` shifts the lap phase for walls stacked on top (the
// saltbox's north upper strip).
function sidedBox(w, h, d, vOff = 0) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  const faceScale = [
    [d / TILE, h / TILE], [d / TILE, h / TILE],
    [w / TILE, d / TILE], [w / TILE, d / TILE],
    [w / TILE, h / TILE], [w / TILE, h / TILE],
  ];
  for (let f = 0; f < 6; f++) {
    const [su, sv] = faceScale[f];
    for (let v = f * 4; v < f * 4 + 4; v++) {
      uv.setXY(v, uv.getX(v) * su, uv.getY(v) * sv + vOff);
    }
  }
  uv.needsUpdate = true;
  return geo;
}

// The side (gable) wall: one Shape covering the whole end profile — up the
// north wall, over the ridge apex, down the south wall — so a saltbox's
// asymmetric profile and a symmetric cape both come out right. Shape x is
// world z (mirrored for the east face so rotation.y = π/2 lands it correctly).
function gableGeo(spec, east) {
  const X = (z) => (east ? -z : z);
  const s = new THREE.Shape();
  s.moveTo(X(spec.northZ), 0);
  s.lineTo(X(spec.northZ), spec.eaveN);
  s.lineTo(X(spec.ridgeZ), spec.ridgeY);
  s.lineTo(X(spec.southZ), spec.eaveS);
  s.lineTo(X(spec.southZ), 0);
  s.closePath();
  const geo = new THREE.ShapeGeometry(s);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) / TILE, uv.getY(i) / TILE);
  }
  uv.needsUpdate = true;
  return geo;
}

// One roof slope: box panel + snow blanket, from the eave point (extended
// `ov` past the wall along the slope) up to the ridge. Returns the panel
// midpoint + normal so the caller can hang things off the slope.
function roofSide(g, spec, mats, side) {
  // side -1: north slope (eave at northZ), +1: south slope (eave at southZ)
  const wallZ = side < 0 ? spec.northZ : spec.southZ;
  const eaveY = side < 0 ? spec.eaveN : spec.eaveS;
  const run = spec.ridgeZ - wallZ;            // > 0 north, < 0 south
  const drop = spec.ridgeY - eaveY;
  const a = Math.atan2(drop, run);            // slope angle (signed)
  const slope = Math.abs(drop / run);        // |dy/dz|
  // eave point: extend the slope `ov` horizontally past the wall
  const ez = wallZ + (side < 0 ? -spec.ov : spec.ov);
  const ey = eaveY - spec.ov * slope;
  const spanX = spec.wallW + spec.rake * 2;
  const slopeLen = Math.hypot(spec.ridgeZ - ez, spec.ridgeY - ey) + 0.12;
  const panel = new THREE.Mesh(
    new THREE.BoxGeometry(spanX, 0.1, slopeLen), mats.panel);
  // rotation about x maps local +z to the up-slope direction (0, sin a, cos a)
  panel.rotation.x = -a;
  panel.position.set(
    spec.cx,
    (ey + spec.ridgeY) / 2,
    (ez + spec.ridgeZ) / 2);
  panel.castShadow = panel.receiveShadow = true;
  g.add(panel);
  // up-normal of the slope (flip if it points down — the south slope's)
  let ny = Math.cos(a), nz = -Math.sin(a);
  if (ny < 0) { ny = -ny; nz = -nz; }
  // the slope's snow, shaped by slope and wind (round 45), sitting `up`
  // proud of the shingles; world-axis geometry, so no rotation
  const up = 0.05;
  const snow = new THREE.Mesh(
    roofSnow([spec.cx, ey + ny * up, ez + nz * up],
      [spec.cx, spec.ridgeY + ny * up, spec.ridgeZ + nz * up],
      spanX + 0.06, 0.26), mats.snow);
  snow.castShadow = snow.receiveShadow = true;
  g.add(snow);
  // icicle row under the north eave (snowShapes eaveRows)
  if (side < 0) eaveRows.push([spec.cx - spanX / 2, ey - 0.1, ez - 0.03,
    spec.cx + spanX / 2, ez - 0.03]);
}

// North-facing shed porch: deck, corner posts, balustrades flanking the door
// gap, steps with snow, shingle-topped slab with a snow lip, door with casing,
// knob, wreath and the emissive porch lamp (its light is a rig slot).
function porch(g, spec, mats) {
  const { cx, northZ, porchW, porchD } = spec;
  const P = PORCH[spec.key];
  deck(g, mats, cx, northZ - porchD, porchW, porchD);
  const railZ = northZ - porchD + 0.12, e = porchW / 2 - 0.12;
  for (const s of [-1, 1]) {
    post(g, mats.white, P.post, cx + s * e, 0.25, railZ, 2.27);
    if (P.brace) brace(g, mats.white, cx + s * e, 2.48, railZ, -s);
  }
  // railings flanking the door gap
  balustrade(g, mats, P.rail, cx - e + 0.08, cx - 0.8, railZ, 0.25, [cx - 0.8]);
  balustrade(g, mats, P.rail, cx + 0.8, cx + e - 0.08, railZ, 0.25, [cx + 0.8]);
  steps(g, mats, cx, northZ - porchD, 1.9, P.hand);

  // shed roof: shingle top with a snow blanket riding the tilt (round 45),
  // white fascia slab under it
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(porchW + 0.4, 0.24, porchD + 0.5),
    [mats.white, mats.white, mats.porchShi, mats.white, mats.white, mats.white]);
  slab.position.set(cx, 2.64, northZ - porchD / 2);
  slab.rotation.x = -0.09;
  slab.castShadow = true;
  g.add(slab);
  const pd = (porchD + 0.5) / 2, pz = northZ - porchD / 2;
  const pSnow = new THREE.Mesh(
    roofSnow([cx, 2.76 - 0.09 * pd, pz - pd],
      [cx, 2.76 + 0.09 * pd, pz + pd], porchW + 0.42, 0.19),
    mats.snow);
  pSnow.castShadow = pSnow.receiveShadow = true;
  g.add(pSnow);
  // icicle row under the shed roof's north edge (snowShapes eaveRows)
  eaveRows.push([cx - (porchW / 2 + 0.2), 2.52 - 0.045 * (porchD + 0.5),
    northZ - porchD - 0.25, cx + (porchW / 2 + 0.2), northZ - porchD - 0.25]);

  // door + casing + knob via doors.js, then the wreath (evergreen ring,
  // door-red berries)
  door(g, mats, cx, 0.25, northZ - 0.02, 0.96, 2.08, P);
  hangGreens(spec.key, cx, 1.78, northZ, railZ, e);

  // porch lantern via doors.js; its light on the deck/posts/wall is a rig slot
  lantern(g, mats, cx + 0.86, 1.95, northZ - 0.02);
}

// ---- windows: hero's recipe (casing + sill + snow + muntined glass) ----
function addWindow(g, spec, mats, x, y, face, lit, shutters) {
  const win = buildWindow(mats, 0.82, 1.42,
    { lit, shutters, sash: SASH[spec.key], seed: x + 3.7 * y + spec.cx });
  hangWindow(g, win, face, x, y,
    spec.cx - spec.wallW / 2, spec.cx + spec.wallW / 2, spec.northZ, spec.southZ);
}

// Main-roof surface height at z (both slopes), from the spec's own eave /
// ridge numbers — so a dormer or chimney always fits whatever the house size.
function roofYAt(spec, z) {
  const zz = Math.min(Math.max(z, spec.northZ), spec.southZ);
  if (zz <= spec.ridgeZ) {
    const t = (zz - spec.northZ) / (spec.ridgeZ - spec.northZ);
    return spec.eaveN + (spec.ridgeY - spec.eaveN) * t;
  }
  const t = (zz - spec.ridgeZ) / (spec.southZ - spec.ridgeZ);
  return spec.ridgeY + (spec.eaveS - spec.ridgeY) * t;
}

// ---- north-slope dormer: one SOLID house-shaped body (side walls + gable
// peak) extruded level straight back into the main roof — everything inside
// the roof is hidden, so the front bottom edge simply starts below the roof
// surface and the extrusion runs until the level peak sinks under the main
// roof. Two flat roof panels ride the gable edges (snow on both), with a
// small overhang at the front and sides. No part of it pokes out of the back
// slope: the run stops at the main ridge at the latest.
function addDormer(g, spec, mats, d) {
  const dx = d.x;
  const frontZ = (d.dz ?? 10.9) - 1.15;   // front gable face
  const bodyTop = d.bodyTop ?? 8.0, apexY = d.apexY ?? 8.8;
  const hw = 0.62;                        // gable half width
  const ovS = 0.12, ovF = 0.15;           // side / front overhangs
  // how far back: the level ridge line at apexY crosses the main north roof
  // at zc; run 0.3 past it to bury the peak, never past the main ridge.
  const zc = spec.northZ + (spec.ridgeZ - spec.northZ) *
    ((apexY - spec.eaveN) / (spec.ridgeY - spec.eaveN));
  const zBack = Math.min(zc + 0.3, spec.ridgeZ);
  const footY = roofYAt(spec, frontZ) - 0.6; // front bottom edge, buried
  const s = new THREE.Shape();
  s.moveTo(-hw, footY); s.lineTo(-hw, bodyTop); s.lineTo(0, apexY);
  s.lineTo(hw, bodyTop); s.lineTo(hw, footY); s.closePath();
  const body = new THREE.Mesh(
    new THREE.ExtrudeGeometry(s, { depth: zBack - frontZ, bevelEnabled: false }),
    mats.clad);
  body.position.set(dx, 0, frontZ);
  body.castShadow = true;
  // clapboard UVs from world position so the laps line up with the walls
  const bpos = body.geometry.attributes.position;
  const buv = body.geometry.attributes.uv;
  for (let i = 0; i < buv.count; i++) buv.setXY(i, bpos.getX(i) / TILE, bpos.getY(i) / TILE);
  buv.needsUpdate = true;
  g.add(body);
  // two roof panels: ridge at apexY sloping down to the side eaves, running
  // level back from a front overhang to zBack; snow blanket on each
  const th = Math.atan((apexY - bodyTop) / hw);
  const L = (hw + ovS) / Math.cos(th) + 0.08;
  const D = zBack - (frontZ - ovF);
  const zC = (frontZ - ovF + zBack) / 2;
  for (const side of [-1, 1]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(L, 0.08, D), mats.panel);
    panel.rotation.z = -side * th;        // +x end up for the left panel
    panel.position.set(
      dx + side * Math.cos(th) * (L / 2 - 0.04) + side * Math.sin(th) * 0.05,
      apexY - Math.sin(th) * (L / 2 - 0.04) + Math.cos(th) * 0.05,
      zC);
    panel.castShadow = true;
    g.add(panel);
    const snow = new THREE.Mesh(snowSlab(L + 0.04, 0.1, D + 0.04), mats.snow);
    snow.rotation.z = panel.rotation.z;
    snow.position.set(
      panel.position.x + side * Math.sin(th) * 0.09,
      panel.position.y + Math.cos(th) * 0.09,
      zC);
    snow.castShadow = true;
    g.add(snow);
  }
  // window in the gable face (d.lit overrides the E2 east-half rule)
  const winLit = d.lit ?? (dx < spec.cx ? 1 : 0);
  const win = buildWindow(mats, 0.58, 0.8,
    { lit: winLit, sash: [2, 1], seed: dx + 5.1 * bodyTop });
  hangWindow(g, win, 'N', dx, bodyTop - 0.55, 0, 0, frontZ, 0);
}

// ---- chimney: brick shaft, dark cap, snow (hero's recipe). The shaft starts
// BELOW the roof surface at its lowest edge (deepest z), so no gap floats
// above the slope — the buried part is hidden by the roof. ----
function addChimney(g, spec, mats) {
  const c = spec.chimney;
  const topY = c.yC + c.h / 2;            // keep the spec's silhouette height
  const footY = roofYAt(spec, c.z + 0.45) - 0.3; // lowest edge, buried
  chimney(g, mats, c.x, c.z, footY, topY, FINISH[spec.key].pots);
}

// ---- one house ----
function buildHouse(scene, spec) {
  const g = new THREE.Group();
  g.name = spec.name;
  const mats = houseMaterials(spec);
  const { cx, northZ, southZ } = spec;
  const cy = (northZ + southZ) / 2;
  const wallD = southZ - northZ;

  // walls: full-depth box up to the lower eave; the saltbox adds a strip
  // from eaveS up to the taller north eave (lap phase shifted to match)
  const lowH = Math.min(spec.eaveN, spec.eaveS);
  const walls = new THREE.Mesh(sidedBox(spec.wallW, lowH, wallD), mats.clad);
  walls.position.set(cx, lowH / 2, cy);
  walls.castShadow = true;
  g.add(walls);
  if (spec.eaveN > lowH) {
    const strip = new THREE.Mesh(
      sidedBox(spec.wallW, spec.eaveN - lowH, 0.14, lowH / TILE), mats.clad);
    strip.position.set(cx, (lowH + spec.eaveN) / 2, northZ + 0.07);
    strip.castShadow = true;
    g.add(strip);
  }

  // roof slopes + snow, ridge cap + snow, gable ends 2 cm proud
  roofSide(g, spec, mats, -1);
  roofSide(g, spec, mats, 1);
  const spanX = spec.wallW + spec.rake * 2;
  const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(spanX + 0.06, 0.09, 0.3), mats.dark);
  ridgeCap.position.set(cx, spec.ridgeY + 0.07, spec.ridgeZ);
  ridgeCap.castShadow = true;
  g.add(ridgeCap);
  const ridgeSnow = new THREE.Mesh(snowSlab(spanX + 0.06, 0.17, 0.5), mats.snow);
  ridgeSnow.position.set(cx, spec.ridgeY + 0.14, spec.ridgeZ);
  g.add(ridgeSnow);
  for (const east of [true, false]) {
    const gable = new THREE.Mesh(gableGeo(spec, east), mats.clad);
    gable.position.set(cx + (east ? 1 : -1) * (spec.wallW / 2 + 0.02), 0, 0);
    gable.rotation.y = east ? Math.PI / 2 : -Math.PI / 2;
    gable.castShadow = true;
    g.add(gable);
  }

  // foundation + corner boards + eave fascia + gutters (trim buckets)
  const fin = FINISH[spec.key];
  foundation(g, mats.base, mats.white,
    cx - spec.wallW / 2, cx + spec.wallW / 2, northZ, southZ);
  for (const sx of [1, -1]) {
    for (const [sz, eaveY] of [[-1, spec.eaveN], [1, spec.eaveS]]) {
      cornerBoard(g, mats.white, cx + sx * spec.wallW / 2,
        cy + sz * wallD / 2, 0.42, eaveY);
    }
  }
  const fasciaGeo = bevelBox(spanX, 0.2, 0.05);
  const friezeGeo = bevelBox(spec.wallW, 0.2, 0.05);
  for (const side of [-1, 1]) {
    const wallZ = side < 0 ? northZ : southZ;
    const eaveY = side < 0 ? spec.eaveN : spec.eaveS;
    // the roof has already fallen `ov` past the wall: drop the fascia by the
    // slope over the overhang, or the board sticks out through the roof
    const drop = spec.ov * (spec.ridgeY - eaveY) / Math.abs(spec.ridgeZ - wallZ);
    const f = new THREE.Mesh(fasciaGeo, mats.fascia);
    f.position.set(cx, eaveY - drop - 0.12, wallZ + side * (spec.ov - 0.02));
    g.add(f);
    const frieze = new THREE.Mesh(friezeGeo, mats.white);
    frieze.position.set(cx, eaveY - 0.16, wallZ + side * 0.02);
    g.add(frieze);
    if (fin.sides.includes(side < 0 ? 'N' : 'S')) {
      const gz = wallZ + side * (spec.ov + 0.06);
      const gy = eaveY - drop - 0.12;
      gutter(g, mats.gutter,
        [cx - spanX / 2, gy, gz], [cx + spanX / 2, gy, gz], fin.end,
        wallZ + side * 0.06);
    }
  }

  for (const [face, a, b, lit, shut] of spec.windows) {
    addWindow(g, spec, mats, a, b, face, lit, shut);
  }
  for (const d of spec.dormers || []) addDormer(g, spec, mats, d);
  if (spec.chimney) addChimney(g, spec, mats);
  porch(g, spec, mats);
  if (spec.widow) addWidowsWalk(g, spec, mats);

  // ---- merge pass: fold everything into one mesh per material family ----
  const vcTrim = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const vcDeck = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  // virtual lamplight: this house's OWN rig only (its windows, porch lamp and
  // eave string), gains tuned like the hero's (snow and trim clip at 1)
  const rig = heroLampRig.createRig(spec.lamps);
  const gains = new Map([[mats.snow, 0.45], [vcTrim, 0.6]]);
  for (const m of [mats.clad, mats.panel, mats.porchShi, mats.snow, vcTrim,
                   vcDeck, mats.shutter, mats.door, mats.brick, mats.base]) {
    rig.apply(m, gains.get(m) ?? 1.0);
  }
  const meta = {
    clad: [mats.clad, true, false],
    panel: [mats.panel, true, true],
    porchShi: [mats.porchShi, true, false],
    snow: [mats.snow, false, true],
    vcTrim: [vcTrim, true, false],
    vcDeck: [vcDeck, true, true],
    shutter: [mats.shutter, true, false],
    fascia: [mats.fascia, true, false],
    glass0: [mats.glassUnlit, false, false],
    glass1: [mats.glassLit[0], false, false],
    glass2: [mats.glassLit[1], false, false],
    lamp: [mats.lamp, false, false],
    door: [mats.door, false, false],
    brick: [mats.brick, true, true],
    base: [mats.base, false, true],
  };
  const routes = new Map([
    [mats.clad, 'clad'], [mats.panel, 'panel'], [mats.porchShi, 'porchShi'],
    [mats.snow, 'snow'], [mats.shutter, 'shutter'], [mats.brick, 'brick'], [mats.fascia, 'fascia'],
    [mats.glassUnlit, 'glass0'], [mats.glassLit[0], 'glass1'], [mats.glassLit[1], 'glass2'],
    [mats.lamp, 'lamp'], [mats.door, 'door'],
    [mats.deck, 'vcDeck'], [mats.step, 'vcDeck'],
    [mats.white, 'vcTrim'], [mats.dark, 'vcTrim'], [mats.knob, 'vcTrim'],
    [mats.clay, 'vcTrim'], [mats.gutter, 'vcTrim'], [mats.base, 'base'],
  ]);
  const vcColors = new Map([
    [mats.white, WHITE], [mats.dark, DARK], [mats.knob, 0xc8a860],
    [mats.deck, 0x666b70], [mats.step, 0x777c82],
    [mats.clay, 0x8a4a34], [mats.gutter, fin.gutter],
  ]);
  mergeStaticParts(g, routes, vcColors, meta, spec.name);

  scene.add(g);
  return { key: spec.key, rig, group: g };
}

export function buildTownHouses(scene) {
  const houses = SPECS.map((s) => buildHouse(scene, s));
  return { houses };
}

// ---- the town houses' Christmas-light layout (consumed by createLightShow
// BEFORE the bulb geometry is built; zones houseW / houseE1 / houseE2) ----
export function townHouseLayouts() {
  const lines = [];
  for (const s of SPECS) {
    const { cx, northZ, wallW, rake, ov, eaveN } = s;
    // one eave string under the north fascia — deliberately ~1/3 the hero's
    const x0 = cx - wallW / 2 - rake, x1 = cx + wallW / 2 + rake;
    // hang clear of the roof snow: below the fascia lip and proud of the
    // deeper round-45 snow blanket's lower edge
    const ez = northZ - ov - 0.38;
    lines.push({ zone: s.zone, spacing: 0.55, a: [x0, eaveN - 0.42, ez], b: [x1, eaveN - 0.42, ez] });
    // outlines round the north-face windows that carry room light
    const zw = northZ - 0.16;
    for (const [face, x, y, lit] of s.windows) {
      if (face !== 'N' || !lit) continue;
      const hw = 0.56, hh = 0.87;
      lines.push({ zone: s.zone, wall: northZ, spacing: 0.34, a: [x - hw, y + hh, zw], b: [x + hw, y + hh, zw] });
      lines.push({ zone: s.zone, wall: northZ, spacing: 0.34, a: [x + hw, y + hh, zw], b: [x + hw, y - hh, zw] });
      lines.push({ zone: s.zone, wall: northZ, spacing: 0.34, a: [x + hw, y - hh, zw], b: [x - hw, y - hh, zw] });
      lines.push({ zone: s.zone, wall: northZ, spacing: 0.34, a: [x - hw, y - hh, zw], b: [x - hw, y + hh, zw] });
    }
    // E2's dormer gables get their own V strings (the house's signature)
    if (s.dormers) {
      for (const d of s.dormers) {
        const dz = d.dz ?? 10.9, bodyTop = d.bodyTop ?? 8.0, apexY = d.apexY ?? 8.8;
        // bulbs ride IN FRONT of the dormer roof panels' front edge (the
        // panels overhang the gable face by ovF = 0.15 and hid bulbs that sat
        // 0.12 proud): 0.30 out from the face clears the panel, and the V
        // dips 2-5 cm so the bulbs hang below the panel lip, not inside it
        const zf = dz - 1.15 - 0.30;
        lines.push({ zone: s.zone, spacing: 0.35, a: [d.x - 0.62, bodyTop - 0.02, zf], b: [d.x, apexY - 0.05, zf] });
        lines.push({ zone: s.zone, spacing: 0.35, a: [d.x, apexY - 0.05, zf], b: [d.x + 0.62, bodyTop - 0.02, zf] });
      }
    }
    // CW's widow's walk: job 3 put the string on all FOUR cap-rail sides —
    // the north-only strand left the south and end rails dark
    if (s.widow) {
      const W = s.wallW + 0.6;
      const railY = s.ridgeY + 0.24 + 0.06 + s.widow.railH - 0.14;
      const zrN = s.ridgeZ - s.widow.d / 2 - 0.12;
      const zrS = s.ridgeZ + s.widow.d / 2 + 0.12;
      lines.push({ zone: s.zone, spacing: 0.4, a: [s.cx - W / 2, railY, zrN], b: [s.cx + W / 2, railY, zrN] });
      lines.push({ zone: s.zone, spacing: 0.4, a: [s.cx - W / 2, railY, zrS], b: [s.cx + W / 2, railY, zrS] });
      for (const sx of [-1, 1]) {
        lines.push({ zone: s.zone, spacing: 0.4, a: [s.cx + sx * (W / 2 + 0.12), railY, zrN], b: [s.cx + sx * (W / 2 + 0.12), railY, zrS] });
      }
    }
  }
  return lines;
}

// ---- round 8: the west-side houses ----
// GR (Greek Revival, gable to the water) and GM (gambrel) carry a
// NORTH-SOUTH ridge — the builders above are east-west only — so they get
// their own profile-driven builder here. The profile is a list of
// [x-offset-from-cx, y] points from the eave up to the ridge; a straight
// gable is two points, a gambrel is three (steep lower slope, shallow
// upper). Same construction language as the town houses: canvas siding,
// snow on every upward face, lit windows, one merge pass (~13 renderable
// objects), and its own lamp rig riding its own bulb zone. No PointLights.

const WEST_SPECS = [
  {
    key: 'GR', zone: 'houseGR', name: 'houseGR', outline: 'rake',
    cx: -25.9, wallW: 7.2,               // x −29.5..−22.3 (behind the shops)
    northZ: -2.9, southZ: 3.3,          // temple portico occupies z −4.25..−2.9
    eaveWallY: 5.6,
    profile: [[3.6, 5.6], [0, 7.8]],    // low-pitched gable, ridge runs N-S
    ov: 0.35, rake: 0.4,
    siding: { base: '#e3d5b3', lap: [228, 214, 180], shadow: [126, 114, 88],
              grainDark: [168, 156, 128], grainLight: [255, 249, 232], hi: [255, 252, 242] },
    door: 0x245c40, shutter: 0x1f3a2c, // deep-green door + shutters on the cream
    chimney: { x: -24.0, z: 1.9, yC: 7.0, h: 2.0 }, // east slope, near the south gable
    // tall 6-over-6 windows (the west builder's own taller addWindowNS),
    // face / a / y / lit / shutters — same convention as the east-west specs
    windows: [
      ['N', -27.9, 2.15, 1, true], ['N', -23.9, 2.15, 2, true],
      ['E', -1.1, 2.15, 1], ['E', 1.5, 2.15, 0],
      ['E', -1.1, 4.35, 2], ['E', 1.5, 4.35, 0],
      ['W', -1.1, 2.15, 0], ['W', 1.5, 2.15, 1],
      ['W', -1.1, 4.35, 0], ['W', 1.5, 4.35, 2],
      ['S', -27.7, 2.15, 0], ['S', -24.1, 2.15, 1],
      ['S', -27.7, 4.35, 0], ['S', -24.1, 4.35, 0],
    ],
    // the gable's round attic window — the temple front's eye
    attic: { kind: 'round', x: -25.9, y: 6.55 },
    portico: { w: 7.6, d: 1.35 },
    lamps: [
      { p: [-27.9, 2.15, -3.2], r: 4.8, c: [1.00, 0.74, 0.45], i: 2.5, tint: 0.45, ph: 0.7 },
      { p: [-23.9, 2.15, -3.2], r: 4.8, c: [1.00, 0.74, 0.45], i: 2.5, tint: 0.45, ph: 3.1 },
      { p: [-25.9, 3.40, -4.3], r: 4.0, c: [1.00, 0.80, 0.55], i: 1.5, tint: 0.35, ph: 2.0 },
      { p: [-25.9, 6.55, -3.2], r: 2.8, c: [1.00, 0.78, 0.50], i: 1.3, tint: 0.55, ph: 4.4 },
      { p: [-25.14, 2.15, -3.0], r: 2.4, c: [1.00, 0.80, 0.55], i: 1.1, tint: 0.30, ph: 5.6 },
    ],
  },
  {
    // GM — the gambrel on the common's north-east shoulder: north-south ridge,
    // steep lower slope to the knee then a shallow cap. Its east front stands
    // behind houseW's ridge by design (43% of the
    // upper band reads from the postcard camera). Coordinates are world coords.
    key: 'GM', zone: 'houseGM', name: 'houseGM', outline: 'gambrel',
    cx: -12.6, wallW: 7.2,              // x −16.2..−9
    northZ: 11.2, southZ: 17.4,        // porch occupies z 9.8..11.2
    eaveWallY: 4.4,
    profile: [[3.6, 4.4], [2.2, 6.4], [0, 8.7]], // gambrel: steep knee, shallow cap
    ov: 0.3, rake: 0.35,
    siding: { base: '#4f6146', lap: [104, 124, 92], shadow: [30, 40, 26],
              grainDark: [60, 76, 52], grainLight: [170, 190, 150], hi: [200, 216, 180] },
    door: 0x8a2f22, shutter: 0xe8e2d2, // oxblood door + frost-white shutters on the moss
    chimney: { x: -9.7, z: 12.6, yC: 7.8, h: 3.0 }, // lower east slope, near the north gable
    windows: [
      ['N', -14.3, 2.1, 1, true], ['N', -10.9, 2.1, 2, true],
      ['E', 13.0, 2.1, 1], ['E', 15.6, 2.1, 0],
      ['W', 13.0, 2.1, 0], ['W', 15.6, 2.1, 1],
      ['S', -14.3, 2.1, 0], ['S', -10.9, 2.1, 1],
    ],
    // the gambrel's loft light — a small lit rectangle in the north gable
    attic: { kind: 'rect', x: -12.6, y: 6.9 },
    porchW: 3.6, porchD: 1.4,
    lamps: [
      { p: [-14.3, 2.1, 10.85], r: 4.6, c: [1.00, 0.74, 0.45], i: 2.4, tint: 0.45, ph: 0.9 },
      { p: [-10.9, 2.1, 10.85], r: 4.6, c: [1.00, 0.74, 0.45], i: 2.4, tint: 0.45, ph: 3.4 },
      { p: [-12.6, 3.3, 9.9], r: 3.6, c: [1.00, 0.80, 0.55], i: 1.4, tint: 0.35, ph: 2.2 },
      { p: [-12.6, 6.9, 10.9], r: 2.6, c: [1.00, 0.78, 0.50], i: 1.2, tint: 0.50, ph: 4.9 },
      { p: [-11.84, 1.95, 11.0], r: 2.2, c: [1.00, 0.80, 0.55], i: 1.0, tint: 0.30, ph: 1.7 },
    ],
  },
  {
    // NF — the new brown farmhouse on the hill between the hero and E2
    // (r9 job 2): narrow (6 m), two full storeys under a steep 55° gable
    // turned to the water, deep barn-brown siding — the one house that reads
    // as brick-dark from the postcard without being brick. NORTH-SOUTH ridge
    // like GR/GM; WEST_LAYOUT entry [0, 0], so stagger() passes it through
    // at these world coordinates.
    key: 'NF', zone: 'houseNF', name: 'houseNF', outline: 'rake',
    cx: 24, wallW: 6.0,               // x 21..27 — the gap east of E2, south of the hero
    northZ: 19, southZ: 25,          // porch occupies z 17.6..19
    eaveWallY: 5.4,
    profile: [[3.0, 5.4], [0, 9.4]], // steep gable, ridge runs N-S (gable to the water)
    ov: 0.3, rake: 0.35,
    siding: { base: '#59392a', lap: [126, 86, 60], shadow: [46, 30, 20],
              grainDark: [70, 46, 30], grainLight: [190, 150, 114], hi: [220, 184, 148] },
    door: 0x2e5c42, shutter: 0x23262b, // evergreen door + near-black shutters on the brown
    chimney: { x: 25.3, z: 21.0, yC: 7.4, h: 2.8 }, // east slope, mid-depth
    // two full storeys of tall 6-over-6 windows (west builder's addWindowNS)
    windows: [
      ['N', 22.6, 2.0, 1, true], ['N', 25.4, 2.0, 2, true],
      ['N', 22.6, 4.2, 1], ['N', 25.4, 4.2, 0],
      ['E', 21.0, 2.0, 0], ['E', 23.0, 4.2, 0],
      ['W', 21.0, 2.0, 0], ['W', 23.0, 4.2, 0],
      ['S', 22.6, 2.0, 0], ['S', 25.4, 2.0, 1],
      ['S', 22.6, 4.2, 0], ['S', 25.4, 4.2, 0],
    ],
    // the gable's loft light — a small lit rectangle (GR's eye is round)
    attic: { kind: 'rect', x: 24, y: 6.9 },
    porchW: 3.2, porchD: 1.4,
    lamps: [
      { p: [22.6, 2.0, 18.55], r: 4.4, c: [1.00, 0.74, 0.45], i: 2.3, tint: 0.45, ph: 0.8 },
      { p: [25.4, 2.0, 18.55], r: 4.4, c: [1.00, 0.74, 0.45], i: 2.3, tint: 0.45, ph: 3.2 },
      { p: [22.6, 4.2, 18.6], r: 3.4, c: [1.00, 0.78, 0.50], i: 1.6, tint: 0.45, ph: 1.9 },
      { p: [24, 6.9, 18.7], r: 2.6, c: [1.00, 0.78, 0.50], i: 1.1, tint: 0.50, ph: 4.6 },
      { p: [24.76, 2.0, 18.8], r: 2.6, c: [1.00, 0.80, 0.55], i: 1.2, tint: 0.30, ph: 5.5 },
    ],
  },
].map((s) => stagger(s, WEST_LAYOUT));

// One roof panel for a north-south-ridge house: a segment of the profile
// (p0 eave-ward, p1 ridge-ward; x offsets are SIGNED by `side`, −1 west /
// +1 east) becomes a box panel rotated about z, plus its snow blanket.
// The eave end of the first segment is carried `ov` horizontally past the
// wall and down along the slope, exactly like roofSide() does for the
// east-west houses.
function roofPanelNS(g, spec, mats, side, p0, p1, first) {
  let [o0, y0] = p0;
  if (first) {
    const [o1, y1] = p1;
    const slope = Math.abs((y1 - y0) / (o1 - o0));
    o0 += spec.ov;
    y0 -= spec.ov * slope;
  }
  const x0 = side * o0, x1 = side * p1[0];
  const dx = x1 - x0, dy = p1[1] - y0;
  const L = Math.hypot(dx, dy) + 0.12;
  const a = Math.atan2(dy, dx);
  const spanZ = (spec.southZ - spec.northZ) + spec.rake * 2;
  const cz = (spec.northZ + spec.southZ) / 2;
  const mx = spec.cx + (x0 + x1) / 2;
  const my = (y0 + p1[1]) / 2;
  const panel = new THREE.Mesh(new THREE.BoxGeometry(L, 0.1, spanZ), mats.panel);
  panel.rotation.z = a;
  panel.position.set(mx, my, cz);
  panel.castShadow = panel.receiveShadow = true;
  g.add(panel);
  // up-normal of the panel: the box's local y-axis after rotation.z is
  // (−sin a, cos a) — the old code mirrored x and put the snow blanket on the
  // UNDERSIDE of every east slope (bare shingle on GM's lower slope and on
  // NF's east face), so take the true local axis and flip it down-pointing.
  let ny = Math.cos(a), nx = -Math.sin(a);
  if (ny < 0) { ny = -ny; nx = -nx; }
  const snow = new THREE.Mesh(
    roofSnow([spec.cx + x0 + nx * 0.05, y0 + ny * 0.05, cz],
      [spec.cx + x1 + nx * 0.05, p1[1] + ny * 0.05, cz],
      spanZ + 0.04, 0.26), mats.snow);
  snow.castShadow = snow.receiveShadow = true;
  g.add(snow);
}

// The gable end wall (north or south): one Shape filling the whole end —
// wall up to the eave, then the profile (straight gable or gambrel break)
// up to the ridge — so both ridge orientations share one builder.
function gableGeoNS(spec) {
  const prof = spec.profile;
  const s = new THREE.Shape();
  const [hw, eaveY] = prof[0];
  s.moveTo(-hw, 0);
  for (let k = 0; k < prof.length; k++) s.lineTo(-prof[k][0], prof[k][1]);
  for (let k = prof.length - 2; k >= 0; k--) s.lineTo(prof[k][0], prof[k][1]);
  s.lineTo(hw, 0);
  s.closePath();
  const geo = new THREE.ShapeGeometry(s);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) / TILE, uv.getY(i) / TILE);
  }
  uv.needsUpdate = true;
  return geo;
}

// Roof-surface height at world x for a north-south-ridge house: walk the
// profile segments from the eave offset down to the ridge offset.
function roofYAtNS(spec, x) {
  const off = Math.abs(x - spec.cx);
  const prof = spec.profile;
  for (let k = 0; k < prof.length - 1; k++) {
    const [o0, y0] = prof[k], [o1, y1] = prof[k + 1];
    if (off <= o0 && off >= o1) {
      return y0 + (y1 - y0) * (o0 - off) / (o0 - o1);
    }
  }
  return prof[prof.length - 1][1];
}

// Chimney for the north-south houses: same recipe as addChimney (buried
// foot, silhouette-preserving height, cap + snow), but the roof height
// walks the profile across x instead of z.
function addChimneyNS(g, spec, mats) {
  const c = spec.chimney;
  const topY = c.yC + c.h / 2;
  const outer = c.x + Math.sign(c.x - spec.cx) * 0.45; // lowest roof edge
  const footY = roofYAtNS(spec, outer) - 0.3;
  chimney(g, mats, c.x, c.z, footY, topY, FINISH[spec.key].pots);
}

// The tall windows of the west houses: addWindow's recipe at Greek
// Revival scale (1.02 x 2.06 casing, 0.86 x 1.9 pane), same faces.
function addWindowNS(g, spec, mats, x, y, face, lit, shutters) {
  const win = buildWindow(mats, 0.86, 1.9,
    { lit, shutters, sash: SASH[spec.key], seed: x + 3.7 * y + spec.cx });
  hangWindow(g, win, face, x, y,
    spec.cx - spec.wallW / 2, spec.cx + spec.wallW / 2, spec.northZ, spec.southZ);
}

// The gable's attic window: a round oculus (GR's temple-front eye) or a
// small rectangle (the gambrel's loft light), lit from inside.
function addAtticWindow(g, spec, mats, a) {
  const w = new THREE.Group();
  if (a.kind === 'round') {
    const frame = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.055, 8, 22), mats.white);
    w.add(frame);
    const pane = new THREE.Mesh(
      room(new THREE.CircleGeometry(0.31, 20), 0.62, 0.62, a.x, 0.8), mats.glassLit[0]);
    pane.position.z = 0.03;
    w.add(pane);
    const barV = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.62, 0.02), mats.white);
    barV.position.z = 0.05;
    w.add(barV);
    const barH = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.02, 0.02), mats.white);
    barH.position.z = 0.05;
    w.add(barH);
  } else {
    w.add(buildWindow(mats, 0.68, 0.88,
      { lit: 2, sash: [2, 1], seed: a.x + a.y, level: 0.7 }));
  }
  w.position.set(a.x, a.y, spec.northZ - 0.08);
  w.rotation.y = Math.PI; // face north, toward the water
  g.add(w);
}

// The Greek Revival temple front: a columned portico under the gable —
// deck, four columns with bases and capitals, an entablature with its snow
// slab, then the usual door with casing, transom, knob, wreath and lamp.
// No shed roof: the main gable IS the pediment.
function portico(g, spec, mats) {
  const { cx, northZ } = spec;
  const W = spec.portico.w, D = spec.portico.d;
  deck(g, mats, cx, northZ - D, W, D);
  const colZ = northZ - D + 0.2;
  for (const px of [cx - 2.9, cx - 1.0, cx + 1.0, cx + 2.9]) {
    column(g, mats.white, px, 0.25, colZ, 3.14);
  }
  // entablature + its cornice boards (the portico's "pediment line")
  put(g, bevelBox(W + 0.3, 0.42, 0.46, 0.015), mats.white, cx, 3.60, colZ);
  put(g, bevelBox(W + 0.42, 0.06, 0.58, 0.02), mats.white, cx, 3.79, colZ);
  put(g, bevelBox(W + 0.34, 0.035, 0.5, 0.012), mats.white, cx, 3.5, colZ);
  put(g, new THREE.BoxGeometry(W + 0.36, 0.12, 0.5), mats.snow, cx, 3.87, colZ);
  steps(g, mats, cx, northZ - D, 2.1, 0);

  // door + casing via doors.js, transom over it; the wreath stays
  door(g, mats, cx, 0.25, northZ - 0.02, 1, 2.2, { ...PORCH[spec.key], top: 2.72 });
  const transom = new THREE.Mesh(
    room(new THREE.PlaneGeometry(0.96, 0.4), 0.96, 0.4, cx, 0.9), mats.glassLit[0]);
  transom.position.set(cx, 2.71, northZ - 0.04);
  transom.rotation.y = Math.PI;
  g.add(transom);
  put(g, bevelBox(1, 0.05, 0.08), mats.white, cx, 2.475, northZ - 0.06);
  for (const bx of [cx - 0.24, cx, cx + 0.24]) {
    put(g, new THREE.BoxGeometry(0.02, 0.44, 0.03), mats.white, bx, 2.71, northZ - 0.05, false);
  }
  hangGreens(spec.key, cx, 1.95, northZ);

  // porch lantern via doors.js; its light on the door wall is a rig slot
  lantern(g, mats, cx + 0.88, 2.1, northZ - 0.02);
}

// The captain's widow's walk: a railed lookout platform standing on the
// ridge — deck on the ridge cap, posts, cap rails with a snow cap, a mid
// rail on the long sides. (Round 8, house CW; no dormers, the walk is the
// silhouette.) Static parts: added before buildHouse's merge pass.
function addWidowsWalk(g, spec, mats) {
  const wd = spec.widow;
  const W = spec.wallW + 0.6, D = wd.d;
  const deckY = spec.ridgeY + 0.24;
  // white trim, not grey decking: from the postcard camera the grey deck read
  // as a black hole under the rail (round-8 shot review)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(W, 0.12, D), mats.white);
  deck.position.set(spec.cx, deckY, spec.ridgeZ);
  deck.castShadow = deck.receiveShadow = true;
  g.add(deck);
  // job 3: a solid boxed curb under the deck, sunk into both roof slopes.
  // Without it the walk floated — daylight showed under the deck between it
  // and the slopes. The bottom sits 30 cm below the roof surface at the
  // deck's z-edges, so the curb reads seated from every angle.
  const slope = (spec.ridgeY - spec.eaveN) / (spec.ridgeZ - spec.northZ);
  const yBot = spec.ridgeY - (D / 2) * slope - 0.3;
  const curb = new THREE.Mesh(new THREE.BoxGeometry(W, deckY - yBot, D), mats.white);
  curb.position.set(spec.cx, (yBot + deckY) / 2, spec.ridgeZ);
  curb.castShadow = curb.receiveShadow = true;
  g.add(curb);
  const px = [spec.cx - W / 2 + 0.06, spec.cx, spec.cx + W / 2 - 0.06];
  const pz = [spec.ridgeZ - D / 2 + 0.06, spec.ridgeZ + D / 2 - 0.06];
  const postGeo = bevelBox(0.09, wd.railH, 0.09);
  for (const z of pz) for (const x of px) {
    const p = new THREE.Mesh(postGeo, mats.white);
    p.position.set(x, deckY + 0.06 + wd.railH / 2, z);
    p.castShadow = true;
    g.add(p);
  }
  const railY = deckY + 0.06 + wd.railH;
  for (const z of pz) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(W, 0.07, 0.1), mats.white);
    r.position.set(spec.cx, railY, z);
    g.add(r);
    const rs = new THREE.Mesh(snowSlab(W - 0.06, 0.09, 0.13), mats.snow);
    rs.position.set(spec.cx, railY + 0.065, z);
    g.add(rs);
    const m = new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, 0.05, 0.06), mats.white);
    m.position.set(spec.cx, deckY + 0.06 + wd.railH * 0.55, z);
    g.add(m);
  }
  for (const x of [spec.cx - W / 2 + 0.06, spec.cx + W / 2 - 0.06]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, D - 0.12), mats.white);
    r.position.set(x, railY, spec.ridgeZ);
    g.add(r);
  }
}

// One west house (north-south ridge). Mirrors buildHouse's construction and
// merge pass; the profile drives the roof panels, gable ends, chimney foot
// and (via westHouseLayouts) the bulb strings.
function buildWestHouse(scene, spec) {
  const g = new THREE.Group();
  g.name = spec.name;
  const mats = houseMaterials(spec);
  const { cx, northZ, southZ } = spec;
  const cy = (northZ + southZ) / 2;
  const wallD = southZ - northZ;
  const eaveY = spec.eaveWallY;
  const hw = spec.wallW / 2;
  const ridgeY = spec.profile[spec.profile.length - 1][1];
  const spanZ = wallD + spec.rake * 2;

  // walls up to the eave line
  const walls = new THREE.Mesh(sidedBox(spec.wallW, eaveY, wallD), mats.clad);
  walls.position.set(cx, eaveY / 2, cy);
  walls.castShadow = true;
  g.add(walls);

  // roof panels (west + east, every profile segment) + snow
  for (const side of [-1, 1]) {
    for (let k = 0; k < spec.profile.length - 1; k++) {
      roofPanelNS(g, spec, mats, side, spec.profile[k], spec.profile[k + 1], k === 0);
    }
  }
  // ridge cap + snow, running north-south
  const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.09, spanZ + 0.06), mats.dark);
  ridgeCap.position.set(cx, ridgeY + 0.07, cy);
  ridgeCap.castShadow = true;
  g.add(ridgeCap);
  const ridgeSnow = new THREE.Mesh(snowSlab(0.5, 0.17, spanZ + 0.06), mats.snow);
  ridgeSnow.position.set(cx, ridgeY + 0.14, cy);
  g.add(ridgeSnow);

  // gable ends north + south, 2 cm proud
  for (const north of [true, false]) {
    const gable = new THREE.Mesh(gableGeoNS(spec), mats.clad);
    gable.position.set(cx, 0, north ? northZ - 0.02 : southZ + 0.02);
    if (north) gable.rotation.y = Math.PI;
    gable.castShadow = true;
    g.add(gable);
  }

  // foundation + corner boards + eave fascia + gutters (trim buckets)
  const fin = FINISH[spec.key];
  foundation(g, mats.base, mats.white, cx - hw, cx + hw, northZ, southZ);
  for (const sx of [1, -1]) for (const sz of [1, -1]) {
    cornerBoard(g, mats.white, cx + sx * hw, cy + sz * wallD / 2, 0.42, eaveY);
  }
  const fasciaGeo = bevelBox(0.05, 0.2, spanZ);
  for (const side of [-1, 1]) {
    const f = new THREE.Mesh(fasciaGeo, mats.fascia);
    f.position.set(cx + side * (hw + 0.03), eaveY - 0.1, cy);
    g.add(f);
  }
  // gutters on the eaves this house's finish asks for
  const [p0, p1] = [spec.profile[0], spec.profile[1]];
  for (const side of [-1, 1]) {
    if (!fin.sides.includes(side < 0 ? 'W' : 'E')) continue;
    const gx = cx + side * (hw + spec.ov + 0.05);
    const gy = p0[1] - spec.ov * Math.abs((p1[1] - p0[1]) / (p1[0] - p0[0])) - 0.08;
    gutter(g, mats.gutter,
      [gx, gy, cy - spanZ / 2], [gx, gy, cy + spanZ / 2], fin.end,
      cx + side * (hw + 0.06));
  }

  // rake boards on the gable slopes (the white triangle trim)
  if (spec.outline === 'rake') {
    const [e0, e1] = [spec.profile[0], spec.profile[1]];
    const rakeLen = Math.hypot(e1[0] - e0[0], e1[1] - e0[1]) + 0.3;
    const rakeAng = Math.atan2(e1[1] - e0[1], e0[0] - e1[0]); // west rake angle
    for (const north of [true, false]) {
      const z = north ? northZ - 0.07 : southZ + 0.07;
      for (const side of [-1, 1]) {
        const rb = new THREE.Mesh(new THREE.BoxGeometry(rakeLen, 0.26, 0.06), mats.white);
        rb.position.set(cx + side * (e0[0] + e1[0]) / 2, (e0[1] + e1[1]) / 2, z);
        rb.rotation.z = -side * rakeAng;
        rb.castShadow = true;
        g.add(rb);
      }
    }
  }

  for (const [face, a, b, lit, shut] of spec.windows) {
    addWindowNS(g, spec, mats, a, b, face, lit, shut);
  }
  if (spec.attic) addAtticWindow(g, spec, mats, spec.attic);
  if (spec.chimney) addChimneyNS(g, spec, mats);
  if (spec.portico) portico(g, spec, mats);
  else porch(g, spec, mats);

  // ---- merge pass: fold everything into one mesh per material family ----
  const vcTrim = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const vcDeck = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const rig = heroLampRig.createRig(spec.lamps);
  const gains = new Map([[mats.snow, 0.45], [vcTrim, 0.6]]);
  for (const m of [mats.clad, mats.panel, mats.porchShi, mats.snow, vcTrim,
                   vcDeck, mats.shutter, mats.door, mats.brick, mats.base]) {
    rig.apply(m, gains.get(m) ?? 1.0);
  }
  const meta = {
    clad: [mats.clad, true, false],
    panel: [mats.panel, true, true],
    porchShi: [mats.porchShi, true, false],
    snow: [mats.snow, false, true],
    vcTrim: [vcTrim, true, false],
    vcDeck: [vcDeck, true, true],
    shutter: [mats.shutter, true, false],
    fascia: [mats.fascia, true, false],
    glass0: [mats.glassUnlit, false, false],
    glass1: [mats.glassLit[0], false, false],
    glass2: [mats.glassLit[1], false, false],
    lamp: [mats.lamp, false, false],
    door: [mats.door, false, false],
    brick: [mats.brick, true, true],
    base: [mats.base, false, true],
  };
  const routes = new Map([
    [mats.clad, 'clad'], [mats.panel, 'panel'], [mats.porchShi, 'porchShi'],
    [mats.snow, 'snow'], [mats.shutter, 'shutter'], [mats.brick, 'brick'], [mats.fascia, 'fascia'],
    [mats.glassUnlit, 'glass0'], [mats.glassLit[0], 'glass1'], [mats.glassLit[1], 'glass2'],
    [mats.lamp, 'lamp'], [mats.door, 'door'],
    [mats.deck, 'vcDeck'], [mats.step, 'vcDeck'],
    [mats.white, 'vcTrim'], [mats.dark, 'vcTrim'], [mats.knob, 'vcTrim'],
    [mats.clay, 'vcTrim'], [mats.gutter, 'vcTrim'], [mats.base, 'base'],
  ]);
  const vcColors = new Map([
    [mats.white, WHITE], [mats.dark, DARK], [mats.knob, 0xc8a860],
    [mats.deck, 0x666b70], [mats.step, 0x777c82],
    [mats.clay, 0x8a4a34], [mats.gutter, fin.gutter],
  ]);
  mergeStaticParts(g, routes, vcColors, meta, spec.name);

  scene.add(g);
  return { key: spec.key, rig, group: g };
}

export function buildWestHouses(scene) {
  const houses = WEST_SPECS.map((s) => buildWestHouse(scene, s));
  return { houses };
}

// ---- the west houses' Christmas-light layout (consumed by createLightShow
// alongside townHouseLayouts; zones houseGR / houseGM) ----
export function westHouseLayouts() {
  const lines = [];
  for (const s of WEST_SPECS) {
    const { cx, northZ, southZ, wallW } = s;
    const hw = wallW / 2;
    const prof = s.profile;
    const eaveY = prof[0][1];
    const ridgeY = prof[prof.length - 1][1];
    if (s.outline === 'rake') {
      // Greek Revival: two rake strings tracing the north gable's edges +
      // one under the portico entablature
      const zr = northZ - 0.5;
      lines.push({ zone: s.zone, spacing: 0.4, a: [cx - hw, eaveY - 0.15, zr], b: [cx, ridgeY - 0.15, zr] });
      lines.push({ zone: s.zone, spacing: 0.4, a: [cx + hw, eaveY - 0.15, zr], b: [cx, ridgeY - 0.15, zr] });
      // the entablature string only exists on the temple-front house (GR);
      // NF carries a shed porch instead and would hang bulbs in mid-air
      if (s.portico) {
        lines.push({ zone: s.zone, spacing: 0.5, a: [cx - hw - 0.35, 3.34, northZ - 1.52], b: [cx + hw + 0.35, 3.34, northZ - 1.52] });
      }
      // eave strings along both east-west eaves, like the town houses
      for (const side of [-1, 1]) {
        lines.push({
          zone: s.zone, spacing: 0.4,
          a: [cx + side * (hw + 0.1), eaveY - 0.18, northZ - 0.15],
          b: [cx + side * (hw + 0.1), eaveY - 0.18, southZ + 0.15],
        });
      }
    } else if (s.outline === 'gambrel') {
      // gambrel: trace the whole north gable profile, both slopes each side,
      // plus the eave strings along both east-west eaves like the town houses
      const zg = northZ - 0.45;
      for (const side of [-1, 1]) {
        for (let k = 0; k < prof.length - 1; k++) {
          lines.push({
            zone: s.zone, spacing: 0.38,
            a: [cx + side * prof[k][0], prof[k][1] - 0.12, zg],
            b: [cx + side * prof[k + 1][0], prof[k + 1][1] - 0.12, zg],
          });
        }
        lines.push({
          zone: s.zone, spacing: 0.4,
          a: [cx + side * (hw + 0.1), eaveY - 0.18, northZ - 0.15],
          b: [cx + side * (hw + 0.1), eaveY - 0.18, southZ + 0.15],
        });
      }
    }
    // outlines round the north-face windows that carry room light
    const zw = northZ - 0.17;
    for (const [face, x, y, lit] of s.windows) {
      if (face !== 'N' || !lit) continue;
      const hwv = 0.6, hhv = 1.12;
      lines.push({ zone: s.zone, wall: northZ, spacing: 0.34, a: [x - hwv, y + hhv, zw], b: [x + hwv, y + hhv, zw] });
      lines.push({ zone: s.zone, wall: northZ, spacing: 0.34, a: [x + hwv, y + hhv, zw], b: [x + hwv, y - hhv, zw] });
      lines.push({ zone: s.zone, wall: northZ, spacing: 0.34, a: [x + hwv, y - hhv, zw], b: [x - hwv, y - hhv, zw] });
      lines.push({ zone: s.zone, wall: northZ, spacing: 0.34, a: [x - hwv, y - hhv, zw], b: [x - hwv, y + hhv, zw] });
    }
  }
  return lines;
}
