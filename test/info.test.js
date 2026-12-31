// Behaviour check: the information window. It opens from the start screen, by
// key I and by "Info" at the top; while it is open the show's keys rest.
import { spawn } from 'node:child_process';
import net from 'node:net';
import { chromium } from 'playwright';

const port = await new Promise((done) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => done(p)); }); });
const server = spawn(process.execPath, ['server.js'], { cwd: new URL('..', import.meta.url).pathname, env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
const problems = [];
const check = (good, words) => { if (!good) problems.push(words); };
let browser = null;
try {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(`http://127.0.0.1:${port}/`)).ok) break; } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 100)); }
  browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--mute-audio'] });
  const page = await browser.newPage();
  page.on('pageerror', (err) => problems.push(`page error: ${err.message}`));
  page.on('console', (msg) => { if (msg.type() === 'error') problems.push(`console error: ${msg.text()}`); });
  const isOpen = () => page.evaluate(() => document.getElementById('info').open);
  await page.goto(`http://127.0.0.1:${port}/?quality=low`);
  await page.waitForFunction(() => window.__show);
  await page.click('#infoBtn'); check(await isOpen(), 'the button on the start screen does not open it');
  await page.keyboard.press('Escape'); check(!(await isOpen()), 'Escape does not close it');
  await page.click('#startBtn');
  await page.waitForFunction(() => window.__show.musicPlayer.playing, null, { timeout: 30_000 });
  await page.keyboard.press('i'); check(await isOpen(), 'key I does not open it');
  const state = () => page.evaluate(() => [window.__show.musicPlayer.paused, window.__show.experience.wanted, window.__show.quality.name].join());
  const before = await state();
  for (const key of ['Space', '2', 'q', 'h']) await page.keyboard.press(key);
  check(await state() === before, 'a key reached the show behind the window');
  await page.keyboard.press('i'); check(!(await isOpen()), 'key I does not close it');
  await page.mouse.move(300, 300);
  await page.waitForFunction(() => document.body.classList.contains('awake'));
  await page.click('#infoTop'); check(await isOpen(), '"Info" at the top does not open it');
  const keys = await page.evaluate(() => [...document.querySelectorAll('#info kbd')].map((k) => k.textContent));
  for (const key of ['Space', 'N', 'M', 'F', 'H', 'Q', 'B', 'D', 'C', 'E', 'G']) check(keys.includes(key), `key ${key} is not explained`);
} catch (err) { problems.push(err.message); } finally { if (browser) await browser.close(); server.kill(); }
if (problems.length) { console.error('check FAILED:'); for (const p of problems) console.error(`  - ${p}`); process.exitCode = 1; } else console.log('check passed: the information window opens, closes and keeps the keys to itself');
