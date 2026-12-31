// wonders/stage.js — an empty room to build in: a scene of its own, so nothing
// in it costs the village anything, a kit for the many small parts, a few
// lamps, and the room's own light thrown back by everything that gleams.
import * as THREE from 'three';
import { createKit } from '../harbor/kit.js';
import { sparks } from './sparks.js';
import { createFir } from './fir.js';

export function createStage(name, { sky = 0x05070f, near = 0, far = 0 } = {}) {
  const scene = new THREE.Scene(), kit = createKit(), live = [];
  scene.name = `room:${name}`;
  scene.background = new THREE.Color(sky);
  if (far) scene.fog = new THREE.Fog(sky, near, far);
  const own = {
    scene, kit, add: kit.add, live,
    lamp(hex, strength, x, y, z, reach = 0) {
      const l = new THREE.PointLight(hex, strength, reach, 2); l.position.set(x, y, z); scene.add(l); return l;
    },
    // the one lamp that throws shadows; they are drawn once, when one comes in
    beam(hex, strength, [x, y, z], [tx, ty, tz], angle = 0.7, soft = 0.6) {
      const l = new THREE.SpotLight(hex, strength, 0, angle, soft, 2);
      l.position.set(x, y, z); l.target.position.set(tx, ty, tz);
      l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.camera.near = 0.5; l.shadow.camera.far = 70; l.shadow.bias = -0.0004; l.shadow.normalBias = 0.03; l.shadow.radius = 4;
      scene.add(l, l.target); return l;
    },
    sky(top, low, strength) { const l = new THREE.HemisphereLight(top, low, strength); scene.add(l); return l; },
    sparks(list, how) { const s = sparks(list, how); scene.add(s); live.push((now) => s.update(now.t)); return s; },
    put(geo, mat, x = 0, y = 0, z = 0, parent = scene) {
      const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = !mat.transparent && !mat.isMeshBasicMaterial; parent.add(m); return m;
    },
    // one shape many times: places [x, y, z, size, turn, colour]
    many(geo, mat, places) {
      const m = new THREE.InstancedMesh(geo, mat, places.length), o = new THREE.Object3D(), c = new THREE.Color();
      places.forEach(([x, y, z, s = 1, ry = 0, hex], i) => {
        o.position.set(x, y, z); o.rotation.set(0, ry, 0); o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
        if (hex !== undefined) m.setColorAt(i, c.set(hex));
      });
      m.castShadow = m.receiveShadow = !mat.isMeshBasicMaterial; m.frustumCulled = false; scene.add(m); return m;
    },
    build(mats) { kit.build(scene, mats, name); own.fir.build(scene); },
    // the room as seen from `at`, for gold, glass, ice and wet stone
    mirror(renderer, at, strength = 1) {
      const maker = new THREE.PMREMGenerator(renderer), fog = scene.fog;
      scene.position.set(-at[0], -at[1], -at[2]); scene.fog = null; scene.updateMatrixWorld(true);
      const target = maker.fromScene(scene, 0.02, 0.1, 90);
      scene.position.set(0, 0, 0); scene.fog = fog; scene.updateMatrixWorld(true); maker.dispose();
      scene.environment = target.texture; own.reflected = target;
      scene.traverse((o) => { if (o.material?.isMeshStandardMaterial) o.material.envMapIntensity *= strength; });
    },
    dispose() {
      own.reflected?.dispose();
      scene.traverse((o) => { o.geometry?.dispose(); for (const m of [].concat(o.material ?? [])) { m.map?.dispose(); m.dispose(); } o.shadow?.map?.dispose(); if (o.isInstancedMesh) o.dispose(); });
    },
  };
  own.fir = createFir();
  return own;
}
