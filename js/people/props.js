// people/props.js — small hand props for the figures (round 15 file split).
import * as THREE from 'three';
import { colorize, bake } from './defs.js';

// a hand lantern: hangs from the raised mitten, dark frame, glass baked hot
// so bloom picks it up
export function lantern(R, s) {
  const x = R(0.14), z = -R(0.24);
  return [
    colorize(bake(new THREE.CylinderGeometry(R(0.012), R(0.012), 0.07 * s, 8), [x, 0.98 * s, z]), 0x22201e),
    colorize(bake(new THREE.CylinderGeometry(R(0.055), R(0.06), 0.025 * s, 12), [x, 0.93 * s, z]), 0x22201e),
    colorize(bake(new THREE.BoxGeometry(R(0.075), 0.10 * s, R(0.075)), [x, 0.86 * s, z]), 0xffd9a0, 3.2),
    colorize(bake(new THREE.CylinderGeometry(R(0.06), R(0.05), 0.02 * s, 12), [x, 0.80 * s, z]), 0x22201e),
  ];
}
