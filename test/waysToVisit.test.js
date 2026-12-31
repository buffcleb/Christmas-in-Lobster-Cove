// The three ways to visit (js/experience/): the song and the village go on
// whatever the visitor chooses. Run with: npm run check
//
// Fails if switching restarts or stops the song, adds or loses anything in the
// scene, leaves keys or the pointer caught, forgets where one stood; if W does
// not walk or an arrow key changes the song on foot; if soft lights stop the
// music; or if a simulated walk ends in the harbour or in a wall.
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
  const on = (name) => page.waitForFunction((n) => window.__show.experience.name === n && !window.__show.experience.busy, name, { timeout: 15_000 });
  const state = () => page.evaluate(() => {
    const s = window.__show; let things = 0; s.scene.traverse(() => { things++; });
    return { things, song: s.musicShow.current.id, time: s.musicPlayer.time(), clock: s.audio.ctx.currentTime, playing: s.musicPlayer.playing, listening: s.visit.walk.input.listening, cinematic: s.cinematic.active };
  });
  await page.evaluate(() => { window.__source = window.__show.musicPlayer.source; });
  check(await page.evaluate(() => window.__show.experience.name) === 'show', 'the light show is not the first way to visit');
  const before = await state();

  for (let i = 0; i < 3; i++) for (const [key, name] of [['2', 'explore'], ['3', 'relax'], ['1', 'show']]) {
    await page.keyboard.press(key); await on(name);
    const s = await state();
    check(s.listening === (name === 'explore'), `walking keys ${s.listening ? 'still' : 'not'} listened to in ${name}`);
    check(s.cinematic === (name === 'show'), `cinematic camera ${s.cinematic ? 'on' : 'off'} in ${name}`);
  }
  for (const key of ['2', '3', '1', '2', '3', '2']) await page.keyboard.press(key); // faster than it can follow
  await on('explore');
  const after = await state();
  check(await page.evaluate(() => window.__source === window.__show.musicPlayer.source), 'the song was started again by a switch');
  check(after.playing && after.song === before.song, 'the song did not go on');
  check(Math.abs((after.time - before.time) - (after.clock - before.clock)) < 0.05, 'the song lost its place');
  check(after.things === before.things, `the scene went from ${before.things} to ${after.things} things`);

  // the keys go on working after a click in the menu, and after Escape closed the options
  const wake = () => page.evaluate(() => window.__show.songBar.wake());
  await page.evaluate(() => document.exitPointerLock()); // as Esc does; until then all clicks go to the picture
  await page.waitForFunction(() => !document.pointerLockElement);
  await wake(); await page.click('#modes button:nth-child(3)'); await on('relax');
  const view = await page.evaluate(() => window.__show.visit.relax.spot.id);
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction((id) => window.__show.visit.relax.spot.id !== id, view, { timeout: 5000 }).catch(() => problems.push('arrows are dead after a click in the menu'));
  await page.waitForFunction(() => !window.__show.experience.busy);
  await wake(); await page.click('#optionsBtn'); await page.keyboard.press('Escape');
  await page.keyboard.press('2');
  await on('explore').catch(() => problems.push('key 2 is dead after the options were closed'));

  const me = () => page.evaluate(() => ({ x: window.__show.visit.walk.player.me.x, z: window.__show.visit.walk.player.me.z }));
  await page.evaluate(() => window.__show.visit.walk.player.place(0, -13.4, Math.PI)); // up the street
  const a = await me();
  await page.keyboard.down('KeyW'); await page.waitForTimeout(1500); await page.keyboard.up('KeyW');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(600);
  const b = await me();
  check(b.z - a.z > 0.8 && b.z - a.z < 5, `W for 1.5 s walked ${(b.z - a.z).toFixed(2)} m`);
  check((await state()).song === before.song, 'an arrow key changed the song on foot');

  await page.keyboard.press('3'); await on('relax');
  await page.evaluate(() => window.__show.visit.prefs.set('steady', true));
  await page.waitForFunction(() => window.__show.musicShow.isCalm, null, { timeout: 5000 });
  check((await state()).playing, 'soft lights stopped the song');
  await page.keyboard.press('2'); await on('explore');
  check(await page.evaluate(() => !window.__show.musicShow.isCalm), 'soft lights stayed on after relaxing');
  const c = await me();
  check(Math.hypot(c.x - b.x, c.z - b.z) < 0.3, 'the place on foot was forgotten');

  const wrong = await page.evaluate(() => {
    const { player, ground } = window.__show.visit.walk, starts = [[0, -9], [14, -13], [-18.7, -30], [34, -17.6], [-14, 8], [24, -8], [0, 30], [-24, 26]];
    let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (let w = 0; w < 64; w++) {
      player.place(...starts[w % 8], rnd() * 6.28);
      const wish = { forward: 1, side: 0, turn: 0, look: 0, brisk: true };
      for (let i = 0; i < 1500; i++) {
        wish.turn = player.me.speed < 0.3 ? rnd() * 2 - 1 : (rnd() - 0.5) * 0.05;
        player.update(i % 40 ? 1 / 60 : 0.1, wish);
        const m = player.me;
        const wharf = m.x > -22.7 && m.x < -14.7, point = m.x > 28.6;
        if ((m.z < -15.9 && !wharf && !point) || m.y < -0.3 || !(ground.room(m.x, m.z) > 0.1)) return [m.x, m.y, m.z].map((v) => v.toFixed(2)).join(' ');
      }
    }
    return null;
  });
  check(!wrong, `a walk went wrong at ${wrong}`);
} finally {
  if (browser) await browser.close();
  server.kill();
}
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log('ways to visit: switching, walking, soft lights and the harbour edge are fine');
