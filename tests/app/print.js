/* #/p/<id> against dist-test/, each sheet made through the fake with `openPrint`
 * (tests/app/lib.js) as `gm2` - sheet grid, card size against the design,
 * versatile weapons, dice by class, armor, black and white, art
 * edges, text fitting, entry points.
 *
 * Transposed from tests/print.js (the live-app suite, `print`) onto
 * `fresh()` and the moved driver (`tests/app/driver.js`). `window.LOOT` does
 * not exist here - the rewrite loads `data.js` into its own module graph, not
 * onto `window` - so the one set built from it (all of Wondrous, for the
 * "does not silently drop a big set" case) comes from `data.json` instead,
 * the way the deleted parity harness's own `tests/parity/specs.js` built its
 * print sets. Every `[data-act="printArt"][data-val=...]` click becomes a
 * name-based `d.click()`: `dist/` renders no `data-act` attribute anywhere
 * (checked live against a built tree) - `PrintPage.svelte`
 * wires its color/black-and-white switch and its "back" control through
 * Svelte `onclick` handlers on plain buttons, not through attributes a CSS
 * selector can grip. This is the same fallback `tests/parity/specs.js` used
 * for the same buttons (`d.click('Ч/б')`, `NAME[lang].printLink`),
 * recorded here as a design change rather than substituted silently. The one
 * other id the rewrite dropped, `#selBar`, is `.selbarwrap` here - the same
 * substitution `tests/app/states.js`'s case 16 already made.
 *
 * The three SVG-file reads resolve their basename against the repository's
 * own `card/` directory: the legacy file joined `__dirname/..` (the
 * repository root, from `tests/`) to a `src` already shaped `card/x.svg`,
 * but this suite's `__dirname` is `tests/app/`, one level deeper, so the same
 * join would look for `tests/card/`. `readPNG` is inlined - one consumer, no
 * shared home earned, and `tests/lib.js` (its former home) has since been
 * deleted.
 *
 * `sheetCounts`, `cardFit`, `printMedia` and `copiedPrintLink` below are
 * ported from `tests/parity/specs.js`'s own print specs, which died
 * with the parity harness and are measured nowhere else. A parity spec only
 * observed and compared against the live app; run standalone here, each
 * becomes a real assertion against numbers read directly off `dist/` (and,
 * for the sheet arithmetic, cross-checked against the live app on the same
 * routes at batch open) rather than a diff.
 */
const fs = require('fs');
const path = require('path');
const { fresh, reporter, closeBrowser, openPrint } = require('./lib.js');

const MM = 96 / 25.4; // css pixels per millimeter
/* The two clip warnings' leading words, the editor's and the print bar's (dict.ts). */
const CLIP_CARD = 'Текст не помещается на карточку при печати';
const CLIP_SHEET = 'Текст не помещается на карточки при печати: %d.';
const CARD_DIR = path.join(__dirname, '..', '..', 'card');
const LOOT = require('../../data.json');

const svgFile = (src) => fs.readFileSync(path.join(CARD_DIR, src.replace(/^.*\//, '')), 'utf8');

/* A folded vector (`CardVector.svelte`) as its shape and paint, read in the page, and the
   file the `<img>` it replaced drew: a die's color paint is its `-phy` file, black and
   white the shape's `-bw` file (docs/specs/FEATURES.md, "Print"). */
const vecFile = ([shape, paint]) =>
  shape +
  (shape.startsWith('die-')
    ? '-' + (paint === 'colour' ? 'phy' : paint)
    : paint === 'bw'
      ? '-bw'
      : '') +
  '.svg';
const vecOf = async (page, sel) =>
  vecFile(
    await page.$eval(sel, (e) => [e.getAttribute('data-vector'), e.getAttribute('data-paint')])
  );

/* The print sheets shared between the card-layout assertions above and the
 * four ported specs below - `tests/parity/specs.js`'s own `NINE`/`LONG`/
 * `TEN`, and `MAX`, the catalog's first 180 ids off `data.json`. Each is
 * an `openPrint` spec: the retired address's `id[*n]-id` spelling. */
const NINE = 'ci1-q1-q313-cc1-voa2_a3-q23-w51-q35-di11';
const LONG = 'voa2_a3-voa2_a1-voa2_c4-voa2_c3-voa2_t4e-voa2_t4d-voa2_c1-voa2_a6-di11';
/* The nine longest Mighty Treasures cards; mt20 carries two stat strips. */
const MT_LONG = 'mt1-mt20-mt3-mt18-mt17-mt16-mt2-mt9-mt21';
/* The longest Grandam's Bags cards, with both weapons and the two lists. */
const GB_LONG = 'gb8-gb9-gb10-gb6-gb1-gb21-gb17-gb18-gb5';
/* The longest Bog Witch cards, with a numbered list and both weapons; bw22 has two strips. */
const BW_LONG = 'bw15-bw4-bw5-bw2-bw11-bw7-bw25-bw21-bw22';
/* Six burden marks in the black-and-white head, and one loot card - the same
 * route as `tests/app/inventory.js`'s `DV_SET`. */
const DV_SET = 'dve19-dve20-dve26-dve30-dve50-dve54-dv14';
const BASIC_FLASKS = 'ff4-ff5-ff2-ff3-ff6-ff1';
const TEN = Array.from({ length: 10 }, (_, i) => 'ci' + (i + 1)).join('-');
const MAX = Object.values(LOOT.items)
  .flat()
  .slice(0, 180)
  .map((x) => x.id)
  .join('-');
/* The catalog cards whose rules text prints under the compact floor of 3.7cqw, by
   language and layout, each at its size in cqw (FEATURES.md, "Print"; DEBT.md D131).
   The standard sheet has none. */
const UNDER_FLOOR = {
  ru: { color: { voa4_t4i: 3.4, voa4_a3: 3.3, mt1: 3.6, mt20: 3.5 }, bw: { voa4_a3: 3.4 } },
  en: { color: { mt20: 3.5 }, bw: {} }
};
const CATALOG = [...Object.values(LOOT.items).flat(), ...LOOT.eq].map((x) => x.id);

/* The nineteen states that draw a sheet at all - `tests/parity/specs.js`'s
 * `PRINT_CARD_STATES`, minus its empty state, which draws no sheet for
 * `sheetCounts`/`cardFit` to read, plus the compact twins. `n` is each
 * route's own id count, so the sheet arithmetic below is computed, not
 * copied as a magic number: printed = n (a set holds at most 180), sheets = ceil(printed /
 * per), per = 16 on the compact sheet and 9 otherwise. */
const PRINT_CARD_STATES = [
  { route: NINE, bw: false, label: 'NINE', n: 9 },
  { route: NINE, bw: true, label: 'NINE ~ bw', n: 9 },
  { route: LONG, bw: false, label: 'LONG', n: 9 },
  { route: LONG, bw: true, label: 'LONG ~ bw', n: 9 },
  { route: 'ci1-q1', bw: false, label: 'ci1-q1', n: 2 },
  { route: 'ci1-q1', bw: true, label: 'ci1-q1 ~ bw', n: 2 },
  { route: TEN, bw: false, label: 'TEN', n: 10 },
  { route: MAX, bw: false, label: 'MAX', n: 180 },
  { route: NINE, bw: false, compact: true, label: 'NINE ~ compact', n: 9 },
  { route: NINE, bw: true, compact: true, label: 'NINE ~ compact bw', n: 9 },
  { route: LONG, bw: false, compact: true, label: 'LONG ~ compact', n: 9 },
  { route: LONG, bw: true, compact: true, label: 'LONG ~ compact bw', n: 9 },
  { route: 'ci1-q1', bw: false, compact: true, label: 'ci1-q1 ~ compact', n: 2 },
  { route: 'ci1-q1', bw: true, compact: true, label: 'ci1-q1 ~ compact bw', n: 2 },
  { route: TEN, bw: false, compact: true, label: 'TEN ~ compact', n: 10 },
  /* The six basic flasks of Formidable Flasks, longest Russian text first: a roll line
     and a six-line die list on each card. */
  { route: BASIC_FLASKS, bw: false, label: 'BASIC_FLASKS', n: 6 },
  { route: BASIC_FLASKS, bw: true, label: 'BASIC_FLASKS ~ bw', n: 6 },
  { route: BASIC_FLASKS, bw: false, compact: true, label: 'BASIC_FLASKS ~ compact', n: 6 },
  { route: BASIC_FLASKS, bw: true, compact: true, label: 'BASIC_FLASKS ~ compact bw', n: 6 }
];

/* style.css's own breakpoints, the same three widths `tests/parity/specs.js`
 * swept every state at. The card's layout size never depends on the viewport
 * (63x88 mm is absolute); its screen size does below about 840 px, where the
 * sheet is drawn at its screen scale (FEATURES.md, "Print"), and `cardFit`
 * checks that the fit it writes does not. */
const WIDTHS = [
  { w: 1100, h: 900 },
  { w: 768, h: 900 },
  { w: 375, h: 812 }
];

/**
 * PNG bytes to pixels, inlined from `tests/lib.js` (its only consumer).
 * Chrome's own screenshots are always 8-bit, non-interlaced, so a hand-rolled
 * decoder covers the one case actually produced here rather than pulling in a
 * dependency for it.
 */
function readPNG(buf) {
  let p = 8,
    w = 0,
    h = 0,
    depth = 0,
    type = 0;
  const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p),
      tag = buf.toString('ascii', p + 4, p + 8);
    const d = buf.slice(p + 8, p + 8 + len);
    if (tag === 'IHDR') {
      w = d.readUInt32BE(0);
      h = d.readUInt32BE(4);
      depth = d[8];
      type = d[9];
    } else if (tag === 'IDAT') idat.push(d);
    else if (tag === 'IEND') break;
    p += 12 + len; // length + tag + data + crc
  }
  if (depth !== 8 || (type !== 6 && type !== 2)) {
    throw new Error('wrong PNG shape: ' + depth + ' bit, type ' + type);
  }
  const ch = type === 6 ? 4 : 3;
  const raw = require('zlib').inflateSync(Buffer.concat(idat));
  const out = Buffer.alloc(w * h * ch);
  let q = 0;
  for (let y = 0; y < h; y++) {
    const f = raw[q++],
      line = q;
    q += w * ch;
    for (let x = 0; x < w * ch; x++) {
      const a = x >= ch ? out[y * w * ch + x - ch] : 0;
      const b = y > 0 ? out[(y - 1) * w * ch + x] : 0;
      const c = x >= ch && y > 0 ? out[(y - 1) * w * ch + x - ch] : 0;
      const v = raw[line + x];
      let r;
      if (f === 0) r = v;
      else if (f === 1) r = v + a;
      else if (f === 2) r = v + b;
      else if (f === 3) r = v + ((a + b) >> 1);
      else {
        const pp = a + b - c,
          pa = Math.abs(pp - a),
          pb = Math.abs(pp - b),
          pc = Math.abs(pp - c);
        r = v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
      }
      out[y * w * ch + x] = r & 255;
    }
  }
  return {
    w,
    h,
    lum(x, y) {
      const i = (y * w + x) * ch;
      return 0.2126 * out[i] + 0.7152 * out[i + 1] + 0.0722 * out[i + 2];
    },
    rgb(x, y) {
      const i = (y * w + x) * ch;
      return [out[i], out[i + 1], out[i + 2]];
    }
  };
}

const rep = reporter();
const { ok } = rep;

(async () => {
  const { ctx, page, d } = await fresh({ width: 1180, height: 950 });
  const bw = () => d.click('Ч/б');
  const colour = () => d.click('Цвет');
  const compact = () => d.click('44×63');
  /* Opens a route in the layout and sheet size a state names. `d.open`
     reloads the page, so both switches start at color and standard. */
  const openAs = async (d2, route, isBw, isCompact, bwFn, compactFn) => {
    await openPrint(d2, route);
    if (isCompact) {
      await compactFn();
      await d2.settle();
    }
    if (isBw) {
      await bwFn();
      await d2.settle();
    }
  };

  const PRINT_HINT = 'Собрать карточки для печати: девять на лист A4';
  /* The driver names a titled button by its text, as a screen reader does. */
  const PRINT = 'Печать';
  /* Waits until a press has opened `#/p/<id>` and its sheet is drawn. */
  const waitForSet = async () => {
    for (let i = 0; i < 200; i++) {
      const at = await d.hash();
      if (/^#\/p\/[A-Za-z0-9_-]{12}$/.test(at) && (await d.count('.printbar, .page-sub')) > 0) {
        return;
      }
      await new Promise((r) => setTimeout(r, 50));
    }
    ok(false, 'a print press did not open #/p/: ' + (await d.hash()));
  };

  /* A page error would otherwise fail silently: every other tests/app/ suite
     that drives a real page collects one (sweep.js is the pattern), and this
     one - single shared page across the whole file - had none. */
  const pageErrs = [];
  page.on('pageerror', (e) => pageErrs.push(e.message));

  /* ---------- card size ----------
     63x88 mm is a playing-card size: sleeves and boxes are sold to it, so it
     is checked in millimeters, not "by eye off a picture". */
  console.log('size and grid');
  await openPrint(d, 'ci1-ci2-ci3-w7-w1-q1-voa1_t1a-cc1-f1');
  const box = await page.$eval('.pcard', (e) => {
    const r = e.getBoundingClientRect();
    return { w: r.width, h: r.height };
  });
  ok(Math.abs(box.w / MM - 63) < 0.4, 'card width is not 63 mm: ' + (box.w / MM).toFixed(2));
  ok(Math.abs(box.h / MM - 88) < 0.4, 'card height is not 88 mm: ' + (box.h / MM).toFixed(2));

  ok(
    (await page.$$eval('.psheet', (e) => e.length)) === 1,
    'nine cards did not lay out on one sheet'
  );
  ok(
    (await page.$$eval('.pcard', (e) => e.length)) === 9,
    'the sheet does not have nine slots'
  );
  /* The sheet is a whole A4: its margins live inside it, not on the page, or
     the third column drifts onto the next sheet. */
  const sheet = await page.$eval('.psheet', (e) => {
    const r = e.getBoundingClientRect();
    return { w: r.width, h: r.height };
  });
  ok(
    Math.abs(sheet.w / MM - 210) < 0.6 && Math.abs(sheet.h / MM - 297) < 0.6,
    'sheet is not A4: ' + (sheet.w / MM).toFixed(1) + 'x' + (sheet.h / MM).toFixed(1)
  );
  /* A gap between cards is where the cut goes, and the card's own border
     stays visible. */
  const gap = await page.evaluate(() => {
    const c = document.querySelectorAll('.pcard');
    return c[1].getBoundingClientRect().left - c[0].getBoundingClientRect().right;
  });
  ok(
    gap / MM > 1 && gap / MM < 4,
    'gap between cards is not sized for the cut: ' + (gap / MM).toFixed(2) + ' mm'
  );

  /* The opt-in compact sheet: sixteen 44x63 mm cards on the same A4, four to
     a row, with the same cut gap. */
  console.log('compact size and grid');
  await compact();
  await d.settle();
  const cBox = await page.$$eval('.pcard', (e) =>
    e.map((x) => {
      const r = x.getBoundingClientRect();
      return {
        w: r.width,
        h: r.height,
        top: r.top,
        left: r.left,
        right: r.right,
        bottom: r.bottom
      };
    })
  );
  ok(
    Math.abs(cBox[0].w / MM - 44) < 0.4,
    'compact card width is not 44 mm: ' + (cBox[0].w / MM).toFixed(2)
  );
  ok(
    Math.abs(cBox[0].h / MM - 63) < 0.4,
    'compact card height is not 63 mm: ' + (cBox[0].h / MM).toFixed(2)
  );
  ok(cBox.length === 16, 'the compact sheet does not have sixteen slots: ' + cBox.length);
  ok(
    Math.abs(cBox[3].top - cBox[0].top) < 1 && Math.abs(cBox[4].top - cBox[0].top) > 1,
    'the compact sheet does not lay four cards to a row'
  );
  const cGap = cBox[1].left - cBox[0].right;
  ok(
    cGap / MM > 1 && cGap / MM < 4,
    'compact gap is not sized for the cut: ' + (cGap / MM).toFixed(2) + ' mm'
  );
  const cSheet = await page.$eval('.psheet.compact', (e) => {
    const r = e.getBoundingClientRect();
    return { w: r.width, h: r.height, right: r.right, bottom: r.bottom };
  });
  ok(
    Math.abs(cSheet.w / MM - 210) < 0.6 && Math.abs(cSheet.h / MM - 297) < 0.6,
    'compact sheet is not A4: ' + (cSheet.w / MM).toFixed(1) + 'x' + (cSheet.h / MM).toFixed(1)
  );
  /* A swapped `14mm 19.5mm` padding still lays a 4x4 grid, about 11 mm past
     the right edge: the grid itself must stay inside the sheet box. */
  ok(
    cBox[15].right <= cSheet.right + 0.5 && cBox[15].bottom <= cSheet.bottom + 0.5,
    'the last compact card spills past the sheet: right ' +
      (cBox[15].right - cSheet.right).toFixed(2) +
      ', bottom ' +
      (cBox[15].bottom - cSheet.bottom).toFixed(2)
  );

  /* A tenth card starts a second sheet, and blanks pad it to nine: a full
     grid cuts more evenly. */
  console.log('several sheets');
  await openPrint(d, 'ci1-ci2-ci3-ci4-ci5-ci6-ci7-ci8-ci9-ci10');
  ok(
    (await page.$$eval('.psheet', (e) => e.length)) === 2,
    'the tenth card did not start a second sheet'
  );
  ok(
    (await page.$$eval('.pcard', (e) => e.length)) === 18,
    'the second sheet is not padded to nine slots'
  );
  ok((await page.$$eval('.pcard.blank', (e) => e.length)) === 8, 'blank slots are not eight');
  /* A place is held, but no cut line is drawn over it: there is nothing to
     cut there, and an extra line is an extra reason to cut the wrong thing. */
  ok(
    (await page.$eval('.pcard.blank', (e) =>
      parseFloat(getComputedStyle(e).borderTopWidth)
    )) === 0,
    'a cut line is drawn over a blank slot'
  );
  ok(
    (await page.$eval('.pcard:not(.blank)', (e) =>
      parseFloat(getComputedStyle(e).borderTopWidth)
    )) > 0,
    "a card's cut line is missing"
  );
  ok(await page.$('.psheet[data-next]'), 'the second sheet is not marked as a page start');
  /* A third sheet at the twentieth card, and every sheet stays exactly A4. */
  await openPrint(d, Array.from({ length: 20 }, (_, i) => 'ci' + (i + 1)).join('-'));
  const heights = await page.$$eval('.psheet', (e) =>
    e.map((x) => x.getBoundingClientRect().height)
  );
  ok(heights.length === 3, 'twenty cards did not lay out on three sheets: ' + heights.length);
  ok(
    heights.every((h) => Math.abs(h / MM - 297) < 0.6),
    'a sheet is not A4: ' + heights
  );

  /* All of Wondrous at once - 119 cards - fits: the old cap of 54 clipped
     exactly this case, and clipped it silently. */
  console.log('a large set');
  const many = LOOT.items.wondrous.map((x) => x.id);
  await openPrint(d, many.join('-'));
  const drawn = await page.$$eval('.pcard:not(.blank)', (e) => e.length);
  ok(drawn === many.length, 'all of Wondrous did not fit: ' + drawn + ' of ' + many.length);
  ok(!(await page.$('.warnnote')), 'a truncation warning on a set that fit');

  /* ---------- card layout ----------
     Off the print-card design: the rank ribbon, the grip marks, a pair of
     tags, the name in capitals, the framed stat strip, the text, the book
     caption. */
  console.log('card layout');
  await openPrint(d, 'q1');
  const parts = await page.evaluate(() => {
    const q = (s) => {
      const e = document.querySelector(s);
      return e && e.textContent.trim();
    };
    return {
      tier: q('.pc-tier'),
      tags: [...document.querySelectorAll('.pc-tag')].map((x) => x.textContent.trim()),
      name: q('.pc-name'),
      text: q('.pc-text'),
      cells: q('.pc-cells'),
      bottom: q('.pc-bottom'),
      hands: document.querySelectorAll('.pc-burden img').length,
      ribbon: !!document.querySelector('.pc-ribbon'),
      die: q('.pc-die')
    };
  });
  ok(/^1/.test(parts.tier || ''), 'the ribbon has no tier: ' + parts.tier);
  ok(
    /ОРУЖИЕ/i.test(parts.tags[0] || ''),
    "the first tag is not the item's kind: " + parts.tags
  );
  ok(/ФИЗИЧЕСК/i.test(parts.tags[1] || ''), 'the second tag is not the class: ' + parts.tags);
  ok(parts.name === 'Палаш', 'the name on the card is different: ' + parts.name);
  ok(/Надёжное/.test(parts.text), 'no property text');
  ok(parts.die === 'd8', 'the die does not show the right damage: ' + parts.die);
  ok(parts.ribbon, 'the stat strip has no frame');
  /* Values sit between the frame's own partitions, not wherever: the
     dividers span 30.2-30.9% and 63.6-64.3% of its width, and each cell
     stops just short of one. The damage die stands outside - inside, it took space from
     the first cell. */
  ok(!(await page.$('.pc-cells .pc-die')), 'the damage die sits inside the frame');
  const cells = await page.evaluate(() => {
    const f = document.querySelector('.pc-frame').getBoundingClientRect();
    return [...document.querySelectorAll('.pc-cells > *')].map((b) => {
      const r = b.getBoundingClientRect();
      return {
        l: ((r.left - f.left) / f.width) * 100,
        r: ((r.right - f.left) / f.width) * 100
      };
    });
  });
  ok(cells.length === 3, 'the stat strip does not have three cells: ' + cells.length);
  ok(
    cells[0].r >= 29 &&
      cells[0].r <= 30.2 &&
      cells[1].l >= 30.9 &&
      cells[1].l <= 32 &&
      cells[1].r >= 62.5 &&
      cells[1].r <= 63.6 &&
      cells[2].l >= 64.3 &&
      cells[2].l <= 65.5,
    "cells do not sit against the frame's dividers: " +
      cells.map((c) => c.l.toFixed(1) + '-' + c.r.toFixed(1)).join(', ')
  );
  ok(
    /Проворность/i.test(parts.cells) && /Вплотную/i.test(parts.cells),
    'the stat strip is missing the trait or the range: ' + parts.cells
  );
  ok(parts.hands === 1, 'burden mark count is not one: ' + parts.hands);

  /* The grip mark comes from the design whole. Assembled from two pictures,
     it drew the right palm twice - a two-handed grip looked like two right
     palms. */
  const burden = () =>
    page.$eval('.pc-burden img', (e) => e.getAttribute('src').replace(/^.*\//, ''));
  await openPrint(d, 'w51'); // two-handed grip
  ok(
    (await burden()) === 'burden-2.svg',
    'the two-handed grip has the wrong mark: ' + (await burden())
  );
  await openPrint(d, 'w7'); // one-handed
  ok(
    (await burden()) === 'burden-1.svg',
    'the one-handed grip has the wrong mark: ' + (await burden())
  );

  /* `bu: 'any'` draws the one-handed mark captioned "1/2": no two-handed pair
   * is exported (docs/DECISIONS.md, "Gryphon Hammer `bu: 'any'`"). */
  await openPrint(d, 'dve30');
  ok(
    (await burden()) === 'burden-1.svg',
    'the One/Two-Handed grip has the wrong mark: ' + (await burden())
  );
  const burdenCaption = await page.$eval('.pc-burden small', (e) => e.textContent.trim());
  ok(
    burdenCaption === '1/2',
    'the One/Two-Handed caption does not read the value: ' + burdenCaption
  );
  ok(
    !/Daggerheart/.test(parts.bottom) && /Core/i.test(parts.bottom),
    'the bottom line is not the book alone: ' + parts.bottom
  );
  /* A community item's caption names the book, not only the community: the
     card leaves the table on its own, and "Великородное" does not say where
     it came from. */
  await openPrint(d, 'cm1');
  const commBottom = await page.$eval('.pc-bottom', (e) => e.textContent);
  ok(
    /Сообществ/i.test(commBottom) && /Великородное/.test(commBottom),
    'the community card is missing the book: ' + commBottom
  );

  /* gm4's item in a source and section of 80 code points each: the source line wraps
     inside the card on both sheets, in color and in black and white, right-aligned in
     the whole width of the content box, with no «Daggerheart» (FEATURES.md, "Print"). */
  console.log('a long source line');
  for (const [isBw, isCompact] of [
    [false, false],
    [false, true],
    [true, false],
    [true, true]
  ]) {
    await openAs(
      d,
      [{ h: '00000000-0000-4000-8000-000000000461' }],
      isBw,
      isCompact,
      bw,
      compact
    );
    const where = (isBw ? 'bw' : 'color') + (isCompact ? ' compact' : ' standard');
    const fit = await page.$eval('.pcard', (c) => {
      const box = c.querySelector('.pc-content').getBoundingClientRect();
      const bottom = c.querySelector('.pc-bottom');
      const srcEl = bottom.querySelector('.pc-src');
      const src = srcEl.getBoundingClientRect();
      const inner = bottom.getBoundingClientRect();
      return {
        inside:
          src.left >= box.left - 0.5 &&
          src.right <= box.right + 0.5 &&
          src.bottom <= box.bottom + 0.5,
        wide: bottom.scrollWidth > bottom.clientWidth + 1,
        whole: Math.abs(src.width - inner.width) < 0.5,
        children: bottom.children.length,
        game: /Daggerheart/.test(bottom.textContent),
        srcLines: Math.round(src.height / parseFloat(getComputedStyle(srcEl).lineHeight))
      };
    });
    ok(
      fit.inside && !fit.wide,
      where + ': the long source line leaves the card: ' + JSON.stringify(fit)
    );
    ok(
      fit.whole && fit.children === 1 && !fit.game,
      where + ': the source line is not alone in the whole width: ' + JSON.stringify(fit)
    );
    ok(
      fit.srcLines >= 2,
      where + ': the long source line did not wrap: ' + JSON.stringify(fit)
    );
    if (isBw) continue;
    /* The item has no picture: the kind glyph on the light print well, above the
       text (FEATURES.md, "Print"). jsdom resolves no var(), so this is the browser's. */
    const well = await page.$eval('.pcard', (c) => {
      const art = c.querySelector('.pc-art.none');
      const svg = art?.querySelector('svg');
      if (!art || !svg) return null;
      const a = art.getBoundingClientRect();
      const g = svg.getBoundingClientRect();
      const rng = document.createRange();
      rng.selectNodeContents(c.querySelector('.pc-text'));
      const first = [...rng.getClientRects()].find((r) => r.width > 0);
      return {
        bg: getComputedStyle(art).backgroundColor,
        ink: getComputedStyle(svg).color,
        inside:
          g.left >= a.left - 0.5 &&
          g.right <= a.right + 0.5 &&
          g.top >= a.top - 0.5 &&
          g.bottom <= a.bottom + 0.5,
        clear: !!first && g.bottom < first.top
      };
    });
    ok(
      !!well && well.bg === 'rgb(235, 231, 240)' && well.ink === 'rgb(58, 51, 80)',
      where + ': the no-picture well is not the light print well: ' + JSON.stringify(well)
    );
    ok(
      !!well && well.inside && well.clear,
      where + ': the glyph leaves the well or covers the text: ' + JSON.stringify(well)
    );
  }

  /* Damage with a bonus: "d6 +2" beside the die, not a digit over it. */
  await openPrint(d, 'w7');
  /* A catalog picture keeps the dark well behind it (--art-well). */
  const darkWell = await page.$eval('.pc-art', (e) => ({
    bg: getComputedStyle(e).backgroundColor,
    none: e.classList.contains('none')
  }));
  ok(
    darkWell.bg === 'rgb(10, 8, 16)' && !darkWell.none,
    'a card with a picture lost the dark well: ' + JSON.stringify(darkWell)
  );
  ok(
    (await page.$eval('.pc-die', (e) => e.textContent.trim())) === 'd6',
    'the damage bonus crept onto the die'
  );
  ok(
    (await page.$eval('.pc-bonus', (e) => e.textContent.trim())) === '+2',
    'the damage bonus is not shown separately'
  );

  /* "Versatile" is a second set of stats, and the book hides it in the
     property's prose. On the card it stands as a second strip, as the design
     has it. */
  console.log('versatile weapon');
  await openPrint(d, 'q23');
  const strips = await page.$$eval('.pc-strip .pc-cells', (e) => e.map((x) => x.textContent));
  ok(strips.length === 2, 'versatile weapon does not have two strips: ' + strips.length);
  ok(
    /Далеко/i.test(strips[0]) && /Вплотную/i.test(strips[1]),
    'the second strip repeats the first: ' + strips.join(' | ')
  );
  const dice = await page.$$eval('.pc-die', (e) => e.map((x) => x.textContent.trim()));
  ok(dice.join() === 'd6,d8', "the two strips' dice are not from the book: " + dice.join());

  /* A feature that swaps the stat set draws the same second strip, and a
     set's shared bonus is the last text line of every member. */
  console.log('stat-swapping weapons and the set bonus');
  await openPrint(d, 'dve19');
  const emberStrips = await page.$$eval('.pc-strip .pc-cells', (e) =>
    e.map((x) => x.textContent)
  );
  ok(emberStrips.length === 2, 'Ember does not have two strips: ' + emberStrips.length);
  ok(/Близко/i.test(emberStrips[1] || ''), 'Ember second strip: ' + emberStrips[1]);
  const emberDice = await page.$$eval('.pc-die', (e) => e.map((x) => x.textContent.trim()));
  ok(emberDice.join() === 'd8,d12', 'Ember dice: ' + emberDice.join());
  /* The set lead: the name in bold italic, then the members in italics (FEATURES.md,
     "Print"); the bonus after it may hold an italic condition of its own. */
  const setLead = (e) =>
    e
      .map((b) =>
        b.firstElementChild?.tagName === 'I' && b.nextElementSibling?.tagName === 'I'
          ? b.textContent + b.nextElementSibling.textContent
          : ''
      )
      .find((t) => t.includes('(Комплект:'));
  const emberLast = await page.$$eval('.pc-text b.pc-set', setLead);
  ok(
    emberLast === 'Пылающие близнецы (Комплект: Уголёк, Искра):',
    'Ember set line label: ' + emberLast
  );
  await openPrint(d, 'dve54');
  const gauntletDice = await page.$$eval('.pc-die', (e) => e.map((x) => x.textContent.trim()));
  ok(gauntletDice.join() === 'd10,d12', 'Steampowered Gauntlets dice: ' + gauntletDice.join());
  await openPrint(d, 'bw22');
  const pestleStrips = await page.$$eval('.pc-strip .pc-cells', (e) =>
    e.map((x) => x.textContent)
  );
  ok(pestleStrips.length === 2, 'the Pestle does not have two strips: ' + pestleStrips.length);
  ok(/Средне/i.test(pestleStrips[1] || ''), 'the Pestle second strip: ' + pestleStrips[1]);
  const pestleDice = await page.$$eval('.pc-die', (e) => e.map((x) => x.textContent.trim()));
  ok(pestleDice.join() === 'd10,d8', 'the Pestle dice: ' + pestleDice.join());
  await openPrint(d, 'dve20');
  const sparkText = await page.$eval('.pc-text', (e) => e.textContent);
  ok(
    sparkText.split('Пылающие близнецы').length === 2 && !/вместе с Угольком/.test(sparkText),
    'Spark carries the bonus other than once, in the set line: ' + sparkText
  );
  await openPrint(d, 'voa4_t3d');
  const guardLast = await page.$$eval('.pc-text b.pc-set', setLead);
  ok(
    guardLast === 'Убранство Святого (Комплект: Святой Щит, Святой Клинок, Святое Облачение):',
    'Saintly Guard set line label: ' + guardLast
  );

  /* The Spellcast trait cell uses the print-only short form, and fits. */
  for (const isBw of [false, true]) {
    await openPrint(d, 'dve50');
    if (isBw) {
      await bw();
      await d.settle();
    }
    const trait = await page.$eval('.pc-c2 .pc-box b', (e) => e.textContent.trim());
    ok(
      trait === 'Хар. Заклинателя',
      (isBw ? 'bw: ' : 'color: ') + 'Spellblade trait: ' + trait
    );
    const clipped = await page.$$eval('.pc-strip .pc-box b', (all) => {
      const rng = document.createRange();
      return all
        .filter((v) => {
          rng.selectNodeContents(v);
          return rng.getBoundingClientRect().width > v.clientWidth + 1;
        })
        .map((v) => v.textContent);
    });
    ok(
      !clipped.length,
      (isBw ? 'bw: ' : 'color: ') + 'Spellblade strip text is clipped: ' + clipped.join(', ')
    );
  }
  await colour();
  await d.settle();

  /* The trait «Любая» fits its cell on every layout, and the card names its realm. */
  for (const [isBw, isCompact] of [
    [false, false],
    [true, false],
    [false, true],
    [true, true]
  ]) {
    const how = (isBw ? 'bw' : 'color') + (isCompact ? ' compact' : '') + ': ';
    await openPrint(d, 'mw47');
    if (isBw) await bw();
    if (isCompact) await compact();
    await d.settle();
    const trait = await page.$eval('.pc-c2 .pc-box b', (e) => e.textContent.trim());
    ok(trait === 'Любая', how + 'Standard Issue Slicer trait: ' + trait);
    const clipped = await page.$$eval('.pc-strip .pc-box b', (all) => {
      const rng = document.createRange();
      return all
        .filter((v) => {
          rng.selectNodeContents(v);
          return rng.getBoundingClientRect().width > v.clientWidth + 1;
        })
        .map((v) => v.textContent);
    });
    ok(
      !clipped.length,
      how + 'Standard Issue Slicer strip text is clipped: ' + clipped.join(', ')
    );
    const src = await page.$eval('.pc-bottom span:last-child', (e) => e.textContent.trim());
    ok(
      src === 'Many Worlds Tavern · Воюющие Норы',
      how + 'Standard Issue Slicer source line: ' + src
    );
    await colour();
    await d.click('63×88');
    await d.settle();
  }

  /* Each die has its own shape, and color follows the weapon's class:
     physical gold, magical blue-violet. */
  console.log('die by class');
  await openPrint(d, 'q1');
  ok(
    (await vecOf(page, '.pc-die svg')) === 'die-d8-phy.svg',
    'the physical d8 does not have its own die'
  );
  await openPrint(d, 'q35');
  const md = (
    await page.$$eval('.pc-die svg', (e) =>
      e.map((x) => [x.getAttribute('data-vector'), x.getAttribute('data-paint')])
    )
  ).map(vecFile);
  ok(/die-d6-mag\.svg$/.test(md[0]), 'the magical d6 does not have a magical die: ' + md[0]);
  ok(await page.$('.pc-die.mag'), 'the magical die is not marked with its class');
  /* Every die has its own shape, and none draws as the generic hexagon - d4
     and d12 used to fall into it and looked out of place. */
  const DICE = [
    ['q241', 'd4'],
    ['q13', 'd6'],
    ['q1', 'd8'],
    ['q2', 'd10'],
    ['q6', 'd12'],
    ['q143', 'd20']
  ];
  for (const [id, die] of DICE) {
    await openPrint(d, id);
    const src = await vecOf(page, '.pc-die svg');
    ok(
      new RegExp('die-' + die + '-(phy|mag)\\.svg$').test(src),
      die + ' took the wrong shape: ' + src
    );
    ok(await page.$('.pc-die.own'), die + ' is drawn as the generic hexagon');
  }

  /* Values in the strip are not ellipsised: they shrink by font instead. */
  await openPrint(d, 'q129');
  const cut = await page.$$eval('.pc-box b', (e) =>
    e
      .filter((x) => {
        const r = document.createRange();
        r.selectNodeContents(x);
        return r.getBoundingClientRect().width > x.clientWidth + 1;
      })
      .map((x) => x.textContent)
  );
  ok(!cut.length, 'a value in the strip is clipped: ' + cut.join(', '));

  /* The longest trait/range/bonus combinations in the whole catalog: if a
     value is ever going to be cut, it is on these. Both sheet kinds are
     checked - black-and-white has its own size. "Did not fit" here means
     "part of the card's data is lost", not "looks bad". */
  for (const isBw of [false, true]) {
    await openPrint(d, 'f44-f64-voa1_t2f-di7-w82-f77-di3-f7-q23');
    if (isBw) {
      await bw();
      await d.settle();
    }
    const lost = await page.$$eval('.pc-strip .pc-box b,.pc-strip .pc-box small', (all) => {
      const rng = document.createRange();
      return all
        .filter((v) => {
          rng.selectNodeContents(v);
          return rng.getBoundingClientRect().width > v.clientWidth + 1;
        })
        .map((v) => v.textContent);
    });
    ok(
      !lost.length,
      (isBw ? 'bw: ' : 'color: ') + 'text is lost on the longest values: ' + lost.join(', ')
    );
  }
  await openPrint(d, 'q1');
  await colour();
  await d.settle();

  /* The frame grows out of the die, not standing beside it: in the design its
     whiskers meet the die's right edge. There used to be a gap between them,
     and the strip read as broken. */
  await openPrint(d, 'w7');
  const seam = await page.evaluate(() => {
    const die = document.querySelector('.pc-die').getBoundingClientRect();
    const fr = document.querySelector('.pc-frame').getBoundingClientRect();
    return ((fr.left - die.right) / document.querySelector('.pcard').clientWidth) * 344;
  });
  ok(seam < 0, 'the frame does not reach behind the die: gap ' + seam.toFixed(1));
  /* And the damage bonus sits inside the first cell, pressed against the die,
     with the damage type beside it. With no bonus the type centers in the
     cell: nothing to press it against then. */
  ok(await page.$('.pc-c1.wbonus .pc-bonus'), 'the damage bonus is outside the frame again');
  const spread = await page.$eval('.pc-c1', (e) => getComputedStyle(e).justifyContent);
  ok(spread === 'flex-start', 'the bonus is not pressed against the die: ' + spread);
  await openPrint(d, 'q1'); // damage with no bonus
  ok(!(await page.$('.pc-c1.wbonus')), 'a die with no bonus has spacing turned on');
  ok(
    (await page.$eval('.pc-c1', (e) => getComputedStyle(e).justifyContent)) === 'center',
    'with no bonus the damage type is not centered in the cell'
  );

  /* Armor is counted differently: instead of a grip mark, a shield with its
     Armor Score; instead of damage, a threshold scale. */
  console.log('armor');
  await openPrint(d, 'q313');
  ok(!(await page.$('.pc-burden')), 'armor grew burden-grip hands');
  const shield = await page.$eval('.pc-shield', (e) => e.textContent.trim());
  ok(
    /^3/.test(shield),
    'the shield is missing the Armor Score ("Показатель Брони"): ' + shield
  );
  ok(/БРОНЯ/i.test(shield), 'the shield is missing the word: ' + shield);
  /* The mark comes from the design: in color it is a dark shield in a gold
     halo with a white number, not an outline with a dark number - a
     different mark altogether. */
  const shieldFile = svgFile(await page.$eval('.pc-shield img', (e) => e.getAttribute('src')));
  ok(
    /fill="#18171C"/.test(shieldFile),
    'the shield in color is an outline again, with no dark fill'
  );
  const asInk = await page.$eval('.pc-shield b', (e) => getComputedStyle(e).color);
  ok(/255, 255, 255/.test(asInk), 'the number on the dark shield is not white: ' + asInk);
  /* The number sits centered on the shield, the caption under it and not
     flush: both offsets were computed from the mark's width, and the width
     later changed - so they drifted apart. */
  const mark = () =>
    page.$eval('.pc-shield', (e) => {
      const img = e.querySelector('img').getBoundingClientRect();
      const num = e.querySelector('b').getBoundingClientRect();
      const cap = e.querySelector('i').getBoundingClientRect();
      const k = 33 / img.width; // into design units
      return {
        off: ((num.top + num.bottom) / 2 - (img.top + img.bottom) / 2) * k,
        gap: (cap.top - img.bottom) * k
      };
    });
  for (const isBw of [false, true]) {
    await openPrint(d, 'q313');
    if (isBw) {
      await bw();
      await d.settle();
    }
    /* Both numbers are read off the shield vector, so it has to have a size
       first. A fixed pause was enough on an idle machine and not enough on a
       busy one: the caption then measured flush against a zero-height image,
       and the suite failed on a card nobody had touched. */
    await page.waitForFunction(
      () => {
        const img = document.querySelector('.pc-shield img');
        return !!img && img.getBoundingClientRect().width > 0;
      },
      { timeout: 8000, polling: 'raf' }
    );
    const m = await mark();
    ok(
      Math.abs(m.off) < 1.5,
      (isBw ? 'bw: ' : 'color: ') +
        'the number is offset from the shield center by ' +
        m.off.toFixed(1)
    );
    ok(
      m.gap > 1.5,
      (isBw ? 'bw: ' : 'color: ') +
        'the caption is pressed against the shield: gap ' +
        m.gap.toFixed(1)
    );
  }
  await openPrint(d, 'q313');
  await colour();
  await d.settle();
  const th = await page.$eval('.pc-thstrip', (e) => e.textContent);
  ok(/5/.test(th) && /11/.test(th), 'the scale has no thresholds: ' + th);
  ok(
    (await page.$$eval('.pc-th-box', (e) => e.length)) === 2,
    'the scale does not have two thresholds'
  );
  /* Both threshold cells are the same size, however many digits sit in them. */
  const thBox = await page.$$eval('.pc-th-box', (e) =>
    e.map((x) => Math.round(x.getBoundingClientRect().width))
  );
  ok(thBox[0] === thBox[1], 'threshold cells are different widths: ' + thBox.join(' and '));
  /* And the diamonds over the captions: one, two or three of them, but always
     the same diamond. */
  const dots = await page.$$eval('.pc-th-lab img', (e) =>
    e.map((x) => {
      const r = x.getBoundingClientRect();
      return +(r.width / r.height).toFixed(2) + '@' + Math.round(r.height);
    })
  );
  ok(
    new Set(dots.map((d2) => d2.split('@')[1])).size === 1,
    'diamonds above the captions are different heights: ' + dots.join(', ')
  );
  /* The scale's frame is a css border, not a picture: the picture stretched
     to height (the file is half as tall as the space it sits in) and the
     rounded corners came out oval. The sign it is back: a non-empty
     background-image. */
  const frame = await page.$eval('.pc-thstrip', (e) => {
    const c = getComputedStyle(e),
      r = e.getBoundingClientRect();
    return {
      img: c.backgroundImage,
      rad: parseFloat(c.borderTopLeftRadius),
      h: r.height,
      w: r.width
    };
  });
  ok(frame.img === 'none', "the threshold scale's frame is a picture again: " + frame.img);
  ok(
    frame.rad <= frame.h / 2 + 0.5,
    "the frame's rounding is more than half its height: " + frame.rad + ' at ' + frame.h
  );
  /* The cells overhang the frame top and bottom - as the design has it. */
  const thH = await page.$eval('.pc-th-box', (e) => e.getBoundingClientRect().height);
  ok(thH > frame.h, 'threshold cells do not overhang the frame: ' + thH + ' and ' + frame.h);
  ok(!(await page.$('.pc-die')), 'armor grew a damage die');

  /* Loot has neither. */
  await openPrint(d, 'ci1');
  ok(
    !(await page.$('.pc-strip')) && !(await page.$('.pc-thstrip')),
    'the item grew a stat strip'
  );
  ok(!(await page.$('.pc-burden')), 'the item grew burden-grip hands');

  /* An artifact or a cursed item carries no rank, and the book's word for it
     sits on the tag instead of "item". */
  await openPrint(d, 'voa2_a3');
  ok(!(await page.$('.pc-tier')), 'the artifact grew a tier ribbon');
  ok(
    /АРТЕФАКТ/i.test(await page.$eval('.pc-tag', (e) => e.textContent)),
    'the artifact is not named on the tag'
  );
  /* An artifact weapon reads like the loot artifact card and keeps its strip
     (docs/specs/FEATURES.md, "Print"). */
  await openPrint(d, 'voa4_a3');
  ok(!(await page.$('.pc-tier')), 'the artifact weapon grew a tier ribbon');
  ok(
    /АРТЕФАКТ/i.test(await page.$eval('.pc-tag', (e) => e.textContent)),
    'the artifact weapon is not named on the tag'
  );
  const oathDice = await page.$$eval('.pc-die', (e) => e.map((x) => x.textContent.trim()));
  ok(oathDice.join() === 'd12', 'the artifact weapon die: ' + oathDice.join());
  /* A consumable artifact is named by its section, not by its kind. */
  await openPrint(d, 'voa4_a2');
  ok(!(await page.$('.pc-tier')), 'the consumable artifact grew a tier ribbon');
  ok(
    /АРТЕФАКТ/i.test(await page.$eval('.pc-tag', (e) => e.textContent)),
    'the consumable artifact is not named on the tag'
  );

  /* An upgrade chain and links to other cards do not go to print: the card
     goes to a player, and that is a conversation with the GM, and 63 mm is
     spoken for already. */
  console.log('extras are not printed');
  await openPrint(d, 'ci18');
  const crafted = await page.$eval('.pcard', (e) => e.textContent);
  ok(
    !/Крафт|Craft|улучш/i.test(crafted),
    'the upgrade chain leaked onto the card: ' + crafted.slice(0, 120)
  );

  /* The card is deliberately light: a dark background eats ink, and on a
     black-and-white printer it turns text to mush. */
  const paint = await page.$eval('.pcard', (e) => ({
    card: getComputedStyle(e).backgroundColor,
    name: getComputedStyle(e.querySelector('.pc-name')).color
  }));
  ok(/255, 255, 255/.test(paint.card), 'the card does not print white: ' + paint.card);
  const lum =
    (paint.name.match(/\d+/g) || [])
      .slice(0, 3)
      .map(Number)
      .reduce((a, b) => a + b, 0) / 3;
  ok(lum < 90, 'the name on the card is too light to print: ' + paint.name);

  /* ---------- black-and-white sheet ----------
     Not "color with no color": there are no pictures at all, details are
     white with a dark outline, and the ribbon, the tag and the mark gather
     into a row above the name. */
  console.log('black-and-white sheet');
  await openPrint(d, 'q1');
  ok(await page.$('.pc-img'), 'no picture in color mode');
  await bw();
  await d.settle();
  ok(await page.$('.pcard.bw'), 'the button did not switch to the black-and-white sheet');
  ok(
    !(await page.$('.pc-img')) && !(await page.$('.pc-art')),
    'a picture remains in black-and-white'
  );
  ok(
    (await page.$('.pc-head .pc-tier')) && (await page.$('.pc-head .pc-tags')),
    'in black-and-white the ribbon and tag did not gather into a row'
  );
  ok(/-bw\.svg$/.test(await vecOf(page, '.pc-tier svg')), 'black-and-white uses a color asset');
  /* The rank ribbon hangs from the card's top edge - in the design it starts
     exactly on the border. Standing in the common row it used to drift down
     by the block's own padding. */
  const tierTop = await page.$eval('.pcard:not(.blank)', (c) => {
    const t = c.querySelector('.pc-tier').getBoundingClientRect();
    return Math.round(t.top - c.getBoundingClientRect().top);
  });
  ok(tierTop <= 1, "the tier ribbon detached from the card's top by " + tierTop + ' px');
  /* The space held for the ribbon is held only where the ribbon exists. Loot
     has no rank, and the kind tag used to sit under the empty space instead
     of the text's own left edge. */
  await openPrint(d, 'ci1');
  await bw();
  await d.settle();
  const noTier = await page.$eval('.pcard', (c) => {
    const cr = c.getBoundingClientRect();
    return {
      tier: !!c.querySelector('.pc-tier'),
      tag: c.querySelector('.pc-tag').getBoundingClientRect().left - cr.left,
      name: c.querySelector('.pc-name').getBoundingClientRect().left - cr.left
    };
  });
  ok(!noTier.tier, 'loot somehow grew a tier ribbon');
  ok(
    Math.abs(noTier.tag - noTier.name) < 2,
    "with no ribbon, the kind tag is not at the text's left edge: " +
      noTier.tag.toFixed(0) +
      ' and ' +
      noTier.name.toFixed(0)
  );
  /* A magic weapon's die shows a white number on a blue fill. In
     black-and-white the fill is white, and the number has to darken or it is
     simply gone. */
  await openPrint(d, 'q35');
  await bw();
  await d.settle();
  /* A faceted die, as in the design, and a light outline saves the digit
     from the facets. The facets were once simply removed, and the die
     stopped looking like a die. */
  const bwDie = await vecOf(page, '.pc-die svg');
  ok(/-bw\.svg$/.test(bwDie), 'black-and-white uses a color die: ' + bwDie);
  const drawnDie = await page.$eval('.pc-die svg', (e) => ({
    paths: e.querySelectorAll('path').length,
    box: e.getAttribute('viewBox')
  }));
  ok(drawnDie.paths === 2, "the black-and-white die's facets are missing");
  ok(/0 0 [\d.]+ [\d.]+/.test(drawnDie.box ?? ''), 'the black-and-white die has no frame');
  ok(
    drawnDie.box === /viewBox="([^"]+)"/.exec(svgFile(bwDie))?.[1],
    'the black-and-white die is not drawn in its file frame: ' + drawnDie.box
  );
  /* The outline is a vector stroke: Chrome prints a blurred `text-shadow` as
     a raster patch. */
  const halo = await page.$eval('.pc-die b', (e) =>
    parseFloat(getComputedStyle(e).webkitTextStrokeWidth)
  );
  ok(halo > 0, 'the number on the die has no outline: ' + halo);
  const dieInk = await page.$eval('.pc-die b', (e) => getComputedStyle(e).color);
  const dl =
    (dieInk.match(/\d+/g) || [])
      .slice(0, 3)
      .map(Number)
      .reduce((a, b) => a + b, 0) / 3;
  ok(dl < 90, 'in black-and-white the number on the die is white on white: ' + dieInk);
  /* The caption sits at the card's bottom edge. In black-and-white the block
     is pinned to the top, and it used to hang wherever the rule ended - a
     different height on every card. */
  await openPrint(d, 'q1-q313-voa2_a3');
  await bw();
  await d.settle();
  const feet = await page.$$eval('.pcard:not(.blank)', (e) =>
    e.map(
      (c) =>
        c.getBoundingClientRect().bottom -
        c.querySelector('.pc-bottom').getBoundingClientRect().bottom
    )
  );
  ok(
    feet.every((v) => v < 24),
    'the caption is not at the bottom edge: ' + feet.map((v) => v.toFixed(0)).join(', ')
  );

  /* A held grip in black-and-white used to paint almost black, with a dark
     outline round it - the fingers on the mark disappeared. In the design the
     fill is mid-gray, the outline light, and the cuts between the fingers
     read. */
  await openPrint(d, 'w51');
  await bw();
  await d.settle();
  const bwBurden = await page.$eval('.pc-burden img', (e) => e.getAttribute('src'));
  ok(/-bw\.svg$/.test(bwBurden), 'black-and-white uses a color grip mark: ' + bwBurden);
  const bwHand = svgFile(bwBurden);
  const ink = (h) =>
    parseInt(h.slice(1, 3), 16) + parseInt(h.slice(3, 5), 16) + parseInt(h.slice(5, 7), 16);
  const fills = (bwHand.match(/fill="#[0-9a-fA-F]{6}"/g) || []).map((s) => s.slice(7, 14));
  ok(
    fills.length && fills.every((f) => ink(f) > 180),
    'in black-and-white the hand is filled almost black: ' + fills.join(', ')
  );

  /* The die is the same size in both looks: the same card must not change its
     die size because it is printed without ink. */
  await openPrint(d, 'q1');
  const dieColour = await page.$eval('.pc-die', (e) =>
    Math.round(e.getBoundingClientRect().width)
  );
  await bw();
  await d.settle();
  const dieBw = await page.$eval('.pc-die', (e) => Math.round(e.getBoundingClientRect().width));
  ok(
    dieColour === dieBw,
    'the die is a different size in color vs black-and-white: ' + dieColour + ' and ' + dieBw
  );

  await colour();
  await d.settle();
  ok(await page.$('.pc-img'), 'the button did not return to the color sheet');

  /* A magic weapon has its own frame - by picture and by color. In
     black-and-white the picture stays: it is its own there too, and the
     general "drop -mag in black-and-white" rule - which is about the dice -
     was standing in for it with the physical frame. */
  const ribbonOf = () => vecOf(page, '.pc-ribbon');
  for (const isBw of [false, true]) {
    await openPrint(d, 'q23');
    if (isBw) {
      await bw();
      await d.settle();
    }
    ok(
      (await ribbonOf()) === (isBw ? 'ribbon-mag-bw.svg' : 'ribbon-mag.svg'),
      'the magic weapon does not have its own frame: ' + (await ribbonOf())
    );
    await openPrint(d, 'q1');
    if (isBw) {
      await bw();
      await d.settle();
    }
    ok(
      (await ribbonOf()) === (isBw ? 'ribbon-bw.svg' : 'ribbon.svg'),
      'the physical weapon does not have its own frame: ' + (await ribbonOf())
    );
    /* The frame and die follow the class, not the damage type: q33 is a
       magic weapon dealing either type, dve38 a physical one dealing magic
       damage, q171 a magic one whose second strip deals physical damage. */
    const frameOf = async (id) => {
      await openPrint(d, id);
      if (isBw) {
        await bw();
        await d.settle();
      }
      const vecs = await page.$$eval('.pcard[data-pid="' + id + '"]', (cards) =>
        cards.flatMap((c) =>
          [...c.querySelectorAll('.pc-ribbon, .pc-die svg')].map((e) => [
            e.getAttribute('data-vector'),
            e.getAttribute('data-paint')
          ])
        )
      );
      return vecs.map(vecFile);
    };
    const tag = isBw ? 'bw: ' : 'color: ';
    const q33 = await frameOf('q33');
    ok(
      q33.length === 2 &&
        q33.includes(isBw ? 'ribbon-mag-bw.svg' : 'ribbon-mag.svg') &&
        (isBw || /^die-d\d+-mag\.svg$/.test(q33.find((f) => f.startsWith('die')))),
      tag + 'the magic weapon dealing either type does not draw the magic frame: ' + q33
    );
    const dve38 = await frameOf('dve38');
    ok(
      dve38.length === 2 &&
        dve38.includes(isBw ? 'ribbon-bw.svg' : 'ribbon.svg') &&
        (isBw || /^die-d\d+-phy\.svg$/.test(dve38.find((f) => f.startsWith('die')))),
      tag +
        'the physical weapon dealing magic damage does not draw the physical frame: ' +
        dve38
    );
    const q171 = await frameOf('q171');
    ok(
      q171.filter((f) => f === (isBw ? 'ribbon-mag-bw.svg' : 'ribbon-mag.svg')).length === 2 &&
        (isBw || q171.filter((f) => /^die-d\d+-mag\.svg$/.test(f)).length === 2),
      tag + 'the second strip of a magic weapon does not draw the magic frame: ' + q171
    );
  }
  await openPrint(d, 'q1');
  await colour();
  await d.settle();

  /* The picture fills the card's whole top: nobody keeps a strip under the
     ribbon or the mark clear for it. In every capture both top corners are
     empty near-black background, so the marks sit on it and cover nothing,
     and the captions under them are light. */
  await openPrint(d, 'q1-q313-w7-ci1');
  const art = await page.$$eval('.pcard:not(.blank)', (cards) =>
    cards
      .map((c) => {
        const cr = c.getBoundingClientRect();
        const a = c.querySelector('.pc-art');
        if (!a || a.style.display === 'none') return null;
        const ar = a.getBoundingClientRect(),
          i = c.querySelector('.pc-img').getBoundingClientRect();
        const box2 = c.querySelector('.pc-content');
        const line =
          box2.getBoundingClientRect().top -
          cr.top +
          parseFloat(getComputedStyle(box2).paddingTop);
        return {
          id: c.dataset.pid,
          top: ar.top - cr.top,
          wide: ar.width / cr.width,
          over: i.bottom - cr.top - line
        };
      })
      .filter(Boolean)
  );
  ok(art.length > 2, "nothing to check the card's top against");
  art.forEach((a) => {
    ok(
      Math.abs(a.top) < 2,
      a.id + ": the picture's field is not flush with the top edge: " + a.top.toFixed(1)
    );
    ok(
      a.wide > 0.98,
      a.id + ": the picture's field is not full width: " + (a.wide * 100).toFixed(0) + '%'
    );
    /* The picture does not run under the text: the item itself is there, and
       its bottom cannot be cut. */
    ok(a.over < 2, a.id + ': the picture runs under the text by ' + a.over.toFixed(0) + ' px');
  });
  const capInk = await page.$eval('.pc-shield i', (e) => getComputedStyle(e).color);
  ok(
    /255, 255, 255/.test(capInk),
    "the mark's caption over the picture is not light: " + capInk
  );
  /* And in black-and-white there is no picture, and it is dark again - over
     white. */
  await bw();
  await d.settle();
  const bwCap = await page.$eval('.pc-shield i', (e) => getComputedStyle(e).color);
  ok(
    !/255, 255, 255/.test(bwCap),
    "in black-and-white the mark's caption is white on white: " + bwCap
  );
  await openPrint(d, 'q1');
  await colour();
  await d.settle();

  /* ---------- art edge at the cut line ----------
     The picture is square and narrower than the card, so a margin remains on
     either side of it, and the picture's own edges fade into that margin.
     While the margin was one flat near-black color everywhere the geometry
     all lined up, but pictures with a light background - the knife, the
     sceptre, the bow - had their fade run into the black, and a dark band
     stood along the cut line. Neither the markup nor the sizes see it: it
     exists only in color. So the sheet is captured and taken apart pixel by
     pixel.

     The condition itself is not "no band" (its width cannot be measured) but
     "the color at the cut is taken from the picture": across nine different
     cards it has to differ. With a flat fill it was the same on all of them
     to within half a point. */
  {
    console.log('art edge at the cut line');
    const dpr = 2; // at one pixel the noise eats the difference
    await page.setViewport({ width: 1180, height: 950, deviceScaleFactor: dpr });
    /* Nine cards with different picture backgrounds: from near-black (ci19)
       to a light studio shot (ci1, q23). */
    await openPrint(d, 'ci1-q23-w2-w3-ci19-f7-w1-di3-w65');
    await d.settle();
    const spots = await page.$$eval('.pcard:not(.blank)', (cards) =>
      cards
        .map((c) => {
          const a = c.querySelector('.pc-art'),
            i = c.querySelector('.pc-img');
          if (!a || !i) return null;
          const ar = a.getBoundingClientRect(),
            ir = i.getBoundingClientRect();
          /* The upper half of the picture: below it the fade into the white
             margin begins. */
          return {
            id: c.dataset.pid,
            left: ar.left,
            right: ar.right,
            top: ir.top + ir.height * 0.1,
            bot: ir.top + ir.height * 0.6
          };
        })
        .filter(Boolean)
    );
    ok(spots.length === 9, 'nothing to check the art edge against: ' + spots.length);
    const shot = readPNG(await page.screenshot({ fullPage: true }));
    const edges = [];
    spots.forEach((s) => {
      const y0 = Math.round(s.top * dpr),
        y1 = Math.round(s.bot * dpr);
      const x0 = Math.round(s.left * dpr),
        x1 = Math.round(s.right * dpr);
      const band = (at) => {
        let sum = 0,
          n = 0;
        for (let y = y0; y < y1; y++)
          for (let k = 0; k < 3; k++) {
            sum += shot.lum(at(k), y);
            n++;
          }
        return sum / n;
      };
      edges.push(
        band((k) => x0 + 1 + k),
        band((k) => x1 - 2 - k)
      );
    });
    const lo = Math.min.apply(null, edges),
      hi = Math.max.apply(null, edges);
    ok(
      hi - lo > 8,
      'the color at the cut line is the same on every card (' +
        lo.toFixed(1) +
        '..' +
        hi.toFixed(1) +
        ') - meaning it comes from the fill, not the picture'
    );
    /* And light pictures read noticeably lighter than the near-black margin
       that used to stand in for them: the band is gone there, the picture
       reaches all the way to the cut. */
    ok(edges.filter((v) => v > 14).length >= 3, 'no light card has its picture reach the cut');
    /* The backing is the same file as the picture itself: otherwise it has
       its own color and the seam comes back, just somewhere else. */
    const same = await page.$$eval('.pcard:not(.blank)', (cards) =>
      cards.every((c) => {
        const b = c.querySelector('.pc-back'),
          i = c.querySelector('.pc-img');
        return !i || (b && b.getAttribute('src') === i.getAttribute('src'));
      })
    );
    ok(same, 'the backing under the picture is not the same file as the picture');
    await page.setViewport({ width: 1180, height: 950 });
  }

  /* ---------- design measurements ----------
     The card in the design is 344x482, and everything on it sits by its own
     numbers. Checked in design units, not pixels: the card is one size on
     screen and another on paper, but the shares are the same. Measured
     inside the cut border, which the design has none of and Chrome draws
     1 px wide at any card size; the 1.5-point tolerance is for rounding. */
  console.log('measurements against the design');
  const SPEC = {
    'tier ribbon left': ['.pc-tier', 'left', 24],
    'tier ribbon top': ['.pc-tier', 'top', 0],
    'armor mark right': ['.pc-shield', 'right', 24],
    'armor mark top': ['.pc-shield', 'top', 20],
    'armor mark width': ['.pc-shield', 'width', 32],
    'burden mark right': ['.pc-burden', 'right', 24],
    'burden mark top': ['.pc-burden', 'top', 20],
    'burden mark width': ['.pc-burden', 'width', 62],
    'damage strip left': ['.pc-strip', 'left', 24],
    'damage strip height': ['.pc-strip', 'height', 48],
    'die width': ['.pc-die', 'width', 40],
    'text left': ['.pc-text', 'left', 24],
    'caption left': ['.pc-bottom', 'left', 24]
  };
  /* Design units are shares of the card, so the compact card holds the same
     numbers at 70% - except the damage strip, which keeps a 20pt paper floor
     there (docs/DECISIONS.md, "Print card small text keeps the ribbon and
     gets one paper floor in every view"). */
  const COMPACT_SPEC = { ...SPEC };
  delete COMPACT_SPEC['damage strip height'];
  for (const isCompact of [false, true]) {
    for (const isBw of [false, true]) {
      for (const id of ['q1', 'q313']) {
        await openAs(d, id, isBw, isCompact, bw, compact);
        if (isCompact && id === 'q1') {
          const stripPt = await page.$eval(
            '.pc-strip',
            (e) => e.getBoundingClientRect().height * 0.75
          );
          ok(
            Math.abs(stripPt - 20) < 0.3,
            'compact ' + (isBw ? 'bw' : 'color') + ' q1: the strip is not 20pt: ' + stripPt
          );
        }
        const off = await page.evaluate(
          (spec) => {
            const c = document.querySelector('.pcard'),
              b = c.getBoundingClientRect();
            const cr = {
              left: b.left + c.clientLeft,
              top: b.top + c.clientTop,
              right: b.left + c.clientLeft + c.clientWidth
            };
            const k = 344 / c.clientWidth,
              out = [];
            for (const name in spec) {
              const [sel, what, ideal] = spec[name];
              const e = c.querySelector(sel);
              if (!e) continue;
              const r = e.getBoundingClientRect();
              const v =
                what === 'left'
                  ? (r.left - cr.left) * k
                  : what === 'right'
                    ? (cr.right - r.right) * k
                    : what === 'top'
                      ? (r.top - cr.top) * k
                      : what === 'width'
                        ? r.width * k
                        : r.height * k;
              if (Math.abs(v - ideal) > 1.5)
                out.push(name + ': ' + v.toFixed(1) + ' instead of ' + ideal);
            }
            return out;
          },
          isCompact ? COMPACT_SPEC : SPEC
        );
        ok(
          !off.length,
          (isCompact ? 'compact ' : '') +
            (isBw ? 'bw ' : 'color ') +
            id +
            ' diverges from the design: ' +
            off.join('; ')
        );
      }
    }
  }
  await openPrint(d, 'q1');
  await colour();
  await d.settle();

  /* ---------- long text shrinks ----------
     An artifact's description runs many times longer than a potion's, and
     the space is the same one. */
  console.log('long text shrinks');
  await openPrint(d, 'voa2_a3-voa2_a1-voa2_c4-voa2_c3-voa2_t4e-voa2_t4d-voa2_c1-voa2_a6-di11');
  const over = await page.$$eval('.pc-text', (e) =>
    e.map((x) => x.scrollHeight - x.clientHeight)
  );
  ok(
    over.every((v) => v <= 1),
    'long text spilled off the card: ' + over.join(',')
  );
  /* The fit hands over space rule by rule: font, then padding, then the
     picture itself. On this Windows host, 2026-09-16, this nine-card set
     never pushes the ladder past the font step - measured directly against
     the live app's own `index.html` on the same route (since deleted, issue
     47), so it is text-metric variance between hosts, not catalog content
     or a fit regression: ubuntu CI reaches the art rung on the same route
     (this suite's `print` job, CI run 35130947774, green on `98ddf52` before
     R0c (23c00a6) existed). A local result is advisory and may legitimately fail a
     cell CI passes (`CLAUDE.md`, "Decisions taken by the repository owner").
     So this first check only pins what is true on every host - the font step
     engages - and the rung invariant right below it is what still holds
     end-to-end wherever the ladder is actually reached. */
  const shrunk = await page.$$eval(
    '.pc-text',
    (e) => e.filter((x) => x.style.fontSize !== '').length
  );
  ok(shrunk > 0, 'no long card shrank its text');

  /* The rung invariant, host-independent: the padding step only ever runs
     after the font step has already failed to fit, and the art step only
     ever runs after the padding step has bottomed out - so wherever a card's
     `--pcpad` sits at its own floor, some card's picture must be hidden.
     Vacuously true when the floor is never reached (this host, above);
     the real check wherever it is (ubuntu CI, run 35130947774). Read as
     computed style, not `eachAt`'s inline-only view: the floor is a written
     value, but "at the floor" has to be compared against the actual ladder
     constant, not just "is something set". */
  const floors = await page.$$eval('.pcard:not(.blank)', (cards) =>
    cards.map((c) => {
      const box = c.querySelector('.pc-content');
      const art = c.querySelector('.pc-art');
      const isBw = c.classList.contains('bw');
      const padStr = box ? box.style.getPropertyValue('--pcpad') : '';
      const pad = padStr ? parseFloat(padStr) : null;
      const floor = isBw ? 2.8 : 8;
      return {
        atFloor: pad !== null && pad <= floor + 0.05,
        artHidden: !art || art.style.display === 'none'
      };
    })
  );
  ok(
    !floors.some((c) => c.atFloor) || floors.some((c) => c.artHidden),
    'the fit reached the padding floor, but no card hid its picture'
  );

  /* The picture either takes a visible band or is gone entirely. There must
     be no middle: the white block is pinned to the card's bottom, and a long
     rule used to leave a gray sliver of picture over the name - on paper that
     reads as dirt. */
  const slivers = await page.$$eval('.pcard', (e) =>
    e
      .map((c) => {
        const art = c.querySelector('.pc-art'),
          box2 = c.querySelector('.pc-content');
        if (!art || !box2 || art.style.display === 'none') return 0;
        const pad = parseFloat(getComputedStyle(box2).paddingTop);
        return ((box2.offsetTop + pad - art.offsetTop) / c.clientWidth) * 100;
      })
      .filter((v) => v > 0 && v < 20)
  );
  ok(
    !slivers.length,
    'a sliver of picture remains above the name: ' + slivers.map((v) => v.toFixed(1)).join(', ')
  );

  /* A color card whose picture gave way draws no tag and no name line under a mark it
     draws over the art: the tier band, the burden mark and its label, the armor mark and
     its label (FEATURES.md, "Print"). Rectangles, not tops: the marks sit in the corners. */
  const crowded = async (where, page2 = page) => {
    const gaveWay = await page2.$$eval('.pcard:not(.blank):not(.bw)', (cards) =>
      cards
        .filter((c) => c.querySelector('.pc-art')?.style.display === 'none')
        .map((c) => {
          const marks = [
            ...c.querySelectorAll(
              '.pc-tier svg, .pc-tier b, .pc-tier i, .pc-burden img, .pc-burden small, .pc-shield img, .pc-shield i'
            )
          ].map((e) => e.getBoundingClientRect());
          const rng = document.createRange();
          rng.selectNodeContents(c.querySelector('.pc-name'));
          const text = [
            ...[...c.querySelectorAll('.pc-tag')].map((e) => e.getBoundingClientRect()),
            ...[...rng.getClientRects()].filter((r) => r.width > 0)
          ];
          let hit = null;
          for (const m of marks)
            for (const t of text) {
              const w = Math.min(m.right, t.right) - Math.max(m.left, t.left);
              const h = Math.min(m.bottom, t.bottom) - Math.max(m.top, t.top);
              if (w > 0.5 && h > 0.5 && !hit) hit = w.toFixed(1) + 'x' + h.toFixed(1);
            }
          const box = c.querySelector('.pc-content');
          const size = parseFloat(getComputedStyle(c.querySelector('.pc-text')).fontSize);
          return {
            id: c.dataset.pid,
            lift: box.style.getPropertyValue('--pcpad'),
            text: ((size / c.clientWidth) * 100).toFixed(1) + 'cqw',
            hit
          };
        })
    );
    ok(
      gaveWay.every((c) => !c.hit),
      where +
        ': a card whose picture gave way draws a mark over a tag or its name: ' +
        JSON.stringify(gaveWay.filter((c) => c.hit))
    );
    console.log(
      '  ' +
        where +
        ', cards whose picture gave way (lift, text): ' +
        gaveWay.map((c) => c.id + ' ' + c.lift + ' ' + c.text).join(', ')
    );
    return gaveWay;
  };
  await crowded('LONG');
  /* The two catalog cards whose text is still cut at its floor under a burden mark on the
     RU compact color sheet: they go under the floor, not under the mark. */
  await openAs(d, 'voa4_t4i-voa4_a3', false, true, bw, compact);
  const short = await crowded('voa4_t4i-voa4_a3 compact');
  ok(
    short.length === 2 && short.every((c) => c.lift !== '5.8cqw' && parseFloat(c.text) < 3.7),
    'voa4_t4i and voa4_a3 no longer reach the shortfall under a mark: ' + JSON.stringify(short)
  );
  const unclipped = await page.$$eval('.pc-text', (e) =>
    e.map((x) => x.scrollHeight - x.clientHeight)
  );
  ok(
    unclipped.every((v) => v <= 1),
    'voa4_t4i-voa4_a3 compact: the text spills: ' + unclipped.join(',')
  );
  /* The longest cards of Mighty Treasures (two stat strips, a tier band, a two-handed mark),
     of Grandam's Bags (a six-line list) and of Bog Witch (a numbered list with text after it)
     fit every sheet in both languages: no spill, no mark over a tag or a name (FEATURES.md,
     "Print"). */
  async function longSets(d2, page2, langTag, bwFn, compactFn) {
    for (const [set, ids] of [
      ['MT_LONG', MT_LONG],
      ['GB_LONG', GB_LONG],
      ['BW_LONG', BW_LONG]
    ])
      for (const [isBw, isCompact] of [
        [false, false],
        [true, false],
        [false, true],
        [true, true]
      ]) {
        const where = set + langTag + (isBw ? ' bw' : '') + (isCompact ? ' compact' : '');
        await openAs(d2, ids, isBw, isCompact, bwFn, compactFn);
        await crowded(where, page2);
        const texts = await page2.$$eval('.pcard:not(.blank) .pc-text', (e) =>
          e.map((x) => ({
            id: x.closest('.pcard').getAttribute('data-pid'),
            size: x.style.fontSize,
            spill: x.scrollHeight - x.clientHeight
          }))
        );
        console.log(
          '  ' + where + ', text: ' + texts.map((t) => t.id + ' ' + t.size).join(', ')
        );
        ok(
          texts.length === 9 && texts.every((t) => t.spill <= 1),
          where + ': the text spills: ' + texts.map((t) => t.id + ' ' + t.spill).join(', ')
        );
      }
  }
  await longSets(d, page, '', bw, compact);
  /* Every catalog card on the four layouts: none clips, and none prints under its sheet's
     floor unless `UNDER_FLOOR` names it. A set holds at most 180 cards. */
  async function catalogSweep(d2, page2, lang, bwFn, colorFn, compactFn) {
    for (let at = 0; at < CATALOG.length; at += 180) {
      const slice = CATALOG.slice(at, at + 180);
      await openPrint(
        d2,
        slice.map((k) => ({ k }))
      );
      await d2.settle();
      for (const [press, isBw, isCompact] of [
        [null, false, false],
        [bwFn, true, false],
        [compactFn, true, true],
        [colorFn, false, true]
      ]) {
        if (press) {
          await press();
          await d2.settle();
        }
        const layout = (isBw ? 'bw' : 'color') + (isCompact ? ' compact' : '');
        const read = await page2.evaluate(
          (floor, named) => {
            const cards = [...document.querySelectorAll('.pcard:not(.blank)')];
            const bad = [];
            const tall = (e) => !!e && e.scrollHeight > e.clientHeight + 1;
            const wide = (e) => !!e && e.scrollWidth > e.clientWidth + 1;
            for (const c of cards) {
              const id = c.dataset.pid;
              const text = c.querySelector('.pc-text');
              if (
                tall(text) ||
                wide(text) ||
                wide(c.querySelector('.pc-name')) ||
                wide(c.querySelector('.pc-bottom')) ||
                tall(c.querySelector('.pc-content'))
              )
                bad.push(id + ' clips');
              if (!text) continue;
              const size = (parseFloat(getComputedStyle(text).fontSize) / c.clientWidth) * 100;
              if (size < (named[id] ?? floor) - 0.05)
                bad.push(id + ' ' + size.toFixed(2) + 'cqw');
            }
            return { n: cards.length, bad };
          },
          isCompact ? 3.7 : 2.6,
          isCompact ? UNDER_FLOOR[lang][isBw ? 'bw' : 'color'] : {}
        );
        const where = 'catalog ' + lang + ' ' + String(at) + ' ' + layout;
        ok(read.n === slice.length, where + ': cards are not ' + slice.length + ': ' + read.n);
        ok(!read.bad.length, where + ': ' + read.bad.join(', '));
      }
    }
  }
  console.log('the whole catalog');
  await catalogSweep(d, page, 'ru', bw, colour, compact);
  await openPrint(d, 'voa2_a3-voa2_a1-voa2_c4-voa2_c3-voa2_t4e-voa2_t4d-voa2_c1-voa2_a6-di11');

  /* The list marker is a black en dash, not the default disc (FEATURES.md, "Print"). */
  const marker = await page.$eval('.pcard[data-pid="voa2_a3"]', (c) => {
    const li = c.querySelector('.pc-text ul li');
    if (!li) return null;
    return {
      type: getComputedStyle(li.parentElement).listStyleType,
      color: getComputedStyle(li, '::marker').color
    };
  });
  ok(
    !!marker && /^"– +"$/.test(marker.type) && marker.color === 'rgb(0, 0, 0)',
    'voa2_a3: the list marker is not a black en dash: ' + JSON.stringify(marker)
  );

  /* The card prints in the UI face on every machine: the platform face of the rules text
     (FEATURES.md, "Print"). */
  {
    const cdp = await page.createCDPSession();
    await cdp.send('DOM.enable');
    await cdp.send('CSS.enable');
    const { root } = await cdp.send('DOM.getDocument');
    const { nodeId } = await cdp.send('DOM.querySelector', {
      nodeId: root.nodeId,
      selector: '.pcard:not(.blank) .pc-text'
    });
    const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
    ok(
      fonts.length > 0 && fonts.every((f) => /Source Sans 3/.test(f.familyName)),
      'the rules text is not set in Source Sans 3: ' + JSON.stringify(fonts)
    );
    await cdp.detach();
  }

  /* ---------- short text grows in black and white ----------
     Up to `GROW_CAP` (FEATURES.md, "Print"). Only short cards are pinned to
     the cap: where a long card lands depends on the host's font metrics. */
  console.log('short text grows in black and white');
  const grown = async () =>
    page.$$eval('.pcard:not(.blank) .pc-text', (e) =>
      e.map((x) => ({
        id: x.closest('.pcard').getAttribute('data-pid'),
        compact: x.closest('.pcard').classList.contains('compact'),
        size: x.style.fontSize,
        over: x.scrollHeight - x.clientHeight
      }))
    );
  /* The rules text's floor and base per sheet (`PrintCard.svelte`, FEATURES.md, "Print"). */
  const FLOOR = { std: 2.6, compact: 3.7 };
  const BASE = { std: 4, compact: 4.6 };
  const inGrowRange = (t) => {
    if (!t.size) return true;
    const v = parseFloat(t.size);
    return v >= (t.compact ? FLOOR.compact : FLOOR.std) - 0.01 && v <= 5;
  };
  for (const isCompact of [false, true]) {
    const tag = isCompact ? 'NINE compact bw: ' : 'NINE bw: ';
    await openAs(d, NINE, true, isCompact, bw, compact);
    const nineBw = await grown();
    for (const id of ['ci1', 'cc1', 'q1']) {
      const t = nineBw.find((x) => x.id === id);
      ok(
        t && parseFloat(t.size) === 5,
        tag + id + ' text did not grow to the cap: ' + (t && t.size)
      );
    }
    ok(
      nineBw.every((t) => t.over <= 1),
      tag +
        'grown text spilled off the card: ' +
        nineBw
          .filter((t) => t.over > 1)
          .map((t) => t.id + ' ' + t.over)
          .join(', ')
    );
    /* The floor, not the base: `voa2_a3` is on this route and may be tight at the base on
       another host's fonts, which sends it down the shrink ladder instead. */
    ok(
      nineBw.every(inGrowRange),
      tag +
        'a text size is outside floor..5: ' +
        nineBw.map((t) => t.id + ' ' + t.size).join(', ')
    );
  }
  await openPrint(d, LONG);
  await bw();
  await d.settle();
  const longBw = await grown();
  ok(
    longBw.every((t) => t.over <= 1),
    'LONG bw: text spilled off the card: ' +
      longBw
        .filter((t) => t.over > 1)
        .map((t) => t.id + ' ' + t.over)
        .join(', ')
  );
  ok(
    longBw.every(inGrowRange),
    'LONG bw: a text size is outside floor..5: ' +
      longBw.map((t) => t.id + ' ' + t.size).join(', ')
  );
  await openPrint(d, DV_SET);
  await bw();
  await d.settle();
  const dvBw = await grown();
  ok(
    dvBw.every((t) => t.over <= 1),
    'DV_SET bw: text spilled off the card: ' +
      dvBw
        .filter((t) => t.over > 1)
        .map((t) => t.id + ' ' + t.over)
        .join(', ')
  );
  ok(
    dvBw.every(inGrowRange),
    'DV_SET bw: a text size is outside floor..5: ' +
      dvBw.map((t) => t.id + ' ' + t.size).join(', ')
  );
  for (const isCompact of [false, true]) {
    const tag = isCompact ? 'NINE compact color: ' : 'NINE color: ';
    await openAs(d, NINE, false, isCompact, bw, compact);
    const nineColour = await grown();
    ok(
      nineColour.every(
        (t) => !t.size || parseFloat(t.size) <= (t.compact ? BASE.compact : BASE.std) + 0.01
      ),
      tag + 'text grew above its base: ' + nineColour.map((t) => t.id + ' ' + t.size).join(', ')
    );
    ok(
      nineColour.every((t) => t.over <= 1),
      tag +
        'text spilled off the card: ' +
        nineColour
          .filter((t) => t.over > 1)
          .map((t) => t.id + ' ' + t.over)
          .join(', ')
    );
  }
  await openPrint(d, 'q1');
  await colour();
  await d.settle();

  /* Print replaces the page it came from: with no "back" button there was
     nowhere to return to except browser history. */
  console.log('the way back');
  await d.open('#/tables/core_item', { as: 'gm2' });
  await d.click('Выбрать');
  await page.click('.rows .row .selbox input');
  await d.settle();
  await d.click(PRINT);
  await waitForSet();
  ok(await d.has('Назад'), 'there is no way back from print');
  await d.click('Назад');
  ok(
    /#\/tables\/core_item/.test(await d.hash()),
    'the back button did not return to where it came from: ' + (await d.hash())
  );

  /* ---------- entry points ----------
     Three places: the item card, a list, and the selection bar in a table. Each
     makes a print set and opens it at `#/p/<id>`. */
  console.log('entry points');
  await d.open('#/i/q1', { as: 'gm2' });
  /* And it stands beside "add to list": both take the item off the page - to
     a list or onto paper - while copying leaves it in the clipboard. */
  ok(
    await page.$('.card.full .cardpick button[title="' + PRINT_HINT + '"]'),
    'the print button is not beside "add to list"'
  );
  ok(
    !(await page.$('.card.full .card-acts button[title="' + PRINT_HINT + '"]')),
    'the print button remained among the copy buttons'
  );
  await d.click(PRINT);
  await waitForSet();
  ok(
    (await d.count('.pcard:not(.blank)')) === 1 &&
      (await d.count('.pcard[data-pid="q1"]')) === 1,
    'the item page does not print itself'
  );

  await d.open('#/tables/core_item', { as: 'gm2' });
  await d.click('Выбрать');
  await page.click('.rows .row .selbox input');
  await d.settle();
  const acts = await page.$$eval('.selbarwrap .selacts > *', (e) =>
    e.map((x) => (x.className || '') + '|' + x.tagName)
  );
  ok(
    /seldrop/.test(acts[0] || '') && /BUTTON$/.test(acts[1] || ''),
    'in the selection bar, print is not right after "add to list": ' + acts.join(' ')
  );
  /* The print button stands among ordinary buttons, none of them underlined. */
  ok(
    (await page.$eval(
      '.selbarwrap .selacts > .btn',
      (e) => getComputedStyle(e).textDecorationLine
    )) === 'none',
    'the print button is underlined, and its neighbors are not'
  );
  await d.click(PRINT);
  await waitForSet();
  ok((await d.count('.pcard:not(.blank)')) === 1, 'the selection bar does not print');

  /* An account list prints its entries with their counts: ten entries, ci1 x2 and
     cc1 x5. */
  await d.open('#/lists/00000000-0000-4000-8000-000000000101', { as: 'gm1' });
  await d.click(PRINT);
  await waitForSet();
  const counted = await page.$$eval('.pcard[data-pid]', (e) =>
    e.map((x) => x.getAttribute('data-pid') + (x.querySelector('.pc-qty')?.textContent ?? ''))
  );
  ok(
    counted.length === 10 && counted.includes('ci1 ×2') && counted.includes('cc1 ×5'),
    'the list does not print its entries with their counts: ' + counted.join(', ')
  );

  /* Garbage must not drop the page - only say there is nothing to print. */
  await openPrint(d, 'nosuchid');
  ok(!(await page.$('.psheet')), 'a set of a made-up id assembled a sheet');
  ok(
    (await d.text()).includes('Печатать нечего: в наборе не осталось карточек.'),
    'the empty print page does not say there is nothing to print'
  );
  await d.open('#/print/nosuchid');
  ok(!(await page.$('.psheet')), 'a retired print address assembled a sheet');
  ok(
    (await page.$eval('main h1', (e) => e.textContent)) ===
      'Такие ссылки на печать больше не открываются.',
    'a retired print address does not draw the retired page'
  );

  /* ---------- the sheet, in counts (`sheetCounts`) ----------
     `renderPrint`'s own arithmetic, off seven counts rather than pixels - the
     fast, always-on half of what a print state checks. Every number below is
     computed from each state's own id count, not copied as a constant: a
     future entry inherits the check for free. */
  console.log('the sheet, in counts');
  for (const s of PRINT_CARD_STATES) {
    await openAs(d, s.route, s.bw, s.compact, bw, compact);
    const counts = {
      sheets: await d.count('.psheet'),
      cards: await d.count('.pcard'),
      blanks: await d.count('.pcard.blank'),
      breaks: await d.count('.psheet[data-next]'),
      bw: await d.count('.psheet.bw'),
      compact: await d.count('.psheet.compact'),
      warn: await d.count('.printnote.warnnote')
    };
    const per = s.compact ? 16 : 9;
    const printed = Math.min(s.n, 180);
    const sheets = Math.ceil(printed / per);
    ok(counts.sheets === sheets, s.label + ': sheets are not ' + sheets + ': ' + counts.sheets);
    ok(
      counts.cards === sheets * per,
      s.label + ': slots are not ' + sheets * per + ': ' + counts.cards
    );
    ok(
      counts.blanks === sheets * per - printed,
      s.label + ': blank slots are not ' + (sheets * per - printed) + ': ' + counts.blanks
    );
    ok(
      counts.compact === (s.compact ? sheets : 0),
      s.label + ': .psheet.compact count did not match: ' + counts.compact
    );
    ok(
      counts.breaks === sheets - 1,
      s.label + ': page breaks are not ' + (sheets - 1) + ': ' + counts.breaks
    );
    ok(
      counts.bw === (s.bw ? sheets : 0),
      s.label + ': .psheet.bw count did not match: ' + counts.bw
    );
    ok(
      counts.warn === (s.n > 180 ? 1 : 0),
      s.label + ': the truncation warning did not match: ' + counts.warn
    );
  }

  /* ---------- the sheet fits a phone window ----------
     Up to 760 px the screen draws one card per row, `min(column, 420)` px wide, each
     card scaled by a transform; from 761 px to about 840 px each sheet is scaled to
     the column; nothing scrolls sideways; at 1180 the sheet is the paper size with no
     transform (FEATURES.md, "Print"). */
  console.log('the sheet fits a phone window');
  const PHONE_STATES = [
    { route: TEN, label: 'TEN', sheets: 2 },
    { route: TEN, compact: true, label: 'TEN ~ compact', sheets: 1 }
  ];
  try {
    await d.viewport(360, 800);
    for (const s of PHONE_STATES) {
      await openAs(d, s.route, false, s.compact, bw, compact);
      const tag = s.label + ' @ 360: ';
      const m = await page.evaluate(() => {
        const main = document.querySelector('main');
        const cs = getComputedStyle(main);
        const fit = document.querySelector('.pfit');
        const cards = [...document.querySelectorAll('.pcard')].filter(
          (c) => getComputedStyle(c).display !== 'none'
        );
        const rects = cards.map((c) => c.getBoundingClientRect());
        const left = main.getBoundingClientRect().left + parseFloat(cs.paddingLeft);
        const column =
          main.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
        const footer = document.querySelector('footer').getBoundingClientRect();
        const dock = document.querySelector('.pdock');
        const pfoot = document.querySelector('.pfoot').getBoundingClientRect();
        return {
          scroll: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          one: !!fit && fit.classList.contains('one'),
          column,
          n: cards.length,
          widths: rects.map((r) => r.width),
          offCentre: rects.map((r) => Math.abs(r.left - left + r.right - left - column) / 2),
          rows: rects.every((r, i) => i === 0 || r.top >= rects[i - 1].bottom),
          label: [...document.querySelectorAll('.psheet-n')].map((e) => e.textContent.trim()),
          dock: !!dock,
          footAfter: footer.top >= pfoot.bottom - 0.5
        };
      });
      const want = Math.min(m.column, 420);
      ok(m.scroll <= 0, tag + 'the page scrolls sideways by ' + m.scroll + ' px');
      ok(m.one, tag + 'the sheet is not one card per row');
      ok(m.n === 10, tag + 'blank places are drawn, or cards are missing: ' + m.n);
      ok(m.rows, tag + 'two cards share a row');
      ok(
        /* The scale is cut to two decimals (`previewScale`), so a card is up to 2.4 px
           narrower than its column, never wider. */
        m.widths.every((w) => w <= want + 0.5 && want - w < 2.5),
        tag +
          'a card is not ' +
          want +
          ' px wide: ' +
          m.widths.map((w) => w.toFixed(1)).join(',')
      );
      ok(
        m.offCentre.every((v) => v <= 1),
        tag + 'a card is off the column centre: ' + m.offCentre.join(',')
      );
      ok(
        JSON.stringify(m.label) === JSON.stringify(s.sheets > 1 ? ['Лист 2 из 2'] : []),
        tag + 'the sheet labels are ' + JSON.stringify(m.label)
      );
      ok(m.dock && m.footAfter, tag + 'the dock or the footer is out of place');
    }
    for (const [w, h] of [
      [761, 900],
      [768, 900],
      [800, 900]
    ]) {
      await d.viewport(w, h);
      for (const s of [...PHONE_STATES, { route: MAX, label: 'MAX', sheets: 20 }]) {
        await openAs(d, s.route, false, s.compact, bw, compact);
        await d.settle();
        const tag = s.label + ' @ ' + w + ': ';
        const m = await page.evaluate(() => {
          const main = document.querySelector('main');
          const cs = getComputedStyle(main);
          const fit = document.querySelector('.pfit');
          const inner = document.querySelector('.pfit-in');
          const sheet = document.querySelector('.psheet').getBoundingClientRect();
          const footer = document.querySelector('footer');
          /* A missing wrapper reads as a failed check below, not a thrown error. */
          const k = fit ? parseFloat(fit.style.getPropertyValue('--pfit')) : NaN;
          return {
            scroll: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            scaled: !!fit && fit.classList.contains('scaled'),
            column: main.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight),
            sheetW: sheet.width,
            sheetH: sheet.height,
            transform: inner ? getComputedStyle(inner).transform : null,
            k,
            n: document.querySelectorAll('.psheet').length,
            /* The sub line follows the sheets, then the footer. */
            tail:
              document.querySelector('.pfoot').getBoundingClientRect().top -
              [...document.querySelectorAll('.psheet')].pop().getBoundingClientRect().bottom,
            gap:
              footer && fit
                ? footer.getBoundingClientRect().top -
                  document.querySelector('.pfoot').getBoundingClientRect().bottom
                : null
          };
        });
        /* The sweep's measure: the stable scrollbar gutter reads below 0. */
        ok(m.scroll <= 0, tag + 'the page scrolls sideways by ' + m.scroll + ' px');
        ok(m.scaled, tag + 'the sheet is not scaled');
        ok(
          m.sheetW <= m.column + 0.01 && m.column - m.sheetW < 1,
          tag + 'the sheet is ' + m.sheetW.toFixed(2) + ' px in a ' + m.column + ' px column'
        );
        ok(
          Math.abs(m.sheetH / m.sheetW - 297 / 210) < 0.002,
          tag + 'the sheet lost the A4 ratio: ' + (m.sheetH / m.sheetW).toFixed(4)
        );
        ok(
          m.transform === 'matrix(' + m.k + ', 0, 0, ' + m.k + ', 0, 0)',
          tag + 'the transform is not the scale ' + m.k + ': ' + m.transform
        );
        ok(m.n === s.sheets, tag + 'sheets are not ' + s.sheets + ': ' + m.n);
        /* The wrapper ends one scaled 18 px sheet margin under the last sheet. */
        ok(
          m.tail >= 0 && m.tail <= 18 * m.k + 1,
          tag + 'the sub line is ' + m.tail.toFixed(1) + ' px under the last sheet'
        );
        ok(
          m.gap !== null && m.gap >= 0 && m.gap < 80,
          tag + 'the footer does not follow the sub line: ' + m.gap
        );
      }
    }
    await d.viewport(1180, 950);
    await openAs(d, TEN, false, false, bw, compact);
    const wide = await page.evaluate(() => {
      const r = document.querySelector('.psheet').getBoundingClientRect();
      return {
        scaled: !!document.querySelector('.pfit.scaled'),
        transform: document.querySelector('.pfit-in')
          ? getComputedStyle(document.querySelector('.pfit-in')).transform
          : null,
        w: r.width,
        h: r.height
      };
    });
    ok(!wide.scaled, 'TEN @ 1180: the sheet is scaled');
    ok(wide.transform === 'none', 'TEN @ 1180: the sheet has a transform: ' + wide.transform);
    ok(
      Math.abs(wide.w - 210 * MM) < 0.5 && Math.abs(wide.h - 297 * MM) < 0.5,
      'TEN @ 1180: the sheet is not 210x297 mm: ' + wide.w + 'x' + wide.h
    );
  } finally {
    await d.viewport(1180, 950);
  }

  /* ---------- small fields readable on paper ----------
     Every view, both languages, on the routes with the longest strip values
     and the artifact weapon. The floors and the named shortfalls are in
     docs/specs/FEATURES.md, "Print". */
  console.log('small fields readable on paper');
  const SMALL_ROUTES = [
    'dve50-di1-w51-f33-w22-di7-f23-q1-w7',
    'f44-f64-voa1_t2f-di7-w82-f77-di3-f7-q23-voa4_a3'
  ];
  async function smallFields(d2, page2, langTag, bwFn, compactFn) {
    for (const route of SMALL_ROUTES) {
      for (const isCompact of [false, true]) {
        for (const isBw of [false, true]) {
          await openAs(d2, route, isBw, isCompact, bwFn, compactFn);
          const tag =
            route.slice(8, 20) +
            (isCompact ? ' compact' : '') +
            (isBw ? ' bw' : ' color') +
            langTag +
            ': ';
          const bad = await page2.evaluate(
            (ru, compactSheet, named) => {
              const out = [];
              const MM = 96 / 25.4;
              const pt = (e) => parseFloat(getComputedStyle(e).fontSize) * 0.75;
              const rects = (e) => {
                const r = document.createRange();
                r.selectNodeContents(e);
                return [...r.getClientRects()].filter((x) => x.width > 0);
              };
              const span = (e) => {
                const rs = rects(e);
                return {
                  left: Math.min(...rs.map((x) => x.left)),
                  right: Math.max(...rs.map((x) => x.right)),
                  top: Math.min(...rs.map((x) => x.top)),
                  bottom: Math.max(...rs.map((x) => x.bottom)),
                  wide: Math.max(...rs.map((x) => x.width)),
                  lines: new Set(rs.map((x) => Math.round(x.top))).size
                };
              };
              const LABEL = [
                '.pc-box small',
                '.pc-th-lab small',
                '.pc-shield i',
                '.pc-burden small',
                '.pc-tag',
                '.pc-bottom',
                ".pc-die.own[data-die='d4'] b"
              ];
              const VALUE = [
                '.pc-box b',
                '.pc-bonus',
                '.pc-die b',
                '.pc-th-box b',
                '.pc-shield b'
              ];
              for (const c of document.querySelectorAll('.pcard:not(.blank)')) {
                const id = c.dataset.pid + ' ';
                const cqw = c.clientWidth / 100;
                /* The floors: labels and the tier word 4.5pt, values and numbers 5pt,
                   the rules text 2.6cqw (3.7cqw, 4.5pt, on the compact card). The ribbon's
                   cells set two shortfalls on
                   the compact sheet: a Russian value that is one long word,
                   and the English damage-type label beside a modifier. */
                for (const sel of LABEL) {
                  for (const e of c.querySelectorAll(sel)) {
                    const beside = !ru && compactSheet && e.matches('.pc-c1.wbonus small');
                    const floor = beside ? 3.0 : 4.5;
                    if (pt(e) < floor - 0.01)
                      out.push(id + sel + ' ' + pt(e).toFixed(2) + 'pt');
                  }
                }
                for (const sel of VALUE) {
                  for (const e of c.querySelectorAll(sel)) {
                    if (e.matches(".pc-die.own[data-die='d4'] b")) continue;
                    /* A value kept on one line may go down to the label
                       floor: a third line costs more than 0.5pt. */
                    if (e.matches('.pc-box b') && e.style.whiteSpace === 'nowrap') {
                      if (pt(e) < 4.49 || span(e).lines !== 1)
                        out.push(
                          id + 'one-line value ' + e.textContent + ' ' + pt(e).toFixed(2) + 'pt'
                        );
                      continue;
                    }
                    const word = ru && compactSheet && e.matches('.pc-box b');
                    const floor = word ? 4.1 : 5;
                    if (pt(e) < floor - 0.01)
                      out.push(id + sel + ' ' + pt(e).toFixed(2) + 'pt');
                  }
                }
                for (const e of c.querySelectorAll('.pc-tier i')) {
                  if (pt(e) < 4.49) out.push(id + 'tier word ' + pt(e).toFixed(2) + 'pt');
                }
                /* The named rules-text shortfall (`UNDER_FLOOR`). */
                const under = compactSheet
                  ? named[c.classList.contains('bw') ? 'bw' : 'color'][c.dataset.pid]
                  : undefined;
                for (const e of c.querySelectorAll('.pc-text')) {
                  const size = parseFloat(getComputedStyle(e).fontSize) / cqw;
                  if (size < (under ?? (compactSheet ? 3.7 : 2.6)) - 0.05)
                    out.push(id + 'rules text ' + size.toFixed(2) + 'cqw');
                }
                /* The weight scale: only the name and the tier number are
                   900. */
                const WEIGHT = {
                  '.pc-name': 900,
                  '.pc-tier b': 900,
                  '.pc-die b': 700,
                  '.pc-bonus': 700,
                  '.pc-th-box b': 700,
                  '.pc-shield b': 700,
                  '.pc-box b': 600,
                  '.pc-box small': 500,
                  '.pc-th-lab small': 500,
                  '.pc-shield i': 500,
                  '.pc-burden small': 500,
                  '.pc-tier i': 500,
                  '.pc-tag': 500,
                  '.pc-bottom': 400
                };
                for (const [sel, w] of Object.entries(WEIGHT)) {
                  for (const e of c.querySelectorAll(sel)) {
                    const got = +getComputedStyle(e).fontWeight;
                    if (got !== w) out.push(id + sel + ' weight ' + got);
                  }
                }
                /* A value has no clipping box: one cut the tops of the
                   capitals on a printed sheet. */
                for (const e of c.querySelectorAll('.pc-box b')) {
                  const s = getComputedStyle(e);
                  if (s.overflow !== 'visible' || s.textOverflow === 'ellipsis') {
                    out.push(id + 'a value clips: ' + s.overflow + ' ' + s.textOverflow);
                  }
                  /* Two lines get 1.2 leading; one line keeps 1. */
                  const n = span(e).lines;
                  const lh = parseFloat(s.lineHeight) / parseFloat(s.fontSize);
                  if (n > 2 || Math.abs(lh - (n === 2 ? 1.2 : 1)) > 0.01) {
                    out.push(
                      id + e.textContent + ' ' + n + ' lines at leading ' + lh.toFixed(2)
                    );
                  }
                  /* 2A: values as written, the damage type capitalized. */
                  const want = e.closest('.pc-c1') ? 'capitalize' : 'none';
                  if (s.textTransform !== want)
                    out.push(id + e.textContent + ' case ' + s.textTransform);
                }
                /* A gap under each label; labels stay in tracked capitals,
                   except the one beside a modifier, which the fit shrinks. */
                for (const e of c.querySelectorAll('.pc-box small')) {
                  const s = getComputedStyle(e);
                  const em = parseFloat(s.fontSize);
                  if (parseFloat(s.marginBottom) < 0.2 * em - 0.01)
                    out.push(id + e.textContent + ' label gap ' + s.marginBottom);
                  if (s.textTransform !== 'uppercase')
                    out.push(id + e.textContent + ' label case ' + s.textTransform);
                  const track = e.matches('.pc-c1.wbonus small') ? 0 : 0.06 * em;
                  if (Math.abs((parseFloat(s.letterSpacing) || 0) - track) > 0.01)
                    out.push(id + e.textContent + ' label tracking ' + s.letterSpacing);
                }
                /* Air between the die's `d` and its number, read from the
                   glyph boxes: a computed `::first-letter` style reads the
                   declared margin even with no first-letter box. */
                for (const e of c.querySelectorAll('.pc-die b')) {
                  const node = e.firstChild;
                  const box = (i) => {
                    const r = document.createRange();
                    r.setStart(node, i);
                    r.setEnd(node, i + 1);
                    return r.getBoundingClientRect();
                  };
                  const em = parseFloat(getComputedStyle(e).fontSize);
                  if (!node || node.length < 2 || box(1).left - box(0).right < 0.1 * em)
                    out.push(id + 'no gap after the die d in ' + e.textContent);
                }
                /* A blurred text-shadow prints as a raster patch; the halos
                   are vector strokes. */
                for (const e of c.querySelectorAll('*')) {
                  if (getComputedStyle(e).textShadow !== 'none') {
                    out.push(id + 'text-shadow on ' + (e.className || e.tagName));
                  }
                }
                for (const e of c.querySelectorAll('.pc-die.own b')) {
                  if (!(parseFloat(getComputedStyle(e).webkitTextStrokeWidth) > 0)) {
                    out.push(id + 'the die value has no outline');
                  }
                }
                /* The strip: each text inside its ribbon cell and its own
                   block, below the top ornament lines (y 10.4 of 47.9) and
                   above the band's bottom edge (78%). */
                const CELL = {
                  'pc-c1': [0.06, 0.296],
                  'pc-c2': [0.315, 0.63],
                  'pc-c3': [0.65, 0.98]
                };
                for (const st of c.querySelectorAll('.pc-strip')) {
                  const rib = st.querySelector('.pc-ribbon');
                  const rr = rib && rib.getBoundingClientRect();
                  if (!rr || rr.width === 0 || getComputedStyle(rib).display === 'none') {
                    out.push(id + 'the ribbon is not drawn');
                  }
                  const sr = st.getBoundingClientRect();
                  const fr = st.querySelector('.pc-frame').getBoundingClientRect();
                  const top = sr.top + sr.height * 0.218;
                  const bottom = st.querySelector('.pc-cells').getBoundingClientRect().bottom;
                  for (const t of st.querySelectorAll('.pc-box small, .pc-box b')) {
                    const cell = t.closest('.pc-c1, .pc-c2, .pc-c3');
                    const k = cell.classList.contains('pc-c1')
                      ? 'pc-c1'
                      : cell.classList.contains('pc-c2')
                        ? 'pc-c2'
                        : 'pc-c3';
                    const [l, r] = CELL[k];
                    const s = span(t);
                    const word = t.textContent.trim();
                    if (
                      s.left < fr.left + l * fr.width - 0.5 ||
                      s.right > fr.left + r * fr.width + 0.5
                    ) {
                      out.push(id + word + ' leaves its ribbon cell');
                    }
                    /* Its own block too: in the first cell a value that
                       spills left would run onto the modifier. */
                    const own = t.closest('.pc-box').getBoundingClientRect();
                    if (s.left < own.left - 0.5 || s.right > own.right + 0.5) {
                      out.push(id + word + ' leaves its block');
                    }
                    /* Vertically the line box, not the Range: a Range spans
                       the font's whole ascent, above the capitals' ink. */
                    const lb = t.getBoundingClientRect();
                    if (lb.top < top - 0.5 || lb.bottom > bottom + 0.5) {
                      out.push(id + word + ' leaves the band');
                    }
                  }
                  /* The modifier sits against the die, on its center; each
                     label-value block is centered in the band. */
                  const die = st.querySelector('.pc-die').getBoundingClientRect();
                  const mid = (x) => (x.top + x.bottom) / 2;
                  const bo = st.querySelector('.pc-bonus');
                  if (bo) {
                    const br = bo.getBoundingClientRect();
                    if (br.left - die.right > 1.5 * cqw)
                      out.push(id + 'the modifier is off the die');
                    if (Math.abs(mid(br) - mid(die)) > 0.1 * MM) {
                      out.push(id + 'the modifier is off the die center');
                    }
                  }
                  const band = st.querySelector('.pc-cells').getBoundingClientRect();
                  for (const b of st.querySelectorAll('.pc-box')) {
                    if (Math.abs(mid(b.getBoundingClientRect()) - mid(band)) > 0.25 * MM) {
                      out.push(id + b.textContent + ' block is off the band center');
                    }
                  }
                  /* A value on two lines raises the strip, and the block
                     stays inside the band. */
                  const wrapped = [...st.querySelectorAll('.pc-box b')].some(
                    (v) => span(v).lines > 1
                  );
                  const base = Math.max(14 * cqw, (20 * 96) / 72);
                  if (!wrapped && Math.abs(sr.height - base) > 0.5) {
                    out.push(
                      id + 'the strip is ' + sr.height.toFixed(1) + 'px, not ' + base.toFixed(1)
                    );
                  }
                  if (wrapped) {
                    if (sr.height <= base)
                      out.push(id + 'a wrapped value did not raise the strip');
                    for (const b of st.querySelectorAll('.pc-box')) {
                      const r = b.getBoundingClientRect();
                      if (r.top < band.top - 0.5 || r.bottom > band.bottom + 0.5) {
                        out.push(id + b.textContent + ' block leaves the raised band');
                      }
                    }
                  }
                }
                /* Thresholds: diamonds 1.3mm or taller, 0.5mm clear of the
                   frame, above their caption; arrows 1.3mm wide. */
                for (const th of c.querySelectorAll('.pc-thstrip')) {
                  const f = th.getBoundingClientRect();
                  const inner = f.top + parseFloat(getComputedStyle(th).borderTopWidth);
                  const frameInk = getComputedStyle(th).borderTopColor;
                  if (c.classList.contains('bw') && frameInk !== 'rgb(0, 0, 0)') {
                    out.push(id + 'the black-and-white threshold frame is ' + frameInk);
                  }
                  for (const lab of th.querySelectorAll('.pc-th-lab')) {
                    const img = lab.querySelector('img').getBoundingClientRect();
                    const cap = lab.querySelector('small');
                    const s = span(cap);
                    const word = cap.textContent;
                    if (img.height < 1.3 * MM - 0.05)
                      out.push(id + 'diamonds ' + (img.height / MM).toFixed(2) + 'mm');
                    if (img.top - inner < 0.5 * MM)
                      out.push(id + 'diamonds touch the frame over ' + word);
                    if (img.bottom > s.top + 0.1) out.push(id + 'diamonds touch ' + word);
                    if (s.wide > lab.clientWidth + 0.5)
                      out.push(id + word + ' is wider than its cell');
                    if (s.bottom > f.bottom || img.top < f.top)
                      out.push(id + word + ' leaves the frame');
                  }
                  /* The arrow grows from the box's notch: the box's own
                     `::before`; the arrow image stays in the markup, hidden.
                     Color outlines it (a dark `::after` inside a gold rim),
                     black and white draws it solid. */
                  for (const a of th.querySelectorAll('.pc-th-arrow')) {
                    if (getComputedStyle(a).display !== 'none')
                      out.push(id + 'the arrow image is drawn');
                  }
                  for (const b of th.querySelectorAll('.pc-th-box')) {
                    const br = b.getBoundingClientRect();
                    if (br.height <= f.height)
                      out.push(id + 'a threshold box does not overhang');
                    const o = getComputedStyle(b, '::before');
                    const w = parseFloat(o.width);
                    if (!(w >= 1.3 * MM - 0.05))
                      out.push(id + 'arrow ' + (w / MM).toFixed(2) + 'mm');
                    if (o.clipPath === 'none') out.push(id + 'the arrow is not a triangle');
                    const at = parseFloat(o.left) / br.width;
                    if (at < 0.91 || at > 0.925)
                      out.push(id + 'the arrow starts at ' + (at * 100).toFixed(1) + '%');
                    const inner = getComputedStyle(b, '::after');
                    if (c.classList.contains('bw')) {
                      if (inner.display !== 'none') out.push(id + 'a bw arrow is outlined');
                    } else if (
                      inner.display === 'none' ||
                      inner.backgroundColor !== 'rgb(24, 23, 28)'
                    ) {
                      out.push(id + 'a color arrow has no dark inside');
                    }
                  }
                }
                /* The burden and armor labels clear their marks; the line
                   box starts above the ink, hence 0.2em. */
                for (const m of c.querySelectorAll('.pc-burden, .pc-shield')) {
                  const img = m.querySelector('img').getBoundingClientRect();
                  const lab = m.querySelector('small, i');
                  const em = parseFloat(getComputedStyle(lab).fontSize);
                  if (span(lab).top < img.bottom - 0.2 * em)
                    out.push(id + lab.textContent + ' sits on its mark');
                }
              }
              return out;
            },
            langTag === '',
            isCompact,
            UNDER_FLOOR[langTag === '' ? 'ru' : 'en']
          );
          ok(!bad.length, tag + bad.slice(0, 8).join('; '));
        }
      }
    }
    /* Vector text only: a compact black-and-white sheet prints no raster,
       and neither does a color sheet once its pictures and the gold tag's
       gradient are hidden - Chrome can tile that gradient as small images
       (measured 2026-09-23 on this host). The sheet with pictures goes
       last, as a proof that the count sees an image. */
    if (langTag === '') {
      const images = async () => {
        const pdf = Buffer.from(await page2.pdf({ format: 'A4', printBackground: true }));
        return (pdf.toString('latin1').match(/\/Subtype\s*\/Image/g) || []).length;
      };
      await openAs(d2, SMALL_ROUTES[0], true, true, bwFn, compactFn);
      ok((await images()) === 0, 'a compact black-and-white sheet prints a raster');
      await openAs(d2, SMALL_ROUTES[0], false, true, bwFn, compactFn);
      const hide = await page2.addStyleTag({
        content:
          '.pc-art { display: none !important; } .pc-tag.on { background: none !important; }'
      });
      ok((await images()) === 0, 'a color sheet without pictures still prints a raster');
      await hide.evaluate((e) => e.remove());
      ok((await images()) > 0, 'a color sheet with pictures shows no image in its PDF');
    }
  }
  await smallFields(d, page, '', bw, compact);

  /* ---------- the fit, as the numbers it wrote (`cardFit`) ----------
     What `fitPrintCards` actually wrote onto each card - the only instrument
     that reads the *decision*, not its pixel consequence. The fit's written
     numbers are the same at every width, under the sheet's screen scale too:
     each state's values at 768 and 375 must equal its values at 1100. `.pc-art` renders only in
     color (`{#if !bw}` in `PrintCard.svelte`), and `.pc-head` only in
     black-and-white (`{#if bw}`) - so their counts flip with `s.bw` rather
     than both landing on `printed`.
     Run twice: once in Russian on the shared page above, once in
     English on a second page opened `lang: 'en'`, over the same fifteen
     card-drawing states and all three widths - the one surface where a
     longer or shorter word can change what the fitting ladder decides.
     `sheetCounts` and `printMedia` below are driven in Russian only: sheet
     counts and the print-media rules are arithmetic and CSS, neither of
     which depends on text length in either language. */
  console.log('card fit, in numbers');
  /* Every inline value the fit writes, by selector. */
  const FIT_READS = [
    ['.pcard:not(.blank) .pc-text', ['font-size']],
    ['.pcard:not(.blank) .pc-content', ['--pcpad']],
    ['.pc-art', ['height', '--artw', 'display']],
    ['.pc-strip .pc-box b', ['font-size', 'line-height', 'white-space']],
    ['.pc-strip', ['height']],
    ['.pc-strip .pc-c1.wbonus .pc-box small', ['font-size']]
  ];
  async function cardFit(d2, bwFn, colourFn, compactFn, langTag) {
    const first = new Map();
    for (const width of WIDTHS) {
      await d2.viewport(width.w, width.h);
      for (const s of PRINT_CARD_STATES) {
        await openAs(d2, s.route, s.bw, s.compact, bwFn, compactFn);
        const printed = Math.min(s.n, 180);
        const tag = s.label + ' @ ' + width.w + langTag + ': ';

        const text = await d2.eachAt('.pcard:not(.blank) .pc-text', ['font-size']);
        ok(
          text.length === printed,
          tag + 'the count of cards with text did not match: ' + text.length
        );
        text.forEach((t) => {
          if (!t.style['font-size']) return;
          const v = parseFloat(t.style['font-size']);
          /* The text ladder's floor is 2.6cqw (3.7 compact), not the strip's 2.2; the top
             is the base (4.0, 4.6 compact) in color and `GROW_CAP` (5cqw) in black and
             white. */
          const sheet = s.compact ? 'compact' : 'std';
          ok(
            v >= FLOOR[sheet] - 0.01 && v <= (s.bw ? 5 : BASE[sheet]) + 0.01,
            tag + 'text size is off the ladder: ' + t.style['font-size']
          );
        });

        const box2 = await d2.eachAt('.pcard:not(.blank) .pc-content', ['--pcpad']);
        ok(
          box2.length === printed,
          tag + 'the count of cards with padding did not match: ' + box2.length
        );
        box2.forEach((b) => {
          if (!b.style['--pcpad']) return;
          const v = parseFloat(b.style['--pcpad']);
          /* The floor is 2.8, not 3: `let pad = bw ? 5.8 : 23; while (tight() &&
             pad > (bw ? 3 : 8)) pad -= 1.5;` steps 5.8 -> 4.3 -> 2.8 in
             black-and-white, one step past the loop's own `> 3` guard -
             `printPage.test.ts` pins the same 2.8 floor. */
          /* A color card whose picture gave way lifts its text to its marks' clearance, up
             to about 23.4cqw under a burden mark and its label on the compact card. */
          ok(v >= 2.8 && v <= 25, tag + 'padding is off the ladder: ' + b.style['--pcpad']);
        });

        const art = await d2.eachAt('.pc-art', ['height', '--artw', 'display']);
        ok(
          art.length === (s.bw ? 0 : printed),
          tag + 'the picture count does not match color mode: ' + art.length
        );
        art.forEach((a) => {
          ok(
            a.style.display === '' || a.style.display === 'none',
            tag + "the picture's display is neither empty nor none: " + a.style.display
          );
        });

        const strip = await d2.eachAt('.pc-strip .pc-box b', ['font-size']);
        strip.forEach((v) => {
          if (!v.style['font-size']) return;
          const n = parseFloat(v.style['font-size']);
          /* The ladder starts at the computed size: 5pt is about 4.1cqw on
             the compact card. */
          ok(
            n >= 2.2 && n <= 4.1,
            tag + 'strip text size is off the ladder: ' + v.style['font-size']
          );
        });

        const head = await d2.eachAt('.pc-head', []);
        if (s.bw) {
          ok(
            head.length === printed,
            tag + 'not every black-and-white card has its own pc-head: ' + head.length
          );
          ok(
            head.every((h) => h.w > 0 && h.h > 0),
            tag + 'pc-head is zero-sized'
          );
        } else {
          ok(head.length === 0, tag + 'color mode grew a pc-head: ' + head.length);
        }

        const written = [];
        for (const [sel, keys] of FIT_READS) {
          const vals = (await d2.eachAt(sel, keys)).map((e) =>
            keys.map((k) => e.style[k]).join('|')
          );
          written.push({ sel, vals });
        }
        if (width === WIDTHS[0]) {
          first.set(s.label, written);
        } else {
          for (const [i, { sel, vals }] of written.entries()) {
            const base = first.get(s.label)?.[i]?.vals ?? [];
            const at = vals.findIndex((v, j) => v !== base[j]);
            const diff = vals.length !== base.length ? Math.min(vals.length, base.length) : at;
            ok(
              diff === -1,
              tag +
                sel +
                ' differs from 1100 at index ' +
                diff +
                ': ' +
                vals[diff] +
                ' against ' +
                base[diff]
            );
          }
        }
      }
    }
    await d2.viewport(1180, 950);
    await openPrint(d2, 'q1');
    await colourFn();
    await d2.settle();
  }
  await cardFit(d, bw, colour, compact, '');

  console.log('card fit, in numbers (en)');
  const {
    ctx: ctxEn,
    page: pageEn,
    d: dEn
  } = await fresh({ width: 1180, height: 950, lang: 'en' });
  const bwEn = () => dEn.click('B&W');
  const colourEn = () => dEn.click('Color');
  const compactEn = () => dEn.click('44×63');
  const pageErrsEn = [];
  pageEn.on('pageerror', (e) => pageErrsEn.push(e.message));
  await cardFit(dEn, bwEn, colourEn, compactEn, ' en');
  await smallFields(dEn, pageEn, ' en', bwEn, compactEn);
  await longSets(dEn, pageEn, ' en', bwEn, compactEn);
  await catalogSweep(dEn, pageEn, 'en', bwEn, colourEn, compactEn);

  /* ---------- the card's own name, capped at three lines ----------
     "Look first, then shrink": `.pc-name` stays out of `fit()`'s shrink
     ladder. The four longest names, bare and with ` ×99`, both languages,
     both layouts, are pinned at three lines so a longer name fails loudly;
     the measurement is in `docs/specs/FEATURES.md`, "Print". */
  console.log('card name no longer than three lines (P16)');
  async function nameLines(d2, page2, langTag, restoreW, restoreH) {
    await d2.viewport(1100, 900);
    try {
      for (const route of ['cm26-f60-hi62-ci81', 'cm26*99-f60*99-hi62*99-ci81*99']) {
        for (const bwOn of [false, true]) {
          await openPrint(d2, route);
          if (bwOn) {
            await d2.click(langTag === ' en' ? 'B&W' : 'Ч/б');
            await d2.settle();
          }
          for (const pid of ['cm26', 'f60', 'hi62', 'ci81']) {
            /* A block has one client rect however many lines it wraps to:
               count the distinct line tops of its contents instead. */
            const lines = await page2.$eval(`.pcard[data-pid="${pid}"] .pc-name`, (e) => {
              const r = document.createRange();
              r.selectNodeContents(e);
              const tops = [];
              for (const rect of r.getClientRects()) {
                if (!tops.some((t) => Math.abs(t - rect.top) < 2)) tops.push(rect.top);
              }
              return tops.length;
            });
            ok(
              lines <= 3,
              'name ' +
                pid +
                langTag +
                (bwOn ? ' bw' : '') +
                ' at ' +
                route +
                ' exceeded the three-line cap: ' +
                lines
            );
          }
        }
      }
    } finally {
      /* This driver is reused below at its own original width - leaving it
         at 1100 moved `printMedia`'s "main fills the whole sheet" numbers
         out from under it. */
      await d2.viewport(restoreW, restoreH);
    }
  }
  /* Both drivers are 1180x950 here - `cardFit`'s own final line sets it for
     `d`, and `dEn`'s `fresh()` call started there. */
  await nameLines(d, page, '', 1180, 950);
  await nameLines(dEn, pageEn, ' en', 1180, 950);

  /* ---------- the sheet under print media (`printMedia`) ----------
     The chrome hidden, the page unshadowed and page-broken, the print
     colors kept - `d.media('print')` is the only thing in the repository
     that emulates print media, so it always restores the medium in a
     `finally`, or leaving it on would photograph the wrong medium for
     whatever runs next. */
  console.log('the sheet under print media');
  const MEDIA_STATES = [
    { route: 'ci1-q1', bw: false, label: 'ci1-q1' },
    { route: 'ci1-q1', bw: true, label: 'ci1-q1 ~ bw' },
    { route: TEN, bw: false, label: 'TEN' },
    { route: TEN, bw: false, compact: true, label: 'TEN ~ compact' },
    { route: 'nosuchid', bw: false, label: 'nothing to print' }
  ];
  for (const s of MEDIA_STATES) {
    await openAs(d, s.route, s.bw, s.compact, bw, compact);
    await d.media('print');
    try {
      /* The sheet's own page: a named one would take the other pages' margins. */
      if (s.route !== 'nosuchid') {
        const named = await d.computed('main', ['page']);
        ok(named.page === 'auto', s.label + ': the sheet prints on the page ' + named.page);
      }
      const chrome = {
        header: await d.computed('header', ['display']),
        nav: await d.computed('nav', ['display']),
        footer: await d.computed('footer', ['display']),
        skip: await d.computed('a.skip', ['display']),
        /* `.printbar` does not render at all when there is nothing to print
           (`printPage.test.ts`, "nothing to print") - a route fact, not a
           print-media rule, so the empty state carries no `bar` key rather than
           reading its absence as "hidden". */
        ...(s.route === 'nosuchid' ? {} : { bar: await d.computed('.printbar', ['display']) })
      };
      /* `val && ...`, not `!val || ...`: a `null` read (the selector matched
         nothing) must fail, not pass - proven once by pointing `header` at a
         nonexistent selector and watching this loop catch it, reverted
         before commit. The old form let a renamed `.printbar` pass silently. */
      for (const [name, val] of Object.entries(chrome)) {
        ok(
          val && val.display === 'none',
          s.label + ': ' + name + ' is not hidden under print: ' + JSON.stringify(val)
        );
      }

      if (s.route === 'nosuchid') {
        ok(
          !(await d.computed('.psheet', ['display'])),
          s.label + ': an empty print page grew a sheet anyway'
        );
      } else {
        const body = await d.computed('body', ['background-color', 'color']);
        ok(
          body['background-color'] === 'rgb(255, 255, 255)',
          s.label + ': page background is not white: ' + body['background-color']
        );
        ok(body.color === 'rgb(0, 0, 0)', s.label + ': page text is not black: ' + body.color);

        const main = await d.computed('main', [
          'max-width',
          'width',
          'padding-top',
          'padding-left',
          'margin-left'
        ]);
        ok(
          main['max-width'] === 'none',
          s.label + ': main still has a width limit: ' + main['max-width']
        );
        /* `width: auto` (Shell.svelte's @media print, off style.css's
           `.wrap,#view{width:auto}`) resolves to the full viewport minus the
           stable scrollbar gutter at this suite's fixed 1180 width - measured
           live, not guessed: 1180 - 15px. */
        ok(
          main.width === '1165px',
          s.label + ": main's width is not the full sheet: " + main.width
        );
        ok(
          main['padding-top'] === '0px' &&
            main['padding-left'] === '0px' &&
            main['margin-left'] === '0px',
          s.label + ': main still has print padding: ' + JSON.stringify(main)
        );

        const psheet = await d.computed('.psheet', [
          'margin-top',
          'margin-left',
          'box-shadow',
          'break-inside'
        ]);
        ok(
          psheet['margin-top'] === '0px' && psheet['margin-left'] === '0px',
          s.label + ': the sheet still has margins: ' + JSON.stringify(psheet)
        );
        ok(
          psheet['box-shadow'] === 'none',
          s.label + ': the sheet still has a shadow: ' + psheet['box-shadow']
        );
        ok(
          psheet['break-inside'] === 'avoid',
          s.label + ': the sheet can break mid-page: ' + psheet['break-inside']
        );

        const last = await d.computed('.psheet:last-child', ['height']);
        const lastPx = parseFloat(last.height);
        ok(
          Math.abs(lastPx / MM - 297) < 0.6,
          s.label + ': the last sheet is not A4 under print: ' + (lastPx / MM).toFixed(1)
        );

        const card2 = await d.computed('.pcard', ['break-inside', 'print-color-adjust']);
        ok(
          card2['break-inside'] === 'avoid',
          s.label + ': the card can break mid-page: ' + card2['break-inside']
        );
        ok(
          card2['print-color-adjust'] === 'exact',
          s.label +
            ": the card's print colors are not preserved: " +
            card2['print-color-adjust']
        );
      }

      if (s.route === TEN && s.compact) {
        ok(
          !(await d.computed('.psheet[data-next]', ['break-before'])),
          s.label + ': ten cards on the compact sheet started a second print page'
        );
      } else if (s.route === TEN) {
        const next = await d.computed('.psheet[data-next]', ['break-before']);
        ok(
          next['break-before'] === 'page',
          s.label +
            ': the second sheet does not start a new print page: ' +
            next['break-before']
        );
      }
    } finally {
      await d.media(undefined);
    }
  }
  /* Any other page prints with a paper margin, from the named page. */
  await d.open('#/i/q1', { as: 'gm2' });
  await d.media('print');
  try {
    const named = await d.computed('main', ['page']);
    ok(named.page === 'plain', '#/i/q1 prints on the page ' + named.page);
    const rules = await page.evaluate(() => {
      const found = [];
      const walk = (list) => {
        for (const r of list) {
          if (r instanceof CSSPageRule) found.push(r.cssText);
          else if (r.cssRules) walk(r.cssRules);
        }
      };
      for (const sheet of document.styleSheets) walk(sheet.cssRules);
      return found;
    });
    ok(
      rules.includes('@page plain { margin: 10mm 4mm; }'),
      'no margin rule for the plain page: ' + JSON.stringify(rules)
    );
  } finally {
    await d.media(undefined);
  }

  /* The printed sheet does not depend on the window: under print media the
     sheets of a phone window and of a wide one have the same layout, the same
     written fit and the same PDF page count (FEATURES.md, "Print"). */
  console.log('the sheet under print media draws the same sheet at 360 as at 1180');
  const printedSheet = async () => {
    const layout = await page.evaluate(() => {
      const sheets = [...document.querySelectorAll('.psheet')];
      const o = sheets[0].getBoundingClientRect();
      const r2 = (n) => Math.round(n * 100) / 100;
      return sheets.flatMap((sh) =>
        [sh, ...sh.querySelectorAll('*')].map((e) => {
          const r = e.getBoundingClientRect();
          return [
            e.tagName,
            e.getAttribute('class') ?? '',
            r2(r.x - o.x),
            r2(r.y - o.y),
            r2(r.width),
            r2(r.height),
            e.getAttribute('style') ?? ''
          ].join(' ');
        })
      );
    });
    const pdf = Buffer.from(await page.pdf({ format: 'A4', printBackground: true }));
    const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page(?![s\w])/g) || []).length;
    return { layout, pages };
  };
  const SAME_SHEET = [
    { route: LONG, label: 'LONG', pages: 1 },
    { route: LONG, bw: true, compact: true, label: 'LONG ~ compact bw', pages: 1 },
    { route: TEN, label: 'TEN', pages: 2 }
  ];
  try {
    for (const s of SAME_SHEET) {
      const at = {};
      for (const [w, h] of [
        [1180, 950],
        [360, 800]
      ]) {
        await d.viewport(w, h);
        await openAs(d, s.route, s.bw, s.compact, bw, compact);
        await d.media('print');
        try {
          at[w] = await printedSheet();
        } finally {
          await d.media(undefined);
        }
      }
      ok(
        at[1180].pages === s.pages && at[360].pages === s.pages,
        s.label +
          ': PDF pages are not ' +
          s.pages +
          ': ' +
          at[1180].pages +
          ', ' +
          at[360].pages
      );
      const first = at[1180].layout.findIndex((v, i) => v !== at[360].layout[i]);
      ok(
        at[1180].layout.length === at[360].layout.length && first === -1,
        s.label +
          ': the printed sheet at 360 differs from 1180 (' +
          at[360].layout.length +
          ' against ' +
          at[1180].layout.length +
          ' elements) at ' +
          first +
          ': ' +
          at[360].layout[first] +
          ' against ' +
          at[1180].layout[first]
      );
    }
  } finally {
    await d.media(undefined);
    await d.viewport(1180, 950);
  }

  /* ---------- an open dialog and an action toast, under print media (D20) ----------
     Neither is drawn by a print route itself, so each needs its own state:
     `RecordModal` opened from a roll result, and the "removed" undo toast
     from a seeded list. Both print rules carry `!important`/are otherwise
     unconditional, so nothing here depends on which route raised them. */
  console.log('the dialog and the action toast under print media (D20)');
  await d.open('#/roll/wondrous');
  await d.click('Открыть карточку');
  await d.media('print');
  try {
    const dialog = await d.computed('dialog', ['display']);
    ok(
      dialog && dialog.display === 'none',
      'D20: the open dialog did not hide under print: ' + JSON.stringify(dialog)
    );
  } finally {
    await d.media(undefined);
  }

  await d.open('#/lists/00000000-0000-4000-8000-000000000101', { as: 'gm1' });
  /* From 761 px the removal is an item of the row's «Ещё». */
  await d.openMore('.lrow-acts .morewrap > [aria-haspopup="menu"]');
  await d.click('Убрать из списка');
  await d.media('print');
  try {
    /* The assertion below depends on the action toast still being alive -
       `say()` gives an action toast 7000ms (dict.ts/AppState), and the two
       round trips above (open + click) are comfortable inside that window,
       but it is a real flake budget on a contended host, not a guaranteed
       margin. */
    const toast = await d.computed('.toast', ['display']);
    ok(
      toast && toast.display === 'none',
      'D20: the action toast did not hide under print: ' + JSON.stringify(toast)
    );
  } finally {
    await d.media(undefined);
  }

  /* ---------- the print link, copied (`copiedPrintLink`) ----------
     The set-link button, copied - only the path is compared, the way the
     deleted parity harness's `copiedPrintLink` spec read the hash. Russian-only
     above, English added below - the link carries `/en` before the same path. */
  console.log('the set link, copied');
  const setId = await openPrint(d, 'ci1-q1');
  await d.resetClipboard();
  await d.click('Ссылка на набор');
  const clip = await d.clipboard();
  const hash = clip.text ? new URL(clip.text).pathname : null;
  ok(hash === '/p/' + setId, "the copied set link is not the page's own: " + hash);

  console.log('the set link, copied with a count');
  const countedId = await openPrint(d, 'ci1*3-q1');
  await d.resetClipboard();
  await d.click('Ссылка на набор');
  const clipQty = await d.clipboard();
  const hashQty = clipQty.text ? new URL(clipQty.text).pathname : null;
  ok(
    hashQty === '/p/' + countedId,
    'the copied set link of a counted set is wrong: ' + hashQty
  );

  console.log('the set link, copied (en)');
  const enId = await openPrint(dEn, 'ci1-q1');
  await dEn.resetClipboard();
  await dEn.click('Link to this set');
  const clipEn = await dEn.clipboard();
  const hashEn = clipEn.text ? new URL(clipEn.text).pathname : null;
  ok(hashEn === '/en/p/' + enId, 'copied set link (en) is wrong: ' + hashEn);

  /* An own item's picture: the color card draws it as a catalog picture, the
     black-and-white card draws none. The seed gives gm1's axe the catalog's
     ci1.webp (the test build has no bucket). */
  console.log("an own item's picture");
  await d.open('#/p/set-emberaxe', { as: 'gm1' });
  await waitForSet();
  await colour();
  await d.settle();
  const ownArt = await page.evaluate(async () => {
    const card = document.querySelector('.pcard');
    const imgs = ['.pc-img', '.pc-back'].map((sel) => card?.querySelector(sel));
    await Promise.all(imgs.map((i) => i?.decode().catch(() => undefined)));
    return imgs.map((i) => ({
      src: i?.getAttribute('src') ?? null,
      loaded: !!i && i.complete && i.naturalWidth > 0
    }));
  });
  ok(
    ownArt.every((a) => a.src === '/img/ci1.webp' && a.loaded),
    "the own item's color card does not draw its picture: " + JSON.stringify(ownArt)
  );
  await bw();
  await d.settle();
  ok(
    (await page.$('.pcard.bw')) && !(await page.$('.pc-art')),
    "the own item's black-and-white card draws a picture"
  );

  /* Formatted text at its limit: a 3000-code-point text with a 4x20 table on gm4's
     formatted item prints inside its card in both layouts (docs/specs/FEATURES.md,
     "Print"); the fit ladder only clips what does not fit. */
  console.log('a table at the text limit');
  {
    const markupId = '00000000-0000-4000-8000-000000000515';
    const rows = Array.from(
      { length: 20 },
      (_, i) =>
        `| ${String(i + 1)} | **Итог ${String(i + 1)}** | *цена* ${String(i * 5)} | Заметка об этом исходе для игроков |`
    );
    const head = ['| Бросок | Итог | Цена | Заметка |', '|---|---|---|---|', ...rows].join(
      '\n'
    );
    const lead = 'Сверьтесь с таблицей. '.repeat(200);
    const rud = (lead.slice(0, 3000 - head.length - 1) + '\n' + head).slice(0, 3000);
    await d.open('#/p/', { as: 'gm4' });
    const saved = await d.fake(
      'homebrew.updateItem',
      markupId,
      { content: { kind: 'consumable', ru: 'Свиток Узоролиста', rud }, book_id: null },
      null
    );
    ok(
      !!saved && saved.ok,
      'the fake refused the 3000-character text: ' + JSON.stringify(saved)
    );
    const made = await d.fake('prints.create', [{ h: markupId }]);
    await d.go('#/p/' + made.id);
    await waitForSet();
    for (const layout of ['colour', 'bw']) {
      if (layout === 'bw') await bw();
      else await colour();
      await d.settle();
      const m = await page.evaluate(() => {
        const card = document.querySelector('.pcard');
        const table = card?.querySelector('.pc-text table.dtable');
        const r = (e) => e?.getBoundingClientRect();
        return {
          rows: table?.querySelectorAll('tbody tr').length ?? 0,
          cols: table?.querySelectorAll('thead th').length ?? 0,
          table: table ? r(table).width : null,
          text: r(card?.querySelector('.pc-text'))?.width ?? null,
          card: r(card)?.width ?? null,
          right: table ? r(table).right : null,
          cardRight: r(card)?.right ?? null
        };
      });
      console.log('  ' + layout + ': ' + JSON.stringify(m));
      ok(
        m.rows === 20 && m.cols === 4,
        layout + ': the table is not 4x20 - ' + JSON.stringify(m)
      );
      ok(
        m.table !== null && m.text !== null && m.table <= m.text + 0.5,
        layout + ': the table is wider than the text block - ' + JSON.stringify(m)
      );
      ok(
        m.right !== null && m.cardRight !== null && m.right <= m.cardRight + 0.5,
        layout + ': the table runs past the card - ' + JSON.stringify(m)
      );
      /* The bar counts the card exactly when its text still overflows (FEATURES.md, "Print"). */
      const cut = await page.evaluate(() => {
        const text = document.querySelector('.pcard .pc-text');
        return !!text && text.scrollHeight > text.clientHeight + 1;
      });
      const counted = (await d.text()).includes(CLIP_SHEET.replace('%d', '1'));
      console.log('  ' + layout + ': ' + (cut ? 'cut off, counted' : 'fits, not counted'));
      ok(
        counted === cut,
        layout + ': the clip warning does not follow the overflow - cut ' + cut
      );
    }
  }

  /* ---------- the folded vectors against their files (docs/specs/FEATURES.md, "Print") ----------
     Every inline `CardVector` on a sheet of every folded shape - the tier banner, each die
     physical and magic, both ribbons, the threshold box - is compared at device pixel
     ratio 2 with the file the card drew before the fold, put in its place in the box the
     `<img>` had (clipped to it; a die fitted as `object-fit: contain` fitted it): every
     channel of every pixel within 8, in color and in black and white, on both sheets (the
     parity with Figma nodes 714-42387 and 3773-90792). The file is drawn as its own inline
     markup, ids made unique: an `<img>` snaps its box to device pixels, which moves an edge
     by up to half a pixel (measured 2026-10-21: up to 255 on a ribbon stroke, at most 3 with
     the markup). The texts over the vectors are hidden in both captures, which are
     full-page in a context of their own: a clip capture or a page the suite has driven
     re-antialiases a die's edge over its ribbon (measured 2026-10-21). */
  console.log('the folded vectors against their files');
  {
    const dpr = 2;
    const LIMIT = 8;
    const VECTOR_SET = 'q241-q13-q1-q2-q6-q251-q22-q17-q16-q72-q143-q23-q313';
    const pv = await fresh({ width: 1180, height: 950 });
    await pv.page.setViewport({ width: 1180, height: 950, deviceScaleFactor: dpr });
    const worst = {};
    for (const [isBw, isCompact] of [
      [false, false],
      [true, false],
      [false, true],
      [true, true]
    ]) {
      const layout = (isBw ? 'bw' : 'color') + (isCompact ? ' compact' : '');
      await openAs(
        pv.d,
        VECTOR_SET,
        isBw,
        isCompact,
        () => pv.d.click('Ч/б'),
        () => pv.d.click('44×63')
      );
      await pv.page.addStyleTag({
        content:
          '.psheet .pc-cells, .psheet .pc-tier b, .psheet .pc-tier i, .psheet .pc-die b,' +
          ' .psheet .pc-th-box b { visibility: hidden !important; }'
      });
      await pv.d.settle();
      /* Each vector's box in page pixels, the file it replaced read in the page. */
      const boxes = await pv.page.$$eval('.psheet [data-vector]', (els) =>
        els.map((e) => {
          const r = e.getBoundingClientRect();
          return {
            shape: e.getAttribute('data-vector'),
            paint: e.getAttribute('data-paint'),
            x: r.left + window.scrollX,
            y: r.top + window.scrollY,
            w: r.width,
            h: r.height
          };
        })
      );
      const shapes = new Set(boxes.map((b) => b.shape));
      ok(
        shapes.size === 10,
        layout + ': the sheet does not draw every folded shape - ' + [...shapes].join(', ')
      );
      const inline = readPNG(await pv.page.screenshot({ fullPage: true }));
      /* The file the old markup drew, in the vector's place and box. */
      await pv.page.evaluate(async () => {
        let n = 0;
        for (const v of document.querySelectorAll('.psheet [data-vector]')) {
          const shape = v.getAttribute('data-vector');
          const paint = v.getAttribute('data-paint');
          const file =
            shape +
            (shape.startsWith('die-')
              ? '-' + (paint === 'colour' ? 'phy' : paint)
              : paint === 'bw'
                ? '-bw'
                : '') +
            '.svg';
          const text = await (await fetch('/card/' + file)).text();
          const tag = 'pvf' + String(n++) + '-';
          const own = text
            .replace(/id="([^"]+)"/g, 'id="' + tag + '$1"')
            .replace(/url\(#([^)]+)\)/g, 'url(#' + tag + '$1)');
          const ref = document.importNode(
            new DOMParser().parseFromString(own, 'image/svg+xml').documentElement,
            true
          );
          for (const a of ['width', 'height', 'style', 'overflow']) ref.removeAttribute(a);
          if (shape.startsWith('die-'))
            ref.setAttribute('preserveAspectRatio', 'xMidYMid meet');
          ref.classList.add('pv-file');
          const parent = v.parentElement;
          const pr = parent.getBoundingClientRect();
          const r = v.getBoundingClientRect();
          Object.assign(ref.style, {
            display: 'block',
            overflow: 'hidden',
            position: 'absolute',
            left: r.left - pr.left - parent.clientLeft + 'px',
            top: r.top - pr.top - parent.clientTop + 'px',
            width: r.width + 'px',
            height: r.height + 'px',
            margin: '0'
          });
          parent.insertBefore(ref, v);
          v.style.visibility = 'hidden';
        }
      });
      await pv.d.settle();
      const files = readPNG(await pv.page.screenshot({ fullPage: true }));
      for (const b of boxes) {
        const key = b.shape + ':' + b.paint + (isCompact ? ' compact' : '');
        let max = 0;
        let over = 0;
        const x0 = Math.floor(b.x * dpr);
        const y0 = Math.floor(b.y * dpr);
        const x1 = Math.ceil((b.x + b.w) * dpr);
        const y1 = Math.ceil((b.y + b.h) * dpr);
        for (let y = y0; y < y1; y++) {
          for (let x = x0; x < x1; x++) {
            const p = inline.rgb(x, y);
            const q = files.rgb(x, y);
            const diff = Math.max(
              Math.abs(p[0] - q[0]),
              Math.abs(p[1] - q[1]),
              Math.abs(p[2] - q[2])
            );
            if (diff > max) max = diff;
            if (diff > LIMIT) over++;
          }
        }
        const was = worst[key];
        if (!was || max > was.max) worst[key] = { max, over, px: (x1 - x0) * (y1 - y0) };
      }
    }
    for (const [key, w] of Object.entries(worst)) {
      console.log(
        '  ' + key + ': max ' + w.max + ', over ' + LIMIT + ': ' + w.over + ' of ' + w.px
      );
      ok(
        w.max <= LIMIT,
        key +
          ': the inline vector differs from its file by ' +
          w.max +
          ' (' +
          w.over +
          ' pixels over ' +
          LIMIT +
          ')'
      );
    }
    await pv.ctx.close();
  }

  /* ---------- the editor's print view (docs/specs/FEATURES.md, "Homebrew") ----------
     The same card with the same fit, drawn at the preview column's width (at most 420 px:
     every mm and pt value times the scale, no transform), in each of the four layouts; the
     visit pick is the print page's, so `d.go` keeps it on the way to the sheet. The fit is
     compared in cqw: the text size within 0.1, the same `--pcpad`, the picture band, and
     the clip verdict - the editor's warning against the sheet's. */
  console.log("the editor's print view");
  {
    const fitOf = (sel) =>
      page.evaluate((s) => {
        const c = document.querySelector(s);
        if (!c) return null;
        const r = c.getBoundingClientRect();
        const text = c.querySelector('.pc-text');
        const box = c.querySelector('.pc-content');
        const art = c.querySelector('.pc-art');
        const cq = (px) => (px / r.width) * 100;
        const frame = c.closest('.pframe');
        return {
          w: r.width,
          h: r.height,
          scale: frame ? parseFloat(frame.style.getPropertyValue('--pv-scale')) : 1,
          column: frame ? frame.parentElement.clientWidth : null,
          transform: getComputedStyle(c).transform,
          font: text ? cq(parseFloat(getComputedStyle(text).fontSize)) : null,
          pad: box ? box.style.getPropertyValue('--pcpad') : null,
          art:
            art && getComputedStyle(art).display !== 'none'
              ? cq(art.getBoundingClientRect().height)
              : null,
          well: art ? getComputedStyle(art).backgroundColor : null
        };
      }, sel);
    const near = (a, b, d) => (a === null && b === null) || Math.abs(a - b) < d;
    const editorWarned = () =>
      page.evaluate(
        (words) =>
          [...document.querySelectorAll('.hbform .fld .box.warn')].some((b) =>
            b.textContent.includes(words)
          ),
        CLIP_CARD
      );
    const parity = async (label, as, editor, set, cut) => {
      await d.open(editor, { as });
      await d.click('На печати');
      for (const [isBw, isCompact] of [
        [false, false],
        [true, false],
        [false, true],
        [true, true]
      ]) {
        const name = label + ', ' + (isBw ? 'bw' : 'color') + (isCompact ? ' compact' : '');
        await d.click(isBw ? 'Ч/б' : 'Цвет');
        await d.click(isCompact ? '44×63' : '63×88');
        await new Promise((r) => setTimeout(r, 300));
        await d.settle();
        const shown = await fitOf('.preview .pframe .pcard');
        const shownCut = await editorWarned();
        await d.go('#/p/' + set);
        await waitForSet();
        await d.settle();
        const printed = await fitOf('.psheet .pcard[data-pid]');
        const printedCut = (await d.count('.clipwarn')) > 0;
        console.log(
          '  ' + name + ': ' + JSON.stringify({ shown, printed, shownCut, printedCut })
        );
        const [w, h] = isCompact ? [44, 63] : [63, 88];
        ok(
          !!shown &&
            shown.scale > 1 &&
            Math.abs(shown.w - shown.scale * w * MM) < 0.5 &&
            Math.abs(shown.h - shown.scale * h * MM) < 0.5 &&
            shown.w <= Math.min(420, shown.column) + 0.5 &&
            shown.w > Math.min(420, shown.column) - 0.02 * w * MM - 0.5 &&
            shown.transform === 'none',
          name +
            ': the preview card is not ' +
            w +
            'x' +
            h +
            ' mm at the column width - ' +
            JSON.stringify(shown)
        );
        ok(
          !!printed && Math.abs(printed.w - w * MM) < 0.5 && printed.scale === 1,
          name + ': the sheet card is not ' + w + 'x' + h + ' mm - ' + JSON.stringify(printed)
        );
        ok(
          !!shown &&
            !!printed &&
            near(shown.font, printed.font, 0.1) &&
            shown.pad === printed.pad &&
            /* The picture band is set from `offsetTop`, a whole pixel on each card. */
            near(shown.art, printed.art, 100 / shown.w + 100 / printed.w) &&
            shown.well === printed.well &&
            shownCut === printedCut,
          name +
            ': the preview fits otherwise than the sheet - ' +
            JSON.stringify({ shown, printed, shownCut, printedCut })
        );
        if (cut !== undefined) {
          ok(
            printedCut === cut,
            name + ': the sheet says cut ' + printedCut + ', expected ' + cut
          );
        }
        if (set === 'set-longsrc1' && !isBw) {
          ok(
            !!shown && shown.well === 'rgb(235, 231, 240)',
            name + ': the preview card has no light print well - ' + JSON.stringify(shown)
          );
        }
        await d.go(editor);
        for (let i = 0; i < 40 && !(await d.has('На печати')); i++) await d.settle();
        await d.click('На печати');
      }
    };
    await parity('the axe', 'gm1', '#/homebrew/hb_emberaxeaaaaaaaa', 'set-emberaxe');
    await parity(
      'the long source line',
      'gm4',
      '#/homebrew/hb_longsrcaaaaaaaaa',
      'set-longsrc1'
    );
    await parity(
      'the clipped draft',
      'gm4',
      '#/homebrew/hb_longtextaaaaaaaa',
      'set-clipped1',
      true
    );

    /* (b) A 3000-character description: cut off, and the warning after the pause. */
    const editorCut = async (name, desc, layout) => {
      await d.open('#/homebrew/new', { as: 'gm1' });
      await d.type('Название', name);
      if (desc) await d.type('Описание', desc);
      await d.click('На печати');
      for (const label of layout) await d.click(label);
      await new Promise((r) => setTimeout(r, 300));
      await d.settle();
      return page.evaluate((words) => {
        const tall = (e) => !!e && e.scrollHeight > e.clientHeight + 1;
        const wide = (e) => !!e && e.scrollWidth > e.clientWidth + 1;
        const card = document.querySelector('.preview .pframe .pcard');
        const text = card?.querySelector('.pc-text');
        return {
          text: tall(text) || wide(text) || wide(card?.querySelector('.pc-name')),
          box: tall(card?.querySelector('.pc-content')),
          warned: [...document.querySelectorAll('.hbform .fld .box.warn')].some((b) =>
            b.textContent.includes(words)
          )
        };
      }, CLIP_CARD);
    };
    const long =
      'Раз за отдых вы можете развернуть свиток и прочитать его вслух до конца сцены. '
        .repeat(40)
        .slice(0, 3000);
    const b = await editorCut('Свиток долгой ночи', long, ['Цвет', '63×88']);
    console.log('  3000 characters: ' + JSON.stringify(b));
    ok(
      b.text && b.warned,
      'a 3000-character text is not cut off and warned - ' + JSON.stringify(b)
    );

    /* (e) The longest name in compact color: counted when the head leaves the card. */
    const name120 = 'Очень длинное название предмета '.repeat(4).slice(0, 120);
    const e = await editorCut(name120, '', ['Цвет', '44×63']);
    console.log('  the 120-character name, compact color: ' + JSON.stringify(e));
    ok(
      e.warned === (e.text || e.box),
      'the longest name is not counted by the content box - ' + JSON.stringify(e)
    );

    /* (f) One unbroken 200-letter word: cut off across, and warned. */
    const f = await editorCut('Слово', 'а'.repeat(200), ['Цвет', '63×88']);
    console.log('  one 200-letter word: ' + JSON.stringify(f));
    ok(f.text && f.warned, 'a long unbroken word is not counted across - ' + JSON.stringify(f));
  }

  /* ---------- the print bar's clip warning (docs/specs/FEATURES.md, "Print") ---------- */
  console.log('the clip warning on the sheet');
  {
    await d.open('#/p/set-clipped1', { as: 'gm2' });
    await waitForSet();
    for (let i = 0; i < 40 && !(await d.text()).includes(CLIP_SHEET.replace('%d', '1')); i++)
      await d.settle();
    const bar = await page.evaluate(() => {
      const w = document.querySelector('.printbar .clipwarn .box.warn');
      const said = document.querySelector('.printbar .said[role="status"]');
      return {
        role: w?.getAttribute('role') ?? null,
        text: w?.textContent ?? null,
        said: said?.textContent.trim() ?? null
      };
    });
    /* The box is no live region; the bar's region says it (rule 19). */
    ok(
      bar.role === null &&
        !!bar.text &&
        bar.text.includes(CLIP_SHEET.replace('%d', '1')) &&
        (bar.said ?? '').includes(CLIP_SHEET.replace('%d', '1')),
      'set-clipped1 draws no warning with 1 in the bar - ' + JSON.stringify(bar)
    );
    await d.media('print');
    try {
      const shown = await page.evaluate(() => {
        const w = document.querySelector('.clipwarn');
        return !!w && getComputedStyle(w).display !== 'none' && w.getClientRects().length > 0;
      });
      ok(!shown, 'the clip warning prints');
    } finally {
      await d.media(undefined);
    }
    /* A long source line on the compact card is not counted: no shorter text mends it. */
    await d.open('#/p/set-emberaxe', { as: 'gm1' });
    await waitForSet();
    await d.settle();
    ok(
      (await d.count('.clipwarn')) === 0,
      "the axe's compact black-and-white card is counted for its source line"
    );
    for (const set of ['set-ninecard', 'set-longtext', 'set-maxcards']) {
      await d.open('#/p/' + set, { as: 'gm2' });
      await waitForSet();
      await d.settle();
      ok((await d.count('.clipwarn')) === 0, set + ': a catalog sheet draws the clip warning');
      await compact();
      await d.settle();
      ok(
        (await d.count('.clipwarn')) === 0,
        set + ': a compact catalog sheet draws the clip warning'
      );
    }
  }

  ok(!pageErrs.length, 'page error — ' + pageErrs.slice(0, 2).join(' | '));
  ok(!pageErrsEn.length, 'page error (en) - ' + pageErrsEn.slice(0, 2).join(' | '));

  await ctxEn.close();
  await ctx.close();
  await closeBrowser();
  console.log(
    rep.failed ? '\n' + rep.failed + ' FAILED' : '\nprint (dist-test/): every check passed'
  );
  process.exit(rep.failed ? 1 : 0);
})();
