// Round 24 step 4: the cinematic lean. While the cinematic camera runs a
// shot, dragging leans the view away from it and the wheel zooms; 3.5 s
// after the last touch everything drifts back to the shot's own framing.
// The lean lives HERE, not in the shots, so a cut to another shot keeps it.
// With yaw 0, pitch 0 and zoom 1 applyToShot returns without touching the
// frame, so an untouched shot is bit-identical to before this file existed.
import * as THREE from 'three';

const YAW_LIM = 0.6;            // rad, drag range for the wide shots
const PITCH_LO = -0.35, PITCH_HI = 0.12;
const ZOOM_LO = 0.7, ZOOM_HI = 1.3;
const IDLE = 3.5;               // s of no touch before the drift-back starts
const DECAY = 0.9;              // 1/s — e^(-DECAY·dt) per frame toward rest
const HERO_YAW = 0.35;          // the hero close-up leans less (tight frame)
const COAST_YAW = 0.5;          // the sea shot turns its look, not its feet
const HERO_X = 28;              // never swing into the lighthouse rocks
const HERO_Y = 1.2;             // never dip to ground/water level
const PHI_SAFE = 0.05;          // keep the spherical poles out of reach

const _off = new THREE.Vector3();
const _sph = new THREE.Spherical();

/**
 * Create the lean state. `now` is injectable (s per clock) so checks can
 * drive the idle decay without waiting on the wall clock.
 */
export function createLean({ now = () => performance.now() / 1000 } = {}) {
  let yaw = 0, pitch = 0, zoom = 1;
  let lastTouch = -Infinity;

  function drag(dx, dy) {
    yaw = THREE.MathUtils.clamp(yaw - dx * 0.004, -YAW_LIM, YAW_LIM);
    pitch = THREE.MathUtils.clamp(pitch - dy * 0.003, PITCH_LO, PITCH_HI);
    lastTouch = now();
  }

  function wheel(deltaY) {
    zoom = THREE.MathUtils.clamp(zoom * Math.exp(deltaY * 0.001), ZOOM_LO, ZOOM_HI);
    lastTouch = now();
  }

  // exponential approach to rest once the idle window has passed
  function update(dt) {
    if (now() - lastTouch < IDLE) return;
    const k = Math.exp(-DECAY * dt);
    yaw *= k;
    pitch *= k;
    zoom = 1 + (zoom - 1) * k;
  }

  /**
   * Bend one frame of a shot's {pos, look} by the current lean.
   * postcard/hero: the camera orbits the look-at (theta += yaw,
   * phi += pitch, radius *= zoom); hero additionally never passes x 28 or
   * y 1.2. coast: the camera stays put and only the look direction turns,
   * yaw capped at ±0.5. sleigh: never leans.
   */
  function applyToShot(name, ctx) {
    if (name === 'sleigh') return;
    if (yaw === 0 && pitch === 0 && zoom === 1) return; // untouched: exact
    if (name === 'coast') {
      const y = THREE.MathUtils.clamp(yaw, -COAST_YAW, COAST_YAW);
      _off.copy(ctx.look).sub(ctx.pos);
      _sph.setFromVector3(_off);
      _sph.theta += y;
      _sph.phi = THREE.MathUtils.clamp(_sph.phi + pitch, PHI_SAFE, Math.PI - PHI_SAFE);
      _off.setFromSpherical(_sph);
      ctx.look.copy(ctx.pos).add(_off);
      return;
    }
    // postcard (and hero with its tighter yaw cap): orbit around the look-at
    const y = name === 'hero' ? THREE.MathUtils.clamp(yaw, -HERO_YAW, HERO_YAW) : yaw;
    _off.copy(ctx.pos).sub(ctx.look);
    _sph.setFromVector3(_off);
    _sph.theta += y;
    _sph.phi = THREE.MathUtils.clamp(_sph.phi + pitch, PHI_SAFE, Math.PI - PHI_SAFE);
    _sph.radius *= zoom;
    _off.setFromSpherical(_sph);
    ctx.pos.copy(ctx.look).add(_off);
    if (name === 'hero') {
      ctx.pos.x = Math.min(ctx.pos.x, HERO_X);
      ctx.pos.y = Math.max(ctx.pos.y, HERO_Y);
    }
  }

  return {
    drag, wheel, update, applyToShot,
    get state() { return { yaw, pitch, zoom }; },
  };
}
