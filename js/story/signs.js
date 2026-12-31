// story/signs.js — every painted word in town on one picture: house numbers,
// street names, the shops' hanging signs, the church notice. One mesh.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const CELLS = {}; // name -> [x, y, w, h] on a 1024 x 512 canvas
const quads = [];

function paint() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  const cell = (name, x, y, w, h, bg, fg, lines, edge = 5) => {
    CELLS[name] = [x, y, w, h];
    g.fillStyle = bg; g.fillRect(x, y, w, h);
    if (edge) { g.strokeStyle = fg; g.lineWidth = edge * 0.6; g.strokeRect(x + edge * 1.6, y + edge * 1.6, w - edge * 3.2, h - edge * 3.2); }
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const [text, at, size, style = 'bold'] of lines) { g.font = `${style} ${size}px Georgia, serif`; g.fillText(text, x + w / 2, y + h * at, w - edge * 5); }
    for (let i = 0; i < w * h / 90; i++) { // paint worn thin by salt and wind
      const r = Math.sin(i * 12.9898 + x) * 43758.5453, a = r - Math.floor(r), b = (a * 977) % 1;
      g.fillStyle = `rgba(${b < 0.5 ? '20,18,14' : '190,184,170'},0.07)`; g.fillRect(x + a * w, y + b * h, 2 + 9 * ((a * 31) % 1), 1.5);
    }
  };
  ['3', '4', '8', '10', '12', '17', '21', '25'].forEach((n, i) => cell(`no${n}`, i * 128, 0, 124, 92, i % 3 ? '#e9e2cf' : '#22302c', i % 3 ? '#1d2422' : '#e2d3a0', [[n, 0.54, 66]], 4));
  cell('main', 0, 100, 380, 76, '#1f3b2e', '#e8e4d6', [['MAIN STREET', 0.53, 42]]);
  cell('wharf', 390, 100, 380, 76, '#1f3b2e', '#e8e4d6', [['WHARF ROAD', 0.53, 42]]);
  cell('chowder', 0, 184, 190, 300, '#20242a', '#e9e4d4', [['TODAY', 0.12, 34], ['HOT', 0.29, 50, 'italic bold'], ['CHOWDER', 0.45, 34], ['lobster rolls', 0.64, 27, 'italic'], ['cocoa 10¢', 0.78, 27, 'italic']], 6);
  cell('petes', 200, 184, 230, 190, '#274a38', '#f0e8d2', [["PETE'S", 0.32, 54], ['since 1921', 0.72, 32, 'italic']]);
  cell('bait', 440, 184, 230, 190, '#5a2e24', '#f2e6c8', [['BAIT', 0.32, 58], ['& tackle', 0.70, 38, 'italic']]);
  cell('church', 680, 184, 340, 240, '#ece6d6', '#23302b', [['CHRISTMAS EVE', 0.17, 36], ['Carols by', 0.38, 34, 'italic'], ['Candlelight', 0.54, 38, 'italic bold'], ['7 o’clock', 0.73, 30], ['all are welcome', 0.88, 24, 'italic']]);
  cell('post', 780, 100, 240, 76, '#39482f', '#e6dfc6', [['U.S. MAIL', 0.53, 40]], 0);
  cell('parcels', 200, 382, 470, 126, '#274a38', '#f0e8d2', [['CHRISTMAS PARCELS', 0.36, 42], ['a hand to deliver them is welcome', 0.74, 26, 'italic']]);
  cell('challenge', 680, 432, 168, 78, '#e9e2cf', '#1d2422', [['SNOWBALLS', 0.33, 24], ['one minute', 0.72, 25, 'italic']], 3);
  cell('practice', 854, 432, 168, 78, '#e9e2cf', '#1d2422', [['SNOWBALLS', 0.33, 24], ['practice', 0.72, 25, 'italic']], 3);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// a sign of width w centred at x, y, z; ry 0 is read from the harbour side
export function sign(name, x, y, z, w, ry = 0, both = false) { quads.push([name, x, y, z, w, ry]); if (both) quads.push([name, x, y, z, w, ry + Math.PI]); }

export function buildSigns(parent) {
  const map = paint(), geos = quads.map(([name, x, y, z, w, ry]) => {
    const [cx, cy, cw, ch] = CELLS[name], g = new THREE.PlaneGeometry(w, w * ch / cw), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (cx + 1 + uv.getX(i) * (cw - 2)) / 1024, 1 - (cy + 1 + (1 - uv.getY(i)) * (ch - 2)) / 512);
    return g.translate(0, 0, 0.012).rotateY(ry + Math.PI).translate(x, y, z);
  });
  // lit by the lamps nearby: a small steady share of its own paint
  const mesh = new THREE.Mesh(mergeGeometries(geos), new THREE.MeshStandardMaterial({ map, roughness: 0.75, emissive: 0xffd9a8, emissiveMap: map, emissiveIntensity: 0.16 }));
  mesh.name = 'signs'; parent.add(mesh);
  return mesh;
}
