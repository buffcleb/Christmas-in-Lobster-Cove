// windows.js — real windows with rooms behind the glass (round 42,
// architecture round 2 of 3): casing, sashes with real bars, sill, apron,
// snow, optional shutters, and a lit pane that carries aRoom for the room
// shader. buildWindow returns a group facing +z whose origin sits .035
// outside the wall; hangWindow places one on any of a house's four wall
// planes. Lit panes stay MeshBasicMaterial with a map: melodyShow.js finds
// them that way and colours them with the notes.
import * as THREE from 'three';
import { bevelBox, put } from './bevel.js';
import { room } from './rooms.js';
import { snowSlab } from './snowShapes.js';

// sashes: panes per sash [across, down]
export const SASH = {
  hero: [3, 2], W: [3, 2], E1: [3, 2], E2: [2, 1], CW: [3, 2],
  GR: [3, 2], GM: [2, 1], NF: [2, 2],
};

const hash = (n) => { const s = Math.sin(n * 127.1 + 11.3) * 43758.5453; return s - Math.floor(s); };
export function roomLevel(seed) {
  return [1.05, .62, .9, .38, 1, .72, .5][Math.floor(hash(seed) * 7)];
}

// one window, facing +z, origin .035 outside the wall, w x h is the glass
export function buildWindow(mats, w, h, o) {
  const g = new THREE.Group();
  const T = mats.white;
  // the glass: a room behind it when lit, a dark pane otherwise
  const plane = o.lit
    ? room(new THREE.PlaneGeometry(w, h), w, h, o.seed, o.level ?? roomLevel(o.seed))
    : new THREE.PlaneGeometry(w, h);
  put(g, plane, o.lit ? mats.glassLit[o.lit - 1] : mats.glassUnlit, 0, 0, -.008, false);
  // casing: jambs, head, drip cap
  for (const s of [1, -1]) put(g, bevelBox(.085, h + .06, .115), T, s * (w / 2 + .0375), 0, .022);
  put(g, bevelBox(w + .2, .12, .125), T, 0, h / 2 + .055, .027);
  put(g, bevelBox(w + .28, .035, .17), T, 0, h / 2 + .13, .045);
  // sill, apron, and snow settled on the sill
  const sill = put(g, bevelBox(w + .3, .065, .19), T, 0, -h / 2 - .045, .055);
  sill.rotation.x = .1;
  put(g, bevelBox(w + .14, .09, .05), T, 0, -h / 2 - .115, 0);
  put(g, snowSlab(w + .24, .07 + .05 * hash(o.seed + 3), .13), mats.snow, 0, -h / 2 + .012, .075, false);
  // two sashes: plain frames, plain bars between the panes
  const [across, down] = o.sash;
  const half = h / 2, rail = .042;
  for (const upper of [true, false]) {
    const sash = new THREE.Group();
    sash.position.set(0, (upper ? 1 : -1) * half / 2, upper ? .026 : .006);
    g.add(sash);
    put(sash, new THREE.BoxGeometry(w, rail, .03), T, 0, half / 2 - rail / 2, 0, false);
    put(sash, new THREE.BoxGeometry(w, upper ? rail : .06, .03), T, 0, -half / 2 + rail / 2, 0, false);
    for (const s of [1, -1]) {
      put(sash, new THREE.BoxGeometry(rail, half, .03), T, s * (w / 2 - rail / 2), 0, 0, false);
    }
    for (let i = 1; i < across; i++) {
      put(sash, new THREE.BoxGeometry(.02, half, .022), T, (i / across - .5) * (w - rail), 0, 0, false);
    }
    for (let i = 1; i < down; i++) {
      put(sash, new THREE.BoxGeometry(w, .02, .022), T, 0, (i / down - .5) * (half - rail), 0, false);
    }
  }
  // shutters, one in five with a slipped hinge
  if (o.shutters) {
    const H = h + .08;
    for (const s of [-1, 1]) {
      const sh = new THREE.Group();
      for (const t of [1, -1]) put(sh, bevelBox(.05, H, .04), mats.shutter, t * .145, 0, 0);
      for (const y of [-H / 2 + .05, 0, H / 2 - .05]) {
        put(sh, bevelBox(.25, .09, .036), mats.shutter, 0, y, 0);
      }
      const n = Math.round(H / .075);
      for (let i = 0; i < n; i++) {
        const slat = put(sh, new THREE.BoxGeometry(.25, .06, .008), mats.shutter,
          0, (i + .5) / n * H - H / 2, 0, false);
        slat.rotation.x = .6;
      }
      sh.position.set(s * (w / 2 + .27), 0, .012);
      sh.rotation.z = (hash(o.seed + s) - .5) * .012 + (hash(o.seed * 3 + s) > .8 ? .028 * s : 0);
      g.add(sh);
    }
  }
  return g;
}

// hang a built window on a wall plane: face N|S|E|W, a runs along the wall,
// y is the window's centre height; x0..x1 and z0..z1 are the house's walls
export function hangWindow(g, win, face, a, y, x0, x1, z0, z1, eps = .035) {
  if (face === 'N') { win.position.set(a, y, z0 - eps); win.rotation.y = Math.PI; }
  else if (face === 'S') { win.position.set(a, y, z1 + eps); }
  else if (face === 'E') { win.position.set(x1 + eps, y, a); win.rotation.y = Math.PI / 2; }
  else { win.position.set(x0 - eps, y, a); win.rotation.y = -Math.PI / 2; }
  g.add(win);
}
