// doors.js — panelled front doors with their casings, and the lantern beside
// them. Shared by every house; merged by the caller.
import * as THREE from 'three';
import { bevelBox, bar, put } from './bevel.js';
import { room } from './rooms.js';

// a front door in the north wall: centre cx, sill y, wall plane z, facing -z
export function door(g, mats, cx, y, z, w, h, o) {
  const T = mats.white, D = mats.door;
  const at = (geo, mat, x, yy, out, sh = true) => put(g, geo, mat, cx + x, y + yy, z - out, sh);
  at(bevelBox(w, h, 0.05, 0.008), D, 0, h / 2, 0.02);
  // stiles and rails stand 1.5 cm in front of the slab, the panels between
  const sw = 0.12, rows = { six: [0.62, 0.62, 0.24], four: [0.8, 0.78], glazed: [0.72, 0.9], light: [0.86, 0.62] }[o.door];
  const free = h - sw * (rows.length + 1), sum = rows.reduce((a, b) => a + b);
  for (const s of [-1, 1]) at(bevelBox(sw, h, 0.03, 0.006), D, s * (w - sw) / 2, h / 2, 0.055);
  let yy = 0;
  rows.forEach((r, i) => {
    const ph = r / sum * free, last = i === rows.length - 1, lite = last && (o.door === 'glazed' || o.door === 'light');
    at(bevelBox(w, sw, 0.03, 0.006), D, 0, yy + sw / 2, 0.055);
    yy += sw;
    if (lite) {
      const lw = w - 2 * sw, pane = room(new THREE.PlaneGeometry(lw, ph), lw, ph, cx + 2.2, 0.75);
      at(pane, mats.glassLit[0], 0, yy + ph / 2, 0.052, false).rotation.y = Math.PI;
      for (const x of o.door === 'glazed' ? [-lw / 6, lw / 6] : [0]) at(new THREE.BoxGeometry(0.02, ph, 0.02), D, x, yy + ph / 2, 0.06, false);
      for (const k of o.door === 'glazed' ? [1 / 3, 2 / 3] : [0.5]) at(new THREE.BoxGeometry(lw, 0.02, 0.02), D, 0, yy + ph * k, 0.06, false);
    } else {
      at(bevelBox(0.09, ph, 0.03, 0.006), D, 0, yy + ph / 2, 0.055);
      const pw = (w - 2 * sw - 0.09) / 2;
      for (const s of [-1, 1]) at(bevelBox(pw - 0.05, ph - 0.05, 0.026, 0.012), D, s * (pw + 0.09) / 2, yy + ph / 2, 0.05, false);
    }
    yy += ph;
  });
  at(bevelBox(w, sw, 0.03, 0.006), D, 0, h - sw / 2, 0.055);
  at(bevelBox(w - 0.1, 0.16, 0.008, 0.002), mats.knob, 0, 0.1, 0.073, false);       // kick plate
  at(bevelBox(0.05, 0.2, 0.01, 0.003), mats.knob, w / 2 - 0.07, 0.98, 0.074, false); // lock plate
  at(new THREE.SphereGeometry(0.035, 10, 8), mats.knob, w / 2 - 0.07, 0.96, 0.115, false);
  // casing: pilasters with plinth and cap, a frieze, a cornice or a pediment
  const top = o.top ?? h;
  for (const s of [-1, 1]) {
    at(bevelBox(0.14, top + 0.06, 0.1, 0.012), T, s * (w / 2 + 0.075), top / 2, 0.045);
    at(bevelBox(0.18, 0.2, 0.13, 0.012), T, s * (w / 2 + 0.075), 0.1, 0.05);
    at(bevelBox(0.18, 0.05, 0.13, 0.015), T, s * (w / 2 + 0.075), top, 0.05);
  }
  const W = w + 0.34;
  at(bevelBox(W, 0.13, 0.12, 0.012), T, 0, top + 0.09, 0.05);
  at(bevelBox(W + 0.12, 0.04, 0.2, 0.015), T, 0, top + 0.172, 0.08);
  if (o.head === 'pediment') {
    const s = new THREE.Shape();
    s.moveTo(-W / 2, 0); s.lineTo(W / 2, 0); s.lineTo(0, 0.2); s.closePath();
    const tri = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false });
    at(tri, T, 0, top + 0.19, 0.1);
    for (const e of [-1, 1]) {
      const r = bevelBox(Math.hypot(W / 2, 0.2) + 0.08, 0.04, 0.17, 0.012);
      r.rotateZ(-e * Math.atan2(0.2, W / 2));
      at(r, T, e * W / 4, top + 0.31, 0.08);
    }
  }
  at(bevelBox(w + 0.1, 0.04, 0.2, 0.012), mats.step, 0, 0.02, 0.1);
}

// a small lantern round the glowing box at (x, y, z), hung on the north wall
export function lantern(g, mats, x, y, z) {
  put(g, new THREE.BoxGeometry(0.075, 0.13, 0.075), mats.lamp, x, y, z - 0.12, false);
  const I = mats.dark;
  for (const a of [-1, 1]) for (const b of [-1, 1]) put(g, new THREE.BoxGeometry(0.012, 0.18, 0.012), I, x + a * 0.05, y, z - 0.12 + b * 0.05, false);
  put(g, bevelBox(0.13, 0.02, 0.13, 0.006), I, x, y - 0.09, z - 0.12);
  const cap = new THREE.CylinderGeometry(0.02, 0.1, 0.08, 4); cap.rotateY(Math.PI / 4);
  put(g, cap, I, x, y + 0.13, z - 0.12);
  put(g, bar([x, y + 0.17, z], [x, y + 0.17, z - 0.12], 0.012, 6), I);
  put(g, bevelBox(0.08, 0.16, 0.02, 0.006), I, x, y + 0.12, z - 0.005);
}
