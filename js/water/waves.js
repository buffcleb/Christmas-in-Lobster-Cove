// water/waves.js — the harbour's slow waves, one list for everything: the
// water's shader reads it as WAVES_GLSL, the boats ride waveHeight(). Low
// swell from the open sea (north) plus chop from two sides. The lengths share
// no common measure, so the pattern does not come round again.
export const WATER_Y = -0.45;

// the way it runs (x, z), length in metres, height in metres
const LIST = [
  [0.18, 1.0, 13.7, 0.022],
  [-0.42, 0.9, 8.3, 0.015],
  [0.75, 0.66, 5.1, 0.0095],
  [-0.93, 0.36, 3.37, 0.0062],
  [0.98, -0.2, 2.23, 0.0040],
  [-0.3, -0.95, 1.61, 0.0026],
].map(([dx, dz, long, high], i) => {
  const n = Math.hypot(dx, dz), k = 2 * Math.PI / long;
  // deep water: long waves run faster than short ones
  return { x: dx / n * k, z: dz / n * k, w: Math.sqrt(9.81 * k) * 0.62, a: high, p: i * 2.4 };
});

export function waveHeight(x, z, t) {
  let h = 0;
  for (const v of LIST) h += v.a * Math.sin(v.x * x + v.z * z - v.w * t + v.p);
  return h;
}

const f = (n) => n.toFixed(5);
// slope of the surface (dh/dx, dh/dz) at p, and its height
export const WAVES_GLSL = `
vec3 waves(vec2 p, float t) {
  vec3 s = vec3(0.0);
  float q;
${LIST.map((v) => `  q = ${f(v.x)} * p.x + ${f(v.z)} * p.y - ${f(v.w)} * t + ${f(v.p)};
  s += vec3(vec2(${f(v.x * v.a)}, ${f(v.z * v.a)}) * cos(q), ${f(v.a)} * sin(q));`).join('\n')}
  return s;
}`;
