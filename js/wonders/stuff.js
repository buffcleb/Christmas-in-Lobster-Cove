// wonders/stuff.js — what the wonder rooms are made of. stuff(kind) is a
// standard material that draws its own grain, joints and veins from the place
// of every point, so nothing has to be unwrapped or painted. Colour comes from
// the vertices (harbor/kit.js).
import * as THREE from 'three';

const NOISE = /* glsl */`
float h31(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { return 0.5 * n3(p) + 0.27 * n3(2.1 * p + 5.0) + 0.15 * n3(4.3 * p + 9.0) + 0.08 * n3(8.9 * p); }`;

// each sets tone (times the colour) and h (height in metres, for the light)
const KINDS = {
  plain: '',
  plaster: 'tone = 0.88 + 0.24 * fbm(1.3 * p); h = 0.0035 * fbm(9.0 * p);',
  // boards run along z; walls: upright
  wood: `vec3 q = abs(up.y) > 0.6 ? p.xzy : vec3(p.x + p.z, p.y, p.x - p.z);
    float w = q.x / 0.19, id = floor(w), e = abs(fract(w) - 0.5);
    float g = fbm(vec3(q.x * 26.0 + 7.0 * id, q.y * 1.1 + 13.0 * id, id));
    tone = (0.70 + 0.55 * g) * (0.86 + 0.28 * h31(vec3(id, 3.0, 1.0))) * (1.0 - 0.6 * smoothstep(0.47, 0.495, e));
    h = 0.003 * g - 0.006 * smoothstep(0.46, 0.5, e);`,
  timber: 'float g = fbm(vec3(p.x * 9.0, p.y * 9.0, p.z * 9.0) + 2.0 * n3(p)); tone = 0.72 + 0.55 * g; h = 0.004 * g;',
  marble: `float v = abs(sin(2.2 * p.x + 1.6 * p.z + 1.3 * p.y + 5.5 * fbm(0.9 * p)));
    tone = 0.72 + 0.30 * smoothstep(0.0, 0.34, v) + 0.10 * fbm(6.0 * p);`,
  // courses of cut stone; ROUND: laid round the middle at this radius
  stone: `
    #ifdef ROUND
      float along = atan(p.x, p.z) * ROUND;
    #else
      float along = abs(up.x) > 0.5 ? p.z : p.x;
    #endif
    float up2 = abs(up.y) > 0.6 ? p.z : p.y, row = floor(up2 / 0.42);
    float s = along / 0.86 + 0.5 * mod(row, 2.0) + 0.2 * h31(vec3(row));
    float j = min(0.5 - abs(fract(up2 / 0.42) - 0.5), 2.0 * (0.5 - abs(fract(s) - 0.5))) + 0.02 * (n3(14.0 * p) - 0.5);
    float g = fbm(4.0 * p);
    tone = (0.72 + 0.5 * g) * (0.82 + 0.34 * h31(vec3(floor(s), row, 2.0))) * mix(0.55, 1.0, smoothstep(0.015, 0.05, j));
    h = 0.02 * smoothstep(0.0, 0.06, j) + 0.010 * g;`,
  snow: 'tone = 0.90 + 0.16 * fbm(0.8 * p); h = 0.02 * fbm(3.0 * p) + 0.0025 * n3(60.0 * p);',
  ice: 'tone = 0.55 + 0.75 * fbm(1.7 * p + 1.5 * n3(3.0 * p)); h = 0.012 * fbm(2.6 * p);',
  cloth: 'tone = 0.80 + 0.30 * fbm(vec3(3.0, 14.0, 3.0) * p); h = 0.002 * n3(90.0 * p);',
  dough: 'tone = 0.78 + 0.36 * fbm(5.0 * p) - 0.10 * step(0.86, n3(46.0 * p)); h = 0.006 * fbm(16.0 * p);',
};

export function stuff(kind, { round = 0, glow = '', ...more } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, ...more });
  if (kind === 'plain' && !glow) return m;
  if (round) m.defines = { ...m.defines, ROUND: round.toFixed(2) };
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = stuff.time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vStuff, vUp;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 stuffAt = vec4(transformed, 1.0); vUp = normal;
        #ifdef USE_INSTANCING
          stuffAt = instanceMatrix * stuffAt; vUp = mat3(instanceMatrix) * normal;
        #endif
        vStuff = stuffAt.xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vStuff, vUp; uniform float uTime;\n${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 p = vStuff, up = normalize(vUp); float tone = 1.0, h = 0.0;
        { ${KINDS[kind]} }
        diffuseColor.rgb *= tone;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx);
          float det = dot(dx, r1), far = clamp(1.6 - 0.12 * vViewPosition.z, 0.0, 1.0);
          normal = normalize(abs(det) * normal - far * sign(det) * (dFdx(h) * r1 + dFdy(h) * r2)); }`)
      .replace('#include <opaque_fragment>', `${glow}\n#include <opaque_fragment>`); // glow: more light of its own, "outgoingLight += ..."
  };
  m.customProgramCacheKey = () => `stuff:${kind}:${round}:${glow}`;
  return m;
}
stuff.time = { value: 0 };
stuff.NOISE = NOISE;

// something that shines by itself, brighter than white
export const lamp = (r, g, b, more = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), toneMapped: false, ...more });
