// picture/finish.js — the last step of the picture, in one pass: exposure,
// the film curve with a soft shoulder for the brightest lights, then the
// colour grade. Replaces OutputPass and the old grade pass.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const FRAG = /* glsl */`
uniform sampler2D tDiffuse;
uniform float uExposure, uTime, uGrade;
varying vec2 vUv;
float hash21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// the film curve (the same ACES fit three.js uses)
vec3 film(vec3 c) {
  c = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * (c / 0.6);
  c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081);
  return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * c, 0.0, 1.0);
}
vec3 toScreen(vec3 c) { return mix(1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))); }
void main() {
  vec3 c = max(texture2D(tDiffuse, vUv).rgb, 0.0) * uExposure;
  // highlight roll-off: the strongest channel bends over, the hue stays, so
  // a lit window is warm glass and not a flat yellow patch
  float top = max(c.r, max(c.g, c.b)), over = max(0.0, top - 0.55);
  c *= (min(top, 0.55) + over / (1.0 + over / 1.7)) / max(top, 1e-4);
  c = toScreen(film(c));
  if (uGrade > 0.0) {
    vec3 g = c;
    float l = dot(g, vec3(0.299, 0.587, 0.114));
    g = mix(vec3(l), g, 0.92 + 0.12 * l);
    // cool in the shadows, warm in the lights, the middle left alone
    g *= mix(vec3(0.955, 0.995, 1.045), vec3(1.0), smoothstep(0.02, 0.22, l));
    g *= mix(vec3(1.0), vec3(1.035, 1.0, 0.955), smoothstep(0.30, 0.80, l));
    g = mix(g, g * g * (3.0 - 2.0 * g), 0.10);
    vec2 q = vUv - 0.5;
    g *= 1.0 - 0.26 * pow(dot(q, q) * 1.55, 1.4);
    c = mix(c, g, uGrade);
  }
  // about one step of noise: no bands in the night sky
  c += (hash21(gl_FragCoord.xy + 91.0 * fract(uTime)) - 0.5) * (1.0 + uGrade) / 255.0;
  gl_FragColor = vec4(c, 1.0);
}`;

export function createFinish() {
  const u = { tDiffuse: { value: null }, uExposure: { value: 1.1 }, uTime: { value: 0 }, uGrade: { value: 1 } };
  const quad = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: u, fragmentShader: FRAG, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  }));
  const pass = new Pass();
  pass.render = (renderer, writeBuffer, readBuffer) => {
    u.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(pass.renderToScreen ? null : writeBuffer);
    quad.render(renderer);
  };
  return { pass, uniforms: u };
}
