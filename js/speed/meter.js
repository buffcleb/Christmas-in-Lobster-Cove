// speed/meter.js — the diagnostic overlay: key D, or ?stats=1 in the address.
// Costs nothing while hidden; shown, it writes its text twice a second.
export function createMeter(renderer, quality) {
  const box = document.createElement('pre');
  box.id = 'meter'; box.hidden = true;
  box.style.cssText = 'position:fixed;top:12px;left:12px;z-index:9;margin:0;padding:10px 14px;font:12px/1.55 ui-monospace,Menlo,monospace;color:#d8e2f5;background:rgba(6,9,20,.72);border-radius:8px;pointer-events:none';
  document.body.appendChild(box);
  const info = renderer.info;
  let frames = 0, since = 0, last = 0, worst = 0, calls = 0, triangles = 0;
  const n = (v) => v.toLocaleString('en-US');
  function show(on) {
    box.hidden = !on;
    info.autoReset = !on; // count the whole frame, mirror and shadows too
    frames = 0; since = last = performance.now(); worst = 0;
  }
  if (new URLSearchParams(window.location.search).get('stats') === '1') show(true);
  return {
    toggle() { show(box.hidden); },
    get shown() { return !box.hidden; },
    before() { if (!box.hidden) info.reset(); },
    after() {
      if (box.hidden) return;
      const t = performance.now();
      worst = Math.max(worst, t - last); last = t; frames++;
      calls = info.render.calls; triangles = info.render.triangles;
      if (t - since < 500) return;
      const ms = (t - since) / frames, size = renderer.domElement;
      box.textContent = `quality     ${quality.name}\nFPS         ${(1000 / ms).toFixed(0)}\nframe       ${ms.toFixed(1)} ms (longest ${worst.toFixed(0)})\ndraw calls  ${n(calls)}\ntriangles   ${n(triangles)}\ngeometries  ${n(info.memory.geometries)}\ntextures    ${n(info.memory.textures)}\npicture     ${size.width} x ${size.height}`;
      frames = 0; since = t; worst = 0;
    },
  };
}
