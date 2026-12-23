/* The bundle size budget.
 *
 * Gzip of the code, data excluded: `data.js` is 1723 records, big by definition
 * and unaffected by how the app is written. The code, on the other hand, grows
 * invisibly - one convenient dependency at a time - and a number is the only way
 * to notice.
 *
 * The threshold is not "what it is today" but "what would not be a shame": it
 * should catch the jump a new library causes, not fail on every added button.
 * Raising it is allowed, deliberately, in the same commit as the reason.
 */
import { gzipSync } from 'node:zlib';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const DIST = join(import.meta.dirname, '..', 'dist');

if (!existsSync(DIST)) {
  console.log('  FAIL no dist - run `npm run build` first');
  process.exit(1);
}

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]
  );

const code = walk(DIST).filter(
  (f) => (f.endsWith('.js') || f.endsWith('.css')) && !f.endsWith('data.js')
);

/* Two limits by what was built: the configured build (`deploy`'s, and the
   one `npm run e2e` leaves) adds the account client (auth-js,
   postgrest-js, realtime-js and storage-js) as a chunk loaded after first
   paint - 327.3 kB on 2026-11-06, 330.7 to 330.8 kB on 2026-11-11 (CI run 42954673078
   measured it), about 332.0 kB estimated on 2026-11-11 (the unconfigured total plus the
   57 kB chunk; no .env.test.local on that host), 336.9 kB on 2026-11-13 (built
   with placeholder VITE_SUPABASE_* values; CI's real values measured 0.1 kB more before, so
   the limit is 338), 338.2 kB on 2026-11-18 (CI run 44423064126, the Fitzgibbon's help
   and dictionary; the limit is 339), 349.5 kB on 2026-12-09 (placeholder values, the «Вся база» roll
   mode; the limit is 350), 350.1 kB on 2026-12-09 (the test project's real values, the
   Mighty Treasures help and dictionary; the limit is 351), 351.9 kB on 2026-12-16
   (CI run 49887641229, the session-end hold; the limit is 352), 352.5 kB on 2026-12-17
   (the test project's real values, the stale-tab line and the gated account client; the
   limit is 353), 353.0 kB on 2026-12-21 (placeholder values, the Grandam's Bags help and
   dictionary; the limit is 354), 354.0 kB on 2026-12-22 (CI run 51054114239, the editor's link
   state and actions; the limit is 355), 355.3 kB on 2026-12-23 (placeholder values, the record
   names and the chunked list rows; the limit is 356) - while the unconfigured one `check:built` measures, 275.0 kB on
   2026-11-11, 278.9 kB on 2026-11-13 (the consent page and the connected apps) and 279.0 kB
   on 2026-11-17 (the account page's link to the AI page), 280.3 kB on 2026-11-19 (the take count's two steps) and 285.3 kB on 2026-11-25 (the add sheet of task 73; the limit is 286) and 286.4 kB on 2026-12-02 (the Formidable Flasks family picker and help; the limit is 287) and 291.4 kB on 2026-12-09 (the «Вся база» roll mode; the limit is 292) and 292.9 kB on 2026-12-16 (the session-end hold;
   the limit is 293) and 293.3 kB on 2026-12-17 (the stale-tab line; the limit is 294) and 293.7 kB on 2026-12-21 (the Grandam's Bags help) and 294.7 kB on 2026-12-22 (the editor's link state and
   actions; the limit is 295) and 295.0 kB later that day (the footer credit, the not-affiliated line
   and the delete hint; the limit is 296) and 296.1 kB on 2026-12-23 (the record names, the list
   focus moves and the chunked list rows; the limit is 297), must stay under 297. A batch whose total passes a
   budget raises it to its measured total rounded up to the next whole kB, never past
   370 configured and 300 unconfigured (owner, 2026-11-04; 2026-12-10 confirmed by the owner; decisions
   "The configured bundle ceiling rises to 370 kB" and "The unconfigured bundle
   ceiling rises to 300 kB"). */
const withAccount = code.some((f) => /[\\/]assets[\\/]supabase-[^\\/]*\.js$/.test(f));
const BUDGET_KB = withAccount ? 356 : 297; // gzip, code only
const WHICH = withAccount ? 'with the account client chunk' : 'no account client chunk';

let total = 0;
for (const f of code) {
  const size = gzipSync(readFileSync(f)).length;
  total += size;
  console.log('  ' + (size / 1024).toFixed(1).padStart(7) + ' kB  ' + f.slice(DIST.length + 1));
}

const kb = total / 1024;
console.log('  ' + '-'.repeat(30));
console.log('  ' + kb.toFixed(1).padStart(7) + ' kB  total (gzip, code only)');

if (kb > BUDGET_KB) {
  console.log(
    `\n  FAIL budget of ${String(BUDGET_KB)} kB (${WHICH}) exceeded by ${(kb - BUDGET_KB).toFixed(1)} kB`
  );
  process.exit(1);
}
console.log(`\nwithin the ${String(BUDGET_KB)} kB budget (${WHICH})`);
