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
| B1-1 | risk | local | Focus falls to `body` after a reroll that uses up a type's pool (the new card's «Перебросить» is disabled) | fixed (B1 fix pass; its test could not build the spent-pool state: after a reroll the old card frees its unit, so the test asserts focus on an enabled control of the new card) |
| B1-2 | risk | local | Three acceptance outcomes without a test: own items failed read, signed-in with zero own items, `drawReturn` back into result cards | fixed (B1 fix pass) |
| B1-3 | nit | local | `reroll(i)` applies a `shown` index to `results`; find the slot by id | fixed (B1 fix pass) |
| B1-4 | nit | local | README "Rolling" table has no «Вся база» row | fixed (B1 fix pass) |
| B1-5 | nit | local | No committed check of the roll head at 1000-1139 px in Russian; add one roll page to the 1050 px probe in `sweep.js` | fixed (B1 fix pass) |
| B1-6 | nit | local | FEATURES.md cites "decisions 1-24 of the task"; cite the decision record | fixed (B1 fix pass) |
| B1-7 | nit | local | Commit body says "until B2"; the squash message carries no batch ids | fixed (at the squash, `9a9e35fe`) |
| B1-8 | nit | local | Eight catalog goldens depend on the pool order under `seeded(1)`; one line in the inventory comment | fixed (B1 fix pass) |
| B1-9 | risk | deferred-scope | Configured bundle at 349.5 of 350 kB; next app growth needs a lazy `CatalogPanel` chunk | fixed in B2 do-nots (plan.md B2, "Risks and do-nots": no app-code growth; a lazy `CatalogPanel` chunk is the next step and the owner's call); B2 changed no app code |

Batch review of B2 (`reviews/B2.md`, Reviewed b885d3fc, verdict fix-then-continue, 2026-12-09). Blocker B2-5 (CI run 48270221122).

| id | severity | scope | finding | status |
|---|---|---|---|---|
| B2-1 | risk | deferred-scope | A cold draw models past 10 ms CPU at the cap of 5 (21-29 ms); take the live cold and burst-of-10 readings after the deploy | deferred (handoff Next batch: the orchestrator's live reading after the squash deploys; owner informed at closeout) |
| B2-2 | risk | local | The CPU prose names the wrong lever (a pool cache helps only a warm repeat) and the wrong reason for the cap | fixed B2 fix pass |
| B2-3 | risk | local | `counts` reads all five draw files; read and decode only the asked types, `dice.pool` 0 for a type not asked | fixed B2 fix pass |
| B2-4 | nit | local | `toLowerCase()` on an own uuid looked unneeded | closed no change (the test needs it) |
| B2-5 | blocker | local | `preview/package.json` `scripts.test` misses `api/me-rolls.test.mjs`; `lib.test.mjs` fails in CI's `check` | fixed B2 fix pass |
| B2-6 | nit | local | `.claude/README.md` grew 770 B against its net-zero budget | fixed B2 fix pass |
| B2-7 | nit | local | The first 422 of `rollWithMyItems` says "Your own items"; the siblings say "The account's" | fixed B2 fix pass |
| B2-8 | nit | local | The handoff departs from its template (Review path, Gates, Notes lines, Pushed wording) | fixed B2 fix pass |
| B2-9 | nit | deferred-scope | `check:fast` never runs `tools/check/lib.test.mjs`; a new `preview/` test file needs both lists | fixed B2 fix pass (the `plan.prompt.md` line); deferred (`lib.test.mjs` in `check:fast`, handoff Deferred) |
