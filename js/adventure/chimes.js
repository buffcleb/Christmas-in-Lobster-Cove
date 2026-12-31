// adventure/chimes.js — small bells for the ornament hunt, made here: a
// tinkle that tells where to look, a flourish for a find, and the tune the
// village plays at the end ("Joy to the World", Lowell Mason, 1839).
const D5 = 587.33, STEP = [0, 2, 4, 5, 7, 9, 11, 12]; // D major
export const pitch = (degree) => D5 / 2 * 2 ** (STEP[degree] / 12); // 0 = low D .. 7 = high D
// degree, beats
const LINE = '7 1,6 .75,5 .25,4 1.5,3 .5,2 1,1 1,0 1.5,4 .5,5 1.5,5 .5,6 1.5,6 .5,7 1.5,7 .5,'
  + '7 .5,6 .5,5 .5,4 .5,4 .75,3 .25,2 .5,7 .5,7 .5,6 .5,5 .5,4 .5,4 .75,3 .25,2 .5,2 .5,'
  + '2 .5,2 .5,2 .5,2 .25,3 .25,4 1.5,3 .25,2 .25,1 .5,1 .5,1 .5,1 .25,2 .25,3 1.5,2 .25,1 .25,'
  + '0 .5,7 1,5 .5,4 .75,3 .25,2 .5,3 .5,2 1,1 1,0 2';
export const BEAT = 0.56; // seconds
export const TUNE = [];
{ let at = 0; for (const n of LINE.split(',')) { const [degree, beats] = n.split(' ').map(Number); TUNE.push({ at: at * BEAT, degree, long: beats * BEAT }); at += beats; } }
export const TUNE_ENDS = TUNE.at(-1).at;

export function createChimes(engine) {
  // partials of struck bronze (deep) or of glass (thin); wait: seconds from now
  function ring(hz, volume, { wait = 0, pan = 0, deep = false, long = deep ? 5 : 1.6 } = {}) {
    const { ctx, master } = engine;
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime + 0.02 + wait, side = ctx.createStereoPanner();
    side.pan.value = pan; side.connect(master);
    for (const [k, v, s] of deep ? [[0.5, 0.5, 1], [1, 1, 0.8], [1.2, 0.45, 0.5], [2, 0.5, 0.45], [2.76, 0.22, 0.25]] : [[1, 1, 1], [2.76, 0.28, 0.4], [5.4, 0.1, 0.16]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = hz * k; g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(volume * v, now + 0.006); g.gain.exponentialRampToValueAtTime(1e-5, now + long * s);
      o.connect(g); g.connect(side); o.start(now); o.stop(now + long * s);
    }
    setTimeout(() => side.disconnect(), (wait + long + 0.5) * 1000);
  }
  return {
    ring,
    tinkle(near, pan) { for (const [i, d] of [4, 7, 5].entries()) ring(pitch(d) * 4, 0.022 * near * near, { wait: i * 0.09, pan, long: 0.7 }); },
    found() { for (const [i, d] of [0, 2, 4, 7].entries()) ring(pitch(d) * 2, 0.09, { wait: i * 0.11 }); },
    toll(volume = 0.2) { ring(146.8, volume, { deep: true, long: 7 }); },
    // the tune: bells in the tower, glass an octave above
    note(degree, wait = 0) { ring(pitch(degree), 0.11, { wait, deep: true, long: 3 }); ring(pitch(degree) * 2, 0.04, { wait }); },
    sleighBells(volume) { for (let i = 0; i < 3; i++) ring(2300 + 900 * Math.random(), volume * (0.5 + 0.5 * Math.random()), { wait: 0.03 * i, long: 0.18 }); },
  };
}
