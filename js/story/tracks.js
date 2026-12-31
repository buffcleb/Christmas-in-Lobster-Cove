// story/tracks.js — what wheels leave in the snow: two pressed ruts with the
// tyre's pattern, lying just over the drifts. A path is a list of [x, z].
import * as THREE from 'three';
import { driftHeight } from '../snowDrifts.js';
import { snowNoise } from '../snowShapes.js';

const HALF = 0.105; // half a tyre

export function tyreTracks(scene, paths) {
  const pos = [], uv = [], idx = [];
  for (const path of paths) {
    const curve = new THREE.CatmullRomCurve3(path.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    const L = curve.getLength(), n = Math.ceil(L / 0.22), p = new THREE.Vector3(), t = new THREE.Vector3();
    for (const side of [-0.72, 0.72]) for (let i = 0; i <= n; i++) {
      curve.getPointAt(i / n, p); curve.getTangentAt(i / n, t);
      const wander = side + 0.05 * (snowNoise(0.6 * i * 0.22, side * 9) - 0.5), b = pos.length / 3;
      for (const e of [-HALF, HALF]) {
        const x = p.x - t.z * (wander + e), z = p.z + t.x * (wander + e);
        pos.push(x, driftHeight(x, z) + 0.022, z); uv.push(e / HALF, i / n * L);
      }
      if (i) idx.push(b - 2, b - 1, b, b, b - 1, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vT; void main() { vT = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
varying vec2 vT;
float h(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
void main() {
  float edge = 1.0 - smoothstep(0.72, 1.0, abs(vT.x));
  float bars = sin(6.2832 * (vT.y * 11.0 + 0.55 * abs(vT.x))), px = fwidth(vT.y * 11.0);
  float tread = mix(smoothstep(-0.2, 0.4, bars), 0.55, smoothstep(0.25, 0.9, px));
  float i = floor(vT.y * 1.3), f = fract(vT.y * 1.3);
  float filled = mix(h(i), h(i + 1.0), f * f * (3.0 - 2.0 * f)); // new snow fills some of it
  gl_FragColor = vec4(0.020, 0.036, 0.085, edge * (0.20 + 0.34 * tread) * (0.45 + 0.55 * filled));
}` }));
  mesh.name = 'tyreTracks'; mesh.renderOrder = 1; scene.add(mesh);
  return mesh;
}
