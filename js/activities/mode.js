// activities/mode.js — "Explore the Village" with something to do on the way:
// parcels to deliver and snowballs to throw. Both are optional: without them
// it is walk/mode.js as it was. Knows nothing of the ornament hunt.
import { createChimes } from '../adventure/chimes.js';
import { sideOf, whereabouts } from '../adventure/bearing.js';
import { createTaskSign } from '../ui/taskSign.js';
import { createSounds } from './sounds.js';
import { createDelivery } from './delivery.js';
import { createSnowGame } from './snowGame.js';
import { homeOf } from './homes.js';

export function createExploreMode({ walk, interactions, signs, scene, camera, audio, people, fireworks }) {
  const sounds = createSounds(audio, createChimes(audio)), asked = new Set();
  let on = false;
  const enabled = () => on, tell = signs.tell;
  const delivery = createDelivery({
    scene, interactions, sounds, enabled, tell, onChange: () => sign?.show(on),
    onDone() { for (const x of [-16, 0, 16]) fireworks.rocket(x, -30); },
  });
  const snow = createSnowGame({
    scene, camera, interactions, sounds, enabled, tell, people: () => people.records, solid: (x, y, z) => Boolean(walk.ground?.solid(x, y, z)),
    onChange: (hit) => { sign?.show(on, hit); document.body.classList.toggle('throwing', Boolean(on && snow?.kind)); },
  });
  const sign = createTaskSign({ delivery, snow, onKey: key });

  // G: with snowballs a fresh start, with parcels the next label. A label read
  // for the second time also says how far and which way.
  function key() {
    if (!on) return;
    if (snow.kind) { snow.again(); return; }
    if (!delivery.active) { tell('Parcels to deliver are at the stand by the bait shop, snowballs on the promenade near the truck.', 7000); return; }
    const i = delivery.next(), { home } = delivery.run[i], h = homeOf(home), { me } = walk.player;
    if (asked.has(home)) tell(`${delivery.label(i)} ${whereabouts(Math.hypot(h.x - me.x, h.z - me.z), sideOf(me, h.x, h.z))}`, 8000);
    asked.add(home);
  }
  return {
    delivery, snow, key, look: walk.look,
    keys: new Set([...walk.keys, 'KeyG']),
    get throwing() { return Boolean(on && snow.kind); },
    toss() { if (on) snow.toss(); },
    enter() { on = true; walk.enter(); delivery.settle(); sign.show(true); },
    exit() { snow.leave(); delivery.leave(); on = false; sign.show(false); document.body.classList.remove('throwing'); walk.exit(); },
    putBack() { asked.clear(); delivery.stop(); tell('The parcels are back at the stand by the bait shop.', 5000); },
    update(dt) { walk.update(dt); const { me } = walk.player; delivery.update(dt, me); snow.update(dt, me); },
  };
}
