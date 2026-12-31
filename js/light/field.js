// light/field.js — light and shade on the ground, worked out once at load.
// Two pictures seen from above: LIGHT (the warm light of windows and lamps,
// inverse-square) and SHADE (the trees' soft moon shadows). lit(material)
// lets a material read them; nothing is added to the scene.
import * as THREE from 'three';
import { POSTS, WINDOWS, WARM, LAMP } from './sources.js';

const L = { x: -44, z: -24, w: 88, d: 60, nx: 352, nz: 240 };   // 25 cm a point
const S = { x: -110, z: -24, w: 220, d: 160, nx: 1024, nz: 744 }; // 21 cm a point
const TOP = 3;             // the brightest value the LIGHT picture can hold
const AWAY = [-0.15, -1];  // the way moon shadows fall; 2.66 m for each metre of height

function lightPicture() {
  const sum = new Float32Array(L.nx * L.nz * 3);
  const add = (x, y, z, reach, colour, at) => {
    const sx = L.nx / L.w, sz = L.nz / L.d;
    for (let j = Math.max(0, Math.floor((z - reach - L.z) * sz)); j < Math.min(L.nz, (z + reach - L.z) * sz); j++)
      for (let i = Math.max(0, Math.floor((x - reach - L.x) * sx)); i < Math.min(L.nx, (x + reach - L.x) * sx); i++) {
        const dx = L.x + (i + 0.5) / sx - x, dz = L.z + (j + 0.5) / sz - z, r = Math.hypot(dx, dz) / reach;
        if (r >= 1) continue;
        const e = at(dx, dz, dx * dx + dz * dz + y * y) * (1 - r ** 4) ** 2;
        for (let c = 0; c < 3; c++) sum[(j * L.nx + i) * 3 + c] += e * colour[c];
      }
  };
  // a flame: strength x cosine / distance squared
  for (const [x, y, z, s] of POSTS) add(x, y, z, 12, LAMP, (dx, dz, d2) => s * y / d2 ** 1.5);
  // a window is a glowing sheet: it also dims with the angle it is seen from
  for (const [x, y, z, fx, fz, s] of WINDOWS)
    add(x, y, z, 11, WARM, (dx, dz, d2) => 2.2 * s * y * Math.max(0, dx * fx + dz * fz) / (d2 + 0.6) ** 2);
  const data = new Uint8Array(L.nx * L.nz * 4);
  for (let i = 0; i < L.nx * L.nz; i++) {
    for (let c = 0; c < 3; c++) data[i * 4 + c] = 255 * Math.sqrt(Math.min(1, sum[i * 3 + c] / TOP));
    data[i * 4 + 3] = 255;
  }
  return picture(data, L.nx, L.nz, THREE.RGBAFormat);
}

function shadePicture(trees) {
  const keep = new Float32Array(S.nx * S.nz).fill(1), kx = S.nx / S.w, kz = S.nz / S.d;
  const bare = { maple: 0.42, oak: 0.45, birch: 0.35, thicket: 0.3 };
  for (const t of trees) {
    if (t.kind === 'grass' || t.h < 0.5) continue;
    const long = Math.min(26, 2.66 * t.h), leafy = !(t.kind in bare), wide = (leafy ? 0.2 : 0.34) * t.h;
    const x1 = t.x + AWAY[0] * long, z1 = t.z - long, m = wide + 1;
    for (let j = Math.max(0, Math.floor((z1 - m - S.z) * kz)); j < Math.min(S.nz, (t.z + m - S.z) * kz); j++)
      for (let i = Math.max(0, Math.floor((Math.min(t.x, x1) - m - S.x) * kx)); i < Math.min(S.nx, (Math.max(t.x, x1) + m - S.x) * kx); i++) {
        const dz = t.z - (S.z + (j + 0.5) / kz), s = dz / long; // 0 at the trunk, 1 at the tip
        const side = Math.abs(S.x + (i + 0.5) / kx - (t.x + AWAY[0] * dz));
        // the crown's outline, softer the farther it falls
        const half = s < 0 || s > 1 ? 0 : leafy ? wide * Math.min(1, s * 7 + 0.15) * (1 - s) ** 0.8 : wide * Math.sin(Math.PI * Math.min(1, Math.max(0, 1.25 * s - 0.25)));
        const soft = 0.14 + 0.07 * long * Math.max(0, s);
        let a = (leafy ? 0.8 : bare[t.kind]) * (1 - THREE.MathUtils.smoothstep(side, half - soft, half + soft)) * Math.min(1, half * 3) * (1 - 0.45 * Math.max(0, s));
        // the sky is hidden close to the trunk: a contact shadow all round
        const near = Math.hypot(side, dz) / (0.5 * wide + 0.25);
        if (near < 1) a = Math.max(a, 0.7 * (1 - near) ** 1.5);
        keep[j * S.nx + i] *= 1 - a;
      }
  }
  const data = new Uint8Array(keep.length);
  for (let i = 0; i < data.length; i++) data[i] = 255 * keep[i];
  return picture(data, S.nx, S.nz, THREE.RedFormat);
}

function picture(data, w, h, format) {
  const t = new THREE.DataTexture(data, w, h, format);
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}

export const field = { uLight: { value: null }, uShade: { value: null }, uGlow: { value: 0.72 } };
export function buildField(trees) {
  field.uLight.value = lightPicture();
  field.uShade.value = shadePicture(trees);
}

const rect = (r) => `vec4(${[r.x, r.z, r.w, r.d].map((v) => v.toFixed(1)).join(', ')})`;
// p: the point in the world, n: the way its surface faces
export const FIELD_GLSL = /* glsl */`
uniform sampler2D uLight, uShade;
uniform float uGlow;
vec3 fieldLight(vec3 p, vec3 n) {
  vec4 r = ${rect(L)};
  vec2 uv = (p.xz + 0.7 * n.xz - r.xy) / r.zw;
  if (min(uv.x, uv.y) < 0.0 || max(uv.x, uv.y) > 1.0) return vec3(0.0);
  vec3 c = texture2D(uLight, uv).rgb;
  float up = 0.30 + 0.70 * max(n.y, 0.0); // a wall catches less of it than the ground
  return ${TOP.toFixed(1)} * c * c * up * (1.0 - smoothstep(0.6, 4.5, p.y)) * uGlow;
}
float fieldShade(vec3 p, vec3 n) {
  vec4 r = ${rect(S)};
  vec2 uv = (p.xz - r.xy) / r.zw;
  if (min(uv.x, uv.y) < 0.0 || max(uv.x, uv.y) > 1.0) return 1.0;
  return mix(1.0, texture2D(uShade, uv).r, smoothstep(0.2, 0.7, n.y) * (p.z > 30.0 ? 1.0 : 1.0 - smoothstep(0.5, 1.5, p.y)));
}
`;
