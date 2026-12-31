// Behaviour check: the start screen lists N as the key for the next song,
// alongside C, M and F. Run with: npm run check
//
// Starts server.js on a free port, opens the page in headless Chromium and
// reads the start overlay's key hints. Fails if:
//   - there is no key hint for N on the start screen
//   - the N hint does not say it starts/plays the next song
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

    // Collect the key hints shown on the start screen (the <kbd> keys and
    // their surrounding label text) before the show starts.
    const hints = await page.evaluate(() => {
      const overlay = document.getElementById('overlay');
      const kbds = [...overlay.querySelectorAll('kbd')];
      return kbds.map((k) => {
        // Key text like "N", plus a bit of trailing text for its label.
        const label = k.nextSibling?.textContent?.trim() ?? '';
        return { key: k.textContent.trim(), label };
      });
    });

    const keys = hints.map((h) => h.key);
    for (const expected of ['C', 'M', 'F']) {
      if (!keys.includes(expected)) {
        problems.push(`start screen no longer lists key ${expected} (found: ${keys.join(', ') || 'none'})`);
      }
    }

    const nHint = hints.find((h) => h.key === 'N');
    if (!nHint) {
      problems.push(`start screen does not list N as a key (found: ${keys.join(', ') || 'none'})`);
    } else if (!/next song/i.test(nHint.label)) {
      problems.push(`the N hint on the start screen does not mention the next song (label: "${nHint.label}")`);
    }

    if (problems.length) {
      console.error('check FAILED:');
      for (const p of problems) console.error(`  - ${p}`);
      process.exitCode = 1;
    } else {
      console.log(`check passed: start screen lists keys ${keys.join(', ')} including N for the next song`);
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