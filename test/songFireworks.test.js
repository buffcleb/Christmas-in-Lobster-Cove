// Per-song firework check. Run with: npm run check
//
// Every song in the playlist must launch at least 6 fireworks, spread across
// the song (not clustered in one stretch) and timed to its strongest moments.
//
// Method: for each song, fast-forward the light clock to ~99.5% so the whole
// song's onsets are consumed, then read musicShow.launches — the per-song
// record of { t: song-time of the triggering onset, s: its strength }.
// Fails if any song launches fewer than 6, if launches don't span the song,
// or if they aren't tied to strong onsets. The server and browser are always
// closed at the end.
import { spawn } from 'node:child_process';
import net from 'node:net';
import { chromium } from 'playwright';

const ROOT = new URL('..', import.meta.url).pathname;

const MIN_LAUNCHES = 6;        // per song
const MIN_SPAN = 0.5;          // launches must cover >= 50% of the song
const STRONG_FRAC = 0.20;      // "strong onset" = top 20% of the song's onsets
const STRONG_SHARE = 0.70;     // >= 70% of launches must be on strong onsets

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
    if (!res.ok) throw new Error(`manifest.json missing (HTTP ${res.status})`);
    const manifest = await res.json();
    if (!Array.isArray(manifest) || manifest.length === 0) throw new Error('manifest is empty');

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

    // The app must record per-song firework launches for measurement.
    const hasApi = await page.evaluate(() => Array.isArray(window.__show.musicShow.launches));
    if (!hasApi) throw new Error('window.__show.musicShow.launches is not available — cannot measure per-song launches');

    for (let i = 0; i < manifest.length; i++) {
      const song = manifest[i];
      await page.waitForFunction(
        (id) => window.__show.musicPlayer.playing === true && window.__show.musicShow.current?.id === id,
        song.id,
        { timeout: 20_000 },
      ).catch(() => {
        problems.push(`song ${song.id} never started playing`);
      });

      // Jump the light clock to ~99.5% so every onset of the song is consumed.
      const data = await page.evaluate(async () => {
        const mp = window.__show.musicPlayer;
        const a = mp.analysis;
        const dur = a ? a.duration : 0;
        if (!dur) return { error: 'no analysis duration' };
        mp.startAt -= Math.max(0, dur * 0.995 - mp.time()); // time() returns seconds
        await new Promise((r) => setTimeout(r, 700)); // let frames consume the onsets
        return {
          dur,
          launches: window.__show.musicShow.launches,
          onsets: (a.onsets || []).map((o) => o.s),
        };
      });
      try {
        if (data.error) { problems.push(`song ${song.id}: ${data.error}`); continue; }

        const { dur, launches, onsets } = data;
        const strengths = [...onsets].sort((x, y) => y - x);
        const strongCut = strengths.length ? strengths[Math.floor(strengths.length * STRONG_FRAC)] : Infinity;

        if (launches.length < MIN_LAUNCHES) {
          problems.push(`"${song.id}": launched ${launches.length} fireworks, need at least ${MIN_LAUNCHES}`);
          continue;
        }
        // Spread: launches must cover at least half the song and appear in both halves.
        const ts = launches.map((l) => l.t).filter((t) => Number.isFinite(t));
        const span = ts.length ? Math.max(...ts) - Math.min(...ts) : 0;
        const firstHalf = ts.some((t) => t < dur / 2);
        const secondHalf = ts.some((t) => t >= dur / 2);
        if (span < MIN_SPAN * dur) {
          problems.push(`"${song.id}": launches cluster in ${span.toFixed(0)}s of a ${dur.toFixed(0)}s song (need >= ${(MIN_SPAN * dur).toFixed(0)}s of spread)`);
        }
        if (!firstHalf || !secondHalf) {
          problems.push(`"${song.id}": launches missing from ${!firstHalf ? 'the first' : 'the second'} half of the song`);
        }
        // Timing: launches must ride strong onsets (entries without an onset,
        // e.g. the finale volley, are exempt from the share check).
        const timed = launches.filter((l) => l.s != null);
        const strong = timed.filter((l) => l.s >= strongCut);
        if (timed.length && strong.length / timed.length < STRONG_SHARE) {
          problems.push(`"${song.id}": only ${strong.length}/${timed.length} launches ride strong onsets (need >= ${Math.round(STRONG_SHARE * 100)}%)`);
        }
      } finally {
        // always advance to the next song, even when a check above bails out
        if (i < manifest.length - 1) await page.keyboard.press('n');
      }
    }

    if (problems.length) {
      console.error(`per-song fireworks check FAILED (${problems.length} problem(s)):`);
      for (const p of problems) console.error(`  - ${p}`);
      process.exitCode = 1;
    } else {
      console.log(`per-song fireworks check passed: all ${manifest.length} songs launch >= ${MIN_LAUNCHES} fireworks, spread across each song on its strongest moments`);
    }
  } catch (err) {
    console.error(`per-song fireworks check FAILED: ${err.message}`);
    if (serverLog) console.error(`server output:\n${serverLog}`);
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
}

main();