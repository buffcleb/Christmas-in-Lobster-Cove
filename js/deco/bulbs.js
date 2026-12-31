// deco/bulbs.js — real bulbs for a close look: a moulded socket and a glass
// bulb on a visible wire. Far off, lights.js draws every bulb as a round bead;
// inside `reach` metres the bead shrinks away and these take its place. One
// instanced mesh holds only the nearest bulbs, so the cost has a ceiling.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bulbKind, chance } from './hang.js';

const CAP = 700, REACH = 14, WIRES = 30;

// the bulb hangs down from y 0.75 to -0.75 (1 = the bulb's length); aRow.z is
// 0 on the socket, 1 on the glass; aRound is the radius of a globe there
function bulbGeometry(sides = 9) {
  const rows = [[0.75, 0.0, 0.0, 0], [0.75, 0.16, 0.13, 0], [0.30, 0.19, 0.15, 0], [0.27, 0.15, 0.13, 0],
    [0.27, 0.15, 0.13, 1], [0.12, 0.25, 0.30, 1], [-0.08, 0.27, 0.42, 1], [-0.30, 0.215, 0.44, 1], [-0.50, 0.13, 0.33, 1], [-0.64, 0.05, 0.16, 1], [-0.70, 0, 0, 1]];
  const pos = [], extra = [], index = [];
  for (const [y, cone, globe, part] of rows) for (let i = 0; i <= sides; i++) {
    const a = i / sides * Math.PI * 2;
    pos.push(Math.cos(a), y, Math.sin(a)); extra.push(cone, globe, part);
  }
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < sides; i++) {
    const a = r * (sides + 1) + i, b = a + sides + 1;
    index.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aRow', new THREE.Float32BufferAttribute(extra, 3));
  g.setIndex(index);
  return g;
}

const VERT = /* glsl */`
attribute vec3 aRow, aAt, aColor;
attribute vec4 aLook; // size, roundness, two chances
varying vec3 vC, vN, vV;
varying float vPart;
void main() {
  float r = mix(aRow.x, aRow.y, aLook.y);
  vec3 p = vec3(position.x * r, position.y, position.z * r) * aLook.x * 1.2;
  vec3 n = normalize(vec3(position.x, 0.9 * (position.y + 0.12) * step(0.5, aRow.z), position.z));
  // most hang down; a few were clipped on crooked
  float lean = (0.12 + 0.5 * aLook.z * aLook.z) * (aLook.w > 0.88 ? 2.4 : 1.0), way = 6.283 * aLook.w * 7.0;
  float c = cos(lean), s = sin(lean); mat2 R = mat2(c, s, -s, c);
  p.xy = R * p.xy; n.xy = R * n.xy;
  c = cos(way); s = sin(way); R = mat2(c, s, -s, c);
  p.xz = R * p.xz; n.xz = R * n.xz;
  vec4 mv = modelViewMatrix * vec4(aAt + p, 1.0);
  vC = aColor; vPart = aRow.z; vV = -mv.xyz;
  vN = normalMatrix * n;
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */`
varying vec3 vC, vN, vV;
varying float vPart;
void main() {
  vec3 n = normalize(vN), v = normalize(vV);
  float f = abs(dot(n, v)), up = 0.5 + 0.5 * (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).y * n.y;
  vec3 c;
  if (vPart < 0.5) c = vec3(0.016, 0.035, 0.022) * (0.5 + up) + vC * 0.03;
  else {
    // painted glass: hottest where the filament shows through, deeper at the rim
    float lit = max(vC.r, max(vC.g, vC.b));
    c = vC * (0.6 + 1.5 * f * f) + vec3(lit) * 0.8 * pow(f, 7.0);
    c += vec3(0.020, 0.024, 0.032) * up + vec3(0.10, 0.13, 0.19) * pow(1.0 - f, 3.0);
  }
  gl_FragColor = vec4(c, 1.0);
}`;

// lines: [{ zone, wire: [Vector3] }]; bead: the uniform { value } of lights.js
export function createBulbHardware({ bulbs, posArr, colorArr, lines, bead }) {
  const group = new THREE.Group(); group.name = 'bulbHardware';
  const N = bulbs.length, geo = bulbGeometry(), list = new Int32Array(CAP);
  const attr = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(CAP * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
  const at = attr(3), col = attr(3), look = attr(4), looks = new Float32Array(N * 4);
  geo.setAttribute('aAt', at); geo.setAttribute('aColor', col); geo.setAttribute('aLook', look);
  for (let i = 0; i < N; i++) looks.set([...bulbKind(bulbs[i].zone), chance(i, 3), chance(i, 7)], i * 4);
  const glass = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG }));
  glass.frustumCulled = false; glass.name = 'bulbGlass'; glass.layers.set(1);
  group.add(glass);

  // wires: thin square tubes, one mesh a zone, drawn only from close by
  const wires = [], mat = new THREE.MeshStandardMaterial({ color: 0x18261c, roughness: 0.7, name: 'wire' });
  const tubes = new Map();
  for (const { zone, wire } of lines) {
    if (zone.startsWith('boat') || zone === 'seawall') continue; // rigged elsewhere
    if (!tubes.has(zone)) tubes.set(zone, []);
    tubes.get(zone).push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wire), wire.length * 2, 0.006, 4));
  }
  for (const [zone, parts] of tubes) {
    const m = new THREE.Mesh(mergeGeometries(parts), mat);
    m.geometry.computeBoundingSphere(); m.name = `wire:${zone}`; m.layers.set(1);
    parts.forEach((p) => p.dispose());
    wires.push(m); group.add(m);
  }

  let reach = REACH, tick = 0, n = 0, on = true;
  function pick(camera) {
    const { x, y, z } = camera.position, r2 = reach * reach;
    let k = 0;
    for (let i = 0; i < N; i++) {
      const dx = posArr[i * 3] - x, dy = posArr[i * 3 + 1] - y, dz = posArr[i * 3 + 2] - z;
      if (dx * dx + dy * dy + dz * dz < r2 && k++ < CAP) list[k - 1] = i;
    }
    if (k > CAP) { reach *= 0.85; return pick(camera); } // a crowd: only the closest
    reach = Math.min(REACH, reach * 1.02);
    n = k;
    for (let j = 0; j < n; j++) for (let c = 0; c < 4; c++) look.array[j * 4 + c] = looks[list[j] * 4 + c];
    look.needsUpdate = true;
    for (const w of wires) {
      const s = w.geometry.boundingSphere;
      w.visible = s.center.distanceTo(camera.position) - s.radius < WIRES;
    }
  }
  return {
    group,
    setQuality(level) {
      on = level.detail > 0; tick = 0;
      glass.visible = on; if (!on) { bead.value = 0; wires.forEach((w) => { w.visible = false; }); }
    },
    update(camera) {
      if (!on) return;
      if (tick++ % 6 === 0) pick(camera);
      bead.value = reach; geo.instanceCount = n; glass.visible = n > 0;
      for (let j = 0; j < n; j++) {
        const i = list[j] * 3, k = j * 3, off = looks[list[j] * 4 + 2] > 0.975 ? 0 : 1; // a few are burnt out
        for (let c = 0; c < 3; c++) { at.array[k + c] = posArr[i + c]; col.array[k + c] = colorArr[i + c] * off; }
      }
      at.needsUpdate = col.needsUpdate = true;
    },
  };
}
