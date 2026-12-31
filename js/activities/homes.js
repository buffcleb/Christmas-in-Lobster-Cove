// activities/homes.js — the eight front doors with a number on them: what a
// parcel's label can say about each, and where the parcel is put down.
import { DOORS } from '../story/village.js';

// address, description, and how high the doorstep is where snow lies on it
const WORDS = {
  12: ['Harbor Row, at the east end', 'The gold house, where the ladder still leans from hanging the lights.', 0.48],
  8: ['Harbor Row, near the truck', 'The pale house by the quay. Somebody left a shovel standing in its snowbank.', 0.34],
  4: ['behind the old stone wall', 'The red house, where two children are building a snowman.', 0.34],
  3: ['behind the shops', 'The house with the tall white columns.'],
  10: ['on the path east of Main Street', 'The house with the blue-green door, across Main Street from the lane.'],
  21: ['West Lane', 'The blue house with a walk on its roof, for watching the ships come home.'],
  17: ['West Lane', 'The dark green house with a roof like a barn.'],
  25: ['where the eastern path ends', 'The brown house, the very last one in the village.'],
};
export const HOMES = DOORS.map(([n, x, z]) => ({ id: n, x, z, address: `No. ${n}, ${WORDS[n][0]}.`, clue: WORDS[n][1], spot: { x: x + 0.86, y: WORDS[n][2] ?? 0.25, z: z - 0.34 } }));
export const homeOf = (id) => HOMES.find((h) => h.id === id);

// five parcels for five different doors, some with an address and some with
// only a description; never the same five doors as `last`
export function deal(last = [], random = Math.random, many = 5) {
  const before = [...last].sort().join();
  for (;;) {
    const pool = HOMES.map((h) => h.id), out = [];
    while (out.length < many) out.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
    if ([...out].sort().join() === before) continue;
    const first = random() < 0.5 ? 0 : 1; // address and description take turns
    return out.map((home, i) => ({ home, clue: i % 2 === first, done: false }));
  }
}
