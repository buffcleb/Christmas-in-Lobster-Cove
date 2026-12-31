// lens.js (round 39): the depth-aware miniature lens — sharp at ONE
// distance, nearer and farther things soften. The blur draws at HALF size
// (full size halves the frame rate): SHRINK writes min(colour, 6) plus the
// pixel's distance, GATHER gathers taps only where the circle of confusion
// is wide, BLEND mixes the sharp picture back over the soft one.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export function createLens(composer, camera) {
  const u = {
    tSharp: { value: null }, tDepth: { value: null }, tHalf: { value: null },
    uAspect: { value: 1 }, uNear: { value: 0.1 }, uFar: { value: 100 },
    uFocus: { value: 60 }, uPixel: { value: 0.002 }, uAmount: { value: 1 },
  };
  const VERT = `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0., 1.);
    }`;
  const HEAD = `
    uniform sampler2D tSharp;
    uniform sampler2D tDepth;
    uniform sampler2D tHalf;
    uniform float uAspect;
    uniform float uNear;
    uniform float uFar;
    uniform float uFocus;
    uniform float uPixel;
    uniform float uAmount;
    varying vec2 vUv;
    // metres at this pixel
    float dist(vec2 uv) {
      return uNear * uFar / (uFar - texture2D(tDepth, uv).r * (uFar - uNear));
    }
    // blur radius as a part of the picture's height; c < 0 near, > 0 far
    float blur(float d) {
      float c = 1. - uFocus / d;
      return uAmount * (c < 0. ? .0055 * (1. - exp(-.5 * max(0., -c - .15))) : .009 * smoothstep(.12, .95, c) * (1. - smoothstep(170., 230., d) * step(uAmount, .99)));
    }`;
  const SHRINK = HEAD + `
    void main() {
      gl_FragColor = vec4(min(texture2D(tSharp, vUv).rgb, vec3(6.)), dist(vUv));
    }`;
  const GATHER = HEAD + `
    void main() {
      vec4 c0 = texture2D(tHalf, vUv);
      vec3 sum = c0.rgb;
      float r0 = blur(c0.a);
      float n = 1.;
      float near = 0.;
      for (int i = 1; i <= 47; i++) {
        float a = float(i) * 2.39996;
        float r = sqrt(float(i) / 48.) * .009 * uAmount;
        vec4 s = texture2D(tHalf, vUv + vec2(cos(a) / uAspect, sin(a)) * r);
        float b = blur(s.a);
        if (s.a > c0.a) b = min(b, 2. * r0); // beyond the centre: bleed cap
        float w = smoothstep(r - uPixel, r + uPixel, b);
        sum += mix(sum / n, s.rgb, w);
        if (s.a < uFocus && s.a < c0.a * .9) near += w;
        n += 1.;
      }
      gl_FragColor = vec4(sum / n, min(1., 2.5 * near / n));
    }`;
  const BLEND = HEAD + `
    void main() {
      vec4 sharp = texture2D(tSharp, vUv);
      vec4 soft = texture2D(tHalf, vUv);
      float m = max(smoothstep(.3 * uPixel, 1.5 * uPixel, blur(dist(vUv))), soft.a);
      gl_FragColor = vec4(mix(sharp.rgb, soft.rgb, m), 1.);
    }`;
  const material = (frag) => new THREE.ShaderMaterial({
    uniforms: u, depthTest: false, depthWrite: false,
    vertexShader: VERT, fragmentShader: frag,
  });
  const small = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  const soft = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  const quads = [material(SHRINK), material(GATHER), material(BLEND)].map((m) => new FullScreenQuad(m));
  const pass = new Pass();
  pass.enabled = false;
  pass.setSize = (w, h) => {
    small.setSize(Math.ceil(w / 2), Math.ceil(h / 2));
    soft.setSize(Math.ceil(w / 2), Math.ceil(h / 2));
  };
  pass.render = (renderer, writeBuffer, readBuffer) => {
    u.tSharp.value = readBuffer.texture;
    u.tDepth.value = readBuffer.depthTexture;
    u.uAspect.value = camera.aspect;
    u.uNear.value = camera.near;
    u.uFar.value = camera.far;
    u.uPixel.value = 1 / small.height;
    u.tHalf.value = null;
    renderer.setRenderTarget(small);
    quads[0].render(renderer);
    u.tHalf.value = small.texture;
    renderer.setRenderTarget(soft);
    quads[1].render(renderer);
    renderer.setRenderTarget(pass.renderToScreen ? null : writeBuffer);
    u.tHalf.value = soft.texture;
    quads[2].render(renderer);
  };
  // amount 1 is the miniature look (key B), about 0.4 an ordinary camera lens
  function set(amount) { pass.enabled = amount > 0; u.uAmount.value = amount; }
  // focus follows the shot's look-at point: a cut snaps, a drift eases
  let sharpAt = 0;
  function update(point, dt) {
    const d = Math.max(1.5, camera.position.distanceTo(point));
    if (!sharpAt || Math.abs(Math.log(d / sharpAt)) > .5) sharpAt = d;
    else sharpAt += (d - sharpAt) * Math.min(1, dt * 4);
    u.uFocus.value = sharpAt;
  }
  return {
    pass, uniforms: u,
    get enabled() { return pass.enabled; },
    set,
    update,
  };
}
