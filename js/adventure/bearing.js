// adventure/bearing.js — how far something is and on which side, in words.
const SIDES = ['straight ahead', 'ahead, to the right', 'to your right', 'behind you, to the right', 'behind you', 'behind you, to the left', 'to your left', 'ahead, to the left'];

// me: { x, z, yaw }; radians, 0 is straight ahead, right is positive
export function sideOf(me, x, z) {
  const dx = x - me.x, dz = z - me.z;
  return Math.atan2(Math.cos(me.yaw) * dx - Math.sin(me.yaw) * dz, -Math.sin(me.yaw) * dx - Math.cos(me.yaw) * dz);
}
export function whereabouts(distance, side) {
  return `About ${Math.max(5, Math.round(distance / 5) * 5)} steps, ${SIDES[Math.round((side + 2 * Math.PI) / (Math.PI / 4)) % 8]}.`;
}
