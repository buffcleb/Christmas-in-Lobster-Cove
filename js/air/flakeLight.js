// air/flakeLight.js — the light a snowflake catches: moon and sky, the lamps
// on posts and porches, the glow of the windows (the picture light/field.js
// works out), the show's five coloured lights and the lighthouse beam.
import * as THREE from 'three';
import { LAMPS } from '../light/halos.js';
import { field } from '../light/field.js';
import { LAMP } from '../light/sources.js';

const near = LAMPS.slice(0, -1); // all but the lighthouse lens
const SHOW = 5;
const list = (n, make) => Array.from({ length: n }, make);

export const flakeLight = {
  uniforms: {
    uLamps: { value: near.map(([x, y, z, r, k]) => new THREE.Vector4(x, y, z, k)) },
    uShowAt: { value: list(SHOW, () => new THREE.Vector3()) },
    uShowCol: { value: list(SHOW, () => new THREE.Vector3()) },
    uMoon: { value: new THREE.Vector3(0, 0.4, 0.9) },
    uLens: { value: new THREE.Vector3() }, uBeamDir: { value: new THREE.Vector3(1, 0, 0) }, uBeamCol: { value: new THREE.Vector3() },
    uLight: field.uLight, uFieldOn: { value: 0 },
  },
  // lights: the show's PointLights; beam: lighthouse.beam
  update(lights, beam) {
    const u = this.uniforms;
    for (let i = 0; i < SHOW; i++) {
      const l = lights[i], c = u.uShowCol.value[i];
      if (!l) { c.set(0, 0, 0); continue; }
      u.uShowAt.value[i].copy(l.position);
      c.set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.intensity);
    }
    const a = beam.mesh.rotation.y, m = beam.mesh.material.uniforms;
    u.uLens.value.copy(beam.mesh.position);
    u.uBeamDir.value.set(-Math.cos(a), 0, Math.sin(a));
    u.uBeamCol.value.set(m.uColor.value.r, m.uColor.value.g, m.uColor.value.b).multiplyScalar(m.uMax.value);
    u.uFieldOn.value = field.uLight.value ? 1 : 0;
  },
};

export const FLAKE_LIGHT_GLSL = /* glsl */`
uniform vec4 uLamps[${near.length}];
uniform vec3 uShowAt[${SHOW}], uShowCol[${SHOW}], uMoon, uLens, uBeamDir, uBeamCol;
uniform sampler2D uLight;
uniform float uFieldOn;
vec3 flakeColour(vec3 p) {
  vec3 look = normalize(p - cameraPosition);
  // ice sends most light on in the direction it came: flakes shine against the moon
  vec3 c = vec3(0.30, 0.37, 0.52) + vec3(0.34, 0.37, 0.42) * pow(max(0.0, dot(look, uMoon)), 6.0);
  float lamp = 0.0;
  for (int i = 0; i < ${near.length}; i++) {
    vec3 v = uLamps[i].xyz - p;
    lamp += uLamps[i].w / (dot(v, v) + 0.25);
  }
  c += vec3(${LAMP.map((v) => v.toFixed(2)).join(', ')}) * min(1.6, 5.0 * lamp);
  if (uFieldOn > 0.5) {
    vec2 uv = (p.xz - vec2(-44.0, -24.0)) / vec2(88.0, 60.0);
    if (min(uv.x, uv.y) > 0.0 && max(uv.x, uv.y) < 1.0) {
      vec3 g = texture2D(uLight, uv).rgb;
      c += 1.5 * g * g * exp(-0.35 * max(0.0, p.y - 1.0));
    }
  }
  for (int i = 0; i < ${SHOW}; i++) {
    vec3 v = uShowAt[i] - p;
    c += 0.05 * uShowCol[i] / (dot(v, v) + 4.0);
  }
  vec3 b = p - uLens;
  float along = dot(b, uBeamDir), off = length(b - along * uBeamDir) / max(0.3, 0.141 * along);
  if (along > 0.0) c += 9.0 * uBeamCol * (1.0 - smoothstep(0.5, 1.0, off)) * (1.0 - smoothstep(30.0, 46.0, along));
  return min(c, vec3(1.7));
}
`;
