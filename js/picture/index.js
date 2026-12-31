// picture/index.js — everything between the drawn scene and the screen, in
// order: corner shading and contact shadows, glow, lens, film finish, edge
// smoothing. Each can be switched by itself: PRESETS per quality level, the
// address (?ao=0&lens=1) or __show.picture.set('ao', 0) in the console.
import * as THREE from 'three';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { createAO } from '../light/ao.js';
import { createLens } from '../lens.js';
import { createFinish } from './finish.js';

// 0 off, 1 full; ao and contact need the depth picture, lens too
export const PRESETS = {
  low:    { ao: 0, contact: 0, bloom: 1, lens: 0,   grade: 0, smooth: 1 },
  medium: { ao: 1, contact: 0, bloom: 1, lens: 0,   grade: 1, smooth: 1 },
  high:   { ao: 1, contact: 1, bloom: 1, lens: 0.4, grade: 1, smooth: 1 },
  ultra:  { ao: 1, contact: 1, bloom: 1, lens: 0.4, grade: 1, smooth: 1 },
};
const GLOW = 0.5;

export function createPicture(composer, scene, camera, ahead) {
  const ao = createAO(composer, camera);
  const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth / 2, window.innerHeight / 2), GLOW, 0.5, 1.0);
  bloom.highPassUniforms.smoothWidth.value = 0.8; // only lamps, bulbs, flames and the moon, eased in
  const lens = createLens(composer, camera);
  const finish = createFinish();
  const smooth = new ShaderPass(FXAAShader); // on top of the 4 samples per pixel, for the bright edges
  smooth.setSize = (w, h) => smooth.uniforms.resolution.value.set(1 / w, 1 / h);
  const drawn = new RenderPass(scene, camera);
  for (const p of [ahead.pass, drawn, ao.pass, bloom, lens.pass, finish.pass, smooth]) composer.addPass(p);

  const own = {}; // what the address or the console asked for, over the preset
  const ask = new URLSearchParams(window.location.search);
  for (const k of Object.keys(PRESETS.high)) {
    if (ask.has(k) && Number.isFinite(Number(ask.get(k)))) own[k] = Number(ask.get(k));
  }
  let preset = PRESETS.high, now = {}, miniature = false, view = null;
  function apply() {
    now = { ...preset, ...view, ...own };
    const lensOn = miniature ? 1 : now.lens;
    ao.set(now.ao, now.contact, lensOn > 0);
    bloom.enabled = now.bloom > 0; bloom.strength = GLOW * now.bloom;
    lens.set(lensOn);
    finish.uniforms.uGrade.value = now.grade;
    smooth.enabled = now.smooth > 0;
  }
  return {
    ao, bloom, lens, finish, smooth,
    get now() { return { ...now }; },
    setQuality(name, level) {
      preset = PRESETS[name]; apply();
      for (const rt of [composer.renderTarget1, composer.renderTarget2]) {
        if (rt.samples !== level.samples) { rt.samples = level.samples; rt.dispose(); }
      }
    },
    setView(over) { view = over; apply(); }, // what the way of visiting changes: { lens: 0 } on foot
    set(key, value) { own[key] = Number(value); apply(); },
    // another scene in place of the village (a room, wonders/visit.js); null: the village
    show(room) { drawn.scene = room ?? scene; ahead.pass.enabled = !room; },
    toggleLens() { miniature = !miniature; apply(); }, // key B: the strong miniature look
    update(t) { finish.uniforms.uTime.value = t; },
  };
}
