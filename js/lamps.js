// Virtual lamplight for the hero house. The scene holds exactly 5 PointLights
// (show.test.js) and they sit far from the house, so the house computes the
// light from its own windows, bulb strings and porch lamp IN ITS MATERIALS:
// heroLampRig.apply(material) injects a short chunk into any
// MeshStandardMaterial that adds
//     Σ  lampColor × albedo × falloff(distance, normal)
// into reflectedLight.directDiffuse. The light is MULTIPLIED by the surface's
// paint colour — a red wall under the warm lamp reads red, a blue wall blue —
// which is what the old additive orange wash planes could never do (they
// stacked orange on top of the paint instead of lighting it).
//
// No scene lights are involved: the rig is pure shader maths on materials the
// house already draws, so the PointLight count and the light-type budget are
// untouched. updateHeroLamps(hg, t) refills the colour uniforms from
// lightShow.heroGlow each frame, so the house's light follows the music.
import * as THREE from 'three';

// [position, radius, warm colour, base intensity, music tint, breathe phase]
// Positions are world-space; the north face is at z = −4.2, porch front −6.
const LAMPS = [
  // the four lit north windows (the fifth stays dark on purpose)
  { p: [22.9, 4.05, -4.55], r: 4.6, c: [1.00, 0.74, 0.45], i: 2.40, tint: 0.45, ph: 0.0 },
  { p: [25.0, 4.05, -4.55], r: 4.6, c: [1.00, 0.74, 0.45], i: 2.60, tint: 0.45, ph: 2.1 },
  { p: [27.1, 4.05, -4.55], r: 4.6, c: [1.00, 0.74, 0.45], i: 2.40, tint: 0.45, ph: 4.2 },
  { p: [23.4, 1.55, -4.55], r: 4.2, c: [1.00, 0.74, 0.45], i: 2.40, tint: 0.45, ph: 1.3 },
  // porch lamp: kept modest — its white ceiling sits half a metre above it
  // and would blow out at window-lamp strength
  { p: [25.72, 1.95, -4.70], r: 2.8, c: [1.00, 0.80, 0.55], i: 1.00, tint: 0.30, ph: 3.3 },
  // the eave string lights, west and east halves
  { p: [23.0, 5.15, -4.50], r: 3.8, c: [1.00, 0.78, 0.50], i: 1.60, tint: 0.70, ph: 5.1 },
  { p: [27.0, 5.15, -4.50], r: 3.8, c: [1.00, 0.78, 0.50], i: 1.60, tint: 0.70, ph: 0.7 },
];
const MAX = 8;

// A rig is one independent 8-slot lamp set: its own uniform objects, its own
// lamp table, its own per-frame refill. The hero keeps the original global
// rig; each town house gets one from createRig(), so a house's materials only
// ever compute THAT house's lamps (bounded by uLampCount), never every lamp
// in town. No PointLights are involved in any rig.
function makeRig(lamps) {
  const uniforms = {
    uLampPos: { value: lamps.map((l) => new THREE.Vector3(...l.p)) },
    uLampCol: { value: lamps.map(() => new THREE.Vector3()) },
    uLampRad: { value: lamps.map((l) => l.r) },
    uLampCount: { value: lamps.length },
  };
  // pad to MAX so the fixed-size GLSL arrays always match
  while (uniforms.uLampPos.value.length < MAX) {
    uniforms.uLampPos.value.push(new THREE.Vector3());
    uniforms.uLampCol.value.push(new THREE.Vector3());
    uniforms.uLampRad.value.push(0);
  }

  function apply(material, gain = 1.0) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uLampPos = uniforms.uLampPos;
      shader.uniforms.uLampCol = uniforms.uLampCol;
      shader.uniforms.uLampRad = uniforms.uLampRad;
      shader.uniforms.uLampCount = uniforms.uLampCount;
      shader.uniforms.uLampGain = { value: gain };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${VERT_COMMON}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT_BODY}`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${FRAG_COMMON}`)
        .replace('#include <lights_fragment_end>',
          `#include <lights_fragment_end>\n${FRAG_BODY}`);
    };
  }

  // Refill the colour uniforms from the house's averaged string glow + music
  // energy: warm room light tinted toward whatever colour the show is painting
  // the house with, brightened by music energy, each lamp breathing on its own
  // slow phase so the house never pulses as one flat block. `over` (optional)
  // maps a lamp index to a different glow — the waterfront rig uses it so the
  // KATHLEEN ROSE deck lamp follows its OWN boat's zone (round 27 step 2).
  function update(hg, t, over) {
    for (let i = 0; i < lamps.length; i++) {
      const L = lamps[i];
      const g = (over && over[i]) || hg;
      const e = 0.55 + 0.65 * Math.min(1.4, g.energy);
      const breathe = 0.86 + 0.14 * Math.sin(t * 1.3 + L.ph);
      // round 31: the glow's gain scales the rig's strength (default 1 — the
      // glowNear and boat glows carry none); melodyShow sets it from the
      // melody level every frame, so the walls breathe with the tune
      const gain = g.gain == null ? 1 : g.gain;
      const k = L.i * breathe * e * gain;
      // round 32: a glow can carry its own tint amount — melodyShow gives the
      // houses' glows 0.8, so the walls take the house's own colour
      const tint = g.tint ?? L.tint;
      const c = uniforms.uLampCol.value[i];
      c.set(
        (L.c[0] + (g.r - L.c[0]) * tint) * k,
        (L.c[1] + (g.g - L.c[1]) * tint) * k,
        (L.c[2] + (g.b - L.c[2]) * tint) * k);
    }
  }

  return { uniforms, apply, update, lamps };
}

const VERT_COMMON = /* glsl */`
  varying vec3 vLampWPos;
`;
const VERT_BODY = /* glsl */`
  vLampWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
`;
const FRAG_COMMON = /* glsl */`
  varying vec3 vLampWPos;
  uniform vec3 uLampPos[${MAX}];
  uniform vec3 uLampCol[${MAX}];
  uniform float uLampRad[${MAX}];
  uniform int uLampCount;
  uniform float uLampGain;
`;
const FRAG_BODY = /* glsl */`
  // virtual lamplight: windows, eave strings and the porch lamp light the
  // surface themselves — colour × albedo × falloff, wrapped normal so angled
  // boards still catch some, zero beyond each lamp's radius. The direction is
  // rotated into VIEW space: at lights_fragment_end the shading normal is
  // view-space (normalMatrix includes the camera), and dotting it against a
  // WORLD-space direction made the wall's brightness swing with the camera.
  vec3 heroLamp = vec3(0.0);
  for (int li = 0; li < ${MAX}; li++) {
    if (li >= uLampCount) break;
    vec3 dL = (viewMatrix * vec4(uLampPos[li] - vLampWPos, 0.0)).xyz;
    float dl = length(dL);
    // inverse square, brought to zero at the lamp's radius
    float edge = clamp(1.0 - pow(dl / uLampRad[li], 4.0), 0.0, 1.0);
    float att = 1.5 * edge * edge / (dl * dl + 0.8);
    float ndl = clamp((dot(normal, dL / max(dl, 1e-4)) + 0.35) / 1.35, 0.0, 1.0);
    heroLamp += uLampCol[li] * att * ndl;
  }
  reflectedLight.directDiffuse += diffuseColor.rgb * heroLamp * uLampGain;
`;

// `gain` scales the rig for materials that would otherwise clip: snow has a
// near-white albedo and sits under three overlapping window lamps, so at
// gain 1 the porch roof snow read as a flat 250+ slab. Painted surfaces keep
// gain 1; the rig stays camera-independent either way.

// Refill the colour uniforms from the hero strings' averaged glow + energy:
// warm room light tinted toward whatever colour the show is painting the
// house with, brightened by music energy, each lamp breathing on its own
// slow phase so the house never pulses as one flat block.
export function updateHeroLamps(hg, t) {
  heroRig.update(hg, t);
}

const heroRig = makeRig(LAMPS);
const uniforms = heroRig.uniforms;

export const heroLampRig = {
  apply: heroRig.apply,
  updateHeroLamps,
  uniforms,
  createRig: makeRig,
};