// water/surface.js — the look of the harbour's surface. One normal decides
// everything: the slow waves (waves.js), three layers of wind ripples and the
// little rings round anything that stands in the water. The mirror picture is
// read where the ray thrown back by that normal really goes.
import { WAVES_GLSL } from './waves.js';
import { MAP } from './shoreMap.js';

export const WATER_VERT = /* glsl */`
varying vec3 vWorld;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const SURFACE_GLSL = /* glsl */`
uniform sampler2D tDiffuse, uShore;
uniform mat4 textureMatrix;
uniform vec3 color;
uniform float uTime;
varying vec3 vWorld;
${WAVES_GLSL}
float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
// smooth noise with its slope: (d/dx, d/dy, value - 0.5)
vec3 ripple(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f), du = 6.0 * f * (1.0 - f);
  float a = hash(i), b = hash(i + vec2(1, 0)), c = hash(i + vec2(0, 1)), d = hash(i + vec2(1, 1));
  return vec3(du * (vec2(b - a, c - a) + (a - b - c + d) * u.yx), a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y - 0.5);
}
float vnoise(vec2 p) { return ripple(p).z + 0.5; }
// metres to the nearest solid thing in the water
float shore(vec2 p) {
  vec2 uv = (p - vec2(${MAP.x.toFixed(1)}, ${MAP.z.toFixed(1)})) / vec2(${MAP.w.toFixed(1)}, ${MAP.d.toFixed(1)});
  return texture2D(uShore, clamp(uv, 0.0, 1.0)).r + 12.0 * max(0.0, -uv.y) + 40.0 * max(0.0, abs(uv.x - 0.5) - 0.5);
}
// slope of the whole surface; far = size of a pixel on the water in metres.
// rough: the slope of the ripples too small to draw, spread over the samples
vec2 slopeAt(vec2 p, float t, float d, float far, out float rough) {
  vec2 s = waves(p + 0.5 * vec2(vnoise(0.13 * p), vnoise(0.13 * p + 7.0)), t).xy;
  // gusts: patches where the wind roughens the water, between calmer ones
  float gust = 0.35 + 1.1 * smoothstep(0.30, 0.72, vnoise(0.055 * p + vec2(0.03, -0.05) * t));
  gust *= mix(0.45, 1.0, smoothstep(0.3, 5.0, d)); // sheltered close to the walls and hulls
  vec3 keep = clamp(1.5 - far * vec3(1.6, 4.2, 11.0), 0.0, 1.0);
  mat2 turn = mat2(0.82, 0.57, -0.57, 0.82);
  vec2 q = p * vec2(0.9, 1.35);
  s += gust * keep.x * 0.050 * ripple(1.5 * q + vec2(0.35, -0.6) * t).xy;
  s += gust * keep.y * 0.046 * ripple(4.1 * (turn * q) + vec2(-0.9, 0.7) * t).xy * turn;
  s += gust * keep.z * 0.040 * ripple(11.5 * (q * turn) + vec2(1.4, 1.7) * t).xy;
  rough = 0.012 + gust * (0.030 * (1.0 - keep.x) + 0.028 * (1.0 - keep.y) + 0.022 * (1.0 - keep.z));
  // small rings run out from whatever the waves lap against
  if (d < 2.2) {
    const float e = 0.13;
    vec2 g = vec2(shore(p + vec2(e, 0.0)) - shore(p - vec2(e, 0.0)), shore(p + vec2(0.0, e)) - shore(p - vec2(0.0, e))) / (2.0 * e);
    float lap = 0.6 + 0.8 * vnoise(0.8 * p + 0.35 * t);
    s += g * lap * (0.085 * cos(15.0 * d - 3.4 * t + 5.0 * vnoise(1.3 * p)) * exp(-2.6 * d) + 0.05 * exp(-9.0 * d));
  }
  return s;
}
// how sheltered a point is: 1 in the lee of the wall and rocks, 0 in the open
float shelter(vec2 p, float d) {
  return (1.0 - smoothstep(0.2, 2.6, d - 4.5 * (vnoise(0.17 * p + 3.0) - 0.47))) * smoothstep(-26.0, -21.0, p.y);
}
// new ice in the sheltered corners: grey slush and a few thin pans that ride
// the swell. x: how much ice covers the point, y: how light it is
vec2 iceAt(vec2 p, float t, float d, float far) {
  if (d > 6.0 || p.y < -26.0) return vec2(0.0);
  vec2 drift = 0.10 * vec2(sin(0.21 * t + 0.3 * p.y), sin(0.17 * t + 0.3 * p.x));
  vec2 bend = 0.5 * vec2(vnoise(1.4 * p), vnoise(1.4 * p + 5.0)) + 0.14 * vec2(vnoise(5.0 * p), vnoise(5.0 * p + 9.0));
  vec2 q = 1.45 * (p + drift) + bend, i = floor(q), f = fract(q), at = vec2(0.0);
  float a = 9.0, b = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y), o = g + vec2(hash(i + g), hash(i + g + 31.0)) - f;
    float r = dot(o, o);
    if (r < a) { b = a; a = r; at = o; } else if (r < b) b = r;
  }
  float id = hash(floor(q + at) + 17.0);              // one number for the whole pan
  vec2 mid = p + at / 1.45;                           // a pan is there or not as a whole
  float whole = shelter(mid, shore(mid)), here = shelter(p, d);
  float size = 0.12 + 0.55 * fract(id * 7.3), gap = sqrt(b) - sqrt(a), soft = 0.04 + 1.3 * far;
  float pan = smoothstep(size, size + soft, gap) * step(id, 0.7 * whole);
  float grain = vnoise(9.0 * p) * 0.6 + vnoise(23.0 * p) * 0.4;
  float slush = smoothstep(0.55, 1.15, here + 0.8 * (vnoise(1.1 * p + 0.03 * t) - 0.5) + 0.5 * (grain - 0.5)) * 0.65;
  float rim = 1.0 - smoothstep(size, size + 0.16, gap); // the edges are ground up and white
  float tone = 0.45 + 0.35 * fract(id * 13.7) + 0.35 * rim + 0.5 * (vnoise(3.0 * p) - 0.5);
  return vec2(max((0.45 + 0.4 * fract(id * 3.1)) * pan, slush), mix(0.35 + 0.5 * grain, tone, pan));
}
// the mirror picture along the ray r from p, for things about reach metres off
vec3 mirror(vec3 p, vec3 r, float reach) {
  vec3 q = p + r * reach;
  vec4 uv = textureMatrix * vec4(q.x, -(q.z + 176.0), q.y - p.y, 1.0);
  vec2 c = uv.xy / max(uv.w, 1e-3);
  vec3 sky = mix(vec3(0.018, 0.034, 0.078), vec3(0.006, 0.010, 0.026), clamp(r.y * 1.6, 0.0, 1.0));
  vec2 edge = smoothstep(vec2(0.0), vec2(0.04), c) * smoothstep(vec2(0.0), vec2(0.04), 1.0 - c);
  vec3 s = min(texture2D(tDiffuse, clamp(c, 0.002, 0.998)).rgb, vec3(6.0));
  // lamps and bulbs are smaller than the picture's points: give them their due
  s *= 1.0 + 1.6 * smoothstep(0.4, 1.6, max(s.r, max(s.g, s.b)));
  return mix(sky, s, edge.x * edge.y);
}`;
