// Santa's flight across the moon near the end of a song, with a golden
// sparkle trail. The team itself is built in santa/team.js.
import * as THREE from 'three';
import { makeGlowTexture } from './environment.js';
import { buildTeam } from './santa/team.js';

export function createSleigh(scene) {
  const group = new THREE.Group();
  group.position.y = -500; // drawn once out of sight behind the start screen,
  let drawn = false;        // so that the first flight starts without a hitch
  scene.add(group);

  const team = buildTeam(group); // Rudolph, the eight reindeer, the sleigh and Santa (santa/team.js)
  team.sleigh.onAfterRender = () => { drawn = true; };
  group.scale.setScalar(1.25); // 15.9 m of team drawn 20 m long: a little less than the moon is wide

  // ---- sparkle trail ----
  const TRAIL = 160;
  const TAIL = 9.6; // metres from the middle of the team back to the runners' ends
  const trailGeo = new THREE.BufferGeometry();
  const trailPos = new Float32Array(TRAIL * 3);
  const trailCol = new Float32Array(TRAIL * 3);
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3).setUsage(THREE.DynamicDrawUsage));
  trailGeo.setAttribute('color', new THREE.BufferAttribute(trailCol, 3).setUsage(THREE.DynamicDrawUsage));
  const trail = new THREE.Points(trailGeo, new THREE.PointsMaterial({
    // soft radial sprite: an untextured PointsMaterial draws hard squares,
    // which read as a row of tiles when the flight is slow on screen
    map: makeGlowTexture(),
    size: 0.6, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, toneMapped: false, sizeAttenuation: true,
  }));
  trail.frustumCulled = false;
  trail.visible = false;
  scene.add(trail);
  let trailHead = 0;
  let trailTimer = 0;
  const trailPrev = new THREE.Vector3();

  // ---- flight state ----
  let flying = false;
  let t0 = 0, duration = 8;
  const from = new THREE.Vector3(), to = new THREE.Vector3();
  const pos = new THREE.Vector3();

  // The flight runs BETWEEN the village (z ≲ 10) and the moon (z 213), so a
  // viewer standing in town sees Santa pass in FRONT of the disc. The lane is
  // a west→east line at z 150, over open snow south of the far treeline; the
  // sleigh shot (camera.js) opens with a close ride, then pulls back to the
  // village-side stakeout C = (0, 4.5, −28) exactly as the team reaches the
  // mid-point. The moon sits at M = (31.94, 80.90, 212.95), and the lane's
  // mid-point P = C + 0.7387·(M−C) = (23.60, 60.94, 150) lies on the
  // camera→moon ray, so at p = 0.5 the team is exactly across the disc —
  // 188 m from the camera, spanning ~90% of the 22 m moon's width. The sine
  // lift (+6 at mid-flight) is compensated by starting/ending 6 m lower.
  function launch({ duration: dur = 8, from: f = null, to: t = null } = {}) {
    duration = dur;
    t0 = performance.now() / 1000;
    from.copy(f || new THREE.Vector3(-6.40, 54.94, 150));
    to.copy(t || new THREE.Vector3(53.60, 54.94, 150));
    flying = true;
    group.visible = true;
    trail.visible = true;
    // clear the trail
    trailCol.fill(0);
    for (let i = 0; i < TRAIL; i++) trailPos[i * 3 + 1] = -999;
    trailPrev.copy(from);
  }

  function update(t, dt) {
    if (!flying) {
      if (drawn) group.visible = false;
      return;
    }
    const now = performance.now() / 1000;
    const p = (now - t0) / duration;
    if (p >= 1) {
      flying = false;
      group.visible = false;
      trail.visible = false;
      return;
    }
    // smooth ease across, with a gentle sine lift and bob
    const e = p * p * (3 - 2 * p);
    pos.lerpVectors(from, to, e);
    pos.y += Math.sin(p * Math.PI) * 6 + Math.sin(t * 2.6) * 0.7;
    group.position.copy(pos);
    group.rotation.z = Math.sin(t * 2.6) * 0.03 - 0.06;
    // face flight direction (+x) with slight pitch from climb
    group.rotation.y = 0;
    group.rotation.x = 0;
    team.gallop(t);

    // Drop trail sparkles at the sleigh tail — TIME-based, so the ribbon is
    // ~2.5 s (≈65 m) at any frame rate. One drop per frame stretched it to
    // the whole 210 m flight on a slow machine, washing the frame in glow;
    // and with big dt steps the drops all landed at ONE spot, leaving gaps
    // between them, so each frame's drops are spread along the segment from
    // the previous position to the current one.
    trailTimer -= dt;
    let drops = 0;
    while (trailTimer <= 0 && drops < 24) { trailTimer += 0.016; drops++; }
    if (drops > 0) {
      for (let k = 0; k < drops; k++) {
        const f = (k + 1) / drops; // spread along this frame's path segment
        const i = trailHead;
        trailHead = (trailHead + 1) % TRAIL;
        trailPos[i * 3] = trailPrev.x + (pos.x - trailPrev.x) * f - TAIL - Math.random() * 1.2;
        trailPos[i * 3 + 1] = trailPrev.y + (pos.y - trailPrev.y) * f - 0.9 + (Math.random() - 0.5) * 0.8;
        trailPos[i * 3 + 2] = trailPrev.z + (pos.z - trailPrev.z) * f + (Math.random() - 0.5) * 1.2;
        trailCol[i * 3] = 1.5; trailCol[i * 3 + 1] = 1.05; trailCol[i * 3 + 2] = 0.42;
      }
      trailGeo.attributes.position.needsUpdate = true;
      trailGeo.attributes.color.needsUpdate = true;
    }
    trailPrev.copy(pos);
    // fade the whole trail slowly
    for (let i = 0; i < TRAIL * 3; i++) trailCol[i] *= (1 - dt * 0.5);
    trailGeo.attributes.color.needsUpdate = true;
  }

  return {
    group, launch, update,
    get flying() { return flying; },
    // Real-time flight progress 0..1. The cinematic shot clock accumulates
    // dt and can lag wall-clock on slow machines; the sleigh shot choreographs
    // against THIS so the moon crossing lands on schedule everywhere.
    get progress() {
      return flying ? Math.min(1, (performance.now() / 1000 - t0) / duration) : 1;
    },
  };
}
