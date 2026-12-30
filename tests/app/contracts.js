/* Public contracts against the golden fixtures, re-pointed at dist-test/ - the
 * browser half of tests/contracts.js. The llms.txt/CONTRACTS.md/ROUTES.md name
 * greps need no browser and stay there. Nothing here edits a fixture: a
 * divergence is root-caused and reported, per CLAUDE.md, "Public contracts
 * default to no change". */
const fs = require('fs');
const path = require('path');
const { fresh, reporter, closeBrowser } = require('./lib.js');
/* The app's own conversion, so the bar is compared in the form the app writes. */
const { pathOf } = require('../../app/src/lib/address.ts');

const FIX = path.join(__dirname, '..', '..', 'docs', 'fixtures');
const rep = reporter();
const { ok } = rep;

(async () => {
  /* An old list link stopped opening on 2026-10-26 (docs/specs/ROUTES.md): a plain one that
     opened a list before, a packed one, and one with a stray character all draw the
     not-found page with the address kept. */
  console.log('an old list link');
  {
    const { ctx, page, d } = await fresh({ width: 1280, height: 900 });
    for (const hash of [
      '#/l/0JvQsNCy0LrQsAozLnZvY3h-Y2kxKjIsY2MyMSo1KjUwLHEzMzcqMSoxMg',
      '#/l/~AAAA',
      '#/l/ABC.'
    ]) {
      await d.open(hash);
      const seen = await page.evaluate(() => ({
        h1: document.querySelector('main h1')?.textContent?.trim() ?? null,
        bar: location.pathname + location.hash
      }));
      ok(
        seen.h1 === 'Страницы по этому адресу нет',
        hash + ': the heading is ' + JSON.stringify(seen.h1)
      );
      ok(seen.bar === pathOf(hash, 'ru'), hash + ': the address became ' + seen.bar);
    }
    await ctx.close();
  }

  console.log('the address grammar');
  const routes = JSON.parse(fs.readFileSync(path.join(FIX, 'urls', 'routes.json'), 'utf8'));
  /* One context reused across every fixture rather than one per fixture -
   * none of them seed storage, so `d.open`'s full
   * navigation (driver.js's own) and `prepare()`'s per-navigation
   * localStorage.clear() (lib.js/driver.js) already give every fixture the
   * same clean slate a fresh context would, without paying puppeteer's
   * ~1.8s-per-context floor (tests/app/golden.js's measured cost) once per fixture. */
  const { ctx: rCtx, page: rPage, d: rD } = await fresh({ width: 1280, height: 900 });
  for (const fx of routes) {
    /* A route the app answers with the home section names no page the host
       serves at its path (`/nonsense` answers 404.html), so it opens by its old
       fragment form, which the app reads at the root. */
    await rD.open(fx.resolves.hash === fx.hash ? fx.hash : '/' + fx.hash);
    /* While the session is unknown the page draws the fifth job, as for a signed-in reader. */
    await rPage.waitForFunction(
      () => document.querySelector('main')?.getAttribute('data-lists') !== 'pending',
      { timeout: 6000 }
    );
    const seen = await rPage.evaluate(() => {
      const on = document.querySelector('nav.tabs a[aria-current="page"]');
      const mode = document.querySelector('nav.modes [aria-current="page"]');
      /* `.chip[data-val]` is StdPanel's source row and only it - the `value`
         prop on Chip.svelte has no other caller. */
      const srcBtns = [...document.querySelectorAll('.chip[data-val]')];
      return {
        /* The card version is the states suite's (case 81); the route is this one's. */
        bar:
          location.pathname + location.search.replace(/[?&]v=[0-9a-z]+$/, '') + location.hash,
        tab: on ? on.getAttribute('data-job') : null,
        mode: mode ? mode.getAttribute('data-section') : null,
        rows: document.querySelectorAll('.rows .row[data-row]').length,
        printCards: document.querySelectorAll('.pcard:not(.blank)').length,
        printQty: Object.fromEntries(
          [...document.querySelectorAll('.pcard[data-pid]')].flatMap((card) => {
            const q = card.querySelector('.pc-qty');
            return q
              ? [[card.dataset.pid, parseInt(q.textContent.replace(/\D/g, ''), 10)]]
              : [];
          })
        ),
        /* The pressed chips: the catalog's column, or the sheet a filter link opens on
           the shared page. */
        picked: [...document.querySelectorAll('[data-fval][aria-pressed="true"]')].map(
          (e) => e.dataset.fval
        ),
        source: srcBtns.length
          ? srcBtns.map(
              (e) =>
                e.dataset.val + (e.getAttribute('aria-pressed') === 'true' ? ':on' : ':off')
            )
          : undefined
      };
    });
    const want = fx.resolves;
    /* A page whose state waits for the session (`#/p/`) names itself by its heading. */
    if (want.heading) {
      const h1 = () =>
        (
          document.querySelector('main h1') ?? document.querySelector('h1')
        )?.textContent?.trim() ?? null;
      const heading = await rPage
        .waitForFunction(
          (t) =>
            (
              document.querySelector('main h1') ?? document.querySelector('h1')
            )?.textContent?.trim() === t,
          { timeout: 5000 },
          want.heading
        )
        .then(
          () => want.heading,
          () => rPage.evaluate(h1)
        );
      ok(
        heading === want.heading,
        fx.hash + ': heading ' + JSON.stringify(heading) + ', the fixture says ' + want.heading
      );
    }
    /* Every #/p/ state draws one heading, so its sub (signed out, the sign-in plate's lead)
       names the state. */
    if (want.sub) {
      const sub = await rPage.evaluate(
        () =>
          document.querySelector('main .page-sub, main .signin-lead')?.textContent?.trim() ??
          null
      );
      ok(
        sub === want.sub,
        fx.hash + ': sub ' + JSON.stringify(sub) + ', the fixture says ' + want.sub
      );
    }
    /* Opened by its path form, the bar keeps the path form of the route it resolves to. */
    const wantBar = pathOf(want.hash, 'ru');
    ok(seen.bar === wantBar, fx.hash + ': became ' + seen.bar + ', not ' + wantBar);
    /* Both sides are canonical keys: the job's name and the section's `sectionHash`. */
    /* The homebrew job is a signed-in reader's; the walk below opens its rows as gm1. */
    const wantTab = want.tab === 'homebrew' ? null : want.tab;
    ok(seen.tab === wantTab, fx.hash + ': lit the job ' + seen.tab + ', not ' + wantTab);
    ok(seen.mode === want.mode, fx.hash + ': lit the mode ' + seen.mode + ', not ' + want.mode);
    ok(
      seen.rows === want.rows,
      fx.hash + ': ' + seen.rows + ' rows, the fixture says ' + want.rows
    );
    ok(
      seen.printCards === want.printCards,
      fx.hash + ': ' + seen.printCards + ' cards, the fixture says ' + want.printCards
    );
    ok(
      JSON.stringify(seen.printQty) === JSON.stringify(want.printQty ?? {}),
      fx.hash +
        ': counts ' +
        JSON.stringify(seen.printQty) +
        ', the fixture says ' +
        JSON.stringify(want.printQty ?? {})
    );
    ok(
      JSON.stringify(seen.picked) === JSON.stringify(want.picked),
      fx.hash +
        ': picked ' +
        JSON.stringify(seen.picked) +
        ', the fixture says ' +
        JSON.stringify(want.picked)
    );
    ok(
      JSON.stringify(seen.source) === JSON.stringify(want.source),
      fx.hash +
        ': sources ' +
        JSON.stringify(seen.source) +
        ', the fixture says ' +
        JSON.stringify(want.source)
    );
  }
  /* The rows of the homebrew job, signed in. */
  const own = routes.filter((fx) => fx.resolves.tab === 'homebrew');
  ok(own.length === 9, 'the fixture lights the homebrew job on ' + own.length + ' rows, not 9');
  for (const fx of own) {
    await rD.open(fx.hash, { as: 'gm1' });
    await rD.settled(fx.hash);
    const job = await rPage.evaluate(
      () =>
        document.querySelector('nav.tabs a[aria-current="page"]')?.getAttribute('data-job') ??
        null
    );
    ok(job === 'homebrew', fx.hash + ' as gm1: lit the job ' + job);
  }
  /* An English supplement address: the roll job, the supplement's mode, its English name. */
  {
    await rD.open('/en/roll/dread');
    const en = await rPage.evaluate(() => {
      const mode = document.querySelector('nav.modes [aria-current="page"]');
      return {
        lang: document.documentElement.lang,
        job: document
          .querySelector('nav.tabs a[aria-current="page"]')
          ?.getAttribute('data-job'),
        mode: mode?.getAttribute('data-section'),
        text: mode?.textContent?.trim()
      };
    });
    ok(en.lang === 'en', '/en/roll/dread drew ' + en.lang);
    ok(en.job === 'roll', '/en/roll/dread lit the job ' + en.job);
    ok(en.mode === '#/roll/dread_gm_toolbox', '/en/roll/dread lit the mode ' + en.mode);
    ok(en.text === 'Dread GM Toolbox', '/en/roll/dread names the mode ' + en.text);
  }
  await rCtx.close();

  /* An old `#/` address opens its page and the bar becomes the path form in one step,
     with no extra history entry (docs/specs/ROUTES.md, "Path form"). */
  console.log('an old address becomes its path');
  {
    const { ctx, page, d } = await fresh({ width: 1280, height: 900 });
    /* The entries a load itself makes, read before the app boots. */
    await page.evaluateOnNewDocument(() => {
      window.__entries = history.length;
    });
    const bar = () =>
      page.evaluate(() => ({
        bar: location.pathname + location.search + location.hash,
        lang: document.documentElement.lang,
        stored: localStorage.getItem('dhloot.lang.v1'),
        added: history.length - window.__entries
      }));
    /* The last value: a filter link opens the list's filter sheet, and an open sheet holds
       one entry for Back (docs/specs/FEATURES.md, "Chrome"). */
    for (const [old, want, why, sheet] of [
      ['#/i/ci1', '/i/ci1', 'a record', 0],
      [
        '#/s/player-token-1/f_kind-weapon.tier-1',
        '/s/player-token-1/f_kind-weapon.tier-1',
        'a share link with a filter',
        1
      ],
      ['/roll/std#/i/ci1', '/i/ci1', 'a fragment over a path', 0]
    ]) {
      await d.open(old);
      await d.addressSettled();
      const seen = await bar();
      ok(seen.bar.split('?')[0] === want, why + ': ' + old + ' became ' + seen.bar);
      ok(
        seen.added === sheet,
        why + ': the conversion added ' + seen.added + ' history entries'
      );
      if (!sheet) continue;
      await page.evaluate(() => history.back());
      await d.settle();
      const open = await page.evaluate(() => !!document.querySelector('dialog[open]'));
      ok(!open, why + ': Back left the filter sheet open');
      const after = (await bar()).bar;
      ok(after.split('?')[0] === want, why + ': Back moved the address to ' + after);
    }
    /* An old English link with nothing stored: English, stored, the English path. */
    await d.open('en/#/tables/eq_weapon');
    await d.addressSettled();
    const en = await bar();
    ok(en.bar === '/en/tables/eq_weapon', 'en/#/tables/eq_weapon became ' + en.bar);
    ok(
      en.lang === 'en' && en.stored === 'en',
      'en/#/ drew ' + en.lang + ', stored ' + en.stored
    );
    ok(en.added === 0, 'en/#/: the conversion added ' + en.added + ' history entries');
    /* An English path with nothing stored draws English. */
    await d.open('/en/tables/eq_weapon');
    const enPath = await bar();
    ok(
      enPath.bar === '/en/tables/eq_weapon' && enPath.lang === 'en',
      '/en/tables/eq_weapon drew ' + enPath.lang + ' at ' + enPath.bar
    );
    /* A typed old address on an open page: the same page, its path form, in place. */
    await d.open('#/roll/std');
    await d.go('#/i/ci1');
    await d.addressSettled();
    const typed = await bar();
    ok(
      typed.bar.split('?')[0] === '/i/ci1' && typed.added === 1,
      'a typed #/i/ci1 became ' + typed.bar + ' with ' + typed.added + ' entries'
    );
    await ctx.close();
  }

  console.log('every relation link on an item page opens its item');
  /* `#/h/<uuid>` signed out: each relation line's link is an item address, and each one
     draws a card headed by the name the link carries (docs/specs/FEATURES.md, "Records"). */
  {
    const { ctx: hCtx, page: hPage, d: hD } = await fresh({ width: 1280, height: 900 });
    await hD.open('#/h/00000000-0000-4000-8000-000000000662');
    const links = await hPage.evaluate(() =>
      [...document.querySelectorAll('.craft a')].map((a) => ({
        href: a.getAttribute('href'),
        text: a.textContent.trim()
      }))
    );
    ok(links.length === 4, 'the item page draws ' + links.length + ' relation links, not 4');
    for (const link of links) {
      ok(/^\/h\/[0-9a-f-]{36}$/.test(link.href), link.text + ': links ' + link.href);
      await hD.open(link.href);
      const heading = await hPage.evaluate(
        () => document.querySelector('h1')?.textContent.trim() ?? ''
      );
      ok(
        !!heading && link.text.startsWith(heading),
        link.href + ': draws ' + JSON.stringify(heading) + ' for the link ' + link.text
      );
    }
    await hCtx.close();
  }

  /* It loads the data as `window.LOOT`. */
  const stubs = require('../../tools/build-share-pages.js');

  console.log('the stat line');
  const lines = JSON.parse(
    fs.readFileSync(path.join(FIX, 'statlines', 'equipment.json'), 'utf8')
  );
  const ids = Object.keys(lines);
  /* The table row draws the line; its tier is in the line or in the heading over the row. The
     record card draws the same parts as labeled pairs (`app/src/lib/i18n.test.ts`). */
  const { items, eq } = global.window.LOOT;
  const eqOf = new Map(
    [...Object.values(items).flat(), ...eq].filter((it) => it.eq).map((it) => [it.id, it.eq.t])
  );
  for (const lang of ['ru', 'en']) {
    const { ctx, page, d } = await fresh({ width: 1280, height: 900, lang });
    /* One open per table: a page of 200 rows costs seconds, and its rows arrive in steps. */
    const drawn = {};
    for (const type of new Set(ids.map((id) => eqOf.get(id)))) {
      const mine = ids.filter((id) => eqOf.get(id) === type);
      await d.open('#/tables/eq_' + type);
      await page
        .waitForFunction(
          (all) => all.every((id) => document.querySelector('[data-row="' + id + '"]')),
          { timeout: 20000 },
          mine
        )
        .catch(() => {});
      Object.assign(
        drawn,
        await page.evaluate(
          (all) =>
            Object.fromEntries(
              all.map((id) => {
                const row = document.querySelector('[data-row="' + id + '"]');
                const line = row?.querySelector('.rstats')?.textContent.split('\u00a0· ') ?? [];
                const heading = row?.closest('.tsection')?.querySelector('h2')?.textContent;
                return [id, { line, heading: heading?.trim() ?? '' }];
              })
            ),
          mine
        )
      );
    }
    for (const id of ids) {
      const { line, heading } = drawn[id];
      /* A section names its tier, «Артефакты» in the plural. */
      const [tier] = lines[id][lang];
      const parts = line[0] === tier || !heading.startsWith(tier) ? line : [tier, ...line];
      ok(
        JSON.stringify(parts) === JSON.stringify(lines[id][lang]),
        id +
          '/' +
          lang +
          ': stat line is ' +
          JSON.stringify(parts) +
          ', the fixture says ' +
          JSON.stringify(lines[id][lang])
      );
    }
    await ctx.close();
  }

  console.log('a share stub names the path its record page does');
  /* The stub builder copies the record page's path words (tools/share-card.mjs,
     PATH_TEXT); one record per table in each language catches a drift, and a rung of
     each lined roll pool, which names its tier and no roll. */
  const firstOf = { 'arazo rung': 'aa20', 'ph rung': 'ph38' };
  for (const arr of Object.values(global.window.LOOT.items).concat([global.window.LOOT.eq])) {
    for (const it of arr) {
      const table = stubs.tableOf(it);
      if (!(table in firstOf)) firstOf[table] = it.id;
    }
  }
  const ROOT = path.join(__dirname, '..', '..');
  for (const lang of ['ru', 'en']) {
    const { ctx, page, d } = await fresh({ width: 1280, height: 900, lang });
    for (const id of Object.values(firstOf)) {
      await d.open('#/i/' + id);
      const where = await page.evaluate(() => {
        const sub = document.querySelector('.card-sub .subline');
        return sub
          ? [...sub.childNodes]
              .filter((n) => n.nodeType === 3)
              .map((n) => n.textContent)
              .join('')
              .trim()
          : null;
      });
      const html = fs.readFileSync(
        path.join(ROOT, 'i', lang === 'ru' ? '' : 'en', id + '.html'),
        'utf8'
      );
      const m = /<p class="s">([^<]*)<\/p>/.exec(html);
      const ENT = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };
      const stub = m ? m[1].replace(/&(amp|lt|gt|quot|#39);/g, (e) => ENT[e]) : null;
      ok(
        !!where && !!stub && stub.startsWith(where),
        id +
          '/' +
          lang +
          ': the stub subtitle is ' +
          JSON.stringify(stub) +
          ', the record page says ' +
          JSON.stringify(where)
      );
    }
    await ctx.close();
  }

  console.log('filter group names select something, on the tables and on a share link');
  const PROBE = [
    ['eq_weapon', 'tier-2'],
    ['eq_weapon', 'tier-A'],
    ['eq_weapon', 'src-core'],
    ['eq_weapon', 'cls-mag'],
    ['eq_weapon', 'trait-strength'],
    ['eq_weapon', 'range-melee'],
    ['eq_weapon', 'burden-2'],
    ['eq_weapon', 'line-uniq'],
    ['eq_armor', 'tier-1'],
    ['voa', 'tier-A'],
    ['other_frames', 'frame-colossus'],
    ['community', 'comm-Seaborne'],
    ['wondrous', 'kind-consumable'],
    ['dv', 'kind-consumable'],
    ['dv', 'kind-equip'],
    ['arazo', 'kind-equip'],
    ['mwt', 'kind-equip'],
    ['mwt', 'realm-warrens'],
    ['mwt', 'realm-drome'],
    ['ph', 'vol-2'],
    ['lr', 'kind-equip'],
    ['vh', 'kind-consumable'],
    ['fa', 'kind-equip'],
    ['ff', 'family-wild'],
    ['mt', 'kind-equip'],
    ['gb', 'kind-equip'],
    ['bw', 'kind-equip']
  ];
  /* One context reused across all 44 opens (27 probes, 17 whole tables) - same
   * reasoning as the address-grammar loop above: no probe here seeds
   * storage, so a full `d.open` navigation already starts each one clean. */
  const { ctx: pCtx, page: pPage, d: pD } = await fresh({ width: 1280, height: 900 });
  const rowsAt = async (hash) => {
    await pD.open(hash);
    return pPage.evaluate(() => document.querySelectorAll('.rows .row[data-row]').length);
  };
  const whole = {};
  for (const [tid] of PROBE) if (!(tid in whole)) whole[tid] = await rowsAt('#/tables/' + tid);
  for (const [tid, seg] of PROBE) {
    const n = await rowsAt('#/tables/' + tid + '/f_' + seg);
    ok(
      n > 0 && n < whole[tid],
      tid + '/f_' + seg + ': the group selects nothing (' + n + ' of ' + whole[tid] + ')'
    );
  }
  await pCtx.close();

  /* A share link's groups beyond `kind` and `tier`, which the route fixtures replay:
     each value is one the test build's seeded share `player-token-1` (10 entries) holds. */
  const SHARE_PROBE = [
    'src-hnf',
    'cls-mag',
    'trait-presence',
    'range-far',
    'burden-2',
    'line-uniq'
  ];
  const { ctx: sCtx, page: sPage, d: sD } = await fresh({ width: 1280, height: 900 });
  for (const seg of SHARE_PROBE) {
    await sD.open('#/s/player-token-1/f_' + seg);
    const n = await sPage.evaluate(
      () => document.querySelectorAll('.rows .row[data-row]').length
    );
    ok(n > 0 && n < 10, 'player-token-1/f_' + seg + ': the group selects ' + n + ' of 10');
  }
  await sCtx.close();

  /* The own items' values exist in one account only: gm1's seed. gm1's tables view is the
     grid, so a row is any `[data-row]`. On `homebrew` the `src` value is the source chip
     (docs/specs/ROUTES.md, "Homebrew"): the bare address draws the first chip, and the
     chips add up to gm1's four own items. The `sect` narrowing inside a chip is proven in
     homebrewCatalog.test.ts. */
  const { ctx: oCtx, page: oPage, d: oD } = await fresh({ width: 1280, height: 900 });
  const ownRowsAt = async (hash) => {
    await oD.open(hash, { as: 'gm1' });
    await oD.settled();
    return oPage.evaluate(() => document.querySelectorAll('[data-row]').length);
  };
  const CHIP_PROBE = [
    ['#/tables/homebrew', 1],
    ['#/tables/homebrew/f_src-hb', 3],
    ['#/tables/homebrew/f_src-hb_alderworkshopaaa', 1],
    ['#/tables/homebrew/f_kind-item.src-hb', 2]
  ];
  /* The Items tab of «Хоумбрю» reads the same groups, but `src` there is a facet: its
     values are OR'd, so two sources draw both, where the table's chip draws one. */
  const ITEMS_PROBE = [
    ['#/homebrew', 4],
    ['#/homebrew/f_src-hb', 3],
    ['#/homebrew/f_src-hb_alderworkshopaaa', 1],
    ['#/homebrew/f_src-hb-hb_alderworkshopaaa', 4],
    ['#/homebrew/f_kind-item.src-hb', 2]
  ];
  for (const [hash, want] of [...CHIP_PROBE, ...ITEMS_PROBE]) {
    const n = await ownRowsAt(hash);
    ok(n === want, hash + ' as gm1: ' + n + ' rows, want ' + want);
  }
  const weaponWhole = await ownRowsAt('#/tables/eq_weapon');
  const ownWeapon = await ownRowsAt('#/tables/eq_weapon/f_src-hb_alderworkshopaaa');
  ok(
    ownWeapon > 0 && ownWeapon < weaponWhole,
    'eq_weapon/f_src-hb_alderworkshopaaa as gm1: the group selects nothing (' +
      ownWeapon +
      ' of ' +
      weaponWhole +
      ')'
  );
  await oCtx.close();

  await closeBrowser();
  console.log(
    rep.failed ? '\n' + rep.failed + ' FAILED' : '\ncontracts (dist-test/): match the fixtures'
  );
  process.exit(rep.failed ? 1 : 0);
})();
