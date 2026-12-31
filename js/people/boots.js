// people/boots.js — rounded winter boots (round 17 step 3): flat sole exactly
// on the ground in a darker shade, sticking 0.004 past the boot footprint,
// foot section with a domed toe, heel block and shaft up to y 0.20. Heights
// in metres ×s, widths through R; foot centre at x = sx * R(0.095), facing −z.
// Sole and foot end at z = −R(0.13) with a round front (round 18 step 2).
import * as THREE from 'three';
import { colorize, bake, merge } from './defs.js';

export function bootGeo(sx, R, s, o) {
  const x = sx * R(0.095);
  const sole = new THREE.BoxGeometry(R(0.125), 0.018 * s, R(0.23));
  sole.translate(x, 0.009 * s, -R(0.015)); // back edge R(0.10), front −R(0.13)
  const soleTip = new THREE.CylinderGeometry(R(0.0625), R(0.0625), 0.018 * s,
    12, 1, false, Math.PI / 2, Math.PI); // half disc, rounded towards −z
  soleTip.translate(x, 0.009 * s, -R(0.13));
  const foot = new THREE.BoxGeometry(R(0.115), 0.057 * s, R(0.195));
  foot.translate(x, 0.0465 * s, -R(0.0325));
  const toe = new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  toe.scale(0.062 * s, 0.05 * s, 0.075 * s);
  toe.translate(x, 0.025 * s, -R(0.13));
  const heel = new THREE.BoxGeometry(R(0.10), 0.03 * s, R(0.09));
  heel.translate(x, 0.033 * s, R(0.05));
  const shaft = new THREE.CylinderGeometry(R(0.085), R(0.092), 0.16 * s, 12);
  shaft.translate(x, 0.12 * s, 0);
  return merge([
    colorize(sole, o.boot, 0.55), // darker sole, edge to the ground at y 0
    colorize(soleTip, o.boot, 0.55),
    colorize(foot, o.boot), colorize(toe, o.boot),
    colorize(heel, o.boot), colorize(shaft, o.boot),
  ]);
}
