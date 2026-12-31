// people/shadows.js — soft contact-shadow blobs (round 18 step 4). One
// InstancedMesh of flat, alpha-mapped black planes: one per person plus the
// dog and the snowman (17 slots: standers, walkers, dog, snowman). No shadow
// maps and no PointLights — just baked darkness lying on the ground.
// Standers and the snowman are placed once at build time; animatePeople moves
// the walkers and the dog, so syncBlobShadows re-reads their records every
// frame (called right after animatePeople from people.js).
import * as THREE from 'three';
import { WALKERS, SNOWMAN } from './placements.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _upY = new THREE.Vector3(0, 1, 0);

// 64×64 alpha map: white middle fading to black edge
function blobAlpha() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.55, '#9c9c9c');
  grad.addColorStop(1, '#000000');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// one blob: lies at gy + 0.012, yawed with its figure, w wide × d deep
function setBlob(im, slot, x, gy, z, yaw, w, d) {
  _q.setFromAxisAngle(_upY, yaw);
  _m.compose(_p.set(x, gy + 0.012, z), _q, _s.set(w, 1, d));
  im.setMatrixAt(slot, _m);
}

export function buildBlobShadows(stands) {
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.rotateX(-Math.PI / 2); // flat on the ground, normal up
  const mat = new THREE.MeshBasicMaterial({
    color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    alphaMap: blobAlpha(),
  });
  const im = new THREE.InstancedMesh(geo, mat, stands.length + WALKERS.length + 2);
  im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  im.frustumCulled = false;
  // standers first (people are 0.95·s wide × 0.80·s deep), then the walkers
  // (synced per frame), the dog and the round snowman
  stands.forEach((st, i) => {
    const s = st.plan.h / 1.7;
    setBlob(im, i, st.plan.x, st.plan.gy, st.plan.z, st.mesh.rotation.y,
      0.95 * s, 0.8 * s);
  });
  const snow = stands.length + WALKERS.length + 1;
  setBlob(im, snow, SNOWMAN.x, SNOWMAN.gy, SNOWMAN.z, 0, 1.3, 1.3);
  im.instanceMatrix.needsUpdate = true;
  return im;
}

// walkers + dog every frame, straight from the records animate.js wrote
export function syncBlobShadows(world) {
  const im = world.blobIm;
  if (!im) return;
  const base = world.stands.length;
  world.walkers.forEach((wk, i) => {
    setBlob(im, base + i, wk.rec.x, wk.w.gy, wk.rec.z, wk.rec.yaw,
      0.95 * wk.s, 0.8 * wk.s);
  });
  if (world.dog) {
    const d = world.dog.mesh;
    setBlob(im, base + world.walkers.length, d.position.x, d.position.y,
      d.position.z, d.rotation.y, 0.5, 0.95);
  }
  im.instanceMatrix.needsUpdate = true;
}
