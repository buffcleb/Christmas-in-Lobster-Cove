// Smoke check for the Christmas in Lobster Cove. Run with: npm run check
//
// Starts server.js on a free port, opens the page in headless Chromium,
// clicks "Start the Show", and fails if:
//   - any console error, page error, or failed/404 request occurs
//     (browser-generated /favicon.ico requests are ignored)
//   - the first song does not start playing
//   - the scene does not contain 5 PointLights (1 porch + 4 wash)
// The server and browser are always closed at the end.
import { spawn } from 'node:child_process';
import net from 'node:net';
import { chromium } from 'playwright';

const ROOT = new URL('..', import.meta.url).pathname;
const HARD_LIMIT_MS = 55_000; // spec: finish in under a minute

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
  const t0 = Date.now();
  try {
    await waitForServer(port);
    browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu'] });
    const page = await browser.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') problems.push(`console error: ${msg.text()}`);
    });
    page.on('pageerror', (err) => problems.push(`page error: ${err.message}`));
    page.on('response', (res) => {
      const url = res.url();
      if (url.endsWith('/favicon.ico')) return; // browser auto-request, not a project file
      if (res.status() >= 400) problems.push(`missing file: HTTP ${res.status()} ${url}`);
    });
    page.on('requestfailed', (req) => {
      if (req.url().endsWith('/favicon.ico')) return;
      problems.push(`request failed: ${req.url()} (${req.failure()?.errorText || 'unknown'})`);
    });

    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#startBtn', { timeout: 10_000 });
    await page.click('#startBtn');

    // The first song must actually start playing.
    await page.waitForFunction(
      () => window.__show?.musicPlayer?.playing === true,
      null,
      { timeout: 25_000 },
    );

    // The scene must hold 5 PointLights (porch + 4 wash).
    const pointLights = await page.evaluate(() => {
      let n = 0;
      window.__show.scene.traverse((o) => { if (o.isPointLight) n++; });
      return n;
    });
    if (pointLights !== 5) {
      problems.push(`expected 5 PointLights in scene, found ${pointLights}`);
    }

    const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
    if (problems.length) {
      console.error(`check FAILED (${elapsed}s):`);
      for (const p of problems) console.error(`  - ${p}`);
      process.exitCode = 1;
    } else {
      console.log(`check passed in ${elapsed}s: first song playing, 5 PointLights, console clean`);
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