# Features, and the state each one needs

Written from the code as it stands, so a rewrite has something to be measured
against. Route grammar is in `ROUTES.md`, storage in `STATE.md`, frozen formats
in `CONTRACTS.md`.

## Rolling

Eighteen modes. Each keeps its own input and result in tab memory until a reload, and no
number goes from one mode to another (a part of a book has its own number: a new part starts
at its first row). A first visit shows row 1. «Вся база» has no first row: its first visit
starts with one random record, and a return shows the same draw and choices.

| Mode | Input | Produces | State |
|---|---|---|---|
| Core rules | 1-60, or Nd12 for N in 1..5 | up to 4 records: item and consumable, from each picked source | `std {n, src{core,hnf}}` |
| Alternate tables | rarity + Hope die + Fear die | 4 records | `alt {rarity, hope, fear}` |
| Whole catalog | a count 1-10, or 0-10 per type; tier, books, frames, own items | 0-50 records, no record or line twice | `catalog {mode, n, counts, tiers, books, frames, own, results}` |
| Wondrous Environments | 1-119 | 1 | `wond {n}` |
| Dread GM Toolbox | 1-29 | 1 | `dread {n}` |
| Vault of Ages | section + roll within it | 1 | `voa {k, n}` |
| The Dragon's Vault | 1-145 | 1 | `dv {n}` |
| Arazo's Artifacts | 1-27 | 1 | `arazo {n}` |
| Community items | community + 1-10 | 1 | `comm {c, n}` |
| Many Worlds Tavern | realm + a roll inside it (1-11 to 1-21) | 1 | `mwt {r, n}` |
| Pistolheart | 1-45 | 1 | `ph {n}` |
| The Last Round Table | 1-26 | 1 | `lr {n}` |
| Escape the Veiled Halls | 1-15 | 1 | `vh {n}` |
| Fitzgibbon's Antiques & Oddities | 1-36 | 1 | `fa {n}` |
| Formidable Flasks | family + 1-6 | 1 | `ff {f, n}` |
| Mighty Treasures | 1-28 | 1 | `mt {n}` |
| Grandam's Bags | 1-24 | 1 | `gb {n}` |
| Bog Witch | 1-25 | 1 | `bw {n}` |

- One roll row per item: an upgrade line is rolled once, at its head, so a line and a
  single item have the same chance. Its other tiers open from the card, whose «Ранг» /
  "Tier" row lists them. A rung has no `roll` (owner, 2026-11-05;
  `docs/decisions/2026-11-07-one-roll-row-per-item-an-upgrade-line-is-rolled-at-its-head.md`).
- The eighteen roll pages share one layout (`RollPage`). Up to 760 px the `h1` and
  the lead are read, not drawn; the picker row comes first (the mode picker and
  «Ещё»), then the roll controls; one results line holds «Бросок N» / "Roll N", on
  `/roll/std` «Свой бросок» / "My roll", which opens the settings with the focus in the
  number field, and «Настроить» / "Set up". On a page of one table the settings hold only
  that field, so the button itself reads «Свой бросок»; `/roll/alt` and «Вся база» draw
  «Настроить» alone.
  Before the first roll of a mode, and after a change of its part, the line reads
  «Строка 1» / "Row 1" («Строки» / "Rows" with both numbers for the two dice): the shown row is where the page
  opens, not a roll. A roll and a typed number both count (`STATE.md`; «Вся база» draws on
  arrival and has no such state).
  «Настроить» opens the settings over the results: the manual entry and, on the
  two dice modes, the source and type rows («Вся база»: "Whole catalog" below). «Ещё», the last control of the picker row,
  holds «Скопировать все варианты» (where the roll is a choice), the pin and the help;
  its help panel opens under the row. The `h1` reads «Бросок» /
  "Roll" at every width. From 761 px the head holds the `h1`, the four mode links,
  the help and «Ещё» with the pin (DESIGN.md, "The Head Order Rule"; from 761 to 999 px the
  links take the row under them), and from 1000 px the lead, read and not drawn below
  that. Only `/roll/std` and `/roll/alt` draw a
  lead, a description of the two books they combine; the other sixteen draw none, since
  their link names the book and the field label and the roll button say what to do
  (DESIGN.md, "The Clarity Rule"; owner, 2026-11-06). Up to 999 px the page is one column
  with the settings folded; from 1000 px a 320 px pane holds the roll
  controls and the settings, and the results line beside it holds «Бросок N» and
  the copy button. «Бросок N» reads the two faces on the alternate tables, the
  Hope die first; the line carries no instruction.
- A result is the card face, `RecordCard variant="face"`. A result is the tall face -
  the picture 4:3 fading into the plate, the roll number over its top right - only for
  two results side by side in a results column of at least 641 px. Otherwise each result is
  the row face: the picture 96 px beside the text, no number (the results line names the
  roll). A lone result in a column of at least 641 px fills the column as the row face with a
  300 px picture, its whole text column (description, stats, rule blocks and a list's facts)
  at most 70 characters wide and «В список» at its own width. Two
  tall faces each stand in the middle of their half. «ИЛИ» / "OR" stands between two results as a plain word. A result draws no
  relation line, no set line and no tier ladder, and no «Core» badge; another book
  keeps its badge. A rolled line head is no exception: its other tiers open from
  «Открыть карточку» / "Open card" (owner, 2026-11-07). The foot of the plate holds «В список»,
  «Поделиться» and «Ещё» with the copies; up to 760 px «Поделиться» is the first item of «Ещё»; each control's accessible name ends with the record's
  («В список: <name>», so are «Открыть карточку», «Поделиться», «Перебросить» and «Ещё»);
  on «Вся база» the row is «Перебросить», «В список»
  and «Ещё», which holds «Поделиться» first. A sign-in loads the page again and drops the
  roll, so a sign-in from the row's «В список» returns to the record's own page, with the menu open there.
  Up to 359 px, from 601 to 760 px and from 1000 to 1120 px «В список» and «Перебросить»
  draw no icon, so «Ещё» stays on their line. In the roll settings and the filter
  column and sheet the chips of a row fill each line, except in the roll settings from 761 to
  999 px (DESIGN.md, "Chips").
- The five dice of Core rules are the page's main action, under the caption «Бросить» /
  "Roll" at every width: a gold border and the die in gold, no fill, and none lit, because a
  die is an action, not a choice. Each draws the count and the rarities it covers: three over
  two up to 760 px, five in one row from 761 to 999 px, two columns in the pane from 1000 px.
  The other modes have one gold roll button.
  On the alternate tables it reads «Бросить Кости Дуальности» / "Roll the Duality Dice"
  from 761 px, and «Бросить кости» / "Roll the dice" up to 760 px, where it shares one row
  with the rarity picker.
- A choice among parts is a native select with the name over the value: Vault of
  Ages, Community items, Many Worlds Tavern and Formidable Flasks at every width, the rarity on the
  alternate tables up to 999 px. From 1000 px the rarity is a row of neutral chips
  with no tier line.
- The source and type chips toggle; a row with every chip on draws each neutral
  pressed, and a row narrowed draws the chips left on in gold. The closed
  «Настроить» is lit while a row is narrowed and names the value left on
  («Расходники»); with two rows narrowed it reads «Настроить · 2».
- A help button carries its panel's name: «Где какая редкость» / "Where each
  rarity is" on Core rules, which holds the book's four placement lines and nothing
  else, «Об этих таблицах» / "About these tables", «Об этой таблице» / "About
  this table" on Wondrous Environments, «Об этих предметах» / "About these items"
  on Community items, and «Об этой книге» / "About this book" on the rest.
- The source switch on Core rules cannot be emptied - unticking the last one is
  refused.
- Rarity on Core rules only sets the dice count, so there is no rarity picker;
  each button is labeled with the count and the rarities it covers. Core
  rules spans four rarity bands (common, uncommon, rare, legendary); the
  alternate tables have a fifth, `very_rare`, that Core rolls never reach -
  intentional, per the Core book, not a gap.
- The roll button uses a real die where the range is one, and reads
  «Бросить 1-N» / "Roll 1-N" where it is not (119, 29, a list of arbitrary length).
- Other is two browsable tables, not a rolling mode: Starting items
  (`other_starting`) holds the non-rollable starting inventory as a plain
  list, and Frame items (`other_frames`) holds campaign-frame equipment
  sectioned by setting, with no roll number.
- Other's navigation subchips are the short `Стартовые`/`Сеттинги`
  (`Starting`/`Frames`) while each page's own heading stays descriptive: the
  descriptive wording measured 293 px on a 360 px viewport against the
  subchip's 260 px cap. Shrinking type, reducing spacing, wrapping,
  truncating, horizontal scroll and any other layout change were rejected -
  the short wording is the fix. The catalog head is measured, not the old
  strip: below 761 px the picker row is at most 64 px tall; from 761 px the
  group chips and the tabs together are at most 110 px below 1000 px (87 px at 768
  and 900, measured 2026-11-07, since the supplements' books moved to the picker), 140 px from 1000 to
  1139 px in Russian (the chips take two lines inside the head row up to about
  1139 px: 131 px at 1000; the rows start at 288 px at 1000x720, measured 2026-11-05 and 2026-11-07) and
  110 px from 1140 px (`tests/app/sweep.js`,
  at 500, 600, 700, 768, 1050 and the run widths, as gm2, the seventh group chip
  drawn). The reserved tab row holds the tabs of every group but the homebrew
  one and the supplements: the homebrew group's source tabs hold the GM's own
  text, so `/tables/homebrew` alone may draw a taller row, and the supplements
  draw one tab, the picker.
- The eighteen roll sections share the roll job «Бросок» / "Roll" and draw
  the mode picker in the picker row up to 760 px and the four mode links of the page
  head from 761 px ("Chrome";
  `docs/decisions/2026-11-10-the-roll-modes-are-a-picker-row-up-to-760-px.md`, which
  amends `docs/decisions/2026-10-29-the-header-has-three-jobs-and-a-mode-row.md`). The
  fifteen supplement modes (Wondrous Environments to Bog Witch) are the
  links of the sheet's «Дополнения» / "Supplements" group, in table order, each a
  link to its section; the open one is current. A mode switch keeps the keyboard
  focus on the lit control (the picker up to 760 px; the pressed link, or the
  «Дополнения» button after a supplement, from 761 px), and a focused control stays
  focused when the row changes form at 761 px. The name is the source's product name
  (`docs/decisions/2026-10-21-source-names-follow-the-source-product.md`). The
  roll pages draw no supplements panel. The catalog's picker and its sheet draw
  each book by its full name at every width.
- The consumable/item kind filter is one toggle shared by Core rules and the
  alternate tables (`AppState.kinds`, memory only) - switching consumables off
  on one switches them off on the other, not per page. Search keeps its own
  kinds (`AppState.searchKinds`): a search narrowed to equipment leaves the
  roll pages' loot kinds on.
- A critical success in the alternate tables - the two dice showing the same
  face - hands over the whole rarity rather than a row: a link into each table
  that is switched on, at that rarity, plus a button that steps the rarity up
  one. There is no such button on legendary. With both kinds on the two links
  name their tables apart; with one on the label stays general. The table
  links open the table in a new tab, in the path form of the language on
  screen: a way into the tables, not an address to hand over.
- Each card on the alternate tables says which die found it, and its number
  badge is the face that die showed rather than the row the record has in the
  book it was printed in.
- Vault of Ages sections, communities and Many Worlds Tavern realms are different
  lengths, so changing the part resets the roll to 1: a number from one part would
  point past the end of another; a Formidable Flasks family resets too. One panel draws
  the four pickers (`PickerRollPanel.svelte`). A realm or a family is a fixed chip: with no `mwt` or `ff` rows (a `data.js`
  from before the source, held in the HTTP cache) the page says that the data did not
  load, as every roll page does with no rows.
- Many Worlds Tavern is six card sets, one per realm, in release order:
  Sporopolis (20), Wagerwood (20), Warrin' Warrens (21), Godsvale (20), Hornet
  Hold (11) and The Drome (17). 11, 17 and 21 cards are not a die, so on those
  three the button picks at random. Hornet Hold and The Drome print no card
  number: their decks run weapons, armor, items, then consumables, each by
  name
  (`docs/decisions/2026-10-21-unnumbered-many-worlds-tavern-realms-order-by-kind-then-name.md`).
  A record's badge, the equipment table's row badge
  and the print card name its realm («Спорополис»), as a frame record names
  its frame; the equipment `src` chip reads "Many Worlds Tavern", one value
  for the six realms. The printed rarity ships as `print_rarity`, which only the
  whole-catalog tier rule reads; no card, chip or filter shows it. The domain cards
  of the sets are not loot.
- Pistolheart is one pool of 45 over its three volumes (93 rows: its 16 lines roll at
  their heads), The Last Round Table one pool of 26 and Escape the Veiled Halls one pool
  of 15, each in book order, rolled at random (as Arazo's Artifacts; owner, 2026-11-05).
  Fitzgibbon's Antiques & Oddities is one pool of 36 over its two volumes, A-Z in Volume 1,
  then A-Z in Volume 2, rolled at random; its table is one flat list with no volume
  sections and no volume filter, as Vault of Ages; its four weapons roll with the book and
  stand in the equipment tables too, and the printed rarity ships as `print_rarity` (the A-Z
  list wins over the print card, as for the text), which only the whole-catalog tier rule
  reads; no card, chip or filter shows it (owner, 2026-11-18;
  `docs/decisions/2026-11-18-fitzgibbons-antiques-and-oddities-is-source-fa-one-pool-of-36.md`).
  Mighty Treasures is one pool of 28 over its two volumes, in book order (`mt1`-`mt15`
  Volume 1, `mt16`-`mt28` Volume 2), rolled at random; its table is one flat list with no
  volume sections and no volume filter, as Fitzgibbon's Antiques & Oddities, and its
  records carry no volume (owner, 2026-12-10); its 11 weapons and 4 armors keep their printed
  tier and stats and stand in the equipment tables too; it ships no rarity and no rule
  cards: the conditions the items bring are defined in their text. Its 13 items carry the
  tier the book prints, which the draw, the print card, the price guess and the API read; the
  record's page and dialog show it as a chip; no row or filter does (owner, 2026-12-04,
  2026-12-09, 2026-12-16 and 2026-12-23;
  `docs/decisions/2026-12-23-the-item-page-shows-a-loot-records-numeric-tier.md`,
  `docs/decisions/2026-12-23-mighty-treasures-loot-carries-the-printed-tier.md`,
  `docs/decisions/2026-12-09-mighty-treasures-is-source-mt-one-pool-of-28-by-volume.md`,
  `docs/decisions/2026-12-10-mighty-treasures-is-one-flat-list-with-no-volume-sections.md`).
  Grandam's Bags is one pool of 24 in the order of the book's d24 table, rolled at random;
  its table is one flat list; its two weapons keep their printed tier and stats and stand in
  the weapon table too; the printed tier of the other 22 entries is not shipped, and it has
  no rule cards: Frostbitten is defined in the text of `gb1` (owner, 2026-12-17;
  `docs/decisions/2026-12-21-grandams-bags-is-source-gb-one-flat-pool-of-24.md`).
  Bog Witch is one pool of 25, rolled at random: 1-20 are the printed numbers of the book's
  potion table, 21-25 five more finds from the book; its table is one flat list. Its two weapons
  keep their printed tier and stats and stand in the weapon table too; The Witch's Magic
  Pestle (`bw22`) has a second stat set (`eq.alt`) that its text names too. The consumables
  carry no tier. `bw6` names the Werewolf card, `bw18` and `bw19` name the Tiny Red Ooze and
  Tiny Green Ooze stat blocks; Ignited, Frozen and Haunted have no card and are defined in the
  text of `bw4`, `bw5` and `bw15` (owner, 2026-12-29 and 2026-12-30;
  `docs/decisions/2026-12-29-bog-witch-is-source-bw-one-flat-list-of-25.md`).
  Escape the Veiled Halls is one flat list with no rooms (owner, 2026-11-07;
  `docs/decisions/2026-11-07-escape-the-veiled-halls-is-one-flat-list-with-no-rooms.md`).
  The tables page sections `mwt` by realm, `ph` by volume and `ff` by family (`sectionProps.ts`), and a
  record's path ends with that section («Pistolheart · Том 2»); its badge and print card name
  the book. Their rule cards link to the product page, the host as the link text.
  The volume filter row reads «Том» with the chips «1», «2» and «3» on `ph` (`SectionProp.chip`);
  the sections and the path read «Том 2».
- Formidable Flasks is seven parts of six flasks, in book order: «Базовые Фляги» / "Basic
  Flasks", the six flasks of the one-page table, then the six families of Volume 2
  (Hearthbrews, Wildbrews, Shadowbrews, Stormbrews, Dreambrews, Gambler's Brews). The books
  roll 2d6, the first die for the part and the second for the flask, so the page picks the
  family («Семейство» / "Family") and rolls a d6 inside it; the roll number is the printed
  d6. A basic flask's card text is a roll line, "When you get this flask, roll a d6 to learn its
  effect:" / «Когда вы получаете эту флягу, бросьте d6, чтобы узнать её эффект:», then its six
  effects as a die list (`- 1: ...`, as `w6` and `dv14`). The player rolls the effect when the
  character gets the flask (owner, 2026-12-02); the app does not store the rolled effect. The 36
  Volume 2 flasks carry two rule cards, «Правила варки» /
  "Brewing a flask" and «Варево, сваренное со Страхом, и побочные эффекты» / "Fearbrewed
  flasks and side effects", whose die tables are bulleted lists. The table's one filter row
  is «Семейство» (every record is a consumable), the record's path ends with its family
  («Formidable Flasks · Дикие Варева»), and its badge and print card name the book (owner,
  2026-12-01; `docs/decisions/2026-12-02-formidable-flasks-is-source-ff-seven-families-of-six.md`).
- The number field accepts digits only, clamps to the range, and keeps the caret
  where the person put it. On the list page an empty field means "no roll yet";
  on roll pages it waits for `change`.
- On the alternate tables each number field and each stepper names its own
  die - "Hope Die: Roll result" / "Hope Die: One lower" / "Hope Die: One
  higher", and the same for Fear - where the live app named both fields the
  same string and all four steppers the same two strings, so a screen reader
  could not tell which die was being changed. A deliberate accessibility
  improvement, not a drift. Each die's label starts with that die's mark, the page's
  d12 in lines, amber for Hope and violet for Fear, with no letter; the word names the
  die (owner, 2026-11-05).
- A hidden status region on every roll mode names the rolled records
  (`role="status"`), so a re-roll is read out without moving focus off the
  controls. The results themselves are no live region: a menu opens inside them.
  On «Вся база» a reroll of one card reads «Переброшено: %s» / "Rerolled: %s".

### Whole catalog

«Вся база» / "Whole catalog" (`/roll/catalog`, mode `set`) draws N random records from
the whole catalog (owner, 2026-12-03;
`docs/decisions/2026-12-03-whole-catalog-is-a-roll-mode.md`; the pools and the draw
are `app/src/lib/catalogRoll.ts`).

- The pool: every catalog record once - `allEquip` and the plain records of the tables -
  with no starting inventory and no own item unless the reader turns them on. A record
  with a stat block counts by its type (`eq.t`), the rest as an item or a consumable.
  Every entry has the same weight; an upgrade line is one entry.
- The tier of a record: the book tier where printed (`eq.tier`, or `tier` on Vault of
  Ages and Mighty Treasures loot), else the alternate tables' advice for its rarity (common and uncommon 1-2, rare
  2-3, very rare and legendary 3-4): the alternate tables' rarity of a Core or Hope & Fear
  record, or the rarity the book prints for a Many Worlds Tavern or Fitzgibbon's item
  (`print_rarity`)
  (`docs/decisions/2026-12-03-the-whole-catalog-tier-is-the-book-tier-else-the-rarity-advice.md`,
  `docs/decisions/2026-12-09-a-cards-printed-rarity-is-a-hidden-field-that-only-the-tier-rule-reads.md`).
  A record with neither fits every tier: it joins each pick of «1»-«4» and «Все», and its
  card shows no tier
  (`docs/decisions/2026-12-09-a-whole-catalog-record-with-no-tier-fits-every-tier-from-1-to-4.md`).
  The artifacts and cursed objects of Vault of Ages are such records, so a tier 1 roll can
  give one: the GM rerolls it, and no option keeps them out (owner, 2026-12-31). A roll of
  artifacts alone is the Vault of Ages page with the section «Артефакты»
  (`docs/decisions/2026-12-31-artifact-and-cursed-are-sections-of-vault-of-ages-not-tiers.md`).
  The tables' «Ранг» filter still reads the book tier only.
  At one picked tier the pool holds the records of that tier; at several tiers or «Все» a
  line is one entry, shown at a random picked tier it has (an exception to the
  2026-11-07 decision, `docs/decisions/2026-12-03-a-whole-catalog-line-shows-at-a-random-picked-tier.md`).
- The draw is without replacement: no record and no line twice. The results are row
  faces in type order (primary weapon, secondary weapon, armor, items, consumables), in
  draw order within a type; one result is the tall face where it fits.
- The first screen: the count «− N +» (`NumberField`, a bare number named «Сколько
  предметов» / "How many items", 1-10) and the gold «Бросить» on one 40 px line, the
  results line «Бросок: 6 предметов» / "Roll: 6 items" (a colon: a draw has no row number)
  and «Настроить». The first visit of a tab starts with «Любые · 1» and one random record (the
  table-side single roll), and a later visit draws what the reader left, until a reload; there
  is no help panel and no typed roll number.
- «Настроить» (over the results up to 760 px, in the 320 px pane from 761 px):
  - «Сколько» / "How many": «Любые» / "Any" (default) or «По типам» / "By type", a neutral
    segmented switch. «По типам» draws five counters (primary weapon, secondary weapon,
    armor, items, consumables, 0-10 each) with their pool «из 140» / "of 140", or «нет при
    этом выборе» / "none for this choice"; the first screen then holds «Бросить» alone,
    and «Настроить» is lit. Each mode keeps its own counts in tab memory. A counter never
    passes 10 or its pool; a typed value past the cap commits clamped; a pool that a
    change empties sets its counter to 0. Under «Любые» the caption names the whole pool.
  - «Ранг» / "Tier" and «Книги» / "Books" are filter rows ("Tables and search"): «Все»
    first, the neutral pressed default; a pick is gold; several picks are allowed; «Все»
    clears them. The tier values: 1-4.
  - The fold «Источник» / "Source", closed, whose summary names the choice («все 17 книг,
    без сеттингов» / "all 17 books, no frames", «Core, Hope & Fear» for one book,
    «5 книг» / "5 books" for two or more, «17 книг + Пир зверей» for one frame, «17 книг + 2
    сеттинга» / "17 books + 2 frames" for two or more: the books and frames past one are a
    count, as the line is one line at 360 px; the collapsed «Настроить» line follows the same
    rule), holds «Книги»
    (the books in book order, then «Предметы сообществ»; past 12 chips the row draws the first
    10 and a picked chip, and «и ещё N» / «свернуть» opens it, as the filters do) and
    «Сеттинги» / "Frames": one chip per frame, all off, each an opt-in toggle, gold when
    on, no «Все» - an empty «Сеттинги» row means no frame, unlike the «Источник» rows of
    the equipment tables and the share page, where «Все» covers the frames
    (`docs/decisions/2026-12-03-whole-catalog-frames-are-an-opt-in-row.md`).
  - «Свои предметы» / "Own items": signed in with an own item, after the own items' read
    ends; off by default (a «Сохранить себе» copy would double a book record in a draw).
    On, the own items join their pools by their author's tier (an own item with no tier
    fits every tier 1-4), under any book choice; the
    label carries the count that the tier and type choice admits, «Свои предметы (12)» /
    "Own items (12)"; with own items in the account the switch stays, enabled, when none fits
    («(0)»), and a switch that is on stays on; with none in the account, or signed out, there is no
    switch. A failed read draws «Не получилось загрузить
    ваши предметы.» and «Повторить»
    (`docs/decisions/2026-12-03-own-items-join-the-whole-catalog-roll.md`).
  - The closed «Настроить» names one narrowed row by its value («По типам», «Ранг 2» /
    «Ранги 1, 2», «Core, Hope & Fear», «Проклятые предметы», «Свои предметы») and several
    as «Настроить · N».
- A card's «Перебросить» / "Reroll" draws one record of that card's type from the pool
  minus every entry on screen (a record on screen removes its whole line); with nothing
  left it is disabled and its name says «Нечего перебросить: при этом выборе других
  нет». The focus goes to the new card's «Перебросить»; after «Бросить» it stays there.
- With a total of 0 «Бросить» is disabled, the results line reads «Бросок: ничего» /
  "Roll: nothing", and the plate «Нечего бросать» / "Nothing to roll" offers «Сбросить
  настройки» / "Reset settings", which puts the roll settings back to their first state,
  keeps the draw and focuses «Бросить». Its line says «При
  этом ранге и источнике ничего нет.» for empty pools, and «Задайте, сколько бросить.» /
  "Set how many to roll." when the pools hold records and every count is 0.
- Set actions, with two or more results: up to 760 px the first two items of the picker
  row's «Ещё», «Все в список» / "All to a list" and «Скопировать все» / "Copy all"; from
  761 px two buttons of the results line. «Скопировать все» copies the set in the
  selection's format (`shareSelection`, no «или») and says «Скопировано предметов: %d» /
  "Items copied: %d". «Все в список» opens the add sheet with the draw (one of each
  record, no price, no note; "Purchase requests: the add sheet"); after an add or a close
  the focus goes to the picker row's «Ещё» up to 760 px, the button from 761 px. A list at
  its entry limit refuses the add whole, as today, and the draw stays.
- Signed out, «Все в список» shows the sign-in prompt («Войдите, чтобы создать список.»);
  the sign-in return carries the drawn ids (`addDraw`, `docs/specs/STATE.md`), shows
  the same records as the result, an id that no longer resolves dropped, and opens the
  add sheet. In a build with no sign-in only «Скопировать все» is drawn.
- An agent draws the same through MCP: `roll` with `section: "catalog"` (the catalog
  alone) and, on `/mcp/me`, `roll_with_my_items` (the catalog and the reader's own
  items); both draw at most `limits.draw_records` records a call and write nothing
  (`docs/specs/CONTRACTS.md` section 6, "Whole-catalog draw").

## Tables and search

- 27 tables (`TABLE_IDS`), each with its own search box and a list/grid switch;
  the twenty-seventh, `homebrew`, has its group chip wherever sign-in is configured,
  signed out too.
- The navigation has two levels. The group chips are Core, Hope & Fear, the
  alternate tables, «Дополнения» / "Supplements", Equipment, Other and
  Homebrew (`TABLE_NAV`), a group labeled «Группа» / "Group" for
  assistive technology. Under them the book or section of the group are
  underlined tabs, a group labeled by the group's name; the current tab is
  gold text on a gold underline (`aria-current="page"`). «Дополнения» opens
  Wondrous Environments and is lit on each supplement table. Its fifteen books, by
  their own names in `SUPPLEMENTS` order, are the table picker's at every
  width: ten tabs needed 1331 px for one line (measured 2026-11-07), and a second line puts the rows
  below the First-Screen Rule up to about 1380 px
  (`docs/decisions/2026-11-07-the-supplements-books-are-the-table-picker-at-every-width.md`). From 761 px the supplements' tab row is one lit tab, the picker
  button, that names the open book with a chevron and opens the picker's sheet
  (centered from 761 px); a pick closes it and returns the focus to the
  button. A record's path (`whereFrom`, the stubs under `i/`) keeps the book
  and never says «Дополнения». Below 761 px both levels are the table picker's
  bottom sheet:
  the picker button, named «Таблица: <name>» / "Table: <name>", reads the
  tab's caption, or the book over «Предметы» / «Расходники» on two lines where
  the caption names no book (`pickerParts`, its name `pickerLabel`); the sheet holds the group chips and
  the chosen group's tables, three taps to another group's table.
  The view switch («Список» / «Сетка», "List" / "Grid") changes the view
  until the page reloads; the default is the Display section's «Таблицы» row
  ("Account"), and the switch carries no note (owner, 2026-10-29). With no own item,
  `#/tables/homebrew` draws no switch, on a phone or a desktop.
- The list head (`docs/decisions/2026-10-30-list-pages-share-one-head-and-one-selection-bar.md`).
  The page name «Таблицы» is the `h1` at every width; below 761 px it is read,
  not drawn, and the head is the picker row (8 px under the header, the one picker face
  of the roll pages and «Хоумбрю»): the picker, the view switch and
  «··· Ещё» / "··· More" (the three-dot icon and the word), whose menu holds
  «Ссылка на таблицу» (not on `homebrew`), the pin and «Об этих данных». That item
  opens and folds the panel under the head; while it is open the item draws a check
  for its icon (the pin item's mark) and reads `aria-expanded="true"`, and the panel
  starts with «Закрыть», which folds it and returns the focus to «Ещё». The roll pages'
  help item and panel up to 760 px behave the same way. From
  761 px the head is the `h1`, the group links, «Об этих данных» and «Ещё» with the pin
  (DESIGN.md, "The Head Order Rule"), and the tabs follow under the head. The head
  draws the same rows on every table of a band: the
  title row, the group chips, the second-level tabs, the toolbar and the list start
  at the same place (owner, 2026-11-04). From 1000 px the group chips follow the `h1`
  in the head row, before «Об этих данных» and «Ещё», and wrap inside their own box;
  from 761 px to 999 px they take the row under them; the tabs follow under the head.
  From 761 to 999 px the rows start at 291 px in a 720 px window (measured
  2026-11-07), a named exception of the First-Screen Rule held to 294 px (DESIGN.md). The tab row keeps the
  height of the tallest group's tabs on every table, a table with no tabs included
  (`docs/decisions/2026-11-04-the-table-head-is-set-by-the-band-not-the-table.md`). The search row follows: the search first (placeholder
  «Найти в таблице» / "Find in this table", named by the long `searchPh`, at least 140 px at 360),
  «Фильтры» below 1000 px (plain at no pick, «Фильтры · N» lit while a value
  is picked: a gold label on a 45% gold border), from 761 px the view switch,
  the «Свои предметы» switch and «Ссылка на таблицу», then «Выбрать» last.
- Up to 760 px, in a window over 480 px of height, the search row of a table stays under the
  header while the rows scroll, at the window's top while the header is away, and the head of
  the current section stays under it, so a reader deep in the rows can search and sees the
  tier. A focused control and a linked row stop under both. `/search` does not stick its row:
  it draws at most 300 ranked rows, and the reader refines the text at the top.
- A long table or list (the owner's page and `/s/`) paints before all of it is built: the
  first 60 rows of the page draw in the first task and 60 more in each task after it
  (`aria-busy` meanwhile). A new question of the reader - another table, the view, a filter,
  a query - draws in the same steps; an edit, a live re-read and an anchored table draw at
  once, so no row and no focus is taken away. After such a redraw a reader who is deep in the
  rows is put at their start, with no motion, at every width. The counts, «Все», the selection
  and previous and next read
  the data, not the drawn rows (`docs/decisions/2026-11-04-a-long-table-draws-its-rows-over-several-tasks.md`,
  `docs/decisions/2026-12-30-a-new-question-redraws-a-long-table-in-steps.md`).
- The count line, «<chosen values> · Показано N из M» / "<chosen values> · N of
  M shown", draws only while a filter or a query narrows the view: under the
  search row below 761 px, the values left and the count right with no
  separator; from 761 px on the head of the first section, right of its name, or
  above the rows of a table with no section head, so it moves no control of the
  search row (owner, 2026-12-31). An empty result draws no count. From 1000 px the line is the count
  alone, because the filter column shows the picks. The values are the chosen
  values in text, joined with a comma («Ранг 1, Вплотную»), cut to one line
  with an ellipsis; the count is never cut (owner, 2026-10-29). A query alone
  draws the count alone.
- «Об этих данных» / "About this data" (owner, 2026-10-29) opens three data notes:
  the sources and the translation credit, the tier in Wondrous Environments,
  and class against damage. Its button carries the panel's name.
- The selection mode (`AppState.selecting`, memory only): the catalog draws no
  tick column until «Выбрать» / "Select" is pressed. On the catalog and `/search` the button
  keeps its place while the page draws no row, dimmed and disabled. Then the ticks and the
  selection bar show, «Выбрать» hides and the focus moves to «Все», which stands in the bar
  from 761 px and in the place of «Выбрать» up to 760 px. «Все» is the one select-all control of the catalog; to tick one
  section, pick its filter value, then «Все» (owner, 2026-10-30). Ticks that arrive
  with the page (a sign-in that returns with them) open the mode. «Снять
  выделение» clears the ticks, leaves the mode, also with zero ticks, and
  returns the focus to «Выбрать» (rule 20). `/search`, «Хоумбрю» and both
  list pages have the same mode and bar, with no strip ("Lists").
- A row reads its name, then its tags after it, then the stat line, then the
  description; the description takes the free width of its row, at most 3 lines up to
  600 px and from 1000 px and 2 lines between, and a separator never starts a line; a
  cut has one press to the whole record (owner, 2026-11-05). A row hides the tags that repeat what the page already says
  (`rowTags.ts`): the kind tag on a one-kind table or under one picked kind,
  the tier in the stat line and the tier tag under a tier heading or one
  picked tier, the source tag on a one-book table or under one picked book,
  and the «Core» source tag on every row: the default book is unmarked; a row
  from another book keeps its name. A row draws no relation line. The rows are flat, with one
  line between them (DESIGN.md, "Cards"). A row's accessible name is its content, the text
  included; a list row (the owner's and `/s/`, from 761 px) is named by its name line and
  described by its tags and stats. A ticked row or tile is lit and neutral: the `--surface2`
  ground, the `--muted2` border and the checked box, never gold. A search
  marks the matched words of a name with `<mark>`, on a row and on a grid
  tile (`Marked`): a lit ground and an underline, not color alone; a stem
  match is not marked.
- The grid draws two columns up to 600 px. A tile is the art, the name and a
  second line: the stat line for equipment, else the other-language name
  (English first in English). Its roll number is a neutral badge; a table of
  more than one kind labels the tile with a kind badge, one pill: a long label
  wraps inside its border; a one-kind table draws none.
- The empty state is a plate with the kind glyph, «Ничего не найдено» /
  "Nothing found", one cause sentence that names the query, the chosen values
  or both («Нет совпадений с «%q» среди фильтров: %v.»), and the primary
  «Сбросить фильтры» / "Reset the filters" while a filter is chosen, and while the box holds
  text «Искать «%q» везде» / "Search everywhere for "%q"" (primary when it stands alone),
  which opens `#/search` with the same text over every kind, also when a kind was picked
  there before.
- Search covers all 1748 records: names, descriptions and stat lines, both
  languages at once; `#/search` shows the first 300 matches - the cap is that
  page's alone, a table's own box is not capped. A signed-in author's own items
  rank with the catalog's matches, the catalog's record first on a tie, and the
  300 cap counts both. While the account holds items the intro adds «И N ваших
  предметов.» / "And N items of your own." after the catalog count, whatever
  the kind picked.
- **The `#/search` head** (`docs/decisions/2026-11-04-search-and-account-follow-the-list-head-and-the-error-page.md`).
  Up to 760 px one row holds the visible `h1` «Поиск» and «Ещё», whose menu
  holds the pin; the intro is read, not drawn (no picker fills the row, so the
  heading stays visible). From 761 px the page head: the `h1`, the intro and
  «Ещё» with the pin, no help. The search row follows: the search (placeholder
  «Поиск», named by `searchPh`, focused on arrival, at least 140 px from 360 px
  and 112 px at 320, where «Фильтры · 1» takes the room),
  «Фильтры» up to 760 px and «Выбрать» last, one line at every width.
- **The kinds of search**: «Все», «Предметы», «Расходники», «Снаряжение». From
  761 px they are a chip row under the search row, then the «Свои предметы»
  switch; up to 760 px «Фильтры» opens the sheet (`FilterPanel`) with the row
  «Тип» and, while the account holds an item, the switch as its first row. «Все»
  is the neutral pressed default; a picked kind is gold. A press from «Все»
  picks that kind alone, a press on another adds or removes it, and the last
  pick off returns to «Все» (`pickKinds`). The count line, «<picked kinds> ·
  Показано N из M», draws while a kind is picked or the matches pass 300: up
  to 760 px on its own line under the search row, from 761 px at the end of the
  kind row, where a long line takes a line of its own. M counts the matches
  over all kinds, N the rows drawn.
- **A search row** draws the roll number as «№ 89» / "No. 89" in its number
  box: no table is named on this page. A table row keeps the bare number. A `/s/` row
  from 761 px draws «№ N» too (the compact row keeps the bare number, "Lists"); the record
  page's meta line and the share card's subtitle write «№ 1» / "No. 1", one term for the
  number on every page.
- **The start state** of `#/search` (no query): the plate with the item glyph,
  «Какую добычу ищете?» / "What loot are you after?", one sentence (search reads names
  and descriptions in both languages at once) and three example queries as
  chips («зелье», «меч», «зелье лечения»; "potion", "sword", "healing
  potion"), each of which finds a record; the plate is at most as wide as the box. A press fills the box and the box
  keeps the focus. The plate is the one place that states both languages: from 761 px
  the page lead reads «Поиск сразу по 1748 позициям - добыча, расходники и снаряжение.» /
  "Search all 1748 entries at once - loot, consumables and equipment." (owner,
  2026-11-06).
- Every "nothing found" plate has the title «Ничего не найдено», the content width and, on
  `#/search`, the tables, the own items and both list pages, the kind glyph and a primary
  button where a press helps; the lists index, the sources, the sets and the rule cards draw
  the title alone. The start plate of `#/search` has the same width.
- **Nothing found** on `#/search`: the plate, «Ничего не найдено», one cause
  naming the query («Нет совпадений с «%q» в названиях и описаниях.»), or the
  query and the picked kinds, and one primary: «Сбросить фильтры» while a kind
  is picked (the focus then goes to «Фильтры» or the first chip), else «Очистить
  поиск» / "Clear the search" (the focus goes to the box).
- Search folds case, `ё`/`е`, typographic apostrophes (U+2019, U+02BC), Latin
  diacritics (`ä`/`ö` etc., NFD-stripped - Cyrillic is excluded so `й` never
  merges into `и`) and the Unicode minus sign (U+2212 -> `-`) on both the
  query and the catalog, so `плетеная` finds "Плетёная", a query typed with
  the typographic apostrophe autocorrect produces (`keeper’s staff` -> the
  now-ASCII "Keeper's Staff") still finds it, `zweihander` finds
  "Zweihänder" and `-1` finds a "−1" penalty. A query is words in any
  order: each word must appear in the record's name, description or stat
  line, in either language, as typed or in another form of the same word by
  its Snowball stem (`мечи` finds «Меч», `potions` finds "Potion"; «зелёный»
  does not answer `зелье`; `allies` finds "ally" and `enemies` finds
  "enemy", although the English stem is not a prefix of either). A word
  that is its own stem is matched as typed, so `move` does not reach
  "moving" while `moves` does. A phrase in quotes (`"ring of"`, `«ring of»`)
  matches as typed, in one field. No near misses: `лук` does not offer
  «клык». `#/search` ranks its hits - names before descriptions, a word
  start before a match inside a word - and a table keeps its own order.
- Starting inventory is searchable, opens on direct record pages, and is
  browsable under Other's Starting items table (`other_starting`); it remains
  held in the non-rollable `starting` collection. Its source and class context
  belong in the record description rather than in a new roll table. The
  accepted source-image hashes are
  recorded in `docs/provenance/starting-items-artwork.json`.
- Every section heading is an `h2` with «Ссылка на раздел» / "Link to this
  section", a labeled button 28 px tall; sections are addressable.
- A row or section link (`#/tables/<table>/<key>` - what a record's "show in
  table" link produces; a section's copy-link button copies the same address
  as its preview link, below) scrolls to its target
  and outlines it in gold for 1.6 s. The scroll and the outline re-play on a
  language switch. A search keystroke, a tick or a view switch does not
  re-play them - the live app re-rendered and re-scrolled on each, a defect
  not reproduced.
- The three copy buttons of a catalog table - the table link, the filter link
  and a block's link - copy its preview link
  `https://daggerheart-loot.pages.dev[/en]/tables/<table>[/<tail>]`, with no
  `v` (`<site>[en/]#/tables/...` in a build with no preview host);
  `homebrew` draws none of the three: its address opens only the reader's own
  items (rule 17). The
  card: the table's name in the stub's words («Core · Предметы»), «N
  позиций» / "N items" of the table, a community or frame block's label and
  count («Сообщество: Великородное. 10 позиций»), a realm block's label and
  count («Мир: Воюющие Норы. 21 позиция»), a volume block's label and count
  («Том: 2. 35 позиций»), the `comm`, `frame`, `realm` and `vol`
  filter labels with no count on a filter, and the site picture. A table card
  keeps its old count in a message until the link is sent again.
- **The three equipment tables hold equipment from every source, not only the
  two books**: 458 weapons, 135 secondary, 114 armor. The `src` facet is how you
  narrow to Core and Hope & Fear (239 / 73 / 69). Frame, Vault of Ages,
  The Dragon's Vault, Arazo's Artifacts, Many Worlds Tavern, Wondrous
  Environments and Dread GM Toolbox equipment appears there too.
- An equipment table is sectioned by tier, `Ранг 1` to `Ранг 4`, then «Без ранга» /
  "No tier" (key `tnone`) for the equipment with no tier: Oath of Balance, which Vault of
  Ages prints among its artifacts, and a reader's own untiered pieces; a section with no rows
  is not drawn. The stat line and copied text of such a piece hold no rank word. The «Ранг»
  filter reads the book tier only, so the section stands under «Все» and no chip picks it.
- **The mark of an artifact or a cursed object** (`voa_section`, on 14 Vault of Ages records
  that have no tier): the badge «Артефакт» / "Artifact" or «Проклятый предмет» / "Cursed
  object" on a card, a table row, a search result, an opened list row and, after the kind
  badge, a tile of the grid view. The `voa` table heads the sections «Артефакты» and
  «Проклятые предметы», so its rows and tiles draw no mark. That table's filter row is «Раздел
  книги» / "Section", with the six sections, as the roll page's row names them. The suggested
  price is the legendary band of an item or a consumable. A copy of such a record in
  «Хоумбрю» has no tier and no mark: the mark belongs to the book.
- A signed-in author's own equipment joins the equipment table of its type,
  in its tier section after the books' records. The `src` facet then offers
  `hb` («Без источника» / "No source", own items with no source) and each own source after the
  books, sources by name.
- **`#/tables/homebrew`**: the author's own items. With items in one
  source, one section per source and section in the `#/homebrew` order
  («Мастерская Ольхи · Холодное оружие», then the source's items outside its
  sections under the source name, the items with no source under «Без источника»
  last), the rows by name. With items in two or more sources, one source chip
  per source as the table nav's second row (sources by creation, «Без источника»
  last, no count, labeled «Источник» / "Source"; past 12 chips the row draws the first 10, the chosen one
  and «и ещё N» / «свернуть», closed when the page mounts, page memory; rule
  12), one always on, and the table shows that source only: its
  sections in order under their own names, then «Без раздела» for its items
  with no section; «Без источника» has one heading of its name. A chip is the `src`
  filter with one value (`f_src-<key>`, `f_src-hb`); `src` takes one value
  on this table, and two sources' values do not combine (`ROUTES.md`,
  "Homebrew"). The bare address picks the first chip and is kept; an anchor
  picks its source's chip and is kept; an address with a second `src` value,
  a value that names no held source or a `sect` value that is not a section
  of the chosen source is rewritten once to the chosen chip. A chip keeps `kind` and drops `sect`,
  keeps the ticks and the selection mode. Facets: `kind` and
  `sect` of the shown source's items, by the offer rule below (a section
  labeled by its name); no `src` row. Every facet write, «Сбросить» included,
  keeps the chosen chip. The page hands out no link: no «Ссылка на таблицу», no
  «Ссылка на фильтры» and no section copy button (rule 17). What the chips drop with two or more sources (owner accepted
  2026-10-07, option A): one table of every own item (the bare address, its
  grid view, its search box and a `kind` pick across all sources), a union of
  sources (`f_src-a-b` draws `a` only), a union of two sources' sections, and
  «Ничего не найдено» for an unknown `src` (it draws the first chip). The
  Items tab of «Хоумбрю» lists and searches every own item, and
  `#/search` merges the own items with the catalog, and after a failed read of them says so
  over the results, with «Повторить». A section anchor is the
  section's key, a source anchor its key (the source's items outside its
  sections), `hb` the items with no source; a row anchor that arrives with
  the page plays once the own items load. Signed out the page
  draws the sign-in plate (the kind glyph, «Войдите, чтобы видеть свои предметы в
  таблицах.» and «Войти») under the head and no toolbar; while the session or the
  items load, «Загружаем...»; a failed read, «Не получилось загрузить ваши предметы.» and «Повторить»; no
  own item, the plate «Своих предметов пока нет» with the item glyph and a primary
  «Новый предмет»; a build with no sign-in
  configured, the not-found page with the address kept. A pin may hold it.
- **The «Свои предметы» switch** / "Own items": on `#/search` (after the
  kind chips from 761 px, the first row of the kind sheet below it) and on the equipment tables (in the
  search row after the view switch from 761 px, the first row of the filter
  sheet below it), drawn only while the account holds an item. It is
  a labeled switch (`role="switch"`, Space toggles it, the gold focus ring).
  It is on by default; off, it removes the own records and their `src` values
  from those pages for the visit. A record dialog, a list, `#/i/<key>`,
  `#/tables/homebrew` and the relation lines of a catalog card or row still
  draw them. It is memory only (`STATE.md`).
- The catalog's filters (`FilterPanel`) are a column beside the rows from
  1000 px, sticky under the header and scrolling inside itself, and a bottom
  sheet below it. The column ends at or above the window's bottom less 16 px at every
  page scroll (its cap follows its real top while it is not yet stuck), and the wheel
  passes to the page at the column's ends; the Items tab of «Хоумбрю» draws them too ("Homebrew");
  both list pages draw them as the sheet at every width ("Lists"). Where a table has
  nothing to filter by, there is neither. A row offers only values the drawn
  rows answer and shows only when it can narrow; a picked value stays offered
  (owner, 2026-10-08). On `#/tables/homebrew` the drawn rows are the chosen
  source's. Each row starts with «Все» / "All", the neutral pressed default
  while the row has no pick; a press on it clears the row. A picked value is
  gold. The head reads «Фильтры · N» («Фильтры» at no pick), then «Сбросить»
  and, where the address carries the filter, «Ссылка на фильтры» once a value
  is picked. Up to 480 px «Ссылка на фильтры» takes its own line of the sheet's head, with
  its icon and words, and the title stays on one line. The sheet adds «Закрыть» to its
  head and a foot with «Сбросить»
  and «Показать N» (the shown count; on `/search` before a query, «Готово»); Escape, «Закрыть» and a press on the
  scrim close it, and it has no grab handle. A press on the scrim while a list is open in the
  sheet (a select's popup or a pick panel) closes the list only; the next press closes the
  sheet. In the column from 1000 px «Все» and the four ranks keep one line. A filter link that arrives opens
  no sheet: the count line states the picks (the shared list page opens it,
  `ROUTES.md`).
  Values in a row combine with *or*; a link naming two frames presses both.
- A row of more than 12 values (a source of many sections on `#/tables/homebrew`,
  the equipment `src` row of an author with many sources, the Items tab's rows)
  draws its first 10 values, then every picked value after them, then the fold
  «и ещё N» / "and N more" (N the values not drawn), which opens to every value
  and «свернуть» / "show less" (rule 12, one button both ways, `aria-expanded`).
  The open rows are page memory of the column or strip, closed when it mounts. A row of 12
  values or fewer draws whole; no catalog row has more than 11 (2026-10-20).
- In the catalog, «Сбросить» moves the focus to the first row's «Все» in the
  column, or to the sheet's «Закрыть»; the empty state's «Сбросить фильтры»
  moves it to the first «Все», or to «Фильтры» below 1000 px, else `#main`
  (rule 20). On both list pages the sheet's close returns the focus to «Фильтры
  · N», and the empty state's «Сбросить всё» moves it to «Фильтры», else the
  search box, else `#main`.
- Filter state lives in the address (`STATE.md`), written with `replaceState` on
  every change, and read back only when the segment actually changed; on a
  share link too.
- A grid tile shows that record's own roll number. The live app passed the
  array index as the number (`list.map(tileHTML)`), so every tile past the
  first in a plain table showed its position instead of its roll - a live
  defect the rewrite does not reproduce.

## Lists

- Create, rename, reorder (drag handle or by typing a position), remove with
  undo, delete with undo. A drag lands in a gap between two rows, not on
  a row: the pointer resolves to the nearest gap, and both rows beside it
  light, because "after 3" and "before 4" are one place. The mark is one 2 px gold
  line on the divider between the two rows (after the last row, under it), so an open
  note never covers it. The drop zone is the rows' own extent plus 8 px at each end. The list accepts a release at every moment the highlight is
  shown, including while the pointer crosses a row's own controls (grip,
  inputs, note) on the way through. Leaving the zone, releasing outside it,
  and Escape all cancel the drag and change nothing, including a release
  over the list's own note, which the drag refuses rather than inserting
  into. A drag whose own row another tab removes is void: its marks clear,
  the release changes nothing, and the next drag, a text drag into a note
  included, works as usual. A drop moves the entry the drag started with.
  Dragging near a
  viewport edge auto-scrolls: a 120px band at either edge, up to 22px per
  frame, driven off `requestAnimationFrame` (`app/src/ports/drag.ts`) -
  untested by any suite (no test drags near a viewport edge);
  `docs/specs/COVERAGE.md` names the gap, this line the constants.
- A completed reorder is announced in a visually hidden live region, by
  either path (drag or a typed position); a move that changes nothing stays
  silent. The drop mark itself appears at once on both of its halves, with no
  fade. The drag grip is drawn only where an input device can hover - on a
  device whose every pointer is coarse and cannot hover, HTML5 drag never
  starts from a touch, so the position field is the one reorder control left,
  and it works everywhere. From 761 px the owner's row draws the grip, the tick and the
  position field as a rail down the row's full height, its dividers past the take line and
  the notes, as the shared row's select box; the take line and the notes start at the text.
- Add from a table or search selection, or from an item card. The card menu stays
  open so one item can go into several lists, and through the new-list form
  and its cancel. From the eighth list (`LIST_SEARCH_AT`) it draws a search
  box, folded as search folds (case, `ё` as `е`); only the rows scroll, so
  the heading, the search and «Новый список» (or the open form) stay in view.
  «Новый список» starts the form with the trimmed query as the name, and a
  create clears the query. A one-record menu puts the lists holding the
  record first, newest first in each group, in the order taken when it
  opens: a pressed row keeps its place until the menu opens again, and a
  list that appears while it is open (created here or in another tab)
  joins the first group. A selection's menu
  stays newest first. The popover opens by the overlay rule
  ("Chrome"): in the top layer, placed by the window's room around the toggle. A searching
  panel (this menu or a pick list) with less than 260 px on both sides of its control covers
  the control from the window's top, as under a phone keyboard, keeps two rows in sight, and
  returns to the side when the room comes back
  (the toggle, not whichever button happens to render first), and it re-places
  itself whenever it grows, so a record dialog's card neither crops it nor
  scrolls. Escape closes it and returns focus to the toggle, the same as any
  other disclosure on the page. It is a popover at every width, also at 360 px (no bottom sheet:
  `docs/decisions/2026-11-05-the-add-to-list-menu-stays-a-popover.md`).
- The menu is headed «Списки» / "Lists". A list is a row: a check where it holds the
  record, the name, wrapped (DESIGN.md, "The Whole Message Rule"), and its count in words at
  the end, «2 позиции», never cut: the entries the data still knows, the count of
  the list's card on `/lists`; the name is the row's name and the count its
  description. The rows are neutral, with no gold fill (C61): a one-record menu's
  row is `aria-pressed`, a selection's menu only adds, so its rows carry no
  pressed state and no check. Rows are 44 px tall up to 760 px and 36 px from
  761 px. «Новый список» / "New list" is a button with the plus icon under a
  separator, outside the rows.
- In a one-record menu a press on a pressed row removes the record with «Убрано из
  «%s»» / "Removed from «%s»" and «Вернуть» / "Undo". A list whose entries this tab
  has not read draws its row busy (dimmed, announced busy, a second press does
  nothing, the focus stays) until they are read, so the undo writes back the
  quantity, price and notes the read held; a failed read toasts «Не получилось
  загрузить списки аккаунта.» / "Could not load the lists in your account." and
  removes nothing. A menu closed during the read
  still removes and toasts.
- Signed out (sign-in configured, no session) the reader holds no list: the menu
  draws the heading and «Новый список» / "New list" alone, with no note, no empty line and no
  separator, and the button opens the sign-in prompt in its place (two steps, kept).
- «В список» shows that a list holds the one record: the check in place of the plus, and
  the hidden «, уже в списке» / ", already in a list" after its name. The menu's caption
  holds the record's name on a second line, cut with an ellipsis; a selection's menu draws
  none.
- The index's head is the page head with «Списки», with no line under it and no help. From 761 px «Ещё» with the pin and the primary «Новый список» (plus icon) share its row,
  the primary at the column's right edge; «Импорт из файла» (while the account lists are
  read) is the last control before «Выбрать» in the count row, or in the search row from
  the eighth list, where the two follow the box and the count, as on every tab of «Хоумбрю»
  (rule 9). The head follows DESIGN.md's Head Order Rule: no siblings, so
  «Ещё» follows the heading and the primary ends the row. Up to 760 px the row holds the `h1`, the primary (`sm`, plus
  icon) and «Ещё», the head buttons of every page (at 320 px the primary and «Ещё» wrap under the `h1`
  together), which holds «Импорт из файла» (while the lists are
  read) and the pin (`PinItem`); no round pin draws. Signed out, the head draws no
  primary, no import and no pin, so up to 760 px it draws no «Ещё», unless a session is
  not yet read.
- «Новый список» opens the name field in place (rule 8): a panel under the head
  with the visible label «Название списка» / "List name", the input (placeholder
  «Клад дракона» / "Dragon's hoard"), «Создать» and «Отмена»; up to 760 px the input
  takes its own line and the two buttons share the next one. The primary carries
  `aria-expanded` while the panel is open. The focus goes into
  the input; Enter and «Создать» create, «Отмена» and Escape discard, and after
  either the focus returns to the primary. An empty name toasts «Сначала назовите
  список» and keeps the field. A create closes the error toast it answers, closes the
  field, clears the name filter, toasts «Список «%s» создан» and opens the new list; a
  refused write stays on the index with its message. At the limit the primary stays enabled: a press
  toasts the limit and the field stays closed (round 3, unit B).
- The count line heads the collection: «3 списка из 50» (red at the limit), then
  «Не сохранено» and «Повторить» while a write fails, then from 761 px «Импорт из файла»,
  then «Выбрать» at its end while a card is drawn and the mode is off. From the eighth account list
  (`LIST_SEARCH_AT`) the row under the head is the search «Найти список» with
  «Выбрать» last; the count sits under it up to 760 px and in the row, after the
  box, from 761 px. The search matches the list name, folded as search folds,
  keeps the newest-edit order and lives in tab memory until a reload (a kept text draws its
  result folded); a create clears it; no match draws the plate «Ничего не найдено». The index draws
  the first 24 cards (`LIST_PAGE`) of what the search leaves, then «Показать ещё
  (N)» / "Show more (N)", N still hidden; each press draws 24 more and moves focus
  to the first card it revealed, and the button goes when none remain. Any edit to
  the query folds the result back to 24. The drawn count is session memory
  (`AppState.listsShown`): a return from a list page shows the same cards, a reload
  starts at 24. A new card goes first and pushes the last drawn card under the
  button.
- Signed in with no list, the collection is the empty plate: the kind glyph,
  «Списков пока нет» / "No lists yet", «Нажмите «Новый список» - или «В список» у
  предмета в таблице или в броске.» and «Открыть таблицы». Signed out it is the
  plate with the kind glyph holding the sign-in prompt «Войдите, чтобы создавать
  списки...» and «Войти», which returns to `#/lists`. A failed read keeps the
  load line «Не получилось загрузить списки аккаунта.» and «Повторить», whose
  retry sends the focus to the primary.
- A card names its list (a name of 120 characters wraps inside the card) and,
  under the name, a meta line: the count of the entries the data still knows in
  words and the edit time, «9 позиций · изменён 3 дня назад», then up to six
  thumbs or «В списке пока нет добычи». No gold badge: that look is a roll number's. Pending
  purchase requests and unread notices draw the neutral chip «Новое в списке (N)»
  / "New in this list (N)" inside the link (no gold: DESIGN.md, "The Seal Rule").
  The link's name is the name, the count, the edit time and the chip. The card's
  actions are its «Ещё», text alone in the card's top right corner, after the link in the
  DOM, named «Ещё: <name>» / "More: <name>": «Открыть»,
  «Скачать JSON», a separator and «Удалить список» (danger); no red «Удалить» on a
  card (A16). «Удалить список» asks the browser's confirm «Удалить список «%s»?
  Ссылки для игроков и мастера перестанут работать. Отменить удаление нельзя.» and
  offers no undo; the focus then goes to the next card's «Ещё», else the
  previous one's, else the primary.
- «Выбрать» opens the selection mode and focuses «Все» (in the bar; above the cards up to
  760 px): each card draws
  a pick box in its top right corner, outside the card's link (32 px, a 44 px
  target, named «Выбрать: <name>» / "Select: <name>"), and no «Ещё». A ticked card
  is neutral: a lit border and the check, no gold. The bar is the one selection bar
  (`SelectionBar` through `app.pageBar`): «Все», «Выбрано: N», «Скачать JSON (N)»,
  «Удалить (N)» and «Снять выделение» last; with no tick the two actions are off.
  «Все» ticks the drawn cards only, and the ticks are always a subset of the drawn
  cards: a search, a fold back to 24, a delete or a re-read that removes a card,
  or a sign-out drops the ticks that leave the view, and a card that comes back is
  not ticked. The ticks are page memory. «Скачать JSON (N)» downloads the ticked
  lists as one lists file ("Account and browser lists", "Exports") and keeps the
  ticks. «Удалить (N)» asks the browser's confirm «Удалить списки (2): «Пустой
  список», «Трофеи»? Ссылки для игроков и мастера на них перестанут работать.
  Отменить удаление нельзя.», naming the first five lists, then «и ещё N»;
  «Отмена» changes nothing and keeps the ticks. On yes the lists go at once through
  the write buffer, as one delete does, the ticks clear, the mode stays on with the
  focus on «Все», and the toast «Удалено списков: 2» has no «Вернуть». A removal
  the server refuses draws that list again with one «Изменение не сохранилось...»
  toast; the others stay deleted. «Снять выделение» leaves the mode and focuses
  «Выбрать»; a page with no drawn card leaves it too.
- Signed in, with the account lists read, «Импорт из файла» / "Import from file"
  is a toggle in the count row from 761 px and an item of the head's «Ещё» up to 760 px; it
  opens the panel «Импорт из файла JSON» / "Import from a JSON file" under the head:
  «Выбрать файл...», the chosen file's name, the links «Формат файла» / "File format"
  (`schema/import-v3.json`) and «ИИ-ассистенты» / "AI assistants" (the user page, through
  `AppState.pagesDir`) on the file row, in a new tab, and a hint under it. The row is
  `ImportFileRow`, the same as «Импорт предметов из файла JSON». A refused file and the per-list errors
  draw in the error look (rule 19: the danger border and text, no fill). The
  toggle (or the menu item) and «Отмена» close the panel and forget the file, and
  the focus returns to the toggle, else to «Ещё»; no «Закрыть» is drawn. A file of more than 5 MB is refused before it is read; a file
  that starts with a zip's signature is read as the data zip ("Account and
  browser lists", "Exports"), anything else as UTF-8 text. A zip of more than 10
  MB is refused before it is read, «Архив больше 10 МБ.»; a zip's chosen data
  file of more than 5 MB reads «Файл больше 5 МБ.». The import reads versions 1,
  2 and 3. A version 3 entry keeps its «Только для мастера» mark, on its link
  or on its fixed copy's link; `gm_only` in a version 1 or 2 file is an
  unknown field. A homebrew entry of a version 2 or 3 file imports as a link
  to the own item when the account holds its key, else when it holds the
  key's derived key (the homebrew file import's rule, "Homebrew"); any other
  with a snapshot becomes a new own item with no source under the derived key,
  made from it, its `hb_` relations taking derived keys too, and the entry
  links it; one without a snapshot is skipped (`CONTRACTS.md` section 4). One
  copy is made per distinct key and snapshot: a later entry of the same key
  with another snapshot gets a new key, and cards likewise. The copies count against the
  item and card limits and `import_homebrew`'s 1000 rows; past either the
  import is refused whole and nothing is written. A homebrew entry is never
  skipped as unknown; its snapshot is optional, and one that is present is
  checked whole. A tier outside 1-4 in a snapshot, and a `tier` beside a stat block, read as
  field lines with their own paths («tier «A»: допустимые значения - 1, 2, 3, 4»), and the
  snapshot's line is then left out. Its own refusals read «snapshot: не копия предмета - сверьте
  поля с описанием в llms.txt» and «id «...»: не ключ своего предмета - hb_ и
  16 знаков a-z, 2-7». While the account's own items load, a version 2 or 3
  file with a homebrew entry, with or without a snapshot, draws «Ваши
  предметы ещё загружаются - это может занять минуту. Повторите чуть позже.»
  in place of the preview,
  and the preview once they are read. When the account lacks some of its own
  items, the preview says «Своих предметов, которых нет в аккаунте: 2 - они
  станут вашими копиями в «Хоумбрю».». A snapshot without a text the schema requires
  (the record's four, a set card's four, a rule card's seven) is refused as not
  a copy. A file the app refuses whole says why in one alert line: not JSON, not
  a lists file, another version or none, no lists, not a data archive, a zip
  with no `lists.json`, with two at one depth, or compressed by another program.
  A file with field errors draws «В файле ошибки - ничего не импортировано.
  Исправьте их и выберите файл снова.», the file's own errors in the alert box,
  then one block per list with errors, headed «N. <name>» (cut to 40
  characters), each line naming the entry's position and record where it has
  one, the field, the reason and the JSON path; at most ten lines a list, then
  «...и ещё N в этом списке», and past 50 errors «...и ещё N ошибок». A clean
  file draws the preview «Списков: 2, позиций: 3.» with «Пропущено позиций: 2.»
  when entries were skipped, and a report grouped by list when a list has a skip
  or a name the account holds: an unknown id, a repeated id and an own item
  without a snapshot that the account does not hold («пропущена - этого своего
  предмета нет в аккаунте: сначала импортируйте файл предметов на странице «Хоумбрю»»)
  are skipped and named with their positions and, where the data knows
  the record, its name, never the raw id («Позиция 4: пропущена - такой записи нет
  в данных»); a list's skips sit in a closed fold «Пропущено: N» / "Skipped: N"
  (details on request, D6), and a name the account holds is allowed and noted
  above it («...появится второй»). The refused report keeps its field and path
  codes. A skipped entry is no first
  entry: a later entry of its key is read as if the skipped one were absent.
  The report draws the first 20 list blocks, then «и ещё N списков» /
  «свернуть» (rule 12); the skips are grouped by list once, so 1000 lists of
  skips draw at once. A zip's `homebrew.json` draws one line, «Сначала
  импортируйте файл homebrew.json из архива на странице «Хоумбрю»: тогда
  списки свяжутся с этими предметами, а не с копиями.» (the order of "Moving to
  another account"); its other
  files are named under the preview (the first five, then «и ещё N»), and its
  lists import. «Импортировать (N)» and «Отмена» are disabled while the import
  runs; success folds the field, draws the new lists first and toasts
  «Импортировано списков: N», opened by «Критический успех!» when the preview skipped no
  entry; a limit toasts the limit text, a statement timeout
  «Файл слишком большой для одного импорта: разделите его на несколько.», a
  refusal by the server «Сервер не принял файл: данные в аккаунте изменились.
  Нажмите «Импортировать» ещё раз.» (an own item a link names was deleted
  after the preview; the account's items are read again), anything else «Не
  получилось. Проверьте соединение и попробуйте ещё раз.», and the preview stays
  for another press, which sends the same ids, unless an own item that a kept
  entry without a snapshot links went, and the file was read again; the copies
  a failed lists call left in the account are held keys then, and the retry
  links them. A kept entry without a snapshot whose item goes reads the file
  again, with new ids: after the server refuses such a link, the entry becomes
  a skip and the next press imports the rest. A skipped entry whose item comes
  later stays skipped: choose the file again.
- Optional quantity and price per entry; both travel into copied text. The
  price is the price of one unit: after a count over 1 the copied line reads
  "×2 - 7 мешков 5 горстей за штуку" / "×2 - 7 bags 5 handfuls each", in the
  selection copy and in "Скопировать текст" alike.
- Prices display as book units (default) or coins («750 мон.»; "1 coin", "2 coins"); the mode is per list and
  rides in the link.
- An entry's price field is named «Цена: <name>» / "Price: <name>" and has no «?»: up to
  999 px the word stands over the field, from 1000 px over its column. From 1000 px, while a
  price is set, the head draws «Цены:» / "Prices:" with a neutral switch «Как в
  книге» / «Монетами» and one line «Например: <price>» / "For example: <price>", the first
  priced entry in the chosen mode; up to 999 px the mode is an item of the list «Ещё».
  Every price on the page follows it: the rows, the bar total, the price sheet, the
  requests panel and the roll result.
- Batch actions over a selection within a list: set prices, clear prices, shift
  all by a percentage, suggest prices from tier or rarity, copy, hide from
  players, remove. The owner's list page has the catalog's selection mode:
  «Выбрать» opens it (last in the action row of the head, or in the search row from 8
  entries), the ticks draw only in it, and
  its bar is the one selection bar, drawn in the bar's place by the page itself
  (`app.pageBar`): «Все», the summary and the total, «Цены», «Печать», «Скопировать
  текст», «Скрыть от игроков (N)», «Убрать (N)», «Снять выделение»; up to 760 px
  «Цены» in the row and the rest in «Ещё», «Печать» first. With zero ticks the actions are
  off and the label reads «Скрыть от игроков (0)». «Печать» makes a print set of the ticked
  entries only, with their taken counts; the head «Печать» prints the whole list. «Убрать»
  is a removal with undo. A
  ticked row is lit and neutral, as a ticked table row: no gold. «Цены» opens
  the sheet «Цены выбранных» / "Prices of the selected" with the percentage
  row, the guess rows and, in its foot, «Убрать цену (N)» and «Проставить эти
  цены»; its close returns the focus to «Цены», and it closes with the last
  tick. The suggested price is the middle of a band: the SRD 2.0's Average Costs
  range of the tier (p. 91) for equipment of tier 1-4, a guess from community sheets by rarity for
  loot, and the sheet's note says so. A guess row shows the name, the band and the price,
  and the band follows the list's money mode: "100-200 мон." / "100-200 coins" in coins,
  "1-2 мешка" / "1-2 bags" as book units. A book-unit range has one unit, written once:
  the largest that divides both ends, or the handful with both ends rounded when none
  does (15-25 reads "2-3 handfuls"). The price keeps its own reading, so the two can
  differ in unit ("8-12 handfuls" beside "1 bag"). Up to 600 px the band stands on its
  own line under the name. "Скопировать текст" copies
  the ticked entries in list order with each taken count and unit price after
  the name, and ends with the total line. "Убрать (N)" removes by the taken
  count: an entry taken whole leaves the list, an entry taken in part keeps
  the rest of its quantity (a rest of 1 stores no quantity). N stays the
  number of ticked rows, the toast reads "Убрано из списка (N)" for a partial
  removal too, and one "Вернуть" restores every row it touched, in place.
- A selection on a list page - the own list and the shared page - carries a
  taken count per ticked entry. Ticking takes the whole quantity. A ticked
  entry with a quantity over 1 draws a take line inside its row, under the
  art: "Взять [Мин|-|2|+|Макс] из 5 = 1 мешок" / "Take [Min|-|2|+|Max] of 5 = 1 bag",
  the line sum (price x taken count) only for a priced entry. The count
  field sits between «-» and «+» (the minus glyph is U+2212), and those between «Мин» and «Макс» /
  "Min" and "Max", in one joined control: «-» and «+» change the count by
  one, «Мин» sets it to 1, «Макс» to the whole quantity, and each is
  disabled at its end. A keyboard press that disables its own button moves
  the focus to the field; ArrowUp and ArrowDown in the field step it, and
  it draws no native spin buttons. On touch, and at 600 px or less, each part of the control
  is 44 px tall, «-» and «+» 44 px wide, each end at least 44 px wide and the
  field 44 px wide; «Взять» moves above the control where the row has no
  room. The field narrows the count to
  1..quantity; an emptied field puts its value back on commit. The count lives in memory only and clears with its
  tick, on "clear selection", and on a navigation. The total is the sum of
  price x taken count over the priced ticked entries, in coins, read once in
  the list's money mode: `Итого: 1 мешок 1 горсть`. Unpriced ticked entries
  add nothing and are counted after it: `(без цены: 1)`. With no priced
  entry ticked, no total is drawn. The rounded total can differ from the sum
  of the rounded row prices. The summary on a list page names entries and
  pieces apart: "Выбрано 4 позиции · 9 шт." / "Selected 4 items · 9 pcs",
  the pieces part only when the taken pieces differ from the entries. The
  verb agrees with the count: "Выбрана 1 позиция" / "Выбрано 4 позиции". Summary
  and total sit in one `aria-live="polite"` region at 13.5px, the count and
  the total's value at weight 650, so a changed count is announced. The
  region is mounted while nothing is ticked, so the first tick is announced
  too. A table
  or search selection has no taken count and no total, and its bar reads
  «Выбрано: N» / "N selected". The bar is a region named «Выбранные записи» /
  "Selected records": it sits after the footer, outside every other
  landmark, pinned to the bottom of the screen. It is one shape on the
  catalog, `/search`, «Хоумбрю» and both list pages (`SelectionBar`). From 761 px: «Все» (a tri-state
  box named «Выбрать все», its label always visible, ticking every row the
  page draws, all sections), the summary, the actions («В список» / "Add to list",
  «Печать», «Скопировать текст», the shared page's send), then «Снять
  выделение» last. Up to 760 px one row: the short count «Выбрано: N» with the total under it
  (the region still says the full count), one main action and «Ещё» with the others and «Снять
  выделение» last; with nothing ticked «Отмена» / "Cancel" stands in the place of «Ещё» and
  leaves the mode; «Все» stands above the rows, where «Выбрать» was. The main action is «В
  список», on a players' link «Сообщить, что беру», on the owner's list «Цены», on `/lists`
  «Скачать JSON (N)». The total wraps, never cut; under 360 px it is the first line of «Ещё»,
  as text. A question or a sign-in prompt takes the place of the row; there «В список» as an
  item opens the add sheet, or signed out the prompt, which returns with the same ticks and
  counts. With zero ticks the bar reads «Выбрано: 0», the actions are off and «Снять
  выделение» stays on.
- A typed quantity is held to 99, and a negative one to none; the field then shows the held value.
- A list of two or more entries has «Бросить по списку» / "Roll on this list", a button
  with `aria-expanded` in the action row (in the list «Ещё» up to 999 px), which opens the
  panel «Бросок по списку» at the top of the rows column: «Результат броска (1-N)», the
  stepper and «Бросить dN» on one row, no hint under them, then the result as the roll page's
  lone result ("Rolling"): from a 641 px panel the large picture beside the text, else the row
  face. The card's text column also holds the entry's count and price in the page's mode and
  both notes (the GM note in its GM box); in the narrow form they stand under the face, over
  the card's width. «Показать в списке» ends the card's action row (its own line in the narrow
  form); it scrolls to the row, lights it for 1.5 s and focuses its body. The row numbers match it. An empty roll field means no roll
  has been made yet, not zero. The panel and the open note areas are page memory and keep
  their state across a language switch and a money switch.
- Two notes per list and per entry: «Для игроков» goes into the copied text
  and the players' share link, «Только для мастера» only into the GM's link.
  Each note is formatted text ("Records", "Formatted
  text") in a box of rule 18 (bold, italic, both lists, «Просмотр», no «?»), at most
  4000 characters with no counter. Up to 760 px a read-only note longer than four lines
  shows four and «Показать полностью» / "Show in full", which opens it whole and then
  reads «свернуть» / "show less" (rule 12); it folds again when its row or its button
  closes, and from 761 px it draws whole. From 761 px the read-only notes of one place
  (the shared lead line, a shared or owner row, the rolled entry) stand in one wrapping
  group in DOM order: a pair is two equal columns, each text at most 70ch, side by side
  while the group holds two of about 50ch (5/7 of 70ch) and one under the other below that,
  at one width for every row, the two boxes equally tall; a note with no sibling is one
  wide box of at most 120ch (owner, 2026-11-19,
  `docs/decisions/2026-11-19-a-note-pair-takes-two-equal-columns-and-the-owner-rows-rail-runs-full-height.md`).
  A pair stands side by side from a group of about 652 px. The note edit box keeps its
  width. The two notes of an entry, and the two of the list,
  are one note area: closed, each filled note draws read-only in a full box, the GM
  note's box on the darker ground; «Заметка» (a filled note adds a dot and the
  hidden «, заполнена»), the head's «Изменить» or «Заметки ▾» up to 999 px opens
  it: a neutral switch «Для игроков» / «Только для мастера» (a dot on an option whose
  note is filled), one field for the chosen note, named by it and described by its
  caption «Видна по ссылке для игроков» / «Игроки не видят», then «Готово», which closes
  it and returns the focus to its opener, and «Очистить», which clears the shown note
  with «Вернуть» in its toast. The area opens on the players'
  note unless only the GM note is filled; a switch keeps the typed text, which every
  keystroke already wrote through the buffer, and keeps the focus on the pressed option
  (owner, 2026-11-06): a keyboard reader compares the two notes, then presses Tab to type. A stored list or entry note is read the same way, with no
  migration.
  The rolled entry, `#/s/` and the clipboard draw it formatted, the
  link card plain. On `#/s/`
  the list's notes draw above the rows, and an entry's notes inside
  its row's border, under its main line and above its take line, as the
  owner's list page draws them. On the shared page only, the tick column and
  its divider run the full height of the row, through the notes and the take
  line, and a press anywhere in the column ticks the row; the checkbox stays
  level with the main line.
- A list page keeps the address it opened at, `/lists/<id>`: no edit
  rewrites it.
- Every other address the app copies - a table, a filter, a section anchor,
  a print sheet - is `<site>...` in Russian and `<site>en/...` in English,
  the path form the bar shows, so a messenger builds its preview in that
  language (`CONTRACTS.md` section 1).
### Account and browser lists

A build with sign-in configured keeps a signed-in reader's lists in the
account (`docs/specs/META.md` section 3). Browser lists, their move into the
account and the `#/l/` link left the app at R10; the browser keeps what an older
build stored, unread (`STATE.md`, "localStorage keys"). In every build a `#/l/`
address, plain or packed, draws the not-found page (the error page «Страницы по этому
адресу нет», the address in code and «На главную», "Chrome"), the address kept and the
payload never read. A build with no sign-in
configured has no lists: `#/lists` and `#/lists/<id>` draw the not-found page, the
address kept, and no add-to-list control is drawn.

- **Where a list is made**: signed in, every list made on the index, in the
  add-to-list menu or by "Сохранить в мои списки" on a shared page is an account list.
  Signed out, each of those places draws the sign-in prompt instead: one line
  and one «Войти», never a provider button. On the index the collection's plate holds
  the prompt («Соберите находки в список ...»); in the menu the
  new-list slot is (no list row is drawn; «Отмена» folds it back to
  «Новый список»; «Войти» takes the focus); on a shared page «Сохранить
  себе» reads pressed and opens the prompt under it, and a second press folds
  it. While the session is still unknown none of them is drawn, so a
  signed-in reader never sees a prompt flash. Every prompt that answers a press
  behaves the same way: the menu's slot, the selection bar's «Печать», and the
  boxed prompt under a pressed control (the shared page's «Сохранить в мои списки», the
  record's «Печать» and «Сохранить себе») give «Войти» the focus and offer
  «Отмена», which closes the prompt and returns the focus to the control that had
  it. A page-level prompt (`#/lists`, `#/lists/<id>`, «Хоумбрю» with its
  editor, `#/tables/homebrew`, `#/p/<id>`) is one plate, in every one of them: the
  kind glyph, the lead and one «Войти» (the default form of `SignInPrompt`). It
  leaves the focus where it is and has no «Отмена». Only a prompt that answers a
  press is the compact or the boxed form
  (owner, 2026-11-11; `docs/decisions/2026-11-11-a-page-level-sign-in-prompt-is-one-plate.md`).
- **The return after sign-in**: «Войти» opens `#/account` and remembers the
  page and the started action; the account page's sign-in carries both
  through the provider redirect (`STATE.md`, `dhloot.auth.return`). Back on
  the page, once the account's lists are read, the action finishes by itself:
  the add-to-list menu reopens (the selection bar's with the same rows ticked
  and their taken counts; a menu started in the record dialog reopens on the
  record's page `#/i/<id>`); a shared list is saved into the account and opened. Leaving
  `#/account` any other way forgets it, and so does a navigation or a
  sign-out before the action finishes.
- **The index**: the heading «Списки» / "Lists" (the job's and the tab's name).
  Signed out, one sign-in plate says what a list is for: «Соберите находки в список и
  отправьте игрокам ссылкой. Список хранится в аккаунте. Броски, таблицы и поиск
  работают без входа.» / "Collect finds in a list and send it to your players as one link.
  The list is kept in your account. Rolls, tables and search work without sign-in.".
  Signed in, the head with
  «Новый список» (its name field opens in place), then the count line «3 списка
  из 50» / "3 lists of 50" (the limit from `my_limit()`, an override's own
  number; «3 списка» when the limit read failed; with a known limit «0
  списков из 50» too), which ends «· Не сохранено» in the danger color and
  «Повторить» while a write fails, announced with the save that ends it (the
  list page keeps its permanent status); «Выбрать», then the
  account lists, newest
  edit first, each card with the meta line «N позиций · изменён
  N назад» / "N items · edited N ago" under its name (`I18N.md`) and its
  «Ещё» ("Lists"); «Загружаем...» while the first read runs; «Не получилось
  загрузить списки аккаунта.» and a small «Повторить» when it fails; the empty
  plate «Списков пока нет» under the count when there are none. A create at the account's list limit writes nothing and
  toasts the limit text («Достигнут предел списков в аккаунте: 50. ...»), the
  draft kept: in the index and in the add-to-list menu's new list. Signed out,
  the create panel is the prompt and no group is drawn.
- **An account list's page**, after the account's first read, draws «Загружаем...»
  (small, no heading) until its entries are read, and «Список не загрузился» / "The
  list did not load", «Проверьте соединение и повторите.» / "Check your connection
  and retry." and a primary «Повторить» / "Retry" when that read
  fails; «Повторить» reads them again. It
  counts every stored entry under the title
  against the entry limit, also one whose record it has not read, «10 позиций
  из 100 · Сохранено» («10 позиций · Сохранено»
  when the limit read failed); the name stops at 200 characters and each
  note at 4000 (`maxlength`, no counter). It keeps its address
  `#/lists/<uuid>`, draws «Поделиться» / "Share" first in its actions, then «Печать» and «Ещё» /
  "More", which holds «Скопировать текст», «Скачать JSON» / "Download JSON" and the danger
  «Удалить список» / "Delete the list" (from 1000 px; up to 999 px see the compact head below),
  and says its save status
  after the count: «Сохраняем...», «Сохранено», or
  «Не сохранено» in the danger color and «Повторить». Only the failure and
  the save that ends it («Сохранено») are announced (a permanently mounted,
  visually hidden status region); the next save empties the region. Every
  edit shows at once and waits in one buffer; two seconds after the last
  edit the buffer is sent as one request, in order, and repeated edits of
  one field go as one write (ten presses of «+» send the final quantity
  once); making and deleting a list go through the same buffer. The buffer
  is sent at once when the tab is hidden or closed, on sign-out (which
  waits for it 5 s at most), before «Поделиться» reads the links, before
  «Сохранить в мои списки» on a shared page makes its copy. «Сохраняем...»
  shows from the first buffered edit until the send lands. A write with no
  network, or with a lapsed session, stays in the buffer and is sent again
  every 15 s, when the tab is shown again, when the browser reports the
  connection back, after the next edit's quiet window, and on «Повторить»;
  a reload while «Не сохранено» loses it. While the list page shows «Не
  сохранено», a close or a reload asks first (the browser's own prompt;
  most phone browsers ignore it). A
  send with no answer in 20 s counts as no network: «Не сохранено», and it
  is sent again. When
  the tab is hidden or closed, the buffer is sent at once as one request
  that outlives the page; an edit made while an earlier send is still on
  its way, a buffer of more than 60 000 bytes, or, after a split, every
  edit past the first capped request, may be lost when the tab closes (only
  that first request goes at a close). A session end that this tab did not
  start (a sign-out in another tab, a lapsed session) holds this tab's
  unsent edits for the same user
  (`docs/decisions/2026-12-16-a-session-end-holds-the-unsent-edits-for-the-same-user.md`):
  one error toast «Вы вышли из аккаунта - войдите, чтобы сохранить
  изменения.», the account list page stays with the sign-in plate and
  that line as its lead, and a close asks first while writes are held. The
  same user's sign-in sends them after the account's first read: in
  another tab, or in this tab, where the held edits cross the provider
  redirect in the return record (docs/specs/STATE.md). Another user's
  sign-in drops them; the reader's own sign-out and the account delete
  hold nothing (the sign-out sends the buffer first, 5 s at most); a
  reload loses them, and so does a stay of more than 10 minutes at the
  provider. A held edit goes last, as any buffered write: it can replace
  a newer value written elsewhere meanwhile, and a held list or entry
  that was made with its answer lost and then deleted elsewhere is made
  again. A limit
  or another refusal drops that write, toasts, and shows the list from the
  account again. An edit to a list or an entry that was deleted meanwhile,
  on another device or in another tab, is dropped with no toast, together
  with that list's or that entry's other waiting edits, and the account is
  read again; the page of a deleted list then draws the not-found error page. A
  send that the server fails three times in a row, at
  least 15 s apart, is split in half, and each half is sent on its own; a
  single edit that the server still fails three times is dropped as
  refused, with the toast, and the account is read again. The exception is
  a send of more than one edit that the database stops at its statement
  timeout: it is split in half at once, with no wait and no «Не сохранено»
  (the stopped statement changed nothing); a single edit stopped so keeps
  the three counted failures. A lost network, a
  server that does not answer or a database that is restarting is waited
  out, never split.
- **Own items in lists** (`docs/decisions/2026-10-07-an-item-is-read-by-its-id-by-anyone-a-list-holds-a-live-link.md`):
  an account list holds catalog records and homebrew items, all drawn as any
  row. A catalog record is written as before. A homebrew entry is a live link
  to one item by its id (`hb_item`), the account's own or another
  account's: it draws the item as it is now, in the list, on its share links
  and in their projection; an own item offers «Изменить» in its modal. An
  edit of the item, its source or a card it names moves the `updated_at` of
  every list that links it, so the index says «изменён только что» and sorts
  that list first; a delete of the item removes its entry from every list. A
  list reads the items of other accounts it links in one call per read
  (`get_homebrew_items`, at most 1000 ids a call); until that read answers,
  or after it fails, such a row draws the entry's key as its name and
  «Предмет не загружен» / "Item not loaded" under it, with its tick, position,
  quantity, price, notes, eye and cross working, and the next read asks
  again; a catalog id the data no longer holds draws the same. The count, the
  position box and the roll count such a row; «Печать» leaves it out and
  toasts «Не напечатано предметов: N - они не загружены.». Another account's
  item joins the list page, the
  share page, the index's count and thumbs, the requests panel and the print
  sheet, and never search, tables or `#/i/`. The entry is decided by the
  key: an own key links the own item, another homebrew key links the item of
  the record the page holds (the open share's first, then the account's
  lists), and a key with neither is not written. While the account's items
  are still read, no homebrew entry is written, and «В список» says
  «Ваши предметы ещё загружаются - это может занять минуту. Повторите чуть позже.», or «Не
  получилось загрузить ваши предметы.» after a failed read. «Сохранить себе»
  on another user's link copies its links. An undo of a removed entry, from
  the row's cross, «Удалить (N)» or the record's list menu, writes back the
  same link; a link whose item was deleted meanwhile is refused as any
  write. «Печать» stores an own item and another account's linked item of an
  account list in the set it opens at `#/p/`, with the item's path as its
  source line.
- **«Добавить свой предмет»** / "Add your own item"
  (`docs/decisions/2026-09-30-a-list-page-makes-a-plain-homebrew-item-in-one-press.md`,
  `docs/decisions/2026-10-01-the-quick-item-opens-under-a-lists-entries.md`):
  on an account list, a row «Добавить свой предмет» after the last entry (pressed
  and expanded while open, folded on another list) opens «Свой предмет в этот
  список» under it; a made item clears the page's search and filter, so its new
  row shows: «Название» *
  (focused; at most 120 characters), «Описание» (at most 3000, with the
  counter «N / 3000» past 2500; a box of rule 18 with bold, italic, both
  lists and «Просмотр»), «Добавить в список», «Отмена» and the note
  «Предмет сохранится на странице «Хоумбрю» без источника. Тип, источник и
  остальное можно задать потом в редакторе.». «Добавить в список» (or Enter
  in the name) makes a plain item with no source, awaited, then adds it to the
  list through the buffer as a link (last, right above the row), clears
  the fields, focuses the name and toasts «Предмет «%s» создан и добавлен в список»
  with «Изменить», which opens the item's editor in a new tab. No name draws «Введите
  название.» under the field; the item limit and a lost network («Не
  получилось создать предмет. Проверьте соединение - текст остался в
  форме.») draw under the buttons; each keeps the text. At a full list (its
  entries at the entry limit the account read) a press writes nothing and
  draws the entry limit text under the buttons, so no item is made that the
  list would refuse; with no limit known the press writes as before. A press
  sent again after a lost answer makes no second item. Escape and «Отмена»
  close the panel, drop the typed text and focus the row. An empty account list draws, under its
  sub («0 позиций из 100»), the plate «В списке пока нет добычи» with the gold «Открыть таблицы», «Поиск» and
  «Бросок», then the row; no instruction sentence (DESIGN.md, "The Clarity Rule").
- **Share links**: «Поделиться» reads pressed and expanded and opens a panel
  under the actions with two rows, «Ссылка для игроков» and «Ссылка для
  мастера», both ready on open: the panel reads the list's links (stopped
  ones too) and makes a link only for an audience that never had one, the
  players' first. An active row shows its link as the in-app address
  `#/s/<token>` (a named difference: the visible link opens the list in
  place, the copied one carries the card) and two buttons: «Скопировать»
  copies the preview link `https://daggerheart-loot.pages.dev/s/<token>?v=<v>`
  (`/en/s/` in English; `<site>[en/]#/s/<token>` in a build with no preview
  host), and toasts «Ссылка для игроков
  скопирована - заметок и позиций «Только для мастера» в ней нет» / "Players'
  link copied - it carries no "GM only" notes or items" or «Ссылка для мастера
  скопирована - в ней есть заметки и позиции «Только для мастера»» / "GM's
  link copied - it carries the "GM only" notes and items"; «Удалить ссылку» stops the link
  after the browser's confirm «Удалить ссылку? Те, у кого она есть, больше не
  откроют список. Отменить удаление нельзя.» and toasts «Ссылка удалена: по
  ней список больше не откроется.»; «Отмена» changes nothing. A row whose
  links are all deleted says «Ссылка удалена» and
  offers «Создать ссылку» alone, which makes a new link and toasts «Ссылка
  создана.»; the next open does not make one by itself. Replacing a link is
  delete, then create. «Загружаем...»
  while the links are read; «Не получилось загрузить ссылки.» and a small
  «Повторить» when the read, or a link it had to make, failed; a failed change
  toasts «Не получилось изменить ссылку. Проверьте соединение и попробуйте ещё
  раз.», keeps
  the row, and reloads the panel when it was refused. A row's buttons are
  disabled while its change runs. An empty list can be shared. The panel is headed
  «Поделиться»; each row names its audience with one muted line («Без заметок мастера и
  скрытых позиций» / «С заметками «Только для мастера»»), «Скопировать» is a plain
  button and «Удалить ссылку» a bare text button in the danger color, so the panel draws
  no gold; each link keeps its own delete (owner, 2026-11-05). The link is a target of
  44 px on touch, else 24 px; the panel grows to hold it.
- **The list card** of a share link's preview link: the list name (or «Без
  названия» / "Untitled"), «N позиций» / "N items" of the entries that the
  link's audience sees - a players' link counts the entries without «Только
  для мастера», a GM link every entry, as the GM page draws them - then `. `
  and the start of the players' note, fit to 480 bytes, and the site picture;
  a GM link's title adds « · Ссылка для мастера» / " · GM's link". A GM note,
  an entry note, an item name and a price never appear on a card, and a
  players' card never counts a GM-only entry. The link's `v` is a version of
  the name, the players' note and that count, made at the press, so the
  players' and the GM link of one list carry their own `v`. A messenger keeps
  the card it got after an edit or a revoke.
- **«Только для мастера» / "GM only" entries**
  (`docs/decisions/2026-10-08-a-gm-only-entry-is-dropped-by-the-share-projection.md`):
  each row's «Ещё» on an account list's page holds «Скрыть от игроков» / «Показать
  игрокам» (from 761 px the full row draws «Заметка» and «Ещё: <name>» in place of three
  icon buttons). A press marks or clears the entry through the write buffer, with no
  toast. A GM-only row sits on the darker ground: the
  recessed ground and its art at 45%, on the owner's page and on the GM's
  link; no text on screen marks it, and the row's button names the state
  after the name for a screen reader («Брошюра по Истории Искусства, Только
  для мастера ...»). While any entry is GM-only the sub adds the count between
  the entry count and the save status, «10 позиций из 100 · только для
  мастера: 2 · Сохранено»; at none the sub is unchanged. The selection bar
  draws «Скрыть от игроков (N)» while any ticked entry is shown to players,
  else «Показать игрокам (N)», before «Убрать (N)», and «Скрыть от игроков (0)» with no tick; a press keeps the ticks
  and toasts «Скрыто от игроков: N» / «Показано игрокам: N» for the entries
  it changed, with «Вернуть», which puts back only those. «Скопировать
  текст» is the players' text: it leaves GM-only entries out as it leaves out
  the GM notes, and a shown entry still names a GM-only record it upgrades
  into. The selection's «Скопировать текст», «Печать», the list roll, its numbers
  and the counts keep every entry.
- **The shared page `#/s/<token>`** draws the list as the link's audience sees
  it, read-only for everyone, the owner included: the name (up to three lines with an
  ellipsis at every width), on a GM link the line «Ссылка для мастера: видны заметки мастера» /
  "GM's link: GM notes are visible" for every reader, then one lead line, the
  count «N позиций», «Обновлено N назад» / "Updated N ago" (`I18N.md`) and a
  toggle for each note the link holds, «Заметка» / "Note" and on a GM link
  «Только для мастера» / "GM only", each opening its note in place under the
  head (closed on arrival); each is the owner's page's meta-line toggle, underlined
  with a chevron that turns while open (`MetaToggle`; owner, 2026-11-06); then the actions, and the rows,
  numbered 1 to N at every width (the book's roll number stays in the open card); up to 760 px
  a folded row with a players' note adds one line «Для игроков: ...», cut with an ellipsis.
  On a players' link that is not the reader's own list, and while the list has an entry, the
  page leads with the request to the owner: the line «Отметьте, что берёте, и сообщите
  владельцу.» / "Tick what you take, then tell the owner.", the gold «Взять предметы» / "Take
  items", which opens the selection mode in the place of «Выбрать», and a plain «Сохранить в
  мои списки»; in the mode a press on a row ticks it, says so (`aria-pressed`) and opens no
  card, and a row that is open stays open. A GM link and the owner's own view keep the gold
  «Сохранить в мои списки» and «Выбрать», and a press on a row opens it as on every other
  page: there people read a card while they tick.
  The selection mode and bar: taking some rows, or all of them after «Все», into a
  new or an existing list is the bar's add-to-list control, which carries the
  taken count as the quantity (none for a count of 1), the price and a row's
  players' note, never the GM's note; the bar shows the selection summary and
  the total, its «Скопировать текст» carries each taken count and unit price and
  ends with the total line, and its «Печать» stores each taken count. An
  entry the data no longer knows is dropped and counted in one toast
  («Успех со Страхом: пропущено позиций, которых больше нет в данных: 2»); a list whose every
  entry has left the data opens with no rows and the same toast. A ticked entry the list no longer holds
  leaves the selection when the page draws the list again. While the share's Realtime topic is
  joined it draws an owner's edit within about a second; it also reads the
  list again when the tab is shown again, every 45 s while the tab is in sight
  and Realtime is not joined, and every 5 minutes while it is, signed in or not; a failed first
  read is read again on the same signals, with no press. A visually hidden
  status says «Список обновлён» / "The list was updated" once per change of
  what the page draws, and nothing for a change the link does not show (a GM
  note on a players' link). The relative time moves with the 45 s clock and
  after each read that changed the list. The page draws
  the players' offer until the owner check answers, so an owner can see it for a moment
  (accepted). The owner, signed in, sees «Это ваш список.» and «Открыть
  для правки» to `#/lists/<uuid>` above the title; on a players' link, while
  the list holds GM-only entries, the line adds «Только для мастера: N - по
  этой ссылке их не видно.» / "GM only: N - this link does not show them."
  between the two, once that list's entries are read (the page reads them; after a
  failed read the line draws without the count). «Сохранить в мои списки» saves a
  copy into the account with only the notes the link shows (a player link's
  copy has no GM note), toasts «Копия списка «%s» сохранена в «Списки»» and opens it;
  signed out it opens the sign-in prompt
  under it, and after the sign-in the copy is made by itself; a refusal
  toasts the limit text or «Не получилось сохранить список себе. Проверьте
  соединение и попробуйте ещё раз.». A stopped, deleted, unknown or empty token, and every token in a
  build with no sign-in, draws «Плут унёс этот список» / «Владелец удалил
  эту ссылку или список.» and «На главную», the address kept, never the home
  page; a read that failed draws «Список не загрузился» / «Проверьте
  соединение и нажмите «Повторить».» and «Повторить». While the first read
  runs the page draws «Загружаем...» with no heading (the heading is the
  list's name). When a drawn link stops (a revoke, a deleted list), the page
  draws the gone page and the status says «Плут унёс этот список. Владелец удалил эту
  ссылку или список.» once; a
  first read that finds nothing, also right after another token, says
  nothing. A re-read names the revision the page shows, and a list still at
  that revision answers with nothing to download or draw. A re-read also
  names the linked items' records the page holds by their hash, so an
  unchanged record is not downloaded again; an answer older than the one
  drawn is dropped.
  A players' link never holds an entry its owner marked «Только для мастера»
  / "GM only": the server leaves the entry out with its linked item's id, and
  numbers the rest from 0, so the count, the rows and the selection know only
  the rest; a GM's link holds every entry with its mark and draws a GM-only
  entry in the GM-only row look. «Сохранить в мои списки» from
  a GM's link keeps the mark on each copied entry; a players' link's copy has
  no such entry.
  From 8 drawn entries (`LIST_SEARCH_AT`), or once a query or a filter value
  is set, the search row (`ListFind`, shared with the owner's page) sits over
  the rows: the search box («Найти в списке», named «Поиск по названию или описанию...»,
  matched as a table's box, never over the list notes), «Фильтры · N» and
  «Выбрать» last; the filter is the sheet at every width ("Tables and
  search"). Once drawn the row stays until another list opens: dropping the
  last value, clearing the query or a re-read that shrinks the list never
  removes it. «Фильтры» is drawn only while a row can narrow, so a list of
  alike entries shows the search box alone. The rows are Тип / Type
  («Предметы», «Расходники», «Оружие», «Вторичное», «Броня»), Источник /
  Source (the books in book order, «Предметы сообществ», the frames, then
  «Без источника» and each own or linked source by name), Ранг / Tier, Класс,
  Характеристика, Дистанция, Хват and Линейка. A row offers only the values
  the entries the page draws answer, so a players' link never offers a
  GM-only entry's value, and is drawn only with two values or more, or one
  value some entry lacks; a row never narrows by the picks in another row,
  and no chip carries a count. The filter lives in the address,
  `#/s/<token>/f_<filter>` (`ROUTES.md`), written in place; a filter link
  opens the sheet. While a value is picked the sheet's head draws the copy-link
  button: it copies the preview link
  `https://daggerheart-loot.pages.dev[/en]/s/<token>/f_<filter>?v=<v>`, with
  the share panel's `v` of that token's card (`<site>[en/]#/s/...` in a build
  with no preview host), and toasts
  «Ссылка на фильтры скопирована» / "Filter link copied"; on a GM's link
  it toasts «Ссылка на фильтры скопирована - это ссылка для мастера: в ней
  есть заметки и позиции «Только для мастера»» / "Filter link copied - it is
  the GM's link: it carries the "GM only" notes and items". A value no drawn
  entry answers (an old link, an entry the owner removed) is not counted and
  narrows nothing, where a table empties; the address keeps it until the
  next change of the filter, it applies again if an answering entry comes
  back first, and the copied link holds only the values in force. No match
  draws «Ничего не найдено» and «Сбросить всё», which clears the query and the
  filter. A ticked entry the filter hides stays ticked and counted (a buyer
  picks across filters); «Все» ticks the drawn rows only. While a
  query or a value narrows, the lead line's count reads «Показано N из M» /
  "N of M shown".
- **The compact row** (owner, 2026-11-03, C1b;
  `docs/decisions/2026-11-05-list-rows-fold-on-a-phone-and-the-list-filter-stays-in-memory.md`):
  up to 760 px both list pages draw each entry as a compact row of about 77 px, flat with one
  line between two rows:
  the 44 px picture with the entry's true list number on a plate, the name on up
  to two lines (the number is bare, «1», where `/search` writes «№ 89»: a «№ » would
  take three characters of the name column at 360 px; kept 2026-11-06), the meta line and one line cut with an ellipsis (up to two for the stats of
  equipment). The meta line
  holds the first kind badge, then the price (it wraps and is never cut), else
  another book's tag (one line with an ellipsis; never «Core»), then the note
  mark while the entry has a note (a players' link marks only a players' note)
  and the GM-only mark on a GM-only entry, each an icon with its hidden name.
  The line is a weapon's damage, range, burden and trait, armor's thresholds and
  score, else the first line of the text with no markup, else nothing. A row the
  page has not read draws its key and «Предмет не загружен». The whole body is
  one button with a 20 px chevron (`aria-expanded`); a press unfolds the full
  row under it and keeps the focus. The unfolded rows are page memory, by entry
  id, folded when another list opens; nothing is stored. The quantity is a
  target of its own beside the button: on the owner's page a 44x44 px live field
  named «Кол-во: <name>» / "Qty: <name>" that writes through the account's buffer
  (a focus writes nothing), on `/s/` the text «×2», nothing at 1. In the
  selection mode a tick column draws at the left and the field turns to the
  text. Unfolded, the owner's row draws its tags, stats and whole text, the
  position and price fields (the caption «Позиция» / "Position"; the name stays «Позиция в
  списке»), the grip on a hover device, «Заметка», and, up to 440 px in two equal columns
  with «Заметка» and «Ещё» under them, «Ещё:
  <name>» with «Скрыть от игроков» / «Показать игрокам», «Открыть карточку» and
  the danger «Убрать из списка»; its notes draw only there. The shared row
  unfolds to its tags, text, both notes the link holds and «Открыть карточку».
  Unfolded, the head drops its one line, and the full row under it leaves out the
  first kind badge and, on a row with no price, the source tag, which the head then
  shows: each fact draws once (owner, 2026-11-18). The drop mark draws on the
  compact row too. From 761 px the full row stays.
- **The owner's head**: up to
  999 px the owner's page draws the name on its own line, the meta line under
  it, which ends «· Заметки ▾» / "Notes" opening the list notes in place
  (closed on arrival), and the action row: «Поделиться» (gold; plain on an empty list, whose
  plate holds the gold button), from 761 px «Печать» and «Бросить по списку», «Ещё», and
  «Выбрать» last. The list «Ещё» holds up to 760 px «Печать» and «Бросить по
  списку» and a separator, then «Цены: монетами» / «Цены: горстями и мешками» while an entry is
  priced, «Скопировать текст», «Скачать JSON», a separator and the danger
  «Удалить список»; an action with no target leaves (no «Печать» without a read
  item, no roll under 2 entries). The price switch does not draw up to
  999 px. «Заметки ▾» (the meta-line toggle, underlined with a chevron that turns while
  open) opens the list notes' area under the head, and «Бросить по списку» the roll
  panel; the read-only list notes show only in that area. The inline rename in the `h1`
  stays, one line with an ellipsis while it has no focus. From 761 to 999 px the rows
  keep the full row; only the head is compact, so the first entry starts in the first
  screen at 768x1024 and 900x720 (DESIGN.md, "The First-Screen Rule"). «Поделиться» opens its
  panel directly under the head at every width, and the start of a selection closes it.
- **From 1000 px** the head spans the page: the rename `h1` and the meta line, the action
  row at their right («Поделиться» (caret, `aria-expanded`), «Печать», «Бросить по списку»,
  «Ещё» (copy, JSON, delete), «Выбрать»), and under them the list notes (read-only
  boxes and «Изменить», or the open area) with the price switch at their right while a price is set. Its rename
  field wraps the whole name and grows with it; Enter adds no line break and the focus
  stays in the field, and a pasted line break becomes one space. Then an
  open share panel, the roll panel, the requests panel, the search row, one caption row
  («№», «Предмет», «Кол-во», «Цена», hidden from assistive technology), the
  rows and «Добавить свой предмет». A position typed with
  Enter keeps the focus in the moved row's position field, and «Вернуть» after a removal
  (one row or the selection) puts it on the restored row (the first one; a row the search
  or the filter hides leaves it on `#main`). The «Позиция», «Кол-во» and «Цена» fields
  name their record. A focus in the head at the 999/1000 px crossing goes to the
  same control in the other head: the name field, else the list «Ещё». A full row draws its grip, tick, position, body, then
  «Кол-во», «Цена», «Заметка» and «Ещё: <name>»; in a rows column under 760 px they take
  a line under the row's text, inline from 760 px. From 1000 px «Заметка» and «Ещё» are icons
  with their names and a tooltip, and with a mouse the quantity and the price draw no box
  until the row is hovered or the field has the focus; on touch they keep it.
- **Search and filter on the owner's page**: from 8 entries, latched per list
  as on `/s/`, the owner's page draws the same search row and filter sheet,
  with no filter link: the filter is page memory and never in the address
  (`STATE.md`). While narrowed the meta line reads «Показано 3 из 14 ·
  Сохранено», the numbers stay the true list numbers, the grip goes and the
  position field stays live. A tick the search or the filter hides leaves the
  selection (the bar here deletes), and «Все» ticks the drawn rows only. Copy,
  print, download and the roll keep the whole list. A row the page has not read
  has no facets: a picked value or a query hides it, and the meta line counts
  it. No match draws «Ничего не найдено» and «Сбросить всё». The search text
  is kept for the tab, per list; the filter starts empty on another list, and a
  reload clears both.
- **Signed out**: an account address, or an address that is no account id, draws
  the heading «Списки» / "Lists" (the tab title says the same) and the
  sign-in plate: the kind glyph, «Войдите, чтобы открыть список: он открывается
  только в аккаунте, где его создали.» / "Sign in to open this list: it opens only
  in the account where it was made." and the one action «Войти», which returns to
  that address. There is no error page, no status line and no second action (the
  job «Таблицы» is the way out). While the session is unknown nothing is drawn
  and the tab title stays plain.
- **Not found** (A18, `ErrorPage`): nothing while the session is
  unknown; «Загружаем...» while the session's account read runs;
  the heading «Список не загрузился», «Проверьте
  соединение и повторите.» and a primary «Повторить» when the read failed
  (never the not-found page, which would call a list missing that may exist);
  signed in, for an id the account does not hold (a local id an older build made
  among them), «Этого списка нет в вашем аккаунте» / "This list is not in your
  account", «Его удалили, или он сохранён в другом аккаунте. Вы вошли как
  <email>.» (the last sentence only with an email), the primary «Списки» and
  «Открыть таблицы». The title is the page's one `h1`.
- **Delete** asks through the browser's confirm «Удалить список «%s»? Ссылки
  для игроков и мастера перестанут работать. Отменить удаление нельзя.»; the
  toast has no «Вернуть». On the list page it returns to `#/lists`.
- **Sign-out** on an account list's page replaces the address with `#/lists`;
  no account list stays on screen.
- **Two devices**: signed in, every page joins the owner's Realtime topic from
  the account's first read until sign-out; the owner's other tabs and devices
  then redraw a change within about a second, once no write of theirs is
  buffered or in flight, and a tab's own writes cause no re-read. Every page
  also reads the account again when the tab is shown again and every 5
  minutes while the owner's topic is joined; the index and an account list's
  page read it every 45 s while the tab is in sight and Realtime is not joined. Each read waits until
  no write is buffered or in flight. A re-read asks for each list's revision
  and fetches the heads of the lists whose revision moved (every list's head when
  more than 50 did). A page load reads each list's head with its entries' record
  ids, row ids, links and positions, and no note, quantity, price or GM-only flag;
  a list's entries are read whole when the tab first needs them (its page, the
  add-to-list menu's remove, the owner's players' link count, a download), fifty
  lists a request; a re-read reads a changed list whole only when the tab holds its
  entries, one request after its head. The owner's homebrew re-read does the
  same per table (sources, items, cards), and also fetches every row this
  tab wrote since its last read, so the row gets the database's times; every
  read of the pending purchase requests fetches each request's head with no
  lines (the index counts read them), and the lines only of the open account
  list's requests that the page does not hold. A list is marked read only
  when the page holds the lines of each of its pending requests. A read that
  answers after a newer read of the same store is dropped. A requests or
  homebrew read asked for while one of the same store runs is made once more
  when it ends. A shared page
  `#/s/<token>` reads its list again on the same signals. The last write wins per entry and there is no conflict
  dialog. A reorder made
  on a device with an old entry set keeps the given order and puts the
  other entries after it; nothing is refused. A read that
  finds nothing new redraws nothing. «изменён N назад» and «Обновлено N
  назад» move with the same 45 s clock while the page stays open.
- **Purchase requests: the send**: on a `#/s/` page every reader but the
  list's owner, signed in or not, has «Сообщить, что беру» / "Tell the owner": the first and
  gold action of the selection bar, and up to 760 px the one in its row, so a request takes
  three presses from the open page: «Взять предметы», a row, «Сообщить, что беру». On a GM
  link it is plain, after «В список», and an item of «Ещё» up to 760 px. It
  sends the owner a request for the ticked entries with their taken
  counts; while it runs it reads «Отправляем...» and is disabled. Success
  keeps the selection and its counts, toasts «Запрос отправлен владельцу
  списка.», and the button reads «Запрос отправлен» / "Request sent",
  disabled while the ticked entries and counts are the ones sent; a changed
  tick or count enables it again, and «Снять выделение» or leaving the page
  ends it.
  Refusals toast an error and keep the selection: «Слишком много запросов по
  этой ссылке: подождите минуту.» (5 a minute per link), «У владельца уже 10
  запросов без ответа. Попробуйте позже.» (the pending cap, with its number),
  «Список изменился. Проверьте выбор и отправьте снова.» (an entry the list no
  longer holds, or, through a players' link, one marked «Только для мастера»;
  the page reads the list again), «Провал с Надеждой: не отправлено.
  Проверьте соединение и попробуйте ещё раз.» (no answer in 20 s; a second press sends the same
  request again, which the server stores once), the line limit as «В
  запросе может быть не больше 100 позиций, а отмечено 101. Снимите лишние
  отметки и отправьте ещё раз.» (the limit the server applied and the count
  sent; the reader cannot read the owner's limit, so no line warns before
  the send, and no text asks the reader to write to the address), and
  «Сервер не принял запрос.»; a stopped or deleted link draws
  «Плут унёс этот список». While «Запрос отправлен» holds, a plain muted
  line under the actions says what was sent and what comes next: «Отправлено:
  2 позиции · 7 шт. Владелец подтвердит, и предметы уйдут из списка.» /
  "Sent: 2 items · 7 pcs. The owner confirms, then the items leave the
  list." (the pieces only when they differ from the entries; not a live
  region, not a warning; not while flow b's question or the print prompt
  holds the row). When the owner accepts or declines a request this page
  load sent, while the page stays open, a plain toast says it: «Владелец
  принял ваш запрос.», «Успех со Страхом: владелец принял запрос лишь частично.»
  or «Владелец отклонил ваш запрос.» / "The owner accepted your request.",
  "Success with Fear: the owner accepted only part of your request.", "The owner declined your
  request.". A full accept of a request sent by hand (not one flow b sent, and not
  one whose exact lines the reader added to a list on this page load) signed in, with
  the account's lists read and no add sheet open, instead toasts «Владелец принял ваш
  запрос.» with «В список» / "Add to list" (7000 ms, held as any toast); a partial
  accept, a decline and every other case keep the plain toast (see "Purchase requests:
  the add sheet"). If that request is the one «Запрос отправлен» holds, the
  line becomes «Владелец принял запрос.», «Успех со Страхом: владелец принял запрос лишь частично.»
  or «Владелец отклонил запрос.», and the button stays disabled until the
  ticks or counts change. The words are the owner's own: «принять» /
  «отклонить», "accept" / "decline", with «Владелец» / "The owner" as the
  subject, because the sender does not own the list. After an apply the line
  usually goes at once: the apply's revision re-read lowers the stock, the
  taken counts clamp and the sent mark ends; the toast still says it. After a
  decline the line keeps its text. A hidden tab runs the toast unseen; a
  reload, a closed tab, an offline tab or a down feed at the decision misses
  it (Realtime does not replay), and an expiry says nothing. Another reader's
  request says nothing. An applied request reaches an open page as a lowered
  or removed entry, as any owner edit. Nothing of a request is kept in the
  browser: the sent ids, their lines, the price and note for players the bar showed
  at the send, the linked homebrew records and whether an add came before or after
  live in the page's memory, the newest 20 sent ids.
- **Purchase requests: the add sheet**: on a `#/s/` page, signed in, the bar's «В
  список» opens a sheet «Добавить в список» in place of the menu (signed out the bar
  keeps the menu, whose create slot is the sign-in prompt, and the sign-in's return
  opens the sheet once the page has read its list); the toast's «В список» opens the
  same sheet. The sheet opens with no list chosen, every time: its lead says what
  is added («Добавится выбранное: 3 позиции · 8 шт.», or «Владелец принял запрос:
  ...» for the toast), then the field «Список» (the account's lists as radios, a
  search box from 8, «Новый список»), then «Выберите список, чтобы увидеть, что
  изменится.», and «Добавить» is off. A tap on a list only chooses it (the check, no
  fill) and reads its entries («Загружаем...», or the failure line with
  «Повторить»); «Добавить» adds, so a usual add is three presses. A chosen list shows the summary «Добавится:
  2 позиции · 5 шт.» and, when it holds a line already, «1 позиция уже в списке и не
  изменится» in the warning color; two independent folds, closed at each opening,
  each panel under its own button: «Что изменится» (the table «Позиция», «Было»,
  «Добавится», «Станет» and, from 601 px, «Цена»; a new key is «нет в списке»; five
  lines, then «и ещё N»; up to 600 px a price sits under the name) and «Что
  копировать» (the checkboxes «Копировать цену» and «Копировать заметку для игроков»,
  both on at each opening, component state only: never storage). A toggle off adds a new row without
  that field. «Новый список» draws a name field and counts every line as new.
  The rows box scrolls inside `min(30dvh, 340px)` and the body scrolls the summary
  into view after a choice, so the summary and its warning stay above the foot.
  A key the list already holds keeps its entry as it is (its count, price and
  notes): the table row says «Уже в списке: 2 шт. по 30 мон., ваша заметка
  останется» (the price in the money mode of the chosen list) and «Добавить» adds the
  rest; when every line is held the summary reads «Все позиции уже есть в «%s»:
  выберите другой список.» and «Добавить» is off. A second accepted request for the same items finds every line
  held: the reader raises the count on the list page. A homebrew key the store cannot
  write yet (the account's items are not read) is not counted; its row names why
  with the bar's refusal. The GM note is never copied. The add toasts «Добавлено в «...»: N»
  (N the new rows; no count for one line) and the focus goes to «В список», or to
  `#main` after the toast's sheet. The bar's add then asks flow b's question; the
  toast's add never does. The sheet closes with no add on «Отмена», «Закрыть», Escape,
  a route change, a sign-out, a stopped link and an emptied selection. While the
  toast's sheet is open the decision toast is parked: it leaves the slot, keeps the
  time it had left and returns with that time, its button focused, when the sheet
  closes with no add; an add or a toast with an action said meanwhile drops it. A
  decision that arrives while a sheet is open gets the plain toast. A press on the
  toast inside the open record dialog closes the dialog first.
  The third source is «Все в список» of a «Вся база» draw ("Rolling", "Whole
  catalog"): the lead reads «Добавится бросок: 6 позиций» / "Adding the roll: 6 items",
  each record is added at count 1 with no price and no note, so «Что копировать» is not
  drawn; flow b never asks, and the sheet does not end with the share's selection. After
  an add or a close the focus goes to the picker row's «Ещё» up to 760 px and to the
  results line's «Все в список» from 761 px.
- **Purchase requests: flow b**: (the code's name; the owner's "flow a": add to a
  list, then notify) after an add made in the add sheet that the
  selection bar's «В список» opens on a `#/s/` page (never a card's own menu), signed in and not the owner, `notifyGm`
  decides: «Спрашивать» replaces the bar's actions with «Сообщить владельцу
  списка, что вы взяли эти предметы?», «Сообщить», «Не сообщать» and
  «Запомнить ответ» (up to 760 px the text, the two buttons and the checkbox each take a
  row), the ticks kept, and the question takes the focus; after an
  answer the focus returns to «В список». «Сообщить» sends every
  ticked entry with its taken count, one the reader's list already held
  included, and the toast becomes «Добавлено в «...». Владелец получил
  запрос.»; «Запомнить ответ» saves the answer as «Всегда» or «Никогда»
  of the account's select. «Всегда» sends with no question; «Никогда» sends
  nothing. An add of a selection already sent asks nothing and sends
  nothing. The line under the actions reads «Отправлено: N позиций · M шт.
  Владелец подтвердит, и предметы уйдут из списка.». Clearing the selection or leaving the page drops an unanswered
  question.
- **Purchase requests: the owner**: an account list's page draws «Новое в
  списке (N)» / "New in this list (N)" at the top of the rows column (after an open
  share panel and the roll panel), folded to its head with «Открыть» / «Свернуть»
  (`aria-expanded`) on every page visit and at every width; the arrival toast's press
  opens it. It draws while a pending request that has not
  expired, a decision of this page load, or a notice of the list's change
  log exists; N counts the pending requests and every notice, read or not
  (the change log below), and with none of them (a decided fold alone) the head is «Новое
  в списке» / "New in this list" with no count. With a pending request the open panel
  starts with «Когда запрос истечёт, он пропадёт, а список не изменится.» / "When a
  request expires, it goes away and the list stays as it is." A request with a line above
  the stock, or for an item the list no longer holds, draws «Принять доступное» in place
  of «Принять», or only «Отклонить» when no line has stock. Each request, newest first, names its link, its age and, once
  it is read, the time to expiry («По ссылке для игроков · 10 минут назад ·
  истечёт через 50 минут»), its lines in the columns «Позиция», «Было», «Возьмут»,
  «Станет», «Цена» (the stock now, the count taken, the stock after, the sum of the count
  taken at the price when it was sent, «без цены», or «-» when nothing is taken; a short line adds «Просили 9, в списке 5: возьмут
  5» under the name in the danger color; «нет в списке» for an item the list no longer
  holds) and the total of what is taken, «Итого: 180 мон. · 1 позиция без цены». Up to 600 px each line is
  its own block: the name, then the four values, each under its own caption, a price
  whole. The panel is a plain plate with no gold; only the first request's «Принять» (or
  «Принять доступное») is the primary, the later ones plain (DESIGN.md, "The Seal Rule").
  The list is read only while the panel is open.
  A request draws its first 5 lines, then a bare fold button «и ещё N
  позиций» / "and N more items", which draws the rest and reads «свернуть» /
  "show less", one button both ways, so the focus stays on it. The panel
  draws the first 3 pending requests, then one fold button «и ещё N
  запросов» / "and N more requests" that draws the rest the same way; the
  heading still counts every pending request and notice. At the limits (10 requests of
  100 lines) and at three times them the panel draws 15 lines and 4 fold
  buttons, so «Принять» of the first request stays within one screen of the
  panel head. While the first read, or the lines of the opened list, run, the
  panel's place holds «Загружаем...» (small); when that read failed, «Не
  получилось загрузить запросы.» / "Could not load the requests." and a
  small «Повторить»; a later failure keeps what is drawn. After «Принять»,
  «Принять доступное» or «Отклонить» the focus moves by rule 20.
  «Принять» sends the write buffer first (a write that waits for the network
  stops it with «Не получилось ответить на запрос. Проверьте соединение и попробуйте ещё
  раз.»),
  takes the counts in one transaction, deletes an entry taken to zero, reads
  the lists again (once the write buffer drains, when an edit waits) and
  toasts «Запрос принят». A request above the stock
  changes nothing and draws «Провал с Надеждой: не хватает: ... - просят 9, есть 5.
  Ничего не списано.» with «Принять доступное», which takes what is there («Запрос
  принят: списано N шт.»), or only «Отклонить» when nothing is there.
  «Отклонить» changes no entry («Запрос отклонён»). A folded «Решённые в этот
  раз (N)» lists this page load's decisions, each with the items it asked
  for and the asked count («Зелье ×9»). «Скрыть» / "Hide" at the end of the
  fold's row forgets them for the list until the next page load; the focus
  moves to «Новое в списке (N)», or to the page's main when the panel goes
  because nothing is pending. «Этот запрос уже решён на другом
  устройстве.» and «Этот запрос истёк: прошёл час после того, как его открыли,
  или 30 дней без ответа.» are refusals; a decision this tab sent with no
  answer that comes back decided, and a request that is gone (its list
  deleted, or removed by the hourly clean-up once it expired, `META.md`
  section 3), are read again with no toast. A new request arrives with no reload through the
  owner's Realtime topic, or on the 45 s poll on the lists pages while the tab is in
  sight and the shown-again signal while it is down. On every page an arrival after the
  page's first requests read (never a request this tab decided) shows the
  action toast «Новый запрос по списку «%s»» / "New request for the
  list "%s"", for two or more on one list «Новых запросов по списку «%s»:
  N», on two or more lists «Новых запросов: N», 7000 ms; an arrival while
  it shows or waits adds to its count and restarts its time. Its button
  reads «Показать» / "Show" on that list's page and «Открыть» / "Open"
  elsewhere: it opens the list and moves the focus to «Новое в списке (N)»
  once drawn, or to the main landmark when the read settles with no panel
  (the request decided elsewhere or expired); with several lists it opens
  `#/lists` and the focus goes to the main landmark. Unsaved edits that
  refuse the move leave the page as it is. A hidden tab holds the toast
  and shows it when the tab is shown again. The press marks nothing read.
  The tab title counts the unread requests that have not expired, on every
  page: «(2) Списки - Генератор лута Daggerheart»; a read request
  leaves the count, while the index card counts pending ones. The prefix is
  a count before the page's name and changes no word of it, so it is not a
  rule 4 departure. Another tab or device keeps its count until its next
  requests read, at most 5 minutes with a live feed (a read mark sends no
  message). A change-log notice has no toast: its hidden status on the list's page says
  «Предмет в списке изменился» once per arrival. A request's age, its time to
  expiry and whether it has expired move with the 45 s clock and when the tab
  is shown again, and an expired one stays drawn until then. A request
  expires 30 days after it was sent while nobody reads it; when the panel
  draws every pending request, none behind «и ещё N запросов», and one of
  them is unread, in a visible tab, the page marks the list's unread
  requests read (`mark_list_read`), and each then expires within the hour:
  a new request reads «только что», then «только что · истечёт через 60
  минут». A background tab and a folded panel mark nothing, so no request
  starts its last hour unseen; the press on «и ещё N запросов» marks the
  list. A failed mark leaves the requests unread, and the page marks again
  on the 45 s clock while the tab is in sight or when the tab is shown again. A list is marked read
  only after a heads read of the page has answered. An apply or a decline is
  a read too. On the
  index an account card with pending requests says «2 запроса ждут ответа»
  in gold under its meta line, in its link's name too, and its unread
  notices after them, «2 запроса ждут ответа · 1 изменение», or alone «2
  изменения». An apply cannot be undone. A decision also goes to the
  request's own link while it is active, as the request's random id, its
  status and whether the apply took less than asked, so the sending page can
  say it ("Purchase requests: the send").
- **The change log**: when the author of another account's item a list links
  changes it (its text, its source or a card it names) or deletes it, the
  list's owner finds a notice in the same panel, after the requests, newest
  first: «Автор изменил «%s».» with «Открыть» to its `#/h/` page, or «Автор
  удалил «%s» - строка убрана из списка.» (the row left with its quantity,
  price and notes). One notice per list and item: a later change replaces
  it. The panel draws the first 3, then «и ещё N изменений» / "and N more
  changes", the requests' fold. Each notice has «Скрыть» («Скрыть изменение
  «%s»»); from two notices «Скрыть изменения» after them hides the notices
  the panel holds (one notice, one hide button: owner, 2026-10-08), so one that arrived after the last read stays; the focus moves as
  the requests' «Скрыть» moves it. A notice that was unread when this page
  load first held it is marked «новое» until the page is left. The panel
  reads its list's notices whole; the list is marked read (the requests' rule
  above) only when the panel draws every pending request and every notice,
  one of them unread, in a visible tab. A notice expires 1 hour after it is
  read, or 30 days after it was made while unread, and the hourly clean-up
  deletes it (`META.md` section 3). A new notice arrives through the owner's
  Realtime topic (`notice`), the 45 s poll while the tab is in sight and the shown-again signal, and the
  hidden status says «Предмет в списке изменился». A failed hide says «Не
  получилось скрыть изменения. Проверьте соединение и попробуйте ещё раз.»
  and the notice returns on the next read.
- **Exports**: an account's lists leave it only as the reader's own file.
  «Скачать JSON (N)» on the index's strip and «Скачать JSON» on an account
  list's page download a lists file of the ticked lists in the index's order or
  of the one list, both notes of every list and entry included: `<name>.json`
  for one list, else `daggerheart-loot-lists-<YYYY-MM-DD>.json` (the local day).
  The file is `import-v1`, `import-v2` when it holds a homebrew entry, or
  `import-v3` when it holds an entry marked «Только для мастера»: the mark
  travels as `"gm_only": true`. A homebrew entry is written with the live
  item as its snapshot, the own one or another account's as the last read
  answered it (`CONTRACTS.md` section 4). «Скачать мои данные (ZIP)» on
  `#/account` downloads `daggerheart-loot-data-<YYYY-MM-DD>.zip`, a store-only
  zip whose root holds `lists.json`, the same lists file of every account list,
  and, when the account holds a source, a card or an own item, `homebrew.json`,
  the account's whole homebrew file ("Homebrew"), always `homebrew-v2`. Beside
  the button, the link «Читать эти данные через ИИ-ассистента или API» ("Read
  this data through an AI assistant or the API") opens the page «ИИ-ассистенты»
  of the language on screen. A download that writes own
  items waits for them: while they load, or after their read failed, it toasts
  «Ваши предметы ещё загружаются - это может занять минуту. Повторите чуть позже.» and downloads
  nothing. A download first reads the entries of the lists this tab has not
  read; the index's «Скачать JSON (N)» is disabled while it runs, and a failed
  read toasts «Не получилось. Проверьте соединение и попробуйте ещё раз.» and
  downloads nothing. An export has no toast of its own, and a failed download toasts «Не
  получилось. Проверьте соединение и попробуйте ещё раз.». A file past the
  import's bounds - more than 1000 lists, or more than 5000 entries in one list
  - still downloads whole, and one toast says «Этот файл нельзя импортировать
  целиком.» with «В нём больше 1000 списков: экспортируйте их частями.» and «В
  списках «Склад» позиций больше 5000: разделите такие списки.» as they apply. A
  lists file of more than 5 MB in UTF-8, alone or as the zip's `lists.json`,
  adds «Он больше 5 МБ: экспортируйте списки частями.» after the first sentence;
  the zip's `homebrew.json` of more than 5 MB says «Файл homebrew.json больше 5
  МБ: скачайте источники по одному на странице «Хоумбрю».». The import
  refuses either file past 5 MB, so the toast says it at download time, before
  an account delete. A homebrew entry whose item neither the account nor the
  last read of linked items holds (deleted on another device before the lists
  were read again) is left out, and the toast counts it, «%n свой предмет не попал в файл: его больше нет
  в аккаунте.» alone, or after the bounds text. A list with more than a hundred
  entries imports only into an account whose entry limit holds it: the account's
  limit refuses it, not the file.
- **Import**: «Импорт из файла» ("Lists") adds the file's lists to the
  account as new lists, every list and entry with a new id, all or nothing in
  one call: a refused call leaves the account as it was. The write buffer is
  sent first, and the index is read again without «Загружаем...»; no card is
  drawn before the call answers. A list name the account holds imports as a
  second list, and the same file imported twice makes two copies. A lost
  answer whose lists the next read finds counts as done. The import counts
  against the account's limits, with no exemption. The entries the preview
  skips are not sent; the rest of the file imports.
- **Limits**: the 51st list and the 101st entry of a list (the defaults;
  `limits:set` changes them per user) are refused with the error toast
  «Достигнут предел списков в аккаунте: 50. Нужно больше - напишите на
  daggerheart.loot@gmail.com.» / «Достигнут предел позиций в списке: 100. ...»,
  the number the database applied. An override lifts its limit on every
  path that counts it: an edit, a saved copy of a shared list, an import and
  a purchase request. Ceilings of one call stay whatever the override: an
  import takes at most 1000 lists and 5000 entries of one list, a write at
  most 5000 entries of one list, and a purchase request's lines at most 32
  KiB of JSON (about 900 lines of catalog ids, about 700 of homebrew keys
  of 19 characters, about 360 of 64 characters). One import is also bounded
  by the hosted statement timeout of 8 s, which counts only the database's
  work: on the test project 50 lists of 100 entries take about 320-450 ms
  of it, 100 lists of 100 entries about 810 ms, and 1000 lists of 5
  entries about 1660 ms plus 380 ms at commit (2026-09-30); a host minute
  that swaps can multiply that several times. A call that still reaches
  the timeout answers «Файл слишком большой для одного импорта: разделите
  его на несколько.», and the export does not warn before it. A purchase request holds at most 100
  lines, a list at most 10 pending requests (both defaults `limits:set`
  changes per owner), a link sends at most 5 a minute; a request expires an
  hour after it is read or 30 days after it is sent, and the hourly clean-up
  deletes it in the hour after that. An unread request counts against the 10
  pending. Homebrew counts 100 own items, 100 cards and 20 sources per account
  (`homebrew_items_per_owner`, `homebrew_cards_per_owner`,
  `homebrew_books_per_owner`; "Homebrew"). Every surface is designed for up to 3x every default in this bullet and
  nothing past that (`docs/decisions/`, 2026-10-01, "Scale is designed for
  three times the default limits; nothing past that").

## Records

- Card in a modal from a table row, or a full page at `#/i/<id>`. The record page's dossier is
  as wide as the dialog's card, at most 980 px, centered from 761 px.
- The picture goes one step deeper than where it is drawn. On a roll result and on a
  list's roll hit it is the button «Открыть карточку» / "Open card", which opens the
  record dialog over the page; in the dialog it is the link «Открыть страницу» / "Open
  page" to the record's page; on the record page and in the editor's preview it is a
  picture only, no control.
- **The item page and the dialog.** `#/i/<id>`, `#/h/<uuid>` and the record dialog
  draw one dossier: no plate, the picture beside the text from 560 px and above
  it, cropped to 4:3 and at most 40% of the window's height, below that; the art file is
  not touched. The name is drawn
  once, the page's `h1` under the badge row, with the path line under it; in the
  dialog it is an `h2` with no path line and no «показать в таблице». The path line
  gives the source and the number, so the page's badge row draws neither; the dialog
  draws both as badges. Equipment shows its stats as labeled pairs between two rules: a
  weapon's «Урон» / "Damage" (the largest), «Дистанция», «Характеристика», «Хват» and
  «Класс», an armor's «Пороги» and «Броня»; a part the record lacks draws no pair. The
  tier is said once: in the ladder, in the path line, or, on a card with neither, as one
  more pair. Loot with a numeric tier (Vault of Ages, Mighty Treasures, an
  own item) shows it as one chip, «Ранг 3» / "Tier 3", in the place of the pairs:
  on the page, in the dialog and in the editor's preview. A roll result, a row
  and a tile do not (owner, 2026-12-23). The action
  row is, in this order: «В список» / "Add to list" (the one gold primary), «Поделиться»,
  «Печать», «Изменить» (the author only) and «Ещё». Up to 760 px, and in a window of 480 px of
  height or less at every width, it is a dock of one row at
  the bottom of the window or of the sheet. Up to 760 px it holds «В список», «Поделиться» and
  «Ещё», and up to 999 px «Печать» and «Изменить» are the first items of «Ещё», with the same
  icons and disabled states, on the page and in the dialog; from 1000 px it holds them all,
  except that on the author's own item «Печать» leads «Ещё» at every width.
  «Изменить» draws a pencil. In the detail pane the row sticks to the pane's bottom, except
  while a sign-in prompt is open in it; and at 340 px and below the dock's labels stay and its icons go. A
  sign-in prompt takes its own row in the dock, and its «Отмена» returns the focus to the
  control that opened it. «Ещё» is a menu of «Скопировать текст»,
  «Скопировать название», «Скопировать изображение» (with a picture only),
  «Скопировать ссылку» (with a link only) and «Сохранить себе» with its second
  line; a pressed item and Escape return the focus to «Ещё», and in the dialog
  Escape closes only the menu. The menu opens by the overlay rule ("Chrome"),
  on a page and in the dialog alike: it never scrolls the page or the dialog's card.
  «Поделиться» (the page, the dialog dock and a roll result's row; the same
  component) hands the system share sheet `{ title, text, url }`, and the record
  link is the last line of `text`, once. With a picture the phone shares the file
  and `text` only (`url` empty, so a target that reads both does not print the link
  twice). A desktop (a fine pointer and no coarse pointer, or a Windows platform;
  decided in `SharePort`) shares without the file: Windows share targets show a file
  and drop the text, so the picture stays in «Ещё» as «Скопировать изображение».
  A record with no address of its own sends the site address. Without a share sheet
  the link, or for an item with none the text, goes to the clipboard. The list,
  the share-link panel and the selection bar copy to the clipboard and do not use
  the share sheet.
- A roll result has the add control, «Поделиться» and «Ещё» in the foot of its plate, and no
  «Печать»; the copies are in «Ещё», without «Сохранить себе». The add menu opens
  by the overlay rule ("Chrome"): down where the window has room below, else up,
  and the page never scrolls to it.
- An own homebrew item opens at `#/i/<key>` for its author only; any other
  reader, signed out included, gets the not-found page, and «Загружаем...»
  draws until the session and the author's items are known. Its path reads
  «Хоумбрю · <source> · <section>», its tag in the dialog and on a row
  «<source> (HB)» (the Latin mark in both languages) or «Хоумбрю», with «показать в таблице» to its row on
  `#/tables/homebrew`, and the action row adds «Изменить» (to
  `#/homebrew/<key>`) after «Печать». Its link is its preview link:
  «Скопировать ссылку» copies it and «Поделиться» carries it, in the language
  on screen (`https://daggerheart-loot.pages.dev/h/<uuid>?v=<v>`, `/en/h/` in
  English; `CONTRACTS.md` section 5), and a build with no preview host hands
  out the item address `<site>[en/]#/h/<uuid>`. The editor's preview and bar
  copy and share the same link. While
  the author's items fail to load, the page keeps the heading «Не получилось
  загрузить ваши предметы» over the alert «Не получилось загрузить ваши
  предметы.» and a primary «Повторить», not the not-found page.
- **The item page `#/h/<uuid>`** draws one homebrew item for everyone, signed
  out too, in the record page's shape, with the author's relation lines: the
  item's own record and the author's related items (made from, upgrades to,
  the set, the upgrade line) as `get_homebrew_item` answers them, which win a
  key the reader also holds, so the reader and the author see the same
  «Получается из», «Улучшается до», «Комплект» and set bonus. A relation, a
  tier rung and a list row link to this address; «Скопировать ссылку» and
  «Поделиться» of an own or a linked item hand out its preview link (above). A rung or
  a relation of the author's item opens its own page; a catalog record opens
  over the page. A reader's line under the heading starts with «Предмет
  другого игрока» / "Another player's item", then the path; the action row
  offers «В список», «Поделиться», «Печать» and «Ещё» with «Сохранить себе», and no
  «Изменить» and no «показать в таблице»; a reader's «Печать» makes a set and
  opens `#/p/<id>`, and signed out it shows the sign-in prompt ("Print"). The author sees the own record's controls: «Печать»,
  «Изменить», «показать в таблице», and no «Предмет другого игрока». The page
  opens once the session is known, so the author never sees a reader's
  controls; a sign-in or a sign-out reads it again. While it reads it says
  «Загружаем...»; a failed read titles the page «Предмет не загрузился» with
  «Проверьте соединение и нажмите «Повторить».» and a primary «Повторить» (the
  `#/s/` failure's shape); a malformed id (read with no request), an unknown
  id, an item deleted meanwhile, and a build with no sign-in configured draw
  the record page's not-found page, the address kept. The page re-reads
  every 45 s while the tab is in sight, signed out too, and when the tab is shown again; it has no
  Realtime topic, so an author's edit shows within 45 s. A re-read that fails
  keeps what is shown, an unchanged one redraws nothing, and an older answer
  that arrives after a newer one is dropped. «Обновлено N назад» / "Updated N
  ago" under the heading, for a reader and for the author, names the latest
  edit of the item, its source and its named cards, and moves with the 45 s
  clock; an answer with no edit time draws no line. A visually hidden status
  says «Предмет обновлён» / "The item was updated" once per re-read that
  meets a new revision of the drawn item, and «Предмета по этому адресу нет» once when a
  drawn item goes; a first read that finds nothing says nothing.
- **«Сохранить себе» / "Save to Homebrew"**, an item of «Ещё», on another account's item - on
  `#/h/` and in the record modal of a list row that links it - and on a
  catalog record - on `#/i/<id>` and in its record modal - makes an ordinary
  own item with no source and no section from what the reader sees,
  one more at each press, each under a new key
  (`docs/decisions/2026-10-21-each-save-to-my-items-press-makes-a-new-copy.md`).
  A copy of another account's item drops the `hb_` keys of the author's other
  items in its relations and keeps catalog ids; its rule cards are copied
  under their derived keys, or named when the reader holds a card of the
  card's key or of its derived key, so a second press names the cards the
  first copied; it leaves out its set. A copy of a catalog record keeps its
  names, texts, loot tier, stat block (a record with one copies as
  equipment, with no record tier), `craft`, the records made into it as
  `craft_from`, upgrade line and rule cards, all as catalog keys and ids,
  and leaves out its table and card-set placement (`roll`, `recall`,
  `frame`, `starting`, `community`, `realm`) and its set, so a copy never
  joins its original's set line (owner, 2026-10-22,
  `docs/decisions/2026-10-22-a-save-to-my-items-copy-leaves-out-its.md`); a
  copy made before keeps its set. The copy keeps the source's name in each language; when an own
  item holds that name, it takes the smallest free number from 2, «Меч (2)»,
  «Меч (3)», "Sword (2)", each language on its own; a long base is cut so
  the name fits 120 characters, and a «(N)» in the source's name is not
  read. The copy no longer changes with the original. The item's
  second line, named by its `aria-describedby`, says, while one of the
  reader's account lists links another account's item, «Копия попадёт в
  «Хоумбрю», а строки ваших списков с этим предметом будут вести на неё.»;
  otherwise the item has no second line. Signed out the press opens the sign-in prompt. The press relinks in place every such row
  to the copy, each keeping its position, quantity, price, both notes and
  the «Только для мастера» mark, and toasts «Предмет «%s» сохранён в «Хоумбрю», строки ваших списков ведут на
  копию», else «Предмет «%s» сохранён в «Хоумбрю»», with the copy's name, each with «Изменить» to
  the copy's `#/homebrew/<key>` in a new tab; each relinked row's key
  becomes the copy's. A catalog record's list rows stay on the record, and
  its record modal stays open. The press closes the menu; the item is
  disabled only while a copy is written.
  The item draws signed out, and signed in once the reader's items are
  read. A pending purchase request line of a relinked row's old key draws the
  raw key and reads short. Signed out the press opens a boxed sign-in prompt
  under the row, «Войдите, и копия предмета сохранится в «Хоумбрю».»;
  the sign-in returns to the page (from a modal, to the item's or the
  record's own address) and one copy is made once the reader's items are
  read; a failed read of them says «Не получилось загрузить ваши предметы.»
  and writes nothing. While the reader's items or lists load it toasts
  «Ваши предметы ещё загружаются - это может занять минуту. Повторите чуть позже.» and writes
  nothing. A limit says its text; no answer says «Не получилось сохранить
  предмет себе. Проверьте соединение и попробуйте ещё раз.»; any other
  refusal «Сервер не принял копию: данные в аккаунте изменились. Нажмите
  «Сохранить себе» ещё раз.». The account's read after the write decides: a
  lost answer whose copy landed is a save. A lost answer whose copy is not
  found keeps the key in this tab's memory for that reader and source, and
  the next press of the source sends it again: the server skips a key it
  holds, so a retry never writes a second copy, and it never replaces a
  picture the landed copy holds. A file copied for a retry that then finds a picture
  is named by no row; the hourly clean-up deletes it, as any unnamed own file. A limit or a refusal drops
  the kept key; after a reload, the next press takes a new key. The copy
  takes the source's picture by the copy's row id, never in its content: a
  catalog picture is named as it is, and an own file of the author is copied
  to a file of the reader's under a new name, so the author's delete never
  removes it. The picture is written before the rows are relinked, so a tab
  closed in the middle leaves the rows on the author's item, and the next
  press makes another copy and relinks them to it. A failed picture write
  opens the toast with «Успех со Страхом: картинка не скопировалась.», the saved
  sentence after it, and the copy and the relink still land.
- A tag and a table path are two different things, and a record draws each in
  its own place. The line under a record page's heading is the record's
  complete table path - the group, its sub-table, and, for the two tables
  sectioned by a value the record itself carries (`other_frames` by `frame`,
  `community` by `community`), the record's own section leaf: a community
  record reads `Предметы сообществ · Великородное` / `Community items · Highborne`, and a
  Vault of Ages artifact or cursed object carries that word in the same line, on the page, in
  the stub and in the read API's `path`
  (`Vault of Ages · Артефакт` / `Vault of Ages · Artifact`, `· Проклятый
  предмет` / `· Cursed object`). The print card's source line and a generated
  share stub's subtitle are paths too, and are held to the same rule: a Many Worlds Tavern card prints
  `Many Worlds Tavern · Спорополис` / `Many Worlds Tavern · Sporopolis`. An
  equipment record's stub subtitle follows the path with its stat line,
  which drops the equipment type on the `eq_*` tables (the path names it)
  and the tier wherever the path already names it (a record with no roll
  number). The
  section leaf is not generalised past this set - a table earns one only when
  it is sectioned by a value the record itself carries, or, for Vault of
  Ages, by the book's own tiers; extending the rule to every table was
  rejected.
- The `.badge src` chip on a table row, a Search result, a list
  row, or a modal card is a tag, not a path: one leaf naming the book, the
  community, or the setting - never a breadcrumb. It carries no path segment
  because every place it is drawn already shows the surrounding context (a
  table, a section, a list of results).
- Every weapon's stat line - record card, table row, copied text, share
  stub - names its class, secondary weapons too; the card shows it as the pair «Класс» /
  "Class"; the print card's class tag
  says the same (`docs/DECISIONS.md`, 2026-09-24).
- A record with a second stat set (`eq.alt`) draws one line under its stat block, on every
  card: «Второй набор: <trait> · <range> · <damage and type>» / "Second set: ...". A blank piece
  is left out, and three blank pieces draw no line. The copied text and the share carry the
  line under the stat line. Table rows, search, filters, the print card and link previews do
  not (owner, 2026-12-31).
- `#/i/<id>` for an id the data does not know draws the not-found page of the
  item routes: the title «Предмета по этому адресу нет» / "No item at this
  address", a sentence that names the address in `<code>` (cut at 80 characters
  with `...`), the primary «Найти предмет» to `#/search` and «Открыть таблицы»
  to `#/tables`. It keeps the plain tab title, the same as any
  other route with nothing of its own to name. A record that is found, a
  section, a ready `#/s/` link, a print set (`/p/`), a connection request (`/connect/`)
  and an account list each title the tab with their own name ahead of
  the app's - `<name> - <docTitle>` (the live app wrote the name and then
  overwrote it with the plain title on the very same render, on both
  `#/i/<id>` and every other route that could have named itself). When
  `data.js` itself did not load, every page draws the "data did not load"
  line in place of its content (`NoData.svelte`) - the rewrite's own state;
  the live app threw on a missing `window.LOOT` and drew nothing.
- **Formatted text**: every long text field (a catalog record's, set's and
  rule card's text; a homebrew item's description, a set bonus and a rule
  card's text; a list's and an entry's two notes) is one line-based Markdown subset, read by one parser
  (`app/src/lib/markup.ts`). Each source line is one block, never joined: a
  paragraph; a bulleted item (`- `); a numbered item (1 to 3 digits, `. `),
  consecutive items one list that starts at the first number; a table, a `|`
  line above a separator line (`|---|---|`), then its `|` rows, a short row
  padded and a long one cut to the head. Inline: `**bold**`, `*italic*`,
  `***both***`; an unmatched `*` stays text; `_` is never a marker; `\` before
  an ASCII punctuation character writes it literally. No links, headings,
  images, code, quotes, raw HTML, nested lists or underline. The card draws
  real elements (a list, a numbered list, a table no wider than the card),
  the row one clamped run (`• `, `N. `, cells joined by ` | `), print real
  lists and a table inside the text block, the clipboard flat HTML; the stub,
  `catalog.csv`, the link cards and search read the plain text. The catalog
  text follows the catalog style below; no label is found by a colon any
  more. The catalog's die and rank results (`w6`, `dv14`, `di8`) stay
  bulleted lists, not tables (owner, 2026-10-14). Text written before 2026-10-15 is read the same way: a pair of `*`
  draws italics or bold, a `\` before ASCII punctuation is hidden, a line
  that starts "1. " is a numbered list, and a `|` line above a separator line
  is a table (`CONTRACTS.md` section 4, "Formatted text"). Homebrew authors
  type it in the box of rule 18 ("Consistency rules").
- **Catalog style**: every catalog record, set bonus and rule card text
  follows the SRD 2.0 card style; `tools/desc-style.mjs` writes it from the
  plain text and `tests/dataint.js` holds it ("catalog style"); for homebrew
  text it is advice, never enforced.

  | # | What | EN | RU |
  |---|---|---|---|
  | S1 | A feature or property name at a line head, Recall Cost included; a rule card's adversary feature (`<Name> - Passive:`) and a beastform or transformation feature. Stat lines stay plain | `***Reliable:*** +1 ...`, `***Recall Cost:*** 2` | `***Надёжное:*** ...`, `***Стоимость Призыва:*** 2` |
  | S2 | A cost the user pays by choice for an effect: an option ("can"), a price ("to", "for", "by"), an order with its effect - bold from the verb to the resource, the number inside | `you can **spend a Hope** to`, `**Mark a Stress** and clear a HP` | `вы можете **потратить Надежду**, чтобы`, `**Отметьте Стресс** и` |
  | S3 | A consequence, a penalty, another payer's cost, or a reference to a cost | `the target must mark a Stress`, `When you would spend a Hope` | `цель должна отметить Стресс`, `Когда вы должны отметить Стресс` |
  | S4 | A condition, core or defined by a feature, capitalized: the word only | `temporarily *Vulnerable*`, `*Restrain* the target` | `временно *Уязвимой*`, `*Обездвижить* цель` |
  | S5 | Dice and named rolls | `roll a d6`, `make a Spellcast Roll (15)` | `бросьте d6`, `Бросок Заклинания (15)` |
  | S6 | Ranges, damage types, numbers, difficulties | `within Very Close range`, `d8+2 phy` | `в пределах Близкой дистанции` |

  The feature-defined conditions are an allowlist in the tool
  (`FEATURE_CONDITIONS`, with each term's Russian forms); a lowercase form
  stays plain. A choice no rule makes is an override with its reason, and a
  record whose EN and RU really differ is a shape exception with its reason.
  Sources: SRD 2.0 PDF (`DH_SRD_2_2026_08_25.pdf`) p. 36, 16 and 97 (S1),
  218 and 97 (S2), 21 and 77 (S3), 52, 10, 29 and 83 (S4), 97 (S6); the SRD
  bolds dice and named rolls (p. 23, 9), bolds an adversary's stat heads
  (p. 97, "ATK:", "Experience:") and keeps loot costs plain (pp. 75-83); the
  catalog does otherwise (`docs/decisions/`, "Catalog text follows the SRD
  card style for names, costs and conditions").
- Copy name, copy link, share, copy image, copy text. Copied text goes to the
  clipboard as both `text/html` (name in `<b>`) and `text/plain`; Markdown
  asterisks are deliberately not used. Copy link and share carry a catalog
  record's link in the language on screen, extensionless and versioned -
  `<site>i/<id>?v=<v>` in Russian, `<site>i/en/<id>?v=<v>` in English, `<v>`
  the card version from the build's map, no `?v` when the map lacks the
  record (owner, 2026-10-28; `CONTRACTS.md` section 5) - and a homebrew
  item's preview link. That
  link's card - the name, the subtitle, the description, the picture and the
  stub's craft and set lines folded with «и ещё N», catalog names from
  `names.json` - draws at any set size; `v` is a version of the record, made
  at the press, so a changed item is a new URL to a messenger's cache. A
  re-shared link keeps the old set or craft line in a messenger's cache when
  only a related item changed.
- Copying the image has three outcomes, each with its own toast. A canvas
  that cannot be read back at all (the retired `file://` build's own picture
  always tainted it) falls back to copying the record's text instead, worded to say
  so. A picture the canvas can produce but the
  clipboard refuses falls back to downloading it as a PNG file, saved or
  failed each with their own wording - distinct from the clipboard's own
  generic "could not copy".
- Sharing a record attaches its picture where there is one and the share
  sheet can take a file, and always carries the full share text (stats and
  description included), not just the name.
- Copying every option of a roll toasts its own wording, not the generic
  text-copied message.
- Consumables get a "(consumable)" suffix outside the app, where the badge is
  not visible.
- A roll card face's art zooms slightly on hover, guarded by `@media
  (hover:hover)` so no touch device triggers it on tap; a full-page record's
  art never zooms.
- Upgrade chains render both directions; the reverse is computed at load.
  That is `craft` - one thing made from another - and it is not the tier
  ladder below. `craft` is a list: a record that upgrades into several draws
  them comma-joined in one "Upgrades to" line, in the list's order, and a
  record made from several draws them in one "Made from" line; the copied
  text carries one "Upgrades to" block per target. A chain may run through a
  record, which then draws both lines:
  Frostwyrd (Awakened) is made from Dormant and upgrades to Exalted. The card
  and the table row draw "Made from" first, then "Upgrades to", so the lines
  follow the chain; "Made from" has a left arrow and "Upgrades to" a right
  arrow. The share stub keeps the same order. The copied text of a chain
  record carries only what the next rung adds: the lines of the target's
  description that its own description does not already carry.
- The catalog also links Grindletooth Venom to Improved Grindletooth Venom;
  Unstable Arcane Shard through Improved to Major; Health and Stamina Potions
  from Minor through the standard version to Major; each of the six trait
  potions to its Major version; and Alconite Crystal to Superior Alconite
  Crystal. These use the same `craft` relationships and draw in both languages.
- Equipment that belongs to an upgrade **line** carries a tier ladder: one rung
  per tier of that line, in tier order, the rung you are on marked and inert
  and the others opening that tier's record over whatever is on screen. A line
  of one is not a ladder and is not drawn. Each rung is named for the piece it
  leads to, because its own content is a bare digit.
- A campaign-frame record with equipment metadata (a tier, thresholds, armor
  score) prints its tier word and its tier ladder exactly as an equivalent
  `eq` record does - `f33` "Quilted Clothing"
  and `q313` "Gambeson Armor" now agree, where the live app printed one and
  hid the other with no stated reason. Its source label still names the frame
  itself, the same tag any other book's own equipment gets (`isFrameRecord`
  now only answers "which table" and "what does the source line say", never
  "what does this hide").
- Referenced cards - a Core card, an adversary stat block, or one feature
  printed on another page (an ancestry feature, an adversary feature) - render
  as a collapsed block and travel with the item into copies and shares. Each
  block links out to the `daggerheart.su` page that prints it, the subdomain
  matching the language on screen (`ru.` in Russian, `en.` in English), and
  its text keeps the source's own line breaks.
- A record that belongs to a set (`Record_.set`; two sets so far - Ember
  and Spark, The Dragon's Vault; Saint's Ensemble, three members, Vault of
  Ages Volume 4) draws a set line naming every member in
  catalog order, the record itself inert and the rest linked. A set's
  shared bonus (`LOOT.sets[key]`) is drawn under the set line on every
  member and travels into copied text (the set block's body), the print card
  (the last text line, `<name> (<Set>: <members>): <text>`), the share stub
  and `catalog.csv`. The set name leads the bonus in bold italic, as a feature
  name (catalog style S1), on the card, the print card (the name only) and the
  copied HTML; the plain-text copy, the share stub and `catalog.csv` keep it
  plain; a set with no bonus copies its line alone, with no blank
  line after it. The set is derived by grouping at load, never stored as a
  sibling list, and a set of one is not a set. No set filter and no set page
  exist yet (`docs/DECISIONS.md`, 2026-09-23, "The second set").
- **Own relations on a card**
  (`docs/decisions/2026-09-30-hb-marks-homebrew-a-relation-shows-only-to-its-author.md`):
  signed in, a card's «Получается из», «Улучшается до», set line and tier
  ladder also draw the author's own items that name the record, and an own
  item's card draws its own relations; nobody else sees them, another
  account's item in a list adds nothing to a catalog card, and the «Свои предметы» switch does not
  hide them. The account's own set and rule cards also draw on the book items
  they hold (`items`): the set line, the bonus linked to the Sets tab, the
  rule card after the book's with «Открыть в «Хоумбрю»». Under an own
  set every member past the third folds, catalog records included, the
  catalog ones in catalog order, then the own ones by name; the record page,
  print and the copied text alike. A homebrew name reads «<name> (HB)» and a homebrew rung «<tier>
  HB», titled and named «<name> (HB)», with the ordinary border; on the card, the three
  relation lines draw the name with the badge «Хоумбрю» / "Homebrew" instead of the suffix. Each line
  and the ladder draw every catalog record, the record itself and three
  homebrew records - catalog records in their order, then homebrew ones by
  name, the ladder in tier order - then «и ещё N» (`aria-expanded`), which
  opens the rest and reads «свернуть»; a card opens closed. Only the full record
  card - the record page, `/h/`, the dialog and the editor's preview - draws the
  relation lines, the set line with its bonus and the tier ladder; a roll result, a
  list's roll result, a row and a tile draw none (owner, 2026-11-04,
  `docs/decisions/2026-11-04-relations-and-the-core-tag-draw-on-the-full-card-only.md`).
  The dialog draws the source badge, «Core» included; a roll result draws no «Core»
  badge. A badge stays on its name's line. Copied text
  writes one «Улучшается до» block per catalog target and per homebrew
  target up to three, each homebrew name with «(HB)», then one bodiless
  «Улучшается до: и ещё N» / "Upgrades to: and N more" line for the rest, so
  a copy has a bound; the print card's set label folds as the card does and
  keeps the printed record. Another account's linked item draws its own rung
  on its line's ladder and the bonus of its author's set card it names, also
  when no other member of the set is the reader's.
- A row - in a table, a search, a shared list or a list page - and the lists
  index strip draw the 160 px thumbnail `img/thumb/<asset>`; tiles, cards,
  the record page, print and copy-image draw the 640 px file. An own
  homebrew item's picture («Картинка» in the editor) draws on every one of
  these surfaces, the Items tab, `#/h/<uuid>` for every reader and every
  list that links the item, `#/s/` too: its 160 px file `t/<name>` on a
  row and its 640 px file `p/<name>` elsewhere, both public files of the
  Supabase bucket (`META.md` section 3); a picture chosen from the catalog
  draws as the catalog's. A list row of another account's item draws the
  author's current picture.
- A record with no artwork shows the glyph of its kind on the dark art well
  on every screen surface (card, row, tile, list cover, editor thumbnail:
  armor a shield, a weapon swords, a consumable a flask, any other item a
  gem), and hides the image button; so does a record whose picture or
  thumbnail fails to load, and the app remembers that for the session, so a
  failed thumbnail also shows the glyph on the record's card. While a
  picture loads, the glyph shows under it. The color print card draws it
  too, on a light well ("Print").
  Without a connection, a thumbnail the service worker never cached is
  answered with the cached 640 px picture when there is one, so
  the row draws that picture and nothing is remembered as failed
  (`META.md` section 9).
- The record modal is a native `<dialog>` opened with `showModal()`, so it is
  modal, the page behind it is inert, and focus moves to its labeled «Закрыть» on
  open, also when the card scrolls, and returns to the opener on close. From 761 px it
  is a centered card up to 980 px wide, «Закрыть» staying in view while the card
  scrolls. Up to 760 px, and in a window of 480 px of height or less, it is a bottom sheet with
  a sticky head and the record page's dock.
- **The detail pane** (DESIGN.md, "The Detail Pane Rule"): on `/tables/*` and `/search`, from
  1440 px in a window over 480 px of height, a press on a row or a tile shows the record in a
  region «Карточка» / "Card" beside the rows, in place of the modal. It opens empty with
  «Выберите строку - карточка откроется здесь.» / "Pick a row - its card opens here.", and no
  large picture loads before a press. Its head reads «1 из 529» / "1 of 529" while the rows
  hold the record, then previous, next and «Открыть страницу»; under it the dossier and its
  action row. A mouse press leaves the focus on the row, and a hidden status says the record's
  name; a keyboard press moves the focus to the pane's first control, and Escape there returns
  it to the row and keeps the ticks (an open menu closes first, on its own press). The row of
  the shown record is lit and marked `aria-current`. The address does not change and Back
  leaves the page. A filter or a query keeps the record, with no count while the rows do not
  hold it; on `/search` a query or a kind with no row closes it, because the start and empty
  plates take the pane's place; a navigation empties the pane; a record that leaves the index closes it and the
  focus goes to `#main`. A window that crosses 1440 px, or 480 px of height, keeps the record
  open in the other form.
- **Previous and next** («Предыдущий предмет» / "Previous item", «Следующий предмет» / "Next
  item"), in the pane and in the modal of `/tables/*` and `/search` (the modal says the new
  record's name through a hidden status): they step through the
  drawn rows in the page's order. With one drawn row or none neither surface draws the two
  buttons or the «N из M» count. The first and the last record turn one off, and the focus
  then goes to the other. A tier rung outside the rows keeps the place of the last row that
  was shown. The modal keeps one history entry, so Back closes it in one press; after a walk
  its close puts the focus on the row of the last record, scrolled into view. No other page
  draws them.
- The modal leaves the address bar as it is (owner, 2026-10-28): opening and
  closing it writes nothing, and its copy button hands out the record's link
  while the bar shows the page under it (rule 17 of "Consistency rules").
- A real navigation to a different address closes an open modal; a filter
  pick or a list mutation, which rewrite the address in place rather than
  navigating to it, do not. The modal also closes when its record leaves the
  page's index: a «Сохранить себе» from a list row's modal moves the row's
  key, a removal of the list's row of another account's item from the
  modal's add-to-list menu drops its record (the undo toast stays), and on
  `#/s/<token>` the GM's removal of a row of their own item drops its record
  (a catalog record stays in the index, so its modal stays). A page that has
  no index yet keeps the modal.

## Homebrew

A signed-in GM makes items that are not in the books, on the page «Хоумбрю» /
"Homebrew". Homebrew items live in the account only
(`docs/decisions/2026-09-30-a-homebrew-item-carries-the-whole-catalog-shape.md`).

- **The names**: «Хоумбрю» / "Homebrew" is the job, the page, the tab title, the
  start-section option and the mark of an own record on a badge, a path, a shared list and
  paper. «Без источника» / "No source" is the default source, the items that name no source;
  its key is `hb`, and it has no stored name. Both words are reserved: no source takes either
  one, and an import that would make such a source names it «Без источника 2»
  (`docs/decisions/2026-12-30-the-default-source-is-named-no-source.md`).
- **`#/homebrew` and its tabs**: the list head of the catalog ("Tables and
  search"), on every tab. Up to 760 px, once the items are read, the heading
  «Хоумбрю» and its lead line are read, not drawn; one row, the picker row (the picker face
  of the tables and the roll pages),
  holds the tab picker (named «Хоумбрю: Предметы» / "Homebrew: Items"), on the Items tab
  «Новый предмет» with the plus icon (rule 8), and «Ещё» («Импорт из файла» and the pin).
  The picker opens a sheet with the four tabs, their counts and the limit
  counter; a tab press closes it. From 761 px the head holds the heading, the four
  tabs as links with their counts («Предметы 44»), «Ещё» with the pin and, on the Items
  tab, «Новый предмет» with the plus icon at the right end (from 761 to 999 px the
  links take the row under them; DESIGN.md, "The Head Order Rule"), then the lead line
  (search finds the items with
  the catalog, they appear in the tables and go into lists). Signed out, while
  the items load and on a failed read the head draws the heading «Хоумбрю»
  at every width, with no tabs, no import and no pin: up to 760 px the heading is
  visible there, and from 761 px the lead line stays. Up to 760 px the sign-in plate says what
  the page is for, before its sign-in line. The pin draws only when the
  page is ready, at every width: a launch page that a signed-out visitor cannot use
  would end at a sign-in wall at every launch (owner, 2026-11-04). The pin pins
  `#/homebrew` from any tab, one pin for the page (pressed: «Открывается при
  запуске», the toast «Приложение будет открываться на этом разделе»; a second
  press unpins it). The page has no help panel (owner, Q6.1, 2026-10-29): each
  fact sits where it applies. The tabs «Предметы», «Источники», «Комплекты»,
  «Карты правил» / "Items", "Sources", "Sets", "Rule cards" are links to
  `#/homebrew`, `#/homebrew/sources`, `#/homebrew/sets` and `#/homebrew/rules`,
  the current one marked (`aria-current="page"`), each with its count: the own
  items, the sources, the set cards and the rule cards. From 761 px «Импорт из
  файла» is a toggle with a caret at the right end of each tab's first tool
  row; the panel opens under the head, above the tab's body, at every width. A
  tab press keeps the import panel open with its file, and keeps the ticks of
  the Items tab, so items ticked there move into a source made on the Sources
  tab; a source chip press on `#/tables/homebrew` keeps them too; every other
  navigation clears the ticks. On the Sources, Sets and Rules tabs the create
  button is the first control under the head.
- **The Items tab** (`#/homebrew`, `#/homebrew/f_<filter>` with a filter): the
  primary «Новый предмет» (to `#/homebrew/new`) is in the head. The tool row:
  from the eighth own item, or while a search text or a filter value is set, the search box
  with the placeholder and the name «Найти предмет» / "Find an item"
  (the words of `/search` over names, descriptions and stat lines; tab
  memory, kept until a reload) and, up to 999 px, «Фильтры · N», lit
  while a value is in force; from 761 px the limit counter «3 предмета из 100» /
  "3 items of 100" (every item, not the matches; the limit from the database,
  an override's own number; «3 предмета» when the limit read failed; red at the
  limit), the count «Показано 7 из 12» while a filter or a query narrows the
  list, and «Импорт из файла»; «Выбрать» last, while a row is drawn and the mode
  is off. With no item the row holds the import alone, and up to 760 px there
  is no row. Up to 760 px the count line under the row names the chosen values
  and «Показано N из M» while the list is narrowed, and the limit line draws red
  at the limit; the limit counter is otherwise in the picker's sheet. The filter
  is the catalog's: a column from 1000 px and a sheet below it, with the rows
  «Тип» (Предметы, Расходники, Снаряжение), «Источник» («Без источника», then each
  source by name) and «Раздел» (the sections of the picked sources, every
  source's with none picked; two sections of one name each take their source's
  name in brackets), by the offer rule over the search's matches, and no link
  button. No pill row draws at any width. The box and the filter, once drawn,
  stay until the tab is left (the shared page's latch). The picked values are
  the address (`ROUTES.md`, "Homebrew"): a pick rewrites it in place, and Back,
  Forward and a reload keep the filter; a filter the page did not write (a
  filter address, Back from the editor, a press on «Предметы») opens the sheet
  below 1000 px; a tab press clears the filter, and so do the editor's own
  ways back - the breadcrumb, the delete and the not-found page - which open
  the bare `#/homebrew`, where the browser's Back keeps it. The sheet is page
  memory. A picked value no row offers (a section of a source no longer picked,
  a source a re-read removed, another account's key) leaves force: no narrowing;
  the address keeps it until the next pick, which writes only the values in
  force. Then the items as table rows under one heading per source and section:
  each named source by its creation, its sections in the author's order, then
  its items with no section under the source name, «Без источника» / "No source" last,
  empty headings and headings with no match left out, the items by name. Under
  a filter of one source a heading drops the source name. Group headings stay
  at every width. A row draws the tags the page does not already say, and an
  own item whose two names are equal and written in the other language than the
  interface draws a small language tag («EN» / «RU»). No match draws «Ничего не
  найдено» with the cause line and, while a value is in force, «Сбросить
  фильтры». A row opens the editor. The ticks draw only in the selection mode:
  «Выбрать» opens it and the focus moves to «Все»; «Снять выделение»
  leaves it and returns the focus to «Выбрать». The one selection bar holds
  «В список», «Печать», «Скопировать текст», «Переместить
  (N)» ("The bulk move"), «Скачать JSON (N)» ("Downloads") and «Удалить (N)»; up
  to 760 px «В список» stays in the row and the others are the items of «Ещё».
  «Все» and the actions act on the drawn rows only, and a tick the search or
  the filter hides is dropped, so a delete or a move never touches a row out of
  sight. «Удалить (N)» asks
  «Удалить предметы (N)? Они пропадут и из ваших списков. Если эти предметы
  есть в списках других игроков, строки пропадут и там - с количеством, ценой
  и заметками; владельцы списков увидят, что предметы удалены. Отменить
  удаление нельзя.». The delete sends one request per 50 ticked items, in
  order, each of which deletes all of its items or none: while it runs the
  bar's move and delete are disabled, focus waits on «Все», the status region
  says «Удаляем предметы (40)...» once, and a second press sends nothing; then
  the toast «Удалено предметов: N» and the ticks cleared, or «Не получилось
  удалить. Проверьте соединение и попробуйте ещё раз.» (assertive; after an
  earlier request deleted rows, «Удалено предметов: N. » comes first with that
  count) with every row not yet deleted and its tick kept for a second press,
  which deletes the rest, and focus on «Все», or on «Выбрать», else `#main`,
  when the bar left (rule 20). No items: the plate «Своих предметов пока нет»
  with the sentence «Свой предмет ищется вместе с книгами, виден в «Таблицах» и
  попадает в списки.» and no button (the head holds the primary).
  Signed out: the head and the
  sign-in plate (the kind glyph, «Войдите, чтобы создавать свои предметы.» and
  «Войти»). A failed read: «Не
  получилось загрузить ваши предметы.» and a small «Повторить». A pin may hold
  the page; with no sign-in configured the route draws the not-found page and
  keeps the address, as `#/tables/homebrew`. A stored `#/homebrew` pin opens the
  page at start, signed out with its sign-in prompt (owner, 2026-10-19).
- **The Sources tab** (`#/homebrew/sources`): «Новый источник» with the plus
  icon first, which opens the field «Новый источник» in its place, then the
  count («2 источника из 20» with the source limit known, «0 источников из 20»
  too; «2 источника» with none, nothing at 0; from 761 px with «Импорт из файла»
  at the row's right end), then the named sources by
  creation and the default source «Без источника» last. The create button and the
  count share a row. From the eighth named
  source the search box «Найти источник» / "Find a source" sits under that
  row (either language of the name holds the query as search folds
  it; tab memory until a reload): it draws the named sources
  it matches and «Без источника» when that name or «Хоумбрю» matches, an open name field always;
  no match draws the plate «Ничего не найдено» with the count kept. The default source holds every item
  with no named source; its row shows the count and, from one item, «Скачать JSON». A named
  source shows its name in the language on screen (the other language when
  it has none), «N предметов · M разделов из 30» (the sections only from
  one), «Разделы» and «Ещё» with «Переименовать», «Скачать JSON», a separator and
  «Удалить». While a source holds an item, its name links to its items on
  `#/tables/homebrew` through the `src` filter (`f_src-<key>`; «Без источника»
  `f_src-hb`), its sections included, which picks its source chip; an empty
  source's name, «Без источника» included, is plain text, since its address would
  open another source's chip. «Разделы» opens its sections, each with its count,
  «Переименовать» and «Удалить» (past 20 sections the first 20, then «и ещё
  N» / «свернуть», page memory; an open rename field always drawn; rule 12),
  then «Без раздела» with its count, then «Новый раздел» with the plus icon. A name typed in a source field is lost
  on a tab press with no question. A name field (at most 80
  characters) sends on Enter or its button and cancels on Escape or
  «Отмена». It refuses an
  empty name («Введите название источника.» / «Введите название
  раздела.»), a name another source holds, or a reserved one («Без источника» / "No source",
  «Хоумбрю» / "Homebrew"), compared without case in both languages («Источник «%s» уже есть.»), a
  section name the source holds («Раздел «%s» уже есть в этом
  источнике.»), a 31st section («В источнике уже 30 разделов - это
  предел.»), the source limit, a source changed on another device
  («Источник изменили на другом устройстве. Данные обновлены - повторите.»)
  and a lost network («Не получилось создать. ...» / «Не получилось
  сохранить. ...»). A create toasts «Источник «%s» создан» / «Раздел «%s»
  создан»; a rename is silent. A refusal draws under the field and keeps the typed name. A rename
  writes the language that names the source or section - the one language
  that names it, else the language on screen - and keeps the other one: an
  English-only source renamed in the Russian interface stays English. Deleting a source
  asks «Удалить источник «%s»? Его N предметов останутся без источника.
  Отменить удаление нельзя.», and its items stay with no source; deleting a
  section asks «Удалить раздел «%s»? Его N предметов останутся в источнике
  без раздела. Отменить удаление нельзя.», and its items draw with no
  section. An empty source or section asks the short form («Удалить
  источник «%s»? Отменить удаление нельзя.»). A delete toasts «Источник «%s»
  удалён» / «Раздел «%s» удалён».
- **Cards**: the Sets tab (`#/homebrew/sets`) and the Rules tab
  (`#/homebrew/rules`). Each draws its create button first («Новый комплект»
  / «Новая карта правил», with the plus icon, which opens the card form in
  its place), beside it the count: the tab's own kind, then every card against
  the shared card limit («1 комплект · 2 карты из 100», «1 карта правил · 2 карты
  из 100»; with no limit known «1 комплект · 2 карты»), from 761 px with «Импорт
  из файла» at the row's right end; then from the eighth card of the kind the
  search box «Найти комплект» / «Найти карту правил» ("Find a set" / "Find a
  rule card"; the name or the subtitle in either language holds the query), then
  the cards by name. A card is a
  fold named by the card, closed by default: its head shows «N предметов»
  (the own items that name it and the book items it holds) with its source,
  «Изменить» and «Удалить».
  `#/homebrew/sets/<key>` and `#/homebrew/rules/<key>` open that card's fold
  and scroll to it; an unknown key or a key of the other kind opens nothing
  and keeps the address; a press on a fold does not write the address. An
  empty tab draws the plate «Комплектов пока нет» with «Комплект - предметы с общим
  бонусом: бонус виден на карточке каждого из них.», or «Карт правил пока нет» with
  «Карта правил - правило, на которое ссылается предмет: заклинание, черта,
  противник.», and no button; a query
  with no match «Ничего не найдено». Open, a card shows its text (a set's
  bonus; a rule card's subtitle in italics, its text and its link), then the
  field «Добавить предмет» / "Add an item" (an item picker over the own and
  book items that are not members, ranked as search ranks them, with their
  meta; on the Sets tab not a book item of a book set; «Найти предмет»),
  then its members by name, own and book items in one list, each a link to
  the item's address, a book item with its book's name after it, with
  «Убрать» / "Remove" (past 20 members the first 20, then «и ещё N» /
  «свернуть», page memory; rule 12). An own item's add or «Убрать» writes the item; a book
  item's writes the card's `items` (at most 100: the 101st is refused «В
  карте уже 100 предметов из книг - это предел.»), and while it is in flight
  the card's picker offers nothing and its «Убрать» buttons are disabled. A
  book item in another own set asks the move question below; a yes writes
  that card, then this one, holding this card for both writes; a failed
  second write toasts its own failure text and leaves the item in no own
  set, and a second add puts it in the set. A book item counts toward the three rule cards
  with its book's own; a book id the catalog lacks reads «Предмета больше
  нет» with «Убрать». A card write that another device changed or deleted
  toasts the card's texts below. A book item alone in its own set draws no
  set line and no bonus, as an own item alone. **Only the account that owns
  the card sees it on a book item, on every page it opens, its own share
  links included; other readers of a share link, `#/h/` and another account
  see the book's item** (owner, 2026-10-08,
  `docs/decisions/2026-10-08-an-own-card-holds-book-items-the-owner-sees-them.md`). An add on a set writes
  the item's set; an item in another set first asks «Предмет «%i» уйдёт из
  комплекта «%s». Перенести его?», and a no writes nothing. An add on a rule
  card adds it to the item's rule cards; an item with three is refused «У
  предмета «%s» уже три карты правил.» and nothing is written. «Убрать»
  drops the set or the card from the item. A member write toasts «Сохранено:
  «<item>»»; after «Убрать» the toast carries «Вернуть» (7000 ms), which adds
  the member back from the account as read at that press (an item another
  device moved into another set asks the move question; a card deleted
  meanwhile does nothing); an item changed on another device reads the items again and
  toasts «Предмет изменили на другом устройстве. Данные обновлены -
  повторите.», a deleted one «Этот предмет удалили на другом устройстве.», a
  limit its text, a lost network «Не получилось сохранить. ...»; an item
  whose write is in flight is not offered. «Изменить» opens the card form in
  place of the card's row; one form is open at a time, and an open form
  stays while the query hides its card. A changed card form asks before a
  navigation and on a closed browser tab, as the editor's guard does. A card delete
  toasts «Комплект «%s» удалён» / «Карта правил «%s» удалена». Each card form, inline or on a tab,
  opens with «Язык текста». The set form
  holds «Название комплекта» and «Бонус комплекта»; the rule card form
  «Название карты», «Подзаголовок» (optional), «Текст карты» and «Ссылка»
  (optional; empty, or `https://` in Latin characters with no spaces); on the
  tabs both hold «Источник», whose first option is «Без источника» (rule 21). The bonus and the card text are boxes of rule 18 with «Просмотр»
  (the bonus: bold, italic and a list; the card text: all five). The name stops at 80 characters, the subtitle at 60, the
  text or bonus at 1500 (with the counter «N / 1500» past 1250) and the link
  at 300. An edit saved toasts «Сохранено: «%s»». A form sends on its button
  or Enter in a one-line field and
  cancels on Escape or «Отмена». It refuses an empty name («Введите
  название.»), an empty bonus or text («Введите бонус комплекта.» /
  «Введите текст карты.»), a name another own card of the kind holds,
  compared without case («Комплект «%s» уже есть.» / «Карта правил «%s» уже
  есть.»), another link («Ссылка должна начинаться с https:// и состоять из
  латиницы без пробелов.»), the card limit, a card changed on another
  device («Карту изменили на другом устройстве. Данные обновлены -
  повторите.») and a lost network; a refusal draws under its field or the
  buttons and keeps the typed text; when no problem is in the shown
  language, the press switches to the language of the first one and focuses
  its field. A name is checked in each language it changed (every language
  of a new card). A card another device deleted closes
  its edit form and toasts «Эту карту удалили на другом устройстве.». A
  save writes both languages, one it did not change as the account holds it
  at the press, and the form names how many items show the change. Deleting a
  card asks, N counting own and book items, «Удалить карту правил «%s»? Она указана в N предметах - там она
  пропадёт. Отменить удаление нельзя.» or «Удалить комплект «%s»? Он указан
  в N предметах - там пропадут его название и бонус. Отменить удаление
  нельзя.», the short form («Удалить карту правил «%s»? Отменить удаление
  нельзя.») for a card no
  item names; the items keep its key and draw nothing for it, and an editor
  save keeps that key.
- **The editor** (`#/homebrew/new`, `#/homebrew/<key>`): the form beside a
  live full card of the item from 800 px; 761-799 px the card under the form; up
  to 760 px the card is in the sheet «Предпросмотр». The preview column is sticky under the
  header and ends at or above the window's bottom less 16 px at every page scroll, scrolling
  inside itself (the filter column's cap rule, "Tables and search"). An item with no name yet
  reads «Новый предмет» on it. While the items load the page draws the heading
  «Хоумбрю» and «Загружаем...». The heading row is a breadcrumb: the link
  «Хоумбрю» (the way back at every width, under the guard), then the item's
  name, or «Новый предмет», as the `h1`, wrapped to three lines at most with the whole name
  in `title` (up to 760 px a name that does not fit beside the way back takes its own line); the line under it is
  the item's path, with the tier of chosen equipment, and is not drawn while it would say only
  «Хоумбрю» (no source and no tier). Optional fields carry the
  word «необязательно» / "optional" after the caption; required ones carry no
  mark, and the controls keep `required` and `aria-required`. The fields stand
  in three headed groups: «Предмет» / "Item" («Тип» (item, consumable,
  equipment), for equipment «Тип снаряжения», «Язык текста», «Название» (at most
  120 characters), «Описание» (at most 3000, a counter past 2500; a box of rule
  18 with all five buttons and no «Просмотр»: the card is the preview, live on
  every input; in the print view, a warning after its counter, below; typing it
  rebuilds no relation of the card, which no relation line draws), «Картинка»
  (below), and for loot and consumables «Ранг» («Без ранга», 1-4)); for
  equipment «Характеристики» / "Stats" («Ранг» («Без ранга», 1-4, nothing pressed on a new
  item: a save asks for a choice), for weapons
  «Класс», «Характеристика», «Дистанция», «Урон», «Тип урона» («Физический»,
  «Магический», «Оба» / "Physical", "Magic", "Both"), «Хват» and the disclosure
  «Второй набор характеристик», for armor «Показатель брони» and «Пороги
  урона»); «Где лежит» / "Where it goes" («Источник» («Без источника» first, and «+ Новый
  источник...», which makes the source at once and selects it), for a named source «Раздел» (with
  «+ Новый раздел...»; a source change resets it); both turn into a panel from 8 entries, rule 21). From 1000 px the short
  choices of the last two groups pair in two columns; «Хват» keeps a row of its own. «Тип
  снаряжения», «Характеристика», «Дистанция» and «Хват» are grids of boxes
  where they do not fit one row (DESIGN.md, "Segmented control").
  «Характеристика» and the second set's offer the six traits, «Характеристика
  Заклинателя» and «Любая» / "Any" (`any`, the weapon takes any trait, as the
  catalog's mw47 does; owner, 2026-10-21).
  A tier is 1-4 or none, for loot and equipment alike, in the editor, the store and the
  import. Only the editor asks for the choice on equipment: a file or an API call that leaves
  `eq.tier` out makes an item with no tier. Such a piece stands under «Без ранга» in its
  table, prints with no tier band and has no suggested price
  (`docs/decisions/2026-12-31-artifact-and-cursed-are-sections-of-vault-of-ages-not-tiers.md`).
  «Пороги урона» is the caption of two boxes, each with its own label:
  «Порог Ощутимого урона» / "Major threshold" and «Порог Тяжелого урона» /
  "Severe threshold" (the terms of `ru.daggerheart.su/rule/damage-threshold`,
  checked 2026-10-02; the app writes them without ё, as in its «Тяжелый урон»); a Severe
  threshold not above the Major one reads
  «Порог Тяжелого урона должен быть больше порога Ощутимого урона.». «Урон»
  is a die select «Кость урона» («Кость», d4-d20) and «Бонус к урону»
  (empty for none), each with its own label, in the main stats and in the
  second set. A field of the editor draws no «?» (owner, Q6.2, 2026-10-29).
  «Второй набор характеристик» is a button that shows and hides the set (the
  fields stay in the form while hidden; a save problem inside it opens it); a
  second press on a pressed choice of the set unpresses it (a pressed choice of
  the main stats stays pressed), and «Очистить второй набор», drawn while the
  set holds a value, empties the set and its lines, keeps the rest of the form
  and focuses the set's
  button. The card follows «Тип» and «Тип снаряжения» at once: the type's badge
  and glyph draw with no tier. It draws no stat block until a tier or «Без ранга» is chosen: a
  tier is never shown that the author did not choose. The type and the weapon
  values stay in the form while another kind or type is chosen.
  The foot of the screen card, in the column and in the sheet, holds a link state
  line, a dot and a text, in the interface language: a new item reads «Ссылка
  появится после сохранения» / "Save the item to get its link" (muted dot), a
  stored item with a clean form «Сохранено» / "Saved" (green dot), a dirty one «Не
  сохранено: по ссылке видна прежняя версия» / "Not saved: the link shows the
  previous version" (gold dot and gold text). Under the line a stored item has, in
  this order, «В список», «Скопировать ссылку» and «Поделиться»; a new item has
  none before its first save. Up to 760 px the sticky bar of a stored item starts
  with the line and a copy button, 44 px tall, that reads «Ссылка» / "Link" with its icon and
  has the tooltip «Скопировать ссылку».
  While a stored item's form is dirty, the bar draws «Отменить изменения» / "Discard changes"
  right after «Сохранить». It asks «Отменить несохранённые изменения? Вернётся сохранённая
  версия.», reads the account again, loads the saved item, drops a chosen picture and an open
  name or card field, toasts «Изменения отменены» and focuses the page heading. A declined
  question changes nothing; a failed read keeps the draft and says so; an item deleted
  meanwhile draws the deleted banner.
  All of them take the stored item, never the form: «В список» adds it as a link,
  so unsaved edits reach the list with «Сохранить», and the copy and the share
  hand out its preview link and stored text ("Records"). No press saves: a
  clipboard call after an await loses the user gesture on Safari. The copy
  toast reads «Ссылка скопирована»; for a dirty form «Ссылка скопирована: по ней
  видна сохранённая версия» / "Link copied: it shows the saved version". The
  actions stay enabled while the form is dirty, saving or in conflict; under the
  «gone» banner there is no line and no action. From 1440 px the preview takes
  the rest of the row and its screen card is a dossier (DESIGN.md, "The Dossier
  Rule"); below that, from 800 px, its picture is as tall as the window less
  662 px, from 140 to 420 px, so the
  actions show at 1280x800 without scrolling the column (owner, 2026-12-22).
- **The print view**: above the card, «Показать карточку» / "Show the card"
  with «На экране» / "On screen" (pressed at each mount) and «На печати» /
  "In print". «На печати» draws the print card ("Print") at the preview
  column's width, at most 420 px (the column is 340 px from 800 px and 420 px
  from 1100 px, the rest of the row from 1440 px; under 800 px the content width; from
  1100 px the form beside it is at most 720 px), centered: the cell is 63x88 mm or 44x63
  mm times a scale cut to two decimals, and the card multiplies every `mm` and
  `pt` value of its stylesheet by it (the rest is in `cqw`), never a transform,
  so the fit and the clip verdict are the print page's. It keeps the set line
  and the text language of the form, in place of the screen card and its
  foot. The print bar's two switches sit beside the view
  switch and are its visit pick: a pick here is the print page's, and the
  reverse; the editor draws no note about the default. The switches wrap and
  speak the interface language. While the print card still cuts off text
  after its fit, a warning box (rule 19) after the «Описание» counter reads
  «Текст не помещается на карточку при печати: его конец не напечатается.
  Можно сократить название или описание.», for the layout on screen; the
  card and the warning follow the typed text 150 ms after the typing stops.
  «На экране» removes it. The editor does not print, and the warning blocks
  no save. The set and rule card forms have no print view: a set's bonus is
  checked in a member's print view (owner, 2026-10-14;
  `docs/decisions/2026-10-15-the-editor-previews-the-print-with-the-print.md`,
  its size superseded by
  `docs/decisions/2026-10-21-the-editor-draws-the-print-card-at-the.md`).
  The warning box and the conflict and gone banners are said once by the
  form's status region when they appear (rule 19).
- **Relations**: the fold «Связи» / "Relations" closes the form, its summary
  «Связи · N» for the N relations the item names. It is closed for an item
  with no relation and open for one with any; a save problem inside it or an
  open card form opens it. For equipment, «Линия улучшений» («Уникальный» by
  default, «В линии», «Новая линия»): «В линии» picks equipment of the same
  type in an upgrade line, catalog or own, and draws the line's lowest rung
  with «линия из N рангов»; «Новая линия» starts a line at this item, which
  other own items of the type can join. The caption under the choice reads
  «Одно снаряжение на рангах 1-4: карточка рисует лесенку рангов.». Every
  relation is optional and draws no «?». «Улучшается до» and «Получается из»
  hold up to 8 items each, catalog or own; the item itself is never offered.
  «Комплект» is a select of the catalog's sets and the own ones («<name>
  (HB)»), with «+ Новый комплект...», which opens the set form in its place
  and selects the set it makes (from 8 sets a panel, rule 21); a chosen set draws «Бонус комплекта: <text>»
  under the select, in the language of the text boxes. «Карты правил, до 3» /
  "Rule cards, up to 3" holds up to 3 cards, the
  catalog's and the own ones, with «Новая карта правил» and the plus icon,
  which opens the
  rule card form and adds the card it makes. A card made here goes into the
  item's source and is written at once («Комплект «%s» создан» / «Карта
  правил «%s» создана»). An item picker finds items as search does
  ("Tables and search"), the best matches first; the card picker finds cards
  by name or subtitle as one substring; both match both languages and list
  at most 8 matches, then «Ещё N - уточните запрос», or «Ничего не найдено».
  These lists, the picture picker's and a card's «Добавить предмет» list open
  under the field, or above it when the list does not fit under it and the
  room above is larger (the visible window less the on-screen keyboard and
  the sticky top bar), no higher than that room; a resize, a pan of the visible window or a page scroll places the
  open list again. ArrowDown
  and ArrowUp move, Enter or a click picks, Escape closes, Backspace in an
  empty field removes the last chosen one, and a full list reads «Уже 8 -
  больше нельзя». A chosen item or card the account no longer holds reads
  «Предмета больше нет» / «Карты больше нет» and is kept until removed. The
  card draws the draft's relations: its rung on the line's ladder, both
  craft lines, its set with the bonus and its rule cards; an own rule card
  links to its address as written, with the host as the text, and an empty
  address draws no link. The card marks and folds the relations as
  "Records" says.
- **Checks**: the form checks on «Сохранить» only, with the database's own
  rules. A failed save sends nothing and focuses the summary «Не сохранено:
  исправьте N полей.», which lists each field once with its problem; a
  press on one focuses the field. Each field draws its line under it,
  `aria-invalid` and `aria-describedby` on a text field; the line goes on
  the field's next change. Damage is `d4`-`d20` with an optional `+1`..`+99`;
  an armor score 0-12; thresholds two whole numbers 1-99, the second larger;
  the second set all four fields or none, and its lines name «Очистить второй
  набор»; a set emptied by any path takes its lines along. «В линии» with no
  line reads «Выберите предмет из линии или нажмите «Уникальный».», a line of
  another equipment type «В этой линии снаряжение другого типа: выберите
  другую линию или нажмите «Уникальный».», and a save while the set or rule
  card form is open «Создайте комплект кнопкой «Создать комплект» или
  нажмите «Отмена».» / «Создайте карту кнопкой «Создать карту» или нажмите
  «Отмена».». A source another tab deleted reads «Этот источник удалили -
  выберите другой.».
- **«Картинка» / "Picture"**: a 96 px
  square, then «Выбрать файл» and «Выбрать из предметов», or, with a
  picture, «Заменить», «Обрезать заново» (while the chosen file is held in
  memory) and «Убрать картинку»; the line under it reads «Квадрат 640x640 из
  файла PNG, JPEG или WebP до 20 МБ. Картинка загрузится при сохранении.». A
  file over 20 MB is refused at once («Файл больше 20 МБ - выберите файл
  поменьше.»). Otherwise the dialog «Обрезать картинку» opens (a lazy chunk;
  a failed load draws «Не получилось загрузить окно обрезки. ...» with
  «Повторить», the file kept; a second one draws the stale line, "Chrome") and decodes the file: one it cannot open, a
  short side under 160 px or a long side over 8000 px closes it with «Не
  получилось открыть картинку. ...», «Картинка меньше 160 пикселей ...» or
  «Картинка больше 8000 пикселей ...» under the field. The dialog shows a
  square frame over the picture; a drag, the arrow keys on the focused stage
  (2 % of the square, 10 % with Shift), + and - and the range «Масштаб» (from
  the short side to 4x) move and zoom it; it opens centered at the smallest
  zoom. «Готово» renders the 640 px square and the 160 px square of the same
  part, WebP at qualities 0.85 to 0.55 until the 640 px file is at most
  200 KB, JPEG where the browser cannot encode WebP (Safari); none fits says
  «Не получилось сжать картинку до 200 КБ - выберите другую.». «Отмена»,
  Escape and the backdrop keep the field as it was. The dialog keeps its
  keys from the form: Enter and Ctrl+S inside it save nothing. «Выбрать из
  предметов» opens a picker («Предмет с картинкой») over the catalog's
  pictures and the author's own items with a picture, never the item itself
  or another account's item; a pick names the same picture, with no upload.
  To replace a picture by another item's, the author removes it first. The
  form and the preview card draw the choice at once; nothing uploads before
  «Сохранить», and the guard counts a chosen file, a picked picture and a
  removal as edits. The save uploads the 640 px file, then the 160 px file
  («Загружаем картинку...» in the bar, over the buttons), then writes the row; a
  text-only edit sends no picture, so a picture another tab set stays. A
  lost upload says «Провал с Надеждой: картинка не загрузилась. Проверьте соединение и
  попробуйте ещё раз. Правки остались в форме.» and
  keeps the form, and the next press sends the same names; the picture
  limit, the item limit plus 5 (105 at the defaults), says «Не сохранено.
  Достигнут предел картинок: N. ...». A row write refused because the file
  is gone takes a new name and uploads once more when the form holds the
  cropped file, and otherwise says «Картинка не сохранилась: файла уже нет.
  Выберите картинку заново.» under the field with every other edit kept;
  «Сохранить как новый» after another device's delete names the loaded
  picture, so a deleted own file is refused that way and a catalog picture
  saves. The browser never deletes a file: the database deletes a file no
  item names (`META.md` section 3).
- **Saving**: «Сохранить», Ctrl+S or Cmd+S, or Enter in any one-line field
  of the form saves. The buttons are a bar stuck to the bottom of the window at every
  width. From 761 px it reads «Сохранить» and, on a stored item, «Удалить»; from 761 to
  799 px also «Предпросмотр», which moves the page and the focus to the preview under the
  form. Up to 760 px it holds «Сохранить», «Предпросмотр» (opens a sheet with the view
  switch, the print switches and the card; the focus returns to it) and, on a stored item,
  «Ещё», which opens upward with «Удалить». A window of 480 px of height or less leaves
  the bar in the flow. A choice of up to five options holds one row; up to 600 px its track
  fills the field in equal parts, and from 601 px it ends after its last option (DESIGN.md,
  "Segmented control"). The way back is the breadcrumb and never reads «Отмена»,
  which would say that a save is undone. A refusal line, in the bar over the buttons, redraws in the
  language on screen after a switch. A new item's save replaces the address with
  `#/homebrew/<key>` and keeps the form and the focus; an edit writes over
  the revision the form loaded. The form stays editable during a save: a change or
  a picture chosen then stays unsaved, and the form stays dirty. A create toasts «Предмет «%s» создан», an
  edit «Сохранено: «%s»». The limit
  draws «Не сохранено. Достигнут предел своих предметов: N. ...» in that
  line, a lost network «Провал с Надеждой: не сохранено. Проверьте соединение и
  попробуйте ещё раз. Правки остались в форме.» (rule 2); both keep the form. An
  item changed on another device draws «Провал со Страхом: этот предмет изменили на другом
  устройстве, пока форма была открыта. Ваши правки не сохранены.» with
  «Сохранить мою версию» (danger; reads the account again, then writes over it;
  a language the author did not change keeps the other device's write) and the
  primary «Показать новую версию» (asks «Ваши правки пропадут. Показать новую версию?» while the form is
  dirty, then reloads; a read that fails keeps the form and says «Не
  получилось сохранить: ...»); «Сохранить» is disabled while the banner shows, so
  no plain press overwrites the other device. An item deleted on another device draws «Этот
  предмет удалили на другом устройстве.» with «Сохранить как новый» (a new
  key; the address moves) and «К моим предметам». A read that removes the
  item under a dirty form keeps the typed text and draws that banner; a
  clean form reloads when a read brings a newer row, and draws «Предмет не
  найден» when the row is gone. A press sent again after a lost answer
  never makes a second item or source.
- **Language**: one switch per form, «Язык текста» / "Text language" with
  «RU» and «EN» (the codes of the app's language switch), picks which
  language the name, the subtitle and the text boxes show; the labels stay
  in the language on screen, and each box carries `lang`. A language with
  no name, subtitle or text reads «EN - пусто» / "EN - empty" on its
  button. The form opens on the item's own language: the language on
  screen for a new item or one named in both, else the one language that
  names it. The card beside the item form draws the shown language. Its
  links open in the language on screen. A save
  writes both languages in one write (one revision); a language the author
  did not change is written as the row holds it, a changed one trimmed. The
  summary names a problem of the hidden language with its code («Описание
  (EN) - ...»), and a press on it switches the language and focuses the
  field. «Добавить свой предмет» on a list writes the language on screen only.
  Source and section names keep the one-language rename of "The Sources tab".
- **The guard**: while the form differs from what it loaded, a link, Back,
  Forward and every in-app navigation ask «Изменения не сохранены. Уйти со
  страницы?» (a no keeps the page and its address), and closing the tab
  gets the browser's own prompt. After a save or a delete nothing asks.
  While a delete reads the lists again, the form stays as it was. A session
  end that this tab did not start keeps the draft: signed out, the page
  draws the sign-in plate with «Вы вышли из аккаунта - войдите, чтобы
  сохранить изменения.» as its lead. A sign-in of the same user in another
  tab shows the form again with the draft; the plate's «Войти» opens the
  account page with no guard question and carries the draft, which comes
  back in the form after the sign-in with the revision it was loaded at
  (a row changed meanwhile draws the conflict banner, a row deleted
  meanwhile the deleted banner). A picture file chosen but not saved is
  not carried: the field shows the stored picture. Another user's sign-in
  shows a clean form.
- **Delete**: «Удалить» asks «Удалить предмет «%s»?», or «Предмет «%s» есть
  в N списках. Удалить его и убрать из списков?» while account lists hold it;
  «Предмет «%s» указан в N предметах. Удалить его?» while other own items
  name it in a craft link or a line, and «Предмет «%s» есть в N списках и
  указан в M предметах. Удалить его и убрать из списков?» for both; each then
  adds «Если предмет есть в списках других игроков, строка пропадёт и там - с
  количеством, ценой и заметками; владельцы списков увидят, что он удалён.»
  and «Отменить удаление нельзя.» (rule 3); while the account's lists are
  not read (loading or a failed read), the question adds «Если предмет есть
  в ваших списках, он пропадёт и из них.» in place of the count;
  the other items keep its key and draw nothing for it; the item leaves the
  account, its entries leave every list that links it, the page goes to `#/homebrew`
  and toasts «Предмет «%s» удалён». A failed delete draws «Не получилось
  удалить. Проверьте соединение и попробуйте ещё раз.». The editor names
  how many account lists hold the item.
- **Where an item is used**: an own item goes into the account's lists as a
  link and draws live there, on their share links too; «Добавить свой предмет»
  on a list page makes one in one press ("Lists"). A lists file never carries an
  own key. A
  list another user saved from a share link, or added the item to from one,
  links the item too and draws it live, with its source and the author's set
  and rule cards it names. Search ranks own items with the catalog's, and the tables
  draw them on `#/tables/homebrew` and, for equipment, in the equipment table
  of its type ("Tables and search"). On the author's own card (`#/i/<key>`,
  the record modal of an own item, `#/h/<id>` as the author) the name of an
  own set before its bonus links to the set's fold on the Sets tab, and each
  own rule card ends with «Открыть в «Хоумбрю»» / "Open in "Homebrew""
  to its fold on the Rules tab; a reader's card draws neither. «Сохранить
  себе» makes one more own copy at each press, of another account's item or
  of a catalog record, with one control, write and toast; a copy keeps the
  source's name or takes the next free number per language (owner,
  2026-10-20 and 2026-10-21; "Records").
- **What a delete removes**: the item and its entry in every list that links
  it, the author's and other users' alike, also with the author's account.
  A card delete removes the card. The items keep its key and draw nothing for
  it, and every list that links those items, and its share links, shows them
  without it.
- **Limits**: 100 own items, 100 cards (sets and rule cards) and 20 sources
  per account (the defaults;
  `limits:set` changes them per user, and «из M» shows the number the
  database applies), 30 sections per source. The item limit refuses a save
  with «Достигнут предел своих предметов: N. Нужно больше - напишите на
  daggerheart.loot@gmail.com.», the source limit with «Достигнут предел
  источников: N. ...», the card limit with «Достигнут предел карт
  (комплектов и карт правил): N. ...».
- Another tab's or device's homebrew write arrives as the owner topic's
  `homebrew` message and reads the items again once; this tab's own is
  ignored. While the topic is down a homebrew page (`#/homebrew`, the editor,
  an own `#/i/<key>` and `#/tables/homebrew`) reads again every 45 s while the tab
  is in sight,
  and after a failed first read on every tick.
- **Import** (m15): «Импорт из файла» / "Import from file", a
  toggle with a caret above the tab row, opens the field «Импорт предметов из
  файла JSON» in a panel under the row; its
  code loads on the first open as its own chunk, with «Загружаем...» meanwhile
  and «Не получилось загрузить импорт.» with a small «Повторить» after a failed
  load, and the stale line after a second one ("Chrome"). The field takes a `homebrew-v1` or `homebrew-v2` file or the data zip's
  `homebrew.json` (the file field, the 5 MB bound, the zip and the text rules
  of «Импорт из файла», "Lists"); the file row (`ImportFileRow`) holds the links «Формат файла»
  (`schema/homebrew-v2.json`) and «ИИ-ассистенты» (the user page), and one line under it says what
  fits: «Подходит файл из «Скачать JSON», архив из «Скачать мои данные» или файл,
  собранный ИИ-ассистентом.». The field still takes a `homebrew-v1` file. «Обновить»
  with a version 1 file keeps a held card's book items; a version 2 file
  states them, so a card without `items` loses the held ones
  (`docs/decisions/2026-10-21-on-a-homebrew-v2-file-states-each-cards.md`). A key the
  account holds stays; any other `hb_` key of a source, a section, a card or
  an item becomes the account's derived key (a section's key stays while its
  source keeps its own), every `hb_` reference of the file following, also one
  to an object the file does not hold; the preview, the held-key question, the
  notes and the rows read that file, and a note names the file's key. So the
  same file chosen again finds its keys held
  (`docs/decisions/2026-10-10-a-key-the-account-does-not-hold-becomes-a-derived-key.md`).
  A file whose derived key equals another of its keys draws the error report. A
  zip's `lists.json` draws «Затем импортируйте файл lists.json из архива на
  странице «Списки».» (the second step of "Moving to another account"). A
  file the app refuses whole says why in one alert line (not
  JSON, not an items file, another version or none, nothing in it, not a data
  archive, a zip with no `homebrew.json`, with two at one depth, or compressed
  by another program); a file with errors draws «В файле ошибки - ничего не
  импортировано...» and one line per error with its object («Предмет 3,
  «Мушкет»»), the field, the reason and the path (`items[2].eq.dmg`), the first
  50, then «...и ещё N ошибок». A clean file draws «Источников: 1, разделов: 2,
  карт: 2, предметов: 3.», then «Новые с тем же названием, что у ваших:
  <names>.» for the new keys whose name an own item has: the key is the only
  identity, a name never matches. Then «Куда положить предметы»: one row
  per source of the file, then «Без источника» for the items and cards with
  none, each row's name and size the label of its select. The options: «Без
  источника», «В «<source>»» for each held source by creation, the row's own
  «Новый источник «<name>»» (« 2», « 3», ... when the name is held), on «Без
  источника» «В «<name>» (новый)» for each source the file makes, and «+ Новый
  источник...», which shows «Название нового источника» (at most 80; an empty or
  held name is refused on the press). Default: the source of the same key, then
  one of the same name (either language, no case), then the new source; «Без
  источника» keeps no source. A line under the row says what the press does
  (the source is created with N sections; the key matches; a source of the name
  exists with another key; N sections are added; with no source there are no sections).
  Sections join by key, then by name, else are added; a merge past 30 sections
  reads «В «<name>» будет больше 30 разделов - выберите другой источник.»; a
  press with such a row or a refused custom name sends nothing, opens the
  fold when the row is past it, and focuses that row's select or name field.
  Past 20 rows the rest fold behind «и ещё N источников» / «свернуть». With
  the item limit read, a file whose new items pass it draws «Импорт не
  поместится: в аккаунте 4 предмета из 4, файл добавит 3 предмета. Удалите
  свои предметы или разделите файл.» over «Импортировать (N)», which is
  disabled and described by the line; with no limit read the server's
  refusal says it. When any key is held, «Пропустить» (default) or
  «Обновить» for the held items, cards and sources; under it one line per
  kind that has held keys names them in file order: «Предметы. Уже есть -
  останутся как есть: <names>.» («заменятся из файла:» with «Обновить»),
  then «Карты. ...» and «Источники. ...»; a held card of the other kind is
  left out (the notes name it as skipped). A line of names draws the first
  10, then «и ещё N» / «свернуть», the same button both ways; a long name
  wraps. Then a line that says what each choice does (a file whose only held keys are sources: «Названия существующих
  источников останутся как есть; новые разделы добавятся.» or «...заменятся
  данными из файла; ...»); «Обновить» asks «Обновить существующие предметы и
  карты (N)? Их текст и характеристики заменятся данными из файла. Отменить
  нельзя.»; when a file card of a held card's key and kind leaves out at least
  one of the held card's book items, the confirm gives the number of those
  cards before the last sentence: «Книжные предметы уберутся из карт: N.» /
  "Book items are removed from cards: N.". Notes under the rows name a relation that names nothing anywhere
  (kept, draws nothing) and a held card of the other kind (skipped), the first
  ten. «Импортировать (N)» (the file's items and cards) sends one call, every
  row or none; its ids and keys are made once per file, so a retry sends the
  same rows. Success toasts «Импортировано предметов: N» with «, обновлено: N»,
  «, пропущено: N», «, новых источников: N», «, новых карт: N» when not zero,
  folds the panel and reads the items again; a limit toasts its text, a
  statement timeout «Файл слишком большой для одного импорта: разделите его на
  несколько.», a refusal «Сервер не принял файл. Обновите страницу и выберите
  файл снова.», a lost network «Не получилось импортировать. Проверьте
  соединение и попробуйте ещё раз.»; the preview stays. Both buttons and the
  toggle are disabled while the call runs; «Отмена» folds the panel, drops the
  file and focuses the toggle. A retry after a lost answer ends with the same
  account (held keys then), only the counts differ.
- **The bulk move** (m24): «Переместить (N)» in the bar (from 761 px a button
  with a caret, up to 760 px an item of «Ещё») opens a sheet at every width:
  «Источник» («Без источника», then the named sources by creation) and, for a named
  source, «Раздел» («Без раздела», then its sections; a source change resets
  it; rule 21 holds for both), then «Отмена» and «Переместить». Closing the sheet returns the focus to
  what opened it. It sends only the ticked items whose place differs, in
  one call with the revision of each; none differs: the button is disabled
  with «Отмеченные предметы уже здесь.». While it runs it reads
  «Перемещаем...». Success toasts «Перемещено предметов: N», clears the
  selection, closes the sheet and moves focus to «Выбрать», else `#main` (rule 20);
  every item keeps its key, so list links stay live. A source or section deleted on another device draws
  «Этого источника больше нет - его удалили на другом устройстве. Выберите
  другой источник.» / the section's twin under the selects; an item changed
  on another device toasts «Предметы изменили на другом устройстве. Данные
  обновлены - повторите.», a lost network «Не получилось переместить.
  Проверьте соединение и попробуйте ещё раз.», a refusal (a timeout
  included) «Сервер не принял перемещение. Обновите страницу и попробуйте
  ещё раз.». Every answer reads the items again; a failure keeps the
  selection and the sheet, and a retry sends the revisions of that read.
- **Downloads**: «Скачать JSON» on a source's row downloads that source, its
  items and the own cards that belong to it or that its items name, as
  `<source name>.json` (the name in the language on screen, the lists' rule
  for unsafe characters; «Без источника.json» for the default source);
  «Скачать JSON (N)» in the bar downloads the ticked items, their sources
  and the cards they name as `daggerheart-loot-homebrew-<YYYY-MM-DD>.json`.
  Each is a `homebrew-v2` file (`CONTRACTS.md` section 4), whose items keep
  only a section their source holds. While the items load, or after their
  read failed, a download toasts «Ваши предметы ещё загружаются - это может
  занять минуту. Повторите чуть позже.»; a failed download or a chunk that did not load toasts «Не
  получилось. Проверьте соединение и попробуйте ещё раз.», and a second chunk that did not
  load the stale toast ("Chrome").
- **Moving to another account**: the zip of «Скачать мои данные (ZIP)» loads
  back in two presses, its `homebrew.json` on «Хоумбрю» first, then its
  `lists.json` on «Списки», so the lists link the moved items, not new copies
  (`docs/decisions/2026-10-02-a-lists-file-is-version-2-only-when-it-holds-homebrew.md`).

## Print

- Every print needs an account (owner, 2026-10-08). Three controls print, each
  «Печать» with the print icon and the same hint: the action row (the record
  page, the record modal and `#/h/`, for its author and for a reader), the
  selection bar (tables, search, «Хоумбрю», `#/s/` with the taken
  counts) and the list toolbar (with the list's counts). Signed in, a
  press stores the cards and their counts as a print set in the reader's
  account and opens its address `#/p/<id>`; the control is disabled while the
  set is made and while the session is unknown, and a build with no sign-in
  configured draws none. Signed out, the press shows the sign-in prompt in the
  control's slot - boxed under the action row and the list toolbar, compact with
  «Отмена» in place of the selection bar's action row - with «Войдите, чтобы
  печатать карточки.», so the reader learns why before leaving the page, as
  «Сохранить себе» says it. After the sign-in the app makes the set of the
  cards that press saw and opens it (`STATE.md`, the auth return). A press
  stores the record the page draws: on `#/h/<uuid>` the open item, on `#/s/`
  the share's record, on an account list's page the list's linked record, and
  elsewhere the reader's index (an own item before another account's of one
  key), so a key the reader also holds never swaps in the reader's own item.
- A set holds references: a catalog id, or a homebrew item's id, and a count
  over 1. A reader sees each card as it is when the set is read: a catalog
  card as the reader's own index draws it, a homebrew card as its author last
  saved it, with its picture. A homebrew card whose item was deleted is left
  out and counted in a red note under the bar, «Удалены автором и не попали
  на лист: N.» (`<p class="printnote warnnote">`). The same sheet pressed
  again by one account opens the same set. A set ends 90 days after it was
  last opened, and with its maker's account
  (`docs/decisions/2026-10-08-a-print-set-holds-references-and-lives-90.md`).
  No control deletes a set (owner, 2026-12-16;
  `docs/decisions/2026-12-23-a-print-set-has-no-delete.md`).
- `#/p/<id>` reads the set once when it opens (no live re-read; a reload reads
  it again). Each state keeps the heading «Печать карточек»: while the session
  is not known, the heading alone; when the data did not load, «Данные не
  загрузились. Обновите страницу.» under it; signed out, the sign-in plate with the
  lead «Войдите, чтобы печатать карточки.» and one «Войти», which returns here;
  while it reads, «Загружаем...»; an unknown, expired or malformed id
  (a malformed one signed out too, with no read), «Набор не найден: ссылку не
  открывали 90 дней, или в адресе ошибка.» and «На главную»; a set with no
  card left, «Печатать нечего: в наборе не осталось карточек.», the deleted
  note and «На главную». A failed read replaces the page with the error page
  «Набор не загрузился» / "The set did not load", «Не получилось загрузить
  карточки.» and the primary «Повторить», which reads the set again from the
  address (rule 6). A build with no sign-in configured draws the not-found
  page. The unknown and expired set keep the heading «Печать карточек» and the
  sub: `docs/fixtures/urls/routes.json` names them, so the error page there
  waits for a contract change.
  «Ссылка на набор» copies the set's preview link
  `https://daggerheart-loot.pages.dev[/en]/p/<id>`, with no `v`
  (`<site>[en/]#/p/<id>` in a build with no preview host). The link opens in
  the browser, not in the installed app, and a reader may need to sign in
  there. Its card is generic - «Печать карточек», «Войдите, чтобы печатать
  карточки.» and the site picture - and shows nothing of the set.
- Every address under `#/print/` - the long print links retired on 2026-10-08
  - draws the error page «Такие ссылки на печать больше не открываются.» with
  «Попросите у отправителя новую ссылку вида /p/ или войдите и соберите
  карточки сами.» and the primary «На главную», the address kept and nothing
  read from it
  (`docs/decisions/2026-10-08-every-print-is-a-stored-set-long-print.md`).
- Nine cards to an A4 page at 63x88 mm, or sixteen at 44x63 mm on the opt-in
  compact sheet; up to 180 cards either way. The cap is a render bound, not
  an address bound: the browser stalls on a couple of hundred cards, each
  fitted after render (owner, 2026-10-08). A press of more than 180 records
  stores the first 180 and says «Карточек за один раз: не больше 180. Не
  попали на лист: N. Разделите набор на части.» as a toast, after a sign-in
  too: the cut is the maker's, so a reader of a handed-on link never sees it.
- The page's head is one row: «Назад» (a link) and the heading «Печать
  карточек» (`Crumb`, as the item editor's). From 761 px one row follows:
  «Напечатать» (the primary), the color switch («Цвет» / «Ч/б», the group
  «Цвет печати»), the size switch («63×88» / «44×63», the group «Размер карты»)
  and «Ссылка на набор». Up to 760 px the row holds the two switches, and a
  dock after the sheets holds «Напечатать» and «Ещё» with its one item
  «Ссылка на набор»; the dock sticks to the window's bottom at every window
  height (the page has no text field for an on-screen keyboard to cover, and a
  phone on its side would otherwise find «Напечатать» after every card), and a
  focused control and the page's toast stop clear of it (`--pdock-h`). The red deleted note, the clip
  warning and its status region stay above the sheets. The sub line (the card
  and sheet counts and the size) follows the last sheet, and every sheet from
  the second has «Лист N из M» / "Sheet N of M" above it; neither prints. No
  hint asks for the print dialog's background option: the sheet prints its
  fills without it (`print-color-adjust: exact`; a nine-card color PDF with and
  without background graphics differed on 0% of its pixels, measured
  2026-11-06). `/p/` draws no `PageHead`, so it has no pin and no help.
  One screen-only hint says which paper and scale to use, «Печатайте на A4,
  масштаб 100 %, без полей.» / "Print on A4 at 100 % scale, with no
  margins." (owner, 2026-12-16). From 761 px it is the last line of the bar,
  under the button row; up to 760 px it is under the sub line. A page with no
  card draws none.
- A browser print of `#/s/` keeps the heading, the rows and their notes and leaves out the
  actions, the search row, «Выбрать» and the sign-in prompt.
- Only the print sheet prints with no page margin. Any other page prints with
  10 mm at the top and bottom and 7 mm at the sides, where the browser has
  named pages and `:has`; else it prints as the sheet does.
- A printed card draws no craft line («Улучшается до», «Получается из»): the
  Figma layout has no place for it (owner, 2026-12-16).
- On screen, up to 760 px, the page draws one card per row,
  `min(column, 420 px)` wide and centered, 12 px apart, with no blank places:
  each card keeps its paper layout and is drawn by a screen-only transform
  (`previewScale`, the editor preview's function). From 761 px, when the page
  column is narrower than the A4 sheet (a window under about 840 px), the
  sheets are drawn scaled down to the column's width (`sheetScale`, a
  transform under `@media screen`), so the page never scrolls sideways. The
  layout stays the paper one in every window: the fit divides the scale out
  of the sizes it reads, so it writes the same values as in a wide window,
  and print media draws the A4 sheets at full size at every width (owner,
  2026-10-22 and 2026-10-29;
  `docs/decisions/2026-10-22-the-print-sheet-scales-to-a-phone-screen-by-a.md`,
  `docs/decisions/2026-11-06-the-print-card-prints-in-the-ui-face-fitted-after-it-loads.md`).
- Color and black-and-white are two different cards, not one with a switch.
- The vectors whose color and black-and-white files share one geometry - the
  tier banner, the threshold box, both ribbons and the six dice - are drawn
  inline from the exported files' paths (`lib/cardVectors.ts`) and painted by
  CSS per layout (`styles/card-vectors.css`, each value copied from its file);
  the shield and the two burden marks, whose files differ in shape, and the
  dots and the arrow stay `<img>` of their files. The burden marks draw the
  hands with fingers of nodes `714-42387` and `3773-90792`: the four
  `card/burden-*.svg` hold their exported paths, 62x37 units (owner,
  2026-10-29), with each of Figma's outside-stroke masks written as the same
  region in a clip path, because Chrome prints a masked image as a raster
  (the two forms draw the same pixels; measured 2026-11-06). Every file under `card/`
  stays published as it is (`CONTRACTS.md` section 5); the browser suite
  compares each drawn vector with its file, pixel by pixel (owner,
  2026-10-20;
  `docs/decisions/2026-10-21-the-print-card-recolours-its-exported-vectors-with.md`).
- The card text is formatted text ("Records", "Formatted text"): bold and
  italic in black, lists as lists, and a table as a real table across the
  text block with fixed columns, 0.2 mm black cell borders in both layouts and
  words broken anywhere, so it is never wider than the card. The fit ladder
  below measures a table with the rest of the text, and clips what still does
  not fit. A set bonus's label leads the first paragraph of its text: its set
  name in bold italic, the member list in italics.
- A card that still cuts off text after the last rung is counted: the bar
  draws «Текст не помещается на карточки при печати: N. Конец текста на них
  не напечатается.» in the warning box (rule 19) after the red deleted note,
  hidden in print media with the bar; it blocks
  nothing. The count reads the text box down and across, the name and the
  bottom line across and the content box down. The bar's status region says
  the box once when it appears (rule 19). The bottom line holds the source
  alone (owner, 2026-10-29: «Daggerheart» left it); a long homebrew source
  line wraps, right-aligned, in the whole width; the fit ladder then shrinks
  the text for the taller bottom. The
  editor's print view draws the same card with the same fit ("Homebrew").
- An artifact weapon prints as a loot artifact card does: the tag `Артефакт` (its
  `voa_section`), then its class tag, no tier band, and its damage strip. Any other
  equipment with no tier prints its type tag and no tier band.
- A card printed from a list shows the list's count after its name as ` ×N`
  (a space, U+00D7, the number), only for a count over 1 - the same suffix
  the list's copied text puts after the name (`qtySuffix` in `share.ts`). The
  count is stored in the set, so it survives a reload and the copied set
  link. The list page's print button stores the list's counts, and the
  shared page's selection bar stores the taken counts; the record, table and
  search print controls store none. The counter sits
  in a `nowrap` span, so it wraps with the name's last word, never alone.
- Fitting is measured in the browser after render. The damage strip goes
  first: each value first tries one line, shrinking in 0.1cqw steps from its
  computed size down to the 4.5 pt label floor; a value that still does not
  fit wraps and shrinks the same way down to no less than 2.2cqw, until its
  widest line fits its cell in at most two lines (width measured with a
  `Range`), and a value on two lines gets 1.2 leading; then the damage-type
  label beside a modifier shrinks the same way until it fits its box; then
  a strip whose tallest block is taller than the ribbon's inner band grows
  until the band holds it. The rules text then steps its font down from its
  base, 4.0cqw (7.1 pt) on the standard card and 4.6cqw (5.7 pt) on the
  compact one, to 3cqw (3.7cqw compact), then the top padding, then its font
  again to its floor, 2.6cqw (4.6 pt) and 3.7cqw (4.5 pt) on the compact
  card. When the padding leaves the picture less than 24cqw, the picture gives
  way: a color card then moves its text up to 1.2cqw under the lowest mark it
  draws over the art (the tier band, the burden mark and its label, the armor
  mark and its label; 5.8cqw with none) and fits it again from its base, with
  no blank band above the text. No mark then covers a tag or a line of the
  name: text still cut at its floor under a mark steps its font on down, to
  2.6cqw at the least, a named shortfall (below), because a mark over a tag
  costs more on paper than smaller text. Black-and-white text still cut at its
  floor steps on to 2.6cqw in the same way, on either sheet (the standard
  floor is 2.6cqw, so only the compact card changes).
- The card is set in the UI face, Source Sans 3 (`var(--ui)`, owner,
  2026-10-29), on every machine. The fit runs once the sheet has drawn and
  again, on every card, once a face that was loading has arrived
  (`FontsPort`); «Напечатать» is disabled until that answer, which comes once
  the document has finished loading and its fonts have settled, whether a face
  was loading or not, and also when the face fails to load. A tab
  offline with no cached face prints in the system stack behind it, fitted in
  that face.
- A list item prints an en dash in black as its marker; a numbered list keeps
  its numbers.
- Small text has a paper floor in every view, written `max(<design>cqw,
  <floor>)` so a field already over it keeps its Figma size: labels 4.5 pt,
  values and numbers 5 pt, the tier word 4.5 pt (`DECISIONS.md`, "Print card
  small text keeps the ribbon and gets one paper floor in every view").
  Named shortfalls, set by the ribbon's cells on the compact sheet: a Russian
  value kept on one line (at least the 4.5 pt label floor), the English
  `DAMAGE` beside a modifier, which shrinks to fit its box (3.94 pt at the
  least in Source Sans 3, measured 2026-11-06), and the d4 value (4.5 pt, the
  triangle is narrow). One more on the compact color sheet in Russian: the
  rules text of `voa4_t4i` and `voa4_a3`, cut at the 3.7cqw floor under a
  burden mark, prints at 3.4cqw (4.2 pt; measured 2026-11-06) on `voa4_t4i` and at
  3.3cqw (4.1 pt; owner, 2026-12-22) on `voa4_a3`, with no mark
  over a tag or the name (2026-11-06, a default while the owner was away, by
  the rule of the `DAMAGE` label: a named shortfall is better than a collision
  on paper). The same holds for Mighty Treasures on the compact color sheet, where the
  picture gives way: `mt20` (two stat strips) prints at 3.5cqw in both languages and `mt1`
  at 3.6cqw in Russian, under the 3.7cqw floor, with no spill and no mark over a tag or the
  name; on the standard sheets `mt20` prints at 3.7cqw (color) and 3.9cqw (black and white)
  and `mt1` at 3.6 / 3.8cqw in Russian (measured 2026-12-09, `tests/app/print.js`
  `MT_LONG`). On the compact black-and-white sheet `voa4_a3` prints at 3.4cqw
  in Russian, with no spill (measured 2026-12-23).
- The whole catalog and the four `gm4` homebrew items, measured on the
  Windows host on 2026-11-06 in Source Sans 3 (RU / EN): in color the rules
  text has a median of 7.1 pt on the standard card and 5.7 pt on the compact
  card (4.6 pt at the least); 17 / 3 standard and 35 / 14 compact cards go
  below the base; the picture has a median of 65 / 68% of the standard card
  and 60 / 63% of the compact card, and gives way on 7 / 3 standard and 21 / 9
  compact cards, 4 / 1 and 13 / 3 of them with a mark (clearance 23.2cqw
  standard, 23.4cqw compact; `voa4_t4i` and `voa4_a3` go under the floor, 23.4cqw
  and 22.4cqw); in black and white the median is 8.9 pt standard
  and 6.2 pt compact. Four Russian names take three lines and no English one.
  No catalog card clips, measured again on 2026-12-29 over 1748 records, both
  languages and four layouts, and `tests/app/print.js` sweeps them; the
  homebrew fixture `uuid(516)` (3000 characters) clips by design. The smallest
  text is a label at 4.5 pt, apart from the English `DAMAGE` and the compact
  cards under the floor above (`DEBT.md`, D131).
- Weights: 900 for the name and the tier number only; 700 for the die
  value, the modifier, the threshold numbers and the armor score; 600 for
  the strip values; 500 for labels, captions and tags; 400 italic for the
  source line. Text on the white of a card is `#000`; the black-and-white
  kind tag is white on `#000`, and its threshold frame is `#000`.
- A strip value has no clipping box: a printed sheet in Inter lost the tops
  of its capitals to the old one. Labels print in capitals tracked 0.06em
  (not the label beside a modifier, which the fit shrinks) with 0.25em under
  them; values print as the data writes them, and the one-word damage type
  starts with a capital (`Маг`, `Phy`). The die value has 0.12em after its `d`.
- The strip keeps its ribbon and has five cells: the die; the modifier, with
  no label, against the die and on its center; then the damage type, trait
  and range as label-over-value blocks centered in the band between the
  ribbon's ornament lines, each inside the ribbon's dividers. The strip is
  `max(14cqw, 20pt)` tall - the design's 8.8 mm on the standard card,
  7.05 mm on the compact one - and a wrapped value raises it (11.3 mm on the
  compact card for `Хар. Заклинателя`).
- A weapon's ribbon and die art follow its class, magic or physical, on both
  strips of a two-strip weapon; the damage box names each strip's damage
  type (`docs/DECISIONS.md`, "The print card frame follows the weapon's
  class").
- The die value, and the color card's armor and burden labels over the
  picture, carry their halo as a vector stroke (`-webkit-text-stroke` with
  `paint-order: stroke fill`): a blurred `text-shadow` printed as a raster
  patch. A compact black-and-white sheet holds no raster image.
- The threshold diamonds are at least 1.3 mm tall and sit 0.6 mm clear of
  the frame; each caption fits its cell. Each arrow grows from its box's
  right notch, the same size on both sheets (tip 4.27 pt past the notch, at
  least 1.3 mm wide): in color a dark arrow in a gold rim that continues
  the frame, in black and white a solid black arrow. CSS draws it at
  `card/arrow.svg`'s 7:12 proportion; the image stays in the markup,
  hidden. The burden label sits under its mark.
- In black and white the rules text first grows, in 0.1cqw steps from its
  base to at most 5cqw (8.9 pt), while it still fits its box: the
  space a color card gives its picture is blank paper there (issue 61). Text
  that does not fit at its base takes the shrink ladder unchanged. Color never
  grows - the picture owns that space and the ladder gives it up last. Text
  still cut at its floor shrinks on to 2.6cqw, so a long own item on the
  compact sheet shrinks that far before it is cut.
  Measured on the Windows host on 2026-09-23: a two-line card was 54-67% blank
  and reaches the cap; the longest texts land at 3.6-4.3cqw. A one-line card
  stays more than half blank at any size under the name's 5.8cqw; a 4x4 sheet
  (44x63 mm) was measured as the same composition at 70% - the same blank
  share at 4.3 pt - and rejected as a replacement for the 3x3 sheet
  (`DECISIONS.md`).
- Two independent switches: color or black-and-white, standard or compact;
  every combination prints. The compact card is the same composition at 70% -
  every dimension is `cqw` - apart from its rules text, which starts at 4.6cqw
  (5.7 pt) and stops at 3.7cqw (4.5 pt), apart from the shortfall above; the
  compact black-and-white card reads at 6.2 pt where the grow rung reaches its
  cap. A size change fits every
  card again at its new size.
- The compact subtitle says 44×63 mm and sixteen to a sheet; the print
  control's hint keeps "nine to an A4 sheet" - it names the default.
- A set with no card the build knows draws the heading, the "nothing to
  print" note and «На главную» - no bar, no sheet.
- «Назад» steps back in browser history; with nowhere to step back to it is a
  link home, not to `#/lists`: the reader of a handed-over link may have no
  lists.
- A card's own name is drawn as `<h2 class="pc-name">`, a heading-level fix:
  the live app's `printCardHTML` wrote `<h3>` there - unrelated to the
  alternate-tables page's own heading jump, `<h1>` straight to `<h4>`, fixed
  separately: each rarity section is now an `<h2>` (`SectionHead`'s own
  `heading` prop, only passed here) and the Hope/Fear column pair under it
  demoted to `<h3>`.
- The black-and-white choice (`printBW`) and the sheet size (`printCompact`)
  have defaults set in the Display section and kept in the account and in
  `dhloot.prefs.v1` (`STATE.md`, "Account preferences"). The two switches
  in the print bar change the layout for this visit: the pick survives
  leaving the print page and coming back, and a reload draws the default.
  The pressed switch shows the visit's pick; no note is drawn under the bar
  (owner, 2026-10-30).
- Departures from Figma nodes `714-42387` and `3773-90792`, each the owner's
  or named here: the light print well (2026-10-29, above); the face, Source
  Sans 3 for the node's faces (2026-10-29: the Core Set's Questa Sans and
  Eveleth Clean fail self-hosting and Cyrillic); the rules text bases 4.0cqw
  and 4.6cqw (2026-10-29); the compact floor 3.7cqw (2026-11-06); the tier word
  on the 4.5 pt floor (2026-11-06); the clearance under the marks of a card
  whose picture gave way (2026-11-06); the bottom line without «Daggerheart»
  (2026-10-29); in black and white, the darker ribbon, the white tier banner
  with a dark outline and the black kind tags, where node `3773-90792` draws
  them in light grays (2026-12-24); on loot cards, no line ornament and no
  «СВОЙСТВА» heading above the rules text (2026-12-24).
- An own homebrew item's picture prints on the color card from its 640 px
  file, as a catalog picture does; the black-and-white card draws no
  picture.
- A color card of a record with no picture, or with a picture that fails to
  load (a partial deploy, a cold cache, a sheet opened directly at a `#/p/`
  address), draws the glyph of its kind in dark ink (`#3a3350`) on a light
  well (`#ebe7f0`) in the art block, on the standard and the compact sheet,
  on the `/p/` sheet on screen and in the editor's print preview; the screen
  keeps the dark well. Black and white has no art block. A departure from
  Figma node `714-42387`, which leaves that area as blank paper (owner,
  2026-10-29).
- An open record dialog and an action toast both stay hidden under print
  media, the way the live app's `#modal`/`#toast` rules did unconditionally -
  neither had an equivalent rule in the rewrite.
- The card's own name (`.pc-name`) is not part of `fit()`'s shrink ladder -
  inspected rather than assumed (owner decision, "look first, then
  shrink"). The four longest names (`cm26`, `f60`, `hi62`, `ci81`), measured
  on the Windows host on 2026-09-22 as the distinct line tops of a `Range`
  over the name: in Russian cm26, f60 and hi62 wrap to three lines and ci81
  to two, three with a ` ×99` counter; in English all four wrap to two. An
  earlier claim that all four render at one line came from a
  `getClientRects()` check on the block, which can never report more than
  one line. `fit()` already takes the name's height from the rules text, so
  the cap is three lines (owner decision, 2026-09-22), not a shrink step.
  `tests/app/print.js` pins it for both sheets (bare and each at `×99`), both
  languages and both
  layouts. No deviation from Figma nodes `714-42387`/`3773-90792` was
  needed.

## Account

`#/account`, drawn by `AccountPage.svelte` in a build with sign-in
configured (the two `VITE_SUPABASE_*` values, `docs/specs/META.md` section
3). Sign-in is optional: everything else works without it. The page is titled
«Аккаунт» / "Account" (the tab reads `Аккаунт - <docTitle>`), and each section
is a panel headed by an `h2`. Signed out its sign-in panel keeps the passage measure
and its lead takes one line while the column allows it (DESIGN.md, "The Measure Rule");
signed in it
is one column below 1000 px and two columns from 1000 px (up to 1100 px wide):
the left holds «Отображение на всех устройствах», «Способы входа» and «Подключённые
приложения», the right
«Ваши данные», «Выход» and «Удаление аккаунта». The DOM order is left then
right, so the tab order and the reading order agree
(`docs/decisions/2026-11-04-search-and-account-follow-the-list-head-and-the-error-page.md`).

- **Unknown session**: the title and the loading line «Загружаем...», while the
  cloud has not answered.
- **Signed out**: the lead «Войдите, чтобы данные были на всех устройствах. Остальное
  работает без входа.» (two lines at 360 px, one from 768 px; the panel starts in the first
  screen) and one panel, «Войти»:
  «Войти через Google» and «Войти через Discord» (each with the provider's
  own logo), then the consent line linking the terms and privacy pages of
  the language on screen.
- **Signed in**, no subtitle (the section headings name what the page
  holds), then, in this order: «Отображение на всех устройствах» (below); «Способы входа» - a row
  for Google, then Discord: a connected one shows its identity's email once and,
  while two or more are connected, «Отключить»; the row of the provider the
  session signed in with carries the neutral badge «Сейчас» / "Current"; a
  missing one says «не подключён» and offers «Подключить <provider>»; with
  exactly one connected, a hint says it cannot be disconnected until another is
  connected. While the identities are unread or failed, and for a session whose
  provider no row names (an email link), the panel draws the session's line
  above the rows: the email in bold, then the provider's logo and «через
  <provider>». No «Вы вошли как» panel is drawn. «Ваши данные» / "Your data" -
  the one sentence «Списки и свои предметы одним архивом ZIP.» / "Your lists and
  items in one ZIP archive." (the two import panels give the order, the
  archive's `homebrew.json` on «Хоумбрю» first, then its `lists.json` on
  «Списки», and the 1000 limit), then, only
  while the account holds an item with a picture, «Картинок в архиве нет:
  после переноса добавьте их заново.» (the files never carry a picture), and «Скачать
  мои данные (ZIP)» ("Account
  and browser lists", "Exports"), disabled until the account's lists are
  read and while its zip is built, with «Не получилось загрузить списки
  аккаунта.» and «Повторить» when the read failed; «Выход» - «Выйти» and «Выйти на
  всех устройствах» with no note («Выйти на всех устройствах» also ends the
  session on the reader's other devices at their next token refresh). «Выйти» clears this
  device before its request. A failed «Выйти на всех устройствах» shows the error toast and
  keeps the session on this device, so the reader can press again;
  «Удаление аккаунта» - the hint «Аккаунт и ваши данные удаляются сразу,
  подключённые приложения теряют доступ. Зашифрованная резервная копия хранит ваши
  данные ещё до 30 дней; копии ваших предметов, которые сохранили другие, останутся
  у них.» and «Удалить аккаунт...», which opens an inline
  confirmation: «Будут удалены:» / "This deletes:" and a list of what goes -
  the number of lists, while the lists are read; one line of own items,
  sources, sets and rule cards, while the own items are read, a count of zero
  left out; then «Ссылки на списки и запросы на покупку.» - a count the page
  never read is never drawn, and the page reads nothing again to draw it; then
  the word «удалить» / "delete" typed (trimmed, any case, in the interface
  language at the moment of typing) enables «Удалить навсегда», the one
  filled danger button (`danger-fill`), which reads «Удаляем...» / "Deleting..."
  while the delete runs; «Отмена» folds it, forgets the word and returns the
  focus to «Удалить аккаунт...». The list can undercount when another device
  wrote since the last read; it never overcounts.
- An identity email of any length wraps; it is never cut short.
- Every action disables the page's buttons while it runs. Sign-in and
  Connect say «Переходим в <provider>...» on the pressed button, record
  where to come back to (`STATE.md`, `dhloot.auth.return`) and leave for the
  provider - the page itself, or, when a sign-in prompt's «Войти» led here,
  the prompt's page and the action it started ("Lists", "Account and browser lists"); the buttons stay disabled and the pressed one keeps its text
  until the page is gone, and a return with the browser's Back button
  enables them again. The return lands on `?auth-callback=1`, which is read
  before the app mounts and replaced by the page the reader left
  (`ROUTES.md`, "Account").
- When the connected providers cannot be read, «Способы входа» says «Не
  получилось. Проверьте соединение и попробуйте ещё раз.» (`role="alert"`) in place of the rows,
  and offers no Connect.
- A Connect refused because that provider account already belongs to
  another account says «Этот аккаунт <provider> уже подключён к другому
  пользователю.» in that provider's row (`role="alert"`), whether the
  refusal came back from the call or from the provider's redirect; it
  clears on the next action. Any other refusal - a cancelled consent, a
  failed sign-out, disconnect or deletion - is the error toast «Не
  получилось. Проверьте соединение и попробуйте ещё раз.».
- Sign-out and deletion stay on `#/account`, which becomes the signed-out
  page, with the toast «Вы вышли из аккаунта.» or «Аккаунт удалён.».
  Deletion first removes the account's purchase requests in bounded calls
  (`delete_account_requests()`, 200 a call), then the account on the server
  (`delete_account()`), then this browser's session. A failed step keeps
  the session and shows the error toast; a later press finishes the delete.
- The texts describe what an account is for in general terms, true in
  every release (`I18N.md`, "Rules").
- A build with no sign-in configured draws the not-found page («Страницы по
  этому адресу нет», "Chrome") on `#/account`, keeps the address, and draws no
  account control.
- Signed in, the language, starting section, and the default tables view
  and print layout follow the account on every device (`STATE.md`,
  "Account preferences"). The page first draws this browser's values and
  switches once the account answers.
- **The Display section** «Отображение на всех устройствах» / "Display on all
  your devices", signed in only and first, is the place the tables view and
  print layout defaults are set; a switch on the tables or print page changes
  only that visit ("Tables and search", "Print"), and this page says nothing
  about it. The language row and the header RU/EN switch are one setting, and so
  are the starting-section select and the pin ("Chrome"). The section has no
  lead line and no hint: five rows with six controls, each saving the account
  row, every segmented control neutral: «Язык» (the RU/EN switch); «Раздел при
  запуске» / "Section on start" (a select over the twenty-one sections and «Хоумбрю»
  last, which pins `#/homebrew`; choosing
  «Таблицы» pins `#/tables/core_item`, the table a bare `#/tables` opens
  on, never the bare address (`STATE.md`, "localStorage keys"); a pinned
  table, or an older bare `#/tables` pin, shows as «Таблицы» and keeps its
  address until another section is chosen; an old section name shows as
  the section it opens; a refused write says the save-failed error toast
  and the select shows the section kept); «Вид таблиц по умолчанию» / "Default
  table view" («Список» / «Сетка»); two rows with the group names of the print page's
  switches, «Цвет печати» / "Print color" («Цвет» / «Ч/б», "Color" / "B&W") and «Размер
  карты» / "Card size" («63×88» / «44×63»), each a small segmented control (owner,
  2026-11-06); «Сообщать владельцу, что я беру» / "Tell list owners what I take",
  a select at every width («Спрашивать» / «Всегда» / «Никогда», "Ask" / "Always" / "Never"), no hint: the remembered answer of
  flow b ("Account and browser lists", "Purchase requests: flow b"), kept in
  the account only and «Спрашивать» by default. The page's account actions
  do not disable these controls.
- **Connected apps** «Подключённые приложения» / "Connected apps", signed in
  only, a panel right after «Способы входа» in the left column: one row per
  app the reader allowed on the consent page ("Connect an app"), newest first,
  in the providers' row shape - the name in bold (a self-registered name of up
  to 200 characters wraps), a small line «<host> · подключено <date>» /
  "<host> · connected <date>" (the host of the client's own address, a
  non-https address as given with its scheme; the date in the interface
  language, long form, «12 ноября 2026»), and a small ghost «Отключить»
  labelled «Отключить <name>». The states: loading (the small
  «Загружаем...»), a failed read («Не получилось загрузить подключённые
  приложения.» / "Could not load the connected apps." and «Повторить»), empty
  («Приложений нет. Здесь появятся те, кому вы разрешите доступ.» / "No apps.
  The apps you allow show up here."), rows. A project whose OAuth server is
  off draws no section. «Отключить» asks the browser's confirm «Отключить
  «<name>»? Приложение больше не сможет читать и менять ваши данные на этом
  сайте. Подключить его снова можно только из самого приложения.» / "Disconnect
  "<name>"? ..." (rule 10: a revoke cannot be written back); «Отмена» changes
  nothing. A revoke that succeeds removes the row and toasts «Приложение
  «<name>» отключено» / "App "<name>" disconnected" (rule 5); the focus moves
  to the next row's «Отключить», else the one before, else `#main` (rule 20).
  A failed revoke keeps the row and toasts «Не получилось. Проверьте соединение
  и попробуйте ещё раз.». The page's buttons are disabled while a revoke runs.
  A revoke ends the app's sessions and refresh tokens, never a row; the
  database refuses its unexpired access token on its next request
  (`META.md` section 3). Named difference from «Способы входа»: a provider's
  «Отключить» has no confirm, because the reader connects it again here.

### Connect an app

`#/connect/<id>` (`ROUTES.md`, "Connect an app"), drawn by `ConnectPage.svelte`
in a build with sign-in configured: the consent page of the Supabase OAuth
2.1 server. An app or AI assistant that the reader adds sends them here to
allow or refuse its access to the account.

- The title «Подключение приложения» / "Connect an app" in every state but
  the expired one. **Signed out**: the lead «Войдите, чтобы ответить на запрос
  приложения.» / "Sign in to answer the app's request." and the account page's
  sign-in panel; the sign-in returns to the same `#/connect/<id>`.
  **Loading**: the title and «Загружаем...». **A failed read**: the title,
  «Не получилось загрузить запрос на подключение.» / "Could not load the
  connection request." and a primary «Повторить» (rule 6).
- **The request**: the lead «Приложение просит доступ к вашему аккаунту на этом
  сайте.» / "An app asks for access to your account on this site.", then one
  primary panel at the passage measure: the client's own name (`--t-title`,
  wrapping) and «После ответа вы вернётесь на <host>» / "After your answer you
  go back to <host>" with the host of the address the answer goes to (an
  `https` host, any other address as given with its scheme: `cursor://...`,
  `http://127.0.0.1:<port>`); «Аккаунт» / "Account" with the session line
  (the email in bold, the provider's logo, «через <provider>»); «Приложение
  сможет» / "The app can" with five lines:
  «читать, менять и удалять ваши списки, их позиции и ссылки на них, отвечать
  на запросы игроков;», «читать, менять и удалять ваши предметы, источники,
  комплекты и карты правил, загружать и убирать их картинки;», «сохранять себе
  чужие списки по ссылке и отправлять их владельцам запросы;», «импортировать
  и скачивать ваши файлы списков и предметов, создавать наборы для печати;»,
  «видеть почту и имя вашего аккаунта.» (an access token carries them,
  measured 2026-11-13), and the cascade hint «Удаление списка закрывает его
  ссылки и запросы игроков по нему; удаление предмета убирает его из всех
  списков, где он есть, и удаляет его картинку. Вернуть удалённое нельзя.»;
  «Не сможет» / "It cannot": «менять ваш пароль, почту и способы входа,
  подключать другие приложения, удалять аккаунт и менять настройки
  отображения.»; «Разрешить» (primary) and «Отказать» (ghost) at the bottom of
  the card; then «Отключить приложение можно в любой момент на странице
  «Аккаунт», в разделе «Подключённые приложения».». No client logo is drawn
  (a third-party picture on an account page). The «Не сможет» line assumes
  Supabase Auth's fix that refuses a client token on those endpoints; the
  probes proved it on the hosted test project on 2026-11-17
  (`.claude/README.md`, "Supabase configuration").
- «Разрешить» and «Отказать» disable both buttons («Разрешить» reads
  «Разрешаем...» / "Allowing...") and leave for the address Auth answers
  (the client's redirect with a code, or with `access_denied`). A failed
  answer keeps the card, enables the buttons and toasts «Не получилось.
  Проверьте соединение и попробуйте ещё раз.». A request already answered
  leaves for its address with no card drawn.
- **Expired** (rule 7 departure: the cause is the title): «Запрос на
  подключение устарел» / "This connection request has expired", «Начните
  подключение заново в приложении.» and «На главную», for an id of another
  shape, no id, an id Auth does not hold, a project whose OAuth server is
  off, and a page another page frames (the host also answers
  `frame-ancestors 'none'` and `X-Frame-Options: DENY` on every page,
  `CONTRACTS.md` section 1). A build with no sign-in configured draws the
  not-found page.
- The page has no input: no keyboard case beyond the two buttons; nothing is
  sticky.

## Chrome

- The page column is the window less 16 px a side, up to 1440 px, and centered above that
  (DESIGN.md, "Layout"). 320 px is the narrowest width a page is built for.
- A lone number field fills its column up to 480 px (the roll pane, the phone settings
  panel); a field in a row with its button keeps its content width, and the alt roll's
  two die counters fill their blocks (DESIGN.md "Components", "The Stepper Rule"). In each
  box the value sits at the center, «-» at the left edge and «+» at the right edge
  (owner, 2026-11-05).
- Language switch, the jobs, skip link, the second skip link «К результатам» / "Skip to
  results" on `/tables/*` and `/search` (it focuses the first control of the first row), starting-section pin (twenty sections
  pin as their own hash; `#/tables` pins as whichever table is on screen;
  «Хоумбрю» pins `#/homebrew` from any tab once its items are read; never a
  record or a list).
- Focusing the skip link moves focus straight to `#main` and never touches
  the address bar - the browser's own fragment jump would add `#main` to the
  address and a history entry. While
  focused it is a gold plate pinned over the page's top-left corner, matching
  the live app rather than a gray chip that pushed the header down while
  focused.
- **Pages out of the first load.** The account, connect, lists, list, homebrew and editor
  pages and the print page load apart from the first visit. While one loads, its fixed
  heading stands over «Загружаем...»; a list's address draws no heading until its name is
  known. A failure says «Не получилось загрузить страницу.» / "Could not load the page."
  with «Повторить», under «Список не загрузился» at a list's address. Once a reader is
  signed in, both chunks load in the background, so the next page draws at once, also with
  no connection; a failure there says nothing and does not count (below). A signed-out
  reader loads a page only when it opens.
- **A tab older than the deploy.** A lazy chunk (an account page, the crop dialog, the
  homebrew import, the zip of an import, the two downloads, the account client) that fails
  to load while the browser reports a connection counts; a failure while offline does not, so the connection
  line stays true. The first counted failure keeps the place's own line with «Повторить»
  (one failure can be a dropped connection). The second one in a page load says the code is
  stale, most likely because a deploy removed the file: the page, the crop field and the
  import panel draw «Вышла новая версия - обновите страницу.» / "A new version is out -
  reload the page." with «Обновить страницу» / "Reload the page" in the same place; the downloads, the zip and
  the account client say it as an action toast. The press asks the editor's leave question
  as any navigation does, and for a held draft its editor has not taken, then reloads; the browser's own unsaved-changes prompts still ask
  (`docs/decisions/2026-12-17-a-second-failed-chunk-load-says-a-new-version-is-out.md`).
  An account client that did not load signs nobody in and is read again on the next 45 s
  tick while the tab is in sight, when the tab is shown again and when the connection
  returns; a reader with no stored session and no provider return never loads it until a
  call needs it (`docs/specs/STATE.md`). Every failed load of the account client counts,
  whichever call started it («Войти», a share or item page, another tab's sign-in, a
  re-read); its stale toast shows once per page load, and again at each failed «Войти»
  press, which then says no connection toast.
- **Where a navigation lands.** A page a link or a job opens (a record's page link, a header
  job, a card) starts at the top of the window; a row or section anchor in the address scrolls
  to its target instead. Back, Forward and a reload keep the browser's own scroll restore, and
  a Back puts the focus on the row of the record that was left (`[data-row]`, kept in memory
  for the session; the row of an open record dialog counts, another row only while it is in
  the window), else on `#main`. That Back waits
  until the rows are drawn, and brings a row the restore left outside the window to its
  middle, unless the reader scrolled or pressed a key in the meantime. `/search` focuses its box only when a link or a job opened it. A record dialog
  opening, a filter pick and a language switch are not navigations and keep the page where it
  is.
- **Back** closes the top dialog or sheet (a record dialog, a filter, picker or preview sheet,
  the crop dialog) and does not leave the page; menus and popovers close on Escape only. A
  navigation from a dialog replaces its entry, so Back returns to the page under it. The same
  holds for the filter sheet that a list's filter link opens on arrival. After a
  reload with a dialog open one Back press does nothing. A page scrolled under an open dialog
  returns to the offset of the open when the dialog closes (a filter picked in the sheet
  puts it at the rows' start again)
  (`docs/decisions/2026-12-24-back-closes-the-top-dialog-through-one-history-entry.md`).
- **Result counts.** While a search or a filter narrows a page, a visually hidden status says
  «Показано N из M» or «Ничего не найдено» 800 ms after the last change, also inside the open
  filter sheet; the value the page arrives with is not said. Own items that load after their
  page change the count, and that count is said.
- **Search text.** A search box keeps its text in tab memory until a reload, per page; the empty
  text, «Сбросить всё», «Очистить поиск», a new list and a new own item (made in the editor or
  in a list) empty it. A followed link to a table address with a row or section anchor, or with
  a filter, drops that table's text; Back, Forward and a source chip of «Свои предметы» keep
  it. A session end, or another user, drops the texts of the reader's own lists and items.
- **Escape.** It undoes the last layer a person opened: it closes an open menu, popover,
  sheet or dialog and does nothing else on that press. With no layer open, in a selection it
  clears the ticks («Выбрано: 0», the focus kept); at 0 ticks the next Escape leaves the
  selection mode on the pages that have one (the catalog, `/search`, `/lists`, a list, «Хоумбрю»)
  and puts the focus on «Выбрать»; the shared page's mode returns the focus to «Взять
  предметы». A
  text field that holds text takes its own Escape first. Up to 760 px an open «Настроить»
  folds on Escape while the focus is on it or inside it, and the focus stays on «Настроить».
- Text fields are 16 px up to 600 px, so a phone does not zoom the page on focus (the list
  rows' position, price and quantity, the note boxes, «Взять», the add-to-list menu's search
  and new-list name).
- Chips and segmented switches expose their on/off state as `aria-pressed` -
  the money chips and the two view switches (tables list/grid, print color/
  black-and-white) gained it in the rewrite, where the live app wrote
  nothing for the money chips and `aria-current="true"` for the menu chips.
- Help panels behind «Справка» / "Help" per section, or the panel's own name,
  folded by default, fold state remembered for the session only. From 761 px the
  button beside the H1 shows its label after a `?`; up to 760 px the page head draws
  no help button: the help is an item of «Ещё». On the roll pages and the catalog
  the `h1` is read there,
  not drawn; `/lists` has no help; `/homebrew` has no help, and its `h1` is read,
  not drawn, once its items are read. The editor's heading is the breadcrumb row.
  An open panel is as wide as its text (DESIGN.md, "The Measure Rule").
- Up to 600 px, and at every width on a device whose main input is touch
  (`pointer: coarse`), every control a person presses is a thumb target of at least
  44x44 px (DESIGN.md, "The Phone-First Rule"). A mouse from 601 px keeps the dense
  sizes.
- The pin is an item of «Ещё» at every width, on the roll
  pages, the catalog, `/homebrew`, `/search` and `/lists`. It reads «Открывать при запуске» /
  "Open on start" with the home icon; pinned it reads «Открывается при запуске» / "Opens on
  start" with the check. `/roll/std` is the start page while nothing is pinned, so it offers
  the pin only while another page is pinned, and a head whose «Ещё» would then be empty draws
  none. A signed-out reader gets no pin on `/lists` and `/tables/homebrew`, which need a
  sign-in; a session not yet read still offers it.
- **The error page** (`ErrorPage`, DESIGN.md "Error page"): every page-level
  failure draws its cause as the `h1`, one sentence and its actions with the
  primary first, no icon and no plate; a status region says the title once
  after the page arrives. Three titles are jokes (`nowhereTitle`, `notFound`,
  `shareGone`): the sentence under them holds the cause, and the status region says
  both. The pages: the not-found page of an address this
  build reads but draws nothing for (an old list link, `#/account`, `#/lists`,
  `#/lists/<id>`, `#/p/<id>`, `#/homebrew` and `#/tables/homebrew` with no sign-in;
  «Следопыт потерял след» / "The Ranger lost the trail", the address in
  code cut at 80 characters, «На главную» and «Открыть таблицы»); the retired
  print link; a failed `#/p/` read; the editor's missing item («Плут успел
  раньше», «К моим предметам»); a page that threw («Провал со Страхом: на этой
  странице что-то пошло не так.», the message, «Обновить страницу»); and the record pages of
  "Records": the not-found page and a failed read (an item lost while its
  page is open is said once, by that page's own region).
- A removal the app can write back (an entry, its notes, a reprice) toasts with
  an undo, «Вернуть»; a server delete that cannot be undone (an
  account list, an own item, a source, a section, a card) asks the browser's
  confirm first and its toast offers none. A toast that offers an
  undo moves focus to its button, so the keyboard reaches it within the
  7000 ms it lasts; a toast with no action never takes focus. When the toast
  goes with focus still in it, focus returns to the element it came from, or
  to the main landmark when that element left with the action (a removed
  row). While a record dialog is open the toast is drawn inside it, so it
  takes focus and answers a click there; with the element focus came from
  gone, focus returns to the dialog's close button. Closing the dialog while
  an undo is on offer leaves the toast on the page for the rest of its time.
  A language switch while a toast is up redraws its text and its button in
  the new language, keeps its time left and moves no focus. A toast whose
  action is a link («Изменить» after «Добавить свой предмет») lasts 7000 ms too,
  never takes focus and opens its page in a new tab. A plain toast lasts 4000 ms, an
  error toast and a toast with an action 7000 ms, and a toast whose text holds an email
  address or more than 80 characters in either language 10000 ms (owner, 2026-11-05;
  DESIGN.md, "The Reading Time Rule"). Every toast pauses its clock while a pointer or a
  finger is on it or the person has moved focus into it, and runs on with the time it
  had left; the focus an undo toast takes itself does not pause it.
  An error toast or a toast with an action keeps its place for its time: a
  later plain toast waits and shows when it ends - its timer, its close or its
  action - for its own class's time (one waits; a newer plain toast takes its
  place); a later error or action toast replaces it at once (owner,
  2026-10-08). The press of a write that can be retried (an import, a homebrew bulk
  delete or move, a homebrew item or card save, a card delete, a list create on `#/lists`
  or in the add-to-list menu) first closes a shown
  error toast, so the answer of a retry shows at once. The new-request toast ("Purchase requests: the owner") is
  the lowest: an action toast whose button («Открыть» / «Показать») moves
  to a page of the app and never takes focus; it waits behind any other
  toast, a plain one too, and displaces nothing; any later toast, a plain
  one too, replaces it when it shows, and a later plain toast that has to
  wait takes the waiting slot from it; it is then dropped (the title count
  keeps it). Pressed inside the record dialog, its button closes the
  dialog first. With its button gone and no control taking the focus, the
  focus goes to the main landmark. When a later toast replaces a link or a
  move toast that held the focus, the focus returns to the element it came
  from, else to the main landmark (inside the record dialog, its close
  button).
- The toast is a plate: `--surface` with a 1px `--muted2` border, `--txt`
  text, the Float shadow and `--r` corners, at most the window's width less
  16 px a side and the line measure, 26 px off the bottom and 26 px above the selection
  bar, a dock, the editor's bar or the job bar while one shows; inside a modal up to
  760 px, and in a window of 480 px of height or less, 26 px above the record dialog's dock or
  the sheet's foot;
  while an open menu or popover reaches into the bottom 80 px of the window, the toast's
  bottom rises to 8 px above the overlay's top (`--overlay-clear`). The element carries
  `role` (`status`, `alert` for an error) and `aria-live` at all times; an idle toast
  stays in the accessibility tree as a clipped 1px box that draws nothing. After a press
  on a job the page's toast region says the page's name for a second. Its action button is `--surface2` with a
  `--line2` border. The error toast takes the Alarm Red fill (`--danger`) with
  dark ink (`--ink-on-gold`, about 5.6:1). No toast is gold.
- The footer carries, on every page, the sources, the credit of the Russian
  text and the not-affiliated line (`dict.ts`'s `footBefore`), then the full
  DPCGL license notice (`LICENSE_NOTICE`): English in both languages, in an
  element with `lang="en"`. `tests/derived.js` holds each sentence to its other
  copies. The text is folded in a native `<details>`: its `<summary>` is one line,
  «Daggerheart © Darrington Press - DPCGL - Источники и лицензия» /
  "Daggerheart © Darrington Press - DPCGL - Sources and license"
  (`footSummary`). A click or Enter opens it; the summary takes the global
  focus ring. DPCGL clause 4.1 asks for the notice in the shared material
  and sets no visibility rule (checked against the license of 2026-08-26); the
  community content logo of clause 4.2 is for commercial sharing only.
- A footer nav row above the license notice links the site's static pages
  (`META.md` section 9, "Static pages"), on every page, in this order:
  «Установить как приложение» / "Install as an app",
  «Конфиденциальность» / "Privacy", «Условия использования» / "Terms of
  use", «ИИ-ассистенты» / "AI assistants" (the user page of the MCP endpoint)
  and "API" (the developer page). Every link opens the copy of the page in the language on screen:
  `pages/<id>.html` in Russian, `pages/en/<id>.html` in English
  (`AppState.pagesDir`). The install link is left out inside the
  installed app (`display-mode: standalone`, or iOS
  `navigator.standalone`), where the step is done; the other four links
  are always drawn.
- Each site page links back to the app at its top and its bottom and
  returns to the screen the reader left (`META.md` section 9, "Static
  pages").
- The account control sits 8px after the language switch, in a build with
  sign-in configured only, and only once the session is known (a signed-in
  reader never sees «Войти» flash), on `Seg`'s track. Signed out it is a
  link to `#/account`: the person icon and «Войти» / "Sign in", the label
  visible at every width. Signed in it is a menu button, 38px tall (44px on
  touch and up to 600px): the email's first letter in a circle (the icon when there
  is no email), then a chevron, named «Аккаунт: <email>» / "Account: <email>",
  with `aria-haspopup="menu"` and `aria-expanded`. Either one carries the gold
  ring and `aria-current="page"` on `#/account`. The button also carries the
  ring while its menu is open. A build with no sign-in draws no control at
  all.
- **The overlay rule.** A menu or a popover (the account menu, «Ещё», the add-to-list
  popover) is a `popover="manual"` box in the top layer. It is placed by the window's
  room around its control: down where the room below holds it, else up, else on the
  larger side with its own scroll; its right edge is the control's (the add-to-list
  popover of a record's or a result's row, its left edge), and it keeps a 16 px gutter at
  each window edge. The room excludes, outside a dialog, the shown page header, the selection
  bar, a dock and the job bar. It follows its control while the page or the dialog's card
  scrolls, and re-places itself on a resize and on the on-screen keyboard. Opening one
  never scrolls the page or a dialog's card: the first item takes the focus with
  `preventScroll`, and a close returns the focus to the control with `preventScroll`
  while the control is in the window. A control in the sticky header, the editor's bar, a
  dock or the job bar keeps the page where it is on a focus (a negative `scroll-margin` that
  cancels the page's `scroll-padding`).
- The account menu «Меню аккаунта» / "Account menu" opens under the
  signed-in control, right-aligned, and holds «Аккаунт» /
  "Account" (`#/account`) and, after a rule, «Выйти» / "Sign
  out", which signs out as the account page's
  «Выйти» does and says «Вы вышли из аккаунта.» (from an account list's
  page the address becomes `#/lists`). The first item takes the focus; Up
  and Down move with wrap-around, Home and End go to the ends. Escape
  closes it and returns the focus to the control; a choice, a click outside
  the menu and the control, focus moving elsewhere, a navigation or a
  change of user close it. A second press on the control closes it. An
  item is 44px tall on touch and at 600px and below.
- The brand is the vault-die mark and the wordmark «Лут» in Russian, «Loot» in
  English, over «DAGGERHEART»; the wordmark follows the language in the header
  only (the tab title, the manifest and `en/index.html` keep their names).
- The navigation draws five jobs, each a link with its icon and its label: «Бросок» /
  "Roll" (the die), «Таблицы» / "Tables" (the table), «Поиск» / "Search" (the magnifier)
  «Списки» / "Lists" (the list) and «Хоумбрю» / "Homebrew" (the
  wrench; `docs/decisions/2026-12-30-own-items-are-the-fifth-job-homebrew.md`), signed in or
  out. A build with no sign-in draws the first three. «Списки»
  shows the number of new purchase requests, none at zero and «99+» past 99; a hidden text
  says the real number, «новых запросов: N» / "new requests: N". «Бросок» opens the last roll section of
  the tab, else the pinned start section when it is a roll section, else
  `#/roll/std`. The lit job carries `aria-current="page"`, gold text and the
  gold line: «Бросок» on the eighteen roll sections, «Таблицы» on every table,
  «Поиск» on search, «Списки» on the lists and a list page, «Хоумбрю» on its tabs and
  the editor; signed out `/homebrew` draws the sign-in plate. No job is lit on a record, an item, a print sheet, a share
  link or the account page. A label never gives way to an icon: from 761 to 899 px the five
  jobs draw no icons.
- The header is one row, 63 px tall: the brand, the jobs from 761 px, the language switch
  and the account control. At 340 px and below, or 21.25em (a larger text size moves the
  edge up), the brand draws no «DAGGERHEART», so the row holds at 320 px in both languages,
  signed in and out.
- Up to 760 px the jobs are a bar fixed to the window's bottom, one row at 320 px too,
  with the icon over the label (a label that does not fit, at a large text size, takes a
  second row and is never cut), about 57 px and the safe area. The bar is not drawn while a
  selection bar, a record's dock, the print dock or the editor's bar shows, so a phone
  draws one bar; on a record, the print page and the editor the brand link and Back are the
  way out. The footer ends above it. It stays on a scroll down.
- Up to 760 px, and at every width in a window of 480 px of height or less, the whole
  header leaves on a scroll down and returns on a scroll
  up, on every page, past a 10 px dead zone; in the short window the job bar goes and comes
  with it. In the short window the header is also out of view while a text field of the
  page has the focus. It stays at the top of the page, on a
  short page, after a navigation and while a menu, a sheet, a dialog, a text field
  or a drag owns the page; a keyboard focus inside it, or inside the job bar, brings it back. A focused control and
  a linked target stop clear of its full height, so a Tab never lands under it.
- The eighteen roll sections draw the picker row up to 760 px: the first row of `main`,
  8 px under the header, 40 px tall, 44 px on touch (DESIGN.md, "The Head Order Rule"). It holds the
  mode picker, named «Режим броска: <имя>» / "Roll mode: <name>", which reads the page's
  name (one or two lines, no book line, `aria-haspopup="dialog"`, `data-section` the
  section's canonical key, no `aria-current`), and «Ещё» last; the picker takes the free
  width, so «Ещё» holds still on a switch. The row holds no tool, because «Настроить»
  belongs to the results line (a departure from the tables' row, which holds the view
  switch). On a page with no data the row draws the picker and «Ещё». From 761 px the
  same four controls are the links of the page head, after the `h1` «Бросок» / "Roll":
  «Обычные правила» / "Standard rules", «Альтернативные таблицы» / "Alternate tables",
  «Вся база» / "Whole catalog" (the pages' names) and the button «Дополнения ▾» /
  "Supplements ▾", which on a
  supplement page shows that supplement's name. The lit control takes the current place's
  gold underline and `aria-current="page"`; each carries `data-section`.
- The picker, and from 761 px the «Дополнения» button, opens the mode sheet: a `Sheet`
  titled «Бросок» / "Roll", with «Закрыть» / "Close", the links «Обычные правила»,
  «Альтернативные таблицы» and «Вся база», the caption «Дополнения» / "Supplements" and the fifteen
  supplements in table order. A row is 44 px, the open one gold with
  `aria-current="page"`, and the body scrolls at a short window (at 360x640 the list is
  taller than the sheet) with the open row in view. A press opens the mode and closes the
  sheet; Escape and «Закрыть» close it and return the focus to the control that opened it
  (rule 20). Two taps lead from Core rules to the alternate tables on a phone. The sheet is
  centered from 761 px.
- Under `prefers-reduced-motion: reduce` every transition and animation stops
  moving and waits out no delay - a blanket kill (`tokens.css`), not the live
  app's own two named exceptions - including the table page's scroll to a
  linked row or section, which jumps instead of easing (`Env.motion`: a
  call-site `behavior` is out of CSS's reach), and the header's slide, which
  then appears at once.
- Every focusable control gets the same gold keyboard-focus ring, at the
  control's own border-radius where a component sets one and `--r-sm`
  otherwise (a scoped rule always outranks the unscoped global one - `.seg
  button`'s 999px is untouched) - a global rule (`tokens.css`) rather than
  the live app's closed list of 18 selectors at an 8px radius, with
  everything outside that list falling back to the browser's own outline.
  Broader coverage was the owner's call. A text field, a select, a number box and
  a quantity group show the same ring on focus, also from a mouse, and also under
  forced colors. Every disabled control has one opacity.
- Under 301 px (200% zoom on a 360 px phone) the job bar and the header's right
  group wrap to more rows, and no control leaves the window.
- Headings and the names of record cards draw in Source Serif 4
  (`@fontsource/source-serif-4`, weight 600, with Cyrillic), self-hosted as the UI face is;
  Georgia draws them until it arrives
  (`docs/decisions/2026-12-25-the-page-is-darker-and-names-draw-in-source-serif-4.md`).
- The UI face is self-hosted: Source Sans 3 from
  `@fontsource-variable/source-sans-3` (variable, upright and italic, with
  Cyrillic), imported in `main.ts` and served from the build's own
  `/assets/`, so the app draws the same glyphs on a machine without the face
  installed. The weights in use (540 to 680) render as authored on the
  variable face. `font-display: swap` draws the system stack until a file
  arrives; no font comes from another origin. The print card takes the same
  face and fits again once it has loaded ("Print"; owner, 2026-10-23 and
  2026-10-29;
  `docs/decisions/2026-10-29-the-ui-font-is-source-sans-3-self-hosted.md`).

### Consistency rules

The signed-in pages follow one set of rules; a new screen or string follows
them too, and a departure is named here
(`docs/decisions/2026-10-02-the-signed-in-pages-follow-one-set-of.md`).
Each rule keeps its number: a review cites it by number.

- **1. Counters**: a limited collection shows «N <plural> из M» / "N
  <plural> of M" in one place: the count line at the head of `#/lists`'
  collection («3 списка из 50»), an account list's sub («10 позиций из 100 · Сохранено»), the Items
  tab's «3 предмета из 100» (the tool row from 761 px, the picker's sheet up to
  760 px), the Sources tab's «2 источника из 20», the Sets
  tab's «1 комплект · 2 карты из 100», the Rules tab's «1 карта правил · 2
  карты из 100» and a source's row («4 раздела из 30»). The limit comes
  from `my_limit()`, read with the account's first read, and again only after
  a limit read that failed; a refusal's own limit replaces it; a limit raised
  while the page is open shows after the next page load. With no limit known
  the plural shows alone («3
  списка»). With a known limit the count shows at zero too («0 списков из
  50»); a count inside a row shows from one. The heading never repeats in
  the count. A counter sits at the head of the collection it counts: above
  its strip, or in its fold's summary (owner, 2026-10-02). Departure: while a
  search or a filter narrows a list page, its count reads «Показано N из M» in
  the same place, so no extra line pushes the rows down (owner, 2026-11-03).
- **2. Failures**: a failed account read or write says «Не получилось
  <глагол>. Проверьте соединение и попробуйте ещё раз.» / "Could not <verb>.
  Check the connection and try again."; a load line says «Не получилось
  загрузить <что>.» / "Could not load <what>." with «Повторить». Clipboard
  and browser storage failures are outside this rule. Departure: the account
  page's «Не получилось. Проверьте соединение и попробуйте ещё раз.» / "That
  did not work. ..." (`accountFailed`) has no verb: one line serves the
  sign-out, the disconnect, the deletion and the file downloads ("Account"). Departure: the
  session-end line «Вы вышли из аккаунта - войдите, чтобы сохранить
  изменения.» / "You were signed out - sign in to save your changes."
  (`sessionEnded`) names the cause and the sign-in, not the connection: a
  new connection does not save the held edits ("Account and browser
  lists"). Departure: the stale line «Вышла новая версия - обновите
  страницу.» / "A new version is out - reload the page." (`newVersion`) with
  «Обновить страницу» names the cause and the reload, not the connection: a
  second chunk failure while online is most likely a deploy ("Chrome"). Departure: the lines of a failed save, create, send or
  picture upload open with «Провал с Надеждой» / "Failure with Hope" and say what was not
  done (`hbSaveNetwork`, `quickFailed`, `requestNetwork`, `hbArtUploadFailed`;
  `docs/specs/I18N.md`, "Daggerheart voice").
- **3. Delete confirms**: a delete that cannot be undone ends its confirm
  with «Отменить удаление нельзя.» / "This cannot be undone.", after its
  consequence sentence («Его 3 предмета останутся без источника.»). Departure:
  the account delete asks for the typed word instead of the browser's
  confirm; its hint says what goes at once, that an encrypted backup keeps the
  data for up to 30 more days, and that copies others saved stay with them, and its
  confirm lists what goes («Будут удалены:») and ends in the one filled danger
  button.
- **4. One name**: the job or the tab, the page heading and the tab title name a page
  the same way: `#/lists` is «Списки» / "Lists" in the job, the heading,
  the tab title, the start-section option and the buttons to it, and `#/homebrew` is «Хоумбрю» /
  "Homebrew" in the same places; `/roll/alt` is
  «Альтернативные таблицы» / "Alternate tables" in the lit mode, the tab title
  and the start-section option; `/roll/catalog` is «Вся база» / "Whole catalog" in the mode,
  the sheet row, the tab title and the start-section option. The lit mode reads its page's
  name. Departures: the
  eighteen roll pages and `/tables/*` are headed by their job, «Бросок» / "Roll" and
  «Таблицы» / "Tables", and the lit mode or tab names the page; the menu button
  «Дополнения» / "Supplements" names the fifteen supplement pages as one group and
  shows the open supplement's name from 761 px; up to 760 px the roll picker reads the
  page's name and has no group button.
- **5. Toasts**: a create says «<Что> «%s» создан(а)» / "<What> "%s"
  created", an update «Сохранено: «%s»» / "Saved: "%s"", a delete «<Что>
  «%s» удалён(а)» / "<What> "%s" deleted"; a rename is silent. A bulk write
  says «<Причастие> предметов: N» / "Items <verb>: N" («Удалено предметов:
  N», «Импортировано предметов: N», «Перемещено предметов: N»), an import
  adding its other counts after a comma when not zero. Departure: «Сохранить
  себе» of an item says «Предмет «%s» сохранён в «Хоумбрю»» (and the
  relinked form), not «создан»: the toast repeats the word of the button the
  reader pressed. Departures for «Только для мастера» entries (owner,
  2026-10-06): the row's eye has no toast, as an entry field (the note
  button, the quantity); the bar's bulk toasts say «Скрыто от игроков: N» /
  «Показано игрокам: N», the bar's verbs, not «<Причастие> предметов: N». Departure: a
  lists import that skipped nothing opens its toast with «Критический успех!» /
  "Critical success!" (`docs/specs/I18N.md`, "Daggerheart voice").
- **6. Load states**: one `LoadState`: «Загружаем...» / "Loading..."
  (`role="status"`); a failure line (`role="alert"`) with «Повторить» /
  "Retry": primary where the failure replaces the page and its title says so
  («Список не загрузился» / "The list did not load"), small everywhere else:
  the requests panel's slot on an account list's page, and an account list's
  address while the account or the list's entries are read (no heading: the
  list's name is the heading, as on `#/s/`). A failed `#/p/` read is the
  primary kind: the error page «Набор не загрузился». A lazy chunk (a page, the crop
  dialog, the homebrew import) says its own line, then the new-version line ("Chrome",
  "A tab older than the deploy"): small under a fixed heading, primary at a list's address.
- **7. Headings**: a page with a fixed heading draws it in every state,
  loading and failed included. Departure: an error page (`ErrorPage`, "Chrome")
  draws its cause as the `h1` («Набор не загрузился», «Провал со Страхом: на этой
  странице что-то пошло не так.»; `nowhereTitle`, `notFound` and `shareGone` are jokes, the
  sentence under them holds the cause and the status region says both), and the page's name
  stays in the tab title; a page draws exactly one `h1`.
- **8. Create**: a button that opens a create form reads «Новый <noun>» /
  "New <noun>" with the plus icon («Новый предмет», «Новый источник»,
  «Новый раздел», «Новый комплект», «Новая карта правил»); the form's
  submit reads «Создать» / "Create" (a card form «Создать комплект» /
  «Создать карту»); a select option reads «+ Новый <noun>...». Departures:
  the add-to-list menu's «Новый список» is a row-sized button with the plus icon
  under a separator, not a full button; and
  the row «Добавить свой предмет» / "Add your own item" after an account list's entries (plus
  icon), whose panel's submit reads «Добавить в список» / "Add to list", because
  the short «В список» says nothing on a submit:
  one press makes the item and adds it to the list
  (`docs/decisions/2026-09-30-a-list-page-makes-a-plain-homebrew-item-in-one-press.md`);
  and the homebrew import's «Куда» option «Новый источник «<name>»», which
  names the source the press makes from the file, so it carries the name and
  no «+» (its custom option is the rule's «+ Новый источник...»). The item editor submits
  a new item with «Сохранить», not «Создать».
- **9. The primary action** is the first control under the lead, before any
  management panel. Departures: the Items tab of «Хоумбрю» and `/lists`
  draw their primary in the head; from 761 px the import is the last control before
  «Выбрать» in the collection's tool row on `/lists` and on every tab of «Хоумбрю»,
  40 px tall as «Выбрать», and an item of the head's «Ещё» up to 760 px (owner, 2026-11-06);
  the group follows the search box and the count where the row has a box, and ends the row
  where it has none (DESIGN.md, "The Field Measure Rule"); on the other tabs the create button is the
  first control under the tab row; an account list's page makes an own
  item from the row after its entries; the print page `#/p/<id>` draws
  «Назад» and its heading on one row, then from 761 px «Напечатать» first in
  the row under them, and up to 760 px in a bottom dock, as the item editor's
  bar.
- **10. Undo**: a removal the app can write back offers «Вернуть» / "Undo"
  in its toast (a member's «Убрать» on the Sets and Rules tabs too); a server
  delete that cannot be undone asks the browser's confirm first and offers no
  undo. The homebrew import's «Обновить» asks
  too and ends «Отменить нельзя.» / "This cannot be undone.", not the
  delete confirms' words, since nothing is deleted.
- **11. Cancel and close**: «Отмена» / "Cancel" discards what was typed;
  «Закрыть» / "Close" folds a panel and keeps what it holds; a read-only
  panel or dialog says «Закрыть». A toggle with a caret folds its panel the
  same way: the homebrew import's toggle drops the file as «Отмена» does,
  the bulk move's sheet says «Отмена», which discards the chosen place.
- **12. Folds**: a fold that names a group keeps its name and turns its
  caret («Решённые в этот раз (2)», a card's fold on the Sets tab «Комплект
  Ольхи»); a fold that shows
  the rest of a cut list reads «и ещё N ...» / "and N more ..." closed and
  «свернуть» / "show less" open, one button both ways, so the focus stays
  on it (`FoldButton`). Departure: the fold of a cut note reads «Показать полностью» /
  "Show in full", not «и ещё N», because a note is cut text, not a cut list. The source chips of `#/tables/homebrew` (past 12), a
  source's sections and a card's members (past 20) fold too.
- **13. Capped text**: a field takes no more than the database keeps
  (`maxlength` from the validator's constant); a form's multi-line box shows
  «N / M» past five sixths of its cap. `maxlength` counts UTF-16 units and
  the database code points, so a text of astral characters stops early,
  never past the cap. Departure: the list notes stop at 4000 with no
  counter.
- **14. Text**: every string has RU and EN with the same facts and both
  plural sets; ASCII punctuation (` - `, not an em dash, and `1-2` for a
  range); «ёлочки» in Russian, straight quotes in English. Departure: the
  print card's list marker and its placeholder for an absent value are drawn
  dash glyphs.
- **15. Labels and help** (owner, 2026-10-02):
  (a) every field of a form has a visible label that names the thing in the
  game's own term, as `daggerheart.su` writes it («Порог Ощутимого урона»,
  «Характеристика»); a placeholder is an example, never the label; no help
  lives only in a hover `title`.
  (b) A field with several inputs labels each input («Порог Ощутимого
  урона» and «Порог Тяжелого урона» under «Пороги урона»; «Кость урона» and
  «Бонус к урону» under «Урон»).
  (c) A «?» next to the label shows a hint of one to three sentences under
  the label; it explains what the site does with the field or a constraint
  of the site, never a basic game term: a player knows the Daggerheart rules
  (owner, 2026-10-02) (the markup of the formatted text boxes that keep it, rule
  18). The item and card forms, the quick item and the list pages have none (owner,
  Q6.2, Q6-1 and Q9.1): a fact of the site they must state is a caption of (d). The «?» is a button named «Подсказка: <label>» / "Help:
  <label>" with `aria-expanded`; the hint is closed when the form opens. A
  self-explanatory field has no «?».
  (d) A line always visible under a field holds only what the person must
  know before typing or pressing: a limit («До 8 предметов.»), a format
  («Например: ...»), fields that go together, or what a press does at once («Комплект создаётся
  сразу...»); one short line.
  (e) A capped text follows rule 13.
  (f) An error under a field states the fix («Два целых числа от 1 до
  99.»); the summary at the top of a form names the field first («Пороги
  урона - ...»).
  Departures: the list page's heading input (the heading is its label); a
  row's position box and the add-to-list menu's new-list box (an
  `aria-label` in a row or a menu with no room for a caption); the search
  boxes (a search is no form field); the second set draws no hint, and a save
  names the fix in each field's line («Заполните все четыре поля или оставьте
  набор пустым»).
  (g) A row label that says its condition needs no question hint: the
  account's «Сообщать владельцу, что я беру» replaced the select's hint, and
  «Вид таблиц по умолчанию», «Цвет печати» and «Размер карты» replaced the Display
  section's lead line.
- **16. Long names**: a name of any allowed length wraps inside its box at
  360 px (`overflow-wrap: anywhere` on the list card, the page heading, the
  toast, the chip, the source and card rows and their count
  lines, the path line under a heading, the source tag, the set and craft
  lines of a card, and the form fields, whose grids take `minmax(0, 1fr)`, so a
  select's long option never widens them); nothing scrolls sideways. A toast takes up to the window's width less 16 px a side,
  so a long one stays a few lines high at the bottom of the window.
  Departure: an account list's name is a field inside its `h1` (rule 15) (owner,
  2026-10-22): up to 999 px an `<input>`, one line cut with an ellipsis while it has no
  focus; from 1000 px a field that wraps the whole name (owner,
  2026-11-06). `/s/` draws the same name on up to three lines: its first screen holds
  the rows. The `h1` also holds the name as
  visually hidden text. Departure: the catalog's count line
  cuts to one line with an ellipsis and its table picker to two lines, the full
  text still read (owner, 2026-10-29); a source tab wraps inside its box.
- **17. Handed-out links** (owner, 2026-10-14), on every page: a control
  that copies or sends a link hands out the preview host's link with its own
  card - an item, a shared list, a print set, a catalog table; a catalog
  record keeps its record path, `i/<id>?v=<v>`, whose app document carries the record's card. Excluded, each with its reason: a
  homebrew copy with no id (nothing to link); `#/tables/homebrew`, which draws
  no table, filter or section link (each reader sees only their own items); the
  Items tab's filter (its values are one account's keys; the address is the link).
  Departure: the share panel shows the path `/s/<token>` and copies the
  preview link.
  A page-level copy hands out the address bar, `?v` included (owner,
  2026-10-28; `ROUTES.md`, "Path form"); a part of a page with its own copy
  button and the record modal (the bar shows the page under it) may differ.
  This rule binds every page, not only the signed-in pages of the lead.
- **18. Formatted text boxes**: every box of formatted text ("Records",
  "Formatted text") is one control: the toolbar «Оформление: <поле>» /
  "Formatting: <field>" (one tab stop, the arrow keys move), the box, and a
  «?» on the label with the markup and the catalog style in three lines and
  "Markup counts toward the N characters.". Departure: the editor's «Описание», the
  card forms', the quick item's and the list notes' boxes have no «?» (owner, Q6.2, Q6-1
  and Q9.1). The buttons, by `aria-label`: «Жирный», «Курсив»
  (Ctrl+B / Cmd+B and Ctrl+I / Cmd+I in the box), «Список», «Нумерованный
  список», «Таблица» (wide fields only); each wraps or unwraps the
  selection, or prefixes the selected lines, and an edit past the cap does
  nothing and says «Достигнут предел в N знаков: правка не поместилась.» /
  "The field is at its limit of N characters: the edit did not fit." under
  the box (`role="alert"`, the danger text) until the text changes. Bold on an italic span and Italic on a bold span, the selection
  inside or around the stars, make `***...***`, and a second press restores
  the text; a selection that touches unequal or unrelated stars at one end
  gets no edit. «Просмотр» / "Preview" (pressed) draws the text in place of the
  box, the format buttons disabled, only where no rendered view sits beside
  the field (owner, 2026-10-14): the card forms, «Добавить свой предмет» and the list
  notes; the item form's card is its preview.
- **19. Warnings**: a line that tells about a risk and blocks nothing is a
  warning: the warning box (`NoticeBox`), a fact and an option in
  its words, never «Ошибка». The box is no live region: a box that appears
  while the page is open (the editor's clip warning, conflict and gone
  banners, the print bar's clip count) is said once by the
  page's status region (`StatusRegion`), mounted before it; a box drawn with
  the page needs none. The error look (`--danger`,
  `role="alert"`) is for a refusal (owner, 2026-10-14): the editor's summary
  «Не сохранено: ...» and both imports' refused-file boxes take it, the danger
  border and text with no fill. Departure: the print
  page's red deleted note keeps the error look: its cards are not on the sheet.
- **20. Focus after a control removes itself**: when a press removes the
  pressed control, or turns it off while its action runs, focus moves to the control that now holds its place in the
  same group, else the nearest one before it, else the group's lead control,
  else `#main`; no heading takes a `tabindex`. The cases: «Выйти» - the header's
  «Войти», or the account button when the sign-out is refused; «Сбросить всё»
  in an empty state - «Фильтры», else the search box, else `#main`; «Очистить поиск» of the
  own items' empty state - the search box;
  «Отмена» and «Создать» of the add-to-list menu - «Новый список»; a tier rung in the record
  dialog - the dialog's first enabled button; «Сообщить, что беру» and Escape on «В список»
  of a selection - «Все», or «Ещё» up to 760 px (the bar's «Отмена» at zero ticks); «Отмена» of the bar's print prompt -
  «Печать», or «Ещё» up to 760 px; «Скачать мои данные (ZIP)» - itself again; «Отключить»
  of a sign-in method - the row's «Подключить»;
  the catalog's «Сбросить» - the first «Все» of the column, or the sheet's
  «Закрыть»; its empty state's «Сбросить фильтры» - the first «Все», else
  «Фильтры», else `#main`; «Снять выделение» - «Выбрать», else `#main`;
  «Удалить (N)» on `#/lists` - «Выбрать все», or «Новый список» with no card
  left; a card's own «Удалить» - the next card's, the previous card's, «Новый
  список»; the homebrew «Удалить (N)» and a move - «Все» while ticks remain, then
  «Выбрать», else `#main`; a closed move, preview or tabs sheet - what opened it;
  «Импорт из файла» closed - the toggle in view, else «Ещё»; «Принять», «Принять
  доступное» and «Отклонить» - the first button of the request now at their
  place, of the one before it, the panel head, `#main`; a load line's
  «Повторить» when it leaves - the group's lead control («Новый список» on
  `#/lists`, the panel head in the requests panel), else `#main`; the save status
  «Повторить» when it leaves - the list «Ещё» on a list page, «Новый список» on `#/lists`
  (never the name field: a phone would open its keyboard), and back on «Повторить» when
  the retry fails; the list page's «Печать» - `#main` of the print page; an in-app
  navigation that takes the pressed link or button away with its page (a roll result's
  name, «На главную», «Открыть таблицы», «показать в таблице», a `/lists` card, a homebrew
  row, «Новый предмет», the editor's «Хоумбрю», a source name)
  - `#main`, unless the new page places the focus itself (the head's
  mode links, a dialog) or the arrival is a Back to a catalog, whose row of the left record
  takes it ("Chrome"); a navigation that keeps the pressed control keeps the focus; a row that
  another device removes while it holds the focus (a ticked row on an account list or the
  shared page) - the tick of the row now at its place, else the last row's, else the bar's
  «Снять выделение», and the count follows; on the
  homebrew tabs a source's «Удалить» - the next row's «Ещё», the one before,
  «Новый источник»; a section's «Удалить» - the next row's «Удалить», the one
  before, that source's «Новый раздел»; a card's «Удалить» - the next card's, the previous card's, the
  tab's create button; a member's «Убрать» - the next member's «Убрать», the
  one before, the card's «Добавить предмет»; a name field or a card form that
  closes, sent or cancelled - the button that opened it
  (`docs/decisions/2026-10-21-focus-moves-to-the-control-that-takes-the.md`).
  A list page: Enter in the name field or a typed position keeps the focus in that field,
  and «Вернуть» after a removal moves it to the restored row. Departure: the requests
  panel's head «Новое в списке (N)» has
  `tabindex="-1"`, a target for focus from script only («Скрыть» on the
  decided fold, the fallback after an answer or «Повторить», the
  new-request toast's «Открыть» / «Показать», "Lists"): it names the panel,
  not the page (owner, 2026-10-22).
- **21. Pick lists** (owner, 2026-12-31): a choice from a list is a native
  select. Where the engine can style it (Chrome, Edge, Safari 27) its popup is
  the app's menu panel, on every width, so the phone's own picker is not used
  there; elsewhere (Firefox) the popup is the engine's own. No gold marks the
  chosen option. «Источник», «Раздел» and «Комплект» turn into a button with
  the «В список» panel from 8 of the reader's entries (sources, sections of the
  source, catalog and own sets): a search box («Найти источник», «Найти раздел»,
  «Найти комплект»), the rows in the select's order with the chosen one marked,
  and the row that makes a new entry under a separator. The panel opens with the
  focus on the chosen row, else the first, never on the search box, so a phone
  keyboard stays closed (a departure from «В список», which moves no focus).
  ArrowUp, ArrowDown, Home and End move over the rows, and ArrowUp on the first
  row goes to the search box; from the search box ArrowDown goes to the first
  row and Enter takes the first match, or with a blank query picks nothing and
  keeps the panel open. A press on the field's label closes the panel. A pick and
  Escape close the panel and give the focus back to the button; a pick of the
  chosen entry changes nothing; Escape in a sheet closes the panel and not the
  sheet; a press outside and Tab out close it. An open panel stays a panel
  while its entries drop below 8. Fixed short choices (the damage die, the
  roll pages' pickers, the account settings) stay selects. A roll page's picker
  asks the width of its longest option, and the roll button beside it keeps one
  width for every part, so neither moves when the choice changes (owner,
  2026-12-31); in the two-column layout the button stands below the picker at its width, on
  every source. Up to 360 px the picker keeps the height of a two-line value. The catalog
  roll's button stands under its count, at the column's width, in both of its modes.
