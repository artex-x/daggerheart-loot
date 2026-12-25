# Plan - TASK ux-review

This plan turns `report.md` (items 1-23) and the useful P3 items of `studies/` into ordered
batches. It holds no production code. Items keep the report's numbers.

## Status

- Mode: regrouped from eight batches to three (owner, 2026-12-24). B1 is released (main 11a8264e);
  B2 is implemented (2026-12-25), its goldens come from CI, then its review.
- Plan review: required before B2 (trigger: a public contract change)
- Plan review findings applied: reviews/plan-B2.md
  - blocker 1: "Files", steps 10 and 16 - the stat line fixture stays and the browser case reads the
    table row; the review page's card, its classes, sizes and hash; the `FEATURES.md` stat line.
  - blocker 2: "Out of scope", "Files", steps 1 and 16 - the static pages take `#0b0a10` through
    `tools/build-pages.js`; `docs/artwork.md` says which ground keeps the old value.
  - blocker 3: steps 2 and 14 - one import, `600.css`; the rejected subset option is reworded.
  - blocker 4: step 11, acceptance 20, case 152 - `auto 1fr` rows, 32 px column gap, 14 px row gap.
  - risk 1: steps 3, 15 and 16 - `CompactRow` item dropped, `SharedListPage` in one list, `Menu` added.
  - risk 2: "Files", steps 6 and 16, RU/EN parity - `pages/src/privacy.html` and `ROUTES.md`.
  - risk 3: "Files", steps 6 and 16 - the rule keys on `resolves.hash`; `hash.test.ts` and
    `/lists/<id>` in `nav.test.ts`.
  - risk 4: "Files", step 16 - added font bytes, the file count and the asset cap of `sw.js`.
  - risk 5: steps 7 and 15 - the bar stays while it holds the keyboard focus; case 150.
  - risk 6: step 16 (decision file 3), "B3 part c" acceptance - the cost is named; one flow walk
    starts at `/i/<id>` signed out.
  - nit 1: step 7 - both `scroll-padding-bottom` rules and both `.toast.page` rules.
  - nit 2: step 7 - `barsHeight()` counts the bars only outside a dialog.
  - nit 3: step 8 - the effect that resets `head` also reads `app.short`.
  - nit 4: "Standing checks", Scale - "at most 256 px from the top".
  - nit 5: "Files", step 11 - `recordHost.test.ts` is changed on purpose.
- NEEDS_HUMAN_CONFIRMATION: no. The owner approved Q1-Q20 as recommended (2026-12-24).
- The contract change: `docs/fixtures/urls/routes.json` pins the lit job of each route, and B2 lights
  «Списки» on the lists and homebrew routes.
- Defaults that the B2 refresh took while the owner is away (log them in chat): a configured bundle
  ceiling of 390 kB if the total passes 370 (B2 step 14); the one-row selection bar goes to B3 part b
  and previous and next in the dialog to B3 part c; the two tabs stand over the page head; a static
  serif package in place of the variable one.
- No open design question is left in any batch.

| Batch | Items | Questions | Release | State |
|---|---|---|---|---|
| B1 Defects, Back, continuity and copy | 1-10, P3 set | Q1-Q6, Q20 | first | done |
| B2 Foundation, navigation, record and docks | 11, 12, 13, 16, 17, 19, 23, 20 (tokens, face, record) | Q7-Q13 | second | implemented; goldens and review open |
| B3 Roll, lists, tables and the standards | 14, 15, 18, 21, 22, 20 (roll, rows) | Q14-Q19 | third | outline |

## Current state and objective

The five studies found no P0. The app loses the reader's place, hides its main actions, gives
touch devices above 600 px a mouse layout, and has no path to lists. The objective: fix each
finding with the smallest change that removes it. The owner approved each change of a recorded
rule.

## How an item is classed

- **No decision**: the specs are silent and the change only adds a line, or the shipped page
  breaks a rule that the project already holds.
- **Decision**: the change reverses a line of a decision, `DESIGN.md`, a spec or a contract.
  The owner approved the recommended option of each one.
- The batch that ships the change writes the `docs/decisions/` file, the superseded pointers and
  the spec lines. This plan writes none.

## Checked claims

| Claim | Result |
|---|---|
| Item 1: no gap from 1440 px | True. Cause: `.statcols .rows` keeps `column-gap: 8px` from `.rows { gap: 8px }`, so its subgrid moves the row body 4 px in, and the `[art] 72px` track holds 8 px of padding and a 60 px picture. With `column-gap: 0` and `[art] 80px` the gap reads 12 px and the picture starts 9 px from the row edge, as on other tables (injected CSS, 1440 px, 2026-12-24) |
| Item 2: Back leaves the page | True (the orchestrator's check). A dialog is component state; nothing touches history |
| "Add to list removes" (flows 4) | A checkbox menu: the rows carry `aria-pressed` and the menu is already headed «Списки» / "Lists" (`AddToList.svelte`). The report's rename is done in the heading; Q15 plans what is left |
| Item 6: a dead end | True, but on purpose: `FEATURES.md`, "Own items in lists", says "with no instruction sentence" (2026-11-06). Class: decision |
| Item 7: the name is cut | True. `FEATURES.md`, "The editor", says one line up to 760 px; `DESIGN.md`, "The Whole Message Rule", says that the heading shows the whole name. The two sources conflict. Class: decision (Q4) |
| Crop needs a drag (a11y F5) | False. `CropDialog.svelte` centers the frame on a tap (WCAG 2.5.7). Dropped |
| Item 9: tabs and carets | True for `TabBar`, `TableNav` and `SheetLinks`. Also the lit pills of `Chip` and `ModeRow`, which lose their fill and draw no check |
| Item 18 | `DrawShare.svelte` spreads the first draw only; `done` makes each later change draw at once |
| Item 19 | `docs/fixtures/urls/routes.json` pins the lit job of each route, so the change is a contract change |
| New `--surface2` and `--field-line` | `#6e6690` on `#272139` is 2.91:1, under the 3:1 of WCAG 1.4.11. B2 moves `--field-line` too |
| The empty Sets tab has no next step (visual F4) | False. The gold «Новый комплект» stands right above the plate, and `FEATURES.md` says "no button" in it. Dropped |
| Android Back | Chrome for Android can close a modal dialog on Back by itself. Not checked on a device. Item 2 still holds for iOS, Firefox and the desktop |

## Settled constraints

- No product law of `CLAUDE.md` changes. Data, ids, routes and print layouts do not change.
- Search text, filters and rolls stay out of `localStorage`. Tab memory only.
- Mocks give the direction; the specs win. Each batch names its departures from a mock.
- Every changed string has RU and EN in the same commit.
- Golden files hold structure and names, not color. A color change moves none.

## Owner questions (all approved 2026-12-24)

The requirement is the "Proposed" text with each departure that the "Recommendation" names.
"Phone" is up to 760 px, "desktop" is from 761 px. All mocks are in
`issues/ux-review/mocks/`, as `<name>-before.jpg` and `<name>-after.jpg`.

**Q1. Keep the search text and the roll result until a reload (item 3).**
- Now: Back or a tab change empties `/search` and a table's search box, and a roll page starts
  at row 1. Rules: `docs/decisions/2026-09-29-a-roll-mode-starts-at-its-first-row-on-each-visit.md`;
  `STATE.md`, "The rule".
- Proposed: each search box and each roll mode keeps its own value in tab memory. No number
  goes from one mode to another. A reload clears all. All devices. No mock (behavior).
- Recommendation: yes. The recorded reason is about a number that moves between tables, and
  this keeps that rule. Trade-off: an old query can meet the reader; one press clears it.

**Q2. Show the list position on a shared list (item 4).**
- Now: desktop rows on `/s/` show the book's roll number («№ 1» can appear twice); phone rows
  show 1 to N. Rule: `FEATURES.md`, "Tables and search", "A search row".
- Proposed: `/s/` shows 1 to N at each width; the book number stays in the open card.
  Desktop only changes. Mock: `f04-list-numbers`.
- Recommendation: yes. People say these numbers aloud at the table.

**Q3. A plate on an empty owned list (item 6).**
- Now: the page shows only «Добавить свой предмет». Rule: `FEATURES.md`, "Own items in lists".
- Proposed: the plate «Список пуст» with «Открыть таблицы» (gold), «Поиск» and «Бросок», then
  the own-item row under it. All devices. Mocks: `f06-empty-list`, `f06-empty-list-desktop`.
- Recommendation: yes, but without the mock's sentence, because the buttons say it (The
  Clarity Rule).

**Q4. The whole item name in the editor on a phone (item 7).**
- Now: the heading is one line and is cut. Rule: `FEATURES.md`, "The editor".
- Proposed: the back link takes its own line and the heading wraps to three lines at most.
  Phone only. The print page shares the component. Mocks: `f07-editor-title`,
  `f07-editor-title-320`.
- Recommendation: yes. `DESIGN.md` already asks for the whole name.

**Q5. The players' note on a folded row (item 8).**
- Now: a phone shows only a small icon until the row opens. Rule: `DESIGN.md`, "Compact row".
- Proposed: one line «Для игроков: ...», cut with an ellipsis, under the row on `/s/`. The
  owner's list keeps the icon. Phone only. Mock: `f08-player-note`.
- Recommendation: yes. Trade-off: a row with a note grows by about 40 px.

**Q6. Clearer words (item 10 and P3 copy).** All devices. Mocks: `f10-search-name`,
`f10-request-text`, `f10-accept-verb`.

| Now | Proposed |
|---|---|
| «Поиск» / "Search" in a table's box | «Найти в таблице» / "Find in this table" |
| the same on a list | «Найти в списке» / "Find in this list" |
| no way on from an empty table search | button «Искать «%q» везде» / "Search everywhere for "%q"" |
| "Apply", "applied" (EN) | "Accept", "accepted" (RU has «Принять») |
| the four-line text after a request | «Отправлено: %s. Владелец подтвердит, и предметы уйдут из списка.» / "Sent: %s. The owner confirms, then the items leave the list." |
| «Сохранить себе» on a shared list | «Сохранить в мои списки» (EN has it already) |
| toast «Список «%s» создан» after that press | «Копия списка «%s» сохранена в «Мои списки»» / "A copy of "%s" is saved in My lists" |
| example «лечения зелья» | «зелье лечения» / "healing potion" |
| «Как в книге» / "As in the book" (prices) | «Горстями и мешками» / "Handfuls and bags" |
| «EN - пусто» / "EN - empty" | «EN (не заполнен)» / "EN (empty)" |
| «...в локальное хранилище» | «Не сохранено: браузер запретил сайту хранить настройки или память переполнена.» / "Not saved: the browser blocks site storage, or it is full." |
| «Когда беру из чужого списка» | «Сообщать владельцу, что я беру» / "Tell list owners what I take", with «Спрашивать», «Всегда», «Никогда» |
| the second line of a failed list load repeats the first | «Проверьте соединение и повторите.» / "Check your connection and retry." |

- Recommendation: yes to all rows.

**Q7. Touch size by input, 44 px (item 11).**
- Now: controls are 40 px up to 600 px and 24-32 px above it, also on a tablet. Rule:
  `DESIGN.md`, "The Phone-First Rule".
- Proposed: 44 px up to 600 px, and on each device whose main input is touch
  (`pointer: coarse`) at any width. A mouse keeps the dense layout. Mocks: `f11-touch-targets`,
  `f11-touch-targets-roll`.
- Recommendation: yes. A laptop with a touch screen keeps the dense layout, because its main
  input is a mouse.

**Q8. Text contrast, smallest size and `rem` (item 23).**
- Now: secondary text is 5.6:1, captions 4.55:1, badges 11.5 px, labels 12 px, all in px.
  Rule: `DESIGN.md`, "The Ten Steps Rule", "Neutral".
- Proposed: secondary text at 7:1, captions at 5.3:1 or more, no text under 13 px, the same
  steps in `rem`, so the browser's font size works. All devices. Mock: `f23-text`.
- Recommendation: yes.

**Q9. Visual direction A, "Vault Index, lit" (item 20).**
- Now: one dark violet value, one neutral face. Rules: `DESIGN.md`, "Colors", "The Local Font
  Rule", "The Ten Steps Rule", "The Seal Rule"; `docs/decisions/2026-10-29-the-ui-font-is-source-sans-3-self-hosted.md`.
- Proposed: a darker page, lighter plates and art wells; Source Serif 4 (self-hosted, with
  Cyrillic) for headings and record names, with a new 28 px step; flat rows with dividers;
  page navigation as a gold underline, not a gold fill; a stat block on a record. All devices.
  Mocks: `f20-roll-360`, `f20-roll-1440`, `f20-tables-360`, `f20-record-360`,
  `f20-record-1440`, `f20-shared-360`, `f20-shared-1440`.
- Recommendation: yes to A; do not build B (a light theme needs a second dark one and doubles
  the visual checks). Trade-off: a second font to load, and a look less new than B.

**Q10. "Lists" in the navigation, a bottom bar and a two-row header at 320 px (items 13, 19).**
- Now: three jobs; lists and own items are behind the account initial; the phone header has two
  rows (three at 320 px, 152 px). Rules:
  `docs/decisions/2026-10-29-the-header-has-three-jobs-and-a-mode-row.md`,
  `docs/decisions/2026-09-26-homebrew-is-reached-from-the-account-menu.md`; `DESIGN.md`, "The
  Hidden Header Rule", "Navigation".
- Proposed: a fourth job «Списки» / "Lists" with a count of new requests. Phone: the four jobs
  are one bottom bar and the header is one row (brand, language, account). `/lists` and
  «Мои предметы» share two tabs. Signed out, `/lists` says what a list is for. At 320 px the
  brand's second line goes. Mocks: `f19-lists-out-360`, `f19-lists-out-1440`,
  `f19-lists-in-360`, `f19-lists-in-1440`, `f13-header-320`.
- Recommendation: yes. The bar replaces the job row, so there is one navigation. Trade-off: the
  bar takes about 60 px at the bottom, and it hides while a selection bar or an action bar shows.

**Q11. The action bar on the record page (item 12).**
- Now: the dialog has a bar at the bottom; the page does not, so «В список» is below the first
  screen up to 760 px. Rule: `DESIGN.md`, "The Dossier Rule".
- Proposed: the same bar on `/i/` and `/h/` up to 760 px, in one row («В список», «Поделиться»,
  «Ещё» with «Печать» first), and a picture of at most 40% of the height. From 560 px the
  picture stands beside the text. Mocks: `f12-record-dock`, `f12-record-dock-600`.
- Recommendation: yes, with one row in place of the mock's two rows.

**Q12. One rule for short windows (item 16).**
- Now: a phone on its side shows the header and a part of the picture. Rule: `DESIGN.md`, "The
  Two Breakpoints Rule".
- Proposed: one shared rule for a height of 480 px or less: the header leaves on a scroll down
  at each width, the record picture stands beside the name, the selection bar and the action
  bar are one row. Phones on their side. Mocks: `f16-short-record`, `f16-short-roll`.
- Recommendation: yes. The record's name and «В список» are then on the first screen.

**Q13. «Сохранить» always in view in the editor (item 17).**
- Now: from 761 px the button is after the form, up to 1100 px down. Rule: `FEATURES.md`,
  "Saving"; `DESIGN.md`, "Forms".
- Proposed: the bottom bar at each width. From 761 to 799 px it also keeps «Предпросмотр».
  Tablet and desktop. Mocks: `f17-editor-save`, `f17-editor-save-768`.
- Recommendation: yes.

**Q14. A visible roll action (item 15).**
- Now: the five dice are plain rows, the gold is on the mode pill, and the page opens with
  «Бросок 1», which reads as a real roll. «Открывать при запуске» stands in the head. Rules:
  `DESIGN.md`, "The Seal Rule", "The Roll Page Rule", "The Head Order Rule".
- Proposed: large dice with a gold border and the caption «Бросить» / "Roll"; before a press the
  line says «Строка 1» / "Row 1"; the pin moves into «Ещё» at each width; on a result
  «Поделиться» also moves into «Ещё» on a phone. All devices. Mocks: `f15-roll-action`,
  `f15-roll-action-360`; the option with an empty start is `f15-roll-action-360-empty-start-after.jpg`.
- Recommendation: yes, with «Строка 1» and not the empty start: the four cards show at once
  what the page gives.

**Q15. "Tell the owner" as the main action of a shared list (item 14), and the add menu.**
- Now: five steps on a phone; the gold button copies the list. «В список» does not show that a
  list holds the item. Rules: `DESIGN.md`, "Selection bar"; `FEATURES.md`, "Purchase requests:
  the send".
- Proposed: one line that says what to do, a gold «Взять предметы» / "Take items" that starts
  the selection, a press on a row ticks it, and a gold «Сообщить, что беру» / "Tell the owner I
  take these" in the bar. «Сохранить» and «В список» become plain. The add menu stays a
  checkbox list under its heading «Списки»; the button «В список» gets a check mark while a
  list holds the item. All devices, mostly phone. Mocks: `f14-tell-owner`,
  `f14-tell-owner-selected`.
- Recommendation: yes. Keep the toggle in the menu. Do not rename the button to «Списки»: that
  name goes to the navigation (Q10). Trade-off: one more copy still needs the list page.

**Q16. The owner's list: name first, quiet fields (item 22).**
- Now: from 1000 px the name is in a right column, and each row has four boxes. Rules:
  `DESIGN.md`, "The Same Label Rule", "The Two Breakpoints Rule" (the 330 px column).
- Proposed: a full-width head with the name, the actions and the notes; one caption row; the
  quantity and the price have no box until hover or focus; the note and «Ещё» are icons with
  names and tooltips. On a phone the name has its own line and «Поделиться» is visible.
  Mocks: `f22-list-1440`, `f22-list-360`.
- Recommendation: yes from 1000 px with a mouse. On touch the fields keep their box, because
  hover does not exist there.

**Q17. Faster long tables (item 18).**
- Now: a view switch, a filter or a search redraws all rows at once: 0.9-4.2 s on a slow phone
  (lab). Rule: `docs/decisions/2026-11-04-a-long-table-draws-its-rows-over-several-tasks.md`.
- Proposed: these redraws use the same steps of 60 rows. All devices. No mock.
- Recommendation: yes. Trade-off: for about a second the browser's own page search misses the
  last rows, as it does today when a table opens.

**Q18. List and record side by side on a wide screen (item 21).**
- Now: a row opens a dialog at each width. Rule: `DESIGN.md`, "The Row Text Rule", "The Stat
  Columns Rule"; the proposed rule "The Detail Pane" starts at 1600 px.
- Proposed: from 1440 px `/tables/*` and `/search` show the picked record in a pane at the right
  with previous and next. The stat columns go; the stats are one line. The address does not
  change. Desktop only. Mock: `f21-tables-1440`.
- Recommendation: yes, last. It is the largest change and the least urgent.

**Q19. The new usability rules (report, "Should the usability standards increase?").**
- Now: WCAG 2.2 AA, with no rule for Back, continuity, main action, touch or speed.
- Proposed: the nine rows of the report become rules in `DESIGN.md` and `PRODUCT.md`, each with
  its check. Each batch adds the rows that it makes true; B3 adds the rest. The speed check only
  warns at first.
- Recommendation: yes.

**Q20. Three releases, not one.**
- Now: one commit on `main` when all batches are done.
- Approved: three releases with the same content as before. After the regrouping each batch is one
  release. Precedent: `docs/decisions/2026-10-29-task-57-lands-on-main-in-three-waves.md`.

## Batch design

| Split | Criterion |
|---|---|
| B1, B2 | A public contract change: B2 changes `docs/fixtures/urls/routes.json` and needs a plan review, and B1 must not wait for it. It is also the first release boundary of Q20 |
| B2, B3 | Another route and filter set (`/i/`, `/h/`, the header and the editor against `/roll/*`, `/lists`, `/s/`, `/tables`, `/search`), and one implementer pass plus one review cannot hold both. It is also the second release boundary |

Two batches were rejected: B2 with B3 redraws every page and adds the detail pane in one diff,
which one review cannot hold. The old splits inside each group are merges now: they share the
goldens, the `FIRST_SCREEN` table and the sweep.

Each batch is built in parts, in the order of its section. A part ends with its focused checks
only. The full gates, the commit, the push and the review run once for each batch.

Gate cost of one batch on paper: `check:fast` 10-14 min, one CI run about 15 min, a golden re-seed up
to 15 min, one review. B1 showed that this host is far slower: `check:fast` took 25 min and more, and
the local browser runs took hours. So from B2 the browser gates run in CI: two `check:fast` runs, one
test build, the named cases and two or three CI runs for a batch, 1.5-2 h, and 0.75 h more for a
remediation cycle. The plan review of B2 runs no gate. No batch touches `supabase/`, so no
`check:db`.

Gates of every batch: `rtk npm run check:fast`, then a push and a green CI run, which also runs
`check:built`'s parts. B2 and B3 also measure the configured budget once on this host. Each batch
changes the UI, so each gets a review.

Release: after the review's approve and a green CI run, the orchestrator squash-merges the branch
onto `main`. `claude/ux-review` then merges `origin/main` and carries on.

---

## B1 - Defects, Back, continuity and copy (done)

### Objective

Close the top dialog or sheet with Back, keep the search text and the roll until a reload,
announce results, repair forced colors and the picture gap, and make the numbers, the empty list,
the editor heading, the players' note and the words clear.

### In scope

Items 1-10 (Q1-Q6) and these P3 items: footer jump (a11y F8), a second skip link (a11y F10),
browser print of a shared list (responsive R18), a new list from the index opens (flows 8), the
toast of a saved copy names «Мои списки» (ia P2.4). Part A is steps 1-5, part B is steps 6-11,
part C is steps 12-13.

### Out of scope

Any new token. Menus and popovers: Back closes dialogs and sheets only. The address of an open
record: no URL changes. The facet picks of the owner's list page: they stay page memory. The
button «Сохранить себе» of an item (`saveItem`): only the shared list's button changes.

### Files

| File | Change |
|---|---|
| `app/src/ports/types.ts`, `ports/router.ts`, `ports/ports.test.ts` | `RouterPort.layer` |
| `components/RecordModal.svelte`, `Sheet.svelte`, `CropDialog.svelte` | register the layer |
| `components/ResultSaid.svelte` (new), `resultSaid.test.ts` (new), `a11y.test.ts` (its component list) | the announced count |
| `components/TablesPage.svelte`, `SearchPage.svelte`, `ListFind.svelte`, `FilterPanel.svelte`, `ListPage.svelte`, `SharedListPage.svelte`, `ListsPage.svelte`, `HomebrewPage.svelte`, `HomebrewCards.svelte`, `HomebrewSources.svelte` and their tests | pass the count |
| `components/TabBar.svelte`, `TableNav.svelte`, `SheetLinks.svelte`, `Chip.svelte`, `ModeRow.svelte`, `Shell.svelte`, `RecordCard.svelte`, `Button.svelte`, `ListPage.svelte` | forced colors |
| `components/LoadState.svelte`, `Shell.svelte` | footer, second skip link |
| `components/SharedListPage.svelte`, `ListFind.svelte`, `HitNote.svelte` | print |
| `state/app.svelte.ts`, `state/app.test.ts` | `asked`, `rolls`, `#forgetAsked()`, the copy's toast |
| `components/StdPanel.svelte`, `AltPanel.svelte`, `CatalogPanel.svelte`, `RollPanel.svelte`, `PickerRollPanel.svelte`, `App.svelte` and the tests | read and write `rolls` |
| `components/Crumb.svelte`, `CompactRow.svelte`, `SearchBox` callers of step 6 | heading, note line, query |
| `lib/dict.ts`, `lib/i18n.test.ts` | `hbErrBu` (EN), `skipToResults`, the table of Q6 |
| `tests/app/states.js`, `inventory.js`, `tests/e2e/flows.mjs` | cases 92 and 128 changed, cases 144-149, each old string |
| `tests/app/snapshots/*` | re-seed by `golden.js --update` only |
| `docs/specs/FEATURES.md`, `STATE.md`, `COVERAGE.md`, `DESIGN.md`, `PRODUCT.md` | step 12 |
| `docs/decisions/` | three new files, one pointer, the index (step 12) |

### Steps

1. **Row gap (item 1).** In `TablesPage.svelte`, inside `@media (min-width: 1440px)`: set
   `[art] 80px`, and give `.statcols :global(.rows)` the line `column-gap: 0`. Change nothing
   else in the block. Mock: `f01-row-gap`; the build has 12 px, the mock about 6 px.

2. **Back closes the top layer (item 2).** Add to `RouterPort`:
   `layer(close: () => void): () => void` - "Registers an open dialog: Back calls `close`. The
   answer removes it." The router keeps **one** history entry for all open layers.

   State in `pathRouter`: `layers` (an array of `close`), `held` (the top entry is ours),
   `ours` (our own `back()` is on its way), `under` (the bar when the entry was pushed), and
   `bar` (`{ hash, lang, v }`, the last address written, first read from the bar).

   - `settle()`: do nothing while `ours`. With a layer and not `held`: store
     `under = pathname + search + hash`, `pushState` the same address, `held = true`. With no
     layer and `held`: `ours = true`, `history.back()`. With no `history.back`: `held = false`.
   - `layer(close)`: push it to `layers`, call `settle()` at once. The answer removes it if it is
     still there and runs `settle()` in a `setTimeout(0)`, so a dialog that opens another one in
     the same task keeps the entry.
   - `popstate`: (a) while `ours`: clear `ours` and `held`, write `bar` with `replaceState`, run
     `settle()`, tell nobody. (b) While `held` and `pathname + search + hash === under`: clear
     `held`, write `bar` with `replaceState`, remove the last layer and call its `close`, run
     `settle()` in a `setTimeout(0)`, tell nobody. (c) Else: clear `held`, then today's
     `onEvent`. `hashchange` keeps today's `onEvent`.
   - `navigate`: use `replaceState` in place of `pushState` while `held && !ours`, then clear
     `held`. The dialog's entry becomes the new page, so Back returns to the table.
   - Writing `bar` in (a) and (b) keeps a filter that the open sheet wrote: the entry under it
     still names the old filter.
   - `memoryRouter`: keep the layers in their own array, not in `stack`; `back()` closes the last
     layer first and pops no entry.

   Register in the effect that calls `showModal()`, in all three components:
   `const release = app.env.router.layer(() => dialog?.close());` and call `release()` in the
   cleanup. Back then takes the path of Escape, so focus and `onclose` work as today.

3. **Results are announced (item 5).** `ResultSaid.svelte` takes `text: string`, waits 800 ms
   after the last change and passes the text to `StatusRegion` with a new `key`. It says nothing
   for the value it mounts with, and an empty text empties the region at once. Text on each
   page, with strings that exist: `t.shownOf` with the counts, or `t.nothing`, while a query or a
   filter narrows; else `''`. For an alternate table count `drawnIds`. `ListFind` takes the text
   as a prop. `FilterPanel` draws one more `ResultSaid` inside its sheet, because the page is
   inert behind a modal dialog.

4. **Forced colors (item 9).** In `@media (forced-colors: active)`:
   - `TabBar`, `TableNav` `.tab`, `SheetLinks` `.tab`: resting `border-bottom-color: Canvas`,
     current `Highlight`.
   - `Chip` `.chip.on`, `ModeRow` `.mode.on`, `RecordCard` `.step.on`:
     `forced-color-adjust: none; background: Highlight; color: HighlightText; border-color: Highlight`.
   - `Shell` `.acct.on`: `border-color: Highlight`.
   - The three CSS triangles (`Button`, `ListPage`, `RecordCard` `.caret`):
     `forced-color-adjust: none`, and `ButtonText` on the one visible side.
   The normal look does not change. The mock `f09-forced-colors` draws a chevron; keep the
   triangle, because a new shape is not necessary.

5. **Small fixes.**
   - `hbErrBu` in English: "Choose a burden." Mock: `f10-burden-error`.
   - `LoadState`: put `data-loading` on the loading line. `Shell`:
     `main:has(:global([data-loading])) { min-height: 100vh }`.
   - `Shell`: on `/tables/*` and `/search` a second `a.skip` after the first one,
     «К результатам» / "Skip to results", key `skipToResults`. The press prevents the default and
     focuses the first `button, a, input` in `[data-primary]`, else `#main`.
   - Print of `/s/`: under `@media print` hide the page's actions, the search row, «Выбрать» and
     the sign-in prompt; draw `HitNote` text and label in black.

6. **The search text stays (item 3, Q1).** `AppState` gets `readonly asked = new SvelteMap<string,
   string>()`: the search text of each page for this tab. Each page reads
   `app.asked.get(key) ?? ''` as a `$derived` in place of its local `$state('')` and writes with
   `set`; an empty text deletes the key.

   | Page | Key |
   |---|---|
   | `SearchPage` | `search` |
   | `TablesPage` | `tables/<table id>` |
   | `ListPage`, `SharedListPage` | `list/<id>`, `share/<token>` |
   | `ListsPage` | `lists` |
   | `HomebrewPage`, `HomebrewSources`, `HomebrewCards` | `homebrew/items`, `homebrew/sources`, `homebrew/set`, `homebrew/ref` |

   - Each place that empties the text on purpose today still does: «Сбросить всё», «Очистить
     поиск», a new list, a new own item, «Показать в списке». The resets on a token change
     (`SharedListPage`) and on a tab change (`HomebrewPage`) go, because the key does that job.
   - The latched `finding` of `ListPage`, `SharedListPage` and `HomebrewPage` is on when the kept
     text is not empty, also under eight rows.
   - A row that the address names must show: an arrival at `/tables/<id>` with an anchor deletes the
     table's key, and so does a `go()` to a table address with a filter. A `replace()` never does.
   - `ListsPage`: a text that arrives with the page draws its result folded, as an edit does.
   - `#forgetAsked()` deletes the `list/`, `lists`, `homebrew/` and `tables/homebrew` keys. Call it
     in `#setUser` when a session ends and when another user signs in, beside
     `#listsSignedOut` and `#prefsFor`.

7. **The roll stays (item 3, Q1).** `AppState` gets `rolls = $state<Rolls>(...)`, memory only:
   `std: number`, `alt: { rarity, hope, fear }`, `one: Record<section, { n, part }>` and
   `catalog` (`mode`, `n`, `counts`, `tiers`, `books`, `frames`, `own`, `results`; `null` before the
   first visit). The panels read and write it in place of their local state.
   - `RollPanel`: remove the effect that resets `n` for a new `pickerValue`; it would also run at
     the mount. `PickerRollPanel` sets `n` to 1 in the `onchange` of its picker. Drop the prop
     `pickerValue`. No number goes from one section to another: the key is the section.
   - `CatalogPanel`: the random record of the arrival draws only while `catalog` is `null`.
     `app.drawReturn` still wins. `srcOpen`, `booksOpen`, `rerolledName` and `asking` stay local.
   - `#forgetAsked()` also sets `catalog.own` to false and drops each homebrew id
     (`isHomebrewKey`) from `catalog.results`.

8. **The numbers of a shared list (item 4, Q2).** In `SharedListPage`, give each entry
   `n: posOf.get(it.id)` (`TableEntry.n` exists) and drop `numLabeled`. The desktop row then shows
   1 to N with no «№», also while filtered. The open card keeps the book's number. Mock:
   `f04-list-numbers`.

9. **The empty list (item 6, Q3).** In `ListPage`, the third branch inside `DrawShare`: with no
   entry draw `<Empty title={t.listEmpty} glyph="kindItem">` with `data-primary`, the primary link
   `t.openTables`, then plain links to `/search` (`t.search`) and to `app.rollHash` (`t.jobRoll`). The own-item row stays under it. No sentence: the buttons say it. Mocks:
   `f06-empty-list`, `f06-empty-list-desktop`.

10. **The heading and the note (items 7 and 8, Q4 and Q5).**
    - `Crumb`: up to 760 px a column; `.ttl` takes the 3-line clamp of the wide form at each width,
      so the media block goes. Update case 92. The print page changes too. Mocks:
      `f07-editor-title`, `f07-editor-title-320`.
    - `CompactRow`: a prop `noteLine?: string`, drawn while the row is folded, on its own grid line
      under `.cfx`, as one cut line: the eye icon, `t.notePub` with a colon and the
      text without its formatting marks (`markupText`, as `label.ts` uses it).
      The line is `aria-hidden`; the hidden word «Заметка» of the mark stays, so the button's name
      does not grow. With a line the visible mark icon goes; a GM note alone keeps it.
    - Only `SharedListPage` passes it, with `m.note`. Mock: `f08-player-note`.

11. **Words (item 10, Q6).** Change the texts of the Q6 table in `dict.ts`:

    | Row of Q6 | Key |
    |---|---|
    | the box of a table, of a list | new `findInTable` (`TablesPage`), new `findInList` (the default of `ListFind`), as placeholder; the long `searchPh` stays the name. `searchShort` stays on `/search` and on `HomebrewPage` |
    | search everywhere | new `searchAll`; a button in both empty states of `TablesPage` while the text is not empty: it sets `asked` `search` and goes to `/search`. Beside «Сбросить фильтры» it is plain, alone it is primary |
    | accept | EN `requestApply` "Accept", `requestApplyAvailable` "Accept what is there", and "accepted" in `requestAppliedToast`, `requestPartialToast`, `requestAppliedSentLine`, `requestPartialSentLine`, `addSheetLeadTaken`, `requestAppliedLine`, `requestTakenLine`, `requestApplied`, `requestTaken`, and "accepts" where a text says "applies" |
    | after a request | `requestSentLine` |
    | save a shared list | RU `saveShared`; new `listCopied` for the toast in `saveShareCopy()`. `listCreated` stays for a new list |
    | example, prices, language, storage | `searchEx3`; `money_bag` with `moneyTo_bag` («Цены: горстями и мешками» / "Prices: in handfuls and bags"); `hbLangEmpty` («%s (не заполнен)» / "%s (empty)"); `saveFailed` |
    | telling the owner | `displayNotify`, `notifyAlways` («Всегда» / "Always"), `notifyNever` («Никогда» / "Never") |
    | a failed list load | new `checkRetry` in the four `LoadState` of `ListPage` that stand under or before `sharedFailed`; `cloudLoadFailed` stays in the other places |

    - Search `app/src`, `tests/` and `docs/specs/` for each old string before the change. The status
      value `applied` of the code, the API, `preview/` and `CONTRACTS.md` does not change.
    - `ListsPage` `create()`: after a write that was kept, close the field and
      `app.go(storedListHash(l.id))`. The toast stays. A refused write stays on the index with its
      message, as today.
    - Mocks: `f10-search-name`, `f10-request-text`, `f10-accept-verb`.

12. **Specs and decisions.**
    - `FEATURES.md`, "Chrome": Back closes the top dialog or sheet and does not leave the page; the
      second skip link. "Rolling": each mode keeps its input and result until a reload, and no
      number goes to another mode. "Tables and search", "Lists", "Homebrew": the announced count,
      the kept search text and what clears it, the new words, 1 to N on `/s/`, the note line, the
      empty list (in place of "with no instruction sentence"), what a browser print of `/s/` leaves
      out, a new list opens. "The editor": the heading of up to three lines.
    - `STATE.md`: "The rule" says that a search and a roll stay in tab memory until a reload and are
      never stored; row "UI": `asked`, `rolls` and the layer entry of the router (after a reload one
      Back press does nothing).
    - `DESIGN.md`: "Navigation": forced colors keep the current place visible. "Compact row": the
      note line on `/s/`.
    - `PRODUCT.md`, "Accessibility & Inclusion": the first four rows of Q19, one line each with its
      check: Back closes the top layer; a return keeps the search text and the roll; result counts
      are announced; forced colors keep the current state visible.
    - `COVERAGE.md`: the cases below.
    - `docs/decisions/`, three files from the template, then `node tools/decisions.js`:
      1. "A search and a roll stay in tab memory until a reload" (Q1). Supersedes "A roll mode
         starts at its first row on each visit; no number crosses tabs" (2026-09-29); write the
         pointer into that file. Rejected: a number that moves between modes; `localStorage`.
      2. "Back closes the top dialog through one history entry". Rejected: the open record in the
         address (a contract change); one entry for each layer; menus.
      3. "ux-review lands on main in three releases" (Q20). Rejected: one squash at closeout; eight
         batches. Amends the decision of 2026-10-21 as the task 57 file does.

13. Re-seed the goldens that change, and read the diff: only the status node, the second skip link
    and the texts, numbers and plates of steps 5 and 8-11 move. A new state gets an `inventory.js`
    entry: the empty list, a shared list with a note line, a table with no match.

### Standing checks

**Scale**

| State | What the screen shows | Proof |
|---|---|---|
| empty: a search with no match | the plate, and «Ничего не найдено» is said; on a table «Искать «%q» везде» | component test, case 145, golden |
| empty: an owned list with no entry | the plate with one gold button, then the own-item row | golden, case 83 |
| one row, many rows | the count is said once after typing stops | component test, case 145 |
| at the limit: 300 shown matches | «Показано 300 из N» is said | component test |
| `/s/` at the entry limit (100) and at 300 | numbers 1 to N; a three-digit number fits its column at 1180 px and its plate at 360 px | component test, case 149 |
| one past a limit | not applicable - B1 adds no collection and no cap | - |
| the longest name (120) in the editor | up to three lines, then an ellipsis; the full name in `title` | case 92 at 320 and 360 px |
| the longest note on a folded row | one line, cut; the whole note after a press | golden, sweep |
| a long search text in «Искать «%q» везде» | the button wraps or cuts, with no sideways scroll at 360 px | sweep |
| 360 px and 1180 px | the changes of steps 8-11 only | sweep |
| 1440 and 1920 px weapon and armor rows | a 12 px gap, equal right edges | case 128 |

Row order: unchanged. Primary action: the empty list's is «Открыть таблицы». A folded row with a
note grows by one line (at most 40 px). Folds, popups and sticky regions: unchanged.

**Error scenarios**

| Scenario | Behavior |
|---|---|
| Loading | the footer stays below the window until the read answers |
| Failed read, failed write, offline | unchanged; Back on an open dialog still closes it |
| Conflict, or the record is deleted while its dialog is open | the dialog closes as today and its entry goes |
| WebKit refuses a history call (100 in 30 s) | `write` catches it; Back then leaves the page, as today |
| Reload with a dialog open | the dialog is gone; one Back press does nothing. Accepted |
| Forward after Back closed a dialog | nothing opens. Accepted |
| Back in the editor with the crop dialog or the preview open | closes that layer; the leave question does not ask; the draft stays |
| Kept text, and the list, the source or the link behind it is gone | the page draws its "gone" state as today; the key is never read again |
| Kept text on a list that changed in another tab | the text filters the fresh rows |
| Kept draw, and an own item in it was deleted | the card is left out (`results` already skips an unknown id) |
| The session ends, or another user signs in | `#forgetAsked()`; no text or item of the first user shows |
| A new list opens, and the server refuses it later | the error toast of today, and the page draws its "gone" state |
| Stale tab, revert | nothing is stored, so nothing is lost |

**Consistency**: rule 20 (focus) holds, because Back uses the dialog's own close. The Escape rule
and the Back rule name the same layers, except menus: Escape closes them, Back does not. The empty
list follows the empty index and the not-found page (plate, one gold button). One name for one
thing: the button and the toast of a copy both say «Мои списки». Departure: the owner's phone row
keeps the note icon and `/s/` gets the line, because the player does not know that a note exists.

**RU/EN parity**: every row of Q6 and each new key (`skipToResults`, `findInTable`, `findInList`,
`searchAll`, `listCopied`, `checkRetry`) has both languages; `requestApply` and its family and
`hbErrBu` change in EN only, because RU is right.

### Acceptance

1. 1440 and 1920 px, RU and EN, both equipment tables: every row has 8 px or more between the
   picture and the name, and the picture starts as far from the row edge as on
   `/tables/core_item` (within 1 px). Cut descriptions do not increase (case 128).
2. Case 144, 360x740 and 1180x720: from `/roll/std` to `/tables`, open a row, Back: the dialog is
   closed, the address is `/tables`, the scroll offset and the focused row are kept. The next Back
   opens `/roll/std`.
3. Case 144: open a row, press Escape, Back opens `/roll/std` (no dead press).
4. Case 144: open the filter sheet, pick a tier, Back: the sheet is closed and the address and the
   rows keep the tier.
5. Case 144: dialog, «Открыть страницу», Back: the table, with the focus on the row.
6. Case 144: the accepted request's toast closes the dialog and opens the add sheet; Back closes
   the sheet and stays on the page.
7. `ports.test.ts`: each branch of `popstate`, the `navigate` replace, a `back` that is missing, a
   close and an open in one task.
8. Case 145: on `/search`, `/tables/eq_weapon` and a list, the region holds the count after a
   query and «Ничего не найдено» after a query with no match; six keys in one second change it
   once; the count is said inside the open filter sheet.
9. Case 146, `forced-colors: active`: the current tab and pill differ from the others in a
   computed border or background color, and three sides of each triangle stay transparent.
10. Case 147, print media on `/s/player-token-1`: no search field, no «Выбрать», «Фильтры» or
    save button is drawn, each row stays, and the note text is black. While a page shows
    «Загружаем...», `main` is at least as tall as the window at 360 and 1180 px.
11. Tab, Tab, Enter from the top of `/tables/eq_weapon` puts the focus in the first row.
12. Every touched component test ends with `expectNoA11yViolations`.
13. Case 148: a roll of 40 on `/roll/std`, a card's page, Back: the page shows 40. Then
    `/roll/wondrous_environments` opens at 1. A «Вся база» draw returns with the same cards. A
    picker change still sets its number to 1. A reload starts each mode as today.
14. Case 148: a text on `/search`, a result's page, Back: the text and the results are there.
    `/tables/core_item` and `/tables/eq_weapon` keep separate texts. A table address with an anchor
    draws its row after a text that hides it. A reload shows an empty box.
15. `app.test.ts`: a session end and a second user empty the keys and the own ids of step 6 and
    step 7; the `search` and `share/` keys and the catalog ids stay.
16. Case 149: on `/s/` at 1180 px the rows read 1 to N, no number twice, also with a filter; the open
    card keeps the book's number.
17. An empty owned list shows «Список пуст», one gold «Открыть таблицы», «Поиск», «Бросок» and the
    own-item row, and at 360x640 the gold button is in the first screen.
18. In the editor and on the print page, at 320 and 360 px, a 60-character name is whole; at 761 px
    and wider nothing changes (case 92).
19. On `/s/player-token-1` at 360 px a folded row with a note shows «Для игроков: ...» on one line;
    the open row shows the whole note once; the owner's list keeps the icon. Case 83 passes at
    360x640.
20. Each old string of Q6 has no hit in `app/src`, `tests/` and `docs/specs/`, except the words that
    step 11 keeps.
21. A table search with no match goes to `/search` with the same text by one press.
22. «Создать» on the index opens the new list; a copy of a shared list toasts that it is in «Мои
    списки».
23. The three decision files, the pointer in the 2026-09-29 file, the index and the four `PRODUCT.md`
    lines exist (`tests/derived.js` passes).

### Verification

- After part A: `npx vitest run app/src/ports app/src/components/resultSaid.test.ts` and the tests
  of the touched components.
- After part B: `npx vitest run app/src/state/app.test.ts app/src/lib/i18n.test.ts app/src/App.test.ts`
  and the tests of the touched components.
- `npm run build:test`, then `node tests/app/states.js --only=<label>` for cases 78, 83, 84, 88, 92,
  108, 116, 125, 126, 128, 141 and 144-149, then `node tests/app/golden.js --update --shard=n/4`
  for n 1 to 4, one call at a time.
- `rtk npm run check:fast`, a push, a green CI run. The `e2e` job covers the changed texts.

### Risks and do-nots

- The browser suites close dialogs and then navigate. The router's `back()` ends a moment later.
  If a suite fails, wait in the driver for the end of the traversal; do not remove the timer.
- Do not put a record id into the address (`CONTRACTS.md`).
- Do not announce a count while the reader types. A kept text that arrives with a page is not said.
- Do not write `asked` or `rolls` to storage, and do not log their content.
- Existing tests that pin the old behavior change on purpose: "starts the query empty after a tab
  press and back" (`homebrewPage.test.ts`) and each roll test that expects row 1 after a return.
- Main measurement risk: the note line on `/s/` against the first screen at 360x640 (case 83). If it
  fails, the first row's note still draws; take the space from margins, not from the text.
- Fallback for step 2: register `RecordModal` only, and record the sheets as deferred.

---

## B2 - Foundation, navigation, record and docks (implement-ready)

### Objective

Give the app its color, type and touch foundation, one navigation with «Списки» in it, and a main
action that is always in view on a record page, in the record dialog and in the editor.

### In scope

Items 11, 12, 13, 16, 17, 19, 23 and the token, face and record part of 20 (Q7-Q13); the P3 items
named in the steps. Part a is steps 1-5, part b is steps 6-9, part c is steps 10-14, the end is
steps 15-17. One batch and one release: each dock is measured with the 44 px controls, and the
docks hide the bar of part b.

### Out of scope

- The layout of the rows, the roll controls and the filled gold pills: B3.
- The selection bar in one row and «Все» above the rows (the rest of Q12, responsive R5): moved to
  B3 part b, because Q15 changes the actions of the same bar. B2 only keeps the bar whole with 44 px
  controls (case 85).
- Previous and next in the record dialog (flows 11): moved to B3 part c, because the detail pane
  needs the same walk over the filtered rows.
- Serif names in table rows, list rows and tiles: B3 part c. The mix in between is accepted.
- `og/` share cards, icons and `i/*.html` keep the old ground color.
- `data.js`, ids, routes, stored data, `PrintCard`, `supabase/`.

### Files

| File | Change |
|---|---|
| `package.json`, `package-lock.json`, `app/src/main.ts` | `@fontsource/source-serif-4` 5.3.2, exact |
| `app/src/styles/tokens.css`, `app/index.html`, `app/public/manifest.webmanifest` | tokens, `--thumb`, `--nav-h`, theme color |
| `app/src/ports/types.ts`, `ports/viewport.ts`, `ports/ports.test.ts`, `state/app.svelte.ts` | `short` |
| `app/src/lib/nav.ts`, `nav.test.ts`, `lib/hash.test.ts`, `lib/i18n.ts`, `i18n.test.ts`, `lib/dict.ts` | `jobOf(route)`, `statPairs`, words |
| `components/TabBar.svelte`, `Shell.svelte`, `AccountMenu.svelte`, `overlay.ts`, `Toast.svelte`, `barHeight.ts` | navigation, header |
| `components/ListsTabs.svelte` (new), `listsTabs.test.ts` (new), `a11y.test.ts` (its list), `ListsPage.svelte`, `HomebrewPage.svelte` | the shared tabs |
| `components/RecordCard.svelte`, `RecordModal.svelte`, `RecordPage.svelte`, `ItemPage.svelte`, `PickRow.svelte` | stat block, dock, columns |
| `components/HomebrewEditor.svelte`, `Seg.svelte` | save bar, equal columns |
| `PageHead`, `PageTitle`, `ErrorPage`, `SearchPage`, `ListPage`, `Crumb`, `SectionHead` (`.svelte`) | the serif face |
| the components of step 3 | touch size |
| the tests of each touched component | changed on purpose where they pin the old behavior; `recordHost.test.ts` expects `.card-body > .cardpick:last-child` (step 11) |
| `tools/build-pages.js`, `pages/src/privacy.html`, the generated `pages/` | steps 1 and 6 |
| `tools/artwork/review/review.mjs`, `tools/artwork/lib.mjs`, `lib.test.mjs` | step 10 |
| `app/public/sw.js`, `tests/sw.test.mjs` | step 16, only if the cap rule of `META.md` asks for a new cap |
| `tests/app/contracts.js` | step 10, "the stat line" |
| `docs/fixtures/urls/routes.json`, `tests/contracts.js`, `llms.txt`, `docs/specs/CONTRACTS.md`, `ROUTES.md` | the contract set |
| `tests/app/states.js`, `sweep.js`, `typo.js`, `inventory.js`, `snapshots/*`, `tests/e2e/flows.mjs` | step 15 |
| `docs/specs/FEATURES.md`, `STATE.md`, `COVERAGE.md`, `META.md`, `DESIGN.md`, `PRODUCT.md`, `docs/decisions/`, `.claude/README.md`, `.impeccable/design.json` | step 16 |
| `tools/bundle-budget.mjs` | step 14, only if a limit is passed |
| `README.md`, `README.ru.md`, `docs/img/screens/*` | step 17 |

### Steps, part a - color, type, touch

1. **Color (Q9).** In `tokens.css`: `--bg #0b0a10`, `--surface #1b1727`, `--surface2 #272139`,
   `--line #3a3353`, `--muted #b2abc8`, `--muted2 #9b93b3`, `--art-well #1d1a27`,
   `--field-line #7d75a0`, `--sticky-bg rgb(11 10 16 / 86%)`. `--bg2`, `--line2`, `--gold` and the
   kind hues stay. Update the contrast numbers in the comments from a calculation, not from memory.
   - Add `--fear-text`: the hue of `--fear`, lighter until it is 4.5:1 or more on `--surface2`; use
     it where `--fear` is a text color (`.altcol` and the badge `fear`). The die mark keeps `--fear`.
   - `theme-color` in `app/index.html` and both colors of the manifest: `#0b0a10`.
   - `tools/build-pages.js` takes its `theme-color` from the manifest, but its `body` and
     `details pre` grounds are literals. Set both to `#0b0a10` and run `node tools/build.js`.
     `i/*.html`, `og/` and the icons keep the old ground.
   - Look for a literal of the old colors in `app/src` and for `#0a0810` fades over pictures.

2. **Type (Q8, Q9).** The steps in `rem` (px / 16), same names: page 1.4375, section 1.25, title
   1.125, body 1, control 0.9375, small 0.875, data 0.8125, num 1.1875. `--t-label` and `--t-badge`
   become 0.8125rem (13 px). New `--t-display: 1.75rem` (28 px).
   - Text line boxes in px become unitless: `CompactRow` (five, and the `/ 16px` of its `font`),
     `HomebrewPage` `.countline`, `SearchPage`, `TablesPage`, `PrintPage`. Also fix each literal
     `font-size: <n>px` of a component that is not `PrintCard`.
   - Install the static package at the exact version (not the variable one: one weight is used, and
     its file is smaller). Import `@fontsource/source-serif-4/600.css` only in `main.ts`: its faces
     have a `unicode-range`, the per-subset files have none. A Russian page then fetches latin
     (21.5 kB) and cyrillic (14.8 kB), an English page latin. No `preload`: `font-display: swap`
     and a fixed `line-height` keep the page still.
   - Tokens `--display: 'Source Serif 4', Georgia, 'Times New Roman', serif` and
     `--display-weight: 600`. Use both on: the `h1` of `PageHead`, `PageTitle`, `ErrorPage`,
     `SearchPage`, `ListPage` and `Crumb`; `.card-name` of `RecordCard` (`full` and `face`); the
     heading of `SectionHead`. `PickerButton` keeps the UI face and `--h-page-weight`.
   - `.card.dossier .card-name`: `--t-page` up to 760 px, `--t-display` from 761 px.
   - `.card.dossier .card-desc`: `--t-control`, `--txt`, line height 1.6, at every width (visual F11).

3. **Touch size (Q7).** `--thumb: 44px` in
   `@media screen and (max-width: 600px), screen and (pointer: coarse)`. Else it is 0.
   - Blocks that hold only `max(0px, calc((var(--thumb) - 1lh) / 2))` paddings, the matching negative
     margins or `min-height: var(--thumb)`: **remove the media wrapper**. With `--thumb: 0px` they
     change nothing, and the CSS gets smaller. Files: `AccountPage`, `Crumb`, `HomebrewCards`,
     `HomebrewEditor`, `HomebrewSources`, `ImportFileRow`, `ImportPanel`, `MetaToggle`,
     `RecordCard` (`.card-name a`), `Toast`.
   - Blocks with `min-width: var(--thumb)` on a flex item, or with other declarations (`Chip`, `Seg`,
     `NumberField`, `PickQty`, `TableRows`, `Shell`, `SharedListPage`): keep the block and change its
     condition to the two-part one above, because `min-width: 0px` lets an item shrink.
   - Fixed control heights become `max(<n>px, var(--thumb))`: `PickerRow`, `PickerButton`, `SelMode`,
     `SelectionBar` `.selall`, `TableNav` `.tab`, `RollSelect`, `RollPage`, `ListFind`, `ListsPage`,
     `HomebrewPage`, `HomebrewCards`, `HomebrewSources`, `SearchPage`, `TablesPage`, `DialogClose`,
     `HelpButton`.
   - `Menu.svelte`: its items are 44 px only up to 600 px. Use `min-height: var(--thumb)` with no
     media wrapper.
   - The dense mouse layout does not change: at 1180 px with a mouse no box moves for this step.

4. **Safe area (responsive R10).** `--wrap: min(1440px, 100% - 32px - env(safe-area-inset-left) -
   env(safe-area-inset-right))`. `SelectionBar` then drops its own two side insets.

5. **Editor choices (visual F15).** `Seg`: up to 600 px a group of exactly three options
   (`:has(> button:nth-child(3):last-child)`) in a form is a grid of three equal columns at full
   width. The header's switch and the two-option groups do not change.

### Steps, part b - navigation and header

6. **Four jobs (Q10).** `nav.ts`: `Job` gets `'lists'`; `jobOf` takes the **route**, not the section:
   the roll sections, `tables` and `search` as today; `lists` for the section `lists`, `storedList`,
   `homebrew` and `homebrewItem`; else null. `/tables/homebrew` stays «Таблицы». In a build with no
   sign-in (`app.env.cloud === null`) `TabBar` draws three jobs.
   - The fourth job: the icon `listBullet`, the label `t.menuLists`, the address `#/lists`.
   - Badge: `ownerRequests.unreadCount(app.now)`; none at 0; the number up to 99, then «99+». It is
     `aria-hidden`; a hidden text after the label says it: `jobListsNew` «новых запросов: %n» / "new
     requests: %n", with the real number.
   - `menuLists` becomes «Списки» / "Lists": one name in the job, the tab, the `h1` and the tab title.
     Also `copySaved` («... сохранена в «Списки»» / "... is saved in Lists") and `hbImportZipLists`
     («... на странице «Списки».» / "... on the Lists page."). «Сохранить в мои списки» stays: it is
     a phrase, not the page's name.
   - `AccountMenu` keeps «Аккаунт», the rule and «Выйти». `acctPage` in `Shell` is true on `account`
     only.
   - `pages/src/privacy.html` sends the reader to «на странице «Мои списки»»: write «на странице
     «Списки»», then run `node tools/build.js`. The English page says "lists page" and stays.
   - `nav.test.ts` names `/lists/<id>`, which no fixture row covers. `hash.test.ts` calls `jobOf` on
     `parseHash(fx.resolves.hash)` for each row and expects `resolves.tab`.

7. **The bar.** `TabBar` takes `bar: boolean`. `Shell` draws it inside the header from 761 px and, up
   to 760 px, after `SelBar` and before the footer. Not inside `.topbar`: its `backdrop-filter`
   makes it the containing block of a fixed child. Only one `nav.tabs` is in the page at a time.
   When the band changes, a focused job keeps the focus by its `data-job` (as the mode pills do).
   - Look (mock `f19-lists-in-360`): fixed at the bottom, `z-index: 40`, `--sticky-bg` with the blur
     and a top `--line` border; four equal columns, the icon over a 13 px label, 56 px tall plus the
     bottom safe area; the current job has a 2 px gold line at its top and `--gold-soft` text. Forced
     colors: `Canvas` and `Highlight`, as the header's tabs. Under 301 px it wraps to two rows.
   - `watchBarHeight(el, '--nav-h')`. Add `--nav-h` to both `scroll-padding-bottom` rules of
     `tokens.css`, the footer's bottom padding, both `.toast.page` rules of `Toast.svelte` (the
     second rule of each file is for 480 px of height) and `barsHeight()` in `overlay.ts`.
     `barsHeight()` counts the bars only outside a dialog, as `headerBottom` does: in a dialog the
     job bar is behind the backdrop. A hidden bar has a height of 0, so each reader of the value
     follows with no more code.
   - It is `display: none` while one of these is in the page:
     `body:has(.selbarwrap:not(.idle), .itempage .cardpick, .pdock, .ebar)`. No rule for the
     on-screen keyboard: the page has no `interactive-widget`, so the keyboard covers a fixed bar.
   - In a window of 480 px height or less it leaves and returns with the header (`head.shown`).
     Taller, it stays on a scroll down. It does not leave while it holds the keyboard focus: give it
     the header's condition, `.away:not(:has(:focus-visible))` (WCAG 2.4.11).
   - Print: hidden.
   - Named consequence, from the approved Q10 and Q11: on a record page, the print page and the
     editor a phone has no job bar; the brand link and Back are the ways out. Departure from the mock
     `f20-record-360`, which draws both.

8. **The header.** Up to 760 px one row; remove the wrap rules of the job row. Measure and set the
   two first-paint values of `--sticky-h` in `tokens.css`. Up to 340 px `.brand-txt i` is not drawn
   (item 13), so RU and EN, signed out and in, keep one row at 320 px.
   - `short`: `ViewportPort.short()` for `(max-height: 480px)`, told through `onchange`; `AppState`
     gets `short` beside `large`; the fake's `set` takes it last. `Shell` runs its scroll listener
     when the band is narrow **or** `app.short`; the `.away` and `transition` rules move to
     `@media (max-width: 760px), (max-height: 480px)`. The effect that resets `head` on a band
     change also reads `app.short`.
   - Responsive R12: in a window of 480 px height or less, the header is out of view while a text
     field in `main` has the focus (CSS: `.topbar:has(~ main ...:focus)`).

9. **The shared tabs.** `ListsTabs.svelte` takes `app` and `current: 'lists' | 'homebrew'`: two links
   in the underlined tab look of `TableNav` (`--t-small`, 600, gold underline, forced colors), with
   `aria-current="page"`; the `nav` is named `t.menuLists`.
   - It is the first row of `main` on `/lists` and on `/homebrew` with its tabs, in each band and each
     state (signed out, loading, failed). `#main:has(> .liststabs)` takes the 8 px top padding of
     `PickerRow`. Not on `/lists/<id>`, not in the editor.
   - Departure from the mocks `f19-lists-in-*`: the tabs are over the page head, not under it, so a
     switch moves nothing and the four pills of «Мои предметы» stay under their parent level.
   - Signed out, `/lists` keeps one sign-in plate; its lead `signInToCreate` becomes «Соберите находки
     в список и отправьте игрокам одной ссылкой. Список хранится в аккаунте. Броски, таблицы и поиск
     работают без входа.» / "Collect finds in a list and send it to your players as one link. The list
     is kept in your account. Rolls, tables and search work without sign-in." Departure from
     `f19-lists-out-*`: no example list and no second button.

### Steps, part c - record, docks, short windows

10. **The stat block (Q9).** New `statPairs(it, lang, t)` in `lib/i18n.ts`, built from the same maps as
    `eqCells`: `{ label, value, main? }[]`, empty parts dropped. A weapon: `pcDmg` with the damage and
    its type (`main`), `eqRange`, `eqTrait`, `eqBurden`, `eqClass`. Armor: `eqTh`, `eqScore`. All
    labels exist in both languages.
    - `RecordCard` draws it for `full` in place of the chips of equipment: a `<dl>` between two
      `--line` rules, labels 13 px `--muted`, values 16 px 650 `--txt`, `main` 23 px in the UI face,
      two columns up to 560 px, else a wrapping row. Loot keeps its tier chip; `face` keeps its line.
      Departure from the mock: the damage is not in serif (serif is for names) and the class is its
      own pair, because it is never inferred from the damage type.
    - The tier is in the ladder. With no ladder it is one more pair (`t.tier`) only where no `sub`
      line names it (the dialog and the preview).
    - The dossier is centered from 761 px: `margin-inline: auto`.
    - `tests/app/contracts.js`, "the stat line", compares `.eqstats span` of `#/i/<id>` with
      `docs/fixtures/statlines/equipment.json`. The fixture does not change; the browser case reads
      the stat line from the record's table row, which keeps it; `i18n.test.ts` proves `statPairs`
      against the same fixture.
    - The review page follows the site's card (`docs/artwork.md`, "The card follows the site's
      card"), in the same commit: `renderCard` of `tools/artwork/review/review.mjs` draws the stat
      block; update `REVIEW_CARD_CLASSES` and `REVIEW_ART_SIZES` of `tools/artwork/lib.mjs` and
      `CARD_HEAD_SHA256` of `tools/artwork/lib.test.mjs`.

11. **One dock (Q11).** In `RecordCard`, a dossier draws `.cardpick` as the **last child of the
    article**, not of `.card-body`; the plate card of the editor's preview keeps today's place.
    - Up to 760 px the article is `display: flex; flex-wrap: wrap`, and `.cardpick` is a full-width
      item: `position: sticky; bottom: 0; z-index: 3`, side margins -16 px, padding
      `12px 16px calc(12px + env(safe-area-inset-bottom))`, `--surface`, a top `--line` border, one row
      with no wrap for the three controls; a sign-in prompt takes its own row in it. Not a grid: a
      sticky grid item cannot leave its row.
    - From 761 px it is a grid: the picture in column 1 over both rows, the body in column 2 row 1, the
      actions in column 2 row 2, not sticky, as today. `grid-template-rows: auto 1fr`;
      `column-gap: 32px`; the row gap keeps today's 14 px. With two `auto` rows the tall picture
      pushes the actions away from a short text.
    - `recordHost.test.ts` expects `.card-body > .cardpick:last-child`: change it on purpose.
    - Remove the dock CSS, the `--dock-clear` effect and the 480 px block of `RecordModal`; the sheet
      keeps its own head, width and `--dock-h`. `Toast` then needs one rule for a dialog up to 760 px
      in place of three.
    - `RecordPage` and `ItemPage`: while the band is narrow, `watchBarHeight` of the dock to
      `--pdock-h`. The dock's controls take the negative `scroll-margin-bottom` of the print dock.
    - `PickRow` in the narrow band: «В список», «Поделиться», «Ещё»; «Печать» and «Изменить» are the
      first items of «Ещё» there, before the copies, with the same icons, names and disabled states.
      From 761 px the row does not change.
    - Fit at 360 px RU: `--t-small`, side padding 9 px, gap 6 px. Up to 340 px the icons of the dock
      go and the labels stay (The Same Label Rule).

12. **Picture and columns.** Up to 559 px the picture is 4:3 at full width and at most `40dvh`, page
    and dialog (in place of `45dvh` and `width: auto`). From 560 to 760 px it stands beside the text:
    40% of the width, square, gap 16 px, and at most `50dvh` in a window of 480 px height or less. A
    media query is enough: up to 760 px the page and the sheet are as wide as the window.

13. **Editor (Q13).** The sticky look of `.ebar` applies at each width in a window over 480 px;
    `--ebar-h` is watched at each width. Under 481 px it stays in the flow, as recorded.
    - From 761 px the buttons keep `md` and «Удалить» stays in the bar (mock `f17-editor-save`).
    - From 761 to 799 px the bar also draws «Предпросмотр»: a press scrolls to the preview column
      under the form and puts the focus on it (`tabindex="-1"`). CSS hides the button from 800 px.

14. **Bundle budget (B1-r7).** There is no text to cut: a scan of `dict.ts` on 2026-12-25 found no
    unused key in 1024. The cuts are the media wrappers of step 3, the effect and CSS of step 11, the
    job row CSS of step 8 and the two menu links.
    - After part c run `npm run build`, `npm run budget` and the configured line of `.claude/README.md`,
      "The configured bundle budget". A passed limit rises to the measured size, by the standing rule.
    - Only if the **configured total is over 370 kB**: raise its ceiling to **390 kB** in this commit.
      Homes: a decision file "The configured bundle ceiling rises to 390 kB" (amends 2026-12-23 and
      2026-12-09), the comment of `tools/bundle-budget.mjs`, the table in `.claude/README.md`. Reason:
      20 kB is the smallest earlier step, B3 needs it too, and the total holds chunks that load in the
      background; the first load (208 of 250) is what a visit waits for, and its ceiling stays.
      Rejected: shorter texts; our own `@font-face` rules for fewer subsets (a small gain, and a
      second copy of the package's ranges); a third release with no new controls.
    - The owner decides past a ceiling. He is away and told the task to take the recommended option
      (`context.md`); the orchestrator logs this one in chat.
    - If the total is 370 kB or less, write nothing: the B3 refresh carries the item.

### Steps, the end

15. **Tests.** New cases and states:
    - 150, the job bar: 320x640, 360x640, 640x360, RU and EN: four jobs in the window, labels uncut;
      hidden on each of the four conditions of step 7 and back after; at the page's end no footer link
      is under it; a toast and an open menu end above it; at 640x360 it leaves on a scroll down, and
      stays while a job has the keyboard focus. Badge: 0, 1, 120 («99+»).
    - 151, touch by input, `isMobile` and `hasTouch`: 640x360, 768x1024, 1024x768 on `/roll/std`,
      `/tables/eq_weapon`, `/i/q1`, `/lists`, and one open menu: `targets` with floor 44. With a
      mouse at 1024x768 the small button is 32 px. If the emulation does not give `pointer: coarse`,
      stop and report.
    - 152, docks and short windows: the acceptance lines 9-13 and 20 (measure today's position of
      line 20 before step 11).
    - Changed: 50 (the menu), 83, 86, 87, 88, 91, 92, 102, 109, 118, 122, 123, 131, 142 and each case
      that names «Мои списки» or opens a page through the account menu (also in `tests/e2e/flows.mjs`).
    - `sweep.js`: the thumb floor 40 becomes 44. `typo.js`: the scale 28, 23, 20, 19, 18, 16, 15, 14,
      13; the second face on the headings; a pass with a root size of 24 px at 360 and 1180 px on
      `/roll/std`, `/tables/eq_weapon`, `/i/q1` and `/lists` as gm1: no sideways scroll, no cut control.
    - `inventory.js`: the record dock at 360 px, `/lists` signed out at 360 px, an armor record in the
      dialog; correct each `why` that names the menu or «Мои списки».

16. **Specs and decisions, in the same commit.**
    - Contract set: `routes.json` (`tab` becomes `lists` on each row whose `resolves.hash` is
      `#/lists` or starts with `#/homebrew`, nothing else; three `#/homebrew...` rows resolve to
      `#/roll/std` and keep `roll`), `tests/contracts.js` (each `tab` is one of the four jobs or
      null, and exactly those rows, keyed on `resolves.hash`, say `lists`), `CONTRACTS.md` (the line
      on the lit job), `ROUTES.md` ("Sections", and the account menu's «Мои списки»), `llms.txt`
      («Мои списки» in the archive paragraph).
    - `FEATURES.md`: "Chrome" (jobs, header, bar, account menu, ring, thumb size, short windows, the
      hidden header), "Records" (the stat block, the dock, what «Ещё» holds up to 760 px), "Lists" and
      "Homebrew" (the tabs, the name, the signed-out lead), "The editor" and "Saving". Also in
      "Records" the line "Every weapon's stat line - record card, ...": the card names the class as a
      pair, on a secondary weapon too. Also the menu line "An item is 44px tall at 600px and below":
      add touch input.
    - `DESIGN.md`: the frontmatter; "Colors"; "Typography" ("The Ten Steps Rule" becomes "The Type
      Steps Rule": 28, 23, 20, 18, 16, 15, 14, 13 and the 19 px numeral, in `rem`, nothing under
      13 px); "The Local Font Rule"; "The One Width Rule"; "The Two Breakpoints Rule" (with the height
      rule of 480 px); "The Dossier Rule"; "The Hidden Header Rule"; "The Same Label Rule"; "The
      Phone-First Rule"; "Navigation"; "Forms". Update the two lines of `.impeccable/design.json`.
    - `STATE.md` row "UI": `short`. `META.md`: the measured budget. `COVERAGE.md`: cases 150-152 and
      the changed ones. `docs/artwork.md`: the share card and the icons keep their own ground;
      "Icons" and the share card text both call `#0e0c15` the `--bg` color, which is now the old
      value.
    - Font files (`npm run budget` counts none): record the added font bytes in decision file (2);
      count the files of the configured build again (`600.css` emits a `.woff` beside each
      `.woff2`); apply the cap rule of `META.md` to `app/public/sw.js`, `tests/sw.test.mjs` and the
      text.
    - `PRODUCT.md`, "Accessibility & Inclusion": two rows with their checks: 44 px on touch (cases 109
      and 151, the sweep); no text under 13 px, and the browser's text size works (`app/typo`).
    - `docs/decisions/`, four files from the template, then `node tools/decisions.js`: (1) touch size
      by input, 13 px floor, `rem` (Q7, Q8); (2) direction A and Source Serif 4 for names (Q9; pointer
      in the 2026-10-29 font file; rejected: direction B, the variable package, new share cards);
      (3) four jobs and the bottom bar (Q10; pointers in the 2026-10-29 header file and the 2026-09-26
      homebrew file; rejected: both bars on a record, tabs under the head; cost: a shared record
      link on a phone lands on a page with no job list, and the brand link opens the roll page
      only); (4) one height rule of
      480 px (Q12). Cite no Q number, batch id or task path in them.

17. `npm run screens` once, on the final tree: the README pictures change. Correct the words of both
    READMEs that name the header or the menu.

### Standing checks

**Scale**

| State | What the screen shows | Proof |
|---|---|---|
| badge at 0, 1, 99, 100 or more requests | none, «1», «99», «99+»; the spoken text has the real number | component test, case 150 |
| `/lists` empty, one, 50 (the limit), 150 | the tabs, then today's page; the first card starts at most 256 px from the top at 360x640 | case 83, 102 |
| one past the list limit | unchanged (the refusal toast ends above the bar) | case 150 (toast) |
| a record with 1 to 4 rungs, and with an own-item ladder of 3x | unchanged; the rungs are 44 px on touch and wrap | case 88, sweep |
| the add menu with 150 lists from the dock | opens up, scrolls inside, its search and «Новый список» in view | case 88 |
| a weapon with every stat, armor, loot, a homebrew item with empty stats | 5 pairs, 2 pairs, the tier chip, only the filled pairs | `i18n.test.ts`, golden |
| the longest name (120) and the longest text | the name wraps whole in both sizes; the dock stays in view | case 88 at 320 and 360 px |
| the longest stat words, RU | each pair wraps inside its column at 320 px | sweep, case 88 |
| 360 px and 1180 px | new header, bar, tabs, dock, colors and face; at 1180 px no control height changes | sweep, `app/typo`, `app/hues` |
| a root size of 24 px | no sideways scroll and no cut control | `app/typo` |

Row order: unchanged. Primary action: the dock or the bar at the window's bottom. Heights at 360x640:
header about 62 px, job bar 56 px, record dock about 69 px, editor bar as today plus 4 px. Menus open
by the room that `barsHeight()` leaves; with the keyboard open they keep today's visual viewport
rule. Nothing sticky can grow past the window: the dock with an open sign-in prompt is the tallest
case, at most 45% of 640x360, else the prompt's row scrolls with the page.

**Error scenarios**

| Scenario | Behavior |
|---|---|
| Session unknown or loading | four jobs with no badge; no jump when the session arrives |
| Failed read of requests | no badge, as the tab title today |
| `/lists` or `/homebrew` fails to load, chunk or data | the tabs stay over the error, so the other page is one press away |
| Failed write, offline, conflict in the editor | unchanged; the bar shows them, «Сохранить» stays disabled on a conflict |
| The record is deleted while its page is open | the not-found page draws; the dock goes and the job bar returns |
| The serif file fails to load | Georgia draws the names; no line of text is lost |
| Stale tab, revert | nothing is stored; an old tab keeps its old menu, and each address opens in both builds |

**Consistency**: one name «Списки» in the job, the tabs, the `h1` and the tab title; «Мои предметы»
is unchanged. The dock is one component on the page and in the dialog. The four action names hold on
each surface; only their place changes up to 760 px (as «Ещё» of the shared page). Rule 20 (focus)
holds for the band change and for «Печать» from the menu: the prompt returns the focus to «Ещё».
Departures: a record, print or editor page draws no job bar on a phone (named in step 7); names in
rows stay in the UI face until B3.

**RU/EN parity**: changed in both languages: `menuLists`, `copySaved`, `hbImportZipLists`,
`signInToCreate`; new in both: `jobListsNew`. The stat labels exist in both. The privacy page
changes in RU only: the English page says "lists page", which stays true.

### Acceptance

1. `app/hues`, `app/typo` and axe pass on every sweep width; `--muted` is 7:1 or more and `--muted2`
   5:1 or more on `--surface2`; `--field-line` is 3:1 or more; each text token is measured.
2. No text of the app is under 13 px, and each step follows a root size of 24 px (`app/typo`).
3. Headings and card names draw in Source Serif 4 from `/assets/`, Cyrillic too; the print card and
   its fit are unchanged (`app/print` passes with no edit).
4. Case 151 as step 15 says; the sweep passes with a floor of 44 at 360 and 390 px.
5. `routes.json`, `app/contracts` and `tests/contracts.js` agree: the 9 `#/homebrew...` rows and `#/lists` light
   `lists`, no other row changes; an unconfigured build draws three jobs (`tabBar.test.ts`).
6. Case 150 as step 15 says. Print draws no bar and no tabs.
7. The header at 320x640 is at most 64 px in RU and EN, signed out and in; case 142 passes at 180 px.
8. `/lists` and `/homebrew` start with the same two tabs at the same place (±1 px) at 360, 768 and
   1180 px, signed out and in; the account menu holds «Аккаунт» and «Выйти».
9. At 360x640, 320x640 and 760x900, scroll 0: the record page and the dialog show the name and
   «В список» in the window; the dock is one row with uncut labels in RU and EN.
10. At 640x360 `/i/q1` shows the name and «В список» with no scroll, the picture beside the name; the
    header leaves on a scroll down there and at 900x400, and returns on a scroll up.
11. «Печать» and «Изменить» work from «Ещё» up to 760 px, signed in and out, with the focus rules.
12. The editor at 761x900, 799x900 and 1180x720, scroll 0: «Сохранить» is in the window; at 761 and
    799 px «Предпросмотр» brings the preview into view; a toast ends above the bar.
13. A toast in the record dialog and on the record page ends above the dock at 360x640 and 640x360.
14. The stat block of a weapon and an armor on the page, in the dialog and in the preview; the tier
    is said once beside the ladder.
15. Every `FIRST_SCREEN` row passes with **no new exception**; an exception that is now too loose by
    more than 8 px goes down to the measured value.
16. The budget passes for both builds, as step 14 says; the handoff records the four numbers.
17. The specs, the contract set, the four decision files with their pointers and the index, and the
    two `PRODUCT.md` rows exist (`derived`, `contracts` stages).
18. Every touched component test ends with `expectNoA11yViolations`.
19. The B1 nit "the lists index announces from a hidden search" has its outcome: `ListsPage` passes
    the text to `ListFind`, which draws only with 8 lists or more, so nothing is said. Closed, no edit.
20. At 1180 px on `/i/q1` the actions start where they start today (within 2 px).

### Verification (targeted; one heavy command at a time)

B1 took many hours on this host. CI is the full gate, and it re-seeds the goldens.

1. In each part: `npx vitest run <the tests of the touched files>` with `VITEST_MAX_WORKERS=4`, and
   `npm run typecheck` once at the end of the part. No `npm run check`, no `check:built`, no full
   `sweep.js`, `states.js` or `golden.js` run on this host.
2. After part c, one `npm run build:test`, then one call at a time:
   `node tests/app/states.js "--only=<n> ("` for 50, 83, 85, 86, 88, 92, 102, 109, 122, 123, 131, 142,
   150, 151, 152; `node tests/run-all.js app/contracts`; `node tests/run-all.js app/typo`;
   `node tests/run-all.js app/hues`; `node tests/app/sweep.js 360`.
3. `VITEST_MAX_WORKERS=4 rtk npm run check:fast` (Bash timeout 600000), the configured budget line,
   the commit, the push.
4. The first CI run is red on purpose: the job list is in almost every golden. Take the texts from
   it (`.claude/README.md`, "CI credit": `gh run download <id> --pattern "failure-output-browser-*"`),
   copy `golden/*.txt` into `tests/app/snapshots/`, and read the diff **by cause** with a filter
   script in the scratchpad: the fourth job, the place of the job list, the tabs, the account menu,
   «Списки», the stat block, the place of the actions. A line that no cause explains is a finding.
   Fix every other red suite of that run in the same commit.
5. `npm run screens`, `check:fast`, the second push, a green CI run. The review reads that tree.

Gate cost: two or three CI runs, two `check:fast` runs, one test build, one screens run.

### Risks and do-nots

- Do not put the bar inside `.topbar`, and do not draw two `nav.tabs`.
- Do not add a record's walk, a selection bar change or a row restyle: they are B3.
- Do not change `PrintCard`, its sizes or the print tokens.
- Main risk: `FIRST_SCREEN` at 360x640. Each 44 px row adds 4 px and each 13 px label may add 1 px; the
  one-row header gives about 49 px back. If a page still fails, take the space from its margins.
- `.pickrow` and the 42 px switch track share a height: check the tables head cap of the sweep.
- `min-height: var(--thumb)` inside a line of text moves the line: keep its negative margin.
- Android can report `pointer: coarse` with a mouse attached; that device keeps the large controls.
- A width change over 760 px remounts the job list only; a dialog must not remount.
- Fallback split, only if one pass cannot hold the batch: cut after part b with its own review and
  release. Then the dock condition `.itempage .cardpick` of step 7 waits for part c.

## B3 - Roll, lists, tables and the standards (outline)

One batch, three parts in this order: roll pages, lists, then tables with the standards, because
the new checks run over the finished pages. The refresh writes the four checks and the steps; it
settles no design question.

Decision and spec writes of B3: one decision each for Q14 (the visible roll action; "The Seal
Rule", "The Roll Page Rule"), Q15 (the request as the main action of a shared list), Q17 (pointer
in the 2026-11-04 long-table decision) and Q18 (the detail pane). Q16 is lines of `DESIGN.md` and
`FEATURES.md`. `PRODUCT.md` gets the last three Q19 rows: the main action, the two short screens
and the interaction time.

Fallback split, only if the implementer reports that one pass cannot hold the batch: cut before
the detail pane of part c, which then follows with its own review. Q18 is the least urgent item.

### B3 part a - Roll pages (Q14)

- `DiceBar.svelte`: two columns from 761 px, 64 px tall, gold border and die glyph; the caption
  «Бросить» at each width. `rolled` has a "nothing rolled yet" state that prints «Строка N».
- `ModeRow`: an underline for the current mode, no gold fill; the same for the group chips of
  `TableNav` and the pills of `HomebrewTabs` (Q9).
- Actions in the card foot; «Поделиться» in «Ещё» on a phone; a plain «ИЛИ» line (visual F7).
- «Настроить» keeps its name; a control «Свой бросок» / "My roll" beside the heading opens the
  number field (ia P2.1).
- The pin into «Ещё» on each page that draws it (visual F9, ia P2.2); hide it on the default page
  while no pin is set.
- 761 to 999 px: the control layout of 760 px (responsive R7). One result takes a larger card from
  1180 px (responsive R13).
- Acceptance: one main action in the first screen at 360x640, 640x360 and 1180x720; four names in
  the first screen at 1180x720 (`ROLL_FIT`).
- Mocks: `f15-*`, `f20-roll-*`.

- `rolls` of B1 keeps the "nothing rolled yet" state too: a return after a roll shows the result.

### B3 part b - Lists and the shared page (Q15, Q16)

- Shared page: the lead line, «Взять предметы», the row press ticks in the selection mode,
  «Сообщить, что беру» first in the bar. A GM link and the owner's own view keep today's set.
- `AddToList`: a check mark on the button while a list holds the record; the accessible name says
  it. The menu does not change.
- Inherited from B2 (Q12, responsive R5): up to 760 px the selection bar is one row (the count, the
  main action, «Ещё» with «Снять выделение» last), also in a window of 480 px height or less; «Все»
  goes above the rows, in the place of «Выбрать» while the selection mode is on. Its callers: `SelBar`,
  `ListsPage`, `ListPage`.
- Owner list: the head over both columns, one caption row, quiet fields with a mouse, note and «Ещё»
  as icons. `SharePanel` opens under its button (visual F14).
- P3 placed here: the list name on its own line and a visible «Поделиться» on a phone (flows 9, 10);
  the actions out of «Ещё» at 761-999 px (responsive R15); the stat line on two lines (responsive
  R9); the caption of the add popover shows the record name (visual F17, without a sheet); «Удалить»
  on the Sets and Rules tabs into «Ещё» (visual F19).
- Error rows for the refresh: a send that fails, a link that is revoked during the selection, an
  entry that goes while it is ticked.
- Acceptance: from an open `/s/player-token-1` at 360 px a request takes three presses.
- Acceptance (from B2): at 360x640 and 640x360 the selection bar is one row on each of its pages, no
  control is cut in RU or EN, and «Все» ticks the drawn rows.
- Mocks: `f14-*`, `f22-*`.

### B3 part c - Tables, search and the standards (Q17-Q19)

- `DrawShare`: a changed `items` identity starts the steps again; the rows on screen stay until
  the first step draws; `aria-busy` while it draws. The anchor and Back paths keep `whole`.
- The detail pane from 1440 px on `/tables/*` and `/search`: `RecordHost` draws the dossier in the
  pane in place of the dialog; previous and next walk the filtered rows; no layer entry in history.
  Remove the stat columns and their case 128. Below 1440 px the dialog stays.
- Inherited from B2 (flows 11): previous and next in the record dialog below 1440 px, with the same
  walk over the filtered rows as the pane.
- Inherited from B1 (nit 6): «Искать везде» drops the kind pick of `/search`, so it shows everything.
- Row, list-row and tile names in Source Serif 4 (`--display`), with the row restyle.
- Flat rows with dividers, 80 px pictures from 761 px (visual F10, without a grid default).
- A sticky row on a phone: search, «Фильтры», the current tier (responsive R8).
- The search start plate takes the width of the search row (visual F18).
- Standards: the rows of Q19 that no batch added; 320x640 and 640x360 in `FIRST_SCREEN`; 320 px in
  the sweep; the text spacing check at 360 px; a timed case at 4x CPU that warns only. `PRODUCT.md`
  names the bar. The review prompt gets the four heuristic questions of `a11y-standards.md`.
- Acceptance: at 4x CPU a view switch paints in 500 ms (logged); no row lost after the last step.
- Acceptance (from B2): in the dialog, next opens the next filtered row, the first and last rows
  disable one control, and Back closes the dialog in one press.
- Acceptance (from B2): each record name in a row, a list row and a tile draws in Source Serif 4
  (`app/typo`).
- Acceptance (from the B2 plan review): the flow walk after B3 starts one flow at `/i/<id>`,
  signed out.
- Acceptance (from B1): after a kind pick on `/search`, «Искать везде» from a table shows all kinds.
- Acceptance (B1-r7): the configured total stays under its ceiling; the refresh reads the number that
  the B2 handoff records.
- Mocks: `f20-tables-*`, `f21-*`.
- Settled: no row opens by itself in the pane. It shows a short hint until a row is picked, so no
  picture loads and no focus moves without a press.

## Items not planned

| Item | Reason |
|---|---|
| Sender name on a request (flows 5) | needs a migration, a contract change and a new piece of personal data; people who play together know who asks. Ask again after B3 |
| Count +1 on a second add (flows 4) | the report keeps the toggle |
| Own confirm dialog (flows 12) | a recorded standard, and undo needs a database change |
| Shortcuts (flows 13) | a help text for keys breaks The Clarity Rule; few users |
| "Loot tray", inventory view (flows R2, R3) | a new feature, not a finding; B3 covers the main path |
| Print page on a phone (responsive R11, flows R5) | print is a laptop task; the sheet view needs its own design |
| Close at the top of a sheet, swipe (responsive R17) | Back closes it from B1; no gesture was tested |
| Printing signed out (ia C6) | the weakest challenge; the report says keep |
| Two steps to sign in from «В список» (ia P2.6) | FEATURES.md says "kept"; one press saved |
| One name for own items (ia P2.3) | the name of the default source stands in many texts, the import and the public pages; its own task |
| New heading after a roll, «Выпало 40: ...» (ia P1.4) | «Бросок 40» and «ИЛИ» already say it; Q14 fixes the state before a roll |
| A load-time bar (a11y, LCP) | the report leaves it out; measure production first |
| "Also in English" line (ia P3.1) | no evidence of lost English readers |
| Grid as the default view (visual F10) | the stat lines need the list; the account has the setting |
| Crop alternative (a11y F5) | false finding |
| Text spacing clip (a11y F11) | the full text opens from each row; B3 adds the check |
| D144, D147 | recorded in `DEBT.md` with their own tasks |
| Direction B, "Card table" | see Q9 |
| Last rolls strip, open list from the toast (flows ideas 2, 4) | useful, not a defect; offer them after B3 |

## Tests, specs and compatibility

- Each new state gets an `inventory.js` entry and a golden, in the same commit.
- Nothing is stored and nothing migrates. A revert of any batch leaves no data behind.
- No route, id, file format or API answer changes. B2 changes the lit job of `/lists` and of the
  `/homebrew` routes in `docs/fixtures/urls/routes.json`.

## Not checked

Real phones, iOS Safari, screen readers, real sign-in and paper. B1 and B2 change touch and history
behavior; the owner's own phone is the first real check after each release.
