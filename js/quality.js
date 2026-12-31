// quality.js — round 35 step 1: every setting that costs frame time lives
// here, in one place. LEVELS is the ladder; createQuality() owns the current
// rung (address → saved → default), the viewer's choice (set/next) and the
// automatic step-down (watch). main.js applies a level live: renderer and
// composer pixel ratio, env.setQuality (moon shadow map + mirror target) and
// surfaces' setSurfaceDetail.
//
// No DOM access at module load — the node test harness imports modules
// directly, so window/localStorage are only touched inside calls.

// pixelRatio  most screen pixels per CSS pixel      samples  edge smoothing in the drawing
// shadow      moon shadow map size, shadowSpan      half the ground it covers (m)
// shadowEvery / mirrorEvery  drawn again every n-th frame; mirrorAll: small things too
// texture     longest side of the painted textures  greens   share of the garland sprigs
// detail      0 plain, 1 middle, 2 full: trees, snow, beam, smoke, surfaces, near bulbs
// The effects after the drawing are in picture/index.js (PRESETS).
export const LEVELS = {
  low:    { pixelRatio: 1,    samples: 0, shadow: 1024, shadowSpan: 36, shadowEvery: 6, mirror: [480, 270],   mirrorEvery: 3, mirrorAll: false, texture: 512,  greens: 0.45, detail: 0 },
  medium: { pixelRatio: 1.25, samples: 2, shadow: 2048, shadowSpan: 46, shadowEvery: 4, mirror: [960, 540],   mirrorEvery: 2, mirrorAll: false, texture: 1024, greens: 0.75, detail: 1 },
  high:   { pixelRatio: 1.5,  samples: 4, shadow: 2048, shadowSpan: 46, shadowEvery: 3, mirror: [1280, 720],  mirrorEvery: 1, mirrorAll: false, texture: 4096, greens: 1,    detail: 2 },
  ultra:  { pixelRatio: 2,    samples: 4, shadow: 4096, shadowSpan: 46, shadowEvery: 2, mirror: [1920, 1080], mirrorEvery: 1, mirrorAll: true,  texture: 4096, greens: 1,    detail: 2 },
};

const ORDER = ['low', 'medium', 'high', 'ultra'];
const STORE_KEY = 'lobster-town-quality';
const SLOW_DT = 1 / 28; // a laptop on battery caps the page at 30 fps — 1/28
                        // on purpose, so battery mode never counts as slow

// A software rasteriser (the browser tests run on one): the default is low,
// not high. Without a renderer argument there is nothing to ask.
function isSoftwareRenderer(renderer) {
  if (!renderer) return false;
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const name = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
    return /swiftshader|llvmpipe|software|basic render/i.test(name);
  } catch { return false; }
}

function urlChoice() {
  if (typeof window === 'undefined' || !window.location) return null;
  const m = /[?&]quality=([a-z]+)/i.exec(window.location.search || '');
  return m && LEVELS[m[1].toLowerCase()] ? m[1].toLowerCase() : null;
}

function savedChoice() {
  try {
    const v = localStorage.getItem(STORE_KEY);
    return v && LEVELS[v] ? v : null;
  } catch { return null; }
}

function store(name) {
  try { localStorage.setItem(STORE_KEY, name); } catch { /* private mode */ }
}

export function createQuality(renderer = null) {
  let name = urlChoice() || savedChoice()
    || (isSoftwareRenderer(renderer) ? 'low' : 'high');
  // A level the viewer picked (address, saved value, button or key) is
  // respected: watch() never steps down over a choice.
  let chosen = Boolean(urlChoice() || savedChoice());
  let debt = 0; // seconds of "slower than 1/28" accumulated by watch()
  const listeners = [];

  function level() { return LEVELS[name]; }

  function emit() {
    for (const fn of listeners) fn(LEVELS[name], name);
  }

  function set(next, { persist = true } = {}) {
    if (!LEVELS[next]) return;
    if (persist) {
      // a viewer's choice is a choice even when it names the current level
      chosen = true;
      store(next);
    }
    if (next === name) return;
    name = next;
    debt = 0;
    emit();
  }

  function next() {
    set(ORDER[(ORDER.indexOf(name) + 1) % ORDER.length]);
  }

  // Called each frame while the show runs and the page is visible: frames
  // over 1/28 s add to the debt, faster frames take 2·dt off it. At 5 s of
  // debt the level steps down once (never below low) and the debt resets —
  // a slow machine settles instead of stuttering through the whole ladder.
  function watch(dt) {
    if (chosen) return;
    if (dt > SLOW_DT) debt += dt;
    else debt = Math.max(0, debt - 2 * dt);
    if (debt >= 5) {
      debt = 0;
      const i = ORDER.indexOf(name);
      if (i > 0) set(ORDER[i - 1], { persist: false }); // not saved
    }
  }

  function onChange(fn) {
    listeners.push(fn);
    fn(LEVELS[name], name); // at once, as after every change
    return () => {
      const i = listeners.indexOf(fn);
      if (i >= 0) listeners.splice(i, 1);
    };
  }

  return {
    get name() { return name; },
    get level() { return LEVELS[name]; },
    set,
    next,
    watch,
    onChange,
  };
}
