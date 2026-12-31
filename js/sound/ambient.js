// sound/ambient.js — the village without the music: waves at the wall, wind,
// a bell buoy far out, steps in the snow. All made here, no recordings, on its
// own volume, louder or softer with the place one stands at.
export function createAmbient(engine, prefs) {
  let out = null, asked = false, sea = null, wind = null, t = 0, bellIn = 8, volume = prefs.get('sounds');
  const near = (v, a, b) => Math.max(0, Math.min(1, (b - v) / (b - a)));

  async function build() {
    asked = true;
    const { ctx, master } = engine;
    try { await ctx.audioWorklet.addModule(new URL('./noise.js', import.meta.url)); } catch { return; } // an old browser: only the music
    const noise = new AudioWorkletNode(ctx, 'village-noise', { numberOfInputs: 0, outputChannelCount: [1] });
    const bus = ctx.createGain(); bus.gain.value = 0; bus.connect(master);
    const voice = (type, hz, q) => {
      const f = ctx.createBiquadFilter(), g = ctx.createGain();
      f.type = type; f.frequency.value = hz; f.Q.value = q; g.gain.value = 0;
      noise.connect(f); f.connect(g); g.connect(bus);
      return { f, g };
    };
    sea = voice('lowpass', 420, 0.3);
    wind = voice('bandpass', 380, 1.1);
    out = bus;
  }
  function bell(level) { // bronze, struck by the swell: three partials that do not quite agree
    const { ctx } = engine, now = ctx.currentTime + 0.05;
    for (const [hz, v, s] of [[392, 1, 3.4], [941, 0.45, 2.1], [1537, 0.2, 1.1]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = hz; g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(0.028 * v * level, now + 0.012); g.gain.exponentialRampToValueAtTime(1e-5, now + s);
      o.connect(g); g.connect(out); o.start(now); o.stop(now + s);
    }
  }
  function step(wood = false) {
    if (!out || volume <= 0) return;
    const { ctx, noiseBuf } = engine, now = ctx.currentTime, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf; src.playbackRate.value = (wood ? 0.5 : 0.95) * (0.9 + 0.2 * Math.random());
    f.type = wood ? 'lowpass' : 'bandpass'; f.frequency.value = wood ? 260 : 1500; f.Q.value = 0.7;
    g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(wood ? 0.3 : 0.075, now + 0.02);
    g.gain.exponentialRampToValueAtTime(1e-4, now + (wood ? 0.12 : 0.2));
    src.connect(f); f.connect(g); g.connect(out); src.start(now, Math.random() * 0.6, 0.3);
  }
  prefs.onChange((k, v) => { if (k === 'sounds') volume = v; });
  return {
    step,
    // where: the camera's position. Runs with the picture, costs four numbers.
    update(dt, where) {
      if (!engine.ctx || engine.ctx.state !== 'running') return;
      if (!out) { if (volume > 0 && !asked) build(); return; }
      t += dt;
      const ease = (param, v, s = 0.4) => param.setTargetAtTime(v, engine.ctx.currentTime, s);
      const shore = near(where.z, -14, 34), swell = 0.6 + 0.4 * Math.sin(t * 0.73) * Math.sin(t * 0.31 + 1), high = near(-where.y, -2, 14);
      ease(out.gain, volume);
      ease(sea.g.gain, (0.05 + 0.2 * shore) * swell * (0.35 + 0.65 * high));
      ease(sea.f.frequency, 260 + 420 * shore * swell);
      ease(wind.g.gain, 0.1 * (0.5 + 0.5 * Math.sin(t * 0.21) * Math.sin(t * 0.077 + 2)));
      ease(wind.f.frequency, 330 + 150 * Math.sin(t * 0.17));
      bellIn -= dt;
      if (bellIn < 0) { bellIn = 9 + 17 * Math.random(); if (volume > 0) bell(0.35 + 0.65 * shore); }
    },
    get built() { return Boolean(out); },
  };
}
