// Rocket smoothness check — pure Node, no browser. Run with: npm run check
//
// Imports js/fireworks.js directly, attaches a still camera, launches
// rockets and steps update() in exact 1/60 s increments. No rocket may move
// more than 1.5 m in one 1/60 s step (the 60 fps smoothness contract).
//
// The previous browser-based version of this test missed jumps because
// headless Chromium ran at ~8 fps: positions were sampled over ~180 ms
// windows and normalized by dt, which hid per-frame spikes. Stepping the
// module directly at exactly 1/60 s measures the real per-frame step.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createFireworks } from '../js/fireworks.js';

const STEP = 1 / 60;
const MAX_STEP = 1.5;
const STEPS = 240; // 4 s — every rocket bursts within 1.8 s of launch
const SPOTS = [
  [-10, 6], [-4, 10], [2, 5], [8, 9], [-7, 12], [5, 7], [11, 6], [0, 11],
];

test('no rocket moves more than 1.5 m in one 1/60 s step', () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 700);
  camera.position.set(0, 4, 20); // still camera: set once, never moved
  camera.lookAt(0, 6, 0);
  camera.updateMatrixWorld();

  const fw = createFireworks(scene, { camera });
  for (const [x, z] of SPOTS) fw.rocket(x, z);
  assert.equal(fw.rockets.length, SPOTS.length, 'all rockets should be in flight');

  // previous position per rocket id (launch spot at t = 0)
  const prev = new Map();
  for (const r of fw.rockets) prev.set(r.id, { x: r.x, y: r.y, z: r.z });

  let t = 0;
  let maxStep = 0;
  let worst = null;
  for (let i = 0; i < STEPS; i++) {
    t += STEP;
    fw.update(t, STEP);
    for (const r of fw.rockets) {
      const p = prev.get(r.id);
      if (p) {
        const d = Math.hypot(r.x - p.x, r.y - p.y, r.z - p.z);
        if (d > maxStep) {
          maxStep = d;
          worst = `rocket ${r.id} at step ${i + 1}`;
        }
      }
      prev.set(r.id, { x: r.x, y: r.y, z: r.z });
    }
  }

  // non-vacuity: every rocket actually flew and burst
  assert.equal(fw.flights.length, SPOTS.length, 'every rocket should have burst');
  assert.equal(fw.rockets.length, 0, 'all rockets should have finished');
  assert.ok(worst, 'rockets should have moved at least once');
  assert.ok(
    maxStep <= MAX_STEP,
    `${worst} moved ${maxStep.toFixed(2)} m in one 1/60 s step (max ${MAX_STEP})`,
  );
  console.log(`smoothness ok: worst 1/60 s step ${maxStep.toFixed(2)} m (max ${MAX_STEP})`);
});