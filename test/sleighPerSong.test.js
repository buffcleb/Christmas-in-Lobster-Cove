// Behaviour check: the sleigh launches near the end of EVERY song, not just
// the last one. Run with: npm run check
//
// Starts server.js on a free port, opens the page in headless Chromium, starts
// the show, and waits for the first song to play. That song must not be the
// last track in the manifest; we then shorten the loaded analysis duration so
// the player reports the song as already in its final stretch, and expect
// Santa's sleigh to take flight (window.__show.sleigh.flying). Fails if:
//   - the first song is the last track (the check would be vacuous)
//   - the sleigh never launches while the song reports its final stretch
//   - any console/page error occurs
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
    const res = await fetch(`http://127.0.0.1:${port}/assets/analysis/manifest.json`);
    const manifest = res.ok ? await res.json() : [];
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

    // The check only means something if the song that is about to "end" is
    // NOT the last track of the show.
    const song1 = await page.evaluate(() => ({
      id: window.__show.musicShow.current?.id ?? null,
      title: window.__show.musicShow.current?.title ?? null,
    }));
    const idx = manifest.findIndex((m) => m.id === song1.id);
    if (manifest.length < 2 || idx < 0 || idx === manifest.length - 1) {
      problems.push(`first song "${song1.title}" (${song1.id}) is the last of ${manifest.length} track(s); need a non-final first song to test`);
    }

    // Fast-forward: shrink the loaded analysis duration so the player's own
    // poll() reports the song as already in its final stretch (progress > 0.78)
    // without waiting out the real recording.
    await page.evaluate(() => {
      const p = window.__show.musicPlayer;
      const t = Math.max(0.05, p.time());
      p.analysis.duration = t / 0.85;
    });

    // The sleigh must take flight near the end of this non-final song.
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
      problems.push(`the sleigh never launched near the end of "${song1.title}" (not the last track)`);
    }

    if (problems.length) {
      console.error('check FAILED:');
      for (const p of problems) console.error(`  - ${p}`);
      process.exitCode = 1;
    } else {
      console.log(`check passed: the sleigh launched near the end of the non-final song "${song1.title}"`);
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