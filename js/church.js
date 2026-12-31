// The white meetinghouse at the head of Main Street.
// Simple narrow front, tall slender steeple stepping up square tower → open
// belfry → spire; the tallest building in town. Front (north) face points down
// Main Street (−z) toward the postcard camera. All dimensions match the
// steeple-check slab exactly (scripts/steeple-check.mjs, all poses clear):
//   tower shaft x ±1.5 (square like the belfry) / z 15.3..21.3, cornice
//   hw 1.72 at y 12.2..12.74, belfry ±1.5 (y 12.74..16.2), spire tip y 24.0;
//   body slab x ±4.6 / z 17..28.4, ridge top 11.4 (walls ±4.3 + 0.3 eaves).
// Rig-lit only: its own lamp rig (lamps.js createRig, 8 slots) refilled from
// the 'church' bulb zone's averaged glow — no PointLights (scene holds 5).
import * as THREE from 'three';
import { wreath, garland } from './deco/greens.js';
import {
  TILE, clapboard, shingles, sized, painted, mergeStaticParts,
} from './heroHouse.js';
import { heroLampRig } from './lamps.js';
import { snowSlab } from './snowShapes.js';
import { roofSnow } from './roofSnow.js';
import { bevelBox } from './bevel.js';
import { FINISH, masonry, foundation, cornerBoard } from './exterior.js';
import { room } from './rooms.js';

const WHITE = 0xf3e5c2;      // town-wide warm-white trim
const DARK = 0x2a2e34;       // ridge caps, bell
const EVERGREEN = 0x1e4a34;  // wreaths, door

// ---- materials (one set; merged into ~10 renderable families, ≤15 budget) ----
function churchMaterials() {
  const cladTex = clapboard({
    // clearly WHITE (was a warm cream that read greyer than house E1's white
    // clapboard next to it): brighter and cooler than E1's lap 226/224/214,
    // while the gold house stays the brightest thing in frame on its own lights
    base: '#f4f2ea', lap: [242, 240, 232], shadow: [138, 136, 128],
    grainDark: [108, 106, 100], grainLight: [255, 255, 252], hi: [255, 255, 255],
  });
  const roofTex = shingles(true);
  roofTex.colorSpace = THREE.SRGBColorSpace;
  // round 42: the three lit strengths all carry a real room (rooms.js);
  // surfaces.js finds them by name and compiles the room shader at detail 1-2
  const lit = (hex) => {
    const m = new THREE.MeshBasicMaterial({ color: hex });
    m.name = 'room';
    return m;
  };
  const clad = new THREE.MeshStandardMaterial({ map: sized(cladTex, 9, 8), roughness: 0.92 });
  clad.name = 'clap';
  clad.userData.age = FINISH.C.age;
  return {
    clad,
    base: masonry(FINISH.C.base),
    cladTex,
    panel: new THREE.MeshStandardMaterial({ map: roofTex, color: 0x6a7280, roughness: 0.9 }),
    snow: new THREE.MeshStandardMaterial({ color: 0xe9f0fb, roughness: 0.55 }),
    white: painted(WHITE),
    dark: painted(DARK),
    door: painted(0x232830, 0.7),
    wreath: painted(EVERGREEN, 0.9),
    knob: painted(0xc8a860, 0.4),
    // three lit-glass strengths so the windows don't all glow identically
    glassLit: lit(0xffbe78),
    glassLitHi: lit(0xffd9a0),
    glassLitLo: lit(0xe89a56),
    glassUnlit: new THREE.MeshStandardMaterial({ color: 0x1c2433, roughness: 0.3, metalness: 0.2 }),
    lamp: new THREE.MeshBasicMaterial({ color: 0xffd9a0 }),
  };
}

// Arched window/door outline: rectangle + semicircular head, base at y=0.
function archShape(w, rectH) {
  const s = new THREE.Shape();
  const hw = w / 2;
  s.moveTo(-hw, 0);
  s.lineTo(-hw, rectH);
  s.absarc(0, rectH, hw, Math.PI, 0, true);
  s.lineTo(hw, 0);
  s.closePath();
  return s;
}

// One arched window: bevelled ring casing + a real room behind the glass
// (rooms.js) + sill with snow lip.
// face: 'N' (−z) | 'E' (+x) | 'W' (−x) | 'S' (+z); (x, y) is the base centre.
// lit: 0 dark | 1 mid | 2 bright | 3 dim — the per-window light variation.
function addArchWindow(g, mats, x, y, z, face, lit) {
  const w = new THREE.Group();
  const ringShape = archShape(1.24, 1.56);
  ringShape.holes.push(archShape(0.98, 1.5));
  const casing = new THREE.Mesh(new THREE.ExtrudeGeometry(ringShape, {
    depth: 0.1, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012,
    bevelSegments: 1, curveSegments: 10,
  }), mats.white);
  casing.castShadow = true;
  w.add(casing);
  const glass = lit === 0 ? mats.glassUnlit
    : lit === 2 ? mats.glassLitHi
    : lit === 3 ? mats.glassLitLo
    : mats.glassLit;
  let paneGeo = new THREE.ShapeGeometry(archShape(1.0, 1.5));
  if (lit) paneGeo = room(paneGeo, 1, 2, x + z, 2);
  const pane = new THREE.Mesh(paneGeo, glass);
  pane.position.set(0, 0, 0.03);
  w.add(pane);
  // muntins: plain white bars over the glass
  const bar = (bw, bh, bx, by, bd = 0.025) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mats.white);
    b.position.set(bx, by, 0.045);
    w.add(b);
  };
  bar(0.022, 1.9, -0.17, 0.95);
  bar(0.022, 1.9, 0.17, 0.95);
  bar(0.98, 0.022, 0, 0.375);
  bar(0.98, 0.022, 0, 0.75);
  bar(0.98, 0.022, 0, 1.5);
  bar(0.98, 0.05, 0, 1.125, 0.04);
  bar(0.98, 0.06, 0, 0.03, 0.04);
  const keystone = new THREE.Mesh(bevelBox(0.16, 0.24, 0.17, 0.02), mats.white);
  keystone.position.set(0, 2.12, 0.06);
  w.add(keystone);
  const sill = new THREE.Mesh(bevelBox(1.4, 0.08, 0.22, 0.012), mats.white);
  sill.position.set(0, -0.05, 0.07);
  sill.castShadow = true;
  w.add(sill);
  const snow = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.05, 0.13), mats.snow);
  snow.position.set(0, 0.012, 0.105);
  w.add(snow);
  if (face === 'N') w.rotation.y = Math.PI;
  else if (face === 'E') w.rotation.y = Math.PI / 2;
  else if (face === 'S') w.rotation.y = 0;
  else w.rotation.y = -Math.PI / 2;
  w.position.set(x, y, z);
  g.add(w);
}

export function buildChurch(scene) {
  const g = new THREE.Group();
  g.name = 'church';
  const mats = churchMaterials();

  // ---- body: walls x ±4.3, z 17..28.1, eave top y 8.0 ----
  const walls = new THREE.Mesh(new THREE.BoxGeometry(8.6, 8.0, 11.1), mats.clad);
  walls.position.set(0, 4.0, 22.55);
  walls.castShadow = walls.receiveShadow = true;
  g.add(walls);

  // stone foundations under the body and the tower, and white corner boards
  foundation(g, mats.base, mats.white, -4.3, 4.3, 17, 28.1, 0.5);
  foundation(g, mats.base, mats.white, -1.5, 1.5, 15.3, 21.3, 0.5);
  for (const sx of [-1, 1]) for (const z of [17, 28.1]) {
    cornerBoard(g, mats.white, sx * 4.3, z, 0.56, 8.0);
  }
  for (const sx of [-1, 1]) {
    cornerBoard(g, mats.white, sx * 1.5, 15.3, 0.56, 12.2);
  }

  // white eave friezes under the roof line on both body sides
  for (const sx of [-1, 1]) {
    const band = new THREE.Mesh(bevelBox(0.06, 0.3, 11.1), mats.white);
    band.position.set(sx * 4.33, 7.8, 22.55);
    g.add(band);
    const capBand = new THREE.Mesh(bevelBox(0.08, 0.16, 11.7), mats.white);
    capBand.position.set(sx * 4.62, 7.92, 22.55);
    g.add(capBand);
  }

  // north gable triangle (faces the street, −z); the tower rises in front of it
  const gs = new THREE.Shape();
  gs.moveTo(-4.3, 0); gs.lineTo(4.3, 0); gs.lineTo(0, 3.4); gs.closePath();
  const gg = new THREE.ShapeGeometry(gs);
  const guv = gg.attributes.uv;
  for (let i = 0; i < guv.count; i++) guv.setXY(i, guv.getX(i) / TILE, guv.getY(i) / TILE + 8 / TILE);
  guv.needsUpdate = true;
  const gable = new THREE.Mesh(gg, mats.clad);
  gable.position.set(0, 8.0, 16.99);
  gable.rotation.y = Math.PI;
  gable.castShadow = true;
  g.add(gable);
  // south gable (same shape, faces away)
  const gableS = new THREE.Mesh(gg.clone(), mats.clad);
  gableS.position.set(0, 8.0, 28.11);
  gableS.castShadow = true;
  g.add(gableS);

  // ---- gable roof: ridge along z at x=0, apex 11.4, eaves x ±4.6, y 8.0 ----
  const slopeLen = Math.hypot(4.6, 3.4);          // 5.72
  const slopeAng = Math.atan2(3.4, 4.6);          // 0.637 rad
  const nx = 3.4 / slopeLen, ny = 4.6 / slopeLen; // outward normal (east slope)
  for (const side of [1, -1]) {
    const roof = new THREE.Mesh(new THREE.BoxGeometry(slopeLen + 0.25, 0.16, 11.7), mats.panel);
    roof.position.set(side * (2.3 + nx * 0.14), 9.7 + ny * 0.14, 22.55);
    roof.rotation.z = -side * slopeAng;
    roof.castShadow = true;
    g.add(roof);
    // the slope's snow with real depth (round 45), lifted t along the
    // outward normal; world-axis geometry, so no rotation, added to g
    const t = 0.23;
    const snow = new THREE.Mesh(
      roofSnow([side * (4.6 + nx * t), 8 + ny * t, 22.55],
        [side * nx * t, 11.4 + ny * t, 22.55], 11.74, 0.27), mats.snow);
    snow.castShadow = snow.receiveShadow = true;
    g.add(snow);
  }
  // ridge cap + its snow
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 11.8), mats.dark);
  cap.position.set(0, 11.44, 22.55);
  g.add(cap);
  const capSnow = new THREE.Mesh(snowSlab(0.55, 0.17, 11.8), mats.snow);
  capSnow.position.set(0, 11.54, 22.55);
  g.add(capSnow);

  // ---- tower: shaft x ±1.5 (square like the belfry) / z 15.3..21.3, to y 12.2 ----
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(3.0, 12.2, 6.0), mats.clad);
  shaft.position.set(0, 6.1, 18.3);
  shaft.castShadow = shaft.receiveShadow = true;
  g.add(shaft);

  // tower water table at the body eave line, then the louvred vent high on
  // the street face: a dark recess, white jambs and caps, 11 angled slats
  const waterTable = new THREE.Mesh(bevelBox(3.14, 0.12, 6.1, 0.03), mats.white);
  waterTable.position.set(0, 8.2, 18.3);
  waterTable.castShadow = true;
  g.add(waterTable);
  const ventDark = new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.5, 0.06), mats.dark);
  ventDark.position.set(0, 9.9, 15.29);
  g.add(ventDark);
  for (const sx of [-1, 1]) {
    const jamb = new THREE.Mesh(bevelBox(0.1, 1.6, 0.12), mats.white);
    jamb.position.set(sx * 0.5, 9.9, 15.26);
    g.add(jamb);
  }
  for (const sy of [-1, 1]) {
    const ventCap = new THREE.Mesh(bevelBox(1.2, 0.1, 0.16), mats.white);
    ventCap.position.set(0, sy === -1 ? 9.1 : 10.7, 15.25);
    g.add(ventCap);
  }
  const slatGeo = new THREE.BoxGeometry(0.92, 0.13, 0.015);
  for (let i = 0; i < 11; i++) {
    const slat = new THREE.Mesh(slatGeo, mats.white);
    slat.position.set(0, 9.22 + i * 0.136, 15.24);
    slat.rotation.x = -0.7;
    g.add(slat);
  }

  // entrance: arched double doors on the tower's street face (z 15.3) under
  // an extruded hood mould
  const hoodShape = archShape(1.66, 2.02);
  hoodShape.holes.push(archShape(1.42, 2.0));
  const hood = new THREE.Mesh(new THREE.ExtrudeGeometry(hoodShape, {
    depth: 0.09, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012,
    bevelSegments: 1, curveSegments: 12,
  }), mats.white);
  hood.position.set(0, 0.12, 15.17);
  hood.castShadow = true;
  g.add(hood);
  for (const sx of [-1, 1]) {
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.86, 0.06), mats.door);
    leaf.position.set(sx * 0.365, 1.05, 15.26);
    g.add(leaf);
    for (const [py, ph] of [[0.48, 0.5], [1.08, 0.5], [1.66, 0.44]]) {
      const panel = new THREE.Mesh(bevelBox(0.5, ph, 0.05, 0.016), mats.door);
      panel.position.set(sx * 0.365, py, 15.225);
      g.add(panel);
    }
    for (const hy of [0.55, 1.62]) {
      const strap = new THREE.Mesh(bevelBox(0.36, 0.045, 0.02, 0.006), mats.dark);
      strap.position.set(sx * 0.5, hy, 15.195);
      g.add(strap);
    }
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), mats.knob);
    knob.position.set(sx * 0.12, 1.02, 15.17);
    g.add(knob);
  }
  // fanlight: warm semicircle over the doors, white radial ribs and an arch ring
  const fan = new THREE.Mesh(
    room(new THREE.CircleGeometry(0.62, 20, 0, Math.PI), 1.24, 0.62, 5, 2), mats.glassLit);
  fan.position.set(0, 2.0, 15.27);
  fan.rotation.y = Math.PI;
  g.add(fan);
  for (let k = 0; k < 6; k++) {
    const ribGeo = new THREE.BoxGeometry(0.44, 0.022, 0.03);
    ribGeo.translate(0.4, 0, 0);
    ribGeo.rotateZ((k + 0.5) / 6 * Math.PI);
    const rib = new THREE.Mesh(ribGeo, mats.white);
    rib.position.set(0, 2.0, 15.25);
    g.add(rib);
  }
  const fanRing = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.05, 8, 24, Math.PI), mats.white);
  fanRing.position.set(0, 2.0, 15.26);
  g.add(fanRing);
  const fanRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.014, 6, 16, Math.PI), mats.white);
  fanRing2.position.set(0, 2.0, 15.245);
  g.add(fanRing2);
  // stoop + snow
  const stoop = new THREE.Mesh(bevelBox(2.0, 0.14, 0.6, 0.015), mats.base);
  stoop.position.set(0, 0.07, 15.0);
  stoop.receiveShadow = stoop.castShadow = true;
  g.add(stoop);
  const stoopSnow = new THREE.Mesh(snowSlab(2, 0.06, 0.55), mats.snow);
  stoopSnow.position.set(0, 0.165, 15.0);
  g.add(stoopSnow);
  // porch lamp above the doors (emissive; its light is a rig slot)
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.18, 0.08), mats.lamp);
  lamp.position.set(0, 2.95, 15.24);
  g.add(lamp);

  // wreaths flanking the doors (kept inside the ±1.5 shaft, above the door case)
  for (const sx of [-1, 1]) wreath(sx * 1.02, 2.5, 15.25, 0.27);
  garland(Array.from({ length: 9 }, (_, i) => [0.93 * Math.cos(Math.PI * i / 8), 2.0 + 0.95 * Math.sin(Math.PI * i / 8), 15.17]), { sag: 0, snow: 0.6 });

  // ---- cornice: hw 1.72 at y 12.2..12.74 — a trim band, not a shelf: it
  // overhangs the ±1.5 shaft/belfry by only 0.22 ----
  const cornice = new THREE.Mesh(bevelBox(3.44, 0.54, 6.1, 0.03), mats.white);
  cornice.position.set(0, 12.47, 18.3);
  cornice.castShadow = true;
  g.add(cornice);
  const corniceSnow = new THREE.Mesh(snowSlab(3.5, 0.14, 6.16), mats.snow);
  corniceSnow.position.set(0, 12.78, 18.3);
  g.add(corniceSnow);

  // ---- open belfry: ±1.5, y 12.74..16.2 — floor, corner piers, arch trims ----
  const bFloor = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.18, 3.0), mats.white);
  bFloor.position.set(0, 12.91, 18.3);
  bFloor.castShadow = true;
  g.add(bFloor);
  const pierGeo = bevelBox(0.4, 3.2, 0.4, 0.03);
  for (const px of [-1.3, 1.3]) for (const pz of [17.0, 19.6]) {
    const pier = new THREE.Mesh(pierGeo, mats.white);
    pier.position.set(px, 14.6, pz);
    pier.castShadow = true;
    g.add(pier);
  }

  // arched trim ring on each of the 4 faces (opening 2.2 wide, springline 14.84)
  const outer = archShape(2.5, 2.0);
  const hole = new THREE.Path();
  {
    const hw = 1.1;
    hole.moveTo(-hw, 0);
    hole.lineTo(-hw, 1.84);
    hole.absarc(0, 1.84, hw, Math.PI, 0, true);
    hole.lineTo(hw, 0);
    hole.closePath();
  }
  outer.holes.push(hole);
  const trimGeo = new THREE.ShapeGeometry(outer);
  for (const [rx, rz] of [[Math.PI, 16.77], [0, 19.83]]) {
    const trim = new THREE.Mesh(trimGeo, mats.white);
    trim.position.set(0, 13.0, rz);
    trim.rotation.y = rx;
    g.add(trim);
  }
  for (const [rx, rx2] of [[Math.PI / 2, 1.53], [-Math.PI / 2, -1.53]]) {
    const trim = new THREE.Mesh(trimGeo, mats.white);
    trim.position.set(rx2, 13.0, 18.3);
    trim.rotation.y = rx;
    g.add(trim);
  }
  // the bell: dark sphere on a yoke, lit by the belfry rig slot
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), mats.dark);
  bell.scale.y = 0.85;
  bell.position.set(0, 14.5, 18.3);
  g.add(bell);
  const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.08), mats.dark);
  yoke.position.set(0, 14.95, 18.3);
  g.add(yoke);
  // soft inner glow: a small warm lantern hung in the belfry centre (not a
  // flat pane) — the bell silhouettes against the open sky from every side
  // and the rig slot warms the piers and floor around it
  const lRod = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.7, 0.04), mats.dark);
  lRod.position.set(0, 15.85, 18.3);
  g.add(lRod);
  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), mats.lamp);
  lantern.position.set(0, 15.34, 18.3);
  g.add(lantern);

  // ---- spire: pyramid ±1.5 base at 16.2, tip 24.0, finished with snow ----
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 1.5 * Math.SQRT2, 7.8, 4), mats.panel);
  spire.position.set(0, 20.1, 18.3);
  spire.rotation.y = Math.PI / 4;
  spire.castShadow = true;
  g.add(spire);
  // snow skirt where the spire meets the belfry cap, and a snow cap down the
  // tip — radii are circumradii: face half-width = r·cos45°
  const spireSkirt = new THREE.Mesh(
    new THREE.CylinderGeometry(1.9, 2.6, 0.55, 4), mats.snow);
  spireSkirt.position.set(0, 16.4, 18.3);
  spireSkirt.rotation.y = Math.PI / 4;
  g.add(spireSkirt);
  const spireCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.71, 1.3, 4), mats.snow);
  spireCap.position.set(0, 23.35, 18.3);
  spireCap.rotation.y = Math.PI / 4;
  g.add(spireCap);

  // ---- side windows: three arched on each wall, varied brightness ----
  for (const [face, wx, l1, l2] of [['E', 4.31, 2, 1], ['W', -4.31, 1, 2]]) {
    addArchWindow(g, mats, wx, 3.4, 19.6, face, l1);
    addArchWindow(g, mats, wx, 3.4, 22.6, face, l2);
    addArchWindow(g, mats, wx, 3.4, 25.6, face, 0);
  }
  // front windows flanking the tower on the north gable wall
  addArchWindow(g, mats, -3.05, 3.6, 16.99, 'N', 2);
  addArchWindow(g, mats, 3.05, 3.6, 16.99, 'N', 1);
  // back wall (south face, +z): three windows so the church reads finished
  // from behind the village too
  addArchWindow(g, mats, -2.4, 3.4, 28.11, 'S', 3);
  addArchWindow(g, mats, 0, 3.4, 28.11, 'S', 1);
  addArchWindow(g, mats, 2.4, 3.4, 28.11, 'S', 0);

  // ---- merge pass: fold into ~10 meshes (≤15 budget) ----
  const vcTrim = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const rig = heroLampRig.createRig([
    // door lamp, the two front windows, each side-wall group, the belfry
    { p: [0, 2.95, 15.1], r: 4.6, c: [1.00, 0.76, 0.48], i: 2.2, tint: 0.35, ph: 0.8 },
    { p: [-3.05, 4.4, 16.6], r: 4.2, c: [1.00, 0.74, 0.46], i: 1.9, tint: 0.50, ph: 2.2 },
    { p: [3.05, 4.4, 16.6], r: 4.2, c: [1.00, 0.74, 0.46], i: 1.9, tint: 0.50, ph: 4.0 },
    { p: [4.6, 4.2, 22.6], r: 5.2, c: [1.00, 0.74, 0.46], i: 1.4, tint: 0.50, ph: 1.4 },
    { p: [-4.6, 4.2, 22.6], r: 5.2, c: [1.00, 0.74, 0.46], i: 1.4, tint: 0.50, ph: 5.3 },
    { p: [0, 14.4, 18.3], r: 5.5, c: [1.00, 0.72, 0.42], i: 1.6, tint: 0.70, ph: 3.1 },
    // tower wash: keeps the white clapboard reading white all the way up the
    // shaft instead of fading to flat moon-grey above the door lamp
    { p: [0, 10.5, 14.9], r: 6.5, c: [1.00, 0.76, 0.48], i: 1.3, tint: 0.35, ph: 5.9 },
    // back-wall windows pool on the south wall and the snow behind
    { p: [0, 4.2, 28.6], r: 5.5, c: [1.00, 0.74, 0.46], i: 1.4, tint: 0.50, ph: 0.9 },
  ]);
  const gains = new Map([[mats.snow, 0.45], [vcTrim, 0.6]]);
  for (const m of [mats.clad, mats.panel, mats.snow, vcTrim, mats.door,
                   mats.wreath, mats.base]) {
    rig.apply(m, gains.get(m) ?? 1.0);
  }
  const meta = {
    clad: [mats.clad, true, true],
    panel: [mats.panel, true, true],
    snow: [mats.snow, false, true],
    vcTrim: [vcTrim, true, false],
    door: [mats.door, false, false],
    wreath: [mats.wreath, false, false],
    base: [mats.base, false, true],
    glassLit: [mats.glassLit, false, false],
    glassLitHi: [mats.glassLitHi, false, false],
    glassLitLo: [mats.glassLitLo, false, false],
    glassUnlit: [mats.glassUnlit, false, false],
    lamp: [mats.lamp, false, false],
  };
  const routes = new Map([
    [mats.clad, 'clad'], [mats.panel, 'panel'], [mats.snow, 'snow'],
    [mats.door, 'door'], [mats.wreath, 'wreath'],
    [mats.glassLit, 'glassLit'], [mats.glassLitHi, 'glassLitHi'],
    [mats.glassLitLo, 'glassLitLo'],
    [mats.glassUnlit, 'glassUnlit'], [mats.lamp, 'lamp'],
    [mats.base, 'base'],
    [mats.white, 'vcTrim'], [mats.dark, 'vcTrim'], [mats.knob, 'vcTrim'],
  ]);
  const vcColors = new Map([
    [mats.white, WHITE], [mats.dark, DARK], [mats.knob, 0xc8a860],
  ]);
  mergeStaticParts(g, routes, vcColors, meta, 'church');

  scene.add(g);
  return { key: 'C', rig, group: g };
}

// ---- the church's Christmas-light layout (consumed by createLightShow
// BEFORE the bulb geometry is built; zone 'church', candle-warm) ----
export function churchLayouts() {
  const z = 'church';
  const lines = [];
  // belfry ring: a rectangle just outside the piers, above the floor
  const bx = 1.62, bz0 = 16.68, bz1 = 19.92, by = 13.15;
  lines.push({ zone: z, spacing: 0.5, a: [-bx, by, bz0], b: [bx, by, bz0] });
  lines.push({ zone: z, spacing: 0.5, a: [bx, by, bz0], b: [bx, by, bz1] });
  lines.push({ zone: z, spacing: 0.5, a: [bx, by, bz1], b: [-bx, by, bz1] });
  lines.push({ zone: z, spacing: 0.5, a: [-bx, by, bz1], b: [-bx, by, bz0] });
  // outlines round the two front windows (top + jambs; candle-warm in warmIdle)
  for (const wx of [-3.05, 3.05]) {
    const hw = 0.72, y0 = 3.5, y1 = 5.75, zf = 16.93;
    lines.push({ zone: z, wall: 17, spacing: 0.42, a: [wx - hw, y1, zf], b: [wx + hw, y1, zf] });
    lines.push({ zone: z, wall: 17, spacing: 0.42, a: [wx - hw, y0, zf], b: [wx - hw, y1, zf] });
    lines.push({ zone: z, wall: 17, spacing: 0.42, a: [wx + hw, y0, zf], b: [wx + hw, y1, zf] });
  }
  // wreath rings on the tower face (diamond of 4 lines around each wreath)
  for (const wx of [-1.02, 1.02]) {
    const r = 0.34, wy = 2.5, zf = 15.2;
    lines.push({ zone: z, spacing: 0.17, a: [wx - r, wy, zf], b: [wx, wy + r, zf] });
    lines.push({ zone: z, spacing: 0.17, a: [wx, wy + r, zf], b: [wx + r, wy, zf] });
    lines.push({ zone: z, spacing: 0.17, a: [wx + r, wy, zf], b: [wx, wy - r, zf] });
    lines.push({ zone: z, spacing: 0.17, a: [wx, wy - r, zf], b: [wx - r, wy, zf] });
  }
  return lines;
}
