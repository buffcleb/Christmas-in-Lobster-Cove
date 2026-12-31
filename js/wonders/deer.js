// wonders/deer.js — a reindeer that stands, breathes and turns its head to
// whoever comes near. Antlers and harness are those of the team
// (santa/deer.js), the skin is its own (deerBody.js). nose: Rudolph.
import * as THREE from 'three';
import { createKit } from '../harbor/kit.js';
import { deerBody } from '../santa/deer.js';
import { deerSkin } from './deerBody.js';
import { stuff } from './stuff.js';

let shared = null;
export function standingDeer(s, x, y, z, ry, size = 1, seed = 0, { nose = false, harness = false } = {}) {
  if (shared?.scene !== s.scene) { // one shape for all of a room, in two parts: the body, and the head with its neck
    const kit = createKit(), whole = new THREE.Group(), mats = { eye: stuff('plain', { roughness: 0.12 }), horn: stuff('timber', { roughness: 0.7 }), strap: stuff('plain', { roughness: 0.5 }), brass: stuff('plain', { roughness: 0.25, metalness: 1 }) };
    deerBody({ add: (name, ...rest) => { if (name !== 'fur') kit.add(name, ...rest); } }); // antlers and harness; the skin is new
    for (const k of [-1, 1]) kit.add('eye', new THREE.SphereGeometry(0.019, 16, 12), 0x070504, 0.965, 0.538, k * 0.064);
    kit.build(whole, mats, 'deer');
    const skin = new THREE.Mesh(deerSkin(), stuff('plain', { roughness: 0.88 })); skin.name = 'deer:fur'; whole.add(skin);
    shared = { scene: s.scene, whole };
  }
  const g = new THREE.Group(), turn = { value: 0 }, lift = { value: 0 }; g.position.set(x, y + 0.985 * size, z); g.rotation.y = ry; g.scale.setScalar(size); s.scene.add(g);
  for (const m of shared.whole.children) {
    if (!harness && /strap|brass/.test(m.name)) continue;
    const mat = m.material.clone(), old = m.material.onBeforeCompile; // the head turns in the shader, softly from the shoulder on
    mat.onBeforeCompile = (p, r) => { old?.call(mat, p, r); p.uniforms.uTurn = turn; p.uniforms.uLift = lift; p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTurn, uLift;\nvec3 nod(vec3 q, float w) { float a = uTurn * w, b = uLift * w; q.xy = mat2(cos(b), sin(b), -sin(b), cos(b)) * q.xy; q.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * q.xz; return q; }').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nfloat nw = smoothstep(0.42, 0.86, position.x + 0.55 * position.y - 0.05) * step(-0.05, position.y); objectNormal = nod(objectNormal, nw);').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat hw = smoothstep(0.42, 0.86, position.x + 0.55 * position.y - 0.05) * step(-0.05, position.y); transformed = nod(transformed - vec3(0.45, 0.1, 0.0), hw) + vec3(0.45, 0.1, 0.0);'); };
    mat.customProgramCacheKey = () => `deer:${m.name}`; const one = new THREE.Mesh(m.geometry, mat); one.castShadow = one.receiveShadow = true; one.frustumCulled = false; g.add(one);
  }
  const at = new THREE.Vector3(), red = nose ? s.put(new THREE.SphereGeometry(0.064, 18, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 0.25, 0.14), toneMapped: false }), 1.225, 0.405, 0, g) : null, glow = nose ? s.lamp(0xff3018, 2.2, 0, 0, 0, 5) : null; let a = 0, b = 0;
  return { x, z, update(now) {
    const dx = now.me.x - x, dz = now.me.z - z, d = Math.hypot(dx, dz), wish = Math.atan2(-dz, dx) - ry, w = Math.atan2(Math.sin(wish), Math.cos(wish)), idle = 0.45 * Math.sin(0.23 * now.t + 2.3 * seed) * Math.sin(0.11 * now.t + seed);
    a += ((d < 7 ? Math.max(-1.15, Math.min(1.15, w)) : idle) - a) * Math.min(1, 1.8 * now.dt); b += ((d < 7 ? 0.12 : -0.15 + 0.25 * Math.sin(0.17 * now.t + 1.7 * seed)) - b) * Math.min(1, 1.5 * now.dt); turn.value = a; lift.value = b; g.scale.set(size, size * (1 + 0.006 * Math.sin(1.7 * now.t + seed)), size);
    if (red) { const px = 1.225 - 0.45, py = 0.305, qx = px * Math.cos(b) - py * Math.sin(b), qy = px * Math.sin(b) + py * Math.cos(b); red.position.set(0.45 + qx * Math.cos(a), 0.1 + qy, -qx * Math.sin(a)); red.getWorldPosition(at); glow.position.copy(at); glow.position.y += 0.1; }
  } };
}
