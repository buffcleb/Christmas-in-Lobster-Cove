// The ways through the village, walked step by step as a visitor would
// (js/walk/). Run with: npm run check
//
// Fails if one cannot get from the first point of a route to the last: a gate
// too narrow, a snow bank across a path, stairs one cannot climb.
import { spawn } from 'node:child_process';
import net from 'node:net';
import { chromium } from 'playwright';

const ROOT = new URL('..', import.meta.url).pathname;
const freePort = () => new Promise((resolve, reject) => {
  const srv = net.createServer();
  srv.once('error', reject);
  srv.listen(0, '127.0.0.1', () => { const { port } = srv.address(); srv.close(() => resolve(port)); });
});
const problems = [], check = (ok, words) => { if (!ok) problems.push(words); };
const port = await freePort();
const server = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
let browser = null;
try {
  for (let i = 0; i < 50; i++) { try { await fetch(`http://127.0.0.1:${port}/`); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }
  browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu'] });
  const page = await browser.newPage();
  page.on('pageerror', (err) => problems.push(`page error: ${err.message}`));
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__show);
  await page.click('#startBtn');
  await page.waitForFunction(() => window.__show.musicPlayer.playing === true, null, { timeout: 25_000 });
  await page.keyboard.press('2');
  await page.waitForFunction(() => window.__show.experience.name === 'explore' && !window.__show.experience.busy);
  const stuck = await page.evaluate((routes) => {
    const { player } = window.__show.visit.walk, out = [];
    window.__show.renderer.setAnimationLoop(null); // people stand still, and so does the clock
    for (const [name, [start, ...rest]] of Object.entries(routes)) {
      player.place(start[0], start[1], 0);
      for (const [x, z] of rest) {
        let i = 0;
        for (; i < 2400 && Math.hypot(x - player.me.x, z - player.me.z) > 0.35; i++) {
          player.me.yaw = Math.atan2(player.me.x - x, player.me.z - z);
          player.update(1 / 60, { forward: 1, side: 0, turn: 0, look: 0, brisk: false });
        }
        if (i === 2400) { out.push(`${name}: stuck at ${player.me.x.toFixed(1)} ${player.me.z.toFixed(1)}, on the way to ${x} ${z}`); break; }
      }
    }
    return out;
  }, {
    'through the gate to West Lane': [[-19.2, -9], [-19, -7], [-17, 3.2], [-17, 8]],
    'red house to Main Street': [[-9.4, -4.6], [-2.2, -8.6], [0, -8.7]],
    'grey house to Main Street': [[9.5, -8], [2, -9.7], [0, -9.7]],
    'West Lane to Main Street': [[-12, 8.1], [0, 8.1]],
    'to the houses behind': [[0, 8], [15.9, 8], [20.8, 8.2], [23.6, 12], [24, 16.3]],
    'from them to the quay': [[16.2, 8], [15.1, -1.5], [14.8, -11.6]],
    'along the promenade': [[-25, -13.3], [-13, -13.3]],
    'up the stairs to the end of the wharf': [[-13.6, -14.75], [-18.75, -14.75], [-18.75, -19.2], [-19.6, -20.6], [-19.2, -33]],
    'and back': [[-19.2, -33], [-19.6, -20.6], [-18.75, -19.2], [-18.75, -14.75], [-13.6, -14.75]],
    'round to the front of the lighthouse': [[27, -13.6], [31.6, -14], [31.6, -17.8], [29.4, -17.8], [29.4, -24.9], [39.4, -24.9]],
    'to the lighthouse door': [[33.6, -24.9], [34.8, -23.3]],
    'and to the keeper\'s': [[34.8, -23.3], [32.3, -23.1]],
    'and back again': [[39.4, -24.9], [29.4, -24.9], [29.4, -17.8], [31.6, -17.8], [31.6, -13.6]],
  });
  problems.push(...stuck);
} finally {
  if (browser) await browser.close();
  server.kill();
}
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log('on foot: every way through the village is open');
