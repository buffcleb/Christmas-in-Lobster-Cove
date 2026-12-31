// Collects the page, the songs and the parts of Three.js it uses into dist/, for Cloudflare.
// `wrangler deploy` runs this by itself. By hand: npm run build. `npm start` does not need it.
import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

// What Facebook and others show when someone shares the link. Put your own address here.
const ADDRESS = 'https://lobstercovechristmas.buffcleb.com';
const TITLE = 'Christmas in Lobster Cove';
const WORDS = 'A lobster village on Christmas Eve that plays its carols in light. Watch the show, go for a walk, or see what waits behind ten doors.';
const PICTURES = [
  ['lobster-cove.jpg', 'A lobster village at night, with a lighthouse, wooden houses and a white church along the harbor under a full moon'],
  ['behind-the-doors.jpg', 'Four rooms: a church with stained glass, a giant golden tree, a glass dome under the sea and a gingerbread valley'],
];

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const dist = here('dist'), three = here('node_modules/three');
const LIMIT = 25 * 1024 * 1024; // Cloudflare's limit for one file

const copy = async (from, to) => { await mkdir(dirname(to), { recursive: true }); await cp(from, to, { recursive: true }); };
await stat(three).catch(() => { throw new Error('Three.js is missing. Run `npm install` first.'); });
await rm(dist, { recursive: true, force: true });
for (const f of ['js', 'share', 'info.css', 'modes.css', 'LICENSE']) await copy(here(f), join(dist, f));

// Three.js: the library, and only the add-ons the show imports (and whatever those import).
await copy(join(three, 'build/three.module.min.js'), join(dist, 'vendor/three/three.module.min.js'));
await copy(join(three, 'LICENSE'), join(dist, 'vendor/three/LICENSE'));
const imports = (text) => [...text.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
const wanted = new Set();
for (const f of await readdir(here('js'), { recursive: true })) {
  if (f.endsWith('.js')) for (const i of imports(await readFile(join(here('js'), f), 'utf8'))) if (i.startsWith('three/addons/')) wanted.add(i.slice(13));
}
for (const f of wanted) { // the set grows as we walk it
  const from = join(three, 'examples/jsm', f);
  await copy(from, join(dist, 'vendor/three/addons', f));
  for (const i of imports(await readFile(from, 'utf8'))) if (i.startsWith('.')) wanted.add(posix.join(posix.dirname(f), i));
}

// the page: Three.js from its new place, and the lines for shared links
let page = await readFile(here('index.html'), 'utf8');
const swap = (a, b) => { if (!page.includes(a)) throw new Error(`index.html no longer contains ${a}`); page = page.replace(a, () => b); };
const meta = (name, content) => `  <meta property="${name}" content="${content.replaceAll('"', '&quot;')}" />\n`;
swap('./node_modules/three/build/three.module.js', './vendor/three/three.module.min.js');
swap('./node_modules/three/examples/jsm/', './vendor/three/addons/');
swap('</title>\n', `</title>\n  <meta name="description" content="${WORDS}" />\n  <meta name="twitter:card" content="summary_large_image" />\n${[
  ['og:type', 'website'], ['og:url', `${ADDRESS}/`], ['og:site_name', TITLE], ['og:title', TITLE], ['og:description', WORDS],
  ...PICTURES.flatMap(([f, alt]) => [['og:image', `${ADDRESS}/share/${f}`], ['og:image:type', 'image/jpeg'], ['og:image:width', '1200'], ['og:image:height', '630'], ['og:image:alt', alt]]),
].map(([n, c]) => meta(n, c)).join('')}`);
await writeFile(join(dist, 'index.html'), page);

// the songs on the programme, and what was measured in them
const list = JSON.parse(await readFile(here('assets/analysis/manifest.json'), 'utf8'));
await copy(here('assets/analysis/manifest.json'), join(dist, 'assets/analysis/manifest.json'));
let bytes = 0;
for (const { id, file, analysis } of list) {
  const from = join(here('assets/music'), file);
  const { size } = await stat(from).catch(() => { throw new Error(`${file} is on the programme but is not in assets/music/`); });
  if (size > LIMIT) throw new Error(`${file} is larger than Cloudflare's 25 MB limit for one file`);
  await copy(from, join(dist, 'assets/music', file));
  await copy(join(here('.'), analysis), join(dist, analysis));
  await copy(here(`assets/scores/${id}.json`), join(dist, 'assets/scores', `${id}.json`));
  bytes += size;
}
console.log(`Built dist: ${list.length} songs (${(bytes / 1e6).toFixed(1)} MB), ${wanted.size} Three.js add-ons.`);
