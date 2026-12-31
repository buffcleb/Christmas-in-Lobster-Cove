// Note helpers + the three musical movements of the show.
// All arrangements are my own settings of the public-domain melodies.

const SEMI = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5,
  'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };

export function nn(name) {
  const m = /^([A-G][#b]?)(-?\d)$/.exec(name);
  return 12 * (parseInt(m[2], 10) + 1) + SEMI[m[1]];
}

export function midiToFreq(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

// ---------------- builders ----------------

function newBuilder() {
  const events = [];
  return {
    events,
    // one event; note may be a midi number or an array (chord)
    add(t, inst, note, dur, vel = 1) {
      events.push({ t, inst, note, dur, vel });
    },
    // ostinato motif of the bell carol: [n1 n2 n3 n4] = (1, .5, .5, 1) beats
    motif(t, notes, inst, vel, shift = 0) {
      const [a, b, c, d] = notes;
      this.add(t, inst, a + shift, 1, vel);
      this.add(t + 1, inst, b + shift, 0.5, vel * 0.85);
      this.add(t + 1.5, inst, c + shift, 0.5, vel * 0.85);
      this.add(t + 2, inst, d + shift, 1, vel);
    },
    // tuba eighth-note pulse over `bars` bars of `beatsPerBar`
    pulse(t, note, bars, beatsPerBar, vel = 0.8, accentEvery = 3) {
      const midi = typeof note === 'string' ? nn(note) : note;
      for (let i = 0; i < bars * beatsPerBar * 2; i++) {
        const accent = i % accentEvery === 0;
        this.add(t + i * 0.5, 'tuba', midi, 0.45, vel * (accent ? 1 : 0.72));
      }
    },
    pad(t, chordNames, durBeats, vel = 1) {
      this.add(t, 'pad', chordNames.map(nn), durBeats, vel);
    },
    sleighRun(t, steps, vel = 0.8) {
      for (let i = 0; i < steps; i++) this.add(t + i * 0.5, 'sleigh', 0, 0.5, vel * (0.75 + 0.25 * ((i % 2) === 0 ? 1 : 0.4)));
    },
  };
}

// ================= Carol of the Bells =================
// G minor, 3/4, built on the famous four-note ostinato.
export function carolOfTheBells() {
  const B = newBuilder();
  const BPM = 138;
  const BAR = 3; // beats per bar
  let t = 0;

  const MOT_G = ['Bb4', 'A4', 'Bb4', 'G4'].map(nn);   // home motif
  const MOT_D = ['D5', 'C5', 'D5', 'Bb4'].map(nn);    // up a third
  const MOT_F = ['F5', 'Eb5', 'F5', 'D5'].map(nn);    // up a fourth (high)
  const MOT_GHI = ['Bb5', 'A5', 'Bb5', 'G5'].map(nn); // climax octave

  // -- Intro: solo celesta motif, growing -- (bars 1-4, Gm)
  for (let i = 0; i < 4; i++) {
    B.motif(t, MOT_G, 'celesta', 0.4 + i * 0.1);
    t += BAR;
  }
  B.pad(t, ['G2', 'D3', 'G3'], BAR * 2, 0.7);

  // -- A: harmony enters — Gm F Eb D -- (bars 5-8)
  const chordsA = [['G2', 'D3', 'Bb3'], ['F2', 'C3', 'F3'], ['Eb2', 'Bb2', 'Eb3'], ['D3', 'A3', 'D4']];
  for (let bar = 0; bar < 4; bar++) {
    B.motif(t, MOT_G, 'celesta', 0.7);
    B.pad(t, chordsA[bar], BAR, 0.55);
    if (bar >= 2) B.pulse(t, bar === 3 ? nn('D2') : nn('G2'), 1, BAR, 0.5);
    t += BAR;
  }

  // -- A2: motif up a third (D C D Bb) over Bb Cm Gm D -- (bars 9-12)
  const chordsA2 = [['Bb2', 'F3', 'Bb3'], ['C3', 'G3', 'Eb4']  , ['G2', 'D3', 'G3'], ['D3', 'A3', 'F4']];
  for (let bar = 0; bar < 4; bar++) {
    B.motif(t, MOT_D, 'celesta', 0.75);
    B.pad(t, chordsA2[bar], BAR, 0.6);
    B.pulse(t, chordsA2[bar][0], 1, BAR, 0.55);
    t += BAR;
  }

  // -- B: high motif F-Eb-F-D over i / bVII / iv / V -- (bars 13-16)
  const chordsB = [['Eb2', 'Bb2', 'G3'], ['Bb2', 'F3', 'D4'], ['C3', 'G3', 'Eb4'], ['D3', 'A3', 'C4']];
  for (let bar = 0; bar < 4; bar++) {
    B.motif(t, MOT_F, 'bell', 0.5);
    B.motif(t, MOT_F.map((n) => n - 12), 'celesta', 0.6);
    B.pad(t, chordsB[bar], BAR, 0.6);
    B.pulse(t, chordsB[bar][0], 1, BAR, 0.6);
    B.add(t, 'timpani', 0, 1, 0.5);
    t += BAR;
  }

  // -- Run up into the climax -- (bars 17-18)
  const runUp = ['D4', 'E4', 'F#4', 'G4', 'A4', 'Bb4'];
  runUp.forEach((n, i) => {
    B.add(t + i * 0.5, 'chime', nn(n), 0.5, 0.5 + i * 0.08);
    B.add(t + i * 0.5, 'celesta', nn(n), 0.5, 0.55 + i * 0.07);
  });
  B.pulse(t, nn('D3'), 1, BAR, 0.8);
  B.add(t, 'swell', 0, BAR * 2 * 0.9, 0.5);
  t += BAR;
  const runDown = ['C5', 'Bb4', 'A4', 'G4', 'F#4', 'E4'];
  runDown.forEach((n, i) => {
    B.add(t + i * 0.5, 'celesta', nn(n), 0.5, 0.95 - i * 0.06);
  });
  B.pulse(t, nn('D3'), 1, BAR, 0.85);
  B.add(t + 2, 'timpani', 0, 1, 0.9);
  t += BAR;

  // -- Climax: full texture, motif in octaves -- (bars 19-24)
  const chordsC = [
    ['G2', 'D3', 'G3', 'Bb3'], ['Eb2', 'Bb2', 'Eb3', 'G3'],
    ['Bb2', 'F3', 'Bb3', 'D4'], ['D3', 'A3', 'D4', 'F#4'],
    ['G2', 'D3', 'G3', 'Bb3'], ['D3', 'A3', 'D4', 'F#4'],
  ];
  for (let bar = 0; bar < 6; bar++) {
    B.motif(t, MOT_GHI, 'bell', 0.62);
    B.motif(t, MOT_GHI.map((n) => n - 12), 'celesta', 0.85);
    B.pad(t, chordsC[bar], BAR, 0.8);
    B.pulse(t, chordsC[bar][0], 1, BAR, 0.8);
    B.add(t, 'timpani', 0, 1, 0.75);
    // sparkle on the offbeats
    for (let k = 0; k < 3; k++) {
      B.add(t + 0.5 + k, 'chime', nn('G5') + (k % 2) * 3, 0.4, 0.35);
    }
    t += BAR;
  }

  // -- Quiet drop: motif alone again -- (bars 25-26)
  B.pad(t, ['G2', 'D3'], BAR * 2, 0.4);
  B.motif(t, MOT_G, 'celesta', 0.38);
  t += BAR;
  B.motif(t, MOT_G, 'celesta', 0.45);
  t += BAR;

  // -- Final run + grand ending chord --
  const runFinal = ['G4', 'A4', 'Bb4', 'C5', 'D5', 'Eb5', 'F5', 'G5'];
  runFinal.forEach((n, i) => B.add(t + i * 0.5, 'chime', nn(n), 0.5, 0.6 + i * 0.05));
  B.pulse(t, nn('G2'), 1, BAR, 0.9);
  B.add(t, 'swell', 0, BAR * 1.8, 0.7);
  t += BAR;

  // Big Gm final chord (long, with ritardando feel)
  const endT = t;
  B.add(endT, 'bell', nn('G3'), 6, 0.9);
  B.add(endT, 'bell', nn('D4'), 6, 0.8);
  B.add(endT, 'bell', nn('G4'), 6, 0.8);
  B.add(endT, 'bell', nn('Bb4'), 6, 0.75);
  B.add(endT, 'tuba', nn('G2'), 6, 1);
  B.pad(endT, ['G2', 'D3', 'G3', 'Bb3'], 6, 1);
  B.add(endT, 'timpani', 0, 1, 1);
  for (let i = 0; i < 6; i++) {
    B.add(endT + i * 0.7, 'chime', nn('G5') + (i % 3), 1, 0.3);
  }
  t += 7;

  const durationBeats = t + 4; // tail for reverb
  return { id: 'carol', title: 'Carol of the Bells', bpm: BPM, beatsPerBar: BAR, events: B.events, durationBeats };
}

// ================= Jingle Bells =================
// C major, 4/4. Verse (soft) → chorus (full) → bridge → chorus 2 → tag.
export function jingleBells() {
  const B = newBuilder();
  const BPM = 128;
  const BAR = 4;

  // melody phrases as [noteName, startBeat, durBeats] within an 8-bar block
  const P = {
    // "Jingle bells, jingle bells, jingle all the way"
    lineA: (oct = 0) => [
      ['E4', 0, 1], ['E4', 1, 1], ['E4', 2, 2],
      ['E4', 4, 1], ['E4', 5, 1], ['E4', 6, 2],
      ['E4', 8, 1], ['G4', 9, 1], ['C4', 10, 1], ['D4', 11, 1],
      ['E4', 12, 3],
    ].map(([n, s, d]) => [n, s, d, oct]),
    // "Oh what fun it is to ride in a one-horse open sleigh"
    lineB: (oct = 0) => [
      ['F4', 0, 1], ['F4', 1, 1], ['F4', 2, 1], ['F4', 3, 1],
      ['F4', 4, 1], ['E4', 5, 1], ['E4', 6, 2],
      ['E4', 8, 1], ['D4', 9, 1], ['D4', 10, 0.5], ['E4', 10.5, 0.5],
      ['D4', 12, 2.5], ['G4', 15, 1],
    ].map(([n, s, d]) => [n, s, d, oct]),
  };

  const place = (phrase, t0, inst, vel, octShift = 0) => {
    for (const [n, s, d, o] of phrase) {
      B.add(t0 + s, inst, nn(n) + 12 * (o + octShift), d * 0.92, vel);
    }
  };

  // harmony per bar of the 8-bar block
  const CH = ['C3', 'C3', 'C3', 'C3', 'F3', 'F3', 'G2', 'G2'];
  const BASS = ['C2', 'C2', 'C2', 'G2', 'F2', 'F2', 'G2', 'G2'];

  // -- Intro (4 bars): sleigh bells + tuba pulse + a hint of melody --
  B.sleighRun(0, 32, 0.55);
  for (let bar = 0; bar < 4; bar++) {
    B.pulse(bar * BAR, nn(BASS[bar]), 1, BAR, 0.6);
    B.pad(bar * BAR, [CH[bar], CH[bar].replace('3', '4')], BAR, 0.4);
  }
  place(P.lineA(0).slice(0, 7), 8, 'celesta', 0.5);
  let t = 16;

  // -- Verse A (8 bars): melody softly, sleigh bells --
  B.sleighRun(t, 64, 0.6);
  place(P.lineA(0), t, 'celesta', 0.72);
  place(P.lineB(0), t + 16, 'celesta', 0.72);
  for (let bar = 0; bar < 8; bar++) {
    B.pulse(t + bar * BAR, nn(BASS[bar]), 1, BAR, 0.55);
    B.pad(t + bar * BAR, [CH[bar], CH[bar][0] + '4'], BAR, 0.42);
  }
  t += 32;

  // -- Chorus (8 bars): full brightness, octave doubling --
  B.sleighRun(t, 64, 0.85);
  place(P.lineA(0), t, 'bell', 0.6);
  place(P.lineA(0), t, 'celesta', 0.8, 1);
  place(P.lineB(0), t + 16, 'bell', 0.6);
  place(P.lineB(0), t + 16, 'celesta', 0.8, 1);
  for (let bar = 0; bar < 8; bar++) {
    B.pulse(t + bar * BAR, nn(BASS[bar]), 1, BAR, 0.7);
    B.pad(t + bar * BAR, [CH[bar], CH[bar][0] + '4', 'E4'], BAR, 0.5);
    if (bar % 2 === 0) B.add(t + bar * BAR, 'timpani', 0, 0.5, 0.35);
  }
  t += 32;

  // -- Bridge (8 bars): call & response, building --
  const callA = P.lineA(0).slice(0, 5);
  const callB = P.lineB(0).slice(0, 5);
  for (let half = 0; half < 4; half++) {
    const t0 = t + half * 8;
    B.sleighRun(t0, 16, 0.6 + half * 0.08);
    const phrase = half % 2 === 0 ? callA : callB;
    place(phrase, t0, half < 2 ? 'celesta' : 'bell', 0.6 + half * 0.08, half >= 2 ? 1 : 0);
    B.pulse(t0, nn(BASS[half]), 2, BAR, 0.55 + half * 0.06);
    B.pad(t0, [CH[half], CH[half][0] + '4'], 8, 0.45);
  }
  // little chime run into chorus 2
  ['G4', 'A4', 'B4', 'C5', 'D5', 'E5'].forEach((n, i) =>
    B.add(t + 30 + i * 0.25, 'chime', nn(n), 0.4, 0.4 + i * 0.06));
  t += 32;

  // -- Chorus 2 (8 bars): biggest, second ending --
  B.sleighRun(t, 64, 0.95);
  place(P.lineA(0), t, 'bell', 0.65);
  place(P.lineA(0), t, 'celesta', 0.85, 1);
  // line B with the "G G F D | C" second ending in the last bar
  for (const [n, s, d] of P.lineB(0).slice(0, 13)) {
    B.add(t + 16 + s, 'bell', nn(n), d * 0.92, 0.65);
    B.add(t + 16 + s, 'celesta', nn(n) + 12, d * 0.92, 0.85);
  }
  [['G4', 13, 1], ['G4', 14, 1], ['F4', 15, 0.5], ['D4', 15.5, 0.5], ['C4', 16, 4]].forEach(([n, s, d]) => {
    B.add(t + 16 + s, 'bell', nn(n), d * 0.92, 0.7);
    B.add(t + 16 + s, 'celesta', nn(n) + 12, d * 0.92, 0.8);
  });
  for (let bar = 0; bar < 8; bar++) {
    B.pulse(t + bar * BAR, nn(BASS[bar]), 1, BAR, 0.75);
    B.pad(t + bar * BAR, [CH[bar], CH[bar][0] + '4', 'E4'], BAR, 0.5);
    if (bar % 2 === 0) B.add(t + bar * BAR, 'timpani', 0, 0.5, 0.4);
  }
  t += 32;

  // -- Tag (2 bars): big C chord, sleigh shimmer --
  B.add(t, 'bell', nn('C3'), 6, 0.8);
  B.add(t, 'bell', nn('G3'), 6, 0.7);
  B.add(t, 'bell', nn('C4'), 6, 0.7);
  B.add(t, 'bell', nn('E4'), 6, 0.7);
  B.add(t, 'tuba', nn('C2'), 6, 0.9);
  B.pad(t, ['C2', 'G3', 'C4', 'E4'], 6, 0.9);
  B.add(t, 'timpani', 0, 1, 0.8);
  B.sleighRun(t, 12, 0.7);
  for (let i = 0; i < 8; i++) B.add(t + i * 0.5, 'chime', nn('G5') + (i % 2) * 2, 0.6, 0.3);
  t += 8;

  const durationBeats = t + 4;
  return { id: 'jingle', title: 'Jingle Bells', bpm: BPM, beatsPerBar: BAR, events: B.events, durationBeats };
}

// ================= Finale =================
// The bell-carol motif returns in full glory; Santa crosses the moon.
export function finaleSong() {
  const B = newBuilder();
  const BPM = 150;
  const BAR = 3;
  let t = 0;

  const MOT = ['Bb4', 'A4', 'Bb4', 'G4'].map(nn);
  const MOT_HI = ['Bb5', 'A5', 'Bb5', 'G5'].map(nn);

  // 6 bars of driving i / bVII / iv / V ostinato, everything firing
  const CH = [
    ['G2', 'D3', 'G3', 'Bb3'], ['Bb2', 'F3', 'Bb3', 'D4'],
    ['C3', 'G3', 'C4', 'Eb4'], ['D3', 'A3', 'D4', 'F#4'],
    ['G2', 'D3', 'G3', 'Bb3'], ['D3', 'A3', 'D4', 'F#4'],
  ];
  for (let bar = 0; bar < 6; bar++) {
    B.motif(t, MOT, 'bell', 0.7);
    B.motif(t, MOT.map((n) => n + 12), 'celesta', 0.75);
    B.pad(t, CH[bar], BAR, 0.85);
    B.pulse(t, CH[bar][0], 1, BAR, 0.85);
    B.add(t, 'timpani', 0, 1, 0.8);
    for (let k = 0; k < 3; k++) B.add(t + 0.5 + k, 'chime', nn('G5') + (k % 2) * 3, 0.4, 0.35);
    t += BAR;
  }

  // Rising run to the top
  ['D5', 'Eb5', 'F5', 'G5'].forEach((n, i) => B.add(t + i * 0.5, 'chime', nn(n), 0.5, 0.8));
  B.pulse(t, nn('D3'), 1, BAR, 0.9);
  B.add(t, 'swell', 0, BAR * 1.6, 0.8);
  t += BAR;

  // Grand final chord
  B.add(t, 'bell', nn('G2'), 8, 1);
  B.add(t, 'bell', nn('G3'), 8, 0.9);
  B.add(t, 'bell', nn('D4'), 8, 0.85);
  B.add(t, 'bell', nn('G4'), 8, 0.85);
  B.add(t, 'bell', nn('Bb4'), 8, 0.8);
  B.add(t, 'bell', nn('D5'), 8, 0.6);
  B.add(t, 'tuba', nn('G1'), 8, 1);
  B.pad(t, ['G1', 'G2', 'D3', 'G3', 'Bb3'], 8, 1);
  B.add(t, 'timpani', 0, 1, 1);
  B.add(t, 'swell', 0, 2.5, 0.5);
  for (let i = 0; i < 8; i++) B.add(t + i * 0.6, 'chime', nn('G5') + (i % 4), 1.2, 0.25);
  t += 10;

  const durationBeats = t + 2;
  return { id: 'finale', title: 'Finale — Over the Moon', bpm: BPM, beatsPerBar: BAR, events: B.events, durationBeats };
}