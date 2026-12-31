// relax/mode.js — "Relax and Enjoy": one fine view, for as long as one likes.
// The eye wanders a little (or not at all), the view can change by itself,
// and the lights either follow the song or simply glow.
import { SPOTS } from './spots.js';

const LAP = 64, STAY = 75; // seconds: one round of the wandering eye; one view when they change by themselves

export function createRelaxMode({ camera, prefs, dip, picture, calm, reduced = false, onSpot = () => {} }) {
  let spot = SPOTS[0], t = 0, on = false, stay = 0;
  const look = { x: 0, y: 0, z: 0 };
  const find = (id) => SPOTS.find((s) => s.id === id) || SPOTS[0];

  function aim() {
    const move = prefs.get('drift') && !reduced ? 1 : 0, a = t / LAP * 2 * Math.PI, [dx, dy, dz] = spot.drift;
    // starts at rest and never jerks: sine for the way, its slower brother for height
    const s = Math.sin(a) * move, h = (1 - Math.cos(a * 0.5)) * 0.5 * move;
    camera.position.set(spot.eye[0] + dx * s, spot.eye[1] + dy * h, spot.eye[2] + dz * s);
    camera.lookAt(look.x, look.y, look.z);
  }
  function sit(next) {
    spot = next; t = 0; stay = 0;
    [look.x, look.y, look.z] = spot.look;
    camera.fov = spot.fov; camera.updateProjectionMatrix();
    aim(); onSpot(spot);
  }
  function show(id) { // another view, behind a short dark moment
    if (on && id !== spot.id) dip(() => { if (on) sit(find(id)); });
  }
  const step = (n) => prefs.set('spot', SPOTS[(SPOTS.indexOf(spot) + n + SPOTS.length) % SPOTS.length].id);
  prefs.onChange((k, v) => {
    if (k === 'spot') show(v);
    if (k === 'steady' && on) calm(v);
    if (k === 'cycle') stay = 0;
  });
  return {
    look, step, get spot() { return spot; },
    enter() { on = true; picture.setView(null); sit(find(prefs.get('spot'))); calm(prefs.get('steady')); },
    exit() { on = false; calm(false); },
    update(dt) {
      t += dt; aim();
      if (!prefs.get('cycle')) return;
      stay += dt;
      if (stay > STAY) { stay = 0; step(1); }
    },
  };
}
