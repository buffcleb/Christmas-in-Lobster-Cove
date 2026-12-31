// experience/manager.js — which way of visiting the village is on. A mode is
// { enter, exit, update(dt), look, keys, hidden }. The manager changes them
// behind a short dark moment, so no camera ever flies through a house, and
// touches nothing else: music, lights and weather belong to no mode.
export function createExperience({ fade, dark = 340 }) {
  const modes = new Map(), listeners = [];
  let name = null, wanted = null, busy = false;
  const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

  // the picture goes dark, `change` happens unseen, the picture comes back
  async function dip(change) {
    if (busy) return false;
    busy = true;
    try { fade.classList.add('on'); await wait(dark); change(); await wait(60); } finally { fade.classList.remove('on'); }
    await wait(120);
    busy = false;
    if (wanted && wanted !== name) go(wanted);
    return true;
  }
  function change() {
    if (wanted === name) return;
    modes.get(name).exit?.();
    name = wanted;
    modes.get(name).enter?.();
    for (const fn of listeners) fn(name);
  }
  function go(next) {
    if (!modes.has(next)) return Promise.resolve(false);
    wanted = next;
    if (busy || next === name) return Promise.resolve(false);
    return dip(change);
  }
  return {
    add(id, mode) { modes.set(id, mode); if (!name) name = wanted = id; }, // the first one is on
    go, dip,
    onChange(fn) { listeners.push(fn); fn(name); },
    update(dt) { modes.get(name).update(dt); },
    takesKey: (ev) => Boolean(modes.get(name).keys?.has(ev.code)),
    get name() { return name; }, get wanted() { return wanted; }, get busy() { return busy; },
    get mode() { return modes.get(name); },
    get shown() { return [...modes].filter(([, m]) => !m.hidden).map(([id]) => id); },
  };
}
