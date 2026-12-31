// experience/prefs.js — what the visitor likes, kept in this browser.
const KEY = 'lobster-town-visit';
export const DEFAULTS = {
  music: 1, sounds: 0.5,            // volumes 0..1
  view: 'auto',                     // light show: auto, free or the name of a shot
  lookSpeed: 1, headMove: false,    // walking
  spot: 'panorama', drift: true, cycle: false, steady: false, // relaxing
  houses: '',                       // the houses whose door was opened (wonders/)
  seen: '',                         // modes whose short introduction was read
};
export function createPrefs(store = globalThis.localStorage) {
  const listeners = [];
  let now = { ...DEFAULTS };
  try {
    const kept = JSON.parse(store.getItem(KEY) || '{}');
    for (const k of Object.keys(DEFAULTS)) if (typeof kept[k] === typeof DEFAULTS[k]) now[k] = kept[k];
  } catch { /* private window or spoilt entry: the defaults */ }
  return {
    get: (k) => now[k],
    set(k, v) {
      if (!(k in DEFAULTS) || now[k] === v) return;
      now[k] = v;
      try { store.setItem(KEY, JSON.stringify(now)); } catch { /* not kept, still used */ }
      for (const fn of listeners) fn(k, v);
    },
    onChange(fn) { listeners.push(fn); },
  };
}
