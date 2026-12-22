/* Walks every page and state of the built app, in a real browser, looking
 * for what tests/audit2.js looked for against the live app - script errors,
 * sideways scroll, text clipped by its own box, controls without a name,
 * dead links, pictures that never arrived, repeated ids, and stray
 * "undefined" in the copy - plus two things audit2 never had: axe with
 * `color-contrast` on, and a focus-ring walk over a named subset.
 *
 * Ported from tests/audit2.js; not a fork of it kept in sync by hand. The
 * width is one argument, the way `run-all.js` already splits audit2 into
 * four entries - `node sweep.js 1180` runs one width alone. A trailing
 * `ru`/`en` narrows the languages too - `node sweep.js 1180 ru` runs 1180
 * alone in Russian, with the focus walk (1180 axe'd both
 * languages and ran the focus walk, which made it 1.7x its siblings; the
 * language split is what `run-all.js`'s two 1180 rows pass). No language
 * argument means both, the original shape. */
const { fresh, axe, reporter, closeBrowser, targets } = require('./lib.js');
/* The app's own reading of an address, so a landed path compares as its route key. */
const { addressOf } = require('../../app/src/lib/address.ts');
const {
  HB_FILE,
  IMPORT,
  hbImportOpen,
  importOpen,
  heldNamesFile,
  longNamesFile
} = require('./inventory.js');

const argv = process.argv.slice(2);
const ONLY = argv.map(Number).filter(Boolean);
const WIDTHS = ONLY.length ? ONLY : [360, 390, 768, 1180];
const langArg = argv.find((a) => a === 'ru' || a === 'en');
const LANGS = langArg ? [langArg] : ['ru', 'en'];

const rep = reporter();
const { ok } = rep;

const TABLES = [
  'core_item',
  'core_consumable',
  'hope_and_fear_item',
  'hope_and_fear_consumable',
  'wondrous_environments',
  'dread_gm_toolbox',
  'vault_of_ages',
  'dragons_vault',
  'arazos_artifacts',
  'many_worlds_tavern',
  'pistolheart',
  'last_round_table',
  'escape_the_veiled_halls',
  'fitzgibbons_antiques_and_oddities',
  'formidable_flasks',
  'mighty_treasures',
  'grandams_bags',
  'frames',
  'community_items',
  'alt_item',
  'alt_consumable',
  'eq_weapon',
  'eq_secondary',
  'eq_armor',
  'homebrew'
];

/* Presses a control by its Russian name, or by its English one on an English page. */
async function either(d, how, ru, en) {
  try {
    await d[how](ru);
  } catch {
    await d[how](en);
  }
}

/** Presses a print control signed out, which opens its sign-in prompt; the driver names
 *  it by its text, as a screen reader does. */
const pressPrint = (d) => either(d, 'click', 'Печать', 'Print');

/** Makes gm4's set named by one unbroken 80-character word in its 80-character source, in
 *  the page's language, and waits for its toast. */
async function longSet(d) {
  const ru = (await d.text()).includes('Новый комплект');
  await d.click(ru ? 'Новый комплект' : 'New set');
  await d.type(ru ? 'Название комплекта' : 'Set name', 'Ж'.repeat(80));
  await d.type(ru ? 'Бонус комплекта' : 'Set bonus', 'Бонус.');
  await d.choose('#hb-card-new-set-book', '00000000-0000-4000-8000-000000000451');
  await d.click(ru ? 'Создать комплект' : 'Create set');
  for (let i = 0; i < 40 && !/Комплект «Ж|Set "Ж/.test(await d.text()); i++) await d.settle();
}

/** Waits until a `#/p/` page has left its loading line: its sheet, its sub or its sign-in plate. */
async function printed(d) {
  for (let i = 0; i < 200; i++) {
    if ((await d.count('.printbar, .page-sub, .signin-lead')) > 0) return;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error('the print page never left its loading line');
}

/* audit2's own 41 addresses, plus the routes only tests/app/states.js
 * reaches (`#/tables` bare, `#/i/ci1`) so the sweep's net does
 * not stop short of what the real-input layer opens. */
const PAGES = [
  ['#/roll/std', 'бросок d12'],
  ['#/roll/alt', 'альтернативные таблицы'],
  ['#/roll/catalog', 'вся база'],
  ['#/roll/wondrous_environments', 'wondrous environments'],
  ['#/roll/dread_gm_toolbox', 'dread gm toolbox'],
  ['#/roll/vault_of_ages', 'vault of ages'],
  ['#/roll/dragons_vault', "the dragon's vault"],
  ['#/roll/arazos_artifacts', "arazo's artifacts"],
  ['#/roll/community_items', 'предметы сообществ'],
  ['#/roll/many_worlds_tavern', 'many worlds tavern'],
  ['#/roll/pistolheart', 'pistolheart'],
  ['#/roll/last_round_table', 'the last round table'],
  ['#/roll/escape_the_veiled_halls', 'escape the veiled halls'],
  ['#/roll/fitzgibbons_antiques_and_oddities', "fitzgibbon's antiques & oddities"],
  ['#/roll/formidable_flasks', 'formidable flasks'],
  ['#/roll/mighty_treasures', 'mighty treasures'],
  ['#/roll/grandams_bags', "grandam's bags"],
  ['#/lists', 'списки без входа'],
  ['#/homebrew', 'мои предметы без входа'],
  ['#/homebrew/new', 'новый предмет без входа'],
  ['#/tables/homebrew', 'таблица своих предметов без входа'],
  ['#/lists/00000000-0000-4000-8000-000000000103', 'вторая сумка', 'gm1'],
  ['#/lists/nope', 'списка нет'],
  ['#/s/player-token-1', 'чужой список'],
  ['#/l/zzzz', 'старая ссылка на список'],
  /* Both notes inside the rows of a shared page, and the price «?»'s conversion line
     open (FEATURES.md, "Lists"). */
  ['#/s/gm-token-1', 'общий список: заметки в строках'],
  /* The list notes' area and a row's note area open, in bag mode (FEATURES.md, "Lists"). */
  [
    '#/lists/00000000-0000-4000-8000-000000000101',
    'список: заметки открыты',
    'gm1',
    async (d) => {
      /* Up to 999 px the price mode is in the head's «Ещё» and the list notes open from the
         meta line; up to 760 px a row's «Заметка» is in its unfolded part. */
      if (await d.count('.lhead')) {
        await d.openMore('.lhead-acts .morewrap > [aria-haspopup="menu"]');
        await either(d, 'click', 'Цены: как в книге', 'Prices: as in the book');
        await either(d, 'click', 'Заметки', 'Notes');
      } else {
        await either(d, 'click', 'Как в книге', 'As in the book');
        await either(d, 'click', 'Изменить', 'Edit');
      }
      if (await d.count('button.cbody')) await d.unfold(0);
      await either(d, 'click', 'Заметка', 'Note');
    }
  ],
  ['#/i/ci1', 'карточка Кольцо Тишины'],
  ['#/i/w1', 'карточка'],
  ['#/i/di1', 'карточка Dread'],
  ['#/i/q1', 'карточка снаряжения'],
  ['#/i/voa2_a6', 'карточка Vault of Ages'],
  ['#/i/voa1_t1a', 'карточка снаряжения Vault of Ages'],
  ['#/i/dve25', 'карточка с цепочкой улучшений в обе стороны'],
  ['#/i/dve30', 'карточка со сдвоенным хватом'],
  ['#/i/dve50', 'карточка с Характеристикой Заклинателя'],
  ['#/i/voa4_a3', 'артефакт-оружие Vault of Ages'],
  ['#/i/cc1', 'карточка сообщества'],
  ['#/i/f1', 'карточка фрейма'],
  ['#/i/mw47', 'карточка с любой характеристикой'],
  ['#/i/fa26', 'карточка с карточкой Трансформации'],
  ['#/i/ff4', 'базовая фляга: строка броска и шесть эффектов (самая длинная)'],
  ['#/i/ff40', 'карточка с двумя карточками правил'],
  ['#/i/mt20', 'карточка с двумя наборами характеристик и длинным текстом'],
  ['/#/i/nope', 'предмета нет'],
  /* The four craft-heavy worst cases the legacy craftmob.js swept - the
   * mobile craft block and the dice bar overflow checks below need a page that actually
   * draws `.craft`/`.dicebar`/`.numrow`. */
  ['#/i/w65', 'карточка с крафтом (худший случай 1)'],
  ['#/i/w3', 'карточка с крафтом (худший случай 2)'],
  ['#/i/ci19', 'карточка с крафтом (худший случай 3)'],
  ['#/i/w2', 'карточка с крафтом (худший случай 4)'],
  ['#/search', 'поиск'],
  ['#/roll/core', 'старая ссылка'],
  /* By its old fragment: the host answers the path `/nowhere` with 404.html, and the app
     answers an unknown fragment with the default section. */
  ['/#/nowhere', 'неизвестный адрес -> раздел по умолчанию'],
  ['#/tables', 'таблицы (без указания)'],
  ['#/account', 'аккаунт: вход']
]
  .concat(TABLES.map((t) => ['#/tables/' + t, 'таблица ' + t]))
  .concat([
    ['#/tables/eq_weapon/t3', 'якорь раздела'],
    ['#/tables/eq_weapon/f_tier-2_cls-mag', 'ссылка на фильтры'],
    ['#/tables/community_items/Seaborne', 'якорь сообщества'],
    ['#/tables/many_worlds_tavern/warrens', 'якорь мира'],
    ['#/tables/pistolheart/2', 'якорь тома']
  ])
  /* The print page's states, three drawn sheets and the two print prompts, at every
     width. The sheets are seeded print sets (`tests/app/lib.js`, `PRINT_SETS`). */
  .concat([
    ['#/p/set-twocards', 'печать: вход', undefined, printed],
    ['#/p/bad', 'печать: ошибка в адресе', undefined, printed],
    ['#/print/ci1-q1', 'печать: старая ссылка'],
    ['#/p/set-expired1', 'печать: набор не найден', 'gm2', printed],
    ['#/p/set-allgone1', 'печать: предметы удалены', 'gm2', printed],
    ['#/p/set-twocards', 'печать: два предмета', 'gm2', printed],
    ['#/p/set-missing1', 'печать: удалённый предмет', 'gm2', printed],
    ['#/p/set-clipped1', 'печать: текст не помещается', 'gm2', printed],
    ['#/i/ci1', 'печать без входа: карточка', undefined, pressPrint],
    [
      '#/tables/core_item',
      'печать без входа: панель выбора',
      undefined,
      async (d) => {
        await either(d, 'tick', 'Первоклассный Спальный Мешок', 'Premium Bedroll');
        await pressPrint(d);
      }
    ]
  ])
  /* An optional third element signs that seed user in. */
  .concat([
    ['#/tables/homebrew', 'таблица своих предметов', 'gm1'],
    ['#/tables/eq_weapon', 'таблица снаряжения со своими предметами', 'gm1'],
    ['#/search', 'поиск со своими предметами', 'gm1'],
    ['#/homebrew/hb_emberaxeaaaaaaaa', 'редактор своего предмета', 'gm1'],
    /* The print view: the switches wrap and the printed-size card stays in the column, or
       up to 760 px in the preview sheet, which the editor's bar opens. */
    [
      '#/homebrew/hb_emberaxeaaaaaaaa',
      'редактор своего предмета: вид на печати',
      'gm1',
      async (d) => {
        if (!(await d.count('.preview'))) await either(d, 'click', 'Предпросмотр', 'Preview');
        await either(d, 'click', 'На печати', 'In print');
      }
    ],
    ['#/lists/00000000-0000-4000-8000-000000000101', 'список аккаунта', 'gm1'],
    ['#/lists/00000000-0000-4000-8000-000000000102', 'пустой список аккаунта', 'gm1'],
    ['#/lists', 'списки аккаунта', 'gm1'],
    ['#/homebrew', 'мои предметы', 'gm1'],
    ['#/homebrew', 'мои предметы с поиском', 'gm3'],
    ['#/homebrew/sources', 'мои источники', 'gm1'],
    ['#/homebrew/sets/hb_starsleepsetaaaa', 'открытый комплект с предметами', 'gm3'],
    ['#/homebrew/rules', 'мои карты правил', 'gm1'],
    [
      '#/homebrew',
      'импорт предметов: названия тех, что уже есть',
      'gm3',
      /* gm3 has no stored language, so the English pass draws English labels. The panel's
         caption is uppercase in `innerText`, so the page's `lang` names the language. */
      async (d) => {
        await hbImportOpen(d);
        const en = (await d.count('html[lang="en"]')) > 0;
        await d.upload(heldNamesFile());
        const go = en ? 'Import (12)' : 'Импортировать (12)';
        for (let i = 0; i < 40 && !(await d.text()).includes(go); i++) await d.settle();
        await d.click(en ? 'Update' : 'Обновить');
        await d.click(en ? 'and 2 more' : 'и ещё 2');
      }
    ],
    /* A fourth element opens a panel first: the homebrew import's preview with the
       longest source name, its refused file, and the bulk move (rule 16 at 360). */
    [
      '#/homebrew',
      'импорт предметов: длинное название источника',
      'gm1',
      async (d) => {
        await hbImportOpen(d);
        await d.upload(longNamesFile());
        for (let i = 0; i < 40 && !/Импортировать \(1\)|Import \(1\)/.test(await d.text()); i++)
          await d.settle();
      }
    ],
    [
      '#/homebrew',
      'импорт предметов: файл с ошибками',
      'gm1',
      async (d) => {
        await hbImportOpen(d);
        await d.upload(HB_FILE('errors.json'));
        for (let i = 0; i < 40 && !(await d.count('.errs')); i++) await d.settle();
      }
    ],
    [
      '#/homebrew',
      'перемещение отмеченных предметов',
      'gm1',
      async (d) => {
        for (const name of ['Настой кузнеца', 'Whispering Cap', 'Кольцо с гравировкой'])
          await d.tick(name);
        const more = '.selbarwrap [aria-haspopup="menu"]';
        if (await d.count(more)) await d.openMore(more);
        await either(d, 'click', 'Переместить (3)', 'Move (3)');
      }
    ],
    /* The lists import's longest skip line: an own item the account does not hold. */
    [
      '#/lists',
      'импорт списков: позиции без копии',
      'gm1',
      async (d) => {
        await importOpen(d);
        await d.upload(IMPORT('keys-only-v2.json'));
        for (let i = 0; i < 40 && !/Пропущено позиций|Items skipped/.test(await d.text()); i++)
          await d.settle();
        /* Each list's skip lines sit in a closed fold: open every fold, or the long line is
           never laid out. */
        const folds = (await d.text()).match(/(?:Пропущено|Skipped): \d+/g) ?? [];
        const seen = new Map();
        for (const f of folds) {
          await d.press(f, seen.get(f) ?? 0);
          seen.set(f, (seen.get(f) ?? 0) + 1);
        }
        if (!folds.length) throw new Error('no skip fold to open');
      }
    ],
    /* A fifth element seeds the fake: the Items tab's filter with a section row of 22
       values, its fold open (rule 16 at 360), and the page head's help open. */
    [
      '#/homebrew',
      'фильтры своих предметов: раздел развёрнут',
      'gm1',
      async (d) => {
        if ((await d.count('.fcol')) === 0) await either(d, 'click', 'Фильтры', 'Filters');
        await either(d, 'click', 'и ещё 12', 'and 12 more');
      },
      { items: 66, sections: 20 }
    ],
    [
      '#/tables/homebrew',
      'таблица своих предметов: длинный ряд разделов',
      'gm1',
      /* Below 1000 px the rows are in the sheet; from 1000 px the column shows them. */
      async (d) => {
        if ((await d.count('.fcol')) === 0) await either(d, 'click', 'Фильтры', 'Filters');
      },
      { items: 66, sections: 20 }
    ],
    /* Rule 16 at 360 on the homebrew pages: an 80-character source and an unbroken set
       name. */
    ['#/homebrew/hb_longsrcaaaaaaaaa', 'редактор: длинное название источника', 'gm4'],
    ['#/homebrew', 'мои предметы: длинное название источника', 'gm4'],
    [
      '#/h/00000000-0000-4000-8000-000000000461',
      'чужой предмет в источнике с длинным названием'
    ],
    ['#/homebrew/sets', 'комплект с длинным названием', 'gm4', longSet],
    ['#/tables/homebrew', 'источники свёрнуты', 'gm1', undefined, { items: 66, sources: 14 }],
    ['#/i/ci1', 'карточка со своими улучшениями', 'gm3'],
    ['#/i/q1', 'лестница рангов со своими ступенями', 'gm3'],
    ['#/i/voa4_t3d', 'комплект со своими предметами', 'gm3'],
    /* The item page for everyone, the longest name on it, and the change log's panel with
       a notice at the longest name (rule 16 at 360). */
    ['#/h/00000000-0000-4000-8000-000000000662', 'страница чужого предмета'],
    ['#/h/00000000-0000-4000-8000-000000000615', 'чужой предмет с длинным названием', 'gm2'],
    ['#/lists/00000000-0000-4000-8000-000000000201', 'список с изменениями', 'gm2']
  ]);

/* Six addresses, RU only, at 1180 alone - a round trip a stop, so this
 * alone would cost minutes if it ran everywhere. */
const FOCUS_WALK = [
  { hash: '#/roll/std', label: 'бросок d12' },
  { hash: '#/tables/eq_weapon', label: 'таблица с колонкой фильтров' },
  { hash: '#/lists', label: 'списки', as: 'gm1' },
  { hash: '#/lists/00000000-0000-4000-8000-000000000101', label: 'список', as: 'gm1' },
  { hash: '#/i/ci1', label: 'карточка' },
  { hash: '#/search', label: 'поиск' }
];

/** Tabs through every reachable control, and reads whether the one that has
 *  focus draws a visible ring - `outline` after any animation it triggered
 *  has drained. Stops once focus cycles back to the body, or after a
 *  generous cap, whichever comes first: a stray listener that keeps moving
 *  focus forward must not hang the suite.
 *
 *  Three indicators, any one is enough - the app uses all three, not just
 *  the first two this check started with: most controls draw the browser's
 *  own outline; the text fields' `:focus` rule (style.css) replaces it with
 *  a border color change plus a gold `box-shadow` ring; `NumberField.svelte`
 *  (`.numbox input[type=text]:focus{outline:none;box-shadow:none}`, matching
 *  style.css byte-for-byte) suppresses both on the input itself and
 *  raises the ring on the wrapper via `.numbox:focus-within` instead
 *  (also style.css); and `ListPage.svelte`'s qty/gold fields
 *  (`.lrow-meta input:focus{outline:none;border-color:var(--gold)}`, matching
 *  style.css) show neither outline nor box-shadow at all, only a border
 *  color swap to the app's one accent token. An element-only outline/
 *  box-shadow read misses the second and third shapes and reports a real,
 *  visible ring as absent - measured directly against `dist/` on
 *  `#/roll/std`'s custom-modifier field and `#/lists/a`'s qty/gold fields.
 *
 *  None of the three indicators is checked in isolation, because "has a
 *  box-shadow" and "has a gold border" are also true of plenty of elements
 *  that are not focused at all - `.card`, `.panel` and friends carry a
 *  permanent drop shadow, and `.chip`/`.homebtn` carry a gold border at
 *  rest. The walk therefore reads every ancestor (up to four deep) twice:
 *  once while the element holds focus, once with it blurred a moment later
 *  (settled the same way, so a transitioning box-shadow is not read
 *  mid-flight), and only counts a depth whose indicator is present focused
 *  and *absent* blurred - a ring that does not change on focus is not a
 *  focus ring, whatever else lit it up. Found by review: the first version
 *  of this check read the static case as passing on over a third of
 *  `#/roll/std`'s stops alone. */
async function focusWalk(page, where) {
  await page.evaluate(() => document.body.focus());
  const cap = await page.evaluate(
    () =>
      document.querySelectorAll(
        'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])'
      ).length + 2
  );
  /* The app's one accent color, read off the token rather than hard-coded,
     so a border-color-only focus style compares against what --gold
     actually resolves to in this browser. */
  const gold = await page.evaluate(() => {
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;left:-9999px;border:1px solid var(--gold)';
    document.body.appendChild(probe);
    const v = getComputedStyle(probe).borderTopColor;
    probe.remove();
    return v;
  });
  for (let i = 0; i < cap; i++) {
    await page.keyboard.press('Tab');
    await page.evaluate(async () => {
      const running = document.getAnimations().map((a) => a.finished.catch(() => undefined));
      await Promise.race([Promise.all(running), new Promise((r) => setTimeout(r, 300))]);
    });
    const elHandle = await page.evaluateHandle(() => document.activeElement);
    const isBody = await page.evaluate((el) => !el || el === document.body, elHandle);
    if (isBody) {
      await elHandle.dispose();
      break;
    }
    const at = await page.evaluate(
      async (el, goldColor) => {
        /* Three indicators, read separately rather than pre-collapsed into
           one boolean - a node can carry a permanent gold border (`.chip.on`,
           `.homebtn.on`) alongside a genuinely focus-driven outline, and
           OR-ing them at read time hides the outline's own true-to-false
           transition behind the border's constant true. Comparing the
           combined boolean before and after blur missed exactly this: three
           of `#/roll/std`'s stops carry both, and the outline that really
           does disappear on blur was invisible next to the border that
           never does. */
        const ring = (e) => {
          const c = getComputedStyle(e);
          return {
            outline: c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0,
            box: c.boxShadow !== 'none' && c.boxShadow !== '',
            border:
              c.borderTopStyle !== 'none' &&
              parseFloat(c.borderTopWidth) > 0 &&
              c.borderTopColor === goldColor
          };
        };
        const settle = async () => {
          const running = document
            .getAnimations()
            .map((a) => a.finished.catch(() => undefined));
          await Promise.race([Promise.all(running), new Promise((r) => setTimeout(r, 300))]);
        };
        const nodes = [];
        for (let node = el, depth = 0; node && depth < 4; depth++, node = node.parentElement) {
          nodes.push(node);
        }
        const focused = nodes.map(ring);
        el.blur();
        await settle();
        const blurred = nodes.map(ring);
        /* Put focus back where Tab left it, so the next real Tab keypress
           advances from here rather than restarting from the body. */
        el.focus();
        const name =
          el.tagName +
          (typeof el.className === 'string' && el.className
            ? '.' + el.className.split(/\s+/)[0]
            : '');
        const visible = focused.some(
          (f, i) =>
            (f.outline && !blurred[i].outline) ||
            (f.box && !blurred[i].box) ||
            (f.border && !blurred[i].border)
        );
        return { name, visible };
      },
      elHandle,
      gold
    );
    await elHandle.dispose();
    ok(at.visible, where + ': no visible focus ring on ' + at.name);
  }
}

/** Returns the scroll offset, the anchored section's top and the header's bottom once the
 *  scroll settles. */
async function landedUnderHeader(page, id) {
  let last = -1;
  for (let i = 0; i < 60; i++) {
    const y = await page.evaluate(() => window.scrollY);
    if (y > 0 && y === last) break;
    last = y;
    await new Promise((r) => setTimeout(r, 100));
  }
  return page.evaluate((id) => {
    const sec = document.getElementById(id);
    const head = document.querySelector('header');
    return {
      scrollY: window.scrollY,
      section: sec ? Math.round(sec.getBoundingClientRect().top) : null,
      header: head ? Math.round(head.getBoundingClientRect().bottom) : 0
    };
  }, id);
}

/** Returns the catalog head's measure at the current width: the picker row below 761 px,
 *  else from the top of the group chips in the page head to the bottom of the tab slot
 *  under it (DESIGN.md, "The Head Order Rule"; docs/specs/FEATURES.md, "Tables and search"). */
function headHeight(page) {
  return page.evaluate(() => {
    const pick = document.querySelector('.pickrow');
    if (pick) return Math.round(pick.getBoundingClientRect().height);
    const top = document.querySelector('.tablenav .groups')?.getBoundingClientRect().top;
    const bottom = document
      .querySelector('.page-below .tabslot')
      ?.getBoundingClientRect().bottom;
    return top === undefined || bottom === undefined ? 0 : Math.round(bottom - top);
  });
}

/** Returns the head's cap at `width`: 64 px for the picker row; for the two levels 140 px
 *  from 1000 to 1139 px, where the Russian chips take two lines (131 px at 1000, measured
 *  2026-11-07), and 110 px elsewhere (87 px at 768 and 1180): the tab slot is one row, as
 *  the supplements' books are the picker. */
function headCap(width) {
  return width <= 760 ? 64 : width >= 1000 && width < 1140 ? 140 : 110;
}

(async () => {
  for (const width of WIDTHS) {
    for (const lang of LANGS) {
      const { ctx, page, d } = await fresh({ width, height: 900, lang });
      const errs = [];
      page.on('pageerror', (e) => errs.push(e.message));
      page.on('console', (m) => {
        if (m.type() === 'error') errs.push('console: ' + m.text());
      });

      const pages = PAGES;
      for (const [hash, label, as, enter, seed] of pages) {
        const where = label + ' @' + width + ' ' + lang;
        try {
          /* A signed-in seed user's stored language would replace the run's (gm1 holds
             `ru`), so the run's language goes into the address too. */
          await d.open(hash, as ? { as, lang, ...seed } : {});
          if (as) await d.settled(where);
          if (enter) await enter(d);
        } catch (e) {
          ok(false, where + ': the page did not render - ' + e.message);
          /* Its console errors are this page's, not the next page's. */
          errs.length = 0;
          continue;
        }
        if (as) {
          const drawn = await page.evaluate(() => document.documentElement.lang);
          ok(
            drawn === lang,
            where + ': the page draws lang="' + drawn + '", not "' + lang + '"'
          );
        }
        await page.evaluate(() => window.scrollTo(0, 0));

        const rep2 = await page.evaluate((w) => {
          const out = {
            ids: [],
            noName: [],
            clipped: [],
            badLinks: [],
            undef: false,
            overflow: 0,
            craftBad: [],
            tabRows: 0
          };
          out.tabRows = new Set(
            [...document.querySelectorAll('nav.tabs a')].map((a) =>
              Math.round(a.getBoundingClientRect().top)
            )
          ).size;
          out.overflow =
            document.documentElement.scrollWidth - document.documentElement.clientWidth;
          out.undef = /\bundefined\b/.test(document.body.innerText);

          const ids = {};
          document.querySelectorAll('[id]').forEach((e) => {
            ids[e.id] = (ids[e.id] || 0) + 1;
            if (ids[e.id] === 2) out.ids.push(e.id);
          });

          const named = (e) => {
            const t = (e.textContent || '').trim();
            return !!(
              t ||
              e.getAttribute('aria-label') ||
              e.getAttribute('title') ||
              e.getAttribute('aria-labelledby') ||
              e.value
            );
          };
          document.querySelectorAll('button, a[href], input, select, textarea').forEach((e) => {
            if (e.type === 'hidden' || e.closest('[hidden]')) return;
            const box = e.getBoundingClientRect();
            if (!box.width && !box.height) return;
            if (!named(e) && !e.placeholder) out.noName.push(e.tagName + '.' + e.className);
          });

          document
            .querySelectorAll(
              '.card-name a, .card-name span, .badge, .chip, .btn, .lbl, .rnum, .tab, ' +
                '.craft, .dicebar, .numrow'
            )
            .forEach((e) => {
              const style = getComputedStyle(e);
              /* A visually hidden label (`.vh`, or its rule under a media query) has no box
                 to clip in. */
              if (style.clipPath === 'inset(50%)') return;
              if (e.scrollWidth > e.clientWidth + 1 && style.overflow !== 'visible')
                out.clipped.push(
                  (e.className || e.tagName) + ': ' + e.textContent.trim().slice(0, 28)
                );
            });

          /* The legacy craftmob.js's three extra reads on the craft block, ported
           * onto the same walk rather than a second one: a spill past either
           * edge, a caption squeezed under 60px, and a craft link under the
           * 12px tap-height floor. */
          document.querySelectorAll('.craft, .dicebar, .numrow').forEach((el) => {
            const r = el.getBoundingClientRect();
            if (r.right > w + 1)
              out.craftBad.push(
                el.className + ' spills past the right edge (' + Math.round(r.right) + ')'
              );
            if (r.left < -1) out.craftBad.push(el.className + ' spills past the left edge');
            if (r.height > 0 && r.width < 60)
              out.craftBad.push(el.className + ' squeezed to ' + Math.round(r.width) + 'px');
          });
          document.querySelectorAll('.craft a').forEach((a) => {
            const r = a.getBoundingClientRect();
            if (r.height < 12)
              out.craftBad.push('craft link is only ' + Math.round(r.height) + 'px tall');
          });

          /* An in-app link is a path; a site file or page beside the app is not a route. */
          document.querySelectorAll('a[href^="/"]').forEach((a) => {
            const href = a.getAttribute('href');
            if (/^\/(pages|schema|img|og|card)\/|\.(txt|json|csv|html)$/.test(href)) return;
            const h = href
              .replace(/^\/i\/en\//, '/i/')
              .replace(/^\/en\//, '/')
              .slice(1);
            const known =
              /^(roll\/(std|alt|catalog|wondrous_environments|dread_gm_toolbox|vault_of_ages|dragons_vault|arazos_artifacts|community_items|many_worlds_tavern|pistolheart|last_round_table|escape_the_veiled_halls|fitzgibbons_antiques_and_oddities|formidable_flasks|mighty_treasures|grandams_bags)|tables|lists|search|print\/|i\/|h\/|l\/|lists\/|account$|homebrew(\/|$))/.test(
                h
              );
            if (!known) out.badLinks.push(h);
          });
          return out;
        }, width);

        const landed = addressOf(
          ...(await page.evaluate(() => [location.pathname, location.hash]))
        ).hash;
        if (/^#\/(roll\/|tables|lists$|search|l\/|i\/)/.test(hash))
          ok(
            landed === hash,
            where + ': address changed on its own — asked for ' + hash + ', landed on ' + landed
          );

        ok(!errs.length, where + ': console error — ' + errs.slice(0, 2).join(' | '));
        errs.length = 0;
        ok(rep2.overflow <= 0, where + ': horizontal scroll of ' + rep2.overflow + 'px');
        ok(!rep2.undef, where + ': the page printed undefined');
        ok(!rep2.ids.length, where + ': duplicate id — ' + rep2.ids.join(', '));
        ok(
          !rep2.noName.length,
          where + ': unnamed element — ' + rep2.noName.slice(0, 3).join(', ')
        );
        ok(
          !rep2.clipped.length,
          where + ': text clipped — ' + rep2.clipped.slice(0, 3).join(' | ')
        );
        ok(
          !rep2.badLinks.length,
          where + ': link to nowhere — ' + rep2.badLinks.slice(0, 3).join(', ')
        );
        ok(!rep2.craftBad.length, where + ': craft — ' + rep2.craftBad.slice(0, 3).join(' | '));
        /* Six tabs hold one row at 768 and 1180 in both languages: docs/specs/FEATURES.md, "Chrome". */
        if (width >= 768)
          ok(rep2.tabRows <= 1, where + ': the header tabs wrap to ' + rep2.tabRows + ' rows');

        if (/^таблица /.test(label)) {
          const head = await headHeight(page);
          const cap = headCap(width);
          ok(head > 0 && head <= cap, where + ': the catalog head ' + head + 'px, cap ' + cap);
        }

        /* Every pressable control is a thumb target up to 600 px, else at least 24 px or
           spaced (DESIGN.md, "The Phone-First Rule"); `targets` names what fails its hit test. */
        const floor = width <= 600 ? 40 : 24;
        for (const t of await targets(
          page,
          width <= 600 ? { floor: 40, menuFloor: 44 } : { floor: 24, spacing: true }
        ))
          ok(
            false,
            where +
              ': a target under ' +
              floor +
              ' px - ' +
              t.sel +
              ' «' +
              t.name +
              '» ' +
              t.w +
              'x' +
              t.h
          );

        const broken = await page.evaluate(() =>
          [...document.images]
            .filter((i) => i.complete && !i.naturalWidth)
            .map((i) => i.getAttribute('src'))
        );
        ok(
          !broken.length,
          where + ': picture failed to load — ' + broken.slice(0, 2).join(', ')
        );

        /* axe, right here - the page is already open, so this is not an
         * extra navigation. Contrast and heading order are a function of
         * tokens and DOM order, not of which language's text occupies a
         * node - so at the three narrow widths axe runs RU only, and
         * 1180 alone keeps both
         * languages; a real production fix would show up in whichever
         * language reaches it first, so nothing measurable is lost. No
         * rule is disabled (`tests/app/lib.js`, `axe()`). */
        if (width === 1180 || lang === 'ru') {
          const violations = await axe(page);
          for (const v of violations) {
            ok(
              false,
              where + ': axe ' + v.id + ' (' + String(v.impact) + ') x' + String(v.nodes.length)
            );
          }
        }
      }
      /* A section link scrolls, and lands with its heading just below the sticky header:
         at or under its bottom, and within 40 px of it. */
      for (const [hash, id] of [
        ['#/tables/vault_of_ages/tA', 'sec-tA'],
        ['#/tables/many_worlds_tavern/warrens', 'sec-warrens']
      ]) {
        const where = 'раздел таблицы ' + hash + ' @' + width + ' ' + lang;
        await d.open(hash);
        const at = await landedUnderHeader(page, id);
        ok(at.scrollY > 0, where + ': the page did not scroll to the section');
        ok(
          at.section !== null && at.section >= at.header - 1 && at.section <= at.header + 40,
          where +
            ': the section top ' +
            at.section +
            ' is not within 40 px under the header bottom ' +
            at.header
        );
      }
      /* The head at the widths no run width reaches, as gm2 (the seventh group chip drawn,
         the worst case): the picker row at 500-700 px, the two-line head at 1050 px; each
         height printed. */
      if (width === 768) {
        for (const w of [500, 600, 700, 1050]) {
          await d.viewport(w, 900);
          for (const t of ['many_worlds_tavern', 'core_item', 'eq_weapon']) {
            const where = 'шапка таблиц #/tables/' + t + ' @' + w + ' ' + lang;
            await d.open('#/tables/' + t, { as: 'gm2', lang });
            await d.settled(where);
            const head = await headHeight(page);
            console.log('  head ' + t + ' @' + w + ' ' + lang + ': ' + head + ' px');
            ok(head > 0, where + ': no catalog head');
            ok(
              head <= headCap(w),
              where + ': the catalog head ' + head + 'px, cap ' + headCap(w)
            );
          }
        }
        /* The roll head at 1050 px, where the Russian pills wrap beside the help button
           (DESIGN.md, "The Head Order Rule"): no two parts overlap, none leaves the head
           and the page does not scroll sideways. */
        await d.viewport(1050, 900);
        for (const hash of [
          '#/roll/vault_of_ages',
          '#/roll/catalog',
          '#/roll/mighty_treasures'
        ]) {
          const where = 'шапка броска ' + hash + ' @1050 ' + lang;
          await d.open(hash, { lang });
          await d.settled(where);
          const bad = await page.evaluate(() => {
            const head = document.querySelector('.page-head');
            if (!head) return 'no .page-head';
            const box = head.getBoundingClientRect();
            const parts = [...head.querySelectorAll(':scope > *')]
              .map((e) => e.getBoundingClientRect())
              .filter((r) => r.width > 0 && r.height > 0);
            for (const [i, a] of parts.entries()) {
              if (a.left < box.left - 1 || a.right > box.right + 1)
                return 'part outside the head';
              for (const b of parts.slice(i + 1)) {
                const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
                const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
                if (w > 1 && h > 1) return 'two parts overlap';
              }
            }
            return document.documentElement.scrollWidth > window.innerWidth
              ? 'sideways scroll'
              : '';
          });
          ok(bad === '', where + ': ' + bad);
        }
        await d.viewport(768, 900);
      }
      await ctx.close();
    }

    /* The focus-ring walk: six addresses, RU only, at 1180 alone - the same
     * fallback as axe's language split, for the same reason: round trips,
     * not page loads, and a stray tabindex does not appear or vanish with
     * the viewport. */
    if (width === 1180 && LANGS.includes('ru')) {
      const { ctx, page, d } = await fresh({ width, height: 900, lang: 'ru' });
      for (const { hash, label, as } of FOCUS_WALK) {
        const where = label + ' @' + width + ' ru, focus';
        await d.open(hash, as ? { as, lang: 'ru' } : {});
        if (as) await d.settled(where);
        await focusWalk(page, where);
      }
      await ctx.close();
    }
  }

  await closeBrowser();
  /* Names only what this run actually covered: a narrowed call (a width, or
     a width plus a language) is not "all widths and languages", and the
     completion line used to claim that regardless. */
  const scope =
    ONLY.length || langArg
      ? 'at ' + WIDTHS.join(', ') + ' (' + LANGS.join(', ') + ')'
      : 'at every width and language';
  console.log(
    rep.failed ? '\n' + rep.failed + ' FAILED' : '\npage sweep (dist-test/): clean ' + scope
  );
  process.exit(rep.failed ? 1 : 0);
})();
