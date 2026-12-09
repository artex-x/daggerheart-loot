// Estimates the bytes of a B2 roll file `apidata/roll/catalog.json`. Run: node apisize.js <repo>
// Two shapes: the existing lean rows (LEAN_FIELDS of tools/api-data.mjs) and a slim row of
// the fields a catalog draw reads. `c` and `l` (chunk and line) are stood in by two-digit numbers.
const path = require('path');
global.window = {};
require(path.join(process.argv[2], 'data.js'));
const L = window.LOOT;
const LEAN = [
  'id',
  'src',
  'kind',
  'roll',
  'en',
  'ru',
  'eq',
  'tier',
  'community',
  'community_ru',
  'realm',
  'vol',
  'family',
  'frame',
  'starting'
];
const rows = [...L.eq.map((r) => ({ ...r, _k: 'eq' }))];
for (const k in L.items)
  if (k !== 'starting') L.items[k].forEach((r) => rows.push({ ...r, _k: k }));
const bytes = (v) => Buffer.byteLength(JSON.stringify(v));
const seen = new Set();
const pool = rows.filter((r) => (seen.has(r.id) ? false : (seen.add(r.id), true)));
const lean = pool.map((r) => {
  const o = {};
  for (const f of LEAN) if (r[f] !== undefined) o[f] = r[f];
  o.c = 12;
  o.l = 34;
  return o;
});
const slim = pool.map((r) => {
  const o = { id: r.id, s: r.frame ? 'f:' + r.frame : r.src, k: r.eq ? r.eq.t : r.kind };
  const t = r.eq ? r.eq.tier : r.tier;
  if (t !== undefined) o.t = t;
  if (r.eq?.line) o.ln = r.eq.line;
  o.c = 12;
  o.l = 34;
  return o;
});
// Per type, compact rows [id, tiers, source, line, chunk, line-in-chunk]: tools/api-data.test.mjs
// checks every apidata file against its budget at three times today's catalog.
const byType = {};
for (const r of pool) {
  const k = r.eq ? r.eq.t : r.kind;
  const t = r.eq ? r.eq.tier : r.tier;
  (byType[k] ??= []).push([
    r.id,
    t === undefined ? 0 : [t],
    r.frame ? r.frame : r.src,
    r.eq?.line ?? 0,
    12,
    34
  ]);
}
for (const [k, rows] of Object.entries(byType)) {
  const b = bytes({
    format: 'daggerheart-loot/api-draw-data',
    version: 1,
    data_version: 'x'.repeat(16),
    type: k,
    rows
  });
  console.log('per type', k, rows.length, 'rows', b, 'B, 3x about', 3 * b, 'B');
}
const alt = JSON.stringify(L.alt ?? {}).length;
console.log('records', pool.length);
console.log('lean rows bytes', bytes(lean), '+ alt', alt);
console.log('slim rows bytes', bytes(slim), '+ alt', alt);
console.log('budget large', 131072);
