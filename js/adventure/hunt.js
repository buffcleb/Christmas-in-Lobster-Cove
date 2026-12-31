// adventure/hunt.js — "The Twelve Ornaments": what is found and what is not.
// A figure is one mesh: it lies in its hiding place, rises when it is taken,
// and from then on hangs on the trap tree, whichever way one visits.
import * as THREE from 'three';
import { makeGlowTexture } from '../environment.js';
import { createAdventureKit } from './kit.js';
import { ornament } from './ornamentShapes.js';
import { sideOf } from './bearing.js';
import { ORNAMENTS, treePlaces } from './ornaments.js';

const RISE = 1.5, HEAR = 11, REACH = 2.3; // seconds, metres, metres

export function createHunt({ scene, interactions, chimes, store = globalThis.localStorage, onFound = () => {}, onAll = () => {} }) {
  const kit = createAdventureKit({ store }), group = new THREE.Group(), places = treePlaces(), items = [];
  const has = (id) => kit.inventory.count(id) > 0;
  kit.quests.add({ id: 'ornaments', steps: [{ id: 'find', needs: () => ORNAMENTS.every((o) => has(o.id)) }, { id: 'celebrate' }] });
  kit.load();
  group.name = 'ornaments'; scene.add(group);
  let on = false, t = 0, rising = null, tinkleIn = 1;
  const shine = new THREE.SpriteMaterial({ map: makeGlowTexture(), color: 0xffe2a0, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false });

  for (const [i, o] of ORNAMENTS.entries()) {
    const { group: figure, material } = ornament(o.id), halo = new THREE.Sprite(shine.clone());
    halo.scale.setScalar(0.62); figure.add(halo);
    figure.traverse((m) => m.layers.set(1)); // too small for the harbour mirror
    group.add(figure);
    items.push({ ...o, figure, material, halo, place: places[i] });
    interactions.add({
      id: `ornament-${o.id}`, kind: 'find', x: o.at[0], y: o.at[1], z: o.at[2], reach: REACH,
      prompt: `Take ${o.name}`, enabled: () => on && !has(o.id) && !rising, use: () => take(items[i]),
    });
  }
  const count = () => ORNAMENTS.filter((o) => has(o.id)).length;
  function lie(it) {
    const [x, y, z, ry, lean] = it.at, { figure } = it;
    if (has(it.id)) { figure.position.set(it.place.x, it.place.y, it.place.z); figure.rotation.set(0, it.place.ry, 0); }
    else { figure.position.set(x, y, z); figure.rotation.set(lean, ry + Math.PI, 0); }
    figure.scale.setScalar(1);
    figure.visible = has(it.id) || on;
    it.halo.visible = !has(it.id);
    it.material.emissiveIntensity = has(it.id) ? 0.35 : 0.5;
  }
  const settle = () => { for (const it of items) if (it !== rising?.it) lie(it); };
  function land() { const { it } = rising; rising = null; lie(it); if (count() === ORNAMENTS.length) { kit.quests.advance('ornaments'); kit.save(); onAll(); } }
  function take(it) {
    kit.inventory.add(it.id); kit.save();
    rising = { it, t: 0 };
    chimes.found(); onFound(it, count());
  }
  settle();
  return {
    kit, items, count, settle, total: ORNAMENTS.length, has,
    get finished() { return kit.quests.finished('ornaments'); },
    get ready() { return count() === ORNAMENTS.length && !kit.quests.finished('ornaments'); }, // all found, not yet celebrated
    celebrated() { if (kit.quests.step('ornaments')?.id === 'celebrate') { kit.quests.advance('ornaments'); kit.save(); } },
    setOn(v) { if (!v && rising) { on = v; land(); } on = v; settle(); },
    reset() { rising = null; kit.reset(); settle(); },
    // the nearest one still missing, seen from me: { item, distance, side } (side: radians, right is positive)
    nearest(me) {
      let best = null;
      for (const it of items) if (!has(it.id)) {
        const distance = Math.hypot(it.at[0] - me.x, it.at[2] - me.z);
        if (!best || distance < best.distance) best = { item: it, distance, side: sideOf(me, it.at[0], it.at[2]) };
      }
      return best;
    },
    update(dt, me) {
      t += dt;
      for (const [i, it] of items.entries()) if (it.halo.visible) it.halo.material.opacity = 0.16 + 0.3 * Math.max(0, Math.sin(t * 1.7 + i * 2.1)) ** 3;
      if (rising) { // up out of the snow, once round, and away
        const { it } = rising, u = (rising.t += dt) / RISE;
        if (u >= 1) land();
        else {
          it.figure.position.y = it.at[1] + 0.75 * (1 - (1 - u) ** 2); it.figure.rotation.set(it.at[4] * (1 - u), it.at[3] + Math.PI + 5 * u * u, 0);
          it.figure.scale.setScalar(u < 0.75 ? 1 : (1 - u) / 0.25);
        }
      }
      tinkleIn -= dt;
      if (tinkleIn < 0) {
        const n = this.nearest(me); tinkleIn = 2.6;
        if (n && n.distance < HEAR && !rising) chimes.tinkle(1 - n.distance / HEAR, 0.7 * Math.sin(n.side));
      }
    },
  };
}
