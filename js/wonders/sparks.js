// wonders/sparks.js — many small lights in one draw: candle flames, fairy
// lights, stars, fireflies, falling snow. list: [x, y, z, size in metres,
// r, g, b]. move: a line of GLSL that shifts p by time t and the spark's own
// number k (0..1); blink: how much each one flickers;
// air: they float about, and one that comes too near the eye fades.
import * as THREE from 'three';

export function sparks(list, { move = '', blink = 0.25, speed = 3, hard = 0, add = true, air = false } = {}) {
  const n = list.length, at = new Float32Array(n * 3), col = new Float32Array(n * 3), kind = new Float32Array(n * 2);
  list.forEach((s, i) => { at.set(s.slice(0, 3), i * 3); kind.set([s[3], (i * 0.61803) % 1], i * 2); col.set(s.slice(4, 7), i * 3); });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(at, 3));
  geo.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aKind', new THREE.BufferAttribute(kind, 2));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { uTime: { value: 0 }, uPx: sparks.px, uGain: { value: 1 } },
    vertexShader: /* glsl */`
      attribute vec3 aCol; attribute vec2 aKind;
      uniform float uTime, uPx, uGain;
      varying vec3 vCol;
      void main() {
        vec3 p = position; float t = uTime, k = aKind.y;
        ${move}
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float s = aKind.x * uPx / max(0.05, -mv.z);
        vCol = aCol * uGain * (1.0 - ${blink.toFixed(2)} * (0.5 + 0.5 * sin(${speed.toFixed(2)} * t * (0.7 + 0.6 * k) + 80.0 * k))) * min(1.0, s * s / 2.2)${air ? ' * (1.0 - smoothstep(14.0, 50.0, s))' : ''};
        gl_PointSize = clamp(s, 1.5, 220.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vCol;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        if (r > 1.0) discard;
        float a = mix(exp(-r * r * 9.0) + 0.30 * exp(-r * r * 2.4) * (1.0 - r), 1.0 - smoothstep(0.55, 1.0, r), ${hard.toFixed(2)});
        gl_FragColor = vec4(vCol * ${add ? 'a' : '1.0'}, a);
      }`,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.update = (t) => { mat.uniforms.uTime.value = t; };
  points.gain = (v) => { mat.uniforms.uGain.value = v; };
  return points;
}
sparks.px = { value: 900 }; // pixels a metre covers at one metre's distance

// always the same luck
export function luck(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
