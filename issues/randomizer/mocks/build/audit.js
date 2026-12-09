// Capability audit of the whole-catalog roll pools. Run: node audit.js <repo>
const path = require('path');
global.window = {};
require(path.join(process.argv[2], 'data.js'));
const L = window.LOOT;
const all = [...L.eq.map((r) => ({ ...r, _c: 'eq' }))];
for (const k in L.items) L.items[k].forEach((r) => all.push({ ...r, _c: k }));
const cat = (r) => (r.eq ? r.eq.t : r.kind);
const tierOf = (r) => (r.eq ? r.eq.tier : r.tier);
const isRung = (r) => !!r.eq?.line && r.eq.line !== r.id;
const count = (rows, key) => {
  const m = {};
  rows.forEach((r) => {
    const k = key(r);
    m[k] = (m[k] || 0) + 1;
  });
  return m;
};
const out = (label, v) => console.log(label, JSON.stringify(v));

out(
  'kinds',
  count(all, (r) => r.kind)
);
out(
  'collections',
  count(all, (r) => r._c)
);
out(
  'tier values on plain records',
  count(
    all.filter((r) => !r.eq && r.tier != null),
    (r) => r._c + '|' + r.tier
  )
);
out(
  'eq tier values',
  count(
    all.filter((r) => r.eq),
    (r) => r._c + '|' + r.eq.tier
  )
);
out(
  'cursed',
  all.filter((r) => tierOf(r) === 'C').map((r) => r.id + ' ' + r.kind + ' ' + r.ru)
);
out(
  'artifacts',
  all.filter((r) => tierOf(r) === 'A').map((r) => r.id + ' ' + cat(r) + ' ' + r.ru)
);

const starting = all.filter((r) => r._c === 'starting');
out(
  'starting',
  count(starting, (r) => (r.frame || '-') + '|' + cat(r) + '|' + (tierOf(r) ?? '-'))
);

const loot = all.filter((r) => r._c !== 'starting');
const noFrames = loot.filter((r) => r._c !== 'frames');
const frames = loot.filter((r) => r._c === 'frames');
const eqAll = loot.filter((r) => r.eq);
out(
  'burden (weapons and secondary, all incl frames)',
  count(
    eqAll.filter((r) => r.eq.t !== 'armor'),
    (r) => r.eq.t + '|bu=' + r.eq.bu
  )
);
out(
  'range',
  count(
    eqAll.filter((r) => r.eq.t !== 'armor'),
    (r) => r.eq.rg
  )
);
out(
  'damage type',
  count(
    eqAll.filter((r) => r.eq.t !== 'armor'),
    (r) => r.eq.dt
  )
);
out(
  'class',
  count(
    eqAll.filter((r) => r.eq.t !== 'armor'),
    (r) => r.eq.cls
  )
);
out(
  'trait',
  count(
    eqAll.filter((r) => r.eq.t !== 'armor'),
    (r) => r.eq.tr
  )
);

// Pools by the R1 rule, with and without frames.
const rar = {};
for (const kind of ['item', 'consumable'])
  for (const r of Object.keys(L.alt[kind]))
    for (const col of ['hope', 'fear']) L.alt[kind][r][col].forEach((id) => (rar[id] = r));
const ADV = {
  common: [1, 2],
  uncommon: [1, 2],
  rare: [2, 3],
  very_rare: [3, 4],
  legendary: [3, 4]
};
function tiersR1(r) {
  const t = tierOf(r);
  if (t != null && t !== '') return [t];
  if (rar[r.id]) return ADV[rar[r.id]];
  return [];
}
const CATS = ['weapon', 'secondary', 'armor', 'item', 'consumable'];
function pools(rows) {
  const res = {};
  for (const c of CATS) {
    const rs = rows.filter((r) => cat(r) === c);
    const anyRows = rs.filter((r) => !isRung(r));
    res[c] = { any: anyRows.length };
    for (const t of [1, 2, 3, 4, 'A', 'C'])
      res[c][t] = rs.filter((r) => tiersR1(r).includes(t)).length;
  }
  return res;
}
console.log('R1 pools, no frames:');
console.table(pools(noFrames));
console.log('R1 pools, with frames:');
console.table(pools(loot));
console.log('frames only:');
console.table(pools(frames));
for (const f of ['beast_feast', 'colossus', 'dark_heart', 'motherboard']) {
  console.log('frame', f);
  console.table(pools(frames.filter((r) => r.frame === f)));
}
// Untiered plain records: they join only "any tier".
out(
  'untiered plain per src',
  count(
    noFrames.filter((r) => !r.eq && tiersR1(r).length === 0),
    (r) => r.src + '|' + r.kind
  )
);
// Sources in the pool
out(
  'sources in pool (no frames)',
  count(noFrames, (r) => r.src)
);
// Duplicate names across books (same en name), equipment heads + plain
const byName = count(
  noFrames.filter((r) => !isRung(r)),
  (r) => cat(r) + '|' + r.en.toLowerCase()
);
out(
  'same name twice in a category',
  Object.entries(byName)
    .filter(([, n]) => n > 1)
    .slice(0, 30)
);
out('same name twice count', Object.entries(byName).filter(([, n]) => n > 1).length);
// Records without an image
out(
  'no img',
  noFrames.filter((r) => !r.img).map((r) => r.id)
);
