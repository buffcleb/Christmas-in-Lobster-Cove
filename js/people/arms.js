// people/arms.js — shoulder→elbow→mitten arms (round 17 step 2). Upper arm
// and forearm meet at an elbow sphere; sleeve-radius balls at the shoulder
// (0.066) and elbow (0.058), a mitten-coloured cuff (0.061) running from
// behind the wrist into the mitten, a flattened mitten with a thumb pointing
// forward and inward. Right-arm elbows in R() units sideways/front-back and
// metres up; left mirrors.
import * as THREE from 'three';
import { colorize, bake, merge, plaidBands } from './defs.js';

const ELBOW = {
  down: [0.235, 1.12, 0.03], hold: [0.235, 1.10, -0.06], raise: [0.30, 1.26, -0.04],
  pocket: [0.25, 1.12, 0.05], shoulder: [0.27, 1.18, -0.02],
};
const HAND = {
  down: [0.225, 0.945, 0], hold: [0.095, 1.05, -0.24], raise: [0.26, 1.52, -0.10],
  pocket: [0.14, 0.98, -0.15], shoulder: [0.30, 1.08, -0.05],
};

// lean a Y-axis cylinder onto direction v (same convention as the old seg())
function lean(v) {
  if (v.y < 0) v.negate();
  const tx = Math.asin(THREE.MathUtils.clamp(v.z, -1, 1));
  const tz = -Math.asin(THREE.MathUtils.clamp(v.x, -1, 1));
  return [tx, 0, tz];
}

// sleeve segment a→b tapering r0→r1, 12 radial segments (smooth at 3 m)
function limb(a, b, r0, r1, R, coatHex, plaid) {
  const v = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = v.length();
  const cyl = new THREE.CylinderGeometry(r0, r1, len, 12, plaid ? 3 : 1);
  const g = bake(cyl, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], lean(v.clone().normalize()));
  return plaid ? plaidBands(g, 3) : colorize(g, coatHex);
}

// shoulder ball, upper arm, elbow ball, forearm ending at the wrist, the
// cuff from 0.01·s behind the wrist into the mitten, mitten + thumb
function armParts(sh, el, mi, sx, R, s, coatHex, plaid, o) {
  const dir = new THREE.Vector3(mi[0] - el[0], mi[1] - el[1], mi[2] - el[2]).normalize();
  const wrist = [mi[0] - dir.x * R(0.05), mi[1] - dir.y * R(0.05), mi[2] - dir.z * R(0.05)];
  const back = [wrist[0] - dir.x * 0.01 * s, wrist[1] - dir.y * 0.01 * s, wrist[2] - dir.z * 0.01 * s];
  const cuff = new THREE.CylinderGeometry(R(0.061), R(0.061), R(0.05) + 0.01 * s, 10);
  const mitt = new THREE.SphereGeometry(R(0.065), 12, 9);
  mitt.scale(0.8, 1.15, 0.6);
  const thumb = new THREE.SphereGeometry(R(0.026), 8, 6);
  thumb.scale(1, 0.8, 1.5);
  thumb.translate(-sx * R(0.032), -R(0.006), -R(0.042)); // forward and inward
  return [
    colorize(bake(new THREE.SphereGeometry(R(0.066), 12, 9), sh), coatHex),
    limb(sh, el, R(0.066), R(0.058), R, coatHex, plaid),
    colorize(bake(new THREE.SphereGeometry(R(0.058), 12, 9), el), coatHex),
    limb(el, wrist, R(0.058), R(0.054), R, coatHex, plaid),
    colorize(bake(cuff, [(back[0] + mi[0]) / 2, (back[1] + mi[1]) / 2, (back[2] + mi[2]) / 2], lean(dir.clone())), o.mitt),
    colorize(bake(mitt, mi), o.mitt),
    colorize(bake(thumb, mi), o.mitt),
  ];
}

// one static arm: shoulder at the coat side, elbow and hand per pose
export function armGeo(sx, pose, R, s, coatHex, plaid, o) {
  const e = ELBOW[pose] || ELBOW.down;
  const h = HAND[pose] || HAND.down;
  const sh = [sx * R(0.17), 1.32 * s, -R(0.02)];
  return armParts(sh, [sx * R(e[0]), e[1] * s, R(e[2])], [sx * R(h[0]), h[1] * s, R(h[2])],
    sx, R, s, coatHex, plaid, o);
}

// walker arm: upper arm straight down, forearm fixed 0.3 rad forward bend;
// merged into one geometry and re-centred on the shoulder pivot
export function walkerArm(sx, R, s, coatHex, plaid, o, pivotY) {
  const sh = [sx * R(0.185), 1.32 * s, 0];
  const el = [sh[0], sh[1] - 0.22 * s, 0];
  const mi = [sh[0], el[1] - 0.22 * s * Math.cos(0.3), -0.22 * s * Math.sin(0.3)];
  const g = merge(armParts(sh, el, mi, sx, R, s, coatHex, plaid, o));
  g.translate(-sh[0], -pivotY, 0);
  return g;
}
