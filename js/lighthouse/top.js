// lighthouse/top.js — the black iron top: gallery platform with railing,
// glass lantern room with mullions, glowing fresnel lens, domed roof with
// ball and lightning rod. Snow dusts the gallery platform (the dome stays
// black — real domes shed). Heights from defs: tower ends y 12.0, platform
// top 12.14, lantern 12.24..13.34, dome apex ~14.48, rod to ~15.6.
import * as THREE from 'three';
import { bake, LH, GALLERY_Y, LANTERN, DOME } from './defs.js';

const N_POSTS = 12;
const RAIL_R = 1.62;

export function addTop(ctx) {
  const x = LH.x, z = LH.z;

  // gallery platform (iron disc the tower flares onto)
  ctx.push('iron', bake(new THREE.CylinderGeometry(1.72, 1.5, 0.16, 22),
    [x, GALLERY_Y - 0.08, z]));
  // snow dust on the platform, around the railing posts
  ctx.push('snow', bake(new THREE.CylinderGeometry(1.66, 1.66, 0.05, 22),
    [x, GALLERY_Y + 0.025, z]));

  // railing: posts + two rings
  for (let i = 0; i < N_POSTS; i++) {
    const a = (i / N_POSTS) * Math.PI * 2;
    ctx.push('iron', bake(new THREE.CylinderGeometry(0.025, 0.025, 0.56, 6),
      [x + Math.cos(a) * RAIL_R, GALLERY_Y + 0.28, z + Math.sin(a) * RAIL_R]));
  }
  for (const ry of [GALLERY_Y + 0.3, GALLERY_Y + 0.55]) {
    ctx.push('iron', bake(new THREE.TorusGeometry(RAIL_R, 0.02, 6, 28),
      [x, ry, z], [Math.PI / 2, 0, 0]));
  }

  // lantern: iron base ring, glass drum, eight mullions, iron top ring
  ctx.push('iron', bake(new THREE.CylinderGeometry(1.52, 1.52, 0.1, 22),
    [x, LANTERN.y0 + 0.05, z]));
  ctx.push('lanternGlass', bake(new THREE.CylinderGeometry(LANTERN.r, LANTERN.r,
    LANTERN.y1 - LANTERN.y0, 22, 1, true), [x, (LANTERN.y0 + LANTERN.y1) / 2, z]));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    ctx.push('iron', bake(new THREE.BoxGeometry(0.06, LANTERN.y1 - LANTERN.y0, 0.06),
      [x + Math.cos(a) * LANTERN.r, (LANTERN.y0 + LANTERN.y1) / 2,
        z + Math.sin(a) * LANTERN.r], [0, -a, 0]));
  }
  ctx.push('iron', bake(new THREE.CylinderGeometry(1.54, 1.5, 0.1, 22),
    [x, LANTERN.y1 - 0.05, z]));

  // fresnel lens: glowing core + two brass-dark rings, iron-coloured
  ctx.push('lens', bake(new THREE.SphereGeometry(0.55, 16, 12),
    [x, LANTERN.lensY, z]));
  for (const dy of [-0.18, 0.18]) {
    ctx.push('iron', bake(new THREE.TorusGeometry(0.6, 0.045, 6, 20),
      [x, LANTERN.lensY + dy, z], [Math.PI / 2, 0, 0]));
  }

  // dome (squashed hemisphere), ball, lightning rod
  const dome = new THREE.SphereGeometry(DOME.r, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  ctx.push('iron', bake(dome, [x, DOME.y, z], [0, 0, 0], [1, DOME.squash, 1]));
  const apexY = DOME.y + DOME.r * DOME.squash; // ~14.48
  ctx.push('iron', bake(new THREE.SphereGeometry(0.12, 10, 8), [x, apexY + 0.08, z]));
  ctx.push('iron', bake(new THREE.CylinderGeometry(0.022, 0.022, 1.0, 6),
    [x, apexY + 0.16 + 0.5, z]));
}
