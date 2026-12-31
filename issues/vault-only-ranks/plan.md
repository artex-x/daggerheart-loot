# Plan - TASK vault-only-ranks

Remove the tier values `A` («Артефакты») and `C` («Проклятые предметы») everywhere. The 14 Vault of
Ages records get no tier and keep their mark as a section of their book.

## Status

- State: B1 implemented and committed; the batch review comes before the push.
- Plan review: required before B1 (trigger: a migration, a public contract change)
- Plan review findings applied: reviews/plan-b1.md
  - Blocker 1: D5, steps 9 and 12 - the API v1 exception is written, `info.version` rises, two more decisions get a "Superseded in part" line.
  - Blocker 2: D4, D5, steps 7 and 12, acceptance - the lists-file row is split off, and its error now names the field (the owner chose an error over conversion).
  - Risk 1: step 11 - `catalog.json` is edited by hand, the rest regenerates with the two named variables.
  - Risk 2: step 11 - the draw tests isolate by `books` and `exclude` or an own tier, never by a letter.
  - Risk 3: acceptance - the shape of the migration's data test.
  - Risk 4: D2, step 12 - the effect of the table filter goes to the decision file and the closeout message.
  - Risk 5: D4, step 5 - the retired values are declared beside the groups; the departure is named.
  - Risk 6: D4, step 5 - the copy in `share-card.mjs` stays as it is, with a comment.
  - Risk 7: D2, step 6, step 11, acceptance - a tile draws the mark.
  - Risk 8: States table, acceptance - an own untiered weapon and armor on the print card, the item page and the worker card.
  - Risk 9: D3, step 12 - a missing tier in a file or a call passes; the trade-off is named and `llms.txt` warns.
  - Risk 10: D4, D5, steps 11 and 12 - `tnone` and `part=none` are new public addresses, pinned.
  - Nit 1: D5, step 12 - the emptied `tier` cells join the exception; the measured size is refreshed.
  - Nit 2: step 9 - the CSV `tier` cell and its comment.
  - Nit 3: D2 - "the open list row".
  - Nit 4: step 11 - `npm run screens`.
  - Nit 5: step 9 - every OpenAPI text is named.
  - Nit 6: acceptance - a second `git grep` with the permitted places.
  - Nit 7: `context.md` - the outdated paragraph is gone.
  - Nit 8: `handoff.md` - the dead `'A'` branches of the two SQL functions.
- Start: after the `ux-review` closeout, on a new branch `claude/vault-only-ranks` from `main`.
- B1: done, 2026-12-31 (`handoff.md`). Next in the queue after closeout: `issues/pick-controls/`.
- NEEDS_HUMAN_CONFIRMATION: no

## Current state

- `data.js` `items.voa`: 144 records, tier 1 30, tier 2 33, tier 3 33, tier 4 34, `A` 9, `C` 5. One of
  the 9 is equipment (`voa4_a3`, Oath of Balance, `tier: 'A'` and `eq.tier: 'A'`).
- The Vault of Ages roll page already picks one of six sections (`PICKER_ROLL['roll/voa']`), and its
  table already draws six sections, as the community page and table do. So "only artifacts" stays
  possible there, with the die inside the section. Checked in code, 2026-12-31.
- `A` and `C` are also values of the «Вся база» rank row, the rank row of the weapon table and of a
  share link, the homebrew validators, four file schemas, the database check, the API and MCP.
- An untiered record already fits every pick of 1-4 in «Вся база» (`catalogRoll.ts` `ANY_TIER`).
- Stored tiers live in one place, `homebrew_items.content`. `list_entries.snapshot` was dropped
  (`20261010120000`), print sets and lists hold ids. A share's projection is built at read time.
- «Вся база» choices live in tab memory only, never in storage or an address.

## Design

### D1. The mark: a record field `voa_section`

- `voa_section: 'artifact' | 'cursed'` on the 14 records, no `tier`, no `eq.tier` on `voa4_a3`. It is
  a field of one source, as `community`, `realm`, `vol` and `family` are. The name avoids `section`,
  which a homebrew item's content already uses for its own source's section.
- `app/src/lib/sections.ts` owns the Vault of Ages parts. No rank code knows the two sections.
- The part ids stay `1`-`4`, `A`, `C`. They are frozen address words: the anchors
  `/tables/vault_of_ages/tA` and `/tC`, the filter `f_tier-A` and `f_tier-C` on that table, and the
  API part (`GET /tables/vault_of_ages?part=A`, `POST /rolls/vault_of_ages {"part":"A"}`). They name a
  section of one book, not a rank.
- Rejected: renaming the ids to `artifact` and `cursed` (breaks links and API calls for no gain to a
  reader); a `SECTION_PROP` entry (the book mixes four tiers with two sections, so one field does not
  hold all six); a second filter group beside `tier` (tier 2 with Artifacts would be empty, and
  `f_tier-1-A` would stop working).

### D2. What each surface shows

| Surface | Now | After |
|---|---|---|
| Vault of Ages table | row «Ранг»: Ранг 1-4, Артефакты, Проклятые предметы | the same values, the row is called «Раздел книги» / "Section" (`t.voaSection`, the roll page's label). Sections, order, anchors: unchanged |
| Vault of Ages roll page | picks one of six sections | unchanged |
| «Вся база» | rank chips 1-4, Артефакты, Проклятые предметы | chips 1-4. The 14 records join «Все» and each of 1-4 (accepted by the owner) |
| Weapon table | section «Артефакты» after tier 4, chip «Артефакты» | section «Без ранга» / "No tier" (`t.hbNoTier`) after tier 4, no chip |
| Rank filter 1-4 of a table or a share link | reads the book tier | unchanged: an untiered record shows under «Все» only (`FEATURES.md`: the filter "reads the book tier only") |
| Card, row, search result, open list row | badge «Артефакт» / «Проклятый предмет» | the same badge, read from `voa_section` |
| Tile of the grid view | the kind badge only; the heading «Артефакты» names the section | the mark's badge after the kind badge, where no Vault of Ages heading says it |
| Weapon table row of `voa4_a3` | stat line «Артефакт · ...», badge hidden under the heading | stat line with no rank word, the badge drawn |
| Record page path, stub, API `path` | page and stub «Vault of Ages · Артефакт»; API `Vault of Ages` | «Vault of Ages · Артефакт» in all three, one function (`whereFrom`) |
| Print card | tag «Артефакт», no tier band | byte-identical |
| Copied text, search text of `voa4_a3` | stat line holds «Артефакт» | no such word, as the 8 loot artifacts today |
| Price guess | legendary band, label «Артефакты» | unchanged, read from `voa_section` |

The table filter row is an interpretation of the owner's "match Any tier". A chip «2» on a stat table must
not show a weapon with no tier 2 stats, and own untiered items already follow this rule. The effect: on
the weapon table Oath of Balance shows only under «Все», and no chip finds it. The decision file and the
closeout message to the owner name this as a default that they can reverse.

### D3. Homebrew

- The allowed tiers are 1-4 for loot and equipment. `A` or `C` in a file or an API call gives the
  existing invalid-value error, whose text lists the allowed values from the same constant.
- `eq.tier` becomes optional. Without it a copy of Oath of Balance cannot be stored: the owner wants
  the copy to have no rank, and a tier is never inferred. The reason of the 2026-10-02 decision
  against «Без ранга» for equipment (the tables have no untiered section) ends with D2.
- The editor keeps the choice explicit. Equipment offers «Без ранга», 1, 2, 3, 4 with nothing pressed
  on a new item, and a save with nothing pressed still fails with today's line. `ItemDraft.eqTier`
  takes `'none'` for the chip; `''` still means "not chosen".
- A copy of any of the 14 records has no tier and no mark: the mark belongs to the book. Its price
  guess is an untiered item's; an untiered own weapon has no guess («нечем оценить», exists).
- Accepted trade-off: a homebrew file or `save_homebrew_item` with no `eq.tier` now passes, where it was a
  `required` error. A copy needs that state. Only the editor asks; `llms.txt` warns (step 12).

### D4. Old links, files and clients

| Old thing | Answer |
|---|---|
| `/tables/vault_of_ages/f_tier-A`, `f_tier-C`, `f_tier-1-A`, `/tA`, `/tC` | unchanged |
| `/tables/eq_weapon/f_tier-A` | opens the whole table, no chip pressed; `f_tier-2-A` filters by 2. The address is kept |
| `/tables/eq_weapon/tA` | opens the whole table, scrolls to nothing (as the retired `vh` and `mt` anchors) |
| `/s/<token>/f_tier-A` | the whole list, as today for a value no entry answers |
| API `tier=A`, `tiers: ["A"]` | 400 `bad_request` that names the allowed values |
| API `GET /tables/eq_weapon?part=A` | 404 `not_found` (`The part`) |
| A homebrew file with `A` or `C` (also `homebrew.json` of a data zip) | refused whole; the line names the field, the value and "1, 2, 3, 4". Recovery: delete that key |
| A lists file or data zip whose `snapshot` holds `A` or `C` | refused whole; the line names the field at `lists[i].entries[j].snapshot...` (below). Recovery: delete `tier` on loot; `tier` and `eq.tier` on equipment; or the whole `snapshot` when the account holds the item |

New public addresses, frozen once they ship: `/tables/eq_weapon/tnone` (the section's copy button hands it
out) and `GET /tables/eq_weapon?part=none`, the same on the other two equipment tables.

The lists-file error. Today a bad snapshot gives one line, "snapshot: not a copy of an item", with no
field. The owner chose an error over conversion, so the error must say what to change. `walkEntry` in
`bundle.ts` first checks the tiers of a snapshot and records, at the field's own path: a loot `tier`
outside 1-4 and an `eq.tier` outside 1-4 as the existing kind `enum` (value, limit `1, 2, 3, 4`), a `tier`
beside `eq` as the existing kind `extra`. The `snapshot` line is recorded only when no such line was. The
lines read «tier «A»: допустимые значения - 1, 2, 3, 4» and «неизвестное поле tier», each with its path.
No new string; the import panel and the API file check share them.

Retired filter values. `filters.ts` declares `RETIRED_RANKS = { tier: ['A', 'C'] }` beside `EQ_GROUPS` and
`LIST_GROUPS`, and `retiredFor(table)`, which answers it for the three equipment tables and an empty object
for the rest, so `voa` is outside by declaration. `decodeFilter(segment, groups, retired = {})` drops these
values, and the group when nothing stays. Callers that pass it: the table and the share route of
`hash.ts`, and `service.mjs`. This is the one departure from "no special case in common filters": without
it an old link gives an empty table with no chip that shows why. The copy in `tools/share-card.mjs` stays
as it is: its caller reads only label groups, which never hold `tier`; its comment says so.

### D5. Contracts that change (owner-approved)

- API `tier`: 1-4 or `null`; `stats.tier` may be `null`. No new API field: the section is in `path`,
  as a community is.
- A recorded exception to the API v1 law ("Anything else is `/api/v2/`", "never removes or renames"): the
  values `A` and `C` leave `tier` and `tiers`, `tier` becomes `null` on 14 records, `stats.tier` becomes
  nullable, and the part `A` of the equipment tables goes, with `none` in its place. The change stays in v1
  with the next minor version (owner, 2026-12-31: the letter tiers go away everywhere, the API too).
- `schema/homebrew-v1.json`, `homebrew-v2.json`, `import-v2.json`, `import-v3.json` narrow in place.
  This is a recorded exception to "never narrows": no production item holds either value (69 items,
  2026-12-30), and a version 3 would leave the old value readable for good. `eq.tier` leaves
  `required`; the law's text for `homebrew-v1` gains "a required key becomes optional", which
  `import-v2` already has.
- The same exception covers the promise that a data zip and a lists file "written today imports for good".
  The loss: a file exported before this release that holds a letter tier is refused until its author edits
  it (D4). Such files can exist, because the production read counted stored items, not exports.
- `catalog.csv` and `catalog-index.csv`: a last column `voa_section`; `tier` is empty on the 14 rows, which
  is a second recorded exception to "a new file name". The index grows from about 200.1 KB to about 202 KB,
  under its 210000-byte budget.

### D6. Database: one migration, one release

`supabase/migrations/20261231120000_homebrew_no_letter_tier.sql`: redefines
`homebrew_content_valid()` first, then clears a stored `A` or `C`. One release is enough:

- `migrate-prod` runs before `deploy`. Between them the old app meets the new check. Only a save of
  `A` or `C` would fail, and no item holds one; every other write of the old app passes.
- A stale tab reads an own untiered weapon as «Ранг undefined» and drops another account's one from a
  list or a share until a reload. Nothing stored is lost. This is the accepted answer of
  `docs/decisions/2026-10-21-a-weapon-may-take-the-trait-any-...md`, which shipped the same way.
- `homebrew_snapshot_of()` and `homebrew_snapshot_valid()` keep their `'A'` branches: they cannot
  fire once no content holds `A`, and the redefinition would copy 200 lines for no effect.

Rejected: a tolerant release first (protects only data that does not exist); refusing the migration
when a row holds `A` (a failed deploy at night for a value the owner wants gone).

## Scope limits

- No option to keep artifacts out of a rank roll (owner). No conversion of files. No homebrew mark.
- No change to `help.ts`: the Vault of Ages help names the six sections correctly.
- Do not touch `print_rarity` or the rarity advice.

## Batch B1 - remove the letter tiers (implement-ready)

One batch: every part shares the types `Equip.tier` and `Record_.tier`, `data.js` and the same
fixtures, so a split would leave a red tree or a contract that lies. Gate cost: one `check:fast`
(about 10-14 min), one `check:db` (about 13 min), one CI run (about 15 min), one plan review, one
batch review (triggers: migration, contract).

### Files

Data and lib: `data.js`; `app/src/lib/`: `types.ts`, `sections.ts`, `data.ts`, `catalogRoll.ts`,
`facets.ts`, `filters.ts`, `label.ts`, `rowTags.ts`, `i18n.ts`, `money.ts`, `search.ts`, `share.ts`,
`apiRecord.ts`, `rollTables.ts`, `hash.ts`, `bundle.ts`, `homebrew.ts`, `homebrewForm.ts`, and
`cloudLists.ts` only if a type asks for it.
Components: `TablesPage`, `TableRows`, `RowMain`, `CatalogPanel`, `PrintCard`, `RecordCard`,
`RecordPage`, `ItemPage`, `HomebrewEditor`, `ListPage`, `SharedListPage`, `Seg` (comment).
Ports: `fake-cloud.ts`.
Server and tools: `preview/api/rest.mjs`, `service.mjs`, `me-rolls.mjs`, `me-lists.mjs`,
`openapi.json`; `tools/api-data.mjs`, `derived.js`, `share-card.mjs`, `artwork/review/review.mjs`.
Database: the migration of D6 and `supabase/reversals/20261231120000_homebrew_no_letter_tier.sql`.
Contracts and docs: the four schemas, `docs/fixtures/` (`urls/routes.json`, `homebrew/`, `api/v1/`,
`mcp/`, `statlines/equipment.json`), `llms.txt`, `README.md`, `README.ru.md`, `docs/specs/`
(`CONTRACTS`, `ROUTES`, `FEATURES`, `COVERAGE`), `.claude/README.md`, `docs/decisions/`.
Tests: the unit tests beside each file; `tests/dataint.js`, `derived.js`, `contracts.js`,
`tests/app/inventory.js`, `tests/app/contracts.js`, goldens; `tests/db/homebrew.test.mjs`;
`preview/api/*.test.mjs`; `preview/worker.test.mjs`; `tools/api-data.test.mjs`. `docs/img/screens/` when
the shots change.

### Steps

Line numbers are not given: `ux-review` moves them. Find each place by the name. Before step 1 the
orchestrator repeats the production read (no item with `A` or `C`; the migration clears one anyway) and
checks that no migration on `main` has a later timestamp than `20261231120000`; else it takes a later one.

1. Data. In `data.js`, on the 14 records replace `"tier":"A"` with `"voa_section":"artifact"` and
   `"tier":"C"` with `"voa_section":"cursed"`, in the same key place. On `voa4_a3` also delete
   `"tier":"A"` from `eq`. Change nothing else. Run `node tools/build.js`.
2. Types. Delete `VoaTier`. `Record_.tier?: Tier`. `Equip.tier?: Tier` (absent: the book prints none, or
   the author chose none). Add `Record_.voa_section?: 'artifact' | 'cursed'`. Rewrite the three comments.
3. `sections.ts`. Export, with tests:
   - `VOA_PARTS = ['1','2','3','4','A','C'] as const`, `type VoaPart` (replaces `VOA_SECTIONS`);
   - `voaPartOf(it)`: `A` for `artifact`, `C` for `cursed`, else the tier as a string, else `''`;
   - `voaSectionName(part: VoaPart, t)`, `voaParts(t)`, `voaGroup(index, part)` over `voaPartOf`;
   - `voaMark(it, t)`: `t.voaArtifact1`, `t.voaCursed1` or `''`;
   - `EQ_PARTS = ['1','2','3','4','none'] as const`, `eqPartOf(it)` (`none` for no tier),
     `eqPartName(part, t)` (`t.hbNoTier` for `none`).
   Two callers use the `EQ_*` names: `TablesPage` and `tools/api-data.mjs`. If an import cycle appears
   (`data.ts` needs `voaPartOf`), keep `sections.ts` importing only types from `data.ts`, as today.
4. Tier readers.
   - `data.ts`: `equipFacets.tier` is `''` for no tier; `plainFacets.tier` is `voaPartOf(it)`; `byTier`
     puts an untiered piece last. Remove the artifact wording of the comments.
   - `catalogRoll.ts`: `DRAW_TIERS = ['1','2','3','4']`, `ANY_TIER = DRAW_TIERS`; comments.
   - `i18n.ts`: remove `artifact` from `StatLabels` and from every caller (`TableRows`, `RowMain`,
     `RecordCard`, `label.ts`, `search.ts`, `share.ts`, `apiRecord.ts`); `eqParts` writes the tier part
     only when `e.tier != null` (the API passes `null`); `cardStats` keeps its rule.
   - `money.ts`: `guessBand` answers `GUESS_RAR[kind].legendary` for a record with `voa_section`, first,
     where `kind` is `consumable` for that kind and `item` for all else, equipment included; `TIER_RAR`
     keeps 1-4; an `eq` with no tier answers `null`. `guessWhy` names the section with
     `voaSectionName(voaPartOf(it), t)`; delete `voaTierName`, one caller each writes `Ранг N`.
   - `label.ts`: `cardBadges` pushes the `tier`-class badge when `voaMark` is not empty; `whereFrom`
     takes `voaMark(it, t)` as the leaf of a Vault of Ages record that has one.
   - `rowTags.ts`: a fourth flag `section`, true on table `voa` alone (each row stands under its section
     heading). `RowMain` hides the `tier`-class badge by `hide?.section`, no longer by `hide?.tier`.
     `ListPage` and `SharedListPage` pass `section: false`.
5. Filters. `facets.ts`: the `voa` row keeps group `tier`, takes the label `t.voaSection` and the
   `VOA_PARTS` values; the equipment and share candidates hold 1-4 only. `filters.ts` and `hash.ts`: the
   retired values of D4, with a one-line comment. `tools/share-card.mjs` `decodeFilter`: the comment only,
   "without the retired values: a card reads no `tier`".
6. Components.
   - `TablesPage`: `tierSections` over `VOA_PARTS` and `voaPartOf`; `eqSections` over `EQ_PARTS`,
     `eqPartOf`, `eqPartName`; the anchor stays `'t' + part`.
   - `TableRows`: `tileTier` is the equipment tier or `''`. A tile draws a second `Badge` (class `tier`) with
     `voaMark(it, t)` inside `.tile-k`, after the kind badge or alone when that is hidden, when the mark is
     not empty and `hide?.section` is not true. `.tile-k` wraps, so two badges never leave a 360 px tile.
   - `CatalogPanel`: delete `tierWord` and its two branches; the chip label is the value.
   - `PrintCard`: the tag is `voaMark(it, t)` when not empty; the band draws when a tier exists.
   - `RecordCard`: the «Ранг» pair only when `eq.tier` exists; a ladder rung with no tier reads `-`
     (its accessible name is the record's name already).
   - `RecordPage`: delete the two section branches (`whereFrom` holds the word); the tier part only when
     it exists. `ItemPage`: delete the same two branches; the tier part only when it exists.
7. Homebrew.
   - `homebrew.ts`: `HomebrewTier = Tier`, `HomebrewEquip.tier?: Tier`; `TIERS = [1,2,3,4]` for both
     checks (delete `EQ_TIERS`); `equipProblems` checks `eq.tier` only when the key is present;
     `snapshotValid` refuses any `tier` beside `eq`; delete the `'A'` lines of `recordOf`;
     `contentOfRecord` keeps its delete, with no comment about artifacts; `copyContentOf` writes `eq.tier`
     only when it exists.
   - `homebrewForm.ts`: `tier` `'' | '1'..'4'`; `eqTier` `'' | 'none' | '1'..'4'`; `CHOICES` the same;
     `draftOf` reads a stored block with no tier as `'none'`; `contentOf` writes no tier for `''` and
     `'none'`; `formProblems` pushes `{ path: 'eq.tier', rule: 'required' }` for equipment with `''`;
     `previewOf` keeps its rule for `''` only; `recordOption` names a tier only when it exists.
   - `HomebrewEditor.svelte`: delete `heldTier` and `heldEqTier`; `TIERS` is «Без ранга», 1-4; `EQ_TIERS`
     is «Без ранга» (`'none'`), 1-4; `sub` adds the tier for `1`-`4` only.
   - `bundle.ts` `walkEntry`: the tier lines of a snapshot (D4, "The lists-file error"), with the allowed
     values from `ITEM_ENUMS`.
   - `fake-cloud.ts`: a related item's `eq.tier` only when it exists (the database strips nulls).
   - Schemas: the enums `[1,2,3,4]`; `eq.required` is `["t"]`; the descriptions without `A` and `C`
     (item `tier`, `eq.tier`, the snapshot). In `import-v2` and `import-v3` the snapshot keeps
     `tier` for loot; its equipment branch refuses it, as `homebrew-v1` does.
8. Migration. Copy the whole body of `homebrew_content_valid` from
   `20261021120000_homebrew_trait_any.sql`, with its `revoke` and `grant`. Change two checks:
   ```sql
   if (p -> 'tier' = any (array['1', '2', '3', '4']::jsonb[])) is not true then
     return false;
   end if;
   -- and, for the stat block, optional since this file:
   if v_eq ? 'tier'
       and (v_eq -> 'tier' = any (array['1', '2', '3', '4']::jsonb[])) is not true then
     return false;
   end if;
   ```
   Then, after the grant:
   ```sql
   update public.homebrew_items set content = content - 'tier'
     where content -> 'tier' in ('"A"'::jsonb, '"C"'::jsonb);
   update public.homebrew_items set content = content #- '{eq,tier}'
     where content #> '{eq,tier}' = '"A"'::jsonb;
   ```
   The reversal is the body of `20261021120000` as it is, with a header that says: a stored stat block
   with no tier then refuses every update, and the cleared values do not come back.
9. API and tools.
   - `rest.mjs` `TIERS` 1-4. `me-rolls.mjs`: `eq.tier` only when not null, the `'A'` line deleted.
   - `service.mjs`: `getTable` passes `retiredFor(table)` to `decodeFilter`; `facetOfRow` answers `''` for a
     null tier. `catalogFacts` adds `voa_section` from the
     search index head.
   - `tools/api-data.mjs`: `partOf` and `partsOf` through `voaPartOf`, `eqPartOf`, `eqPartName`; `EQ_TIERS`
     becomes `EQ_PARTS`; `rowOf` tier `?? null`; `LEAN_FIELDS` gains `voa_section` (without it the API roll
     of the two sections is empty); the search index file gains `voa_sections: { <id>: <value> }`.
   - `me-lists.mjs` `catalogRecord`: passes `voa_section`, and `eq.tier` only when not null, so
     `price: { guess: true }` answers what the app answers.
   - `apiRecord.ts`: `tier` and `stats.tier` `?? null`, their types without `string`.
   - `openapi.json`: `info.version` to the next minor number (1.7.0 on 2026-12-31; read it at the start; the
     `ETag` holds it), with the literal in `api.test.mjs`; the exception of D5 in `info.description`; the three
     enums; the `tier` type `["integer","null"]` and text; the `tiers` texts; the `part` texts and the
     `get_table` description ("the tier: 1, 2, 3, 4 or A" becomes "1, 2, 3, 4 or none"; `A` and `C` name the
     Vault of Ages sections); the rule "fits every tier from 1 to 4"; the `price_guess` description; both
     `x-mcp-*instructions`. Price sentence, also in `llms.txt`:
     "A Vault of Ages artifact or cursed object prices as a legendary item or consumable; loot with no
     rarity takes its printed tier (1 common, 2 uncommon, 3 rare, 4 very_rare), else uncommon;
     equipment with no tier has no guess." Build it in `mcp.test.mjs` from `money.ts`, as today.
   - `derived.js`: the last CSV column `voa_section`. The `tier` cell falls back to `e.tier`, which is absent on
     `voa4_a3`; `cell()` writes it empty, so only the comment above it changes. `share-card.mjs`: `where` reads `voa_section`;
     `eqLine` writes no part for an absent tier (delete the `'Wondrous'` fallback); `subtitle` keeps
     its output for all 14 records. `review.mjs`: the tier pair only when it exists.
10. Guards. `dataint.js`: pools by `voa_section` or tier; an equipment tier is 1-4, or absent only with
    `voa_section`; `voa_section` only on `src: 'voa'`, only the two values, never beside a `tier`; the
    `voa4_a3` errata row checks `voa_section` `artifact`. `derived.js`: the id prefix `a` or `c` agrees
    with `voa_section`, the section sizes stay 30/33/33/34/9/5, the only untiered equipment is
    `voa4_a3`; update the stub case and the two comments that say no "no tier" section is needed.
11. Fixtures and goldens.
    - `docs/fixtures/homebrew/`: the four valid cases with `A` or `C` become a loot item with no tier,
      armor with no tier and a weapon with no tier; new invalid cases: loot `A`, loot `C`, `eq.tier`
      `A`, `eq.tier` null. `snapshots.json` in the same way.
    - `routes.json`: `#/tables/eq_weapon/f_tier-A` resolves to every row, `picked` empty; its `why` says
      "a retired tier value opens the whole table". Add `#/tables/vault_of_ages/f_tier-A`: 9 rows,
      `picked` `tier:A`, why "a section of the book, not a tier".
      Add `#/tables/eq_weapon/tnone`: every row, the anchor of the section «Без ранга».
    - `api/v1/catalog.json` is an input, the pinned small catalog of the API tests: edit its records by hand
      as step 1 edits `data.js`. Then regenerate the rest of `api/v1/` and `mcp/` with
      `UPDATE_API_FIXTURES=1` and `UPDATE_MCP_FIXTURES=1`, and read the diff. Expected: the letter records,
      `parts` of the three equipment tables, enums, texts, pool sizes, the versions.
    - `me-rolls.test.mjs` (the pinned `me-roll-catalog.json`, the own-item and exclude cases) and
      `api.test.mjs` isolate one record with `tiers: ['C']`. No tier pick is that narrow now. Isolate by
      `books` and `exclude`, or by a seeded own item's tier, and keep the same assertion about which record
      comes. Do this before the regeneration, so that no test passes empty.
    - `inventory.js`: delete `#/roll/catalog ~ artifacts` and `#/tables/eq_weapon/f_tier-A` with their
      goldens. `#/roll/catalog ~ empty` becomes tier 1 with Mighty Treasures alone (its records are
      tier 2-4). Add `#/homebrew/new ~ equipment with no tier as gm1`: equipment, «Без ранга» pressed,
      the card with its stat block and no tier. Add `#/tables/eq_weapon ~ grid artifact`: the grid view, a
      search for Oath of Balance, the tile with both badges, at 360 px.
    - `tests/app/contracts.js` `PROBE`: delete `['eq_weapon', 'tier-A']`, keep `['voa', 'tier-A']`.
    - Take the other changed goldens from CI's text (`.claude/README.md`, "CI credit").
    - `npm run screens`: the table shot loses a chip. Commit the changed files, or record `unchanged`.
12. Docs, in the same commit.
    - `CONTRACTS.md` sections 4 and 6 (D5, the `tiers` and `tier` values, `part`, the CSV column with its
      date and the measured index size, the price text; the exceptions of D5, the API one beside the 1.6.0
      one; `tnone` and `part=none`), `ROUTES.md` (the `tnone` anchor; "Filter grammar": values, the retired
      `A` and `C`, `tier` on `voa` names the book's section), `FEATURES.md` ("Whole catalog", the equipment
      table sections, the tile's mark, the path rule, the editor, the artifact print line, the lists import
      report), `COVERAGE.md` rows that name them.
    - `llms.txt`: the tier table keeps 1-4, and a line on `voa_section` and its column replaces the rows
      `A` and `C`; the filter keys, the snapshot rules, the two field tables, the price lines, the API
      lines; the exception where it says that the paths and fields of v1 are frozen; beside the snapshot
      rules, how to repair an old lists file (D4). The `eq.tier` row: "`1` to `4`. Leave it out only when the
      source prints no tier; never work it out from the stats." Both READMEs: the field table (`tier`, `voa_section`) and the shape example.
    - `.claude/README.md`, "Undo a deploy that carried a migration": undo is the app revert alone; the
      narrowing back needs a read that finds no stat block without a tier; a backup from before
      2026-12-30 that holds `A` or `C` rows is refused by the new check until those keys are cleared.
    - A decision file `docs/decisions/2026-12-31-artifact-and-cursed-are-sections-of-vault-of-ages-not-tiers.md`
      from D1-D6 with the rejected options, the owner's words, the table filter effect (D2), the filter
      departure (D4), the trade-off of D3 and the refused old files (D5); a "Superseded in part" line in
      `2026-09-23-artifact-equipment-...`, `2026-10-02-the-homebrew-editor-offers-no-tier-...`,
      `2026-12-03-the-whole-catalog-tier-...`, `2026-12-09-a-whole-catalog-record-...`,
      `2026-11-12-api-v1-is-public-read-frozen-with-a.md` and
      `2026-10-21-a-value-list-of-a-frozen-file-schema-widens-in-place.md`; then
      `node tools/decisions.js`.

### Standing checks

1. Scale.

| State | What the screen shows | Proof |
|---|---|---|
| Weapon table, no untiered record of the kind (armor, secondary) | no «Без ранга» section | `tables.test.ts` |
| Weapon table, one (`voa4_a3`) | «Без ранга» last, one row with the badge | golden `#/tables/eq_weapon` |
| Weapon table, many own untiered weapons (300, 3x the default) | the same section, the book's record first, drawn in steps as every section | `tables.test.ts` with 3; the draw path is unchanged |
| Vault of Ages table, whole and one section picked | six sections; one | goldens `#/tables/voa`, `routes.json` |
| Filter row at 360 and 1180 px | four rank chips in «Вся база» (two fewer, never taller); «Раздел книги» is a caption of its own line | `app/sweep` 360 and 1180 |
| Editor tier control, 5 choices | one row, as loot's five today | `app/sweep`, the new golden |
| Tile with the mark at 360 and 1180 px | the kind badge, then «Артефакт», wrapped where they do not fit | the new grid golden, `tables.test.ts` |
| Print card of an own untiered weapon and armor, color and black-and-white | the type tag, no band, the burden or shield mark, no "undefined" | `printPage.test.ts` |
| `/h/` page, share page and worker card of an own untiered piece | no tier word in the path or the stat line | `itemPage.test.ts`, `sharedListPage.test.ts`, `worker.test.mjs` |
| Longest name | unchanged | - |

   Order, primary action, folds, sticky regions: unchanged.
2. Error scenarios.

| Case | Screen | Stored data |
|---|---|---|
| Loading, failed read, offline | unchanged | kept |
| Save of equipment with no tier choice | the «Ранг» line of today, nothing is sent | kept |
| Database refuses a save (an old tab with `A`) | the refusal line of today, the draft stays | kept |
| Import of an old file with a letter tier | each bad field with its path; nothing is imported | kept; the file needs an edit |
| Conflict, deleted record | unchanged | kept |
| Stale tab, new data or an untiered item | «Ранг undefined» on it; the two sections missing from the old tab's Vault of Ages page; another account's untiered item not drawn | kept; a reload fixes it |
| New app with an old cached `data.js` | parts and sections work (`voaPartOf` reads the old letter); the 14 miss the badge, `voa4_a3` misses the «Без ранга» section; a reload fixes it | - |
| Revert of the app | an untiered own weapon reads «Ранг undefined», its editor asks for a tier | kept |
| Retry | unchanged: each field from the row read again | kept |

3. Consistency. One name for one thing: «Раздел книги» on the roll page and on the table; «Без ранга» in
   the editor, for loot and equipment, and as the table section. The filter offer rule and the hidden-tag
   rule stay. Difference from the community model: a community record's source tag is the community, a
   Vault of Ages record keeps the book's tag and has the mark beside it, because the book name says how
   strong the item is. No common control or rule knows the two sections.
4. RU/EN parity. No new dictionary key: `voaSection`, `hbNoTier`, `voaArtifact`, `voaCursed`,
   `voaArtifact1`, `voaCursed1` hold both languages. API texts are English only, as today.

### Acceptance criteria

- `git grep -nE "tier.{0,6}['\"](A|C)['\"]"` over `app/src`, `preview`, `tools`, `schema` and `data.js`
  answers only tests that prove a refusal. `git grep -nE "['\"](A|C)['\"]" -- app/src preview tools schema
  ':!*.test.*'` answers only `VOA_PARTS`, `VoaPart`, `voaPartOf`, `RETIRED_RANKS`, the `part` ids of the
  Vault of Ages table in `openapi.json`, and strings that are no tier.
- «Вся база» at tier 1 can draw each of the 14 records; at any tier the pool holds them once (unit test).
- The Vault of Ages roll page rolls «Артефакты» 1-9 and «Проклятые предметы» 1-5, in the app and through
  the API with `part` `A` and `C`.
- Each row of the D4 table has a test: `routes.json`, `filters.test.ts`, `facets.test.ts`,
  `api.test.mjs` (400 and 404, `part=none`), `homebrewReport.test.ts` (the refusal names 1, 2, 3, 4).
- A lists file with a loot snapshot of tier `C` and an equipment snapshot with `tier` and `eq.tier` `A` is
  refused whole, with one line per bad field: its name, its path, and the allowed values for the two enum
  lines. After the edit of D4 it imports. A snapshot that is bad for another reason still gives the
  `snapshot` line (`bundle.test.ts`, `importReport.test.ts`, the API file check).
- The artifact's tile in the grid of the weapon table and of search carries «Артефакт»; a tile of the
  Vault of Ages table does not repeat its heading (component test).
- An own untiered weapon and an own untiered armor draw on the print card, the `/h/` page, the share page
  and the worker card with no tier and no "undefined".
- `info.version` is one minor number higher, and every answer's `api_version` and `ETag` follow.
- The print card of `voa4_a3`, `voa2_a1` and `voa2_c1` does not change (`#/p/set-voa4wrst` golden,
  `app/print`).
- `price: { guess: true }` prices `voa2_a1`, `voa4_a2` and `voa4_a3` as `guessPrice` does in the app.
- A copy of each of the 14 records, in the app and with `save_item_copy`, saves with no tier and passes
  `contentProblems` and `homebrew_content_valid`; the editor opens the copy of `voa4_a3` with «Без ранга»
  pressed and saves it.
- New equipment with no tier choice does not save; with «Без ранга» it saves, and it stands under «Без
  ранга» in its table.
- The migration's data step, in one rolled-back transaction (model: `tests/db/snapshot-drop.test.mjs`): run
  the reversal; insert a loot item `C`, a loot item `A`, a weapon with `eq.tier` `A`, a tier 2 item and a
  list that links one of the first three; run the migration; require the cleared keys, a higher revision
  of the three items and of the list, and the tier 2 row unchanged. The reversibility walk passes.
- An own upgrade line with an untiered rung draws the rung last, as `-`, reachable by its name.
- Component tests of the changed controls end with `expectNoA11yViolations`.
- Specs, fixtures, `llms.txt`, both READMEs and the decision file are in the same commit.

### Verification

1. Focused: `npm run test`, `node tests/run-all.js contracts,dataint,derived`.
2. `rtk npm run check:db` through the PowerShell tool, then stop the stack and Rancher.
3. `rtk npm run check:fast` (timeout 600000).
4. Commit. The batch review runs before the push (schema batch). Then push; CI's green run of the exact
   tree is the full gate, `migrate-test` and `e2e` included.
5. After the deploy, read-only on production: `/tables/vault_of_ages/f_tier-A` (9 rows),
   `/tables/eq_weapon/f_tier-A` (the whole table), `/api/v1/records/voa2_a1` (`tier` null).

### Risks and do-nots

- Do not infer a tier for `voa4_a3`, and do not write `null` tiers into `data.js` or stored content: the
  key is absent.
- `null` and absent both reach `eqParts` and `guessBand` (the API rows hold `null`): compare with `!= null`.
- Do not renumber `roll`, and do not rename a record id or an anchor.
- Do not edit `help.ts`, the old migrations or `docs/fixtures/import/v4.json`.
- `apidata/` files and the worker deploy together; `voa_sections` is still read with a fallback, because
  the worker caches these files and can hold an index from before the deploy.

### Fallback

If the diff is too large for one review pass, split by the database: B1a the homebrew half (steps 7, 8
and the homebrew fixtures; `copyContentOf` drops a letter tier), B1b the rest. It costs one more gate
round and one more review.

## Deferred

- `homebrew_snapshot_of()` and `homebrew_snapshot_valid()` keep a dead `'A'` branch on purpose (D6).
