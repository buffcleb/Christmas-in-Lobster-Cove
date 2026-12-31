// Christmas in Lobster Cove — entry point.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { buildEnvironment } from './environment.js';
import { buildHeroHouse, heroLightLayout } from './heroHouse.js';
import { buildTownHouses, townHouseLayouts, buildWestHouses, westHouseLayouts } from './townHouses.js';
import { buildChurch, churchLayouts } from './church.js';
import { buildMainStreet } from './mainStreet.js';
import { buildWestLane } from './westLane.js';
import { buildWaterfront, waterfrontLightLayout } from './waterfront.js';
import { buildQuayLights, quayLightLayout } from './quayLights.js';
import { buildLighthouse } from './lighthouse.js';
import { lighthouseLayouts, lighthouseLamps } from './lighthouse/spiral.js';
import { lanternRingLayouts } from './lighthouse/ringLights.js';
import { keeperLayouts } from './lighthouse/keeperLights.js';
import { boatLightLayouts, updateBoatLights } from './boatLights.js';
import './air/haze.js';
import { createSnowfall } from './snowfall.js';
import { flakeLight } from './air/flakeLight.js';
import { createLightShow } from './lights.js';
import { treeLightBulbs } from './deco/treeLights.js';
import { buildGreens, bow } from './deco/greens.js';
import { POSTS } from './light/sources.js';
import { buildVillage } from './story/village.js';
import { roomClock } from './rooms.js';
import { heroLampRig } from './lamps.js';
import { AudioEngine } from './audio.js';
import { carolOfTheBells, jingleBells, finaleSong } from './arrangements.js';
import { createDirector } from './choreography.js';
import { createSleigh } from './santa.js';
import { createFireworks } from './fireworks.js';
import { MusicPlayer } from './musicPlayer.js';
import { createMusicShow } from './musicShow.js';
import { createCinematic, LENS } from './camera.js';
import { createVisit } from './experience/setup.js';
import { createLean } from './lean.js';
import { buildPeople } from './people.js';
import { createSongBar } from './songBar.js';
import { createQuality } from './quality.js';
import { dressScene, setSurfaceDetail } from './surfaces.js';
import { buildIcicles } from './snowShapes.js';
import { buildSmallDetails } from './smallDetails.js';
import { buildSnowDrifts } from './snowDrifts.js';
import { buildSnowPaths, buildSnowCaps } from './snowPaths.js';
import { buildAtmosphere } from './atmosphere.js';
import { createPicture } from './picture/index.js';
import { createAhead } from './speed/ahead.js';
import { createMeter } from './speed/meter.js';
import { createTextureSizes } from './speed/textures.js';
import { settle } from './speed/settle.js';
import { buildField } from './light/field.js';
import { buildHalos } from './light/halos.js';
import { buildShoreMap } from './water/shoreMap.js';

const app = document.getElementById('app');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
// Round 35: the pixel ratio is quality.js's — applied via its onChange
// once the composer exists (below), so every rung owns the whole chain.
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x070b1a);

const camera = new THREE.PerspectiveCamera(LENS.free, window.innerWidth / window.innerHeight, 0.1, 700);
camera.position.set(3, 5.5, 27);
// Round 32: layer 1 holds the things the harbour mirror must NOT draw twice —
// the snowfall and the lighthouse beam. The camera sees them; the Reflector's
// own virtual camera stays on layer 0, so the reflection skips them.
camera.layers.enable(1);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 4, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
// round 24 step 3a: the free orbit stays harbour-side — azimuth PI is the sea
// direction (−z) and the cone opens ±0.87 rad around it (OrbitControls wraps
// angles past PI itself); minPolarAngle keeps the camera from craning down
// over the town from above, and 75 m reaches the whole village but not the
// hills' far side.
controls.minAzimuthAngle = Math.PI - 0.87;
controls.maxAzimuthAngle = Math.PI + 0.87;
controls.minPolarAngle = 1.13;
controls.maxPolarAngle = Math.PI * 0.495;
controls.minDistance = 6;
controls.maxDistance = 95; // the same picture as 75 m had with the wider lens
controls.update();

const env = buildEnvironment(scene);
const hero = buildHeroHouse(scene);
env.heroHouse = hero.group; // the hero house is the env's hero
const town = buildTownHouses(scene); // houses W / E1 / E2
const west = buildWestHouses(scene); // GR / CW / GM on the west side (§1, round 8)
town.houses.push(...west.houses);    // their rigs ride the townGlow loop (keys GR...)
const church = buildChurch(scene);   // meetinghouse at the head of Main St (§2)
town.houses.push(church);            // its rig rides the townGlow loop (key 'C')
const street = buildMainStreet(scene); // packed-snow path + lamps to the church (§2)
const lane = buildWestLane(scene);    // packed-snow lane + fences + common spruces (§1 west, round 8)
const waterfront = buildWaterfront(scene); // lobster boats on the inlet (§1 west edge)
buildQuayLights(scene); // the sea-wall garland's posts + wire (round 32)
const lighthouse = buildLighthouse(scene); // east point lighthouse (§1, round 12)
lighthouse.beam.shineOn(env.water.material.uniforms); // the beam sweeps over the harbour too
const people = buildPeople(scene); // bundled-up townsfolk (round 13)
// round 29 step 2: the tower's rig gives each of its four lamps the LOCAL
// glow of the bulbs beside it (reach 2.6 m), so the white wall lights up
// where the garland next to it is bright; the zone average stays as the base
const towerLampZones = ['lighthouse', 'lighthouseB'];
const towerLampAt = lighthouseLamps().map((l) => l.p);
const towerGlow = towerLampAt.map(() => ({ r: 0, g: 0, b: 0, energy: 0 }));
const towerLampOver = () => {
  for (let i = 0; i < towerGlow.length; i++) lightShow.glowNear(towerLampZones, towerLampAt[i], 2.6, towerGlow[i]);
  return towerGlow;
};
town.houses.push({ key: 'L', rig: lighthouse.rig, over: towerLampOver });
town.houses.push({ key: 'K', rig: lighthouse.keeperRig }); // the keeper's house rig follows 'keeper' (round 27)
const snow = createSnowfall();
snow.points.layers.set(1); // not drawn again in the harbour mirror
scene.add(snow.points);
flakeLight.uniforms.uMoon.value.copy(env.moonDir);
lighthouse.beam.mesh.layers.set(1); // nor the beam
const lightShow = createLightShow(env, [...heroLightLayout(hero.H), ...townHouseLayouts(), ...westHouseLayouts(), ...churchLayouts(), ...waterfrontLightLayout(), ...quayLightLayout(), ...lighthouseLayouts(), ...lanternRingLayouts(), ...keeperLayouts(), ...boatLightLayouts()],
  [{ zone: 'treeLights', bulbs: treeLightBulbs(env.forest.trees) }]);
scene.add(lightShow.mesh);
for (const l of lightShow.lights) scene.add(l); // wash PointLights (bug 1 fix)
buildSnowDrifts(scene, env.ground.material); // round 36 step 3: drifts on the ground's own material
buildSnowPaths(scene); // round 46 step 4: trodden path strips just above the ground
buildSnowCaps(scene); // round 47 step 1: snow caps on lamps, pilings, fence posts, barrels
buildSmallDetails(scene); // round 38 step 3: shrubs, woodpiles, barrels, sled, lamp fittings
for (const [x, y, z] of POSTS) bow(x, y - 0.62, z - 0.09, 1.1); // on the lamp posts
buildVillage(scene); // benches, mailboxes, signs, the truck: the life of the place
const deckGlow = { 7: lightShow.townGlow.BK }; // the KATHLEEN ROSE deck lamp follows her own boat
const greens = buildGreens(scene); // the wreaths, garlands and bows the houses asked for
buildIcicles(scene); // round 36 step 2: icicles under every pushed eave row
const atmosphere = buildAtmosphere(scene); // round 37 step 1: chimney smoke + harbour mist, one instanced mesh
dressScene(scene); // round 35 step 3: snow/wood/stone/spruce detail on the town's materials

const audio = new AudioEngine();
const fireworks = createFireworks(scene, {
  camera,
  onLaunch: () => {
    // Bursts belong over the harbor, and the postcard looks back at the town
    // from over that water with the moon rising over the village beyond:
    // cut to the postcard whenever a rocket launches, unless we're already
    // on the postcard or the sleigh (the finale exemption
    // cinematicSleighCut.test.js needs). Round 34: the launch also guards
    // the camera for 2 s (the plan may not cut to a shot that misses the
    // bursts), and with a plan 'coast' frames the rockets too — no cut off
    // it. ('cinematic' is initialized below; this only runs once the show
    // plays.)
    cinematic.guard(2);
    if (!cinematic.active) return;
    const shot = cinematic.shot;
    if (shot === 'postcard' || shot === 'sleigh') return;
    if (musicShow.cameraPlan && shot === 'coast') return;
    cinematic.cut('postcard');
  },
});
const sleigh = createSleigh(scene);

// ---- Real-music mode: if assets/analysis/manifest.json exists (created by
// `npm run separate`), play the user's recordings; otherwise the built-in
// synth arrangements. ----
let musicManifest = null;
try {
  const res = await fetch('/assets/analysis/manifest.json');
  if (res.ok) {
    const list = await res.json();
    if (Array.isArray(list) && list.length) musicManifest = list;
  }
} catch { /* no manifest — synth mode */ }

const musicPlayer = new MusicPlayer(audio);
const lean = createLean(); // round 24 step 4: drag-lean while cinematic runs
const cinematic = createCinematic({
  camera,
  controls,
  getSleighPos: () => (sleigh.flying ? sleigh.group.position : null),
  getSleighProgress: () => sleigh.progress,
  lean,
  getPlan: () => musicShow.cameraPlan, // round 34: the plan drives the cuts
});
// Round 31 step 2: the eight houses in KEYS order — each one's group (its lit
// window panes) and its glow (the lamp-rig gain). melodyShow drives both from
// the melody level; houseByKey reaches the town/west houses by their keys.
const houseByKey = {};
for (const h of town.houses) houseByKey[h.key] = h;
const houses = [
  { group: hero.group, glow: lightShow.heroGlow },
  ...['NF', 'E2', 'E1', 'W', 'GM', 'CW', 'GR'].map((k) => ({
    group: houseByKey[k].group, glow: lightShow.townGlow[k],
  })),
];

const musicShow = createMusicShow({
  lightShow,
  player: musicPlayer,
  houses,
  beam: lighthouse.beam, // the tower's beam turns with scored songs (round 28)
  fireworks,
  sleigh,
  onTitle: (title) => showTitle(`♪ ${title.replace(/^\d+[\s._-]*/, '')}`),
  onEnd: () => {},
  onSleighLaunch: () => { if (cinematic.active) cinematic.cut('sleigh'); },
});

const director = createDirector({
  lightShow,
  audio,
  onSongChange: (song) => { songTitle.textContent = `♪ ${song.title}`; },
  onSection: (songId, section) => {
    // cinematic camera cuts on musical section boundaries
    if (songId === 'carol' && section === 'A2') cinematic.cut('hero');
    if (songId === 'carol' && section === 'climax') cinematic.cut('postcard');
    if (songId === 'carol' && section === 'drop') cinematic.cut('coast');
    if (songId === 'jingle' && section === 'chorus') cinematic.cut('coast');
    if (songId === 'jingle' && section === 'bridge') cinematic.cut('postcard');
    if (songId === 'jingle' && section === 'tag') cinematic.cut('hero');
    if (songId === 'finale' && section === 'drive') {
      // Santa sweeps across the moon while the ostinato drives
      sleigh.launch({ duration: 7.5 });
      if (cinematic.active) cinematic.cut('sleigh');
    }
    if (songId === 'finale' && section === 'end') {
      fireworks.volley(10, { center: [0, 0, -24], radius: 14 });
    }
  },
});

// ---- Post-processing: bloom makes bulbs, windows and moon glow ----
// HalfFloat target with 4x MSAA: the renderer's antialias flag does not
// apply to the composer's own render targets (bug 9).
const composerSize = renderer.getDrawingBufferSize(new THREE.Vector2());
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(
  composerSize.x, composerSize.y,
  { type: THREE.HalfFloatType, samples: 4 }
));
settle(scene);
const textures = createTextureSizes(scene);
const ahead = createAhead(scene, camera, env.water); // mirror and shadows, before the picture
const picture = createPicture(composer, scene, camera, ahead); // corner shading, glow, lens, film finish
const { lens, bloom } = picture;
picture.ao.moon.copy(env.moonPos).normalize();

env.water.material.uniforms.uShore.value = buildShoreMap([env.seaWall.group, waterfront.group, lighthouse.group]);
buildField(env.forest.trees); // light and shade on the ground, once
const halos = buildHalos(scene);
// ---- Quality (round 35 step 1): every frame-time cost in one place ----
// The onChange fires at once (the initial level is applied here) and after
// every change — viewer's button/key or watch()'s automatic step-down.
const quality = createQuality(renderer);
const meter = createMeter(renderer, quality); // key D
quality.onChange((level) => {
  const pr = Math.min(window.devicePixelRatio, level.pixelRatio);
  renderer.setPixelRatio(pr);
  composer.setPixelRatio(pr);
  env.setQuality(level, renderer);
  env.forest.setQuality(level);
  setSurfaceDetail(level.detail); // round 35 step 3: 0 drops the surface chunks entirely
  atmosphere.setQuality(level); // round 37 step 1: smoke and mist off at detail 0
  ahead.setQuality(level);
  textures.setQuality(level);
  greens.setQuality(level);
  picture.setQuality(quality.name, level); // which effects, picture/index.js
  halos.setQuality(level);
  lightShow.hardware.setQuality(level);
  snow.setQuality(level); // fewer flakes, a plainer beam
  lighthouse.beam.setQuality(level);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  // setSize keeps the CURRENT pixel ratio (renderer/composer remember it),
  // so a resize never undoes the chosen level.
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});

// ---- UI ----
const overlay = document.getElementById('overlay');
const hud = document.getElementById('hud');
const songTitle = document.getElementById('songTitle');
const startBtn = document.getElementById('startBtn');
const camBtn = document.getElementById('camBtn');
const muteBtn = document.getElementById('muteBtn');
const qualityBtn = document.getElementById('qualityBtn');
const toast = document.getElementById('toast');

let toastTimer = null;
function showToast(text) {
  toast.textContent = text;
  toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('visible'), 2200);
}

function showTitle(text) {
  songTitle.textContent = text;
}

const fadeEl = document.getElementById('fade');

// key C: the free camera, or the one that follows the music
function toggleCam() {
  visit.prefs.set('view', cinematic.active ? 'free' : 'auto');
  showToast(cinematic.active ? 'Cinematic camera. Drag to look around' : 'Free camera — drag to orbit');
}
function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else document.documentElement.requestFullscreen().catch((err) => { console.warn(`Fullscreen unavailable: ${err.message}`); });
}

let muted = false;
function toggleMute() {
  muted = !muted;
  audio.setMuted(muted);
  muteBtn.textContent = muted ? '🔇 Muted' : '🔊 Sound';
}

// Round 35: the quality button shows the current rung and cycles it (the Q
// key does the same); quality.onChange keeps the label in sync — including
// the automatic step-down, which must be visible.
quality.onChange((level, name) => {
  qualityBtn.textContent = `✨ Quality: ${name[0].toUpperCase()}${name.slice(1)}`;
});
qualityBtn.addEventListener('click', () => quality.next());

// ---- Song bar (round 26): the bottom row — prev/play/next, title, time ----
const songBar = createSongBar({
  hud,
  player: musicPlayer,
  onPrev: () => go(-1),
  onNext: () => go(1),
  onTogglePause: () => togglePause(),
  onSeek: (t) => { if (musicShow.running) musicShow.seek(t); },
  wakes: (ev) => visit.wakes(ev),
});
if (!musicManifest) songBar.setSynth(true); // no manifest: bar buttons hidden

// ---- The ways to visit: show, walk, relax (experience/setup.js) ----
const prefersReducedMotion =
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const visit = createVisit({
  scene, camera, renderer, canvas: renderer.domElement, controls, cinematic, lean, fade: fadeEl, env, people,
  picture, audio, musicShow, player: musicPlayer, songBar, lightShow, fireworks, sleigh, songPaused, reduced: prefersReducedMotion, toast: showToast,
  onCam: (on) => { camBtn.textContent = on ? '🎥 Cinematic' : '🎥 Free'; },
  onFullscreen: toggleFullscreen,
});
const { experience } = visit;

camBtn.addEventListener('click', toggleCam);
muteBtn.addEventListener('click', toggleMute);
window.addEventListener('keydown', (ev) => {
  // ignore shortcuts while Ctrl, Alt or Cmd is held (bug 7; Alt/Cmd+Arrow is
  // the browser's back key); Shift alone still works for the music keys
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if (showStarted && visit.key(ev)) return;
  // arrows and space work with Shift held (bug 7's guard must not eat them)
  if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
    ev.preventDefault(); // also when the bar has focus
    if (ev.shiftKey) seekBy(ev.key === 'ArrowRight' ? 5 : -5);
    else go(ev.key === 'ArrowRight' ? 1 : -1);
    return;
  }
  if (ev.key === ' ') {
    // while the show runs: pause/play (and keep the focused start button
    // from re-firing); on the start screen the button keeps working
    if (musicShow.running) {
      ev.preventDefault();
      togglePause();
    }
    return;
  }
  if ((ev.key === 'c' || ev.key === 'C') && experience.name === 'show') toggleCam();
  if (ev.key === 'm' || ev.key === 'M') toggleMute();
  if (ev.key === 'q' || ev.key === 'Q') quality.next();
  if (ev.key === 'd' || ev.key === 'D') meter.toggle();
  if (ev.key === 'b' || ev.key === 'B') picture.toggleLens();
  if (ev.key === 'n' || ev.key === 'N') {
    // skip the current track: go(+1) stops playback (or moves the target
    // while the next track is still loading) so playRealMusic's loop
    // advances to the next entry in the manifest
    go(1);
  }
  if (ev.key === 'f' || ev.key === 'F') toggleFullscreen(); // bug 7
});

function startShow() {
  // the overlay stays up until the loop's FIRST rendered frame: under software
  // rendering the first composer.render() compiles every shader in one long
  // task (~11 s with several pages open), so rendering is deferred until the
  // show starts and the overlay hides the block instead of a black canvas.
  // On replay the frame is already drawn, so the overlay hides right away.
  if (firstFrameDrawn) overlay.classList.add('hidden');
  songBar.setActive(true); // the row wakes and starts its idle timer
  // cinematic camera on when the show starts (bug 9); respects reduced motion
  const view = visit.prefs.get('view');
  if (!showStarted && !(prefersReducedMotion && view === 'auto')) visit.show.setView(view);
  showStarted = true;
  showActive = true; // a show is running: go/seek/pause are live
  if (musicManifest) playRealMusic();
  else playSynthShow();
}

let showStarted = false;
let showActive = false; // a show is running (go/seek/pause need it)
let firstFrameDrawn = false; // first composer.render() done (shader compile paid)

function endShow() {
  // whoever walks or rests is not sent back to the start: the songs begin again
  if (experience.wanted !== 'show') { if (musicManifest) playRealMusic(); else playSynthShow(); return; }
  showActive = false; // the show is over: go/seek/pause do nothing
  showTitle('✦ Merry Christmas ✦');
  lightShow.setBase('warmIdle');
  lightShow.clearEffects();
  lightShow.clearWashLights();
  // offer a replay without a page reload (bug 9)
  startBtn.textContent = '↻ Replay the Show ↻';
  overlay.classList.remove('hidden');
}

// ---- Mode A: the user's own recordings ----
// The playlist is an index go(step) moves: +1 next (past the last song ends
// the show), −1 previous (clamped at the first). Several quick presses add
// up; a track still loading when a newer request arrives is discarded by
// start()'s stillWanted guard and never overwrites the newer song.
let songGo = 0; // manifest index the show should be on
let songReq = 0; // request number, bumped by every go(): the loop tells
                 // "the target moved (even to the same index)" from "the
                 // song ended" — go(-1) on song 1 restarts song 1 instead of
                 // looking like the song ended

function go(step) {
  if (!musicManifest || !showActive) return; // synth mode / not in a show
  songReq++;
  songGo = Math.max(0, songGo + step);
  const entry = musicManifest[songGo];
  // the title shows the requested song at once, even while it loads
  if (entry) showTitle(`♪ ${entry.title.replace(/^\d+[\s._-]*/, '')}`);
  // a playing track stops now — the loop sees the changed request number and
  // jumps to songGo; a loading track is handled by the guard above
  if (musicShow.running) musicShow.stop();
}

function seekBy(dt) {
  if (!musicManifest || !showActive) return;
  if (musicShow.running && musicPlayer.playing) musicShow.seek(musicPlayer.time() + dt);
}

// for the ornament hunt's end: the audio clock stands still while a song is
// paused, so it is let go for the bells. Says whether it was paused before.
function songPaused(on) {
  const was = Boolean(musicPlayer.paused);
  if (was !== on) togglePause();
  return was;
}
function togglePause() {
  if (!musicManifest || !showActive) return;
  if (!musicShow.running || !musicPlayer.playing) return;
  if (musicPlayer.paused) musicPlayer.resume();
  else musicPlayer.pause();
}

async function playRealMusic() {
  songGo = 0; // replay starts from the top
  while (songGo < musicManifest.length) {
    const i = songGo;
    const req = songReq; // the request number this iteration started with
    const entry = musicManifest[i];
    let started = false;
    try {
      await musicShow.start(entry, i === musicManifest.length - 1,
        () => songReq === req && songGo === i);
      started = musicShow.running;
    } catch (err) {
      console.warn(`Skipping ${entry.file}: ${err.message}`);
      showTitle(`⚠ ${entry.title} unavailable`);
      if (songReq === req && songGo === i) songGo++;
      continue;
    }
    // a newer request landed while this track was loading: it never played;
    // jump straight to the new target
    if (!started) continue;
    // wait for this track to finish (then advance to the next) or a new
    // request to land — a request that stopped this song changed songReq even
    // if it kept the same index, so a stop is never mistaken for an ending
    await new Promise((resolve) => {
      const iv = setInterval(() => {
        if (songReq !== req) { clearInterval(iv); resolve(); return; }
        if (!musicShow.running) { songGo = i + 1; clearInterval(iv); resolve(); }
      }, 250);
    });
  }
  endShow();
}

// ---- Mode B: built-in synth arrangements ----
function playSynthShow() {
  const playlist = [carolOfTheBells(), jingleBells(), finaleSong()];
  let i = 0;
  const next = () => {
    if (i >= playlist.length) {
      // show over — settle back into a calm idle glow
      endShow();
      return;
    }
    director.start(playlist[i++], next);
  };
  next();
}

startBtn.addEventListener('click', startShow);

// ---- Click the town (or the water) → fireworks ----
// Round 24 step 4: the burst fires on pointerup, and only when the pointer
// stayed put (< 6 px) — in cinematic mode a drag leans the view, in free mode
// it orbits, and neither should set off fireworks.
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pressing = false;
let downX = 0, downY = 0, lastX = 0, lastY = 0;
renderer.domElement.addEventListener('pointerdown', (ev) => {
  pressing = true;
  downX = lastX = ev.clientX;
  downY = lastY = ev.clientY;
});
window.addEventListener('pointermove', (ev) => {
  if (!pressing) return;
  if (cinematic.active) lean.drag(ev.clientX - lastX, ev.clientY - lastY);
  lastX = ev.clientX;
  lastY = ev.clientY;
});
window.addEventListener('pointerup', (ev) => {
  if (!pressing) return;
  pressing = false;
  if (Math.hypot(ev.clientX - downX, ev.clientY - downY) >= 6) return;
  pointer.x = (ev.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(ev.clientY / window.innerHeight) * 2 + 1;
  if (visit.walk.input.locked) pointer.set(0, 0); // walking: where one looks
  if (visit.explore.throwing || visit.houses.indoors) return; // that was a snowball, or a click in a room
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(env.clickables, true);
  if (!hits.length) return;
  const p = hits[0].point;
  fireworks.burst(p.x, Math.max(p.y, 0) + 3.5 + Math.random() * 3, p.z, { count: 140, speed: 9 });
  if (audio.ctx) audio.chime(audio.ctx.currentTime, 1200 + Math.random() * 900, 0.5);
});
// a touch cancelled mid-press (or a window that loses focus mid-press) must
// not leave the press armed: the pointerup that follows would fire a stray
// firework. Reset pressing, fire nothing.
window.addEventListener('pointercancel', () => { pressing = false; });
window.addEventListener('blur', () => { pressing = false; });
renderer.domElement.addEventListener('wheel', (ev) => {
  if (experience.name !== 'show') return;
  if (!cinematic.active) return; // free mode: OrbitControls does the dollying
  ev.preventDefault();
  lean.wheel(ev.deltaY);
}, { passive: false });

const clock = new THREE.Clock();
let dimLevel = 0; // round 33: the performance dim, eased in main's loop

renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  const t = clock.elapsedTime;
  // The sleigh flies before the camera looks: the sleigh shot rides the
  // team's CURRENT position. With the old order (sleigh updated after the
  // camera) the ride followed a one-frame-old ghost — on the ~1–2 fps frames
  // the headless checks run, that offset alone put the team past the
  // cinematicSleighCut framing margin.
  sleigh.update(t, dt);
  visit.update(dt); // the camera of the way of visiting that is on
  // round 39: the lens focuses on the shot's look-at point, else the orbit pivot
  lens.update(experience.mode.look, dt);
  env.update(t); // water chop
  env.forest.update(camera);
  halos.update(t);
  roomClock.value = t; // someone crosses a lit room now and then
  atmosphere.update(t); // round 37 step 1: smoke ages and mist drifts on the clock
  picture.update(t);
  // Round 35: the automatic quality step-down runs only while a show is
  // running and the page is visible (a hidden tab's rAF stalls would
  // otherwise read as "slow" and demote on return).
  if (showActive && !document.hidden) quality.watch(dt);
  waterfront.update(t, musicShow.boatRoll); // boats bob at their own pace — and the roll grows with the score's bass (round 28)
  updateBoatLights(lightShow, waterfront); // ...and their bulb strings ride the hulls
  lighthouse.update(t, camera); // beam turns on the clock, lens flares as it sweeps past
  // the sky gradient dome rides with the camera so it always encloses it
  env.skyDome.position.copy(camera.position);
  // The moon reads the same distance from every camera: disc and halo scale
  // with camera distance (constant apparent size), so the halo's smooth
  // gradient tail never shows an edge and no camera can fly up to the moon.
  const moonScale = camera.position.distanceTo(env.moonPos) / 230;
  env.moon.scale.setScalar(moonScale);
  env.glow.scale.setScalar(85 * moonScale);
  flakeLight.update(lightShow.lights, lighthouse.beam);
  snow.update(t);
  director.update();
  people.update(t, lightShow, musicShow.beatPhase); // townsfolk: beat-locked sway, head turns, strolls
  musicShow.update(t);
  // Round 33: the town dims for the performance — d eases to 1 while the
  // show runs and back to 0 after it (rate dt * 1.6); env.dim drops the
  // night lights to 68% at full dim.
  dimLevel += ((musicShow.running && !musicShow.isCalm ? 1 : 0) - dimLevel) * Math.min(1, dt * 1.6);
  env.dim(dimLevel);
  songBar.update(); // round 26: row idle-fade + time readout, capped at 10 Hz
  fireworks.update(t, dt);
  lightShow.update(t, dt);
  lightShow.hardware.update(camera);
  // Hero punch: the house's surfaces compute the lamplight themselves
  // (lamps.js) from the averaged colour + music energy of the hero strings,
  // and the harbour sheen takes the same glow — siding, snow and water
  // brighten WITH the lights instead of on a static schedule.
  {
    const hg = lightShow.heroGlow;
    heroLampRig.updateHeroLamps(hg, t);
    // each town house's rig follows its OWN zone's averaged glow; the tower's
    // rig additionally gets per-lamp local glows (h.over, round 29 step 2)
    for (const h of town.houses) h.rig.update(lightShow.townGlow[h.key], t, h.over && h.over());
    // the meetinghouse's rig follows the 'church' bulb zone like the houses do
    church.rig.update(lightShow.townGlow.C, t);
    // the waterfront's rig (wharf lamps, shop windows, hero-boat deck)
    // follows the 'wharf' bulb zone — except the KATHLEEN ROSE deck lamp
    // (slot 7), which follows her OWN boat's zone (round 27 step 2)
    waterfront.rig.update(lightShow.townGlow.F, t, deckGlow);
    // The harbour mirror (round 32) reflects the real scene — no painted
    // glow columns to feed it any more.
  }
  // Rendering is deferred until the show starts so page load never blocks on
  // first-frame shader compilation (the ~8-11 s SwiftShader long task that
  // made parallel test runs time out waiting for #startBtn).
  if (showStarted) {
    meter.before();
    composer.render();
    meter.after();
    if (!firstFrameDrawn) {
      firstFrameDrawn = true;
      overlay.classList.add('hidden'); // the compile block happened behind it
    }
  }
});

// Debug handle
window.__show = { visit, experience, picture, meter, ahead, snow, flakeLight, lightShow, env, camera, controls, scene, audio, director, fireworks, sleigh, musicShow, musicPlayer, cinematic, lean, renderer, composer, town, waterfront, lighthouse, people, songBar, quality, atmosphere, lens, bloom, halos };

console.log(musicManifest
  ? `M7 OK — real-music mode: ${musicManifest.length} track(s) from assets/analysis/`
  : `M7 OK — synth mode (${musicManifest === null ? 'no manifest' : 'empty manifest'}); ${lightShow.count} bulbs`);