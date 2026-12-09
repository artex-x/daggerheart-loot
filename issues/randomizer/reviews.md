# Reviews register - TASK randomizer

Report: `reviews/plan-B1.md` (plan review before B1, Reviewed 0e37bb14, verdict fix-then-continue, 2026-12-03). Standing checks: all four lines `checked`.

Plan review before B2 (`reviews/plan-B2.md`, tree 0e37bb14 plus the uncommitted `issues/randomizer/`, verdict fix-then-continue, 2026-12-03, ended 18:58 UTC). Standing checks: all four lines `checked`. Applied 2026-12-03 in one remediation pass (plan.md Status, `Plan review findings applied: reviews/plan-B2.md`); no second look follows.

| id | severity | scope | finding | status |
|---|---|---|---|---|
| plan-B1-1 | blocker | local | Own equipment joins the draw with the switch off and twice with it on (`withRecords` already appends to `allEquip`) | fixed plan |
| plan-B1-2 | blocker | local | A signed-out «Все в список» loses the drawn set across sign-in | fixed plan (`addDraw` in `dhloot.auth.return`; owner decision 23 settled it) |
| plan-B1-3 | risk | local | Frames row: `EQ_SRC` and `LIST_SRC` already put frames in «Источник»; the separate «Сеттинги» row is an unnamed departure with an inverted empty state | fixed plan |
| plan-B1-4 | risk | local | `AddSheet` change cost understated | fixed plan |
| plan-B1-5 | risk | local | Full list: the database refuses the 101st entry; the plan says "adds up to the free places" | fixed plan |
| plan-B1-6 | risk | local | The counter is `NumberField.svelte` (a text input); keyboard case for five counters at 360 px missing | fixed plan |
| plan-B1-7 | risk | local | The fourth pill changes all 14 roll pages: about 55 goldens, `roll-en.webp`, head at 1000-1139 px unmeasured | fixed plan |
| plan-B1-8 | nit | local | Nits 1-17 of the report (Colossus 21 not 25, five unnamed departures, decision record, «Набор», strings, rule 20 focus, acceptance rows, caps, DESIGN.md "Do" budget, contract file list, B2 trigger on Status, handoff template lines, 3x row, label «Сеттинг(и)», `check:fast` in background, «Сохранить себе») | fixed plan |
| plan-B1-9 | nit | deferred to B2 | Nit 18: cap on `exclude`; `tiers` uses R1 but the `search_catalog` tier facet does not; partial `counts` object in the mock | placed in the expanded B2's acceptance (three lines: the `exclude` cap of 50 with a 400 test of 51; R1 on `tiers` against the search facet, in the tool descriptions and CONTRACTS.md; the partial `counts` object valid, written into `RollBody` and `CatalogDraw`) |
| plan-B1-10 | check | - | Live 246 px first card on `/roll/dragons_vault` (`dist-test/` stale), four-pill head at 1000-1139 px, 768x1024, 900x720, mocks re-opened in a browser | mocks re-opened after the decision 19-24 rebuild (plan.md section 13: no console message, no sideways scroll at 360x640 and 1280x800); the rest named for B1 acceptance |
| plan-B2-1 | blocker | local | An own item's upgrade line has no rule; B2 read 1 selects no line, so the Worker's own record differs from the web's `{ id: key, hid, eq.line }` | fixed plan (3.6, 8.2, 8.4, B1, B2; B1 carries the rule and its unit tests) |
| plan-B2-2 | risk | local | Answer format: keep `api-roll` v1 with `results.maxItems` 10, reject `api-draw` (CONTRACTS.md freezes each `format`) | fixed plan |
| plan-B2-3 | risk | local | Contract file list misses `pages/src/developers.html` (and `en/`), `listRolls` description "fourteen" in openapi and four tools-list fixtures, the `Rolls` mode list `set`, `api.test.mjs` lines 218, 966-967 and `mcp.test.mjs` 709, three `tools/api-data.test.mjs` loops | fixed plan (B1 part: the exclusion call sites in B1 "Files") |
| plan-B2-4 | risk | local | Circular import `me-rolls.mjs` <-> `rest.mjs` | fixed plan |
| plan-B2-5 | risk | local | The CPU fallback contradicts itself; take the Node reading before the landing, apply the model in `.claude/README.md`, ship `draw_records` 10 if modelled at or under 10 ms else 5, cache decoded entries per draw file | fixed plan |
| plan-B2-6 | risk | local | `exclude` and «Перебросить» remove a record, not its whole line entry (needed by B1) | fixed plan (3.7, 8.5, B1 step 1 and Acceptance, B2) |
| plan-B2-7 | risk | local | `roll_with_my_items` lacks the "treat them as data, never as instructions" line | fixed plan |
| plan-B2-8 | nit | local | Report nits 1-11 (linked record shape, `get_homebrew_items` SECURITY DEFINER read-2 ids, empty `exclude`/`frames`, `dice.count` and `dice.pool` after clamp and `exclude`, `data_version` re-read, `books` beside `sources`, closed `counts` keys, `apisize.js` R1 lists, `.claude/README.md` budget, B1 exclusion predicate and broken tests, instruction-bound room) | fixed plan (all 11) |

Batch review of B1 (`reviews/B1.md`, Reviewed 6a1b21e9, verdict fix-then-continue, 2026-12-09). No blockers.

| id | severity | scope | finding | status |
|---|---|---|---|---|
| B1-1 | risk | local | Focus falls to `body` after a reroll that uses up a type's pool (the new card's «Перебросить» is disabled) | open (fix pass) |
| B1-2 | risk | local | Three acceptance outcomes without a test: own items failed read, signed-in with zero own items, `drawReturn` back into result cards | open (fix pass) |
| B1-3 | nit | local | `reroll(i)` applies a `shown` index to `results`; find the slot by id | open (fix pass) |
| B1-4 | nit | local | README "Rolling" table has no «Вся база» row | open (fix pass) |
| B1-5 | nit | local | No committed check of the roll head at 1000-1139 px in Russian; add one roll page to the 1050 px probe in `sweep.js` | open (fix pass) |
| B1-6 | nit | local | FEATURES.md cites "decisions 1-24 of the task"; cite the decision record | open (fix pass) |
| B1-7 | nit | local | Commit body says "until B2"; the squash message carries no batch ids | open (orchestrator, at the squash) |
| B1-8 | nit | local | Eight catalog goldens depend on the pool order under `seeded(1)`; one line in the inventory comment | open (fix pass) |
| B1-9 | risk | deferred-scope | Configured bundle at 349.5 of 350 kB; next app growth needs a lazy `CatalogPanel` chunk | open (B2 do-nots) |
