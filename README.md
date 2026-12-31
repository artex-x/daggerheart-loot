# Daggerheart Loot Generator

*[Эта страница по-русски](README.ru.md)*

A loot generator for the Daggerheart tabletop RPG, in English and Russian. Roll
on any of the published loot tables, browse them in full, collect what you rolled
into a list, hand that list to your players as a single link, or print it as
cards.

**Open it: https://daggerheart-loot.pages.dev/**

The site installs as an app on a phone or a desktop; the guide is at
`pages/install.html` (Russian) and `pages/en/install.html` (English), linked
in the footer beside the privacy policy (`pages/privacy.html`) and the terms
of use (`pages/terms.html`).

An AI assistant can use the site through an MCP endpoint, and a program can use
its public read API: the guide for people is `pages/en/ai.html` (Russian:
`pages/ai.html`), the API reference `pages/en/developers.html` (Russian:
`pages/developers.html`), and both are linked in the footer.

1748 records in all - 947 items and consumables plus 801 pieces of equipment
(weapons, secondary weapons and armor) -
each with a name, a description, a stat line where it has one, and an
illustration. No tracking; signing in is optional, and without it nothing about
you reaches a server.

> **For AI agents.** The app renders on the client: fetching `index.html` gives
> you an empty page. A shared list's address `/s/<token>` holds a key, not the
> list; read the list through the read API or MCP that `llms.txt` describes. The
> readable data is separate -
> [`catalog-index.csv`](https://daggerheart-loot.pages.dev/catalog-index.csv)
> for selection,
> [`catalog.csv`](https://daggerheart-loot.pages.dev/catalog.csv) with
> the text, [`data.json`](https://daggerheart-loot.pages.dev/data.json)
> for full text, and
> [`llms.txt`](https://daggerheart-loot.pages.dev/llms.txt) for the URL
> grammar, the lists import file, and guidance on which set to draw from.

## Rolling

<img src="docs/img/screens/roll-en.webp" width="640" alt="The Core rules roll page with the result 37: four items and consumables from Core and from Hope &amp; Fear, each with a picture.">

| Mode | Input | Result |
|---|---|---|
| Core rules | 1-60, or a roll of 1d12 to 5d12 | up to 4 results: an item and a consumable, from Core and from Hope & Fear |
| Alternate tables | rarity + Hope Die + Fear Die | 4 results; on a critical success, a link to the table one rarity up |
| Wondrous Environments | 1-119 | 1 item |
| Dread GM Toolbox | 1-29 | 1 item |
| Vault of Ages | 1-144 | 1 item |
| The Dragon's Vault | 1-145 | 1 item |
| Arazo's Artifacts | 1-27 | 1 item |
| Community items | community + 1-10 | 1 item |
| Many Worlds Tavern | realm + a roll inside it (1-11 to 1-21) | 1 item |
| Pistolheart | 1-45 | 1 item |
| The Last Round Table | 1-26 | 1 item |
| Escape the Veiled Halls | 1-15 | 1 item |
| Fitzgibbon's Antiques & Oddities | 1-36 | 1 item |
| Formidable Flasks | family + 1-6 | 1 item |
| Mighty Treasures | 1-28 | 1 item |
| Grandam's Bags | 1-24 | 1 item |
| Bog Witch | 1-25 | 1 item |
| Whole catalog | a count 1-10, or 0-10 per type; tier, books, frames, own items | 0-50 results, no record or line twice |

Core and Hope & Fear are the same Nd12 roll against the same 1-60 table, so they
share one mode with a source switch. Rarity there only sets how many dice you
roll, so each button is labeled with both the dice count and the rarities that
count covers. Where a range is not a real die - 119 in Wondrous Environments, 29 in Dread GM Toolbox -
the button reads "Roll 1-N" instead of naming a die that does not exist.

The help of each mode explains it: how the Hope and Fear columns are laid out,
which rarity turns up where, and why the tiers are a recommendation rather than
a limit. From 761 px it is a labeled button in the page head; below that it is
an item of the "More" menu.

## Tables, search and filters

<img src="docs/img/screens/table-en.webp" width="640" alt="The weapons table, tier 1: a filter panel on the left and a list of weapons with pictures, stat lines and features.">

**Tables** holds every table in full, including the alternate ones and the three
equipment tables (weapons, secondary weapons, armor), each with its own search
box and a list/grid switch. **Search** covers all 1748 records at once - names,
descriptions and stat lines, in both languages.

Sections are addressable, and every heading has a copy-link button:

```
/tables/alt_item            the alternate item table
/tables/alt_item/rare       the same, at the "Rare - Tier 2-3" block
/tables/community_items/Seaborne  Seaborne items
/tables/other_frames/dark_heart  Frame items: equipment for the Dark Heart setting
```

Every table has a filter panel; where there is nothing to filter by, there is no
panel. Equipment filters by tier, class, source, trait, range, burden and upgrade
line; Vault of Ages by kind and tier; Other by kind and frame (starting inventory
first, then campaign frames);
communities by community. Nothing is selected by default and an empty row means
"any", so "tier 2 only" is one click. Values within a row are OR'd, rows narrow
each other.

The selection lives in the address rather than in storage, so a filtered view can
be copied straight out of the browser bar:

```
/tables/eq_weapon/f_tier-2.cls-mag
```

## Lists

**Lists** collects several records and hands them over as one link.

<img src="docs/img/screens/list-en.webp" width="640" alt="An open list: the name, the Share and Print buttons and the two notes over the entries with pictures, quantities and prices in gold.">

1. Create a list. The page you are on does not change.
2. In Tables or Search, tick what you want and press **Add to list**.
3. Open the list to rename it, reorder it, drop entries, copy it as text, share
   it, or print it.

The **Add to list** button on an item card opens the same menu; it stays open
after a click, so one item goes into several lists at once. Entries are reordered
by dragging the handle, or by typing a new position into the number beside the
row. A list has its own roll button, which picks one of its own entries.

### Quantity and price

Each entry takes an optional **quantity** and **price in gold**, and both travel
into the copied text: `Stone of Valour ×2 - 50 gold`. Batch actions on a list can
set or clear prices, shift them all by a percentage, or **Suggest prices**, which
fills in the middle of a band read off the tier for equipment and the rarity for
loot.

Prices display two ways:

| Mode | Reads |
|---|---|
| Handfuls and bags (default) | handfuls, bags and chests: 10 handfuls = 1 bag, 10 bags = 1 chest |
| In coins | the optional rule where 1 handful = 10 coins |

A price is always typed in coins; the mode only changes how it reads - at most
two units, rounded to the nearest, the way money is spoken of at the table. 750
is 7 bags 5 handfuls, and 899 is 9 bags.

### Two notes

A list, and every entry in it, carries two notes:

| | Goes into |
|---|---|
| **For players** | the copied text, the players' link |
| **GM only** | the GM's link |

An account list is shared with **Share**, which holds both links.

### Share links

A share link opens an account list as it is now, read-only:

```
https://daggerheart-loot.pages.dev/s/<token>
```

<img src="docs/img/screens/shared-en.webp" width="260" alt="A shared list on a phone: the list name, the Take items and Save to my lists buttons and the first entries with pictures and prices.">

The token is opaque: only the list's owner makes one, one per audience, and
**Delete link** ends access through it. Text and images come from `data.js` at
render time, so fixing the data fixes every list that points at it. An old
`/l/` link stopped opening on 26 October 2026 and draws the not-found page.

### Where lists live

**In the account.** Sign in, and every list is kept in the account: it saves itself
and opens on any device. Signed out, the app asks you to sign in where a list would
be made.

## Printing

«Печать» lays records out as cards, nine to an A4 page, 63x88 mm each - the size
of a playing card, so sleeves and card boxes fit. Up to 180 cards, twenty sheets,
at a time. The button appears wherever a set of records exists: an item page, a
list, a table selection. Printing needs an account: the press stores the sheet in
the account and opens its short address `/p/<id>`, which another signed-in person
can open. A set is deleted 90 days after it was last opened. Old `/print/` links
no longer open. An opt-in compact sheet prints sixteen 44x63 mm cards per page, in
either layout.

Two sheet styles. The color sheet keeps the artwork, the tier banner, the burden
hands and the gold stat strip. The black-and-white sheet drops the artwork and
the gold and collects the banner, the type chip and the armor mark into a row
above the name - dark backgrounds and gold eat toner and turn to gray mush on a
mono printer. Anything the color card tells apart by color, the
black-and-white card also tells apart by a word.

## Sending an item to a chat

Beside an item's name are two icons - copy the name, copy a link to the card -
and below it three buttons:

| Button | What you get |
|---|---|
| **Share** | on a phone, the system share sheet with the image and a caption; on a desktop with the Share API, a menu with the link; without it, the link is copied |
| **Image** | the picture on the clipboard. Browsers will not put WebP there, so it is converted to PNG through a canvas; if that fails too, the file downloads |
| **Text** | name and description, no link |

Copied text goes to the clipboard twice over: `text/html` with the name in `<b>`,
and plain `text/plain`. Telegram Desktop, Word, Notion and Google Docs take the
HTML and show the name in bold; everything else takes the plain text and gets no
stray markup. Consumables get "(consumable)" appended outside the app, where the
badge is not visible.

## Item links

The link icon beside a name gives the record's address. The site answers it
with the app and the record's Open Graph card in the page head, so Telegram,
Discord and the rest unfold it into a card, and an address copied from the
browser's bar unfolds the same way:

```
https://daggerheart-loot.pages.dev/i/ci15?v=<version>
```

`og/` holds JPEG copies of the artwork for exactly this - some Telegram clients
will not show WebP in `og:image`. Ids are stable and match `id` in `data.js`:

| Prefix | Set | Example |
|---|---|---|
| `ci` / `cc` | Core, item / consumable | `ci15`, `cc56` |
| `hi` / `hc` | Hope & Fear, item / consumable | `hi45`, `hc60` |
| `w` | Wondrous Environments | `w119` |
| `di` | Dread GM Toolbox | `di3` |
| `voa` | Vault of Ages | `voa2_a1` |
| `dv` / `dve` | The Dragon's Vault, loot / equipment | `dv26`, `dve19` |
| `aa` | Arazo's Artifacts | `aa7` |
| `mw` | Many Worlds Tavern | `mw47` |
| `ph` | Pistolheart | `ph37` |
| `lr` | The Last Round Table | `lr12` |
| `vh` | Escape the Veiled Halls | `vh9` |
| `fa` | Fitzgibbon's Antiques & Oddities | `fa26` |
| `ff` | Formidable Flasks | `ff13` |
| `mt` | Mighty Treasures | `mt20` |
| `gb` | Grandam's Bags | `gb8` |
| `bw` | Bog Witch | `bw15` |
| `cm` | Community items | `cm81` |
| `f` | Campaign frame equipment | `f7` |
| `q` | Core and Hope & Fear equipment | `q26` |

Communities run ten at a time in alphabetical order: Highborne `cm1`-`cm10`,
Loreborne `cm11`-`cm20`, and so on. Many Worlds Tavern runs realm by realm in
release order: Sporopolis `mw1`-`mw20`, Wagerwood `mw21`-`mw40`, Warrin' Warrens
`mw41`-`mw61`, Godsvale `mw62`-`mw81`, Hornet Hold `mw82`-`mw92`, The Drome
`mw93`-`mw109`. Hornet Hold and The Drome print no card number, so inside each
the order is kind, then name. Pistolheart runs `ph1`-`ph93` in book order over its
three volumes, an upgrade line's rungs after its head; only a line's head and a single
item carry a roll, 1-45. The Last Round Table runs `lr1`-`lr26` and Escape the Veiled
Halls `vh1`-`vh15`, one flat list each, the id number the roll. Fitzgibbon's Antiques &
Oddities runs `fa1`-`fa36`: A-Z in Volume 1, then A-Z in Volume 2, the id number the roll.
Formidable Flasks runs `ff1`-`ff42` in book order, six to a part: the six basic flasks
`ff1`-`ff6`, then the families Hearthbrews `ff7`-`ff12`, Wildbrews, Shadowbrews,
Stormbrews, Dreambrews and Gambler's Brews `ff37`-`ff42`; the roll is the printed d6
inside the family. Mighty Treasures runs `mt1`-`mt28` in book order over its two volumes
(`mt1`-`mt15` Volume 1), the id number the roll. Grandam's Bags runs `gb1`-`gb24` in the
order of the book's d24 table, the id number the roll. Bog Witch runs `bw1`-`bw20` by the
printed numbers of the book's potion table, then five more finds from the book `bw21`-`bw25`, the
id number the roll.

A homebrew item link, a share link, a print set link and a table link are
link cards on the same host `daggerheart-loot.pages.dev`: each address answers
the app with the link's card in the page head, so a messenger shows the card
and a person stays at the same address. A record link carries `?v=<version>`, which changes with the card,
so a messenger draws a changed card afresh. The old address
`https://artex-x.github.io/daggerheart-loot/` forwards here. The link families
are in `docs/specs/CONTRACTS.md` section 5.

## What the app remembers

Everything is in this browser's `localStorage`. Signed in, the language,
starting section, table view and print layout are also kept in the account, so
they follow the reader to every device.

| Key | Holds |
|---|---|
| `dhloot.lang.v1` | interface language |
| `dhloot.home.v1` | starting section |
| `dhloot.prefs.v1` | table view (list or grid) and print layout (color or black and white, standard or compact) |

The app no longer reads the list keys an older build left in the browser.

The line is drawn where the interface draws it: **how** a page looks is
remembered, **what** was asked on it is not. Filters, rarity, community, the
number in the roll box, search text, ticked entries and open help all start over
on reload. Equipment filters are the exception in the other direction - they live
in the address, to be shared rather than carried between sessions. Settings are
read as untrusted data: an unusable value falls back to the default, broken JSON
is ignored whole.

The app opens on Core rules. The "Open on start" item of the "More" menu pins the current
section as the starting one; pressing it again restores the default. Any of the
twenty-one sections works, as does any table by name. An item card or a list cannot be
pinned - it is a snapshot that drifts away from the data.

## Running and developing

The site is a Svelte + TypeScript app (`app/`) built with Vite. `npm run build`
produces `dist/`, which is served over HTTP only: run `npm run preview`, or any
static server, and open the address it prints. Opening `dist/index.html` from
a folder (`file://`) stopped working on 2026-09-24, when the build became ES
modules ([docs/DECISIONS.md](docs/DECISIONS.md)). The migration to Svelte is [issue #47](https://github.com/artex-x/daggerheart-loot/issues/47);
it closed at R0c; the decisions it made are in
[docs/DECISIONS.md](docs/DECISIONS.md), and where each deleted suite went is
in [docs/specs/COVERAGE.md](docs/specs/COVERAGE.md).
To work on it you need Node 24 (`.nvmrc`):

```
npm ci
npm run dev           # dev server with hot reload
npm run check         # the full local gate (10-18 min cold)
npm run check:fast    # the gate before a task-branch commit
npm run check:built   # build, build:test, smoke, budget and the no-fake-in-prod scan
npm run budget        # gzip size budget: first load, total and data.js
npm run smoke         # the built page opens over HTTP and the service worker takes control
npm run screens       # recapture the README screenshots from the built app
npm run restore:drill # load a production backup into the local stack and compare the rows
npm run limits:set    # set or remove one user's count limit override (see the script head)
npm run check:db      # the database suite; needs Docker (on Windows, run it from PowerShell)
npm run build         # -> dist/, served over HTTP (npm run preview, Pages)
npm run build:test    # -> dist-test/, dist/ plus the fake cloud: what tests/app/* drive
npm run test:legacy   # the surviving suites, mostly a real browser against dist-test/
```

Docker serves `check:db` and `restore:drill`. `gitleaks` serves the commit
hook's secret scan, which skips without it. `CLAUDE.md` runs commands through
`rtk`.

Sign-in is on only in a build configured with `VITE_SUPABASE_URL` and
`VITE_SUPABASE_PUBLISHABLE_KEY`: the dev server reads them from
`app/.env.local` (gitignored); `npm run build` stays unconfigured unless they
are in its environment.

`npm run e2e` runs the hosted end-to-end test against the Supabase test
project. It reads `E2E_SUPABASE_URL`, `E2E_SUPABASE_PUBLISHABLE_KEY`,
`E2E_SUPABASE_SECRET_KEY` and `E2E_USER_EMAIL` from the environment or from
`.env.test.local` (never committed), and leaves `dist/` built for the test
project: run `npm run build` before serving `dist/` again.

```
app/src/lib/         pure logic: roll modes, filters, hash grammar, i18n
app/src/ports/        browser adapters: storage, clipboard, drag, the account cloud
app/src/state/        app-wide state (AppState, CloudLists)
app/src/components/   Svelte components
app/src/styles/       tokens.css and shared styles
app/index.html        entry document, built into dist/index.html
data.js               the data: window.LOOT
card/*.svg            36 vectors for the print cards, exported from Figma
img/*.webp            1433 pictures, 640x640, ~42 MB
img/thumb/*.webp      one 160x160 thumbnail per picture, drawn in rows
og/*.jpg              the same pictures as JPEG for link previews, ~44 MB
i/*.html              1748 stub pages per language with Open Graph markup: i/ Russian,
                      i/en/ English; the old host's mirror publishes them, the site
                      publishes the app with the same card (dist/i/); generated,
                      not committed
en/index.html         the English entry document (the site's English preview card),
                      the mirror's; the site's is dist/en/; generated, not committed
pages/src/*.html      the site pages (install guide, privacy, terms), authored, Russian; pages/src/en/ English
pages/*.html          the site pages, generated from pages/src/, not committed: Russian,
                      and pages/en/ English
data.json             the same data as plain JSON, for outside readers; generated, not committed
names.json            catalog names for the preview host; generated, not committed
catalog.csv           one row per record, with stat lines; generated, not committed
catalog-index.csv     catalog.csv without the text, for one fetch; generated, not committed
llms.txt              what the site is, URL grammar, the lists import file
schema/import-v1.json the JSON Schema of the lists import file
robots.txt            crawling allowed, training scrapers excluded
tools/build.js              rebuilds every derived file
tools/build-share-pages.js  generates i/, i/en/ and en/ from data.js
tools/share-card.mjs        the card renderer of the stubs, the app documents and the preview host
tools/app-documents.js      writes the record and English-root app documents into dist/
tools/build-pages.js        generates pages/ from pages/src/
tools/derived.js            how the derived files are assembled
preview/                    the site host's worker: link cards for messengers and the read API (Cloudflare Pages)
old-host/                   the old address's forwarding root and its unregistering sw.js
tests/                tests/*.js (5 fs/node suites) plus tests/app/*.js
                      (7 real-Chrome suites against dist-test/) and the runner
docs/specs/           behavior and frozen contracts, for maintainers
docs/fixtures/        golden fixtures the contract suite replays
docs/img/screens/     the README screenshots; `npm run screens` recaptures them
```

`docs/specs/CONTRACTS.md` is the one to read before changing anything public -
the hash grammar, record ids and the generated artifacts
are frozen, and `tests/contracts.js` enforces that against fixtures on disk.
`CLAUDE.md` is the entry point for AI-assisted maintenance.

### Derived files

`data.json`, `catalog.csv` and `i/*.html` are built from `data.js`. After any
change to the data, run `node tools/build.js`. `npm run check` runs that
build itself, immediately before `tests/derived.js` compares the generator
against its own output - so forgetting to run it by hand costs nothing
inside that same check. Artwork and previews are outside that
script - they are made from the source files by hand, and `tests/dataint.js`
checks that both files exist for every record that has a picture.

`i/`, `data.json` and `catalog.csv` are not in the repository. On a fresh
clone `node tests/run-all.js` runs `node tools/build.js` itself when `i/`,
`data.json` or `catalog.csv` is missing; running `node tests/derived.js` (or
`contracts`, `dataint`, `craft`, `stub`) directly needs that build first.

### Tests

```
node tests/run-all.js               # everything, in parallel
node tests/run-all.js dataint       # one suite
node tests/run-all.js --jobs 1      # one at a time, for debugging
```

Needs `puppeteer`, and `npm run build:test` first for the `tests/app/*` suites
(`npm run check` does not build).

| Suite | Checks |
|---|---|
| `dataint` | `data.js` invariants: ids, numbering, references, equipment fields, image and stub files |
| `derived` | derived files match the generator, and the counts written into the docs match the data |
| `contracts` | list encoding and route-grammar fixtures, decoded and re-derived by a second implementation |
| `craft` | data invariants for upgrade chains, and the share stubs |
| `stub` | the generated pages (`i/`, `i/en/`, `en/`, `pages/`, `pages/en/`) do not scroll sideways |
| `app/sweep` | every address the app has, at four widths and in both languages, over `dist-test/` |
| `app/states` | states reachable only by a trusted click, a real clipboard, or a real second tab |
| `app/golden` | one accessibility-tree-plus-controls snapshot per state; a control gone, moved or renamed is a line in `git diff` |
| `app/contracts` | the browser half of `contracts`: the link the app writes and reads, filter group names |
| `app/typo` | two fonts and one size scale, every page, both languages |
| `app/hues` | badges that can appear in one list are told apart by hue |
| `app/print` | print sheet: grid, card size against the design, black and white, art edges, text fitting |

Translation parity (`app/src/lib/dict.ts`'s `Dict` type) and tier sourcing
(never inferred from stats) are compile-time and unit-test checks rather than
a `tests/` suite - see `docs/specs/I18N.md` and `docs/specs/META.md`.
`tests/app/*` suites use puppeteer against `dist-test/`, the published build
plus an in-memory fake cloud that `?as=<user>` signs a fixed test user into
(`docs/specs/COVERAGE.md`, "Test layers"), each on its own context: pages of one browser share `localStorage`, and without that the
chosen language leaks between suites.

### Machine readability and search

A fetcher sees an empty page and a share link carries no list, so the data
lives separately: `catalog-index.csv` for selection in one fetch, the record
pages `i/<id>.html` for one record's text, `catalog.csv` for the full table,
`data.json` for full parsing, `llms.txt` for the URL grammar, the lists
import file, the two kinds of note and price guidance. Those files are in
English - models read them, and it is cheaper that way. The import file is documented well enough to write one that imports
clean without touching the site: `schema/import-v1.json` is its JSON Schema, and
`tests/contracts.js` checks that `llms.txt` names every key, value and bound in
it.

The site is kept out of search results by a `noindex` tag on every page. Crawling
itself is **not** blocked, deliberately: a crawler that is turned away never
reads the tag and may list a bare URL found elsewhere, and messenger previews
stop working entirely. Training scrapers are excluded separately in `robots.txt`.

## Data structure

`data.js` is a single `window.LOOT = {...}`:

```js
{
  items: {
    core_item: [ { id, src, kind, roll, en, ende, ru, rud, img, craft? }, ... ],
    core_consumable: [ ... ], hnf_item: [ ... ], hnf_consumable: [ ... ],
    wondrous: [ ... ], dread: [ ... ],
    voa:       [ { ..., tier, recall }, ... ],
    frames:    [ { ..., frame, eq:{...} }, ... ],
    community: [ { ..., community, community_ru }, ... ]
  },
  eq:   [ { id, src, kind:'equip', en, ende, ru, rud, img, eq:{...} }, ... ],
  refs: { 'vicious-entangle': { ... } },
  alt: {
    item:       { common: { hope: [12 ids], fear: [12 ids] }, uncommon: {...},
                  rare: {...}, very_rare: {...}, legendary: {...} },
    consumable: { ... }
  },
  sets: { 'ember-spark': { en, ru, ende, rud } }
}
```

| Field | Meaning |
|---|---|
| `en` / `ende` | English name and description |
| `ru` / `rud` | Russian name and description |
| `roll` | number in its own table; empty on an upgrade line's rungs |
| `kind` | `item`, `consumable` or `equip`; a record with `eq` is equipment of type `eq.t` whatever its `kind` says |
| `img` | file name in `img/`: `<id>.webp`, or the head's file for a rung of an upgrade line; no record is without one today |
| `craft` | optional: a list of the `id`s this upgrades into, for example `["cc8"]` |
| `refs` | optional: keys into `window.LOOT.refs` |
| `set` | optional: the key of the set the record belongs to; its bonus is `window.LOOT.sets[key]` |
| `tier` | Vault of Ages and Mighty Treasures loot: `1`-`4` |
| `voa_section` | the 14 artifacts and cursed objects of Vault of Ages only, which have no `tier` (nor `eq.tier`): `artifact` or `cursed` |
| `recall` | Vault of Ages only: Recall Cost |
| `print_rarity` | Many Worlds Tavern and Fitzgibbon's loot only: the rarity the book prints for the item; only the whole-catalog tier rule reads it |
| `realm` | Many Worlds Tavern only: the realm |
| `vol` | Pistolheart only: the volume number |
| `family` | Formidable Flasks only: the part or family |
| `starting` | `true` on a starting item, which no table rolls |
| `frame` | the campaign frame the record belongs to |
| `community` / `community_ru` | Community items only: the community, in English and Russian |

To fix a translation, edit `ru` / `rud`. To remove a record, delete the object.
Never renumber or reuse a shipped `id`. Where `img` is empty the app draws the glyph of
the record's kind and hides the **Image** button, so a record can be added before
its illustration exists; the same happens when a listed file fails to load.

Thirty-four records carry `craft`, the list of `id`s they turn into - Core
ingredients that become potions and the Core recipes (17), the Wondrous Environments
ingredients (12), the two Frostwyrd upgrades, the two Veiled Halls potions and the Alewife Almanac. Only one
direction is stored; the reverse ("Made from") is built at load, so the two
halves cannot drift apart. Some descriptions point at rulebook cards and
adversaries through `refs`; that text travels with the item into copies and
shares, so a player gets everything in one message.

### Equipment

Weapons and armor are not loot with a table number but things with stats, so
they sit in `window.LOOT.eq` and carry an `eq` block:

```js
{
  id:'q26', src:'hnf', kind:'equip',
  en:'Katana',  ende:'*Quick:* When you make an attack...',
  ru:'Катана',  rud:'*Быстрое:* Когда вы совершаете атаку...',
  img:'',
  eq:{ t:'weapon', tier:1, cls:'phy', tr:'agility', rg:'melee',
       dmg:'d10+3', dt:'phy', bu:2, as:null, th:null, line:'q26' }
}
```

| `eq` field | Meaning |
|---|---|
| `t` | `weapon`, `secondary` or `armor` |
| `tier` | 1-4, always taken from a book, never inferred from the stats |
| `cls` | section of the book: `phy` or `mag`. On secondary weapons it equals the damage type |
| `tr` | trait: `agility`, `strength`, `finesse`, `instinct`, `presence`, `knowledge`, `spellcast` (the Spellblade) or `any` (the Standard Issue Slicer: the weapon takes any trait); both match every trait in the filter |
| `rg` | range: `melee`, `veryclose`, `close`, `far`, `veryfar` |
| `dmg` / `dt` | damage and its type: `phy`, `mag`, `any` |
| `bu` | burden: 1 one-handed, 2 two-handed, `'any'` either way |
| `as` / `th` | Armor Score and base thresholds, armor only |
| `line` | `id` of the first item in the upgrade line; empty on one-offs |
| `alt` | optional: a second stat set (`tr`, `rg`, `dmg`, `dt`): Versatile weapons, Ember, the Steampowered Gauntlets and The Witch's Magic Pestle; the print card draws it as a second strip |

Records follow the order of the books, and ids are handed out in that order, so
the table on screen matches the spread in the book. `ende` / `rud` hold only the
property, as `***Name:*** text` (formatted text in the catalog style:
`docs/specs/FEATURES.md`, "Records", "Catalog style"); the stat line is assembled at render time, so it looks
the same in a table row, on a card, in copied text, in a share and in the Open
Graph markup.

`cls` and `dt` are different things. `cls` says which section of the book the
weapon is printed in - a magic weapon needs a Spellcast trait; `dt` is the damage
it deals. They usually agree, but the Shadowblade and the Ghostblade are
`cls:'mag'` with `dt:'any'`. The filter works on `cls`, and `any` lands in both.

Equipment is not only in `eq`. Eleven Wondrous Environments records, all 68 of The
Dragon's Vault's weapons and armor, all 68 of Arazo's Artifacts', all 35 of Many Worlds
Tavern's, all 68 of Pistolheart's, the three weapons of The Last Round Table, the four weapons of Fitzgibbon's Antiques &
Oddities, all 15 of Mighty Treasures' weapons and armor, the two weapons of Grandam's Bags, the two of Bog Witch, and every campaign
frame entry, plus some of Vault of Ages and Dread GM Toolbox, carry the same `eq` block
while staying in `items`; campaign frames are not a roll table. The three equipment tables
gather all of them: 531 weapons, 148 secondary weapons, 122 armor. The source
filter is what narrows those to the two books (239 / 73 / 69).

## Category colors

Badges are told apart by hue rather than lightness, with at least 49 degrees
between any two. The source badge (`Core`, `Hope & Fear`) is a neutral gray - it
is a caption, not a category - and the stat line carries no color of its own.

| Item | Consumable | Primary weapon | Secondary weapon | Armor |
|---|---|---|---|---|
| `#7a8ee0` | `#9ec96a` | `#d48e6a` | `#cf7fa6` | `#5ec9c4` |
| indigo 228 | yellow-green 87 | terracotta 20 | rose 331 | turquoise 177 |

## Sources

| Set | Records | English text | Russian text |
|---|---|---|---|
| Core - items | 60 | Daggerheart SRD | [daggerheart.su](https://ru.daggerheart.su/) |
| Core - consumables | 60 | Daggerheart SRD | [daggerheart.su](https://ru.daggerheart.su/) |
| Hope & Fear - items | 60 | Daggerheart: Hope & Fear | fan translation |
| Hope & Fear - consumables | 60 | Daggerheart: Hope & Fear | fan translation |
| Wondrous Environments | 119 | [Wondrous Environments](https://www.drivethrurpg.com/en/product/552648/wondrous-environments) | fan translation |
| Dread GM Toolbox | 29 | [Dread GM Toolbox](https://www.drivethrurpg.com/en/product/573714/dread-gm-toolbox-for-daggerheart) | fan translation |
| Vault of Ages | 144 | Vault of Ages [1](https://www.drivethrurpg.com/en/product/562876/vault-of-ages-volume-1), [2](https://www.drivethrurpg.com/en/product/567176/vault-of-ages-volume-2), [3](https://www.drivethrurpg.com/en/product/574145/vault-of-ages-volume-3), [4](https://www.drivethrurpg.com/en/product/582544/vault-of-ages-volume-4) | fan translation |
| The Dragon's Vault | 145 | [The Dragon's Vault](https://www.drivethrurpg.com/en/product/581246/the-dragon-s-vault) | fan translation |
| Arazo's Artifacts | 78 | [The Guide to Arazo's Artifacts](https://www.drivethrurpg.com/en/product/581640/the-guide-to-arazo-s-artifacts) | fan translation |
| Many Worlds Tavern | 109 | [Sporopolis](https://heartofdaggers.com/products/sporopolis-item-and-domain-cards/), [Wagerwood](https://heartofdaggers.com/products/wagerwood-item-and-domain-cards/), [Warrin' Warrens](https://heartofdaggers.com/products/warrin-warrens-items-and-domains/), [Godsvale](https://heartofdaggers.com/products/godsvale-items-and-domains/), [Hornet Hold](https://heartofdaggers.com/products/hornet-hold-items-and-domains/), [The Drome](https://heartofdaggers.com/products/the-drome-items-and-domains/) | fan translation |
| Pistolheart | 93 | [Pistolheart Volume 1](https://www.drivethrurpg.com/en/product/547537/pistolheart-volume-1), [2](https://www.drivethrurpg.com/en/product/564429/pistolheart-volume-2), [3](https://www.drivethrurpg.com/en/product/578612/pistolheart-volume-3) | fan translation |
| The Last Round Table | 26 | [The Last Round Table](https://heartofdaggers.com/products/the-last-round-table/) | fan translation |
| Escape the Veiled Halls | 15 | [Escape the Veiled Halls](https://heartofdaggers.com/products/escape-the-veiled-halls/) | fan translation |
| Fitzgibbon's Antiques & Oddities | 36 | [Fitzgibbon's Antiques & Oddities Volume 1](https://heartofdaggers.com/products/fitzgibbons-antiques-oddities-vol-1/), [2](https://heartofdaggers.com/products/fitzgibbons-antiques-oddities-vol-2/) | fan translation; Transformation cards per [daggerheart.su](https://ru.daggerheart.su/transformation) |
| Formidable Flasks | 42 | [Formidable Flasks](https://heartofdaggers.com/products/formidable-flasks/), [Formidable Flasks and How to Brew Them](https://heartofdaggers.com/products/formidable-flasks-and-how-to-brew-them/) | fan translation |
| Mighty Treasures | 28 | [Mighty Treasures Volume 1](https://heartofdaggers.com/products/mighty-treasures-volume-1/), [2](https://heartofdaggers.com/products/mighty-treasures-volume-2/) | fan translation |
| Grandam's Bags | 24 | [Grandam's Bags of Magic, Mischief and Merriment](https://heartofdaggers.com/products/grandams-bags-of-magic-mischief-and-merriment/) | fan translation |
| Bog Witch | 25 | [Bog Witch](https://heartofdaggers.com/products/bog-witch/) | fan translation |
| Community items | 90 | [Community Magic Items](https://www.drivethrurpg.com/en/product/558159/community-magic-items-a-daggerheart-compatible-toolkit) | fan translation, community names per [daggerheart.su](https://ru.daggerheart.su/community) |
| Starting items | 30 | Daggerheart SRD, Hope & Fear, Motherboard | Core from [daggerheart.su](https://ru.daggerheart.su/), the rest a fan translation |
| Campaign frames | 94 | Beast Feast, Colossus, Dark Heart, Motherboard | fan translation |
| Weapons | 239 | Daggerheart SRD, Hope & Fear | Core from [daggerheart.su](https://ru.daggerheart.su/), H&F from a community sheet |
| Secondary weapons | 73 | Daggerheart SRD, Hope & Fear | as above |
| Armor | 69 | Daggerheart SRD, Hope & Fear | as above |
| Alternate tables | 5 rarities x 4 columns x 12 | Alternate Loot & Consumable Tables | points at the records above |

The alternate tables are by
[PrinceOfNowhereee](https://www.reddit.com/user/PrinceOfNowhereee/)
([the Reddit post](https://www.reddit.com/r/daggerheart/comments/1v3z3gm/alternate_loot_tables_combining_hope_fear_with/)).
Links to every third-party source are repeated in the app under the **?** button
of the section that uses it.

The Russian text is mostly unofficial;
[daggerheart.su](https://ru.daggerheart.su/) is the reference for terminology,
and the original is one RU/EN switch away. Core text follows the official errata,
and item names are spelled as the books spell them.

## Randomness

Rolls use `Math.random()`, tested for uniformity: chi-square for d10, d12 and
d119 matches the degrees of freedom, and per-face skew stays within 1.5% over
20 000 rolls per face. The feeling that multi-die modes repeat themselves comes
from the rules: the sum of Nd12 is triangular, so on `2d12` a 13 comes up 8.4% of
the time and the extremes about 0.7% each.

## Rights

The code (`app/`, `tools/`, `tests/`, `preview/`) is MIT - see [LICENSE](LICENSE).

**The artwork** in `img/` and `og/` was generated by the project's author and is
fan content. It has nothing to do with the original books.

**Game text** belongs to its rights holders and is included as a reference for
play at the table:

- Used under the
  [Darrington Press Community Gaming License](https://darringtonpress.com/license/):
  the Core, Hope & Fear and campaign frame records whose text the SRD 2.0 holds;
  `docs/rights/records.json` names each.
  Version 2.0, issued 25 August 2026, recognizes the
  [Daggerheart SRD 2.0](https://daggerheart.com/srd) as Public Game Content and
  adds Hope & Fear to the games the license covers. SRD 1.0 remains in force for
  material published before that.
- **Wondrous Environments**, **Dread GM Toolbox**, **Vault of Ages**,
  **The Dragon's Vault**, **The Guide to Arazo's Artifacts**, the **Many Worlds Tavern** card sets,
  **Pistolheart**, **The Last Round Table**, **Escape the Veiled Halls**,
  **Fitzgibbon's Antiques & Oddities**, **Formidable Flasks**, **Mighty Treasures**,
  **Grandam's Bags of Magic, Mischief and Merriment**, **Bog Witch**,
  **Community Magic Items**, the **Alternate Loot &
  Consumable Tables** and any Core, Hope & Fear or campaign frame record that
  the SRD 2.0 does not hold fall outside that license: their text belongs to its
  rights holders.

The Russian text is credited by source and carries no license claim:
[daggerheart.su](https://ru.daggerheart.su/) for Core and for the rulebook cards
it prints, a fan translation for Hope & Fear and the campaign frames, a community
sheet for the Hope & Fear equipment, and this project's own fan translation for
every other source.

> This product includes materials from the Daggerheart System Reference Document 2.0, © Critical Role, LLC. under the terms of the Darrington Press Community Gaming (DPCGL) License. More information can be found at https://www.daggerheart.com. There are no previous modifications by others.

Daggerheart © Darrington Press. This project is unofficial and is neither
affiliated with nor endorsed by Darrington Press or Critical Role.

If you hold rights to something here and want it removed,
[open an issue](https://github.com/artex-x/daggerheart-loot/issues) or write to
[daggerheart.loot@gmail.com](mailto:daggerheart.loot@gmail.com), and it will be
removed.
