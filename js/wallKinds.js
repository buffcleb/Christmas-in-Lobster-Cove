// wallKinds.js — surface chunks for building walls, used by surfaces.js:
// clap (painted clapboard), brick and field (fieldstone). World space, metres.
// uAge: 0 freshly painted .. 1 badly weathered. uTop: height of the soot line.
const ALONG = /* glsl */`
float along = abs(sn.x) > abs(sn.z) ? sp.z : sp.x;
float side = abs(sn.x) > abs(sn.z) ? 17.0 : 3.0;
#ifdef USE_MAP
vec3 c = texture2D(map, vMapUv, 9.0).rgb * diffuse; // the drawing's average: the pure paint colour
#else
vec3 c = diffuseColor.rgb;
#endif
`;
export const WALL_KINDS = {
  clap: ALONG + /* glsl */`
float course = floor(sp.y / 0.15), v = fract(sp.y / 0.15);
float keep = clamp(1.7 - 14.0 * spx, 0.0, 1.0);            // the lap lines fade before they are finer than a pixel
float len = 2.6 + 1.5 * sHash(vec3(course, side, 1.0));
float bx = along / len + 7.0 * sHash(vec3(course, side, 2.0));
float joint = (0.5 - abs(fract(bx) - 0.5)) * len;          // metres to the nearest board end
float tone = mix(0.5, sHash(vec3(floor(bx), course, side)), clamp(1.5 - 40.0 * spx, 0.0, 1.0));
float seam = (1.0 - smoothstep(0.002, 0.004 + 0.8 * spx, joint)) * clamp(1.4 - 90.0 * spx, 0.0, 1.0);
float grain = sLayer(vec3(along * 1.6, sp.y * 46.0, course * 3.7 + side), 46.0, spx);
float broad = sNoise(vec3(along * 0.55, sp.y * 0.4, side));
float streak = sLayer(vec3(along * 6.0, sp.y * 0.5, side + 5.0), 6.0, spx);
c *= 0.94 + 0.12 * tone + 0.22 * (broad - 0.5);            // every board took the paint a little differently
c = mix(c, vec3(dot(c, vec3(0.3, 0.6, 0.1))) * vec3(1.06, 1.0, 0.92), 0.30 * uAge * broad); // sun-faded
c *= 1.0 + 0.16 * grain + 0.24 * uAge * streak;
c *= mix(0.95, 1.0 - 0.62 * smoothstep(0.86, 0.99, v) + 0.10 * (1.0 - smoothstep(0.03, 0.10, v)), clamp(1.6 - 45.0 * spx, 0.0, 1.0)); // shadow under each lap
c *= 1.0 - 0.5 * seam;
float worn = sNoise(vec3(along * 3.6, sp.y * 11.0, side + 9.0)) + 0.45 * sLayer(vec3(along * 14.0, sp.y * 46.0, side), 46.0, spx);
float low = 1.0 - smoothstep(0.3, 1.6, sp.y);
float bare = smoothstep(0.88, 0.99, worn + 0.22 * low + 0.22 * (uAge - 0.6)) * (0.25 + 0.6 * uAge);
c = mix(c, vec3(0.150, 0.135, 0.118) * (0.8 + 0.5 * tone), bare);    // paint gone, grey wood shows
c *= mix(1.0, 0.55 + 0.25 * broad, low * (0.45 + 0.4 * uAge));       // splashed dirt above the foundation
float H = 0.0012 * grain - 0.0012 * bare;
Tn = vec3(0.0, 0.09 * keep, 0.0); // every board leans back a little, its foot stands out
Rr = 1.0 - 0.22 * (1.0 - uAge) + 0.10 * bare;
float S = 0.35 * smoothstep(0.62, 0.8, sNoise(vec3(along * 1.3, sp.y * 2.2, side + 2.0))) * (1.0 - smoothstep(0.35, 0.95, sp.y));
diffuseColor.rgb = c;
`,
  brick: ALONG + /* glsl */`
float row = floor(sp.y / 0.075), bv = fract(sp.y / 0.075);
float bu = along / 0.215 + 0.5 * mod(row, 2.0) + 0.05 * sHash(vec3(row, side, 4.0));
float keep = clamp(1.7 - 20.0 * spx, 0.0, 1.0);
float wob = 0.05 * sLayer(vec3(along * 30.0, sp.y * 30.0, side), 30.0, spx);
float jx = (0.5 - abs(fract(bu) - 0.5)) * 0.215, jy = (0.5 - abs(bv - 0.5)) * 0.075;
float mortar = 1.0 - smoothstep(0.004, 0.008 + spx, min(jx, jy) + 0.06 * wob);
float tone = sHash(vec3(floor(bu), row, side));
float rough = sLayer(vec3(along * 60.0, sp.y * 60.0, side), 60.0, spx);
float broad = sNoise(1.4 * sp + 3.0);
vec3 brickC = c * (0.90 + 0.80 * tone) * mix(vec3(1.0), vec3(0.72, 0.74, 0.86), step(0.86, tone));
vec3 mort = mix(c, vec3(0.30, 0.28, 0.25), 0.75);
c = mix(brickC, mort, mix(0.16, mortar, keep));
c *= 0.85 + 0.3 * broad + 0.25 * rough;
c = mix(c, vec3(0.42, 0.40, 0.37), 0.35 * smoothstep(0.60, 0.80, sNoise(vec3(along * 2.0, sp.y * 1.1, 8.0)))); // lime bloom
c *= mix(1.0, 0.45, smoothstep(uTop - 0.8, uTop + 0.1, sp.y + 0.4 * broad));   // soot
float H = -0.007 * mortar * keep + 0.002 * rough;
float S = smoothstep(0.7, 0.95, sn.y) * smoothstep(0.35, 0.6, broad);
Rr = 1.0;
diffuseColor.rgb = c;
`,
  field: ALONG + /* glsl */`
vec2 q = vec2(along, sp.y + 0.3 * step(0.7, sn.y) * sp.z) * vec2(3.4, 5.2) + side;
vec2 qi = floor(q); float F1 = 9.0, F2 = 9.0, id = 0.0;
for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
  vec2 cell = qi + vec2(float(i), float(j));
  vec2 at = cell + 0.5 + 0.38 * (vec2(sHash(vec3(cell, 1.0)), sHash(vec3(cell, 2.0))) * 2.0 - 1.0);
  float d = length(q - at);
  if (d < F1) { F2 = F1; F1 = d; id = sHash(vec3(cell, 3.0)); } else if (d < F2) F2 = d;
}
float keep = clamp(1.7 - 9.0 * spx, 0.0, 1.0);
float gap = (1.0 - smoothstep(0.05, 0.13 + 4.0 * spx, F2 - F1)) * keep;
float mid = sLayer(9.0 * sp, 9.0, spx), speck = sLayer(48.0 * sp, 48.0, spx);
vec3 st = id < 0.35 ? vec3(0.150, 0.155, 0.165) : id < 0.65 ? vec3(0.205, 0.180, 0.150) : id < 0.85 ? vec3(0.230, 0.225, 0.215) : vec3(0.190, 0.140, 0.120);
c = st * (0.75 + 0.9 * fract(id * 7.3)) * (1.0 + 0.5 * mid + 0.6 * speck);
c = mix(c, vec3(0.115, 0.108, 0.098), gap);
c *= mix(1.0, 0.35, smoothstep(uTop - 0.9, uTop + 0.1, sp.y));
c *= mix(0.65, 1.0, smoothstep(0.0, 0.5, sp.y));
float H = 0.022 * smoothstep(0.0, 0.45, F2 - F1) * keep + 0.006 * mid + 0.0015 * speck;
float S = smoothstep(0.7, 0.95, sn.y) * smoothstep(0.35, 0.55, sNoise(2.0 * sp));
Rr = 1.0;
diffuseColor.rgb = c;
`,
};
