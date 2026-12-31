// lighthouse/walkway.js — how one gets to the front of the light: stairs up
// from the end of the promenade, then boards round the seaward side of the
// keeper's cottage, past its door and the tower's, to a look-out over the
// harbour mouth. The way round the tower's other side is bare rock and snow.
import * as THREE from 'three';
import { createKit } from '../harbor/kit.js';
import { boards, railing, stairs } from '../harbor/timber.js';
import { snowSlab } from '../snowShapes.js';

const TOP = 1.32; // just over the snow on the ledge
const WEST = [28.75, 30.0], FRONT = [-25.55, -24.2], LAND = [-18.6, -17.0], EAST = 40.2;
const STEP = { x: 31.6, width: 1.5, steps: 7, run: 0.29 };

export function buildWalkway(scene, light) {
  const kit = createKit(), group = new THREE.Group();
  group.name = 'lhWalkway';
  stairs(kit, STEP.x, 0.01, LAND[1] + (STEP.steps - 1) * STEP.run, 0, { rise: TOP - 0.01, ...STEP });
  boards(kit, WEST[0], 33.0, LAND[0], LAND[1], TOP, 'z');         // behind the cottage
  boards(kit, WEST[0], WEST[1], FRONT[1], LAND[0], TOP);          // along its end
  boards(kit, WEST[0], EAST, FRONT[0], FRONT[1], TOP, 'z');       // the front
  // rails where it drops to the water, and by the stairs
  const w = WEST[0] + 0.06, s = FRONT[0] + 0.06, y = TOP;
  railing(kit, [w, y, LAND[1] - 0.06], [w, y, s]);
  railing(kit, [w, y, s], [EAST - 0.06, y, s]);
  railing(kit, [w, y, LAND[1] - 0.06], [STEP.x - STEP.width / 2 - 0.05, y, LAND[1] - 0.06]);
  railing(kit, [STEP.x + STEP.width / 2 + 0.05, y, LAND[1] - 0.06], [32.94, y, LAND[1] - 0.06]);
  // posts down into the rocks
  for (const [x, z] of [[w, -17.1], [w, -20], [w, -22.8], [w, s], [31.4, s], [34.4, s], [37.4, s], [EAST - 0.1, s], [32.9, -17.1]])
    kit.add('timber', new THREE.CylinderGeometry(0.09, 0.11, TOP + 1.4, 8), 0x3d342a, x, (TOP - 1.4) / 2 - 0.03, z);
  // snow left along the edges
  for (const [a, b, wide, long] of [[29.05, -20.6, 0.35, 3], [33.6, -25.25, 3.2, 0.35], [38.6, -24.45, 2.4, 0.3], [32.5, -18.35, 0.8, 0.35]])
    kit.add('snow', snowSlab(wide, 0.09, long), 0xffffff, a, TOP + 0.03, b);
  const vc = (roughness, name = '') => Object.assign(new THREE.MeshStandardMaterial({ vertexColors: true, roughness }), { name });
  const mats = { dock: vc(0.88, 'dock'), timber: vc(0.9), snow: new THREE.MeshStandardMaterial({ color: 0xdfe9f7, roughness: 0.92 }) };
  light.apply(mats.dock, 0.6); light.apply(mats.timber, 0.6); light.apply(mats.snow, 0.4);
  kit.build(group, mats, 'lhWalkway');
  scene.add(group);
}
