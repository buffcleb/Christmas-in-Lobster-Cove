// walk/mode.js — "Explore the Village": puts map, person, input and camera
// together. The show, the music and the village go on by themselves.
import { scanVillage } from './scan.js';
import { createGround } from './ground.js';
import { createPlayer, EYE } from './player.js';
import { createInput, MOVE_KEYS } from './input.js';
import { START, STARTS, closed, treeCircles, placeAt } from './places.js';

const FOV = 64, STRIDE = 0.78;

export function createWalkMode({ scene, camera, canvas, env, people, prefs, interactions, picture, onPlace = () => {}, onLock, onStick, onThrow, onStep = () => {} }) {
  const scan = scanVillage(scene, { starts: STARTS, closed, circles: treeCircles(env.forest.trees) });
  let ground = null, outside = null, player = null, place = null, sinceStep = 0;
  const input = createInput(canvas, { onLock, onStick, onThrow, onUse: () => interactions.use() });
  const look = { x: 0, y: 0, z: 0 };

  // draws the map in pieces of a few milliseconds; Infinity: all of it now
  function prepare(ms) {
    const end = performance.now() + ms;
    while (!ground) {
      const r = scan.next();
      if (r.done) {
        ground = createGround(r.value);
        outside = player = createPlayer(ground, { others: () => people.records });
        player.place(START.x, START.z, START.yaw, 0.06);
      } else if (performance.now() > end) return false;
    }
    return true;
  }
  function aim(headUp = 0) {
    const { me } = player;
    camera.position.set(me.x, me.y + EYE + headUp, me.z);
    camera.rotation.set(me.pitch, me.yaw, 0, 'YXZ');
    look.x = me.x - Math.sin(me.yaw) * 7; look.y = me.y + EYE; look.z = me.z - Math.cos(me.yaw) * 7;
  }
  // the eyes of someone walking: a wide lens, no blur, used to the dark
  function see() {
    camera.fov = FOV; camera.updateProjectionMatrix();
    picture.setView({ lens: 0 }); env.setEyes(3); aim();
  }
  // on another floor than the village's: a room (wonders/); null: outside again
  function stand(floor, { x, z, yaw, pitch = 0 }) {
    player = floor ? createPlayer(floor) : outside; place = null; onPlace(null);
    player.place(x, z, yaw, pitch); aim();
  }
  return {
    prepare, look, see, stand,
    get indoors() { return player !== outside; },
    keys: new Set([...Object.keys(MOVE_KEYS), 'KeyE', 'ShiftLeft', 'ShiftRight']),
    get player() { return player; }, get ground() { return ground; }, get input() { return input; },
    enter() {
      prepare(Infinity);
      see();
      input.start(); input.setSpeed(prefs.get('lookSpeed')); place = null;
      if (!window.matchMedia('(pointer: coarse)').matches) input.lock(); // else, or if refused: a click, or dragging
    },
    exit() { player = outside; input.stop(); interactions.clear(); picture.setView(null); env.setEyes(1); onPlace(null); },
    update(dt) {
      const went = player.update(dt, input.read(dt)), { me } = player;
      // the head's rise and fall, only when asked for
      const nod = prefs.get('headMove') ? 0.022 * Math.min(1, me.speed / 1.5) * Math.sin(me.travel / STRIDE * 2 * Math.PI) : 0;
      aim(nod);
      sinceStep += went;
      if (sinceStep > STRIDE) { sinceStep = 0; onStep(me); }
      if (player !== outside) return; // a room says itself what can be done in it
      const now = placeAt(me.x, me.z);
      if (now !== place) { place = now; if (now) onPlace(now); }
      interactions.update(me);
    },
  };
}
