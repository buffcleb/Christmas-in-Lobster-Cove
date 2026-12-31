// light/halos.js — the glow of cold air round a lamp. One instanced quad per
// lamp, always facing the camera, added to the picture; a lamp that stands on
// a post also shines a faint cone down to the snow. Off at quality low.
import * as THREE from 'three';
import { POSTS, LAMP } from './sources.js';
import { LH, LANTERN } from '../lighthouse/defs.js';

// x, y, z, radius, strength
export const LAMPS = [
  ...POSTS.map(([x, y, z, s]) => [x, y, z, 0.24 * s, 0.05 * s]),
  [25.72, 1.95, -4.7, 0.7, 0.16], [13.22, 1.95, -3.1, 0.7, 0.16], [-11.28, 1.95, 0.9, 0.7, 0.16], [0, 2.95, 15, 1.0, 0.2],
  [-21.55, 3.3, -22.5, 1.3, 0.24], [-21.55, 3.3, -31.5, 1.3, 0.24], [-15.95, 3.3, -27, 1.3, 0.24],
  [LH.x, LANTERN.lensY, LH.z, 5.5, 0.5],
];
// the light the cold air holds over the busiest places: wide and very faint
const GLOWS = [[0, 3.4, 5, 10, 0.16], [0, 5, 15.4, 5, 0.16], [-12.6, 2.6, -1.5, 6, 0.12], [25, 3, -5.5, 6, 0.10], [-18.5, 2.4, -14, 6, 0.10]];

const VERT = /* glsl */`
attribute vec4 aAt;
attribute float aK;
varying vec2 vQ;
varying float vK, vCone;
uniform float uTime;
void main() {
  vQ = position.xy * 2.0;
  vCone = position.z;
  // drifting snow and frost: the glow is never quite still
  vK = aK * (1.0 + 0.10 * sin(1.1 * uTime + 3.7 * aAt.x) + 0.06 * sin(2.3 * uTime + aAt.z));
  vec4 mv;
  if (vCone > 0.5) { // the cone: upright, turned to the camera about the post
    vec3 side = normalize(vec3(cameraPosition.z - aAt.z, 0.0, aAt.x - cameraPosition.x));
    float down = 0.5 - position.y;
    mv = viewMatrix * vec4(aAt.xyz + side * position.x * (0.3 + 3.4 * down) - vec3(0.0, down * (aAt.y - 0.05), 0.0), 1.0);
    if (aAt.y > 3.0 || aAt.w < 1.05) mv = vec4(0.0, 0.0, 1.0, 1.0);
  } else {
    mv = viewMatrix * vec4(aAt.xyz, 1.0);
    mv.xy += position.xy * 2.0 * aAt.w;
    mv.xyz *= 1.0 - 0.25 / max(1.0, -mv.z); // just in front of its own lamp
  }
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */`
uniform vec3 uColor;
varying vec2 vQ;
varying float vK, vCone;
void main() {
  float a;
  if (vCone > 0.5) {
    float down = clamp(0.5 - 0.5 * vQ.y, 0.0, 1.0);
    a = 0.16 * pow(max(0.0, 1.0 - vQ.x * vQ.x), 2.0) * pow(1.0 - down, 1.5) * smoothstep(0.0, 0.08, down);
  } else {
    float r = length(vQ);
    if (r > 1.0) discard;
    a = 0.10 * (1.0 / (r + 0.07) - 1.0 / 1.07) * (1.0 - r); // light scattered on the way: about 1 / r
  }
  gl_FragColor = vec4(uColor * a * vK, 1.0);
}`;

export function buildHalos(scene) {
  const ALL = [...LAMPS, ...GLOWS];
  const geo = new THREE.InstancedBufferGeometry();
  const quad = (z) => [-0.5, -0.5, z, 0.5, -0.5, z, 0.5, 0.5, z, -0.5, 0.5, z];
  geo.setAttribute('position', new THREE.Float32BufferAttribute([...quad(0), ...quad(1)], 3));
  geo.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  geo.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(ALL.flatMap((l) => l.slice(0, 4))), 4));
  geo.setAttribute('aK', new THREE.InstancedBufferAttribute(new Float32Array(ALL.map((l) => l[4])), 1));
  geo.instanceCount = ALL.length;
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(...LAMP) } }, vertexShader: VERT, fragmentShader: FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  }));
  mesh.name = 'halos'; mesh.frustumCulled = false; mesh.renderOrder = 6;
  scene.add(mesh);
  return { mesh, update: (t) => { mesh.material.uniforms.uTime.value = t; }, setQuality: (q) => { mesh.visible = q.detail > 0; } };
}
