// interact/registry.js — things in the village one can do something with. A
// thing is { id, kind, x, y, z, reach, prompt, use, enabled }: `kind` is free
// ('seat' today; 'object', 'person', 'find', 'area' for a later adventure).
// Whoever walks calls update(); the nearest thing in front offers its prompt.
export function createInteractions({ onPrompt = () => {} } = {}) {
  const things = new Map();
  let current = null;
  const show = (t) => { if (t !== current) { current = t; onPrompt(t ? t.prompt : null, t); } };
  return {
    add(thing) { things.set(thing.id, { reach: 1.8, kind: 'object', enabled: () => true, ...thing }); return () => things.delete(thing.id); },
    remove(id) { things.delete(id); if (current && current.id === id) show(null); },
    list: (kind) => [...things.values()].filter((t) => !kind || t.kind === kind),
    update({ x, z, yaw }) {
      let best = null, near = Infinity;
      for (const t of things.values()) {
        const dx = t.x - x, dz = t.z - z, d = Math.hypot(dx, dz);
        if (d > t.reach || d >= near || !t.enabled()) continue;
        if (d > 0.6 && (-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / d < 0.4) continue; // behind one's back
        near = d; best = t;
      }
      show(best);
    },
    offer: show, // one thing, wherever one stands; null takes it back
    use() { if (current && current.use) current.use(current); },
    clear() { show(null); },
    get current() { return current; },
  };
}
