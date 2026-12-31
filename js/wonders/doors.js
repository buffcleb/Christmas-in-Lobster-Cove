// wonders/doors.js — the ten doors that stand open on Christmas Eve: where
// they are in the village and which room lies behind (built when first opened).
import { DOORS } from '../story/village.js';

const ROOMS = {
  12: ['The Golden Tree', 'Its lights play the song: every note has a ring of its own.', () => import('./ballroom.js')],
  8: ['Under the Sea', 'Stand still for a while. The whales come round.', () => import('./sea.js')],
  4: ['The Toy Room', 'You are as small as a tin soldier. Listen to the drums.', () => import('./toys.js')],
  3: ['The Library of Stars', 'Look up.', () => import('./library.js')],
  10: ['The Winter Wood', 'The deer are not afraid. Walk slowly.', () => import('./wood.js')],
  21: ['The Ship above the Clouds', 'Up the steps and behind the wheel: she goes where you look.', () => import('./ship.js')],
  17: ['The Reindeer Stable', 'So this is where they live.', () => import('./stable.js')],
  25: ['The Gingerbread Valley', 'Over the bridge to the castle. No nibbling.', () => import('./sweets.js')],
};
// x, z: the door; one enters it going +z, and comes out again looking −z
export const HOUSES = [
  { id: 'church', address: 'The Meetinghouse', name: 'The Church on Christmas Eve', words: 'Silent night, holy night.', load: () => import('./church.js'), x: 0, z: 14.9, yaw: 0 },
  { id: 'lighthouse', address: 'The lighthouse', name: 'The Lighthouse', words: 'Up the stairs. At the top a door leads out to the gallery.', load: () => import('./lighthouse.js'), x: 35.1, z: -23.1, yaw: 1.05 },
  ...DOORS.map(([n, x, z]) => ({ id: n, address: `No. ${n}`, name: ROOMS[n][0], words: ROOMS[n][1], load: ROOMS[n][2], x, z, yaw: 0 })),
];
