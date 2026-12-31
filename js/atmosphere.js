// Round 37 step 1: ALL smoke in ONE instanced mesh, moved only by its
// shader. chimneyTops: the builders push [x, y, z] (the cap top of each
// chimney); buildAtmosphere turns them into 26 rising puffs each, bent by the
// wind the snow also feels, plus mist over four parts of the harbour (BANKS). Everything is off at quality low
// (detail 0) — the test browser draws on the processor.
import * as THREE from 'three';
import { WIND_GLSL } from './air/wind.js';

export const chimneyTops = [];

const PUFFS = 26;
// where the sea smokes: x, z, half length, half width, patches
const BANKS = [[24, -31, 17, 6, 11], [-33, -38, 14, 7, 9], [4, -52, 22, 6, 12], [-3, -23, 9, 2.5, 5]];
const MIST = BANKS.reduce((n, b) => n + b[4], 0);
const fract = (v) => v - Math.floor(v);

const VERT = /* glsl */`
attribute vec4 aP; // xyz anchor (chimney top / mist patch), w phase
attribute vec4 aK; // x kind (0 smoke, 1 mist), y seed fraction, z size (smoke: how hot the fire is), w middle of the bank
uniform float uTime;
varying vec2 vUv;
varying float vAlpha, vAge, vKind, vSeed;
${WIND_GLSL}
void main() {
  vUv = uv;
  float kind = aK.x;
  float seed = 40. * aK.y;
  vSeed = seed;
  vKind = kind;
  vec3 c = aP.xyz;
  vec2 sz;
  float age = 0.;
  float turn = 0.;
  if (kind < .5) {
    age = fract(.055 * uTime + aP.w);
    // the wind as it blew while this puff was in the air bends it over
    float blow = gust(uTime - 7. * age, c.xz);
    c.y += .15 + (3.4 + 2.2 * aK.z) * pow(age, .72) / (.6 + .4 * blow);
    c.xz += WIND * 5.4 * blow * pow(age, 1.6);
    c += .42 * age * eddy(c, uTime);
    sz = vec2(.30 + (1.7 + .8 * aK.z) * age);
    vAlpha = smoothstep(0., .05, age) * pow(1. - age, 1.7) * (.18 + .24 * aK.z);
    turn = seed + 1.5 * age;
  } else {
    // a patch drifts through its bank, fading in at one end and out at the other
    float s = 2. * fract(aP.w + .16 * drift(uTime).x / aK.z) - 1.;
    c.x = aK.w + s * aK.z;
    sz = vec2(7. + 7. * aK.y, 1. + 1.5 * aK.y);
    c.y += .3 * sz.y;
    vAlpha = (1. - s * s) * (.13 + .05 * sin(.3 * uTime + seed));
  }
  vAge = age;
  vec2 p = position.xy;
  float ca = cos(turn), sa = sin(turn); // mist: turn stays 0, no turn
  p = mat2(ca, sa, -sa, ca) * p;
  vec4 mv = viewMatrix * vec4(c, 1.);
  mv.xy += p * sz;
  vAlpha *= smoothstep(2., 9., -mv.z);
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = /* glsl */`
varying vec2 vUv;
varying float vAlpha, vAge, vKind, vSeed;
uniform float uTime;
float hash21(vec2 p) { return fract(sin(127.1 * p.x + 311.7 * p.y) * 43758.5453); }
float n2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), u.x),
             mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), u.x), u.y);
}
void main() {
  vec2 q = 2. * vUv - 1.;
  float r = 1. - smoothstep(.1, 1., length(q));
  vec2 s = vKind < .5 ? 1.6 * q : q * vec2(4., 1.2) + vec2(-.05 * uTime, 0.);
  float d = .65 * n2(s + vSeed) + .35 * n2(2.3 * s + 1.7 * vSeed);
  float alpha = vAlpha * r * smoothstep(.18, .8, d + .35 * r);
  vec3 col = vKind < .5
    ? mix(vec3(.30, .27, .27), vec3(.26, .32, .44), smoothstep(0., .25, vAge)) * (.75 + .5 * vUv.y)
    : vec3(.20, .27, .40);
  gl_FragColor = vec4(col, alpha);
}`;

export function buildAtmosphere(scene) {
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(
    [-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const n = chimneyTops.length * PUFFS + MIST;
  const aP = new Float32Array(n * 4);
  const aK = new Float32Array(n * 4);
  let k = 0;
  chimneyTops.forEach((top, c) => {
    for (let i = 0; i < PUFFS; i++, k++) {
      aP.set([top[0], top[1], top[2], i / PUFFS + .37 * c], k * 4);
      aK.set([0, fract(.618 * i + .13 * c), fract(.15 + .618 * c), 0], k * 4);
    }
  });
  for (const [x, z, long, wide, count] of BANKS) for (let i = 0; i < count; i++, k++) {
    aP.set([x, -.4, z + wide * (2 * fract(.755 * i + .3) - 1), fract(.618 * i)], k * 4);
    aK.set([1, fract(.618 * i + .2), long, x], k * 4);
  }
  geo.setAttribute('aP', new THREE.InstancedBufferAttribute(aP, 4));
  geo.setAttribute('aK', new THREE.InstancedBufferAttribute(aK, 4));
  geo.instanceCount = n;
  const uniforms = { uTime: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'atmosphere';
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  mesh.layers.set(1); // the harbour mirror does not draw layer 1
  scene.add(mesh);
  return {
    mesh,
    update: (t) => { uniforms.uTime.value = t; },
    setQuality: (q) => { mesh.visible = q.detail > 0; },
  };
}

