/* Typography, measured against the built app rather than the live one -
 * ported from tests/typo.js. Three faces are allowed - the interface one, the
 * monospace one for numbers, and the serif for headings and record names - and sizes
 * have to come from an agreed scale, which follows the browser's text size. The text spacing
 * of WCAG 1.4.12 cuts no control and scrolls no page at 360 px.
 *
 * Five grips reach the parts that only exist after a click on the live app -
 * `[data-act="fOpen"]`, `.cardpick [data-act="menu"]`, `.helpbtn`,
 * `[data-note-toggle]`, `.lnote summary` there. Two of the five have a raw selector
 * here (`.helpbtn`, `.lnotes .nopen button`); the other three -
 * the filter toggle, the card's add-to-list menu, and a list row's note
 * toggle - have no class the port kept, so they are pressed by the
 * accessible name a person reads instead, through the shared driver
 * (`softClick`, below).
 *
 * Both kinds used to fail silently where a page had lost the control they
 * grip - `softClick`'s `has()` guard and `hit()`'s `querySelector` both
 * no-op on nothing found, and a renamed name or class stopped checking a
 * panel without saying so. `EXPECTED` is what turns "found
 * nothing" into a failure where the grip should have resolved: a table of
 * which of the five each of the thirteen pages actually offers, read off the
 * components rather than assumed, so a page that loses one goes red instead
 * of quietly skipping it. */
const { fresh, reporter, closeBrowser } = require('./lib.js');

/* The families the self-hosted packages declare (DESIGN.md, "The Local Font Rule"). */
const UI = 'Source Sans 3 Variable';
const SERIF = 'Source Serif 4';
/* Where the serif draws, and nowhere else. */
const SERIF_IN =
  'h1, h1 *, .card-name, .card-name *, .tsec-head h2, .titleinput, ' +
  '.rname, .rname *, .cname, .tile-b b, .tile-b b *';
const MONO = 'ui-monospace';
/* The steps of tokens.css, largest first, with the numeral 19 (DESIGN.md, "The Type Steps
   Rule"). */
const SCALE = [28, 23, 20, 19, 18, 16, 15, 14, 13];
/* The pages measured again with the browser's text size at 24 px. */
const LARGE_TEXT = ['#/roll/std', '#/tables/eq_weapon', '#/i/q1', '#/lists'];

/* The subset each language needs first: the face whose unicode-range holds
   this range must have loaded on a page in that language. */
const FACE_RANGE = { ru: [0x0400, 0x045f], en: [0x0000, 0x00ff] };

/* The pressed switches and chips, each opened where it lives: every pressed one draws the
   check (DESIGN.md "Components", "The Check Rule"), gold and neutral alike. */
const SWITCHES = [
  { route: '#/roll/std', group: { ru: 'Язык', en: 'Language' } },
  { route: '#/tables/core_item', group: { ru: 'Вид', en: 'View' } },
  /* gm1's account keeps Russian, so the English pass presses EN after the open. */
  {
    route: '#/p/set-emberaxe',
    as: 'gm1',
    group: { ru: 'Цвет печати', en: 'Print color' }
  },
  {
    route: '#/p/set-emberaxe',
    as: 'gm1',
    group: { ru: 'Размер карты', en: 'Card size' }
  },
  /* The pressed «Все» of a filter row (`Chip neutral`): the column at 1180, the sheet
     at 360. */
  {
    route: '#/tables/eq_weapon',
    group: { ru: 'Ранг', en: 'Tier' },
    sheet: { ru: 'Фильтры', en: 'Filters' }
  },
  /* The search page's kind row from 761 px, its sheet up to 760 px: «Все» pressed. */
  {
    route: '#/search',
    group: { ru: 'Тип', en: 'Type' },
    sheet: { ru: 'Фильтры', en: 'Filters' }
  },
  /* A gold pick from the address: «2» pressed, «Все» not. */
  {
    route: '#/tables/eq_weapon/f_tier-2',
    group: { ru: 'Ранг', en: 'Tier' },
    sheet: { ru: 'Фильтры · 1', en: 'Filters · 1' }
  }
];

/* The Whole Message Rule (DESIGN.md, "Typography"): a heading, a control label, an error
   line, a status line and a toast are never cut. Each allowed cut, with its reason. */
const WHOLE =
  'h1, h2, h3, button, label, [role="menuitem"], [role="alert"], [role="status"], .toast';
const CUT_ALLOWED = [
  /* A row's description: a clamped snippet, one press opens the record. */
  '.row-main .rt > span',
  /* A compact row's name and line: one press unfolds the row. */
  '.cbody .cname',
  '.cbody .cfx'
];

/* The account list `accountLists` makes first (`n: 1`): `uuid(8001)`. */
const LIST = '#/lists/00000000-0000-4000-8000-000000008001';

const PAGES = [
  '#/roll/std',
  '#/roll/alt',
  '#/roll/wondrous_environments',
  '#/roll/dragons_vault',
  '#/roll/arazos_artifacts',
  '#/roll/community_items',
  '#/roll/many_worlds_tavern',
  '#/roll/escape_the_veiled_halls',
  '#/tables/core_item',
  '#/tables/eq_weapon',
  '#/tables/alt_item',
  '#/tables/community_items',
  '#/tables/many_worlds_tavern',
  '#/tables/pistolheart',
  '#/lists',
  LIST,
  '#/i/w1',
  '#/i/q1',
  '#/search',
  '#/account'
];

/* The twelve index cards, made through the driver once a page signed in as gm4 is open.
   Neither note's text is the word "Заметка"/"Note" itself - the list note is a real
   <textarea> whose content NAME_FN falls back to, and a literal match would collide with
   the per-row note toggle's own accessible name and send the "Заметка" grip below at the
   wrong control. */
const SPECS = [
  {
    n: 1,
    name: 'Клад дракона',
    ids: ['ci1', 'cc1', 'q1', 'q313'],
    note: 'Общая заметка про весь клад',
    meta: { ci1: { note: 'Под прилавком' } }
  }
].concat(
  Array.from({ length: 11 }, (_, i) => ({ n: i + 2, name: 'Лавка №' + String(i + 1), ids: [] }))
);

/* Which of the five grips each page actually offers - read off the
 * components, not assumed: the catalog draws no «Фильтры» button from 1000 px
 * (its filters are a column), so no table here offers 'filters';
 * `AddToList.svelte`'s trigger sits on `RecordPage` alone among these pages,
 * not on a roll/tables card, which only opens it inside a modal `typo.js`
 * never presses; the list notes and the per-row note toggle are `ListPage.svelte`
 * only, so `#/lists` (no entries of its own) gets neither; every `PageHead`
 * caller among these routes has help text except `SearchPage` and `ListsPage`
 * (`help={null}`), and `RecordPage`/`ListPage`/`AccountPage` render no
 * `PageHead` at all. */
const EXPECTED = {
  '#/roll/std': ['help'],
  '#/roll/alt': ['help'],
  '#/roll/wondrous_environments': ['help'],
  '#/roll/dragons_vault': ['help'],
  '#/roll/arazos_artifacts': ['help'],
  '#/roll/community_items': ['help'],
  '#/roll/many_worlds_tavern': ['help'],
  '#/roll/escape_the_veiled_halls': ['help'],
  '#/tables/core_item': ['help'],
  '#/tables/eq_weapon': ['help'],
  '#/tables/alt_item': ['help'],
  '#/tables/community_items': ['help'],
  '#/tables/many_worlds_tavern': ['help'],
  '#/tables/pistolheart': ['help'],
  '#/lists': [],
  [LIST]: ['note', 'listNote'],
  '#/i/w1': ['addToList'],
  '#/i/q1': ['addToList'],
  '#/search': [],
  '#/account': []
};

/* `softClick`'s three name-based grips, in both languages this suite drives -
 * the accessible name is the dictionary's own string (`dict.ts`'s `filters`,
 * `addToList`, `note`), so it changes with `lang` the same way the rest of
 * the page does. A grip hardcoded to one language silently found nothing on
 * the other - the exact class of failure `EXPECTED` exists to catch, so this
 * table cannot itself repeat it. */
const LABELS = {
  filters: { ru: 'Фильтры', en: 'Filters' },
  addToList: { ru: 'В список', en: 'Add to list' },
  note: { ru: 'Заметка', en: 'Note' }
};

const rep = reporter();
const { ok } = rep;

/* EXPECTED and PAGES must name exactly the same set of routes - a page in
 * PAGES with no EXPECTED row used to fall through `EXPECTED[hash] ?? []` and
 * check nothing silently, and a stale EXPECTED row for a route
 * PAGES no longer visits would be dead weight nobody reads. Asserted once, at
 * start-up, both directions, so a route added to one and not the other fails
 * loudly instead of quietly checking less than it looks like it does. */
{
  const pageSet = new Set(PAGES);
  const expectedSet = new Set(Object.keys(EXPECTED));
  const missing = PAGES.filter((p) => !expectedSet.has(p));
  const extra = [...expectedSet].filter((p) => !pageSet.has(p));
  if (missing.length || extra.length) {
    throw new Error(
      'EXPECTED and PAGES diverge - ' +
        (missing.length ? 'missing from EXPECTED: ' + missing.join(', ') + '. ' : '') +
        (extra.length ? 'extra in EXPECTED: ' + extra.join(', ') + '.' : '')
    );
  }
}

/** Presses a control by name if the page has one, and reports whether it
 *  did - the live equivalent of `hit()`'s `querySelector` returning null,
 *  but reported rather than swallowed: a grip `EXPECTED` names for this page
 *  and does not find is a failure, not a skip. */
async function softClick(d, name) {
  const has = await d.has(name);
  if (has) await d.click(name);
  return has;
}

/** Returns the elements of `WHOLE` that cut their text with an ellipsis or a line clamp,
 *  except the allowed cuts. */
function cutsOf(page) {
  return page.evaluate(
    ({ WHOLE, CUT_ALLOWED }) => {
      const out = [];
      for (const host of document.querySelectorAll(WHOLE)) {
        for (const e of [host, ...host.querySelectorAll('*')]) {
          if (CUT_ALLOWED.some((a) => e.matches(a))) continue;
          const c = getComputedStyle(e);
          const clamp = c.webkitLineClamp && c.webkitLineClamp !== 'none';
          const wide = c.textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1;
          const tall = clamp && e.scrollHeight > e.clientHeight + 1;
          if (wide || tall)
            out.push(e.tagName.toLowerCase() + '.' + String(e.className).split(' ')[0]);
        }
      }
      return out;
    },
    { WHOLE, CUT_ALLOWED }
  );
}

/** Returns the families and the sizes outside the rules at a root size of `root` px. */
function badType(page, root) {
  return page.evaluate(
    ({ UI, MONO, SERIF, SERIF_IN, SCALE, root }) => {
      const out = { fam: [], size: [] };
      const allowed = SCALE.map((s) => (s * root) / 16);
      document.querySelectorAll('body *').forEach((e) => {
        const box = e.getBoundingClientRect();
        if (!box.width || !box.height) return;
        const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
        const field = /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.tagName);
        if (!own && !field) return;
        if (e.type === 'checkbox' || e.type === 'radio') return;
        const c = getComputedStyle(e);
        /* A heading that is read, not drawn. */
        if (c.clipPath === 'inset(50%)') return;
        const fam = c.fontFamily.split(',')[0].replace(/["']/g, '');
        const name =
          e.tagName.toLowerCase() +
          (typeof e.className === 'string' && e.className
            ? '.' + e.className.trim().split(/\s+/)[0]
            : '');
        /* The serif names a heading or a record; a name in the UI face is as wrong. */
        const want = e.matches(SERIF_IN) ? [SERIF] : [UI, MONO];
        if (!want.includes(fam)) out.fam.push(name + ' → ' + fam);
        const size = parseFloat(c.fontSize);
        if (!allowed.some((s) => Math.abs(s - size) < 0.06))
          out.size.push(name + ' → ' + c.fontSize);
      });
      return out;
    },
    { UI, MONO, SERIF, SERIF_IN, SCALE, root }
  );
}

/** Returns the icon's vertical center against its label's first line box, for
 *  each button with an icon in the group of that accessible name. */
async function iconCentres(page, groupName) {
  return page.evaluate((name) => {
    const nameOf = (e) =>
      e.getAttribute('aria-label') ??
      document.getElementById(e.getAttribute('aria-labelledby') ?? '')?.textContent.trim();
    const g = [...document.querySelectorAll('[role="group"]')].find((e) => nameOf(e) === name);
    if (!g) return null;
    return [...g.querySelectorAll('button')]
      .filter((b) => b.querySelector('svg'))
      .map((b) => {
        const icon = b.querySelector('svg').getBoundingClientRect();
        /* A chip holds its label in a span, a segment as its own text. */
        const text = [...b.childNodes].find((n) => n.textContent.trim());
        const r = document.createRange();
        r.selectNodeContents(text);
        const line = r.getClientRects()[0];
        return {
          label: text.textContent.trim(),
          off: Math.abs(icon.top + icon.height / 2 - (line.top + line.height / 2))
        };
      });
  }, groupName);
}

(async () => {
  for (const lang of ['ru', 'en']) {
    const { ctx, page, d } = await fresh({ width: 1180, height: 1000, lang });
    const fonts = [];
    page.on('request', (req) => {
      if (req.resourceType() === 'font') fonts.push(req.url());
    });

    for (const hash of PAGES) {
      if (hash === '#/lists' || hash === LIST) {
        await d.open('#/lists', { as: 'gm4', lang });
        await d.settled(hash + ' ' + lang);
        await d.accountLists(SPECS);
        if (hash === LIST) await d.go(hash);
      } else {
        await d.open(hash);
      }

      const found = {
        filters: await softClick(d, LABELS.filters[lang]),
        addToList: await softClick(d, LABELS.addToList[lang]),
        note: await softClick(d, LABELS.note[lang])
      };
      const hit = await page.evaluate(() => {
        const press = (s) => {
          const e = document.querySelector(s);
          if (e) e.click();
          return !!e;
        };
        return { help: press('.helpbtn'), listNote: press('.lnotes .nopen button') };
      });
      Object.assign(found, hit);
      await new Promise((r) => setTimeout(r, 300));

      const where = hash + ' ' + lang;
      for (const grip of EXPECTED[hash]) {
        ok(found[grip], where + ': expected control not found — ' + grip);
      }

      const bad = await badType(page, 16);

      if (hash === PAGES[0]) {
        const [lo, hi] = FACE_RANGE[lang];
        for (const family of [UI, SERIF]) {
          const face = await page.evaluate(
            async (lo, hi, family) => {
              await document.fonts.ready;
              /* Chrome writes a range without leading zeros (`U+400-45F`). */
              const holds = (u) =>
                u.split(/,\s*/).some((r) => {
                  const [a, b] = r.replace(/^U\+/i, '').split('-');
                  return parseInt(a, 16) <= lo && parseInt(b ?? a, 16) >= hi;
                });
              const f = [...document.fonts].find(
                (x) =>
                  x.family.replace(/["']/g, '') === family &&
                  x.style === 'normal' &&
                  holds(x.unicodeRange)
              );
              return f ? f.status : 'absent';
            },
            lo,
            hi,
            family
          );
          ok(
            face === 'loaded',
            where +
              ': ' +
              family +
              ' for U+' +
              lo.toString(16) +
              '-' +
              hi.toString(16) +
              ' is ' +
              face
          );
        }
      }

      const cut = await cutsOf(page);
      ok(!cut.length, where + ': a whole message is cut - ' + cut.slice(0, 3).join(', '));

      ok(!bad.fam.length, where + ': wrong font — ' + bad.fam.slice(0, 3).join(', '));
      ok(
        !bad.size.length,
        where + ': size outside the scale — ' + bad.size.slice(0, 3).join(', ')
      );
    }
    const here = new URL(page.url()).origin;
    const foreign = fonts.filter((u) => {
      const x = new URL(u);
      return x.origin !== here || !x.pathname.startsWith('/assets/');
    });
    ok(fonts.length > 0, lang + ': no font request seen, so the origin check proved nothing');
    ok(
      !foreign.length,
      lang + ': a font from outside /assets/ — ' + foreign.slice(0, 3).join(', ')
    );
    await ctx.close();
  }

  /* The Whole Message step at 360 px on the roll pages, where the picker holds a long chosen
     part («Проклятые предметы») on two lines. The other steps stay at 1180 px: the grips differ
     at 360 px. */
  for (const lang of ['ru', 'en']) {
    const { ctx, page, d } = await fresh({ width: 360, height: 900, lang });
    for (const hash of PAGES.filter((p) => p.startsWith('#/roll/'))) {
      await d.open(hash);
      await new Promise((r) => setTimeout(r, 300));
      const cut = await cutsOf(page);
      ok(
        !cut.length,
        hash + ' ' + lang + ' 360: a whole message is cut - ' + cut.slice(0, 3).join(', ')
      );
    }
    await ctx.close();
  }

  /* The check and the label share one center on each pressed switch, at both widths. */
  for (const lang of ['ru', 'en']) {
    for (const width of [360, 1180]) {
      const { ctx, page, d } = await fresh({ width, height: 900, lang });
      for (const s of SWITCHES) {
        await d.open(s.route, s.as ? { as: s.as } : {});
        if (s.as && lang === 'en') {
          await d.click('EN');
          await d.addressSettled();
        }
        const where = s.route + ' ' + lang + ' ' + width;
        if (s.sheet && width < 1000) await d.click(s.sheet[lang]);
        const got = await iconCentres(page, s.group[lang]);
        ok(
          !!got && got.length === 1,
          where + ': no pressed switch with a check in ' + s.group[lang]
        );
        for (const c of got ?? []) {
          ok(
            c.off <= 1,
            where + ': the check sits ' + c.off.toFixed(2) + ' px off «' + c.label + '»'
          );
        }
      }
      await ctx.close();
    }
  }

  /* The browser's text size, and at 360 px the text spacing of WCAG 1.4.12: each step grows
     with the root, no page scrolls sideways and no control or whole message is cut. */
  const PASSES = [
    { width: 360, root: 24 },
    { width: 1180, root: 24 },
    { width: 360, root: 16, spaced: true }
  ];
  for (const lang of ['ru', 'en']) {
    for (const { width, root, spaced } of PASSES) {
      const { ctx, page, d } = await fresh({ width, height: 900, lang });
      for (const hash of LARGE_TEXT) {
        await d.open(hash, { as: 'gm1' });
        if (spaced)
          await page.addStyleTag({
            content:
              '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; ' +
              'word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }'
          });
        else
          await page.evaluate((px) => {
            document.documentElement.style.fontSize = px + 'px';
          }, root);
        await new Promise((r) => setTimeout(r, 300));
        const where =
          hash + ' ' + lang + ' ' + width + (spaced ? ' spaced' : ' at a root size of 24 px');
        const got = await page.evaluate(() => {
          const wide = document.documentElement.clientWidth;
          return {
            over: document.documentElement.scrollWidth - wide,
            cut: [...document.querySelectorAll('button, a[href], input, select')]
              .filter((e) => {
                const r = e.getBoundingClientRect();
                const c = getComputedStyle(e);
                if (r.width < 2 || c.clipPath === 'inset(50%)' || c.position === 'absolute')
                  return false;
                return (
                  r.right > wide + 1 ||
                  (/^(BUTTON|A)$/.test(e.tagName) &&
                    c.overflow !== 'visible' &&
                    e.scrollWidth > e.clientWidth + 1)
                );
              })
              .map(
                (e) => e.tagName + '.' + e.className + ' ' + e.textContent.trim().slice(0, 24)
              )
          };
        });
        ok(got.over <= 0, where + ': a sideways scroll of ' + got.over + ' px');
        ok(!got.cut.length, where + ': a cut control - ' + got.cut.slice(0, 4).join(' | '));
        const cut = await cutsOf(page);
        ok(!cut.length, where + ': a whole message is cut - ' + cut.slice(0, 3).join(', '));
        const bad = await badType(page, root);
        ok(
          !bad.size.length,
          where + ': size outside the scale — ' + bad.size.slice(0, 3).join(', ')
        );
      }
      await ctx.close();
    }
  }

  await closeBrowser();
  console.log(
    rep.failed
      ? '\n' + rep.failed + ' FAILED'
      : '\ntypography (dist-test/): the self-hosted faces, three fonts and one scale across every page'
  );
  process.exit(rep.failed ? 1 : 0);
})();
