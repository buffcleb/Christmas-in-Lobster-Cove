// Main Street: the packed-snow path from the town
// core to the church stoop (x ±2.2, z −11..15.2) between two low rounded
// snowbanks, with four street lamps. The lamps are RIG-LIT only: emissive
// heads plus a static lamp-rig (lamps.js createRig, never updated from music)
// whose pools fall on the path and banks — no PointLights, no new glow zone,
// so the church's candle bulbs stay the street's music-driven light.
import * as THREE from 'three';
import { painted, mergeStaticParts } from './heroHouse.js';
import { heroLampRig } from './lamps.js';
import { snowBank, snowNoise } from './snowShapes.js';

const POLE = 0x2a2e34;

export function buildMainStreet(scene) {
  const g = new THREE.Group();
  g.name = 'mainStreet';

  // the street strip sits in the tower's moon shadow, so the packed snow and
  // the banks start a step brighter than the field: the lamps' rig pools then
  // read as light ON the street instead of a dark slot in it
  const pathMat = new THREE.MeshStandardMaterial({ color: 0xc7d2e6, roughness: 0.78 });
  pathMat.name = 'packed';
  const bankMat = new THREE.MeshStandardMaterial({ color: 0xe6edf9, roughness: 0.6 });
  pathMat.userData.lampLit = bankMat.userData.lampLit = true; // the rig below lights them, not light/field.js
  const poleMat = painted(POLE, 0.8);
  const headMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });

  // ---- packed-snow path: slightly blue-grey, sunk toward the church ----
  // round 38: the north end's hard dark edge is gone. A subdivided plane:
  // the ground falls away beyond z -10.2 (noise-edged), and a slight side
  // bank lifts the path's edges for z < -10.6.
  const pg = new THREE.PlaneGeometry(4.4, 29, 14, 60).rotateX(-Math.PI / 2).translate(0, 0, .7);
  const pp = pg.attributes.position;
  for (let i = 0; i < pp.count; i++) {
    const x = pp.getX(i), z = pp.getZ(i);
    const out = Math.min(1, Math.max(0, (-10.2 - z + 1.6 * (snowNoise(x * 1.3 + 4, 3) - .5)) / 2.6));
    const side = z < -10.6 ? .1 * Math.max(0, Math.abs(x) - 1.5) : 0;
    pp.setY(i, .06 - .12 * out - side);
  }
  pg.computeVertexNormals();
  const path = new THREE.Mesh(pg, pathMat);
  path.receiveShadow = true;
  g.add(path);

  // ---- snowbanks: ploughed banks (snowShapes snowBank), low and lumpy ----
  // with an opening wherever a path or a lane comes in: side, from z, to z
  for (const [sx, z0, z1] of [[-1, -11, -9.3], [-1, -7.6, 7.1], [-1, 9.1, 15.2], [1, -8.7, 7.0], [1, 9.1, 15.2]]) {
    const bank = new THREE.Mesh(snowBank(z1 - z0, 1.5, .62, sx + 3 + .1 * z0), bankMat);
    bank.position.set(sx * 2.68, 0, (z0 + z1) / 2);
    bank.castShadow = bank.receiveShadow = true;
    g.add(bank);
  }

  // ---- four street lamps, alternating sides down the street ----
  const lampSpots = [[-2.75, -7], [2.75, 0], [-2.75, 7], [2.75, 13]];
  const poleGeo = new THREE.CylinderGeometry(0.07, 0.09, 2.7, 8);
  const headGeo = new THREE.BoxGeometry(0.16, 0.22, 0.16);
  const capGeo = new THREE.BoxGeometry(0.24, 0.05, 0.24);
  for (const [lx, lz] of lampSpots) {
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.set(lx, 1.35, lz);
    pole.castShadow = true;
    g.add(pole);
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.set(lx, 2.8, lz);
    g.add(head);
    const cap = new THREE.Mesh(capGeo, poleMat);
    cap.position.set(lx, 2.94, lz);
    g.add(cap);
    const capSnow = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.22), bankMat);
    capSnow.position.set(lx, 2.985, lz);
    g.add(capSnow);
  }

  // ---- merge into ~4 meshes; static rig pools the lamp light on path + banks ----
  const rig = heroLampRig.createRig(lampSpots.map(([lx, lz]) => ({
    p: [lx, 2.7, lz], r: 8.0, c: [1.0, 0.80, 0.55], i: 2.4, tint: 0, ph: 0,
  })));
  // static rig: nothing refills its colour uniforms from music, so bake the
  // warm pool colour in once — otherwise uLampCol stays zero and the lamps
  // light nothing on the path and banks
  for (let i = 0; i < rig.lamps.length; i++) {
    const L = rig.lamps[i];
    rig.uniforms.uLampCol.value[i].set(L.c[0] * L.i, L.c[1] * L.i, L.c[2] * L.i);
  }
  rig.apply(pathMat, 0.7);
  rig.apply(bankMat, 0.55);
  const meta = {
    path: [pathMat, false, true],
    bank: [bankMat, true, true],
    pole: [poleMat, true, false],
    head: [headMat, false, false],
  };
  const routes = new Map([
    [pathMat, 'path'], [bankMat, 'bank'], [poleMat, 'pole'], [headMat, 'head'],
  ]);
  mergeStaticParts(g, routes, new Map(), meta, 'mainStreet');

  scene.add(g);
  return { group: g };
}
