// harbor/mooring.js — what holds the boats: lines to the wharf for the one
// alongside, a mooring ball ahead of the bow for the two in the harbour. The
// lines have a fixed length, so they sag when she comes in and pull tight
// when she falls back; she never leaves her place by more than a hand or two.
import * as THREE from 'three';
import { waveHeight, WATER_Y } from '../water/waves.js';
import { sheer, shell } from '../boat/hull.js';
import { snowSlab } from '../snowShapes.js';

const SEG = 16, SIDES = 5, R = 0.02;
const cleatAt = (side, z) => new THREE.Vector3(side * (shell(z, sheer(z))[0] - 0.05), sheer(z) + 0.13, z);

// the piles and bollards of the wharf the lines are made fast to: x, y, z
export const PILES = [[-14.93, 1.12, -20.1], [-14.93, 1.12, -33.2]];
export const BOLLARDS = [[-15.5, 0.94, -28.4], [-15.5, 0.94, -24.4]];

export function buildMoorings(parent, boats) {
  const [kr, ...anchored] = boats, lines = [];
  const tie = (boat, side, z, end, slack) => lines.push({ boat, from: cleatAt(side, z), end, slack });
  // alongside: bow line, stern line, two springs that stop her surging
  tie(kr, 1, -3.75, new THREE.Vector3(...PILES[0]), 1.03);
  tie(kr, 1, 4.2, new THREE.Vector3(...PILES[1]), 1.04);
  tie(kr, 1, 0.0, new THREE.Vector3(...BOLLARDS[0]), 1.012);
  tie(kr, 1, 0.0, new THREE.Vector3(...BOLLARDS[1]), 1.012);
  const balls = anchored.map((boat) => {
    const g = boat.group, along = -(4.86 * boat.scale + 2.6);
    const ball = new THREE.Group();
    ball.name = 'mooringBall';
    ball.position.set(g.position.x + along * Math.sin(g.rotation.y), WATER_Y, g.position.z + along * Math.cos(g.rotation.y));
    const part = (geo, hex, y, rx = 0) => {
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: hex, roughness: 0.75 }));
      m.position.y = y; m.rotation.x = rx; m.castShadow = true; ball.add(m);
    };
    part(new THREE.SphereGeometry(0.3, 18, 12), 0xb9b6a8, 0.08);
    part(new THREE.CylinderGeometry(0.304, 0.304, 0.09, 18, 1, true), 0x23406a, 0.1);
    part(new THREE.TorusGeometry(0.06, 0.015, 6, 12), 0x4a3a30, 0.42);
    part(snowSlab(0.3, 0.05, 0.3), 0xdfe9f7, 0.375);
    parent.add(ball);
    for (const s of [-1, 1]) tie(boat, s, -3.75, ball.position, 1.02);
    return { ball, boat, x: g.position.x - ball.position.x, z: g.position.z - ball.position.z };
  });

  // one mesh for all lines
  const n = lines.length * (SEG + 1) * SIDES, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), idx = [];
  for (let l = 0; l < lines.length; l++) for (let i = 0; i < SEG; i++) for (let k = 0; k < SIDES; k++) {
    const o = l * (SEG + 1) * SIDES, a = o + i * SIDES + k, b = o + i * SIDES + (k + 1) % SIDES;
    idx.push(a, b, a + SIDES, b, b + SIDES, a + SIDES);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x9a8a66, roughness: 0.95 }));
  mesh.name = 'mooringLines'; mesh.frustumCulled = false; mesh.castShadow = true;
  parent.add(mesh);

  const A = new THREE.Vector3(), B = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  function drawLines() {
    let o = 0;
    for (const l of lines) {
      l.boat.group.updateWorldMatrix(true, false);
      A.copy(l.from).applyMatrix4(l.boat.group.matrixWorld);
      B.copy(l.end); if (l.end.y === WATER_Y || l.ball) { l.ball = true; B.y += 0.44; }
      const d = A.distanceTo(B);
      l.long ??= d * l.slack;
      const sag = Math.max(0.012 * d, Math.sqrt(0.375 * d * Math.max(0, l.long - d))); // a hanging line, shallow
      side.subVectors(B, A).cross(up).normalize();
      for (let i = 0; i <= SEG; i++) {
        const t = i / SEG, x = A.x + (B.x - A.x) * t, y = A.y + (B.y - A.y) * t - 4 * sag * t * (1 - t), z = A.z + (B.z - A.z) * t;
        for (let k = 0; k < SIDES; k++, o += 3) {
          const a = k / SIDES * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
          nor[o] = side.x * c; nor[o + 1] = s; nor[o + 2] = side.z * c;
          pos[o] = x + R * nor[o]; pos[o + 1] = y + R * s; pos[o + 2] = z + R * nor[o + 2];
        }
      }
    }
    geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true;
  }

  return {
    update(t, rollScale) {
      // alongside she works against her fenders: off the wharf a little, never into it
      kr.update(t, rollScale, { x: 0.022 + 0.022 * Math.sin(0.37 * t), z: 0.045 * Math.sin(0.23 * t + 1), turn: 0.005 * Math.sin(0.29 * t + 2) });
      balls.forEach(({ ball, boat, x, z }, i) => {
        // at the mooring she swings slowly about the ball
        const a = 0.016 * Math.sin(0.11 * t + 2.4 * i) + 0.007 * Math.sin(0.27 * t + i), c = Math.cos(a), s = Math.sin(a);
        const back = 1 + 0.012 * Math.sin(0.19 * t + 4 * i);
        boat.update(t, rollScale, { x: back * (x * c + z * s) - x, z: back * (z * c - x * s) - z, turn: a });
        ball.position.y = WATER_Y + waveHeight(ball.position.x, ball.position.z, t);
        ball.rotation.set(0.10 * Math.sin(0.9 * t + i), 0, 0.10 * Math.sin(0.7 * t + 2 * i));
      });
      drawLines();
    },
  };
}
