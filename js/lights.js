// The bulb network: individually addressable lights along the sea wall and
// esplanade — rendered as additive billboard quads (round bead at every
// distance, subpixel-smooth under camera motion; see the sprite factory
// below) — plus the 5 real PointLights that cast colored pools of light
// onto the snow (exactly 5, always: show.test.js counts them;
// it never changes).
import * as THREE from 'three';
import { hang, bulbKind, chance } from './deco/hang.js';
import { createBulbHardware } from './deco/bulbs.js';

// Default look: warm-white bulbs, dimmed.
const WARM = new THREE.Color(1.0, 0.78, 0.45);
const MIXED = [[1.1, 0.75, 0.34], [1.0, 0.13, 0.08], [0.12, 0.75, 0.22], [0.16, 0.32, 1.0], [1.1, 0.42, 0.08]];

// ---------- zone helpers ----------

// How a string hangs (hooks, sag, uneven gaps) is in deco/hang.js; `sag` is an
// explicit depth for one single swag — the quay garland's is 0.6 m on purpose.
function lineBulbs(a, b, spacing, zoneName, show, sag, wall) {
  const { bulbs, wire } = hang(a, b, spacing, zoneName, sag);
  for (const [p, s] of bulbs) show.addBulb(p, zoneName, s, wall);
  show.lines.push({ zone: zoneName, wire });
}

// ---------- the show ----------

export function createLightShow(env, heroLines = [], loose = []) {
  // ---- collect bulb positions ----
  const bulbs = []; // { pos, zone, s, wall }
  const zones = new Map(); // name -> [bulb indices]

  const show = {
    lines: [], // the wires
    addBulb(pos, zoneName, s, wall) {
      const idx = bulbs.length;
      bulbs.push({ pos: pos.clone(), zone: zoneName, s: s ?? 0, wall });
      if (!zones.has(zoneName)) zones.set(zoneName, []);
      zones.get(zoneName).push(idx);
    },
  };

  // Layer 2 zones: strings along the sea wall cap and
  // esplanade path lights in two lines. Later layers append their own zones
  // (heroWindows/heroRoof, town eaves, boatLines, wharfEdges, trees, …).
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  // Round 32: the sea wall's string moved up onto the quay garland's posts —
  // js/quayLights.js's layout supplies the swags (with their own sag); the
  // old flat line at y 1.62 is gone.
  lineBulbs(V3(-28, 0.55, -12.3), V3(28, 0.55, -12.3), 0.8, 'promenade', show);
  // the line along the wall leaves room for the wharf stairs
  for (const [a, b] of [[-28, -20.8], [-13.8, 28]]) lineBulbs(V3(a, 0.55, -14.9), V3(b, 0.55, -14.9), 0.8, 'promenade', show);
  // Layer 3 (hero house): its own roofline + window strings, from
  // heroLightLayout() — registered here so the bulb geometry below covers
  // them (this runs before the position buffers are built). Layouts may
  // carry an explicit sag (round 32: the quay swags).
  for (const { zone, a, b, spacing, sag, wall } of heroLines) {
    lineBulbs(V3(...a), V3(...b), spacing, zone, show, sag, wall);
  }
  // bulbs with no straight line: the lit evergreens (deco/treeLights.js)
  for (const { zone, bulbs: list } of loose) for (const [p, s] of list) show.addBulb(p, zone, s);

  const count = bulbs.length;

  // ---- rendering: instanced billboard quads, not GL points ----
  // Bulb cores were GL points (gl_PointCoord draws a perfectly round bead at
  // every on-screen size, 0 triangles), but point sprites snap to INTEGER
  // pixel positions: when the camera drifts (postcard distance), each sprite
  // jumps a whole pixel every few frames, and its additive HDR coverage
  // toggles in steps — bloom amplifies the steps into a shimmering halo over
  // the small distant windows (measured: luma jumps of 4-6 per frame, gone
  // when the bulbs are hidden). View-aligned instanced quads move subpixel-
  // smooth instead; same round-bead fragment, same pixel sizes, 2 triangles
  // per bulb (255 spheres would cost 43k tris — over the 10k bulb budget).
  // `mesh` is a Group so main.js's scene.add(lightShow.mesh) and the halo/
  // pool parenting below keep working unchanged.
  const mesh = new THREE.Group();
  mesh.name = 'bulbs';

  // Shared bulb positions and per-bulb color buffer (HDR values > 1 feed the
  // bloom pass). The core points, halo points and light pools all read it.
  const posArr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    posArr[i * 3] = bulbs[i].pos.x;
    posArr[i * 3 + 1] = bulbs[i].pos.y;
    posArr[i * 3 + 2] = bulbs[i].pos.z;
  }
  const colorArr = new Float32Array(count * 3);
  // INSTANCED attribute: these quads draw one instance per bulb, and a plain
  // BufferAttribute stays at divisor 0 — the quad's 4 vertices then read
  // colorArr[0..11] (the first four bulbs) and every bead in the scene came
  // out the same warm cream. Candy colours never reached the GPU.
  const colorAttr = new THREE.InstancedBufferAttribute(colorArr, 3);
  colorAttr.setUsage(THREE.DynamicDrawUsage);

  // Shared sprite factory: one unit quad per bulb, sized in pixels exactly
  // like the old gl_PointSize formulas (uScale/dist clamped), converted to
  // view-space offsets so the quad edge lands on fractional pixels. uBufferH
  // is the CSS-pixel buffer height (device height / pixel ratio): sizePx is
  // an APPARENT size, so dividing by the raw device height shrank every bulb
  // to 1/pixelRatio of its size on high-DPI screens. In CSS pixels the bulbs
  // look identical at deviceScaleFactor 1 and 2.
  // inside uNear metres deco/bulbs.js draws the real bulb: the bead gives way
  const uNear = { value: 0 };
  function bulbSpriteMat(scalePx, minPx, maxPx, fragment, near = '1.0') {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      defines: { BEAD_NEAR: `mix(${near}, 1.0, smoothstep(0.7 * uNear, uNear, dist))` },
      uniforms: {
        uScale: { value: scalePx },
        uMinPx: { value: minPx },
        uMaxPx: { value: maxPx },
        uBufferH: { value: 720 },
        uNear,
      },
      vertexShader: /* glsl */`
        attribute vec3 aColor;
        attribute vec3 instancePos;
        attribute float aTown;
        attribute vec2 aKind; // size against a 7 cm bulb, burnt out or not
        uniform float uScale, uMinPx, uMaxPx, uBufferH, uNear;
        varying vec3 vC;
        varying vec2 vUv;
        varying float vTown;
        void main() {
          // no two bulbs alike: some dimmer, some older and warmer
          float h1 = fract(sin(dot(instancePos.xyz, vec3(12.99, 78.23, 37.72))) * 43758.55);
          float h2 = fract(sin(dot(instancePos.zxy, vec3(39.35, 11.14, 83.16))) * 24634.63);
          vC = aColor * (0.72 + 0.5 * h1) * mix(vec3(1.10, 0.96, 0.78), vec3(0.95, 1.0, 1.12), h2);
          vC *= aKind.y;
          vTown = aTown;
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(instancePos, 1.0);
          float dist = max(1.0, -mv.z);
          float sizePx = clamp(uScale * aKind.x / dist, uMinPx, uMaxPx);
          sizePx *= BEAD_NEAR;
          // px -> view units at this depth: 2*dist / (proj[1][1] * bufferH)
          float worldPerPixel = 2.0 * dist / (projectionMatrix[1][1] * uBufferH);
          mv.xy += position.xy * sizePx * worldPerPixel;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: fragment,
    });
  }
  // Town bulbs get an opaque (normal-blended) bead pass: their candy colours
  // wash to warm white when an additive core sits on the rig-lit eave/wall
  // (red clips, the wall's green+blue stay). Hero stays on the additive path.
  const townFlag = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
  {
    const townZones = new Set(['houseW', 'houseE1', 'houseE2', 'houseGR', 'houseCW', 'houseGM', 'houseNF', 'church', 'wharf', 'trapTree', 'trapTreeB', 'lighthouse', 'lighthouseB', 'keeper', 'lanternLow', 'lanternHigh', 'treeLights']);
    for (let i = 0; i < count; i++) {
      townFlag.array[i] = townZones.has(bulbs[i].zone) ? 1 : 0;
    }
  }
  // Every quad mesh wraps the SAME posArr through its own attribute (core,
  // halo, town cores); moveZoneBulbs below re-uploads all of them together.
  const posAttrs = [];
  const kindAttr = new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2);
  for (let i = 0; i < count; i++) kindAttr.setXY(i, 0.55 + 0.45 * bulbKind(bulbs[i].zone)[0] / 0.07, chance(i, 3) > 0.975 ? 0 : 1);
  function bulbQuads(mat, colorAttribute) {
    const geo = new THREE.InstancedBufferGeometry();
    geo.copy(new THREE.PlaneGeometry(1, 1));
    const posAttr = new THREE.InstancedBufferAttribute(posArr, 3);
    posAttrs.push(posAttr);
    geo.setAttribute('instancePos', posAttr);
    geo.setAttribute('aColor', colorAttribute);
    geo.setAttribute('aTown', townFlag);
    geo.setAttribute('aKind', kindAttr);
    geo.instanceCount = count;
    const m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false; // instance positions are not the geometry bounds
    return m;
  }
  const coreMat = bulbSpriteMat(120.0, 2.0, 40.0, /* glsl */`
    varying vec3 vC;
    varying vec2 vUv;
    varying float vTown;
    void main() {
      if (vTown > 0.5) discard; // town beads draw opaque below
      float d = length(vUv - 0.5);
      if (d > 0.5) discard;
      // near-solid round bead with a short soft rim; the centre adds
      // vC * 1.0 — the same brightness the old opaque sphere wrote
      float a = smoothstep(0.5, 0.30, d);
      gl_FragColor = vec4(vC * (0.55 + 0.45 * a), a);
    }
  `, '0.0');
  coreMat.onBeforeRender = (renderer) => {
    coreMat.uniforms.uBufferH.value =
      renderer.domElement.height / renderer.getPixelRatio();
  };
  const core = bulbQuads(coreMat, colorAttr);
  core.renderOrder = 3;
  core.name = 'bulbCores';
  mesh.add(core);

  const hardware = createBulbHardware({ bulbs, posArr, colorArr, lines: show.lines, bead: uNear });
  mesh.add(hardware.group);

  // ---- bulb state ----
  const sArr = new Float32Array(count);
  const zoneArr = new Int16Array(count);
  const zoneNames = [...zones.keys()];
  const zoneIdxOf = new Map(zoneNames.map((z, i) => [z, i]));
  for (let i = 0; i < count; i++) {
    sArr[i] = bulbs[i].s;
    zoneArr[i] = zoneIdxOf.get(bulbs[i].zone);
  }

  const cur = new Float32Array(count * 3);   // smoothed color (written to GPU)
  const tgt = new Float32Array(count * 3);   // target color
  const phase = new Float32Array(count);     // random phase for twinkles
  for (let i = 0; i < count; i++) {
    phase[i] = Math.random() * Math.PI * 2;
    cur[i * 3] = WARM.r * 0.35;
    cur[i * 3 + 1] = WARM.g * 0.35;
    cur[i * 3 + 2] = WARM.b * 0.35;
  }

  // ---- glow halos & light pools ----
  // Bulbs alone read as dull beads when their color sits under the bloom
  // threshold. Fix: (a) idle values above threshold so the core blooms,
  // (b) an additive halo quad per bulb sharing the SAME color array,
  // (c) flat gradient "pools" on the snow/wall beside each string so the
  // bulbs visibly light their surroundings. Halo/pools hang off `mesh`,
  // which main.js adds to the scene — no extra scene hooks.

  const haloCol = new THREE.InstancedBufferAttribute(colorArr, 3);
  haloCol.setUsage(THREE.DynamicDrawUsage);
  const haloMat = bulbSpriteMat(430.0, 2.0, 42.0, /* glsl */`
    varying vec3 vC;
    varying vec2 vUv;
    void main() {
      float d = length(vUv - 0.5);
      float a = smoothstep(0.5, 0.0, d);
      a *= a * 0.4;
      if (a < 0.015) discard;
      gl_FragColor = vec4(vC * a, a);
    }
  `, '0.75');
  haloMat.onBeforeRender = (renderer) => {
    haloMat.uniforms.uBufferH.value =
      renderer.domElement.height / renderer.getPixelRatio();
  };
  const halo = bulbQuads(haloMat, haloCol);
  halo.renderOrder = 3;
  halo.name = 'bulbHalos';
  mesh.add(halo);

  // Opaque bead pass for the town bulbs (see townFlag above): same quad, same
  // color buffer, normal blending so candy red/green survives on lit walls.
  const townCoreMat = bulbSpriteMat(120.0, 2.0, 40.0, /* glsl */`
    varying vec3 vC;
    varying vec2 vUv;
    varying float vTown;
    void main() {
      if (vTown < 0.5) discard;
      float d = length(vUv - 0.5);
      if (d > 0.5) discard;
      float a = smoothstep(0.5, 0.30, d);
      gl_FragColor = vec4(vC * (0.55 + 0.45 * a), a);
    }
  `, '0.0');
  townCoreMat.transparent = true;
  townCoreMat.blending = THREE.NormalBlending;
  townCoreMat.onBeforeRender = (renderer) => {
    townCoreMat.uniforms.uBufferH.value =
      renderer.domElement.height / renderer.getPixelRatio();
  };
  const townCore = bulbQuads(townCoreMat, colorAttr);
  townCore.renderOrder = 4;
  townCore.name = 'bulbTownCores';
  mesh.add(townCore);

  // radial gradient (canvas, no downloaded textures) for the light pools
  function makeGlowTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(255,235,195,0.5)');
    grad.addColorStop(1, 'rgba(255,210,140,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }
  const poolGeo = new THREE.PlaneGeometry(1, 1);
  poolGeo.rotateX(-Math.PI / 2); // lie flat, facing up
  const poolMat = new THREE.MeshBasicMaterial({
    map: makeGlowTexture(),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });

  // pools: { mesh, colorAttr, bulbIdx[] } per zone, filled each frame
  const pools = [];
  const WASH = new THREE.Vector3(1.0, 1, 1.0);
  function addPools(zoneName, place, gain = 0.30, only = null) {
    let idx = zones.get(zoneName) || [];
    if (only) idx = idx.filter((i) => only(bulbs[i]));
    if (!idx.length) return;
    const im = new THREE.InstancedMesh(poolGeo, poolMat, idx.length);
    const col = new THREE.InstancedBufferAttribute(new Float32Array(idx.length * 3), 3);
    col.setUsage(THREE.DynamicDrawUsage);
    im.instanceColor = col;
    const m = new THREE.Matrix4();
    idx.forEach((bi, k) => {
      place(bulbs[bi].pos, m, bulbs[bi]);
      im.setMatrixAt(k, m);
    });
    im.instanceMatrix.needsUpdate = true;
    im.renderOrder = 2;
    im.name = `pools:${zoneName}`;
    mesh.add(im);
    pools.push({ attr: col, bulbIdx: idx, gain });
  }
  // esplanade path lights pool on the snow around each post
  addPools('promenade', (p, m) => {
    m.makeScale(2.0, 1, 2.0);
    m.setPosition(p.x, 0.03, p.z);
  });
  // seawall bulbs spill onto the cap snow (flat, just above the pillows)
  addPools('seawall', (p, m) => {
    m.makeScale(1.3, 1, 1.3);
    m.setPosition(p.x, 1.56, p.z);
  });
  // wharf strings pool on the plank deck; the bridge rails pool on the bridge
  // deck; the trap-tree strand pools on the snow at the tree's feet
  addPools('wharf', (p, m) => {
    // touch-up round: the trap tree's four strands (traps.js trapTreeLayout,
    // trunk at −16.9/−20.0) climb from y 0.72 to 4.85, and every bulb above
    // y 2.2 used to pool at y 1.97 — dozens of additive patches stacking in
    // mid-air inside the tree, which is what washed the wharf out. Now: tree
    // bulbs (within 1.8 m of the trunk in xz) pool on the trap deck at 0.65,
    // and only the LOWEST run of each strand (y ≤ 1.96) gets one at all — the
    // upper runs scale to zero. Footbridge/wharf-string bulbs keep their old
    // pooling untouched.
    if (Math.hypot(p.x + 16.9, p.z + 20.0) < 1.8) {
      if (p.y <= 1.96) {
        m.makeScale(1.5, 1, 1.5);
        m.setPosition(p.x, 0.65, p.z);
      } else {
        m.makeScale(0, 0, 0);
      }
      return;
    }
    const y = p.y > 2.2 ? 1.97 : (p.x < -29 ? 0.03 : 0.65);
    m.makeScale(1.5, 1, 1.5);
    m.setPosition(p.x, y, p.z);
  });
  // window strings colour the wall behind them: flat patches on the siding
  for (const zn of zones.keys()) addPools(zn, (p, m, b) => {
    m.makeRotationX(-Math.PI / 2).scale(WASH).setPosition(p.x, p.y, b.wall - 0.03);
  }, 0.05, (b) => b.wall !== undefined);
  // round 33: the trap tree's own zone pools exactly like the tree branch
  // above used to — only the lowest course pools, on the trap deck
  // at 0.65; the upper runs stay pool-free
  addPools('trapTree', (p, m) => {
    if (p.y <= 1.3) { // the lowest course
      m.makeScale(1.3, 1, 1.3);
      m.setPosition(p.x, 0.65, p.z);
    } else {
      m.makeScale(0, 0, 0);
    }
  });

  // ---- the hero's glow state: averaged bulb colour + music energy ----
  // main.js reads this each frame to drive the house's virtual lamplight
  // (lamps.js) and the harbour sheen, so the siding, snow and water brighten
  // with the strings themselves instead of glowing on a static schedule.
  // (The old additive snow-pool planes are gone: the snow beside the house
  // now takes the same lamplight computed in its material.)
  const heroIdx = [...(zones.get('heroWindows') || []),
    ...(zones.get('heroRoof') || [])];
  // gain: the melody-driven wall multiplier (round 31) — lamps.js scales the
  // rig's strength by it, default 1; melodyShow writes it every frame
  const heroGlow = { r: 0, g: 0, b: 0, energy: 0, gain: 1 };
  // The town houses each average their OWN zone the same way, so every house's
  // lamp rig (lamps.js createRig) follows its own strings. TOWN_HOUSE_GAIN
  // keeps their lamplight a fixed step below the hero's: the hero stays the
  // brightest thing in town at every energy level.
  const townZoneKeys = { W: 'houseW', E1: 'houseE1', E2: 'houseE2', GR: 'houseGR', CW: 'houseCW', GM: 'houseGM', NF: 'houseNF', C: 'church', F: 'wharf', L: 'lighthouse', K: 'keeper', BK: 'boatKR', BS: 'boatSL', BF: 'boatGF' };
  const TOWN_HOUSE_GAIN = 0.6;
  const townGlow = {};
  for (const key of Object.keys(townZoneKeys)) townGlow[key] = { r: 0, g: 0, b: 0, energy: 0, gain: 1 };
  // warmIdle paints the hero strings at WARM*1.4 with twinkle 0.64..1.0 →
  // average luminance ≈ 1.12; that is "energy 1", effects pulse past it.
  const HERO_IDLE_LUM = 1.12;
  const HERO_CAP = 2.2; // soft per-channel cap: colours stay colours
  const PULSE_CAP = 3.2; // pulses pile up on cur frame after frame (each adds
  // color*attack); after smoothing, a bulb's largest channel is scaled back
  // to this so stacked pulses brighten without whiting out the picture

  // ---- wash lights (real PointLights → colored pools on the snow) ----
  // Exactly 5. Round 32: they stand among the houses
  // and the church — lights 0-3 are driven by melodyShow from house pairs,
  // light 4 by the church's voice. The count never changes.
  const washLights = [];
  const washDefs = [
    { pos: [24.5, 2.8, -9.5], dist: 20 }, // houses E2/E1 side
    { pos: [12.5, 2.8, -8.5], dist: 20 }, // houses E1/W side
    { pos: [-12, 2.8, -5], dist: 20 },    // houses GM/CW side
    { pos: [-24, 2.8, -8.5], dist: 20 },  // house GR side
    { pos: [0, 3.2, -9], dist: 16 },      // the church
  ];
  for (const def of washDefs) {
    const l = new THREE.PointLight(0x000000, 0, def.dist, 1.8);
    l.position.set(...def.pos);
    washLights.push({ light: l, tgtColor: new THREE.Color(0, 0, 0), tgtIntensity: 0 });
  }

  // ---- effects engine ----
  // Each frame: base() paints targets, then active effects override them.
  let baseMode = 'warmIdle';
  let baseIntensity = 1.0;      // global multiplier
  let effects = [];             // { id, until, fn(i, s, zoneIdx, t) -> [r,g,b]|null }
  let effectSeq = 0;
  const clockRef = { t: 0 };

  // Per-zone brightness levels: a multiplier on a zone's base paint, applied
  // after paintBase and before effects and pulses. 1 until set. scoreShow
  // rests the eight houses at a low level and sings church/heroWindows.
  const zoneLevels = new Map(); // name -> multiplier

  const zonesOf = (name) => zones.get(name) || [];

  function setZoneTarget(name, r, g, b) {
    for (const i of zonesOf(name)) {
      tgt[i * 3] = r; tgt[i * 3 + 1] = g; tgt[i * 3 + 2] = b;
    }
  }

  // Base painting per mode
  function paintBase(t) {
    tgt.fill(0);
    switch (baseMode) {
      case 'off':
        break;
      case 'warmIdle': {
        // Sea wall strings: warm with a slow per-bulb twinkle. Idle level
        // sits above the bloom threshold (~0.82 luminance) so cores glow.
        for (const i of zonesOf('seawall')) {
          const tw = 0.78 + 0.22 * Math.sin(t * 1.9 + phase[i]);
          tgt[i * 3] = WARM.r * 1.35 * tw;
          tgt[i * 3 + 1] = WARM.g * 1.35 * tw;
          tgt[i * 3 + 2] = WARM.b * 1.35 * tw;
        }
        // Esplanade path lights: steady warm, gentle shimmer
        for (const i of zonesOf('promenade')) {
          const tw = 0.88 + 0.12 * Math.sin(t * 1.2 + phase[i] * 2.3);
          tgt[i * 3] = WARM.r * 1.25 * tw;
          tgt[i * 3 + 1] = WARM.g * 1.25 * tw;
          tgt[i * 3 + 2] = WARM.b * 1.25 * tw;
        }
        // Hero house: roofline + window outlines, a touch brighter than the
        // town strings — this is the show's centrepiece
        for (const zn of ['heroRoof', 'heroWindows']) {
          for (const i of zonesOf(zn)) {
            const tw = 0.82 + 0.18 * Math.sin(t * 1.6 + phase[i] * 1.7);
            tgt[i * 3] = WARM.r * 1.4 * tw;
            tgt[i * 3 + 1] = WARM.g * 1.4 * tw;
            tgt[i * 3 + 2] = WARM.b * 1.4 * tw;
          }
        }
        // Town houses: each with its own modest style,
        // always below the hero's 1.4 so the hero stays the centrepiece.
        // W: steady amber harbour-idle with a slow twinkle.
        for (const i of zonesOf('houseW')) {
          const tw = 0.86 + 0.14 * Math.sin(t * 1.1 + phase[i] * 1.3);
          tgt[i * 3] = WARM.r * 1.05 * tw;
          tgt[i * 3 + 1] = WARM.g * 1.05 * tw;
          tgt[i * 3 + 2] = WARM.b * 1.05 * tw;
        }
        // GR (west-side Greek Revival): pale candle glow, slowest breath of
        // all the house styles — the quiet new neighbour, well under 1.4.
        for (const i of zonesOf('houseGR')) {
          const br = 0.82 + 0.18 * Math.sin(t * 0.7 + phase[i] * 1.6);
          tgt[i * 3] = WARM.r * 1.02 * br;
          tgt[i * 3 + 1] = WARM.g * 1.02 * br;
          tgt[i * 3 + 2] = WARM.b * 1.02 * br;
        }
        // CW (the captain's house): steady sea-frost gold, the calmest style
        // on the street — a light always kept on the widow's walk
        for (const i of zonesOf('houseCW')) {
          const tw = 0.90 + 0.10 * Math.sin(t * 0.9 + phase[i] * 1.1);
          tgt[i * 3] = WARM.r * 1.0 * tw;
          tgt[i * 3 + 1] = WARM.g * 1.0 * tw;
          tgt[i * 3 + 2] = WARM.b * 1.0 * tw;
        }
        // GM (the gambrel on the common): lantern amber with a mid-tempo
        // flicker — the knee line catches it bulb by bulb, still under 1.05
        for (const i of zonesOf('houseGM')) {
          const tw = 0.84 + 0.16 * Math.sin(t * 1.3 + phase[i] * 1.5);
          tgt[i * 3] = WARM.r * 1.04 * tw;
          tgt[i * 3 + 1] = WARM.g * 1.04 * tw;
          tgt[i * 3 + 2] = WARM.b * 1.04 * tw;
        }
        // NF (the new brown farmhouse): steady hearth amber with the slowest
        // breath — the quiet new neighbour, a shade under houseW's 1.05
        for (const i of zonesOf('houseNF')) {
          const br = 0.90 + 0.10 * Math.sin(t * 0.8 + phase[i] * 1.2);
          tgt[i * 3] = WARM.r * 1.03 * br;
          tgt[i * 3 + 1] = WARM.g * 1.03 * br;
          tgt[i * 3 + 2] = WARM.b * 1.03 * br;
        }
        // E1: candy-cane eaves — red and green alternating bulb by bulb.
        for (const i of zonesOf('houseE1')) {
          const tw = 0.88 + 0.12 * Math.sin(t * 1.4 + phase[i] * 2.1);
          const red = i % 2 === 0;
          tgt[i * 3] = (red ? 1.0 : 0.10) * tw;
          tgt[i * 3 + 1] = (red ? 0.14 : 0.85) * tw;
          tgt[i * 3 + 2] = (red ? 0.10 : 0.28) * tw;
        }
        // E2: slow gold ↔ ice-blue crossfade per bulb (the dormer gables
        // shimmer without ever strobing)
        for (const i of zonesOf('houseE2')) {
          const mix = 0.5 + 0.5 * Math.sin(t * 0.5 + phase[i] * 2.3);
          tgt[i * 3] = (1.0 + (0.40 - 1.0) * mix) * 1.0;
          tgt[i * 3 + 1] = (0.74 + (0.66 - 0.74) * mix) * 1.0;
          tgt[i * 3 + 2] = (0.34 + (1.0 - 0.34) * mix) * 1.0;
        }
        // Wharf: warm harbour idle, a touch brighter than the town houses —
        // the working waterfront is the show's second sight, but stays under
        // the hero's 1.4 (round 6 job 1: it used to be missing here and read
        // as black beads between effects). Round 33: the trap tree carries
        // its own zone but keeps this exact idle outside a scored song.
        for (const zn of ['wharf', 'trapTree', 'trapTreeB']) {
          for (const i of zonesOf(zn)) {
            const tw = 0.84 + 0.16 * Math.sin(t * 1.5 + phase[i] * 1.9);
            tgt[i * 3] = WARM.r * 1.18 * tw;
            tgt[i * 3 + 1] = WARM.g * 1.18 * tw;
            tgt[i * 3 + 2] = WARM.b * 1.18 * tw;
          }
        }
        // Church: candle-warm with a slow two-frequency flicker — quieter than
        // the houses, below the hero's 1.4 (the meetinghouse keeps its dignity)
        for (const i of zonesOf('church')) {
          const fl = 0.78 + 0.22 * (0.55 * Math.sin(t * 2.6 + phase[i] * 3.7)
            + 0.45 * Math.sin(t * 4.1 + phase[i] * 1.9));
          tgt[i * 3] = WARM.r * 1.12 * fl;
          tgt[i * 3 + 1] = WARM.g * 1.12 * fl;
          tgt[i * 3 + 2] = WARM.b * 1.12 * fl;
        }
        // the lit evergreens: old-fashioned mixed colours, each nearly still
        for (const i of zonesOf('treeLights')) {
          const c = MIXED[Math.floor(phase[i] * 7.9) % MIXED.length], tw = 0.9 + 0.1 * Math.sin(t * 0.8 + phase[i] * 2);
          tgt[i * 3] = c[0] * tw; tgt[i * 3 + 1] = c[1] * tw; tgt[i * 3 + 2] = c[2] * tw;
        }
        // Lighthouse (round 12 job 2): the tower's garland is COOL WHITE, the
        // quietest zone in town — a frost-white breath that follows the music
        // like the houses do but stays well under every warm string and under
        // the hero's 1.4.
        for (const i of zonesOf('lighthouse')) {
          const br = 0.86 + 0.14 * Math.sin(t * 0.9 + phase[i] * 1.9);
          tgt[i * 3] = 0.82 * 0.88 * br;
          tgt[i * 3 + 1] = 0.88 * 0.88 * br;
          tgt[i * 3 + 2] = 1.0 * 0.88 * br;
        }
        // Lighthouse candy-stripe partner + the keeper's house (round 27):
        // warm idle at 1.1 — a shade under the wharf's 1.18 and well under
        // the hero's 1.4, so the tower reads as one garland of two colours.
        for (const zn of ['lighthouseB', 'keeper', 'lanternLow', 'lanternHigh']) {
          for (const i of zonesOf(zn)) {
            const tw = 0.86 + 0.14 * Math.sin(t * 1.0 + phase[i] * 1.9);
            tgt[i * 3] = WARM.r * 1.1 * tw;
            tgt[i * 3 + 1] = WARM.g * 1.1 * tw;
            tgt[i * 3 + 2] = WARM.b * 1.1 * tw;
          }
        }
        // The boats (round 27 step 2): each boat's own strings glow warm at
        // 1.25 with a slow swell-like twinkle — a shade over the wharf's
        // 1.18 (the working waterfront is the show's second sight), still
        // well under the hero's 1.4.
        for (const zn of ['boatKR', 'boatSL', 'boatGF']) {
          for (const i of zonesOf(zn)) {
            const tw = 0.86 + 0.14 * Math.sin(t * 1.1 + phase[i] * 1.7);
            tgt[i * 3] = WARM.r * 1.25 * tw;
            tgt[i * 3 + 1] = WARM.g * 1.25 * tw;
            tgt[i * 3 + 2] = WARM.b * 1.25 * tw;
          }
        }
        break;
      }
      case 'dimBlue': {
        setZoneTarget('promenade', WARM.r * 0.22, WARM.g * 0.22, WARM.b * 0.22);
        setZoneTarget('seawall', 0.10, 0.14, 0.24);
        // cold roofline against a warm house — the hero stays lit from within
        setZoneTarget('heroRoof', 0.08, 0.11, 0.2);
        setZoneTarget('heroWindows', WARM.r * 0.18, WARM.g * 0.18, WARM.b * 0.18);
        // the town houses AND the wharf dim to embers — the hero keeps the stage
        for (const zn of ['houseW', 'houseE1', 'houseE2', 'houseGR', 'houseCW', 'houseGM', 'houseNF', 'church', 'wharf', 'trapTree', 'trapTreeB', 'lighthouse', 'lighthouseB', 'keeper', 'lanternLow', 'lanternHigh', 'boatKR', 'boatSL', 'boatGF', 'treeLights']) {
          setZoneTarget(zn, WARM.r * 0.12, WARM.g * 0.12, WARM.b * 0.12);
        }
        break;
      }
    }
  }

  // ---- public effect API ----

  function addEffect(fn, { duration = Infinity, id = null } = {}) {
    const eff = { id: id || `fx${effectSeq++}`, until: clockRef.t + duration, fn };
    effects.push(eff);
    return eff.id;
  }

  function clearEffects(idPrefix = null) {
    if (idPrefix === null) effects = [];
    else effects = effects.filter((e) => !e.id.startsWith(idPrefix));
  }

  // Chase a zone with a bright head + fading tail.
  function chase(zoneName, { speed = 0.4, color = [1, 0.8, 0.3], tail = 0.18, duration = Infinity, brightness = 2.2 } = {}) {
    const zoneSet = new Set(zonesOf(zoneName));
    return addEffect((i, s) => {
      if (!zoneSet.has(i)) return null;
      const zS = sArr[i];
      const head = (clockRef.t * speed) % 1;
      let d = (head - zS + 1) % 1;
      if (d < tail) {
        const k = (1 - d / tail) * brightness;
        return [color[0] * k, color[1] * k, color[2] * k];
      }
      return [tgt[i * 3] * 0.35, tgt[i * 3 + 1] * 0.35, tgt[i * 3 + 2] * 0.35];
    }, { duration, id: `chase:${zoneName}` });
  }

  // Sparkle: random twinkling flashes over a zone.
  function sparkle(zoneName, { duration = Infinity, rate = 6, brightness = 2.5, color = [1, 0.95, 0.8], density = 0.25 } = {}) {
    const zoneSet = new Set(zonesOf(zoneName));
    return addEffect((i) => {
      if (!zoneSet.has(i)) return null;
      const w = Math.sin(clockRef.t * rate + phase[i] * 7.13);
      if (w > 1 - density * 2) {
        const k = Math.pow(Math.max(0, w - (1 - density * 2)) / (density * 2), 2) * brightness;
        return [tgt[i * 3] + color[0] * k, tgt[i * 3 + 1] + color[1] * k, tgt[i * 3 + 2] + color[2] * k];
      }
      return null;
    }, { duration, id: `sparkle:${zoneName}` });
  }

  // Color wash across all bulbs (or a zone), blended per-bulb by s + phase.
  function wash(colorA, colorB, { duration = Infinity, rate = 0.5, zones: zoneFilter = null, brightness = 1.4 } = {}) {
    const ca = new THREE.Color(...colorA);
    const cb = new THREE.Color(...colorB);
    const set = zoneFilter ? new Set(zonesOf(zoneFilter)) : null;
    const c = new THREE.Color();
    return addEffect((i) => {
      if (set && !set.has(i)) return null;
      const mix = 0.5 + 0.5 * Math.sin(clockRef.t * rate * Math.PI * 2 + sArr[i] * Math.PI * 2 + phase[i] * 0.3);
      c.lerpColors(ca, cb, mix);
      return [c.r * brightness, c.g * brightness, c.b * brightness];
    }, { duration, id: 'wash' });
  }

  // Global flash (stateful, decays after a moment).
  let flashState = null;
  function flashNow(color = [1, 1, 1], { duration = 0.45, brightness = 3.2 } = {}) {
    flashState = { color: new THREE.Color(...color), start: clockRef.t, duration, brightness };
  }

  // Sweep a color band along the esplanade (kept name for the directors;
  // once the trees arrive in layer 7 this gains a real 'trees' variant).
  function treeSweep({ speed = 0.25, color = [0.3, 1, 0.5], width = 0.2, duration = Infinity, brightness = 2.4 } = {}) {
    return chase('promenade', { speed, color, tail: width, duration, brightness });
  }

  // Set a wash light's color/intensity (smoothly interpolated).
  function setWashLight(index, color, intensity) {
    const w = washLights[index];
    if (!w) return;
    w.tgtColor.set(color[0], color[1], color[2]);
    w.tgtIntensity = intensity;
  }
  function clearWashLights() {
    for (const w of washLights) { w.tgtColor.setRGB(0, 0, 0); w.tgtIntensity = 0; }
  }

  // Multiply a zone's base light (after paintBase, before effects/pulses).
  function setZoneLevel(name, k) {
    if (!zones.has(name)) throw new Error(`setZoneLevel: unknown zone ${name}`);
    zoneLevels.set(name, k);
  }
  function clearZoneLevels() { zoneLevels.clear(); }

  // Mix a zone's base light towards a colour after the levels are applied:
  // each bulb's base is lerped towards the colour scaled so the colour's
  // largest channel equals that bulb's base largest channel — brightness is
  // kept, the hue drifts towards `color` by `amount` (0..1). scoreShow uses
  // it to keep colour on screen between melody notes.
  const zoneTints = new Map(); // name -> { color: THREE.Color, amount }
  function setZoneTint(name, color, amount) {
    if (!zones.has(name)) throw new Error(`setZoneTint: unknown zone ${name}`);
    zoneTints.set(name, { color: new THREE.Color(...color), amount });
  }
  function clearZoneTints() { zoneTints.clear(); }

  // Zone shapes (round 28): a per-bulb multiplier taken from the bulb's own
  // position, applied after the levels and tints and before effects and
  // pulses. The lighthouse's bottom-up loudness meter is one — fn(pos) scales
  // each tower bulb by how far the fill has risen past it — so the tower can
  // show the music's loudness without touching the base paint.
  const zoneShapes = new Map(); // name -> fn(pos: Vector3) -> multiplier
  function setZoneShape(name, fn) {
    if (!zones.has(name)) throw new Error(`setZoneShape: unknown zone ${name}`);
    zoneShapes.set(name, fn);
  }
  function clearZoneShapes() { zoneShapes.clear(); }

  // Zones that ride a moving parent (round 27 step 2: the boats). The first
  // call snapshots the zone's current bulb positions as its ANCHOR — for the
  // boats that is their boat-local layout — and every later call writes
  // anchor × matrix back into the shared posArr, so the strings never drift
  // off the hull. The whole buffer re-uploads with the cores/halos, the same
  // way the colour array already does every frame; three boats' worth is a
  // few hundred floats, not worth partial-upload bookkeeping.
  const zoneAnchors = new Map(); // name -> Float32Array of boat-local positions
  const moveV = new THREE.Vector3();
  function moveZoneBulbs(zoneName, matrix) {
    const idx = zones.get(zoneName);
    if (!idx || !idx.length) return;
    let anchor = zoneAnchors.get(zoneName);
    if (!anchor) {
      anchor = new Float32Array(idx.length * 3);
      idx.forEach((bi, k) => {
        anchor[k * 3] = posArr[bi * 3];
        anchor[k * 3 + 1] = posArr[bi * 3 + 1];
        anchor[k * 3 + 2] = posArr[bi * 3 + 2];
      });
      zoneAnchors.set(zoneName, anchor);
    }
    for (let k = 0; k < idx.length; k++) {
      moveV.set(anchor[k * 3], anchor[k * 3 + 1], anchor[k * 3 + 2]).applyMatrix4(matrix);
      const j = idx[k] * 3;
      posArr[j] = moveV.x;
      posArr[j + 1] = moveV.y;
      posArr[j + 2] = moveV.z;
    }
    for (const a of posAttrs) a.needsUpdate = true;
  }

  // Pulse a whole zone once (attack + decay envelope). attack = share of the
  // punch written straight into cur (0..1); 0.5 is the historic fixed value.
  let zonePulses = [];
  function pulseZone(zoneName, color = [1, 0.85, 0.4], { duration = 0.8, brightness = 2.5, attack = 0.5 } = {}) {
    zonePulses.push({ zone: zoneName, color: new THREE.Color(...color), start: clockRef.t, duration, brightness, attack });
  }

  // Round 29: drop pulses of one zone (or all) — scoreShow's seek uses it so
  // the lantern rings' announcement pulse never survives a seek.
  function clearZonePulses(zone = null) {
    zonePulses = zone === null ? [] : zonePulses.filter((p) => p.zone !== zone);
  }

  // ---- frame update ----

  function update(t, dt) {
    clockRef.t = t;
    paintBase(t);

    // zone levels dim a zone's base before effects or pulses add to it
    for (const [zn, k] of zoneLevels) {
      for (const i of zonesOf(zn)) {
        tgt[i * 3] *= k; tgt[i * 3 + 1] *= k; tgt[i * 3 + 2] *= k;
      }
    }

    // zone tints mix the (levelled) base towards their colour, keeping its
    // brightness: per bulb, lerp base -> colour * (baseMax / colourMax)
    for (const [zn, { color, amount }] of zoneTints) {
      const cm = Math.max(color.r, color.g, color.b);
      if (cm <= 0) continue;
      for (const i of zonesOf(zn)) {
        const j = i * 3;
        const bm = Math.max(tgt[j], tgt[j + 1], tgt[j + 2]);
        if (bm <= 0) continue;
        const s = bm / cm;
        tgt[j] += (color.r * s - tgt[j]) * amount;
        tgt[j + 1] += (color.g * s - tgt[j + 1]) * amount;
        tgt[j + 2] += (color.b * s - tgt[j + 2]) * amount;
      }
    }

    // zone shapes scale each bulb's base by a function of its position (the
    // lighthouse meter, round 28) — after the tints, before effects and pulses
    for (const [zn, fn] of zoneShapes) {
      for (const i of zonesOf(zn)) {
        const k = fn(bulbs[i].pos);
        tgt[i * 3] *= k; tgt[i * 3 + 1] *= k; tgt[i * 3 + 2] *= k;
      }
    }

    // effects override
    effects = effects.filter((e) => e.until > t);
    for (const eff of effects) {
      for (let i = 0; i < count; i++) {
        const out = eff.fn(i, sArr[i], zoneArr[i], t);
        if (out) { tgt[i * 3] = out[0]; tgt[i * 3 + 1] = out[1]; tgt[i * 3 + 2] = out[2]; }
      }
    }

    // global flash envelope (writes tgt AND cur → near-instant attack pop)
    if (flashState) {
      const k = 1 - (t - flashState.start) / flashState.duration;
      if (k <= 0) flashState = null;
      else {
        const e = k * k * flashState.brightness;
        for (let i = 0; i < count; i++) {
          tgt[i * 3] += flashState.color.r * e;
          tgt[i * 3 + 1] += flashState.color.g * e;
          tgt[i * 3 + 2] += flashState.color.b * e;
          cur[i * 3] += flashState.color.r * e * 0.65;
          cur[i * 3 + 1] += flashState.color.g * e * 0.65;
          cur[i * 3 + 2] += flashState.color.b * e * 0.65;
        }
      }
    }

    // zone pulses (half the punch applied instantly to cur)
    zonePulses = zonePulses.filter((p) => t - p.start < p.duration);
    for (const p of zonePulses) {
      const k = 1 - (t - p.start) / p.duration;
      const e = k * k * p.brightness;
      for (const i of zonesOf(p.zone)) {
        tgt[i * 3] += p.color.r * e;
        tgt[i * 3 + 1] += p.color.g * e;
        tgt[i * 3 + 2] += p.color.b * e;
        cur[i * 3] += p.color.r * e * p.attack;
        cur[i * 3 + 1] += p.color.g * e * p.attack;
        cur[i * 3 + 2] += p.color.b * e * p.attack;
      }
    }

    // keep the hero's bulbs COLOURS, not white-hot blobs: a hue-preserving
    // soft cap on the loudest channel, so chase/wash palettes read as colour
    // at hero distance instead of clipping through bloom to white
    for (const i of heroIdx) {
      const m = Math.max(tgt[i * 3], tgt[i * 3 + 1], tgt[i * 3 + 2]);
      if (m > HERO_CAP) {
        const s = HERO_CAP / m;
        tgt[i * 3] *= s; tgt[i * 3 + 1] *= s; tgt[i * 3 + 2] *= s;
      }
    }

    // smooth toward targets & write to GPU; cap each bulb's largest cur
    // channel at PULSE_CAP after smoothing (hue kept) so piled-up pulses
    // cannot stack past it before baseIntensity is applied
    // Round 29 step 2: bulbs of zones that carry a shape (the tower's
    // loudness meter) ease at 28/s so fast movements are not blurred; every
    // other zone keeps the 9/s ease. The set of shaped zones is built once
    // per frame, not per bulb.
    const kSlow = Math.min(1, dt * 9);
    const kFast = Math.min(1, dt * 28);
    const shapedZones = new Set(zoneShapes.keys());
    const arr = colorArr;
    for (let i = 0; i < count; i++) {
      const k = shapedZones.has(bulbs[i].zone) ? kFast : kSlow;
      for (let c = 0; c < 3; c++) {
        const j = i * 3 + c;
        cur[j] += (tgt[j] - cur[j]) * k;
      }
      const m = Math.max(cur[i * 3], cur[i * 3 + 1], cur[i * 3 + 2]);
      if (m > PULSE_CAP) {
        const s = PULSE_CAP / m;
        cur[i * 3] *= s; cur[i * 3 + 1] *= s; cur[i * 3 + 2] *= s;
      }
      arr[i * 3] = cur[i * 3] * baseIntensity;
      arr[i * 3 + 1] = cur[i * 3 + 1] * baseIntensity;
      arr[i * 3 + 2] = cur[i * 3 + 2] * baseIntensity;
    }
    // core and halo wrap the SAME Float32Array — one upload each, no copy
    colorAttr.needsUpdate = true;
    haloCol.needsUpdate = true;

    // light pools follow their bulb's color, dimmed to a floor sheen
    for (const pool of pools) {
      const pa = pool.attr.array;
      for (let kk = 0; kk < pool.bulbIdx.length; kk++) {
        const i3 = pool.bulbIdx[kk] * 3;
        pa[kk * 3] = arr[i3] * pool.gain;
        pa[kk * 3 + 1] = arr[i3 + 1] * pool.gain;
        pa[kk * 3 + 2] = arr[i3 + 2] * pool.gain;
      }
      pool.attr.needsUpdate = true;
    }

    // the hero's averaged glow (colour + music energy) — main.js drives the
    // house's virtual lamplight (lamps.js) and harbour sheen from this
    if (heroIdx.length) {
      let r = 0, g = 0, b = 0;
      for (const i of heroIdx) { r += arr[i * 3]; g += arr[i * 3 + 1]; b += arr[i * 3 + 2]; }
      const n = heroIdx.length;
      heroGlow.r = r / n; heroGlow.g = g / n; heroGlow.b = b / n;
      const lum = 0.2126 * heroGlow.r + 0.7152 * heroGlow.g + 0.0722 * heroGlow.b;
      heroGlow.energy = Math.min(1.8, lum / HERO_IDLE_LUM);
    }

    // each town house's averaged glow from its own zone (energy scaled by the
    // fixed town gain so the houses stay a step under the hero)
    for (const key of Object.keys(townZoneKeys)) {
      let idx = zones.get(townZoneKeys[key]) || [];
      // the tower's rig follows BOTH candy-stripe zones (round 27)
      if (key === 'L') idx = idx.concat(zones.get('lighthouseB') || []);
      const tg = townGlow[key];
      if (!idx.length) continue;
      let r = 0, g = 0, b = 0;
      for (const i of idx) { r += arr[i * 3]; g += arr[i * 3 + 1]; b += arr[i * 3 + 2]; }
      const n = idx.length;
      tg.r = r / n; tg.g = g / n; tg.b = b / n;
      const lum = 0.2126 * tg.r + 0.7152 * tg.g + 0.0722 * tg.b;
      tg.energy = Math.min(1.8, (lum / HERO_IDLE_LUM) * TOWN_HOUSE_GAIN);
    }

    // wash lights — round 32: fast easing, the melody drives them frame by
    // frame and the pools must keep up with the notes
    for (const w of washLights) {
      w.light.color.lerp(w.tgtColor, Math.min(1, dt * 22));
      w.light.intensity += (w.tgtIntensity - w.light.intensity) * Math.min(1, dt * 22);
    }
  }

  // Round 29 step 2: a local glow around a point — the average bulb colour
  // within reach, weighted (1 − distance/reach), energy on the town houses'
  // scale (HERO_IDLE_LUM, TOWN_HOUSE_GAIN). The tower's rig gives each of its
  // four lamps the glow of the bulbs beside it (main.js), so the white wall
  // lights up where the garland next to it is bright. Reads this frame's
  // final colour buffer, so call it after update().
  // `out` is filled and returned, so the loop makes no new objects.
  function glowNear(zoneNames, p, reach, out) {
    let wr = 0, wg = 0, wb = 0, wsum = 0;
    for (const zn of zoneNames) {
      const own = zones.get(zn);
      if (!own) continue;
      for (const i of own) {
        const bp = bulbs[i].pos, dx = bp.x - p[0], dy = bp.y - p[1], dz = bp.z - p[2];
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz); // Math.hypot allocates
        if (d >= reach) continue;
        const w = 1 - d / reach;
        wr += colorArr[i * 3] * w;
        wg += colorArr[i * 3 + 1] * w;
        wb += colorArr[i * 3 + 2] * w;
        wsum += w;
      }
    }
    out.r = out.g = out.b = out.energy = 0;
    if (!wsum) return out;
    const r = wr / wsum, g = wg / wsum, b = wb / wsum;
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    out.r = r; out.g = g; out.b = b;
    out.energy = Math.min(1.8, (lum / HERO_IDLE_LUM) * TOWN_HOUSE_GAIN);
    return out;
  }

  // ---- public interface ----
  const api = {
    mesh,
    zones: zoneNames,
    bulbs,
    count,
    update,
    hardware,
    // the 5 wash PointLights — main.js adds these to the scene
    lights: washLights.map((w) => w.light),
    // averaged hero-string glow (r,g,b + music energy) for main.js's
    // wall-wash / porch-pool / harbour-sheen driving
    heroGlow,
    // per-town-house averaged glow (W/E1/E2) driving their lamp rigs
    townGlow,
    // round 29: local weighted bulb glow around a point (the tower's wall)
    glowNear,
    // round 29: this frame's final per-bulb colours (read-only view; the
    // check scripts read tower bulbs straight from it)
    get colors() { return colorArr; },
    // base modes: 'warmIdle' | 'off' | 'dimBlue'
    setBase(mode) { baseMode = mode; },
    get base() { return baseMode; },
    setBaseIntensity(v) { baseIntensity = v; },
    addEffect, clearEffects,
    chase, sparkle, wash, treeSweep, pulseZone, clearZonePulses,
    setZoneLevel, clearZoneLevels,
    setZoneTint, clearZoneTints,
    setZoneShape, clearZoneShapes,
    flashNow,
    setWashLight, clearWashLights,
    setZoneTarget,
    zoneIndices: zonesOf,
    // round 32: a zone's static bulb positions (read-only) — melodyShow
    // works each roofline's peak out from these, once
    zonePositions(name) {
      const idx = zones.get(name);
      return idx ? idx.map((i) => bulbs[i].pos) : [];
    },
    moveZoneBulbs,
  };
  return api;
}