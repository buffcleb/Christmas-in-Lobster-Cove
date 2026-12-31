// The lobster shack + bait shop (round 5 job 2): two small weathered
// shingle buildings on the snow bank BEHIND the promenade (north of the
// z −12.3 path-light line, so no promenade bulb gets buried), fronts facing
// the water. Snowy gable roofs, lit windows, painted signs, and rows of
// colorful lobster buoys hanging on the walls. No PointLights — window glow
// is emissive. Placement cleared scripts/vischeck.mjs (far west of the Main
// Street corridor; houseW sightlines pass east of x −19).
import * as THREE from 'three';
import { shingles, mergeStaticParts, glass } from './heroHouse.js';
import { snowSlab } from './snowShapes.js';
import { roofSnow } from './roofSnow.js';
import { bevelBox, put } from './bevel.js';
import { room } from './rooms.js';

function signTexture(text, sub, bg, fg) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 512, 128);
  g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(8, 8, 496, 112);
  g.fillStyle = fg; g.textAlign = 'center';
  // Round 6 job 3: shrink the type until it fits the board — "PETE'S LOBSTER
  // SHACK" at a flat 44 px overflowed the canvas, so the last letters fell
  // off the edge and read as cut-off
  const fit = (tpl, str, max) => {
    let fs = Number(/\d+/.exec(tpl)[0]); // the size the text starts from
    g.font = tpl.replace(/\d+/, fs);
    while (g.measureText(str).width > max && fs > 14) {
      fs -= 2;
      g.font = tpl.replace(/\d+/, fs);
    }
  };
  fit('bold 52px Georgia, serif', text, 456);
  g.fillText(text, 256, sub ? 58 : 78);
  if (sub) {
    fit('italic 32px Georgia, serif', sub, 456);
    g.fillText(sub, 256, 100);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeShack(cfg) {
  const { x, z, w = 4.6, d = 4.2, h = 2.4, wall, roof, sign, sub, bg, fg, buoys } = cfg;
  const group = new THREE.Group();
  group.name = `shack:${sign}`;
  const parts = new THREE.Group();
  group.add(parts);

  const painted = [];
  const P = (hex, rough = 0.9) => {
    const m = new THREE.MeshStandardMaterial({ color: hex, roughness: rough });
    painted.push({ mat: m, hex });
    return m;
  };
  const box = (mat, sx, sy, sz, px, py, pz, rx = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    m.position.set(px, py, pz); m.rotation.x = rx;
    parts.add(m);
    return m;
  };

  // body: each shack's own wall colour on a 'clap' bucket (age 1),
  // corner boards + skirt
  const wallMat = new THREE.MeshStandardMaterial({ color: wall, roughness: 0.9 });
  wallMat.name = 'clap';
  wallMat.userData.age = 1;
  box(wallMat, w, h, d, 0, h / 2, 0);
  const trim = P(0xe6e0d0, 0.85);
  for (const [cx, cz] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]]) {
    put(parts, bevelBox(0.14, h, 0.14), trim, cx, h / 2, cz, false);
  }
  box(trim, w + 0.1, 0.14, d + 0.1, 0, 0.07, 0);

  // gable roof: two slabs + ridge cap, ridge running east-west
  const pitch = 0.62;
  const slope = Math.hypot(d / 2 + 0.35, (d / 2 + 0.35) * Math.tan(pitch));
  const roofMat = new THREE.MeshStandardMaterial({
    map: shingles(true), roughness: 0.92,
    // the shingle canvas is a dark grey; multiply the tint past 1 so the
    // weathered roof reads at night instead of collapsing to a black slab
    color: new THREE.Color(roof).multiplyScalar(3.4),
  });
  for (const s of [-1, 1]) {
    const m = box(roofMat, w + 0.7, 0.09, slope, 0,
      h + (d / 2 + 0.35) * Math.tan(pitch) / 2, s * (d / 2 + 0.35) / 2);
    m.rotation.x = s * pitch;
  }
  // the gable ends under the roof: seen only by people on foot
  const up = 0.35 * Math.tan(pitch) - 0.06, top = d / 2 * Math.tan(pitch);
  const gable = new THREE.Shape([[-d / 2, 0], [d / 2, 0], [d / 2, up], [0, up + top], [-d / 2, up]].map(([a, b]) => new THREE.Vector2(a, b)));
  const attic = new THREE.Mesh(new THREE.ExtrudeGeometry(gable, { depth: w, bevelEnabled: false }), wallMat);
  attic.rotation.y = Math.PI / 2; attic.position.set(-w / 2, h, 0);
  parts.add(attic);
  box(P(0x3a3f46, 0.8), w + 0.72, 0.09, 0.16, 0, h + (d / 2 + 0.35) * Math.tan(pitch), 0);
  // Round 6 job 3: dropped the stacked "gable" boxes — the ridge runs
  // east-west so the slopes face ±z and those stacks sat ON the slope side,
  // poking through the new snow blanket as ziggurat stubs. The roof is now
  // just slabs + blanket + ridge, like the town houses.

  // door on the water side (−z): slab with six bevelled planks, two dark
  // strap hinges, a trim casing; two lit windows beside it
  const doorMat = P(0x4a3526, 0.85);
  box(doorMat, 0.85, 1.85, 0.07, -w / 4, 0.95, -d / 2 - 0.02);
  const plankMat = P(0x5a4230, 0.85);
  for (let k = 0; k < 6; k++) {
    put(parts, bevelBox(0.13, 1.8, 0.03, 0.007), plankMat,
      -w / 4 + (k - 2.5) * 0.138, 0.95, -d / 2 - 0.065, false);
  }
  const strapMat = P(0x23262a, 0.6);
  for (const sy of [0.4, 1.5]) {
    put(parts, bevelBox(0.6, 0.05, 0.015, 0.004), strapMat,
      -w / 4 - 0.1, sy, -d / 2 - 0.088, false);
  }
  for (const sx of [-1, 1]) {
    put(parts, bevelBox(0.09, 1.92, 0.1), trim, -w / 4 + sx * 0.47, 0.98, -d / 2 - 0.05, false);
  }
  put(parts, bevelBox(1.1, 0.1, 0.12), trim, -w / 4, 1.95, -d / 2 - 0.05, false);
  box(P(0xc8b98a, 0.6), 0.06, 0.06, 0.05, -w / 4 + 0.3, 1.0, -d / 2 - 0.07);
  const glassMat = new THREE.MeshStandardMaterial({
    // round 38: the painted room of heroHouse glass(2) is the emissive map
    color: 0x2a3648, roughness: 0.4,
    emissive: 0xffffff, emissiveMap: glass(2), emissiveIntensity: 0.95,
  });
  glassMat.name = 'room'; // round 42: the room shader behind the glass
  const fz = -d / 2 - 0.06;
  const wb = (geo, px, py, pz) => {
    const b = new THREE.Mesh(geo, trim);
    b.position.set(px, py, pz);
    parts.add(b);
  };
  for (const wx of [w / 8, w / 2 - 0.75]) {
    const m = new THREE.Mesh(
      room(new THREE.PlaneGeometry(0.85, 0.75), 0.85, 0.75, wx + x, 0.8), glassMat);
    m.position.set(wx, 1.5, -d / 2 - 0.03);
    m.rotation.y = Math.PI;
    parts.add(m);
    wb(bevelBox(1.05, 0.1, 0.12), wx, 1.92, fz);
    wb(bevelBox(1.09, 0.07, 0.17), wx, 1.1, fz - 0.02);
    wb(bevelBox(0.08, 0.8, 0.11), wx - 0.46, 1.5, fz);
    wb(bevelBox(0.08, 0.8, 0.11), wx + 0.46, 1.5, fz);
    wb(new THREE.BoxGeometry(0.03, 0.75, 0.03), wx, 1.5, fz + 0.01);
    wb(new THREE.BoxGeometry(0.85, 0.03, 0.03), wx, 1.5, fz + 0.01);
  }
  // one lit window on the east wall
  const side = new THREE.Mesh(
    room(new THREE.PlaneGeometry(0.7, 0.65), 0.7, 0.65, x, 0.5), glassMat);
  side.position.set(w / 2 + 0.03, 1.5, 0);
  side.rotation.y = Math.PI / 2;
  parts.add(side);
  wb(bevelBox(0.11, 0.08, 0.88), w / 2 + 0.05, 1.86, 0);
  wb(bevelBox(0.11, 0.08, 0.88), w / 2 + 0.05, 1.14, 0);
  wb(bevelBox(0.11, 0.66, 0.08), w / 2 + 0.05, 1.5, 0.39);
  wb(bevelBox(0.11, 0.66, 0.08), w / 2 + 0.05, 1.5, -0.39);
  wb(new THREE.BoxGeometry(0.03, 0.65, 0.03), w / 2 + 0.045, 1.5, 0);

  // sign board above the door, on two brackets
  const signMat = new THREE.MeshStandardMaterial({
    map: signTexture(sign, sub, bg, fg), roughness: 0.85,
    // Round 6 job 3: the sign carries its own soft glow (emissive map, no
    // PointLight) so both signs read from the water at night
    emissive: 0xffffff, emissiveIntensity: 0.5,
  });
  signMat.emissiveMap = signMat.map;
  const board = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.62, 0.07), signMat);
  board.position.set(0, h - 0.35, -d / 2 - 0.12);
  parts.add(board);

  // rows of colorful lobster buoys on the front wall
  // Round 6 job 3: the old flat-lit spheres read as holes in the wall from
  // the water — each buoy now carries a gentle emissive of its own colour so
  // the row glows softly; one material per buoy keeps its colour through the
  // merge (vertex-colour folding would lose the emissive tint)
  const buoyGeo = new THREE.SphereGeometry(0.17, 16, 12);
  const buoyMats = [];
  const ropeMat = P(0x8a7a5c, 0.95);
  box(ropeMat, w - 0.6, 0.03, 0.03, 0, 1.05, -d / 2 - 0.1);
  for (let k = 0; k < buoys; k++) {
    const bx = -w / 2 + 0.55 + k * ((w - 1.1) / Math.max(1, buoys - 1));
    const hex = [0xc23b22, 0xe07818, 0xd8b62a, 0x2a7a4a, 0x2f5d8a, 0x9a3d6e][k % 6];
    const bm = new THREE.MeshStandardMaterial({
      color: hex, emissive: hex, emissiveIntensity: 0.55, roughness: 0.7,
    });
    buoyMats.push(bm);
    const m = new THREE.Mesh(buoyGeo, bm);
    m.scale.set(1, 0.75, 0.6);
    m.position.set(bx, 0.82, -d / 2 - 0.12);
    parts.add(m);
    box(ropeMat, 0.02, 0.22, 0.02, bx, 1.0, -d / 2 - 0.11);
  }

  // stovepipe + snow: roof pillows, sill drift, sign-top dusting
  box(P(0x2c3138, 0.6), 0.14, 0.9, 0.14, w / 3, h + 0.55, d / 4);
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xdfe9f7, roughness: 0.92 });
  const snow = (px, py, pz, sx, sz, sy = 0.16, ry = Math.random() * Math.PI) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), snowMat);
    m.scale.set(sx, sy, sz);
    m.position.set(px, py, pz);
    m.rotation.y = ry;
    parts.add(m);
  };
  // Round 6 job 3: the roof wears a full snow blanket like the town houses —
  // a thick slab riding each slope's normal (the old single pillow per slope
  // read as one flat patch adrift on the shingles), plus a ridge strip; the
  // slab lips over the eave so the roof edge outlines against the night sky.
  const ridgeY = h + (d / 2 + 0.35) * Math.tan(pitch);
  for (const s of [-1, 1]) {
    const run = d / 2 + 0.35;
    const ny = 0.045 * Math.cos(pitch), nz = s * 0.045 * Math.sin(pitch);
    const m = new THREE.Mesh(
      roofSnow([0, h + ny, s * run + nz], [0, ridgeY + ny, nz], w + 0.74, 0.24),
      snowMat);
    parts.add(m);
  }
  const ridgeSnow = new THREE.Mesh(snowSlab(w + 0.78, 0.17, 0.5), snowMat);
  ridgeSnow.position.set(0, ridgeY + 0.1, 0);
  parts.add(ridgeSnow);
  // round 45: a dusting on top of the sign board
  const signSnow = new THREE.Mesh(snowSlab(w * 0.88, 0.08, 0.15), snowMat);
  signSnow.position.set(0, h, -d / 2 - 0.12);
  parts.add(signSnow);
  // r14 job 5: this was a flat lens floating at y 0.1, half a step off the
  // wall, so it read as a UFO disc hovering over the snow. Now a low drift
  // bedded against the front wall: sunk 0.1 m so nothing reads under it,
  // lapping 0.3 m into the wall, and unrotated so its long axis stays
  // parallel to the wall instead of swinging away at a random angle.
  snow(0, 0.05, -d / 2 - 0.08, w * 0.9, 0.75, 0.3, 0);

  // merge
  const routes = new Map();
  const vcColors = new Map();
  for (const { mat, hex } of painted) { routes.set(mat, 'painted'); vcColors.set(mat, hex); }
  routes.set(roofMat, 'roof');
  routes.set(wallMat, 'walls');
  routes.set(glassMat, 'glass');
  routes.set(signMat, 'sign');
  routes.set(snowMat, 'snow');
  buoyMats.forEach((bm, i) => routes.set(bm, `buoy${i}`));
  const vcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const meta = {
    painted: [vcMat, true, false],
    roof: [roofMat, true, false],
    walls: [wallMat, true, false],
    glass: [glassMat, false, false],
    sign: [signMat, false, false],
    snow: [snowMat, true, false],
  };
  buoyMats.forEach((bm, i) => { meta[`buoy${i}`] = [bm, false, false]; });
  mergeStaticParts(parts, routes, vcColors, meta, 'shack');

  group.position.set(x, 0, z);
  return group;
}

export function buildShacks() {
  const group = new THREE.Group();
  group.name = 'shacks';
  group.add(makeShack({
    x: -27.4, z: -8.2, wall: 0x7a4a3a, roof: 0xa08464,
    sign: "PETE'S LOBSTER SHACK", sub: 'clams · chowder', bg: '#274a38', fg: '#f0e8d2',
    buoys: 5,
  }));
  group.add(makeShack({
    x: -21.9, z: -8.0, w: 3.9, d: 3.8, h: 2.2, wall: 0x54677a, roof: 0x8fa0b0,
    sign: 'BAIT & TACKLE', sub: 'worms · alder cones', bg: '#5a2e24', fg: '#f2e6c8',
    buoys: 4,
  }));
  return { group };
}
