// Plays decoded MP3s through the AudioEngine's context and streams
// precomputed sync events (beats / onsets / envelopes) as they come due.

// first index whose event time is >= from (every event list ascends)
function firstAt(n, at, from) {
  let i = 0;
  while (i < n && at(i) < from) i++;
  return i;
}

export class MusicPlayer {
  constructor(engine) {
    this.engine = engine;
    this.buffer = null;
    this.source = null;
    this.analysis = null;
    this.score = null;
    this.startAt = 0;
    this.playing = false;
    this._paused = false;
    this.beatIdx = 0;
    this.onsetIdx = 0;
    // score event cursors, reset in play() alongside beatIdx/onsetIdx
    this.noteIdx = 0;
    this.kickIdx = 0;
    this.snareIdx = 0;
    this.scoreBeatIdx = 0;
    this.sectionIdx = 0;
  }

  async load(entry) {
    this.engine.init();
    const ctx = this.engine.ctx;
    const [audioRes, analysisRes, scoreRes] = await Promise.all([
      fetch(`/assets/music/${entry.file}`),
      fetch(entry.analysis),
      // the score is optional: a missing or broken file just leaves null
      fetch(`/assets/scores/${entry.id}.json`).catch(() => null),
    ]);
    if (!audioRes.ok) throw new Error(`missing /assets/music/${entry.file}`);
    if (!analysisRes.ok) throw new Error(`missing ${entry.analysis}`);
    const [buf, analysis] = await Promise.all([
      ctx.decodeAudioData(await audioRes.arrayBuffer()),
      analysisRes.json(),
    ]);
    this.buffer = buf;
    this.analysis = analysis;
    this.score = null;
    if (scoreRes && scoreRes.ok) {
      try { this.score = await scoreRes.json(); } catch {}
    }
    return analysis;
  }

  // Start the song from song-time `from` (seconds). Cursors land on the
  // first event at or after `from`, so nothing stale ever fires. A new play
  // always resumes a suspended context.
  play(from = 0) {
    if (this.engine.ctx.state === 'suspended') this.engine.ctx.resume();
    this._paused = false;
    return this._start(from);
  }

  // Jump to song time t, clamped to (0, duration − 0.5). A paused player
  // stays paused: the new source is scheduled on the suspended context and
  // runs when it resumes. stop() clears onended before the swap, so the end
  // callback can never fire because of a seek.
  seek(t) {
    const d = this.analysis ? this.analysis.duration : 0;
    let to = Math.max(0, t);
    if (d > 0 && to > d - 0.5) to = d - 0.5;
    return this._start(to);
  }

  // Pause = suspend the shared context: the audio clock stands still, so
  // time() holds and event timing survives the resume.
  pause() {
    if (!this.playing || this._paused) return;
    this._paused = true;
    this.engine.ctx.suspend();
  }

  resume() {
    if (!this.playing || !this._paused) return;
    this._paused = false;
    this.engine.ctx.resume();
  }

  get paused() { return this._paused; }

  _start(from) {
    const ctx = this.engine.ctx;
    this.stop();
    this.engine.init();
    const src = ctx.createBufferSource();
    src.buffer = this.buffer;
    const g = ctx.createGain();
    g.gain.value = 1.0;
    src.connect(g);
    g.connect(this.engine.music); // dry path: no reverb on real recordings
    // one start time for audio AND the light clock (bug 8); the buffer
    // starts at `from`, so startAt carries the offset and time() reports
    // song time from there
    const at = ctx.currentTime + 0.05;
    src.start(at, from);
    this.source = src;
    this.startAt = at - from;
    this.playing = true;
    const a = this.analysis;
    if (a) {
      this.beatIdx = firstAt(a.beats.length, (i) => a.beats[i], from);
      this.onsetIdx = firstAt(a.onsets.length, (i) => a.onsets[i].t, from);
    }
    const s = this.score;
    if (s) {
      this.noteIdx = firstAt(s.notes.length, (i) => s.notes[i][0], from);
      this.kickIdx = firstAt(s.kicks.length, (i) => s.kicks[i], from);
      this.snareIdx = firstAt(s.snares.length, (i) => s.snares[i], from);
      this.scoreBeatIdx = firstAt(s.beats.length, (i) => s.beats[i], from);
      this.sectionIdx = s.sections ? firstAt(s.sections.length, (i) => s.sections[i].t0, from) : 0;
    }
    src.onended = () => { if (this.playing) { this.playing = false; if (this.onEnded) this.onEnded(); } };
    return this;
  }

  stop() {
    if (this.source) {
      this.playing = false;
      try { this.source.onended = null; this.source.stop(); } catch {}
      this.source = null;
    }
  }

  time() {
    if (!this.playing) return -1;
    // subtract output latency so analysis events line up with what's audible
    // (may be slightly negative just after start — poll() clamps safely)
    return this.engine.ctx.currentTime - this.startAt - (this.engine.ctx.outputLatency || 0);
  }

  // Pull events that have come due since the last poll.
  poll() {
    const out = {
      beats: [], onsets: [], bass: 0, energy: 0, progress: 0,
      notes: [], kicks: [], snares: [], scoreBeats: [], sections: [],
      loud: 0, voice: 0, scoreBass: 0, scoreLow: 0,
    };
    if (!this.playing || !this.analysis) return out;
    const t = this.time();
    const a = this.analysis;
    out.progress = Math.min(1, t / a.duration);

    while (this.beatIdx < a.beats.length && a.beats[this.beatIdx] <= t) {
      out.beats.push(this.beatIdx);
      this.beatIdx++;
    }
    while (this.onsetIdx < a.onsets.length && a.onsets[this.onsetIdx].t <= t) {
      out.onsets.push(a.onsets[this.onsetIdx]);
      this.onsetIdx++;
    }
    const fps = a.envFps || 20;
    const bi = Math.max(0, Math.min(a.bass.length - 1, Math.floor(t * fps)));
    const ei = Math.max(0, Math.min(a.energy.length - 1, Math.floor(t * fps)));
    out.bass = a.bass[bi];
    out.energy = a.energy[ei];

    // score events (assets/scores/<id>.json), each an index into its list
    if (this.score) {
      const s = this.score;
      const due = (idx, n, at) => {
        while (idx.i < n && at(idx.i) <= t) { idx.list.push(idx.i); idx.i++; }
      };
      const cursors = [
        { i: this.noteIdx, n: s.notes.length, at: (i) => s.notes[i][0],
          save: (v) => (this.noteIdx = v), list: out.notes },
        { i: this.kickIdx, n: s.kicks.length, at: (i) => s.kicks[i],
          save: (v) => (this.kickIdx = v), list: out.kicks },
        { i: this.snareIdx, n: s.snares.length, at: (i) => s.snares[i],
          save: (v) => (this.snareIdx = v), list: out.snares },
        { i: this.scoreBeatIdx, n: s.beats.length, at: (i) => s.beats[i],
          save: (v) => (this.scoreBeatIdx = v), list: out.scoreBeats },
        { i: this.sectionIdx, n: s.sections.length, at: (i) => s.sections[i].t0,
          save: (v) => (this.sectionIdx = v), list: out.sections },
      ];
      for (const c of cursors) { due(c, c.n, c.at); c.save(c.i); }
      // the 20-per-second curves, linearly interpolated between samples
      const curve = (arr) => {
        const x = Math.max(0, Math.min(arr.length - 1, t * (s.fps || 20)));
        const i = Math.floor(x);
        const f = x - i;
        return i + 1 < arr.length ? arr[i] + (arr[i + 1] - arr[i]) * f : arr[i];
      };
      out.loud = curve(s.loud);
      out.voice = curve(s.voice);
      out.scoreBass = curve(s.bass);
      // round 31: the low curve like the bass — the boats ride it
      out.scoreLow = curve(s.low);
    }
    return out;
  }
}