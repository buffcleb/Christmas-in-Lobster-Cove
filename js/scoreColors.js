// Colour work for the score show: the section palettes, the 0.6 s fade
// between them, and the zone tint layout that keeps colour on screen between
// melody notes. Colour changes only with a section (round 31) — no 32-beat
// advances, no house/boat sweeps, no level-jump flashes. The eight houses are
// one keyboard, low to high, left to right as they stand in the postcard
// picture; melodyShow paints their fixed per-house colours over the tints
// below. The waterfront takes softer tints, and so do the round-27 additions
// (lighthouseB, keeper, the three boats). Church and hero windows are never
// tinted here: they are the singers and stay warm.
const PAIRS = [
  { melody: [1.5, 0.95, 0.3], drums: [1.6, 0.15, 0.12] }, // gold + red
  { melody: [0.35, 0.9, 1.7], drums: [1.35, 1.35, 1.45] }, // ice blue + white
  { melody: [0.2, 1.4, 0.4], drums: [1.5, 0.95, 0.3] }, // green + gold
  { melody: [1.6, 0.15, 0.12], drums: [0.2, 1.4, 0.4] }, // red + green
  { melody: [1.1, 0.35, 1.6], drums: [0.35, 0.9, 1.7] }, // violet + ice blue
];
const WARM_PAIR = { melody: [1.5, 1.1, 0.75], drums: [1.5, 0.95, 0.3] }; // warm white + gold

export const KEYS = ['heroRoof', 'houseNF', 'houseE2', 'houseE1', 'houseW', 'houseGM', 'houseCW', 'houseGR'];

export function createScoreColors({ lightShow }) {
  // secN = current section index (-1 before the first), warm = quiet-section
  // pair, beatsInSec counts the section's score beats; last/from/start drive
  // the 0.6 s fade between pairs.
  let secN = -1, warm = false, beatsInSec = 0;
  let last = null, from = null, start = -99;

  function reset() {
    secN = -1; warm = false; beatsInSec = 0;
    last = null; from = null; start = -99;
    lightShow.clearZoneTints();
  }

  // Rebuild the section/pair state for a seek to song time t: the section
  // containing t, no fade. The zone tints are cleared — the next frame()
  // repaints them.
  function seekState(t, secs, beats) {
    let si = -1;
    for (let i = 0; i < secs.length; i++) { if (secs[i].t0 <= t) si = i; else break; }
    secN = si;
    warm = si >= 0 && secs.length >= 3 && secs[si].level < 0.25;
    beatsInSec = si >= 0 ? beats.filter((b) => b > secs[si].t0 && b <= t).length : 0;
    last = null; from = null; start = -99;
    lightShow.clearZoneTints();
  }

  // The section's target pair: warm white + gold for quiet sections, else the
  // list at the section's own index. Colour changes only with a section
  // (round 31) — no 32-beat advance within one.
  function pick() {
    if (warm) return WARM_PAIR;
    // secN is -1 until the first section arrives — the first poll after
    // play() can predate it (player.time() starts slightly negative) — so
    // clamp: before section 0 the show runs pair 0.
    const i = Math.max(0, secN);
    return PAIRS[i % PAIRS.length];
  }

  // New sections pick their pair — and only their pair: no sweeps queued, no
  // level-jump flashes (round 31).
  function sections(list, secs) {
    for (const si of list) {
      warm = secs.length >= 3 && secs[si].level < 0.25;
      secN = si;
      beatsInSec = 0;
    }
  }

  // This frame's colours: when the target pair changes (a section start), the
  // old pair fades out linearly over 0.6 s. Then the zone tints are repainted
  // with the result — setZoneTint overwrites, so every frame is a fresh paint
  // and the fade needs no extra state here.
  function frame(t) {
    const target = pick();
    if (target !== last) { from = last; start = t; last = target; }
    let c = target;
    if (from) {
      const u = (t - start) / 0.6;
      if (u >= 1) from = null;
      else {
        const mix = (a, b) => [
          a[0] + (b[0] - a[0]) * u,
          a[1] + (b[1] - a[1]) * u,
          a[2] + (b[2] - a[2]) * u,
        ];
        c = { melody: mix(from.melody, target.melody), drums: mix(from.drums, target.drums) };
      }
    }
    for (let k = 0; k < KEYS.length; k++) {
      lightShow.setZoneTint(KEYS[k], k % 2 === 0 ? c.melody : c.drums, 1.0);
    }
    // Round 32: the quay garland and the promenade stay warm always — the
    // beat walk is theirs alone, the section's drum colour is not.
    lightShow.setZoneTint('seawall', [1.5, 0.95, 0.4], 1);
    lightShow.setZoneTint('promenade', [1.5, 0.95, 0.4], 1);
    lightShow.setZoneTint('wharf', c.melody, 0.8);
    // round 28: the tower strands carry the loudness meter, so both take their
    // pair's colour at full strength — the fill reads over the tint, not through it
    lightShow.setZoneTint('lighthouse', c.melody, 1.0);
    lightShow.setZoneTint('lighthouseB', c.drums, 1.0);
    // round 29: the lantern-room rings take the pair like the strands do —
    // the low ring the melody colour, the high ring the drums colour, 1.0
    lightShow.setZoneTint('lanternLow', c.melody, 1.0);
    lightShow.setZoneTint('lanternHigh', c.drums, 1.0);
    // round 27: the keeper's house and two of the three boats take the MELODY
    // colour, SEA LEGS the drums — all at 0.9
    lightShow.setZoneTint('keeper', c.melody, 0.9);
    lightShow.setZoneTint('boatKR', c.melody, 0.9);
    lightShow.setZoneTint('boatSL', c.drums, 0.9);
    lightShow.setZoneTint('boatGF', c.melody, 0.9);
    return c;
  }

  // n score beats consumed (counted for the state a seek check compares; the
  // pair itself only moves with sections now — round 31).
  function beats(n) { beatsInSec += n; }

  return { reset, seekState, sections, frame, beats,
    // the pair currently on screen (seek checks compare this)
    get pair() { return pick(); },
    get secN() { return secN; },
    get warm() { return warm; },
    get beatsInSec() { return beatsInSec; } };
}
