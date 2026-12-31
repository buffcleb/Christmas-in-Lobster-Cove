// wonders/mode.js — "Visit the Houses": walking as in walk/mode.js, and ten
// doors that open. G leads to the next one not seen yet.
import { HOUSES } from './doors.js';
import { createVisitor } from './visit.js';
import { createDoorSign } from '../ui/doorSign.js';

export function createHousesMode({ walk, interactions, signs, prefs, ...village }) {
  const seen = new Set(prefs.get('houses').split(' ').filter(Boolean));
  let on = false, last = null;
  const visitor = createVisitor({
    ...village, walk, active: () => on,
    onIn(house) { seen.add(house.id); prefs.set('houses', [...seen].join(' ')); interactions.clear(); sign.show(true); signs.place(house.name); signs.tell(house.words, 6000); },
    onOut(house) { last = house; sign.show(true); if (seen.size === HOUSES.length) signs.tell('You have been behind every door in Lobster Cove. They stay open.', 7000); },
  });
  const sign = createDoorSign({ houses: HOUSES, seen, onKey: next, here: () => visitor.here });
  for (const h of HOUSES) interactions.add({ id: `visit-${h.id}`, kind: 'visit', x: h.x, y: 0, z: h.z, reach: 2.3, prompt: `Go in: ${h.address}`, enabled: () => on && !visitor.here, use: () => { visitor.enter(h); } });

  // inside: out again; outside: in front of the nearest door not seen yet
  function next() {
    if (!on) return;
    if (visitor.here) { visitor.leave(); return; }
    const { me } = walk.player, left = HOUSES.filter((h) => !seen.has(h.id)), far = (h) => Math.hypot(h.x - me.x, h.z - me.z);
    const to = left.length ? left.sort((a, b) => far(a) - far(b))[0] : HOUSES[(HOUSES.indexOf(last) + 1) % HOUSES.length];
    if (!left.length) last = to;
    village.dip(() => { if (!on || visitor.here) return; walk.stand(null, { x: to.x - 1.9 * Math.sin(to.yaw), z: to.z - 1.9 * Math.cos(to.yaw), yaw: to.yaw + Math.PI }); signs.place(to.address); });
  }
  return {
    visitor, next, houses: HOUSES, seen, look: walk.look,
    keys: new Set([...walk.keys, 'KeyG']),
    get indoors() { return Boolean(visitor.here) && !visitor.up; },
    enter() { on = true; walk.enter(); sign.show(true); },
    exit() { on = false; visitor.stop(); sign.show(false); walk.exit(); },
    update(dt) { walk.update(dt); visitor.update(dt); if (visitor.here) interactions.offer(visitor.way(walk.player.me)); },
  };
}
