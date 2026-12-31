// The Christmas Adventure, played from the first ornament to the last on foot:
// each can be walked to and taken, what is found is still found after a
// reload, the celebration runs, ends and leaves everything as it was.
// Run with: npm run check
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
  browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--mute-audio'] });
  const page = await browser.newPage();
  page.on('pageerror', (err) => problems.push(`page error: ${err.message}`));
  const visit = async () => {
    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__show);
    await page.click('#startBtn');
    await page.waitForFunction(() => window.__show.musicPlayer.playing === true, null, { timeout: 25_000 });
    await page.keyboard.press('4');
    await page.waitForFunction(() => window.__show.experience.name === 'adventure' && !window.__show.experience.busy);
  };
  // walks to the nearest missing ones, one after the other, and takes them
  const find = (many) => page.evaluate((n) => {
    const { visit: v, renderer } = window.__show, { people } = window.__show, { walk, adventure, interactions } = v, { hunt } = adventure, { player, ground } = walk, STEP = 0.4, out = [];
    renderer.setAnimationLoop(null);
    const at = (i) => i * STEP, key = (i, j) => `${i},${j}`;
    for (let k = 0; k < n; k++) {
      const { item } = hunt.nearest(player.me), [gx, , gz] = item.at, first = [Math.round(player.me.x / STEP), Math.round(player.me.z / STEP)];
      const from = new Map([[key(...first), null]]), queue = [[...first, player.feet]];
      let goal = null;
      for (let q = 0; q < queue.length && !goal; q++) {
        const [i, j, y] = queue[q];
        if (Math.hypot(at(i) - gx, at(j) - gz) < 1.9) { goal = [i, j]; break; }
        for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
          if (from.has(key(a, b)) || !ground.open(at(a), at(b), y) || ground.room(at(a), at(b)) < 0.3) continue;
          if (people.records.some((o) => Math.hypot(o.x - at(a), o.z - at(b)) < 0.75)) continue; // round the carolers
          from.set(key(a, b), [i, j]); queue.push([a, b, ground.heightAt(at(a), at(b), y)]);
        }
      }
      if (!goal) { out.push(`no way to ${item.id}`); break; }
      const way = [];
      for (let c = goal; c; c = from.get(key(...c))) way.unshift(c);
      for (const [i, j] of way) for (let s = 0; s < 200 && Math.hypot(at(i) - player.me.x, at(j) - player.me.z) > 0.25; s++) {
        player.me.yaw = Math.atan2(player.me.x - at(i), player.me.z - at(j));
        player.update(1 / 60, { forward: 1, side: 0, turn: 0, look: 0, brisk: true });
      }
      const { me } = player;
      me.yaw = Math.atan2(me.x - gx, me.z - gz);
      interactions.update(me);
      if (interactions.current?.id !== `ornament-${item.id}`) { out.push(`${item.id} cannot be taken from ${me.x.toFixed(1)} ${me.z.toFixed(1)}`); break; }
      interactions.use();
      for (let s = 0; s < 40; s++) hunt.update(0.05, me);
    }
    return out;
  }, many);

  await visit();
  problems.push(...await find(5));
  const count = () => page.evaluate(() => window.__show.visit.adventure.hunt.count());
  check(await count() === 5, `${await count()} found, not 5`);
  await visit(); // the page is opened again
  check(await count() === 5, `${await count()} still found after a reload, not 5`);
  problems.push(...await find(7));
  const seen = await page.evaluate(() => {
    const { visit: v, lightShow, musicShow, audio, scene } = window.__show, { adventure } = v, { finale, hunt } = adventure, zones = [], out = { began: finale.on };
    const set = lightShow.setZoneShape;
    lightShow.setZoneShape = (zone, fn) => { zones.push(zone); set(zone, fn); };
    for (let t = 0; t < finale.ends - 1; t += 0.05) finale.update(0.05);
    out.calm = musicShow.isCalm; out.quiet = audio.musicVolume; out.zones = new Set(zones).size; out.all = lightShow.zones.length;
    finale.stop();
    let lamps = 0; scene.traverse((o) => { if (o.isPointLight) lamps++; });
    return { ...out, lamps, on: finale.on, after: musicShow.isCalm, loud: audio.musicVolume, finished: hunt.finished, hanging: hunt.items.every((i) => i.figure.visible && Math.hypot(i.figure.position.x + 16.9, i.figure.position.z + 20) < 2.5) };
  });
  check(seen.began, 'nothing happens when the twelfth is found');
  check(seen.zones === seen.all, `${seen.zones} of ${seen.all} zones take part`);
  check(seen.calm && seen.quiet < 0.05, 'the show goes on during the celebration');
  check(!seen.on && !seen.after && seen.loud > 0.9, 'the celebration does not give the show back');
  check(seen.finished && seen.hanging, 'the ornaments do not hang on the tree');
  check(seen.lamps === 5, `${seen.lamps} point lights, not 5`);
  await page.evaluate(() => window.__show.visit.adventure.again());
  check(await count() === 0, 'hiding them again does not work');
} finally {
  await browser?.close();
  server.kill();
}
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log('ornament hunt ok: 12 found on foot, kept after a reload, celebrated, hidden again');
