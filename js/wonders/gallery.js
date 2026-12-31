// wonders/gallery.js — the way round the lantern at the top of the lighthouse,
// in the village itself: a wider floor with a rail and lamps, there only while
// somebody stands on it (the real one is as narrow as a bookshelf).
import * as THREE from 'three';
import { createKit } from '../harbor/kit.js';
import { LH, GALLERY_Y } from '../lighthouse/defs.js';
import { roomGround, round } from './ground.js';

const R0 = 1.72, R1 = 3.3, Y = GALLERY_Y - 0.1, TAU = 2 * Math.PI, TOWN = Math.atan2(-0.84, 0.54); // the side of the village
export function createGallery(scene) {
  const g = new THREE.Group(), kit = createKit(), { add } = kit; g.name = 'gallery'; g.position.set(LH.x, Y, LH.z); g.visible = false; scene.add(g);
  add('iron', new THREE.RingGeometry(1.45, R1, 64).rotateX(-Math.PI / 2), 0x2c3438); add('iron', new THREE.CylinderGeometry(R1, R1, 0.14, 64, 1, true), 0x20282c, 0, -0.07, 0);
  for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; add('iron', new THREE.BoxGeometry(0.02, 0.012, R1 - R0), 0x141a1c, (R0 + R1) / 2 * Math.sin(a), 0.004, (R0 + R1) / 2 * Math.cos(a), 0, a); add('iron', new THREE.CylinderGeometry(0.014, 0.014, 1.0, 6), 0x20282c, (R1 - 0.06) * Math.sin(a), 0.5, (R1 - 0.06) * Math.cos(a)); add('glow', new THREE.SphereGeometry(0.028, 10, 8), 0xffffff, (R1 - 0.06) * Math.sin(a + 0.08), 0.93, (R1 - 0.06) * Math.cos(a + 0.08)); }
  for (const [y, r, c] of [[0.35, 0.012, 0x20282c], [0.68, 0.012, 0x20282c], [1.0, 0.032, 0xb8883c]]) add(y > 0.9 ? 'brass' : 'iron', new THREE.TorusGeometry(R1 - 0.06, r, 8, 90), c, 0, y, 0, Math.PI / 2);
  for (let i = 0; i < 160; i++) { const a = i * 2.39996, r = R0 + 0.1 + (R1 - R0 - 0.25) * ((i * 0.7548) % 1); add('snow', new THREE.SphereGeometry(0.10 + 0.10 * ((i * 0.57) % 1), 8, 5).scale(1.6, 0.10, 1.3), 0xb8c6da, r * Math.sin(a), 0.006, r * Math.cos(a), 0, a); }
  // the hatch one came through, in the wall of the lantern
  kit.within(1.56 * Math.sin(TOWN), 0, 1.56 * Math.cos(TOWN), TOWN, () => { add('iron', new THREE.BoxGeometry(0.7, 1.1, 0.06), 0x3a1414, 0, 0.55, 0); add('brass', new THREE.SphereGeometry(0.03, 10, 8), 0xb8883c, 0.24, 0.55, 0.05); });
  kit.build(g, { iron: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.4, side: THREE.DoubleSide }), brass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.7 }), snow: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.5, 0.55), toneMapped: false }) }, 'gallery');
  const at = (r) => ({ x: LH.x + r * Math.sin(TOWN), z: LH.z + r * Math.cos(TOWN) }), out = round(R1 - 0.05, LH.x, LH.z);
  return {
    group: g, y: Y, start: { ...at(2.9), yaw: TOWN + Math.PI, pitch: -0.22 }, exit: { ...at(1.75), y: Y },
    ground: roomGround({ inside: (x, z) => Math.min(out(x, z), Math.hypot(x - LH.x, z - LH.z) - 1.66), floor: () => Y }).from(Y),
    show(on) { g.visible = on; },
  };
}
