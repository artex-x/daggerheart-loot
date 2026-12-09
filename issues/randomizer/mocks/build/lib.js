// Shared pieces for the randomizer mocks: tokens, chrome, record cards from data.js.
const path = require('path');
const REPO = 'E:/dev/daggerheart-loot';
global.window = {};
require(path.join(REPO, 'data.js'));
const L = window.LOOT;
const ALL = new Map();
L.eq.forEach((r) => ALL.set(r.id, r));
for (const k in L.items) L.items[k].forEach((r) => ALL.set(r.id, r));

const EQ_TYPE = { weapon: 'Основное оружие', secondary: 'Вторичное оружие', armor: 'Броня' };
const TRAIT = {
  agility: 'Проворность',
  strength: 'Сила',
  finesse: 'Искусность',
  instinct: 'Инстинкт',
  presence: 'Влияние',
  knowledge: 'Знание'
};
const RANGE = {
  melee: 'Вплотную',
  veryclose: 'Близко',
  close: 'Средне',
  far: 'Далеко',
  veryfar: 'Очень далеко'
};
const SRC = {
  hnf: 'Hope & Fear',
  voa: 'Vault of Ages',
  dv: "The Dragon's Vault",
  mwt: 'Many Worlds Tavern',
  ph: 'Pistolheart',
  wondrous: 'Wondrous Environments',
  ff: 'Formidable Flasks',
  fa: "Fitzgibbon's Antiques",
  lr: 'The Last Round Table',
  vh: 'Escape the Veiled Halls',
  dread: 'Dread GM Toolbox',
  arazo: "Arazo's Artifacts",
  community: 'Предметы сообществ'
};
const KIND_CLS = { weapon: 'kw', secondary: 'ks', armor: 'ka', item: 'ki', consumable: 'kc' };

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function md(s, max) {
  let t = s.replace(/\n/g, ' ').replace(/\s+/g, ' ').trim();
  if (t.length > max) t = t.slice(0, max).replace(/\s\S*$/, '') + '...';
  return esc(t)
    .replace(/\*\*\*(.+?)\*\*\*/g, '<b>$1</b>')
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/\*(.+?)\*/g, '<i>$1</i>')
    .replace(/\*+/g, '');
}
function cat(r) {
  return r.eq ? r.eq.t : r.kind;
}
function kindLabel(r) {
  return r.eq ? EQ_TYPE[r.eq.t] : r.kind === 'consumable' ? 'Расходник' : 'Предмет';
}
function stat(r) {
  const e = r.eq;
  if (!e) {
    if (r.tier === 'A') return 'Артефакт';
    if (r.tier === 'C') return 'Проклятый предмет';
    if (r.tier) return 'Ранг ' + r.tier;
    return '';
  }
  const out = [e.tier === 'A' ? 'Артефакт' : 'Ранг ' + e.tier];
  if (e.t === 'armor') {
    out.push('Пороги ' + e.th[0] + '/' + e.th[1], 'Броня ' + e.as);
  } else {
    out.push(
      e.cls === 'mag' ? 'Магическое' : 'Физическое',
      TRAIT[e.tr] || '',
      RANGE[e.rg] || '',
      e.dmg + ' ' + (e.dt === 'mag' ? 'маг' : 'физ'),
      e.bu === 2 ? 'Двуручное' : 'Одноручное'
    );
  }
  return out.filter(Boolean).join(' · ');
}
// One record card. opts.face: 'row' | 'tall'; opts.acts: 'gen' | 'roll' | 'none'; opts.mark: extra class.
function card(id, opts = {}) {
  const r = ALL.get(id);
  if (!r) throw new Error('No record ' + id);
  const face = opts.face || 'row';
  const src = SRC[r.src] ? `<span class="b bs">${esc(SRC[r.src])}</span>` : '';
  const st = stat(r);
  const acts =
    opts.acts === 'none'
      ? ''
      : opts.acts === 'roll'
        ? `<div class="acts"><button class="btn">+ В список ▾</button><button class="btn">Поделиться</button><button class="btn">··· Ещё</button></div>`
        : `<div class="acts"><button class="btn${opts.rerollNew ? ' new' : ''}">↻ Перебросить</button><button class="btn">+ В список ▾</button><button class="btn">··· Ещё</button></div>`;
  return `<article class="card ${face}${opts.mark ? ' ' + opts.mark : ''}"><div class="art"><img src="../../../img/${r.img}" onerror="this.onerror=function(){this.style.visibility='hidden'};this.src='https://daggerheart-loot.pages.dev/img/${r.img}'" alt=""></div><div class="txt"><div class="badges"><span class="b ${KIND_CLS[cat(r)]}">${kindLabel(r)}</span>${src}</div><h3>${esc(r.ru)}</h3>${st ? `<p class="st">${st}</p>` : ''}<p class="d">${md(r.rud, opts.max || 120)}</p></div></article>${acts}`;
}

const CSS = `:root{color-scheme:dark;--bg:#0e0c15;--bg2:#14111d;--surface:#1a1626;--surface2:#221d31;--line:#312a45;--line2:#3f3758;--txt:#ece8f6;--txt-soft:#cfc8e0;--muted:#9b93b3;--muted2:#8a83a3;--gold:#d8ab5e;--gold-soft:#f0d091;--item:#7a8ee0;--cons:#9ec96a;--eq-weapon:#d48e6a;--eq-secondary:#cf7fa6;--eq-armor:#5ec9c4;--danger:#e0685f;--danger-text:#f0a49d;--warn-bg:rgb(224 104 95/9%);--warn-line:rgb(224 104 95/30%);--warn-text:#e0b6b1;--badge-bg:rgb(10 8 16/50%);--r:14px;--r-sm:9px;--shadow:0 10px 34px -14px rgb(0 0 0/85%);--scrim:rgb(6 4 12/78%);--ui:'Source Sans 3 Variable',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;--mono:ui-monospace,'SF Mono',Menlo,Consolas,monospace;--art-well:#0a0810;--ink-on-gold:#1a1206;--ann:#ff5cc8}
*{box-sizing:border-box}body{margin:0;padding:24px;background:#07060b;color:var(--txt);font:16px/1.6 var(--ui)}
a{color:var(--gold-soft)}h1.doc{font-size:23px;margin:0 0 4px}p.doc,ul.doc,ol.doc{max-width:120ch;color:var(--txt-soft);font-size:14px;margin:4px 0 12px}
h2.doc{font-size:20px;margin:28px 0 8px;border-top:1px solid var(--line);padding-top:16px}
.frames{display:flex;flex-wrap:wrap;gap:28px;align-items:flex-start}.fr{flex:none;width:360px}.fr.wide{width:auto;max-width:100%;overflow-x:auto}
.cap{font-size:13px;color:var(--muted);margin:0 0 6px;max-width:360px}.cap b{color:var(--txt)}.fr.wide .cap{max-width:none}
.ann{font-size:13px;line-height:1.45;color:#ffd1f0;border-left:3px solid var(--ann);padding:2px 0 2px 8px;margin:8px 0 0;max-width:360px}.fr.wide .ann{max-width:1180px}
.new{outline:2px dashed var(--ann);outline-offset:2px}
.scr{width:360px;min-height:640px;position:relative;overflow:hidden;border:1px solid var(--line2);border-radius:16px;background:linear-gradient(180deg,var(--bg2) 0,var(--bg) 520px) var(--bg)}.scr.dk{width:1180px;min-height:720px}
.hd{background:rgb(14 12 21/86%);border-bottom:1px solid var(--line);padding:0 16px}.brand{display:flex;align-items:center;gap:8px;height:58px}.logo{width:22px;height:22px;border-radius:50%;background:var(--gold)}.bt{font-weight:680;line-height:1}.bt small{display:block;font-size:11.5px;letter-spacing:.07em;color:var(--muted);font-weight:400}
.lang{margin-left:auto;display:flex;border:1px solid var(--line2);border-radius:99px;font-size:13px;font-weight:650}.lang span{padding:4px 10px}.lang span:first-child{background:var(--surface2);border-radius:99px}.acc{border:1px solid var(--line2);border-radius:99px;padding:4px 12px;font-size:13px;font-weight:650;margin-left:6px}
.jobs{display:flex;gap:20px;height:52px;align-items:stretch;font-size:15px;font-weight:600;color:var(--muted)}.jobs span{display:flex;align-items:center}.jobs .on{color:var(--gold-soft);box-shadow:inset 0 -2px var(--gold)}
.dk .hd{display:flex;align-items:center;gap:28px;height:63px}.dk .brand{height:auto}.dk .jobs{height:63px}
main{padding:8px 16px 20px}.dk main{padding:20px 24px}
.row{display:flex;gap:8px;align-items:center}.grow{flex:1;min-width:0}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:40px;padding:0 12px;border:1px solid var(--line2);border-radius:var(--r-sm);background:linear-gradient(180deg,var(--surface2),var(--surface));color:var(--txt);font:600 15px/1.2 var(--ui);white-space:nowrap}
.btn.sm{min-height:32px;font-size:13px;padding:0 10px}.btn.gold{background:var(--gold);border-color:var(--gold);color:var(--ink-on-gold);font-weight:680}.btn.full{width:100%}.btn.lit{border-color:var(--gold);color:var(--gold-soft)}.btn[disabled]{opacity:.45}
.btn.plain{background:none;border-color:transparent;color:var(--muted)}
.pick{flex:1;display:flex;align-items:center;gap:6px;height:40px;font-weight:680;font-size:14px}
.sel{flex:1;min-width:0;border:1px solid var(--line2);border-radius:var(--r-sm);background:var(--bg2);padding:4px 10px;min-height:48px}.sel small{display:block;font-size:12px;font-weight:650;letter-spacing:.1em;text-transform:uppercase;color:var(--muted2);line-height:1.3}.sel span{font-size:14px;font-weight:600;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;line-height:1.3}
.rl{display:flex;align-items:center;gap:8px;margin:10px 0 8px}.rl h2{font-size:15px;margin:0;flex:1;font-weight:680}
.lbl{font-size:12px;font-weight:650;letter-spacing:.1em;text-transform:uppercase;color:var(--muted2);margin:14px 0 6px}
.card{display:grid;grid-template-columns:96px 1fr;gap:12px;padding:10px;border:1px solid var(--line);border-radius:var(--r);background:linear-gradient(180deg,var(--surface2),var(--surface));box-shadow:var(--shadow)}
.card .art{width:96px;height:96px;border-radius:var(--r-sm);background:var(--art-well);overflow:hidden}.card img{width:100%;height:100%;object-fit:cover;display:block}
.card.tall{grid-template-columns:1fr;padding:0;overflow:hidden}.card.tall .art{width:100%;height:auto;aspect-ratio:4/3;border-radius:0}.card.tall .txt{padding:0 14px 14px}
.badges{display:flex;flex-wrap:wrap;gap:4px}.b{font-size:11.5px;font-weight:650;letter-spacing:.07em;text-transform:uppercase;border:1px solid currentColor;border-radius:6px;padding:0 6px;background:var(--badge-bg);line-height:1.6}
.kw{color:var(--eq-weapon)}.ks{color:var(--eq-secondary)}.ka{color:var(--eq-armor)}.ki{color:var(--item)}.kc{color:var(--cons)}.bs{color:var(--muted)}
.card h3{font-size:18px;font-weight:680;line-height:1.28;margin:4px 0 2px}.st{font-size:13px;color:var(--muted);margin:0;font-variant-numeric:tabular-nums}
.d{font-size:14px;line-height:1.5;color:var(--txt-soft);margin:4px 0 0;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.acts{display:flex;gap:6px;margin:6px 0 12px}.acts .btn{flex:1;font-size:14px;padding:0 6px}.acts .btn:last-child{flex:0 0 auto}
.gl{display:flex;justify-content:space-between;font-size:12px;font-weight:650;letter-spacing:.1em;text-transform:uppercase;color:var(--muted2);margin:12px 0 6px}
.chips{display:flex;flex-wrap:wrap;gap:6px}.chip{min-height:32px;display:inline-flex;align-items:center;padding:0 12px;border:1px solid var(--line2);border-radius:99px;font-size:14px;font-weight:600;background:var(--surface)}.chip.on{background:var(--gold);color:var(--ink-on-gold);border-color:var(--gold)}.chip.nt{border-color:var(--muted2);background:var(--surface2)}
.stp{display:grid;grid-template-columns:1fr auto;gap:4px 10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line)}.stp:last-child{border-bottom:0}.stp b{font-size:15px;font-weight:600}.stp small{display:block;font-size:13px;color:var(--muted)}.stp.off b,.stp.off small{color:var(--muted2)}
.num{display:flex;border:1px solid var(--line2);border-radius:var(--r-sm);overflow:hidden}.num span{width:40px;height:40px;display:flex;align-items:center;justify-content:center;background:var(--surface2);font-size:18px}.num span.v{background:var(--bg2);font:650 19px var(--mono);width:44px}.num span.x{opacity:.35}
.pane{width:320px;flex:none;border:1px solid var(--line);border-radius:var(--r);background:linear-gradient(180deg,var(--surface2),var(--surface));padding:16px;box-shadow:var(--shadow)}
.head{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:18px}.head h1{font-size:23px;font-weight:680;margin:0 6px 0 0}.pill{min-height:32px;display:inline-flex;align-items:center;padding:0 12px;border:1px solid var(--line2);border-radius:99px;font-size:14px;font-weight:600;color:var(--txt)}.pill.on{background:var(--gold);color:var(--ink-on-gold);border-color:var(--gold)}
.sheet{position:absolute;inset:0;background:var(--scrim);display:flex;align-items:flex-end}.sheet>div{width:100%;max-height:88%;overflow:auto;background:var(--surface);border-top:1px solid var(--line2);border-radius:var(--r) var(--r) 0 0;padding:14px 16px}.sheet h2{font-size:18px;margin:0 0 6px;display:flex;justify-content:space-between;align-items:center}
.lnk{display:flex;align-items:center;min-height:44px;border-bottom:1px solid var(--line);font-size:15px}.lnk.on{color:var(--gold-soft);font-weight:680}.lnk small{margin-left:auto;color:var(--muted);font-size:13px}
.plate{border:1px solid var(--line);border-radius:var(--r);background:linear-gradient(180deg,var(--surface2),var(--surface));padding:20px 16px;text-align:center}.plate .gly{width:40px;height:40px;margin:0 auto 8px;border-radius:8px;background:var(--art-well)}.plate h3{margin:0 0 4px;font-size:18px}.plate p{font-size:14px;color:var(--txt-soft);margin:0 0 12px}
.warn{border:1px solid var(--warn-line);background:var(--warn-bg);color:var(--warn-text);border-radius:var(--r-sm);padding:8px 10px;font-size:14px;margin:8px 0}
.toast{position:absolute;left:16px;right:16px;bottom:16px;background:var(--gold);color:var(--ink-on-gold);border-radius:var(--r-sm);padding:10px 12px;font-size:14px;font-weight:600;display:flex;justify-content:space-between;box-shadow:0 12px 30px -10px rgb(0 0 0/70%)}
.radio{display:flex;align-items:center;gap:10px;min-height:44px;border-bottom:1px solid var(--line);font-size:15px}.radio i{width:18px;height:18px;border:2px solid var(--line2);border-radius:50%;flex:none}.radio.on i{border-color:var(--txt);box-shadow:inset 0 0 0 4px var(--surface),inset 0 0 0 9px var(--txt)}.radio small{margin-left:auto;color:var(--muted);font-size:13px}
.lrow{display:grid;grid-template-columns:56px 1fr;gap:10px;align-items:center;padding:8px;border:1px solid var(--line);border-radius:var(--r-sm);background:var(--surface);margin-bottom:8px}.lrow .art{width:56px;height:56px;border-radius:8px;overflow:hidden;background:var(--art-well)}.lrow img{width:100%;height:100%;object-fit:cover}.lrow b{font-size:15px;display:block;line-height:1.3}.lrow small{font-size:13px;color:var(--muted)}.lrow.lit{border-color:var(--muted2);background:var(--surface2)}
.ovl{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:16px}.oc{border:1px solid var(--line);border-radius:var(--r);padding:14px;background:linear-gradient(180deg,var(--surface2),var(--surface));text-decoration:none;color:var(--txt);display:block}.oc h3{margin:0 0 4px;font-size:18px}.oc p{font-size:14px;color:var(--txt-soft);margin:4px 0}.oc.rec{border-color:var(--gold)}
table.dt{border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums}table.dt td,table.dt th{border:1px solid var(--line);padding:4px 8px;text-align:right}table.dt th:first-child,table.dt td:first-child{text-align:left}table.dt th{color:var(--muted);font-weight:650}
.bar{position:absolute;left:0;right:0;bottom:0;background:var(--surface2);border-top:1px solid var(--line2);padding:8px 16px}
.tick{width:22px;height:22px;border:2px solid var(--line2);border-radius:6px;flex:none}.tick.on{border-color:var(--txt);background:var(--txt)}
.ptag{display:inline-block;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--ann);border:1px solid var(--ann);border-radius:5px;padding:0 5px;margin-left:6px;line-height:1.5;vertical-align:middle}
.menu{position:absolute;background:var(--surface);border:1px solid var(--line2);border-radius:var(--r-sm);box-shadow:var(--shadow);padding:4px 0;z-index:2}.menu .lnk{padding:0 12px}.menu .lnk:last-child{border-bottom:0}
.fold{display:flex;align-items:center;justify-content:space-between;min-height:44px;border-top:1px solid var(--line);border-bottom:1px solid var(--line);font-size:15px;font-weight:600;margin-top:12px}.fold small{color:var(--muted);font-weight:400;font-size:13px}
.seg{display:flex;border:1px solid var(--line2);border-radius:var(--r-sm);overflow:hidden}.seg span{flex:1;min-height:40px;display:flex;align-items:center;justify-content:center;font-size:15px;font-weight:600;background:var(--surface)}.seg span+span{border-left:1px solid var(--line2)}.seg span.on{background:var(--surface2);box-shadow:inset 0 -2px var(--txt)}
.verdict{font-size:12px;font-weight:700;padding:1px 6px;border-radius:5px}.v-in{background:#2e4a2a;color:#cfe9c0}.v-later{background:#4a3f22;color:#f0dfa8}.v-no{background:#4a2626;color:#f0b6b0}
@media (max-width:600px){body{padding:12px 0}.doc,.cap,.ann{padding-left:12px;padding-right:12px}.ann{margin-left:12px}.frames{gap:20px}.ovl,.tw{padding:0 12px}.scr{border-radius:0;border-left:0;border-right:0}}`;

function phoneHead(job = 'roll', signed = true) {
  const j = (k, t) => `<span class="${job === k ? 'on' : ''}">${t}</span>`;
  return `<div class="hd"><div class="brand"><span class="logo"></span><span class="bt">Лут<small>DAGGERHEART</small></span><span class="lang"><span>RU</span><span>EN</span></span><span class="acc">${signed ? 'А' : 'Войти'}</span></div><div class="jobs">${j('roll', 'Бросок')}${j('tables', 'Таблицы')}${j('search', 'Поиск')}</div></div>`;
}
function deskHead(job = 'roll', signed = true) {
  const j = (k, t) => `<span class="${job === k ? 'on' : ''}">${t}</span>`;
  return `<div class="hd"><div class="brand"><span class="logo"></span><span class="bt">Лут<small>DAGGERHEART</small></span></div><div class="jobs">${j('roll', 'Бросок')}${j('tables', 'Таблицы')}${j('search', 'Поиск')}</div><span class="lang"><span>RU</span><span>EN</span></span><span class="acc">${signed ? 'А' : 'Войти'}</span></div>`;
}
function prune(css, body) {
  const media = css.slice(css.indexOf('@media'));
  const rules = css
    .slice(0, css.indexOf('@media'))
    .split('}')
    .filter((r) => r.trim());
  const used = new Set();
  for (const m of body.matchAll(/class="([^"]+)"/g))
    m[1].split(/\s+/).forEach((c) => used.add(c));
  const CLS = /\.([a-zA-Z][\w-]*)/g;
  const keep = rules.filter((r) => {
    const sel = r.slice(0, r.indexOf('{'));
    if (sel.includes(':root') || !/\.[a-zA-Z]/.test(sel)) return true;
    return sel.split(',').some((part) => [...part.matchAll(CLS)].every((m) => used.has(m[1])));
  });
  return keep.map((r) => r + '}').join('') + media;
}
function page(title, body) {
  const CSS2 = prune(CSS, body);
  return `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>${CSS2}</style></head><body>${body}</body></html>`;
}
function fr(cap, inner, ann, wide) {
  return `<section class="fr${wide ? ' wide' : ''}"><p class="cap">${cap}</p>${inner}${ann ? `<p class="ann">${ann}</p>` : ''}</section>`;
}
const stepper = (name, pool, v, opts = {}) =>
  `<div class="stp${opts.off ? ' off' : ''}${opts.mark ? ' ' + opts.mark : ''}"><div><b>${name}</b><small>${opts.cap || 'из ' + pool}</small></div><div class="num"><span class="${v === 0 || opts.off ? 'x' : ''}">−</span><span class="v">${v}</span><span class="${opts.off || opts.max ? 'x' : ''}">+</span></div></div>`;

module.exports = { L, ALL, SRC, card, page, fr, phoneHead, deskHead, stepper, esc, md };
