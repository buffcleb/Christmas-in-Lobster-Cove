// The two activities of a walk through the village, played on foot: five
// parcels to five of the numbered doors, all eight of them within reach, and
// the snowballs, hit and miss. The ornament hunt keeps its own count.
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
    await page.keyboard.press('2');
    await page.waitForFunction(() => window.__show.experience.name === 'explore' && !window.__show.experience.busy);
    await page.evaluate(() => {
      const { visit: v, renderer, people } = window.__show, { player, ground } = v.walk, STEP = 0.4;
      renderer.setAnimationLoop(null);
      window.run = (seconds) => { for (let i = 0; i < seconds * 60; i++) v.explore.update(1 / 60); };
      // walks to a thing as a visitor would and uses it; says what went wrong
      window.useOnFoot = (id) => {
        const t = v.interactions.list().find((o) => o.id === id), at = (i) => i * STEP, key = (i, j) => `${i},${j}`, first = [Math.round(player.me.x / STEP), Math.round(player.me.z / STEP)];
        const from = new Map([[key(...first), null]]), queue = [[...first, player.feet]];
        let goal = null;
        for (let q = 0; q < queue.length && !goal; q++) {
          const [i, j, y] = queue[q];
          if (Math.hypot(at(i) - t.x, at(j) - t.z) < t.reach - 0.35) { goal = [i, j]; break; }
          for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
            if (from.has(key(a, b)) || !ground.open(at(a), at(b), y) || ground.room(at(a), at(b)) < 0.35 || ground.room(at((a + i) / 2), at((b + j) / 2)) < 0.3) continue;
            if ([-0.4, 0, 0.4].some((d) => ground.heightAt(at(a) + d, at(b), 1.25) > 0.7 || ground.heightAt(at(a), at(b) + d, 1.25) > 0.7)) continue; // not up a snow bank
            if (people.records.some((o) => Math.hypot(o.x - at(a), o.z - at(b)) < 0.75)) continue;
            from.set(key(a, b), [i, j]); queue.push([a, b, ground.heightAt(at(a), at(b), y)]);
          }
        }
        if (!goal) return [`no way to ${id}`];
        const way = [];
        for (let c = goal; c; c = from.get(key(...c))) way.unshift(c);
        for (const [i, j] of way) for (let s = 0; s < 200 && Math.hypot(at(i) - player.me.x, at(j) - player.me.z) > 0.25; s++) {
          if (s === 199) return [`stuck at ${player.me.x.toFixed(2)} ${player.me.z.toFixed(2)} on the way to ${at(i).toFixed(1)} ${at(j).toFixed(1)}, ${id}`];
          player.me.yaw = Math.atan2(player.me.x - at(i), player.me.z - at(j));
          player.update(1 / 60, { forward: 1, side: 0, turn: 0, look: 0, brisk: true });
        }
        player.me.yaw = Math.atan2(player.me.x - t.x, player.me.z - t.z);
        run(0.1);
        if (v.interactions.current?.id !== id) return [`${id} is not offered at ${player.me.x.toFixed(1)} ${player.me.z.toFixed(1)}, but ${v.interactions.current?.id}`];
        v.interactions.use(); run(1);
        return [];
      };
      window.homes = () => v.explore.delivery.run.map((r) => r.home);
    });
  };

  await visit();
  problems.push(...await page.evaluate(() => {
    const { visit: v } = window.__show, { delivery } = v.explore, out = useOnFoot('parcels-take');
    if (new Set(homes()).size !== 5) out.push('not five different doors');
    if (delivery.items.some((i) => i.mesh.visible)) out.push('parcels still on the stand');
    const wrong = v.interactions.list('door').map((d) => d.id.slice(5)).filter((n) => !homes().includes(n));
    for (const n of wrong) out.push(...useOnFoot(`door-${n}`)); // the other three doors
    if (delivery.done()) out.push('a wrong door took a parcel');
    for (const n of homes().slice(0, 2)) out.push(...useOnFoot(`door-${n}`));
    if (delivery.done() !== 2) out.push(`${delivery.done()} delivered, not 2`);
    return out;
  }));
  const before = await page.evaluate(() => homes());
  await visit(); // the page is opened again
  problems.push(...await page.evaluate((was) => {
    const { visit: v, musicShow, lightShow, scene } = window.__show, { delivery, snow } = v.explore, { me } = v.walk.player, out = [];
    if (homes().join() !== was.join() || delivery.done() !== 2) out.push('the parcels are not kept over a reload');
    for (const r of delivery.run) if (!r.done) out.push(...useOnFoot(`door-${r.home}`));
    if (delivery.done() !== 5 || delivery.active) out.push(`${delivery.done()} delivered, not 5`);
    if (!/All five/.test(document.querySelector('#guide span').textContent)) out.push('no word at the end');
    if (delivery.items.some((i) => !i.mesh.visible || i.mesh.position.y < 0.34)) out.push(`a parcel is not on its doorstep: ${delivery.items.map((i, k) => `${homes()[k]} ${i.mesh.visible} ${i.mesh.position.y.toFixed(2)}`)}`);
    out.push(...useOnFoot('parcels-take'));
    if ([...homes()].sort().join() === [...was].sort().join()) out.push('the same five doors again');

    // snowballs: a minute of aimed and of careless throws
    const aim = (o, off = 0) => { const y = o.home[1] - (o.kind === 'bell' ? 0.23 : 0), dx = o.home[0] - me.x, dz = o.home[2] - me.z; me.yaw = Math.atan2(-dx, -dz) + off; me.pitch = Math.atan2(y - me.y - 1.62, Math.hypot(dx, dz)); };
    const throwAt = (o, off) => { aim(o, off); run(0.05); v.interactions.use(); run(1.4); };
    out.push(...useOnFoot('snow-challenge'));
    run(3);
    if (snow.seconds !== 60) out.push('the clock does not wait for the first throw');
    for (const o of snow.targets.list) throwAt(o, 0);
    if (snow.hits !== 9 || snow.landed !== 9) out.push(`${snow.hits} hits of ${snow.landed} aimed throws, not 9 of 9`);
    for (const o of snow.targets.list.slice(0, 3)) throwAt(o, 0.6);
    if (snow.hits !== 9 || snow.landed !== 12 || snow.accuracy() !== 75) out.push(`${snow.hits} of ${snow.landed}, ${snow.accuracy()}%, not 9 of 12, 75%`);
    snow.again();
    if (snow.kind !== 'challenge' || snow.hits || snow.landed) out.push('it does not start over');
    run(0.5); throwAt(snow.targets.list[0], 0); run(60);
    if (snow.kind || snow.best() !== 1) out.push(`after a minute: ${snow.kind}, best ${snow.best()}`);
    out.push(...useOnFoot('snow-practice'));
    throwAt(snow.targets.list[7], 0); run(90);
    if (snow.kind !== 'practice' || snow.hits !== 1) out.push('practice does not go on without a clock');
    v.walk.player.place(0, -9); run(0.1);
    if (snow.kind) out.push('it goes on although one has walked away');

    if (!delivery.active || delivery.done()) out.push('the snowballs changed the parcels');
    if (v.adventure.hunt.count() !== 0 || localStorage.getItem('lobster-town-adventure')) out.push('the ornament hunt was touched');
    if (musicShow.isCalm || !lightShow.zones.length || !window.__show.musicPlayer.playing) out.push('the music show does not go on');
    let lamps = 0; scene.traverse((o) => { if (o.isPointLight) lamps++; });
    if (lamps !== 5) out.push(`${lamps} point lights, not 5`);
    return out;
  }, before));
} finally {
  await browser?.close();
  server.kill();
}
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log('pastimes ok: ten parcels carried on foot and kept over a reload, snowballs counted, the hunt untouched');
