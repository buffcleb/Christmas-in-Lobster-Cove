// Firework flight check. Run with: npm run check
//
// With the cinematic camera on, during a NORMAL song (not the finale):
//   - every rocket must burst within 3 seconds of launch (no hovering, no waiting)
//   - every burst must land inside the camera's view
// Fails on any console/page error, missing flight data, over-long flights,
// or bursts outside the camera frustum. The server and browser are always
// closed at the end.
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

const MIN_FLIGHTS = 6;      // deterministic triggers + whatever the song fires
const MAX_FLIGHT_S = 3.0;   // launch → burst budget
const SAMPLE_BUDGET_MS = 25_000;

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
    page.on('response', (res) => {
      if (res.url().endsWith('/favicon.ico')) return;
      if (res.status() >= 400) problems.push(`missing file: HTTP ${res.status()} ${res.url()}`);
    });

    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#startBtn', { timeout: 10_000 });
    await page.click('#startBtn');

    // Cinematic camera auto-starts with the show; the first song must play.
    await page.waitForFunction(
      () => window.__show?.musicPlayer?.playing === true && window.__show?.cinematic?.active === true,
      null,
      { timeout: 25_000 },
    );

    // The fix must expose per-flight records for measurement.
    const hasApi = await page.evaluate(() => Array.isArray(window.__show.fireworks.flights));
    if (!hasApi) throw new Error('window.__show.fireworks.flights is not available — cannot measure flights');

    // Fast-forward to ~50% of a NORMAL song (finale zone starts at 0.78).
    const ff = await page.evaluate(() => {
      const mp = window.__show.musicPlayer;
      const dur = mp.analysis ? mp.analysis.duration : 0;
      if (!dur) return { error: 'no analysis duration' };
      mp.startAt -= Math.max(0, dur * 0.5 - mp.time()); // time() returns seconds
      return { dur, progress: Math.min(1, Math.max(0, mp.time() / dur)) };
    });
    if (ff.error) throw new Error(ff.error);
    if (ff.progress > 0.75) throw new Error(`fast-forward landed at progress ${ff.progress.toFixed(2)} (finale zone)`);

    // Launch a known set of rockets during the song, plus whatever strong
    // onsets fire on their own; all must obey the same rules.
    await page.evaluate(() => {
      const fw = window.__show.fireworks;
      for (let i = 0; i < 8; i++) {
        setTimeout(() => fw.rocket((Math.random() - 0.5) * 20, 4 + Math.random() * 8), i * 250);
      }
    });

    // Collect flights until we have enough samples or run out of budget.
    const deadline = Date.now() + SAMPLE_BUDGET_MS;
    let flights = [];
    while (Date.now() < deadline) {
      flights = await page.evaluate(() => window.__show.fireworks.flights);
      if (flights.length >= MIN_FLIGHTS) break;
      await page.waitForTimeout(500);
    }

    if (flights.length < MIN_FLIGHTS) {
      problems.push(`expected at least ${MIN_FLIGHTS} rocket flights, observed ${flights.length}`);
    }
    for (const f of flights) {
      const flightS = f.t1 - f.t0;
      if (flightS > MAX_FLIGHT_S) {
        problems.push(`flight hovered/waited: ${flightS.toFixed(2)}s launch→burst at (${f.x.toFixed(1)}, ${f.y.toFixed(1)}, ${f.z.toFixed(1)})`);
      }
      if (f.ndcX == null || f.ndcY == null) {
        problems.push(`flight record missing camera projection: ${JSON.stringify(f)}`);
      } else if (Math.abs(f.ndcX) > 1 || Math.abs(f.ndcY) > 1) {
        problems.push(`burst outside camera view: NDC (${f.ndcX.toFixed(2)}, ${f.ndcY.toFixed(2)}) at (${f.x.toFixed(1)}, ${f.y.toFixed(1)}, ${f.z.toFixed(1)})`);
      }
    }

    const camStillOn = await page.evaluate(() => window.__show.cinematic.active);
    if (!camStillOn) problems.push('cinematic camera turned off mid-test');

    if (problems.length) {
      console.error(`fireworks check FAILED (progress ${ff.progress.toFixed(2)}, ${flights.length} flights):`);
      for (const p of problems) console.error(`  - ${p}`);
      process.exitCode = 1;
    } else {
      const longest = Math.max(...flights.map((f) => f.t1 - f.t0)).toFixed(2);
      console.log(`fireworks check passed: ${flights.length} flights in a normal song, longest ${longest}s, all bursts in view`);
    }
  } catch (err) {
    console.error(`fireworks check FAILED: ${err.message}`);
    if (serverLog) console.error(`server output:\n${serverLog}`);
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
}

main();