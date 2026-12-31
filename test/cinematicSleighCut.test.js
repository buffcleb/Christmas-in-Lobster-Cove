// Behaviour check: with the cinematic camera on, the camera cuts to the
// sleigh when it launches. Run with: npm run check
//
// Starts server.js on a free port, opens the page in headless Chromium, starts
// the show and waits for the first song to play (the cinematic camera turns on
// by itself with the show). We then shorten the loaded analysis duration so the
// player reports the song as already in its final stretch, which launches
// Santa's sleigh. From the moment the sleigh is flying we sample the camera
// through the flight and fail if:
//   - the cinematic camera is not actually on (the check would be vacuous)
//   - the camera never cuts to the sleigh shot
//   - the camera never gets close enough to the sleigh to be framing it
//     (the sleigh flies far above and behind the house, so a camera that stays
//     on the house is hundreds of units away)
// The server and browser are always closed at the end.
import { spawn } from 'node:child_process';
import net from 'node:net';
import { chromium } from 'playwright';

const ROOT = new URL('..', import.meta.url).pathname;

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

    // The first song must actually start playing.
    await page.waitForFunction(
      () => window.__show?.musicPlayer?.playing === true,
      null,
      { timeout: 25_000 },
    );

    // The cinematic camera must be on for this check to mean anything. The
    // show turns it on at start; turn it on explicitly if it is somehow off.
    let camActive = await page.evaluate(() => window.__show.cinematic.active);
    if (!camActive) {
      await page.click('#camBtn');
      camActive = await page.evaluate(() => window.__show.cinematic.active);
    }
    if (!camActive) {
      problems.push('the cinematic camera could not be turned on; cannot test the sleigh cut');
    }

    // Fast-forward: shrink the loaded analysis duration so the player's own
    // poll() reports the song as already in its final stretch, which launches
    // the sleigh without waiting out the real recording.
    await page.evaluate(() => {
      const p = window.__show.musicPlayer;
      const t = Math.max(0.05, p.time());
      p.analysis.duration = t / 0.85;
    });

    // The sleigh must take flight.
    let launched = true;
    try {
      await page.waitForFunction(
        () => window.__show.sleigh.flying === true,
        null,
        { timeout: 20_000 },
      );
    } catch {
      launched = false;
    }
    if (!launched) {
      problems.push('the sleigh never launched, so there is nothing to cut to');
    } else {
      // Sample the camera through the flight: it must cut to the sleigh and
      // stay close enough to frame it (the sleigh shot rides beside it, a few
      // score units away; a camera left on the house is hundreds away).
      const sample = await page.evaluate(async () => {
        const s = window.__show;
        let sawSleighShot = false;
        let minDist = Infinity;
        const t0 = performance.now();
        while (performance.now() - t0 < 5_000 && s.sleigh.flying) {
          if (s.cinematic.shot === 'sleigh') sawSleighShot = true;
          const d = s.camera.position.distanceTo(s.sleigh.group.position);
          if (d < minDist) minDist = d;
          await new Promise((r) => setTimeout(r, 100));
        }
        return { sawSleighShot, minDist };
      });
      if (!sample.sawSleighShot) {
        problems.push(
          'with the cinematic camera on, it never cut to the sleigh when the sleigh launched',
        );
      } else if (!(sample.minDist < 60)) {
        problems.push(
          `the camera cut to the sleigh but never framed it ` +
          `(closest approach was ${sample.minDist.toFixed(1)} units away)`,
        );
      }
    }

    if (problems.length) {
      console.error('check FAILED:');
      for (const p of problems) console.error(`  - ${p}`);
      process.exitCode = 1;
    } else {
      console.log('check passed: with the cinematic camera on, the camera cut to the sleigh when it launched');
    }
  } catch (err) {
    console.error(`check FAILED: ${err.message}`);
    if (serverLog) console.error(`server output:\n${serverLog}`);
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
}

main();