// Falling snow (round 67): three boxes of flakes round the camera, near,
// middle and far, in one draw call. Everything moves in the shader: fall,
// wind, eddies, flutter and tumbling. A flake has no light of its own: it
// shows the moonlit sky, the lamps near it (air/flakeLight.js) and the beam.
import * as THREE from 'three';
import { WIND_GLSL } from './air/wind.js';
import { FLAKE_LIGHT_GLSL, flakeLight } from './air/flakeLight.js';

// box width and height in metres, share of the flakes
const LAYERS = [[12, 9, 0.04], [40, 24, 0.46], [110, 44, 0.50]];

const VERT = /* glsl */`
attribute vec4 aSeed; // xyz place in the box (0..1), w a number of its own
attribute vec2 aBox;  // the box: width, height
uniform float uTime, uHeight, uAmount;
varying vec3 vLight;
varying vec4 vLook;   // tumble (cos, sin), flatness, softness
varying float vAlpha, vOwn;
${WIND_GLSL}
${FLAKE_LIGHT_GLSL}
void main() {
  float own = aSeed.w, big = fract(own * 7.31); // big: 0 a grain, 1 a clump of crystals
  vec3 box = vec3(aBox.x, aBox.y, aBox.x);
  float size = mix(0.012, 0.034, big * big);
  float fall = mix(0.75, 1.55, sqrt(big)) * (0.85 + 0.3 * fract(own * 3.7));
  vec3 p = aSeed.xyz * box;
  p.y -= fall * uTime;
  p.xz += drift(uTime) * (0.85 + 0.3 * fract(own * 5.3));
  p = mod(p - cameraPosition, box) - 0.5 * box; // about the camera, whichever way it goes
  vec3 at = cameraPosition + p;
  at += eddy(at, uTime) * mix(0.10, 0.34, aBox.x / 130.0);
  float beat = uTime * (1.4 + 1.8 * fract(own * 9.1)) + 40.0 * own;
  at.xz += 0.05 * vec2(sin(beat), cos(0.8 * beat)); // it flutters like a leaf
  vec4 mv = viewMatrix * vec4(at, 1.0);
  float d = max(0.05, -mv.z);
  // its true size in pixels, never under two: what a flake lacks in size it loses in strength
  float px = size * projectionMatrix[1][1] * 0.5 * uHeight / d;
  float soft = 0.050 * uHeight * max(0.0, 1.0 / d - 1.0 / 7.0); // out of focus close by
  float shown = max(2.1 * uHeight / 1000.0, sqrt(px * px + soft * soft));
  vec3 edge = 1.0 - smoothstep(0.36, 0.5, abs(p) / box);
  vAlpha = min(1.0, 2.6 * px * px / (shown * shown)) * edge.x * edge.y * edge.z
    * smoothstep(0.5, 1.4, d) * smoothstep(-0.45, 0.4, at.y) * uAmount;
  vAlpha = pow(vAlpha, 0.55) * (1.0 - 0.62 * smoothstep(0.3, 0.95, soft / shown)); // the eye finds a small bright flake sooner than its area says
  float turn = 0.6 * beat + 6.28 * own;
  vLook = vec4(cos(turn), sin(turn), mix(0.42, 1.0, abs(sin(0.7 * beat))), clamp(soft / shown, 0.0, 1.0));
  vOwn = own;
  vLight = flakeColour(at);
  gl_PointSize = shown * 1.25;
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = /* glsl */`
varying vec3 vLight;
varying vec4 vLook;
varying float vAlpha, vOwn;
void main() {
  vec2 q = 2.0 * gl_PointCoord - 1.0;
  q = mat2(vLook.x, -vLook.y, vLook.y, vLook.x) * q;
  q.y /= vLook.z; // seen partly from the side
  float r = length(q), a = atan(q.y, q.x);
  // a ragged clump: arms of uneven length; out of focus it melts into a disc
  float rag = 0.72 + 0.13 * cos(6.0 * a + 9.0 * vOwn) + 0.10 * cos(3.0 * a + 31.0 * vOwn) + 0.05 * cos(11.0 * a);
  float edge = mix(rag, 0.95, vLook.w);
  float alpha = vAlpha * (1.0 - smoothstep(edge * mix(0.35, 0.10, vLook.w), edge, r));
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(vLight, alpha);
}`;

export function createSnowfall({ count = 22000 } = {}) {
  // a fixed, even scatter: the same snow at every load
  const seed = new Float32Array(count * 4), box = new Float32Array(count * 2);
  const part = (v) => v - Math.floor(v);
  for (let i = 0; i < count; i++) {
    const pick = part(i * 0.618034), layer = pick < LAYERS[0][2] ? 0 : pick < LAYERS[0][2] + LAYERS[1][2] ? 1 : 2;
    seed.set([part(0.5 + i * 0.819173), part(0.5 + i * 0.671044), part(0.5 + i * 0.549700), part(i * 0.7548777)], i * 4);
    box.set([LAYERS[layer][0], LAYERS[layer][1]], i * 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  geo.setAttribute('aBox', new THREE.BufferAttribute(box, 2));
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uHeight: { value: 900 }, uAmount: { value: 1 }, ...flakeLight.uniforms },
  });
  const points = new THREE.Points(geo, mat), size = new THREE.Vector2();
  points.frustumCulled = false;
  points.name = 'snowfall';
  points.renderOrder = 7;
  points.onBeforeRender = (renderer) => { mat.uniforms.uHeight.value = renderer.getDrawingBufferSize(size).y; };
  return {
    points, material: mat,
    update(t) { mat.uniforms.uTime.value = t; },
    setQuality(q) { geo.setDrawRange(0, Math.round(count * [0.35, 0.7, 1][q.detail])); },
  };
}
