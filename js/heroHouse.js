// The hero house: the one building the show is
// choreographed around. Lot x 20..30 × z −6..2; the best side — the gable end
// and the porch — faces NORTH over the water, axis-aligned (the orientation
// rule allows ±8° jitter; straight is the straightest). Two storeys under a
// steep north-south ridge (gable to the sea, classic Cape Ann), an open shed
// porch on the north face and a brick chimney through the east slope.
//
// Built in code only: Box/Shape geometry + canvas-generated textures
// No PointLights here — the scene holds exactly 5
// (show.test.js); the porch lamp and lit windows are emissive fakes. Bulb
// zones for the light show are exported as a layout list (heroRoof/
// heroWindows) and fed into createLightShow before its geometry is built.
//
// Job 3: every static part is finally folded into one mesh
// per material family by mergeStaticParts() at the end of buildHeroHouse —
// 126 renderable objects become 15, light strings excluded (they live in
// lights.js). Painted trim of equal roughness shares two vertex-coloured
// materials; per-vertex colour × white base is pixel-identical to the old
// per-part material colours.
import * as THREE from 'three';
import { hangGreens } from './deco/houses.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { heroLampRig } from './lamps.js';
import { snowSlab, eaveRows } from './snowShapes.js';
import { roofSnow } from './roofSnow.js';
import { bevelBox } from './bevel.js';
import { FINISH, masonry, foundation, cornerBoard, gutter, chimney } from './exterior.js';
import { SASH, buildWindow } from './windows.js';
import { PORCH, post, brace, balustrade, deck, steps } from './porchwork.js';
import { door, lantern } from './doors.js';

// ---- the house's numbers (one place, every stage reads these) ----
const H = {
  cx: 25,                    // centre x (lot 20..30)
  wallW: 7.6,                // x 21.2..28.8
  wallD: 6.2,                // z −4.2..2.0
  northZ: -4.2,              // the water-facing wall
  southZ: 2.0,
  eaveY: 5.4,
  ridgeY: 8.6,               // pitch 3.2/3.8 ≈ 40° — steep New England
  ov: 0.35,                  // eave overhang (horizontal, past the wall)
  rake: 0.4,                 // roof overhang past the gable walls (z)
  porchW: 5.6,               // x 22.2..27.8
  porchD: 1.8,               // z −6.0..−4.2 (porch front = lot north edge)
  porchH: 2.75,              // porch roof height at the wall
  chimX: 26.9, chimZ: 0.4,   // chimney through the east roof slope
};
const PITCH = Math.atan2(H.ridgeY - H.eaveY, H.wallW / 2); // 40.1°
export const TILE = 2.4;     // metres per texture tile (clapboard & shingle)

// ---- canvas textures (no downloads) ----

function canvasTexture(w, h, draw, tileMetres = TILE) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.userData.tile = tileMetres;
  return t;
}

// Weathered evergreen clapboard — the old harbour green: the deep green the
// working captains' houses carried up the coast, dark enough to keep the
// night's contrast but a colour at heart, so warm bulb light reads ON it
// (grey-blue siding turned every wash grey). 16 laps per 2.4 m tile
// (0.15 m exposure — 6" weather exposure, the fine grain real Cape Ann
// siding shows in close-ups), shadow line under each lap, faint grain.
// Laps land on world-y multiples of 0.15 m on every wall AND the gables
// (5.4 is a multiple of 0.15), so the siding phase lines up everywhere.
// `tone` retints the same lap/shadow/highlight/grain recipe for the town
// houses (barn red, white, weathered grey); the defaults ARE the hero's
// original numbers, so buildHeroHouse's output is untouched.
export function clapboard(tone = {
  base: '#a97f3e', lap: [179, 139, 74],
  shadow: [74, 52, 22], grainDark: [110, 82, 40], grainLight: [255, 226, 170],
  hi: [255, 232, 180],
}) {
  const [lr, lg, lb] = tone.lap;
  const [sr, sg, sb] = tone.shadow;
  const [dr, dg, db] = tone.grainDark;
  const [hr, hg2, hb] = tone.grainLight;
  const [ir, ig, ib] = tone.hi;
  return canvasTexture(512, 512, (g, S) => {
    const lap = S / 16;
    g.fillStyle = tone.base;
    g.fillRect(0, 0, S, S);
    for (let r = 0; r < 16; r++) {
      const y = r * lap;
      const v = (Math.random() - 0.5) * 10;
      g.fillStyle = `rgb(${lr + v}, ${lg + v}, ${lb + v})`;
      g.fillRect(0, y, S, lap - 2);
      g.fillStyle = `rgba(${sr}, ${sg}, ${sb}, 0.55)`;
      g.fillRect(0, y + lap - 2, S, 2);
      g.fillStyle = `rgba(${ir}, ${ig}, ${ib}, 0.12)`;
      g.fillRect(0, y, S, 1);
    }
    for (let i = 0; i < 46; i++) {
      const y = Math.random() * S;
      const x = Math.random() * S;
      const len = 30 + Math.random() * 90;
      g.fillStyle = Math.random() < 0.5
        ? `rgba(${dr}, ${dg}, ${db}, 0.10)` : `rgba(${hr}, ${hg2}, ${hb}, 0.07)`;
      g.fillRect(x, y, len, 1.4);
      if (x + len > S) g.fillRect(x - S, y, len, 1.4);
    }
  });
}

// Asphalt shingles: 8 tabs × 16 courses per 2.4 m tile (0.3 m tabs, 0.15 m
// exposure), courses staggered half a tab, dark butt line per tab.
// `alongX`: the course axis is canvas-x — the main roof panels, whose slope
// runs along the panel's u, so courses end up parallel to the eaves.
// Otherwise canvas-y (porch slab, eaves along x).
export function shingles(alongX = false) {
  return canvasTexture(512, 512, (g, S) => {
    const tab = S / 8, row = S / 16;
    const tones = ['#4e545e', '#484e57', '#424851', '#535963', '#3e444c'];
    const R = (cp, tp, cs, ts) =>
      alongX ? g.fillRect(cp, tp, cs, ts) : g.fillRect(tp, cp, ts, cs);
    g.fillStyle = '#474d56';
    g.fillRect(0, 0, S, S);
    for (let r = 0; r < 16; r++) {
      const off = (r % 2) * (tab / 2);
      for (let cIdx = -1; cIdx < 9; cIdx++) {
        const p = cIdx * tab + off;
        g.fillStyle = tones[(Math.random() * tones.length) | 0];
        R(r * row, p, row - 1.5, tab - 1.5);
        g.fillStyle = 'rgba(16, 18, 24, 0.65)';
        R(r * row + row - 2, p, 2, tab);
        g.fillStyle = 'rgba(16, 18, 24, 0.5)';
        R(r * row, p + tab - 1.5, row, 1.5);
      }
    }
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * S, b = Math.random() * S;
      const len = 20 + Math.random() * 60;
      g.fillStyle = 'rgba(190, 198, 205, 0.06)';
      if (alongX) {
        g.fillRect(a, b, 2, len);
        if (b + len > S) g.fillRect(a, b - S, 2, len);
      } else {
        g.fillRect(a, b, len, 2);
        if (a + len > S) g.fillRect(a - S, b, len, 2);
      }
    }
  });
}

// Aged brick: 8 bricks × 20 rows per 1.6 m tile, running bond, lime mortar.
export function bricks() {
  return canvasTexture(512, 512, (g, S) => {
    const bw = S / 8, bh = S / 20;
    g.fillStyle = '#a8a29a';
    g.fillRect(0, 0, S, S);
    const tones = ['#7a4a3e', '#6e4238', '#84524a', '#754639', '#8a5a4c'];
    for (let r = 0; r < 20; r++) {
      const y = r * bh;
      const off = (r % 2) * (bw / 2);
      for (let cIdx = -1; cIdx < 9; cIdx++) {
        g.fillStyle = tones[(Math.random() * tones.length) | 0];
        g.fillRect(cIdx * bw + off + 1.5, y + 1.5, bw - 3, bh - 3);
      }
    }
  }, 1.6);
}

// Window glass, 6-over-6 (twelve small panes). Muntins drawn into the
// texture so a window costs 2 triangles, not a lattice of boxes.
// `lit` variants paint a lived-in room behind the glass: warm gradient,
// curtain bands, a furniture silhouette — never a flat yellow square.
export function glass(lit = 0) {
  return canvasTexture(128, 256, (g, W, Hh) => {
    if (!lit) {
      const gr = g.createLinearGradient(0, 0, 0, Hh);
      gr.addColorStop(0, '#31405a');
      gr.addColorStop(1, '#141e2b');
      g.fillStyle = gr;
      g.fillRect(0, 0, W, Hh);
      // faint sky reflection + per-pane tone drift
      g.fillStyle = 'rgba(160, 190, 230, 0.05)';
      g.beginPath();
      g.moveTo(0, Hh * 0.25); g.lineTo(W, 0); g.lineTo(W, Hh * 0.12); g.lineTo(0, Hh * 0.4);
      g.closePath(); g.fill();
      for (let r = 0; r < 6; r++) for (let c = 0; c < 2; c++) {
        g.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`;
        g.fillRect(c * W / 2 + 2, r * Hh / 6 + 2, W / 2 - 4, Hh / 6 - 4);
      }
      return;
    }
    // lit room: warm pool of light, darker at the corners
    const rg = g.createRadialGradient(W / 2, Hh * 0.45, 8, W / 2, Hh * 0.45, Hh * 0.62);
    rg.addColorStop(0, lit === 2 ? '#ffe2ae' : '#f6cd90');
    rg.addColorStop(0.55, lit === 2 ? '#e8b06a' : '#d99e52');
    rg.addColorStop(1, '#8a5a26');
    g.fillStyle = rg;
    g.fillRect(0, 0, W, Hh);
    if (lit === 1) {
      // curtains drawn open at the sides
      g.fillStyle = 'rgba(96, 52, 20, 0.85)';
      g.fillRect(0, 0, 24, Hh); g.fillRect(W - 24, 0, 24, Hh);
      g.fillStyle = 'rgba(40, 20, 8, 0.5)';
      for (let x = 4; x < 24; x += 6) g.fillRect(x, 0, 2, Hh);
      for (let x = W - 22; x < W; x += 6) g.fillRect(x, 0, 2, Hh);
    }
    if (lit === 2) {
      // a plant on the sill, left side
      g.fillStyle = 'rgba(46, 26, 10, 0.9)';
      g.beginPath(); g.ellipse(34, Hh * 0.78, 16, 20, 0, 0, 7); g.fill();
      g.fillRect(28, Hh * 0.86, 12, 14);
    }
    // furniture silhouette along the bottom of every lit window
    g.fillStyle = 'rgba(58, 32, 12, 0.88)';
    g.beginPath();
    g.moveTo(0, Hh);
    g.lineTo(0, Hh * 0.86);
    g.lineTo(W * 0.3, Hh * 0.86);
    g.lineTo(W * 0.38, Hh * 0.8);
    g.lineTo(W * 0.62, Hh * 0.8);
    g.lineTo(W * 0.7, Hh * 0.87);
    g.lineTo(W, Hh * 0.87);
    g.lineTo(W, Hh);
    g.closePath(); g.fill();
    // Round 37 step 4 — the lived-in details, lit windows only (the canvas
    // drawings; the materials and the melody code stay):
    // shade under the ceiling: a vertical gradient over the top 30 %
    const shade = g.createLinearGradient(0, 0, 0, Hh * 0.3);
    shade.addColorStop(0, 'rgba(60,32,12,.5)');
    shade.addColorStop(1, 'rgba(60,32,12,0)');
    g.fillStyle = shade;
    g.fillRect(0, 0, W, Hh * 0.3);
    if (lit === 2) {
      // a small Christmas tree, four layered triangles around x 92
      const fr = (v) => v - Math.floor(v);
      g.fillStyle = 'rgba(30,44,22,.92)';
      for (let k = 0; k < 4; k++) {
        g.beginPath();
        g.moveTo(92, Hh * (.36 + .1 * k));
        g.lineTo(92 - (12 + 6 * k), Hh * (.52 + .1 * k));
        g.lineTo(92 + (12 + 6 * k), Hh * (.52 + .1 * k));
        g.closePath(); g.fill();
      }
      // 16 dots of radius 2, cycling through four colours
      const dotCols = ['#ffd070', '#ff6a4a', '#ffe9b0', '#7fc6ff'];
      for (let k = 0; k < 16; k++) {
        const v = .42 + .4 * fr(.618 * k);
        g.fillStyle = dotCols[k % 4];
        g.beginPath();
        g.arc(92 + Math.sin(2.4 * k) * (v - .34) * 58, Hh * v, 2, 0, 7);
        g.fill();
      }
    }
    // a candle on the sill — the New England custom
    const cx = lit === 2 ? 52 : W / 2 + 14;
    const cy = Hh * 0.74;
    const cg = g.createRadialGradient(cx, cy, 0, cx, cy, 34);
    cg.addColorStop(0, 'rgba(255,246,214,1)');
    cg.addColorStop(0.2, 'rgba(255,214,140,.75)');
    cg.addColorStop(1, 'rgba(255,214,140,0)');
    g.fillStyle = cg;
    g.beginPath(); g.arc(cx, cy, 34, 0, 7); g.fill();
    g.fillStyle = '#f7ead0';
    g.fillRect(cx - 3, cy + 8, 6, Hh * 0.15);
    // frost creeping in from the four corners and the mid-edges
    for (const [fx, fy] of [[0, Hh], [W, Hh], [0, Hh / 2], [W, Hh / 2]]) {
      const fg = g.createRadialGradient(fx, fy, 0, fx, fy, 30);
      fg.addColorStop(0, 'rgba(214,228,246,.6)');
      fg.addColorStop(1, 'rgba(214,228,246,0)');
      g.fillStyle = fg;
      g.beginPath(); g.arc(fx, fy, 30, 0, 7); g.fill();
    }
  });
}

// Texture with repeat set from real-world metre sizes; clone keeps one image.
export function sized(tex, wMetres, hMetres) {
  const t = tex.clone();
  t.needsUpdate = true;
  t.repeat.set(wMetres / tex.userData.tile, hMetres / tex.userData.tile);
  return t;
}

export function painted(color, rough = 0.85) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough });
}

// ---- Job 3 merge pass ----
// Folds every static part into one mesh per material family: each part's
// transform (parent chain AND instancing) is baked into its geometry, and
// multi-material boxes are split per group. Painted trim of equal roughness
// folds into vertex-coloured materials — per-vertex colour × a white base is
// pixel-identical to the old per-part material colours — which is what lands
// the house at 15 renderable objects. Light strings are not touched here;
// they live in lights.js and are excluded from the count by construction.
export function mergeStaticParts(group, routes, vcColors, meta, name = 'heroHouse') {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const rel = new THREE.Matrix4();
  const buckets = new Map(); // bucket key -> geometries[]
  const doomed = [];

  const trim = (geo) => (geo.index ? geo.toNonIndexed() : geo);

  const paint = (geo, hex) => {
    const c = new THREE.Color(hex);
    const n = geo.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  };

  // one transformed geometry into its bucket
  const place = (key, geo, mat) => {
    if (vcColors.has(mat)) paint(geo, vcColors.get(mat));
    let b = buckets.get(key);
    if (!b) buckets.set(key, (b = []));
    b.push(geo);
  };

  // indexed geometry -> one non-indexed sub-geometry per material group
  const splitGroups = (geo) => {
    const ng = geo.toNonIndexed();
    const out = [];
    for (const g of geo.groups) {
      const sub = new THREE.BufferGeometry();
      for (const name of Object.keys(ng.attributes)) {
        const a = ng.attributes[name];
        const arr = new Float32Array(g.count * a.itemSize);
        arr.set(a.array.subarray(g.start * a.itemSize, (g.start + g.count) * a.itemSize));
        sub.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize));
      }
      out.push(sub);
    }
    return out;
  };

  group.traverse((o) => {
    if (!o.isMesh) return;
    rel.multiplyMatrices(inv, o.matrixWorld);
    if (o.isInstancedMesh) {
      const key = routes.get(o.material);
      if (!key) return;
      const m4 = new THREE.Matrix4();
      const combined = new THREE.Matrix4();
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m4);
        const g = trim(o.geometry.clone()).applyMatrix4(
          combined.multiplyMatrices(rel, m4));
        place(key, g, o.material);
      }
      o.dispose();
      doomed.push(o);
      return;
    }
    if (Array.isArray(o.material)) {
      const subs = splitGroups(o.geometry);
      const routed = [];
      subs.forEach((sub, i) => {
        const m = o.material[o.geometry.groups[i].materialIndex];
        const key = routes.get(m);
        if (!key) return;
        place(key, sub.applyMatrix4(rel), m);
        routed.push(sub);
      });
      if (routed.length === subs.length) doomed.push(o); // else keep the mesh
      return;
    }
    const key = routes.get(o.material);
    if (!key) return; // unroutable: leave the original mesh in place
    doomed.push(o);
    place(key, trim(o.geometry.clone()).applyMatrix4(rel), o.material);
  });

  for (const o of doomed) {
    o.geometry.dispose();
    o.removeFromParent();
  }
  // prune the wrapper groups the parts lived in (window groups, the porch)
  for (const child of [...group.children]) {
    if (child.isGroup && child.children.length === 0) group.remove(child);
  }

  for (const [key, geoms] of buckets) {
    const [material, cast, receive] = meta[key];
    const merged = new THREE.Mesh(mergeGeometries(geoms, false), material);
    merged.castShadow = cast;
    merged.receiveShadow = receive;
    merged.name = name; // keep the capture helper's triangle bucket honest
    group.add(merged);
    for (const g of geoms) g.dispose();
  }
}

export function buildHeroHouse(scene) {
  const group = new THREE.Group();
  group.name = 'heroHouse';

  const clad = clapboard();
  const shiPanel = shingles(true);   // main roof: courses parallel to eaves
  const shiPorch = shingles(false);  // porch slab: eaves run along x
  const white = painted(0xf3e5c2);   // warm-white trim: cool white read pale
                                     // blue under the moonlight; this stays
                                     // creamy wherever the lamps touch it
  const darkTrim = painted(0x2a2e34);
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xe9f0fb, roughness: 0.55 }); // same snow as the town's caps
  // every clapboard face shares this one material: the per-face repeats the
  // old wallMats array carried are baked into the geometry UVs instead (see
  // below), which is what lets the walls AND the gables merge into one mesh
  const cladMat = new THREE.MeshStandardMaterial({ map: clad, roughness: 0.92 });
  cladMat.name = 'clap';
  cladMat.userData.age = FINISH.hero.age;
  // hoisted so mergeStaticParts can bucket by material identity
  const deckMat = painted(0x666b70, 0.9);
  const stepMat = painted(0x777c82, 0.9);
  const porchShiMat = new THREE.MeshStandardMaterial({
    map: sized(shiPorch, H.porchW + 0.4, H.porchD + 0.5), roughness: 0.9 });
  const doorMat = painted(0xa03c28, 0.7); // barn red, bright enough to read
                                          // as a colour next to the gold
  const knobMat = painted(0xc8a860, 0.4);
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });
  const clayMat = painted(0x8a4a34);          // chimney pots
  const gutterMat = painted(FINISH.hero.gutter);
  const baseMat = masonry(FINISH.hero.base);

  // ---- walls: clapboard, per-face repeats baked into UVs so laps align ----
  // BoxGeometry lays out faces px, nx, py, ny, pz, nz, 4 uv verts each. Old
  // side faces sampled sized(clad, wallD, eaveY), front/back sized(clad,
  // wallW, eaveY) — repeat × uv is unchanged by moving the repeat into the
  // uv, so the siding phase (laps on world-y multiples) is pixel-identical.
  const wallGeo = new THREE.BoxGeometry(H.wallW, H.eaveY, H.wallD);
  {
    const uv = wallGeo.attributes.uv;
    const faceScale = [
      [H.wallD / TILE, H.eaveY / TILE], // +x
      [H.wallD / TILE, H.eaveY / TILE], // -x
      [H.wallW / TILE, H.wallD / TILE], // +y (hidden under the roof)
      [H.wallW / TILE, H.wallD / TILE], // -y (below ground)
      [H.wallW / TILE, H.eaveY / TILE], // +z
      [H.wallW / TILE, H.eaveY / TILE], // -z
    ];
    for (let f = 0; f < 6; f++) {
      const [su, sv] = faceScale[f];
      for (let v = f * 4; v < f * 4 + 4; v++) {
        uv.setXY(v, uv.getX(v) * su, uv.getY(v) * sv);
      }
    }
    uv.needsUpdate = true;
  }
  const walls = new THREE.Mesh(wallGeo, cladMat);
  walls.position.set(H.cx, H.eaveY / 2, (H.northZ + H.southZ) / 2);
  walls.castShadow = true;
  walls.receiveShadow = false; // the roof's eave shadow rakes across these
  // walls at a grazing angle and stair-stepped in the shadow map; at night
  // the band adds nothing, so the faces stay clean instead.
  group.add(walls);

  // ---- roof: two sloped panels (clean shingle UVs) meeting at the ridge ----
  const eaveX = H.wallW / 2 + H.ov;
  const eaveY = H.ridgeY - eaveX * Math.tan(PITCH);
  const slopeLen = Math.hypot(eaveX, H.ridgeY - eaveY) + 0.12;
  const panelGeo = new THREE.BoxGeometry(slopeLen, 0.1, H.wallD + H.rake * 2);
  const panelMat = new THREE.MeshStandardMaterial({
    map: sized(shiPanel, slopeLen, H.wallD + H.rake * 2), roughness: 0.9 });
  for (const side of [1, -1]) {
    const panel = new THREE.Mesh(panelGeo, panelMat);
    const midSlope = slopeLen / 2 - 0.06;
    panel.position.set(
      H.cx + side * Math.cos(PITCH) * midSlope,
      H.ridgeY - Math.sin(PITCH) * midSlope,
      (H.northZ + H.southZ) / 2);
    panel.rotation.z = -side * PITCH;
    panel.castShadow = panel.receiveShadow = true;
    group.add(panel);
    // the slope's snow, shaped by slope and wind (round 45), sitting 5 cm
    // proud of the shingles along the slope normal; world-axis geometry,
    // so no rotation
    const zMid = (H.northZ + H.southZ) / 2;
    const nx = side * Math.sin(PITCH) * 0.05, ny = Math.cos(PITCH) * 0.05;
    const snow = new THREE.Mesh(
      roofSnow([H.cx + side * eaveX + nx, eaveY + ny, zMid],
        [H.cx + nx, H.ridgeY + ny, zMid],
        H.wallD + H.rake * 2 + 0.06, 0.26), snowMat);
    snow.castShadow = snow.receiveShadow = true;
    group.add(snow);
  }
  const ridgeCap = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.09, H.wallD + H.rake * 2 + 0.06), darkTrim);
  ridgeCap.position.set(H.cx, H.ridgeY + 0.07, (H.northZ + H.southZ) / 2);
  ridgeCap.castShadow = true;
  group.add(ridgeCap);
  const ridgeSnow = new THREE.Mesh(
    snowSlab(0.5, 0.17, H.wallD + H.rake * 2 + 0.06), snowMat);
  ridgeSnow.position.set(H.cx, H.ridgeY + 0.14, (H.northZ + H.southZ) / 2);
  ridgeSnow.receiveShadow = true;
  group.add(ridgeSnow);

  // ---- gable ends: clapboard triangles, 2 cm proud of the wall planes ----
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-H.wallW / 2, 0);
  gableShape.lineTo(H.wallW / 2, 0);
  gableShape.lineTo(0, H.ridgeY - H.eaveY);
  gableShape.closePath();
  const gableGeo = new THREE.ShapeGeometry(gableShape);
  // ShapeGeometry uvs are raw local metres; the old gableMat sampled them
  // with repeat 1/TILE + offset (wallW/2, eaveY)/TILE so laps line up with
  // the walls. Baking that into the uvs lets the gables share cladMat.
  {
    const uv = gableGeo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i,
        uv.getX(i) / TILE + H.wallW / 2 / TILE,
        uv.getY(i) / TILE + H.eaveY / TILE);
    }
    uv.needsUpdate = true;
  }
  for (const [z, dir] of [[H.northZ - 0.02, -1], [H.southZ + 0.02, 1]]) {
    const gable = new THREE.Mesh(gableGeo, cladMat);
    gable.position.set(H.cx, H.eaveY, z);
    if (dir < 0) gable.rotation.y = Math.PI;
    gable.castShadow = true;
    gable.receiveShadow = false; // same grazing eave shadow as the walls
    group.add(gable);
  }

  // ---- trim: foundation, corner boards, eave fascias + gutters, belt ----
  foundation(group, baseMat, white,
    H.cx - H.wallW / 2, H.cx + H.wallW / 2, H.northZ, H.southZ);
  for (const sx of [1, -1]) for (const sz of [1, -1]) {
    cornerBoard(group, white, H.cx + sx * H.wallW / 2,
      (H.northZ + H.southZ) / 2 + sz * H.wallD / 2, 0.42, H.eaveY);
  }
  const fasciaGeo = bevelBox(0.05, 0.2, H.wallD + H.rake * 2);
  for (const side of [1, -1]) {
    const f = new THREE.Mesh(fasciaGeo, white);
    f.position.set(H.cx + side * (eaveX - 0.02), eaveY - 0.06,
      (H.northZ + H.southZ) / 2);
    group.add(f);
    // gutter under the eave, downspout landing on the wall plane
    const gx = H.cx + side * (eaveX + 0.06);
    gutter(group, gutterMat,
      [gx, eaveY - 0.07, H.northZ - H.rake], [gx, eaveY - 0.07, H.southZ + H.rake],
      FINISH.hero.end, H.cx + side * (H.wallW / 2 + 0.06));
  }
  const beltNS = new THREE.BoxGeometry(H.wallW + 0.1, 0.14, 0.05);
  const beltEW = new THREE.BoxGeometry(0.05, 0.14, H.wallD + 0.1);
  for (const [geo, x, z] of [
    [beltNS, H.cx, H.northZ - 0.02], [beltNS, H.cx, H.southZ + 0.02],
    [beltEW, H.cx - H.wallW / 2 - 0.02, (H.northZ + H.southZ) / 2],
    [beltEW, H.cx + H.wallW / 2 + 0.02, (H.northZ + H.southZ) / 2],
  ]) {
    const b = new THREE.Mesh(geo, white);
    b.position.set(x, H.eaveY, z);
    group.add(b);
  }

  // ---- chimney: aged brick through the east slope ----
  const brickMat = masonry(FINISH.hero.chimney, 9.8);
  chimney(group, { brick: brickMat, dark: darkTrim, clay: clayMat, snow: snowMat },
    H.chimX, H.chimZ, 6.4, 9.8, FINISH.hero.pots);

  // ---- windows: white casing + sill + 6-over-6 glass (muntins in texture)
  const glassUnlit = new THREE.MeshStandardMaterial({ map: glass(0), roughness: 0.25, metalness: 0.15 });
  const glassLit = [1, 2].map(v => {
    const m = new THREE.MeshBasicMaterial({ map: glass(v) });
    m.name = 'room';
    return m;
  });
  const shutterMat = painted(0x1e3229, 0.8); // deep evergreen: the classic
  // counterpoint to old-gold siding, so trim + glass stay the loudest notes

  function addWindow(x, y, z, ry, { lit = 0, shutters = false, level } = {}) {
    const w = buildWindow(
      { white, snow: snowMat, shutter: shutterMat, glassLit, glassUnlit },
      0.82, 1.42, { lit, shutters, level, sash: SASH.hero, seed: x + 3.7 * y + 1.9 * z });
    w.position.set(x, y, z);
    w.rotation.y = ry;
    w.name = 'heroHouse'; // keep the capture helper's triangle bucket honest
    group.add(w);
  }

  const NW = H.northZ - 0.035, SW = H.southZ + 0.035;
  const EW = H.cx + H.wallW / 2 + 0.035, WW = H.cx - H.wallW / 2 - 0.035;
  const cy = (H.northZ + H.southZ) / 2;
  const upY = 4.05, lowY = 1.55;
  // north (hero) face: three up, two down flanking the door, shutters up.
  // Four of the five panes carry room light, in two brightness variants so
  // the face never reads as one flat lit block; the east lower window stays
  // dark on purpose.
  addWindow(22.9, upY, NW, Math.PI, { lit: 1, shutters: true });
  addWindow(25.0, upY, NW, Math.PI, { lit: 2, shutters: true });
  addWindow(27.1, upY, NW, Math.PI, { lit: 1, shutters: true });
  addWindow(23.4, lowY, NW, Math.PI, { lit: 2 });
  addWindow(26.6, lowY, NW, Math.PI);
  // east + west: two per floor
  for (const z of [-2.6, -0.4]) {
    addWindow(EW, upY, z, Math.PI / 2, { lit: z < -1 ? 1 : 0 });
    addWindow(EW, lowY, z, Math.PI / 2);
    addWindow(WW, upY, z, -Math.PI / 2);
    addWindow(WW, lowY, z, -Math.PI / 2);
  }
  // south: two per floor
  addWindow(23.2, upY, SW, 0, { lit: 2 });
  addWindow(26.8, upY, SW, 0);
  addWindow(23.2, lowY, SW, 0);
  addWindow(26.8, lowY, SW, 0);

  // ---- porch: open shed porch — floor, posts, railings, steps, roof ----
  const porch = new THREE.Group();
  porch.name = 'heroHouse';
  const P = PORCH.hero;
  const pm = { white, deck: deckMat, step: stepMat, snow: snowMat, dark: darkTrim,
    door: doorMat, knob: knobMat, lamp: lampMat, glassLit };
  deck(porch, pm, H.cx, H.northZ - H.porchD, H.porchW, H.porchD);

  // Posts: ONLY the two deck corners (22.2 / 27.8). The hero dolly passes
  // straight in front of the lower-left window, and every post x between
  // ~22.3 and ~24.6 crosses that window's sightline at some point along the
  // path (the old inner posts at 24.1/25.9 did exactly that). Corner posts
  // sit outside both lower windows' cones for the whole dolly.
  const railZ = H.northZ - H.porchD + 0.12;
  for (const px of [22.2, 27.8]) {
    post(porch, white, P.post, px, 0.25, railZ, 2.27);
    if (P.brace) brace(porch, white, px, 2.48, railZ, px < H.cx ? 1 : -1);
  }
  // Railings flanking the door gap: open balustrades with a newel at the door
  // end — so sills and lower windows read THROUGH the rail instead of behind
  // a solid skirt panel.
  balustrade(porch, pm, P.rail, H.cx - 2.72, H.cx - 0.93, railZ, 0.25, [H.cx - 0.93]);
  balustrade(porch, pm, P.rail, H.cx + 0.93, H.cx + 2.72, railZ, 0.25, [H.cx + 0.93]);
  steps(porch, pm, H.cx, H.northZ - H.porchD, 1.9, P.hand);

  // shed roof: shingles on top, white ceiling + fascia below. The slab is a
  // deep 24 cm fascia board (not a thin plate) so the porch roof reads with
  // real thickness from the hero shot; its snow is a shaped roofSnow blanket
  // (round 45) added to the porch group, not to the slab.
  const porchRoof = new THREE.Mesh(
    new THREE.BoxGeometry(H.porchW + 0.4, 0.24, H.porchD + 0.5),
    [white, white, porchShiMat, white, white, white]);
  porchRoof.position.set(H.cx, 2.64, H.northZ - H.porchD / 2);
  porchRoof.rotation.x = -0.09;
  porchRoof.castShadow = true;
  porch.add(porchRoof);
  const pd = (H.porchD + 0.5) / 2, pz = H.northZ - H.porchD / 2;
  const porchSnow = new THREE.Mesh(
    roofSnow([H.cx, 2.76 - 0.09 * pd, pz - pd],
      [H.cx, 2.76 + 0.09 * pd, pz + pd], H.porchW + 0.42, 0.19), snowMat);
  porchSnow.castShadow = porchSnow.receiveShadow = true;
  porch.add(porchSnow);
  // icicle row under the porch roof's north edge (snowShapes eaveRows)
  eaveRows.push([H.cx - (H.porchW / 2 + 0.2), 2.52 - 0.045 * (H.porchD + 0.5),
    H.northZ - H.porchD - 0.25, H.cx + (H.porchW / 2 + 0.2), H.northZ - H.porchD - 0.25]);

  // front door via doors.js: barn red slab, white casing, knob and all —
  // then the wreath (evergreen ring, door-red berries)
  door(porch, pm, H.cx, 0.25, H.northZ - 0.02, 0.96, 2.08, P);
  hangGreens('hero', H.cx, 1.78, H.northZ, railZ, 2.8);

  // porch lantern via doors.js — its light on the deck, posts and wall is
  // computed by the lamp rig in lamps.js (no additive pool plane)
  lantern(porch, pm, H.cx + 0.86, 1.95, H.northZ - 0.02);

  group.add(porch);

  // ---- Job 3 merge pass: 126 renderable objects -> 15 ----
  // Bucket table: [material, castShadow, receiveShadow] per bucket. vcTrim
  // folds every painted trim (white, dark trim, knob) and the deck/steps into
  // vertex-coloured materials — per-vertex colour × white base is
  // pixel-identical to the old per-part material colours.
  const vcTrimMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const vcDeckMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  // ---- virtual lamplight (lamps.js): every opaque family the windows, the
  // eave strings and the porch lamp should fall on computes that light for
  // itself — multiplied by its own paint colour, fading with distance. Snow
  // gets a reduced gain: its near-white albedo under three overlapping
  // window lamps clipped to a flat 250+ slab (Job 2) ----
  const rigGains = new Map([
    [snowMat, 0.45],
    // the painted trim under the eaves sits centimetres from the string
    // lamps: at gain 1 it read 232–240, above the bloom threshold, and the
    // hot spots bloomed into white blobs over the windows (Job 2)
    [vcTrimMat, 0.6],
  ]);
  for (const m of [cladMat, panelMat, porchShiMat, snowMat, vcTrimMat,
                   vcDeckMat, shutterMat, doorMat, brickMat, baseMat]) {
    heroLampRig.apply(m, rigGains.get(m) ?? 1.0);
  }
  const meta = {
    clad:     [cladMat, true, false],     // walls + gables (cast, no receive)
    panel:    [panelMat, true, true],    // roof panels
    porchShi: [porchShiMat, true, false],// porch roof top face
    snow:     [snowMat, false, true],    // every snow lip/blanket/cap
    vcTrim:   [vcTrimMat, true, false],  // all painted trim (cast like before)
    vcDeck:   [vcDeckMat, true, true],   // deck + steps
    shutter:  [shutterMat, true, false],
    glass0:   [glassUnlit, false, false],
    glass1:   [glassLit[0], false, false],
    glass2:   [glassLit[1], false, false],
    lamp:     [lampMat, false, false],
    door:     [doorMat, false, false],
    brick:    [brickMat, true, true],   // chimney shaft
    base:     [baseMat, false, true],
  };
  const routes = new Map([
    [cladMat, 'clad'], [panelMat, 'panel'], [porchShiMat, 'porchShi'],
    [snowMat, 'snow'], [shutterMat, 'shutter'], [brickMat, 'brick'],
    [glassUnlit, 'glass0'], [glassLit[0], 'glass1'], [glassLit[1], 'glass2'],
    [lampMat, 'lamp'],
    [doorMat, 'door'], [deckMat, 'vcDeck'], [stepMat, 'vcDeck'],
    [white, 'vcTrim'], [darkTrim, 'vcTrim'], [knobMat, 'vcTrim'],
    [clayMat, 'vcTrim'], [gutterMat, 'vcTrim'], [baseMat, 'base'],
  ]);
  const vcColors = new Map([
    [white, 0xd9dde1], [darkTrim, 0x2a2e34], [knobMat, 0xc8a860],
    [deckMat, 0x666b70], [stepMat, 0x777c82],
    [clayMat, 0x8a4a34], [gutterMat, FINISH.hero.gutter],
  ]);
  mergeStaticParts(group, routes, vcColors, meta);

  scene.add(group);
  return { group, H };
}

// ---- the house's Christmas-light layout (layer 3) ----
// Plain line segments, consumed by createLightShow BEFORE it builds the bulb
// geometry (lights.js spaces bulbs along each segment). Two zones:
//   heroRoof     — the north gable rakes + both eave strings
//   heroWindows  — outlines around the five north-face casings, clockwise
//                   (top L→R, right T→B, bottom R→L, left B→T) so a chase
//                   runs round each window.
// Coordinates derive from H so the strings follow the house if it moves.
export function heroLightLayout(H) {
  const eaveX = H.wallW / 2 + H.ov;
  const eaveY = H.ridgeY - eaveX * Math.tan(PITCH); // roof panel lower edge
  const zR = H.northZ - H.rake - 0.06;   // just north of the gable roof edge
  const lines = [];
  // rakes: up each sloped gable edge, stopping short of the ridge so the two
  // strings don't double up; pushed 7 cm along the panel normal off the roof
  for (const side of [1, -1]) {
    const ox = side * Math.sin(PITCH) * 0.07, oy = Math.cos(PITCH) * 0.07;
    lines.push({ zone: 'heroRoof', spacing: 0.42,
      a: [H.cx + side * eaveX + ox, eaveY + oy, zR],
      b: [H.cx + ox, H.ridgeY - 0.15 + oy, zR] });
  }
  // eaves: north-south strings tucked just under the fascia boards, clear
  // of the round-45 snow blanket's overhang
  for (const side of [1, -1]) {
    lines.push({ zone: 'heroRoof', spacing: 0.5,
      a: [H.cx + side * (eaveX + 0.16), eaveY - 0.18, H.northZ - H.rake + 0.08],
      b: [H.cx + side * (eaveX + 0.16), eaveY - 0.18, H.southZ + H.rake - 0.08] });
  }
  // window outlines: a rectangle 6 cm in front of the casings (clear of the
  // sills and shutters), matching the five north-face windows in addWindow
  const zW = H.northZ - 0.16;
  for (const [wx, wy] of [[22.9, 4.05], [25.0, 4.05], [27.1, 4.05],
                          [23.4, 1.55], [26.6, 1.55]]) {
    const hw = 0.56, hh = 0.87;
    lines.push({ zone: 'heroWindows', wall: H.northZ, spacing: 0.34, a: [wx - hw, wy + hh, zW], b: [wx + hw, wy + hh, zW] });
    lines.push({ zone: 'heroWindows', wall: H.northZ, spacing: 0.34, a: [wx + hw, wy + hh, zW], b: [wx + hw, wy - hh, zW] });
    lines.push({ zone: 'heroWindows', wall: H.northZ, spacing: 0.34, a: [wx + hw, wy - hh, zW], b: [wx - hw, wy - hh, zW] });
    lines.push({ zone: 'heroWindows', wall: H.northZ, spacing: 0.34, a: [wx - hw, wy - hh, zW], b: [wx - hw, wy + hh, zW] });
  }
  return lines;
}