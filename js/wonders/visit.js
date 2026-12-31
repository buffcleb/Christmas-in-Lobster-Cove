// wonders/visit.js — going in and coming out: a room is built the first time
// its door is opened, shown in place of the village, and walked in with the
// same legs. The village goes on outside, only it is not drawn.
import { createGallery } from './gallery.js';
import { createMusic } from './music.js';
import { sparks } from './sparks.js';
import { stuff } from './stuff.js';

const KEEP = 3; // so many rooms stay ready; the one visited longest ago is given back
export function createVisitor({ scene, camera, renderer, picture, walk, dip, player, active, onIn = () => {}, onOut = () => {} }) {
  const rooms = new Map(), music = createMusic(player), gallery = createGallery(scene);
  let here = null, room = null, up = false, busy = false, t = 0;

  function build(house, make) {
    let r = rooms.get(house.id);
    if (r) rooms.delete(house.id); else r = make(renderer);
    rooms.set(house.id, r); // the newest last
    for (const [id, old] of rooms) { if (rooms.size <= KEEP) break; old.dispose(); rooms.delete(id); }
    return r;
  }
  function show(at, from) {
    picture.show(room.scene); picture.setView({ lens: 0, contact: 0 });
    renderer.shadowMap.needsUpdate = true;
    walk.stand(room.ground.from(from ?? at.y ?? 0), at);
    room.update({ t, dt: 0, music: music.read(0), me: walk.player.me });
  }
  function hide() { picture.show(null); picture.setView({ lens: 0 }); gallery.show(false); up = false; }

  async function enter(house) {
    if (busy || here) return false;
    busy = true;
    try {
      const { build: make } = await house.load();
      return await dip(() => {
        if (!active()) return;
        try { room = build(house, make); here = house; show(room.start); onIn(house); } catch (err) { console.error(err); if (here) outside(); }
      });
    } finally { busy = false; }
  }
  // back in front of the door one went in by
  function outside() { const h = here; hide(); here = room = null; walk.stand(null, { x: h.x - 1.3 * Math.sin(h.yaw), z: h.z - 1.3 * Math.cos(h.yaw), yaw: h.yaw }); onOut(h); }
  const leave = () => (here && !busy ? dip(() => { if (here) outside(); }) : false);
  const climb = () => dip(() => { if (!here) return; hide(); up = true; gallery.show(true); walk.stand(gallery.ground.from(gallery.y), gallery.start); });
  const down = () => dip(() => { if (!here) return; hide(); show({ x: room.hatch.x * 0.86, z: room.hatch.z * 0.86, yaw: Math.atan2(room.hatch.x, room.hatch.z) }, room.hatch.y); });

  const away = (p, me) => Math.hypot(p.x - me.x, p.z - me.z) + 2 * Math.abs((p.y ?? 0) - me.y);
  const faces = (p, me) => (p.x - me.x) * -Math.sin(me.yaw) + (p.z - me.z) * -Math.cos(me.yaw) > 0.1; // not behind one's back
  const WAYS = { out: { id: 'out', prompt: 'Back to the village', use: leave }, climb: { id: 'climb', prompt: 'Out to the gallery', use: climb }, down: { id: 'down', prompt: 'Back inside', use: down } };
  return {
    enter, leave, gallery,
    get here() { return here; }, get room() { return room; }, get up() { return up; },
    // what E would do from where one stands
    way(me) {
      if (!here) return null;
      if (up) return away(gallery.exit, me) < 1.6 && faces(gallery.exit, me) ? WAYS.down : null;
      if (room.hatch && away(room.hatch, me) < 2.2) return WAYS.climb;
      return away(room.exit, me) < 1.9 && faces(room.exit, me) ? WAYS.out : null;
    },
    update(dt) {
      if (!here || up) return;
      t += dt; stuff.time.value = t;
      sparks.px.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
      room.update({ t, dt, music: music.read(dt), me: walk.player.me });
    },
    // when the way of visiting is changed from inside
    stop() { if (here) { hide(); here = room = null; } },
  };
}
