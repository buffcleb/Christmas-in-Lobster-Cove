// New England hills behind the town (job 2, reworked after the paper-sheet
// review). Three overlapping layers of low, rounded, wooded granite hills.
//
// Shape rules:
//  - every layer's raw bump field is measured on a grid and rescaled so its
//    global peak lands at ~80 % of the height budget — the cap is a safety
//    net that is almost never reached, so ridges never flatten into mesas;
//  - a slow domain warp makes the ridgelines meander; high points and saddles
//    come from uneven random clumps + long crests, never a lattice.
// Color rules (all three layers are unlit vertex-tinted MeshBasic — no light
// in the scene reaches 100 m behind the town, which is why the old lit
// material rendered the near hills as a black slab):
//  - layer A bakes its own moonlight (Lambert against moonDir) and rises out
//    of the snow with a ragged, noise-broken edge — no hard line, no black;
//  - layers B/C are scaled fractions of the sky colour at their elevation
//    (sky at ~6° is ≈ rgb(35,53,86)) — haze pools at the bases, crests sit a
//    touch darker, and nothing is ever brighter than the sky behind it.
//
// Geometry constraints (arithmetic-checked):
//  - the moon disc clears every ridge from all show cameras (≥1.7° margin);
//  - Santa's flight (z=150, y≈55) passes above every hill and hilltop tree;
//  - free camera is clamped to z ≤ 32 (camera.js TOWN_SOUTH); hills start at
//    z=33 and all §1 footprints end by z=29 — town ground stays flat;
//  - the opaque B/C layers cover the fogged far ground that used to read as
//    a hard dark horizon band.
import * as THREE from 'three';

// deterministic PRNG so the hills are the same hills every load
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// A field of random gaussian hills: {bx, bz, sx, sz, amp} clumps. Uneven by
// construction — random centres, widths and heights, no lattice, no repeats.
function bumpField(rng, count, opts) {
  const bumps = [];
  for (let i = 0; i < count; i++) {
    const bx = (rng() * 2 - 1) * opts.xSpread;
    const bz = opts.z0 + rng() * (opts.z1 - opts.z0);
    const sx = opts.sx0 + rng() * (opts.sx1 - opts.sx0);
    const sz = opts.sz0 + rng() * (opts.sz1 - opts.sz0);
    let amp = opts.amp0 + rng() * (opts.amp1 - opts.amp0);
    // optional low corridor (asymmetric x range): bumps centred inside it are
    // capped — the moon lane and the town's backyard stay low while the
    // hills may run full height on either side
    if (opts.corridorLo !== undefined &&
        bx > opts.corridorLo && bx < opts.corridorHi) {
      amp = Math.min(amp, opts.corridorAmp);
    }
    bumps.push({ bx, bz, sx, sz, amp });
  }
  return (x, z) => {
    let h = 0;
    for (const b of bumps) {
      const dx = (x - b.bx) / b.sx, dz = (z - b.bz) / b.sz;
      h += b.amp * Math.exp(-0.5 * (dx * dx + dz * dz));
    }
    return h;
  };
}

// ---------- layer A: the near hills — baked moonlight, snow, granite ----------

function buildLayerA(rng) {
  const W = 400, D = 177, Z0 = 33;            // x ±200, z 33..210
  const bumps = bumpField(rng, 15, {
    xSpread: 190, z0: 60, z1: 200,
    sx0: 28, sx1: 110, sz0: 18, sz1: 48,      // wide, long clumps → ranges
    amp0: 8, amp1: 20,
    // low corridor behind the town AND under the moon lane (moon azimuth is
    // east of south, so the cap only needs to reach a little west of centre);
    // west of x=-35 the hills run full height — the land west of the houses
    // used to be flat to the horizon in the postcard frame
    corridorLo: -35, corridorHi: 55, corridorAmp: 11,
  });
  // long east-west crests so the skyline reads as ranges, not lumps
  const crests = bumpField(rng, 6, {
    xSpread: 170, z0: 85, z1: 195,
    sx0: 70, sx1: 170, sz0: 8, sz1: 18,
    amp0: 4, amp1: 9,
  });
  const ph1 = rng() * 6.28, ph2 = rng() * 6.28, ph3 = rng() * 6.28;
  // raw field, before edge fades and normalisation
  const rawAt = (x, z) => {
    // slow domain warp — ridgelines meander instead of sitting on a grid
    const xw = x + 22 * Math.sin(z * 0.016 + ph1);
    const zw = z + 13 * Math.sin(x * 0.012 + ph2);
    let h = bumps(xw, zw) + crests(xw, zw);
    h += 1.1 * Math.sin(x * 0.06 + ph3) * Math.sin(z * 0.052 + ph1);
    // irregular front: the rise starts earlier under some wobble crests
    const wob = 0.55 + 0.5 * Math.sin(x * 0.041 + 1.7) * Math.sin(z * 0.047 + 0.4)
              + 0.25 * Math.sin(x * 0.013 - 2.2);
    const front = smooth(Z0, 108, z) * Math.min(1.05, Math.max(0, wob));
    const side = 1 - smooth(150, 200, Math.abs(x));
    return Math.max(0, h * front * side);
  };
  // measure the raw field, rescale so the global peak lands at PEAK — the
  // cap below is a rarely-reached safety net, not the shape
  const PEAK = 26;
  let maxRaw = 0;
  for (let z = Z0; z <= Z0 + D; z += 4)
    for (let x = -W / 2; x <= W / 2; x += 4)
      maxRaw = Math.max(maxRaw, rawAt(x, z));
  const scale = PEAK / Math.max(1e-6, maxRaw);
  const heightAt = (x, z) => rawAt(x, z) * scale;   // for tree placement

  const geo = new THREE.PlaneGeometry(W, D, 120, 48);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, Z0 + D / 2);
  const pos = geo.attributes.position;
  // The flat parts of the layer sit 2 cm ABOVE the ground plane, never under
  // it: dips used to clamp to zero height and sink 8 cm below, and the lit
  // town snowfield shone through every dip as a pale "pond" oval. The hills
  // still emerge out of the snow — the colour pass below breaks the foot
  // edge with noise, and a 2 cm step reads as nothing.
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, Math.max(0.02, heightAt(x, z)));
  }
  geo.computeVertexNormals();

  // baked night light: cold sky ambient + moon Lambert against moonDir
  const moonDir = new THREE.Vector3(0.15, 0.38, 1).normalize();
  const nrm = geo.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  const forest = new THREE.Color(0x20342a);   // dark woods
  const snowC  = new THREE.Color(0x5a6c92);   // moonlit snow on the slopes
  // the flat snow field this layer's foot must MATCH. The town ground is a
  // LIT MeshStandard (0xc9d6ea under hemi+ambient+moon+harbour fill), and the
  // field behind the village sits in the treeline's moon shadow, so what the
  // postcard frame actually renders there is ≈ rgb(40,62,116), not the
  // unshadowed 0xc9d6ea radiance. seam.mjs measures the rendered step per x;
  // the foot is baked at the MEASURED tone so the boundary between lit town
  // snow and baked hill foot stops reading as two snow colours.
  const ground = new THREE.Color(0x44507f);
  const granite = new THREE.Color(0x3f4754);  // bare rock
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = pos.getY(i);
    const nx = nrm.getX(i), ny = nrm.getY(i), nz = nrm.getZ(i);
    const lam = Math.max(0, nx * moonDir.x + ny * moonDir.y + nz * moonDir.z);
    const light = 0.60 + 0.55 * lam;
    // woods give way to snow patches higher up, edge broken by noise
    const hn = h / 20;
    const n1 = Math.sin(x * 0.11 + 2.1) * Math.sin(z * 0.093 + 0.6)
             + 0.5 * Math.sin(x * 0.23 - 1.2) * Math.sin(z * 0.19 + 3.0);
    const snowAmt = smooth(0.30, 0.68, hn * 0.8 + 0.20 * n1);
    // ragged transition out of the flat snow: the low ground of the layer is
    // snow-coloured, so it rises out of the field with no hard line. The
    // wobble keeps the foot/slope frontier meandering ±3 m in x so the
    // boundary never reads as the mesh edge's straight ruler line.
    const edgeN = 1.4 * Math.sin(x * 0.09 + 4.0) * Math.sin(z * 0.077 - 1.3);
    const frontier = 3.0 * Math.sin(x * 0.031 + 0.7) * Math.sin(x * 0.017 - 1.1);
    const edge = 1 - smooth(0.5, 4.2, h + edgeN + frontier);
    // bare granite on the steep, high faces
    const slope = 1 - ny;
    const graniteAmt = smooth(0.22, 0.45, slope) * smooth(7, 15, h) * 0.7;
    // The foot zone is pure baked ground tone: woods only take over once the
    // layer has actually risen (h ≈ 3 m+). The old chain started at forest and
    // let `edge` pull back to ground, so wherever the meander left edge near
    // 0.5 the band showed half-forest patches — a second snow colour against
    // the town field that no single bake hex could match everywhere.
    // canopy mottle: the woods NEVER take the whole slope — snow stays
    // visible between the trees, so a high hill reads as a snowy, wooded New
    // England hillside instead of a bare dark-green dome (the plain
    // forestAmt=1 above h≈7 rendered the big east hill as a solid green lump)
    const canopy = 0.62
      + 0.24 * Math.sin(x * 0.071 + 1.3) * Math.sin(z * 0.058 - 0.7)
      + 0.12 * Math.sin(x * 0.19 - 2.0) * Math.sin(z * 0.16 + 2.2);
    const forestAmt = smooth(3.0, 7.0, h + 0.5 * edgeN) * (1 - graniteAmt)
      * Math.min(0.85, Math.max(0.40, canopy));
    c.copy(ground).lerp(snowC, snowAmt).lerp(granite, graniteAmt).lerp(forest, forestAmt);
    // per-vertex shimmer, ±5 % — damped in the foot zone: the flat foot meets
    // the smooth lit snowfield, and mottle against smooth reads as a seam
    const v = 0.95 + rng() * 0.10 * (1 - 0.8 * edge);
    // slope lighting everywhere EXCEPT the foot: there the Lambert term
    // (north faces get lam≈0 → ×0.60) would darken the snow below the town
    // field's tone, so the edge zone fades to flat light = baked radiance
    const lv = light + (1 - light) * edge;
    colors[i * 3] = c.r * lv * v;
    colors[i * 3 + 1] = c.g * lv * v;
    colors[i * 3 + 2] = c.b * lv * v;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'hillsNear';
  return { mesh, heightAt };
}

// ---------- layers B & C: far silhouettes under the sky tone ----------

// sky colour at elevation `elDeg` on the scene dome — built with THREE.Color
// so the hex sRGB→linear conversion matches the dome's uniforms (the dome
// shader mixes the same two linear colours with pow(1-sin el, 2.2))
function skyAtElevation(elDeg) {
  const t = Math.pow(1 - Math.sin(elDeg * Math.PI / 180), 2.2);
  const z = new THREE.Color(0x070b1a);
  const h = new THREE.Color(0x2b4066);
  return z.lerp(h, t);
}

function buildFarLayer(rng, opts) {
  const { w, d, z0, segX, segZ, peak, skyFrac, topFrac, count } = opts;
  const bumps = bumpField(rng, count, {
    xSpread: w / 2 - 20, z0: z0 + 25, z1: z0 + d - 15,
    sx0: 45, sx1: 130, sz0: 20, sz1: 46,
    amp0: 10, amp1: 22,
  });
  const ph = rng() * 6.28;
  const rawAt = (x, z) => {
    const xw = x + 30 * Math.sin(z * 0.011 + ph);
    const front = smooth(z0, z0 + 40, z);
    const side = 1 - smooth(w / 2 - 60, w / 2 - 15, Math.abs(x));
    return Math.max(0, bumps(xw, z) * front * side);
  };
  // normalise: peak lands at ~80 % of the layer budget, cap rarely touched
  let maxRaw = 0;
  for (let z = z0; z <= z0 + d; z += 4)
    for (let x = -w / 2; x <= w / 2; x += 4)
      maxRaw = Math.max(maxRaw, rawAt(x, z));
  const scale = (peak * 0.8) / Math.max(1e-6, maxRaw);

  const geo = new THREE.PlaneGeometry(w, d, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, z0 + d / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, rawAt(x, z) * scale - 0.08);
  }
  geo.computeVertexNormals();

  // tone = fraction of the sky at this ridge's elevation: haze (nearer the
  // sky tone) pools at the bases, crests sit darker, nothing exceeds sky
  const sky = skyAtElevation(opts.skyElDeg);
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = Math.max(0, pos.getY(i) + 0.08);
    const t = h / peak;
    const mottle = 0.06 * Math.sin(x * 0.045 + z0) * Math.sin(z * 0.06 - z0);
    const f = (skyFrac - (skyFrac - topFrac) * t) * (1 + mottle);
    c.setRGB(sky.r * f, sky.g * f, sky.b * f);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  // unlit vertex-tinted tone; of the haze only the bank at the foot (air/haze.js),
  // so the baked layering survives the FogExp2 wash at 200–400 m
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true });
  mat.defines = { HAZE_BANK_ONLY: 1 };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = opts.name;
  return mesh;
}

// ---------- assembly ----------

export function buildHills(scene) {
  const rng = mulberry32(20251224);
  const group = new THREE.Group();
  group.name = 'hills';

  const A = buildLayerA(rng);
  // B sits behind A (its low front edge hides behind A's crest); C behind B.
  // Both stay below the moon-disc floor from every show camera and below
  // Santa's z=150, y≈55 flight line where they overlap his lane. skyElDeg is
  // the elevation these ridges sit at from the postcard camera, so their
  // tones fade toward the actual sky behind them — never brighter.
  const B = buildFarLayer(rng, {
    name: 'hillsMid', w: 520, d: 115, z0: 150, segX: 100, segZ: 22,
    peak: 44, count: 11, skyElDeg: 6, skyFrac: 0.45, topFrac: 0.30,
  });
  const C = buildFarLayer(rng, {
    name: 'hillsFar', w: 640, d: 120, z0: 260, segX: 110, segZ: 22,
    peak: 68, count: 13, skyElDeg: 6, skyFrac: 0.60, topFrac: 0.40,
  });

  group.add(A.mesh, B, C);
  scene.add(group);
  return { group, heightAt: A.heightAt };
}