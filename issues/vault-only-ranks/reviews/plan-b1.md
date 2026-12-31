# Review - plan before B1 (vault-only-ranks)

Verdict: fix-then-continue
Reviewed: 025abcd90999726bed9c62f999fe38cc35c6a205
Scope: plan before B1

The design holds the owner's words: no `A` or `C` tier value stays, the 14 records are untiered, and the
mark is a field of Vault of Ages alone. Checked in `data.js`: the 14 records are 9 `A` and 5 `C`, and
`voa4_a3` is the only one of them with a stat block. Both blockers are text and test gaps with one
clear change each. No redesign is necessary.

## Blockers

1. **D5 breaks the frozen API v1 law and does not say so.** `CONTRACTS.md` section 6, "Frozen at v1",
   lets a value list widen in place; "Anything else is `/api/v2/` beside v1". `openapi.json`
   `info.description` says that v1 "never removes or renames". B1 removes `A` and `C` from `tier` and
   `tiers`, makes `tier` null on 14 records, makes `stats.tier` nullable, and replaces the part `A` of the
   equipment tables with `none`. D5 records an exception for the file schemas only. The owner approved
   the change (`context.md`, "Settled"), so the change can stay in v1, but the exception must be written.
   Change:
   - D5: add a bullet, "a recorded exception to the API v1 law", with the values and the part id that go.
   - Step 9: set `openapi.json` `info.version` to the next minor number (1.7.0 today; read it at the
     start). The `ETag` holds this number. Update the literal `1.7.0` in `preview/api/api.test.mjs`.
   - Step 12: write the exception in `CONTRACTS.md` section 6 beside the 1.6.0 one, in
     `info.description`, and where `llms.txt` says that the paths and fields of v1 are frozen.
   - Step 12: add a "Superseded in part" line to
     `2026-11-12-api-v1-is-public-read-frozen-with-a.md` and to
     `2026-10-21-a-value-list-of-a-frozen-file-schema-widens-in-place.md`, which says "A value list never
     narrows; removing or renaming a value is a new file version".

2. **D4 states a wrong refusal and a wrong recovery for an old lists file or data zip.** D4 says that the
   import refuses the file "with the field's path" and that the reader deletes the key. This is true for a
   homebrew file only. `app/src/lib/bundle.ts` `walkEntry` answers one `snapshot` error for the whole
   snapshot, and the line (`importErrSnapshot`) reads "snapshot: not a copy of an item - check its fields
   against llms.txt". It names no `tier` and no allowed values, and the whole file is refused. An equipment
   snapshot holds the letter in two places, `tier` and `eq.tier`. Such files can exist: the production
   read of 2026-12-30 counts stored items, not exports, and the owner's two items held a letter until that
   day. `CONTRACTS.md` section 4 promises that a data zip and an `import-v1` file "written today imports
   for good". The refusal itself is settled ("no conversion code"); the plan must name the loss. Change:
   - D4: split the row in two. Homebrew file: the field's path and the allowed values; delete the key.
     Lists file: `lists[i].entries[j]` with the `snapshot` line; delete `tier` on loot, delete `tier` and
     `eq.tier` on equipment, or delete the whole `snapshot` when the account holds the item.
   - D5 and step 12: the exception also covers the data zip and names files that were exported before.
     Write the lists-file recovery in `llms.txt` beside the snapshot rules.
   - Acceptance: add a lists file with a loot snapshot `C` and an equipment snapshot `A` (`bundle.test.ts`,
     `importReport.test.ts`), refused with nothing written, and accepted after the documented edit.

## Risks

1. **Step 11 calls an input a generated file.** `docs/fixtures/api/v1/catalog.json` is the pinned small
   catalog that `api.test.mjs` and `mcp.test.mjs` read; the update path does not write it, and it holds
   letter tiers. Change step 11: edit `catalog.json` by hand as step 1 edits `data.js`, then regenerate
   with `UPDATE_API_FIXTURES=1` and `UPDATE_MCP_FIXTURES=1`.
2. **The API draw tests isolate one record with `tiers: ['C']`.** `preview/api/me-rolls.test.mjs` (the
   pinned `me-roll-catalog.json`, the own-item and exclude cases) and `api.test.mjs` do this. A tier 1-4
   pick is never that narrow, because untiered records join. A bare regenerate can leave a test that
   proves nothing. Change step 11: name these files, and isolate by `books` and `exclude` or by a seeded
   own tier, with the same assertion about which record comes.
3. **The migration's data test needs its shape written.** After B1 the check refuses an insert of `A`, so
   `tests/db/homebrew.test.mjs` cannot seed the row. The schema-only reversibility walk does not prove
   the update. Change the acceptance line: in one rolled-back transaction run the reversal, insert a loot
   item `C`, a loot item `A`, a weapon `eq.tier` `A`, an untouched tier 2 item and a list that links one of
   them; run the migration; require the cleared keys, the moved revisions of the items and the list, and
   the untouched row unchanged. `tests/db/snapshot-drop.test.mjs` is the model. The function's `revoke`
   and `grant` are planned; it is not SECURITY DEFINER, so no role change is due.
4. **The table rank filter (D3 of the scope question, row 5 of D2) is an interpretation.** The owner wrote
   "No tier (match Any tier)" and later "items with no rank match every rank", both in the thread about the
   «Вся база» roll. `FEATURES.md`, "Whole catalog", says that the tables' filter "still reads the book tier
   only", and own untiered items already follow it. The plan's "no" is the right default: a chip «2» on a
   stat table must not show a weapon with no tier 2 stats, and the change would touch every untiered
   record. The effect is that Oath of Balance shows only under «Все» on the weapon table, with no chip that
   finds it. Change: put this effect in the decision file, and put it in the closeout message to the owner
   as a default that they can reverse.
5. **The retired-value rule in `decodeFilter` is a special case of `A` and `C` in the common filter
   code.** The owner asked for "no special case in common filters or rank code". The rule is justified: an
   unknown value empties a table, no chip then shows it, so an old link would be a dead end. "When the
   grammar offers `line`" is a hidden proxy, though. Change D4: name the departure and its reason. Declare
   the retired values beside `EQ_GROUPS` and `LIST_GROUPS` (for example `RETIRED: { tier: ['A', 'C'] }`
   where the group's live values are 1-4), so that `voa` is outside by declaration, with a one-line comment.
6. **The copy of that rule in `tools/share-card.mjs` is dead code.** Its only caller passes
   `LABEL_GROUPS`, which never holds `tier` or `line`. Change D4 and step 5: leave that copy as it is and
   say in its comment that it does not hold the retired values.
7. **The grid view of the weapon table loses the mark.** `TableRows` draws only the first badge (the kind)
   on a tile. Today the heading «Артефакты» says what Oath of Balance is; under «Без ранга» nothing does.
   This is against "also be marked as cursed/artifacts in their sections". Change D2 and step 6: the tile
   draws the mark (`voaMark`) where no heading says it (`!hide?.section`), or D2 names the gap as accepted
   with its reason. Prefer the first, with a component test.
8. **An own weapon or armor with no tier is a new print and card state with no proof.** D2 covers only the
   print card of the 14 records, which carry a tag. An own untiered weapon has the type tag, no band and
   the burden mark. The States table omits it, and also the share page and the `/h/` page of such an item.
   Change: add a States row with a `printPage.test.ts` case for an untiered own weapon and armor (no
   `.pc-tier`, no "undefined"), and one for `ItemPage` and the worker card (`share-card.mjs` `eqLine`).
9. **A forgotten tier in a file or an API call now passes in silence.** Today a missing `eq.tier` is a
   `required` error in a homebrew file and in `save_homebrew_item`. After D3 only the editor asks. The
   trade-off is acceptable, because a copy needs the state. Change: name it in D3 and the decision file,
   and write in the `llms.txt` field table: "Leave it out only when the source prints no tier; never work it
   out from the stats."
10. **The part `none` makes a new public address.** The key `'t' + part` gives `/tables/eq_weapon/tnone`,
    which the section's copy button hands out, and `GET /tables/eq_weapon?part=none`. D4 lists only the
    first loss. Change: name both in D4, `ROUTES.md` and `CONTRACTS.md`, and pin `#/tables/eq_weapon/tnone`
    in `routes.json`, because the address is frozen once it ships.

## Nits

1. `local` - `CONTRACTS.md` section 4 lets `catalog-index.csv` gain a last column and calls any other change
   a new file name. Emptying `tier` on 14 rows is another change. Add it to the recorded exception, and
   refresh the measured size (about 200.1 KB now, about 202 KB after, under 210000).
2. `local` - Step 9 says that `derived.js` gets only the column. The `tier` cell falls back to `e.tier`,
   which is `undefined` for `voa4_a3`; `cell()` writes it as empty, so the output is right. Say this, and
   rewrite the comment above it.
3. `local` - D2 says "list row: badge". The folded `CompactRow` draws only the kind badge, today and after.
   Write "the open list row".
4. `local` - `docs/img/screens/` holds a shot of `/tables/eq_weapon`, whose rank row loses a chip. Add
   `npm run screens` to step 11 and commit the changed files, or record `unchanged`.
5. `local` - Step 9 names three enums and the `part` texts. Name also the `price_guess` description, the
   `get_table` description ("the tier: 1, 2, 3, 4 or A") and both `x-mcp-*instructions`.
6. `local` - The acceptance `git grep` misses `voa` chip objects and `eq_tier === 'A'` forms longer than six
   characters after `tier`. Add `git grep -nE "['\"](A|C)['\"]"` over `app/src`, `preview`, `tools` and
   `schema` with the list of the permitted places (`VOA_PARTS`, `voaPartOf`, the retired values, tests).
7. `local` - `context.md` "Open with the owner" and "Settled" still say that the 14 book records keep their
   rank. The replaced scope wins, but the text can mislead an implementer. Remove the paragraph.
8. `local` - `handoff.md` says "Steps 1-12" and omits the deferred line about `homebrew_snapshot_of()`.
   Write in the handoff that the two SQL functions keep a dead `'A'` branch on purpose.

## Deviations

- None recorded; no code exists. The template sections of `handoff.md` are all present.
- Planner defaults: D1 (`voa_section`, the parts keep `A` and `C` as address words): accepted; the visible
  row is «Раздел книги», and the frozen links keep working. D2: accepted, with risks 4 and 7. D3: accepted;
  the copy of Oath of Balance needs `eq.tier` optional, and this reverses the 2026-10-02 decision with its
  reason answered. D4: accepted after blocker 2 and risks 5, 6 and 10. D5: accepted after blocker 1. D6:
  accepted; one release is enough, because the old app writes nothing that the new check refuses.
- One batch: accepted. The shared types, `data.js` and fixtures leave no split with a green tree except the
  named fallback.

## Standing checks

1. Scale: checked - the States table against `TablesPage`, `CatalogPanel`, `HomebrewEditor`, `DrawShare` and
   the 300-item default times three. No list or fold grows, the rank row gets shorter, five editor choices
   equal loot's today. Missing states: the print card, the item page and the worker card of an untiered own
   piece (risk 8), and the tile view (risk 7).
2. Error scenarios: checked - `walkEntry`, `snapshotValid`, `readDraft`, `relatedOf`, the validators, the
   triggers on `homebrew_items` and the order of `migrate-prod` and `deploy`. No stored row is lost: a stale
   tab reads an untiered piece badly and its save is refused, the draft stays. The refused old lists file
   and data zip are the one loss that the plan describes wrongly (blocker 2). The reversal's limits are
   named.
3. Consistency: checked - `rowTags.ts`, `label.ts`, `facets.ts`, `sections.ts` and the community page as the
   model. The Vault of Ages page and table already work by section, so rolling only artifacts stays
   possible. Departures to name: the retired-value rule (risk 5) and the tile (risk 7).
4. RU/EN parity: checked - `dict.ts` holds `voaSection`, `hbNoTier`, `voaArtifact`, `voaCursed`,
   `voaArtifact1` and `voaCursed1` in both languages; no new string and no plural.

The four screen questions: the state is visible except on the tile (risk 7); a pick can be undone; a
retired link opens the whole table, so there is a way out; the lists-file error does not say how to recover
(blocker 2, answered in `llms.txt`).

Owner rules: checked - the owner's rules of this task (no letter tiers, a mechanism of the source, an
artifact at tier 1 is acceptable, no exclude option) go to the decision file and `FEATURES.md` in step 12.
No reusable rule needs another home.

## Suggested next action

The planner applies blockers 1-2 and risks 1-10 to `plan.md` (and nits 1-8, all cheap), then the
implementer starts B1 after the `ux-review` closeout. No second look is necessary.

## Checks still needed

- No test, build or browser probe ran: another writer uses this tree.
- At the start of B1: repeat the production read (no item with `A` or `C`), and check that no migration of
  `ux-review` has a later timestamp than `20261231120000`.
- After B1: `check:db`, the CI goldens, and the budgets of `llms.txt`-derived answers and `apidata/` files.
