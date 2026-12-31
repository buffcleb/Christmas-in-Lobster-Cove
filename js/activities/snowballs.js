// activities/snowballs.js — a thrown snowball: weight, an arc, and what it
// meets on its way: a target, somebody's coat, anything the walking map knows
// to be solid, or the harbour. It ends in a puff of loose snow.
import * as THREE from 'three';
import { makeGlowTexture } from '../environment.js';

const BALLS = 10, G = 9.8, FAST = 15, FAR = 7, R = 0.052, STEP = 0.05; // metres, seconds
const PUFFS = 8, BITS = 26, LIFE = 0.75, SEA = -0.45;

export function createSnowballs({ scene, solid, people = () => [], targets, sounds, onLand = () => {} }) {
  const balls = Array.from({ length: BALLS }, () => ({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3(), t: 0 })), M = new THREE.Matrix4();
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(R, 2), new THREE.MeshStandardMaterial({ color: 0xeef4ff, roughness: 0.95, emissive: 0x8fa0c0, emissiveIntensity: 0.25 }), BALLS);
  mesh.name = 'pastime:balls'; mesh.frustumCulled = false; mesh.layers.set(1); mesh.count = 0;
  const N = PUFFS * BITS, pos = new THREE.BufferAttribute(new Float32Array(N * 3), 3), col = new THREE.BufferAttribute(new Float32Array(N * 4).fill(1), 4), speed = new Float32Array(N * 3);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', pos); geo.setAttribute('color', col);
  const dust = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.085, map: makeGlowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)'), vertexColors: true, transparent: true, depthWrite: false }));
  dust.name = 'pastime:dust'; dust.frustumCulled = false; dust.layers.set(1); dust.visible = false;
  scene.add(mesh, dust);
  const ages = new Float32Array(PUFFS).fill(LIFE);
  let nextPuff = 0, eye = { x: 0, z: 0, yaw: 0 };
  const dir = new THREE.Vector3(), side = new THREE.Vector3(), from = new THREE.Vector3(), aim = new THREE.Vector3();

  // from the right hand, so that at FAR metres it is where one looks
  function toss(camera) {
    const b = balls.find((o) => !o.on); if (!b) return false;
    camera.getWorldDirection(dir); side.set(1, 0, 0).applyQuaternion(camera.quaternion);
    from.copy(camera.position).addScaledVector(dir, 0.35).addScaledVector(side, 0.2); from.y -= 0.16;
    aim.copy(camera.position).addScaledVector(dir, FAR);
    const time = aim.distanceTo(from) / FAST;
    b.p.copy(from); b.v.copy(aim).sub(from).divideScalar(time); b.v.y += G * time / 2;
    b.on = true; b.t = 0; sounds.throw();
    return true;
  }
  function puff(p, v, wet) {
    const k = nextPuff; nextPuff = (k + 1) % PUFFS; ages[k] = 0;
    for (let i = k * BITS; i < (k + 1) * BITS; i++) {
      pos.setXYZ(i, p.x, p.y, p.z);
      const a = 2 * Math.PI * Math.random(), u = 2 * Math.random() - 1, s = Math.sqrt(1 - u * u), q = (wet ? 0.9 : 1.5) * Math.random();
      speed[3 * i] = q * s * Math.cos(a) - 0.07 * v.x; speed[3 * i + 1] = q * u + (wet ? 1.5 : 0.7); speed[3 * i + 2] = q * s * Math.sin(a) - 0.07 * v.z;
    }
  }
  const heard = (p) => { const dx = p.x - eye.x, dz = p.z - eye.z, far = Math.hypot(dx, dz) || 1; return [far, 0.7 * (Math.cos(eye.yaw) * dx - Math.sin(eye.yaw) * dz) / far]; };
  function land(b, target, wet) {
    b.on = false; puff(b.p, b.v, wet);
    const [far, pan] = heard(b.p);
    if (target) targets.hit(target, b.v, pan); else if (wet) sounds.splash(far, pan); else sounds.snow(far, pan);
    onLand(target);
  }
  // one short piece of the way; true: it is over
  function fly(b, h) {
    b.v.y -= G * h; b.p.addScaledVector(b.v, h); b.t += h;
    const { x, y, z } = b.p, hit = targets.at(b.p, R);
    if (hit) land(b, hit);
    else if (y < SEA) land(b, null, true);
    else if (b.t > 0.03 && (solid(x, y, z) || people().some((o) => y < o.y + 1.75 && y > o.y && Math.hypot(o.x - x, o.z - z) < 0.27))) land(b, null, false);
    else if (b.t > 6) { b.on = false; onLand(null); }
  }
  return {
    toss, balls,
    get flying() { return balls.filter((b) => b.on).length; },
    clear() { for (const b of balls) b.on = false; mesh.count = 0; ages.fill(LIFE); dust.visible = false; },
    update(dt, me) {
      eye = me;
      let n = 0;
      for (const b of balls) {
        const many = b.on ? Math.max(1, Math.ceil(b.v.length() * dt / STEP)) : 0;
        for (let i = 0; i < many && b.on; i++) fly(b, dt / many);
        if (b.on) mesh.setMatrixAt(n++, M.makeTranslation(b.p.x, b.p.y, b.p.z));
      }
      mesh.count = n; if (n) mesh.instanceMatrix.needsUpdate = true;
      let any = false;
      for (let k = 0; k < PUFFS; k++) {
        if (ages[k] >= LIFE) continue;
        ages[k] += dt; any = true;
        const alpha = Math.max(0, 1 - ages[k] / LIFE) ** 1.5;
        for (let i = k * BITS; i < (k + 1) * BITS; i++) {
          speed[3 * i + 1] -= 5 * dt; const slow = Math.exp(-2.2 * dt);
          for (let c = 0; c < 3; c++) speed[3 * i + c] *= slow;
          pos.setXYZ(i, pos.getX(i) + speed[3 * i] * dt, pos.getY(i) + speed[3 * i + 1] * dt, pos.getZ(i) + speed[3 * i + 2] * dt);
          col.setXYZW(i, 0.8, 0.88, 1, 0.85 * alpha);
        }
      }
      dust.visible = any;
      if (any) pos.needsUpdate = col.needsUpdate = true;
    },
  };
}
