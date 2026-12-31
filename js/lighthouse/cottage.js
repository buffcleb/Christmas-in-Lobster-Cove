// lighthouse/cottage.js — the keeper's cottage west-south-west of the tower:
// white walls + east-west gables, dark-red gable roof under snow, lit north
// and west windows, stone chimney with capped snow. (A covered way to the
// tower stood in front of the tower door until round 95.)
import * as THREE from 'three';
import { bake, colorize, COTTAGE } from './defs.js';
import { chimneyTops } from '../atmosphere.js';
import { eaveRows } from '../snowShapes.js';
import { roofSnow } from '../roofSnow.js';
import { bevelBox, bar } from '../bevel.js';
import { room } from '../rooms.js';

const ROOF_A = Math.atan2(COTTAGE.ridgeY - 3.42, COTTAGE.hd + 0.25); // ~0.55
const EAVE_Z = (COTTAGE.hd + 0.25) / 2;   // slope centre offset from ridge
const ROOF_LEN = Math.hypot(COTTAGE.ridgeY - 3.42, COTTAGE.hd + 0.25) + 0.15;
const RED = 0x6a2a2a;      // dark-red roof
const DOOR_RED = 0x7a2e28; // cottage door

export function addCottage(ctx) {
  const { x: cx, z: cz, hw, hd, y0, wallTop } = COTTAGE;

  // walls + east-west gable triangles: weathered clapboard (round 43)
  ctx.push('cwall', bake(new THREE.BoxGeometry(hw * 2, wallTop - y0, hd * 2),
    [cx, (y0 + wallTop) / 2, cz]));
  const gable = new THREE.Shape();
  gable.moveTo(-hd, 0); gable.lineTo(hd, 0);
  gable.lineTo(0, COTTAGE.ridgeY - wallTop); gable.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gable, { depth: 0.16, bevelEnabled: false });
  ctx.push('cwall', bake(gableGeo, [cx - hw, wallTop, cz], [0, Math.PI / 2, 0]));
  ctx.push('cwall', bake(gableGeo, [cx + hw - 0.16, wallTop, cz], [0, Math.PI / 2, 0]));

  // corner boards, a frieze on the north face and one gutter with a
  // downspout on the north side (round 44)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    ctx.push('cwhite', bake(bevelBox(0.15, wallTop - y0, 0.15, 0.014),
      [cx + sx * hw, (y0 + wallTop) / 2, cz + sz * hd]));
  }
  ctx.push('cwhite', bake(bevelBox(hw * 2, 0.16, 0.05), [cx, wallTop - 0.1, cz - hd - 0.02]));
  const gy = 3.36, gz = cz - hd - 0.3, px = cx - hw + 0.2;
  ctx.push('cwhite', bar([cx - hw - 0.25, gy, gz], [cx + hw + 0.25, gy, gz], 0.055, 10));
  ctx.push('cwhite', bar([px, gy, gz], [px, gy - 0.1, gz], 0.032, 8));
  ctx.push('cwhite', bar([px, gy - 0.1, gz], [px, gy - 0.34, cz - hd - 0.06], 0.032, 8));
  ctx.push('cwhite', bar([px, gy - 0.34, cz - hd - 0.06], [px, y0 + 0.2, cz - hd - 0.06], 0.032, 8));

  // roof: two dark-red slopes (ridge east-west), each wearing a snow
  // blanket with real depth (round 45) — world-axis geometry, no bake
  const slope = new THREE.BoxGeometry(hw * 2 + 0.5, 0.09, ROOF_LEN);
  for (const s of [-1, 1]) {
    ctx.push('accent', colorize(bake(slope,
      [cx, 4.02, cz + s * EAVE_Z], [s * ROOF_A, 0, 0]), RED));
    const half = ROOF_LEN / 2;
    const c = Math.cos(ROOF_A) * half, up = Math.sin(ROOF_A) * half;
    ctx.push('snow', roofSnow([cx, 4.07 - up, cz + s * (EAVE_Z + c)],
      [cx, 4.07 + up, cz + s * (EAVE_Z - c)], hw * 2 + 0.52, 0.18));
  }
  // round 38: icicle row under the north eave
  eaveRows.push([cx - hw - .25, 3.4, cz - hd - .3, cx + hw + .25, cz - hd - .3]);

  // chimney (fieldstone, round 43) on the south slope + cap + cap snow
  ctx.push('cstone', bake(bevelBox(0.65, 2.9, 0.65), [cx + 1.1, 3.75, cz + 0.7]));
  ctx.push('accent', colorize(bake(new THREE.BoxGeometry(0.88, 0.13, 0.88),
    [cx + 1.1, 5.26, cz + 0.7], [0, 0, 0]), 0x464b53));
  ctx.push('snow', bake(new THREE.BoxGeometry(0.9, 0.06, 0.9),
    [cx + 1.1, 5.355, cz + 0.7]));
  chimneyTops.push([cx + 1.1, 5.4, cz + .7]); // round 37: smoke anchor

  // north face: lit windows + door + step; west face: one lit window.
  // round 42: each pane is a real room (rooms.js); the cwhite casing rounds
  // it in the pane's own frame, every part moved forward off the glass
  const win = (wx, wy, wz, ry, seed, level) => {
    ctx.push('litGlass', bake(
      room(new THREE.PlaneGeometry(0.7, 0.88), 0.7, 0.88, seed, level),
      [wx, wy, wz], [0, ry, 0]));
    const frame = [
      [bevelBox(0.09, 0.96, 0.12), [0.39, 0, 0.03]],
      [bevelBox(0.09, 0.96, 0.12), [-0.39, 0, 0.03]],
      [bevelBox(0.96, 0.1, 0.13), [0, 0.49, 0.035]],
      [bevelBox(1.02, 0.07, 0.19), [0, -0.48, 0.055]],
      [bevelBox(0.02, 0.88, 0.02, 0.003), [0.117, 0, 0.02]],
      [bevelBox(0.02, 0.88, 0.02, 0.003), [-0.117, 0, 0.02]],
      [bevelBox(0.7, 0.02, 0.024, 0.003), [0, 0.22, 0.022]],
      [bevelBox(0.7, 0.02, 0.024, 0.003), [0, -0.22, 0.022]],
      [bevelBox(0.7, 0.045, 0.024, 0.003), [0, 0, 0.022]],
    ];
    for (const [g, o] of frame) {
      ctx.push('cwhite', bake(g.translate(o[0], o[1], o[2]), [wx, wy, wz], [0, ry, 0]));
    }
  };
  win(cx - 1.0, 2.55, cz - hd - 0.02, Math.PI, cx - 1.0, 0.9);
  win(cx + 1.0, 2.55, cz - hd - 0.02, Math.PI, cx + 1.0, 0.45);
  win(cx - hw - 0.02, 2.55, cz, -Math.PI / 2, cz, 0.7);
  // door (round 44): door-red slab with four panels inside a cwhite casing
  // of pilasters and head
  ctx.push('cwhite', bake(bevelBox(0.12, 2, 0.12), [cx - 0.47, 2.03, cz - hd - 0.04]));
  ctx.push('cwhite', bake(bevelBox(0.12, 2, 0.12), [cx + 0.47, 2.03, cz - hd - 0.04]));
  ctx.push('cwhite', bake(bevelBox(1.16, 0.12, 0.16), [cx, 3.05, cz - hd - 0.05]));
  ctx.push('accent', colorize(bake(new THREE.BoxGeometry(0.82, 1.86, 0.05),
    [cx, 2.0, cz - hd - 0.02]), DOOR_RED));
  for (const dx of [-0.18, 0.18]) {
    for (const [py, ph] of [[1.5, 0.66], [2.4, 0.86]]) {
      ctx.push('accent', colorize(bake(bevelBox(0.28, ph, 0.03),
        [cx + dx, py, cz - hd - 0.05]), DOOR_RED));
    }
  }
  ctx.push('cwhite', bake(new THREE.BoxGeometry(1.15, 0.12, 0.6), [cx, 1.08, cz - hd - 0.3]));
}
