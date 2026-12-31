// adventure/ornamentShapes.js — the twelve ornaments of the trap tree, each a
// little painted glass figure of about 26 cm with a gold cap and a ring. A
// shape gets `put`, which adds a part (geometry, colour, place, turn).
import * as THREE from 'three';
import { createKit } from '../harbor/kit.js';

const H = Math.PI / 2, GOLD = 0xd9a83c, WHITE = 0xf2ede0, RED = 0xc32a1e, DARK = 0x23262b;
const ball = (x, y = x, z = x) => new THREE.SphereGeometry(1, 14, 10).scale(x, y, z);
const rod = (r0, r1, h, n = 12) => new THREE.CylinderGeometry(r0, r1, h, n);
const ring = (r, tube, arc = 2 * Math.PI) => new THREE.TorusGeometry(r, tube, 7, 18, arc);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
// a flat figure cut out of a thick sheet with soft edges
const cut = (points, depth) => new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }).translate(0, 0, -depth / 2);
const lathe = (profile, n = 16) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), n);

export const SHAPES = {
  lobster(put) {
    put(ball(0.042, 0.062, 0.034), RED, 0, 0.035, 0);
    for (let i = 0; i < 4; i++) put(ball(0.034 - 0.004 * i, 0.019, 0.026), i % 2 ? 0xa92318 : RED, 0, -0.03 - 0.024 * i, 0);
    for (const a of [-0.6, 0, 0.6]) put(ball(0.014, 0.03, 0.007), RED, 0.03 * Math.sin(a), -0.13, 0, 0, 0, a);
    for (const s of [-1, 1]) {
      put(rod(0.009, 0.009, 0.075, 7), RED, s * 0.056, 0.068, 0, 0, 0, -s * 0.9);
      put(ball(0.026, 0.044, 0.016), RED, s * 0.088, 0.12, 0, 0, 0, s * 0.25);
      put(ball(0.011, 0.028, 0.012), 0xd8503c, s * 0.064, 0.126, 0, 0, 0, s * 0.1);
      put(ball(0.007), DARK, s * 0.014, 0.098, 0.018);
      for (let i = 0; i < 3; i++) put(rod(0.004, 0.003, 0.055, 5), RED, s * 0.055, 0.03 - 0.022 * i, 0, 0, 0, s * (1.2 + 0.25 * i));
    }
    return 0.1;
  },
  buoy(put) {
    put(lathe([[0, -0.13], [0.05, -0.12], [0.062, -0.09], [0.062, -0.03]]), 0x2a7a8a, 0, 0, 0);
    put(lathe([[0.062, -0.03], [0.062, 0.02]]), WHITE, 0, 0, 0);
    put(lathe([[0.062, 0.02], [0.058, 0.06], [0.03, 0.1], [0, 0.105]]), 0xe0782a, 0, 0, 0);
    return 0.1;
  },
  lighthouse(put) {
    put(ball(0.075, 0.035, 0.07), 0x6c737c, 0, -0.115, 0);
    for (let i = 0; i < 4; i++) put(rod(0.036 - 0.004 * i, 0.04 - 0.004 * i, 0.046, 16), i % 2 ? RED : WHITE, 0, -0.075 + 0.046 * i, 0);
    put(rod(0.036, 0.036, 0.008, 16), DARK, 0, 0.09, 0); put(rod(0.02, 0.02, 0.03, 12), 0xffdc7a, 0, 0.108, 0); put(new THREE.ConeGeometry(0.03, 0.026, 14), DARK, 0, 0.134, 0);
    return 0.145;
  },
  bell(put) {
    put(lathe([[0.088, -0.1], [0.085, -0.085], [0.062, -0.05], [0.052, 0.02], [0.04, 0.06], [0, 0.075]], 22), GOLD, 0, 0, 0);
    put(ring(0.086, 0.007), 0xf0cc70, 0, -0.095, 0, H); put(ring(0.055, 0.004), 0xf0cc70, 0, 0.01, 0, H);
    put(ball(0.02), 0x9a7426, 0, -0.108, 0);
    for (const s of [-1, 1]) put(ball(0.034, 0.018, 0.014), RED, s * 0.03, 0.084, 0.012, 0, 0, s * 0.45);
    return 0.08;
  },
  star(put) {
    put(cut(Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 0.052 : 0.118, a = i * Math.PI / 5; return [-r * Math.sin(a), r * Math.cos(a)]; }), 0.018), 0xa8c8ea, 0, 0, 0);
    put(ball(0.03, 0.03, 0.024), WHITE, 0, 0, 0);
    return 0.118;
  },
  snowman(put) {
    put(ball(0.068), WHITE, 0, -0.07, 0); put(ball(0.05), WHITE, 0, 0.022, 0); put(ball(0.036), WHITE, 0, 0.092, 0);
    put(ring(0.038, 0.011), RED, 0, 0.062, 0, H); put(box(0.02, 0.06, 0.012), RED, 0.026, 0.03, 0.046, 0.1);
    put(new THREE.ConeGeometry(0.007, 0.036, 7), 0xe07a20, 0, 0.092, 0.05, H);
    for (const s of [-1, 1]) put(ball(0.006), DARK, s * 0.014, 0.106, 0.032);
    for (const y of [0.03, 0.005, -0.055]) put(ball(0.007), DARK, 0, y, y < 0 ? 0.068 : 0.05);
    put(rod(0.045, 0.045, 0.007, 14), DARK, 0, 0.122, 0); put(rod(0.027, 0.029, 0.042, 14), DARK, 0, 0.145, 0);
    return 0.165;
  },
  mitten(put) {
    put(ball(0.056, 0.072, 0.03), 0x2e6b46, 0, -0.03, 0); put(ball(0.022, 0.044, 0.022), 0x2e6b46, 0.062, -0.012, 0, 0, 0, -0.65);
    put(rod(0.045, 0.05, 0.042, 16).scale(1, 1, 0.62), WHITE, 0, 0.055, 0);
    for (let i = -2; i <= 2; i++) put(ball(0.008, 0.008, 0.005), WHITE, 0.018 * i, -0.028 + (i % 2 ? 0.012 : 0), 0.028);
    return 0.075;
  },
  anchor(put) {
    put(rod(0.011, 0.013, 0.19), 0xdf9440, 0, 0, 0); put(rod(0.009, 0.009, 0.1), 0xdf9440, 0, 0.062, 0, 0, 0, H);
    put(ring(0.078, 0.012, Math.PI), 0xdf9440, 0, -0.022, 0, 0, 0, Math.PI);
    for (const s of [-1, 1]) { put(new THREE.ConeGeometry(0.022, 0.044, 8), 0xdf9440, s * 0.082, -0.012, 0, 0, 0, s * 0.35); put(ball(0.013), 0x3a7fb0, s * 0.05, 0.062, 0); }
    for (let i = 0; i < 5; i++) put(ring(0.019, 0.005), 0xd8c69a, 0, 0.032 - 0.024 * i, 0, H + 0.35);
    return 0.1;
  },
  pinecone(put) {
    for (let i = 0; i < 9; i++) for (let k = 0, r = 0.058 * Math.sin(0.35 + 2.5 * i / 9); k < 8; k++) {
      const a = 2 * Math.PI * (k + (i % 2) / 2) / 8;
      put(ball(0.021, 0.008, 0.016), k % 3 ? 0x7a4b28 : 0x9a6a3a, r * Math.cos(a), -0.1 + 0.021 * i, r * Math.sin(a), 0, -a, -0.5);
    }
    put(ball(0.03, 0.085, 0.03), 0x5a3519, 0, -0.02, 0);
    for (const s of [-1, 1]) put(ball(0.045, 0.012, 0.02), 0x2f6a3c, s * 0.036, 0.086, 0, 0, 0, s * -0.4);
    return 0.09;
  },
  house(put) {
    put(cut([[-0.07, -0.1], [0.07, -0.1], [0.07, 0.01], [0, 0.085], [-0.07, 0.01]], 0.075), 0xa8632c, 0, 0, 0);
    for (const s of [-1, 1]) put(box(0.12, 0.013, 0.115), WHITE, s * 0.044, 0.05, 0, 0, 0, -s * 0.82);
    put(box(0.034, 0.06, 0.012), 0x6b3517, 0, -0.07, 0.05);
    for (const s of [-1, 1]) { put(box(0.028, 0.028, 0.01), 0xffd978, s * 0.043, -0.03, 0.049); put(ball(0.009), s < 0 ? RED : 0x2f7a46, s * 0.034, 0.018, 0.05); }
    put(ball(0.01), RED, 0, 0.045, 0.05); put(box(0.024, 0.05, 0.024), 0x8a4a20, 0.042, 0.09, 0);
    return 0.098;
  },
  cardinal(put) {
    put(ball(0.05, 0.062, 0.046), RED, 0, 0, 0, 0.35); put(ball(0.034), RED, 0, 0.066, 0.02);
    put(new THREE.ConeGeometry(0.018, 0.055, 8), RED, 0, 0.108, 0.002, -0.4);
    put(ball(0.022, 0.018, 0.014), DARK, 0, 0.062, 0.043); put(new THREE.ConeGeometry(0.011, 0.028, 7), 0xe88a28, 0, 0.066, 0.064, H);
    for (const s of [-1, 1]) { put(ball(0.018, 0.052, 0.034), 0x9c2018, s * 0.042, -0.006, -0.008, 0.45); put(ball(0.005), WHITE, s * 0.019, 0.076, 0.044); }
    put(box(0.034, 0.1, 0.01), 0x9c2018, 0, -0.085, -0.045, 0.45);
    return 0.1;
  },
  schooner(put) {
    put(cut([[-0.115, -0.045], [0.12, -0.03], [0.085, -0.095], [-0.085, -0.1]], 0.04), 0x24384f, 0, 0, 0); put(box(0.2, 0.008, 0.052), WHITE, 0, -0.042, 0);
    for (const [x, h] of [[0.03, 0.19], [-0.045, 0.17]]) put(rod(0.004, 0.005, h, 7), 0x7a5530, x, -0.045 + h / 2, 0);
    put(cut([[0.024, -0.025], [-0.034, -0.025], [-0.018, 0.09], [0.024, 0.12]], 0.004), WHITE, 0, 0, 0);
    put(cut([[-0.051, -0.025], [-0.112, -0.025], [-0.092, 0.075], [-0.051, 0.1]], 0.004), WHITE, 0, 0, 0);
    put(cut([[0.112, -0.028], [0.04, -0.02], [0.036, 0.115]], 0.004), 0xe4d8bc, 0, 0, 0);
    return 0.142;
  },
};

// glass: shines a little of itself, so that it is not lost in the dark
export function glass() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, emissive: 0xffffff, emissiveIntensity: 0.3, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = emissive * vColor.rgb;'); };
  m.customProgramCacheKey = () => 'ornament';
  return m;
}
export function ornament(id) {
  const kit = createKit(), group = new THREE.Group(), material = glass();
  const put = (geo, hex, ...at) => kit.add('glass', geo, hex, ...at);
  const top = SHAPES[id](put);
  put(rod(0.012, 0.015, 0.016, 10), GOLD, 0, top + 0.006, 0); put(ring(0.013, 0.0028), GOLD, 0, top + 0.026, 0);
  kit.build(group, { glass: material }, `ornament-${id}`);
  group.name = `ornament-${id}`;
  return { group, material };
}
