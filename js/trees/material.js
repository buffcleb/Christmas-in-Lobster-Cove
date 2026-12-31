// material.js — one unlit material for every tree. Each copy of a tree has
// aTree = (seed, snow load, thinness, colour; below 0 = in a house's shade): the shader turns, stretches,
// bends and drops whole branches by it, so no two copies look the same.
import * as THREE from 'three';
import { field, FIELD_GLSL } from '../light/field.js';
import { treeAtlas } from './atlas.js';

const VERT_HEAD = /* glsl */`
attribute vec4 aBranch, aTree;
attribute vec2 aTone;
varying vec4 vTree;
varying vec3 vTN, vTP;
varying vec4 vPart; // uv, kind, brightness (wood: height)
varying float vShade;
float tHash(float a, float b) { return fract(sin(a * 127.1 + b * 311.7) * 43758.5453); }
`;
const VERT = /* glsl */`
vec3 tN = normal;
if (aBranch.x >= 0.0) {
  float r1 = tHash(aBranch.x, aTree.x), r2 = tHash(aBranch.x + 3.0, aTree.x), r3 = tHash(aBranch.x + 7.0, aTree.x);
  // some branches are missing, some are bare wood
  float lost = step(r1, 0.6 * aTree.z);
  if (aBranch.w > 0.5 && aBranch.w < 3.5) lost = max(lost, step(r1, aTree.z));
  if (aBranch.w > 2.5 && aBranch.w < 3.5) lost = max(lost, step(1.25 * aTree.y, r2));
  float turn = (r3 - 0.5) * 0.8, c = cos(turn), s = sin(turn);
  transformed.xz = mat2(c, s, -s, c) * transformed.xz;
  tN.xz = mat2(c, s, -s, c) * tN.xz;
  float len = (0.72 + 0.5 * r2) * (1.0 - lost);
  transformed.xz *= len;
  transformed.y = aBranch.y + (transformed.y - aBranch.y) * len;
  // the branch bends under its snow, most at the tip
  transformed.y -= (0.03 + 0.07 * r1) * aTree.y * aBranch.z * aBranch.z * len;
}
vTree = aTree;
vPart = vec4(uv, aBranch.w, aTone.x);
if (aBranch.w < 0.5 || abs(aBranch.w - 4.0) < 0.5) vPart.w = position.y; // wood: height, for the snow at its foot
vShade = aTone.y;
vTN = tN;
#ifdef USE_INSTANCING
vTN = mat3(instanceMatrix) * tN;
#endif
`;
const FRAG_HEAD = /* glsl */`
uniform sampler2D uAtlas;
varying vec4 vTree;
varying vec3 vTN, vTP;
varying vec4 vPart;
varying float vShade;
float tCov = 1.0;
float hash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noise3(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
`;
const FRAG = /* glsl */`
{
  vec3 n = normalize(vTN);
  float kind = floor(vPart.z + 0.5), n1 = noise3(2.3 * vTP), n2 = noise3(8.0 * vTP);
  // light: a dim sky from above, the moon low in the south
  float sky = 0.5 + 0.5 * n.y, moon = max(0.0, dot(n, vec3(0.14, 0.35, 0.926)));
  vec3 lit = vec3(0.30, 0.36, 0.52) * (0.45 + 0.75 * sky) + vec3(0.55, 0.62, 0.74) * moon;
  float white = 0.0, tone = vPart.w * (0.82 + 0.36 * vShade);
  if (vTree.w < 0.0) lit *= 0.42;
  lit += 2.2 * fieldLight(vTP, vec3(0.0, 0.6, 0.0)); // windows and lamps close by
  vec3 col = vec3(0.078, 0.066, 0.058);
  if (kind == 1.0 || kind == 2.0) {
    vec4 tx = texture2D(uAtlas, vPart.xy);
    vec2 px = fwidth(vPart.xy) * vec2(512.0, 768.0);
    float mip = max(0.0, log2(max(px.x, px.y)));
    float a = tx.a * (1.0 + (kind == 1.0 ? 0.32 : 0.12) * mip); // far away the needles would thin out
    float top = gl_FrontFacing ? 1.0 : 0.0;
    float rest = tx.g * (1.0 + 0.03 * mip) + 0.7 * (n1 - 0.5) + 0.55 * (n2 - 0.5) + 0.5 * (vTree.y - 0.75);
    if (kind == 1.0) {
      white = top * smoothstep(0.62, 0.84, rest);
      a = max(a, white * smoothstep(0.2, 0.4, tx.g));
      vec3 green = mix(vec3(0.030, 0.062, 0.040), vec3(0.052, 0.068, 0.030), max(0.0, vTree.w));
      col = mix(green * (0.35 + 1.5 * tx.r), vec3(0.07, 0.05, 0.035), 0.7 * tx.b);
      col *= mix(0.55, 1.0, top);
    } else {
      white = 0.75 * smoothstep(0.5, 0.8, rest) * step(0.2, n.y);
      col *= 0.5 + 0.4 * tx.r;
    }
    tCov = clamp((a - 0.45) / max(fwidth(a), 0.12) + 0.5, 0.0, 1.0);
    if (tCov < 0.35) discard;
  } else if (kind == 3.0) {
    white = 1.0;
  } else if (kind == 5.0) {
    col = vec3(0.20, 0.155, 0.085);
  } else if (kind == 6.0) {
    col = vec3(0.42, 0.03, 0.025);
  } else {
    // bark: ridges up the trunk; birch is pale with dark bands
    float ridge = noise3(vec3(vPart.x * 26.0, vPart.y * 3.2, vTree.x * 9.0));
    float plate = noise3(vec3(vPart.x * 60.0, vPart.y * 9.0, 4.0));
    ridge = smoothstep(0.15, 0.85, ridge);
    tone = 0.7 + 0.3 * vShade;
    if (kind == 4.0) col = mix(vec3(0.42, 0.40, 0.37), vec3(0.06, 0.05, 0.05), smoothstep(0.70, 0.78, noise3(vec3(vPart.x * 2.4, vPart.y * 21.0, vTree.x * 5.0))));
    else col *= 0.35 + 1.1 * ridge + 0.6 * plate;
    // snow on the upper side of limbs, and blown against the north-west side
    white = smoothstep(0.35, 0.6, n.y + 0.5 * (n1 - 0.5) + 0.25 * (vTree.y - 0.5));
    white = max(white, 0.8 * smoothstep(0.72, 0.9, dot(n, vec3(-0.8, 0.0, 0.6)) + 0.55 * (ridge - 0.5) + 0.2 * (vTree.y - 0.5)));
    white = max(white, 1.0 - smoothstep(0.05, 0.32, vPart.w + 0.7 * (n1 - 0.5) + 0.3 * (ridge - 0.5)));
  }
  vec3 snow = vec3(0.44, 0.54, 0.77) * (0.52 + 0.42 * n1 + 0.36 * n2);
  diffuseColor.rgb = mix(col * 1.5, snow, white) * lit * mix(tone, 1.0, 0.2 * white);
}
`;

let shared = null;
export function treeMaterial() {
  if (shared) return shared;
  const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, alphaToCoverage: true });
  mat.name = 'tree';
  const uAtlas = { value: treeAtlas() };
  mat.onBeforeCompile = (p) => {
    p.uniforms.uAtlas = uAtlas;
    Object.assign(p.uniforms, field);
    p.vertexShader = p.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_HEAD}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vTP = transformed;
        #ifdef USE_INSTANCING
        vTP = (instanceMatrix * vec4(transformed, 1.0)).xyz;
        #endif`);
    p.fragmentShader = p.fragmentShader
      .replace('#include <common>', `#include <common>\n${FIELD_GLSL}${FRAG_HEAD}`)
      .replace('#include <color_fragment>', FRAG)
      .replace('#include <opaque_fragment>', 'gl_FragColor = vec4(outgoingLight, tCov);');
  };
  shared = mat;
  return mat;
}
