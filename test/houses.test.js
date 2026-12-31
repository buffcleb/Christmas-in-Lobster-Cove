// "Visit the Houses" (js/wonders/): every one of the ten doors can be reached
// on foot, opens, and leads back to the same door; nobody walks out of a room;
// the lighthouse is climbed step by step up to the gallery. Fails too if the
// song stops, if the village is not drawn again, or if rooms pile up in memory.
import { spawn } from 'node:child_process';
import net from 'node:net';
import { chromium } from 'playwright';

const port = await new Promise((done) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => done(p)); }); });
const server = spawn(process.execPath, ['server.js'], { cwd: new URL('..', import.meta.url).pathname, env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
const problems = [], check = (good, words) => { if (!good) problems.push(words); };
let browser = null;
try {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(`http://127.0.0.1:${port}/`)).ok) break; } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 100)); }
  browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--mute-audio'] });
  const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
  page.setDefaultTimeout(20_000);
  page.on('pageerror', (err) => problems.push(`page error: ${err.message}`));
  page.on('console', (msg) => { if (msg.type() === 'error') problems.push(`console error: ${msg.text().slice(0, 300)}`); });
  await page.goto(`http://127.0.0.1:${port}/?quality=low`);
  await page.waitForFunction(() => window.__show);
  await page.click('#startBtn');
  await page.waitForFunction(() => window.__show.musicPlayer.playing, null, { timeout: 30_000 });
  await page.evaluate(() => { window.__source = window.__show.musicPlayer.source; });
  const on = (name) => page.waitForFunction((n) => window.__show.experience.name === n && !window.__show.experience.busy, name);
  const inside = (id) => page.waitForFunction((n) => (window.__show.visit.houses.visitor.here?.id ?? null) === n && !window.__show.experience.busy, id);
  const offered = (words) => page.waitForFunction((w) => window.__show.visit.interactions.current?.prompt.includes(w), words, { timeout: 4000 }).then(() => true, () => false);
  await page.keyboard.press('5'); await on('houses');

  // from the start on foot: can one get to every door?
  const far = await page.evaluate(() => {
    const { ground } = window.__show.visit.walk, step = 0.4, key = (i, j) => i * 4096 + j, seen = new Set(), queue = [];
    const s = ground.nearest(0, -9); queue.push([Math.round(s.x / step), Math.round(s.z / step), s.y]); seen.add(key(queue[0][0] + 500, queue[0][1] + 500));
    while (queue.length) { const [i, j, y] = queue.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = key(i + a + 500, j + b + 500), x = (i + a) * step, z = (j + b) * step; if (seen.has(k) || !ground.open(x, z, y) || ground.room(x, z) < 0.25) continue; seen.add(k); queue.push([i + a, j + b, ground.heightAt(x, z, y)]); } }
    return window.__show.visit.houses.houses.filter((h) => { for (const k of seen) if (Math.hypot(((k / 4096 | 0) - 500) * step - h.x, (k % 4096 - 500) * step - h.z) < 2.2) return false; return true; }).map((h) => h.id);
  });
  check(!far.length, `no way on foot to: ${far.join(', ')}`);

  const ids = await page.evaluate(() => window.__show.visit.houses.houses.map((h) => h.id));
  check(ids.length === 10, `${ids.length} doors, not ten`);
  let most = 0;
  for (const id of ids) {
    await page.evaluate((n) => { const s = window.__show, h = s.visit.houses.houses.find((q) => q.id === n); s.visit.walk.player.place(h.x - 1.9 * Math.sin(h.yaw), h.z - 1.9 * Math.cos(h.yaw), h.yaw + Math.PI); }, id);
    if (!await offered('Go in')) { problems.push(`${id}: the door does not offer itself`); continue; }
    await page.keyboard.press('KeyE'); await inside(id);
    const lost = await page.evaluate(() => { // a wild walk, 40 s of it
      const { visitor } = window.__show.visit.houses, { player } = window.__show.visit.walk, { ground } = visitor.room;
      let r = 11; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, wish = { forward: 1, side: 0, turn: 0, look: 0, brisk: true };
      for (let i = 0; i < 2400; i++) { wish.turn = player.me.speed < 0.3 ? rnd() * 2 - 1 : (rnd() - 0.5) * 0.08; player.update(1 / 60, wish); if (!(ground.room(player.me.x, player.me.z) > 0.1) || player.me.y < -1.5) return [player.me.x, player.me.y, player.me.z].map((v) => v.toFixed(2)).join(' '); }
window.__toExit = () => { const { start: a, exit: b } = visitor.room, d = Math.hypot(a.x - b.x, a.z - b.z); visitor.room.ground.from(b.y); window.__show.visit.walk.player.place(b.x + 1.2 * (a.x - b.x) / d, b.z + 1.2 * (a.z - b.z) / d, Math.atan2(a.x - b.x, a.z - b.z)); }; window.__toExit(); return null;
    });
    check(!lost, `${id}: walked out of the room at ${lost}`);
    if (id === 'lighthouse') await climb();
    if (!await offered('Back to the village')) problems.push(`${id}: no way out offered at the door`);
    await page.keyboard.press(id === 'lighthouse' ? 'KeyG' : 'KeyE'); await inside(null);
    const back = await page.evaluate((n) => { const h = window.__show.visit.houses.houses.find((q) => q.id === n), { me } = window.__show.visit.walk.player; return Math.hypot(me.x - h.x, me.z - h.z); }, id);
    check(back < 3, `${id}: one comes out ${back.toFixed(1)} m from the door`);
    most = Math.max(most, await page.evaluate(() => window.__show.renderer.info.memory.geometries));
  }
  async function climb() {
    const [top, gap] = await page.evaluate(async () => { // round and round on the stair, never by leaps
      const { visitor } = window.__show.visit.houses, { player } = window.__show.visit.walk, { hatch } = visitor.room, wish = { forward: 1, side: 0, turn: 0, look: 0 };
      const THREE = await import('three'), ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0); let gap = null; ray.far = 1.2; // something to see under the feet, all the way
      visitor.room.scene.updateMatrixWorld(true); visitor.room.ground.from(0); player.place(0.3, 2.4, 0);
      for (let i = 0; i < 9000 && !(player.me.y > hatch.y - 0.1 && Math.hypot(player.me.x - hatch.x, player.me.z - hatch.z) < 1.3); i++) { const { me } = player, r = Math.hypot(me.x, me.z); me.yaw = Math.atan2(me.x, me.z) + 1.5 * Math.PI + (r > 2.9 ? 0.35 : 0); player.update(1 / 60, wish);
        if (i % 12 === 0 && !gap && !ray.set(new THREE.Vector3(me.x, me.y + 0.6, me.z), down) && !ray.intersectObject(visitor.room.scene, true).some((q) => q.object.isMesh)) gap = [me.x, me.y, me.z].map((v) => v.toFixed(1)).join(' '); }
      return [player.me.y, gap];
    });
    check(!gap, `the stair has a gap one can see: nothing under the feet at ${gap}`);
    check(top > 16, `the stair ends at ${top.toFixed(1)} m`);
    if (!await offered('gallery')) { problems.push('no hatch at the top of the stair'); return; }
    await page.keyboard.press('KeyE'); await page.waitForFunction(() => window.__show.visit.houses.visitor.up && !window.__show.experience.busy);
    const fell = await page.evaluate(() => { const { player } = window.__show.visit.walk; for (let i = 0; i < 3000; i++) { player.update(1 / 60, { forward: 1, side: 0, turn: i % 60 ? 0 : 1.1, look: 0, brisk: true }); const d = Math.hypot(player.me.x - 37, player.me.z + 22); if (d < 1.7 || d > 3.3 || player.me.y < 11) return d; } return 0; });
    check(!fell, 'one can walk off the gallery');
    await page.evaluate(() => { const g = window.__show.visit.houses.visitor.gallery; window.__show.visit.walk.player.place(g.start.x, g.start.z, g.start.yaw + Math.PI); });
    check(await offered('Back inside'), 'no way back in from the gallery');
    await page.keyboard.press('KeyE'); await page.waitForFunction(() => !window.__show.visit.houses.visitor.up && !window.__show.experience.busy);
    await page.evaluate(() => { window.__toExit(); });
  }
  check(most < 900, `rooms pile up: ${most} geometries`);
  check((await page.textContent('#doors span')).startsWith('10 of 10'), 'not all ten count as visited');

  // away from inside a room: the village must be back
  await page.keyboard.press('KeyG'); await page.waitForFunction(() => !window.__show.experience.busy);
  if (await offered('Go in')) { await page.keyboard.press('KeyE'); await page.waitForFunction(() => window.__show.visit.houses.visitor.here && !window.__show.experience.busy); } else problems.push('key G does not lead to a door');
  await page.keyboard.press('1'); await on('show');
  const end = await page.evaluate(() => { const s = window.__show; return { drawn: s.composer.passes.some((p) => p.scene === s.scene), room: s.composer.passes.some((p) => p.scene?.name?.startsWith('room:')), sign: document.getElementById('doors').hidden, gallery: s.visit.houses.visitor.gallery.group.visible, song: s.musicPlayer.playing }; });
  check(end.drawn && !end.room && end.sign && !end.gallery, `the village is not itself again: ${JSON.stringify(end)}`);
  check(end.song, 'the song stopped');
} catch (err) { problems.push(err.message); } finally { if (browser) await browser.close(); server.kill(); }
if (problems.length) { console.error('check FAILED:'); for (const p of problems) console.error(`  - ${p}`); process.exitCode = 1; } else console.log('check passed: ten doors open and lead back, and the lighthouse can be climbed');
