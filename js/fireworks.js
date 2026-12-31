// Fireworks: a single pooled THREE.Points system. Rockets rise and burst
// into colored sparks with gravity + drag; HDR colors feed the bloom.
import * as THREE from 'three';

const MAX = 6000;

// Ember sprite for fireworks sparks (round 7 job 1 fix): a small hot centre
// with a faint wide halo — real embers, not the soft bubbles the broad moon
// glow made. Santa's trail keeps makeGlowTexture; this one is spark-only.
// Node-safe like makeGlowTexture (tests import without a DOM).
function makeSparkTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0.0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.10, 'rgba(255,250,236,0.92)');
  grad.addColorStop(0.26, 'rgba(255,232,196,0.34)');
  grad.addColorStop(0.55, 'rgba(255,214,168,0.09)');
  grad.addColorStop(1.0, 'rgba(255,205,160,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createFireworks(scene, { camera = null, onLaunch = null } = {}) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(MAX * 3);
  const col = new Float32Array(MAX * 3);
  pos.fill(0);
  for (let i = 0; i < MAX; i++) pos[i * 3 + 1] = -999;
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  // Ember sprite (makeSparkTexture above): small size, hot centre, faint
  // halo — the sparks read as embers instead of soft blurry bubbles.
  const mat = new THREE.PointsMaterial({
    size: 1.05, map: makeSparkTexture(), vertexColors: true, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);

  // particle state (parallel arrays; life<=0 means free)
  const vel = new Float32Array(MAX * 3);
  const life = new Float32Array(MAX);
  const maxLife = new Float32Array(MAX);
  const fadeSec = new Float32Array(MAX); // fade-in seconds (burst sparks 0.18)
  const baseCol = new Float32Array(MAX * 3);
  let cursor = 0;
  let activeCount = 0;

  const rockets = []; // { id, x,y,z, t0, color, speed, tx,ty,tz, dur, arc, ... }
  const queue = [];   // delayed launches { at, fn }
  const clockRef = { t: 0 };
  const flights = []; // per-rocket flight records: { t0, t1, x,y,z, ndcX, ndcY }
  let nextId = 1;
  const _ndc = new THREE.Vector3();

  function detonate(r, t) {
    burst(r.x, r.y, r.z, { color: r.color, speed: r.speed, count: 170 });
    let ndcX = null, ndcY = null;
    if (camera) {
      // refresh matrices: this runs before composer.render() each frame
      camera.updateMatrixWorld();
      camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
      _ndc.set(r.x, r.y, r.z).project(camera);
      ndcX = _ndc.x; ndcY = _ndc.y;
    }
    flights.push({ t0: r.t0, t1: t, x: r.x, y: r.y, z: r.z, ndcX, ndcY });
    if (flights.length > 64) flights.shift();
  }

  function alloc() {
    // find a free slot near the cursor
    for (let n = 0; n < MAX; n++) {
      const i = (cursor + n) % MAX;
      if (life[i] <= 0) { cursor = (i + 1) % MAX; return i; }
    }
    return -1; // pool exhausted
  }

  // fade-in multiplier: burst sparks (0.18 s) start dark and brighten with
  // u²; anything with fade 0.001 sits at 1 after one frame, matching the old
  // formula exactly. Without it the 170 co-located burst sparks add up on the
  // first frames and the bloom turns that into a glowing square.
  function fadeK(i) {
    const u = Math.min(1, (maxLife[i] - life[i]) / fadeSec[i]);
    return 0.02 + 0.98 * u * u;
  }

  function spark(x, y, z, vx, vy, vz, r, g, b, lifeS, fade = 0.001) {
    const i = alloc();
    if (i < 0) return;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz;
    baseCol[i * 3] = r; baseCol[i * 3 + 1] = g; baseCol[i * 3 + 2] = b;
    life[i] = maxLife[i] = lifeS;
    fadeSec[i] = fade;
    activeCount++;
  }

  const PALETTE = [
    [2.2, 0.35, 0.25], [0.3, 1.8, 0.5], [0.35, 0.9, 2.2],
    [2.0, 1.5, 0.35], [1.7, 0.4, 1.9], [2.2, 2.1, 1.9],
  ];

  // Immediate spherical burst at a point
  function burst(x, y, z, { count = 160, speed = 10, color = null, life: lifeS = 1.7, spread = 1 } = {}) {
    const c = color || PALETTE[(Math.random() * PALETTE.length) | 0];
    for (let n = 0; n < count; n++) {
      // even-ish sphere distribution with jitter
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      const sp = speed * (0.55 + 0.45 * Math.random()) * spread;
      const vx = Math.sin(ph) * Math.cos(th) * sp;
      const vy = Math.cos(ph) * sp;
      const vz = Math.sin(ph) * Math.sin(th) * sp;
      const tint = 0.85 + Math.random() * 0.3;
      // fade in over 0.18 s: on the first frames all 170 sparks sit on one
      // point and their light adds up — without the fade the bloom turns that
      // into a glowing square (round-26 user report). 0.001 elsewhere (trail,
      // click bursts keep… no: click bursts go through burst() too — every
      // burst spark fades; only non-burst sparks keep 0.001).
      spark(x, y, z, vx, vy, vz, c[0] * tint, c[1] * tint, c[2] * tint, lifeS * (0.7 + Math.random() * 0.6), 0.18);
    }
  }

  // Launch a rocket from the town. Each rocket gets one fixed world burst
  // point over the outer harbor (x -12..12, y 15..19, z -46..-38 — the
  // burst volume, verified in frame and >= 20 m from the
  // 'coast' and 'harbor' shots), chosen once at launch; the rocket eases onto
  // it and bursts exactly on arrival (1.1–1.8 s), so it never jumps or
  // hovers. The camera is only used to record the burst's screen position;
  // onLaunch (if given) lets the show frame the harbor when a rocket goes up.
  function rocket(x, z, { color = null, speed = 10 } = {}) {
    const r = {
      // round 34: t0 starts null — the first update() stamps it, so a slow
      // frame can't make the rocket burst before the camera has moved to it
      id: nextId++, x, y: 0.5, z, sx: x, sy: 0.5, sz: z, t0: null, color, speed,
      tx: -12 + Math.random() * 24,
      ty: 15 + Math.random() * 4,
      tz: -46 + Math.random() * 8,
      dur: 1.1 + Math.random() * 0.7,
      arc: 1.5 + Math.random() * 2.5,
    };
    if (onLaunch) onLaunch();
    rockets.push(r);
  }

  // A volley of rockets over the yard / around the house
  function volley(n = 6, { center = [0, 0, 6], radius = 14 } = {}) {
    for (let i = 0; i < n; i++) {
      const at = clockRef.t + i * (0.25 + Math.random() * 0.35);
      const x = center[0] + (Math.random() - 0.5) * radius * 2;
      const z = center[2] + (Math.random() - 0.5) * radius;
      queue.push({ at, fn: () => rocket(x, z) });
    }
  }

  function update(t, dt) {
    clockRef.t = t;

    // delayed launches
    for (let i = queue.length - 1; i >= 0; i--) {
      if (t >= queue[i].at) { queue[i].fn(); queue.splice(i, 1); }
    }

    // rockets: ease toward their fixed sky point with a sparkle tail,
    // bursting exactly on arrival (p >= 1) — flight time is r.dur, <= 1.8 s
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      if (r.t0 === null) r.t0 = t; // flight starts on the first frame seen
      const p = Math.min(1, (t - r.t0) / r.dur);
      const e = p * p * (3 - 2 * p);
      r.x = r.sx + (r.tx - r.sx) * e;
      r.y = r.sy + (r.ty - r.sy) * e + Math.sin(p * Math.PI) * r.arc;
      r.z = r.sz + (r.tz - r.sz) * e;
      spark(r.x, r.y, r.z, (Math.random() - 0.5) * 0.6, -1 - Math.random(), (Math.random() - 0.5) * 0.6,
        1.6, 1.1, 0.4, 0.35);
      if ((t - r.t0) >= r.dur) {
        detonate(r, t);
        rockets.splice(i, 1);
      }
    }

    // particles
    const drag = Math.max(0, 1 - dt * 0.9);
    let alive = 0;
    for (let i = 0; i < MAX; i++) {
      if (life[i] <= 0) continue;
      life[i] -= dt;
      if (life[i] <= 0) {
        pos[i * 3 + 1] = -999;
        col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 0;
        continue;
      }
      vel[i * 3] *= drag;
      vel[i * 3 + 1] = vel[i * 3 + 1] * drag - 3.6 * dt; // gravity
      vel[i * 3 + 2] *= drag;
      pos[i * 3] += vel[i * 3] * dt;
      pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
      pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      const k = Math.pow(life[i] / maxLife[i], 1.4) * fadeK(i);
      col[i * 3] = baseCol[i * 3] * k;
      col[i * 3 + 1] = baseCol[i * 3 + 1] * k;
      col[i * 3 + 2] = baseCol[i * 3 + 2] * k;
      alive++;
    }
    activeCount = alive;
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
  }

  return { points, burst, rocket, volley, update, rockets, flights, get active() { return activeCount; } };
}