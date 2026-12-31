// adventure/finale.js — what the village does when its tree is whole again.
// The strings of light go out, the song falls silent. On the wharf the twelve
// ornaments light one after another, then the star. From there the light runs
// out over the harbour and the houses, the bells play "Joy to the World" with
// a house for every note, and Santa comes by. Then all is as it was.
import * as THREE from 'three';
import { TREE } from '../traps.js';
import { TUNE, TUNE_ENDS, BEAT } from './chimes.js';

const DARK = 3.4, FIRST = 5, EACH = 0.45, STAR = FIRST + 12 * EACH + 0.6, VILLAGE = STAR + 3.4, SONG = VILLAGE + 2.2, SANTA = SONG + 13, END = SONG + TUNE_ENDS + 9;
const HOUSES = ['heroRoof', 'houseNF', 'houseE2', 'houseE1', 'church', 'houseW', 'houseGM', 'houseCW']; // from left to right, as seen from the water: high D to low D
const COLOURS = [[1.6, 0.2, 0.14], [1.6, 1.0, 0.32], [0.25, 1.4, 0.45], [0.4, 0.9, 1.7]];
const ease = (v) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); };
const HERE = { x: -8, y: 6.6, z: -62, look: [6.5, 11.6, -4], fov: 47 };

export function createFinale({ scene, camera, dip, lightShow, musicShow, audio, prefs, fireworks, sleigh, picture, env, chimes, hunt, tell, songPaused, onEnd }) {
  let t = -1, wasPaused = false, view = null, done = {}, note = 0, volume = 1, jingle = 0, wave = 0, star = null;
  const look = { x: 0, y: 0, z: 0 }, onceDone = (name, at, fn) => { if (t >= at && !done[name]) { done[name] = true; fn(); } };
  const middle = new THREE.Vector3(TREE.x, 0, TREE.z);
  const starGlow = (k) => { star ??= scene.getObjectByName('trapTree:glow'); star?.material.color.setScalar(k); };

  // how bright a bulb is: dark, then lit as the wave from the tree reaches it.
  // During the tune the strings rest low; a note lifts its own house, and every
  // two bars a ring of light runs out from the tree over the whole village.
  const lift = new Map(), low = () => 1 - 0.5 * ease((t - SONG + 1) / 1.5) + 0.5 * ease((t - SONG - TUNE_ENDS) / 0.3);
  const shapeOf = (zone) => (pos) => {
    if (t < DARK + 0.4) return 1 - ease(t / 2.6);
    const far = Math.hypot(pos.x - middle.x, pos.z - middle.z) + 0.25 * pos.y, behind = wave - far;
    if (behind < 0) return 0;
    let v = Math.min(1, behind / 1.2) * low() + 1.5 * Math.exp(-behind / 2.2);
    const since = t - SONG;
    if (since > 0 && since < TUNE_ENDS + 6) { const r = (since % (8 * BEAT)) * 15 - far; if (r > 0) v += 0.9 * Math.exp(-r / 3); }
    const n = lift.get(zone);
    if (n && t >= n.at) v += 1.9 * Math.exp(-(t - n.at) / n.long);
    return v;
  };
  const shapes = new Map(lightShow.zones.map((z) => [z, shapeOf(z)]));
  // rockets that burst high over the roofs, where this picture has its sky
  function salute(n) {
    for (let i = 0; i < n; i++) {
      fireworks.rocket(-24 + 48 * Math.random(), -22);
      Object.assign(fireworks.rockets.at(-1), { tx: -34 + 62 * (i + Math.random()) / n, ty: 27 + 9 * Math.random(), tz: -12 + 14 * Math.random(), dur: 1.3 + 0.32 * i });
    }
  }
  function shut(on) { // every string of the village, or none
    for (const z of lightShow.zones) lightShow.setZoneShape(z, shapes.get(z));
    if (!on) lightShow.clearZoneShapes();
  }
  function music(v) { if (Math.abs(v - volume) > 0.02 || (v === 1) !== (volume === 1)) { volume = v; audio.setMusicVolume(v * prefs.get('music')); } }
  function cut(to) { dip(() => { if (t < 0) return; view = to; document.body.classList.add('finale'); camera.fov = to === 'tree' ? 50 : HERE.fov; camera.updateProjectionMatrix(); picture.setView(null); env.setEyes(1); aim(); }); }
  function aim() {
    if (view === 'tree') { // a slow walk along the wharf, the village behind
      const a = 4.98 - 0.035 * (t - DARK), r = 5.2;
      camera.position.set(TREE.x + r * Math.cos(a), 2.85, TREE.z + r * Math.sin(a));
      look.x = TREE.x; look.y = 3.0; look.z = TREE.z;
    } else {
      const s = ease((t - VILLAGE) / (END - VILLAGE));
      camera.position.set(HERE.x + 3 * s, HERE.y + 0.8 * s, HERE.z + 3 * s); [look.x, look.y, look.z] = HERE.look;
    }
    camera.lookAt(look.x, look.y, look.z);
  }
  function stop() {
    if (t < 0) return;
    t = -1; view = null; lift.clear(); document.body.classList.remove('finale');
    shut(false); lightShow.clearEffects(); lightShow.clearZonePulses(); starGlow(1); music(1); musicShow.calm(false); if (wasPaused) songPaused(true); hunt.celebrated(); hunt.settle(); tell(null);
  }
  function finish() { if (view) dip(() => { if (t >= 0) { stop(); onEnd(); } }); else { stop(); onEnd(); } }
  return {
    look, stop,
    get on() { return t >= 0; }, get cut() { return view !== null; }, get time() { return t; }, ends: END,
    start() { if (t >= 0) return; t = 0; wasPaused = songPaused(false); view = null; done = {}; note = 0; wave = 0; jingle = 0; musicShow.calm(true); tell('That was the last one. Listen…', 5000); },
    skip() { if (t > 1 && !done.finish) { done.finish = true; finish(); } },
    update(dt) {
      if (t < 0) return;
      t += dt;
      shut(true); music(1 - ease(t / 2.6));
      const lit = (t - FIRST) / EACH;
      for (const [i, it] of hunt.items.entries()) { // the ornaments, one by one
        const since = lit - i;
        it.material.emissiveIntensity = t < 2.6 ? 0.35 * (1 - ease(t / 2.6)) + 0.04 : since < 0 ? 0.04 : 0.75 + 1.1 * Math.exp(-since / 1.5);
        onceDone(`o${i}`, FIRST + i * EACH, () => chimes.ring(293.66 * 2 ** ([0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19][i] / 12) * 2, 0.07));
      }
      starGlow(t < STAR ? 1 - 0.85 * ease(t / 2.6) : 1.25 + 2.2 * Math.exp(-(t - STAR) / 1.4));
      wave = t < STAR + 0.7 ? 0 : t < SONG - 1.4 ? Math.min(5.5, (t - STAR - 0.7) * 2.6) : 5.5 + (t - SONG + 1.4) * 9.5;
      onceDone('tree', DARK, () => { tell(null); cut('tree'); });
      onceDone('star', STAR, () => { chimes.toll(0.22); chimes.found(); });
      onceDone('village', VILLAGE, () => cut('village'));
      onceDone('toll', SONG - 1.4, () => chimes.toll(0.24));
      while (note < TUNE.length && t >= SONG + TUNE[note].at - 0.05) { // a bell and its house
        const { at, degree, long } = TUNE[note], zone = HOUSES[7 - degree];
        chimes.note(degree, Math.max(0, SONG + at - t));
        lift.set(zone, { at: SONG + at, long: Math.max(0.3, 0.7 * long) }); if (zone === 'heroRoof') lift.set('heroWindows', lift.get(zone));
        lightShow.pulseZone(zone, COLOURS[Math.floor(at / BEAT / 8) % 4], { duration: Math.max(0.45, long * 1.1), brightness: 3 });
        if (zone === 'heroRoof') lightShow.pulseZone('heroWindows', COLOURS[1], { duration: 0.5, brightness: 2.2 });
        note++;
      }
      onceDone('sky', SONG + 8 * BEAT, () => salute(4));
      onceDone('santa', SANTA, () => sleigh.launch({ duration: 14, from: new THREE.Vector3(-110, 45, 110), to: new THREE.Vector3(190, 48, 110) }));
      if (sleigh.flying && done.santa && (jingle -= dt) < 0) { jingle = 0.27; chimes.sleighBells(0.012 * Math.sin(Math.PI * sleigh.progress)); }
      onceDone('last', SONG + TUNE_ENDS, () => { for (const z of lightShow.zones) lift.set(z, { at: SONG + TUNE_ENDS, long: 2.2 }); chimes.toll(0.2); salute(9); tell('The tree is whole again. Merry Christmas from everyone in the village.', 8000); });
      onceDone('finish', END, finish);
      if (view) aim();
    },
  };
}
