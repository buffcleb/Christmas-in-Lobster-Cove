// Environment (layer 2 of the town plan): night sky, moon, stars, snowy ground,
// granite sea wall, shoreline rocks, the inlet with a sine-chop water shader,
// ice floes and the sea wall. The old house/trees/snowman are gone —
// later layers add the town on the footprints in the town plan.
// Also exports "occluders" / "clickables" for the tests and the click→fireworks.
import { BANK_GLSL } from './air/haze.js';
import * as THREE from 'three';
import { buildHarborMirror } from './harborMirror.js';
import { heroLampRig } from './lamps.js';
import { bakeNightSky } from './light/nightSky.js';
import { snowBank, snowNoise, snowSlab } from './snowShapes.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildHills } from './hills.js';
import { buildForest } from './trees/forest.js';
import { boulderGeometry } from './boulder.js';
import { makeRng } from './people/defs.js';

// Town map constants — kept here so later layers agree.
export const SHORE_Z = -16;          // sea wall line: land is z > SHORE_Z
const LAND_X = 200;                  // half-width of the land/water planes

const PALETTE = {
  snow: 0xc9d6ea,
  snowCap: 0xe9f0fb,
  granite: 0x767d86,
  graniteDark: 0x545b63,
  rock: 0x3c424a,
  piling: 0x3a2e22,
  farPine: 0x1e3a2c,    // lifted out of pure black so the treeline reads as
                        // spruce, not silhouettes (fix 3)
};

// ---------- helpers ----------

function snowGroundMaterial() {
  const mat = new THREE.MeshStandardMaterial({
    color: PALETTE.snow,
    // rough: at 0.42 the moon's DirectionalLight laid one broad specular
    // band across the snow beside the hero house that out-drew the house
    // itself. Drifted snow is matte anyway; the pools of light now come
    // from the lamp rig's diffuse term, not specular.
    roughness: 0.68,
    metalness: 0.0,
  });
  // the snow beside the hero house takes the house's virtual lamplight too
  // (lamps.js), so window and porch light spills onto the drifts in front
  heroLampRig.apply(mat);
  return mat;
}

let _snowCapMat = null;
function snowCapMaterial() {
  if (!_snowCapMat) {
    _snowCapMat = new THREE.MeshStandardMaterial({
      color: PALETTE.snowCap, roughness: 0.55, metalness: 0.0,
    });
  }
  return _snowCapMat;
}

// Radial-gradient sprite texture (used for moon glow and other halos).
// Node tests import createFireworks/buildLobsterBoat without a DOM; the
// canvas doesn't exist there, so hand back null (materials accept a null map)
// instead of throwing. Browser behaviour is unchanged.
export function makeGlowTexture(inner = 'rgba(255,244,214,0.9)', outer = 'rgba(255,244,214,0)') {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  // Smooth exponential-ish tail: alpha eases to 0 well inside the quad, so
  // the halo never shows a circular cutoff edge against the sky.
  g.addColorStop(0, inner);
  g.addColorStop(0.22, inner.replace(/[\d.]+\)$/, '0.5)'));
  g.addColorStop(0.45, inner.replace(/[\d.]+\)$/, '0.22)'));
  g.addColorStop(0.7, inner.replace(/[\d.]+\)$/, '0.06)'));
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------- sky ----------

// Moon surface: equirectangular maria — a few soft, faintly darker patches so
// the disc never reads as a flat cut-out.
function makeMariaTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fffdf4';
  ctx.fillRect(0, 0, 256, 256);
  const patches = [
    [0.38, 0.42, 0.16], [0.55, 0.34, 0.11], [0.62, 0.55, 0.14],
    [0.44, 0.62, 0.09], [0.72, 0.44, 0.08], [0.30, 0.55, 0.07],
  ];
  for (const [u, v, r] of patches) {
    const g = ctx.createRadialGradient(u * 256, v * 256, 0, u * 256, v * 256, r * 256);
    g.addColorStop(0, 'rgba(168,158,132,0.34)');
    g.addColorStop(0.7, 'rgba(190,180,155,0.16)');
    g.addColorStop(1, 'rgba(255,253,244,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(u * 256, v * 256, r * 256, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Ball-like moon: an unlit shader with limb darkening from the view angle —
// the moon is its own light source, so a lit sphere would show town its night
// side — plus the maria map. Reads as a shaded ball from every camera.
function makeMoonMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uMap: { value: makeMariaTexture() } },
    fog: false,
    vertexShader: /* glsl */`
      varying vec3 vN; varying vec3 vW; varying vec2 vUv;
      void main() {
        vUv = uv;
        vN = normalize(mat3(modelMatrix) * normal);
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap;
      varying vec3 vN; varying vec3 vW; varying vec2 vUv;
      void main() {
        vec3 v = normalize(cameraPosition - vW);
        float ndv = clamp(dot(normalize(vN), v), 0.0, 1.0);
        float limb = pow(ndv, 0.5);   // bright centre, softly darkened rim
        vec3 col = mix(vec3(0.72, 0.68, 0.57), vec3(1.0, 0.97, 0.88), limb);
        gl_FragColor = vec4(col * texture2D(uMap, vUv).rgb, 1.0);
      }`,
  });
}

function buildSky() {
  const group = new THREE.Group();

  // Stars
  const starCount = 900;
  const pos = new Float32Array(starCount * 3);
  const col = new Float32Array(starCount * 3);
  const c = new THREE.Color();
  for (let i = 0; i < starCount; i++) {
    // Upper hemisphere dome, radius ~280
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(Math.random() * 0.92); // bias toward zenith
    const r = 270 + Math.random() * 20;
    pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    pos[i * 3 + 1] = r * Math.cos(phi) + 4;
    pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    const warm = Math.random();
    // Round 37 step 2: few bright, many faint — pow 2.2 pulls most stars down
    // to a faint scatter, leaving a handful of bright ones.
    c.setHSL(warm < 0.12 ? 0.08 : 0.6, 0.25, 0.22 + 0.78 * Math.pow(Math.random(), 2.2));
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    size: 1.6, sizeAttenuation: false, vertexColors: true,
    transparent: true, opacity: 0.9, fog: false, depthWrite: false,
  });
  const stars = new THREE.Points(geo, mat);
  stars.name = 'stars';
  group.add(stars);

  // Moon — low over the land SOUTH of the village (azimuth ~8° east of due
  // south, ~21° up) so the postcard shot sees it rise above the town and the
  // finale sleigh can cross its face. Consequence: the harbour (north) faces
  // are turned from it — the shadowless harbour fill light below compensates.
  const moonDir = new THREE.Vector3(0.15, 0.38, 1).normalize();
  const moonPos = moonDir.clone().multiplyScalar(230);
  // A sphere, not a disc: shaded by limb darkening so it reads as a ball from
  // every side — including the south side the finale sleigh camera rides past.
  const moon = new THREE.Mesh(new THREE.SphereGeometry(11, 48, 32), makeMoonMaterial());
  moon.position.copy(moonPos);
  moon.name = 'moon';
  group.add(moon);

  // Glow halo — a stand-in for atmospheric scatter. main.js scales halo and
  // disc together with camera distance (constant apparent size), so the
  // sprite's smooth gradient tail keeps the same soft look at every zoom and
  // never shows an edge, even when the sleigh camera passes close by.
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeGlowTexture(), color: 0xfff2cc, transparent: true, opacity: 0.55,
    fog: false, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  glow.scale.setScalar(85);
  glow.position.copy(moonPos);
  group.add(glow);

  // Sky dome: deep night blue at the zenith easing to a lighter slate toward
  // the horizon (fix 3 — the flat scene.background read as a black void).
  // Follows the camera (main.js) so it always encloses it and its far side
  // stays inside camera.far; drawn first, no depth write, so everything else
  // paints over it.
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(500, 32, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uZenith: { value: new THREE.Color(0x070b1a) },
        uHorizon: { value: new THREE.Color(0x2b4066) },
        uMoon: { value: moonDir },      // round 37 step 2: clouds lit by the moon
        uTime: { value: 0 },
        uClouds: { value: 0 },          // off at detail 0 (quality low)
      },
      vertexShader: /* glsl */`
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform vec3 uZenith; uniform vec3 uHorizon;
        uniform vec3 uMoon; uniform float uTime; uniform float uClouds;
        varying vec3 vDir;
        ${BANK_GLSL}
        float hash21(vec2 p) { return fract(sin(127.1 * p.x + 311.7 * p.y) * 43758.5453); }
        float n(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          vec2 u = f * f * (3. - 2. * f);
          return mix(mix(hash21(i), hash21(i + vec2(1, 0)), u.x),
                     mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), u.x), u.y);
        }
        void main() {
          vec3 d = normalize(vDir);
          float t = pow(1.0 - clamp(d.y, 0.0, 1.0), 2.2);
          vec3 sky = mix(uZenith, uHorizon, t);
          // Round 37 step 2: thin high cloud, lit by the moon — a slow drift
          // over the zenith, bright only near the moon's own bearing.
          if (uClouds > .5 && d.y > 0.) {
            vec2 p = d.xz / (d.y + .16) * vec2(1.1, 2.4) + vec2(.006 * uTime, 0.);
            p += .6 * n(.7 * p);
            float c = .5 * n(p) + .27 * n(2.1 * p + 3.) + .15 * n(4.3 * p + 7.) + .08 * n(8.7 * p);
            c = smoothstep(.42, .85, c) * smoothstep(0., .12, d.y);
            float m = max(dot(d, uMoon), 0.);
            vec3 lit = vec3(.075, .10, .165) + vec3(.34, .33, .30) * pow(m, 26.) + vec3(.08, .09, .11) * pow(m, 5.);
            sky = mix(sky, lit, .8 * c);
          }
          sky = mix(sky, bankColour(d), exp(-16.0 * max(0.0, d.y))); // the haze that land and sea end in
          gl_FragColor = vec4(sky, 1.0);
        }`,
    })
  );
  dome.name = 'skyDome';
  dome.renderOrder = -10;
  group.add(dome);

  return { group, moon, glow, moonPos, moonDir, skyDome: dome };
}

// ---------- ground & water ----------

function buildGround(scene) {
  // Land: snow plane from the shoreline south, extended well past the far
  // treeline (x ±600, z to +944). The village never sees the extra snow —
  // everything beyond ~350 m is fully fogged — but the finale sleigh flight
  // cruises at y≈55-60 above z 150, and from up there the old 320 m-deep
  // plane's south/east edges showed as a hard horizon line. Wide + deep puts
  // every edge beyond the fog wall (FogExp2 0.0062 → invisible past ~500 m).
  const land = new THREE.Mesh(new THREE.PlaneGeometry(1200, 960), snowGroundMaterial());
  land.rotation.x = -Math.PI / 2;
  land.position.set(0, 0, SHORE_Z + 480);
  land.receiveShadow = true;
  land.name = 'ground';
  scene.add(land);

  return land;
}

// ---------- sea wall & shoreline ----------

function buildSeaWall(scene) {
  const random = makeRng(12); // the same stones on every visit: the walking map is made from them
  const group = new THREE.Group();
  group.name = 'seaWall';

  // Stacked granite blocks, not one slab: three courses of individually
  // coloured, slightly jittered blocks with real joints (a dark backing wall
  // shows through the gaps). The bottom course is darker/wet at the
  // waterline. Slight emissive keeps the moonless north face readable.
  // dark joint backing, recessed BEHIND the block faces so the joints read
  // as shadow lines between stones (it must never poke in front of them).
  // Blocks are centred at SHORE_Z - 0.6, depth 1.05 (+-0.04 jitter): faces
  // at -17.125 (harbour) and -16.075 (town). Centring this 0.6 panel at the
  // same z puts its faces ~26 cm behind BOTH block faces, so neither side
  // shows a slab: the harbour side originally had the panel 12 cm IN FRONT
  // of the stone (-17.25), and an off-centre fix still poked out the town side.
  const backing = new THREE.Mesh(
    new THREE.BoxGeometry(60, 2, 0.6),
    new THREE.MeshStandardMaterial({ color: 0x12161f, roughness: 1,
      emissive: 0x141a26, emissiveIntensity: 0.6 }));
  backing.position.set(0, 0.47, SHORE_Z - 0.6);
  group.add(backing);

  const blockMat = new THREE.MeshStandardMaterial({
    roughness: 0.9, emissive: 0x3d4d68, emissiveIntensity: 0.22,
  });
  blockMat.name = 'stone';
  const blockGeo = new THREE.BoxGeometry(1, 1, 1);
  const COURSE_Y = [-0.22, 0.24, 0.7, 1.14]; // the lowest course stands in the water
  const blocksPerCourse = 40;
  const wall = new THREE.InstancedMesh(blockGeo, blockMat, COURSE_Y.length * blocksPerCourse);
  {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    const col = new THREE.Color();
    let i = 0;
    for (let c = 0; c < COURSE_Y.length; c++) {
      const stagger = c % 2 ? 0.76 : 0; // running bond
      for (let b = 0; b < blocksPerCourse; b++) {
        const x = -29.6 + stagger + b * 1.52;
        p.set(x, COURSE_Y[c] + (random() - 0.5) * 0.03,
          SHORE_Z - 0.6 + (random() - 0.5) * 0.08);
        e.set(0, (random() - 0.5) * 0.05, 0);
        q.setFromEuler(e);
        s.set(1.38 + random() * 0.1, 0.42 + random() * 0.04, 1.05);
        m.compose(p, q, s);
        wall.setMatrixAt(i, m);
        // uneven granite: grey with warm/cool patches, darker at waterline
        const warm = random();
        col.setHSL(warm < 0.25 ? 0.07 : 0.58, 0.06 + random() * 0.05,
          (c <= 1 ? 0.32 : 0.5) + random() * 0.16);
        wall.setColorAt(i, col);
        i++;
      }
    }
    wall.instanceColor.needsUpdate = true;
  }
  // receiveShadow: the moon sits south of town now, so the wall's own shadow
  // falls north into the water; what the wall does receive is the land-side
  // drift's shadow across its bottom course.
  wall.receiveShadow = true;
  group.add(wall);

  // uneven snow lying on top (round 37 step 3): soft slabs, not the old
  // flattened spheres — those read as flat plates and cut through the pools
  // of light. Overlapping lengths jittered by snowNoise, merged into ONE
  // mesh on the snowCap material.
  const capGeos = [];
  for (let x = -30.2, k = 0; x < 30.2; k++) {
    const len = Math.min(30.4 - x, 2.4 + 5.2 * snowNoise(7.7 * k, 3.3));
    const g = snowSlab(len, .16, 1.1 + .12 * snowNoise(3.1 * k, 9));
    g.translate(x + len / 2, 1.3, SHORE_Z - .6);
    capGeos.push(g);
    x += len - .12 + .3 * snowNoise(5.3 * k, 1);
  }
  const cap = new THREE.Mesh(mergeGeometries(capGeos), snowCapMaterial());
  cap.receiveShadow = true;
  group.add(cap);

  // snow drift banked against the land side of the wall — a base drift only:
  // low enough (0.62 m crown) that the upper granite courses still read from
  // the town side, so the blocks are visible from BOTH faces. (The old
  // 0.85–1.1 m drift hid the whole south face and half-buried the promenade
  // bulb line at z -14.9, y 0.55.) A ploughed bank (snowShapes), axis turned
  // from z to x: lumpy crown, flat-ish foot at y 0.
  const drift = new THREE.Mesh(
    snowBank(60, 1.5, 0.62, 11),
    new THREE.MeshStandardMaterial({
      color: PALETTE.snowCap, roughness: 0.55,
      // the moon is south of town: the drift's harbour-side face is turned
      // from it, so the emissive keeps that snow reading blue, not black
      emissive: 0x2c3d60, emissiveIntensity: 0.75,
    }));
  drift.rotation.y = Math.PI / 2;
  drift.position.set(0, 0, SHORE_Z + 0.35);
  drift.receiveShadow = true;
  group.add(drift);

  // pilings on the water side
  const pilingGeo = new THREE.CylinderGeometry(0.16, 0.19, 1.9, 7);
  const pilingMat = new THREE.MeshStandardMaterial({ color: PALETTE.piling, roughness: 1 });
  const nPilings = 25;
  const pilings = new THREE.InstancedMesh(pilingGeo, pilingMat, nPilings);
  const m = new THREE.Matrix4();
  for (let i = 0; i < nPilings; i++) {
    const x = -29 + (i / (nPilings - 1)) * 58;
    m.makeTranslation(x, 0.35, SHORE_Z - 2.1);
    pilings.setMatrixAt(i, m);
  }
  pilings.castShadow = true;
  group.add(pilings);

  // shoreline rocks: boulders half-submerged at the waterline — kept low
  // so clusters don't read as slabs on the water. Round 35: the seeded
  // boulder shape replaces the flat-shaded dodecahedron; the lighter grey
  // reads as granite at a distance instead of charcoal.
  const rockGeo = boulderGeometry(3);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x4a515b, roughness: 1 });
  rockMat.name = 'stone';
  const nRocks = 16;
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, nRocks);
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  for (let i = 0; i < nRocks; i++) {
    const x = -34 + random() * 68;
    p.set(x, -0.25 + random() * 0.2, SHORE_Z - 2.8 - random() * 2.6);
    e.set(random() * 0.6, random() * Math.PI, random() * 0.6);
    q.setFromEuler(e);
    const sc = 0.4 + random() * 0.7;
    s.set(sc * (0.8 + random() * 0.6), sc * 0.6, sc);
    m.compose(p, q, s);
    rocks.setMatrixAt(i, m);
  }
  rocks.castShadow = rocks.receiveShadow = true;
  group.add(rocks);

  // Riprap headlands + a natural boulder shoreline: the wall no longer stops
  // in mid-air — it dies into rock piles at both ends, and the ruler-straight
  // waterline breaks into scattered stones thinning out to the horizon.
  const shoreRockMat = new THREE.MeshStandardMaterial({
    roughness: 1,
    emissive: 0x161c28, emissiveIntensity: 0.35, // moonless north faces
  });
  shoreRockMat.name = 'stone';
  const nShore = 190;
  const shoreRocks = new THREE.InstancedMesh(rockGeo, shoreRockMat, nShore);
  const rCol = new THREE.Color();
  let ri = 0;
  function placeRock(x, z, sc) {
    if (ri >= nShore) return;
    // keep the keeper's cottage readable from the postcard: stones inside the
    // point's view corridor (x 28..37, z −24..−16) stay knee-high at the
    // waterline instead of piling up in front of its door and windows
    if (x > 28 && x < 37 && z > -24 && z < -16) {
      sc = Math.min(sc, 0.65);
    }
    p.set(x, -0.1 + random() * 0.2 + sc * 0.22, z);
    e.set(random() * 0.6, random() * Math.PI, random() * 0.6);
    q.setFromEuler(e);
    s.set(sc * (0.8 + random() * 0.5), sc * (0.5 + random() * 0.4),
      sc * (0.8 + random() * 0.5));
    m.compose(p, q, s);
    shoreRocks.setMatrixAt(ri, m);
    // uneven granite: cool greys with the occasional warm patch
    const l = 0.2 + random() * 0.13;
    if (random() < 0.2) rCol.setHSL(0.08, 0.05, l);
    else rCol.setHSL(0.58, 0.06, l);
    shoreRocks.setColorAt(ri, rCol);
    ri++;
  }
  // headlands: dense piles at the wall ends, tallest right where the wall stops
  for (let i = 0; i < 56; i++) {
    const side = i % 2 ? 1 : -1;
    const t = Math.pow(random(), 1.3);
    const x = side * (29 + t * 27);
    const z = SHORE_Z - 0.5 - random() * 5.5;
    placeRock(x, z, 0.7 + (1 - t) * 1.5 + random() * 0.7);
  }
  // natural shoreline scatter beyond the headlands, thinning into the dark
  for (let i = 0; i < 120; i++) {
    const side = random() < 0.5 ? -1 : 1;
    const x = side * (50 + random() * 115);
    const z = SHORE_Z - 0.5 - random() * 7;
    placeRock(x, z, 0.35 + random() * 0.85);
  }
  // a few stones right at the old straight edge near the wall ends, so the
  // seam between snow bank and water is never a ruler line
  for (let i = 0; i < 14; i++) {
    const side = i % 2 ? 1 : -1;
    placeRock(side * (30 + random() * 8), SHORE_Z - 0.2 - random() * 1.2,
      0.5 + random() * 0.6);
  }
  shoreRocks.instanceColor.needsUpdate = true;
  shoreRocks.castShadow = shoreRocks.receiveShadow = true;
  group.add(shoreRocks);

  scene.add(group);
  return { group, wall, cap, pilings, rocks, shoreRocks };
}

// ---------- assembly ----------

export function buildEnvironment(scene) {
  const sky = buildSky();
  scene.add(sky.group);
  const land = buildGround(scene);
  // The harbour is a mirror (round 32): a Reflector replaces the old painted
  // water and the moon glitter — the town's light now drags real paths across
  // the sea. Snow and the beam sit on layer 1 so the reflection skips them.
  const water = buildHarborMirror(scene);
  const seaWall = buildSeaWall(scene);
  const hills = buildHills(scene);
  const forest = buildForest(scene, hills.heightAt);

  // ---- night lighting ----
  // Cold ambient from the sky (fix 3: lifted ~1.3× so the harbour faces,
  // siding and treeline read — still night, and the house's emissive
  // Christmas strings + bloom stay far above everything)
  const hemi = new THREE.HemisphereLight(0x33477a, 0x1a2338, 0.72);
  scene.add(hemi);

  // Moonlight: cool directional, the only shadow caster. The moon is south of
  // town (buildSky), so it rakes the SOUTH faces and throws building shadows
  // north across the esplanade and the water.
  const moonLight = new THREE.DirectionalLight(0xa9bce6, 0.85);
  moonLight.shadow.radius = 2.5; // soft edges
  moonLight.position.copy(sky.moonDir).multiplyScalar(120);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(2048, 2048); // 92 m frustum → 4.5 cm texels:
  // the eave/gable shadow edge on the hero house wall once came out
  // sawtoothed at 1024 over 80 m; this rig is finer on both axes.
  moonLight.shadow.camera.left = -46;
  moonLight.shadow.camera.right = 46;
  moonLight.shadow.camera.top = 46;
  moonLight.shadow.camera.bottom = -46;
  moonLight.shadow.camera.near = 80;   // ortho shadow depth is linear over
  moonLight.shadow.camera.far = 175;   // near..far: casters (town buildings,
  // seawall, headland rocks) span ~95..160 m from the light position,
  // quantised into 4.6 cm depth steps at 2048 — no depth staircasing.
  moonLight.shadow.bias = -0.001;
  moonLight.shadow.normalBias = 0.1; // mild; the sawtooth fix was the depth
  // range above, not this
  scene.add(moonLight);

  // Harbour fill: the moon is behind the village, so the north (harbour)
  // faces the postcard shows are turned from it. A shadowless directional
  // from the harbour side keeps those faces readable — brightened in fix 3
  // until siding/porch/door read in the postcard AND hero shots. NOT a
  // PointLight: the scene holds exactly 5 (show.test.js).
  const harbourFill = new THREE.DirectionalLight(0x6c80ab, 0.62);
  harbourFill.position.set(-20, 40, -100);
  scene.add(harbourFill);

  // Faint fill so silhouettes aren't pure black
  const fill = new THREE.AmbientLight(0x2c3c68, 0.8);
  scene.add(fill);

  // Fog colour tracks the sky dome's horizon so distant water/land melt into
  // the brightened horizon instead of cutting a dark band against it.
  scene.fog = new THREE.FogExp2(0x182642, 0.0058);

  // Per-frame water animation hook (main.js calls this): the mirror's ripples.
  function update(t) {
    water.material.uniforms.uTime.value = t;
    sky.skyDome.material.uniforms.uTime.value = t; // round 37 step 2: clouds drift
  }

  // The balance of the night. With the baked sky (light/nightSky.js) the flat
  // fills step back and the moon leads; at quality low the old balance stays.
  const nightLights = [hemi, moonLight, harbourFill, fill];
  const PLAIN = [0.72, 0.85, 0.62, 0.8], BAKED = [0.32, 1.95, 0.26, 0.16];
  let nightBase = PLAIN, dimmed = 0, skyMap = null, eyes = 1;
  function dim(d) { // round 33: the town dims for the performance, to 68%
    dimmed = d;
    for (let i = 0; i < nightLights.length; i++) nightLights[i].intensity = nightBase[i] * (1 - 0.32 * d) * (i === 0 || i === 3 ? eyes : 1);
  }
  // on foot the eye gets used to the dark: more light in the shadows only
  function setEyes(k) { eyes = k; dim(dimmed); }

  // Round 35: quality.js drives the two GPU-costly knobs live. The shadow
  // map is disposed and nulled ONLY when the size changed (three recreates
  // it at the new size on the next shadow render); the mirror target just
  // resizes.
  let shadowSize = 2048;
  function setQuality(q, renderer) {
    if (q.detail > 0 && !skyMap) skyMap = bakeNightSky(renderer, sky.moonDir);
    scene.environment = q.detail > 0 ? skyMap : null;
    nightBase = q.detail > 0 ? BAKED : PLAIN;
    dim(dimmed);
    if (q.shadow !== shadowSize) {
      shadowSize = q.shadow;
      if (moonLight.shadow.map) {
        moonLight.shadow.map.dispose();
        moonLight.shadow.map = null;
      }
      moonLight.shadow.mapSize.set(shadowSize, shadowSize);
    }
    const eye = moonLight.shadow.camera;
    eye.left = eye.bottom = -q.shadowSpan; eye.right = eye.top = q.shadowSpan;
    eye.updateProjectionMatrix();
    water.getRenderTarget().setSize(q.mirror[0], q.mirror[1]);
    sky.skyDome.material.uniforms.uClouds.value = q.detail > 0 ? 1 : 0; // round 37 step 2
  }

  return {
    ground: land,
    water,
    update,
    dim,
    setEyes,
    setQuality,
    forest,
    ...sky,
    seaWall,
    // raycast targets: structures that can hide a burst (tests) — buildings
    // get appended here by later layers
    occluders: [seaWall.group],
    // meshes you can click to set off fireworks
    clickables: [seaWall.group, water, land],
  };
}