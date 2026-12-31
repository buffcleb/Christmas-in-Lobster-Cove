// Town burst check. Run with: npm run check
//
// Replaces burstVisibility.test.js + skyBursts.test.js.
// The firework burst volume (x -12..12, y 15..19, z -46..-38, over the outer
// harbor) must be visible from every town shot in the cinematic rotating
// list. For each shot: clear in-flight rockets, cut to the shot, freeze
// launch re-cuts (cinematic.cut is temporarily no-opped so the shot is not
// stolen mid-flight), launch 12 rockets, let them all burst, then every
// recorded burst (fireworks.flights) must be:
//   (a) in view        — its ndcX/ndcY are within [-1, 1],
//   (b) far away       — at least 20 m from the camera,
//   (c) unoccluded     — a raycast from the camera to the burst point hits
//                        nothing in env.occluders before the burst point.
// The server and browser are always closed at the end.
import { spawn } from 'node:child_process';
import net from 'node:net';
import { chromium } from 'playwright';

const ROOT = new URL('..', import.meta.url).pathname;

// The rotating shot list (js/camera.js SHOTS) that must frame the bursts.
// Keep in sync — with one documented exception: 'lighthouse' (round 28 step 6)
// is in the rotation but deliberately not framed here: it looks at the tower
// with the burst volume behind the camera, and every rocket launch cuts to the
// postcard anyway (main.js onLaunch) — the user's exemption for that shot.
// (postcard added, harbor dropped when it left the rotation)
const SHOTS = ['postcard', 'coast'];
const ROCKETS_PER_SHOT = 12;
const LAUNCH_STAGGER_MS = 100; // 12 rockets over 1.1 s
const BURST_WAIT_MS = 2600;    // longest flight is 1.8 s from the last launch
const CLEAR_WAIT_MS = 3000;    // max wait for in-flight rockets to clear
const MIN_DIST_M = 20;

// launch spots on the esplanade/street side (x, z) — deterministic, spread out
const SPOTS = [
  [-10, -12], [-4, -13], [2, -12], [8, -13], [-7, -10], [5, -11],
  [11, -12], [0, -14], [-12, -11], [6, -14], [-2, -12], [9, -10],
];

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

async function waitForServer(port, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/`);
      if (res.ok) return;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`server did not come up on port ${port}`);
}

async function main() {
  const problems = [];
  const port = await getFreePort();
  const server = spawn(process.execPath, ['server.js'], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let serverLog = '';
  server.stdout.on('data', (d) => { serverLog += d; });
  server.stderr.on('data', (d) => { serverLog += d; });

  let browser = null;
  try {
    await waitForServer(port);
    browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu'] });
    const page = await browser.newPage();
    page.on('console', (msg) => {
      if (msg.type() === 'error') problems.push(`console error: ${msg.text()}`);
    });
    page.on('pageerror', (err) => problems.push(`page error: ${err.message}`));

    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#startBtn', { timeout: 10_000 });
    await page.click('#startBtn');
    await page.waitForFunction(() => window.__show?.musicPlayer?.playing === true, null, { timeout: 25_000 });

    let totalChecked = 0;
    for (const shot of SHOTS) {
      // Set up the shot: cinematic on, previous rockets cleared, fresh flights.
      const setup = await page.evaluate(async ({ shot, clearWaitMs }) => {
        const s = window.__show;
        if (!s.cinematic.active) s.cinematic.toggle();
        const t0 = Date.now();
        while (s.fireworks.rockets.length > 0 && Date.now() - t0 < clearWaitMs) {
          await new Promise((r) => setTimeout(r, 100));
        }
        s.fireworks.flights.length = 0;
        // Round 34: freeze the plan — camera.js follows musicShow.cameraPlan
        // every frame, so without this the plan can replace the shot under
        // test and 'coast' would never really be tested.
        Object.defineProperty(s.musicShow, 'cameraPlan', { value: null, configurable: true });
        s.cinematic.cut(shot);
        return { shot: s.cinematic.shot };
      }, { shot, clearWaitMs: CLEAR_WAIT_MS });
      if (setup.shot !== shot) {
        problems.push(`could not cut to shot "${shot}" (got "${setup.shot}")`);
        continue;
      }

      const data = await page.evaluate(async ({ spots, staggerMs, burstWaitMs, minDistM }) => {
        const s = window.__show;
        const fw = s.fireworks;
        // freeze launch re-cuts: the shot under test must not be stolen
        // mid-flight by the onLaunch → 'postcard' policy or section cuts
        const realCut = s.cinematic.cut;
        s.cinematic.cut = () => {};
        try {
          spots.forEach(([x, z], i) => {
            setTimeout(() => fw.rocket(x, z), i * staggerMs);
          });
          // Round 34: a rocket's flight clock starts on the first frame that
          // sees it (t0 is null until the first update stamps it), so under
          // the ~1-2 fps frames this check gets in a parallel batch every
          // burst can land up to two frame-times late. The old fixed window
          // (launch span + burstWaitMs) was sized for the old launch-time
          // clock and intermittently read 10 of 12 bursts. Poll for all of
          // them instead, within a generous hard cap: the check still fails
          // if a burst never lands or frames badly.
          const deadline = performance.now() + (spots.length - 1) * staggerMs + burstWaitMs + 8_000;
          while (fw.flights.length < spots.length && performance.now() < deadline) {
            await new Promise((r) => setTimeout(r, 100));
          }

          const THREE = await import('three');
          const cam = s.camera;
          const origin = cam.position.clone();
          const occluders = s.env.occluders || [];
          const out = [];
          for (const f of fw.flights) {
            const target = new THREE.Vector3(f.x, f.y, f.z);
            const dir = target.clone().sub(origin);
            const dist = dir.length();
            const inView = f.ndcX !== null && Math.abs(f.ndcX) <= 1 && f.ndcY !== null && Math.abs(f.ndcY) <= 1;
            let hidden = false;
            if (dist >= 0.6 && occluders.length) {
              dir.normalize();
              const ray = new THREE.Raycaster(origin, dir, 0.1, dist - 0.5);
              hidden = ray.intersectObjects(occluders, true).length > 0;
            }
            out.push({
              x: f.x, y: f.y, z: f.z,
              ndcX: f.ndcX, ndcY: f.ndcY,
              inView, hidden, dist,
            });
          }
          return { flights: out, camShot: s.cinematic.shot };
        } finally {
          s.cinematic.cut = realCut;
        }
      }, { spots: SPOTS, staggerMs: LAUNCH_STAGGER_MS, burstWaitMs: BURST_WAIT_MS, minDistM: MIN_DIST_M });

      totalChecked += data.flights.length;
      if (data.flights.length < ROCKETS_PER_SHOT) {
        problems.push(`shot "${shot}": only ${data.flights.length} bursts recorded, expected >= ${ROCKETS_PER_SHOT}`);
      }
      for (const f of data.flights) {
        const at = `(${f.x.toFixed(1)}, ${f.y.toFixed(1)}, ${f.z.toFixed(1)})`;
        if (!f.inView) {
          problems.push(`shot "${shot}": burst at ${at} is not in view (ndc ${f.ndcX?.toFixed(2)}, ${f.ndcY?.toFixed(2)})`);
        }
        if (f.hidden) {
          problems.push(`shot "${shot}": burst at ${at} is hidden behind a structure in env.occluders`);
        }
        if (f.dist < MIN_DIST_M) {
          problems.push(`shot "${shot}": burst at ${at} is only ${f.dist.toFixed(1)} m from the camera (min ${MIN_DIST_M} m)`);
        }
      }
    }

    if (totalChecked === 0) {
      problems.push('no bursts were checked at all');
    }

    if (problems.length) {
      console.error(`town burst check FAILED (${problems.length} problem(s)):`);
      for (const p of problems.slice(0, 20)) console.error(`  - ${p}`);
      process.exitCode = 1;
    } else {
      console.log(`town burst check passed: all ${totalChecked} bursts across ${SHOTS.length} camera shots are in view, unoccluded and >= ${MIN_DIST_M} m away`);
    }
  } catch (err) {
    console.error(`town burst check FAILED: ${err.message}`);
    if (serverLog) console.error(`server output:\n${serverLog}`);
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
}

main();