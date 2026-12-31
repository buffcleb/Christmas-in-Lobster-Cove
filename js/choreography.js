// The show director: sequences songs, drains audio note events and maps
// them (plus bar/beat-synced layers) onto the light network.
// Zone names follow the town: layer 2 has 'seawall' and
// 'promenade'; later layers add hero/town/boat/wharf/tree zones and extend
// the maps below in the same commit.
const GOLD = [1.5, 0.95, 0.3];
const RED = [1.6, 0.15, 0.12];
const GREEN = [0.2, 1.4, 0.4];
const ICE = [0.35, 0.9, 1.7];
const VIOLET = [1.1, 0.35, 1.6];
const WHITE = [1.5, 1.5, 1.5];
const PITCH_COLORS = [GOLD, ICE, GREEN, RED, VIOLET, WHITE];

// Section maps: [startBeat, name]
const SECTIONS = {
  carol: [
    [0, 'intro'], [12, 'A'], [24, 'A2'], [36, 'B'], [48, 'run'],
    [54, 'climax'], [72, 'drop'], [78, 'finalRun'], [81, 'end'],
  ],
  jingle: [
    [0, 'intro'], [16, 'verse'], [48, 'chorus'], [80, 'bridge'],
    [112, 'chorus2'], [144, 'tag'],
  ],
  finale: [
    [0, 'drive'], [18, 'run'], [21, 'end'],
  ],
};

export function createDirector({ lightShow, audio, onSongChange = () => {}, onSection = () => {} }) {
  let song = null;
  let lastBeat = -1;
  let section = null;
  let seqIndex = 0;
  let playlist = [];
  let running = false;

  // ---- helpers ----

  // One-shot flash on specific bulbs (envelope from first frame it runs).
  function bulbFlash(indices, color, { dur = 0.5, brightness = 2.6 } = {}) {
    const set = new Set(indices);
    let born = -1;
    lightShow.addEffect((i, s, z, t) => {
      if (born < 0) born = t;
      if (!set.has(i)) return null;
      const k = 1 - (t - born) / dur;
      if (k <= 0) return null;
      const e = k * k * brightness;
      return [color[0] * e, color[1] * e, color[2] * e];
    }, { duration: dur + 0.05 });
  }

  const promenadeBulbs = () => lightShow.zoneIndices('promenade');
  // per-bar pulse rotation: town zones alternate with the hero house zones,
  // so the house answers on alternate bars
  const townCycle = ['seawall', 'promenade', 'wharf', 'heroRoof', 'heroWindows', 'church'];

  function resetLayers() {
    lightShow.clearEffects();
    lightShow.clearWashLights();
    lightShow.setBase('dimBlue');
    lastBeat = -1;
    section = null;
  }

  // ---- per-song layer entry ----

  function enterSection(name, beat) {
    section = name;
    onSection(song.id, name);
    const spb = 60 / song.bpm;
    const barSec = spb * song.beatsPerBar;

    switch (song.id) {
      case 'carol':
        switch (name) {
          case 'intro':
            lightShow.setBase('dimBlue');
            lightShow.sparkle('seawall', { rate: 3, brightness: 2.2 });
            lightShow.sparkle('heroRoof', { rate: 2.5, brightness: 1.8 });
            break;
          case 'A':
            lightShow.setBase('warmIdle');
            lightShow.chase('seawall', { speed: 1 / barSec / 2, color: GOLD, brightness: 1.8 });
            lightShow.chase('promenade', { speed: 1 / barSec / 2, color: GOLD, brightness: 1.4 });
            lightShow.chase('heroRoof', { speed: 1 / barSec / 2, color: GOLD, brightness: 1.8 });
            lightShow.setWashLight(0, [1.1, 0.6, 0.2], 14);
            break;
          case 'A2':
            lightShow.chase('promenade', { speed: 1 / barSec / 2, color: GOLD, brightness: 1.8 });
            lightShow.chase('seawall', { speed: 1 / barSec / 2, color: GOLD, brightness: 1.8 });
            // the camera is on the hero house here: its windows answer
            lightShow.chase('heroWindows', { speed: 1 / barSec / 2, color: GOLD, brightness: 2.0 });
            lightShow.setWashLight(2, [1.0, 0.55, 0.2], 12);
            lightShow.setWashLight(3, [1.0, 0.55, 0.2], 12);
            break;
          case 'B':
            lightShow.treeSweep({ speed: 0.4, color: GREEN, brightness: 2.2 });
            lightShow.wash(ICE, VIOLET, { rate: 0.25, zones: 'promenade', brightness: 1.2 });
            lightShow.sparkle('heroWindows', { rate: 4, brightness: 2.0, density: 0.2 });
            lightShow.setWashLight(2, [0.2, 0.9, 0.4], 14);
            lightShow.setWashLight(3, [0.2, 0.9, 0.4], 14);
            break;
          case 'run':
            lightShow.chase('seawall', { speed: 3 / barSec, color: WHITE, brightness: 2.6, tail: 0.3 });
            lightShow.chase('promenade', { speed: 3 / barSec, color: WHITE, brightness: 2.6, tail: 0.3 });
            lightShow.chase('heroRoof', { speed: 3 / barSec, color: WHITE, brightness: 2.6, tail: 0.3 });
            lightShow.sparkle('seawall', { rate: 10, brightness: 3, density: 0.3 });
            lightShow.setWashLight(1, [1.2, 1.0, 0.6], 16);
            break;
          case 'climax':
            lightShow.wash(RED, GREEN, { rate: 0.5, brightness: 1.5 });
            lightShow.chase('seawall', { speed: 2 / barSec, color: WHITE, brightness: 3, tail: 0.35 });
            lightShow.treeSweep({ speed: 0.9, color: GOLD, brightness: 2.6 });
            lightShow.sparkle('promenade', { rate: 8, brightness: 2.4, density: 0.3 });
            lightShow.setWashLight(0, [1.3, 0.25, 0.2], 20);
            lightShow.setWashLight(1, [0.25, 1.2, 0.3], 20);
            lightShow.setWashLight(2, [1.3, 0.25, 0.2], 16);
            lightShow.setWashLight(3, [0.25, 1.2, 0.3], 16);
            lightShow.setWashLight(4, [0.35, 0.9, 1.7], 14);
            break;
          case 'drop':
            lightShow.clearEffects();
            lightShow.setBase('dimBlue');
            lightShow.clearWashLights();
            break;
          case 'finalRun':
            lightShow.chase('promenade', { speed: 2.5 / barSec, color: GOLD, brightness: 3, tail: 0.3 });
            lightShow.sparkle('seawall', { rate: 12, brightness: 3.5 });
            break;
          case 'end':
            lightShow.clearEffects();
            lightShow.flashNow(GOLD, { duration: 1.2, brightness: 3.5 });
            ['seawall', 'promenade', 'heroRoof', 'heroWindows']
              .forEach((z) => lightShow.pulseZone(z, GOLD, { duration: 2.5, brightness: 2.5 }));
            lightShow.setBase('warmIdle');
            break;
        }
        break;

      case 'jingle':
        switch (name) {
          case 'intro':
            lightShow.setBase('warmIdle');
            lightShow.chase('promenade', { speed: 0.35, color: GOLD, brightness: 1.6 });
            lightShow.setWashLight(1, [0.9, 0.55, 0.2], 10);
            break;
          case 'verse':
            lightShow.setWashLight(0, [1.0, 0.6, 0.25], 12);
            lightShow.sparkle('promenade', { rate: 2.5, brightness: 1.6, density: 0.18 });
            break;
          case 'chorus':
            lightShow.wash(RED, GREEN, { rate: 0.35, brightness: 1.3 });
            lightShow.treeSweep({ speed: 0.55, color: GOLD, brightness: 2.4 });
            lightShow.setWashLight(0, [1.2, 0.3, 0.2], 16);
            lightShow.setWashLight(1, [0.3, 1.1, 0.3], 16);
            break;
          case 'bridge':
            lightShow.wash(ICE, VIOLET, { rate: 0.3, brightness: 1.2 });
            lightShow.chase('seawall', { speed: 1 / barSec, color: ICE, brightness: 2.2 });
            lightShow.setWashLight(2, [0.4, 0.6, 1.4], 14);
            lightShow.setWashLight(3, [0.9, 0.3, 1.3], 14);
            lightShow.setWashLight(4, [0.4, 0.6, 1.4], 12);
            break;
          case 'chorus2':
            lightShow.wash(RED, GOLD, { rate: 0.45, brightness: 1.45 });
            lightShow.treeSweep({ speed: 0.75, color: WHITE, brightness: 2.6 });
            lightShow.chase('seawall', { speed: 2 / barSec, color: RED, brightness: 2.4, tail: 0.25 });
            lightShow.chase('promenade', { speed: 2 / barSec, color: RED, brightness: 2.4, tail: 0.25 });
            lightShow.sparkle('seawall', { rate: 9, brightness: 3 });
            lightShow.setWashLight(0, [1.4, 0.5, 0.15], 20);
            lightShow.setWashLight(1, [1.4, 0.5, 0.15], 20);
            lightShow.setWashLight(2, [0.3, 1.2, 0.35], 14);
            lightShow.setWashLight(3, [0.3, 1.2, 0.35], 14);
            break;
          case 'tag':
            lightShow.clearEffects();
            lightShow.setBase('warmIdle');
            lightShow.sparkle('seawall', { rate: 5, brightness: 3 });
            lightShow.flashNow(WHITE, { duration: 0.9, brightness: 2.5 });
            // the camera is on the hero house for the tag: it blazes last
            ['seawall', 'promenade', 'heroRoof', 'heroWindows'].forEach((z) =>
              lightShow.pulseZone(z, GOLD, { duration: 2, brightness: 2.2 }));
            break;
        }
        break;

      case 'finale':
        switch (name) {
          case 'drive':
            lightShow.setBase('warmIdle');
            lightShow.wash(RED, GREEN, { rate: 0.6, brightness: 1.5 });
            lightShow.chase('seawall', { speed: 2 / barSec, color: WHITE, brightness: 3, tail: 0.3 });
            lightShow.chase('heroRoof', { speed: 2 / barSec, color: WHITE, brightness: 2.6, tail: 0.3 });
            lightShow.treeSweep({ speed: 1.0, color: GOLD, brightness: 2.6 });
            lightShow.setWashLight(0, [1.3, 0.25, 0.2], 22);
            lightShow.setWashLight(1, [0.25, 1.2, 0.3], 22);
            lightShow.setWashLight(4, [0.35, 0.9, 1.7], 16);
            break;
          case 'run':
            lightShow.sparkle('seawall', { rate: 14, brightness: 4 });
            lightShow.sparkle('heroRoof', { rate: 14, brightness: 3.5 });
            break;
          case 'end':
            lightShow.clearEffects();
            lightShow.flashNow(GOLD, { duration: 1.6, brightness: 4 });
            lightShow.setBase('warmIdle');
            break;
        }
        break;
    }
  }

  // ---- note → light mapping ----

  function onNote(e) {
    switch (e.inst) {
      case 'timpani':
        if (section === 'climax' || section === 'end' || section === 'drive') {
          lightShow.pulseZone('seawall', WHITE, { duration: 0.5, brightness: 2.2 });
          lightShow.pulseZone('heroRoof', WHITE, { duration: 0.5, brightness: 1.8 });
        } else if (section) {
          lightShow.pulseZone('promenade', GOLD, { duration: 0.4, brightness: 1.6 });
        }
        break;
      case 'chime':
        lightShow.pulseZone('seawall', WHITE, { duration: 0.5, brightness: 1.8 });
        break;
      case 'swell':
        lightShow.setWashLight(4, WHITE, 18);
        break;
      case 'sleigh':
        // keep the esplanade shimmering during busy passages
        break;
      case 'bell':
      case 'celesta': {
        if (e.note == null || Array.isArray(e.note)) break;
        // pitch-mapped flash: each pitch owns a promenade bulb
        const prom = promenadeBulbs();
        if (prom.length && e.vel >= 0.55) {
          const idx = prom[Math.abs(e.note) % prom.length];
          const col = PITCH_COLORS[Math.abs(e.note) % PITCH_COLORS.length];
          bulbFlash([idx], col, { dur: 0.5, brightness: e.vel >= 0.8 ? 3.0 : 2.0 });
        }
        break;
      }
    }
  }

  // ---- beat-synced actions ----

  function onBeat(beat) {
    if (!song || !section) return;
    const barBeat = beat % song.beatsPerBar;

    if (song.id === 'carol') {
      if ((section === 'A' || section === 'A2') && barBeat === 0) {
        const zone = townCycle[(beat / song.beatsPerBar) % townCycle.length | 0];
        lightShow.pulseZone(zone, GOLD, { duration: 0.6, brightness: 1.5 });
      }
      if (section === 'B' && barBeat === 0) {
        lightShow.pulseZone('seawall', ICE, { duration: 0.6, brightness: 1.4 });
      }
      if (section === 'climax' && barBeat === 0) {
        // alternate the esplanade wash red/green every bar
        const red = ((beat / song.beatsPerBar) | 0) % 2 === 0;
        lightShow.setWashLight(0, red ? [1.3, 0.25, 0.2] : [0.25, 1.2, 0.3], 20);
        lightShow.setWashLight(1, red ? [0.25, 1.2, 0.3] : [1.3, 0.25, 0.2], 20);
      }
    }

    if (song.id === 'jingle') {
      if ((section === 'chorus' || section === 'chorus2') && barBeat === 0) {
        const zone = townCycle[(beat / song.beatsPerBar) % townCycle.length | 0];
        lightShow.pulseZone(zone, section === 'chorus' ? RED : GOLD, { duration: 0.55, brightness: 1.7 });
      }
      if (section === 'bridge' && barBeat === 0) {
        const left = ((beat / song.beatsPerBar) | 0) % 2 === 0;
        lightShow.setWashLight(left ? 2 : 3, left ? [0.4, 0.6, 1.4] : [0.9, 0.3, 1.3], 16);
      }
    }

    if (song.id === 'finale' && section === 'drive' && barBeat === 0) {
      const red = ((beat / song.beatsPerBar) | 0) % 2 === 0;
      lightShow.setWashLight(2, red ? [1.3, 0.25, 0.2] : [0.25, 1.2, 0.3], 16);
      lightShow.setWashLight(3, red ? [0.25, 1.2, 0.3] : [1.3, 0.25, 0.2], 16);
    }
  }

  // ---- section tracking ----

  function sectionAt(beat) {
    const map = SECTIONS[song.id];
    let cur = map[0][1];
    for (const [b, name] of map) {
      if (beat >= b) cur = name;
      else break;
    }
    return cur;
  }

  // ---- public API ----

  function start(nextSong, onDone) {
    song = nextSong;
    running = true;
    onSongChange(song);
    resetLayers();
    audio.playSong(song, { onEnd: () => { running = false; if (onDone) onDone(); } });
  }

  function update() {
    if (!running || !audio.playing || !song) return;
    // one-shot note events
    const due = audio.consumeDue();
    for (const e of due) onNote(e);
    // beat + section sync
    const st = audio.songTime();
    if (st < 0) return;
    const spb = 60 / song.bpm;
    const beat = Math.floor(st / spb);
    if (beat > lastBeat) {
      lastBeat = beat;
      const sec = sectionAt(st / spb);
      if (sec !== section) enterSection(sec, st / spb);
      onBeat(beat);
    }
  }

  function stop() {
    running = false;
    audio.stopSong(0.4);
    lightShow.clearEffects();
    lightShow.clearWashLights();
    lightShow.setBase('warmIdle');
  }

  return { start, update, stop, get current() { return song; }, get section() { return section; } };
}