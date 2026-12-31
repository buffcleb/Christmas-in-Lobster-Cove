// Web Audio synth engine: oscillator/noise instruments, generated-impulse
// reverb, and a lookahead scheduler that also emits note events (for the
// light choreographer) as they sound.
import { midiToFreq } from './arrangements.js';

const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD = 0.22; // seconds

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.timer = null;
    this.playing = false;
    this.muted = false;
    this.musicVolume = 1;
  }

  init() {
    if (this.ctx) return;
    const ctx = (this.ctx = new (window.AudioContext || window.webkitAudioContext)());

    this.master = ctx.createGain();
    this.master.gain.value = 0.85;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 18;
    comp.ratio.value = 3.5;
    comp.attack.value = 0.004;
    comp.release.value = 0.18;
    this.master.connect(comp);
    // the music's own volume, beside the village's sounds (sound/ambient.js)
    this.music = ctx.createGain();
    this.music.gain.value = this.musicVolume;
    this.music.connect(this.master);
    comp.connect(ctx.destination);

    // Instruments → dry + reverb
    this.inBus = ctx.createGain();
    const dry = ctx.createGain();
    dry.gain.value = 0.82;
    const wet = ctx.createGain();
    wet.gain.value = 0.38;
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.makeImpulse(2.6, 3.2);
    this.inBus.connect(dry);
    dry.connect(this.music);
    this.inBus.connect(this.reverb);
    this.reverb.connect(wet);
    wet.connect(this.music);

    // Shared white-noise buffer
    const len = ctx.sampleRate;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    this.songBus = ctx.createGain();
    this.songBus.connect(this.inBus);
  }

  makeImpulse(seconds, decay) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        // darkened noise burst
        const white = Math.random() * 2 - 1;
        last = last * 0.35 + white * 0.65;
        d[i] = last * Math.pow(1 - t, decay);
      }
    }
    return buf;
  }

  // ---------- instruments ----------

  _env(param, when, peak, attack, decayEnd) {
    param.setValueAtTime(0.0001, when);
    param.linearRampToValueAtTime(peak, when + attack);
    param.exponentialRampToValueAtTime(0.0001, when + decayEnd);
  }

  _tone(when, freq, type, dur, vel, dest, filterFreq = 0) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const g = ctx.createGain();
    this._env(g.gain, when, vel, 0.008, dur);
    let node = osc;
    if (filterFreq > 0) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = filterFreq;
      osc.connect(f);
      node = f;
    }
    node.connect(g);
    g.connect(dest);
    osc.start(when);
    osc.stop(when + dur + 0.1);
    return g;
  }

  // Big struck bell (inharmonic partials)
  bell(when, freq, dur, vel) {
    const ctx = this.ctx;
    const partials = [
      [1, 1, 1.0], [2.0, 0.55, 0.75], [2.98, 0.38, 0.55],
      [4.16, 0.22, 0.4], [5.43, 0.13, 0.28],
    ];
    for (const [ratio, amp, dec] of partials) {
      const f = freq * ratio * (1 + (Math.random() - 0.5) * 0.002);
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      const g = ctx.createGain();
      const peak = vel * 0.14 * amp;
      const end = when + Math.max(0.15, dur * dec);
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(peak, when + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, end);
      osc.connect(g);
      g.connect(this.songBus);
      osc.start(when);
      osc.stop(end + 0.05);
    }
  }

  // Bright celesta / music box
  celesta(when, freq, dur, vel) {
    const ctx = this.ctx;
    const partials = [[1, 1, 0.5], [3.01, 0.4, 0.28], [5.9, 0.18, 0.15]];
    for (const [ratio, amp, dec] of partials) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq * ratio;
      const g = ctx.createGain();
      const peak = vel * 0.17 * amp;
      const end = when + Math.max(0.12, dur * dec + 0.1);
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(peak, when + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, end);
      osc.connect(g);
      g.connect(this.songBus);
      osc.start(when);
      osc.stop(end + 0.05);
    }
  }

  // Warm low pulse ( tuba-ish )
  tuba(when, freq, dur, vel) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = freq;
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.value = freq;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 260 + vel * 260;
    f.Q.value = 0.8;
    const g = ctx.createGain();
    const peak = vel * 0.3;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(peak, when + 0.015);
    g.gain.exponentialRampToValueAtTime(peak * 0.55, when + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur + 0.1);
    const subG = ctx.createGain();
    subG.gain.value = 0.5;
    osc.connect(f);
    f.connect(g);
    sub.connect(subG);
    subG.connect(g);
    g.connect(this.songBus);
    osc.start(when); osc.stop(when + dur + 0.2);
    sub.start(when); sub.stop(when + dur + 0.2);
  }

  // Sleigh jingle: filtered noise burst
  sleigh(when, vel) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    src.playbackRate.value = 1;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 5200 + Math.random() * 2600;
    f.Q.value = 1.4;
    const g = ctx.createGain();
    const peak = vel * 0.085 * (0.8 + Math.random() * 0.4);
    const end = when + 0.09 + vel * 0.04;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(peak, when + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    src.connect(f); f.connect(g); g.connect(this.songBus);
    src.start(when, Math.random() * 0.5);
    src.stop(end + 0.05);
  }

  // Soft sustained pad (detuned saws through a lowpass)
  pad(when, freqs, dur, vel) {
    const ctx = this.ctx;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 820;
    const g = ctx.createGain();
    const attack = Math.min(0.6, dur * 0.3);
    const peak = vel * 0.05;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(peak, when + attack);
    g.gain.setValueAtTime(peak, when + dur);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur + 0.9);
    f.connect(g);
    g.connect(this.songBus);
    for (const freq of freqs) {
      for (const det of [-4, 4]) {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = freq;
        osc.detune.value = det;
        osc.connect(f);
        osc.start(when);
        osc.stop(when + dur + 1);
      }
    }
  }

  // Timpani-ish thump
  timpani(when, vel) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(130, when);
    osc.frequency.exponentialRampToValueAtTime(55, when + 0.12);
    const g = ctx.createGain();
    const peak = vel * 0.5;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(peak, when + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.55);
    osc.connect(g); g.connect(this.songBus);
    osc.start(when); osc.stop(when + 0.65);
    // noise thump
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const lf = ctx.createBiquadFilter();
    lf.type = 'lowpass';
    lf.frequency.value = 160;
    const lg = ctx.createGain();
    lg.gain.setValueAtTime(vel * 0.28, when);
    lg.gain.exponentialRampToValueAtTime(0.0001, when + 0.1);
    src.connect(lf); lf.connect(lg); lg.connect(this.songBus);
    src.start(when, Math.random() * 0.4); src.stop(when + 0.15);
  }

  // High sparkle chime
  chime(when, freq, vel) {
    const ctx = this.ctx;
    const partials = [[1, 1], [2.51, 0.3]];
    for (const [ratio, amp] of partials) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq * ratio * (1 + (Math.random() - 0.5) * 0.004);
      const g = ctx.createGain();
      const peak = vel * 0.11 * amp;
      const end = when + 1.1;
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(peak, when + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, end);
      osc.connect(g); g.connect(this.songBus);
      osc.start(when); osc.stop(end + 0.05);
    }
  }

  // Rising noise swell (used before climaxes)
  swell(when, durSec, vel) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.8;
    f.frequency.setValueAtTime(320, when);
    f.frequency.exponentialRampToValueAtTime(6200, when + durSec);
    const g = ctx.createGain();
    const peak = vel * 0.16;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(peak, when + durSec * 0.75);
    g.gain.exponentialRampToValueAtTime(0.0001, when + durSec + 0.25);
    src.connect(f); f.connect(g); g.connect(this.songBus);
    src.start(when); src.stop(when + durSec + 0.35);
  }

  // ---------- scheduling ----------

  scheduleEvent(e, at) {
    const durSec = Math.max(0.05, e.dur * this.spb);
    const freq = e.note != null ? midiToFreq(Array.isArray(e.note) ? e.note[0] : e.note) : 0;
    if (!Number.isFinite(freq) || !Number.isFinite(at)) return; // never wedge the scheduler
    switch (e.inst) {
      case 'bell': this.bell(at, freq, durSec, e.vel); break;
      case 'celesta': this.celesta(at, freq, durSec, e.vel); break;
      case 'tuba': this.tuba(at, freq, durSec, e.vel); break;
      case 'sleigh': this.sleigh(at, e.vel); break;
      case 'pad': this.pad(at, e.note.map(midiToFreq), durSec, e.vel); break;
      case 'timpani': this.timpani(at, e.vel); break;
      case 'chime': this.chime(at, freq, e.vel); break;
      case 'swell': this.swell(at, durSec, e.vel); break;
    }
  }

  playSong(song, { onEnd = null } = {}) {
    this.init();
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.stopSong(0.25);

    this.song = song;
    this.onEnd = onEnd;
    this.spb = 60 / song.bpm;
    this.startAt = this.ctx.currentTime + 0.25;
    this.evtIndex = 0;
    this.queue = [];
    this.playing = true;
    const endBeats = song.durationBeats ||
      song.events.reduce((m, e) => Math.max(m, e.t + e.dur), 0);
    this.endAt = this.startAt + endBeats * this.spb;

    this.timer = setInterval(() => this.tick(), LOOKAHEAD_MS);
    this.tick();
  }

  tick() {
    const ctx = this.ctx;
    const ahead = ctx.currentTime + SCHEDULE_AHEAD;
    const events = this.song.events;
    while (this.evtIndex < events.length) {
      const e = events[this.evtIndex];
      const at = this.startAt + e.t * this.spb;
      if (at > ahead) break;
      this.scheduleEvent(e, Math.max(at, ctx.currentTime));
      this.queue.push({ at, e });
      this.evtIndex++;
    }
    if (ctx.currentTime > this.endAt + 0.5) {
      const cb = this.onEnd;
      this.stopSong(0.4);
      if (cb) cb();
    }
  }

  // Notes that have just sounded (drained by the render loop)
  consumeDue() {
    if (!this.queue) return [];
    const now = this.ctx.currentTime;
    const due = [];
    while (this.queue.length && this.queue[0].at <= now) {
      due.push(this.queue.shift().e);
    }
    return due;
  }

  songTime() {
    if (!this.playing || !this.ctx) return -1;
    return this.ctx.currentTime - this.startAt;
  }

  stopSong(fade = 0.3) {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    this.playing = false;
    if (!this.ctx || !this.songBus) return;
    const now = this.ctx.currentTime;
    this.songBus.gain.cancelScheduledValues(now);
    this.songBus.gain.setValueAtTime(this.songBus.gain.value, now);
    this.songBus.gain.linearRampToValueAtTime(0.0001, now + fade);
    // fresh bus for the next song
    const old = this.songBus;
    setTimeout(() => { try { old.disconnect(); } catch {} }, (fade + 0.5) * 1000);
    this.songBus = this.ctx.createGain();
    this.songBus.connect(this.inBus);
    if (this.muted) this.songBus.gain.value = 0;
  }

  setMusicVolume(v) {
    this.musicVolume = v;
    if (this.music) this.music.gain.setTargetAtTime(v, this.ctx.currentTime, 0.08);
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.85;
  }
}