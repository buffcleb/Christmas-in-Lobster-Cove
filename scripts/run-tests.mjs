// `npm run check` harness: runs test/*.test.js in one parallel batch
// (concurrency 3), then the one known serial-only flake
// (cinematicSleighCut) by itself afterwards. Any test file added to test/
// is picked up automatically; filenames with spaces or odd characters are
// safe because nothing goes through shell word-splitting or `ls`.
// Exits non-zero if any run fails.
import { readdir } from 'node:fs/promises';
import { spawn } from 'node:child_process';

const SOLO = 'test/cinematicSleighCut.test.js';

const files = (await readdir('test'))
  .filter((f) => f.endsWith('.test.js'))
  .sort()
  .map((f) => `test/${f}`);
const batch = files.filter((f) => f !== SOLO);
if (!batch.length) {
  console.error('run-tests: no test files found in test/');
  process.exit(1);
}

const run = (args) =>
  new Promise((resolve) => {
    const child = spawn(process.execPath, ['--test', ...args], { stdio: 'inherit' });
    child.on('close', (code) => resolve(code ?? 1));
  });

const batchCode = await run(['--test-concurrency=3', ...batch]);
const soloCode = files.includes(SOLO) ? await run([SOLO]) : 0;
process.exit(batchCode || soloCode ? 1 : 0);
