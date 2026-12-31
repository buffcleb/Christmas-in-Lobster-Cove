// activities/delivery.js — "Christmas Delivery": five parcels from the stand by
// the bait shop, each for one numbered door. The labels are dealt anew every
// time; a round that was begun is kept in the browser until it is finished.
import * as THREE from 'three';
import { createAdventureKit } from '../adventure/kit.js';
import { STAND } from '../story/pastimes.js';
import { HOMES, homeOf, deal } from './homes.js';
import { PARCELS, parcel, onStand } from './parcels.js';

const DOWN = 0.75; // seconds from the hands to the doorstep
const LEFT = ['', 'One more to go.', 'Two more to go.', 'Three more to go.', 'Four more to go.'];
const good = (run) => Array.isArray(run) && run.length === PARCELS.length && run.every((r) => r && homeOf(r.home)) && new Set(run.map((r) => r.home)).size === run.length;

export function createDelivery({ scene, interactions, sounds, store = globalThis.localStorage, random = Math.random, enabled = () => true, tell = () => {}, onChange = () => {}, onDone = () => {} }) {
  const kit = createAdventureKit({ store, key: 'lobster-town-delivery' }), group = new THREE.Group();
  const items = PARCELS.map((p) => ({ ...p, ...parcel(p) }));
  group.name = 'parcels'; for (const it of items) group.add(it.mesh);
  scene.add(group);
  let run = null, shown = 0, moving = null; // run: [{ home, clue, done }], one for each parcel
  kit.load();
  if (good(kit.flag.get('run'))) run = kit.flag.get('run').map((r) => ({ home: r.home, clue: Boolean(r.clue), done: Boolean(r.done) }));

  const left = () => (run ? run.filter((r) => !r.done).length : 0), active = () => left() > 0;
  const keep = () => { kit.flag.set('run', run); kit.save(); };
  // on the stand, in the visitor's arms (not drawn), or beside its door
  function lie(it, i) {
    if (moving?.i === i) return;
    const r = run?.[i], at = r?.done ? doorstep(r, it) : onStand(i, it.flat);
    it.mesh.visible = !run || r.done;
    it.mesh.position.set(at.x, at.y, at.z); it.mesh.rotation.set(0, at.ry, 0);
  }
  function doorstep(r, it) {
    const { spot } = homeOf(r.home);
    return { x: spot.x, y: spot.y + it.flat, z: spot.z, ry: 0.25 * Math.sin(spot.x * 7) };
  }
  const settle = () => items.forEach(lie);
  const label = (i) => { const h = homeOf(run[i].home); return run[i].clue ? h.clue : h.address; };
  function show(i) { shown = i; onChange(); }
  function next() { // the label after this one, of those still to be delivered
    if (!active()) return null;
    for (let k = 1; k <= run.length; k++) { const i = (shown + k) % run.length; if (!run[i].done) { show(i); return i; } }
    return null;
  }
  function start() {
    moving = null;
    const last = run ? run.map((r) => r.home) : kit.flag.get('last') || [];
    run = deal(last, random); shown = 0;
    kit.flag.set('last', run.map((r) => r.home)); keep(); settle(); onChange(); sounds.pick();
    tell('Five parcels, five front doors. Some labels have a number, some only say what the house looks like.', 9000);
  }
  function knock(home, me) {
    const i = run.findIndex((r) => r.home === home.id && !r.done);
    sounds.knock();
    if (i < 0) { tell(`Nothing for No. ${home.id} this time, but a Merry Christmas all the same.`, 4500); return; }
    run[i].done = true; keep();
    moving = { i, t: 0, from: { x: me.x - 0.45 * Math.sin(me.yaw), y: me.y + 1.05, z: me.z - 0.45 * Math.cos(me.yaw) }, to: doorstep(run[i], items[i]) };
    items[i].mesh.visible = true;
    if (left()) { if (shown === i) next(); else onChange(); tell(`${items[i].name[0].toUpperCase()}${items[i].name.slice(1)} is at the right door. ${LEFT[left()]}`, 5000); sounds.right(); }
    else { onChange(); sounds.done(); tell('All five parcels are at the right doors. Five families thank you. Merry Christmas!', 11000); onDone(); }
  }
  let me = { x: 0, y: 0, z: 0, yaw: 0 };
  for (const [id, prompt, when] of [['take', 'Take five parcels to deliver', () => !active()], ['swap', 'Swap for five other parcels', active]]) {
    interactions.add({ id: `parcels-${id}`, kind: 'area', x: STAND.x, z: STAND.z, reach: 2.2, prompt, enabled: () => enabled() && when(), use: start });
  }
  for (const h of HOMES) {
    interactions.add({
      id: `door-${h.id}`, kind: 'door', x: h.x, z: h.z, reach: 1.9, prompt: `Knock at No. ${h.id}`,
      enabled: () => enabled() && active() && !moving && !run.some((r) => r.home === h.id && r.done), use: () => knock(h, me),
    });
  }
  settle();
  return {
    kit, items, start, next, settle, label,
    get run() { return run; }, get active() { return active(); }, get shown() { return shown; }, total: PARCELS.length,
    done: () => (run ? run.filter((r) => r.done).length : 0),
    // everything back on the stand
    stop() { moving = null; run = null; kit.flag.set('run', null); kit.save(); settle(); onChange(); },
    leave() { moving = null; settle(); },
    update(dt, who) {
      me = who;
      if (!moving) return;
      const u = Math.min(1, (moving.t += dt) / DOWN), { from, to } = moving, { mesh } = items[moving.i], e = u * u * (3 - 2 * u);
      mesh.position.set(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * u * u + 0.12 * Math.sin(Math.PI * u), from.z + (to.z - from.z) * e);
      mesh.rotation.y = to.ry + (1 - e) * 0.8;
      if (u === 1) { const { i } = moving; moving = null; lie(items[i], i); sounds.putDown(); }
    },
  };
}
