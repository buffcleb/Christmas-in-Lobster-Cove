// lighthouse/materials.js — the lighthouse's material families. One material
// per merge bucket keeps the whole point at ~10 draw calls; vertex-coloured
// families (rock, accent) carry their colour baked into the geometry at
// creation (see defs.bake), never afterwards.
import * as THREE from 'three';
import { glass } from '../heroHouse.js';
import { masonry } from '../exterior.js';

export function makeLHMaterials() {
  // keeper's cottage walls: whitewash over clapboard, age .7
  const cwall = new THREE.MeshStandardMaterial({ color: 0xdfe2de, roughness: 0.9 });
  cwall.name = 'clap';
  cwall.userData.age = 0.7;
  return {
    // painted white: tower, trims, frames, way posts
    white: new THREE.MeshStandardMaterial({ color: 0xeef1ee, roughness: 0.82 }),
    // painted white, cottage only (round 27): the keeper's walls get their
    // own material so the keeper's lamp rig can follow the 'keeper' zone
    // while the tower's rig keeps following the tower zones
    cwhite: new THREE.MeshStandardMaterial({ color: 0xeef1ee, roughness: 0.82 }),
    // round 43: the keeper's clapboard walls and fieldstone chimney
    cwall,
    cstone: masonry('field', 5.2),
    // snow: ledge cap, roof slopes, way roof, chimney cap
    snow: new THREE.MeshStandardMaterial({ color: 0xe9eef8, roughness: 0.62 }),
    // ledge granite + tower plinth (vertex colours); round 35: smooth
    // shading — the boulder chunks carry their own rounded normals now
    rock: new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 1.0,
      emissive: 0x141a24, emissiveIntensity: 0.4, // moonless north faces
    }),
    // doors, wreath, chimney (vertex colours)
    accent: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }),
    // black iron: gallery, railing, mullions, dome, ball, rod
    iron: new THREE.MeshStandardMaterial({ color: 0x21252b, roughness: 0.55, metalness: 0.35 }),
    // cottage windows (lit rooms) — round 38: the painted room of heroHouse
    // glass(1) IS the emissive map, so bloom picks up tree, candle and frost
    // round 42: named 'room' so surfaces.js compiles the real room behind it
    litGlass: Object.assign(new THREE.MeshStandardMaterial({
      color: 0x332211, roughness: 0.4,
      emissive: 0xffffff, emissiveMap: glass(1), emissiveIntensity: 0.95,
    }), { name: 'room' }),
    // tower windows (dark, the keeper is away)
    darkGlass: new THREE.MeshStandardMaterial({ color: 0x141d29, roughness: 0.25, metalness: 0.2 }),
    lanternGlass: new THREE.MeshStandardMaterial({
      color: 0x9fb4cc, transparent: true, opacity: 0.28, roughness: 0.15,
      side: THREE.DoubleSide,
    }),
    // the fresnel lens — emissive, brightened gently as the beam sweeps past
    lens: new THREE.MeshStandardMaterial({
      color: 0x403208, emissive: 0xffe2a0, emissiveIntensity: 1.25, roughness: 0.3,
    }),
  };
}
