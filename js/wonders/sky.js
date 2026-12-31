// wonders/sky.js — a night sky for the rooms that have no roof: a dome with a
// band of far stars, bright ones that twinkle, a moon, northern lights.
import * as THREE from 'three';
import { stuff } from './stuff.js';
import { luck } from './sparks.js';

export function nightSky(s, { r = 62, low = [0.02, 0.045, 0.11], high = [0.003, 0.006, 0.022], milky = 0.5, aurora = 0, moon = null, moonSize = 3.2, stars = 900, floor = -0.1 } = {}) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTime: stuff.time, uLow: { value: new THREE.Vector3(...low) }, uHigh: { value: new THREE.Vector3(...high) }, uMoon: { value: new THREE.Vector3(...(moon ?? [0, -1, 0])).normalize() }, uSize: { value: moon ? moonSize / r : 0 }, uLoud: { value: 0.4 } },
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      varying vec3 vDir; uniform vec3 uLow, uHigh, uMoon; uniform float uTime, uSize, uLoud;
      ${stuff.NOISE}
      void main() {
        vec3 d = normalize(vDir), col = mix(uLow, uHigh, smoothstep(-0.05, 0.65, d.y));
        float band = exp(-pow(dot(d, normalize(vec3(0.55, 0.45, -0.70))) * 3.2, 2.0)), dust = fbm(5.0 * d + 3.0);
        col += ${milky.toFixed(2)} * band * (vec3(0.10, 0.11, 0.20) * smoothstep(0.30, 0.75, dust) + vec3(0.14, 0.07, 0.12) * pow(fbm(9.0 * d), 3.0));
        ${aurora ? `for (int i = 0; i < 3; i++) { // curtains of light that wander
          float k = float(i), a = atan(d.x, -d.z), line = 0.30 + 0.13 * k + 0.10 * sin(a * (2.0 + k) + 0.13 * uTime + 2.0 * k) + 0.05 * sin(a * 7.0 - 0.21 * uTime);
          float up = d.y - line, ray = 0.45 + 0.75 * n3(vec3(normalize(d.xz) * 24.0, 0.15 * uTime + k * 9.0));
          col += ${aurora.toFixed(2)} * (0.55 + 0.9 * uLoud) * smoothstep(-0.02, 0.015, up) * exp(-up * 6.5) * ray * mix(vec3(0.06, 0.75, 0.38), vec3(0.42, 0.16, 0.75), clamp(up * 3.4, 0.0, 1.0)) * (0.5 + 0.5 * sin(a * 2.0 + k * 2.1 + 0.07 * uTime));
        }` : ''}
        if (uSize > 0.0) {
          float m = acos(clamp(dot(d, uMoon), -1.0, 1.0)) / uSize;
          col = mix(vec3(1.55, 1.42, 1.15) * (0.62 + 0.5 * fbm(d * 34.0)), col, smoothstep(0.97, 1.03, m));
          col += vec3(0.20, 0.19, 0.17) * exp(-1.1 * max(0.0, m - 1.0)) * step(1.0, m) + vec3(0.03, 0.04, 0.06) * exp(-0.18 * m);
        }
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32), mat); dome.renderOrder = -2; dome.frustumCulled = false; s.scene.add(dome);
  const random = luck(99), list = [];
  while (list.length < stars) {
    const a = random() * 6.2832, y = floor + (1 - floor) * random(), q = Math.sqrt(1 - y * y), v = 0.35 + 2.6 * random() ** 5, warm = random();
    list.push([0.97 * r * q * Math.sin(a), 0.97 * r * y, 0.97 * r * q * Math.cos(a), 0.10 + 0.34 * random() ** 4, v * (0.8 + 0.5 * warm), v, v * (1.35 - 0.5 * warm)]);
  }
  const points = s.sparks(list, { blink: 0.55, speed: 1.7 });
  s.live.push((now) => { mat.uniforms.uLoud.value = now.music.loud; dome.position.set(now.me.x, 0, now.me.z); points.position.copy(dome.position); });
  return { dome, points };
}
