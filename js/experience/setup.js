// experience/setup.js — the ways to visit, put together: main.js gives the
// village, this makes the modes, their menu and their sounds.
import { createExperience } from './manager.js';
import { createPrefs } from './prefs.js';
import { createShowMode } from './showMode.js';
import { createWalkMode } from '../walk/mode.js';
import { createExploreMode } from '../activities/mode.js';
import { createAdventureMode } from '../adventure/mode.js';
import { createRelaxMode } from '../relax/mode.js';
import { createHousesMode } from '../wonders/mode.js';
import { createInteractions } from '../interact/registry.js';
import { createAmbient } from '../sound/ambient.js';
import { createMenu } from '../ui/menu.js';
import { createSigns } from '../ui/signs.js';
import { createInfo } from '../ui/info.js';

export function createVisit({ scene, camera, renderer, canvas, controls, cinematic, lean, fade, env, people, picture, audio, musicShow, player, songBar, lightShow, fireworks, sleigh, songPaused, reduced, onCam, onFullscreen, toast }) {
  const prefs = createPrefs();
  if (prefs.get('view') === 'free') prefs.set('view', 'auto'); // the show starts with its own camera
  audio.setMusicVolume(prefs.get('music'));
  prefs.onChange((k, v) => { if (k === 'music') audio.setMusicVolume(v); if (k === 'lookSpeed') walk.input.setSpeed(v); });
  const experience = createExperience({ fade }), ambient = createAmbient(audio, prefs);
  const signs = createSigns({ prefs, onPrompt: () => interactions.use() });
  const interactions = createInteractions({ onPrompt: (words) => signs.prompt(words) });

  const show = createShowMode({ camera, controls, cinematic, lean, fade, prefs, onCam });
  const walk = createWalkMode({
    scene, camera, canvas, env, people, prefs, interactions, picture,
    onPlace: signs.place, onStick: signs.stick, onThrow: () => explore.toss(), onStep: (me) => ambient.step(houses.indoors ? !houses.visitor.room.snow : me.z < -15.4 && me.x < 0), // boards, or snow
    onLock: (on) => { if (!on) songBar.wake(); },
  });
  const relax = createRelaxMode({ camera, prefs, dip: experience.dip, picture, reduced, calm: musicShow.calm, onSpot: (s) => signs.place(s.name) });
  const explore = createExploreMode({ walk, interactions, signs, scene, camera, audio, people, fireworks });
  experience.add('show', show); experience.add('explore', explore); experience.add('relax', relax);
  const adventure = createAdventureMode({ walk, interactions, signs, scene, camera, dip: experience.dip, lightShow, musicShow, audio, prefs, fireworks, sleigh, picture, env, songPaused });
  experience.add('adventure', adventure);
  const houses = createHousesMode({ walk, interactions, signs, prefs, scene, camera, renderer, picture, dip: experience.dip, player });
  experience.add('houses', houses);
  const onFoot = () => ['explore', 'adventure', 'houses'].includes(experience.name), inland = { y: 0, z: 40 };

  // the two benches on the quay: sit down, and it is the relaxing mode
  for (const [id, x] of [['bench-e', 6.6], ['bench-w', -6.2]]) {
    interactions.add({ id, kind: 'seat', x, y: 0, z: -11.1, reach: 1.9, prompt: 'Sit down for a while', enabled: () => experience.name === 'explore', use: () => { prefs.set('spot', 'bench'); experience.go('relax'); } });
  }

  let bare = false;
  function hide(on) {
    bare = on; document.body.classList.toggle('bare', on);
    if (on) toast(window.matchMedia('(pointer: coarse)').matches ? 'Tap to bring the controls back' : 'Press H to bring the controls back');
    else songBar.wake();
  }
  const menu = createMenu({ experience, prefs, onHide: () => hide(true), onFullscreen, onHuntAgain: () => adventure.again(), onParcelsBack: () => explore.putBack() });
  const info = createInfo({ player, menu: document.getElementById('modes'), onOpen: () => { menu.open(false); if (bare) hide(false); }, onClose: () => songBar.wake() });
  experience.onChange((name) => { signs.place(null); if (name !== 'show') signs.introduce(name); else signs.introduce(null); songBar.wake(); });
  canvas.addEventListener('pointerup', (ev) => { if (ev.pointerType === 'touch') { if (bare) hide(false); else if (!explore.throwing) songBar.wake(); } });

  return {
    prefs, experience, interactions, ambient, menu, info, show, walk, explore, relax, adventure, houses, signs, hide,
    // true: the key was for the way of visiting, not for the show
    key(ev) {
      if (menu.owns(ev)) return true;
      if (ev.key === 'h' || ev.key === 'H') { hide(!bare); return true; }
      if (ev.key === 'Escape' && bare) { hide(false); return true; }
      if (['1', '2', '3', '4', '5'].includes(ev.key)) { experience.go(experience.shown[ev.key - 1]); return true; }
      if (experience.name === 'adventure' && ev.code === 'KeyG') { adventure.hint(); return true; }
      if (experience.name === 'explore' && ev.code === 'KeyG') { explore.key(); return true; }
      if (experience.name === 'houses' && ev.code === 'KeyG') { houses.next(); return true; }
      if (experience.name === 'relax' && !ev.shiftKey && (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft')) { ev.preventDefault(); relax.step(ev.key === 'ArrowRight' ? 1 : -1); return true; }
      return experience.takesKey(ev);
    },
    // walking hands stay on the keys: only leaving the picture wakes the bars
    wakes: (ev) => !bare && (!onFoot() || !(ev.target === canvas || walk.input.locked || (ev.type === 'keydown' && experience.takesKey(ev)))),
    update(dt) {
      if (!walk.ground && document.visibilityState === 'visible') walk.prepare(3); // a little of the walking map with every picture
      experience.update(dt);
      ambient.update(dt, houses.indoors ? inland : camera.position); // indoors the sea is far away
      document.body.classList.toggle('awake', !bare && (songBar.awake || menu.opened));
    },
  };
}
