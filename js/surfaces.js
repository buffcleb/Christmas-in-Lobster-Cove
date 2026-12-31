// surfaces.js — round 35 step 3: procedural surface detail on the materials
// that already exist. surface(material, kind) injects chunks into a live
// material — the lamp rig's onBeforeCompile runs FIRST, and the program cache
// key becomes old key + '|surface:' + kind (the old key is read before
// anything is replaced). kinds: snow | wood | stone | dock | piling | spruce, and a boat's. At detail 0
// (quality low) NOTHING is compiled — onBeforeCompile returns after the old
// one and the cache key stays the old key (the software test browser spends
// over 20 of its 30 s compiling alone). A 0 <-> non-zero transition sets
// needsUpdate on every dressed material; between 1 and 2 only the uniform
// uDetail changes (the snow glints gate on it).
import { WALL_KINDS } from './wallKinds.js';
import { roomPatch } from './rooms.js';
import { field, FIELD_GLSL } from './light/field.js';
const BOAT = new Set(['hull', 'boatPaint', 'boatDeck', 'boatSnow']);
const WETTED = new Set(['wood', 'stone', 'hull', 'boatPaint', 'dock', 'piling']);
let detail = 2;
const uDetail = { value: 2 }; // hoisted: three keeps this object in the program's uniforms, so .value is live
const dressed = [];
const SNOW_COLORS = new Set([0xc9d6ea, 0xe9f0fb, 0xdfe9f7, 0xe6edf9, 0xc7d2e6, 0xd8e2f3, 0xe9eef8]);
const HELPERS = /* glsl */`
float sHash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float sNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(sHash(i), sHash(i + vec3(1,0,0)), f.x), mix(sHash(i + vec3(0,1,0)), sHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(sHash(i + vec3(0,0,1)), sHash(i + vec3(1,0,1)), f.x), mix(sHash(i + vec3(0,1,1)), sHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
// one detail layer: fades out before the layer is finer than a pixel (px = f * spx)
float sLayer(vec3 p, float f, float spx) { return (sNoise(p) - 0.5) * clamp(1.6 - 2.5 * f * spx, 0.0, 1.0); }
`;
const KINDS = {
  ...WALL_KINDS,
  snow: /* glsl */`
float broad = sNoise(vec3(sp.x * 0.35, sp.z * 0.35, 1.0));
float drift = sLayer(vec3(0.9 * sp.x + 0.5 * sp.z, sp.y, 2.6 * sp.z - 0.7 * sp.x), 2.6, spx);
float grain = sLayer(11.0 * sp, 11.0, spx), fine = sLayer(38.0 * sp, 38.0, spx);
float H = 0.16 * broad + 0.07 * drift + 0.012 * grain + 0.004 * fine;
vec3 c = diffuseColor.rgb;
c *= 1.0 + 0.16 * (broad - 0.5) + 0.16 * drift + 0.10 * grain;
c *= mix(vec3(0.90, 0.95, 1.04), vec3(1.02, 1.0, 0.97), clamp(broad + drift, 0.0, 1.0));
float S = 0.0;
diffuseColor.rgb = c;
`,
  packed: /* glsl */`
float broad = sNoise(vec3(sp.x * 0.45, 2.0, sp.z * 0.45));
float lump = sLayer(3.1 * sp, 3.1, spx), grain = sLayer(17.0 * sp, 17.0, spx);
// boot prints: one per cell, turned and shifted at random
vec2 bc = sp.xz * vec2(2.1, 1.7), bi = floor(bc), bf = fract(bc) - 0.5;
float br = sHash(vec3(bi, 3.0)), ba = 6.28 * sHash(vec3(bi, 5.0));
bf = (bf + 0.3 * (vec2(sHash(vec3(bi, 7.0)), sHash(vec3(bi, 9.0))) - 0.5)) / vec2(2.1, 1.7);
bf = mat2(cos(ba), -sin(ba), sin(ba), cos(ba)) * bf;
float boot = (1.0 - smoothstep(0.6, 1.0, length(bf / vec2(0.065, 0.15)))) * step(0.35, br) * clamp(1.6 - 18.0 * spx, 0.0, 1.0);
// worn through to the wet stones
vec2 sc = sp.xz * vec2(2.6, 3.7); sc.x += 0.5 * mod(floor(sc.y), 2.0);
vec2 sf = abs(fract(sc) - 0.5);
float joint = smoothstep(0.40, 0.47, max(sf.x, sf.y));
float bare = smoothstep(0.65, 0.80, 0.62 * broad + 0.38 * sNoise(1.9 * sp + 4.0) + 0.16 * lump + 0.05 * grain - 0.07 * joint);
float H = 0.05 * broad + 0.03 * lump + 0.008 * grain - 0.028 * boot - 0.02 * bare - 0.012 * bare * joint;
vec3 c = diffuseColor.rgb * (0.80 + 0.22 * broad + 0.16 * lump + 0.14 * grain);
c *= mix(vec3(1.0), vec3(0.76, 0.81, 0.90), boot);
vec3 wet = mix(vec3(0.15, 0.165, 0.195) * (0.75 + 0.5 * sHash(vec3(floor(sc), 1.0))), c * 0.62, 0.55 * joint + 0.25 * clamp(0.5 + lump + grain, 0.0, 1.0));
c = mix(c, wet, bare);
Rr = mix(1.0, 0.55, bare);
float S = 0.0;
diffuseColor.rgb = c;
`,
  wood: /* glsl */`
vec3 g = sp;
if (abs(sn.y) > 0.7) g = sp.xzy; // grain runs along the board, not across it
float blotch = sNoise(0.8 * sp + 7.0);
float stain = sLayer(g * vec3(2.6, 0.55, 2.6), 2.6, spx);
float grain = sLayer(g * vec3(2.2, 31.0, 2.2) + vec3(3.0 * blotch), 31.0, spx);
float H = 0.0025 * grain;
vec3 c = diffuseColor.rgb;
c *= 0.82 + 0.30 * blotch + 0.26 * stain + 0.09 * grain;
c *= mix(0.62, 1.0, smoothstep(0.0, 0.8 + 0.5 * blotch, sp.y)); // damp foot
float topS = smoothstep(0.75, 0.95, sn.y) * smoothstep(0.42, 0.62, 0.7 * sNoise(1.7 * sp) + 0.3 * sNoise(6.0 * sp)) * 0.75;
float S = max(topS, 0.55 * (1.0 - smoothstep(0.0, 0.34, sp.y - 0.10 * blotch - 0.14 * stain)));
diffuseColor.rgb = c;
`,
  stone: /* glsl */`
float big = sNoise(1.6 * sp);
float mid = sLayer(6.0 * sp, 6.0, spx), speck = sLayer(34.0 * sp, 34.0, spx);
float crack = 1.0 - smoothstep(0.0, 0.09, abs(sNoise(1.9 * sp + 11.0) - 0.5));
float H = 0.10 * big + 0.05 * mid + 0.006 * speck - 0.03 * crack;
vec3 c = diffuseColor.rgb;
c *= 0.74 + 0.5 * big + 0.4 * mid + 0.5 * speck - 0.28 * crack;
c *= mix(vec3(1.0), vec3(1.10, 1.0, 0.86), smoothstep(0.5, 0.8, sNoise(0.9 * sp + 4.0))); // lichen
c *= mix(0.45, 1.0, smoothstep(-0.35, 0.15, sp.y - 0.25 * big)); // wet at the waterline
float S = smoothstep(0.30, 0.58, sn.y + 0.5 * (big - 0.5) + 0.35 * mid) * smoothstep(-0.1, 0.25, sp.y - 0.3 * big);
diffuseColor.rgb = c;
`,
  // on a boat vLocal is the place on the boat, so the marks move with her
  hull: /* glsl */`
vec3 lp = vLocal;
float broad = sNoise(vec3(1.3 * lp.x, 1.8 * lp.y, 0.9 * lp.z));
float run = sLayer(vec3(9.0 * lp.z, 0.8 * lp.y, 3.0), 9.0, spx);                  // rain and rust run down from the rail
float grain = sLayer(30.0 * lp, 30.0, spx);
vec3 c = diffuseColor.rgb * (0.80 + 0.34 * broad + 0.22 * run + 0.10 * grain);
float chalk = smoothstep(0.45, 0.8, broad + 0.3 * run) * smoothstep(0.25, 0.9, lp.y); // sun-bleached topsides
c = mix(c, vec3(dot(c, vec3(0.33))) * 1.5 + 0.03, 0.22 * chalk);
// thin scratches where traps came over the side, to the grey primer
float sl = 34.0 * lp.y + 3.0 * lp.z, cell = floor(lp.z / 0.9), kind = sHash(vec3(floor(sl), cell, 5.0));
float zz = fract(lp.z / 0.9), scr = step(0.80, kind) * (1.0 - smoothstep(0.05, 0.12 + 40.0 * spx, abs(fract(sl) - 0.5)));
scr *= smoothstep(0.0, 0.1, zz - 0.5 * fract(kind * 7.0)) * (1.0 - smoothstep(0.75, 1.0, zz)) * clamp(1.5 - 70.0 * spx, 0.0, 1.0);
c = mix(c, vec3(0.21, 0.20, 0.19), 0.55 * scr);
float rust = smoothstep(0.60, 0.85, sNoise(vec3(2.6 * lp.z, 0.7 * lp.y, 12.0))) * smoothstep(0.2, 0.9, lp.y);
c = mix(c, vec3(0.16, 0.065, 0.025), 0.35 * rust);
// the waterline: a brown-green tide mark, weed below it
float line = 0.16 + 0.10 * sNoise(vec3(1.6 * lp.z, 0.0, 2.0)) + 0.05 * run;
c = mix(c, c * vec3(0.52, 0.50, 0.36) + vec3(0.006, 0.009, 0.003), 0.8 * (1.0 - smoothstep(line, line + 0.16, lp.y)));
float H = 0.0010 * grain - 0.0008 * scr, S = 0.0;
Rr = 1.0 + 0.4 * chalk + 0.3 * rust;
totalEmissiveRadiance = 0.42 * c; // the marks show in her night glow too
diffuseColor.rgb = c;
`,
  boatPaint: /* glsl */`
vec3 lp = vLocal;
float broad = sNoise(2.3 * lp + 1.0), fine = sLayer(24.0 * lp, 24.0, spx);
float run = sLayer(vec3(13.0 * (lp.x + lp.z), 0.9 * lp.y, 4.0), 13.0, spx) * (1.0 - abs(sn.y));
vec3 c = diffuseColor.rgb * (0.76 + 0.34 * broad + 0.30 * run + 0.22 * fine);
float worn = smoothstep(0.66, 0.78, sNoise(7.0 * lp) + 0.2 * fine);
c = mix(c, vec3(0.17, 0.145, 0.12), 0.45 * worn);                                      // paint gone
c = mix(c, vec3(0.20, 0.085, 0.03), 0.30 * smoothstep(0.62, 0.85, sNoise(vec3(6.0 * (lp.x + lp.z), 0.9 * lp.y, 9.0)))); // rust
float H = 0.0008 * fine - 0.0006 * worn;
float S = 0.65 * smoothstep(0.75, 0.95, sn.y) * smoothstep(0.52, 0.72, sNoise(5.3 * lp + 6.0) + 0.4 * fine);
Rr = 1.0 + 0.3 * worn;
totalEmissiveRadiance = 0.13 * c; // the shaded side is never pitch black
diffuseColor.rgb = c;
`,
  boatDeck: /* glsl */`
vec3 lp = vLocal;
float row = floor(lp.x / 0.11), v = fract(lp.x / 0.11), keep = clamp(1.6 - 22.0 * spx, 0.0, 1.0);
float seam = (1.0 - smoothstep(0.02, 0.07 + 6.0 * spx, min(v, 1.0 - v))) * keep;
float tone = mix(0.5, sHash(vec3(row, 1.0, 2.0)), keep), grain = sLayer(vec3(40.0 * lp.x, 0.0, 1.6 * lp.z + row), 40.0, spx);
float broad = sNoise(vec3(1.4 * lp.x, 0.0, 1.1 * lp.z));
vec3 c = diffuseColor.rgb * (0.62 + 0.4 * tone + 0.35 * grain + 0.3 * (broad - 0.5));
c = mix(c, vec3(dot(c, vec3(0.33))), 0.35);
float ice = smoothstep(0.52, 0.72, sNoise(vec3(2.1 * lp.x, 5.0, 1.5 * lp.z)));     // spray froze to a glaze
c = mix(c * (1.0 - 0.75 * seam), c * 0.55 + vec3(0.02, 0.026, 0.034), 0.7 * ice);
float H = 0.002 * grain - 0.006 * seam, S = 0.0;
Rr = mix(1.0, 0.36, ice);
diffuseColor.rgb = c;
`,
  // the wharf: boards laid across it, a trodden path down its middle
  dock: /* glsl */`
bool top = sn.y > 0.7;
float board = floor(sp.z / 0.29), tone = sHash(vec3(board, floor(sp.x / 3.6 + 0.5 * mod(board, 2.0)), 3.0));
float grain = sLayer(vec3(1.7 * sp.x + 5.0 * tone, 46.0 * sp.y, 46.0 * sp.z), 46.0, spx);
float knot = smoothstep(0.80, 0.95, sNoise(vec3(3.1 * sp.x, 1.0, 9.0 * sp.z)));
float broad = sNoise(vec3(0.7 * sp.x, 4.0, 0.7 * sp.z)), blot = sNoise(vec3(2.4 * sp.x, 6.0, 2.4 * sp.z));
vec3 c = diffuseColor.rgb * (0.66 + 0.42 * tone + 0.40 * grain + 0.35 * (broad - 0.5) - 0.35 * knot);
c = mix(c, vec3(dot(c, vec3(0.33))) * vec3(1.0, 1.02, 1.06), 0.55 * smoothstep(0.3, 0.7, broad)); // silvered by the weather
if (!top) c *= 0.45; // the sawn ends stay dark and damp
vec2 nail = vec2(abs(abs(sp.x + 18.75) - 3.2), abs(fract(sp.z / 0.29) - 0.5) * 0.29 - 0.07);
c *= 1.0 - 0.7 * (1.0 - smoothstep(0.008, 0.014 + spx, length(nail))) * clamp(1.5 - 60.0 * spx, 0.0, 1.0);
float path = exp(-pow((sp.x + 18.75 + 0.5 * sin(0.4 * sp.z)) / 1.15, 2.0));
float ice = top ? smoothstep(0.45, 0.85, blot + 0.06 * path) : 0.0;
c = mix(c, c * 0.55 + vec3(0.014, 0.019, 0.026), 0.8 * ice);
float dust = top ? smoothstep(0.36, 0.72, 0.6 * blot + 0.4 * sNoise(vec3(9.0 * sp.x, 2.0, 9.0 * sp.z)) + 0.10 - 0.42 * path) : 0.0;
float S = 0.72 * dust, H = 0.0030 * grain - 0.026 * S; // a dusting has no edge to catch the light
Rr = mix(1.0, 0.42, ice);
diffuseColor.rgb = c;
`,
  piling: /* glsl */`
float around = 1.9 * atan(sn.z, sn.x), tall = sp.y;
float grain = sLayer(vec3(9.0 * around, 0.9 * tall, floor(sp.x * 3.0 + sp.z)), 22.0, spx);
float check = 1.0 - smoothstep(0.0, 0.06, abs(sNoise(vec3(3.2 * around, 0.7 * tall, sp.z)) - 0.5)); // drying cracks
float broad = sNoise(vec3(around, 2.2 * tall, sp.x + sp.z));
vec3 c = diffuseColor.rgb * (0.70 + 0.5 * broad + 0.55 * grain - 0.4 * check);
// the tide has left its marks: weed below, barnacles above it, then a bleached salt line
float weed = 1.0 - smoothstep(-0.42, -0.12 + 0.25 * broad, tall);
c = mix(c, vec3(0.020, 0.032, 0.012) * (0.6 + broad), 0.85 * weed);
vec3 cell = floor(vec3(7.0 * around, 26.0 * tall, sp.x + sp.z));
float barn = step(0.62, sHash(cell)) * smoothstep(-0.36, -0.22, tall) * (1.0 - smoothstep(-0.10, 0.12, tall - 0.2 * (broad - 0.5))) * clamp(1.5 - 40.0 * spx, 0.0, 1.0);
c = mix(c, vec3(0.30, 0.30, 0.27), 0.55 * barn);
c = mix(c, vec3(0.26, 0.26, 0.24), 0.30 * smoothstep(0.05, 0.16, tall) * (1.0 - smoothstep(0.16, 0.42, tall)) * broad);
float H = 0.003 * grain - 0.006 * check + 0.006 * barn;
float S = smoothstep(0.75, 0.95, sn.y);
diffuseColor.rgb = c;
`,
  spruce: /* glsl */`
float n1 = sLayer(3.5 * sp, 3.5, spx), n2 = sLayer(13.0 * sp, 13.0, spx);
vec3 c = diffuseColor.rgb;
float white = smoothstep(0.22, 0.5, dot(c, vec3(0.3, 0.6, 0.1)));
float moon = clamp(0.55 * dot(sn, vec3(0.14, 0.35, 0.926)) + 0.28 + 0.25 * sn.y, 0.0, 1.0);
c *= mix(vec3(1.0), mix(vec3(0.24, 0.32, 0.50), vec3(0.52, 0.62, 0.82), moon), white);
c *= 1.0 + 0.55 * n1 + 0.7 * n2;
diffuseColor.rgb = c;
`,
};
// everything that stands in the harbour: soaked dark and shiny up to where the
// waves reach, a pale crust of frozen spray above that
const WET = /* glsl */`
if (sp.z < -15.5 && sp.y < 0.6) {
  float reach = -0.45 + 0.16 + 0.26 * sNoise(vec3(1.3 * sp.x, 0.6 * sp.y, 1.3 * sp.z)) + 0.10 * sNoise(5.0 * sp);
  #ifdef ON_BOAT
  reach -= 0.17; // she rides the waves, they do not climb her sides
  #endif
  float wet = 1.0 - smoothstep(reach, reach + 0.09, sp.y);
  float crust = smoothstep(reach, reach + 0.10, sp.y) * (1.0 - smoothstep(reach + 0.10, reach + 0.34, sp.y)) * smoothstep(0.35, 0.7, sNoise(8.0 * sp));
  S = mix(S, 0.0, smoothstep(reach + 0.45, reach + 0.1, sp.y));
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.34, 0.38, 0.40), wet);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.47, 0.54), 0.45 * crust);
  Rr *= mix(1.0, 0.28, wet);
}
`;
KINDS.boatSnow = KINDS.snow.replace(/\bsp\b/g, 'vLocal');
const VERT = /* glsl */`
{
  mat4 SM = modelMatrix;
  #ifdef USE_INSTANCING
  SM = SM * instanceMatrix;
  #endif
  vSurfP = (SM * vec4(transformed, 1.0)).xyz;
  vSurfN = mat3(SM) * normal;
  #ifdef ON_BOAT
  vLocal = transformed;
  #endif
}`;
// perturbNormalArb, but the sigma vectors keep their length (height is in metres): H + 0.03 S, vp = -vViewPosition
const BUMP = /* glsl */`
{
  float h = H + 0.03 * S;
  vec2 dHdxy = vec2(dFdx(h), dFdy(h));
  vec3 vp = -vViewPosition;
  vec3 vSigmaX = dFdx(vp), vSigmaY = dFdy(vp), vN = normal;
  vec3 R1 = cross(vSigmaY, vN), R2 = cross(vN, vSigmaX);
  float fDet = dot(vSigmaX, R1) * faceDirection;
  vec3 vGrad = sign(fDet) * (dHdxy.x * R1 + dHdxy.y * R2);
  normal = normalize(abs(fDet) * vN - vGrad);
  normal = normalize(normal + (viewMatrix * vec4(Tn, 0.0)).xyz);
}`;
// snow only, detail 2: a frozen cell hash sparkles toward the moon side
const GLINT = /* glsl */`
if (uDetail > 1.5) {
  vec3 cell = floor(85.0 * vSurfP);
  float glint = step(0.9945, sHash(cell)) * pow(0.5 + 0.5 * sin(40.0 * sHash(cell + 5.0) + dot(normalize(vViewPosition), vec3(37.0, 21.0, 29.0))), 14.0);
  outgoingLight *= 1.0 + 5.0 * glint * smoothstep(11.0, 2.0, length(vViewPosition));
}`;
// light/field.js: the trees' moon shadows, then the light of windows and lamps
const SHADE = 'float shadeK = fieldShade(sp, sn);\nreflectedLight.directDiffuse *= mix(0.12, 1.0, shadeK);\n';
const GLOW = 'reflectedLight.directDiffuse += diffuseColor.rgb * fieldLight(sp, sn);\n';
const SURF_HEAD = 'uniform float uDetail, uAge, uTop;\nvarying vec3 vSurfP;\nvarying vec3 vSurfN;\n#ifdef ON_BOAT\nvarying vec3 vLocal;\n#endif\n';
const SURF_BODY = 'vec3 sp = vSurfP;\nvec3 sn = normalize(vSurfN);\nfloat spx = max(length(dFdx(sp)), length(dFdy(sp)));\nfloat Rr = 1.0;\nvec3 Tn = vec3(0.0);\n';
export function surface(material, kind) {
  const oldCompile = material.onBeforeCompile;
  const oldKey = typeof material.customProgramCacheKey === 'function' ? material.customProgramCacheKey() : '';
  dressed.push(material);
  material.customProgramCacheKey = () => (detail === 0 ? oldKey : `${oldKey}|surface:${kind}${material.userData.lampLit ? '|lampLit' : ''}`);
  material.onBeforeCompile = (parameters, renderer) => {
    if (oldCompile) oldCompile.call(material, parameters, renderer);
    if (detail === 0) return; // the chunk is not compiled at all
    if (kind === 'room') { roomPatch(parameters, material.isMeshBasicMaterial, HELPERS); return; }
    if (BOAT.has(kind)) parameters.defines = { ...parameters.defines, ON_BOAT: 1 };
    parameters.uniforms.uDetail = uDetail;
    parameters.uniforms.uAge = { value: material.userData.age ?? 0.5 };
    parameters.uniforms.uTop = { value: material.userData.top ?? 99 };
    parameters.vertexShader = parameters.vertexShader
      .replace('#include <common>', `#include <common>\n${SURF_HEAD}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n${VERT}`);
    let frag = parameters.fragmentShader
      .replace('#include <common>', `#include <common>\n${SURF_HEAD}${HELPERS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${SURF_BODY}${KINDS[kind]}${WETTED.has(kind) ? WET : ''}${kind === 'spruce' ? '' : 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.60, 0.68, 0.82), S);\n'}`);
    if (kind !== 'spruce') { // lit kinds: settled snow roughens and bumps
      frag = frag
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor * Rr, 0.8, S);')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${BUMP}`)
        .replace('#include <common>', `#include <common>\n${FIELD_GLSL}`)
        .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>\n${SHADE}`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= mix(0.62, 1.0, shadeK);\n${material.userData.lampLit ? '' : GLOW}`);
      Object.assign(parameters.uniforms, field);
    }
    if (kind === 'snow') frag = frag.replace('#include <opaque_fragment>', `${GLINT}\n#include <opaque_fragment>`);
    parameters.fragmentShader = frag;
  };
}
export function setSurfaceDetail(d) {
  const wasZero = detail === 0;
  detail = d; uDetail.value = d;
  if (wasZero !== (d === 0)) for (const m of dressed) m.needsUpdate = true;
}
// Called once in main.js after everything is built: walk the scene, skip the people / boats / bulbs groups, dress every material once.
export function dressScene(scene) {
  const seen = new Set();
  (function walk(node) {
    const n = node.name || '';
    if (n === 'people' || n === 'bulbs') return;
    if (n.startsWith('boat')) { // her own kinds, by name
      node.traverse((o) => { if (BOAT.has(o.material?.name) && !seen.has(o.material)) { seen.add(o.material); surface(o.material, o.material.name); } });
      return;
    }
    const mat = node.material;
    if (mat && !seen.has(mat)) {
      seen.add(mat);
      if (mat.name === 'spruce') surface(mat, 'spruce');
      else if (mat.name === 'room') surface(mat, 'room');
      else if (mat.name === 'packed' || mat.name === 'dock' || mat.name === 'piling') surface(mat, mat.name);
      else if (mat.name in WALL_KINDS) surface(mat, mat.name);
      else if (mat.isMeshStandardMaterial && !mat.transparent) {
        if (SNOW_COLORS.has(mat.color.getHex())) surface(mat, 'snow');
        else if (mat.name === 'stone' || node.name === 'lhRock') surface(mat, 'stone');
        else if (mat.roughness >= 0.8) surface(mat, 'wood');
      }
    }
    for (const child of node.children) walk(child);
  })(scene);
}
