// speed/ahead.js — what is drawn before the picture itself: the harbour's
// mirror image and the moon's shadows, each only as often as the quality
// level asks. Drawing the mirror here, and not in the middle of the main
// picture (where three.js Reflector does it), also spares the renderer a
// check of every material twice a frame.
import * as THREE from 'three';
import { Pass } from 'three/addons/postprocessing/Pass.js';

// too small or too hidden to be told apart in moving water
const SMALL = ['greens', 'footprints', 'tyreTracks', 'village', 'people', 'snowDrifts'];

export function createAhead(scene, camera, water) {
  const draw = water.onBeforeRender;
  water.onBeforeRender = () => {};
  const small = SMALL.map((name) => scene.getObjectByName(name)).filter(Boolean);
  const was = small.map(() => true);
  const view = new THREE.Frustum(), m = new THREE.Matrix4();
  // the water in strips: its own bounding sphere reaches over the whole
  // village, and the mirror was drawn even where no water can be seen
  const all = new THREE.Box3().setFromObject(water), strips = [];
  for (let x = all.min.x; x < all.max.x; x += 20) {
    strips.push(new THREE.Box3(new THREE.Vector3(x, all.min.y, all.min.z), new THREE.Vector3(x + 20, all.max.y, all.max.z)));
  }
  const inView = () => { for (const b of strips) if (view.intersectsBox(b)) return true; return false; };
  const at = new THREE.Vector3(1e9, 0, 0), turn = new THREE.Quaternion();
  let mirrorEvery = 1, shadowEvery = 1, mirrorAll = true, frame = 0, sinceMirror = 1e9;

  const pass = new Pass();
  pass.needsSwap = false;
  pass.setSize = () => {};
  pass.render = (renderer) => {
    frame++; sinceMirror++;
    camera.updateMatrixWorld();
    // a cut to another shot must never show the old mirror image
    const cut = at.distanceToSquared(camera.position) > 1 || Math.abs(turn.dot(camera.quaternion)) < 0.9995;
    at.copy(camera.position); turn.copy(camera.quaternion);
    if (cut || sinceMirror >= mirrorEvery) {
      water.updateMatrixWorld();
      view.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      if (inView()) {
        if (!mirrorAll) for (let i = 0; i < small.length; i++) { was[i] = small[i].visible; small[i].visible = false; }
        draw.call(water, renderer, scene, camera);
        if (!mirrorAll) for (let i = 0; i < small.length; i++) small[i].visible = was[i];
        sinceMirror = 0;
      }
    }
    // only the moored boats move in the moonlight, and slowly
    renderer.shadowMap.autoUpdate = false;
    if (frame % shadowEvery === 0) renderer.shadowMap.needsUpdate = true;
  };
  return {
    pass,
    setQuality(level) {
      mirrorEvery = level.mirrorEvery; mirrorAll = level.mirrorAll; shadowEvery = level.shadowEvery;
      sinceMirror = 1e9; frame = -1; // both at once after a change
    },
  };
}
