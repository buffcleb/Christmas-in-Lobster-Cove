// light/ao.js — ambient occlusion: corners, joints and the foot of things
// see less sky, so they get darker. Worked out at half size or less from the depth
// picture alone, smoothed, then multiplied over the scene BEFORE the bloom.
// Bright pixels (bulbs, windows, lit snow) keep their light.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const HEAD = /* glsl */`
uniform sampler2D tScene, tDepth, tAO;
uniform vec2 uHalf, uStep; // half the view at 1 m; one point of the small picture
uniform float uNear, uFar;
uniform vec3 uMoon; // towards the moon, seen from the camera
uniform float uCorner, uContact;
varying vec2 vUv;
// always the middle of a point of the depth picture: this one is half as fine,
// its points lie on the borders, and flat walls got stripes there
vec2 mid(vec2 uv) { vec2 s = vec2(textureSize(tDepth, 0)); return (floor(uv * s + 0.25) + 0.5) / s; }
float dist(vec2 uv) { return uNear * uFar / (uFar - texture2D(tDepth, uv).r * (uFar - uNear)); }
vec3 at(vec2 uv) { uv = mid(uv); float d = dist(uv); return vec3((uv * 2.0 - 1.0) * uHalf * d, -d); }`;
const SHADE = HEAD + /* glsl */`
void main() {
  vec3 p = at(vUv);
  float d = -p.z;
  float lum = dot(min(texture2D(tScene, vUv).rgb, vec3(4.0)), vec3(0.3, 0.59, 0.11));
  if (d > 90.0) { gl_FragColor = vec4(1.0, d, lum, 1.0); return; }
  // the surface's direction from its nearer neighbours, so edges stay clean
  vec3 r = at(vUv + vec2(uStep.x, 0.0)) - p, l = p - at(vUv - vec2(uStep.x, 0.0));
  vec3 u = at(vUv + vec2(0.0, uStep.y)) - p, b = p - at(vUv - vec2(0.0, uStep.y));
  vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(b.z) ? u : b));
  float reach = 0.75 + 0.014 * d; // metres
  float turn = 6.2832 * fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584))));
  float sum = 0.0;
  for (int i = 0; i < 12; i++) {
    float k = (float(i) + 0.5) / 12.0, a = turn + float(i) * 2.39996;
    vec2 o = vec2(cos(a), sin(a)) * sqrt(k) * min(reach / d, 0.25) / uHalf * 0.5;
    vec3 v = at(vUv + o) - p;
    float q = dot(v, v);
    sum += max(0.0, dot(v, n) - 0.012 - 0.0018 * d) / (sqrt(q) + 0.02) * max(0.0, 1.0 - q / (reach * reach * 2.0));
  }
  float ao = 1.0 / (1.0 + 9.0 * uCorner * sum / 12.0);
  // contact shadow: a short walk towards the moon; something close in front
  // of the way keeps its light off, right up to the foot of the thing
  if (uContact > 0.0 && d < 60.0 && dot(n, uMoon) > 0.05) {
    float far = 0.30 + 0.010 * d, hit = 0.0;
    for (int i = 0; i < 8; i++) {
      float k = (float(i) + fract(turn)) / 8.0;
      vec3 q = p + n * (0.012 + 0.0012 * d) + uMoon * far * (k * k + 0.02);
      vec2 uv = q.xy / (-q.z * uHalf) * 0.5 + 0.5;
      float gap = -q.z - dist(uv);
      if (gap > 0.004 + 0.0008 * d && gap < 0.25 + 0.01 * d) hit = max(hit, 1.0 - k * k);
    }
    ao *= 1.0 - 0.60 * uContact * hit * (1.0 - smoothstep(40.0, 60.0, d));
  }
  gl_FragColor = vec4(ao, d, lum, 1.0);
}`;
const JOIN = HEAD + /* glsl */`
void main() {
  float d = dist(vUv), sum = 0.0, n = 0.0, lum = 0.0;
  for (int y = -2; y <= 1; y++) for (int x = -2; x <= 1; x++) {
    vec3 s = texture2D(tAO, vUv + (vec2(x, y) + 0.5) * uStep).rgb;
    float w = max(0.001, 1.0 - abs(s.g - d) / (0.04 * d + 0.1));
    sum += s.r * w; n += w; lum += s.b / 16.0;
  }
  float ao = mix(sum / n, 1.0, max(smoothstep(0.35, 0.9, lum), smoothstep(50.0, 90.0, d)));
  gl_FragColor = vec4(mix(vec3(0.03, 0.05, 0.09), vec3(1.0), ao), 1.0); // never quite black
}`;

export function createAO(composer, camera) {
  const u = {
    tScene: { value: null }, tDepth: { value: null }, tAO: { value: null },
    uHalf: { value: new THREE.Vector2() }, uStep: { value: new THREE.Vector2() },
    uNear: { value: 0.1 }, uFar: { value: 100 },
    uMoon: { value: new THREE.Vector3() }, uCorner: { value: 1 }, uContact: { value: 1 },
  };
  const quad = (fragmentShader, more) => new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: u, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false, ...more }));
  const shade = quad(SHADE);
  const join = quad(JOIN, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor });
  const make = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  const small = make();
  const moon = new THREE.Vector3(0, 0.4, 0.9); // main.js sets where the moonlight comes from
  const pass = new Pass();
  pass.enabled = false; pass.needsSwap = false;
  pass.setSize = (w, h) => {
    const k = h > 1300 ? 3 : 2; // a third of the size is plenty on a very large picture
    small.setSize(Math.ceil(w / k), Math.ceil(h / k));
    u.uStep.value.set(k / w, k / h);
  };
  pass.render = (renderer, writeBuffer, readBuffer) => {
    u.uMoon.value.copy(moon).transformDirection(camera.matrixWorldInverse);
    const t = Math.tan(camera.fov * Math.PI / 360);
    u.uHalf.value.set(t * camera.aspect, t);
    u.uNear.value = camera.near; u.uFar.value = camera.far;
    u.tDepth.value = readBuffer.depthTexture;
    u.tScene.value = readBuffer.texture; u.tAO.value = null;
    renderer.setRenderTarget(small);
    shade.render(renderer);
    u.tScene.value = null; u.tAO.value = small.texture;
    renderer.setRenderTarget(readBuffer);
    const clear = renderer.autoClear;
    renderer.autoClear = false; // multiply over the scene, do not wipe it
    join.render(renderer);
    renderer.autoClear = clear;
  };
  // the scene's depth is kept as a picture while this or the lens needs it
  let kept = false;
  function set(corners, contact, lensNeedsDepth) {
    pass.enabled = corners > 0 || contact > 0;
    u.uCorner.value = corners; u.uContact.value = contact;
    const keep = pass.enabled || lensNeedsDepth;
    if (keep === kept) return;
    kept = keep;
    for (const rt of [composer.renderTarget1, composer.renderTarget2]) {
      if (rt.depthTexture) rt.depthTexture.dispose();
      rt.depthTexture = keep ? new THREE.DepthTexture(rt.width, rt.height, THREE.UnsignedIntType) : null;
      rt.dispose();
    }
  }
  return { pass, uniforms: u, set, moon };
}
