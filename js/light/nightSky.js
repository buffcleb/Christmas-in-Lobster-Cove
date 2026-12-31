// light/nightSky.js — the light that comes from the sky itself: a small copy
// of the night (deep blue above, paler at the horizon, a broad glow round the
// moon, snow below) baked once into an environment map. It gives every lit
// material a soft direction to its shade and a faint gleam on glass, ice and
// wet stone. Quality low keeps the plain ambient light instead.
import * as THREE from 'three';

const VERT = 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const FRAG = /* glsl */`
uniform vec3 uMoon;
varying vec3 vD;
void main() {
  vec3 d = normalize(vD);
  vec3 sky = mix(vec3(0.030, 0.044, 0.085), vec3(0.052, 0.078, 0.135), pow(1.0 - max(d.y, 0.0), 2.0));
  float m = max(dot(d, uMoon), 0.0);
  sky += vec3(0.36, 0.42, 0.55) * pow(m, 24.0) + vec3(0.050, 0.062, 0.090) * pow(m, 3.0);
  vec3 snow = vec3(0.030, 0.040, 0.066); // moonlight thrown back up
  gl_FragColor = vec4(0.62 * mix(snow, sky, smoothstep(-0.06, 0.06, d.y)), 1.0);
}`;

export function bakeNightSky(renderer, moonDir) {
  const small = new THREE.Scene();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, vertexShader: VERT, fragmentShader: FRAG, uniforms: { uMoon: { value: moonDir } } }));
  small.add(ball);
  const maker = new THREE.PMREMGenerator(renderer);
  const map = maker.fromScene(small).texture;
  maker.dispose(); ball.geometry.dispose(); ball.material.dispose();
  return map;
}
