// wonders/churchGlass.js — the coloured windows, drawn piece by piece: a
// medallion with a picture, a border, lead between the panes. Lit from behind
// by the moon, they throw their colours on the floor.
import * as THREE from 'three';

const RUBY = ['#a3122a', '#c21f34', '#7d0f22'], BLUE = ['#1746a8', '#2360cf', '#103079', '#2b7ad6'], GOLD = ['#e9a920', '#f3c64a', '#c9851a'], GREEN = ['#14804a', '#2aa05c', '#0d5a36'], PALE = ['#f4e8c4', '#e6d7ad'];
const TAU = 2 * Math.PI, pages = new Map();

function draw(kind) {
  const round = kind === 20, w = round ? 1024 : 384, h = round ? 1024 : 1312, c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); let seed = 7 + kind * 31;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, one = (l) => l[Math.floor(rnd() * l.length)];
  const pane = (pts, colour) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = colour; g.fill(); g.strokeStyle = '#05060a'; g.lineWidth = round ? 6 : 5; g.stroke(); };
  const disc = (x, y, r, colour) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = colour; g.fill(); g.strokeStyle = '#05060a'; g.lineWidth = 5; g.stroke(); };
  const ring = (x, y, r0, r1, n, colours, turn = 0) => { for (let i = 0; i < n; i++) { const a = turn + i / n * TAU, b = turn + (i + 1) / n * TAU, m = (a + b) / 2, p = (r, t) => [x + r * Math.cos(t), y + r * Math.sin(t)]; pane([p(r0, a), p(r1, a), p(r1, m), p(r1, b), p(r0, b), p(r0, m)], one(Array.isArray(colours[0]) ? colours[i % colours.length] : colours)); } };
  g.fillStyle = '#05060a'; g.fillRect(0, 0, w, h);
  if (round) { // the rose: twelve petals round the star of Bethlehem
    const m = w / 2; ring(m, m, 420, 500, 48, [BLUE, RUBY, GOLD]); ring(m, m, 330, 415, 24, [BLUE, BLUE, GREEN], 0.1);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; disc(m + 330 * Math.cos(a), m + 330 * Math.sin(a), 62, one(i % 2 ? RUBY : BLUE)); disc(m + 330 * Math.cos(a), m + 330 * Math.sin(a), 28, one(GOLD)); }
    ring(m, m, 130, 262, 24, [RUBY, BLUE]); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, r = i % 3 === 0 ? 235 : 150, p = (q, t) => [m + q * Math.cos(t), m + q * Math.sin(t)]; pane([p(60, a - 0.35), p(r, a), p(60, a + 0.35)], one(GOLD)); } disc(m, m, 64, '#fff3cc');
    return c;
  }
  // small diamonds, a border of two colours, then the picture
  for (let y = -48; y < h + 48; y += 48) for (let x = -24; x < w + 48; x += 48) { const o = (y / 48 & 1) * 24; pane([[x + o, y], [x + o + 24, y + 48], [x + o, y + 96], [x + o - 24, y + 48]], one(kind % 3 === 0 ? BLUE : kind % 3 === 1 ? [...BLUE, ...GREEN] : [...BLUE, RUBY[2]])); }
  for (let y = 0; y < h; y += 41) for (const x of [0, w - 34]) pane([[x, y], [x + 34, y], [x + 34, y + 41], [x, y + 41]], one((y / 41) & 1 ? RUBY : GOLD));
  const m = w / 2, cy = 520; ring(m, cy, 132, 160, 28, [RUBY, GOLD]); disc(m, cy, 132, one([BLUE[2]])); ring(m, 1010, 92, 116, 20, [GOLD, GREEN]); disc(m, 1010, 92, RUBY[2]);
  const star = (x, y, r, n = 8) => { const p = []; for (let i = 0; i < n * 2; i++) { const q = i & 1 ? r * 0.36 : i % 4 === 0 ? r : r * 0.68, a = i / n * Math.PI - Math.PI / 2; p.push([x + q * Math.cos(a), y + q * Math.sin(a)]); } pane(p, GOLD[1]); disc(x, y, r * 0.2, '#fff5d2'); };
  const PICTURE = [
    () => { pane([[m - 14, cy - 112], [m + 14, cy - 112], [m + 14, cy - 44], [m + 66, cy - 44], [m + 66, cy - 16], [m + 14, cy - 16], [m + 14, cy + 112], [m - 14, cy + 112], [m - 14, cy - 16], [m - 66, cy - 16], [m - 66, cy - 44], [m - 14, cy - 44]], GOLD[1]); }, // the cross
    () => star(m, cy, 112),
    () => { pane([[m - 100, cy + 8], [m - 34, cy - 12], [m - 10, cy - 78], [m + 30, cy - 18], [m + 92, cy - 34], [m + 50, cy + 22], [m - 24, cy + 40]], PALE[0]); disc(m - 42, cy - 4, 17, PALE[0]); pane([[m - 60, cy + 4], [m - 96, cy + 60], [m - 62, cy + 50]], GREEN[1]); }, // the dove
    () => { disc(m, cy - 58, 30, PALE[0]); ring(m, cy - 58, 32, 44, 10, GOLD); pane([[m, cy - 28], [m + 44, cy + 104], [m - 44, cy + 104]], PALE[1]); for (const k of [-1, 1]) pane([[m + 8 * k, cy - 24], [m + 100 * k, cy - 74], [m + 88 * k, cy + 20], [m + 36 * k, cy + 72]], GOLD[k > 0 ? 0 : 1]); }, // an angel
    () => { pane([[m - 80, cy + 30], [m + 80, cy + 30], [m + 52, cy + 78], [m - 52, cy + 78]], GOLD[2]); pane([[m - 60, cy + 28], [m - 20, cy - 4], [m + 58, cy + 8], [m + 62, cy + 28]], PALE[0]); disc(m - 34, cy - 4, 20, PALE[1]); star(m, cy - 72, 44); }, // the child in the manger
    () => { pane([[m - 62, cy - 64], [m + 62, cy - 64], [m + 44, cy + 8], [m - 44, cy + 8]], GOLD[1]); pane([[m - 9, cy + 8], [m + 9, cy + 8], [m + 9, cy + 62], [m - 9, cy + 62]], GOLD[0]); pane([[m - 46, cy + 62], [m + 46, cy + 62], [m + 56, cy + 86], [m - 56, cy + 86]], GOLD[2]); disc(m, cy - 88, 22, PALE[0]); }, // bread and cup
  ];
  PICTURE[kind % 6](); star(m, 1010, 62); ring(m, 210, 40, 84, 12, [RUBY, BLUE, GOLD]); disc(m, 210, 40, GOLD[1]);
  return c;
}

// one window on a wall: at x, y (its foot), z, turned by ry; high 0: a round one
export function windowGlass(s, kind, x, y, z, ry, half, high) {
  const page = high ? kind % 6 : 20; let map = s.glass?.get(page);
  if (!map) { map = new THREE.CanvasTexture(draw(page)); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; (s.glass ??= new Map()).set(page, map); }
  const shape = new THREE.Shape(), top = half * 1.35, all = high + top;
  if (high) { shape.moveTo(-half, 0); shape.lineTo(half, 0); shape.lineTo(half, high - top + 0.6); shape.quadraticCurveTo(half * 0.86, high - 0.1, 0, high + 0.35); shape.quadraticCurveTo(-half * 0.86, high - 0.1, -half, high - top + 0.6); } else shape.absarc(0, half, half, 0, TAU);
  const geo = new THREE.ShapeGeometry(shape, 32), p = geo.attributes.position, uv = geo.attributes.uv, tall = high ? high + 0.35 : 2 * half;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (2 * half) + 0.5, p.getY(i) / tall);
  const glass = s.put(geo, new THREE.MeshBasicMaterial({ map, color: new THREE.Color(1.5, 1.5, 1.6), toneMapped: false }), x, y, z); glass.rotation.y = ry;
  const outline = shape.getPoints(24).map((q) => new THREE.Vector3(q.x, q.y, 0.04));
  s.kit.within(x, y, z, ry, () => s.add('white', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(outline, true), 90, 0.07, 6, true), 0xe9e3d4));
  if (!high) return;
  // its colours, long and faint across the stones
  const cast = s.put(new THREE.PlaneGeometry(2.6, 2 * half), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false }), x - Math.sign(x) * 1.75, 0.03, z);
  cast.rotation.set(-Math.PI / 2, 0, 0); const cu = cast.geometry.attributes.uv; for (let i = 0; i < 4; i++) { const u = cu.getX(i), v = cu.getY(i); cu.setXY(i, v, x > 0 ? u : 1 - u); }
}
