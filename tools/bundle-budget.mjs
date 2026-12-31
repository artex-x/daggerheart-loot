/* The bundle size budget, gzip: the first load (the `.js` and `.css` that `dist/index.html`
 * names), the total (every `.js` and `.css` but `data.js`) and `data.js`.
 *
 * A batch that passes a limit raises it to the measured size rounded up to the next whole
 * kB, in the same commit as the reason. Ceilings, past which the owner decides: first load
 * 250, total 350 unconfigured and 390 configured, `data.js` 350
 * (docs/decisions/2026-12-23-the-account-pages-load-apart-and-the-budget-counts-the-first-load.md,
 * docs/decisions/2026-12-30-the-configured-bundle-ceiling-rises-to-390-kb.md).
 * The configured build adds the account client as a lazy chunk. */
import { gzipSync } from 'node:zlib';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { firstLoadOf, verdict } from './bundle-budget.lib.mjs';

const DIST = join(import.meta.dirname, '..', 'dist');

if (!existsSync(join(DIST, 'index.html'))) {
  console.log('  FAIL no dist - run `npm run build` first');
  process.exit(1);
}

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]
  );

const sizes = new Map(
  walk(DIST)
    .filter((f) => /\.(js|css)$/.test(f))
    .map((f) => [relative(DIST, f).split(sep).join('/'), gzipSync(readFileSync(f)).length])
);

const DATA = 'data.js';
const code = [...sizes].filter(([name]) => name !== DATA);
const withAccount = code.some(([name]) => /^assets\/supabase-[^/]*\.js$/.test(name));
const LIMITS = withAccount
  ? { first: 217, total: 377, data: 300 }
  : { first: 214, total: 317, data: 300 };
const WHICH = withAccount ? 'with the account client chunk' : 'no account client chunk';

const kb = (bytes) => (bytes / 1024).toFixed(1).padStart(7) + ' kB';
for (const [name, size] of code) console.log(`  ${kb(size)}  ${name}`);

const first = firstLoadOf(readFileSync(join(DIST, 'index.html'), 'utf8'), sizes);
const total = code.reduce((sum, [, size]) => sum + size, 0);
const data = sizes.get(DATA);
const { lines, failures } = verdict({ first, total, data }, LIMITS);

console.log('  ' + '-'.repeat(30));
for (const line of lines) console.log('  ' + line);
console.log(`  ${kb(first + data)}  first load and data.js`);

if (failures.length) {
  for (const failure of failures) console.log(`\n  FAIL ${failure} (${WHICH})`);
  process.exit(1);
}
console.log(`\nwithin the budget (${WHICH})`);
