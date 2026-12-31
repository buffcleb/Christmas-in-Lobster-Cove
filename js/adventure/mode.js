// adventure/mode.js — "Christmas Adventure": walking as in walk/mode.js, with
// the ornament hunt on top, and the village's celebration at its end.
import { createChimes } from './chimes.js';
import { createHunt } from './hunt.js';
import { createFinale } from './finale.js';
import { TREE_SPOT } from './ornaments.js';
import { whereabouts } from './bearing.js';
import { createHuntSign } from '../ui/huntSign.js';

export function createAdventureMode({ walk, interactions, signs, ...village }) {
  const { scene, audio, dip } = village, chimes = createChimes(audio);
  let on = false, asked = null;
  const hunt = createHunt({
    scene, interactions, chimes,
    onFound(it, n) {
      asked = null; sign.show();
      signs.tell(n < hunt.total ? `You found ${it.name}. It hangs on the trap tree again: ${n} of ${hunt.total}.` : `You found ${it.name}.`, 6000);
    },
    onAll: () => { if (on) begin(); },
  });
  const finale = createFinale({ ...village, dip, chimes, hunt, tell: signs.tell, onEnd: () => { if (on) { walk.see(); interactions.clear(); sign.show(); } } });
  const begin = () => { interactions.clear(); finale.start(); };
  const skip = { id: 'skip', prompt: 'Back to the village', use: () => finale.skip() };
  const sign = createHuntSign({ hunt, onHint: hint });
  interactions.add({ id: 'trap-tree', kind: 'object', ...TREE_SPOT, y: 1.5, reach: 2.4, prompt: 'Light the tree again', enabled: () => on && hunt.finished && !finale.on, use: begin });

  // first the clue of the nearest one, asked again: how far and which way
  function hint() {
    if (!on || finale.on) return;
    const n = hunt.nearest(walk.player.me);
    if (!n) { signs.tell('All twelve are on the tree. Go to the wharf to light it again.', 7000); return; }
    const again = asked === n.item.id; asked = n.item.id;
    signs.tell(again ? `${n.item.clue} ${whereabouts(n.distance, n.side)}` : n.item.clue, 9000);
  }
  return {
    hunt, finale, hint, chimes,
    keys: new Set([...walk.keys, 'KeyG']),
    get look() { return finale.cut ? finale.look : walk.look; },
    enter() { on = true; walk.enter(); hunt.setOn(true); sign.show(true); if (hunt.ready) begin(); },
    exit() { on = false; finale.stop(); hunt.setOn(false); sign.show(false); walk.exit(); asked = null; },
    // all ornaments back to where the wind took them
    again() { finale.skip(); if (finale.on) return; hunt.reset(); asked = null; sign.show(); signs.tell('The wind has been at the tree again. Twelve ornaments are out there somewhere.', 7000); },
    update(dt) {
      if (finale.on) {
        walk.input.read(dt); // what is pressed now is not walked later
        finale.update(dt);
        interactions.offer(finale.on && finale.time > 6 ? skip : null);
        return;
      }
      walk.update(dt); hunt.update(dt, walk.player.me);
    },
  };
}
