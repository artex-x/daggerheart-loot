// Measures randomizer pools from data.js. Run: node pools.js <repo>
const path = require('path');
global.window = {};
require(path.join(process.argv[2], 'data.js'));
const L = window.LOOT;
const all = [...L.eq.map((r) => ({ ...r, _c: 'eq' }))];
for (const k in L.items) L.items[k].forEach((r) => all.push({ ...r, _c: k }));
const isRung = (r) => !!r.eq?.line && r.eq.line !== r.id;
const cat = (r) => (r.eq ? r.eq.t : r.kind);
const tierOf = (r) => (r.eq ? r.eq.tier : r.tier);
const loot = all.filter((r) => r._c !== 'starting');
const noFrames = loot.filter((r) => r._c !== 'frames');

function table(rows, label) {
  const m = {};
  rows.forEach((r) => {
    const k = cat(r) + '|' + (tierOf(r) ?? '-');
    m[k] = (m[k] || 0) + 1;
  });
  console.log(label, JSON.stringify(m));
}
table(noFrames, 'per (cat,tier), all rows, no frames, no starting:');
table(
  noFrames.filter((r) => !isRung(r)),
  'per (cat,tier), heads+unique only:'
);
table(
  loot.filter((r) => r._c === 'frames'),
  'frames:'
);

// (line, tier) uniqueness
const lt = {};
noFrames
  .filter((r) => r.eq?.line)
  .forEach((r) => {
    const k = r.eq.line + '|' + r.eq.tier;
    lt[k] = (lt[k] || 0) + 1;
  });
console.log(
  'duplicate (line,tier):',
  Object.entries(lt).filter(([, n]) => n > 1)
);

// items/consumables per source
const ks = {};
noFrames
  .filter((r) => !r.eq)
  .forEach((r) => {
    const k = r.src + '|' + r.kind;
    ks[k] = (ks[k] || 0) + 1;
  });
console.log('plain loot per src|kind:', JSON.stringify(ks));
const tot = { item: 0, consumable: 0 };
noFrames.filter((r) => !r.eq).forEach((r) => tot[r.kind]++);
console.log('plain totals', tot);

// rarity via alt tables
const rar = {};
for (const kind of ['item', 'consumable'])
  for (const r of Object.keys(L.alt[kind]))
    for (const col of ['hope', 'fear'])
      L.alt[kind][r][col].forEach((id) => {
        rar[id] = rar[id] ? rar[id] + ',' + r : r;
      });
console.log(
  'alt rows',
  Object.keys(rar).length,
  'multi',
  Object.values(rar).filter((v) => v.includes(',')).length
);
const rk = {};
for (const id in rar) {
  const rec = all.find((x) => x.id === id);
  const k = (rec ? rec.kind : '?') + '|' + rar[id];
  rk[k] = (rk[k] || 0) + 1;
}
console.log('alt rarity per kind:', JSON.stringify(rk));
// the name lengths
const longest = [...noFrames].sort((a, b) => b.ru.length - a.ru.length)[0];
console.log('longest ru name', longest.ru.length, longest.ru, longest.id);
const withImg = noFrames.filter((r) => r.img).length;
console.log('with img', withImg, 'of', noFrames.length);
console.log('hb? sources', [...new Set(noFrames.map((r) => r.src))].join(','));
