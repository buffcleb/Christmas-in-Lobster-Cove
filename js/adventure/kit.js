// adventure/kit.js — the books of an adventure: quests in steps, things
// carried, areas, flags, and saving. Shows nothing by itself. The ornament
// hunt (adventure/hunt.js) keeps its count here; a next adventure can too.
const VERSION = 1;

function createBus() {
  const all = new Map();
  return {
    on(name, fn) { if (!all.has(name)) all.set(name, new Set()); all.get(name).add(fn); return () => all.get(name).delete(fn); },
    emit(name, data) { for (const fn of [...(all.get(name) || [])]) fn(data); },
  };
}

// store: localStorage or anything with getItem, setItem, removeItem; key: each
// adventure keeps its own book there, so that one can be reset without the rest
export function createAdventureKit({ store = null, key = 'lobster-town-adventure' } = {}) {
  const bus = createBus(), quests = new Map(), areas = new Map(), inventory = new Map(), done = new Map();
  let flags = {};
  const add = (id, n = 1) => {
    const have = Math.max(0, (inventory.get(id) || 0) + n);
    if (have) inventory.set(id, have); else inventory.delete(id);
    bus.emit('inventory', { id, count: have });
    return have;
  };
  const kit = {
    bus,
    // a quest: { id, steps: [{ id, needs?: (kit) => boolean }] }
    quests: {
      add(q) { quests.set(q.id, q); if (!done.has(q.id)) done.set(q.id, 0); },
      step: (id) => quests.get(id)?.steps[done.get(id)] || null,
      finished: (id) => quests.has(id) && done.get(id) >= quests.get(id).steps.length,
      advance(id) {
        const step = quests.get(id)?.steps[done.get(id)];
        if (!step || (step.needs && !step.needs(kit))) return false;
        done.set(id, done.get(id) + 1);
        bus.emit('quest', { id, step: step.id, finished: kit.quests.finished(id) });
        return true;
      },
    },
    inventory: { add, take: (id, n = 1) => (inventory.get(id) || 0) >= n && (add(id, -n), true), count: (id) => inventory.get(id) || 0, list: () => [...inventory] },
    // where an activity happens, and which panel its own controls are in
    areas: {
      add(a) { areas.set(a.id, a); }, // { id, x, z, reach, enter, leave, panel }
      at(x, z) { for (const a of areas.values()) if (Math.hypot(a.x - x, a.z - z) < a.reach) return a; return null; },
    },
    flag: { set(k, v) { flags[k] = v; bus.emit('flag', { k, v }); }, get: (k) => flags[k] },
    save() {
      const data = { version: VERSION, quests: [...done], inventory: [...inventory], flags };
      try { store?.setItem(key, JSON.stringify(data)); return Boolean(store); } catch { return false; }
    },
    load() {
      try {
        const d = JSON.parse(store?.getItem(key) || 'null');
        if (!d || d.version !== VERSION) return false;
        done.clear(); inventory.clear();
        for (const [k, v] of d.quests) done.set(k, v);
        for (const [k, v] of d.inventory) inventory.set(k, v);
        flags = { ...d.flags };
        return true;
      } catch { return false; }
    },
    reset() { done.clear(); inventory.clear(); flags = {}; for (const id of quests.keys()) done.set(id, 0); try { store?.removeItem(key); } catch { /* nothing kept */ } },
  };
  return kit;
}
