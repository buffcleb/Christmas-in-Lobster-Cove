// lighthouse/beam.js — the revolving beam (round 12 job 2 step 4, round 28
// step 4). One open additive cone from the lantern lens, faded along its length
// and at its silhouette edges. At rest it turns on the clock alone — one calm
// revolution per BEAM_PERIOD, warm white. During a scored song the show may
// turn it with the music (setRate/tint) and announce new song parts (announce:
// the lens blazes to 3×, falling back over 1.2 s): the angle then integrates from
// wherever the clock left it, so a speed change moves SPEED over 1 s and never
// the angle. No PointLight anywhere: the only brightening is the lens itself,
// gently, as the beam sweeps past the camera.
import * as THREE from 'three';
import { WIND_GLSL } from '../air/wind.js';
import { LH, LANTERN, BEAM_PERIOD, BEAM_PHASE0 } from './defs.js';

const BEAM_LEN = 46;        // how far the cone reaches
const BEAM_R = 6.5;         // cone radius at the far end
const BEAM_COLOR = 0xfff0d8; // soft warm white
const BEAM_MAX_A = 0.16;    // light scattered by the cold air — never blows out sky or town
const WATER_GAIN = 9;     // how strongly the harbour mirrors it
const BOOST_MAX = 1.5;      // extra lens emissive at dead-center alignment

const VERT = /* glsl */ `
  varying float vV;
  varying vec3 vN;
  varying vec3 vW;
  void main() {
    vV = uv.y; // 0 at the far end, 1 at the lens
    vN = normalize(mat3(modelMatrix) * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vW = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uMax, uTime, uDust;
  uniform vec3 uLens, uAxis; // the lamp, and where the beam points
  ${WIND_GLSL}
  float hash31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float air(vec3 p) { // smooth lumps, 0..1
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    vec2 e = vec2(0.0, 1.0);
    return mix(mix(mix(hash31(i), hash31(i + e.yxx), f.x), mix(hash31(i + e.xyx), hash31(i + e.yyx), f.x), f.y),
               mix(mix(hash31(i + e.xxy), hash31(i + e.yxy), f.x), mix(hash31(i + e.xyy), hash31(i + e.yyy), f.x), f.y), f.z);
  }
  varying float vV;
  varying vec3 vN;
  varying vec3 vW;
  void main() {
    vec3 V = normalize(cameraPosition - vW);
    // silhouette edges graze the eye and fade; the core faces it and stays
    float face = pow(abs(dot(normalize(vN), V)), 1.5);
    // fade out along the length before the far end is reached
    // and the light thins out as the cone opens: bright at the lens
    float along = smoothstep(0.0, 0.45, vV) * (0.35 + 0.65 * vV * vV * vV * vV);
    float a = uMax * along * face;
    if (uDust > 0.5) { // veils of fine snow carried through the light by the wind
      // read once, in the middle of the light: where the line of sight passes
      // the beam's axis. On the cone's skin the near and the far wall slid
      // past each other as the lamp turned, and the beam seemed to spin.
      vec3 w = vW - uLens; float b = dot(V, uAxis), s = dot(w, uAxis);
      float q = clamp((b * s - dot(w, V)) / max(0.08, 1.0 - b * b), -14.0, 14.0);
      vec3 p = vW + V * q; p.xz -= drift(uTime); p.y += 0.9 * uTime;
      a *= 0.86 + 0.28 * air(0.14 * p);
    }
    if (a < 0.002) discard;
    gl_FragColor = vec4(uColor, a);
  }
`;

export function addBeam(group, mats) {
  // apex at the origin, cone reaching out along −x; the mesh then turns about
  // the lantern's vertical axis. Built once, never recoloured afterwards.
  const geo = new THREE.ConeGeometry(BEAM_R, BEAM_LEN, 48, 1, true);
  geo.translate(0, -BEAM_LEN / 2, 0);
  geo.rotateZ(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(BEAM_COLOR) },
      uMax: { value: BEAM_MAX_A }, uTime: { value: 0 }, uDust: { value: 0 },
      uLens: { value: new THREE.Vector3(LH.x, LANTERN.lensY, LH.z) }, uAxis: { value: new THREE.Vector3(-1, 0, 0) },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'lhBeam';
  mesh.position.set(LH.x, LANTERN.lensY, LH.z);
  mesh.frustumCulled = false; // one cheap draw call; never let it pop out
  group.add(mesh);

  const lensBase = mats.lens.emissiveIntensity; // captured, never re-guessed
  const dir = new THREE.Vector3();
  const toCam = new THREE.Vector3();
  const scratch = new THREE.Color();

  // Round 28: the show can turn the beam with the music. The angle stops being
  // a pure function of the clock and integrates from wherever the clock left
  // it; setRate only changes SPEED, eased linearly over 1 s, so nothing jumps.
  // tint() mixes the beam colour toward a melody colour (null: back home, the
  // round-12 warm white at the round-12 clock rate).
  const HOME_RATE = (Math.PI * 2) / BEAM_PERIOD;
  let omega = HOME_RATE;
  let rampFrom = omega, rampTo = omega, rampAt = -99, pendingRate = null;
  let angle = null, lastT = null;
  // Round 28 step 5: the song-part announcement — the lens rises to 3× its
  // strength the moment the part starts and falls back linearly over 1.2 s.
  const ANNOUNCE_MULT = 3, ANNOUNCE_FALL = 1.2;
  let annAt = -99, annK = 1;
  // Round 29: the show drives lens and beam with the music. setLens sets the
  // lens's steady strength (gain * lensBase + hit); the announcement envelope
  // still multiplies on top. setLoud sets the beam-opacity target, smoothed
  // over 0.3 s inside update; null (home / no scored song) restores the
  // constant faint wash and the plain lens, exactly as before round 29.
  let lensGain = 1, lensHit = 0;
  let loudT = null, loudS = 0;

  let water = null; // the harbour mirror's uniforms
  function setRate(w) { pendingRate = w; }
  function setLens(gain, hit) { lensGain = gain; lensHit = hit; }
  function setLoud(v) { loudT = v; }
  function announce() { annAt = lastT === null ? 0 : lastT; }
  function tint(melody, amount) {
    const c = mat.uniforms.uColor.value;
    c.set(BEAM_COLOR);
    if (melody) c.lerp(scratch.setRGB(melody[0], melody[1], melody[2]), amount);
  }
  function home() { setRate(HOME_RATE); tint(null); lensGain = 1; lensHit = 0; loudT = null; }

  // one place sets the angle: the integrator (update) or the shot harness (pose)
  function pose(a, camera) {
    mesh.rotation.y = a;
    mat.uniforms.uAxis.value.set(-Math.cos(a), 0, Math.sin(a));
    if (water) { // the harbour mirrors the beam (harborMirror.js)
      water.uLens.value.set(LH.x, LANTERN.lensY, LH.z);
      water.uBeamDir.value.set(-Math.cos(a), 0, Math.sin(a));
      water.uBeamCol.value.copy(mat.uniforms.uColor.value).multiplyScalar(mat.uniforms.uMax.value * WATER_GAIN);
    }
    let boost = 0;
    if (camera) {
      dir.set(-Math.cos(a), 0, Math.sin(a)); // where the beam points (horizontal)
      toCam.set(camera.position.x - LH.x, 0, camera.position.z - LH.z).normalize();
      boost = BOOST_MAX * Math.pow(Math.max(0, dir.dot(toCam)), 6);
    }
    mats.lens.emissiveIntensity = (lensBase * lensGain + lensHit) * annK + boost;
  }

  return {
    mesh,
    pose,
    setQuality(q) { mat.uniforms.uDust.value = q.detail > 0 ? 1 : 0; },
    shineOn(uniforms) { water = uniforms; },
    setRate,
    setLens,
    setLoud,
    tint,
    home,
    announce,
    update(t, camera) {
      if (angle === null) angle = BEAM_PHASE0 + omega * t; // take over from the clock
      mat.uniforms.uTime.value = t;
      const dt = lastT === null ? 0 : Math.max(0, t - lastT);
      lastT = t;
      if (pendingRate !== null) {
        rampFrom = omega; rampTo = pendingRate; rampAt = t; pendingRate = null;
      }
      omega = rampFrom + (rampTo - rampFrom) * Math.min(1, t - rampAt);
      angle += omega * dt;
      // the lens envelope: 3× at the announcement, linear back to 1× over 1.2 s
      const u = (t - annAt) / ANNOUNCE_FALL;
      annK = u < 1 ? ANNOUNCE_MULT - (ANNOUNCE_MULT - 1) * u : 1;
      // beam opacity: BEAM_MAX_A * (0.6 + 0.8 * loudness), the loudness a
      // 0.3 s follower; with no scored song the constant faint wash stands
      if (loudT === null) {
        mat.uniforms.uMax.value = BEAM_MAX_A;
      } else {
        loudS += (loudT - loudS) * (1 - Math.exp(-dt / 0.3));
        mat.uniforms.uMax.value = BEAM_MAX_A * (0.6 + 0.8 * loudS);
      }
      pose(angle, camera);
    },
  };
}
