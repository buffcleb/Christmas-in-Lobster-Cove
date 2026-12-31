// Generic light choreography for real recordings: beats pulse zones,
// strong onsets flash / launch fireworks, bass energy drives the wash
// lights, and the last stretch of the final track gets the grand finale.
// Songs that carry a score hand the lights to scoreShow instead (the
// fireworks, sleigh and finale volley stay here either way).
import { createScoreShow } from './scoreShow.js';
import { buildCameraPlan } from './cameraPlan.js';
import { showPhase } from './people/sway.js';
const GOLD = [1.5, 0.95, 0.3];
const RED = [1.6, 0.15, 0.12];
const GREEN = [0.2, 1.4, 0.4];
const ICE = [0.35, 0.9, 1.7];
const VIOLET = [1.1, 0.35, 1.6];
const PALETTE = [GOLD, ICE, GREEN, RED, VIOLET];
// Zone cycle for the per-beat pulses. Layer 2 town zones + layer 3's hero
// house zones: the house answers on alternate bars of the rotation.
const TOWN_CYCLE = ['seawall', 'promenade', 'wharf', 'heroRoof', 'heroWindows', 'church'];

export function createMusicShow({ lightShow, player, beam = null, fireworks = null, sleigh = null, houses = [], onTitle = () => {}, onEnd = () => {}, onSleighLaunch = () => {} }) {
  let entry = null;
  let analysis = null;
  let isLastTrack = true;
  let beatCount = 0;
  let finaleArmed = false;   // sleigh already launched this track
  let volleyArmed = false;   // fireworks volley already launched
  let running = false;
  let isCalm = false;        // steady lights, see calm()
  let washPhase = 0;
  let lastBeatAt = -10;      // render-clock time of the last consumed beat
  let lastChaseAt = -10;
  let lastWashAt = -10;
  let spb = 60 / 115;        // seconds per beat (updated from analysis.bpm)
  // Per-track onset thresholds (bug 2: absolute 0.5/0.72/0.9 thresholds never
  // fired — recordings top out around 0.13–0.46). Recomputed on each load
  // from the track's own onset distribution; lastFlashAt rate-limits flashes.
  let thrStrong = 0.08;
  let thrMedium = 0.04;
  let maxStrength = 0.1;
  let lastFlashAt = -10;
  // Per-song firework schedule: the strongest onset of each of 8 sections of
  // the song, so every song launches >= 6 fireworks spread across the song on
  // its strongest moments. `launches` records what fired: { t: onset song-time,
  // s: onset strength } (reset on each start()).
  let fwSchedule = [];
  let fwPtr = 0;
  let launches = [];
  // Round 34: the planned camera — every cut of a scored song, made once in
  // start() from the firework schedule's times (+ the finale volley window
  // on the last track). Null without a score: the old rotation runs as before.
  let cameraPlan = null;
  const scoreShow = createScoreShow({ lightShow, player, beam, houses });

  // The song-time fraction the sleigh flies at: the planned cut nearest
  // 0.78 * duration, or 0.78 without a plan — stored at build time so a
  // later change to the loaded analysis (the fast-forward tests shrink the
  // duration) cannot move the goalposts. The flight lasts as long as the
  // planned sleigh shot if more than 4 s of it remain, else the old 8 s.
  let planSleighFrac = 0.78;
  function sleighFlightDur(now) {
    if (cameraPlan && cameraPlan.sleighAt !== null) {
      const s = cameraPlan.shots.find((x) => x.t === cameraPlan.sleighAt);
      if (s && now >= s.t && now < s.end && s.end - now > 4) return s.end - now;
    }
    return 8;
  }

  // Scheduled fireworks: fire each schedule entry whose onset was just
  // consumed. Runs on every song, scored or not.
  function fireScheduled(o) {
    while (fwPtr < fwSchedule.length && fwSchedule[fwPtr].t <= o.t + 0.05) {
      const e = fwSchedule[fwPtr++];
      if (!e.fired) {
        e.fired = true;
        launches.push({ t: e.t, s: e.s });
        if (fireworks) fireworks.rocket((Math.random() - 0.5) * 24, 4 + Math.random() * 8);
      }
    }
  }

  // Sleigh near the end of every song's final stretch; the grand finale
  // volley over the harbor only on the last track (bug 6).
  function finale(progress) {
    if (progress > planSleighFrac && !finaleArmed) {
      finaleArmed = true;
      if (sleigh) {
        sleigh.launch({ duration: sleighFlightDur(progress * ((analysis && analysis.duration) || 1)) });
        onSleighLaunch();
      }
    }
    if (isLastTrack && progress > 0.82 && !volleyArmed && fireworks) {
      volleyArmed = true;
      fireworks.volley(10, { center: [0, 0, -24], radius: 14 });
    }
  }

  function resetLayers() {
    lightShow.clearEffects();
    lightShow.clearWashLights();
    lightShow.setBase('warmIdle');
    beatCount = 0;
    finaleArmed = false;
    volleyArmed = false;
    washPhase = Math.random() * 10;
  }

  async function start(nextEntry, isLast = true, stillWanted = null) {
    entry = nextEntry;
    isLastTrack = isLast; // finale (sleigh + volley) only on the final track (bug 6)
    analysis = await player.load(entry);
    // A newer request landed while this track was loading: don't play it —
    // the playlist loop jumps to the new target instead. Loads are
    // sequential, so the discarded track cannot overwrite a newer one's
    // buffer/analysis/score.
    if (stillWanted && !stillWanted()) return;
    spb = 60 / (analysis.bpm || 115);
    computeOnsetThresholds();
    buildFireworkSchedule();
    // Round 34: plan the camera before the first note — the schedule's own
    // launch times, plus the finale volley window on the last track
    // (duration * 0.82 + 0..5 s). No score, no plan.
    const dur = (analysis && analysis.duration) || 0;
    const launchTimes = fwSchedule.map((e) => e.t);
    if (isLastTrack) for (let k = 0; k < 6; k++) launchTimes.push(dur * 0.82 + k);
    cameraPlan = player.score ? buildCameraPlan(player.score, launchTimes, dur) : null;
    planSleighFrac = cameraPlan && cameraPlan.sleighAt !== null && dur
      ? cameraPlan.sleighAt / dur
      : 0.78;
    launches = [];
    onTitle(entry.title);
    resetLayers();
    // the score, when present, drives the lights; otherwise the generic
    // choreography below (scoreShow.stop() also resets the zone levels)
    if (player.score && !isCalm) scoreShow.start();
    else scoreShow.stop();
    player.onEnded = () => { running = false; onEnd(); };
    player.play();
    running = true;
  }

  function stop() {
    running = false;
    player.stop();
    scoreShow.stop();
    lightShow.clearEffects();
    lightShow.clearWashLights();
    lightShow.setBase('warmIdle');
  }

  // Seek the running show to song time t: the player replays from there,
  // the score show rebuilds its state, the generic rate-limit clocks reset
  // and stale pulses clear, the firework schedule continues from t (also
  // after jumping backwards), and the sleigh rule around 78% re-arms.
  function seek(t) {
    if (!running || !entry) return;
    player.seek(t);
    const now = Math.max(0, player.time());
    // entries at or before now never fire; later ones fire when reached
    fwPtr = 0;
    while (fwPtr < fwSchedule.length && fwSchedule[fwPtr].t <= now + 0.05) fwPtr++;
    lastBeatAt = -10;
    lastChaseAt = -10;
    lastWashAt = -10;
    lastFlashAt = -10;
    lightShow.clearEffects();
    if (scoreShow.active) scoreShow.seek(now);
    // sleigh: a forward jump past its planned time flies once; a jump back
    // before it re-arms (the volley re-arms the same way around 82%)
    const prog = now / ((analysis && analysis.duration) || 1);
    if (prog <= planSleighFrac) finaleArmed = false;
    if (prog <= 0.82) volleyArmed = false;
    if (prog > planSleighFrac && !finaleArmed && !isCalm) {
      finaleArmed = true;
      if (sleigh) { sleigh.launch({ duration: sleighFlightDur(now) }); onSleighLaunch(); }
    }
  }

  // Derive strong/medium onset thresholds from this track's own distribution:
  // top ~4% of onsets = strong, top ~25% = medium.
  function computeOnsetThresholds() {
    const os = (analysis.onsets || []).map((o) => o.s).sort((a, b) => b - a);
    if (os.length === 0) return;
    const pick = (frac) => os[Math.min(os.length - 1, Math.floor(os.length * frac))];
    thrStrong = Math.max(pick(0.04), 1e-4);
    thrMedium = Math.max(pick(0.25), 1e-4);
    maxStrength = os[0];
    if (thrMedium >= thrStrong) thrMedium = thrStrong * 0.5;
  }

  // Pick the strongest onset in each of 8 equal sections of the song:
  // guaranteed spread + every launch rides a strong moment.
  function buildFireworkSchedule() {
    fwSchedule = [];
    fwPtr = 0;
    const os = (analysis && analysis.onsets) || [];
    const dur = (analysis && analysis.duration) || 0;
    if (!os.length || !dur) return;
    const K = 8;
    for (let k = 0; k < K; k++) {
      let best = null;
      for (const o of os) {
        if (o.t >= (k * dur) / K && o.t < ((k + 1) * dur) / K) {
          if (!best || o.s > best.s) best = o;
        }
      }
      if (best) fwSchedule.push({ t: best.t, s: best.s, fired: false });
    }
    fwSchedule.sort((a, b) => a.t - b.t);
  }

  // Steady, soft lights while the song goes on (relax/mode.js): the show rests
  // and later picks the song up where it has got to, like after a jump.
  function calm(on) {
    if (on === isCalm) return;
    isCalm = on;
    if (on) { scoreShow.stop(); resetLayers(); lightShow.setBaseIntensity(0.85); return; }
    if (!running) return;
    const now = Math.max(0, player.time());
    while (fwPtr < fwSchedule.length && fwSchedule[fwPtr].t <= now + 0.05) fwPtr++;
    const prog = now / ((analysis && analysis.duration) || 1);
    finaleArmed = prog > planSleighFrac; volleyArmed = prog > 0.82; // what was missed stays missed
    if (player.score) { scoreShow.start(); scoreShow.seek(now); }
  }

  function update(t) {
    if (!running || !player.playing) return;
    const poll = player.poll();
    if (isCalm) return;
    const { beats, onsets, bass, energy, progress } = poll;

    // A scored song runs its own choreography; the fireworks still launch on
    // onsets and the sleigh / finale volley still fire.
    if (scoreShow.active) {
      // Song time, not the render clock: scoreShow paces against score times
      // (the 4 s quiet window after the last kick/snare, sweeps, flashes), and
      // player.time() is the clock its events are keyed to. The render clock
      // runs ahead of the song by however long the page was up before start.
      scoreShow.update(player.time(), poll);
      for (const o of onsets) fireScheduled(o);
      finale(progress);
      return;
    }

    // ---- beats: the whole network pumps on every beat ----
    for (const b of beats) {
      beatCount++;
      lastBeatAt = t;
      const color = PALETTE[(beatCount / 8 | 0) % PALETTE.length];
      const zone = TOWN_CYCLE[beatCount % TOWN_CYCLE.length];
      // crisp zone snap: short duration, high brightness
      lightShow.pulseZone(zone, color, { duration: 0.3, brightness: 2.4 + energy * 1.4 });
      if (beatCount % 2 === 0) {
        lightShow.pulseZone('promenade', color, { duration: 0.28, brightness: 1.7 + energy });
      }
      if (beatCount % 4 === 0) {
        lightShow.pulseZone('seawall', GOLD, { duration: 0.45, brightness: 2.4 });
      }
      // the sea wall answers on the "and" of every other bar
      if (beatCount % 8 === 4) {
        lightShow.pulseZone('seawall', GREEN, { duration: 0.4, brightness: 1.8 });
      }
    }

    // ---- beat pump: entire bulb network breathes with the pulse + bass ----
    const beatAge = t - lastBeatAt;
    const beatEnv = beatAge < 0.22 ? Math.pow(1 - beatAge / 0.22, 1.5) : 0;
    lightShow.setBaseIntensity(0.85 + beatEnv * 0.75 + bass * 0.35);

    // ---- onsets: strong ones flash the whole scene; medium ones pop zones ----
    // Thresholds are per-track (computeOnsetThresholds); brightness scales by
    // relative strength. Full-scene flashes are capped at ~2/s (anti-strobe).
    for (const o of onsets) {
      fireScheduled(o);
      const rel = Math.min(1, Math.max(0, (o.s - thrMedium) / (maxStrength - thrMedium || 1)));
      if (o.s >= thrStrong) {
        if (t - lastFlashAt >= 0.5) {
          lastFlashAt = t;
          lightShow.flashNow(PALETTE[(Math.random() * PALETTE.length) | 0],
            { duration: 0.26, brightness: 1.2 + rel * 2.0 });
        }
      } else if (o.s >= thrMedium && Math.random() < 0.35) {
        lightShow.pulseZone(Math.random() < 0.5 ? 'seawall' : 'promenade', ICE,
          { duration: 0.25, brightness: 1.0 + rel * 1.2 });
      }
    }

    // ---- beat-locked chase: the sea wall head travels 1 span per 2 beats ----
    if (t - lastChaseAt > 3.5) {
      lastChaseAt = t;
      const color = PALETTE[(beatCount / 8 | 0) % PALETTE.length];
      lightShow.chase('seawall', {
        speed: 1 / (2 * spb), color, tail: 0.22, duration: 3.5, brightness: 2.6,
      });
      lightShow.chase('promenade', {
        speed: 1 / (2 * spb), color: GOLD, tail: 0.15, duration: 3.5, brightness: 2.0,
      });
    }

    // ---- bass energy: wash lights breathe with the low end ----
    washPhase += 0.016;
    const mix = 0.5 + 0.5 * Math.sin(washPhase * 0.21);
    const a = RED, b = GREEN;
    const col = [a[0] + (b[0] - a[0]) * mix, a[1] + (b[1] - a[1]) * mix, a[2] + (b[2] - a[2]) * mix];
    const pump = 1 + beatEnv * 0.8;
    // Intensities tuned for the now-visible PointLights (bug 1): keep pools
    // of colour on the snow without blowing it out to white.
    lightShow.setWashLight(0, col, (3 + bass * 8) * pump);
    lightShow.setWashLight(1, col, (2.5 + bass * 7) * pump);
    const mix2 = 0.5 + 0.5 * Math.sin(washPhase * 0.17 + 2);
    lightShow.setWashLight(2, [ICE[0] + (VIOLET[0] - ICE[0]) * mix2, ICE[1] + (VIOLET[1] - ICE[1]) * mix2, ICE[2] + (VIOLET[2] - ICE[2]) * mix2], (2.5 + bass * 6) * pump);
    lightShow.setWashLight(3, col, (2.5 + bass * 6) * pump);
    // harbor wash (#5): cold, breathing with the low end over the water
    lightShow.setWashLight(4, [ICE[0], ICE[1] * 0.8, ICE[2]], (2 + bass * 6) * pump);

    // ---- slow color wash over everything during sustained energy ----
    if (energy > 0.55 && t - lastWashAt > 1.0) {
      lastWashAt = t;
      lightShow.wash(
        PALETTE[(beatCount / 16 | 0) % PALETTE.length],
        PALETTE[((beatCount / 16 | 0) + 2) % PALETTE.length],
        { rate: 0.3, brightness: 1.0 + energy * 0.7, duration: 1.4 }
      );
    }

    // ---- sleigh + grand finale volley (also on the scored path) ----
    finale(progress);
  }

  return {
    start, stop, update, seek, calm,
    get isCalm() { return isCalm; },
    get running() { return running; },
    get current() { return entry; },
    get launches() { return launches; },
    // score-show state, for seek checks (null-safe when no scored song)
    get scoreState() { return scoreShow.active ? scoreShow.scoreState : null; },
    // the boats' roll multiplier (round 28): 1 + the smoothed score bass, at
    // most 2; 1 whenever no scored song is playing (main.js -> waterfront)
    get boatRoll() { return scoreShow.boatRoll; },
    // Round 34: the planned camera for the running scored song —
    // { shots, time: player.time() } — or null when nothing planned is
    // playing (camera.js follows it; songs without a plan keep the rotation)
    get cameraPlan() {
      return cameraPlan && running && player.playing
        ? { shots: cameraPlan.shots, time: player.time() }
        : null;
    },
    // the carolers' sway driver (main.js -> people.update): the score beats
    // passed plus the fraction to the next, halved over 110 bpm; null when
    // no scored song is playing
    get beatPhase() {
      const s = player.score;
      return s && running && player.playing ? showPhase(s.beats, player.time()) : null;
    },
  };
}