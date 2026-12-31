# Public contracts

These are frozen. A link someone pasted into a chat months ago has to keep
opening, and an agent reading `llms.txt` has to be able to build a working
address or import file without touching the site.

**Default: no contract change.** If one is unavoidable, the same change must
update the golden fixtures, the tests, this file and `llms.txt` together.

Fixtures: `docs/fixtures/urls/routes.json`, `docs/fixtures/urls/paths.json`
(section 1), `docs/fixtures/urls/preview.json` (section 5),
`docs/fixtures/urls/record.json` (section 5), `docs/fixtures/import/` (section 4),
`docs/fixtures/api/v1/` (section 6).
Checked by `tests/contracts.js`. `docs/fixtures/share/records.json` is not a
contract fixture in this sense - it is `share.test.ts`'s own golden,
regenerated from `dist/` by `tools/capture-share-fixture.mjs` and last
matched against the live app at `cf96e6f` (`docs/specs/COVERAGE.md`, "flows
- the share fixture's own provenance"). `docs/fixtures/homebrew/` is not a
contract fixture either until R7d's homebrew file: it holds the cases the
homebrew validators of `app/src/lib/homebrew.ts` and of the database share
(`docs/specs/COVERAGE.md`, "Suites").

## 1. Route grammar

Frozen as written in `ROUTES.md`. The routes below are named by their route
key; the address is its path form (`ROUTES.md`, "Path form"; owner,
2026-10-28): `#/<rest>` is `<site><rest>` in Russian and `<site>en/<rest>` in
English (`/tables/eq_weapon`, `/en/tables/eq_weapon`, `/lists`, `/account`,
`/homebrew`), a record `<site>i/<id>` and `<site>i/en/<id>`. The bar and every
in-app link show this form. Every older address keeps opening: `<site>#/<rest>`,
`<site>en/#/<rest>` and `<site><path>#/<rest>` open the fragment's route, an
English root keeps English, and the app writes the path form in the same
history entry. `docs/fixtures/urls/paths.json` pins both directions. The host
answers every route path in both forms with the app: the worker's families
(`preview/public/_routes.json`), the static record pages `i/` and `i/en/`, and
the rewrites of `preview/public/_redirects` for every other route, which also
answers `/en/i/<id>` with a 301 to `/i/en/<id>`. Pages routes `/tables/*` to the
worker for the bare `/tables` too, so `_routes.json` excludes `/tables` and
`/en/tables`, and their slash forms `/tables/` and `/en/tables/`, which the
rewrite answers. `tests/contracts.js` checks that each
route of `routes.json` is covered and that the worker takes no rewritten path.
`routes.json` pins each route's resolved address, its lit job and its lit mode (`lists` lights on
`#/lists` alone and `homebrew` on the `#/homebrew` addresses since 2026-12-30; signed out no
control draws the `homebrew` job, so nothing lights there). In particular:

- the twenty-one section names (`roll/catalog`, «Вся база», since 2026-12-03; `roll/mt` since 2026-12-09; `roll/gb` since 2026-12-21; `roll/bw` since 2026-12-29), and the three legacy ones that fold into `roll/std` (`roll/all` among them)
- the URL ids of the source products (owner, 2026-10-21): the sections `roll/wondrous_environments`, `roll/dread_gm_toolbox`, `roll/vault_of_ages`, `roll/dragons_vault`, `roll/arazos_artifacts`, `roll/community_items`, `roll/many_worlds_tavern`, `roll/pistolheart`, `roll/last_round_table` and `roll/escape_the_veiled_halls` (2026-11-07) `roll/fitzgibbons_antiques_and_oddities` (2026-11-18), `roll/formidable_flasks` (2026-12-02), `roll/mighty_treasures` (2026-12-09), `roll/grandams_bags` (2026-12-21) and `roll/bog_witch` (2026-12-29), and the tables `hope_and_fear_item`, `hope_and_fear_consumable`, `wondrous_environments`, `dread_gm_toolbox`, `vault_of_ages`, `dragons_vault`, `arazos_artifacts`, `community_items`, `many_worlds_tavern`, `pistolheart`, `last_round_table`, `escape_the_veiled_halls`, `fitzgibbons_antiques_and_oddities`, `formidable_flasks`, `mighty_treasures`, `grandams_bags` and `bog_witch`; the app writes these. An old id still opens the same page (`roll/dread`, `#/tables/dv`, `hnf_item` and the rest, which are the internal ids); the address is not rewritten
- the table names in `#/tables/<table>`, including `other_starting` and `other_frames`; legacy `frames` resolves to `other_frames` without rewriting the pasted hash; the tables page's three copy buttons (the table, its filter, one block) hand out the preview host's address of the table (section 5), except on `homebrew`, and `<site>#/tables/...` keeps opening
- the filter grammar `f_group-value[-value][.group-value]`, **including the
  group key spelling**: `range` and `burden`, not `rg` and `bu`
- `#/i/<id>`, `#/lists/<listId>`
- Retired on 2026-10-26: `#/l/<payload>`, an old list link, and every address
  under `#/l/` draw the not-found page, the address kept, the payload never
  read (section 3)
- `#/p/<id>`, a stored print set: 12 base64url characters made by the
  database when a signed-in reader presses «Печать», so a set is unlisted, not
  secret, and an agent cannot build one; it opens for a signed-in reader only,
  from `<site>#/p/<id>` and `<site>en/#/p/<id>` alike; a malformed id draws the
  "set not found" print page; «Ссылка на набор» hands out
  `https://daggerheart-loot.pages.dev/p/<id>` (section 5)
- Retired on 2026-10-08 (owner, a deliberate break): `#/print/<ids>` and every
  address under `#/print/` draw the retired print page, the address kept
  (`docs/decisions/2026-10-08-every-print-is-a-stored-set-long-print.md`)
- `#/account`, the account page, read in every build (the not-found page,
  address kept, where no sign-in is configured)
- `#/connect/<id>`, the consent page of a connection request of the Supabase
  OAuth 2.1 server, read in every build as `#/account` is; the entry form
  `<site>connect?authorization_id=<id>` (also `//connect` and `en/connect`),
  which Supabase Auth sends, becomes it before the router reads the bar; the
  page reads only an id of 32 characters of `a-z0-9` and draws the expired page
  for any other. Every static file (`/*` in `preview/public/_headers`) and the
  Worker's app document (`APP_HEADERS` in `preview/worker.mjs`) answer
  `Content-Security-Policy: frame-ancestors 'none'` and
  `X-Frame-Options: DENY`; `tools/check-site.mjs --preview` holds both on the
  consent page, the root and a Worker path. The consent page itself draws
  the expired page in a frame (`ROUTES.md`, "Connect an app")
- `#/homebrew`, `#/homebrew/new` and `#/homebrew/<key>`, the author's own
  items and their editor, and the tabs `#/homebrew/sources`,
  `#/homebrew/sets[/<key>]` and `#/homebrew/rules[/<key>]` (a key opens that
  card), read in every build as `#/account` is; an own item also opens at
  `#/i/<key>`, for its author only
- `#/homebrew/f_<filter>`, the Items tab with its filter: the groups `kind`,
  `src` (any number of values, OR'd) and `sect` of the `homebrew` table; a
  pick rewrites the address in place; an earlier build reads it as
  unreadable and opens the home section (`ROUTES.md`, "Homebrew")
- `#/tables/homebrew`, the author's own items as a table, read in every build
  as `#/account` is; its filter group `sect`, and the `src` values `hb` and
  `hb_<16>` on it and on the equipment tables (values that live in one
  account). On `homebrew`, `src` holds one value and picks the source chip:
  with two or more sources the table shows one source at a time, and a
  second value, a value that names no held source, or a `sect` value that is
  not a section of the chosen source is dropped and the address rewritten (`ROUTES.md`, "Homebrew")
- `#/s/<token>`, an account share link: the token is opaque, made only by
  the list's owner, one active per audience (players, GM); it opens from
  `<site>#/s/<token>` and `<site>en/#/s/<token>` alike; its projection
  (`get_shared_list`) draws each homebrew entry live from the linked item,
  with the item's id as `hid` beside the entry's `snapshot`, and its own
  picture's stored name as `img` when it has one (`p/<32 hex>.<ext>` or a
  catalog basename, never inside `snapshot`); its overload
  `get_shared_list(text, bigint, jsonb)`, for a `p_have` that is not null,
  adds `rev`, an opaque name of the linked record's version, and leaves out a
  `snapshot` that its `p_have` map names by that `rev`; a players'
  link's projection holds no entry marked GM only (`list_entries.gm_only`),
  and a GM's link writes `gm_only` on each entry; the token is optionally
  followed by a filter, `#/s/<token>/f_<filter>`, in the grammar and with the
  groups of `ROUTES.md`; an earlier build ignores the filter; the share panel's
  copy and the shared page's filter link hand out the preview host's address
  (section 5), and `<site>#/s/...` keeps opening
- `#/h/<uuid>`, one homebrew item by its id (`homebrew_items.id`), for
  everyone, signed out too: the id is random, made by the author's client, so
  an item is unlisted, not secret, and nobody can build or list one; the id
  is read as the leading run of `[0-9A-Fa-f-]`, lowercased (a stray character
  after it is dropped, the address kept); a malformed or unknown id draws the
  record page's not-found page, never home; it opens from `<site>#/h/<uuid>`
  and `<site>en/#/h/<uuid>` alike. A relation and a list row link to this
  address; «Скопировать ссылку» and «Поделиться» hand out the preview host's
  address (section 5); `#/i/<key>` keeps opening the author's own item

## 2. Record ids

Stable, and the join between the data, the stub pages, the artwork and every
shared list. Never renumber a record that has shipped.

| Prefix | Set |
|---|---|
| `ci` / `cc` | Core item / consumable |
| `hi` / `hc` | Hope & Fear item / consumable |
| `w` | Wondrous Environments |
| `di` | Dread GM Toolbox |
| `voa` | Vault of Ages (`voa<vol>_<tier><n>`) |
| `dv` / `dve` | The Dragon's Vault loot / equipment |
| `aa` | Arazo's Artifacts, book order, an upgrade line's rungs after its head |
| `mw` | Many Worlds Tavern, realm by realm in release order, card order inside a realm; Hornet Hold and The Drome print no number, so kind, then name |
| `ph` | Pistolheart, book order over the three volumes, an upgrade line's rungs after its head |
| `lr` | The Last Round Table, book order; the id number is the roll |
| `vh` | Escape the Veiled Halls, one flat list in the adventure's order; the id number is the roll |
| `fa` | Fitzgibbon's Antiques & Oddities, one flat list, A-Z in Volume 1, then A-Z in Volume 2; the id number is the roll; the record carries no volume |
| `ff` | Formidable Flasks, book order: the six basic flasks of the one-page table, then the six families of Volume 2, six flasks each; the roll is the printed d6 inside the record's `family` |
| `mt` | Mighty Treasures, one flat list in book order over two volumes; the id number is the roll; the record carries no volume |
| `gb` | Grandam's Bags, one flat list in the order of the book's d24 table; the id number is the roll |
| `bw` | Bog Witch, one flat list: `bw1`-`bw20` by the printed numbers of the book's potion table, then five more finds from the book; the id number is the roll |
| `cm` | Community items |
| `f` | Campaign frame equipment |
| `q` | Core and Hope & Fear equipment |
| `hb_` | reserved: a homebrew item's key, `hb_` and 16 of `a-z2-7`, per account; never a catalog id |

## 3. List link encoding (retired)

`#/l/` links stopped opening on 2026-10-26, and R10 removed their format; an old
`#/l/` address draws the not-found page (section 1). The format is in `git show
0b73fd5c:docs/specs/CONTRACTS.md`, section 3.

## 4. Machine-readable data

- `data.json` - `{ items: {...}, eq: [...], refs: {...}, alt: {...}, sets: {...} }`, the same
  content as `data.js`: `tools/derived.js`'s `dataJson(L)` is
  `JSON.stringify(L) + '\n'`, nothing stripped, and `tests/derived.js` holds
  `data.json` to that output byte for byte inside `npm run check`. An empty
  description is `rud: ""`/`ende: ""` in both files alike (112 such literals
  in `data.json`, verified). `sets` maps a set key to its shared bonus
  (`en`, `ru`, `ende`, `rud`); a record names its set in `set`. A record's
  `craft` is a list of one or more record ids, the records it upgrades into,
  in drawing order, never its own id; before R7c it was one id string.
  `catalog.csv`'s `crafts_into` joins the ids with `;`. Field meanings are in
  `README.md`. Not committed, like `names.json`.
- `catalog.csv` - one row per record, with the stat line. Not committed, like
  `names.json`.
- `catalog-index.csv` - the catalog without its text, for an agent's one
  fetch (`llms.txt`, "Read this first"): the columns of `catalog.csv` without
  `url`, `text_ru` and `text_en`, in the same order, with the same rows, row
  order and quoting, from `tools/derived.js`'s `catalogIndexCsv(L)`. Budget:
  at most 210000 bytes, which `tests/derived.js` holds; 201926 bytes at 1748
  records, measured 2026-12-31, about 115 bytes a row, so the budget holds
  about 1818 records, about 70 more than today. A column may be added at
  the end, as `realm` was (2026-10-21, the last column of both files: a Many
  Worlds Tavern record's realm in English, empty elsewhere), then `volume`
  (2026-11-07: a Pistolheart record's volume number, empty elsewhere; a Mighty
  Treasures record's volume number, filled on 2026-12-09, left the column on
  2026-12-10 because Mighty Treasures became one flat list), then
  `family` (2026-12-02: a Formidable Flasks record's part in English, empty
  elsewhere), then `voa_section` (2026-12-31: `artifact` or `cursed` on the 14
  Vault of Ages records with no tier, empty elsewhere); any
  other change is a new file name, with two exceptions: the values `A` and `C`
  left the `tier` column of both files on 2026-12-31, which is empty on those 14
  rows
  (`docs/decisions/2026-12-31-artifact-and-cursed-are-sections-of-vault-of-ages-not-tiers.md`);
  and the `room` column,
  added on 2026-11-07 after `volume`, left both files on the same day with
  no new file name, because Escape the Veiled Halls became one flat list
  (`docs/decisions/2026-11-07-escape-the-veiled-halls-is-one-flat-list-with-no-rooms.md`).
  The `roll` column is empty on an upgrade line's rungs. An ingest that passes the
  budget raises `INDEX_BUDGET` and the `llms.txt` words
  "under 210 KB" in one commit, or publishes a new file name. Not committed, like `names.json`.
- `names.json` - what the preview host reads at request time
  (`docs/specs/META.md` section 3): one line, `JSON.stringify(v) + '\n'`
  from `tools/derived.js`'s `namesJson(L)`, with `format`
  `daggerheart-loot/names` and `version` 1; `items` maps every catalog
  record and equipment row to `[ru, en]` (`ru` as stored, `""` when
  absent); `sets` maps each key of `data.js`'s `sets` to `ru`, `en`,
  `rud`, `ende` and `members`, the ids in the stubs' order; `tables` maps
  each catalog table id (no `homebrew`) to `{ n }`, the rows the signed-out
  tables page draws; `communities` maps a community's English name to `ru`
  and `n`; `frames` maps a frame key to `{ n }`; `realms` maps a Many
  Worlds Tavern realm key to `{ n }`; `volumes` maps a Pistolheart volume
  number to `{ n }` (2026-11-07); `families` maps a Formidable Flasks part
  key to `{ n }` (2026-12-02). A new key may be added; any other
  change is `version` 2, with two exceptions: the `rooms` key, added on
  2026-11-07, left the file on the same day in `version` 1, for the reason
  that `catalog.csv` lost its `room` column, and the `mtVolumes` key, added on
  2026-12-09, left it on 2026-12-10 in `version` 1, for the reason that Mighty
  Treasures became one flat list. Budget: at most 196608 bytes, which
  `tests/derived.js` holds; 119923 bytes at 1748 records, measured
  2026-12-29. Not committed, like `i/`.
- `i/<id>.html` - a stub page per record with Open Graph markup, in Russian;
  `i/en/<id>.html` - the same page in English. Each redirects to the record's
  path on the site. The old host's mirror publishes them; the site publishes,
  under the same paths, the app document with the same card fields between
  the card markers of `app/index.html` and the record's plain text (name,
  path line, text, craft and set lines) in a `<noscript>` block after the
  app's mount point, which the build writes into `dist/i/`
  (`tools/app-documents.js`; about 420 bytes a document on average, 1.2 MB over
  the 2918 documents, measured 2026-10-28). An agent and a reader without
  JavaScript read the record there (`llms.txt`). The record link the app and the tools hand out
  is extensionless, `<site>i/<id>` and `<site>i/en/<id>` (section 5); the
  files keep their `.html` paths.
- `en/index.html` - the English entry document: on the mirror, the English
  preview card of the site, which redirects to `<site>en/` with the fragment
  kept; on the site, `dist/en/index.html`, the app document with the same
  card fields.

All of them except the five `schema/` files are generated from `data.js` by
`node tools/build.js` and compared byte for byte by `tests/derived.js`.

- `schema/import-v1.json` - the lists file `import-v1`, a JSON Schema (draft
  2020-12) with `$id`
  `https://artex-x.github.io/daggerheart-loot/schema/import-v1.json`,
  hand-written, not generated by `tools/build.js`. The export writes this
  file and the import reads it (`docs/specs/FEATURES.md`, "Account and
  browser lists"); `llms.txt`, "Lists as a file (import-v1)", describes it
  for an AI assistant. Frozen: a v1 file written today imports for good. A
  bound may widen in place, up to the import call's own ceiling, and never
  narrows; any other change is `import-v2.json` beside it, `version` tells
  the two apart, and both stay published. `format` is
  `daggerheart-loot/lists`; the bounds are one import call's
  (`import_lists`: 1000 lists, 5000 entries per list); the account's limits
  are the database's (`FEATURES.md`, "Limits").
  Fixtures: `docs/fixtures/import/`, each JSON file exactly
  `JSON.stringify(v, null, 2) + '\n'`; `tests/contracts.js` checks the
  schema, the fixtures and the `llms.txt` section, and `lib/bundle.test.ts`
  keeps the app's validator equal to the schema.
- `schema/import-v2.json` - the lists file `import-v2`: `import-v1` with
  `version` 2, an entry `source` of `official` or `homebrew`, and a
  homebrew entry's `snapshot` (the item as a catalog record, at most 131072
  bytes, what `homebrew_snapshot_of` writes); `$id`
  `https://artex-x.github.io/daggerheart-loot/schema/import-v2.json`. A
  homebrew entry has a key as its `id` and may carry `snapshot`; the export
  writes one on every homebrew entry; an official entry never holds one.
  The export writes version 2 only for a file that holds a
  homebrew entry, so an official-only export stays an `import-v1` file byte
  for byte; the import reads versions 1 and 2 (and 3, see `import-v3`), and
  a v1 reader refuses version 2.
  On import a held key becomes a link to the own item, and so does a key whose
  derived key (below, `homebrew-v1`) the account holds. Each other homebrew
  entry with a snapshot becomes an own item under the derived key, its `hb_`
  relations taking derived keys too; one without a snapshot is skipped, as an
  unknown catalog id is. The import counts
  against the item and card limits and `import_homebrew`'s 1000 rows; past
  either it is refused whole, and nothing is written. One copy is made per
  distinct key and snapshot; a later differing snapshot of a key gets a new
  key. The database stores a link (`list_entries.hb_item`), never a
  snapshot. Frozen: v1's bounds (1000 lists, 5000 entries per list) hold, a
  bound or a value list widens, or a required key becomes optional, in place,
  and nothing narrows but for the letter tiers ("The letter tiers" below); any
  other change is `import-v3.json`. Its `eq` and `key`
  definitions are copies of `homebrew-v1.json`'s, held deep-equal by
  `lib/homebrewFile.test.ts`.
  `llms.txt`, "Version 2: homebrew entries (import-v2)", describes it.
  Fixtures: `docs/fixtures/import/example-v2.json`, `errors-v2.json`,
  `from-llms-v2.json` (the blind round), `keys-only-v2.json` (entries without
  a snapshot).
- `schema/import-v3.json` - the lists file `import-v3`: `import-v2` with
  `version` 3 and an optional entry `gm_only` (boolean), true for an entry
  marked «Только для мастера» ("GM only"), which a players' link leaves out;
  `$id` `https://artex-x.github.io/daggerheart-loot/schema/import-v3.json`.
  The export writes version 3 only for a file that holds a GM-only entry and
  writes the key only as `true`, so a file without one stays `import-v1` or
  `import-v2` byte for byte
  (`docs/decisions/2026-10-08-a-gm-only-entry-is-dropped-by-the-share-projection.md`).
  The import reads versions 1, 2 and 3 and refuses `gm_only` in a version 1
  or 2 file. A version 3 entry keeps its mark on its link, or on its fixed
  copy's link; the copy itself has no mark. Frozen as `import-v2`; any other
  change is `import-v4.json`. Its `$defs` are `import-v2`'s but for the
  entry's `gm_only`, held deep-equal by `lib/bundle.test.ts`. `llms.txt`,
  "Version 3: GM-only entries (import-v3)", describes it. Fixtures:
  `docs/fixtures/import/example-v3.json`, `errors-v3.json`, `export-v3.json`
  (gm1's lists with one GM-only entry, written by the export); `v4.json` is
  the refused "another version" file.
- `schema/homebrew-v1.json` - the homebrew file `homebrew-v1`, a JSON Schema
  (draft 2020-12) with `$id`
  `https://artex-x.github.io/daggerheart-loot/schema/homebrew-v1.json`:
  `format` `daggerheart-loot/homebrew`, `version` 1, and `books` (sources
  with `sections`), `cards` (set and rule cards) and `items` in the catalog's
  field names, every fixed-key object closed. Its bounds are one
  `import_homebrew` call's ceilings, at least three times the default limits:
  100 sources, 1000 cards, 1000 items, 30 sections per source; the account's
  limits are the database's. The «Хоумбрю» page reads it by the import
  and no longer writes it (the export writes `homebrew-v2`); frozen as
  before. `llms.txt`, "Homebrew items as a file (homebrew-v2)", describes it
  as the older form. The schema's description keeps its published wording
  ("...writes it on export", and the `llms.txt` section name it gives);
  `llms.txt` and this section carry the rule.
  Frozen: a bound may widen in place and never narrows, and so may a value
  list (the trait `any`, 2026-10-21, in all four homebrew and lists
  schemas), and a required key becomes optional (`eq.tier`, 2026-12-31, in the
  same four); the letter tiers are the one exception (below); any other change is
  `homebrew-v2.json` beside it. Fixtures: `docs/fixtures/homebrew-file/`, the
  hand-test files and
  `from-llms.json` (the blind round), each canonical; `tests/contracts.js`
  checks both schemas, the fixtures and the two `llms.txt` sections, and
  `lib/homebrewFile.test.ts` and `lib/bundle.test.ts` keep the validators
  equal to them. A homebrew record never reaches `data.json`, `catalog.csv`,
  `i/` or `og/`.
  The import keeps each key the account holds and gives every other `hb_`
  key of a source, a section, a card or an item the account's derived key,
  `hb_` and 16 characters of `a-z2-7` from the FNV-1a 128 hash of the
  account's user id and the old key; a section keeps its key while its
  source keeps its own, and every `hb_` reference of the file follows. So
  the same file imported again finds its keys held, and the lists file
  import (`import-v2`) takes the same keys
  (`docs/decisions/2026-10-10-a-key-the-account-does-not-hold-becomes-a-derived-key.md`).
  «Сохранить себе» gives its item a new key at each press, and the rule
  cards it copies keep their derived keys; it copies no set
  (`docs/decisions/2026-10-21-each-save-to-my-items-press-makes-a-new-copy.md`,
  `docs/decisions/2026-10-22-a-save-to-my-items-copy-leaves-out-its.md`).
  The file format does not change. `llms.txt` and this section carry the
  rule; the frozen schemas' descriptions keep their published wording
  (`import-v2.json` and `import-v3.json`, entry `source`: "An account that
  holds the key gets a live reference; any other gets a frozen copy of the
  snapshot.").
- `schema/homebrew-v2.json` - the homebrew file `homebrew-v2`, `$id`
  `https://artex-x.github.io/daggerheart-loot/schema/homebrew-v2.json`:
  `homebrew-v1` with `version` 2 and a card's `items`, 1 to 100 unique catalog
  ids, never an `hb_` key. The export writes it always; the import reads
  both (`docs/decisions/2026-10-21-the-homebrew-export-writes-homebrew-v2-always.md`).
  Frozen as `homebrew-v1` is: any other change is `homebrew-v3.json`. Its
  other definitions equal `homebrew-v1.json`'s (`lib/homebrewFile.test.ts`);
  fixtures `export.json`, `example.json`, `example-v2.json` and
  `errors-v2.json`; `llms.txt`, "Homebrew items as a file (homebrew-v2)" and
  its "Book items in a card", describes it. The schema's description keeps
  its published wording ("...only when a card holds them, else version 1",
  and the `llms.txt` section name it gives); `llms.txt` and this section
  carry the rule.
- The account's data zip (`daggerheart-loot-data-<YYYY-MM-DD>.zip`, from
  «Скачать мои данные» on `#/account`): one JSON file per kind at the root,
  each with its own `format` and `version`: `lists.json`, exactly the lists
  file of every account list (`import-v1`, `import-v2` when it holds a
  homebrew entry, or `import-v3` when it holds a GM-only entry), then
  `homebrew.json`, exactly the account's whole `homebrew-v2` file, when the
  account holds a source, a card or an item. Frozen: a data zip written today imports for good
  ("The letter tiers" below names the one exception), and a new kind is
  a new root file. A data zip holds its files at its root and no folders;
  every entry is stored (method 0) with a UTF-8 name (flag bit 11), no
  zip64, no encryption, one disk, at most 1000 entries. The import reads a
  zip of at most 10 MB whose chosen file is at most 5 MB. «Импорт из файла»
  on `#/lists` reads its `lists.json` and «Импорт из файла» on
  «Хоумбрю» its `homebrew.json`, each
  naming the other file with its page; a restore into another account is
  `homebrew.json` first, then `lists.json`
  (`docs/decisions/2026-10-02-a-lists-file-is-version-2-only-when-it-holds-homebrew.md`).
  The pins are `docs/fixtures/import/data.zip`, the zip of `export.json`
  (an account with no own item), and `docs/fixtures/import/data-homebrew.zip`,
  the zip of `export-v2.json` (gm1's lists, the axe as a homebrew entry) and
  `docs/fixtures/homebrew-file/export.json`, each byte for byte.

### The letter tiers

One recorded exception to the rules above: on 2026-12-31 the values `"A"` and `"C"` left
`tier` and `eq.tier` of `homebrew-v1`, `homebrew-v2`, `import-v2` and `import-v3` in place,
and a snapshot of equipment holds no `tier` beside `eq`. No stored item held one (69 items,
read 2026-12-30), and a new version would keep the old values readable for good. The loss: a
homebrew file, a lists file or a data zip exported before that date that holds one is refused
whole, with each such field, its path and the values `1, 2, 3, 4` named; its author deletes
the key (`llms.txt`, "Version 2: homebrew entries (import-v2)", says which). There is no
conversion (owner;
`docs/decisions/2026-12-31-artifact-and-cursed-are-sections-of-vault-of-ages-not-tiers.md`).

### Formatted text

A text field marked Markdown carries the formatted-text subset of
`docs/specs/FEATURES.md`, "Records", "Formatted text"; a file written before
2026-10-15 is read the same way. Plain text is valid subset text, so no file
version and no fixture changed. Stored homebrew text is read as Markdown with
no migration: a pair of `*` draws italics or bold, a `\` before an ASCII
punctuation character is hidden, a line that starts "1. " is a numbered list,
and a `|` line above a separator line is a table. A stored list or entry note
is read the same way, with no migration. The catalog text follows the catalog
style of `FEATURES.md`, "Records", "Catalog style" (`***Name:***` names, bold
costs, italic conditions); its plain text did not change, so `catalog.csv` and
the stubs did not change. The app no longer finds labels by a colon.

| Artifact | Field | Carries |
|---|---|---|
| `data.js`, `data.json` | `ende`, `rud` of records, `sets` and `refs` | Markdown subset source |
| `names.json` | `sets[k].ende`, `sets[k].rud` | Markdown subset source, as `data.js` |
| `catalog.csv` | `text_ru`, `text_en` | plain text (`markupText`, newlines folded) |
| `i/<id>.html`, `i/en/<id>.html` (stubs and app documents) | meta and Open Graph description, the stub's visible body | plain text |
| Preview host cards (`/h/`, `/s/`) | description, set bonus, players' note | plain text, cut by `fit` |
| `homebrew_items.content`, `homebrew_cards.content` | `ende`, `rud` | Markdown subset source |
| `lists.player_note`, `lists.gm_note`, `list_entries.player_note`, `list_entries.gm_note` | notes | Markdown subset source |
| `import-v1`, `import-v2`, `import-v3` files | list and entry `player_note`, `gm_note` | Markdown subset source |
| `homebrew-v1`, `homebrew-v2` files | item and card `ende`, `rud` | Markdown subset source |
| `import-v2`, `import-v3` files | entry `snapshot` `ende`, `rud` and its `cards` texts | Markdown subset source |
| Clipboard «Скопировать» | `text/plain`; `text/html` | plain text; flat HTML (`<b>`, `<i>`, `<br>`) |
| Names, subtitles, source and section names | all | plain text, never parsed |

`data.js` assigns `window.LOOT` from a classic script. That is not decoration:
the dataset is cached apart from the hashed bundle, so a code change does not
send the data again, and the app reads it at boot with no async bootstrap
and no loading state. (It began as a script because `fetch()` of a local
JSON is blocked under `file://`, retired 2026-09-24.) Any build must keep
loading the data this way, and read it through one typed adapter rather than
importing it.

The build appends one line to the published `data.js`: `window.LOOT_V = {...}`,
the record links' card versions (section 5), from `card-versions.json`, which
`node tools/build.js` writes (`tools/data-script.js`). The source `data.js`
never holds `LOOT_V`. An artwork refresh changes a version, so it changes the
published `data.js`, and a reader downloads it again after such a deploy.

`data.json` and `catalog.csv` are not committed, like `names.json`:
`node tools/build.js` writes them from `data.js` and the deploy publishes
them at the same URLs. Vitest reads the catalog from `data.js` through
`app/src/test/loot.ts`, which calls the same `tools/derived.js` functions.
A data change has no readable diff in git
(`docs/decisions/2026-10-28-data-json-and-catalog-csv-leave-git-the-build.md`).

## 5. Static asset paths

`img/<id>.webp`, `og/<id>.jpg`, `card/*.svg`, `i/<id>.html`, `i/en/<id>.html`,
`en/` (the file `en/index.html`), `og/_share.jpg`, `og/_share_en.jpg`,
`names.json`, `catalog-index.csv`, `schema/import-v1.json`, `schema/import-v2.json`,
`schema/import-v3.json`, `schema/homebrew-v1.json` and `schema/homebrew-v2.json`.
Referenced from outside (link previews, other people's bookmarks), so the
layout is public. `i/<id>.html` and the site root keep a Russian preview;
`i/en/<id>.html` and `en/` are their English counterparts (issue 64,
`docs/specs/I18N.md`). On the site each of them is the app document with that
card in its head; on the old host's mirror, a page that redirects to the site.

`img/<id>.webp`, `og/<id>.jpg`, `card/*.svg` and the two site cards
`og/_share.jpg` and `og/_share_en.jpg` are committed and published as they
are; `tools/artwork/cards.mjs` renders the two cards (`docs/artwork.md`, "The
site share cards"). `i/<id>.html`, `i/en/<id>.html`, `en/index.html`,
`names.json`, `catalog-index.csv`, the entry document and `assets/` are not
committed: they are what the build emits (`node tools/build.js` for the
mirror's `i/`, `i/en/` and `en/`, `names.json` and `catalog-index.csv`;
`app/index.html` and the bundle become `dist/index.html`, the site's app
documents `dist/i/`, `dist/i/en/` and `dist/en/`, and the hashed files under
`dist/assets/`, whose names change with every build and are not public), and
the deploy job publishes them from the build rather than from a committed file. Nothing about
the frozen paths above changes with them.

`manifest.webmanifest`, `sw.js` and `icons/` are build outputs too, published
the same way as `assets/`: Vite copies them verbatim from `app/public/`. The
URL `sw.js` stays stable once published, because every registered worker
keeps polling it; the worker stays registered and caches only pictures and
hashed build files (`docs/specs/META.md` section 9).

`pages/<name>.html` (Russian) and `pages/en/<name>.html` (English) are the
site's static pages, one copy per language: `install`, `privacy`, `terms`,
`ai` (the user page of the MCP endpoint) and `developers` (the API
reference). The `privacy` and `terms` URLs are frozen once submitted to the
Google OAuth console. `tools/build-pages.js` generates them from
`pages/src/<name>.html` and `pages/src/en/<name>.html` through
`node tools/build.js`, and the deploy job publishes them from the build, like
`i/`; `pages/src/` is never published. A page URL is public once something
outside links to it (`docs/specs/META.md` section 9, "Static pages").

`img/thumb/<id>.webp` is a 160x160 derivative of `img/<id>.webp`, one per
picture, committed and published with `img/`;
`tools/artwork/` writes it (`docs/artwork.md`, "Thumbnails"). It is internal:
the app draws it in rows, and nothing outside links to it, so
`docs/fixtures/`, `tests/contracts.js` and `llms.txt` do not name it - on the
same footing as the `tools/artwork/` paragraph below.

A record with no picture has no `img/` or `og/` file; its link card names the
site card of its language, `og/_share.jpg` or `og/_share_en.jpg`, as a large
card. The placeholder `img/_none.webp`, its thumbnail and `og/_none.jpg` were
removed on 2026-10-29 (owner); a messenger that cached a card before then keeps
a dead picture until it fetches the page again.

`<id>` in `img/<id>.webp` and `og/<id>.jpg` is the **asset id**, not
necessarily the record id: it is the basename of a record's `img` field, and
several records may share one asset (`tools/build-share-pages.js` derives the
`og:image` tag from `img`, never from `id`, so this is already the rule the
code enforces, not a new one). In both directions: replacing a shared asset
never creates `og/<some-other-sharing-record's-id>.jpg`, and a new record
that joins an existing asset gets no `img/` or `og/` file of its own.

`tools/artwork/` (see `.claude/README.md`, "Artwork tooling") enforces this
same rule at write time rather than only documenting it, so its shipment
was deliberately not treated as a new contract: `docs/fixtures/`,
`tests/contracts.js` and `llms.txt` state behavior the code already
enforced, not a new promise the code just started keeping.

**The site's host.** The origin `https://daggerheart-loot.pages.dev` (the
Cloudflare Pages project `daggerheart-loot`) is frozen: only this production
host is handed out, never a deployment host. Since the task `cloudflare-pages`
(2026-10-28) it is `<site>`: Pages serves every path above as a static file,
answers every route path with the app document (section 1), and an unknown
path answers `404.html` with status 404 (an unknown record id `/i/zzzz` too). A `.html` path answers
308 to the same path without `.html` (`i/<id>.html` to `i/<id>`,
`en/index.html` to `en/`), so every frozen `.html` URL keeps opening through
one redirect. The path `/mcp` is the MCP endpoint and `/mcp/me` its account
endpoint (section 6); every other path under `/mcp/` answers 404, and the deploy refuses a published `mcp`. The path `/api/` is reserved for the read API (section 6), whose
static part is `/api/v1/catalog/`; the deploy refuses any other published file under
`api/`. `/.well-known/oauth-protected-resource/` holds the account tier's metadata
(section 6), which the worker answers, and the deploy refuses a published file there. `apidata/` is internal:
the projections of the worker, changed without notice, like `img/thumb/`.

**The record link.** The app and every tool hand out a record as
`<site>i/<id>?v=<v>` in Russian and `<site>i/en/<id>?v=<v>` in English
(owner, 2026-10-28). The address bar on a record page carries the same `?v`
at once, so a link copied from the bar equals the copy button's (owner,
2026-10-28). `<v>` is the record's card version from the build's map:
opaque, so nothing parses it; a changed card is a new URL to a messenger's
cache. A record the map does not hold gets the link without `?v`. The host
ignores the query and answers the record's app document: the app runs at the
same URL with no redirect, and a crawler reads the record's card from the head.
The card fields' `og:url` and `canonical` and the `url` column of
`catalog.csv` are the extensionless link without `?v`. The fixture is
`docs/fixtures/urls/record.json`: `build` holds the links, `serve` the host's
answers.

**The old host.** `https://artex-x.github.io/daggerheart-loot/` (GitHub Pages)
serves the same files as a mirror, without `assets/`, `data.js` and the
install guide: its root forwards to `<site>` with the fragment, its `i/`,
`i/en/` and `en/` are the redirect pages of `tools/build-share-pages.js` (to
`<site>i/<id>`, `<site>i/en/<id>` and `<site>en/` with the fragment), and its
`sw.js` unregisters itself (`docs/specs/META.md` section 9, "The old host").
The file schemas keep their `$id` there (section 4), and the mirror keeps
each one readable.

**The link cards.** A card path answers the app document with the link card
in its head: a messenger reads the card, and a person's browser runs the app
at the same URL with no redirect. The status is the card's (200, 404 for a
not-found card, 503 for a failed read). When the worker cannot read the app
document (`index.html` from the deployment's own files), it answers the card
page instead, which redirects a person to the route's `#/` form. The
families, each also with `/en` after the origin for the English card and the
English app:

- `https://daggerheart-loot.pages.dev/h/<uuid>`, a homebrew item
- `https://daggerheart-loot.pages.dev/s/<token>[/f_<filter>]`, a share link
- `https://daggerheart-loot.pages.dev/p/<id>`, a print set
- `https://daggerheart-loot.pages.dev/tables/<table>[/<tail>]`, a catalog
  table, one of its blocks or its filter; `homebrew` and an unread
  `names.json` draw the site's words

Of the families, the app adds `?v=<v>` to `/h/` and `/s/` links only: opaque, a version of
what the card draws, so a changed card is a new URL to a messenger's cache.
The address bar on an item and a share link page carries the same `?v` once
the page has read its card; a navigation drops it.
The host ignores every query. A path run (an id, a token, a table or a
tail) past 2048 characters reads as empty. Only `GET` and `HEAD` are
answered; any other method answers 405 with `Allow: GET, HEAD`.
`preview/public/_routes.json` sends only these families and the read API (`/api/*`,
section 6) to the worker; every other path is a static file of the site or the 404 page. A deployment or
branch host answers 301 to the same path and query on the production host
for a family path. The fixture is `docs/fixtures/urls/preview.json`: `routes`
is the routes file's list, `build` holds the links the app hands out, `serve`
the host's answers (a `static` row is a path Pages serves, not the worker;
`app` is the card page's redirect target, the answer when the app document
cannot be read).

## 6. The read API

A public, read-only API on the site's host, served by the same stateless worker
as the link cards (`preview/api/`, `preview/api/openapi.json`; decisions "The
read API and MCP are one stateless worker over build-time projections", "The app
keeps its logic; the API runs the same pure modules" and "API v1 is public read,
frozen, with a v2 beside it for a break"). It needs no key. Every operation outside
`/api/v1/me/` is tier T0: it ignores an `Authorization` header and never forwards it, so every
Supabase read runs as the anon reader and an answer never depends on the caller. The
account tier under `/api/v1/me/` is "Account API" below.
Fixtures: `docs/fixtures/api/v1/`, built from a pinned small catalog (`catalog.json`), so
their values are examples; checked by `preview/api/api.test.mjs` byte for
byte and by `tests/contracts.js`; the MCP endpoint's are `docs/fixtures/mcp/`, checked
by `preview/api/mcp.test.mjs`.

| Operation | Answer |
|---|---|
| `GET /api/v1/` | `daggerheart-loot/api-index` v1: `api_version`, `links` (`openapi`, `openapi_view`, `llms_txt`, `developers` and `ai` as `{ ru, en }`, `mcp`, `mcp_me`, `catalog`, `file_formats` as `{ lists, homebrew }`), `auth` (`public`, `account`, `metadata`) and `limits`; the OpenAPI document's `ETag` |
| `GET /api/v1/openapi.json` | the OpenAPI 3.1 description |
| `GET /api/v1/rolls` | `daggerheart-loot/api-rolls` v1 |
| `POST /api/v1/rolls/{section}` | `daggerheart-loot/api-roll` v1; `results` holds at most 4 records on the `std`, `alt`, `table` and `part` modes and at most `limits.draw_records` on `set` (the section `catalog`) |
| `GET /api/v1/tables` | `daggerheart-loot/api-tables` v1 |
| `GET /api/v1/tables/{table}` | `daggerheart-loot/api-table` v1; `part` is required on `eq_weapon`, `eq_secondary` and `eq_armor`; `filter` narrows the rows |
| `GET /api/v1/records` | `daggerheart-loot/api-search` v1: a search by name and facets |
| `GET /api/v1/records/{id}` | `daggerheart-loot/record` v1 |
| `GET /api/v1/records-by-id` | `daggerheart-loot/api-record-batch` v1: the records of 1-10 `ids` and the `missing` ids |
| `GET /api/v1/homebrew-items/{uuid}` | `daggerheart-loot/record` v1 |
| `GET /api/v1/shared-lists/{token}` | `daggerheart-loot/api-shared-list` v1 |
| `POST /api/v1/file-checks` | `daggerheart-loot/api-file-check` v1: the check of an import file |
| `GET /api/v1/file-formats/{file_kind}` | `daggerheart-loot/api-file-format` v1: how to write a lists file (`lists`) or a homebrew file (`homebrew`) |

The bulk catalog is not an operation: `/api/v1/catalog/index.json`
(`daggerheart-loot/api-catalog` v1) names the absolute URLs of its chunk files
`/api/v1/catalog/<n>.json` (`daggerheart-loot/api-catalog-chunk` v1), and lists
every catalog record as `{ id, rev, chunk }`. They are static files that Pages
serves (`_routes.json` excludes the prefix), so a pull costs no Functions request.
A client compares `data_version` and each `rev` with what it holds and reads only
the chunks of the changed ids; a chunk whose `data_version` differs from the
index's, or a chunk URL that answers 404, means a deploy happened between the
reads, and the client reads the index again. Frozen: the index URL, both schemas,
the `rev` rule (an opaque string, compared for equality only, changed whenever the
record's JSON changes, and possibly at other times) and each `chunks` entry being
an absolute URL. Not frozen: the chunk names, their count and the ids a chunk
holds. A miss under `/api/v1/catalog/` is the 404 page of Pages, not JSON. The
files answer `Access-Control-Allow-Origin: *` from Pages, which
`tools/check-site.mjs` holds for the index and for one `img/` picture.

**Frozen at v1.** The paths, the parameter names, the field names, the values of
each answer's `format` and the CORS rule. A new optional parameter, a new field, a
new resource and a wider value list change in place. The numbers of a `price_guess`
(below) are data, not frozen: a change to its bands takes a patch number. Anything else
is `/api/v2/` beside v1. A client ignores unknown fields. A client that meets an error `code` it
does not know acts on the HTTP status; a `code` keeps its status and meaning for
good. Every answer names its `format` and `version`. The version (`info.version`,
`api_version`) is not the path's `v1`: an addition raises the minor number and a fix the
patch number, in the same commit. One exception, for security: since 1.6.0 the id of a
**new** homebrew item must be a version 4 uuid, because it is the item's public address
(decision "A new item's id is random and an import id belongs to one file"); held rows keep
their ids, and a create that names a held row answers as before. A second exception, by the
owner: 1.8.0 (2026-12-31) removed the values `A` and `C` from `tier` and `tiers`, which named
two sections of Vault of Ages. Its 14 artifacts and cursed objects answer `tier` `null`, so
`stats.tier` may be `null` too, and name their section in `path`; a request with either value
is 400. The part `A` of an equipment table left, and `none` (the equipment with no tier) came;
the parts `A` and `C` of `vault_of_ages` stay, because they name sections
(decision "Artifact and cursed are sections of Vault of Ages, not tiers").

**Links.** A record's `link` is what the app's `linkToRecord` hands out (section 5, "The
record link"): `<site>i/<id>?v=<v>` and `<site>i/en/<id>?v=<v>` for a catalog record, with
`<v>` from the build's card-version map, `<site>h/<uuid>?v=<v>` and `<site>en/h/<uuid>?v=<v>`
for a homebrew item. A record the map does not hold has no `?v`. A homebrew entry without an item
id (a `hid`) has no `?v` too: it keeps its `hb_` key as `id` and links `<site>i/<key>`. The `?v` is opaque; the unversioned URL is the canonical `og:url`. A client
stores the link as given. A shared-list answer has no link of its own. The 422 messages keep
their bare app links.

**Answers.** JSON, `Content-Type: application/json; charset=utf-8`. Every text a
person reads is a pair `{ "ru", "en" }` built by the app's own functions: an empty
Russian side takes the English text, English never takes Russian. The error answer
is `{ "format": "daggerheart-loot/api-error", "version": 1, "error": { "code",
"message" } }`; the message is English, names a field and never echoes a value.
Projection answers carry `ETag: "<data_version>-<api_version>"`, opaque to a client; the OpenAPI document's `ETag` is its
version and a hash of its bytes. They carry `Cache-Control: public,
max-age=300` and answer 304 to a matching `If-None-Match`; rolls, homebrew items and
shared lists are `no-store`.

An answer that is not JSON with a `format` of this section comes from the host, not from
the API: the daily quota or a platform limit is spent, and Pages fails open and answers its
HTML 404 page. A client reads it as unavailable, tries again after 00:00 UTC, and never reads
it as `not_found`, also at status 404. The static `/api/v1/catalog/` keeps its own rule (above).

| Status | `code` | When |
|---|---|---|
| 400 | `bad_request` | a parameter or body field fails its schema, or a parameter is given twice; the message names the field |
| 400 | `too_broad` | a search `q` that matches too many records to rank: add a longer word or a facet |
| 404 | `not_found` | an unknown path, section, table, part, record id, homebrew id or share token |
| 405 | `method_not_allowed` | another method; `Allow` names the allowed ones, `OPTIONS` included |
| 413 | `too_large` | a request body past 4096 bytes; a file to check past 32768 bytes |
| 415 | `unsupported_media_type` | a `POST` body that is not `application/json` |
| 422 | `answer_too_large` | a Supabase answer past 65536 bytes; the message gives the app link (a page of list heads: send a smaller `limit`; after a write: the change is saved) |
| 503 | `unavailable` | a file or Supabase read failed, timed out or was invalid; a second `data_version` mismatch |
| 401 | `unauthorized` | account tier: no bearer token; `WWW-Authenticate` names the metadata |
| 401 | `invalid_token` | account tier: not a JWT, another issuer, past `exp`, refused by PostgREST, or an ended connection |
| 403 | `forbidden` | account tier: the app's own session token, or the database guard's refusal of a path |
| 409 | `conflict` | account tier: an id of another account, a key the account holds, a refused write, another set of ids for an order (`error.order`), a record another own set holds (`error.set`), a request decided the other way or expired (`error.status`), a request to the reader's own list or for an item the shared list no longer holds |
| 409 | `short` | account tier: an accept the list cannot fill; `error.short` holds each `{ key, want, have }`; the list did not change, and an unread request is now read and expires within the hour |
| 409 | `limit_reached` | account tier: a limit of the account (`error.limit`, the key; `homebrew_art` for the picture room) |
| 409 | `confirm_required` | account tier: a call that can delete more than one row without `confirm`, or an import that rewrites held rows without `expect_overwrites` (`error.confirm`, the number to send) |
| 412 | `precondition_failed` | account tier: a stale `If-Match`; `ETag` and `error.rev` hold the current rev |
| 422 | `invalid_content` | account tier: homebrew content the app's checks refuse; `error.problems` holds each `{ path, rule, text }`, `text` the app's line in both languages |
| 428 | `precondition_required` | account tier: a list delete, a relative change or a homebrew delete without `If-Match`; a homebrew save with neither `If-Match` nor `If-None-Match: *` |

The check order, pinned by the fixtures: the host guard's 301 (a deployment host or
a branch alias; the one answer without the JSON headers), `OPTIONS` 204, the path
404, the method 405, the section or table id 404, 415, 413, then the body and
schema 400. A path run past 2048 characters reads as empty.

**Search.** `GET /api/v1/records` finds catalog records by name, in both languages at
once, and by facets, in the words and the ranking of the app's `#/search` over names
(decision "API search scans build-time folded names, and file checks start at 32 KB"):
words in any order, a word also finds its other forms (a Snowball stem), a phrase in
quotes matches as typed, a name at a word start ranks above one inside a word. It reads
names only: a word that only a description or a stat line holds finds nothing, and own
items and homebrew are not searched. The parameters are `q` (at most 200 characters and
8 terms), `kind` (`item`, `consumable`, `weapon`, `secondary`, `armor`), `source` (a
source id), `table` (the records of that table, as `GET /api/v1/tables/{table}` lists
them), `tier` (`1`, `2`, `3`, `4`), `rarity`, `limit` (an integer from 1 to
50, default 20) and `fields` (only `summary`, which adds each row's summary; any other
value is a 400 that names `fields`; MCP `search_catalog` takes the same string) and `match`
(only `word`, validated as `fields`: a word of `q` then matches whole words only, the word
or a word with its Snowball stem, so `pet` finds no `Petal`, and a phrase matches whole
words in order; the default stays the substring match, and `too_broad` still counts the
substring candidates, which `match=word` narrows with `wordHit` in `app/src/lib/search.ts`). At least one of `q` and the five facets is required; a `q` with no
terms (`q=`, `q=%20`, `q=""`) reads as absent. A parameter given twice is a 400 that
names it. A query that keeps more than 300 lines to rank, or whose most selective word
has more than 3000 hits in the search text, is 400 `too_broad`: a longer word or a facet
answers it. The answer is `{ "format": "daggerheart-loot/api-search", "version": 1,
"data_version", "total", "rows" }`: `total` counts every match, `rows` holds the first
`limit` of them in rank order (catalog order without `q`), and a row is `{ id, name,
kind, source, table, table_id, tier, rarity, link }`, with `summary` after `name` only on
`fields=summary`; each field but `summary` and `table_id` is the record's of the same name and `link` equal to the record's (`?v` included). `table_id` is the
record's table by the id `GET /api/v1/tables` names it (`hnf_item` is
`hope_and_fear_item`), `null` when `table` is `null`. The answer carries the projection's `ETag` and `Cache-Control: public, max-age=300`.

**Summary.** A search row's `summary` is a pair of one plain-text line per language,
built at build time from the record's own data (`tools/api-data.mjs` `summaryOf`; no
other source): the record's `plain` text with every run of white space as one space, or
its `stats.statline` when the text is empty, else empty. Past 120 characters it keeps its
first 118 characters up to their last space (the first 117 characters when that space is
in the first 60 or there is none),
drops a trailing comma, colon, semicolon, period, dash or space and adds `...`; the result
is at most 120 characters. The Russian side derives from the Russian `plain`, which takes
the English text when the record has no translation. It is a hint for which records to
read, not the text: the search still reads names only. Only a search with
`fields=summary` reads summary files, and only those of the answered rows
(`apidata/summary/`), so a search without it or with no rows reads none. The opt-in keeps
the default search at the CPU cost it had before the summaries (decision "A batch read
has its own path, and search rows carry a built summary").

**Price guess and stat lines.** Every record (catalog and homebrew) carries `price_guess`
`{ gold, min, max }` after `rarity`: the band of `app/src/lib/money.ts` `guessBand` and its
middle `guessPrice`, the guess the app writes on a list entry, or `null` when the record
gives no band; a catalog record's is built at build time. An equipment band of tier 1-4
is the SRD 2.0's Average Costs range of the tier (p. 91), one for weapons, secondaries and armor. A
loot band is a guess from community spreadsheets, by rarity (decision "The price guess
follows the SRD for equipment and community sheets for loot"). Loot with no rarity takes the
band of its printed tier (Vault of Ages, Mighty Treasures). An artifact or a cursed object of
Vault of Ages takes the legendary band of an item or a consumable, a weapon among them that of
an item; any other equipment with no tier has no guess. The values are data: they
can change with a patch number. A row of an equipment table
(`eq_weapon`, `eq_secondary`, `eq_armor`) carries `statline` after `rung`, equal to its
record's `stats.statline`. The worker writes it from the row's kind, tier and facets and
the build's stat parts `d` (`tools/api-data.mjs` `statPartsOf`), and drops `f` and `d`
from the answer: a whole statline per row would take `eq_weapon`'s parts past their
131072-byte budget at three times today's size (with `d`, and with the tier facet read from
the row: 126817 B for part 2, measured 2026-12-29).

**Batch read.** `GET /api/v1/records-by-id` with `ids=<id>,<id>` answers `{ "format":
"daggerheart-loot/api-record-batch", "version": 1, "data_version", "records", "missing"
}`: `records` holds the neutral record of each id the catalog holds, equal to `GET
/api/v1/records/{id}`, in the order of `ids`; `missing` names each id the catalog does
not hold, in the same order, and the other records still answer (200, also when every id
is missing). An id given twice answers once. `ids` is required: 1 to 10 ids separated by
commas, each of the record id shape (`[A-Za-z0-9_-]`, 1-64 characters); an empty piece,
another shape, more than 10 ids or a value past 650 characters is 400 `bad_request` that
names `ids` and never echoes it. The cap bounds one call's chunk reads to 10; a cap may
rise, never fall. The one exception: the cap shipped at 20 and fell to 10 before any
known client used it, because a production reading of 20 ids in 20 chunks was 41.5 ms
cold (decision "A batch read has its own path, and search rows carry a built summary");
the owner then decided that the cap stays 10 (decision "The batch cap stays 10, and text
search is not built"). Each chunk is read once per call, and only the bytes of its answered
record lines are decoded. The answer carries the projection's `ETag` and
`Cache-Control: public, max-age=300`.

**Whole-catalog draw.** The roll section `catalog` (mode `set`; MCP `roll` with
`section: "catalog"`) draws a random set over the whole catalog with the pool and tier rules
of the app's «Вся база» mode (`app/src/lib/catalogRoll.ts`; decision "Own items join an MCP
draw through an account tool"). The body holds exactly one of `count` (1 to
`limits.draw_records`, from every type at once) and `counts` (an object of the closed keys
`weapon`, `secondary`, `armor`, `item`, `consumable`, each 0-10, a missing key 0, the total
1 to `limits.draw_records`; another key is 400, while an unknown body field is ignored), and
`tiers` (a non-empty list of `1`-`4`; left out, every record, the untiered ones
included), `books` (a non-empty list of the 16 loot source ids, `community` included; left
out, every book), `frames` (0-4 frame ids; left out or empty, none) and `exclude` (0-50
record ids; left out or empty, none). An empty `tiers` or `books` is 400. `tiers` applies
the app's tier rule: the book tier where printed, else a rarity gives its tiers by the
alternate tables' advice (a Core or Hope & Fear record's alternate-table rarity, or the
rarity a Many Worlds Tavern or Fitzgibbon's book prints, the `data.json` field
`print_rarity`; the record's `rarity` stays the alternate tables' only); a record with
neither fits every tier from 1 to 4. `search_catalog`'s `tier` facet reads
the book tier only. `books` stands beside `std`'s `sources` for the same concept because the
draw keeps the campaign frames apart in `frames`. An upgrade line is one entry, drawn at a
random picked tier; no record and no line comes twice; an `exclude` id removes its whole
entry (a line at every tier), and an unknown id is ignored. The answer is `api-roll` v1 with
`dice` `{ kind: "draw", count | counts, pool }`: `count` or `counts` as drawn (a count past
its pool is cut to it), `pool` each asked type's pool size before `exclude` (`counts` reads
only the types with a count above 0, and a type it does not ask has `pool` 0); `results` in
type order, each `{ record, n }`, `n` the record's place in its type's pool. Every asked pool
empty is 200 with no results. The cap `limits.draw_records` is 5: it keeps a call to at most
5 chunk reads. Most of the CPU is fixed per call (the draw file parses, the decode and the
pool build), so a cold 5-record draw also models past the 10 ms CPU limit (21-29 ms) and
stays inside the cold envelope the owner accepted (`.claude/README.md`, "Quotas, recovery
and failure"); a cap may rise, never fall. The draw
is random per request and stores nothing; to reroll, a client sends the records it keeps in
`exclude`.

**Filter.** `filter` on `GET /api/v1/tables/{table}` is the tables page's `f_` segment
(`docs/specs/ROUTES.md`, "Filter grammar"; at most 512 characters, starting with `f_`,
otherwise 400) and keeps the rows the page keeps for it, on the table and part asked; a
group the table does not offer and a retired value are ignored, as the page ignores them.

**File checks.** `POST /api/v1/file-checks` checks the text of a lists file (`import-v1`,
`import-v2`, `import-v3`) or a homebrew file (`homebrew-v1`, `homebrew-v2`) with the
app's own parsers and report builders. The body is the file itself, `application/json` (415
otherwise) and at most 32768 bytes of UTF-8 (413 `too_large` before any parse); bytes that are not UTF-8 answer `not_json`, as the import
reads them; a cap
may rise later, never fall. The answer is always 200 once the body is read, `{ "format":
"daggerheart-loot/api-file-check", "version": 1, "file": { "format", "version", "schema" },
"ok", "reason", "message", "lines", "more", "counts" }`, `no-store`: `file.format` is
`daggerheart-loot/lists`, `daggerheart-loot/homebrew` or null, `file.version` the file's
version when an integer, else null, and `file.schema` the URL `<site>schema/import-v<n>.json`
or `<site>schema/homebrew-v<n>.json` of that version (the newest one when the import does not
read the file's version), null when `file.format` is null; `reason` is null when `ok`, else `not_json`,
`unknown_format`, `version`, `empty` or `errors`; `message` is the panel's refusal text as a
pair for the first four reasons, else null; `lines` are `{ list, text, level, id }` with `text` a
pair: the error lines for `errors`, the skip lines of a good lists file, the note lines of a
good homebrew file, at most the first 50 (`more` counts the rest), `list` the 0-based list
index of a lists file's line, else null, `level` `error`, `skip` or `note`, and `id` the
record id of a lists file's entry or the `hb_` key of a homebrew file's object the line is
about, else null; `counts` is null unless `ok`, `{ lists, entries, skipped }`
or `{ books, sections, cards, items }`. The lines are the import panel's (`lib/importReport.ts`,
`lib/homebrewReport.ts`): an `enum` line of a homebrew file names the allowed values as JSON
(`eq.cls "physical": not an allowed value - allowed: "phy", "mag"`), as a lists file's
does. The check reads the catalog only, with no account:
a homebrew entry without a snapshot is skipped as `unheld`, an error line of a lists file
names its entry by item id without the record's name, and a skip line of a lists file
gives its position only. A zip file is not checked. The `check_file` description holds a
minimal lists file and a minimal homebrew file that the check accepts with no line, and
the URLs of the two newest schemas; `preview/api/api.test.mjs` checks both examples.

**File formats.** `GET /api/v1/file-formats/{file_kind}` (MCP `get_file_format`) with
`file_kind` `lists` or `homebrew` answers `{ "format": "daggerheart-loot/api-file-format",
"version": 1, "data_version", "kind", "file", "rules", "fields", "example" }`: `file` is `{
format, version, versions, schema }` (the value of the file's `format` key, the newest version,
every version the import reads, and the URL of the newest version's schema on the site);
`rules` are the sentences a field table cannot show; `fields` has one row a key of the newest
schema in schema order, `{ path, required, type, values, default?, min?, max?, max_length?,
max_items?, note }` (`path` marks an array's items with `[]`, `required` is whether its
object requires it, `values` the schema's `enum` or `const`, else null, `note` its
description; a lists file's `snapshot` is one row without its own fields); `example` is
`docs/fixtures/import/example-v3.json` or `docs/fixtures/homebrew-file/example-v2.json`. The
build writes each answer but its schema URL to `apidata/file-format/<kind>.json` from
`schema/` (`tools/api-data.mjs`); another `file_kind` is 404. The answer carries the
projection's `ETag` and `Cache-Control: public, max-age=300`.

**CORS.** Every answer under `/api/` outside `/api/v1/me/` carries `Access-Control-Allow-Origin: *`, none
carries `Access-Control-Allow-Credentials` or `Vary: Origin`, and every worker answer
(all of `/api/` outside `/api/v1/catalog/`) also carries `X-Content-Type-Options:
nosniff` and a CSP with `sandbox`. `OPTIONS` on bare `/api` and on any path under
`/api/` outside `/api/v1/catalog/` and `/api/v1/me/` answers 204 with
`Access-Control-Allow-Methods: GET, POST, OPTIONS`,
`Access-Control-Allow-Headers: Content-Type` and `Access-Control-Max-Age: 86400`,
and reads no file. A browser revalidates a cached answer with its `ETag` by itself, so no
header is listed for it. Each preflight is one Functions request on the shared quota.
`_headers` never carries an `Access-Control-Allow-Origin` line.

**Account API.** `/api/v1/me/` is the reader's own data through a connected app
(decision "A connected app reaches only the API's account scope"): every operation
declares `security` `supabaseOAuth` in `openapi.json` and does what a screen of the
app does, through the call that screen makes (`apply_list_writes` with the ops of
`lib/cloudLists.ts`, a `lists` update or delete by revision, the share, copy and
import functions); files are the app's own (`lib/bundle.ts`). The worker relays the
token to Supabase with the publishable key and stores nothing; the database guard
bounds what the token reaches. Homebrew writes are the table writes and functions of
the homebrew screens (a create by a client-made id that ignores a duplicate, an update
by revision with the read-back rule, `move_homebrew_items`, `delete_homebrew_items`,
`import_homebrew`, the picture uploads), checked by `lib/homebrew.ts` and the
editor-level checks of `lib/homebrewForm.ts`; files are `lib/homebrewFile.ts`'s.
Fixtures: `docs/fixtures/api/v1/me-*.json` and `docs/fixtures/mcp/me-*.json`, checked
by `preview/api/me.test.mjs`, `preview/api/me-lists.test.mjs`,
`preview/api/me-homebrew.test.mjs`, `preview/api/me-requests.test.mjs` and
`preview/api/me-print.test.mjs` and `preview/api/me-rolls.test.mjs`. Requests and print sets are the calls of the requests
panel and of «Печать» (`apply_purchase_request`, `decline_purchase_request`,
`mark_list_read`, `create_purchase_request`, a `list_notices` delete,
`create_print_set`).

| Operation | Answer |
|---|---|
| `GET /api/v1/me/lists` | `daggerheart-loot/api-my-lists` v1: the heads `{ id, rev, name, entries, updated_at, link }`, `limits` `{ lists, entries }` and `next` |
| `POST /api/v1/me/lists` | `api-my-list` v1, 201; the same `id` again 200 with the list as it is |
| `POST /api/v1/me/lists/delete` | `daggerheart-loot/api-my-results` v1: `{ ids (1-10), confirm }`, one result per id |
| `GET /api/v1/me/lists/file` | `daggerheart-loot/api-my-lists-file` v1: `file` (the app's lists file), `skipped` per list, `next`; `?ids=` (1-10) or every list |
| `POST /api/v1/me/lists/copies` | `api-my-list` v1, 201: a copy of a shared list `{ token, id? }`; the same `id` again 200 |
| `GET /api/v1/me/lists/{list_id}` | `daggerheart-loot/api-my-list` v1 with `ETag: "<rev>"` |
| `PATCH /api/v1/me/lists/{list_id}` | `api-my-list` v1: `name`, `money_mode`, `player_note`, `gm_note`; optional `If-Match` |
| `DELETE /api/v1/me/lists/{list_id}` | 204; `If-Match` required |
| `POST /api/v1/me/lists/{list_id}/entries` | `api-my-list` v1 with `results`: 1-100 entries by `record_id` |
| `PATCH /api/v1/me/lists/{list_id}/entries` | `api-my-list` v1 with `results`: `{ ids (1-100), quantity?, gm_only?, price? }` |
| `POST /api/v1/me/lists/{list_id}/entries/delete` | `api-my-list` v1 with `results`: `{ entries: [{ id, quantity? }] (1-100), confirm }` |
| `PATCH /api/v1/me/lists/{list_id}/entries/{entry_id}` | `api-my-list` v1 |
| `DELETE /api/v1/me/lists/{list_id}/entries/{entry_id}` | 204 |
| `PUT /api/v1/me/lists/{list_id}/order` | `api-my-list` v1: `{ ids }`, every entry id once |
| `GET /api/v1/me/lists/{list_id}/shares` | `daggerheart-loot/api-my-share-links` v1: `{ id, audience, created_at, revoked_at, link }`, stopped ones too |
| `POST /api/v1/me/lists/{list_id}/shares` | `daggerheart-loot/api-my-share-link` v1, 201 for a new link, 200 for the active one: `{ audience, replaces? }`; `replaces` of the other audience's link is 400 |
| `DELETE /api/v1/me/share-links/{share_id}` | 204 |
| `POST /api/v1/me/imports` | `daggerheart-loot/api-import` v1: `{ file, import_id?, dry_run?, mode?, targets?, expect_overwrites? }`, a lists file or a homebrew file; a homebrew file answers `targets` and `import_homebrew`'s counts as `created`; a source named as a reserved name comes in with « 2», and a custom name of `targets` that is one is refused (below) |
| `GET /api/v1/me/homebrew-items` | `daggerheart-loot/api-my-homebrew-items` v1: the heads `{ id, key, rev, updated_at, link }` (`link` without a card version), `limits` `{ items }` and `next`; `?ids=` (1-10 own ids) answers those heads and their `records` |
| `POST /api/v1/me/homebrew-items/delete` | `api-my-results` v1: `{ ids (1-100), confirm }`, every item or none |
| `POST /api/v1/me/homebrew-items/move` | `api-my-results` v1 with each `rev`: `{ items: [{ id, rev }] (1-100), source, section }`, every item or none; a moved rev 412 |
| `POST /api/v1/me/homebrew-items/copies` | `daggerheart-loot/api-my-item` v1, 201 (the same `id` again 200): `{ from, id? }`, a catalog id or another account's item; adds `picture` and `relinked` |
| `GET /api/v1/me/homebrew-items/{item_id}` | `daggerheart-loot/api-my-item` v1: `id`, `key`, `rev`, `updated_at`, `link`, `book`, `art`, `content`, `record` (equal to `GET /api/v1/homebrew-items/{uuid}`), `ETag` |
| `PUT /api/v1/me/homebrew-items/{item_id}` | `api-my-item` v1: `{ content, book?, key? }`; `If-None-Match: *` creates (201), `If-Match: "<rev>"` replaces, `If-Match: *` writes over any revision |
| `DELETE /api/v1/me/homebrew-items/{item_id}` | 204; `If-Match` required |
| `PUT /api/v1/me/homebrew-items/{item_id}/picture` | `api-my-item` v1: JSON `{ from }` (another record's picture), or `multipart/form-data` `full` (640 x 640) and `thumb` (160 x 160) WebP, each at most 204800 bytes, the body at most 413696 |
| `DELETE /api/v1/me/homebrew-items/{item_id}/picture` | `api-my-item` v1 with `art` null |
| `GET /api/v1/me/homebrew-sources` | `daggerheart-loot/api-my-sources` v1: `{ id, key, rev, updated_at, content }`, `limits` `{ sources }`, `next` |
| `PUT /api/v1/me/homebrew-sources/{source_id}` | `daggerheart-loot/api-my-source` v1: `{ content, key? }` (names and sections); the item save's headers; a new or changed name that is reserved is 422 `duplicate` (below) |
| `DELETE /api/v1/me/homebrew-sources/{source_id}` | 204; `If-Match` required; its items and cards move to the default source |
| `GET /api/v1/me/homebrew-cards` | `daggerheart-loot/api-my-cards` v1: `{ id, key, kind, book, rev, updated_at, content }`, `limits` `{ cards }`, `next` |
| `PUT /api/v1/me/homebrew-cards/{card_id}` | `daggerheart-loot/api-my-card` v1: `{ kind, book?, content, key? }`; the kind never changes; the item save's headers |
| `DELETE /api/v1/me/homebrew-cards/{card_id}` | 204; `If-Match` required |
| `POST /api/v1/me/homebrew-cards/{card_id}/members` | `api-my-card` v1 with `member` `{ record_id, row, rev }`: `{ record_id, move? }` |
| `POST /api/v1/me/homebrew-cards/{card_id}/members/delete` | `api-my-card` v1 with `member`: `{ record_id }` |
| `GET /api/v1/me/homebrew/file` | `daggerheart-loot/api-my-homebrew-file` v1: `file` (the app's homebrew file) and `next`; `?items=` (1-100), `?source=` (an id or `home`) or every item |
| `GET /api/v1/me/lists/{list_id}/requests` | `daggerheart-loot/api-my-requests` v1: the pending requests `{ id, list_id, audience, created_at, read_at, expires_at, expired, lines }` (each line `{ key, quantity, price_coins, applied_quantity }`), paged; the first page's newest 150 `notices` `{ id, key, record_id, kind, name, created_at, read_at }`, newest first, and `notices_more` true when the list holds more (`notices` null when they pass the read cap; the requests still answer); both null on a later page |
| `POST /api/v1/me/requests/{request_id}/accept` | `daggerheart-loot/api-my-request` v1 (`status` `applied`, `taken`, `lines`): `{ clamp? }`; a list that cannot fill it is 409 `short` |
| `POST /api/v1/me/requests/{request_id}/decline` | `api-my-request` v1 with `status` `declined` |
| `POST /api/v1/me/lists/{list_id}/read` | 204 |
| `POST /api/v1/me/notices/delete` | `api-my-results` v1: `{ ids (1-100), confirm }` |
| `POST /api/v1/me/shared-lists/{token}/requests` | `daggerheart-loot/api-sent-request` v1, 201: `{ id?, lines: [{ key, quantity }] (1-100) }` |
| `GET /api/v1/me/requests` | `daggerheart-loot/api-my-pending-requests` v1: the pending heads of every list (as `list_requests` without `lines`), paged; the first page's `unread_notices` `[{ list_id, count }]` (null on a later page) |
| `POST /api/v1/me/print-sets` | `daggerheart-loot/api-print-set` v1, 201: `{ id, link, link_en, cards, cut, skipped }` from `{ cards: [{ id, count? }] (1-180) }` or `{ list_id }` |
| `POST /api/v1/me/rolls/catalog` | `daggerheart-loot/api-roll` v1: the whole-catalog draw of `roll` on `catalog`, with the reader's own homebrew items in the same pool; the body is its set fields, `exclude` also takes own item uuids; `dice.own` counts the own items the choice admits; it writes nothing |

The rules every account operation keeps:

- Token. `Authorization: Bearer <token>`, a Supabase OAuth 2.1 access token of a
  connected app. The worker reads its claims without the signature (PostgREST checks
  it) and refuses before any read: none is 401 `unauthorized` with `WWW-Authenticate:
  Bearer resource_metadata="<site>.well-known/oauth-protected-resource/api/v1/me"`;
  not a JWT, an `iss` other than `<SUPABASE_URL>/auth/v1`, a past `exp` or no user is
  401 `invalid_token` with `error="invalid_token"`; a token without `client_id` (the
  app's own session) is 403 `forbidden`. `aud` is not read. A PostgREST 401, and the
  guard's refusal of a token whose connection the reader ended (its session is gone),
  are 401 `invalid_token` with `error="invalid_token"`, so the client signs in again;
  on `/mcp/me` both are HTTP 401, not an `isError` result. The guard's refusal of a
  path is 403 `forbidden`. No answer holds the token.
- Metadata. `GET /.well-known/oauth-protected-resource/api/v1/me` and
  `/.well-known/oauth-protected-resource/mcp/me` answer RFC 9728: `resource`,
  `authorization_servers` (`<SUPABASE_URL>/auth/v1`), `bearer_methods_supported`
  (`header`) and `resource_documentation`, with CORS `*` and `Cache-Control: public,
  max-age=3600`.
- CORS. No `*`: `ME_ORIGINS` of `preview/api/rest.mjs` (empty) lists the page
  origins that may call it; a listed `Origin` is echoed with `Vary: Origin`,
  `Access-Control-Expose-Headers: ETag, WWW-Authenticate`, and a preflight answers
  `GET, POST, PUT, PATCH, DELETE, OPTIONS`, the headers `Authorization, Content-Type,
  If-Match, If-None-Match` and `Max-Age` 86400; any other `Origin` gets no
  `Access-Control-*` header. A new origin is a reviewed decision and a line here.
- Answers. `Cache-Control: private, no-store`, `nosniff` and the CSP `sandbox`. A
  list's `link` is the owner's page `<site>lists/<id>`; an entry's `record_id` is a
  catalog id or a homebrew item's uuid; a share link's `link` is `<site>s/<token>?v=<v>`
  with the share panel's own `v`. Each answer with a `link` string (a list and its
  head, a share link, an item and its head) also has `link_en`, the same page in
  English (`<site>en/...`, the same `?v`). `rev` is a row's revision as an opaque string,
  compared for equality only; `ETag` is `"<rev>"`.
- Check order. `OPTIONS`, the path 404, the method 405 (`Allow`), the token 401 or 403,
  415, 413 (32768 bytes; 65536 for an import; 413696 for a picture upload, from
  `Content-Length` and while reading), then the body and schema 400; a request with
  no body (a decline, a read mark) needs no `Content-Type`. A uuid in a path matches
  in any case, as an MCP argument does; a share token in a path is case-sensitive.
- Paging. `limit` (1-100, default 100) and `cursor` (opaque); `next` is null on the
  last page. A client reads every page before it treats an id as deleted.
- Sync. The heads of `GET /api/v1/me/lists` are the account's sync heads; a list whose
  `rev` moved is read again, an id no page lists is deleted. Sync on a user action, a
  background sync at most once per 15 minutes per user.
- Retries. A create takes a client-made uuid (a retry is 200, never a second row; an
  id of another account is 409 `conflict`: send a new id); an import takes `import_id`,
  and every id it makes is a UUIDv5 (`list:<i>`, `entry:<i>:<j>`, `copy:<key>`,
  `card:<key>`) under a name space of `import_id`, the reader and the file's JSON, white
  space and key order aside, so a retry adds nothing twice. One `import_id` belongs to one
  file: another file under it imports as its own.
- Preconditions. A list `DELETE` requires `If-Match` (428 without, 412 when moved, 204
  when gone). A change relative to the current values (a price `raise_percent` or
  `discount_percent`, an entry delete that takes part of a quantity) requires
  `If-Match` and writes nothing on 412. A list `PATCH` takes an optional `If-Match`;
  without it the last writer wins, as in the app.
- Bulk and confirm. A bulk call takes at most 100 ids or entries (a lists delete 10)
  and answers one result per id: `ok`, `skipped`, `gone`, `limit` or `refused`. A
  call that can delete more than one row takes `confirm` equal to the number of ids or
  entries in the call, else 409 `confirm_required`; a retry with the same body answers
  each gone id as deleted.
- Imports. A lists file (`import-v1` to `v3`) of at most 32768 bytes; 413 past it, 400
  for a ZIP or a file that is not a lists file. `dry_run` writes nothing and answers
  the file check (`api-file-check`) and `would_create`; an apply makes the snapshots'
  own items first (`import_homebrew`), then every list (`import_lists`); a lists import
  never overwrites, and a held list id adds only its missing entries. The ids come from
  `import_id`, the reader and the file ("Retries").
- Exports. A page holds whole lists up to 32768 bytes of file; a single list past it
  is 422 `answer_too_large` with the app link. A homebrew file page holds whole items
  up to 32768 bytes with the sources and cards they name; the first page also holds
  the chosen sources and cards no item names. A homebrew page makes at most 12 item
  reads, so it can hold fewer bytes and answer `next`. A cursor whose item is gone is
  400. A cap may rise, never fall.
- Homebrew saves. `PUT` of an item, a source or a card takes `If-None-Match: *` to
  create the row of the path's id (201; the same id again 200 when the row equals the
  sent one, else 412; an id of another account or a held key 409), `If-Match:
  "<rev>"` to replace that revision (the read-back rule), or `If-Match: *` to write
  over any revision; on MCP no `rev` creates, and `overwrite: true` or `rev: "*"` is
  `If-Match: *`. `overwrite: true` with a numeric rev is 400. The id of a new item (the
  path's, or `new_item.id` on a list) must be a version 4 uuid, else 400 `bad_request` with
  nothing written; an id the account holds is not checked. A new row's key is the last 10 bytes of its id unless the body names one; a key
  never changes. A save never writes the picture. Content the app's checks refuse is
  422 `invalid_content` with nothing written: `contentProblems`, then a source or
  section the account does not hold (a section the row already stores passes: a
  section or source delete leaves it) and an upgrade line of another equipment type; a
  source name or section name held already and a section past 30; a card name held
  already, a card with no text, past 100 records, and a catalog record that would
  draw more than 3 rule cards (a rule card write adds at most 10).
- Homebrew imports. A homebrew file (`homebrew-v1`, `v2`) is read with the account's
  rows, each key the account does not hold becomes its derived key, and each source
  of the file goes to its target (`targets`: `"home"`, `"new"`, `{ held }`, `{ file }`,
  `{ custom, lang }`; else the app's default); `mode: "update"` rewrites held items and
  cards only with `expect_overwrites` equal to the dry run's `would_overwrite`. Every
  id and new key is a UUIDv5 (`id:<slot>`, `key:<slot>`) under the name space of
  "Retries", so a retry, a custom target's source included, adds nothing twice, and
  another file under the same `import_id` imports as its own.
- Copies. `POST /api/v1/me/homebrew-items/copies` is «Сохранить себе»: one own item
  (its key from the copy's `id`), the picture copied, and in one `apply_list_writes`
  call a `relink` of each own list row that links the other account's item. An `id` of
  an own item that is not this copy (its content differs, the names aside) and an `id`
  of another account's item are 409 `conflict` with nothing written; the `id` of a copy
  not made yet must be a version 4 uuid, else 400 `bad_request`.
- Reserved source names. No new or renamed source takes «Без источника» / "No source" (the
  items with no source) or «Хоумбрю» / "Homebrew" (the page and the mark of an own record),
  in either language and without case (`HOME_NAMES`): the source save and a custom name of an
  import answer 422 with the rule `duplicate`. An import renames a file's own new source of
  such a name: «Без источника 2» / "No source 2", in the app too. A source that already holds
  the name keeps it (the first pair is reserved since 2026-12-30).
- Account reads. A save, a member change and an import read the other rows' names and
  members only; a read past its cap is 422 `answer_too_large` with the app link,
  never 503.
- Requests. The owner's reads are the requests panel's (`purchase_requests` pending
  rows in id order, `list_notices`), read by `lib/requests.ts`; a pending request past
  `expires_at` is listed with `expired` true. An accept is `apply_purchase_request`: it
  takes each line from the list's entry of the same key and deletes an entry taken
  whole; with `clamp` it takes what the list holds unless the list holds none. Before
  the stock check it marks an unread request read and limits it to one more hour, so a
  409 `short` leaves the list as it was but not the request. A
  decision on a decided request answers that decision (200 for the same one, 409
  `conflict` with `error.status` for the other or for an expired one). A send is
  `create_purchase_request` through a share token with a client-made `id` (a replay
  sends nothing); an active token of a list the reader owns is 409 `conflict` before the
  function, as the app shows no send there (a stopped one is 404, as every stopped link). The read mark is `mark_list_read`; a
  notice hide deletes the notices for good.
- Print sets. `create_print_set` with the entries «Печать» stores (`lib/printSet.ts`
  `printSetEntries` for a list: its entries in list order, each quantity over 1 as the
  count, an entry with no record counted in `skipped`); a card id is a catalog id (400
  when the catalog does not hold it) or a homebrew item uuid, stored as given. The same
  sheet answers the same id. The link is the print page `<site>p/<id>`: the reader
  prints there, and no operation makes a print file.
- Draw with own items. The reader's own items join by their author's tier (`tier`, or
  `eq.tier` for equipment; an own item with no tier fits every tier from 1 to 4) and are
  never narrowed by `books`; own records of one own line
  key are one entry, and a catalog line id on an own item is ignored. The worker reads the
  own heads (`homebrew_items` with the item's kind, tier, type and line; past 65536 bytes 422
  `answer_too_large` with `<site>roll/catalog`), draws, then reads only the drawn own items
  (`get_homebrew_items` with their ids, never an id of the body); an own result's `record` is
  the one `list_my_homebrew_items` with `ids` answers, its `id` the item uuid, and an item
  deleted between the two reads is dropped. No own item answers the catalog draw with
  `dice.own` 0. An agent keeps the set with `add_to_list`.
- Loss. A list delete also deletes its share links, the players' requests and its
  notices; a stopped link stops for everyone who holds it. An item delete also removes
  it from every list that links it, other accounts' lists included, and deletes its
  picture; a picture clear or replace deletes the old one when no item names it; a
  source delete moves its items to the default source; `If-Match: *` and an `update`
  import overwrite; an accept deletes the entries it takes whole, and a notice hide
  deletes the notices. Nothing can be undone; a lists or homebrew file saved before is
  the recovery.

**MCP.** `https://daggerheart-loot.pages.dev/mcp` is a read-only MCP server over the same
service (`preview/api/mcp.mjs`; decision "The MCP endpoint is a hand-written dispatcher over
the OpenAPI document"). Streamable HTTP, `POST` only, one `application/json` answer per
request, no stream, no session id, no sign in. It speaks the legacy era (`initialize`;
`2025-03-26`, `2025-06-18`, `2025-11-25`) and the modern era (`2026-07-28`: `server/discover`,
the version in `_meta`, the `MCP-Protocol-Version`, `Mcp-Method` and `Mcp-Name` headers,
`resultType`, `ttlMs` and `cacheScope`). A legacy version is reached through `initialize`: a
modern request that names one gets `UnsupportedProtocolVersion` (-32022). A legacy request
without `MCP-Protocol-Version` is served as `2025-03-26`. A missing or different modern
header is `HeaderMismatch` (-32020, status 400); an unknown modern method is -32601 with
status 404 (legacy: status 200). A notification answers 202 with no body. The
`instructions` of `initialize` and `server/discover` are `openapi.json`'s
`x-mcp-instructions` (`/mcp/me`: `x-mcp-me-instructions`): the routing (creature loot,
shop stock with `get_records` over the search rows before a pick by text, account work), the tier rule, the link rules, where the index,
`openapi.json`, `llms.txt` and the developer page live, the limits, and the app's price
bands, which `preview/api/mcp.test.mjs` holds equal to `app/src/lib/money.ts`.

| Tool | Operation |
|---|---|
| `list_rolls` | `GET /api/v1/rolls` |
| `roll` | `POST /api/v1/rolls/{section}`; `section` and the roll fields are the arguments; `section: "catalog"` is the whole-catalog draw |
| `list_tables` | `GET /api/v1/tables` |
| `get_table` | `GET /api/v1/tables/{table}`; `part` and `filter` are optional arguments |
| `search_catalog` | `GET /api/v1/records`; the REST parameters are the arguments, `limit` a JSON integer and the others strings |
| `get_record` | `GET /api/v1/records/{id}` |
| `get_records` | `GET /api/v1/records-by-id`; `ids` is the comma-separated string of the REST parameter |
| `get_homebrew_item` | `GET /api/v1/homebrew-items/{uuid}` |
| `get_shared_list` | `GET /api/v1/shared-lists/{token}` |
| `check_file` | `POST /api/v1/file-checks`; the one argument `file` is the file's text as a string |
| `get_file_format` | `GET /api/v1/file-formats/{file_kind}`; `file_kind` is `lists` or `homebrew` |

The tools are the operations of `openapi.json` that carry `x-mcp-tool` and no `security`, in
document order; the description of a tool is its summary and description, and each argument
takes its parameter's description. A call returns the REST answer: `content[0].text` is its
JSON, `structuredContent` its value, and an operation error is a result with `isError` and the
`api-error` body (REST: the HTTP status). A missing path or query argument, a
string argument that is not a string and an integer argument (`limit`) that is not a JSON integer
are a 400 `bad_request` result, and so is a `file` that is not a string; a `file` past 32768
bytes is the `too_large` result. The whole `/mcp` request is at most 65536 bytes, so a
client that escapes non-ASCII text can meet the HTTP 413 first; an unknown tool or arguments that are not an object are -32602
with status 200. The check order, pinned by the fixtures: the host guard's 301, a path other
than exactly `/mcp` 404 with no body, any `Origin` header 403 (DNS rebinding; JSON-RPC
-32000), a method other than `POST` 405 with `Allow: POST`, a body that is not
`application/json` 415, a body past 65536 bytes 413 before any parse, a body that is not JSON
400 (-32700), not a JSON-RPC 2.0 request 400 (-32600), a message without `id` 202, then the
era. `/mcp` sends no CORS header, never reads `Authorization`, `Mcp-Session-Id` or
`Last-Event-ID`, and never answers 401. The URL equals `info["x-mcp-endpoint"]` of
`openapi.json`. `/mcp/me` (below) holds every tool of `/mcp`, so a signed-in client needs only
`/mcp/me`.

**Account MCP.** `https://daggerheart-loot.pages.dev/mcp/me` is the same server for the
account tier (`info["x-mcp-me-endpoint"]`). Every request carries a connected app's
bearer token, checked as the account API checks it before the body is read: none or an
invalid one is HTTP 401 with `WWW-Authenticate: Bearer
resource_metadata="<site>.well-known/oauth-protected-resource/mcp/me"` (JSON-RPC
-32000), the app's own session token 403; a token PostgREST refuses during a call is
HTTP 401 too. The `Origin` 403, the 405 and the body rules are `/mcp`'s. `tools/list`
holds the account tools, then every public tool, answered as on `/mcp`, so a client
connects one of the two endpoints, never both: `/mcp/me` with a sign-in, `/mcp` without one
(read only); both `instructions`, the pages `ai.html` and `developers.html` (RU and EN) and
`llms.txt` ("Which MCP address") say so. A call returns
the account operation's answer (a 204 is `{ "status": 204 }`); an operation error is a
result with `isError` and the `api-error` body with its extra fields. A path argument
must be a uuid, or the share token of `send_request` (else the `not_found` result);
`rev` is the `If-Match` value.

| Tool | Operation |
|---|---|
| `list_my_lists` | `GET /api/v1/me/lists` |
| `create_list` | `POST /api/v1/me/lists` |
| `delete_lists` | `POST /api/v1/me/lists/delete` (`destructiveHint`) |
| `export_lists` | `GET /api/v1/me/lists/file` |
| `save_shared_list` | `POST /api/v1/me/lists/copies` |
| `get_my_list` | `GET /api/v1/me/lists/{list_id}` |
| `update_list` | `PATCH /api/v1/me/lists/{list_id}` |
| `delete_list` | `DELETE /api/v1/me/lists/{list_id}` (`destructiveHint`; `rev` required) |
| `add_to_list` | `POST /api/v1/me/lists/{list_id}/entries` |
| `add_new_item_to_list` | `POST /api/v1/me/lists/{list_id}/entries` with `new_item` required |
| `update_list_entries` | `PATCH /api/v1/me/lists/{list_id}/entries` |
| `remove_from_list` | `POST /api/v1/me/lists/{list_id}/entries/delete` (`destructiveHint`; one entry is the single delete) |
| `update_list_entry` | `PATCH /api/v1/me/lists/{list_id}/entries/{entry_id}` |
| `reorder_list` | `PUT /api/v1/me/lists/{list_id}/order` |
| `list_share_links` | `GET /api/v1/me/lists/{list_id}/shares` |
| `create_share_link` | `POST /api/v1/me/lists/{list_id}/shares` |
| `replace_share_link` | `POST /api/v1/me/lists/{list_id}/shares` with `replaces` required (`destructiveHint`) |
| `revoke_share_link` | `DELETE /api/v1/me/share-links/{share_id}` (`destructiveHint`) |
| `import_file` | `POST /api/v1/me/imports` |
| `list_my_homebrew_items` | `GET /api/v1/me/homebrew-items` |
| `delete_homebrew_items` | `POST /api/v1/me/homebrew-items/delete` (`destructiveHint`) |
| `move_homebrew_items` | `POST /api/v1/me/homebrew-items/move` |
| `save_item_copy` | `POST /api/v1/me/homebrew-items/copies` |
| `get_my_homebrew_item` | `GET /api/v1/me/homebrew-items/{item_id}` |
| `save_homebrew_item` | `PUT /api/v1/me/homebrew-items/{item_id}` (`overwrite` is `If-Match: *`) |
| `delete_homebrew_item` | `DELETE /api/v1/me/homebrew-items/{item_id}` (`destructiveHint`; `rev` required) |
| `set_item_picture` | `PUT /api/v1/me/homebrew-items/{item_id}/picture` with `{ from }` only: no tool uploads a picture |
| `clear_item_picture` | `DELETE /api/v1/me/homebrew-items/{item_id}/picture` (`destructiveHint`) |
| `list_my_sources` | `GET /api/v1/me/homebrew-sources` |
| `save_homebrew_source` | `PUT /api/v1/me/homebrew-sources/{source_id}` |
| `delete_homebrew_source` | `DELETE /api/v1/me/homebrew-sources/{source_id}` (`destructiveHint`; `rev` required) |
| `list_my_cards` | `GET /api/v1/me/homebrew-cards` |
| `save_homebrew_card` | `PUT /api/v1/me/homebrew-cards/{card_id}` |
| `delete_homebrew_card` | `DELETE /api/v1/me/homebrew-cards/{card_id}` (`destructiveHint`; `rev` required) |
| `add_card_member` | `POST /api/v1/me/homebrew-cards/{card_id}/members` |
| `remove_card_member` | `POST /api/v1/me/homebrew-cards/{card_id}/members/delete` |
| `export_homebrew` | `GET /api/v1/me/homebrew/file` |
| `list_requests` | `GET /api/v1/me/lists/{list_id}/requests` |
| `accept_request` | `POST /api/v1/me/requests/{request_id}/accept` (`destructiveHint`: an entry taken whole goes) |
| `decline_request` | `POST /api/v1/me/requests/{request_id}/decline` (`destructiveHint`: a decision is final) |
| `mark_list_read` | `POST /api/v1/me/lists/{list_id}/read` |
| `hide_notices` | `POST /api/v1/me/notices/delete` (`destructiveHint`) |
| `send_request` | `POST /api/v1/me/shared-lists/{token}/requests` (`token` the share token, case-sensitive) |
| `list_my_requests` | `GET /api/v1/me/requests` |
| `create_print_set` | `POST /api/v1/me/print-sets` |
| `roll_with_my_items` | `POST /api/v1/me/rolls/catalog` (`readOnlyHint`: it writes nothing; not idempotent, a draw is random) |

The account tools are the `x-mcp-tool` operations under `/api/v1/me/` and their
`x-mcp-also` variants, in document order; each description names what a delete takes
with it and tells the assistant to show the reader and ask first, and marks notes as
data.

**Rights.** Every record carries `rights.license`, `dpcgl` or `owner`, read at build
time from `docs/rights/records.json` (decision "Game text rights follow a per-record
SRD audit"); a table with `reviewed` null (not yet accepted) makes every record `owner`; the owner accepted the table on 2026-11-12. `dpcgl`
means the English text is SRD 2.0 Public Game Content; the Russian text is a
third-party translation the value does not cover. A homebrew item is `owner`.

`apidata/` holds the internal projections the worker reads (`rolls.json`,
`tables.json`, `cards.json`, `roll/`, `draw/<type>.json`, `table/`, `records/index.json`,
`version.json`, `search/index.json`, `search/<n>.txt`, `summary/<n>.txt`, `file-check.json` and `file-format/<kind>.json`). It is published beside the site and changed without notice, like
`img/thumb/`; nothing outside the worker binds to it, and it is not a contract.
