// activities/snowGame.js — the "Snowball Challenge": one minute from the first
// throw, or practice without a clock. Counts throws that have come down, hits
// among them, and keeps the best minute in the browser.
import { createAdventureKit } from '../adventure/kit.js';
import { HEAPS } from '../story/pastimes.js';
import { createTargets } from './targets.js';
import { createSnowballs } from './snowballs.js';

export const MINUTE = 60, WAIT = 0.42; // seconds: a round, between two throws
export const AREA = { id: 'snowballs', x: 13.2, z: -10.7, reach: 5.2 };

export function createSnowGame({ scene, camera, interactions, sounds, solid, people, store = globalThis.localStorage, enabled = () => true, tell = () => {}, onChange = () => {} }) {
  const kit = createAdventureKit({ store, key: 'lobster-town-snowballs' });
  kit.load(); kit.areas.add(AREA);
  const targets = createTargets(scene, sounds), balls = createSnowballs({ scene, solid, people, targets, sounds, onLand });
  let kind = null, thrown = 0, hits = 0, landed = 0, clock = 0, running = false, over = false, wait = 0, shownSecond = -1;
  const best = () => { const b = Number(kit.flag.get('best')); return Number.isInteger(b) && b > 0 ? b : 0; };
  const accuracy = () => (landed ? Math.round(100 * hits / landed) : 0);
  const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  const summary = () => `${count(hits, 'hit')} with ${count(landed, 'snowball')}, ${accuracy()} percent.`;

  function onLand(target) {
    if (!kind) return;
    landed++; if (target) hits++;
    onChange(Boolean(target));
  }
  function start(which) {
    kind = which; thrown = hits = landed = 0; clock = MINUTE; running = over = false; wait = 0.3; shownSecond = -1;
    balls.clear(); targets.reset(); interactions.clear(); onChange();
    tell(which === 'challenge' ? 'One minute, from your first throw. Knock down the cans, ring the bells.' : 'Practice as long as you like. Walk away when you have had enough.', 6000);
  }
  function stop(words = null) {
    if (!kind) return;
    kind = null; running = over = false; onChange();
    if (words) tell(words, 9000);
  }
  function finish() { // the last balls have come down
    const record = hits > best();
    if (record) { kit.flag.set('best', hits); kit.save(); }
    stop(`Time! ${summary()} ${record ? 'Your best minute so far.' : `Your best is ${best()}.`}`);
  }
  function toss() {
    if (!kind || over || wait > 0 || !balls.toss(camera)) return false;
    wait = WAIT; thrown++; running = true;
    return true;
  }
  // while one plays, E and the button throw, wherever one stands
  interactions.add({ id: 'throw', kind: 'throw', x: 0, z: 0, reach: 1, prompt: 'Throw', enabled: () => Boolean(kind) && !over, use: toss });
  const [hand] = interactions.list('throw');
  for (const [which, at] of Object.entries(HEAPS)) {
    interactions.add({ id: `snow-${which}`, kind: 'area', ...at, reach: 1.7, prompt: which === 'challenge' ? 'Start the one-minute challenge' : 'Practice throwing', enabled: () => enabled() && !kind, use: () => start(which) });
  }
  return {
    kit, targets, balls, start, stop, toss, accuracy, best, summary,
    again() { if (kind) start(kind); },
    get kind() { return kind; }, get hits() { return hits; }, get landed() { return landed; }, get thrown() { return thrown; },
    get seconds() { return Math.ceil(clock); }, get running() { return running; },
    leave() { stop(); balls.clear(); targets.reset(); },
    update(dt, me) {
      hand.x = me.x; hand.z = me.z;
      wait = Math.max(0, wait - dt);
      targets.update(dt); balls.update(dt, me);
      if (!kind) return;
      if (kind === 'challenge' && running && !over) {
        clock = Math.max(0, clock - dt);
        if (Math.ceil(clock) !== shownSecond) { shownSecond = Math.ceil(clock); onChange(); }
        if (!clock) { over = true; interactions.clear(); sounds.time(); }
      }
      if (over && !balls.flying) finish();
      else if (kit.areas.at(me.x, me.z) !== AREA) stop(landed ? `${kind === 'challenge' ? 'You left before the minute was over. ' : ''}${summary()}` : null);
    },
  };
}
