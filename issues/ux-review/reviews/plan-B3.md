# Review - plan before B3 (ux-review)

Verdict: fix-then-continue
Reviewed: 9711bac3cbc103f59b13a0d1ec86dafe2d09b66a
Scope: plan before B3

The design is sound and no finding needs a redesign. The contract set, the checked claim about the
default source, the ceiling and the dock rule hold. Two acceptance lines cannot do their work as
written. Each finding is a text change to `plan.md`. The review ran no suite. It read the code and made
two read-only text measurements in a headless browser with the app's UI font.

## Blockers

1. **Step 10, acceptance 13 and the scale row of the bar: the one-row bar passes 72 px at 320 px.**
   Measured on a model of the row with the button styles of today (13 px, 600, side padding 11 px,
   «Ещё» 6 px), gaps of 8 px and an assumed 10 px of padding above and below:

   | Width | Content of the summary cell | Cell | Bar |
   |---|---|---|---|
   | 320 RU | «Выбрано: 2», «Итого: 3 горсти» | 74 px | 72 px |
   | 320 RU | «Выбрано: 12», «Итого: 12 мешков 3 горсти (без цены: 2)» | 74 px | 124 px |
   | 320 EN | the same facts as the long row | 107 px | 89 px |
   | 360 RU | the same facts as the long row | 114 px | 72 px |

   The scale row asks for "a long price in bags ... 320 and 360 px" in 72 px, so the implementer must
   invent a rule.
   - Change: up to 340 px the cell draws the count only. The total stays in the polite region and stands
     as the first, inert line of «Ещё». From 341 px the total wraps as planned. Change the scale row and
     acceptance 13 to say this, and test the long price at 320 and 360 px in case 129.

2. **Step 20 and acceptance 3: no check measures the 8px Gap Rule from 761 px on touch.** Case 153 runs
   at 390, 320 and 760 px, and the plan adds only 844x390. Acceptance 3 names "the owner's head and row
   icons", which step 12 draws from 1000 px. The full selection bar, the head actions of 761-999 px and
   the walk controls beside «Закрыть» in a tall window are also outside the measured sizes. The owner's
   rule holds on touch at each width.
   - Change: add 768x1024 and 1024x768 (touch) to the sizes of case 153 for the owner's list (at rest
     and in selection), `#/s/player-token-1` and its `~ ticked`, `#/tables/eq_weapon ~ selecting`, and
     the table with the dialog open. Add the pane, filled, at 1440x900.
   - Add the states that hold the new «Все» beside «Фильтры»: `#/search ~ selecting`,
     `#/lists ~ selecting as gm1`. The named ids are in `inventory.js` now.

## Risks

1. **Step 2: the new reserved name changes the import, and the plan does not say so.** `newName()` in
   `lib/homebrewFile.ts` reads `HOME_NAMES`. A file source named «Без источника» or "No source" that
   becomes a new source gets the name «Без источника 2» / "No source 2", in the app and through
   `POST /api/v1/me/imports`. A custom name of that word in «Куда» is refused. No item is lost, and the
   same rule holds for «Хоумбрю» today, but acceptance 5 ("a file made before B3 imports the same") is
   false for this file.
   - Change: add the row to "Error scenarios"; except this name in acceptance 5; add one assertion
     beside the «Хоумбрю 2» one in `homebrewFile.test.ts`; name the import in the `CONTRACTS.md` line,
     not only the `duplicate` rule of the source save.
2. **Step 2 and acceptance 4: the search misses the name where a line break splits it.** `git grep`
   for «Мои предметы» does not find «Мои / предметы» over two lines. Such text is in `llms.txt` (the
   hand-over of a homebrew file), `CONTRACTS.md` (the data zip), `FEATURES.md` (five places) and
   `docs/fixtures/homebrew-file/README.md` (two places). Acceptance 4 would pass with the old name in
   the public text.
   - Change: search also for a line that ends in «Мои or "My, and make acceptance 4 a search that
     folds white space. Add the `README.md` of `docs/fixtures/homebrew-file/` to its list.
3. **Step 15: Escape in the pane can drop the reader's ticks.** `SelectionBar` listens for Escape on
   the window and unticks all rows, unless the event is already prevented. The pane is not a `dialog`,
   so with rows ticked one Escape returns the focus to the row and also clears the selection.
   - Change: "Escape in the pane calls `preventDefault()`; the ticks stay". Add it to case 154. An open
     menu in the pane closes first.
4. **Step 17 omits the image review page.** `docs/artwork.md`, "The card follows the site's card", asks
   for a check of `REVIEW_ART_SIZES` (`tools/artwork/lib.mjs`) when item art changes size. The guard
   reads `width: 60px` from `.row-main .ra`, so an edit of that base rule fails `check:fast`. The row
   picture becomes 80 px and the lone result 300 px. The B2 plan had the same gap.
   - Change: add `tools/artwork/lib.mjs`, `lib.test.mjs` and `docs/artwork.md` to the file table. Keep
     60 px as the base up to 760 px and add an entry for 80 px and for 300 px.
5. **One batch is buildable, but it has no safe stop inside it.** The batch has 23 steps, about 50
   components and 34 changed cases, with one commit at the end. A lost implementer run can lose all of
   it.
   - Change: dispatch the implementer once for each part (a, b, c with the end). Each part ends with its
     focused checks and a line in the handoff under "partial progress". The gates, the commit and the
     review stay single.
   - Make the fallback complete: a cut before steps 15 and 16 also moves case 154, acceptance 18 and 19,
     the pane and walk states, decision 7, The Detail Pane Rule and the walk part of acceptance 3 to B4.
     Steps 17-19 stay in B3.

## Nits

1. `local` - Step 3: the grid block with `(min-height: 481px)` also changes the editor's preview at
   1440x450, against "in the editor's preview nothing moves". Scope the height condition to the page and
   the dialog, and exclude `slim` from the grid block.
2. `local` - Step 2: a source typed as «Хоумбрю» is refused with «Источник «Хоумбрю» уже есть.», and no
   list shows such a source after the rename. State that this text is accepted, or that the name is free.
3. `local` - Step 20: the signed-out contract walk must wait until `data-lists` is not `pending`.
   `undefined` counts as signed in, so an early read lights `homebrew`.
4. `local` - Step 20: `tests/e2e/flows.mjs` presses «Отправить запрос владельцу». The local steps do not
   run it, so name the new label there.
5. `local` - Step 14: from 761 px a restart also shortens the page for a moment, so a reader deep in the
   rows can be moved. Apply the scroll rule of step 18 ("the rows' start under the header") at each
   width.
6. `local` - "Risks and do-nots": at 320 px EN the bar does not wrap in the measured model. The five
   labels take one row ("Homebrew" 65.4 px, the others 63.7 px, side padding 2 px). The columns are not
   exactly equal, so no check may ask for that.
7. `local` - `handoff.md` has no `Pushed` line, which the template asks for.

## Deviations

| Default or departure | Judgment |
|---|---|
| The default source has no stored name | Accepted, and checked: an item with no source holds no `book`, `hb` is a key, and the file and API code write no name for it |
| «Хоумбрю» stays the mark on shared lists, badges and paper | Accepted. The API records and `tools/share-card.mjs` keep the word, so no record answer changes |
| The configured ceiling rises from 370 to 390 kB | Accepted. The owner asked for a cut or a ceiling change, the plan's estimate gives 375-379 kB, the first load keeps 250, and the limit stays at the measured size. The orchestrator logs it in chat |
| The unconfigured limit rises by the standing rule | Accepted. 308.3 kB is under the ceiling of 350 |
| The dock and the sheet at 480 px of height or less, at each width | Accepted. The scroll padding, the footer and the page toast already read `--pdock-h` in a short window |
| "Tell the owner" in English | Accepted. It leaves room for the count |
| A press on a row ticks only on `/s/` | Accepted. The plan gives the reason |
| Two icon-only controls in the owner's rows from 1000 px | Accepted as a named exception of The Same Label Rule |
| Higher first-screen exceptions for `/roll/std` and `/s/` | Accepted. Each has a cause and a number |
| One batch with a fallback | Accepted with risk 5 |

Contract set: complete. Nine rows of `routes.json` resolve to `#/homebrew...`; the three rows that
resolve to a roll page keep `roll`. `openapi.json` has two hits and the MCP fixture has the same two.
The set names `tests/contracts.js`, `CONTRACTS.md`, `ROUTES.md` and `llms.txt` in one commit. No
migration, `SECURITY DEFINER` function, stored shape or sync protocol is in scope.

## Standing checks

1. Scale: checked - the States table against the limits (100 items, 20 sources, 50 lists, 100 entries)
   and 3x, at 360 and 1180 px. The five job labels hold one row at 320 px in both languages (measured).
   Gap: the bar at 320 px (blocker 1).
2. Error scenarios: checked - the table against `SelBar`, `RecordHost`, `lazy-cloud.ts` and the import.
   The batch stores nothing new and a revert loses nothing. Gaps: the import of a reserved name (risk 1),
   the ticks on Escape (risk 3).
3. Consistency: checked - `DESIGN.md` (the named rules), `FEATURES.md`, "Homebrew", and the sibling
   pages. The departures are named. Gaps: the gap rule from 761 px (blocker 2), the review page's art
   sizes (risk 4).
4. RU/EN parity: checked - the table of step 2 and the new keys. Both languages hold the same facts and
   the plural sets are complete. Gap: old names split by a line break (risk 2).

Owner rules: checked - the fifth job, the two names, Q14-Q18 and the last three Q19 rows go to
`DESIGN.md`, `PRODUCT.md`, the specs and seven decision files (step 21). The 8px Gap Rule is in
`DESIGN.md`; its proof is incomplete (blocker 2).

## Suggested next action

The planner applies the two blockers, the five risks and the local nits to `plan.md` and `handoff.md` in
one pass, with no second look. Then the implementer starts B3, part a.

## Checks still needed

- The header with five jobs and «99+» at 761, 899, 900 and 999 px in Russian (step 1 measures it).
- The four budget numbers after part c.
- The dock at 844x390 and 932x430 in case 152. This review read the CSS and did not draw it.
- CI on the merge 0c8343a1: the handoff names no run.
