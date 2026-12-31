// experience/showMode.js — the Christmas light show as it always was: the
// cinematic camera, or the free one round the village. New: one view can be
// held for as long as one likes (prefs 'view': auto, free or a shot's name).
import * as THREE from 'three';
import { applyFreeLimits, outsideFreeLimits, easeLens, SHOT_NAMES } from '../camera.js';

export function createShowMode({ camera, controls, cinematic, lean, fade, prefs, onCam }) {
  let exitFading = false, kept = null;
  const clampPivot = () => {
    // the orbit pivot stays over the village (round 24 step 3a): panning can't
    // drag it into the fields, out to sea or up into the sky
    const t = controls.target;
    t.x = THREE.MathUtils.clamp(t.x, -26, 30);
    t.y = THREE.MathUtils.clamp(t.y, 1, 12);
    t.z = THREE.MathUtils.clamp(t.z, -24, -2);
  };
  // Leaving the cinematic camera must end on a good village view whatever the
  // shot was: a pose outside the free camera's limits (the coast shot looks to
  // sea, the sleigh rides high) goes dark, lands on the village vantage, and
  // comes back. The others hand over in place.
  function toggleCam() {
    const on = cinematic.toggle();
    if (!on && !exitFading) {
      clampPivot();
      if (outsideFreeLimits(camera.position, controls.target)) {
        exitFading = true;
        fade.classList.add('on');
        setTimeout(() => {
          if (!cinematic.resting) {
            camera.position.set(3, 11.2, -83);
            controls.target.set(3, 8.5, -8);
            controls.update();
          }
          fade.classList.remove('on');
          setTimeout(() => { exitFading = false; }, 500);
        }, 320);
      }
    }
    onCam(on);
    return on;
  }
  // auto: the camera follows the music. free: the visitor moves it. Any other
  // name: that view stays.
  function setView(view) {
    const lock = SHOT_NAMES.includes(view) ? view : null;
    cinematic.lock(lock);
    if (cinematic.active !== (view !== 'free')) toggleCam();
    else onCam(cinematic.active);
  }
  prefs.onChange((k, v) => { if (k === 'view' && !cinematic.resting) setView(v); });
  return {
    toggleCam, setView,
    get look() { return cinematic.active ? cinematic.look : controls.target; },
    enter() {
      cinematic.rest(false);
      if (kept) { camera.position.copy(kept.p); controls.target.copy(kept.t); }
      const view = prefs.get('view');
      if ((view === 'free') === cinematic.active || view !== 'auto') setView(view);
    },
    exit() {
      kept = cinematic.active ? null : { p: camera.position.clone(), t: controls.target.clone() };
      cinematic.rest(true); // it stays on or off as it was, but lets go of the camera
    },
    update(dt) {
      if (cinematic.active) { cinematic.update(dt); lean.update(dt); }
      else if (!exitFading) {
        clampPivot();
        controls.update();
        applyFreeLimits(camera, dt);
        easeLens(camera, dt);
      }
    },
  };
}
