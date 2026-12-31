// quayLights.js — the sea-wall garland (round 32).
//
// The old string lay flat on the wall cap at y 1.62: a glowing pipe with no
// posts, and only a few of its 56 m of bulbs lit at a time. Now 15 slim dark
// posts stand on the wall (x 28 … −28, step 4, z −16.5, y 1.45 to 3.7) and
// 14 swags of festoon bulbs hang between them at y 3.7 — spacing 0.4 m, sag
// 0.6 m — with a thin dark wire along the same curve. scoreShow walks one
// post per beat along this garland; the bulbs themselves live in lights.js
// via quayLightLayout() below.
import * as THREE from 'three';

export const QUAY_X0 = 28;   // first post, east end
export const QUAY_DX = 4;    // posts step west by 4 m
export const QUAY_N = 15;    // posts: 28, 24, ..., -28
export const QUAY_Z = -16.5;
export const QUAY_Y0 = 1.45; // post foot (wall cap)
export const QUAY_Y1 = 3.7;  // post head / swag anchor
export const QUAY_SAG = 0.6; // swag droop, deepest mid-span

// two taller posts carry one tight swag over the wharf landing, clear of heads
const headOf = (x) => (x === -16 || x === -20 ? 4.5 : QUAY_Y1);
const sagOf = (x0) => (x0 === -16 ? 0.15 : QUAY_SAG);

// The 14 swags as light-layout segments: lights.js feeds each through
// lineBulbs with the explicit sag (its default is the 5%-of-span clamp).
export function quayLightLayout() {
  const out = [];
  for (let i = 0; i < QUAY_N - 1; i++) {
    const x0 = QUAY_X0 - QUAY_DX * i;
    out.push({
      zone: 'seawall',
      a: [x0, headOf(x0), QUAY_Z],
      b: [x0 - QUAY_DX, headOf(x0 - QUAY_DX), QUAY_Z],
      spacing: 0.4,
      sag: sagOf(x0),
    });
  }
  return out;
}

export function buildQuayLights(scene) {
  // One InstancedMesh: 15 tapered posts (radius 0.05 top / 0.07 bottom).
  const h = QUAY_Y1 - QUAY_Y0;
  const geo = new THREE.CylinderGeometry(0.05, 0.07, h, 8);
  // round 38: weathered wood, not near-black
  const mat = new THREE.MeshStandardMaterial({ color: 0x4a3a2b, roughness: 0.9 });
  const posts = new THREE.InstancedMesh(geo, mat, QUAY_N);
  const m = new THREE.Matrix4();
  for (let i = 0; i < QUAY_N; i++) {
    const x = QUAY_X0 - QUAY_DX * i, tall = headOf(x) - QUAY_Y0;
    m.makeScale(1, tall / h, 1).setPosition(x, QUAY_Y0 + tall / 2, QUAY_Z);
    posts.setMatrixAt(i, m);
  }
  posts.instanceMatrix.needsUpdate = true;
  posts.castShadow = posts.receiveShadow = true;
  posts.name = 'quayPosts';
  scene.add(posts);

  // The wire: a thin dark line along each swag's own curve — y 3.7 dropping
  // by sag*4*s*(1-s), the same parabola the bulbs hang on.
  const pts = [];
  const SEG = 16;
  for (const sw of quayLightLayout()) {
    const [x0, y, z] = sw.a;
    const dx = sw.b[0] - x0, dy = sw.b[1] - y;
    let prev = null;
    for (let i = 0; i <= SEG; i++) {
      const s = i / SEG;
      const p = new THREE.Vector3(x0 + dx * s, y + dy * s - sw.sag * 4 * s * (1 - s), z);
      if (prev) pts.push(prev.x, prev.y, prev.z, p.x, p.y, p.z);
      prev = p;
    }
  }
  const wireGeo = new THREE.BufferGeometry();
  wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const wire = new THREE.LineSegments(wireGeo,
    new THREE.LineBasicMaterial({ color: 0x11151f }));
  wire.name = 'quayWire';
  scene.add(wire);

  return { posts, wire };
}