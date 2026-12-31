// people/animate.js — per-frame motion, all analytic in t: standers shift
// weight and turn their heads (the head mesh rides the sway); carolers sway
// with the score's beat (sway.js); walkers stroll at their speed with legs
// and arms in step (phase from distance travelled, feet never slide), easing through turns.
import * as THREE from 'three';
import { walkState, swingAngles, legGait, dogState, dogSwing } from './motion.js';
import { COAT_W } from './defs.js';
import { beatSway } from './sway.js';

const _m = new THREE.Matrix4();
const _m2 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _qt = new THREE.Quaternion();
const _qx = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _off = new THREE.Vector3();
const X_AXIS = new THREE.Vector3(1, 0, 0);
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const _upY = new THREE.Vector3(0, 1, 0);

export function animatePeople(world, t, beatPhase) {
  // ---- standers: weight shift (tiny sway about the feet) + head turns ----
  world.stands.forEach((st) => {
    const caroler = st.plan.group === 'carolers';
    const amp = caroler ? 0.035 : 0.02;
    const period = caroler ? 1.9 : 4.6; // free sway period; carolers lock to
    const w = Math.sin((t * Math.PI * 2) / period + st.phase); // the beat
    st.mesh.rotation.z = caroler ? beatSway.angle(st, t, beatPhase) : amp * w;
    st.mesh.rotation.x = amp * 0.4 * Math.sin((t * Math.PI * 2) / (period * 1.7) + st.phase);
    st.head.rotation.y = (caroler ? 0.14 : 0.2) * Math.sin(t * 0.43 + st.phase * 2.3);
  });

  // ---- walkers: analytic stroll, limbs swinging from distance travelled ----
  // arm slots are fixed per frame: reset the counters so every walker gets
  // the same two instances each frame (they used to run past the end)
  for (const coat in world.armInsts) world.armInsts[coat].next = 0;
  world.walkers.forEach((wk, i) => {
    const st = walkState(wk.w, t);
    const sw = swingAngles(st.travel, wk.s, 0, st); if (wk.w.name === 'dog-walker') sw.armR *= 0.2; // leash hand stays put
    const gl = legGait(st.travel, wk.s, 0, st);
    const gr = legGait(st.travel, wk.s, Math.PI, st);
    // per-frame body height: boots ride the ankles level, so the lower flat
    // sole ends up exactly on the ground (knee bends backward)
    const soleY = (g) => wk.hipY - 0.39 * wk.s * Math.cos(g.hip)
      - 0.27 * wk.s * Math.cos(g.hip - g.knee) - 0.20 * wk.s;
    const bob = -Math.min(soleY(gl), soleY(gr));
    wk.mesh.position.set(st.x, wk.w.gy + bob, st.z);
    wk.mesh.rotation.set(-0.03, st.yaw, 0); // 0.03 rad of forward lean

    // limb pivots: yaw, then offset in the yawed frame, then swing about x
    // (tilt about z leans an arm toward the linked partner)
    _q.setFromAxisAngle(_upY, st.yaw);
    const limb = (inst, slot, ox, oy, angle, tilt = 0) => {
      _qx.setFromAxisAngle(X_AXIS, angle);
      _off.set(ox, oy, 0).applyQuaternion(_q);
      _m.makeRotationFromQuaternion(_q2.copy(_q).multiply(_qx));
      if (tilt) _m.multiply(_m2.makeRotationFromQuaternion(_qt.setFromAxisAngle(Z_AXIS, tilt)));
      _m.setPosition(st.x + _off.x, wk.w.gy + bob + oy, st.z + _off.z);
      inst.setMatrixAt(slot, _m);
    };
    // the couple walks arm in arm: slow swing, inner arm leaned to the partner
    let tiltL = 0, tiltR = 0;
    if (wk.w.group === 'couple') {
      sw.armL *= 0.35; sw.armR *= 0.35;
      const partner = world.walkers.find((o) => o !== wk && o.w.group === 'couple');
      const sgn = Math.sign(-(partner.w.fixed - wk.w.fixed) * Math.sin(st.yaw)) || 1;
      tiltL = sgn < 0 ? -0.34 : -0.08;
      tiltR = sgn > 0 ? 0.34 : 0.08;
    }
    const r = wk.b * wk.s * COAT_W; // limb pivots use the coat width factor
    const legAt = (slot, ox, g) => {
      _qx.setFromAxisAngle(X_AXIS, g.hip);
      _p.set(ox, wk.hipY, 0).applyQuaternion(_q); // hip, lateral offset included
      _m.makeRotationFromQuaternion(_q2.copy(_q).multiply(_qx));
      _m.setPosition(st.x + _p.x, wk.w.gy + bob + wk.hipY, st.z + _p.z);
      world.thigh.setMatrixAt(slot, _m);
      // knee = hip + thigh end swung about the hip, in the yawed frame
      _off.set(0, -0.39 * wk.s * Math.cos(g.hip), -0.39 * wk.s * Math.sin(g.hip))
        .applyQuaternion(_q);
      const kx = st.x + _p.x + _off.x, ky = wk.w.gy + bob + _p.y + _off.y,
        kz = st.z + _p.z + _off.z;
      _qx.setFromAxisAngle(X_AXIS, g.hip - g.knee);
      _m.makeRotationFromQuaternion(_q2.copy(_q).multiply(_qx));
      _m.setPosition(kx, ky, kz);
      world.shin.setMatrixAt(slot, _m);
      world.knee.setMatrixAt(slot, _m); // ball: rotation about its centre is moot
      // boot: ankle = shin end, kept level (yaw only) so the sole stays flat
      const phi = g.hip - g.knee;
      _off.set(0, -0.27 * wk.s * Math.cos(phi), -0.27 * wk.s * Math.sin(phi))
        .applyQuaternion(_q);
      _m.makeRotationFromQuaternion(_q);
      _m.setPosition(kx + _off.x, ky + _off.y, kz + _off.z);
      world.boot.setMatrixAt(slot, _m);
    };
    legAt(i * 2, -0.095 * r, gl);
    legAt(i * 2 + 1, 0.095 * r, gr);
    for (const coat in world.armInsts) {
      const a = world.armInsts[coat];
      if (wk.w.coat !== coat) continue;
      limb(a.im, a.next, -0.185 * r, wk.shoulderY, sw.armL, tiltL); a.next++;
      limb(a.im, a.next, 0.185 * r, wk.shoulderY, sw.armR, tiltR); a.next++;
    }
    wk.rec.x = st.x; wk.rec.z = st.z; wk.rec.yaw = st.yaw; wk.rec.y = wk.w.gy;
  });
  world.thigh.instanceMatrix.needsUpdate = true;
  for (const p of ['shin', 'knee', 'boot']) world[p].instanceMatrix.needsUpdate = true;
  for (const coat in world.armInsts) world.armInsts[coat].im.instanceMatrix.needsUpdate = true;

  // ---- the dog trots ahead on the same path, diagonal gait ----
  const dw = world.walkers.find((wk) => wk.w.name === 'dog-walker');
  if (dw && world.dog) {
    const ds = dogState(dw.w, { ahead: 1.35, side: 0.45 }, t);
    const dg = dogSwing(ds.travel);
    world.dog.mesh.position.set(ds.x, 0.06, ds.z);
    world.dog.mesh.rotation.y = ds.yaw;
    _q.setFromAxisAngle(_upY, ds.yaw);
    const legAt = (slot, ox, oz, angle) => {
      _qx.setFromAxisAngle(X_AXIS, angle);
      _off.set(ox, 0.2, oz).applyQuaternion(_q);
      _m.makeRotationFromQuaternion(_q2.copy(_q).multiply(_qx));
      _m.setPosition(ds.x + _off.x, 0.06 + _off.y, ds.z + _off.z);
      world.dogLegs.setMatrixAt(slot, _m);
    };
    legAt(0, -0.07, -0.13, dg.fl);
    legAt(1, 0.07, -0.13, dg.fr);
    legAt(2, -0.07, 0.13, dg.bl);
    legAt(3, 0.07, 0.13, dg.br);
    world.dogLegs.instanceMatrix.needsUpdate = true;
  }
}

// sampled state for the placement check script (no rendering needed)
export function peopleStates(world, t) {
  const out = [];
  for (const r of world.records) {
    const e = { name: r.name, kind: r.kind, group: r.group, x: r.x, y: r.y, z: r.z, yaw: r.yaw };
    if (r.kind === 'walk') {
      const wk = world.walkers.find((w) => w.rec === r);
      const st = walkState(wk.w, t);
      e.x = st.x; e.z = st.z; e.yaw = st.yaw; e.y = wk.w.gy;
    }
    out.push(e);
  }
  const dw = world.walkers.find((wk) => wk.w.name === 'dog-walker');
  if (dw) {
    const ds = dogState(dw.w, { ahead: 1.35, side: 0.45 }, t);
    out.push({ name: 'dog', kind: 'walk', group: 'street', x: ds.x, y: 0.06, z: ds.z, yaw: ds.yaw });
  }
  return out;
}