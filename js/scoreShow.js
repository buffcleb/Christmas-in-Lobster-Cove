// Score-driven lighting: when a song carries a score (assets/scores/<id>.json)
// this replaces musicShow's generic beat/onset choreography. One fixed idea
// per group (round 31): the houses are the tune (melodyShow), loudness sets
// the room, voice sings through the church, scoreColors keeps colour between
// the notes. Deterministic: no Math.random anywhere in here, so the same song
// always gives the same show.
import { KEYS, createScoreColors } from './scoreColors.js';
import { createLighthouseShow } from './lighthouseShow.js';
import { moveForSection } from './lighthouseMoves.js';
import { createBoatShow } from './boatShow.js';
import { createMelodyShow } from './melodyShow.js';

export function createScoreShow({ lightShow, player, beam, houses = [] }) {
  const colors = createScoreColors({ lightShow });
  // The tower's loudness meter (round 28): fills bottom-up with L, announces
  // new song parts, and its beam turns with the show — see lighthouseShow.js.
  const lh = createLighthouseShow({ lightShow, beam });
  // The boats' role (round 28): one boat answers every score beat, the three
  // ride the loudness, and the roll grows with the bass — see boatShow.js.
  const boats = createBoatShow({ lightShow });
  // The houses' role (round 31): the melody list drives one fixed colour per
  // house from song time alone — see melodyShow.js. `houses` (main.js, KEYS
  // order: { group, glow }) feeds the window panes and the lamp-rig gains.
  const melody = createMelodyShow({ lightShow, houses });
  let active = false;
  let score = null;
  // Per-song state, all reset by start(): loudLo/loudSpan are the song's own
  // loud 10th/90th percentiles, lastSecLevel the level of the section before
  // the next one (the tower announces only a jump of 0.3 or more between
  // them). Section and palette state lives in scoreColors; the melody, the
  // quay wave and the wharf's drum gap need no state at all — every value is
  // read from song time each frame.
  let voiceless, lastSecLevel, loudLo, loudSpan;
  let spbBeat = 60 / 115;     // seconds per beat, from the score's own beat grid

  function start() {
    score = player.score;
    melody.attach(score); // the houses follow this score's melody list
    active = true;
    voiceless = !score.voice.some((v) => v > 0);
    // The song's own loud range: 10th/90th percentiles over samples above
    // 0.05; a flat song keeps a 0.15 floor span so L still moves.
    const ls = score.loud.filter((v) => v > 0.05).sort((a, b) => a - b);
    loudLo = ls.length ? ls[(0.1 * (ls.length - 1)) | 0] : 0;
    loudSpan = Math.max(0.15, (ls.length ? ls[(0.9 * (ls.length - 1)) | 0] : 0) - loudLo);
    lastSecLevel = null;
    // Seconds per beat from the score's own beat grid: the beam's 16-beat turn
    // (round 28) paces against it.
    const nb = score.beats;
    spbBeat = nb.length > 1 ? (nb[nb.length - 1] - nb[0]) / (nb.length - 1) : 60 / 115;
    colors.reset();
    lh.reset(); // the tower meter starts fresh with the song
    boats.reset(); // the boats' gap clocks and roll start fresh too
    lightShow.clearZoneLevels();
    for (const k of KEYS) lightShow.setZoneLevel(k, 0.55); // the keys rest dim
  }

  function stop() {
    active = false;
    score = null;
    lightShow.clearZoneLevels();
    lightShow.clearZoneShapes(); // the lighthouse meter goes with the show
    lh.reset();
    lh.beamHome(); // the beam goes back to its clock turn, warm white
    boats.reset(); // the boats' roll goes back to the free sway
    colors.reset(); // clears the zone tints too
    melody.reset(); // the window panes and wall gains go back to 1
  }

  function update(t, out) {
    if (!active) return;

    // Sections: scoreColors picks the pair — colour changes only with a
    // section now (round 31): no house/boat sweeps, no level-jump flashes.
    // The tower announces a new part (round 28 step 5) only when its level
    // jumps 0.3 or more against the section before — a song's first section
    // announces nothing.
    colors.sections(out.sections, score.sections);
    for (const si of out.sections) {
      const lv = score.sections[si].level;
      if (lastSecLevel !== null && Math.abs(lv - lastSecLevel) >= 0.3) lh.announce();
      lastSecLevel = lv;
    }

    // This frame's colours (fading between pairs) + the zone tints that keep
    // colour on screen between the notes.
    const c = colors.frame(t);

    // Loudness sets the room: L is the loud value across the song's own
    // 10th..90th range, clamped; the base intensity is 0.6 + 0.5*L, and the
    // room drops to 0.35 under a loud value of 0.03 (round 31).
    const L = Math.max(0, Math.min(1, (out.loud - loudLo) / loudSpan));
    lightShow.setBaseIntensity(out.loud < 0.03 ? 0.35 : 0.6 + 0.5 * L);

    // The tower fills with the music (round 28) and moves with the section
    // (round 31): quiet sections stripe, the rest rotate by section index —
    // the movement changes only with the section, never within it.
    const P = beatPos(t);
    const sec = colors.secN >= 0 ? score.sections[colors.secN] : null;
    lh.update(t, L, P, moveForSection(sec ? sec.level : 0, colors.secN));
    // The beam turns with the song (round 28): one turn per 16 beats (never
    // under 7 s) by changing its speed over 1 s, colour 60% toward the melody;
    // round 29: its opacity follows this frame's loudness (0.3 s smoothing).
    lh.beamFrame(spbBeat, c.melody, L);

    // Melody (round 31): the houses ARE the tune — one fixed colour per
    // house, its roof strings riding the melody-note level as a zone shape.
    // Pure song time, no pulses, no hopping: seek-proof by construction.
    // Round 32: the same frame also drives the five wash lights — the pairs
    // of houses and the church's voice.
    melody.frame(t, out.voice, voiceless);

    // Singing (round 31): the church's zone level is 0.2 + 1.5 * voice —
    // 0.35 flat in a voiceless song. The hero windows belong to house 0, so
    // their zone level is 1 like its roof strings: the melody carries them
    // (melodyShow's shape and tint), not the voice. The keeper rests at 0.6.
    lightShow.setZoneLevel('church', voiceless ? 0.35 : 0.2 + 1.5 * out.voice);
    lightShow.setZoneLevel('heroWindows', 1);
    lightShow.setZoneLevel('keeper', 0.6);

    // The quay (round 32): the beat walks ONE POST of the garland per beat —
    // the wavefront head advances, and every garland bulb lights by its
    // circular distance d behind the head along the post line (mod 4 posts):
    // a sharp leading edge and a long tail. The promenade rests at 0.35.
    const head = Math.floor(P) + Math.min(1, (P - Math.floor(P)) * spbBeat / 0.12);
    lightShow.setZoneShape('seawall', (pos) => {
      const d = (((head - (28 - pos.x) / 4) % 4) + 4) % 4;
      return 0.4 + 2.2 * (Math.exp(-1.6 * d) + Math.exp(-7 * (4 - d)));
    });
    lightShow.setZoneShape('promenade', () => 0.35);
    // The wharf answers the drums: its factor decays from the last kick or
    // snare, searched from the score so a seek lands on the right value.
    const since = t - lastPercAt(t);
    lightShow.setZoneShape('wharf', () => 0.3 + 1.6 * Math.exp(-since / 0.12));
    // The trap tree: its courses wear the section's two colours in turn. It
    // fills from the bottom with the loudness, and every beat lights the next
    // course up, eight beats to the star, which flashes on each of them.
    const treeTop = 0.8 + 4.2 * L, step = Math.floor(P) % 8;
    const beatT = score.beats.length ? score.beats[Math.floor(P)] : -99;
    const hit = Math.exp(-Math.max(0, t - beatT) / 0.3);
    const treeShape = (pos) => {
      if (pos.y > 4.48) return 0.6 + 1.9 * hit; // the star's rays
      const course = Math.round((pos.y - 1.06) / 0.46), behind = (step - course + 8) % 8;
      const full = Math.max(0, Math.min(1, (treeTop - pos.y) / 0.5 + 0.5));
      return 0.22 + 1.15 * full + (behind === 0 ? 0.5 + 1.5 * hit : behind === 1 ? 0.7 * hit : 0);
    };
    for (const [zone, colour] of [['trapTree', c.melody], ['trapTreeB', c.drums]]) {
      lightShow.setZoneTint(zone, colour, 0.85);
      lightShow.setZoneLevel(zone, 1);
      lightShow.setZoneShape(zone, treeShape);
    }
    // the lit evergreens keep their own colours and swell with the loudness
    lightShow.setZoneShape('treeLights', () => 0.55 + 0.75 * L);
    colors.beats(out.scoreBeats.length);

    // The boats' role (round 31): all three light together from the low
    // curve, and the roll grows with the score's bass.
    boats.update(t, out.scoreLow, out.scoreBass);
  }

  // The score's loudness curve sampled at song time t — the same 20 Hz linear
  // interpolation musicPlayer uses for out.loud — so a seek can read the loudness
  // at the new position without waiting for the next poll.
  function loudAt(t) {
    const arr = score.loud;
    const x = Math.max(0, Math.min(arr.length - 1, t * (score.fps || 20)));
    const i = Math.floor(x);
    const f = x - i;
    return i + 1 < arr.length ? arr[i] + (arr[i + 1] - arr[i]) * f : arr[i];
  }

  // The last kick or snare at or before song time t (both lists ascend) —
  // the wharf's drum gap is read from the score, so a seek lands right.
  function lastPercAt(t) {
    let r = -99;
    for (const arr of [score.kicks, score.snares]) {
      let lo = 0, hi = arr.length - 1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (arr[mid] <= t) { r = Math.max(r, arr[mid]); lo = mid + 1; } else hi = mid - 1;
      }
    }
    return r;
  }

  // The beat position P (round 29): the index of the last score beat at or
  // before t plus the fraction of the next beat gone (capped at 0.999). Read
  // from the score's own beat grid every frame, so after a seek P is right by
  // construction — the tower's movements follow the new position at once.
  function beatPos(t) {
    const nb = score.beats;
    if (!nb.length || t < nb[0]) return 0;
    let lo = 0, hi = nb.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (nb[mid] <= t) lo = mid; else hi = mid - 1;
    }
    return lo + Math.min(0.999, (t - nb[lo]) / spbBeat);
  }

  // Rebuild the show for a seek to song time t: section/pair state from
  // scoreColors, every rate-limit clock reset, pending pulses gone.
  function seek(t) {
    if (!active) return;
    boats.reset(); // the roll restarts from 1 at the new position
    colors.seekState(t, score.sections, score.beats);
    // The tower's announcement compares against the section we landed in.
    lastSecLevel = colors.secN >= 0 ? score.sections[colors.secN].level : null;
    // The tower meter starts at the new position's loudness (round 28): the fill
    // matches where we landed instead of easing over from the old spot. Same loud
    // curve + percentile range as update()'s L.
    lh.snap(Math.max(0, Math.min(1, (loudAt(t) - loudLo) / loudSpan)));
    // Round 29: the rings' announcement pulse does not survive a seek.
    lightShow.clearZonePulses('lanternLow');
    lightShow.clearZonePulses('lanternHigh');
    lightShow.clearZoneLevels();
    for (const k of KEYS) lightShow.setZoneLevel(k, 0.55); // the keys rest dim
  }

  return {
    start, stop, update, seek,
    get active() { return active; },
    // the boats' roll multiplier (main.js -> waterfront.update): 1 + the
    // smoothed score bass, at most 2; 1 whenever no scored song is playing
    get boatRoll() { return boats.rollScale; },
    // the state a seek check compares: section, warm pair flag, beats into
    // the section, and the pair on screen
    get scoreState() {
      const p = colors.pair;
      return { secN: colors.secN, warm: colors.warm, beatsInSec: colors.beatsInSec, melody: p.melody, drums: p.drums };
    },
  };
}
