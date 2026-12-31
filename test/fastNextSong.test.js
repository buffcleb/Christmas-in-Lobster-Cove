// Behaviour check: pressing N three times quickly moves forward three songs,
// even while a song is still loading. Run with: npm run check
//
// Starts server.js on a free port, opens the page in headless Chromium,
// starts the show, waits for the first song to play, then presses N three
// times in quick succession (the presses land while the next songs are still
// loading). Fails if:
//   - the show does not end up playing the fourth song in the manifest
//     (i.e. skips were dropped while a song was loading)
//   - the HUD song title does not reflect that fourth song
//   - more than one song is ever audible at the same time (overlap), or the
//     fourth song never becomes audible
// "Audible" is measured by wrapping AudioBufferSourceNode so we can count
// sources that have been started and not yet stopped at any instant.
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

    // Track every AudioBufferSourceNode so we can tell whether two songs
    // ever sound at the same time.
    await page.addInitScript(() => {
      window.__audioDebug = { sources: [] };
      const sources = window.__audioDebug.sources;
      const Ctor = window.AudioContext || window.webkitAudioContext;
      const orig = Ctor.prototype.createBufferSource;
      Ctor.prototype.createBufferSource = function () {
        const src = orig.call(this);
        const rec = { ctx: this, started: false, startedAt: 0, stopped: false, stoppedAt: 0 };
        const os = src.start.bind(src);
        const ost = src.stop.bind(src);
        src.start = (...args) => { rec.started = true; rec.startedAt = args[0] ?? 0; return os(...args); };
        src.stop = (...args) => { rec.stopped = true; rec.stoppedAt = args[0] ?? 0; return ost(...args); };
        sources.push(rec);
        return src;
      };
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

    const song1 = await page.evaluate(() => ({
      id: window.__show.musicShow.current?.id ?? null,
      title: window.__show.musicShow.current?.title ?? null,
      hud: document.getElementById('songTitle').textContent,
    }));
    const idx = manifest.findIndex((m) => m.id === song1.id);
    if (idx < 0 || idx + 3 >= manifest.length) {
      problems.push(`cannot test rapid skipping: first song "${song1.id}" does not have three tracks after it`);
    } else {
      const target = manifest[idx + 3];

      // Press N three times quickly. Each press lands while the next song is
      // still loading, so all three skips must still count.
      await page.keyboard.press('n');
      await new Promise((r) => setTimeout(r, 50));
      await page.keyboard.press('n');
      await new Promise((r) => setTimeout(r, 50));
      await page.keyboard.press('n');

      let reached = true;
      try {
        await page.waitForFunction(
          (targetId) => window.__show.musicPlayer.playing === true &&
            window.__show.musicShow.current?.id === targetId,
          target.id,
          { timeout: 30_000 },
        );
      } catch {
        reached = false;
        const now = await page.evaluate(() => window.__show.musicShow.current?.id ?? null);
        const playing = await page.evaluate(() => window.__show.musicPlayer.playing);
        problems.push(
          `pressing N three times quickly did not reach the fourth song ` +
          `"${target.id}" starting from "${song1.id}" (now on "${now}", playing=${playing})`,
        );
      }

      if (reached) {
        // The HUD title must reflect the fourth song.
        const expectedHud = `♪ ${target.title.replace(/^\d+[\s._-]*/, '')}`;
        const hud = await page.evaluate(() => document.getElementById('songTitle').textContent);
        if (hud !== expectedHud) {
          problems.push(`HUD song title after three rapid N presses is "${hud}", expected "${expectedHud}"`);
        }
      }
    }

    // Only one song is ever playing: sample the audible song sources through
    // the skips and while the fourth song plays. No overlap allowed, and the
    // final song must be audible.
    const countAudible = () => page.evaluate(() => window.__audioDebug.sources.filter((r) =>
      r.started && r.startedAt <= r.ctx.currentTime && (!r.stopped || r.stoppedAt > r.ctx.currentTime),
    ).length);
    let maxAudible = 0;
    const deadline = Date.now() + 8_000;
    while (Date.now() < deadline) {
      maxAudible = Math.max(maxAudible, await countAudible());
      await new Promise((r) => setTimeout(r, 100));
    }
    const finalAudible = await countAudible();
    if (maxAudible > 1) {
      problems.push(`${maxAudible} songs were audible at the same time`);
    }
    if (finalAudible < 1) {
      problems.push('no song is audible after pressing N three times quickly');
    }

    if (problems.length) {
      console.error('check FAILED:');
      for (const p of problems) console.error(`  - ${p}`);
      process.exitCode = 1;
    } else {
      console.log(`check passed: three rapid N presses moved from "${song1.title}" forward three songs to the next-next-next track`);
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