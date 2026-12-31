// Cinematic camera: a rail of framed shots that ease along and cut to each
// other on musical section boundaries. Toggle off → hand control back to
// OrbitControls seamlessly (no snap).
//
// Layer 2: every shot here is arithmetic-checked — all 8
// corners of the firework burst volume (x -12..12, y 15..19, z -46..-38)
// project inside |ndc| <= 1 at BOTH ends of each move, stay >= 20 m away and
// are not blocked by any building.
// Do not add a shot that cannot see the whole burst volume without re-running
// that calculation (project the 8 corners with a 55° vertical fov, 16:9).
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const smooth = (p) => p * p * (3 - 2 * p);

// Shot = { name, dur, run(e, ctx) } where e is eased progress 0..1 and ctx is
// { pos: Vector3 (camera), look: Vector3 (target), sleigh: Vector3|null }.
// Order matters: SHOTS[0] is what the viewer sees first.
const SHOTS = [
  {
    // THE postcard: over the water, looking back at the shore. The moon rises
    // over the village to the south, so the frame stacks
    // three layers of light: moonlit south roofs beyond the ridge, the broad
    // moon-sheen path on the water leading to the shore, and the bursts over
    // the outer harbor. The harbour faces are turned from the moon — the
    // shadowless harbour fill light (environment.js) keeps them readable.
    // Slow lateral drift with a slight rise. First shot of the show.
    // verified: 8/8 burst corners in frame at both ends (worst |ndc| ~0.57),
    // min 22.1 m at the close end — the 20 m burst rule is what caps how
    // close this shot can come, and the extra 2 m of water keeps a ≥1 m
    // margin over the floor; the hero house reads ~110 px tall at 720p.
    name: 'postcard',
    dur: 9,
    run(e, c) {
      c.pos.lerpVectors(V(-3, 9.5, -67), V(3, 10.5, -65.5), e);
      c.look.set(3, 8.5, -8);
    },
  },
  {
    // Round 33: the close 'row' — over the water at roof height, gliding west
    // along the houses' front line while the look pans with the drift. In the
    // rotation like the others; with a scored song the camera plan (round 34)
    // calls it by name at planned moments.
    name: 'row',
    dur: 9,
    run(e, c) {
      c.pos.lerpVectors(V(1.6, 4.5, -41), V(-7, 5.2, -42), e); // clear of the GOOD FORTUNE's lights
      c.look.set(2 - 4 * e, 5, 0);
    },
  },
  {
    // the one sea-facing shot, for variety: glide along the esplanade,
    // camera above the wall top looking level — promenade + sea wall as
    // layered horizontal bands with their light strings, water and ice
    // beyond. The moon is south of town now, behind this camera, so the
    // inlet reads dark by design — the wall's bulb strings and the starlight
    // carry the frame. Kept anyway: it is the only low, sea-level view and
    // still frames the burst volume. (The old 'harbor' shot was dropped:
    // it faced the same way as this one; the postcard took over the launch
    // cut.)
    // verified: 8/8 burst corners in frame at both ends, min 34.5 m; wall
    // west/mid/east all in frame at both ends (verified numerically)
    name: 'coast',
    dur: 8,
    run(e, c) {
      c.pos.lerpVectors(V(-6, 3.4, -8), V(6, 3.6, -8), e); // in front of the street lamp at z -7
      c.look.set(0, 4.2, -30); // a little up: the highest bursts stay in the picture
    },
  },
  {
    // The lighthouse (round 28 step 6): the tower's own shot, in the rotation.
    // Camera over the water south-west of the east point, easing in toward the
    // tower while it runs the loudness meter; the look stays fixed at
    // (32, 6.5, -18), the mid-tower point between camera and the tower axis at
    // (37, -22), so the tower — base, lens (y 12.79) and rod tip (~15.6) —
    // sits ~10° east of centre, fully in frame at both ends (verified
    // numerically in the step 6 check). The burst volume (x -12..12,
    // y 15..19, z -46..-38) lies BEHIND this camera and the shot deliberately
    // does not frame it: every rocket launch cuts to the postcard anyway
    // (main.js onLaunch) — the exemption the user set for this shot in round
    // 28. townBursts.test.js keeps it out of its must-frame list for the same
    // reason.
    name: 'lighthouse',
    dur: 8,
    run(e, c) {
      c.pos.lerpVectors(V(18, 9, -52), V(11, 7.5, -50), e);
      c.look.set(32, 6.5, -18);
    },
  },
  {
    // Medium shot of the hero house: slow west→east drift
    // over the water while the house's own heroRoof/heroWindows strings do
    // their thing. The drift sits ~22 m back and ~5 m up so the ridge top
    // stays at ~9° elevation while the moon (fixed at ~18°) clears the roof
    // the whole way across — the old shore-side pose (11 m out, eye level)
    // put the ridge at ~28° and the moon slid behind roof and chimney
    // mid-drift. The sea wall passes below the porch in frame; the burst
    // volume (z −46..−38) is still behind this camera. NOT in the rotating
    // list (noRotate): it may only play via explicit cuts — carol A2 and the
    // jingle tag in main.js — under the always-cut-to-postcard launch policy.
    // When its time is up it hands back to the rotation.
    name: 'hero',
    dur: 8,
    noRotate: true,
    run(e, c) {
      c.pos.lerpVectors(V(14, 5.0, -22), V(26, 5.6, -23), e);
      c.look.set(25, 4.2, -3.2);
    },
  },
  {
    // Up Main Street at the height of the street lamps, between the green and
    // the red house to the church. Played by the camera plan in quiet parts;
    // like the hero shot not in the old rotation, rockets cut away from it.
    name: 'street',
    dur: 10,
    noRotate: true,
    run(e, c) {
      c.pos.lerpVectors(V(1.2, 3.0, -13.6), V(-0.6, 2.6, -8.2), e);
      c.look.set(-0.2, 4.6, 12);
    },
  },
  {
    // Dock level: from the end of the town wharf back to the village, past
    // traps and lamps, a man's height above the planks.
    name: 'dock',
    dur: 10,
    noRotate: true,
    run(e, c) {
      c.pos.lerpVectors(V(-19.4, 2.5, -35.2), V(-18.2, 2.8, -31.6), e);
      c.look.set(-10, 4.0, 2);
    },
  },
];

export const SHOT_NAMES = SHOTS.map((s) => s.name);

// Special follow shot: Santa's sleigh crossing the moon's face, filmed the
// way someone standing in town would see it (santa.js). The flight runs
// west→east BETWEEN the village and the moon at z 150; this shot opens with
// a ride beside the team, ~53 m off (far enough to see all of it), then pulls
// back along an arc that climbs over the town and lands on the village-side
// stakeout S exactly as the team reaches the lane mid-point — which lies on
// the S→moon ray, so the team silhouettes across the disc at ~90% of the
// moon's width instead of filling the frame. The shoreline, village roofs and
// far treeline sit along the bottom of the frame for scale.
//   p < 0.25   ride ~53 m off, a little behind and below: the team stands
//              against the sky and all nine reindeer show. The window is
//              wider than the flight needs: on slow/software renderers frames
//              come ~2/s and the camera rides one frame behind the team, so a
//              short ride could end before the ride was ever sampled.
//   0.25–0.5   pull back to S over a quarter of the flight (calm, not rushed),
//              arcing up (+26 m) so the camera never clips a roofline over the
//              town (buildings are ≤16 m)
//   p > 0.5    hold S while the team crosses the disc and slides away east
const SLEIGH_STAKEOUT = new THREE.Vector3(0, 4.5, -28);
const _ridePos = new THREE.Vector3();
const SLEIGH_SHOT = {
  name: 'sleigh',
  dur: 8,
  follow: true,
  run(e, c) {
    const s = c.sleigh;
    if (!s) return false;
    const p = typeof c.progress === 'number' ? c.progress : e;
    _ridePos.set(s.x - 23, s.y - 7, s.z - 47);
    if (p < 0.25) {
      c.pos.copy(_ridePos);
    } else if (p < 0.5) {
      const k = smooth((p - 0.25) / 0.25);
      c.pos.copy(_ridePos).lerp(SLEIGH_STAKEOUT, k);
      c.pos.y += Math.sin(k * Math.PI) * 26;
    } else {
      c.pos.copy(SLEIGH_STAKEOUT);
    }
    c.look.copy(s);
    return true;
  },
};

// ---- Job 3: free-camera limits ----
// The free orbit must stay harbour-side: never below the ground (land y=0)
// or the water (y=-0.45), never behind the town at ANY altitude, never
// inside a building. Planned footprints from §1 are listed now so later
// layers inherit the keep-outs. The clamp runs after controls.update():
// OrbitControls re-derives its spherical state from camera.position each
// frame, so a position clamp is stable and the camera slides along a
// boundary instead of bouncing. Corrections are rate-limited, so even a
// handoff that starts out of bounds (the sleigh finale rides ~285 m out)
// eases home instead of teleporting.
export const KEEP_OUT = [
  // [x0, x1, z0, z1, height] — §1 footprints, expanded by MARGIN below
  [20, 30, -6, 2, 10],         // hero house (ridge 8.6 + chimney cap 9.95)
  // round 7 job 2: the two shop boxes corrected from the stale §1 plan to the
  // BUILT footprints (shacks.js: Pete's 4.6x4.2 at -27.4,-8.2; bait 3.9x3.8
  // at -21.9,-8.0)
  [-29.7, -25.1, -10.3, -6.1, 4.0], // Pete's Lobster Shack
  [-23.9, -20.0, -9.9, -6.1, 4.0],  // Bait & Tackle
  // the wharf deck + rails/lamps (wharf.js: x -22.35..-15.15, z -17.6..-36.15)
  [-22.4, -15.1, -36.2, -17.6, 2.8],
  // the three boats, hull + wheelhouse boxes from the live probe (masts are
  // thin spars, left out): KR stern-quarter east of the wharf, SEA LEGS
  // broadside, GOOD FORTUNE angled south-east
  [-15.1, -12.1, -31.7, -21.4, 3.0], // KATHLEEN ROSE
  [-16.3, -7.6, -42.4, -39.6, 2.8],  // SEA LEGS
  [3.8, 8.2, -43.8, -34.1, 2.9],     // GOOD FORTUNE
  [-13.7, -4.7, 0.5, 8.6, 9.5],   // house W (ridge 7.4, dormer apex 7.3 + chimney cap ~9.2)
  [-30, -21.9, -1.95, 6.7, 9.3],  // house GR (Greek Revival, ridge 7.8; r9: 3 m back, portico+steps front z −1.9)
  [-25.6, -19.8, 10.4, 20.0, 9.8], // house CW (captain's, ridge 7.9 + widow's-walk rail ~9.4; r12: 1 m west)
  [-19.1, -11.1, 13.6, 21.8, 9.4], // house GM (gambrel; r9: 4 m back + 1.5 m west, r12: 1 m further west, ridge 8.7 + chimney top ~9.4)
  [16.4, 18.4, -9.9, -4.9, 1.9],  // the pickup in the yard between them
  [5.1, 14.1, -4.3, 3.7, 8.6],    // house E1 (ridge 7.6, chimney cap ~8.4)
  [11.4, 20.4, 8.9, 17.0, 11],    // house E2 (ridge 9.9, chimney cap ~10.8; r9: 1.8 m west + 2 m back)
  [20.6, 27.4, 17.1, 25.5, 10.0], // house NF (brown farmhouse; r9 job 2: ridge 9.4 + chimney cap ~9.5)
  [-5, 5, 15, 29, 16],         // church (steeple over 16)
  // the east point (round 12 job 2): ledge x 29.5..42, z −27..−16.5; tower
  // rod tops out ~15.6 (defs.js DOME), so the keep-out clears the whole point
  [29.5, 42, -27, -16.5, 15.5],
];
const MARGIN = 1.0;          // stand-off around every keep-out
const MIN_Y = 0.7;           // ground y=0, water y=-0.45
export const TOWN_SOUTH = 32; // "edge of town" is z=29 (§1)
const MAX_EASE = 30;         // m/s — how fast an out-of-bounds camera returns

export function applyFreeLimits(camera, dt) {
  const p = camera.position;
  let x = THREE.MathUtils.clamp(p.x, -195, 195);
  let y = Math.max(p.y, MIN_Y);
  // harbour-side at EVERY altitude: the old high-altitude exception let the
  // free camera fly south over the town and up to the moon, which read as
  // "walking up to it". An out-of-bounds handoff (the sleigh finale ends
  // high and south) eases home under MAX_EASE instead of snapping, and
  // main.js fades the exit onto the village vantage when that happens.
  let z = THREE.MathUtils.clamp(p.z, -330, TOWN_SOUTH);
  // push out of any building box we're inside of (below its roofline),
  // along the axis of least penetration
  for (const [x0, x1, z0, z1, h] of KEEP_OUT) {
    if (y > h + 0.5) continue;
    const ax0 = x0 - MARGIN, ax1 = x1 + MARGIN;
    const az0 = z0 - MARGIN, az1 = z1 + MARGIN;
    if (x <= ax0 || x >= ax1 || z <= az0 || z >= az1) continue;
    const dxEdge = Math.min(x - ax0, ax1 - x);
    const dzEdge = Math.min(z - az0, az1 - z);
    if (dxEdge <= dzEdge) x = x - ax0 < ax1 - x ? ax0 : ax1;
    else z = z - az0 < az1 - z ? az0 : az1;
  }
  // ease the camera toward the allowed region, capped at MAX_EASE m/s so a
  // drag stops smoothly at a bound and an out-of-bounds handoff glides home
  const dx = x - p.x, dy = y - p.y, dz = z - p.z;
  const len = Math.hypot(dx, dy, dz);
  if (len > 1e-6) {
    const step = Math.min(len, MAX_EASE * dt);
    p.x += (dx / len) * step;
    p.y += (dy / len) * step;
    p.z += (dz / len) * step;
  }
}

// Round 24 step 3b: the exit decision. True when a hand-back pose — the
// camera where a cinematic shot left it, aimed at controls.target — sits
// outside the free-camera limits (harbour side, polar >= 1.13, distance
// <= 95, azimuth cone PI ± 0.87 around the sea direction), so toggleCam
// fades onto the village view instead of handing back in place. Same
// arithmetic as the OrbitControls limits set in main.js.
export function outsideFreeLimits(position, target) {
  const dx = position.x - target.x;
  const dy = position.y - target.y;
  const dz = position.z - target.z;
  const len = Math.hypot(dx, dy, dz);
  if (len > 95) return true;
  if (Math.acos(THREE.MathUtils.clamp(dy / len, -1, 1)) < 1.13) return true;
  if (dz >= 0) return true;
  return Math.atan2(Math.abs(dx), -dz) > 0.87;
}

// The lenses, as the picture's height in degrees. The shots were framed with
// a wide 55; a longer lens from further back (applyLens) keeps the same frame
// and gives the calm perspective of a real photograph: houses keep their
// proportions, hills and moon stand larger behind them. The shots close
// between the boats, out to sea and with the sleigh stay wide.
export const LENS = { free: 42, postcard: 42, hero: 50, lighthouse: 50, row: 55, street: 55, dock: 55, coast: 55, sleigh: 55 };
const CLOSER = { postcard: 0.92 }; // a step nearer: less empty water in front
const FRAMED = Math.tan(27.5 * Math.PI / 180);
export function applyLens(camera, name, pos, look) {
  const fov = LENS[name] || 55;
  const back = FRAMED / Math.tan(fov * Math.PI / 360) * (CLOSER[name] || 1);
  if (fov !== 55) pos.sub(look).multiplyScalar(back).add(look);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
}
// free camera: whatever lens the shot had eases to the free one
export function easeLens(camera, dt) {
  const d = LENS.free - camera.fov;
  if (d === 0) return;
  camera.fov = Math.abs(d) < 0.02 ? LENS.free : camera.fov + d * Math.min(1, dt * 1.5);
  camera.updateProjectionMatrix();
}

export function createCinematic({
  camera, controls,
  getSleighPos = () => null,
  getSleighProgress = () => 1,
  lean = null, // round 24 step 4: optional drag-lean; cuts keep it (it lives in lean.js)
  getPlan = () => null, // round 34: the running song's camera plan (musicShow.cameraPlan)
}) {
  let active = false;
  let queue = []; // shot index sequence; empty = round-robin
  let current = null;
  let shotT = 0;
  // Round 34: plan state — `planned` is the plan shot on screen, planT counts
  // how long the current plan shot has been current (the sleigh grace), and
  // guardT is the launch guard main.js sets when a rocket leaves.
  let planned = null;
  let planShot = null;
  let planT = 0;
  let guardT = 0;
  let resting = false, locked = null, lockT = 0; // another mode has the camera; one shot is held

  const ctx = { pos: new THREE.Vector3(), look: new THREE.Vector3(), sleigh: null, progress: 1 };
  const smoothedLook = new THREE.Vector3(0, 4, 0);
  let freshCut = false; // first frame of a new shot: copy the look, don't ease

  function begin(name) {
    current = name === 'sleigh' ? SLEIGH_SHOT : SHOTS.find((s) => s.name === name);
    if (!current) return false;
    shotT = 0;
    freshCut = true;
    return true;
  }

  function nextRandom() {
    // pick a different shot than the current one; noRotate shots (the hero
    // close-up) only ever play via an explicit cut
    let s;
    do {
      s = SHOTS[(Math.random() * SHOTS.length) | 0];
    } while ((current && s.name === current.name) || s.noRotate);
    current = s;
    shotT = 0;
    freshCut = true;
  }

  let everStarted = false;
  function toggle() {
    active = !active;
    controls.enabled = !active;
    planned = null; // round 34: a hand-off leaves the plan; it re-engages next update
    planShot = null;
    if (!active) {
      // hand back to orbit: keep the camera where it is, aim where we looked.
      // No controls.update() here (round 24 step 3b): the animation loop runs
      // it — and must not while the exit fade is up — and update() would yank
      // an out-of-limits camera into the free limits before toggleCam can
      // decide to fade onto the village view instead.
      controls.target.copy(smoothedLook);
    } else if (!everStarted) {
      // the viewer's first picture is the postcard (SHOTS[0]), not a coin flip
      everStarted = true;
      begin(SHOTS[0].name);
    } else {
      nextRandom();
    }
    return active;
  }

  function cut(name) {
    if (!active || resting || locked) return;
    begin(name) || nextRandom();
  }

  // Round 34: main.js guards the camera for `seconds` after a launch — while
  // the guard is up the plan may not cut away from a shot that frames the
  // bursts (postcard/coast) to one that doesn't.
  function guard(seconds) { guardT = seconds; }

  // Hold one view: the shot goes slowly there and back, whatever the song does.
  function lock(name) { if (name === locked) return; locked = name; lockT = 0; planned = planShot = null; if (name) begin(name); }
  // Another mode takes the camera, or gives it back; on or off stays as it was.
  function rest(on) {
    resting = on;
    controls.enabled = !on && !active;
    planned = planShot = null; freshCut = true;
  }

  function update(dt) {
    if (!active || resting) return;
    shotT += dt;
    if (guardT > 0) guardT -= dt;
    ctx.sleigh = getSleighPos();
    ctx.progress = getSleighProgress();
    // Round 34: with a plan the plan drives the cuts — the timer at the end
    // never calls nextRandom while one is in play.
    const plan = locked ? null : getPlan();
    if (plan) {
      let s = plan.shots[0];
      for (const x of plan.shots) if (x.t <= plan.time) s = x;
      if (s !== planShot) { planShot = s; planT = 0; }
      planT += dt;
      const riding = !!current && current.follow && ctx.sleigh !== null;
      if (riding && s.name === 'sleigh') planned = s;
      // hold: keep the current shot while riding the sleigh (the launch cut
      // owns that moment) and while the guard is up and the plan asks for a
      // shot that does not frame the burst volume.
      const hold = (riding && (!planned || planned.name !== 'sleigh')) ||
        (guardT > 0 && s.name !== 'postcard' && s.name !== 'coast' && s.name !== 'sleigh');
      if (s !== planned && !hold) {
        if (s.name === 'sleigh') {
          // main.js's launch cut brings the sleigh in; if he hasn't shown in
          // 0.3 s and isn't riding, the postcard stands in for him.
          if (planT >= 0.3) { begin('postcard'); planned = s; }
        } else {
          begin(s.name);
          planned = s;
        }
      }
    }
    if (locked && (!current || current.name !== locked)) begin(locked);
    if (!current) return;
    // Progress: the plan's own clock drives a planned shot (reversed when the
    // shot is flipped); the sleigh ride runs on the flight; an explicit cut
    // or a guard hold runs on the old shotT timer.
    let p;
    if (current.follow) p = ctx.progress;
    else if (plan && planned && planned === planShot && current.name === planShot.name) {
      p = Math.min(1, Math.max(0, (plan.time - planned.t) / (planned.end - planned.t)));
      if (planned.flip) p = 1 - p;
    } else if (locked) { lockT += dt; p = 0.5 - 0.5 * Math.cos(lockT * Math.PI / 40); }
    else p = Math.min(1, shotT / current.dur);
    const e = locked ? p : smooth(p);
    const ok = current.run(e, ctx);
    if (current.follow && !ok) {
      current = null; // sleigh gone mid-shot → cut away
      planned = null;
      if (plan) return; // the plan takes it from here (postcard after its grace)
      nextRandom();
      return;
    }
    if (lean) lean.applyToShot(current.name, ctx);
    applyLens(camera, current.name, ctx.pos, ctx.look);
    camera.position.copy(ctx.pos);
    // the look-at eases between moments within a shot, but on the first frame
    // of a new shot it snaps: the position already jumped, and easing the aim
    // would swing the view across the old shot for half a second
    if (freshCut) { smoothedLook.copy(ctx.look); freshCut = false; }
    else smoothedLook.lerp(ctx.look, Math.min(1, dt * 8));
    camera.lookAt(smoothedLook);
    if (!plan && !locked && p >= 1) nextRandom();
  }

  return {
    toggle, cut, update, guard, lock, rest,
    get active() { return active && !resting; },
    get resting() { return resting; }, get locked() { return locked; },
    get shot() { return current ? current.name : null; },
    get look() { return smoothedLook; }, // round 39: the lens focuses on it
  };
}