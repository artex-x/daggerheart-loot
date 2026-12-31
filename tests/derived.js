/* data.json and catalog.csv are generated from data.js and live beside it,
   not committed. Inside `npm run check` they are already rebuilt by
   `npm run data` right before this check, so here the generator is compared
   with its own fresh output; no file is committed, so no CI step compares a
   commit. The last section checks the decisions registry: the index
   docs/DECISIONS.md against tools/decisions.js and every quoted citation. */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const D = require(path.join(ROOT, 'tools', 'derived.js'));
const { ok, failed } = require('./ok.js');
/* The content checks below read a record's text as it reads, without its markup. */
const { markupText } = require(path.join(ROOT, 'app', 'src', 'lib', 'markup.ts'));

global.window = {};
require(path.join(ROOT, 'data.js'));
const L = global.window.LOOT;

console.log('generated files match data.js');
[
  ['data.json', D.dataJson],
  ['catalog.csv', D.catalogCsv],
  ['catalog-index.csv', D.catalogIndexCsv],
  ['names.json', D.namesJson]
].forEach(function ([name, make]) {
  const disk = fs.existsSync(path.join(ROOT, name))
    ? fs.readFileSync(path.join(ROOT, name), 'utf8')
    : null;
  ok(disk !== null, name + ': file is missing — run node tools/build.js');
  if (disk !== null) ok(disk === make(L), name + ': stale — run node tools/build.js');
});
/* The preview host parses names.json inside a 10 ms CPU limit, and drops a
   body past this budget (docs/specs/CONTRACTS.md section 4). */
const NAMES_BUDGET = 196608;
const namesBytes = Buffer.byteLength(D.namesJson(L));
ok(
  namesBytes <= NAMES_BUDGET,
  'names.json is ' + namesBytes + ' bytes, past its ' + NAMES_BUDGET + '-byte budget'
);
/* llms.txt promises an agent the index in one fetch, "under 210 KB"; past
   the budget, docs/specs/CONTRACTS.md section 4 names the breach path. */
const INDEX_BUDGET = 210000;
const indexCsv = D.catalogIndexCsv(L);
const indexBytes = Buffer.byteLength(indexCsv);
ok(
  indexBytes <= INDEX_BUDGET,
  'catalog-index.csv is ' + indexBytes + ' bytes, past its ' + INDEX_BUDGET + '-byte budget'
);
{
  const indexLines = indexCsv.trim().split('\n');
  const catalogLines = D.catalogCsv(L).trim().split('\n');
  ok(
    indexLines.length === D.everything(L).length + 1,
    'catalog-index.csv has ' + indexLines.length + ' lines, not one per record and a header'
  );
  const wantHead = catalogLines[0]
    .split(',')
    .filter((k) => !['url', 'text_ru', 'text_en'].includes(k))
    .join(',');
  ok(
    indexLines[0] === wantHead,
    'catalog-index.csv header is not the catalog header without url, text_ru, text_en'
  );
  ok(
    indexLines.every((line, i) => line.split(',')[0] === (catalogLines[i] || '').split(',')[0]),
    'catalog-index.csv rows are not the catalog rows in the same order'
  );
}

/* The read API's projections (apidata/ and api/v1/catalog/, docs/specs/CONTRACTS.md section 6)
   are rendered by an ESM script that imports the app's TypeScript, so it runs as a child
   process under the ts hooks; --check names each file that is stale or past its budget. */
console.log('read API projections match data.js and fit their budgets');
{
  const run = require('child_process').spawnSync(
    process.execPath,
    ['--import', './tools/ts-hooks.mjs', 'tools/api-data.mjs', '--check'],
    { cwd: ROOT, encoding: 'utf8' }
  );
  ok(
    run.status === 0,
    'tools/api-data.mjs --check failed (run node tools/build.js): ' +
      (run.stderr || run.stdout || String(run.error))
  );
  console.log('  ' + run.stdout.trim());
}

console.log('catalog reads clean');
const catalogPath = path.join(ROOT, 'catalog.csv');
const rows = fs.existsSync(catalogPath)
  ? fs.readFileSync(catalogPath, 'utf8').trim().split('\n')
  : [];
ok(rows.length > 0, 'catalog.csv: file is missing — run node tools/build.js');
const ALL = D.everything(L);
/* Descriptions contain commas and quotes, and must never contain a newline -
   otherwise the file would have more lines than records. */
ok(
  rows.length === ALL.length + 1,
  'catalog.csv should have ' + (ALL.length + 1) + ' lines, not ' + rows.length
);
const head = rows[0].split(',');
ok(
  head[0] === 'id' && head.indexOf('tier') > 0 && head.indexOf('name_ru') > 0,
  'catalog header is wrong: ' + rows[0].slice(0, 60)
);

/* Is the catalog enough to stock a blacksmith: tier 1-2 armor, tier 1-2
   physical primary weapons. If so, an agent needs only this one file. */
const idx = {};
head.forEach((h, i) => {
  idx[h] = i;
});
const parsed = rows.slice(1).map(function (line) {
  const out = [];
  let cur = '',
    q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ',') {
      out.push(cur);
      cur = '';
    } else cur += c;
  }
  out.push(cur);
  return out;
});
ok(
  parsed.every((r) => r.length === head.length),
  'the catalog has a row of the wrong width'
);
const smith = parsed.filter(
  (r) =>
    (r[idx.kind] === 'armor' || (r[idx.kind] === 'weapon' && r[idx.class] === 'physical')) &&
    ['1', '2'].indexOf(r[idx.tier]) >= 0
);
ok(
  smith.length > 40,
  "can't pick a blacksmith's stock from the catalog: found " + smith.length
);
ok(
  parsed.every((r) => !r[idx.id] || r[idx.url] === D.SITE + 'i/' + r[idx.id]),
  'the catalog has a record link that is not <site>i/<id>, extensionless and without ?v'
);

console.log('stubs match the generator');
/* craft.js checks stubs against the start of the description - that is
   enough while only the data changes. But an edit to the generator itself
   (say, an added meta tag) does not show there: the description matches
   while every page at once is stale. So here every stub of both languages
   and the English entry document are re-rendered and compared in full. */
const { page, rootPage } = require(path.join(ROOT, 'tools', 'build-share-pages.js'));
[
  ['i', 'ru'],
  ['i/en', 'en']
].forEach(function ([dir, lang]) {
  const drift = ALL.filter(function (x) {
    const p = path.join(ROOT, dir, x.id + '.html');
    return !fs.existsSync(p) || fs.readFileSync(p, 'utf8') !== page(x, lang);
  });
  ok(
    drift.length === 0,
    dir +
      '/ stubs are stale: ' +
      drift.length +
      ', for example ' +
      drift
        .slice(0, 5)
        .map((x) => x.id)
        .join(', ') +
      ' — run node tools/build.js'
  );
});
const enRootPath = path.join(ROOT, 'en', 'index.html');
ok(
  fs.existsSync(enRootPath) && fs.readFileSync(enRootPath, 'utf8') === rootPage(),
  'en/index.html is missing or stale — run node tools/build.js'
);
/* The English stub is a separate page at its own path (docs/specs/I18N.md):
   one level deeper, so its picture climbs two folders, and it never falls
   back to the Russian text. Two records: one with a craft line, one frame
   piece with a stat line. */
[ALL.find((x) => x.craft), ALL.find((x) => x.eq && x.frame)].forEach(function (x) {
  const html = page(x, 'en');
  ok(html.includes('<html lang="en">'), 'stub i/en/' + x.id + ': <html lang> is not en');
  ok(
    html.includes('<meta property="og:url" content="' + D.SITE + 'i/en/' + x.id + '">'),
    'stub i/en/' + x.id + ': og:url is not its own extensionless English address'
  );
  ok(
    html.includes('<link rel="canonical" href="' + D.SITE + 'i/en/' + x.id + '">'),
    'stub i/en/' + x.id + ': canonical is not its own extensionless English address'
  );
  ok(
    html.includes('location.replace(' + JSON.stringify(D.SITE + 'i/en/' + x.id) + ')'),
    'stub i/en/' + x.id + ': the app link is not <site>i/en/<id>'
  );
  ok(
    page(x, 'ru').includes('location.replace(' + JSON.stringify(D.SITE + 'i/' + x.id) + ')'),
    'stub i/' + x.id + ': the app link is not <site>i/<id>'
  );
  ok(
    html.includes('<meta property="og:locale" content="en_US">'),
    'stub i/en/' + x.id + ': og:locale is not en_US'
  );
  ok(
    html.includes('src="../../img/'),
    'stub i/en/' + x.id + ': the picture does not climb two folders'
  );
  ok(
    html.includes('<meta property="og:title" content="' + x.en.replace(/&/g, '&amp;')),
    'stub i/en/' + x.id + ': og:title is not the English name'
  );
  ok(
    /localStorage\.getItem\('dhloot\.lang\.v1'\)/.test(html),
    'stub i/en/' + x.id + ': the script does not seed the language only when none is stored'
  );
});

/* An artifact weapon's stub names its section in the path and no rank. The
   fixture keeps the line pinned if Oath of Balance (voa4_a3) ever moves. */
const ARTIFACT_STUB = page({
  id: 'voa_a0',
  src: 'voa',
  kind: 'equip',
  voa_section: 'artifact',
  en: 'Oath Blade',
  ende: '',
  ru: 'Клинок Клятвы',
  rud: '',
  eq: {
    t: 'weapon',
    cls: 'phy',
    tr: 'strength',
    rg: 'melee',
    dmg: 'd10+6',
    dt: 'phy',
    bu: 2
  }
});
ok(
  ARTIFACT_STUB.indexOf('Vault of Ages · Артефакт · Основное оружие · Физическое') >= 0 &&
    !/Ранг|undefined/.test(ARTIFACT_STUB),
  'the stub of an artifact weapon does not read Артефакт in its path, or names a rank'
);

console.log('not indexed');
/* A private tool: the pages must not show up in search results. This works
   only as a pair - crawling must stay allowed so noindex is even read, since
   a page blocked by robots can surface as a bare link in results without the
   tag ever being read. */
const NOINDEX = /<meta\s+name="robots"\s+content="noindex/i;
/* This checks the source, not the build: `npm run check` builds nothing, and
   a test that reads yesterday's dist/ is worse than no test. This used to
   compare both input pages - the root and app/index.html - while the old app
   lived alongside it. */
ok(
  NOINDEX.test(fs.readFileSync(path.join(ROOT, 'app', 'index.html'), 'utf8')),
  'app/index.html has no noindex'
);
ok(NOINDEX.test(page(ALL[0])), 'the stub generator stopped setting noindex');
ok(NOINDEX.test(page(ALL[0], 'en')), 'the English stubs lost noindex');
ok(NOINDEX.test(rootPage()), 'en/index.html lost noindex');
/* 404.html is authored, not generated (tools/build.js never touches it), so
   neither of the above two checks reaches it - a deleted noindex or a
   deleted id="app-404" marker on this file stayed green through npm run
   check and only reddened in the deploy guard's own 404-fallback checks.
   Two lines make it a local gate too. */
const notFoundHtml = fs.readFileSync(path.join(ROOT, '404.html'), 'utf8');
ok(NOINDEX.test(notFoundHtml), '404.html has no noindex');
ok(notFoundHtml.includes('id="app-404"'), '404.html has lost its id="app-404" marker');
const rob = fs.readFileSync(path.join(ROOT, 'robots.txt'), 'utf8');
ok(
  /^User-agent: \*\s*\nAllow: \//m.test(rob),
  'robots.txt blocks crawling — then nobody reads noindex'
);
ok(
  /GPTBot|CCBot/.test(rob) && /Disallow: \//.test(rob),
  'robots.txt does not block AI training crawlers'
);
{
  const star = rob.split(/\n(?=User-agent:)/).find((g) => /^User-agent: \*/m.test(g)) || '';
  ok(
    /^Content-Signal: search=no, ai-input=yes, ai-train=no$/m.test(star),
    'robots.txt: the * group lacks Content-Signal: search=no, ai-input=yes, ai-train=no'
  );
}
ok(
  !fs.existsSync(path.join(ROOT, 'sitemap.xml')),
  'a sitemap came back, and it exists for exactly the indexing this rejects'
);

console.log('site pages match the generator');
/* docs/specs/META.md section 9, "Static pages". Each page is re-rendered from
   its source and compared in full, like the stubs above. */
const SITE_PAGES = require(path.join(ROOT, 'tools', 'build-pages.js'));
/* Parsed once for the site pages' iOS label and the installable-app block. */
const APP_PUBLIC = path.join(ROOT, 'app', 'public');
let manifest = null;
try {
  manifest = JSON.parse(fs.readFileSync(path.join(APP_PUBLIC, 'manifest.webmanifest'), 'utf8'));
} catch (e) {
  ok(false, 'app/public/manifest.webmanifest does not parse: ' + e.message);
}
const BG = (/--bg:\s*(#[0-9a-f]{3,8})\s*;/i.exec(
  fs.readFileSync(path.join(ROOT, 'app', 'src', 'styles', 'tokens.css'), 'utf8')
) || [])[1];
ok(!!BG, 'tokens.css has no --bg color to compare against');
/* One copy per language (docs/specs/META.md section 9): the Russian page keeps
   pages/<id>.html, the English one is pages/en/<id>.html, and the template owns
   the link to the other copy and the link back to the app, one folder deeper
   for English. */
const PAGE_DIR = { ru: '', en: 'en/' };
const SIBLING_HREF = { ru: (id) => 'en/' + id + '.html', en: (id) => '../' + id + '.html' };
/* The app root of the page's language, which the back links and %APP% name, and the
   site root, which the manifest and the icon name. */
const BACK_HREF = { ru: '../', en: '../../en/' };
const ROOT_HREF = { ru: '../', en: '../../' };
SITE_PAGES.PAGES.forEach(function ({ id, desc }) {
  ok(
    !!(desc && desc.ru && desc.en),
    'tools/build-pages.js: PAGES entry ' + id + ' needs a desc in both languages'
  );
  SITE_PAGES.LANGS.forEach(function (lang) {
    const rel = PAGE_DIR[lang] + id + '.html';
    const src = path.join(ROOT, 'pages', 'src', rel);
    const out = path.join(ROOT, 'pages', rel);
    ok(fs.existsSync(src), 'pages/src/' + rel + ' is missing');
    if (!fs.existsSync(src)) return;
    const html = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : null;
    ok(html !== null, 'pages/' + rel + ' is missing — run node tools/build.js');
    if (html === null) return;
    ok(
      html === SITE_PAGES.render(id, lang),
      'pages/' + rel + ' is stale — run node tools/build.js'
    );
    ok(NOINDEX.test(html), 'pages/' + rel + ' has no noindex');
    const other = lang === 'ru' ? 'en' : 'ru';
    ok(
      html.includes('<html lang="' + lang + '">') &&
        !html.includes('<html lang="' + other + '">'),
      'pages/' + rel + ' is not a ' + lang + ' page'
    );
    ok(html.includes('id="app-page"'), 'pages/' + rel + ' has lost its id="app-page" marker');
    ok(
      /<meta property="og:title" content="[^"]+">/.test(html),
      'pages/' + rel + ' has no og:title'
    );
    ok(
      html.includes('<meta property="og:url" content="' + D.SITE + 'pages/' + rel + '">'),
      'pages/' + rel + ': og:url is not its own address'
    );
    ok(
      /<meta name="description" content="[^"]+">/.test(html),
      'pages/' + rel + ' has no description'
    );
    ok(
      html.includes('href="' + SIBLING_HREF[lang](id) + '"'),
      'pages/' + rel + ' does not link its copy in the other language'
    );
    ok(
      html.split('<a class="back" href="' + BACK_HREF[lang] + '" data-back>').length - 1 === 2,
      'pages/' +
        rel +
        ' does not draw the back link ("' +
        BACK_HREF[lang] +
        '") at the top and the bottom'
    );
    /* The manifest link makes the browser offer the install item on the page
       itself; docs/specs/META.md section 9, "Static pages". */
    ok(
      html.split('<link rel="manifest"').length - 1 === 1 &&
        html.includes(
          '<link rel="manifest" href="' + ROOT_HREF[lang] + 'manifest.webmanifest">'
        ),
      'pages/' +
        rel +
        ' does not link the app manifest at its own depth ("' +
        ROOT_HREF[lang] +
        'manifest.webmanifest")'
    );
    ok(
      html.includes(
        '<link rel="apple-touch-icon" href="' + ROOT_HREF[lang] + 'icons/apple-touch-icon.png">'
      ),
      'pages/' +
        rel +
        ' does not link the iOS icon ("' +
        ROOT_HREF[lang] +
        'icons/apple-touch-icon.png")'
    );
    const shortName = manifest && manifest.short_name;
    ok(
      !!shortName &&
        html.includes('<meta name="apple-mobile-web-app-title" content="' + shortName + '">'),
      'pages/' + rel + ': the iOS label is not the manifest short_name ("' + shortName + '")'
    );
    ok(
      html.split('<meta name="theme-color"').length - 1 === 1 &&
        html.includes('<meta name="theme-color" content="' + BG + '">'),
      'pages/' + rel + ': the head theme-color is not tokens.css --bg ("' + BG + '")'
    );
    ok(
      (html.match(/<script/gi) || []).length === 1 &&
        html.includes('history.back()') &&
        !html.includes('localStorage'),
      'pages/' + rel + ' must carry one script, the back link one, which stores nothing'
    );
    const source = fs.readFileSync(src, 'utf8');
    ok(
      !source.includes('class="back"') && !source.includes('data-back'),
      'pages/src/' + rel + ' draws its own back link; the template owns it'
    );
    /* The opposite of 404.html's rule below, for the opposite reason: a site
       page is served at its own path, so a relative link works on Pages and on
       any server. */
    ok(
      !/(href|src)="(?!https:\/\/github\.com\/)[^"]*\/daggerheart-loot\//.test(html),
      'pages/' + rel + ' carries a root-anchored link; site pages link relatively'
    );
    ok(!html.includes('%APP%'), 'pages/' + rel + ' still holds %APP%; page() replaces it');
    if (id === 'privacy') {
      ok(
        html.includes('href="' + BACK_HREF[lang] + 'account"'),
        'pages/' + rel + ' does not link the account page at its own depth'
      );
      /* The owner's sentences, word for word: the item address (owner, 2026-10-07) and
         the GM-only entries (owner, 2026-10-07, accepted with the mark). */
      const said = {
        ru: [
          'По адресу предмета видно и время его последней правки.',
          'Вид для игроков не показывает заметки мастера и позиции «Только для мастера»; такой предмет по-прежнему открывается по своему адресу.'
        ],
        en: [
          "The item's address also shows when it was last changed.",
          'The player view leaves out the GM notes and the entries marked GM only; such an item still opens at its own address.'
        ]
      }[lang];
      const flat = source.replace(/\s+/g, ' ');
      said.forEach(function (line) {
        ok(flat.includes(line), 'pages/src/' + rel + ' does not say: ' + line);
      });
    }
  });
});
const PAGE_IDS = SITE_PAGES.PAGES.map((p) => p.id);
const orphanSources = ['', 'en'].flatMap(function (sub) {
  const dir = path.join(ROOT, 'pages', 'src', sub);
  return fs.existsSync(dir)
    ? fs
        .readdirSync(dir)
        .filter((f) => f.endsWith('.html') && PAGE_IDS.indexOf(f.slice(0, -5)) < 0)
        .map((f) => (sub ? sub + '/' : '') + f)
    : [];
});
ok(
  orphanSources.length === 0,
  'pages/src has a source with no PAGES entry in tools/build-pages.js: ' +
    orphanSources.join(', ')
);

console.log('app/index.html head reads clean');
/* This used to compare two input pages - the root and app/index.html -
   while the old app lived alongside it. That page is gone now, so there is
   nothing left to compare against; one input page remains, and its
   head simply has to parse and carry everything a messenger preview card
   needs. `headFacts` reads only `<head>`, not the whole document - the body
   may mention `<meta`/`<title>` inside a code sample without risking being
   parsed. */
const HEAD_META = [
  'description',
  'robots',
  'color-scheme',
  'viewport',
  'theme-color',
  'apple-mobile-web-app-title'
];
function headFacts(file) {
  const html = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const head = (/<head[^>]*>([\s\S]*?)<\/head>/i.exec(html) || ['', ''])[1];
  const out = {};
  const title = /<title>([\s\S]*?)<\/title>/i.exec(head);
  if (title) out['<title>'] = title[1];
  (head.match(/<meta\s[^>]*>/gi) || []).forEach(function (tag) {
    const attr = {};
    const re = /([\w:-]+)\s*=\s*"([^"]*)"/g;
    let m;
    while ((m = re.exec(tag))) attr[m[1].toLowerCase()] = m[2];
    const key = attr.property || attr.name;
    if (!key) return;
    if (HEAD_META.indexOf(key) >= 0 || /^(og|twitter):/.test(key)) out[key] = attr.content;
  });
  return out;
}
const shareFacts = headFacts('app/index.html');
/* This used to be a bare `>= 20` threshold - "parsing broke". On live data
   it read exactly 20 (19 <meta> plus <title>), so it was not a floor but an
   exact count with no slack: drop any single <meta> and the message would
   lie that parsing broke, when parsing was right and the field simply
   vanished. Instead of a threshold - a named check for what parsing must
   find: every key in HEAD_META, plus the title. og: and twitter: get their
   own value checks below. */
HEAD_META.forEach(function (key) {
  ok(key in shareFacts, 'app/index.html head is missing ' + key);
});
ok('<title>' in shareFacts, 'app/index.html head is missing <title>');
/* The icon is part of the head too, but it is a <link>, not a <meta>. */
const ICON = /<link\s+rel="icon"\s+type="image\/svg\+xml"\s+href="([^"]*)"/i;
const icon = (ICON.exec(fs.readFileSync(path.join(ROOT, 'app', 'index.html'), 'utf8')) ||
  [])[1];
ok(!!icon, 'the tab icon is missing on app/index.html');
/* One mark (docs/artwork.md, "Icons"): the tab icon is the vault die's file, and no
   tracked document keeps the old emoji key favicon. */
ok(icon === '/icons/favicon.svg', 'the tab icon of app/index.html is ' + icon);
ok(
  fs.existsSync(path.join(APP_PUBLIC, 'icons', 'favicon.svg')),
  'app/public/icons/favicon.svg is missing'
);
{
  /* Built from two halves, so this file does not hold the key itself. */
  const EMOJI_KEY = '%F0%9F' + '%97%9D';
  const docs = [
    'app/index.html',
    '404.html',
    'old-host/index.html',
    'tools/build-pages.js',
    'tools/build-share-pages.js',
    'en/index.html',
    'pages/privacy.html',
    'pages/en/privacy.html',
    'i/ci1.html'
  ];
  const kept = docs.filter((f) =>
    fs.readFileSync(path.join(ROOT, f), 'utf8').includes(EMOJI_KEY)
  );
  ok(kept.length === 0, 'these files keep the emoji key favicon: ' + kept.join(', '));
}

console.log('the installable app agrees with itself');
/* docs/specs/META.md section 9. One color in every place: the app head's
   theme-color, the manifest's two colors, tokens.css's --bg, and each site
   page's theme-color (checked in the page loop). */
if (manifest) {
  ok(
    manifest.start_url === './' && manifest.scope === './',
    'the manifest start_url and scope are not both "./": ' +
      manifest.start_url +
      ', ' +
      manifest.scope
  );
  (manifest.icons || []).forEach(function (i) {
    ok(fs.existsSync(path.join(APP_PUBLIC, i.src)), 'a manifest icon is missing: ' + i.src);
  });
  ok(
    (manifest.icons || []).some((i) => i.purpose === 'maskable'),
    'the manifest has no maskable icon'
  );
  /* iOS labels the home-screen icon from this tag; whether it reads the
     manifest's short_name is not verified on a device. */
  ok(
    shareFacts['apple-mobile-web-app-title'] === manifest.short_name,
    'apple-mobile-web-app-title ' +
      shareFacts['apple-mobile-web-app-title'] +
      ' is not the manifest short_name ' +
      manifest.short_name
  );
  ok(
    manifest.theme_color === BG &&
      manifest.background_color === BG &&
      shareFacts['theme-color'] === BG,
    'theme colors disagree with --bg ' +
      BG +
      ': manifest theme_color ' +
      manifest.theme_color +
      ', background_color ' +
      manifest.background_color +
      ', head theme-color ' +
      shareFacts['theme-color']
  );
}
const indexHtml = fs.readFileSync(path.join(ROOT, 'app', 'index.html'), 'utf8');
const TOUCH = /<link\s+rel="apple-touch-icon"\s+href="\/([^"]*)"/i;
const touch = (TOUCH.exec(indexHtml) || [])[1];
ok(
  !!touch && fs.existsSync(path.join(APP_PUBLIC, touch)),
  'app/index.html has no root-absolute apple-touch-icon link to a file in app/public/'
);
/* The app links the manifest with a static tag (docs/specs/META.md section 9). */
ok(
  indexHtml.split('<link rel="manifest"').length - 1 === 1 &&
    indexHtml.includes('<link rel="manifest" href="/manifest.webmanifest">'),
  'app/index.html does not carry exactly one static manifest link to /manifest.webmanifest'
);
/* A reviewer without JavaScript finds the policy pages too (docs/specs/META.md
   section 9, "Static pages"). */
['/pages/privacy.html', '/pages/terms.html'].forEach(function (href) {
  const noscript = (/<noscript>([\s\S]*?)<\/noscript>/i.exec(indexHtml) || ['', ''])[1];
  ok(noscript.includes('href="' + href + '"'), 'the <noscript> block does not link ' + href);
});

console.log('layout does not shift between a short and a long page');
/* tokens.css reserves the scrollbar gutter whether or not the page needs
   one, so a short route does not measure fifteen pixels wider than a long
   one - nothing else in tests/app/ reads this file as source text. */
ok(
  /scrollbar-gutter:\s*stable/.test(
    fs.readFileSync(path.join(ROOT, 'app', 'src', 'styles', 'tokens.css'), 'utf8')
  ),
  'html no longer reserves scrollbar-gutter: stable'
);

console.log('og facts are absolute values');
/* This block used to pin only what index.html and app/index.html agreed on -
   a generator change that shifted both pages the same wrong way would still
   pass. Now one page is checked against absolute values directly. */
const SITE = 'https://daggerheart-loot.pages.dev/';
ok(
  shareFacts['og:image'] === SITE + 'og/_share.jpg',
  "og:image is not the site's shared picture, but something else: " + shareFacts['og:image']
);
ok(
  shareFacts['og:image:width'] === '1200' && shareFacts['og:image:height'] === '630',
  'og:image is not 1200x630: ' +
    shareFacts['og:image:width'] +
    'x' +
    shareFacts['og:image:height']
);
/* Both site cards are committed JPEGs (docs/artwork.md, "The site share
   cards"). Root npm ci carries no decoder, so the size is read off the JPEG
   frame header: the first SOF marker holds the height and the width. */
function jpegSize(file) {
  const b = fs.readFileSync(file);
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) return null;
    const marker = b[i + 1];
    if (
      marker >= 0xc0 &&
      marker <= 0xcf &&
      marker !== 0xc4 &&
      marker !== 0xc8 &&
      marker !== 0xcc
    )
      return { height: b.readUInt16BE(i + 5), width: b.readUInt16BE(i + 7) };
    i += 2 + b.readUInt16BE(i + 2);
  }
  return null;
}
['_share.jpg', '_share_en.jpg'].forEach(function (name) {
  const file = path.join(ROOT, 'og', name);
  ok(fs.existsSync(file), 'the site card og/' + name + ' is not on disk');
  if (!fs.existsSync(file)) return;
  const size = jpegSize(file);
  ok(
    size && size.width === 1200 && size.height === 630,
    'og/' + name + ' is not a 1200x630 JPEG: ' + JSON.stringify(size)
  );
});
ok(
  shareFacts['twitter:image'] === shareFacts['og:image'],
  'twitter:image diverges from og:image: ' + shareFacts['twitter:image']
);
ok(shareFacts['og:locale'] === 'ru_RU', 'og:locale is not ru_RU: ' + shareFacts['og:locale']);

/* The English entry document (docs/specs/META.md section 2): the same card
   fields as app/index.html, in English, with its own picture. Not the two
   PWA tags - it is a redirect page, never the installed app's document. */
const enFacts = fs.existsSync(enRootPath) ? headFacts('en/index.html') : {};
['description', 'robots', 'color-scheme', 'viewport', '<title>'].forEach(function (key) {
  ok(key in enFacts, 'en/index.html head is missing ' + key);
});
[
  ['og:type', 'website'],
  ['og:title', 'Daggerheart Loot Generator'],
  ['og:site_name', 'Daggerheart Loot Generator'],
  ['og:url', SITE + 'en/'],
  ['og:image', SITE + 'og/_share_en.jpg'],
  ['og:image:width', '1200'],
  ['og:image:height', '630'],
  ['og:locale', 'en_US'],
  ['og:locale:alternate', 'ru_RU'],
  ['twitter:card', 'summary_large_image'],
  ['twitter:image', SITE + 'og/_share_en.jpg']
].forEach(function ([key, want]) {
  ok(enFacts[key] === want, 'en/index.html ' + key + ' is not ' + want + ': ' + enFacts[key]);
});
['og:description', 'twitter:title', 'twitter:description', 'og:image:alt'].forEach(
  function (key) {
    ok(!!enFacts[key], 'en/index.html head is missing ' + key);
  }
);
ok(
  !('theme-color' in enFacts) && !('apple-mobile-web-app-title' in enFacts),
  'en/index.html carries a PWA tag; it is a redirect page, not the app'
);
const enRootHtml = rootPage();
ok(
  !/http-equiv="refresh"/i.test(enRootHtml),
  'en/index.html has a meta refresh, which drops the fragment of a link'
);
ok(
  enRootHtml.includes('location.replace(' + JSON.stringify(SITE + 'en/') + ' + location.hash)'),
  "en/index.html does not redirect to the site's en/ with the fragment kept"
);
['../catalog.csv', '../data.json', '../llms.txt', '../'].forEach(function (href) {
  ok(enRootHtml.includes('href="' + href + '"'), 'en/index.html does not link ' + href);
});

console.log('the app documents');
/* The site answers a record path and en/ with the app document and the stub's
   card fields (docs/specs/CONTRACTS.md section 5). Read from the source shell:
   the build writes the same text from the built one (vite.config.mts). */
{
  const { documentsOf } = require(path.join(ROOT, 'tools', 'app-documents.js'));
  const { appDocument } = require(path.join(ROOT, 'tools', 'share-card.mjs'));
  const { headOf } = require(path.join(ROOT, 'tools', 'build-share-pages.js'));
  const MODULE_SCRIPT = '<script type="module" src="./src/main.ts"></script>';
  const docs = documentsOf(indexHtml);
  ok(
    docs.size === 2 * ALL.length + 1,
    'the app documents number ' + docs.size + ', not ' + (2 * ALL.length + 1)
  );
  [ALL.find((x) => x.craft), ALL.find((x) => x.eq && x.frame)].forEach(function (x) {
    [
      ['ru', 'i/'],
      ['en', 'i/en/']
    ].forEach(function ([lang, dir]) {
      const where = dir + x.id + '.html';
      const doc = docs.get(where) || '';
      const head = headOf(x, lang);
      ok(
        doc.includes('\n' + head + '\n'),
        where + ': the app document does not hold the card fields'
      );
      ok(
        page(x, lang).includes('\n' + head + '\n'),
        where + ': the stub does not hold the card fields'
      );
      ok(doc.includes('<html lang="' + lang + '">'), where + ': <html lang> is not ' + lang);
      ok(doc.includes(MODULE_SCRIPT), where + ': the app document has no module script');
      ok(doc.includes('<div id="app">'), where + ': the app document has no <div id="app">');
      ok(
        doc.includes('<meta property="og:url" content="' + D.SITE + dir + x.id + '">'),
        where + ': og:url is not ' + D.SITE + dir + x.id
      );
      ok(
        !doc.includes('location.replace') && !/http-equiv="refresh"/i.test(doc),
        where + ': the app document redirects'
      );
    });
  });
  /* Every record's document carries its readable text for a reader without
     JavaScript (owner, 2026-10-15 and 2026-10-28; llms.txt, "Data"). */
  const { esc, descHtml } = require(path.join(ROOT, 'tools', 'share-card.mjs'));
  const { bodyOf } = require(path.join(ROOT, 'tools', 'build-share-pages.js'));
  const unreadable = [];
  for (const x of ALL) {
    for (const [lang, dir, name, text] of [
      ['ru', 'i/', x.ru || x.en, x.rud || x.ende],
      ['en', 'i/en/', x.en, x.ende]
    ]) {
      const doc = docs.get(dir + x.id + '.html') || '';
      const block = (/<noscript>\n<article[^>]*>([\s\S]*?)<\/article>\n<\/noscript>/.exec(
        doc
      ) || ['', ''])[1];
      const first = descHtml(markupText(text || '')).split('\n')[0];
      if (
        !doc.includes('<div id="app"></div>\n' + bodyOf(x, lang)) ||
        !block.includes('<h1>' + esc(name) + '</h1>') ||
        !block.includes(first)
      )
        unreadable.push(dir + x.id);
    }
  }
  ok(
    unreadable.length === 0,
    unreadable.length +
      ' app documents lack the record text in <noscript>, for example ' +
      unreadable.slice(0, 3).join(', ')
  );
  const en = docs.get('en/index.html') || '';
  ok(
    en.includes('<meta property="og:title" content="Daggerheart Loot Generator">') &&
      en.includes('<meta property="og:url" content="' + D.SITE + 'en/">') &&
      en.includes('<html lang="en">') &&
      en.includes('<meta name="theme-color"') &&
      en.includes(MODULE_SCRIPT),
    'en/index.html: the English app document lacks its card, <html lang="en">, theme-color or the module script'
  );
  let threw = '';
  try {
    appDocument('<html lang="ru"><head></head></html>', '<title>x</title>', 'en');
  } catch (e) {
    threw = e.message;
  }
  ok(
    threw ===
      'The app document has no card block. Keep <!-- card --> and <!-- /card --> in app/index.html',
    'appDocument on a shell with no card markers does not throw the expected message: ' + threw
  );
}

/* 404.html serves both hosts, and the old host's root only forwards, so its
   way-home links name the site's host itself (docs/specs/META.md section 7). */
{
  const html404 = fs.readFileSync(path.join(ROOT, '404.html'), 'utf8');
  /* The app's not-found page's two actions (`NoPage.svelte`), one `h1`, and the title in
     the characters of FEATURES.md "Consistency rules" 14. */
  ok(
    html404.includes('href="' + SITE + 'roll/std"') &&
      html404.includes('href="' + SITE + 'tables"'),
    '404.html does not link ' + SITE + 'roll/std and ' + SITE + 'tables'
  );
  ok(
    html404.includes('href="' + SITE + 'en/roll/std"') &&
      html404.includes('href="' + SITE + 'en/tables"'),
    '404.html does not link ' + SITE + 'en/roll/std and en/tables in its English half'
  );
  ok((html404.match(/<h1[\s>]/g) ?? []).length === 1, '404.html draws more than one h1');
  ok(!/[\u2013\u2014\u2026]/.test(html404), '404.html holds a dash or an ellipsis character');
  ok(!html404.includes(SITE + '#/'), '404.html links an address in the fragment form');
  ok(!html404.includes('/daggerheart-loot/#'), '404.html still links a path of the old host');
}

console.log('the old host forwards to the site');
/* old-host/index.html replaces the app's index.html on the old host
   (docs/specs/META.md section 9, "The old host"). Each line is one state. */
{
  const OLD = fs.readFileSync(path.join(ROOT, 'old-host', 'index.html'), 'utf8');
  const script = (/<script>([\s\S]*?)<\/script>/.exec(OLD) || ['', ''])[1];
  ok(NOINDEX.test(OLD), 'old-host/index.html has no noindex');
  ok(OLD.includes('id="app-moved"'), 'old-host/index.html lost its id="app-moved" text');
  ok(OLD.includes('<div lang="en">'), 'old-host/index.html has no English half');
  ok(!OLD.includes('type="module"'), 'old-host/index.html loads the app');
  ok(
    script.includes("var NEW = '" + SITE + "'") && script.includes('location.replace(NEW'),
    'old root, no fragment and no stored language: it does not forward to ' + SITE
  );
  ok(
    script.includes('+ location.hash)'),
    'old root with a fragment: the forward does not keep location.hash'
  );
  ok(
    script.includes("localStorage.getItem('dhloot.lang.v1') === 'en'") &&
      script.includes("(en ? 'en/' : '')"),
    'old root with dhloot.lang.v1 = en: it does not forward to <site>en/'
  );
  ok(
    (script.match(/try \{/g) || []).length === 2 &&
      (script.match(/catch \(e\) \{\}/g) || []).length === 2,
    'old root, storage throws: a storage read is outside its try block'
  );
  ok(
    script.includes("sessionStorage.getItem('dhloot.moved.at')") &&
      script.includes('now - last < 10000') &&
      script.includes("sessionStorage.setItem('dhloot.moved.at'"),
    'old root, a second forward within 10 s: the loop guard on dhloot.moved.at is gone'
  );
  ok(
    script.includes("matchMedia('(display-mode: standalone)').matches) return"),
    'old root in an installed app: the page forwards instead of showing the text'
  );
  ok(
    OLD.includes(
      '<noscript><meta http-equiv="refresh" content="0; url=' + SITE + '"></noscript>'
    ) && OLD.includes('<a href="' + SITE + '">'),
    'old root without a script: no meta refresh or link to ' + SITE
  );
  const oldFacts = headFacts('old-host/index.html');
  Object.keys(shareFacts)
    .filter((k) => k === '<title>' || /^(og|twitter):/.test(k))
    .forEach(function (key) {
      ok(
        oldFacts[key] === shareFacts[key],
        'old-host/index.html ' + key + " is not app/index.html's: " + oldFacts[key]
      );
    });
}

console.log('the card version map is current');
/* tools/build.js writes card-versions.json; the build appends it to data.js
   as window.LOOT_V (docs/specs/META.md section 8). */
{
  const { cardVersions } = require(path.join(ROOT, 'tools', 'build-share-pages.js'));
  const file = path.join(ROOT, 'card-versions.json');
  const onDisk = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  const fresh = JSON.stringify(cardVersions()) + '\n';
  ok(onDisk === fresh, 'card-versions.json is missing or stale - run node tools/build.js');
  const map = JSON.parse(fresh);
  ok(
    ALL.every((x) => /^[0-9a-z]{1,8}$/.test(map[x.id] || '')),
    'card-versions.json lacks a record id or holds a malformed version'
  );
  const gz = require('zlib').gzipSync('window.LOOT_V = ' + JSON.stringify(map) + ';').length;
  console.log('  window.LOOT_V: ' + Math.round(gz / 1024) + ' KB gzip');

  /* The property the refresher's removal rests on: a changed card is a new
     version - other picture bytes under the same name, or other text in
     either language (docs/specs/META.md section 8). */
  const os = require('os');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'card-versions-'));
  try {
    fs.mkdirSync(path.join(tmp, 'og'));
    const rec = Object.assign(
      {},
      ALL.find((x) => x.img && x.ende && x.rud)
    );
    const jpg = path.join(tmp, 'og', rec.img.replace(/\.webp$/, '.jpg'));
    const v = (r) => cardVersions([r], tmp)[r.id];
    fs.writeFileSync(jpg, 'picture one');
    const base = v(rec);
    ok(base === v(rec), 'cardVersions gives the same card two values');
    fs.writeFileSync(jpg, 'picture two');
    ok(v(rec) !== base, 'cardVersions keeps the version when the og picture bytes change');
    fs.writeFileSync(jpg, 'picture one');
    ok(
      v(Object.assign({}, rec, { ende: rec.ende + ' Changed.' })) !== base,
      'cardVersions keeps the version when the English text changes'
    );
    ok(
      v(Object.assign({}, rec, { rud: rec.rud + ' Изменено.' })) !== base,
      'cardVersions keeps the version when the Russian text changes'
    );
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

/* A stub (i/<id>.html) with art is a square-art "summary" card; one built without
   art takes the site card of its language as a "summary_large_image" card - one
   record with art, one built with its art field stripped, so both branches are
   pinned, not only that a stub matches its own generator (the check above this file
   already proves that). Every real record carries art today, so the no-art branch
   has no record of its own to read off - built rather than found. */
const artless = Object.assign(
  {},
  ALL.find((x) => x.img && !x.eq && !x.craft)
);
delete artless.img;
[ALL.find((x) => x.img), artless].forEach(function (x) {
  ['ru', 'en'].forEach(function (lang) {
    const html = page(x, lang);
    const twCard = /<meta name="twitter:card" content="([^"]*)">/.exec(html);
    const wantCard = x.img ? 'summary' : 'summary_large_image';
    ok(
      twCard && twCard[1] === wantCard,
      lang + ' stub ' + x.id + ': twitter:card is not ' + wantCard
    );
    const ogImg = /<meta property="og:image" content="([^"]*)">/.exec(html);
    const wantImg = x.img
      ? SITE + 'og/' + x.img.replace(/\.webp$/, '.jpg')
      : SITE + (lang === 'ru' ? 'og/_share.jpg' : 'og/_share_en.jpg');
    ok(
      ogImg && ogImg[1] === wantImg,
      lang + ' stub ' + x.id + ': og:image is not ' + wantImg + ', but ' + (ogImg && ogImg[1])
    );
    const ogW = /<meta property="og:image:width" content="([^"]*)">/.exec(html);
    const wantW = x.img ? '640' : '1200';
    ok(
      ogW && ogW[1] === wantW,
      lang + ' stub ' + x.id + ': og:image:width is not ' + wantW + ', but ' + (ogW && ogW[1])
    );
    if (!x.img) ok(!html.includes('<img src='), lang + ' stub ' + x.id + ': draws a picture');
  });
});

console.log('llms.txt');
const llms = fs.readFileSync(path.join(ROOT, 'llms.txt'), 'utf8');
[
  'catalog.csv',
  'data.json',
  '/l/',
  '10 handfuls = 1 bag',
  'Player note',
  'GM note',
  'Not indexed',
  'Start with `catalog-index.csv`',
  'catalog-index.csv',
  'Dread GM Toolbox',
  'Never name an item from memory',
  'daggerheart.com/srd',
  /* #13: the sources section - an agent needs to know how they differ, not
    just that they exist. */
  'Campaign Frames'
].forEach((s) => ok(llms.indexOf(s) > 0, 'llms.txt does not mention ' + s));
/* The record count is named both in the site description and here - let a
   divergence be loud */
ok(llms.indexOf(String(ALL.length)) > 0, 'llms.txt has the wrong record count');
/* ASCII punctuation: a hyphen in place of an en or em dash. */
ok(!/[\u2013\u2014]/.test(llms), 'llms.txt holds an en or em dash');
/* The source table counts what a reader of catalog.csv counts by `source`. */
const bySource = {};
parsed.forEach((r) => {
  bySource[r[idx.source]] = (bySource[r[idx.source]] || 0) + 1;
});
const sourceRows = [...llms.matchAll(/^\| `([^`]+)` \| (\d+) \| /gm)].map((m) => [m[1], +m[2]]);
ok(
  sourceRows.length === Object.keys(bySource).length,
  'llms.txt: the source table has ' + sourceRows.length + ' rows'
);
sourceRows.forEach(([name, n]) =>
  ok(
    bySource[name] === n,
    'llms.txt: ' + name + ' is counted ' + n + ', actually ' + bySource[name]
  )
);
/* The Sources tables of the READMEs split the books by kind, so only their sum is held. */
[
  ['README.md', '\n## Sources\n'],
  ['README.ru.md', '\n## Источники\n']
].forEach(function ([file, heading]) {
  const text = fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/\r/g, '');
  const section = text.split(heading)[1].split('\n## ')[0];
  const sum = [...section.matchAll(/^\| [^|]+ \| (\d+) \| /gm)].reduce((n, m) => n + +m[1], 0);
  ok(sum === ALL.length, file + ': the Sources counts add up to ' + sum);
});

console.log('Dread GM Toolbox');
/* This section is built like Wondrous: its own list, its own roll, its own
   pictures. The book itself names the tiers for the seven equipment items -
   they must not be invented. */
const DR = L.items.dread;
ok(DR.length === 29, 'Dread does not have 29 entries, but ' + DR.length);
ok(
  DR.every((x, i) => x.roll === i + 1),
  "Dread's numbers do not run consecutively from one"
);
ok(
  DR.every((x) => x.src === 'dread' && x.img),
  'Dread is missing a source or a picture'
);
const dreadEq = DR.filter((x) => x.eq);
ok(dreadEq.length === 7, 'Dread does not have 7 equipment items, but ' + dreadEq.length);
ok(
  dreadEq.every((x) => x.eq.tier === 3 || x.eq.tier === 4),
  "Dread's equipment tier is not from the book"
);
ok(
  DR.filter((x) => x.kind === 'consumable').length === 7,
  'Dread does not have 7 consumables, but ' + DR.filter((x) => x.kind === 'consumable').length
);
/* The book's table row moved into eq and must not remain in the description */
ok(
  dreadEq.every((x) => !/^Tier \d|^Магическое Оружие/.test(x.ende + x.rud)),
  "Dread's equipment description still has the table row"
);

console.log('equipment as a whole');
/* The weapon and armor tables only drew from `LOOT.eq` - the two base
   books - and a quarter of all equipment never appeared there at all:
   findable by neither search nor filter. This checks the rule itself: as
   much equipment as exists in the data, that much must sort into the three
   tables. */
const EVERY_EQ = ALL.filter((x) => x.eq);
const BY_T = {};
EVERY_EQ.forEach((x) => {
  BY_T[x.eq.t] = (BY_T[x.eq.t] || 0) + 1;
});
ok(
  Object.keys(BY_T).sort().join() === 'armor,secondary,weapon',
  'equipment grew a new kind: ' + Object.keys(BY_T).join()
);
ok(
  EVERY_EQ.length === L.eq.length + 420,
  'equipment outside the two base books is not 420, but ' + (EVERY_EQ.length - L.eq.length)
);
/* Every piece of equipment carries a tier but the one weapon the book prints among its
   artifacts, which stands alone in the section «Без ранга» of its table. Wondrous's tier is
   derived from the book: the "Loot items by environment" table ties an item to a location,
   and the location carries a printed tier. */
const noTierEq = EVERY_EQ.filter((x) => !x.eq.tier).map((x) => x.id);
ok(noTierEq.join() === 'voa4_a3', 'equipment with no tier: ' + noTierEq.join());
ok(
  EVERY_EQ.every((x) => !x.eq.tier || [1, 2, 3, 4].indexOf(x.eq.tier) >= 0),
  'an equipment tier is outside one to four'
);
/* Wondrous tiers are derived by hand from the location table - if an entry
   moves, its tier silently drifts too, so they are pinned here by name. */
const WOND_TIER = {
  w7: 3,
  w22: 2,
  w25: 4,
  w31: 3,
  w51: 2,
  w54: 3,
  w57: 2,
  w79: 2,
  w82: 2,
  w85: 2,
  w88: 2
};
const wondEq = EVERY_EQ.filter((x) => x.src === 'wondrous');
ok(
  wondEq.length === Object.keys(WOND_TIER).length,
  'Wondrous equipment count became ' +
    wondEq.length +
    ', but tiers are pinned for ' +
    Object.keys(WOND_TIER).length
);
wondEq.forEach((x) =>
  ok(
    x.eq.tier === WOND_TIER[x.id],
    'tier ' + x.id + ' diverges from the book location: ' + x.eq.tier
  )
);

console.log('Vault of Ages');
/* The one set where tier is printed on the loot itself too: the book is laid
   out by tier throughout, and past the fourth come artifacts and cursed
   items. Tier is not derived from damage and not guessed - it is printed as
   the section heading in the book and duplicated in the id, so these two
   sources have to agree. */
const VOA = L.items.voa;
ok(VOA.length === 144, 'Vault of Ages does not have 144 entries, but ' + VOA.length);
ok(
  VOA.every((x) => x.src === 'voa' && x.img),
  'Vault of Ages is missing a source or a picture'
);
const VOA_SIZE = { 1: 30, 2: 33, 3: 33, 4: 34, artifact: 9, cursed: 5 };
const voaPart = (x) => String(x.voa_section || x.tier);
Object.keys(VOA_SIZE).forEach(function (k) {
  const g = VOA.filter((x) => voaPart(x) === k);
  ok(
    g.length === VOA_SIZE[k],
    'section ' + k + ' does not have ' + VOA_SIZE[k] + ' entries, but ' + g.length
  );
  /* The roll runs within a section, not across the whole book: the numbers
     must be consecutive from one, or the die would point into nothing */
  ok(
    g.every((x, i) => x.roll === i + 1),
    'section ' + k + "'s numbers do not run consecutively from one"
  );
});
ok(
  VOA.every(function (x) {
    const mid = x.id.split('_')[1];
    const want = mid[0] === 'a' ? 'artifact' : mid[0] === 'c' ? 'cursed' : mid[1];
    return voaPart(x) === want;
  }),
  'a Vault of Ages tier or section diverges from what is encoded in the id'
);
/* The book labels equipment itself, and secondary weapons are a distinct
   kind - not a primary one with a tag */
const voaEq = VOA.filter((x) => x.eq);
ok(voaEq.length === 45, 'Vault of Ages does not have 45 equipment items, but ' + voaEq.length);
ok(
  voaEq.filter((x) => x.eq.t === 'secondary').length === 8,
  'secondary weapons are not 8: ' + voaEq.filter((x) => x.eq.t === 'secondary').length
);
ok(
  voaEq.every((x) => x.eq.tier === x.tier),
  "an equipment tier diverges from its record's tier"
);
ok(
  voaEq.every((x) => !x.eq.line),
  'Vault of Ages grew an upgrade ladder the book does not have'
);
/* The card's header moved into eq and into labels - it has no business in
   the description */
ok(
  VOA.every(
    (x) =>
      !/^(Loot|Consumable|Cursed Object|Primary Weapon|Secondary Weapon|Armor)\.|^(Предмет|Расходник|Проклятый Объект|Основное оружие|Вспомогательное оружие|Броня)\./.test(
        x.ende + '|' + x.rud
      )
  ),
  'Vault of Ages description still has the category line'
);
ok(
  VOA.every((x) => !/Tier \d\.|Ранг \d\./.test(x.ende + x.rud)),
  'Vault of Ages description still has a tier that already sits as a label'
);
/* Recall Cost ("Стоимость Призыва") is this book's own rule, and it stays in
   the text as a label */
const rc = VOA.filter((x) => x.recall != null);
ok(rc.length === 115, 'Recall Cost is not on 115 records, but on ' + rc.length);
ok(
  rc.every(
    (x) =>
      markupText(x.rud).indexOf('Стоимость Призыва: ' + x.recall + '\n') === 0 &&
      markupText(x.ende).indexOf('Recall Cost: ' + x.recall + '\n') === 0
  ),
  'Recall Cost does not open the description as its own line'
);

/* The book prints named properties as their own paragraph, and choice
   variants as a bulleted list. Read as one line they read as a solid wall,
   and «Кровавый Шип» mid-sentence stops being a property name. */
const voaLists = VOA.filter((x) => x.rud.indexOf('\n- ') > 0);
ok(voaLists.length === 7, 'Vault of Ages does not have 7 lists, but ' + voaLists.length);
/* «Узы Души» prints the stone's three properties as a list, and they used to
   run together into one paragraph */
ok(
  voaLists.some((x) => x.id === 'voa2_a1'),
  '«Узы Души» properties are not a list'
);
ok(
  voaLists.every((x) => x.ende.split('\n- ').length === x.rud.split('\n- ').length),
  'the list item count diverges between languages'
);
/* A list item follows an intro line, not the description's first line */
ok(
  VOA.every((x) => x.rud.indexOf('- ') !== 0 && x.ende.indexOf('- ') !== 0),
  'the description starts with a list item, with no intro line'
);
const named = VOA.filter(function (x) {
  return markupText(x.rud)
    .replace(/^Стоимость Призыва: \d+\n/, '')
    .split('\n')
    .some(function (line) {
      const i = line.replace(/^- /, '').indexOf(': ');
      return i > 0 && i < 46;
    });
});
ok(named.length >= 29, 'named properties split across lines total only ' + named.length);
/* The line count is the same in both languages: a divergence means a
   paragraph was lost */
ok(
  VOA.every((x) => x.ende.split('\n').length === x.rud.split('\n').length),
  'the description line count diverges between languages'
);

/* Tier used to be filled in from source, then guessed from stats. Now it is
   taken from the book, and no app module should have either kind left -
   CLAUDE.md's "never infer equipment tier from stats". */
console.log('tier is not derived from stats');
const libDir = path.join(ROOT, 'app', 'src', 'lib');
fs.readdirSync(libDir)
  .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
  .forEach(function (f) {
    const text = fs.readFileSync(path.join(libDir, f), 'utf8');
    ok(
      text.indexOf('tierBand') < 0,
      'app/src/lib/' + f + ': the stat-based tier guess (tierBand) came back'
    );
  });
/* `srcWond`-style guessing (deriving a tier by source when one is not stated)
   has no matching grep here: it cannot recur by construction, not just by
   absence. `i18n.ts`'s `eqLine()` pushes `labels.tier`/`e.tier` whenever
   `!opts.noTier`, branching only on the stored `A` (no source check), so there
   is no branch left where a rewrite author could slip a guess back in without
   touching this one line, which every other equipment-line test already pins
   byte for byte. */

/* "Универсальное" (Versatile) is a second set of stats hidden in a
   property's prose. It is parsed into `eq.alt` once and read as data from
   then on: on the printed card it sits as a second strip, not a line of
   text. If the property shows up on a new item and the parser is not
   updated, the count will diverge. */
const VERSATILE = ALL.filter((x) => x.eq && /Универсальное:/.test(x.rud || ''));
ok(VERSATILE.length === 19, 'versatile weapons became ' + VERSATILE.length + ', not 19');
ok(
  VERSATILE.every((x) => x.eq.alt),
  'versatile weapon is missing a parsed second stat set: ' +
    VERSATILE.filter((x) => !x.eq.alt)
      .map((x) => x.id)
      .join()
);
/* A feature that swaps the weapon's stat set gets the same second strip
   (docs/DECISIONS.md, "A feature that swaps a weapon's stat set ..."). */
const SWAP_ALT = ['dve19', 'dve54', 'bw22'].map((id) => ALL.find((x) => x.id === id));
ok(
  SWAP_ALT.every((x) => x && x.eq && x.eq.alt),
  'a stat-swapping weapon is missing its second stat set'
);
ok(
  ALL.filter((x) => x.eq && x.eq.alt).length === VERSATILE.length + SWAP_ALT.length,
  'a second stat set showed up outside the versatile and stat-swapping weapons'
);
VERSATILE.concat(SWAP_ALT.filter(Boolean)).forEach(function (x) {
  const a = x.eq.alt;
  ok(
    a.tr && a.rg && /^d\d+([+-]\d+)?$/.test(a.dmg || ''),
    'the second stat set on ' + x.id + ' parsed incomplete: ' + JSON.stringify(a)
  );
  /* It is specifically the second set: it has no reason to repeat the first */
  ok(
    a.tr !== x.eq.tr || a.rg !== x.eq.rg || a.dmg !== x.eq.dmg,
    'the second stat set on ' + x.id + ' matches the first'
  );
});

/* An item's shape from Vault of Ages - "dagger", "scythe", "light" - sits in
   the book for flavor, but in the app it was taking the place of weapon
   class: it could not be filtered by, and physical/magical did not work for
   these items. Class is now set on every weapon, and shape is set on
   nothing. */
ok(
  !ALL.some((x) => x.eq && x.eq.sub),
  "an item's shape came back into the data: " +
    ALL.filter((x) => x.eq && x.eq.sub)
      .map((x) => x.id)
      .join()
);
const NO_CLS = ALL.filter((x) => x.eq && x.eq.t !== 'armor' && !x.eq.cls);
ok(!NO_CLS.length, 'weapon with no class: ' + NO_CLS.map((x) => x.id).join());
/* Where class is set by damage type - Vault of Ages, Dread, frames - they
   agree. The core book and Hope & Fear split them on their own: Призрачный
   Клинок is magical, but its damage is physical, and that stays as is. */
ALL.filter(
  (x) => x.eq && x.eq.t !== 'armor' && ['voa', 'dread', 'frame'].indexOf(x.src) >= 0
).forEach(function (x) {
  ok(
    x.eq.cls === x.eq.dt,
    'class and damage type diverge on ' + x.id + ': ' + x.eq.cls + ' and ' + x.eq.dt
  );
});

console.log('frame equipment');
/* Campaign frames give their own equipment instead of the starting kit.
   Tiers here are not invented: the book calls Beast Feast a tier-one set
   outright, and the other sets spell out all four tiers. */
const FR = L.items.frames;
ok(FR.length === 94, 'frame equipment is not 94, but ' + FR.length);
ok(
  FR.every((x) => x.roll == null),
  'frame equipment grew a roll number'
);
ok(
  FR.every((x) => x.src === 'frame' && x.frame),
  'a frame record is missing a source or a campaign name'
);
const byFrame = {};
FR.forEach((x) => {
  byFrame[x.frame] = (byFrame[x.frame] || 0) + 1;
});
ok(
  byFrame.beast_feast === 36 &&
    byFrame.dark_heart === 36 &&
    byFrame.colossus === 21 &&
    byFrame.motherboard === 1,
  'the frame composition drifted: ' + JSON.stringify(byFrame)
);
/* Beast Feast replaces the starting kit entirely - tier one only */
ok(
  FR.filter((x) => x.frame === 'beast_feast').every((x) => x.eq && x.eq.tier === 1),
  'Beast Feast has a tier other than the first'
);
/* Upgrade lines: a multi-tier set has all four steps under one shared line */
const lines = {};
FR.forEach((x) => {
  if (x.eq && x.eq.line) (lines[x.eq.line] = lines[x.eq.line] || []).push(x.eq.tier);
});
ok(
  Object.keys(lines).length === 14,
  'upgrade lines are not 14, but ' + Object.keys(lines).length
);
Object.keys(lines).forEach((k) =>
  ok(
    lines[k].sort().join() === '1,2,3,4',
    'line ' + k + ' is missing a tier: ' + lines[k].join()
  )
);
/* The step words are the same ones the core book uses - otherwise the same
   item is named differently in two places on the site */
['Improved', 'Advanced', 'Legendary'].forEach((w) =>
  ok(
    FR.some((x) => x.en.indexOf(w + ' ') === 0),
    'missing the step word ' + w
  )
);
['Улучшенн', 'Продвинут', 'Легендарн'].forEach((w) =>
  ok(
    FR.some((x) => x.ru.indexOf(w) === 0),
    'missing the Russian step word ' + w
  )
);
/* Errata and source corrections (docs/provenance/errata.md). The Core errata, NEW p. 317
   replaces the Revolver d6 with a d8, and NEW p. 275 gives the Sledgehammer Massive
   line -1 to Evasion; the printed Core book still shows the old values. */
const errataById = Object.fromEntries(ALL.map((x) => [x.id, x]));
[
  ['f37', 'd8+1'],
  ['f38', 'd8+4'],
  ['f39', 'd8+7'],
  ['f40', 'd8+10']
].forEach(([id, dmg]) =>
  ok(errataById[id].eq.dmg === dmg, id + ': Revolver damage is not ' + dmg)
);
ok(
  errataById.f6.ende.indexOf('−1 to Evasion') >= 0 &&
    errataById.f6.rud.indexOf('−1 к Уклонению') >= 0,
  'f6: the Sledgehammer Massive line is not -1 to Evasion in both languages'
);
/* The book prints the Paddle under "Magic Weapon"; class follows the printed table. */
ok(
  errataById.lr12.eq.cls === 'mag' && errataById.lr12.eq.dt === 'phy',
  'lr12: expected class mag and damage type phy'
);
/* Vault of Ages 3 description page: physical damage, "Psionic Spike". */
ok(
  errataById.voa3_t4a.eq.dt === 'phy' &&
    errataById.voa3_t4a.eq.cls === 'phy' &&
    errataById.voa3_t4a.ende.indexOf('***Psionic Spike:***') >= 0 &&
    errataById.voa3_t4a.rud.indexOf('***Псионический Шип:***') >= 0,
  'voa3_t4a: expected physical damage and the Psionic Spike feature'
);
/* The game has damage thresholds only; both languages name them. */
ok(
  errataById.mw87.ende.indexOf('damage thresholds') >= 0 &&
    errataById.mw87.ende.indexOf('Armor Thresholds') < 0,
  'mw87: the English text does not name damage thresholds'
);

console.log('counters in the text');
/* The record count is spelled out in words in the meta descriptions, in the
   README, and in the search hint. The data changes rarely, but every time it
   does these numbers have to be fixed by hand in every listed file - and a
   miss is invisible: the page looks fine and lies. So every number of three
   or more digits next to its own word is checked against what data.js
   actually holds. Three digits was not enough: at 1061 records the check
   read "061" and complained about the correct number. */
/* The loot and equipment split follows the csv `kind` column: a record with
   an eq block is equipment, every other record is loot (tools/derived.js). */
const N = {
  loot: ALL.filter((x) => !x.eq).length,
  eq: ALL.filter((x) => x.eq).length,
  all: ALL.length,
  wondrous: L.items.wondrous.length,
  // the README describes the folder
  art: fs.readdirSync(path.join(ROOT, 'img')).filter((f) => f.endsWith('.webp')).length
};
/* The English card states the Russian card's facts: the same counts and the
   same list of sources (tools/build-share-pages.js holds its own copy). */
{
  const sourcesOf = (text, after, before) => {
    const from = (text || '').indexOf(after);
    const to = (text || '').indexOf(before);
    return from >= 0 && to > from ? text.slice(from + after.length, to) : '';
  };
  /* The two generators escape an apostrophe differently. */
  const plain = (s) => String(s).replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  const ru = sourcesOf(plain(shareFacts.description), 'брони. ', ', предметы сообществ');
  const en = sourcesOf(plain(enFacts.description), 'armor. ', ', community items');
  ok(
    !!ru && ru === en,
    'en/index.html description lists other sources than app/index.html: ' + en
  );
  const counts = [
    ['description', N.loot + ' items and consumables, ' + N.eq + ' weapons and armor.'],
    ['og:description', N.all + ' entries with pictures:'],
    ['og:description', 'from Daggerheart books and supplements and community items.'],
    ['twitter:description', N.all + ' entries with pictures:']
  ];
  counts.forEach(function ([key, want]) {
    ok(
      String(enFacts[key]).indexOf(want) >= 0,
      'en/index.html ' + key + ' does not say "' + want + '": ' + enFacts[key]
    );
  });
}
/* The word "позиции" (entries) is honestly shared between two counters at
   once - the whole site and the Wondrous table - so it is checked for
   membership rather than equality. Every other word is unambiguous. */
const COUNTERS = [
  [/(\d{3,})\s+предмет/g, [N.loot], 'предметов и расходников'],
  [/(\d{3,})\s+единиц/g, [N.eq], 'единиц снаряжения'],
  [/(\d{3,})\s+запис/g, [N.all], 'записей'],
  [/(\d{3,})\s+страниц/g, [N.all], 'страниц-заглушек'],
  [/(\d{3,})\s+картин/g, [N.art], 'картинок'],
  [/(\d{3,})\s+pictures/g, [N.art], 'pictures'],
  [/(\d{3,})\s+records/g, [N.all], 'records'],
  [/(\d{3,})\s+позици/g, [N.all, N.wondrous], 'позиций'],
  [/(\d{3,})\s+entries/g, [N.all, N.wondrous], 'entries']
];
/* index.html and app.js were the live app's own copies of these numbers and
   left the list along with the files themselves when they were deleted. */
const COUNT_BEARING_FILES = [
  'app/index.html',
  'README.md',
  'README.ru.md',
  'llms.txt',
  'robots.txt',
  'app/src/lib/dict.ts',
  'app/src/lib/i18n.ts',
  'app/src/lib/search.ts',
  'DESIGN.md',
  'PRODUCT.md',
  'old-host/index.html',
  '.impeccable/design.json'
];
COUNT_BEARING_FILES.forEach(function (file) {
  const text = fs.readFileSync(path.join(ROOT, file), 'utf8');
  COUNTERS.forEach(function ([re, want, what]) {
    let m;
    re.lastIndex = 0;
    while ((m = re.exec(text))) {
      ok(
        want.indexOf(+m[1]) >= 0,
        file + ': «' + m[1] + ' ' + what + '» — actually ' + want.join(' or ')
      );
    }
  });
  ok(text.indexOf(String(N.all)) >= 0, file + ': the overall record count went unmentioned');
});
/* The specs also cite list caps ("5000 entries"), so they are read by one
   sentence each rather than by the counter words above. */
[
  ['docs/specs/FEATURES.md', /Search covers all (\d+) records/],
  ['docs/specs/I18N.md', /is (\d+) pairs maintained with the data/]
].forEach(function ([file, re]) {
  const m = re.exec(fs.readFileSync(path.join(ROOT, file), 'utf8'));
  ok(m && +m[1] === N.all, file + ': the record count is not ' + N.all + ' - ' + (m && m[1]));
});

/* Dice drawn on buttons use the same paths that print on the card. The
   paths are written out in dice.ts, so a button draws with no request, and
   this is where they are checked against the actual files. Otherwise an edit to a vector in `card/` would
   silently drift from the screen. */
console.log('dice on the buttons');
const diceTs = fs.readFileSync(path.join(ROOT, 'app', 'src', 'lib', 'dice.ts'), 'utf8');
[4, 6, 8, 10, 12, 20].forEach(function (d) {
  const svg = fs.readFileSync(path.join(ROOT, 'card', 'die-d' + d + '-bw.svg'), 'utf8');
  const want = (svg.match(/\sd="([^"]+)"/g) || []).map((x) => x.slice(4, -1));
  const box = /viewBox="([^"]+)"/.exec(svg)[1];
  const got = new RegExp(
    d +
      ":\\s*\\{\\s*viewBox:\\s*'([^']+)',\\s*body:\\s*'([^']+)',\\s*faces:\\s*\\n?\\s*'([^']+)'"
  ).exec(diceTs);
  ok(got, 'dice.ts has no silhouette for d' + d);
  if (!got) return;
  ok(
    got[1] === box,
    'd' + d + ': the viewBox diverges from the file: ' + got[1] + ' and ' + box
  );
  ok(got[2] === want[0] && got[3] === want[1], 'd' + d + ': the paths diverge from the file');
});

/* The print card's folded vectors (`app/src/lib/cardVectors.ts`, drawn inline by
   `CardVector.svelte`) are the exported files' own geometry: per shape, the viewBox and,
   path by path, `d`, `stroke-width`, `stroke-linecap` and `stroke-linejoin` equal the color
   file's, the black-and-white file's and a die's magic file's; each gradient line equals
   the color (or magic) file's. The pairs whose two files differ in shape are named
   unfolded and must still differ (docs/specs/FEATURES.md, "Print"). Read as text: the
   module imports `dice.ts`, whose paths the dice check above already pins. */
console.log('folded print vectors');
{
  const vecTs = fs.readFileSync(path.join(ROOT, 'app', 'src', 'lib', 'cardVectors.ts'), 'utf8');
  const card = (name) => fs.readFileSync(path.join(ROOT, 'card', name + '.svg'), 'utf8');
  const attrsOf = (tag) =>
    Object.fromEntries(
      [...tag.matchAll(/([a-zA-Z0-9-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]])
    );
  /* A file's viewBox, its paths' geometry and the line of each gradient a path names. */
  const fileOf = (name) => {
    const text = card(name);
    const grads = {};
    for (const m of text.matchAll(/<linearGradient\b([^>]*)>/g)) {
      const a = attrsOf(m[1]);
      grads[a.id] = a;
    }
    const lineOf = (v) => {
      const id = /^url\(#(.+)\)$/.exec(v || '');
      const g = id && grads[id[1]];
      if (!g || g.gradientUnits !== 'userSpaceOnUse') return null;
      return [g.x1, g.y1, g.x2, g.y2].map(Number);
    };
    const root = attrsOf(/<svg\b[^>]*>/.exec(text)[0]);
    return {
      box: root.viewBox,
      stretch: root.preserveAspectRatio === 'none',
      paths: [...text.matchAll(/<path\b[^>]*>/g)].map((m) => {
        const a = attrsOf(m[0]);
        return {
          geo: [
            a.d,
            a['stroke-width'] || '',
            a['stroke-linecap'] || '',
            a['stroke-linejoin'] || ''
          ],
          fill: lineOf(a.fill),
          stroke: lineOf(a.stroke)
        };
      })
    };
  };
  const num = (v) => (v === undefined ? '' : String(Number(v)));
  const lineIn = (text, slot) => {
    const m = new RegExp(
      slot +
        ':\\s*\\{\\s*x1: (-?[\\d.]+), y1: (-?[\\d.]+), x2: (-?[\\d.]+), y2: (-?[\\d.]+)\\s*\\}'
    ).exec(text);
    return m ? m.slice(1, 5).map(Number) : null;
  };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  /* The four flat shapes, block by block. */
  const FLAT = ['banner', 'thbox', 'ribbon', "'ribbon-mag'"];
  const start = vecTs.indexOf('const FLAT = {');
  const end = vecTs.indexOf('} satisfies Record<string, CardVectorShape>;');
  ok(start > 0 && end > start, 'cardVectors.ts: no FLAT block');
  const flat = vecTs.slice(start, end);
  FLAT.forEach(function (key, i) {
    const name = key.replace(/'/g, '');
    const from = flat.indexOf('\n  ' + key + ': {');
    const to = i + 1 < FLAT.length ? flat.indexOf('\n  ' + FLAT[i + 1] + ': {') : flat.length;
    ok(from >= 0, 'cardVectors.ts: no shape ' + name);
    if (from < 0) return;
    const block = flat.slice(from, to);
    const box = /viewBox: '([^']+)'/.exec(block)[1];
    const paths = [...block.matchAll(/\{\s*d: '([^']+)',([^}]*)\}/g)].map((m) => {
      const rest = m[2];
      return [
        m[1],
        num((/width: ([\d.]+)/.exec(rest) || [])[1]),
        (/cap: '(\w+)'/.exec(rest) || ['', ''])[1],
        (/join: '(\w+)'/.exec(rest) || ['', ''])[1]
      ];
    });
    const colour = fileOf(name);
    for (const [file, f] of [
      [name, colour],
      [name + '-bw', fileOf(name + '-bw')]
    ]) {
      ok(box === f.box, name + ': the viewBox diverges from ' + file + '.svg');
      ok(
        /stretch: true/.test(block) === f.stretch,
        name + ': the stretch diverges from the preserveAspectRatio of ' + file + '.svg'
      );
      ok(
        same(
          paths,
          f.paths.map((p) => [p.geo[0], num(p.geo[1] || undefined), p.geo[2], p.geo[3]])
        ),
        name + ': the paths diverge from ' + file + '.svg'
      );
    }
    for (const slot of ['fill', 'stroke']) {
      const want = colour.paths.map((p) => p[slot]).find(Boolean) || null;
      ok(
        same(lineIn(block, slot), want),
        name + ': the ' + slot + ' line diverges from ' + name + '.svg'
      );
    }
  });
  /* The dice: the paths are dice.ts's (pinned above to the -bw file, and here each color
     file's to the -bw file's); the stroke and the lines here. */
  [4, 6, 8, 10, 12, 20].forEach(function (n) {
    const m = new RegExp('\\n  ' + n + ': \\{([\\s\\S]*?)\\n  \\}').exec(
      vecTs.slice(vecTs.indexOf('const DIE_PAINT'))
    );
    ok(m, 'cardVectors.ts: no paint for d' + n);
    if (!m) return;
    const block = m[1];
    const width = num((/width: ([\d.]+)/.exec(block) || [])[1]);
    const colourBlock = /colour: \{([\s\S]*?)\},\s*\n\s*mag:/.exec(block)[1];
    const magBlock = /mag: \{([\s\S]*)$/.exec(block)[1];
    const files = ['phy', 'mag', 'bw'].map((v) => fileOf('die-d' + n + '-' + v));
    for (const [v, f] of [
      ['phy', files[0]],
      ['mag', files[1]],
      ['bw', files[2]]
    ]) {
      ok(f.paths.length === 2, 'die-d' + n + '-' + v + '.svg: not a body and its faces');
      ok(
        f.paths[1] && num(f.paths[1].geo[1]) === width && f.paths[1].geo[3] === 'round',
        'd' + n + ': the stroke diverges from die-d' + n + '-' + v + '.svg'
      );
      ok(
        f.box === files[2].box,
        'd' + n + ': the frame of die-d' + n + '-' + v + '.svg differs'
      );
      ok(
        f.paths.every((p, i) => p.geo[0] === files[2].paths[i]?.geo[0]),
        'd' + n + ': the paths of die-d' + n + '-' + v + '.svg diverge from the -bw file'
      );
    }
    ok(
      same(lineIn(colourBlock, 'fill'), files[0].paths[0].fill),
      'd' + n + ': the physical fill line diverges'
    );
    ok(
      same(lineIn(colourBlock, 'stroke'), files[0].paths[1].stroke),
      'd' + n + ': the physical stroke line diverges'
    );
    ok(
      same(lineIn(magBlock, 'fill'), files[1].paths[0].fill),
      'd' + n + ': the magic fill line diverges'
    );
    ok(
      same(lineIn(magBlock, 'stroke'), files[1].paths[1].stroke),
      'd' + n + ': the magic stroke line diverges'
    );
  });
  /* The unfolded pairs: named, and their two files still differ in shape. */
  const unfolded = /UNFOLDED: readonly string\[\] = \[([^\]]*)\]/.exec(vecTs);
  ok(
    unfolded &&
      same(
        [...unfolded[1].matchAll(/'([^']+)'/g)].map((m) => m[1]),
        ['shield', 'burden-1', 'burden-2']
      ),
    'cardVectors.ts: the unfolded pairs are not shield, burden-1 and burden-2'
  );
  for (const name of ['shield', 'burden-1', 'burden-2']) {
    const geo = (f) => JSON.stringify(f.paths.map((p) => p.geo));
    ok(
      geo(fileOf(name)) !== geo(fileOf(name + '-bw')),
      name + ': its two files share one shape - fold it'
    );
    ok(
      !new RegExp("\\n  '?" + name + "'?: \\{").test(vecTs),
      name + ': folded though its files differ'
    );
  }
}

/* The source citation is not decoration, it is a license condition (DPCGL
   2.0, clause 4.1): without it there is no right to use the text. The
   wording is fixed verbatim, and it has to stand everywhere the site
   "shares" material: in the footer in both languages, in the README, and in
   llms.txt. Since the SRD number is now part of the formula itself, the
   version is checked along with it - it was left at 1.0 in three places out
   of four, and there was nothing to notice it.

   The same wording stands in LICENSE and in both terms pages, which this
   block reads too. The footer draws LICENSE_NOTICE itself (shell.test.ts), so
   that constant is the one copy the others are held to. The block also checks
   that the whole book Hope & Fear is not listed as outside the license (on 25
   August 2026 DPCGL 2.0 added it to the list of covered games); only a record
   that the SRD 2.0 does not hold is outside, and README.md, README.ru.md,
   LICENSE and llms.txt name those records and the supplements the same way. */
console.log('source citation');
const { LICENSE_NOTICE, dict } = require(path.join(ROOT, 'app', 'src', 'lib', 'dict.ts'));
/* A text as it reads: no tag, a markdown link as its text, white space folded. */
const flatText = (s) =>
  s
    .replace(/<[^>]*>/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\s+/g, ' ');
const flatFile = (file) => flatText(fs.readFileSync(path.join(ROOT, file), 'utf8'));
const CITE = (LICENSE_NOTICE.before + LICENSE_NOTICE.link + LICENSE_NOTICE.after).replace(
  /^Daggerheart © Darrington Press\. /,
  ''
);
[
  'README.md',
  'README.ru.md',
  'llms.txt',
  'LICENSE',
  'pages/src/terms.html',
  'pages/src/en/terms.html',
  'preview/api/openapi.json',
  'app/src/lib/apiRecord.ts'
].forEach(function (file) {
  const text = flatFile(file).replace(/https:\/\/www\.daggerheart\.com/g, LICENSE_NOTICE.link);
  ok(text.indexOf(CITE) >= 0, file + ': missing the verbatim source citation');
  ok(
    text.indexOf('Reference Document 1.0') < 0,
    file + ': the citation still points at SRD 1.0'
  );
});
/* The sentence that credits the Russian text by source and the not-affiliated line, word
   for word in every copy. */
const RU_CREDIT = {
  en:
    'The Russian text is credited by source and carries no license claim: daggerheart.su for Core' +
    ' and for the rulebook cards it prints, a fan translation for Hope & Fear and the campaign' +
    " frames, a community sheet for the Hope & Fear equipment, and this project's own fan" +
    ' translation for every other source.',
  ru:
    'Русский текст указан по источникам; лицензия на него не заявляется: daggerheart.su для Core' +
    ' и для карточек правил, которые там есть, любительский перевод для Hope & Fear и сеттингов' +
    ' кампаний, таблица сообщества для снаряжения Hope & Fear, любительский перевод этого' +
    ' проекта для остальных источников.'
};
const NOT_AFFILIATED = {
  en: 'This project is unofficial and is neither affiliated with nor endorsed by Darrington Press or Critical Role.',
  ru: 'Проект неофициальный: он не связан с Darrington Press и Critical Role и не одобрен ими.'
};
[
  ['README.md', 'en'],
  ['LICENSE', 'en'],
  ['llms.txt', 'en'],
  ['README.ru.md', 'ru']
].forEach(function ([file, lang]) {
  ok(
    flatFile(file).indexOf(RU_CREDIT[lang]) >= 0,
    file + ': the sentence that credits the Russian text differs from the footer wording'
  );
});
[
  ['README.md', 'en'],
  ['LICENSE', 'en'],
  ['llms.txt', 'en'],
  ['preview/api/openapi.json', 'en'],
  ['pages/src/en/terms.html', 'en'],
  ['README.ru.md', 'ru'],
  ['pages/src/terms.html', 'ru']
].forEach(function ([file, lang]) {
  ok(
    flatFile(file).indexOf(NOT_AFFILIATED[lang]) >= 0,
    file + ': the not-affiliated line is missing or differs from the footer wording'
  );
});
['ru', 'en'].forEach(function (lang) {
  const foot = dict(lang).footBefore;
  ok(foot.indexOf(RU_CREDIT[lang]) >= 0, 'the ' + lang + ' footer credit sentence differs');
  ok(foot.indexOf(NOT_AFFILIATED[lang]) >= 0, 'the ' + lang + ' footer has no such line');
});
/* LICENSE is plain text, so it holds the bare address where the others link it. */
const CONTACT = 'daggerheart.loot@gmail.com';
[
  ['README.md', 'mailto:' + CONTACT],
  ['README.ru.md', 'mailto:' + CONTACT],
  ['LICENSE', CONTACT],
  ['pages/src/terms.html', 'mailto:' + CONTACT],
  ['pages/src/en/terms.html', 'mailto:' + CONTACT]
].forEach(function ([file, contact]) {
  ok(
    fs.readFileSync(path.join(ROOT, file), 'utf8').indexOf(contact) >= 0,
    file + ': the takedown contact is missing'
  );
});
/* The old caveat listed Hope & Fear among what the license does not cover.
   The supplements that remain there are checked too: they must not be
   dropped from the list either. */
const OUTSIDE = [
  'Wondrous Environments',
  'Dread GM Toolbox',
  'Vault of Ages',
  "The Dragon's Vault",
  "The Guide to Arazo's Artifacts",
  'Many Worlds Tavern',
  'Pistolheart',
  'The Last Round Table',
  'Escape the Veiled Halls',
  "Fitzgibbon's Antiques & Oddities",
  'Formidable Flasks',
  'Mighty Treasures',
  "Grandam's Bags of Magic, Mischief and Merriment",
  'Bog Witch',
  'Community Magic Items',
  'Alternate Loot & Consumable Tables'
];
/* The whole book Hope & Fear is covered; only a record the SRD 2.0 does not
   hold is outside, so the bare string is allowed in the clause only inside
   the outside-record phrase (docs/rights/records.json names the records). */
const COVERED = {
  en: 'the Core, Hope & Fear and campaign frame records whose text the SRD 2.0 holds',
  ru: 'записи Core, Hope & Fear и сеттингов кампаний, текст которых есть в SRD 2.0'
};
const OUTSIDE_RECORDS = {
  en: 'any Core, Hope & Fear or campaign frame record that the SRD 2.0 does not hold',
  ru: 'любые записи Core, Hope & Fear и сеттингов кампаний, которых нет в SRD 2.0'
};
const RIGHTS_HOLDERS = {
  en: 'their text belongs to its rights holders',
  ru: 'права на эти тексты принадлежат их правообладателям'
};
/* The MIT code-folder list of each file, exactly: a bare "preview/" would also match a
   file-tree line of the same README. */
const CODE_FOLDERS = {
  'README.md': 'The code (`app/`, `tools/`, `tests/`, `preview/`) is MIT',
  'README.ru.md':
    'Код (`app/`, `tools/`, `tests/`, `preview/`) распространяется по лицензии MIT',
  LICENSE: 'application code: app/, tools/, tests/ and preview/.',
  'llms.txt': 'The project code (app/, tools/, tests/, preview/) is MIT.'
};
/* [file, language, outside clause in the text, bold entries are possible] */
[
  ['README.md', 'en', /^.*fall\s+outside that license[\s\S]*?\n\n/m, true],
  ['README.ru.md', 'ru', /^.*под эту лицензию не подпадают[\s\S]*?\n\n/m, true],
  ['LICENSE', 'en', /Wondrous Environments[\s\S]*?its rights holders\./, false],
  ['llms.txt', 'en', /Wondrous Environments[\s\S]*?its rights holders\./, false]
].forEach(function (row) {
  const file = row[0];
  const lang = row[1];
  const plain = fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/\r/g, '');
  /* llms.txt names the supplements in many sections; its License section is
     the last one. */
  const scope = file === 'llms.txt' ? plain.slice(plain.indexOf('\n## License')) : plain;
  const text = row[3] ? scope.replace(/\n {2}/g, ' ') : scope.replace(/\s+/g, ' ');
  const clause = (row[2].exec(text) || [''])[0].replace(/\s+/g, ' ');
  ok(clause, file + ': the caveat about what falls outside the license went missing');
  if (row[3]) {
    ok(
      clause.indexOf('**Hope & Fear**') < 0,
      file +
        ': Hope & Fear is still listed as outside the license, though DPCGL 2.0 now includes it'
    );
  } else {
    ok(
      clause.split(OUTSIDE_RECORDS[lang]).join('').indexOf('Hope & Fear') < 0,
      file + ': the outside clause names Hope & Fear apart from the outside-record phrase'
    );
  }
  OUTSIDE.forEach(function (name) {
    ok(clause.indexOf(name) >= 0, file + ': ' + name + ' fell out of the outside-license list');
  });
  ok(
    clause.indexOf(OUTSIDE_RECORDS[lang]) >= 0,
    file + ': the outside list does not name the records the SRD 2.0 does not hold'
  );
  ok(
    clause.indexOf(RIGHTS_HOLDERS[lang]) >= 0,
    file + ': the outside list does not end with the rights-holders clause'
  );
  const all = plain.replace(/\s+/g, ' ');
  ok(all.indexOf(COVERED[lang]) >= 0, file + ': the covered clause went missing or changed');
  ok(
    all.indexOf(CODE_FOLDERS[file]) >= 0,
    file + ': the MIT code folders omit preview/ (' + CODE_FOLDERS[file] + ')'
  );
  ok(
    all.indexOf('docs/rights/records.json') >= 0,
    file + ': it does not name the rights table'
  );
});

/* docs/rights/records.json says, for each Core, Hope & Fear and campaign frame
   record, whether its English text is SRD 2.0 Public Game Content (`dpcgl`,
   with the 1-based PDF page that holds it) or stays the owner's (`owner`, with
   the reason). A record of any other source resolves through its source row,
   which is always `owner`. The table is hand-audited against the SRD PDF; this
   block holds its shape, not the audit. */
console.log('rights audit');
{
  const table = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'docs', 'rights', 'records.json'), 'utf8')
  );
  const AUDITED = ['core', 'hnf', 'frame'];
  /* The SRD 2.0 PDF of 2026-08-25 has 224 pages. */
  const SRD_PAGES = 224;
  const LICENSES = ['dpcgl', 'owner'];
  const everyRecord = D.everything(L);
  const srcIds = [...new Set(everyRecord.map((x) => x.src))];
  ok(table.format === 'daggerheart-loot/rights-audit', 'rights: the format name is wrong');
  ok(table.version === 1, 'rights: the version is not 1');
  ok(
    table.srd && table.srd.file && table.srd.date && table.srd.url,
    'rights: the srd block needs file, date and url'
  );
  ok(
    table.license && table.license.name && table.license.date,
    'rights: license needs name and date'
  );
  ok(/^\d{4}-\d{2}-\d{2}$/.test(table.audited), 'rights: audited is not a date');
  ok(
    table.reviewed === null || /^\d{4}-\d{2}-\d{2}$/.test(table.reviewed),
    'rights: reviewed is neither null nor a date'
  );
  ok(
    JSON.stringify(Object.keys(table.sources || {}).sort()) ===
      JSON.stringify(srcIds.slice().sort()),
    'rights: sources does not hold exactly the src ids of data.js'
  );
  srcIds.forEach(function (id) {
    ok(table.sources[id] === 'owner', 'rights: source ' + id + ' is not owner');
  });
  const want = everyRecord.filter((x) => AUDITED.includes(x.src)).map((x) => x.id);
  const have = Object.keys(table.records || {});
  want.forEach(function (id) {
    ok(table.records[id], 'rights: ' + id + ' has no entry');
  });
  const known = new Map(everyRecord.map((x) => [x.id, x]));
  have.forEach(function (id) {
    ok(known.has(id), 'rights: the entry ' + id + ' names no record of data.js');
  });
  ok(
    JSON.stringify(have) === JSON.stringify(want),
    'rights: the entries are not the audited records in data.js order'
  );
  const counts = {};
  have.forEach(function (id) {
    const entry = table.records[id];
    const src = known.has(id) ? known.get(id).src : '?';
    ok(LICENSES.includes(entry.license), 'rights: ' + id + ' has the license ' + entry.license);
    if (entry.license === 'dpcgl') {
      ok(
        Number.isInteger(entry.page) && entry.page >= 1 && entry.page <= SRD_PAGES,
        'rights: the dpcgl entry ' + id + ' has no integer page of 1 to ' + SRD_PAGES
      );
    } else if (AUDITED.includes(src)) {
      ok(
        typeof entry.reason === 'string' && entry.reason.length > 0,
        'rights: the owner entry ' + id + ' has no reason'
      );
    }
    if (entry.page !== undefined) {
      ok(
        Number.isInteger(entry.page) && entry.page >= 1 && entry.page <= SRD_PAGES,
        'rights: ' + id + ' has a bad page'
      );
    }
    const key = src + ' ' + entry.license;
    counts[key] = (counts[key] || 0) + 1;
  });
  AUDITED.forEach(function (src) {
    console.log(
      '  ' +
        src +
        ': dpcgl ' +
        (counts[src + ' dpcgl'] || 0) +
        ', owner ' +
        (counts[src + ' owner'] || 0)
    );
  });
}

/* Pages must wait for every quality matrix. Keep this dependency-free: the
   workflow is deliberately small here, and accepting a stray `browser`
   mention elsewhere would let deploy bypass a failing structural baseline -
   `browser` is the sharded matrix that runs tests/run-all.js, structural
   goldens included (it replaced a separate `golden`
   job, which this assertion named until then). */
const workflow = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'ci.yml'), 'utf8');
/** The body of job `name` in ci.yml (match[1]), or null. */
function jobOf(name) {
  return new RegExp(
    '^ {2}' +
      name +
      ':\\s*\\r?\\n([\\s\\S]*?)(?=^ {2}[A-Za-z0-9_-]+:\\s*(?:#.*)?$|(?![\\s\\S]))',
    'm'
  ).exec(workflow);
}
const deploy = jobOf('deploy');
ok(deploy, 'deploy.needs: deploy job is missing');
const deployNeeds = deploy && /^ {4}needs:\s*\[([^\]\r\n]*)\]\s*$/m.exec(deploy[1]);
ok(deployNeeds, 'deploy.needs: inline needs list is missing or unparseable');
if (deployNeeds) {
  const names = deployNeeds[1].split(',').map(function (name) {
    return name.trim();
  });
  ok(names.includes('browser'), 'deploy.needs: browser is missing');
  ok(names.includes('db'), 'deploy.needs: db is missing');
  ok(names.includes('e2e'), 'deploy.needs: e2e is missing');
  ok(names.includes('site'), 'deploy.needs: site is missing');
  ok(names.includes('migrate-prod'), 'deploy.needs: migrate-prod is missing');

  /* deploy's `!cancelled()` lets a skipped need through, so only the job
     that is meant to be skipped may carry a job-level if:, plus
     migrate-prod, whose if: must be deploy's own - it is skipped exactly
     when deploy is. */
  const ifOf = function (name) {
    const job = jobOf(name);
    const m = job && /^ {4}if:\s*(.+?)\s*$/m.exec(job[1]);
    return m ? m[1] : null;
  };
  const gated = names.filter(function (name) {
    return ifOf(name) !== null;
  });
  ok(
    gated.length === 2 && gated.includes('e2e') && gated.includes('migrate-prod'),
    'deploy.needs: only e2e and migrate-prod may carry a job-level if: - a skipped need passes deploy (found: ' +
      (gated.join(', ') || 'none') +
      ')'
  );
  ok(
    ifOf('migrate-prod') !== null && ifOf('migrate-prod') === ifOf('deploy'),
    "migrate-prod: its job-level if: must equal deploy's"
  );
}

/* Migrations reach the hosted projects from CI: `migrate-test` before the
   E2E, `migrate-prod` before the deploy, and a `skip_e2e` dispatch
   refuses a migration production has not received. The steps of a job, in
   order, split at the `- ` of each step. */
function stepsOf(job) {
  return job ? job[1].split(/^ {6}- /m).slice(1) : [];
}
function stepIndex(steps, test) {
  return steps.findIndex(test);
}
/* The test project takes the file-by-file applier, which tolerates another
   branch's migration; production keeps `db push` (docs/DECISIONS.md,
   2026-09-25, "CI applies the test project's migrations file by file and
   ignores other branches' versions"). */
const migrateRun = 'db push --db-url "$SUPABASE_DB_URL"';
const e2eSteps = stepsOf(jobOf('e2e'));
const migrateTest = stepIndex(e2eSteps, function (step) {
  return (
    /^ {8}run:\s*node tools\/supabase\/migrate-test\.mjs\s*$/m.test(step) &&
    step.indexOf('secrets.SUPABASE_DB_URL_TEST') >= 0
  );
});
const e2eRun = stepIndex(e2eSteps, function (step) {
  return /^ {8}run:\s*npm run e2e\s*$/m.test(step);
});
ok(migrateTest >= 0, 'e2e.migrate-test: no migrate-test.mjs step with SUPABASE_DB_URL_TEST');
ok(
  !e2eSteps.some(function (step) {
    return /^ {8}run:.*\bdb push\b/m.test(step);
  }),
  "e2e.migrate-test: db push refuses another branch's migration; the test project takes migrate-test.mjs"
);
ok(e2eRun >= 0, 'e2e.migrate-test: no npm run e2e step');
ok(
  migrateTest >= 0 && migrateTest < e2eRun,
  'e2e.migrate-test: the migrations must reach the test project before npm run e2e (order)'
);

/* The production string lives in the Environment `production`, limited to
   `main` (docs/DECISIONS.md, 2026-09-25): only a job that declares it may
   read the secret, and `deploy` publishes only after `migrate-prod`. */
const migrateProdJob = jobOf('migrate-prod');
ok(migrateProdJob, 'migrate-prod: the job is missing from ci.yml');
const migrateProdNeeds =
  migrateProdJob && /^ {4}needs:\s*\[([^\]\r\n]*)\]\s*$/m.exec(migrateProdJob[1]);
ok(
  migrateProdNeeds &&
    deployNeeds &&
    migrateProdNeeds[1].replace(/\s+/g, '') + ',migrate-prod' ===
      deployNeeds[1].replace(/\s+/g, ''),
  "migrate-prod.needs: must be deploy's needs without migrate-prod itself"
);
const prodSteps = stepsOf(migrateProdJob);
const pendingCheck = stepIndex(prodSteps, function (step) {
  return step.indexOf('tools/supabase/pending-check.mjs') >= 0;
});
const migrateProd = stepIndex(prodSteps, function (step) {
  return step.indexOf(migrateRun) >= 0 && step.indexOf('secrets.SUPABASE_DB_URL_PROD') >= 0;
});
ok(
  pendingCheck >= 0 &&
    /^ {8}if:\s*inputs\.skip_e2e\s*$/m.test(prodSteps[pendingCheck]) &&
    prodSteps[pendingCheck].indexOf('secrets.SUPABASE_DB_URL_PROD') >= 0,
  'migrate-prod.pending-check: a skip_e2e dispatch must refuse a migration production lacks'
);
ok(migrateProd >= 0, 'migrate-prod: no db push step with SUPABASE_DB_URL_PROD');
ok(
  pendingCheck >= 0 && pendingCheck < migrateProd,
  'migrate-prod: pending-check, then migrate-prod (order)'
);
ok(
  workflow.indexOf('applied-check.mjs') < 0,
  'ci.yml: applied-check.mjs is gone; the database is the applied record'
);

/** A job body or a step without its comment lines and blank lines. */
function normal(text) {
  return text
    .split(/\r?\n/)
    .filter(function (line) {
      return !/^\s*#/.test(line) && line.trim() !== '';
    })
    .map(function (line) {
      return line.trimEnd();
    })
    .join('\n');
}

/* `site` builds what `deploy` publishes, and `deploy` holds the Cloudflare
   token, so no code of a build dependency runs beside it (docs/decisions/,
   2026-12-24, "The deploy job publishes a site that another job built"). */
{
  const siteJob = jobOf('site');
  ok(siteJob, 'site: the job is missing from ci.yml');
  const site = siteJob ? normal(siteJob[1]) : '';
  const publish = deploy ? normal(deploy[1]) : '';
  const build = /^ {8}run:\s*npm run build\b/m;
  ok(build.test(site), 'site: no npm run build step');
  ok(
    !/\b(npm run|vite)\b|collect-site\.sh/.test(publish),
    'deploy: the job builds; only site builds the published bytes'
  );
  ok(
    /node tools\/check-site\.mjs --dir _site$/m.test(site) &&
      /node tools\/check-site\.mjs --mirror --dir _old$/m.test(site),
    'site: the job must run both check-site --dir commands'
  );
  ok(!/\bsecrets\b/.test(site), 'site: the job must read no secret');
  ['environment', 'permissions', 'if', 'continue-on-error'].forEach(function (key) {
    ok(
      !new RegExp('^ {4}' + key + ':', 'm').test(site),
      'site: the job must declare no ' + key
    );
  });
  ok(!/^ +continue-on-error:/m.test(site), 'site: no step may continue on error');
  ok(
    /^ {6}- run:\s*npm ci --ignore-scripts$/m.test(site) &&
      !/npm ci(?! --ignore-scripts)/.test(site),
    'site: the install must run no script'
  );

  const siteUpload = stepsOf(siteJob).filter((step) =>
    /^uses:\s*actions\/upload-artifact@/.test(step)
  );
  ok(
    siteUpload.length === 1 &&
      /^ {10}name:\s*site\s*$/m.test(siteUpload[0]) &&
      /^ {10}overwrite:\s*true\s*$/m.test(siteUpload[0]),
    'site: it must upload one artifact named site with overwrite: true, so a re-run of deploy finds it'
  );
  const download = stepsOf(deploy).filter((step) =>
    /^uses:\s*actions\/download-artifact@/.test(step)
  );
  ok(
    download.length === 1 &&
      /^ {10}name:\s*site\s*$/m.test(download[0]) &&
      /^ {10}path:\s*\$\{\{ runner\.temp \}\}\/site\s*$/m.test(download[0]),
    'deploy: it must download the artifact site into ${{ runner.temp }}/site, outside the checkout'
  );
  const tars = publish
    .split('\n')
    .filter((line) => /\btar\b/.test(line.replace(/site\.tar/g, '')));
  ok(
    tars.length > 0 && tars.every((line) => /\s-C "\$RUNNER_TEMP\/[^"]*"/.test(line)),
    'deploy: every tar must unpack under $RUNNER_TEMP; the artifact is untrusted input'
  );
  const put = stepsOf(deploy).find(
    (step) => step.indexOf('public/') >= 0 && /\bcp\b/.test(step)
  );
  const putAt = put ? put.indexOf('cp -r') : -1;
  ok(
    putAt >= 0 &&
      put
        .slice(0, putAt)
        .indexOf('"$RUNNER_TEMP/site/_site" "$RUNNER_TEMP/site/_old" -type l') >= 0 &&
      put.slice(0, putAt).indexOf('_worker.js _routes.json _headers _redirects') >= 0,
    'deploy: a symbolic link or a host control file in the artifact must stop the job before the copy'
  );

  const pagesName = 'github-pages-${{ github.run_attempt }}';
  const pagesUpload = stepsOf(deploy).find(
    (step) => step.indexOf('upload-pages-artifact@') >= 0
  );
  const pagesDeploy = stepsOf(deploy).find((step) => step.indexOf('deploy-pages@') >= 0);
  ok(
    pagesUpload &&
      pagesDeploy &&
      pagesUpload.indexOf('name: ' + pagesName) >= 0 &&
      pagesDeploy.indexOf('artifact_name: ' + pagesName) >= 0,
    'deploy: the Pages upload and deploy must name one artifact per attempt, ' + pagesName
  );
  ['site', 'deploy', 'deploy-replay'].forEach(function (name) {
    const checkouts = stepsOf(jobOf(name)).filter((step) =>
      /^uses:\s*actions\/checkout@/.test(step)
    );
    ok(
      checkouts.length === 1 && /^ {10}persist-credentials:\s*false\s*$/m.test(checkouts[0]),
      name + ': the checkout must set persist-credentials: false'
    );
  });
}

/* `deploy-replay` is `deploy` before its first secret, on every run outside
   `main` (docs/decisions/, 2026-10-29, "A run outside main replays the
   deploy's steps before its first secret"). */
{
  const replay = jobOf('deploy-replay');
  ok(replay, 'deploy-replay: the job is missing from ci.yml');
  const deploySteps = stepsOf(deploy).map(normal);
  const cut = deploySteps.findIndex(function (step) {
    return /\bsecrets\b/.test(step);
  });
  ok(cut > 0, 'deploy-replay: deploy has no step that reads a secret');
  const replaySteps = stepsOf(replay).map(normal);
  const want = deploySteps.slice(0, cut);
  let differs = -1;
  for (let i = 0; i < Math.max(want.length, replaySteps.length); i++) {
    if (want[i] !== replaySteps[i]) {
      differs = i;
      break;
    }
  }
  ok(
    JSON.stringify(replaySteps) === JSON.stringify(want),
    "deploy-replay: its steps must equal deploy's before its first secret (first difference at step " +
      differs +
      ': ' +
      JSON.stringify(replaySteps[differs]) +
      ' vs ' +
      JSON.stringify(want[differs]) +
      ')'
  );
  const body = replay ? normal(replay[1]) : '';
  ok(!/\bsecrets\b/.test(body), 'deploy-replay: the job must read no secret');
  ok(
    !/^ {4}continue-on-error:/m.test(body),
    'deploy-replay: the job must not continue on error'
  );
  ok(!/^ {4}environment:/m.test(body), 'deploy-replay: the job must declare no environment');
  ok(!/^ {4}permissions:/m.test(body), 'deploy-replay: the job must declare no permissions');
  ok(
    replay && /^ {4}if:\s*\$\{\{ github\.ref != 'refs\/heads\/main' \}\}\s*$/m.test(replay[1]),
    "deploy-replay: its job-level if: must be exactly ${{ github.ref != 'refs/heads/main' }}"
  );
  ok(/^ {4}needs:\s*\[site\]$/m.test(body), 'deploy-replay: the job must need site only');
}

/** The jobs of a workflow text, one `{ name, body }` per job under `jobs:`. */
function jobsOf(code) {
  const jobsAt = code.search(/^jobs:\s*$/m);
  if (jobsAt < 0) return [];
  const jobRe =
    /^ {2}([A-Za-z0-9_-]+):\s*(?:#.*)?\r?\n([\s\S]*?)(?=^ {2}[A-Za-z0-9_-]+:\s*(?:#.*)?$|(?![\s\S]))/gm;
  const jobs = code.slice(jobsAt);
  const out = [];
  let m;
  while ((m = jobRe.exec(jobs))) out.push({ name: m[1], body: m[2] });
  return out;
}

/** True when a job body declares the Environment `name`, in the short form
 * (quoted or not) or the long form, with `name:` on any line of the block;
 * either form gets the Environment's secrets. */
function declaresEnvironment(body, name) {
  const short = new RegExp('^ {4}environment:\\s*([\'"]?)' + name + '\\1\\s*$', 'm');
  if (short.test(body)) return true;
  const block = /^ {4}environment:\s*\r?\n((?: {6}.*(?:\r?\n|$))*)/m.exec(body);
  return (
    !!block && new RegExp('^ {6}name:\\s*([\'"]?)' + name + '\\1\\s*$', 'm').test(block[1])
  );
}

/* The two Environments that hold a secret, and the secrets of each. */
const ENVIRONMENT_SECRETS = {
  production: ['SUPABASE_DB_URL_PROD', 'SUPABASE_USAGE_TOKEN_PROD'],
  'github-pages': ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID']
};

/** True when a job body declares an Environment that holds a secret. */
function holdsSecretEnvironment(body) {
  return Object.keys(ENVIRONMENT_SECRETS).some((name) => declaresEnvironment(body, name));
}

/** The names of the jobs in `text` that read the secret named `secret`
 * without declaring the Environment `environment`. */
function secretOutsideEnvironment(text, secret, environment) {
  // A comment may name the secret; only a YAML line can read it.
  const code = text.replace(/^\s*#.*$/gm, '');
  const jobsAt = code.search(/^jobs:\s*$/m);
  if (jobsAt < 0) return code.indexOf(secret) >= 0 ? ['(no jobs)'] : [];
  if (code.slice(0, jobsAt).indexOf(secret) >= 0) return ['(workflow level)'];
  return jobsOf(code)
    .filter(
      (job) => job.body.indexOf(secret) >= 0 && !declaresEnvironment(job.body, environment)
    )
    .map((job) => job.name);
}

/* The nightly backup: every property that keeps a production dump private
   and recoverable. */
const backupPath = path.join(ROOT, '.github', 'workflows', 'backup.yml');
const backup = fs.existsSync(backupPath) ? fs.readFileSync(backupPath, 'utf8') : '';
ok(backup, 'backup.yml: the nightly production backup is missing');
[
  ["cron: '17 3 * * *'", 'the nightly schedule'],
  ['workflow_dispatch', 'the manual run'],
  ['BACKUP_AGE_RECIPIENT', 'the encryption recipient'],
  ['--schema auth,public', 'the auth rows in the data dump'],
  [
    '--exclude auth.flow_state,auth.mfa_amr_claims,auth.refresh_tokens,auth.refresh_tokens_id_seq,auth.saml_relay_states,auth.sessions',
    'the Auth sessions left out of the data dump'
  ],
  ['if-no-files-found: error', 'the fail-closed upload'],
  ['node tools/supabase/backup-art.mjs', 'the weekly picture copy'],
  [
    'mv "$out/art.tar.part" "$out/art.tar.age"',
    'the encrypted picture tar under its final name only'
  ],
  [
    "if: ${{ !cancelled() && steps.dump.outcome == 'success' }}",
    'the dump uploaded when the picture step failed'
  ]
].forEach(function (pair) {
  ok(backup.indexOf(pair[0]) >= 0, 'backup.yml: ' + pair[1] + ' (' + pair[0] + ') is missing');
});
ok(
  /^permissions:\s*\r?\n\s+contents:\s*read\s*$/m.test(backup),
  'backup.yml: permissions must be contents: read only'
);
ok(
  /^\s+retention-days:\s*30\s*$/m.test(backup),
  'backup.yml: retention-days must be 30 (the privacy page promises it)'
);
ok(
  /^\s+path:.*\/\*\.age\s*$/m.test(backup),
  'backup.yml: the upload path must end in *.age - nothing unencrypted leaves the job'
);
ok(
  migrateProdJob && /^ {4}environment:\s*production\s*$/m.test(migrateProdJob[1]),
  'migrate-prod: the job must declare environment: production'
);
ok(
  /^ {4}environment:\s*production\s*$/m.test(backup) &&
    backup.indexOf('SUPABASE_DB_URL_PROD') >= 0,
  'backup.yml: the dump job must declare environment: production'
);

/* The nightly usage report: a production job with a read-only token that
   uploads nothing (.claude/README.md, "Usage monitoring"). */
const usagePath = path.join(ROOT, '.github', 'workflows', 'usage.yml');
const usage = fs.existsSync(usagePath) ? fs.readFileSync(usagePath, 'utf8') : '';
ok(usage, 'usage.yml: the nightly usage report is missing');
[
  ["cron: '47 3 * * *'", 'the nightly schedule'],
  ['workflow_dispatch', 'the manual run'],
  ['node tools/supabase/usage.mjs --project prod', 'the report step']
].forEach(function (pair) {
  ok(usage.indexOf(pair[0]) >= 0, 'usage.yml: ' + pair[1] + ' (' + pair[0] + ') is missing');
});
ok(
  /^permissions:\s*\r?\n\s+contents:\s*read\s*$/m.test(usage),
  'usage.yml: permissions must be contents: read only'
);
ok(
  /^ {4}environment:\s*production\s*$/m.test(usage) &&
    usage.indexOf('SUPABASE_DB_URL_PROD') >= 0,
  'usage.yml: the report job must declare environment: production and read SUPABASE_DB_URL_PROD'
);
ok(usage.indexOf('upload-artifact') < 0, 'usage.yml: the report must upload no artifact');
ok(usage.indexOf('contents: write') < 0, 'usage.yml: the report must not hold contents: write');
/* The job holds the production connection string: no scope, quoted or
   spaced, may be `write`, and no `permissions: write-all`. */
ok(
  !/:\s*['"]?write(-all)?['"]?\s*$/m.test(usage.replace(/(^|\s)#.*$/gm, '$1')),
  'usage.yml: no permission may be write or write-all'
);

/** The `uses:` values of a job body: `{ action, ref, comment }`, the
 * comment without its `#`. */
function usesOf(body) {
  const out = [];
  const re = /^\s*(?:-\s+)?uses:\s*([^\s#]+)\s*(?:#\s*(.*?))?\s*$/gm;
  let m;
  while ((m = re.exec(body))) {
    const at = m[1].lastIndexOf('@');
    out.push({
      uses: m[1],
      action: at < 0 ? m[1] : m[1].slice(0, at),
      ref: at < 0 ? '' : m[1].slice(at + 1),
      comment: m[2] || ''
    });
  }
  return out;
}

/* The major tag each action carries in ci.yml's unpinned jobs: a pin's
   `# v<major>` comment moves with it. */
const ciTags = new Map();
jobsOf(workflow)
  .filter((job) => !holdsSecretEnvironment(job.body))
  .forEach(function (job) {
    usesOf(job.body)
      .filter((u) => /^v\d+$/.test(u.ref))
      .forEach(function (u) {
        if (!ciTags.has(u.action)) ciTags.set(u.action, new Set());
        ciTags.get(u.action).add(u.ref);
      });
  });

/* ci.yml's `db` job installs as the production jobs do: its run on every
   push is the Linux proof that the CLI needs no install script. */
const dbJob = jobOf('db');
ok(
  dbJob && /^ {6}- run:\s*npm ci --ignore-scripts\s*$/m.test(dbJob[1]),
  "ci.yml db: the install must run no script, the Linux proof of the production jobs' install"
);

/* The secrets of both Environments, in every workflow file: only a job that
   declares the Environment reads them. Such a job runs no install script and
   pins each action by its full commit sha (docs/decisions/, 2026-10-22, "A
   job with a production secret runs no install script and pins its
   actions"; 2026-12-24, "The deploy job publishes a site that another job
   built"). */
const workflowsDir = path.join(ROOT, '.github', 'workflows');
fs.readdirSync(workflowsDir)
  .filter((name) => /\.ya?ml$/.test(name))
  .sort()
  .forEach(function (name) {
    const text = fs.readFileSync(path.join(workflowsDir, name), 'utf8');
    jobsOf(text)
      .filter((job) => holdsSecretEnvironment(job.body))
      .forEach(function (job) {
        const where = name + ' ' + job.name + ': ';
        usesOf(job.body).forEach(function (u) {
          ok(
            /^[0-9a-f]{40}$/.test(u.ref),
            where +
              u.uses +
              " is not pinned by a full commit sha; the job holds an Environment's secret"
          );
          const tags = ciTags.get(u.action);
          const want = tags ? [...tags].sort().join(', ') : 'a # v<major> comment';
          ok(
            /^v\d+$/.test(u.comment) && (!tags || tags.has(u.comment)),
            where +
              'the pin of ' +
              u.action +
              ' says ' +
              (u.comment || '(no comment)') +
              ', the other jobs use ' +
              want +
              '; move the pin with them'
          );
        });
        job.body
          .replace(/(^|\s)#.*$/gm, '$1')
          .split(/\r?\n/)
          .filter((line) => /\bnpm\b.*\b(ci|install|i)\b|\bnpx\b/.test(line))
          .forEach(function (line) {
            if (/\bnpx\b/.test(line)) {
              ok(false, where + "npx runs a package's scripts beside an Environment's secret");
              return;
            }
            ok(
              /--ignore-scripts\b/.test(line),
              where +
                "npm installs run install scripts beside an Environment's secret; add --ignore-scripts"
            );
          });
      });
    Object.entries(ENVIRONMENT_SECRETS).forEach(function ([environment, secrets]) {
      secrets.forEach(function (secret) {
        const bad = secretOutsideEnvironment(text, secret, environment);
        ok(
          bad.length === 0,
          name +
            ': ' +
            secret +
            ' is read outside a job that declares environment: ' +
            environment +
            ' (' +
            bad.join(', ') +
            ')'
        );
      });
    });
  });

/* Rule 2n's test-project proof and the release tools name the same ref. */
const hookRef = /const TEST_PROJECT_REF = '([a-z0-9]+)'/.exec(
  fs.readFileSync(path.join(ROOT, '.claude', 'hooks', 'bash-guard.mjs'), 'utf8')
);
const toolsRef = /test:\s*'([a-z0-9]+)'/.exec(
  fs.readFileSync(path.join(ROOT, 'tools', 'supabase', 'lib.mjs'), 'utf8')
);
ok(
  hookRef && toolsRef && hookRef[1] === toolsRef[1],
  'bash-guard.mjs TEST_PROJECT_REF must equal PROJECTS.test in tools/supabase/lib.mjs'
);

/* The owner's backup key lives in .env.restore.local
   (docs/decisions/2026-09-26-the-backup-key-lives-in-env-restore-local.md);
   the `.env.*` line keeps it out of every commit. */
ok(
  /^\.env\.\*\r?$/m.test(fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8')),
  '.gitignore must keep the line `.env.*`: it ignores .env.restore.local, which holds the backup key'
);

/* restore:prod writes production's rows, encrypted, to .restore-safety/, and
   the drill writes backup hashes to .claude/.restore-receipts.json
   (.claude/README.md, "Restore production (owner)"); neither is committed. */
ok(
  /^\/\.restore-safety\/\r?$/m.test(fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8')),
  '.gitignore must keep the line `/.restore-safety/`: it holds the safety backups of production'
);
ok(
  /^\.restore-receipts\.json\r?$/m.test(
    fs.readFileSync(path.join(ROOT, '.claude', '.gitignore'), 'utf8')
  ),
  '.claude/.gitignore must keep the line `.restore-receipts.json`: it holds backup hashes'
);

/* Gate credit (docs/decisions/2026-09-27-a-green-check-arms-the-commit-gate-by.md):
   `npm run check` arms its commit gate by its own exit only while the chain
   starts with `begin` and ends with `arm`; `&&` makes `arm` run only after
   every step passed. */
const checkScript = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).scripts
  .check;
ok(
  checkScript.startsWith('node .claude/hooks/gate-credit.mjs begin check && '),
  'package.json scripts.check must start with `node .claude/hooks/gate-credit.mjs begin check && `: the credit compares the tree key at the start of the run'
);
ok(
  checkScript.endsWith(' && node .claude/hooks/gate-credit.mjs arm check'),
  'package.json scripts.check must end with ` && node .claude/hooks/gate-credit.mjs arm check`: a green check arms the commit gate by its own exit'
);
ok(
  /^\.check-pending\.json\r?$/m.test(
    fs.readFileSync(path.join(ROOT, '.claude', '.gitignore'), 'utf8')
  ),
  '.claude/.gitignore must keep the line `.check-pending.json`: an unignored pending file changes the tree key it records'
);
/* The task-branch floor
   (docs/decisions/2026-10-21-a-task-branch-pushes-every-batch-a-green-ci-run-gates-main.md):
   `check:fast` arms the task-branch gate by its own exit, so its chain starts
   with `begin` and ends with `arm`, and its state files stay out of the tree
   key. The retired half records stay ignored: old checkouts still hold them. */
const scripts = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).scripts;
ok(
  (scripts['check:fast'] || '').startsWith(
    'node .claude/hooks/gate-credit.mjs begin check-fast && '
  ) &&
    (scripts['check:fast'] || '').endsWith(
      ' && node .claude/hooks/gate-credit.mjs arm check-fast'
    ),
  'package.json scripts.check:fast must start with `gate-credit.mjs begin check-fast` and end with `gate-credit.mjs arm check-fast`: it arms the task-branch gate by its own exit'
);
{
  const ignore = fs.readFileSync(path.join(ROOT, '.claude', '.gitignore'), 'utf8');
  const missing = [
    '.check-fast-pending.json',
    '.check-fast-pass.json',
    '.check-1-pending.json',
    '.check-2-pending.json',
    '.check-1-pass.json',
    '.check-2-pass.json',
    '.check-index-*'
  ].filter((line) => !new RegExp(`^${line.replace(/[.*]/g, '\\$&')}\\r?$`, 'm').test(ignore));
  ok(
    missing.length === 0,
    '.claude/.gitignore must keep the gate state lines ' +
      missing.join(', ') +
      ': an unignored gate file changes the tree key it records'
  );
}

/* Check caches (docs/decisions/2026-10-07-a-local-check-skips-a-stage-whose-inputs.md):
   prettier and the untyped ESLint half cache per file under node_modules/.cache/;
   the typed half is tsconfig.json's `include` and never takes --cache. */
const pkgScripts = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).scripts;
const typedRoots = JSON.parse(fs.readFileSync(path.join(ROOT, 'tsconfig.json'), 'utf8'))
  .include.map((entry) => entry.slice(0, entry.includes('*') ? entry.indexOf('*') : undefined))
  .map((entry) => entry.replace(/\/$/, ''))
  .filter((entry, index, all) => all.indexOf(entry) === index)
  .sort()
  .join(' ');
ok(
  pkgScripts['format:check'].includes('--cache') &&
    pkgScripts['format:check'].includes('--cache-location node_modules/.cache/'),
  'scripts.format:check must use --cache with --cache-location node_modules/.cache/: the default location is not gitignored by every tool, and formatting reads one file'
);
ok(
  pkgScripts['lint:typed']
    .split(/\s+/)
    .slice(1)
    .filter((token) => !token.startsWith('-'))
    .sort()
    .join(' ') === typedRoots,
  "scripts.lint:typed must lint exactly tsconfig.json's `include` roots: the typed half and the untyped half must partition the files `eslint .` lints"
);
ok(
  !pkgScripts['lint:typed'].includes('--cache'),
  "scripts.lint:typed must not use --cache: a typed rule reads other files' types, and ESLint's cache keys a result on the file's own content"
);
ok(
  [...pkgScripts['lint:untyped'].matchAll(/--ignore-pattern\s+("[^"]*"|\S+)/g)]
    .map((match) => match[1].replace(/"/g, '').replace(/\/\*\*$/, ''))
    .sort()
    .join(' ') === typedRoots &&
    pkgScripts['lint:untyped'].includes('--cache ') &&
    pkgScripts['lint:untyped'].includes('--cache-strategy content') &&
    pkgScripts['lint:untyped'].includes('--cache-location node_modules/.cache/'),
  "scripts.lint:untyped must ignore exactly tsconfig.json's `include` roots and cache under node_modules/.cache/ by content: the two halves must partition `eslint .`"
);
/* The stages between `begin` and `arm` run through tools/check/run.mjs, whose
   own suite (tools/check/lib.test.mjs) pins the stage table and the lint
   split; CI runs every stage cold. */
ok(
  checkScript.includes(' && node tools/check/run.mjs && '),
  'scripts.check must run its stages through `node tools/check/run.mjs`: lib.test.mjs pins the stage table there'
);
const checkJob = jobOf('check');
ok(
  checkJob &&
    /- name: The same gate a person has to pass locally\r?\n {8}env:\r?\n {10}CHECK_CACHE: 'off'\r?\n {8}run: npm run check\r?\n/.test(
      checkJob[1]
    ),
  "ci.yml: the check step must set `CHECK_CACHE: 'off'`: CI runs every stage uncached"
);

/* Agents read no .env file
   (docs/decisions/2026-09-27-agents-read-no-env-file-the-program-loads.md):
   the Read tool is denied on them; `node --env-file=<file>` loads one. */
const settingsDeny =
  (
    JSON.parse(fs.readFileSync(path.join(ROOT, '.claude', 'settings.json'), 'utf8'))
      .permissions || {}
  ).deny || [];
ok(
  settingsDeny.includes('Read(./.env.*)'),
  '.claude/settings.json permissions.deny must list `Read(./.env.*)`: an agent never reads a .env file into the transcript'
);

/* The reviewer writes its report
   (docs/decisions/2026-09-27-the-reviewer-writes-its-report-to-issues-id.md):
   its agent definition lists the Write tool and carries no permissionMode,
   because plan mode refuses Write. */
const reviewerFrontmatter = (/^---\r?\n([\s\S]*?)\r?\n---/.exec(
  fs.readFileSync(path.join(ROOT, '.claude', 'agents', 'reviewer.md'), 'utf8')
) || ['', ''])[1];
ok(
  /^tools:.*\bWrite\b/m.test(reviewerFrontmatter) &&
    !/^permissionMode:/m.test(reviewerFrontmatter),
  '.claude/agents/reviewer.md must list Write in tools: and carry no permissionMode: line: the reviewer writes its report, and plan mode refuses Write (docs/decisions/2026-09-27-the-reviewer-writes-its-report-to-issues-id.md)'
);

/* Rule 1 and the worktree Read gap have no mechanism but their hooks: the
   plan review (docs/decisions/2026-09-27-a-plan-that-changes-schema-contracts-stored-data.md)
   and the .env deny that reaches an absolute path
   (docs/decisions/2026-09-27-the-read-and-grep-tools-are-denied-env.md). */
const preToolUse =
  (JSON.parse(fs.readFileSync(path.join(ROOT, '.claude', 'settings.json'), 'utf8')).hooks || {})
    .PreToolUse || [];
const registers = (tool, script) =>
  preToolUse.some(
    (entry) =>
      String(entry.matcher || '')
        .split('|')
        .includes(tool) &&
      (entry.hooks || []).some((hook) => String(hook.command || '').includes(script))
  );
ok(
  registers('Agent', 'agent-guard.mjs'),
  '.claude/settings.json hooks.PreToolUse must run agent-guard.mjs for the Agent tool: an implementer dispatch waits for a required plan review (docs/decisions/2026-09-27-a-plan-that-changes-schema-contracts-stored-data.md)'
);
ok(
  registers('Read', 'read-guard.mjs'),
  '.claude/settings.json hooks.PreToolUse must run read-guard.mjs for the Read tool: a ./ deny binds the session working directory, and the hook reaches an absolute path (docs/decisions/2026-09-27-the-read-and-grep-tools-are-denied-env.md)'
);

/* The browser matrix and
   the divisor tests/run-all.js's own --shard flag divides by have to agree,
   and three ways of breaking that are loud - a divisor above the matrix
   throws inside run-all.js, a deleted browser: job fails the assertion
   above, a renamed job fails it too. One way is silent: shrinking
   `shard: [1, 2, 3]` while leaving `--shard=${{ matrix.shard }}/4` drops
   shard 4's suites (including sweep1180-ru and golden4) from the matrix
   entirely, and CI stays green - the three jobs that do run all pass. This
   is the assertion that catches that: the matrix list's length has to equal
   the divisor, and the list has to be exactly 1..m. */
const browserJob = jobOf('browser');
ok(browserJob, 'browser job: missing from ci.yml');
const shardList = browserJob && /^\s*shard:\s*\[([^\]]*)\]\s*$/m.exec(browserJob[1]);
ok(shardList, 'browser.strategy.matrix.shard: missing or unparseable');
const shardRun =
  browserJob && /--shard=\$\{\{\s*matrix\.shard\s*\}\}\/(\d+)/.exec(browserJob[1]);
ok(shardRun, 'browser job: no "--shard=${{ matrix.shard }}/<m>" run line');
if (shardList && shardRun) {
  const list = shardList[1].split(',').map(function (s) {
    return Number(s.trim());
  });
  const divisor = Number(shardRun[1]);
  ok(
    list.length === divisor,
    'browser matrix/divisor mismatch: the shard list has ' +
      list.length +
      ' entries but the run line divides by ' +
      divisor +
      ' - shortening the matrix without the divisor silently drops coverage'
  );
  const want = [];
  for (let i = 1; i <= divisor; i++) want.push(i);
  ok(
    list.length === want.length &&
      list.every(function (n, i) {
        return n === want[i];
      }),
    'browser matrix: shard list is ' + JSON.stringify(list) + ', expected exactly 1..' + divisor
  );
}

/* The CI credit (.claude/hooks/ci-credit.mjs) arms the gates only when each
   job of REQUIRED_JOBS succeeded, so that list must be every gate job of
   ci.yml, one `browser (n)` per shard; migrate-prod and deploy run on main
   only, and deploy-replay runs on every run outside main, which is the run
   the credit reads. */
{
  const creditText = fs.readFileSync(
    path.join(ROOT, '.claude', 'hooks', 'ci-credit.mjs'),
    'utf8'
  );
  const listText = /REQUIRED_JOBS = Object\.freeze\(\[([^\]]*)\]\)/.exec(creditText);
  ok(listText, 'ci-credit.mjs: REQUIRED_JOBS is missing or unparseable');
  const required = listText ? [...listText[1].matchAll(/'([^']+)'/g)].map((m) => m[1]) : [];
  const jobsBody = /^jobs:\s*\r?\n([\s\S]*)$/m.exec(workflow);
  const ids = jobsBody
    ? [...jobsBody[1].matchAll(/^ {2}([A-Za-z0-9_-]+):\s*(?:#.*)?$/gm)].map((m) => m[1])
    : [];
  const shards = shardList ? shardList[1].split(',').map((s) => s.trim()) : [];
  const want = ids
    .filter((id) => id !== 'migrate-prod' && id !== 'deploy')
    .flatMap((id) => (id === 'browser' ? shards.map((n) => `browser (${n})`) : [id]));
  ok(
    JSON.stringify([...required].sort()) === JSON.stringify([...want].sort()),
    'ci-credit.mjs REQUIRED_JOBS is ' +
      JSON.stringify(required) +
      ' but ci.yml has the gate jobs ' +
      JSON.stringify(want)
  );
}

console.log("Dragon's Vault");
const dv = L.items.dv;
ok(dv.length === 145, 'items.dv is not 145, but ' + dv.length);
ok(dv.filter((x) => x.kind === 'item').length === 68, 'items.dv items are not 68');
ok(dv.filter((x) => x.kind === 'consumable').length === 9, 'items.dv consumables are not 9');
ok(
  dv.every((x, i) => x.roll === i + 1),
  'items.dv rolls are not 1..145 in order'
);
/* Equipment rolls after the loot: dve<n> is roll 77 + n. */
const dvEq = dv.filter((x) => x.eq);
ok(dvEq.length === 68, 'dv equipment records are not 68, but ' + dvEq.length);
ok(
  dvEq.every((x) => x.kind === 'equip' && x.roll === 77 + Number(x.id.slice(3))),
  'dv equipment rolls are not 77 + the id number'
);
ok(!L.eq.some((x) => x.src === 'dv'), 'dv equipment is still in the eq array');
const dvByKind = { weapon: 0, secondary: 0, armor: 0 };
dvEq.forEach((x) => dvByKind[x.eq.t]++);
ok(
  dvByKind.weapon === 53 && dvByKind.secondary === 11 && dvByKind.armor === 4,
  'dv equipment by kind: ' + JSON.stringify(dvByKind)
);
ok(!dvEq.some((x) => x.eq.line), "a Dragon's Vault record carries an upgrade line");
const dvById = Object.fromEntries(dv.map((x) => [x.id, x]));
ok(
  JSON.stringify(dvById.dve24.craft) === '["dve25"]' &&
    JSON.stringify(dvById.dve25.craft) === '["dve26"]' &&
    !dvById.dve26.craft,
  'Frostwyrd is not the craft chain dve24 -> dve25 -> dve26'
);
ok(
  !dv.some((x) => /Vestige/.test(x.ende) || /реликви/.test(x.rud)),
  "a Dragon's Vault record still carries the Vestige paragraph"
);
const dve50 = dvById.dve50;
ok(
  !!dve50 && dve50.eq.tr === 'spellcast' && dve50.eq.dmg === 'd10+4',
  "dve50 is not the summoned blade: 'spellcast', d10+4"
);
ok(
  JSON.stringify(dvById.dve19.eq.alt) ===
    JSON.stringify({ tr: 'agility', rg: 'veryclose', dmg: 'd12+5', dt: 'mag' }),
  'dve19 second stat set: ' + JSON.stringify(dvById.dve19.eq.alt)
);
ok(
  JSON.stringify(dvById.dve54.eq.alt) ===
    JSON.stringify({ tr: 'strength', rg: 'melee', dmg: 'd12+4', dt: 'phy' }),
  'dve54 second stat set: ' + JSON.stringify(dvById.dve54.eq.alt)
);
ok(
  !/Blazing Twins/.test(dvById.dve20.ende) && !/Пылающие/.test(dvById.dve20.rud),
  "Spark's own text still carries the set bonus"
);
ok(
  JSON.stringify(Object.keys(L.sets || {})) ===
    JSON.stringify(['ember-spark', 'saints-ensemble']),
  'sets are not exactly ember-spark and saints-ensemble: ' + Object.keys(L.sets || {}).join()
);
['dve19', 'dve20'].forEach((id) => {
  ok(
    fs.readFileSync(path.join(ROOT, 'i', id + '.html'), 'utf8').indexOf('Пылающие близнецы') >=
      0,
    'i/' + id + '.html does not carry the set bonus'
  );
  const csvRow = rows.find((r) => r.startsWith(id + ','));
  ok(
    !!csvRow && csvRow.indexOf('Blazing Twins (Set: Ember, Spark):') >= 0,
    'catalog.csv row ' + id + ' does not carry the set bonus'
  );
});
ok(dvById.dv55.ru === 'Резонирующий Торквес', 'dv55 is not «Резонирующий Торквес»');
const currency = ALL.filter((x) => /гривн/i.test(x.ru) || /гривн/i.test(x.rud));
ok(currency.length === 0, '«гривна» in Russian text: ' + currency.map((x) => x.id).join());
const dve30 = dvById.dve30;
ok(!!dve30 && dve30.eq.bu === 'any', "dve30 burden is not 'any'");
const crossClass = dvEq.filter((x) => x.eq.cls !== x.eq.dt);
ok(
  crossClass.length === 2 && crossClass.every((x) => ['dve38', 'dve39'].includes(x.id)),
  'expected only dve38 and dve39 to have cls !== dt, got ' +
    crossClass.map((x) => x.id).join(', ')
);
/* The drop is a strict one-to-one mapping: every one of the 145 records
   gets a real img, none ships ''. */
dv.forEach((x) =>
  ok(x.img === x.id + '.webp', x.id + ': expected img === ' + x.id + '.webp, got ' + x.img)
);
const DV_REFS = {
  'pack-predator': 'dv71',
  'elemental-breath': 'dv26',
  vampire: 'dve38',
  enrapture: 'dve59',
  'huge-green-ooze': 'dv14',
  'shambling-zombie': 'dv66',
  slow: 'dve66'
};
Object.entries(DV_REFS).forEach(([key, id]) => {
  const rec = dvById[id];
  ok(!!rec, key + ': naming record ' + id + ' not found');
  ok(!!rec && (rec.refs || []).indexOf(key) >= 0, id + ': expected to reference ' + key);
});
ok(
  !/\n/.test(dvById.dve66.ende) && !/\n/.test(dvById.dve66.rud),
  'dve66: Slow is folded into the record text; it belongs in the slow ref'
);
ok(
  (L.refs.slow || {}).url === 'https://ru.daggerheart.su/adversary/huge-green-ooze',
  'slow: expected the Huge Green Ooze page'
);

console.log("Arazo's Artifacts");
const arazo = L.items.arazo;
ok(arazo.length === 78, 'items.arazo is not 78, but ' + arazo.length);
/* An upgrade line is one roll row, its head: the 51 rungs carry no roll, and the 17 heads
   and 10 items roll 1..27 in book order (docs/specs/FEATURES.md, "Rolling"). */
const isRung = (x) => !!(x.eq && x.eq.line) && x.eq.line !== x.id;
ok(
  arazo.every((x, i) => x.id === 'aa' + (i + 1)),
  'items.arazo is not aa1..aa78 in book order'
);
ok(
  arazo.filter(isRung).length === 51 && arazo.filter(isRung).every((x) => x.roll == null),
  'items.arazo does not hold 51 rungs without a roll'
);
ok(
  arazo.filter((x) => !isRung(x)).every((x, i, pool) => pool.length === 27 && x.roll === i + 1),
  'items.arazo heads and items do not roll 1..27 in book order'
);
ok(arazo.filter((x) => x.kind === 'item').length === 10, 'items.arazo items are not 10');
const aaEq = arazo.filter((x) => x.eq);
const aaByKind = { weapon: 0, secondary: 0, armor: 0 };
aaEq.forEach((x) => aaByKind[x.eq.t]++);
ok(
  aaByKind.weapon === 56 && aaByKind.secondary === 4 && aaByKind.armor === 8,
  'arazo equipment by kind: ' + JSON.stringify(aaByKind)
);
/* Every piece is a four-tier line since the rebalance:
   docs/decisions/2026-10-08-arazos-artifacts-rebalanced-to-core-bands.md */
ok(
  aaEq.every((x) => x.eq.line && x.tier === undefined),
  'an arazo piece is unlined or carries a record tier'
);
const aaLines = {};
aaEq.forEach((x) => (aaLines[x.eq.line] = aaLines[x.eq.line] || []).push(x));
ok(Object.keys(aaLines).length === 17, 'arazo lines are not 17');
/* A line's rungs come directly after its head, which names the line and its art. */
Object.entries(aaLines).forEach(([head, rungs]) =>
  ok(
    rungs.map((x) => x.id + ':' + x.eq.tier).join() ===
      [1, 2, 3, 4].map((t) => 'aa' + (+head.slice(2) + t - 1) + ':' + t).join() &&
      rungs.every((x) => x.img === head + '.webp'),
    'arazo line ' + head + ' is not four rungs after its head with the head art'
  )
);
const aaById = Object.fromEntries(arazo.map((x) => [x.id, x]));
const aaLine = (head, f) => aaLines[head].map((x) => f(x.eq, x));
const AA_DMG = {
  aa1: ['d10', 'd10+2', 'd10+4', 'd10+6'],
  aa5: ['d12+2', 'd12+4', 'd12+6', 'd12+8'],
  aa11: ['d6+2', 'd6+6', 'd6+10', 'd6+14'],
  aa15: ['d8', 'd8+2', 'd8+4', 'd8+6'],
  aa19: ['d10+1', 'd10+1', 'd10+2', 'd10+2'],
  aa24: ['d12+1', 'd12+3', 'd12+5', 'd12+7'],
  aa29: ['d10+1', 'd10+2', 'd10+3', 'd10+4'],
  aa37: ['d10', 'd10', 'd10+1', 'd10+2'],
  aa43: ['d8', 'd8', 'd8', 'd8'],
  aa47: ['d10', 'd10+1', 'd10+2', 'd10+3'],
  aa52: ['d10+2', 'd10+5', 'd10+8', 'd10+11'],
  aa58: ['d10+2', 'd10+4', 'd10+6', 'd10+8'],
  aa62: ['d12+1', 'd12+3', 'd12+5', 'd12+7'],
  aa66: ['d12+2', 'd12+4', 'd12+6', 'd12+8'],
  aa74: ['d10', 'd10+2', 'd10+4', 'd10+6']
};
Object.entries(AA_DMG).forEach(([head, want]) =>
  ok(
    aaLine(head, (e) => e.dmg).join() === want.join(),
    aaById[head].en + ' damage is not ' + want.join(' / ')
  )
);
ok(
  JSON.stringify(aaLine('aa33', (e) => [e.as, e.th])) ===
    JSON.stringify([
      [2, [8, 17]],
      [4, [13, 28]],
      [6, [15, 35]],
      [8, [17, 44]]
    ]),
  'Plate of the Prince is not 8/17, 13/28, 15/35, 17/44 with score 2t'
);
ok(
  JSON.stringify(aaLine('aa70', (e) => [e.as, e.th])) ===
    JSON.stringify([
      [3, [7, 15]],
      [4, [10, 22]],
      [5, [12, 29]],
      [6, [14, 38]]
    ]),
  'Wyrmscale Hauberk is not 7/15, 10/22, 12/29, 14/38 with score t+2'
);
const aaNumbers = (head, field, re) =>
  aaLine(head, (e, x) => (re.exec(markupText(x[field])) || []).slice(1).join('/')).join();
ok(
  aaNumbers('aa43', 'ende', /Protective: \+(\d) to Armor Score/) === '2,2,3,4' &&
    aaNumbers('aa43', 'rud', /Защитное: \+(\d) к Показателю Брони/) === '2,2,3,4',
  'Shield of Arcturus Protective is not +2 / +2 / +3 / +4 in both languages'
);
ok(
  aaNumbers('aa29', 'ende', /add \+(\d) to the attack roll and \+(\d) to the damage roll/) ===
    '1/1,1/2,2/3,2/4' &&
    aaNumbers('aa29', 'rud', /добавить \+(\d) к Броску Атаки и \+(\d) к Броску Урона/) ===
      '1/1,1/2,2/3,2/4',
  'Flight of the Phoenix is not attack +1/+1/+2/+2, damage +1/+2/+3/+4 in both languages'
);
ok(
  aaLines.aa15.every(
    (x) =>
      x.ende.indexOf('when they make an attack roll') >= 0 &&
      x.rud.indexOf('когда совершает Бросок Атаки') >= 0
  ),
  'Drakebow On Fire does not trigger on an attack roll on every rung'
);
ok(
  arazo.every((x) => !/GM Note|Заметка для Мастера/.test(x.ende + '\n' + x.rud)),
  "an Arazo's Artifacts record carries a GM note; they are removed on purpose (I18N.md, Rules)"
);
ok(
  aaById.aa23.en === 'The Looking Glass' &&
    aaById.aa23.ru === 'Волшебное Зеркало' &&
    !/Зерцал/.test(aaById.aa23.rud),
  'aa23 The Looking Glass is not «Волшебное Зеркало» throughout (I18N.md, Rules)'
);

console.log('Many Worlds Tavern');
const mwt = L.items.mwt;
ok(mwt.length === 109, 'items.mwt is not 109, but ' + mwt.length);
ok(
  mwt.every((x, i) => x.id === 'mw' + (i + 1) && x.img === x.id + '.webp'),
  'items.mwt is not mw1..mw109, each with its own picture'
);
const mwByKind = {};
mwt.forEach((x) => {
  const k = x.eq ? x.eq.t : x.kind;
  mwByKind[k] = (mwByKind[k] || 0) + 1;
});
ok(
  JSON.stringify(mwByKind) ===
    JSON.stringify({ secondary: 8, weapon: 21, armor: 6, item: 62, consumable: 12 }),
  'mwt records by kind: ' + JSON.stringify(mwByKind)
);
ok(
  mwt.every((x) => !x.eq || !x.eq.line),
  'a Many Worlds Tavern piece joins an upgrade line; every card is a one-off as printed'
);
const mw47 = parsed.find((r) => r[idx.id] === 'mw47');
ok(!!mw47 && mw47[idx.trait] === 'Any', 'catalog.csv mw47 trait is not Any');
ok(
  head.slice(-4).join() === 'realm,volume,family,voa_section' &&
    !!mw47 &&
    mw47[idx.realm] === "Warrin' Warrens",
  "catalog.csv: realm, volume, family and voa_section are not the last columns, or mw47 is not in Warrin' Warrens"
);
const oath = parsed.find((r) => r[idx.id] === 'voa4_a3');
ok(
  !!oath && oath[idx.tier] === '' && oath[idx.voa_section] === 'artifact',
  'catalog.csv: voa4_a3 holds a tier, or its voa_section is not artifact'
);

console.log('Pistolheart, The Last Round Table and Escape the Veiled Halls');
const ph = L.items.ph;
ok(ph.length === 93, 'items.ph is not 93, but ' + ph.length);
ok(
  ph.every((x, i) => x.id === 'ph' + (i + 1)),
  'items.ph is not ph1..ph93 in book order'
);
ok(
  ph.filter(isRung).length === 48 && ph.filter(isRung).every((x) => x.roll == null),
  'items.ph does not hold 48 rungs without a roll'
);
ok(
  ph.filter((x) => !isRung(x)).every((x, i, pool) => pool.length === 45 && x.roll === i + 1),
  'items.ph heads and items do not roll 1..45 in book order'
);
const phByKind = {};
ph.forEach(
  (x) => (phByKind[x.eq ? x.eq.t : x.kind] = (phByKind[x.eq ? x.eq.t : x.kind] || 0) + 1)
);
ok(
  JSON.stringify(phByKind) ===
    JSON.stringify({ weapon: 52, secondary: 12, item: 18, consumable: 7, armor: 4 }),
  'ph records by kind: ' + JSON.stringify(phByKind)
);
const phLines = {};
ph.filter((x) => x.eq && x.eq.line).forEach(
  (x) => (phLines[x.eq.line] = (phLines[x.eq.line] || []).concat(x))
);
ok(Object.keys(phLines).length === 16, 'ph lines are not 16');
Object.entries(phLines).forEach(([head, rungs]) =>
  ok(
    rungs.map((x) => x.eq.tier).join() === '1,2,3,4' &&
      rungs.every((x) => x.img === head + '.webp') &&
      rungs[0].id === head,
    'ph line ' + head + ' is not four rungs from its head with the head art'
  )
);
ok(
  JSON.stringify([1, 2, 3].map((v) => ph.filter((x) => x.vol === v).length)) === '[36,35,22]',
  'ph records by volume are not 36/35/22'
);
const lr = L.items.lr;
ok(lr.length === 26, 'items.lr is not 26, but ' + lr.length);
ok(
  lr.every((x, i) => x.id === 'lr' + (i + 1) && x.roll === i + 1),
  'items.lr is not lr1..lr26 with rolls 1..26 in book order'
);
ok(
  lr.filter((x) => x.eq).every((x) => x.eq.tier === 2 && !x.eq.line) &&
    lr.filter((x) => x.eq).length === 3,
  'lr does not hold three unlined Tier 2 weapons'
);
// The lr records ship rule text only (docs/decisions, 2026-11-07, "The Last Round Table
// records keep rule text and lose lore"); 450 / 520 sit just above the longest kept text.
// lr20 is exempt: its four roll outcomes are rule text, kept in the record rather than a card.
ok(
  lr.every(
    (x) =>
      x.ende.length > 0 &&
      x.rud.length > 0 &&
      (x.id === 'lr20' || (x.ende.length <= 450 && x.rud.length <= 520))
  ),
  'an lr record is empty or longer than 450 (EN) / 520 (RU) characters: lore came back'
);
ok(
  lr[0].ende === 'Sitting in Anklebiter as part of a Short Rest clears 1 Stress.' &&
    lr[0].rud ===
      'Если вы сидите в Лодыжкогрызе во время короткого отдыха, вы очищаете 1 Стресс.',
  'lr1 is not the one rule sentence'
);
ok(
  lr[22].ende ===
    '***Rub a Dub - Rest Move:*** When used as part of a rest, you clear 1d4 Stress. Each bar of soap lasts 1 bath.' &&
    lr[22].rud ===
      '***Тру-Тру-Тру - Ход Отдыха:*** Если вы используете его во время отдыха, вы очищаете 1d4 Стресса. Одного куска мыла хватает на 1 купание.',
  'lr23 is not the rest move with 1d4 Stress and 1 bath'
);
const vh = L.items.vh;
ok(vh.length === 15, 'items.vh is not 15, but ' + vh.length);
ok(
  vh.every((x, i) => x.id === 'vh' + (i + 1) && x.roll === i + 1 && !x.eq && !('room' in x)),
  'items.vh is not one flat list vh1..vh15 with rolls 1..15, or holds equipment or a room'
);
ok(
  JSON.stringify(vh.filter((x) => x.craft).map((x) => [x.id, x.craft])) ===
    JSON.stringify([
      ['vh2', ['vh6']],
      ['vh8', ['vh15']]
    ]),
  'vh potions do not upgrade vh2 to vh6 and vh8 to vh15'
);
[
  'ph-mounted',
  'ph-saddles',
  'ph-infusions',
  'ph-most-wanted',
  'lr-recipes',
  'lr-deed',
  'lr-impaired'
].forEach((k) =>
  ok(
    !!L.refs[k] &&
      /^https:\/\/(www\.drivethrurpg\.com|heartofdaggers\.com)\//.test(L.refs[k].url),
    'rule card ' + k + ' does not link to its product page'
  )
);
/* Fitzgibbon's Antiques & Oddities: one flat pool of 36, A-Z in Volume 1 then A-Z in Volume 2
   with no volume field (as Vault of Ages), four weapons with their printed stats, four
   Transformation cards (docs/decisions, 2026-11-18). */
const fa = L.items.fa;
ok(fa.length === 36, 'items.fa is not 36, but ' + fa.length);
ok(
  fa.every((x, i) => x.id === 'fa' + (i + 1) && x.roll === i + 1 && !('vol' in x)),
  'items.fa is not one flat list fa1..fa36 with rolls 1..36, or carries a volume'
);
ok(
  fa.every((x) => !('rarity' in x) && !('rarity_printed' in x)),
  'items.fa carries `rarity` or `rarity_printed`; the printed rarity is `print_rarity`'
);
ok(
  JSON.stringify(
    fa
      .filter((x) => x.eq)
      .map((x) => [x.id, x.eq.tier, x.eq.tr, x.eq.rg, x.eq.dmg, x.eq.dt, x.eq.bu])
  ) ===
    JSON.stringify([
      ['fa21', 2, 'finesse', 'melee', 'd8+4', 'phy', 1],
      ['fa24', 3, 'knowledge', 'far', 'd8+6', 'mag', 1],
      ['fa33', 2, 'presence', 'melee', 'd8+3', 'phy', 1],
      ['fa35', 2, 'knowledge', 'far', 'd6+3', 'mag', 2]
    ]),
  'items.fa weapons are not the four printed in Volume 2'
);
ok(
  JSON.stringify(fa.filter((x) => x.refs).map((x) => [x.id, x.refs])) ===
    JSON.stringify([
      ['fa26', ['werewolf']],
      ['fa27', ['reanimated']],
      ['fa29', ['ghost']],
      ['fa34', ['vampire']]
    ]),
  'items.fa does not link Lycaon, Mummification, Stygian and Vampire to their Transformation cards'
);
['vampire', 'werewolf', 'reanimated', 'ghost'].forEach((k) =>
  ok(
    !!L.refs[k] &&
      L.refs[k].ensub === 'Transformation' &&
      L.refs[k].url === 'https://ru.daggerheart.su/transformation/' + k,
    'Transformation card ' + k + ' is missing or does not link to its daggerheart.su page'
  )
);
ok(
  L.refs.vampire.rud.includes('Ран, которые отметила цель') &&
    L.refs.vampire.rud.includes('Вы можете держать до 6 жетонов одновременно') &&
    L.refs.vampire.ende.includes('You can hold up to 6 tokens at a time'),
  'the Vampire card does not follow the daggerheart.su wording'
);
const phRow = parsed.find((r) => r[idx.id] === 'ph40');
const vhRow = parsed.find((r) => r[idx.id] === 'vh9');
ok(
  !!phRow &&
    phRow[idx.volume] === '2' &&
    !!vhRow &&
    vhRow[idx.volume] === '' &&
    !('room' in idx),
  'catalog.csv: ph40 is not in volume 2, vh9 has a volume, or a room column is left'
);

console.log('Formidable Flasks');
/* Seven parts of six, the printed d6 inside each; the one-page table's six types each list
   their six effects; the 36 Volume 2 flasks carry the two brewing rule cards, whose tables
   are lists (docs/decisions, 2026-12-02). */
const ff = L.items.ff;
ok(ff.length === 42, 'items.ff is not 42, but ' + ff.length);
ok(
  ff.every(
    (x, i) => x.id === 'ff' + (i + 1) && x.roll === (i % 6) + 1 && x.kind === 'consumable'
  ),
  'items.ff is not ff1..ff42, six consumables per part with rolls 1..6'
);
ok(
  ff.every((x) => !('vol_printed' in x) && !('vol' in x)),
  'items.ff ships a working volume field'
);
ok(
  ff
    .slice(0, 6)
    .every(
      (x) =>
        x.family === 'types' &&
        !x.refs &&
        /^When you get this flask, roll a d6 to learn its effect:\n- 1: [^\n]+(\n- [2-6]: [^\n]+){5}$/.test(
          x.ende
        ) &&
        /^Когда вы получаете эту флягу, бросьте d6, чтобы узнать её эффект:\n- 1: [^\n]+(\n- [2-6]: [^\n]+){5}$/.test(
          x.rud
        )
    ),
  'a basic flask is not a roll line and a die list of six effects in both languages, or carries a rule card'
);
ok(
  ff.slice(6).every((x) => JSON.stringify(x.refs) === '["ff-brewing","ff-fearbrewed"]'),
  'a Volume 2 flask does not carry the ff-brewing and ff-fearbrewed rule cards'
);
['ff-brewing', 'ff-fearbrewed'].forEach((k) =>
  ok(
    !!L.refs[k] &&
      L.refs[k].url ===
        'https://heartofdaggers.com/products/formidable-flasks-and-how-to-brew-them/' &&
      !/^\|/m.test(L.refs[k].ende + '\n' + L.refs[k].rud),
    'rule card ' + k + ' does not link to the Volume 2 product page, or holds a table'
  )
);
const ffRow = parsed.find((r) => r[idx.id] === 'ff40');
ok(
  !!ffRow && ffRow[idx.family] === "Gambler's Brews",
  "catalog.csv: ff40 is not in Gambler's Brews"
);

console.log('Mighty Treasures');
/* One flat pool of 28 in book order over two volumes, the id number the roll, no `vol`;
   the 15 weapons and armor keep their printed tier and stats; the 13 items carry the
   printed tier; no rarity (docs/decisions, 2026-12-09, 2026-12-10 and 2026-12-23). */
const mt = L.items.mt;
ok(mt.length === 28, 'items.mt is not 28, but ' + mt.length);
ok(
  mt.every((x, i) => x.id === 'mt' + (i + 1) && x.roll === i + 1 && !('vol' in x)),
  'items.mt is not mt1..mt28 with rolls 1..28, or carries a volume'
);
ok(
  mt.filter((x) => x.kind === 'item' && !x.eq).length === 13 &&
    mt.filter((x) => x.kind === 'equip' && x.eq).length === 15,
  'items.mt is not 13 items and 15 pieces of equipment'
);
ok(
  mt.every((x) =>
    ['tier_printed', 'rarity', 'print_rarity', 'refs', 'note', 'links'].every((k) => !(k in x))
  ),
  'items.mt ships a working field, a rarity or a rule card'
);
ok(
  JSON.stringify(Object.fromEntries(mt.filter((x) => !x.eq).map((x) => [x.id, x.tier]))) ===
    JSON.stringify({
      mt10: 2,
      mt11: 2,
      mt12: 3,
      mt13: 4,
      mt14: 3,
      mt15: 2,
      mt22: 4,
      mt23: 3,
      mt24: 2,
      mt25: 3,
      mt26: 3,
      mt27: 2,
      mt28: 2
    }) && mt.filter((x) => x.eq).every((x) => !('tier' in x)),
  'items.mt: the printed tiers of the 13 items differ, or equipment carries a top-level tier'
);
ok(
  JSON.stringify(
    mt
      .filter((x) => x.eq)
      .map((x) => [
        x.id,
        x.eq.t,
        x.eq.tier,
        x.eq.tr || null,
        x.eq.rg || null,
        x.eq.dmg || null,
        x.eq.dt || null,
        x.eq.bu || null,
        x.eq.as || null,
        x.eq.th || null
      ])
  ) ===
    JSON.stringify([
      ['mt1', 'weapon', 4, 'strength', 'melee', 'd10+11', 'mag', 2, null, null],
      ['mt2', 'weapon', 2, 'finesse', 'veryclose', 'd10+5', 'phy', 2, null, null],
      ['mt3', 'weapon', 3, 'knowledge', 'far', 'd6+6', 'mag', 2, null, null],
      ['mt4', 'weapon', 2, 'agility', 'far', 'd6+6', 'phy', 2, null, null],
      ['mt5', 'weapon', 2, 'instinct', 'close', 'd8+4', 'mag', 1, null, null],
      ['mt6', 'weapon', 2, 'finesse', 'far', 'd6+4', 'phy', 1, null, null],
      ['mt7', 'armor', 3, null, null, null, null, null, 5, [11, 27]],
      ['mt8', 'armor', 2, null, null, null, null, null, 4, [7, 16]],
      ['mt9', 'armor', 2, null, null, null, null, null, 4, [9, 20]],
      ['mt16', 'weapon', 2, 'strength', 'veryfar', 'd6+6', 'phy', 2, null, null],
      ['mt17', 'weapon', 3, 'finesse', 'far', 'd6+7', 'phy', 1, null, null],
      ['mt18', 'weapon', 3, 'agility', 'melee', 'd8+10', 'phy', 2, null, null],
      ['mt19', 'weapon', 3, 'finesse', 'melee', 'd8+7', 'phy', 1, null, null],
      ['mt20', 'weapon', 4, 'presence', 'far', 'd6+9', 'mag', 2, null, null],
      ['mt21', 'armor', 2, null, null, null, null, null, 8, [11, 22]]
    ]),
  'items.mt equipment is not the 15 pieces with their printed stats'
);
ok(
  JSON.stringify(mt[19].eq.alt) === '{"tr":"presence","rg":"melee","dmg":"d8+6","dt":"mag"}' &&
    mt.filter((x) => x.eq && x.eq.alt).length === 1,
  'mt20 alone does not carry its Versatile stats as eq.alt'
);
const mtRow = parsed.find((r) => r[idx.id] === 'mt20');
ok(!!mtRow && mtRow[idx.volume] === '', 'catalog.csv: mt20 has a volume');

console.log("Grandam's Bags");
/* One flat pool of 24, the id number the printed d24 roll; the two weapons keep their
   printed tier and stats (gb21 physical, as its card says); no other tier, no rarity, no
   rule card (docs/decisions, 2026-12-21). */
const gb = L.items.gb;
ok(gb.length === 24, 'items.gb is not 24, but ' + gb.length);
ok(
  gb.every((x, i) => x.id === 'gb' + (i + 1) && x.roll === i + 1),
  'items.gb is not gb1..gb24 with rolls 1..24'
);
ok(
  gb.filter((x) => x.kind === 'item' && !x.eq).length === 18 &&
    gb.filter((x) => x.kind === 'consumable' && !x.eq).length === 4 &&
    gb.filter((x) => x.kind === 'equip' && x.eq).length === 2,
  'items.gb is not 18 items, 4 consumables and 2 weapons'
);
ok(
  gb.every((x) =>
    ['tier_printed', 'tier', 'vol', 'rarity', 'print_rarity', 'refs', 'note', 'links'].every(
      (k) => !(k in x)
    )
  ),
  'items.gb ships a working field, a rarity, an item tier, a volume or a rule card'
);
ok(
  JSON.stringify(
    gb
      .filter((x) => x.eq)
      .map((x) => [x.id, x.eq.t, x.eq.tier, x.eq.tr, x.eq.rg, x.eq.dmg, x.eq.dt, x.eq.bu])
  ) ===
    JSON.stringify([
      ['gb1', 'weapon', 1, 'finesse', 'far', 'd6+3', 'mag', 2],
      ['gb21', 'weapon', 2, 'knowledge', 'far', 'd6+3', 'phy', 2]
    ]),
  'items.gb weapons do not carry their printed stats'
);

console.log('Bog Witch');
/* One flat list of 25: 1-20 the printed numbers of the potion table, 21-25 more finds
   from the book; the two weapons keep their printed stats, the Pestle a second set too; no
   other tier, no rarity; only the Hairy Potion and the two ooze potions name a rule card (docs/decisions,
   2026-12-29). */
const bw = L.items.bw;
ok(bw.length === 25, 'items.bw is not 25, but ' + bw.length);
ok(
  bw.every((x, i) => x.id === 'bw' + (i + 1) && x.roll === i + 1),
  'items.bw is not bw1..bw25 with rolls 1..25'
);
ok(
  bw.filter((x) => x.kind === 'consumable' && !x.eq).length === 23 &&
    bw.filter((x) => x.kind === 'equip' && x.eq).length === 2,
  'items.bw is not 23 consumables and 2 weapons'
);
ok(
  bw.every((x) =>
    ['tier_printed', 'tier', 'vol', 'rarity', 'print_rarity', 'note', 'links'].every(
      (k) => !(k in x)
    )
  ),
  'items.bw ships a working field, a rarity, an item tier or a volume'
);
ok(
  JSON.stringify(bw.filter((x) => x.refs).map((x) => [x.id, x.refs])) ===
    JSON.stringify([
      ['bw6', ['werewolf']],
      ['bw18', ['tiny-red-ooze']],
      ['bw19', ['tiny-green-ooze']]
    ]),
  'items.bw: only bw6 (werewolf), bw18 and bw19 (ooze stat blocks) carry a rule card'
);
['tiny-red-ooze', 'tiny-green-ooze'].forEach((k) =>
  ok(
    !!L.refs[k] && L.refs[k].url === 'https://ru.daggerheart.su/adversary/' + k,
    k + ': expected its adversary page'
  )
);
ok(
  JSON.stringify(
    bw
      .filter((x) => x.eq)
      .map((x) => [x.id, x.eq.t, x.eq.tier, x.eq.tr, x.eq.rg, x.eq.dmg, x.eq.dt, x.eq.bu])
  ) ===
    JSON.stringify([
      ['bw21', 'weapon', 2, 'agility', 'melee', 'd8+3', 'phy', 1],
      ['bw22', 'weapon', 2, 'strength', 'melee', 'd10+3', 'phy', 2]
    ]),
  'items.bw weapons do not carry their printed stats'
);
ok(
  JSON.stringify(bw[21].eq.alt) === '{"tr":"presence","rg":"close","dmg":"d8+3","dt":"mag"}' &&
    bw.filter((x) => x.eq && x.eq.alt).length === 1,
  'bw22 alone does not carry its Enchanted stats as eq.alt'
);
/* Only the print card and the read API draw `eq.alt`, so the text names the second set too. */
ok(
  /Enchanted:.*Presence, Close, d8\+3 mag/.test(bw[21].ende) &&
    /Зачарованное:.*Влияние, Средне, d8\+3 маг/.test(bw[21].rud),
  "bw22's text does not name its second stat set"
);

console.log('Vault of Ages Volume 4');
const voa4ById = Object.fromEntries(
  VOA.filter((x) => x.id.startsWith('voa4_')).map((x) => [x.id, x])
);
ok(Object.keys(voa4ById).length === 36, 'Volume 4 does not have 36 records');
Object.values(voa4ById).forEach((x) =>
  ok(x.img === x.id + '.webp', x.id + ': expected img === ' + x.id + '.webp, got ' + x.img)
);
const artifactEq = EVERY_EQ.filter((x) => x.voa_section).map((x) => x.id);
ok(
  artifactEq.join() === 'voa4_a3',
  'expected voa4_a3 alone of the equipment to carry voa_section, got ' + artifactEq.join()
);
const VOA4_REFS = { 'rotted-zombie': 'voa4_t1b' };
Object.entries(VOA4_REFS).forEach(([key, id]) => {
  ok(!!L.refs[key], key + ': ref not found');
  ok((voa4ById[id].refs || []).indexOf(key) >= 0, id + ': expected to reference ' + key);
});
/* Volume 4 follows v1.2 (docs/provenance/voa4-errata.md). */
ok(
  voa4ById.voa4_t2a.eq.dmg === 'd8+4' &&
    voa4ById.voa4_t3e.eq.dmg === 'd10+7' &&
    voa4ById.voa4_t4g.eq.dt === 'mag' &&
    voa4ById.voa4_t4g.eq.cls === 'mag',
  'Volume 4 damage values do not follow v1.2'
);
ok(
  L.sets['saints-ensemble'].ende.indexOf('+2 Evasion') >= 0 &&
    L.sets['saints-ensemble'].rud.indexOf('+2 к Уклонению') >= 0,
  "Saint's Ensemble does not give +2 Evasion in both languages"
);
ok(
  voa4ById.voa4_a2.ende.indexOf('place this card in your vault') < 0,
  'voa4_a2 still sends the card to the vault'
);
/* The book prints the set bonus as a line on each member; it lives on the set. */
['voa4_t3d', 'voa4_t3e', 'voa4_t3f'].forEach((id) => {
  const x = voa4ById[id];
  ok(x.set === 'saints-ensemble', id + ': not in saints-ensemble');
  ok(
    // «Облачение Святого» is the source draft's name for the set; a re-sync can bring it back.
    !/Saint's Ensemble/.test(x.ende) && !/Убранство Святого|Облачение Святого/.test(x.rud),
    id + ': own text still carries the set bonus'
  );
  ok(
    fs.readFileSync(path.join(ROOT, 'i', id + '.html'), 'utf8').indexOf('Убранство Святого') >=
      0,
    'i/' + id + '.html does not carry the set bonus'
  );
  const csvRow = rows.find((r) => r.startsWith(id + ','));
  ok(
    !!csvRow &&
      csvRow.indexOf(
        "Saint's Ensemble (Set: Saintly Guard, Saintly Blade, Saintly Vestments):"
      ) >= 0,
    'catalog.csv row ' + id + ' does not carry the set bonus'
  );
});

console.log('American spelling');
/* English text uses American spelling (docs/specs/I18N.md, "Rules"; the kept forms are
   docs/decisions/2026-10-29-english-text-uses-american-spelling.md). The English UI
   strings and llms.txt keep none of the British forms. */
const BRITISH =
  /colour|armour|licence|behaviour|catalogue|artefact|favour|honour|centre|\bgrey|recognis|organis|summaris|normalis|initialis|serialis|customis|prioritis|minimis|optimis(?!t)|sanitis|tokenis|capitalis|italicis|millimetre|defence|analys(e|ed|ing)\b|judgement|travell|modell|labell|flavour|neighbour|centring|maths\b|parallelis(e|ed|es|ing)\b|rasteris/i;
ok(
  BRITISH.test('a colour card') &&
    BRITISH.test('Labelled') &&
    BRITISH.test('horror-flavoured') &&
    !BRITISH.test('an optimistic write') &&
    !BRITISH.test('fileParallelism'),
  'the British spelling pattern does not read its own examples'
);
{
  const dictSrc = fs.readFileSync(path.join(ROOT, 'app', 'src', 'lib', 'dict.ts'), 'utf8');
  const enStart = dictSrc.indexOf('const en: Dict = {');
  const enBlock = dictSrc.slice(enStart, dictSrc.indexOf('\n};', enStart));
  ok(
    enStart > 0 && enBlock.length > 1000,
    'the English dictionary block of dict.ts is not found'
  );
  const values = [...enBlock.matchAll(/^\s+\w+:\s*(['"`])((?:\.|(?!\1).)*)\1/gm)].map(
    (m) => m[2]
  );
  ok(values.length > 300, 'only ' + values.length + ' English strings read from dict.ts');
  const british = values.filter((v) => BRITISH.test(v));
  ok(british.length === 0, 'English UI strings keep British spelling: ' + british.join(' | '));
  const llms = fs
    .readFileSync(path.join(ROOT, 'llms.txt'), 'utf8')
    .split('\n')
    .filter((l) => BRITISH.test(l));
  ok(llms.length === 0, 'llms.txt keeps British spelling: ' + llms.join(' | '));
}

/* Every `.svelte` and `.css` file under app/src, as [path relative to app/src, text]. */
const APP_STYLES = (() => {
  const out = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(svelte|css)$/.test(e.name)) out.push(p);
    }
  };
  const src = path.join(ROOT, 'app', 'src');
  walk(src);
  return out.map((p) => [
    path.relative(src, p).split(path.sep).join('/'),
    fs.readFileSync(p, 'utf8')
  ]);
})();

console.log('Dashed means drop');
/* A dashed border marks a drop place, and the app has none; the print card's cut line is
   the one exception (DESIGN.md, "The Drop Rule"). */
const DASHED = /(border|outline)[\w-]*\s*:[^;{}]*\bdashed\b/g;
ok(
  'border: 1px dashed red;'.match(DASHED)?.length === 1 &&
    'border-style: dashed;'.match(DASHED)?.length === 1 &&
    !DASHED.test('/* dashed */ color: red;'),
  'the dashed-border pattern does not read its own examples'
);
DASHED.lastIndex = 0;
{
  const found = APP_STYLES.filter(
    ([rel, text]) => rel !== 'components/PrintCard.svelte' && text.match(DASHED)
  ).map(([rel]) => rel);
  ok(APP_STYLES.length > 50, 'only ' + APP_STYLES.length + ' style files read under app/src');
  ok(found.length === 0, 'a dashed border outside a drop place: ' + found.join(', '));
}

console.log('One focus ring');
/* A field keeps the global ring of `tokens.css`, which forced colors draw. The two boxed
   inputs drop it because their box draws it (DESIGN.md, "Inputs"). */
const NO_RING = /outline\s*:\s*(none|0)\b/g;
ok(
  'outline: none;'.match(NO_RING)?.length === 1 &&
    'outline:0;'.match(NO_RING)?.length === 1 &&
    !'outline-offset: 0; outline: var(--focus-ring);'.match(NO_RING),
  'the outline-removal pattern does not read its own examples'
);
{
  const boxed = ['components/NumberField.svelte', 'components/PickQty.svelte'];
  const found = APP_STYLES.filter(
    ([rel, text]) => !boxed.includes(rel) && text.match(NO_RING)
  ).map(([rel]) => rel);
  ok(found.length === 0, 'a field removes its focus ring: ' + found.join(', '));
}

console.log('Blur reaches the build');
/* Beside a hand-written prefix the CSS minifier keeps only the prefix, and Chrome then
   draws no blur. It adds the prefix itself. */
{
  const found = APP_STYLES.filter(([, text]) => /-webkit-backdrop-filter\s*:/.test(text)).map(
    ([rel]) => rel
  );
  ok(found.length === 0, 'a hand-written -webkit-backdrop-filter: ' + found.join(', '));
}

console.log('One measure');
/* Text takes the measure of its class from `tokens.css`, never a `ch` literal; a menu
   item's second line is the one exception (DESIGN.md, "The Measure Rule"). */
const CH_CAP = /max-width\s*:\s*[\d.]+ch\b/g;
ok(
  'max-width: 70ch;'.match(CH_CAP)?.length === 1 &&
    !'max-width: var(--measure-text);'.match(CH_CAP),
  'the ch-measure pattern does not read its own examples'
);
{
  const found = APP_STYLES.filter(
    ([rel, text]) =>
      rel !== 'styles/tokens.css' && rel !== 'components/PickRow.svelte' && text.match(CH_CAP)
  ).map(([rel]) => rel);
  ok(found.length === 0, 'a ch measure outside tokens.css: ' + found.join(', '));
}

console.log('Russian record text');
/* Distances are rounded metric in Russian text (docs/specs/I18N.md, "Rules"). */
const IMPERIAL =
  /(^|[^а-яё])(фут(а|у|ом|е|ов|ам|ами|ах)?|мил(ь|и|ю|е|я|ей|ям|ями|ях)|фунт(а|у|ом|е|ов|ам|ами|ах)?|ярд(а|у|ом|е|ов|ам|ами|ах)?|дюйм(а|у|ом|е|ов|ам|ами|ах)?)(?![а-яё])/i;
ok(
  IMPERIAL.test('в футах') &&
    IMPERIAL.test('в милях') &&
    IMPERIAL.test('футом') &&
    IMPERIAL.test('милям') &&
    !IMPERIAL.test('футляр'),
  'IMPERIAL misses an oblique form or matches «футляр»'
);
/* A set bonus is record text too: it prints on every member's card. */
const SETS = Object.entries(L.sets || {}).map(([key, s]) => ({ id: 'sets.' + key, ...s }));
const imperial = [...ALL, ...SETS].filter((x) => IMPERIAL.test(x.ru) || IMPERIAL.test(x.rud));
ok(imperial.length === 0, 'imperial unit in Russian text: ' + imperial.map((x) => x.id).join());
/* Mid-sentence these seven terms are lowercase, as daggerheart.su writes
   them (docs/specs/I18N.md, "Rules"). */
const CAPITAL_TERM =
  /(?<=[а-яё0-9,;)»] )(Состояни[а-яё]*|Преимуществ[а-яё]*|Помех[а-яё]*|Активаци[а-яё]*|Свойств[а-яё]*|Карт(?:а|ы|у|ой|е|ам|ами|ах)?(?![а-яё])|Домен[а-яё]*)/;
const CAPITAL_ALLOWED = {
  q124: 'site-verbatim equipment text',
  q328: 'site-verbatim equipment text',
  hi60: 'a named feature, «Свойство Надежды»'
};
Object.keys(CAPITAL_ALLOWED).forEach((id) => {
  const rec = ALL.find((x) => x.id === id);
  ok(
    !!rec && CAPITAL_TERM.test(rec.rud),
    'CAPITAL_ALLOWED.' + id + ' no longer matches; drop it'
  );
});
const capitalTerms = [...ALL, ...SETS].filter(
  (x) => !CAPITAL_ALLOWED[x.id] && CAPITAL_TERM.test(x.rud)
);
ok(
  capitalTerms.length === 0,
  'capitalized mid-sentence term in rud: ' + capitalTerms.map((x) => x.id).join()
);
/* A named roll capitalizes both words, and a plural roll counts spells in
   the plural: «Броски Силы», «Броску Урона», «Броскам Заклинаний»
   (docs/specs/I18N.md, "Rules"). */
const ROLL_NAME =
  'атаки|действия|урона|реакции|заклинани[яй]|инстинкта|силы|знани[яй]|характеристик|проворности|искусности|влияния';
const LOWER_ROLL = new RegExp(
  '(?<![А-ЯЁа-яё])(?:бросо?к[а-яё]* [А-ЯЁ]|[Бб]росо?к[а-яё]* (?:' + ROLL_NAME + ')(?![а-яё]))'
);
const PLURAL_ROLL_SPELL = /[Бб]роск(?:и|ам|ами|ах|ов) Заклинания/;
ok(
  LOWER_ROLL.test('на броски Силы') &&
    LOWER_ROLL.test('перед броском Влияния') &&
    LOWER_ROLL.test('на броски атаки') &&
    LOWER_ROLL.test('к Броску урона') &&
    !LOWER_ROLL.test('на Броски Силы') &&
    !LOWER_ROLL.test('к Броску Урона') &&
    !LOWER_ROLL.test('броски для') &&
    !LOWER_ROLL.test('Бросок со Сложностью') &&
    !LOWER_ROLL.test('Броски атакующих'),
  'LOWER_ROLL misses a lowercase roll word or matches a capitalized roll'
);
ok(
  PLURAL_ROLL_SPELL.test('к Броскам Заклинания') &&
    !PLURAL_ROLL_SPELL.test('Бросок Заклинания') &&
    !PLURAL_ROLL_SPELL.test('к Броскам Заклинаний'),
  'PLURAL_ROLL_SPELL misses a plural roll or matches a singular one'
);
const badRolls = [...ALL, ...SETS].filter((x) =>
  [x.ru, x.rud].some((t) => LOWER_ROLL.test(t || '') || PLURAL_ROLL_SPELL.test(t || ''))
);
ok(
  badRolls.length === 0,
  'roll term casing or number in Russian text: ' + badRolls.map((x) => x.id).join()
);
/* A rest limit reads «раз до следующего ... отдыха»: «раз за отдых» reads as a
   rest move (docs/specs/I18N.md, "Rules"). */
const REST_ZA = /(?<![а-яё])раза? за (?:продолжительный |короткий )?отдых/i;
const REST_CAPITAL =
  /(?<![А-Яа-яЁё])[Рр]аза? (?:до следующего|во время) (?:Продолжительн|Коротк)/;
ok(
  REST_ZA.test('Один раз за отдых') &&
    REST_ZA.test('Раз за продолжительный отдых') &&
    !REST_ZA.test('Один раз за сессию') &&
    !REST_ZA.test('За каждый продолжительный отдых') &&
    REST_CAPITAL.test('раз до следующего Короткого отдыха') &&
    !REST_CAPITAL.test('раз до следующего короткого отдыха'),
  'REST_ZA or REST_CAPITAL misses its form'
);
const REFS = Object.entries(L.refs || {}).map(([key, r]) => ({ id: 'refs.' + key, ...r }));
const badRests = [...ALL, ...SETS, ...REFS].filter(
  (x) => REST_ZA.test(x.rud || '') || REST_CAPITAL.test(x.rud || '')
);
ok(badRests.length === 0, 'rest limit wording in rud: ' + badRests.map((x) => x.id).join());
/* A rest name is lowercase in running text, the damage terms have no ё, and a
   campaign frame is «сеттинг» (docs/specs/I18N.md, "Rules"). */
const REST_NAME = /[а-яё,] (?:Продолжительн|Коротк)[а-яё]+ [Оо]тдых/;
const DAMAGE_YO = /(?:[Тт]яжёл|[Лл]ёгк)[а-яё]* урон/;
const FRAME_WORD = /[Фф]р[еэ]йм/;
ok(REST_NAME.test('до следующего Продолжительного отдыха'), 'REST_NAME misses its form');
ok(DAMAGE_YO.test('Порог Тяжёлого урона') && DAMAGE_YO.test('Лёгкий урон'), 'DAMAGE_YO misses');
ok(FRAME_WORD.test('фреймы') && FRAME_WORD.test('Фрэйм'), 'FRAME_WORD misses its form');
const capitalRestNames = [...ALL, ...SETS, ...REFS].filter((x) => REST_NAME.test(x.rud || ''));
ok(
  capitalRestNames.length === 0,
  'capitalized rest name mid-sentence in rud: ' + capitalRestNames.map((x) => x.id).join()
);
const RU_STRINGS = [...ALL, ...SETS, ...REFS]
  .map((x) => [x.id, x.rud || ''])
  .concat(Object.entries(dict('ru')).filter(([, v]) => typeof v === 'string'));
const yo = RU_STRINGS.filter(([, v]) => DAMAGE_YO.test(v));
ok(yo.length === 0, 'damage term with ё: ' + yo.map(([id]) => id).join());
const frames = RU_STRINGS.concat([['README.ru.md', flatFile('README.ru.md')]]).filter(([, v]) =>
  FRAME_WORD.test(v)
);
ok(frames.length === 0, '«фрейм» in: ' + frames.map(([id]) => id).join());
const w45 = ALL.find((x) => x.id === 'w45');
ok(
  !!w45 && w45.rud.indexOf('Броску Действия или Броску Реакции') >= 0,
  'w45: the Russian text does not name both rolls'
);
const stubDir = path.join(ROOT, 'i');
const badStubs = fs
  .readdirSync(stubDir)
  .filter(
    (f) =>
      f.endsWith('.html') &&
      fs.readFileSync(path.join(stubDir, f), 'utf8').indexOf('undefined') >= 0
  );
ok(badStubs.length === 0, 'stubs containing "undefined": ' + badStubs.slice(0, 5).join(', '));

console.log('decisions registry');
const REG = require(path.join(ROOT, 'tools', 'decisions.js'));
let decisions = [];
try {
  decisions = REG.readAll();
} catch (e) {
  ok(false, e.message);
}
const indexPath = path.join(ROOT, REG.INDEX);
const indexDisk = fs.existsSync(indexPath)
  ? fs.readFileSync(indexPath, 'utf8').replace(/\r\n/g, '\n')
  : null;
ok(indexDisk === REG.render(decisions), REG.INDEX + ': stale - run node tools/decisions.js');
REG.validate(decisions).forEach(({ file, problem }) =>
  ok(false, REG.DIR + '/' + file + ': ' + problem)
);
/* The template and the tool state the same shape: a pointer or a required
   label renamed in one place only fails here. */
const templateText = fs.readFileSync(path.join(ROOT, REG.TEMPLATE), 'utf8');
const templateComment = (/<!--([\s\S]*?)-->/.exec(templateText) || ['', ''])[1].replace(
  /\s+/g,
  ' '
);
let template = null;
try {
  template = REG.parse('template', templateText.replace(/<YYYY-MM-DD>/, '2026-01-01'));
} catch (e) {
  ok(false, REG.TEMPLATE + ': ' + e.message);
}
REG.REQUIRED.forEach((label) =>
  ok(
    !!template && template.bullets.some((b) => new RegExp('^- ' + label + '\\b').test(b)),
    REG.TEMPLATE + ': no "- ' + label + ':" line'
  )
);
[...Object.keys(REG.MIRROR), ...Object.values(REG.MIRROR)].forEach((shape) =>
  ok(
    templateComment.includes('- ' + shape + ' "'),
    REG.TEMPLATE + ': the comment does not name the "- ' + shape + '" pointer'
  )
);
const RECORD_RULE = 'only when an alternative was rejected';
ok(
  templateComment.includes(RECORD_RULE),
  REG.TEMPLATE + ': the what-to-record rule is missing'
);
ok(
  REG.render([]).replace(/\s+/g, ' ').includes(RECORD_RULE),
  REG.INDEX + ': the header lacks the what-to-record rule'
);
const { execFileSync } = require('child_process');
/* The build writes these; a tracked copy would go stale unseen
   (docs/decisions/2026-10-28-data-json-and-catalog-csv-leave-git-the-build.md). */
const UNTRACKED = ['data.json', 'catalog.csv', '.nojekyll'];
const tracked = execFileSync('git', ['ls-files', '--', ...UNTRACKED], {
  cwd: ROOT,
  encoding: 'utf8'
}).trim();
ok(
  tracked === '',
  'data.json, catalog.csv and .nojekyll are not committed; run git rm --cached ' +
    tracked.split('\n').join(' ')
);
/* A citation quotes a title prefix after the file name; a title never
   changes, so every quoted prefix must still name one. */
let citeLines = '';
try {
  citeLines = execFileSync(
    'git',
    [
      'grep',
      '-n',
      '-e',
      'DECISIONS.md',
      '--',
      '.',
      ':!docs/decisions/',
      ':!docs/DECISIONS.md',
      ':!issues/',
      ':!tests/derived.js',
      ':!tools/decisions.js'
    ],
    { cwd: ROOT, encoding: 'utf8' }
  );
} catch (e) {
  if (e.status !== 1 || e.stdout) throw e;
}
const plainTitles = decisions.map((d) => d.title.replace(/`/g, ''));
const CITATION = /DECISIONS\.md[^"]{0,40}"([^"]*)/g;
/* A citation whose quote opens on the next line is read with that line
   joined on, its comment leader dropped. */
function withNextLine(grepLine) {
  const m = /^([^:]+):(\d+):(.*)$/.exec(grepLine);
  if (!m) return grepLine;
  const next = fs.readFileSync(path.join(ROOT, m[1]), 'utf8').split(/\r?\n/)[Number(m[2])];
  return next === undefined
    ? grepLine
    : grepLine + ' ' + next.replace(/^\s*(?:\/\/|\*|#|<!--)?\s*/, '');
}
citeLines
  .split('\n')
  .filter(Boolean)
  .forEach((grepLine) => {
    const line = [...grepLine.matchAll(CITATION)].length ? grepLine : withNextLine(grepLine);
    for (const m of line.matchAll(CITATION)) {
      const fragment = m[1].replace(/`/g, '').split('...')[0].trim();
      if (fragment.startsWith('<')) continue;
      ok(
        plainTitles.some((t) => t.startsWith(fragment)),
        'a DECISIONS.md citation names no title: ' + line.slice(0, 160)
      );
    }
  });
/* A citation by path names a decision file that exists. The hook selftest
   names a scratch decision file, not a citation. */
let pathCites = '';
try {
  pathCites = execFileSync(
    'git',
    [
      'grep',
      '-n',
      '-o',
      '-E',
      'docs/decisions/[0-9]{4}-[0-9]{2}-[0-9]{2}-[a-z0-9-]+\\.md',
      '--',
      '.',
      ':!issues/',
      ':!.claude/hooks/selftest.mjs'
    ],
    { cwd: ROOT, encoding: 'utf8' }
  );
} catch (e) {
  if (e.status !== 1 || e.stdout) throw e;
}
pathCites
  .split('\n')
  .filter(Boolean)
  .forEach((hit) => {
    const cited = hit.slice(hit.lastIndexOf(':') + 1);
    ok(fs.existsSync(path.join(ROOT, cited)), 'a cited decision file is missing: ' + hit);
  });

/* COVERAGE.md "Features to suites" names test files by a path relative to
   one of these folders; a deleted or renamed file must leave the table too. */
const SUITE_BASES = [
  '',
  'app/src',
  'app/src/components',
  'app/src/lib',
  'app/src/state',
  'app/src/ports',
  'app',
  'tools',
  'preview/api'
];
{
  const coverage = fs.readFileSync(path.join(ROOT, 'docs', 'specs', 'COVERAGE.md'), 'utf8');
  const start = coverage.indexOf('\n## Features to suites');
  const end = coverage.indexOf('\n## ', start + 1);
  ok(start !== -1, 'docs/specs/COVERAGE.md has no "Features to suites" section');
  const section = coverage.slice(start, end === -1 ? undefined : end);
  for (const [, token] of section.matchAll(/`([^`\s]+)`/g)) {
    if (!/\.(ts|mjs|js|svelte)$/.test(token) || /[*<>]/.test(token)) continue;
    ok(
      SUITE_BASES.some((base) => fs.existsSync(path.join(ROOT, base, token))),
      'docs/specs/COVERAGE.md "Features to suites" names a missing file: ' + token
    );
  }
}

console.log(failed() ? '\n' + failed() + ' FAILED' : '\nderived files: everything matches');
process.exit(failed() ? 1 : 0);
