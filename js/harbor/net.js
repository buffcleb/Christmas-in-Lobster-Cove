// harbor/net.js — knotted fishing net: a small drawn picture, repeated.
import * as THREE from 'three';

let tex = null;
function picture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.strokeStyle = '#fff'; g.lineWidth = 5;
  for (let i = -4; i <= 8; i++) for (const s of [1, -1]) { // diamonds
    g.beginPath(); g.moveTo(i * 32, s > 0 ? 0 : 128); g.lineTo(i * 32 + 128, s > 0 ? 128 : 0); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 3); t.anisotropy = 4;
  return t;
}
// open: a hanging net you can see through; else a heap, its folds dark between the twine
export function netMaterial(open = false) {
  tex ??= picture();
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  if (open) { m.alphaMap = tex; m.alphaTest = 0.35; m.side = THREE.DoubleSide; }
  else { m.bumpMap = tex; m.bumpScale = 3; }
  return m;
}
