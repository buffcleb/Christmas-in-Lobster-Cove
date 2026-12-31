// activities/sounds.js — the small noises of parcels and snowballs, made here
// from the engine's noise and the bells of adventure/chimes.js.
import { TUNE, pitch } from '../adventure/chimes.js';

export function createSounds(engine, chimes) {
  // a breath of filtered noise: how long, how loud, from which pitch to which
  function puff(type, from, to, long, volume, { wait = 0, pan = 0, q = 0.8, rise = 0.004 } = {}) {
    const { ctx, master, noiseBuf } = engine;
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime + 0.005 + wait, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), side = ctx.createStereoPanner();
    src.buffer = noiseBuf; src.loop = true; f.type = type; f.Q.value = q; side.pan.value = pan;
    f.frequency.setValueAtTime(from, now); f.frequency.exponentialRampToValueAtTime(to, now + long);
    g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(volume, now + rise); g.gain.exponentialRampToValueAtTime(1e-4, now + long);
    src.connect(f); f.connect(g); g.connect(side); side.connect(master);
    src.start(now, Math.random() * 0.5); src.stop(now + long);
    src.onended = () => side.disconnect();
  }
  const near = (far) => 1 / (1 + far / 9);
  return {
    pick() { puff('bandpass', 2600, 1400, 0.22, 0.1); chimes.ring(pitch(4) * 2, 0.05); },
    knock() { for (const w of [0, 0.17, 0.34]) puff('lowpass', 420, 140, 0.09, 0.42, { wait: w, q: 3 }); },
    putDown() { puff('lowpass', 300, 110, 0.12, 0.3); },
    right() { for (const [i, d] of [2, 4, 7].entries()) chimes.ring(pitch(d) * 2, 0.07, { wait: 0.5 + i * 0.12 }); },
    // the first line of "Joy to the World"
    done() { for (const n of TUNE.slice(0, 8)) chimes.note(n.degree, 0.6 + n.at * 0.8); },
    throw() { puff('bandpass', 700, 1500, 0.2, 0.16, { rise: 0.06 }); },
    snow(far, pan) { puff('lowpass', 1500, 320, 0.13, 0.5 * near(far), { pan }); },
    splash(far, pan) { puff('bandpass', 900, 380, 0.35, 0.22 * near(far), { pan, rise: 0.03 }); },
    // thin tin: a snowball's thud and a short clatter of partials
    can(size, pan) {
      puff('lowpass', 1800, 400, 0.1, 0.35, { pan });
      for (const [k, v] of [[1, 1], [1.83, 0.6], [2.71, 0.45], [4.3, 0.2]]) chimes.ring(620 / size * k, 0.05 * v, { pan, long: 0.22 });
      chimes.ring(910 / size, 0.02, { pan, wait: 0.13, long: 0.14 });
    },
    bell(i, pan) { puff('lowpass', 1200, 400, 0.08, 0.2, { pan }); chimes.ring(pitch([0, 2, 4][i]) * 1.5, 0.13, { pan, deep: true, long: 3 }); },
    time() { for (const [i, d] of [4, 7].entries()) chimes.ring(pitch(d) * 1.5, 0.1, { wait: i * 0.25, long: 2 }); },
  };
}
