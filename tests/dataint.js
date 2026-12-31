/* Invariants of data.js, checked without a browser: ids, numbering, references,
   text hygiene and the files the records point at. */
const fs = require('fs');
const path = require('path');
const ROOT = require('path').join(__dirname, '..');
const { ok, failed } = require('./ok.js');

global.window = {};
require(path.join(ROOT, 'data.js'));
const L = global.window.LOOT;
const DATA = L.items,
  EQ = L.eq,
  ALT = L.alt,
  REFS = L.refs;
const ALL = [].concat(...Object.values(DATA), EQ);
/* A tier past an upgrade line's head; the twin of `isRung` in app/src/lib/roll.ts. */
const isRung = (x) => !!(x.eq && x.eq.line) && x.eq.line !== x.id;

console.log('identifiers');
const byId = {};
ALL.forEach((x) => {
  ok(!byId[x.id], 'duplicate id: ' + x.id);
  byId[x.id] = x;
});
ok(ALL.length === 1748, 'records are not 1748, but ' + ALL.length);
/* Vault of Ages numbers its cards by book volume and section, not straight
   through: voa2_a1 - volume two, first artifact. Links, filenames and list
   codes all hang on id, so the book's own scheme is different but just as
   strict. */
ALL.forEach((x) =>
  ok(
    /^[a-z]+\d+$/.test(x.id) || /^voa[1-4]_(t[1-4]|a|c)[a-z0-9]+$/.test(x.id),
    'odd id: ' + x.id
  )
);

console.log('required fields');
ALL.forEach((x) => {
  ['en', 'ende', 'ru', 'rud'].forEach((k) => {
    const v = x[k];
    // equipment without a feature has no description, and that is legitimate
    if (k.endsWith('e') && x.eq && v === '') return;
    if (k === 'rud' && x.eq && v === '') return;
    ok(typeof v === 'string' && v.length > 0, x.id + ': empty field ' + k);
  });
  ok(['item', 'consumable', 'equip'].indexOf(x.kind) >= 0, x.id + ': unknown kind ' + x.kind);
  ok(
    [
      'core',
      'hnf',
      'wondrous',
      'dread',
      'voa',
      'dv',
      'frame',
      'community',
      'arazo',
      'mwt',
      'ph',
      'lr',
      'vh',
      'fa',
      'ff',
      'mt',
      'gb',
      'bw'
    ].indexOf(x.src) >= 0,
    x.id + ': unknown src ' + x.src
  );
});
ALL.forEach((x) =>
  ok(
    (x.src === 'mwt') === (x.realm !== undefined),
    x.id + ': a realm off mwt, or mwt with none'
  )
);
/* A Pistolheart record names the volume it is printed in; no other record carries one. */
const VOLUMES = { ph: [1, 2, 3] };
ALL.forEach((x) => {
  const volumes = Object.hasOwn(VOLUMES, x.src) ? VOLUMES[x.src] : null;
  ok(
    (volumes !== null) === (x.vol !== undefined) &&
      (x.vol === undefined || volumes.includes(x.vol)),
    x.id + ': a volume off ph, ph with none, or an unknown volume ' + x.vol
  );
});

/* A Formidable Flasks record names its part: a basic flask or a Volume 2 family; no other
   record carries one. */
const FAMILIES = ['types', 'hearth', 'wild', 'shadow', 'storm', 'dream', 'gambler'];
ALL.forEach((x) =>
  ok(
    (x.src === 'ff') === (x.family !== undefined) &&
      (x.family === undefined || FAMILIES.includes(x.family)),
    x.id + ': a family off ff, ff with none, or an unknown family ' + x.family
  )
);

/* The rarity a book prints for the item: every plain record of Many Worlds Tavern and
   Fitzgibbon's, no other record, and never beside an alternate-table rarity. */
const RARITIES = ['common', 'uncommon', 'rare', 'very_rare', 'legendary'];
const ALT_IDS = new Set(
  Object.values(ALT).flatMap((byRarity) =>
    Object.values(byRarity).flatMap((cols) => [].concat(...Object.values(cols)))
  )
);
ALL.forEach((x) => {
  const plain = ['mwt', 'fa'].includes(x.src) && !x.eq && x.tier === undefined;
  ok(
    plain === (x.print_rarity !== undefined),
    x.id + ': print_rarity off a plain mwt or fa record, or missing on one'
  );
  ok(
    x.print_rarity === undefined || RARITIES.includes(x.print_rarity),
    x.id + ': unknown print_rarity ' + x.print_rarity
  );
  ok(
    x.print_rarity === undefined || !ALT_IDS.has(x.id),
    x.id + ': print_rarity beside an alternate-table rarity'
  );
});

console.log('text hygiene');
function hygiene(x) {
  ['en', 'ende', 'ru', 'rud'].forEach((k) => {
    const v = x[k] || '';
    ok(v === v.trim(), x.id + '.' + k + ': whitespace at the edges');
    ok(!/\s\s/.test(v), x.id + '.' + k + ': double space');
    ok(!/<[a-z/]/i.test(v), x.id + '.' + k + ': markup in the text');
    /* daggerheart.su ships markdown: emphasis and rule links. Emphasis is the
       catalog's own formatted text now ("formatted text" below); code spans
       and links are not in the subset. */
    ok(!/`/.test(v), x.id + '.' + k + ': markdown code in the text');
    ok(!/\[[^\]]*\]\(|\/rule\/|#\{|\}#/.test(v), x.id + '.' + k + ': leftover markdown link');
    /* Those same links lost the space that followed them, gluing a rule term to
       the next word: "within Meleerange", "bonus to your Proficiencyon". */
    ok(
      !/(Melee|Close|Far|Proficiency|Evasion|Spellcast|advantage|disadvantage)(range|on|of|to|with)\b/.test(
        v
      ),
      x.id + '.' + k + ': words glued together after a link'
    );
    ok(!/�/.test(v), x.id + '.' + k + ': broken character');
    /* The source book ships typographic apostrophes (U+2019, and U+02BC for
       good measure) in both languages; the catalog was normalized to ASCII
       but that added no guard, so the next ingest could silently reintroduce
       them. This covers the whole class rather than only en/ende. */
    ok(!/[‘’ʼ“”]/.test(v), x.id + '.' + k + ': typographic apostrophe or quotation mark');
  });
  ok(!/^[a-z]/.test(x.en), x.id + ': English name starts lowercase — ' + x.en);
  ok(!/^[а-яё]/.test(x.ru), x.id + ': Russian name starts lowercase — ' + x.ru);
}
ALL.forEach(hygiene);
/* A set's bonus is record text too, drawn on every member's card. */
Object.entries(L.sets || {}).forEach(([key, s]) => hygiene(Object.assign({ id: key }, s)));

/* The record texts are the formatted-text subset (docs/specs/FEATURES.md,
   "Records", "Formatted text"); the parser is the app's own. */
console.log('formatted text');
const { parseMarkup, markupText, inlineText } = require(
  path.join(ROOT, 'app', 'src', 'lib', 'markup.ts')
);
const STYLE = require(path.join(ROOT, 'tools', 'desc-style.mjs'));
const ESCAPE = /\\([!-/:-@[-`{-~])/g;
/** Returns what is wrong with the formatted text `src`, as messages. */
function markupProblems(src) {
  const out = [];
  const plain = markupText(src);
  const escaped = [...src.matchAll(ESCAPE)].filter((m) => m[1] === '*').length;
  /* A star left in the text that no escape wrote is a run nothing matched. */
  if ((plain.match(/\*/g) || []).length !== escaped)
    out.push('an unmatched * (write a literal star as \\*)');
  const bare = src.replace(/\\([!-/:-@[-`{-~])|\*+/g, (m, p) => p || '');
  if (!src.split('\n').some((l) => l.startsWith('|')) && plain !== bare)
    out.push('the text without its markup is not the source without its markers');
  return out;
}
/** Returns the count of each construct in `src`: bold, italic, list items, table rows. */
function markupShape(src) {
  const n = { b: 0, i: 0, li: 0, rows: 0 };
  const walk = (c) =>
    c.forEach((x) => {
      if (x.t === 'text') return;
      n[x.t]++;
      walk(x.c);
    });
  for (const b of parseMarkup(src)) {
    if (b.t === 'p') walk(b.c);
    else if (b.t === 'table') {
      n.rows += b.rows.length + 1;
      [b.head, ...b.rows].forEach((row) => row.forEach(walk));
    } else {
      n.li += b.items.length;
      b.items.forEach(walk);
    }
  }
  return JSON.stringify(n);
}
/* The style tool keeps the exceptions beside the overrides, each with its reason. */
const SHAPE_EXCEPTIONS = STYLE.SHAPE_EXCEPTIONS;
/** Returns what in `L` does not follow the catalog style, as messages. */
function styleProblems(data, overrides) {
  try {
    return STYLE.convert(data, overrides).changes.map((c) => {
      const a = c.before.split('\n');
      const b = c.after.split('\n');
      const k = Math.max(
        0,
        a.findIndex((line, i) => line !== b[i])
      );
      return (
        c.id +
        '.' +
        (c.lang === 'en' ? 'ende' : 'rud') +
        ': does not follow the catalog style (FEATURES.md, "Records", "Catalog style") - run node tools/desc-style.mjs --write, or add an override with its reason: ' +
        a[k] +
        ' -> ' +
        b[k]
      );
    });
  } catch (e) {
    return [e.message];
  }
}
const DICE = /\bd\d|\bRolls?\b|Бросо?к/;
/** Returns whether `x` is a line's `***Name:***` label: a bold run around one italic run. */
const isLabel = (x) =>
  x.t === 'b' && x.c.length === 1 && x.c[0].t === 'i' && inlineText(x.c).endsWith(':');
/** Returns the spans of `src`, a line's label aside, that hold a die or a roll (S5). */
function diceProblems(src) {
  const out = [];
  const line = (c) =>
    c.forEach((x, k) => {
      if (x.t !== 'text' && !(k === 0 && isLabel(x)) && DICE.test(inlineText(x.c)))
        out.push(
          'a die or a roll in a span: ' + inlineText(x.c) + ' (dice and rolls stay plain)'
        );
    });
  for (const b of parseMarkup(src)) {
    if (b.t === 'p') line(b.c);
    else if (b.t === 'table') [b.head, ...b.rows].forEach((row) => row.forEach(line));
    else b.items.forEach(line);
  }
  return out;
}
console.log('catalog style');
styleProblems(L).forEach((p) => ok(false, p));
const TEXTS = [
  ...ALL,
  ...Object.entries(L.sets || {}).map(([key, s]) => Object.assign({ id: 'set ' + key }, s)),
  ...Object.entries(REFS || {}).map(([key, r]) => Object.assign({ id: 'ref ' + key }, r))
];
TEXTS.forEach((x) => {
  ['ende', 'rud'].forEach((k) => {
    markupProblems(x[k] || '').forEach((p) => ok(false, x.id + '.' + k + ': ' + p));
    diceProblems(x[k] || '').forEach((p) => ok(false, x.id + '.' + k + ': ' + p));
  });
  const same = markupShape(x.ende || '') === markupShape(x.rud || '');
  if (SHAPE_EXCEPTIONS.has(x.id))
    ok(!same, x.id + ': EN and RU now share their markup; drop it from SHAPE_EXCEPTIONS');
  else
    ok(
      same,
      x.id +
        ': EN and RU differ in markup - ' +
        markupShape(x.ende || '') +
        ' against ' +
        markupShape(x.rud || '')
    );
});
/* The checks themselves, on records that break them. */
ok(
  markupProblems('*open and closed').some((p) => p.includes('unmatched')),
  'an unmatched * passes the check'
);
ok(markupProblems('\\*literal\\*').length === 0, 'an escaped * fails the check');
ok(
  markupShape('*Name:* one') !== markupShape('Имя: один'),
  'an EN and RU pair with different markup passes the shape check'
);
ok(
  styleProblems(
    { items: {}, eq: [{ id: 'q0', eq: {}, src: 'core', ende: '*Reliable:* +1', rud: '' }] },
    []
  ).some((p) => p.includes('does not follow the catalog style')),
  'a label in the wrong form passes the catalog style check'
);
ok(
  diceProblems('**Roll a d6** now').length === 1,
  'a bold die at a line start passes the dice guard'
);
ok(diceProblems('Roll **a d6** now').length === 1, 'a bold die passes the dice guard');
ok(
  diceProblems('***Spellcast Roll:*** x').length === 0,
  'a label that opens its line fails the dice guard'
);

console.log('table numbering');
const ROLL_POOLS = [];
Object.keys(DATA).forEach((table) => {
  if (table === 'frames' || table === 'starting') return;
  if (table === 'community') {
    const byC = {};
    DATA[table].forEach((x) => {
      (byC[x.community] = byC[x.community] || []).push(x);
    });
    ok(Object.keys(byC).length === 9, 'communities are not 9');
    Object.entries(byC).forEach(([community, rows]) =>
      ROLL_POOLS.push([table + '/' + community, rows])
    );
  } else if (table === 'voa') {
    /* A Vault roll is within its printed section, so each section is its own
       pool rather than a position in the whole book. */
    const byT = {};
    DATA[table].forEach((x) => {
      const part = x.voa_section || x.tier;
      (byT[part] = byT[part] || []).push(x);
    });
    ok(
      Object.keys(byT).length === 6,
      'Vault of Ages sections are not 6, but ' + Object.keys(byT).length
    );
    Object.entries(byT).forEach(([tier, rows]) => ROLL_POOLS.push([table + '/' + tier, rows]));
  } else if (table === 'mwt') {
    /* Each realm is its own card set, rolled inside its own deck. */
    const byR = {};
    DATA[table].forEach((x) => {
      (byR[x.realm] = byR[x.realm] || []).push(x);
    });
    ok(
      JSON.stringify(Object.keys(byR)) ===
        JSON.stringify(['sporopolis', 'wagerwood', 'warrens', 'godsvale', 'hornet', 'drome']),
      'Many Worlds Tavern realms are not the six in release order: ' + Object.keys(byR)
    );
    ok(
      JSON.stringify(Object.values(byR).map((rows) => rows.length)) === '[20,20,21,20,11,17]',
      'Many Worlds Tavern realm sizes are not 20/20/21/20/11/17'
    );
    Object.entries(byR).forEach(([realm, rows]) =>
      ROLL_POOLS.push([table + '/' + realm, rows])
    );
  } else if (table === 'ff') {
    /* The books' first d6 picks the part, the second the flask: seven pools of six. */
    const byF = {};
    DATA[table].forEach((x) => {
      (byF[x.family] = byF[x.family] || []).push(x);
    });
    ok(
      JSON.stringify(Object.keys(byF)) === JSON.stringify(FAMILIES),
      'Formidable Flasks parts are not the seven in book order: ' + Object.keys(byF)
    );
    ok(
      Object.values(byF).every((rows) => rows.length === 6),
      'a Formidable Flasks part does not hold six flasks'
    );
    Object.entries(byF).forEach(([family, rows]) =>
      ROLL_POOLS.push([table + '/' + family, rows])
    );
  } else {
    /* An upgrade line is one roll row, its head (docs/specs/FEATURES.md, "Rolling"). */
    ROLL_POOLS.push([table, DATA[table].filter((x) => !isRung(x))]);
  }
});
const ROLLED = new Set(ROLL_POOLS.flatMap(([, rows]) => rows));
ALL.forEach((x) =>
  ok(ROLLED.has(x) === (x.roll != null), x.id + ': roll number does not match pool membership')
);
ROLL_POOLS.forEach(([name, rows]) => {
  const rolls = rows.map((x) => x.roll);
  ok(
    rolls.every((n) => Number.isInteger(n) && n > 0),
    name + ': roll number is not a positive integer'
  );
  ok(new Set(rolls).size === rolls.length, name + ': duplicate roll number');
  ok(
    [...rolls].sort((a, b) => a - b).join() === rows.map((_, i) => i + 1).join(),
    name + ': numbers do not cover 1-' + rows.length
  );
  ok(
    rolls.every((n, i) => n === i + 1),
    name + ': roll numbers do not ascend in table order'
  );
});
/* Every line inside a roll pool has exactly one rolled record, its head; every other
   line (the campaign frames, the Core equipment) has none. */
const LINES = new Map();
ALL.forEach((x) => {
  if (x.eq && x.eq.line)
    (LINES.get(x.eq.line) || LINES.set(x.eq.line, []).get(x.eq.line)).push(x);
});
LINES.forEach((rows, line) => {
  const rolled = rows.filter((x) => x.roll != null);
  const pooled = rows.some((x) => ROLLED.has(x));
  ok(
    pooled ? rolled.length === 1 && rolled[0].id === line : rolled.length === 0,
    'line ' +
      line +
      ': rolled records are ' +
      rolled.map((x) => x.id).join() +
      ', not its head only'
  );
});

console.log('alternate tables');
['item', 'consumable'].forEach((kind) => {
  Object.keys(ALT[kind]).forEach((rar) => {
    ['hope', 'fear'].forEach((col) => {
      const ids = ALT[kind][rar][col];
      ok(ids.length === 12, 'alt/' + kind + '/' + rar + '/' + col + ': not 12 entries');
      ids.forEach((id) => {
        ok(!!byId[id], 'alt/' + kind + '/' + rar + '/' + col + ': no record ' + id);
        ok(
          byId[id] && byId[id].kind === kind,
          'alt/' + kind + ': ' + id + ' is actually ' + (byId[id] || {}).kind
        );
      });
    });
  });
});

console.log('cross-references between records');
ALL.forEach((x) => {
  if (x.craft) {
    ok(
      Array.isArray(x.craft) && x.craft.length > 0,
      x.id + ': craft should be a non-empty list of ids'
    );
    const ids = [].concat(x.craft);
    ok(new Set(ids).size === ids.length, x.id + ': craft names one id twice');
    ok(ids.indexOf(x.id) < 0, x.id + ': upgrades into itself');
    ids.forEach((id) => ok(!!byId[id], x.id + ': upgrades into a nonexistent ' + id));
  }
  (x.refs || []).forEach((r) => ok(!!REFS[r], x.id + ': reference to an unknown card ' + r));
});
Object.keys(REFS).forEach((k) => {
  ok(
    ALL.some((x) => (x.refs || []).indexOf(k) >= 0),
    'card ' + k + ' is not mentioned by any record'
  );
  ['en', 'ende', 'ru', 'rud', 'url'].forEach((f) =>
    ok(!!REFS[k][f], 'card ' + k + ' is missing field ' + f)
  );
});

console.log('tiers and the Vault of Ages sections');
ALL.forEach((x) => {
  if ('tier' in x) ok([1, 2, 3, 4].includes(x.tier), x.id + ': tier outside 1-4');
  if (!('voa_section' in x)) return;
  ok(
    x.src === 'voa' && ['artifact', 'cursed'].includes(x.voa_section),
    x.id + ': voa_section off Vault of Ages or of an unknown value ' + x.voa_section
  );
  ok(!('tier' in x) && !(x.eq && 'tier' in x.eq), x.id + ': voa_section stands beside a tier');
});

console.log('equipment');
const TRAITS = [
  'agility',
  'strength',
  'finesse',
  'instinct',
  'presence',
  'knowledge',
  'spellcast',
  'any'
];
const RANGES = ['melee', 'veryclose', 'close', 'far', 'veryfar'];
/* A book's equipment that rolls on its own table lives in items.<book> with
   its stat block; the eq array holds the two base books only. */
EQ.forEach((x) => {
  ok(!!x.eq, x.id + ': no eq block');
  ok(['core', 'hnf'].indexOf(x.src) >= 0, x.id + ': eq record from ' + x.src);
});
const EQUIP = ALL.filter((x) => x.eq);
EQUIP.forEach((x) => {
  const e = x.eq;
  ok(['weapon', 'secondary', 'armor'].indexOf(e.t) >= 0, x.id + ': unknown type ' + e.t);
  /* The key is absent, never null, where the book prints no tier: only on its artifacts and
     cursed objects. */
  ok(
    [1, 2, 3, 4].includes(e.tier) || (x.voa_section && !('tier' in e)),
    x.id + ': tier outside 1-4'
  );
  if (e.t === 'armor') {
    ok(
      e.as > 0 && Array.isArray(e.th) && e.th.length === 2,
      x.id + ': armor is missing thresholds or a score'
    );
    ok(e.th[0] < e.th[1], x.id + ': thresholds are not ascending');
    ok(
      e.tr === null && e.rg === null && e.bu === null,
      x.id + ': armor has weapon fields filled in'
    );
  } else {
    ok(TRAITS.indexOf(e.tr) >= 0, x.id + ': trait ' + e.tr);
    ok(RANGES.indexOf(e.rg) >= 0, x.id + ': range ' + e.rg);
    ok(/^d\d+(\+\d+)?$/.test(e.dmg || ''), x.id + ': damage ' + e.dmg);
    ok(['phy', 'mag', 'any'].indexOf(e.dt) >= 0, x.id + ': damage type ' + e.dt);
    ok(['phy', 'mag'].indexOf(e.cls) >= 0, x.id + ': class ' + e.cls);
    ok(e.bu === 1 || e.bu === 2 || e.bu === 'any', x.id + ': burden ' + e.bu);
    ok(e.as === null && e.th === null, x.id + ': weapon has armor fields filled in');
  }
  if (e.line) {
    ok(!!byId[e.line], x.id + ': upgrade line points at a nonexistent ' + e.line);
    ok(
      byId[e.line] && byId[e.line].eq.t === e.t,
      x.id + ': upgrade line is a different equipment type'
    );
  }
});
/* four steps per line, and the head is its own first step; a named chain
   outside Core and Hope & Fear is a craft chain (DECISIONS, "Frostwyrd is a
   two-step craft chain"). Lines outside `eq` (frames, Arazo's Artifacts)
   hold the same rule. */
const lines = {};
EQUIP.filter((x) => x.eq.line).forEach((x) => {
  (lines[x.eq.line] = lines[x.eq.line] || []).push(x);
});
Object.keys(lines).forEach((head) => {
  const tiers = lines[head].map((x) => x.eq.tier).sort((a, b) => a - b);
  ok(tiers.join() === '1,2,3,4', 'line ' + head + ': tiers ' + tiers.join());
  ok(byId[head].eq.tier === 1, 'line ' + head + ' does not start at tier 1');
});
ok(
  Object.keys(lines).length === 105,
  'upgrade lines are not 105, but ' + Object.keys(lines).length
);

/* The corrections of docs/provenance/ and docs/rights/ registers that a data edit could
   undo, one row per [id, path, check, value]. tests/derived.js pins f6, f37-f40, lr12,
   voa3_t4a and mw87. Not pinned: voa4_t2a (site wording only), voa4_t3a (an absent
   clause) and the "Kept as printed" rows. */
console.log('errata');
const ERRATA = [
  ['q18', 'eq.dmg', 'is', 'd10+2'],
  ['q12', 'eq.dmg', 'is', 'd8+3'],
  ['q49', 'eq.dmg', 'is', 'd8+6'],
  ['q116', 'eq.dmg', 'is', 'd8+9'],
  ['q184', 'eq.dmg', 'is', 'd8+12'],
  ['q2', 'eq.dmg', 'is', 'd10+3'],
  ['q39', 'eq.dmg', 'is', 'd10+6'],
  ['q106', 'eq.dmg', 'is', 'd10+9'],
  ['q174', 'eq.dmg', 'is', 'd10+12'],
  ['voa1_t4c', 'eq.dmg', 'is', 'd10+15'],
  ['voa4_t3h', 'eq.dmg', 'is', 'd6+8'],
  ['q12', 'ende', 'lacks', 'Cumbersome'],
  ['q49', 'ende', 'lacks', 'Cumbersome'],
  ['q116', 'ende', 'lacks', 'Cumbersome'],
  ['q184', 'ende', 'lacks', 'Cumbersome'],
  ['dve9', 'ende', 'lacks', 'before before'],
  ['voa3_t2d', 'ende', 'lacks', 'Once per day'],
  ['voa3_t4i', 'ende', 'lacks', 'Once per day'],
  ['voa4_t3d', 'ende', 'lacks', "Saint's Ensemble:"],
  ['voa4_t3e', 'ende', 'lacks', "Saint's Ensemble:"],
  ['voa4_t3f', 'ende', 'lacks', "Saint's Ensemble:"],
  ['voa4_t3d', 'rud', 'lacks', '+2 к Уклонению'],
  ['voa4_t3e', 'rud', 'lacks', '+2 к Уклонению'],
  ['voa4_t3f', 'rud', 'lacks', '+2 к Уклонению'],
  ['cc56', 'ende', 'has', '1d10 HP or 1d10 Stress'],
  ['q280', 'ende', 'has', 'available Armor Slots'],
  ['dve7', 'ende', 'has', 'lose those conditions'],
  ['di3', 'ende', 'has', 'you roll on a damage die'],
  ['di5', 'ende', 'has', 'you roll on a damage die'],
  ['voa1_t3f', 'ende', 'has', 'killing blow'],
  ['voa1_t4h', 'ende', 'has', 'Protective'],
  ['voa2_t4f', 'ende', 'has', 'Recall Cost:*** 2\n***Cut the Veil:***'],
  ['voa3_t2d', 'ende', 'has', 'long rest'],
  ['voa3_t4i', 'ende', 'has', 'long rest'],
  ['voa4_t1b', 'ende', 'has', 'The creature remains'],
  ['voa4_t2c', 'ende', 'has', 'to Armor Score;'],
  ['voa4_t2e', 'ende', 'has', 'Horrified:'],
  ['voa4_t2e', 'ende', 'has', 'until the scene ends'],
  ['voa4_t3d', 'ende', 'has', 'to Armor Score; when'],
  ['voa4_t3i', 'ende', 'has', 'to Evasion; on a successful attack'],
  ['voa4_t4c', 'ende', 'has', 'you clear a Hit Point'],
  ['voa4_t4d', 'ende', 'has', 'Spellcast Rolls'],
  ['voa4_t4i', 'ende', 'has', '\u22121 to Finesse'],
  ['voa4_t1d', 'ende', 'has', 'Downtime move'],
  ['voa4_a1', 'ende', 'has', 'or your adversary marks their last Hit Point'],
  ['voa4_a2', 'ende', 'has', 'well-being; you gain'],
  ['voa4_a3', 'ende', 'has', 'Stress remaining'],
  ['voa4_a3', 'ende', 'has', 'instead, and gain advantage'],
  ['voa4_a3', 'ende', 'has', 'They choose whether'],
  ['voa4_t1b', 'rud', 'has', 'падает наземь'],
  ['voa4_t2c', 'rud', 'has', '; \u22121 к Уклонению'],
  ['voa4_t2e', 'rud', 'has', 'Устрашён'],
  ['voa4_t3i', 'rud', 'has', '\u22121 к Уклонению; при успешной атаке'],
  ['voa4_t4i', 'rud', 'has', '\u22121 к Искусности'],
  ['voa4_t4d', 'rud', 'has', 'Броскам Заклинаний'],
  ['q301', 'eq.bu', 'is', 1],
  ['voa1_t1a', 'eq.t', 'is', 'weapon'],
  ['voa1_t3f', 'eq.dt', 'is', 'mag'],
  ['voa1_t4h', 'eq.tr', 'is', 'strength'],
  ['voa2_t3c', 'eq.dt', 'is', 'mag'],
  ['voa2_t3c', 'en', 'is', 'Mossblossom Staff'],
  ['voa3_t2b', 'eq.as', 'is', 3],
  ['voa3_t3d', 'eq.rg', 'is', 'veryclose'],
  ['voa4_t3f', 'recall', 'is', 2],
  ['voa4_t4g', 'eq.tr', 'is', 'finesse'],
  ['voa4_a3', 'voa_section', 'is', 'artifact']
];
ERRATA.forEach(([id, path, check, value]) => {
  const got = path.split('.').reduce((o, k) => (o ? o[k] : undefined), byId[id]);
  const pass =
    check === 'is'
      ? got === value
      : typeof got === 'string' && got.indexOf(value) >= 0 === (check === 'has');
  ok(pass, id + ': ' + path + ' ' + check + ' ' + value + ' fails, got ' + got);
});
ok(
  REFS['powerful-beast'].ende.indexOf('Strength +3, Evasion +1') >= 0,
  'refs.powerful-beast: the English text lacks "Strength +3, Evasion +1"'
);
ok(
  L.sets['saints-ensemble'].ende.indexOf('gain +2 Evasion') >= 0,
  'sets.saints-ensemble: the English text lacks "gain +2 Evasion"'
);

console.log('sets');
const sets = {};
ALL.forEach((x) => {
  if (x.set == null) return;
  ok(/^[a-z0-9-]+$/.test(x.set), x.id + ': odd set key ' + x.set);
  (sets[x.set] = sets[x.set] || []).push(x);
});
Object.entries(sets).forEach(([key, members]) =>
  ok(members.length >= 2, 'set ' + key + ' has fewer than two members')
);
Object.entries(L.sets || {}).forEach(([key, s]) => {
  ok((sets[key] || []).length >= 2, 'sets.' + key + ' is carried by fewer than two records');
  ['en', 'ru', 'ende', 'rud'].forEach((f) =>
    ok(typeof s[f] === 'string' && s[f].length > 0, 'sets.' + key + ' is missing field ' + f)
  );
});

console.log('files');
ALL.forEach((x) => {
  if (!x.img) return;
  ok(fs.existsSync(path.join(ROOT, 'img', x.img)), x.id + ': missing file img/' + x.img);
  ok(
    fs.existsSync(path.join(ROOT, 'og', x.img.replace(/\.webp$/, '.jpg'))),
    x.id + ': missing file og/' + x.img.replace(/\.webp$/, '.jpg')
  );
});
/* Several records may point at one file: the book gives an upgraded weapon the
   same picture as its base, and four copies of the same bytes helped nobody. */
const used = new Set(ALL.filter((x) => x.img).map((x) => x.img));
fs.readdirSync(path.join(ROOT, 'img')).forEach((f) => {
  if (!f.endsWith('.webp')) return;
  ok(used.has(f), 'picture img/' + f + ' belongs to nobody');
});
/* Same trap, ingest side: a stray og/<id>.jpg with no claiming record passes
   every other gate. og/ is named after the asset (img/<asset>.webp), not the
   record id, so this is the same `used` set, just re-suffixed. */
const usedJpg = new Set(Array.from(used).map((f) => f.replace(/\.webp$/, '.jpg')));
fs.readdirSync(path.join(ROOT, 'og')).forEach((f) => {
  if (f === '_share.jpg' || f === '_share_en.jpg' || !f.endsWith('.jpg')) return;
  ok(usedJpg.has(f), 'picture og/' + f + ' belongs to nobody');
});
// One stub per record per language: i/ Russian, i/en/ English.
['i', 'i/en'].forEach(function (dir) {
  ALL.forEach((x) =>
    ok(
      fs.existsSync(path.join(ROOT, dir, x.id + '.html')),
      x.id + ': no stub page in ' + dir + '/'
    )
  );
  ok(
    fs.readdirSync(path.join(ROOT, dir)).filter((f) => f.endsWith('.html')).length ===
      ALL.length,
    'stubs in ' + dir + '/ do not equal the record count'
  );
});

/* Rows draw img/thumb/ (docs/specs/FEATURES.md, "Records"), and a missing
   thumbnail is a broken row picture no other gate sees. */
console.log('thumbnails');
const THUMB = path.join(ROOT, 'img', 'thumb');
const pics = fs.readdirSync(path.join(ROOT, 'img')).filter((f) => f.endsWith('.webp'));
/* The size of a lossy WebP from its header, or null for another kind of file. */
const webpSize = (buf) =>
  buf.length >= 30 &&
  buf.toString('latin1', 0, 4) === 'RIFF' &&
  buf.toString('latin1', 8, 12) === 'WEBP' &&
  buf.toString('latin1', 12, 16) === 'VP8 '
    ? [buf.readUInt16LE(26) & 0x3fff, buf.readUInt16LE(28) & 0x3fff]
    : null;
pics.forEach((f) => {
  const size = webpSize(fs.readFileSync(path.join(ROOT, 'img', f)));
  ok(!!size && size[0] === 640 && size[1] === 640, 'img/' + f + ' is not a lossy 640x640 WebP');
});
ok(fs.existsSync(THUMB), 'img/thumb/ is missing - run node tools/artwork/run.mjs thumbs');
if (fs.existsSync(THUMB)) {
  const thumbs = fs.readdirSync(THUMB);
  thumbs.forEach((f) => ok(f.endsWith('.webp'), 'img/thumb/' + f + ' is not a thumbnail'));
  const have = new Set(thumbs);
  pics.forEach((f) =>
    ok(
      have.has(f),
      'img/' +
        f +
        ' has no thumbnail img/thumb/' +
        f +
        ' - run node tools/artwork/run.mjs thumbs, docs/artwork.md'
    )
  );
  const picSet = new Set(pics);
  thumbs
    .filter((f) => f.endsWith('.webp'))
    .forEach((f) => {
      ok(picSet.has(f), 'thumbnail img/thumb/' + f + ' belongs to no picture');
      const size = webpSize(fs.readFileSync(path.join(THUMB, f)));
      ok(!!size, 'img/thumb/' + f + ' is not a lossy WebP');
      if (!size) return;
      const [w, h] = size;
      ok(w === 160 && h === 160, 'img/thumb/' + f + ' is ' + w + 'x' + h + ', not 160x160');
    });
}

console.log('shared pictures');
const shared = {};
ALL.filter((x) => x.img).forEach((x) => {
  (shared[x.img] = shared[x.img] || []).push(x);
});
Object.keys(shared).forEach((img) => {
  const rows = shared[img];
  if (rows.length < 2) return;
  // sharing is only legitimate inside one upgrade line
  const lines = new Set(rows.map((r) => (r.eq && r.eq.line) || r.id));
  ok(
    lines.size === 1,
    'picture ' + img + ' is shared by unrelated records: ' + rows.map((r) => r.en).join(', ')
  );
});
/* Extraction used to swallow the row that followed the last one in a table:
   the next item's name in caps, or the header of the next table, ended up glued
   to a description — and the last row itself came out truncated (issues #1, #3). */
console.log('descriptions carry no stray text');
const HEADERS = [
  'Название Характеристика',
  'Name Trait Range',
  'Базовые Пороги',
  'Base Thresholds',
  'Хват Свойство',
  'Burden Feature',
  'Название Пороги',
  'Показатель Брони Свойство'
];
const ENDS = /[.!?»)”"’\]]\s*$/;
ALL.forEach((x) => {
  [
    [
      'ende',
      x.ende,
      /(?:^|[.\s])((?:[A-ZÄÖÜÉ][A-ZÄÖÜÉ’'-]{2,}\s+){0,4}[A-ZÄÖÜÉ][A-ZÄÖÜÉ’'-]{2,})\s*$/
    ],
    ['rud', x.rud, /(?:^|[.\s])((?:[А-ЯЁ][А-ЯЁ-]{2,}\s+){0,4}[А-ЯЁ][А-ЯЁ-]{2,})\s*$/]
  ].forEach(([f, t, caps]) => {
    t = (t || '').trim();
    if (!t) return;
    HEADERS.forEach((h) => ok(t.indexOf(h) < 0, x.id + '.' + f + ': table header «' + h + '»'));
    const m = caps.exec(t);
    ok(!m || m[1].length <= 5, x.id + '.' + f + ': caps in the tail «' + (m && m[1]) + '»');
  });
  /* one language finishing a sentence where the other does not means one of
     them lost its tail */
  const e = (x.ende || '').trim(),
    r = (x.rud || '').trim();
  if (e && r)
    ok(
      ENDS.test(e) === ENDS.test(r),
      x.id +
        ': sentence ends differently — EN «…' +
        e.slice(-30) +
        '» / RU «…' +
        r.slice(-30) +
        '»'
    );
});

/* the tier 4 armor that was missing from Hope & Fear entirely */
['Hallowed Heroplate', 'Resonant Harness'].forEach((n) =>
  ok(
    EQ.some((x) => x.en === n),
    'missing armor ' + n
  )
);
const t4 = EQ.filter((x) => x.src === 'hnf' && x.eq.t === 'armor' && x.eq.tier === 4);
ok(t4.length === 10, 'tier 4 armor from H&F is not 10, but ' + t4.length);

/* A table-header word once slipped into a name straight out of the book's
   tables: «Брони Ускользающее Лезвие» (Armor[-header-word] Elusive Blade).
   A header word has nowhere else to come from at the start of a name. */
console.log('names carry no header words');
const HEADWORDS = [
  'Брони',
  'Броня',
  'Оружие',
  'Оружия',
  'Предмет',
  'Расходник',
  'Название',
  'Ранг',
  'Свойство',
  'Хват',
  'Урон',
  'Дистанция',
  'Характеристика',
  'Пороги',
  'Показатель'
];
/* Names whose first word is their own noun, as the card prints it: mw52 Chef's Weapons. */
const HEADWORD_NAMES = new Set(['mw52']);
ALL.forEach((x) => {
  const first = x.ru.split(' ')[0];
  ok(
    HEADWORD_NAMES.has(x.id) || !(HEADWORDS.indexOf(first) >= 0 && x.ru.split(' ').length > 1),
    x.id + ': name starts with a header word — ' + x.ru
  );
  ok(
    !/^(Name|Trait|Range|Damage|Burden|Feature|Base)\b/.test(x.en),
    x.id + ': English name is a table header word — ' + x.en
  );
});

/* no two files may hold the same bytes */
const crypto = require('crypto');
const seen = {};
fs.readdirSync(path.join(ROOT, 'img')).forEach((f) => {
  if (!f.endsWith('.webp')) return;
  const sum = crypto
    .createHash('md5')
    .update(fs.readFileSync(path.join(ROOT, 'img', f)))
    .digest('hex');
  ok(!seen[sum], 'img/' + f + ' is a byte-for-byte copy of ' + seen[sum]);
  seen[sum] = f;
});

console.log(failed() ? '\n' + failed() + ' FAILED' : '\ndata: every invariant holds');
process.exit(failed() ? 1 : 0);
