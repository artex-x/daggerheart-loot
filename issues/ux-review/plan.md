# Plan - TASK ux-review

This plan turns `report.md` (items 1-23) and the useful P3 items of `studies/` into ordered
batches. It holds no production code. Items keep the report's numbers.

## Status

- Mode: three batches, one release each (owner, 2026-12-24). B1 and B2 are on `main` (11a8264e,
  16739b8c, gap fix f08153a4). B3 is refreshed to implement-ready (2026-12-30) on 0c8343a1.
- Plan review: required before B2 (trigger: a public contract change)
- Plan review findings applied: reviews/plan-B2.md
  - all 15 findings are in the shipped batch; the list: `git show 196a1eda:issues/ux-review/plan.md`.
- Plan review: required before B3 (trigger: a public contract change)
- Plan review findings applied: reviews/plan-B3.md
  - blocker 1: step 10, step 20 (case 129), scale row of the bar, acceptance 13 - up to 340 px the cell
    draws the count only, and the total is the first, inert line of «Ещё».
  - blocker 2: step 20 (case 153), acceptance 3 - 768x1024, 1024x768 and 1440x900 on touch, and the
    states with «Все» beside «Фильтры».
  - risk 1: steps 2, 20 and 21, error scenarios, acceptance 5 - an import renames a source that has the
    reserved name; one new assertion; `CONTRACTS.md` names the import.
  - risk 2: step 2, acceptance 4 - the search folds white space, and it covers the fixture `README.md`.
  - risk 3: steps 15 and 20, acceptance 18 - Escape in the pane keeps the ticks; an open menu closes first.
  - risk 4: files, steps 7 and 17, verification 1 - `REVIEW_ART_SIZES` gets 80 px and 300 px.
  - risk 5: "Dispatch order" (new), verification 1, "Risks and do-nots" - one implementer for each part,
    one commit; the fallback cut is complete.
  - nit 1: step 3 - the height condition holds on the page and the dialog only; the grid excludes `slim`.
  - nit 2: step 2 - the refusal text for a source typed as «Хоумбрю» is accepted.
  - nit 3: step 20 - the signed-out contract walk waits until `data-lists` is not `pending`.
  - nit 4: step 20 - `tests/e2e/flows.mjs` gets the new label.
  - nit 5: steps 14 and 18 - the scroll rule after a restart holds at each width.
  - nit 6: step 1, "Risks and do-nots" - the bar does not wrap in EN at 320 px; no check asks for equal
    columns.
  - nit 7: `handoff.md` - the `Pushed` line.
- B5 (2026-12-30): implement-ready, P1-P18 of `mocks/second-review.html` (owner: yes to all). It starts
  after B4 is committed; B4 and B5 ship in one release after one review. Its defaults for the absent
  owner: "B5", last section.
- Plan review: not required before B5 (no trigger fired)
- NEEDS_HUMAN_CONFIRMATION: no. The owner approved Q1-Q20 (2026-12-24) and the fifth job (2026-12-25).
- The contract change of B3: `docs/fixtures/urls/routes.json` pins the lit job of each route, and the
  nine `#/homebrew...` rows light `homebrew` in place of `lists`. The account API reserves one more
  source name, and two texts of `openapi.json` (with the MCP fixture) change.
- Defaults that the B3 refresh took while the owner is away (log them in chat):
  - the default source has no stored name, so its rename changes screen words only; «Хоумбрю» stays the
    mark of an own record on shared lists, badges and paper (step 2);
  - the configured bundle ceiling rises from 370 to 390 kB; the unconfigured limit follows its rule
    (step 4);
  - the dock and the sheet hold in each window of 480 px of height or less (step 3);
  - the request button reads "Tell the owner" in English, and the lead line of a shared list is one
    short sentence (steps 9 and 10);
  - only the shared page ticks by a press on a row; the sticky search row is on the tables only.
- No open design question is left in any batch.

| Batch | Items | Questions | Release | State |
|---|---|---|---|---|
| B1 Defects, Back, continuity and copy | 1-10, P3 set | Q1-Q6, Q20 | first | done |
| B2 Foundation, navigation, record and docks | 11, 12, 13, 16, 17, 19, 23, 20 (tokens, face, record) | Q7-Q13 | second | done |
| B3 Roll, lists, tables and the standards | 14, 15, 18, 21, 22, 20 (roll, rows), the fifth job | Q14-Q19 | third | built, in review |
| B5 The owner's choices of the second review | P1-P18 | O9, O10 | with B4 | implement-ready |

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
remediation cycle. A plan review runs no gate. No batch touches `supabase/`, so no `check:db`. What is
left of the plan: B3 2-2.5 h of gates, 0.75 h for its remediation, 1-2 h for the second review and its
follow-up release.

Gates of every batch: `rtk npm run check:fast`, then a push and a green CI run, which also runs
`check:built`'s parts. B2 and B3 also measure the configured budget once on this host. Each batch
changes the UI, so each gets a review.

Release: after the review's approve and a green CI run, the orchestrator squash-merges the branch
onto `main`. `claude/ux-review` then merges `origin/main` and carries on.

---

## B1 - Defects, Back, continuity and copy (done, release 1, main 11a8264e)

Items 1-10 (Q1-Q6), four Q19 rows, Q20. The full text: `git show 196a1eda:issues/ux-review/plan.md`.
Review: `reviews/B1.md`. What B3 reads from it: `app.rolls` and `app.asked` hold each roll and each
search text in tab memory; `RouterPort.layer` closes the top dialog on Back; `ResultSaid` says a count.

## B2 - Foundation, navigation, record and docks (done, release 2, main 16739b8c, gap fix f08153a4)

Items 11, 12, 13, 16, 17, 19, 23 and the token part of 20 (Q7-Q13), two Q19 rows. The full text: the
same command. Reviews: `reviews/plan-B2.md`, `reviews/B2.md`. What B3 reads from it: `--thumb` (44 px on
touch), `--display`, `app.short` (a window of 480 px of height or less), `TabBar` (`bar`, `away`),
`watchBarHeight`, the dock of `RecordCard`, `statPairs`, and The 8px Gap Rule with case 153.

---

## B3 - Roll, lists, tables and the standards (implement-ready)

### Objective

Give each page one visible main action, give own items their own place in the navigation, make the
owner's list and the long tables quick to read and quick to use, and add the last usability checks.

### In scope

Items 14, 15, 18, 21, 22 and the roll and row part of 20 (Q14-Q19); the fifth job and the renamed
default source (`context.md`, 2026-12-25); B2-r3, B2-r4, B1-n6; each item that B2 moved here. Part a is
steps 1-4 (foundation) and 5-8 (roll), part b is steps 9-13 (lists), part c is steps 14-19 (tables),
the end is steps 20-23. One batch and one release: the parts share the rows, the selection bar, the
goldens and `FIRST_SCREEN`, and no `CLAUDE.md` criterion forces a split. The contract change has its
plan review before the batch.

### Dispatch order

Three implementer runs, one after the other, in one working tree: part a, then part b, then part c with
the end. One set of gates, one commit and one review, all after the third run. The split only protects the
work from a lost run.

| Run | Steps | What it leaves uncommitted for the next run |
|---|---|---|
| 1, part a | 1-8 | the code and component tests of its steps; the contract set of step 21 (`routes.json`, `tests/contracts.js`, `CONTRACTS.md`, `ROUTES.md`, `llms.txt`), which its `contracts` check needs; the generated `pages/`; the ceiling of 390 kB with the limits not yet set; the 300 px entry of `REVIEW_ART_SIZES` |
| 2, part b | 9-13 | the code and component tests of its steps: the new `SelectionBar`, `SelAll` in each page, `picked`, `addToListAction`, the icon form of `MoreMenu`; the drop mark on the divider, which is right only after step 17 |
| 3, part c and the end | 14-23 | nothing: it sets the bundle limits, writes the browser cases, goldens, specs and decisions of the whole batch, runs the gates and makes the one commit |

- Runs 1 and 2 end with their focused checks green (Verification 1) and with the handoff line
  `Session end partial progress`: the last step done, the next step, each measured number and each
  deviation that the specs need. They do not commit, push, stash or run `check:fast`.
- The browser cases, the goldens and the other specs are stale until run 3. That is expected.
- Runs 2 and 3 read that line and `git status` first, keep every change they find, and continue at the
  named step. A lost run is dispatched again in the same way.
- Between the runs nothing else commits, stashes or edits code in this tree.

### Out of scope

- A sender name on a request, a count +1 on a second add, an own confirm dialog, keyboard shortcuts.
- `PrintCard`, `og/` cards, `i/*.html`, `tools/share-card.mjs`, `data.js`, ids, routes, file formats,
  stored data, `supabase/`.
- The source mark of a record: the badge, the group chip of `/tables`, the path line, a row's source tag
  and the printed source keep «Хоумбрю» (step 2).
- The untracked `issues/homebrew-links/`: another task. Do not read, stage or change it.

### Files

| File | Change |
|---|---|
| `lib/nav.ts`, `nav.test.ts`, `lib/hash.test.ts`, `lib/icons.ts`, `components/TabBar.svelte`, `tabBar.test.ts` | the fifth job |
| `components/ListsTabs.svelte`, `listsTabs.test.ts` (both deleted), `App.svelte`, `Shell.svelte`, `a11y.test.ts` (its lists) | the shared tabs go |
| `lib/dict.ts`, `lib/homebrew.ts`, `lib/facets.ts`, `HomebrewPage`, `HomebrewTabs`, `HomebrewSources`, `HomebrewBulk`, `HomebrewEditor`, `HomebrewImport`, `CardForm`, `TablesPage`, `AccountPage` and their tests | the names |
| `docs/fixtures/urls/routes.json`, `tests/contracts.js`, `tests/app/contracts.js`, `docs/specs/CONTRACTS.md`, `ROUTES.md`, `llms.txt` | the contract set |
| `preview/api/openapi.json`, `docs/fixtures/mcp/me-tools-list.json`, `pages/src/ai.html`, `privacy.html` and `pages/src/en/` twins, the generated `pages/` | the words of the public texts |
| `components/RecordCard.svelte`, `RecordModal.svelte`, `RecordPage.svelte`, `ItemPage.svelte`, `Toast.svelte` | the dock in short windows, `slim`, the walk |
| `tools/bundle-budget.mjs`, `.claude/README.md` ("The configured bundle budget") | step 4 |
| `DiceBar`, `RollPage`, `ModeRow`, `Chip`, `RollResult`, `OrGrid`, `RollPanel`, `StdPanel`, `AltPanel`, `CatalogPanel`, `AddSheet`, `PageHead`, `PinItem` (`.svelte`), `state/app.svelte.ts` | part a |
| `SharedListPage`, `SelectionBar`, `SelBar`, `SelMode`, `SelAll` (new), `HomebrewBulk`, `ListsPage`, `ListPage`, `ListFind`, `CompactRow`, `AddToList`, `MoreMenu`, `HomebrewCards` (`.svelte`), `lib/pending.ts` | part b |
| `RecordPane.svelte` (new), `recordPane.test.ts` (new), `RecordHost`, `DrawShare`, `TableRows`, `RowMain`, `TablesPage`, `SearchPage`, `SectionHead`, `TableNav` (`.svelte`), `styles/tokens.css` | part c |
| `tools/artwork/lib.mjs`, `lib.test.mjs`, `docs/artwork.md` | the art sizes of the image review page (steps 7 and 17) |
| `docs/fixtures/homebrew-file/README.md`, `lib/homebrewFile.test.ts` | the page's name; one assertion (step 2) |
| the tests of each touched component | changed on purpose where they pin the old behavior |
| `tests/app/states.js`, `inventory.js`, `sweep.js`, `typo.js`, `snapshots/*`, `tests/run-all.js`, `tests/e2e/flows.mjs` | step 20 |
| `docs/specs/FEATURES.md`, `STATE.md`, `COVERAGE.md`, `META.md`, `I18N.md`, `DESIGN.md`, `PRODUCT.md`, `docs/decisions/`, `.impeccable/design.json`, `.claude/prompts/review.prompt.md` | step 21 |
| `README.md`, `README.ru.md`, `docs/img/screens/*` | step 22 |

A path with no directory is in `app/src/`; a component name is in `app/src/components/`.

### Steps, part a - foundation

1. **The fifth job.** `Job` gets `'homebrew'`; `jobOf` answers it for the kinds `homebrew` and
   `homebrewItem`. `/tables/homebrew` stays `tables`.
   - `TabBar`: after «Списки» the job `['homebrew', 'build', 'srcHomebrew', '#/homebrew']`, drawn while
     `app.env.cloud` is set and `app.user !== null`. `undefined` counts as signed in: `lazyCloud` answers
     null at once for a browser with no stored session, so only a stored session waits, and the bar does
     not change from four to five columns when it arrives.
   - New icon `build`, Material Icons build (Apache 2.0), size 18:
     `M22.7 19l-9.1-9.1c.9-2.3.4-5-1.5-6.9-2-2-5-2.4-7.4-1.3L9 6 6 9 1.6 4.7C.4 7.1.9 10.1 2.9 12.1c1.9 1.9 4.6 2.4 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l2.3-2.3c.5-.4.5-1.1.1-1.4z`.
   - Phone bar: `.bar` gets `flex-wrap: wrap` and `.bar a` gets `min-width: max-content` in place of
     `min-width: 0`; the 300 px media block goes. The columns are almost equal while the labels fit (a
     long label takes a little more), so no check asks for equal columns. A label that does not fit moves to a second row and is never cut (a large text size, 200% zoom).
   - Header from 761 px with five jobs (class `five`): up to 999 px the tight insets of today's
     761-899 px block; up to 899 px the job icons are not drawn, the labels stay (as the dock at
     340 px). Measure at 761, 899, 900 and 999 px in RU with «99+».
   - Delete `ListsTabs`, `hub` in `App.svelte` and `.liststabs` in `Shell.svelte`. The count of new
     requests stays on «Списки». `/homebrew` signed out opens by its address with the sign-in plate, and
     no job is lit. Each of the two pages starts with its own head.
   - Departure from the mock (`mocks/own-items-options.html`, first figure): up to 760 px the page
     keeps its picker row, which names the open tab; the `h1` is read, not drawn (The Head Order Rule).

2. **The names.** One name «Хоумбрю» / "Homebrew" for the job, the `h1`, the tab title, the start page
   option of `/account` and each text that names the page. The items with no source are «Без источника» /
   "No source".
   - **Checked: the default source has no stored name.** An item with no source holds no `book`; the
     key `hb` stands in addresses, facets and anchors; the homebrew file and the API carry no name for
     it, and `homebrew_snapshot_of()` writes none. So the rename changes screen words only: no migration,
     no file version, no address. The name of a downloaded file of that source changes with the word;
     the import does not read a file name.
   - `srcHomebrew` stays the page's name and the mark of an own record. Drop `myItems` and read
     `srcHomebrew` in its place. Rename `hbImportNoBook` to `noSource` and read it where the word names
     the source: `HomebrewPage` groups, `HomebrewSources` (the row, its link, the download), the option of
     `HomebrewEditor` and `CardForm`, `HomebrewBulk`, `HomebrewImport` (`home=`, so `hbImportToHome` goes),
     `TablesPage` (`sourcesOf`, `groupsOf`), `sourceGroups`, `homebrewSrcValues` in `facets.ts`.
   - Keep `srcHomebrew` in `srcLabel`, `whereFrom`, the badge, `HomebrewRelations`, `lib/tables.ts` and
     `tools/share-card.mjs`: there the word says that the record is not from a book. «Без источника»
     would remove that mark for a player on a shared list.
   - Texts:

     | Key | RU | EN |
     |---|---|---|
     | `noSource` | Без источника | No source |
     | `hbSourceCap`, `hbCardSourceCap` | dropped with their `aria-describedby`: the option says it | the same |
     | `hbSourceStayN` | Его %n предмет останется без источника. (three forms) | Its %n item stays, with no source. (two forms) |
     | `hbImportNoteHome` | Без источника нет разделов: предметы лягут без раздела. | With no source there are no sections: the items go in with no section. |
     | the hint of `QuickItem` | Предмет сохранится на странице «Хоумбрю» без источника. Вид, источник и остальное можно задать потом в редакторе. | The item is saved on the Homebrew page with no source. Its kind, source and the rest can be set later in the editor. |
     | `hbTabPick` | Хоумбрю: %s | Homebrew: %s |
     | each other «Мои предметы» / "My items" of `dict.ts` | «Хоумбрю» in the same sentence | Homebrew |
     | `saveItem` (EN), `hbToMyItems` (EN) | RU stays | Save to Homebrew; To Homebrew |

   - `HOME_NAMES` holds both pairs, «Без источника» first. Both stay reserved for a new or renamed
     source, and the search of the Sources tab finds the row by either word. `HomebrewEditor` reads
     `HOME_NAMES` in place of its own copy. `preview/api/me-homebrew.mjs` imports the list, so the API
     refuses the new word with its present rule `duplicate`: name it in `CONTRACTS.md`.
   - A source typed as «Хоумбрю» is refused with «Источник «Хоумбрю» уже есть.», and no list shows such a
     source any more. This text is accepted: the word is the mark of an own record.
   - **The import reads the same list.** `newName()` in `lib/homebrewFile.ts` gives a file source named
     «Без источника» or "No source" that becomes a new source the name «Без источника 2» / "No source 2", in
     the app and through `POST /api/v1/me/imports`. A custom name of that word in «Куда» is refused. No item
     is lost, and «Хоумбрю» has this rule today. Name the import in `CONTRACTS.md` too, not only the rule of
     the source save. Add one assertion for both languages beside the «Хоумбрю 2» one in
     `homebrewFile.test.ts`.
   - Search for «Мои предметы», "My items" and «Хоумбрю» with `git grep` in `app/src`, `pages/src`,
     `preview/`, `llms.txt`, `docs/specs`, `DESIGN.md`, `tests/` (not `snapshots/`) and `docs/fixtures`.
     Search also for a name that a line break splits: `git grep -nE '(«Мои|"My)$'` in the same paths. It
     is in `llms.txt`, `CONTRACTS.md`, `FEATURES.md` (five places) and
     `docs/fixtures/homebrew-file/README.md` (two places). The old decision files keep their words.
     Each hit is either the page (now «Хоумбрю»), the default source (now «Без источника») or the
     mark (stays). `openapi.json` has two hits, both the default source; its MCP fixture follows. Run
     `node tools/build.js` for the generated `pages/`.

3. **The dock in short windows (B2-r4).** The dock and the sheet hold up to 760 px **or** in a window of
   480 px of height or less at any width.
   - `RecordCard`: the three `max-width: 760px` dock blocks become one block with
     `(max-width: 760px), (max-height: 480px)`, scoped to `:global(:is(.itempage, .modal-card)) > .card.dossier`,
     so the editor's preview and the pane of step 15 never draw a dock. The grid block keeps
     `(min-width: 761px)` and excludes `slim` (step 15). Only on the page and in the dialog (the same
     `:is(...)` scope) a window of 480 px of height or less takes the flex form of 560 px in place of the
     grid, and there the 50dvh picture rule holds at any width. The editor's preview reads no height
     condition from 761 px: at 1440x450 nothing in it moves. `.card.dossier` takes `max-width: var(--dossier-w)` and
     `margin-inline: auto` in its base.
   - `RecordPage`, `ItemPage`: watch `--pdock-h` while `app.band === 'narrow' || app.short`.
   - `RecordModal`: the sheet block takes the same condition and `width: min(var(--dossier-w), 100%)`.
     `Toast`: the dialog rule takes it too.
   - `PickRow` does not change: from 761 px the dock holds all four or five controls on one row, and
     «Печать» and «Изменить» stay out of «Ещё».

4. **Bundle budget (B2-r3).** Measured 2026-12-30 on 0c8343a1, with the Bog Witch merge (it added 0.4 kB):

   | Build | First load | Total | Limit now | Ceiling |
   |---|---|---|---|---|
   | unconfigured | 204.9 kB | 308.3 kB | 205, 309 | 250, 350 |
   | configured (placeholder values) | 208.9 kB | 368.5 kB | 210, 369 | 250, 370 |

   - The unconfigured build is at its **limit**, not at its ceiling: the standing rule raises the limit
     to the measured size in this commit. No decision is due.
   - The **configured total** has 1.5 kB up to its ceiling of 370, and B3 needs about 6-10 kB. Raise this
     ceiling to **390 kB** in this commit. Reason: 20 kB is the smallest earlier step; the first load,
     which a visit waits for, keeps its 250; the total holds chunks that load behind the page.
   - Cuts inside B3, before the ceiling counts: the stat columns (block, `cols`, cells), `ListsTabs`, the
     330 px side column of the owner's list, the pill CSS of `ModeRow`, two captions, the 300 px bar block.
   - Rejected: a cut of the serif names or of the pane (each one is an approved item); a lazy chunk for
     the pane (the total counts it, and a press would wait).
   - Homes: a decision file, the comment of `tools/bundle-budget.mjs`, the table in `.claude/README.md`,
     the measured numbers in `META.md`. The configured line runs with placeholder values or by the
     documented command; record the four numbers in the handoff.

### Steps, part a - roll pages (Q14)

5. **Dice and the state before a roll.** `DiceBar`: from 1000 px two columns in the 320 px pane, 64 px
   tall, the fifth over both; up to 999 px the 3 + 2 grid, and from 761 to 999 px five in one row, 52 px
   tall. Each die: a 1 px gold border at 55%, the die glyph in gold where it draws, the count at
   `--t-title` 700, the rarity under it. No gold fill and no lit state: a die is an action.
   - The caption «Бросить» / "Roll" is drawn at each width (Q14): 13 px, line height 1.2, 4 px over the
     dice up to 999 px. It costs about 20 px, so `/roll/std` at 360x640 gets the named exception of at
     most 312 px (287 now), and a new assertion: the name of the first result ends in the window.
   - `Rolls` gets `done: Partial<Record<string, true>>`, keyed `std`, `alt` and the section. A roll and a
     typed number set it; a part change of `PickerRollPanel` deletes it. `RollPage` takes `rolledYet`
     and writes «Строка N» / "Row N" (new `rowHead`; `rowsHead` «Строки %s» / "Rows %s" for the pair of
     `/roll/alt`) in place of `rollHead`. «Вся база» draws on arrival and does not change. Memory only.
   - «Свой бросок» / "My roll" (new `ownRoll`, ia P2.1): up to 999 px, on `/roll/std` a bare button
     between the heading and «Настроить» that opens the settings and focuses the number field. On a
     one-table page the settings hold only that field, so there the toggle itself reads «Свой бросок».
     Up to 340 px the icon of «Настроить» goes. Departure: `/roll/alt` draws none, because its pair of
     numbers leaves no room on the one line, and «Вся база» has no number.

6. **761 to 999 px (responsive R7).** `RollPage` splits its flag: `narrow` (up to 760 px) still decides the
   head; `stacked = app.band !== 'wide'` decides the one-column body, the folded settings and
   `openSettings`. In `mid` the results line holds the set actions, the copy, then «Настроить». `AltPanel`
   takes its row form while `stacked`. `AddSheet.drawButton()` still finds the first set action.

7. **Results (visual F7, responsive R13).** `RollResult`: the plate moves from `.card.face` to `.dealt`
   (background, border, radius, shadow, entrance), so the actions stand in the card's foot; the face
   keeps `overflow: clip` for its picture. A menu draws in the top layer, so the old reason for a row
   under the plate is gone. «В список» keeps its box; «Поделиться» and «Ещё» are `bare`. Up to 760 px
   «Поделиться» is the first item of «Ещё» (`withShare`).
   - `OrGrid`: «ИЛИ» is a plain word on its line, with no pill. It stays in the UI face.
   - A lone result names its container `lone`, not `faces` (`OrGrid`, `RollPanel`, `CatalogPanel`): from
     a 641 px column it is the row face with a 300 px square picture, the name at `--t-section`, at most
     760 px wide. Two results keep the tall face. `ROLL_FIT`: its lone rows assert the new form.
     Add an entry for 300 px to `REVIEW_ART_SIZES` (`tools/artwork/lib.mjs`; `docs/artwork.md`, "The card
     follows the site's card").

8. **Navigation marks and the pin (Q9, visual F9, ia P2.2).** `ModeRow` and the link form of `Chip` (the
   group chips of `TableNav`, `HomebrewTabs`) lose the pill, the fill and the hidden weight line: text at
   `--t-small` 600, `--muted`; the current one `--gold-soft` with a 2 px gold underline, `Highlight` in
   forced colors; hover `--txt`. The `place` chip of the picker sheet takes the same look and keeps
   `aria-pressed`. The gap is 4 px 8 px, and each target keeps `--thumb`. A filter chip does not change.
   - The pin leaves the head of `PageHead`: with `pin` it draws a `MoreMenu` (`head-more`, `sm`) with
     `PinItem`, after the help and before the primary. `HelpButton` stays. `PinItem` and the menu are not
     drawn where the page is `/roll/std` and nothing else is pinned: a press there changes nothing. With
     no item left «Ещё» is not drawn.
   - Rewrite The Seal Rule and The Head Order Rule for both (step 21).

### Steps, part b - lists and the shared page (Q15, Q16)

9. **The shared page (Q15).** `offer` is true on a players' link that is not the reader's own list
   (`view.shared.audience === 'player'` and `app.requestToken`). A GM link and the owner's view keep the
   gold «Сохранить в мои списки» and «Выбрать».
   - With `offer` and one entry or more: the gold «Взять предметы» / "Take items" (new `takeItems`) runs
     `startSelecting()`; «Сохранить в мои списки» is plain; «Выбрать» is not drawn. One line says what to do
     (new `takeLead`): «Отметьте, что берёте, и сообщите владельцу.» / "Tick what you take, then tell the
     owner." Up to 760 px it stands over the buttons, from 761 px beside them. Departure from the mock:
     no "sign-in is not needed" (The Clarity Rule: the page asks for none).
   - In the selection mode a press on a row ticks it, at each width: `CompactRow` and `RowMain` get
     `picked?: boolean` (`aria-pressed`, no chevron, no `aria-expanded`), and the page passes the tick in
     place of the unfold or the dialog. Rows that are open stay open. The owner's list, the tables and
     `/search` keep their press: there people read a card while they tick. Named departure.
   - The page's top padding up to 760 px becomes 12 px (26 now) here and on `/lists/<uuid>`, to pay
     for the new line and row. Exceptions at 360x640: `/s/` at most 298 px, its long name 371, the GM link
     unchanged, the owner's list with a requests strip 304.

10. **One-row selection bar up to 760 px (Q12, responsive R5).** `SelectionBar` takes `app`, `main`
    (snippet), `more` (snippet of menu items) and today's `actions` for 761 px and more. Up to 760 px it
    draws one row: the summary cell (`minmax(0, 1fr)`: the short count «Выбрано: N», under it the total at
    13 px, wrapped, never cut), `main`, then «Ещё» (`sel-more`) with the caller's items, a separator and
    «Снять выделение» last. The full count with its pieces stays in the polite region. `below` keeps its
    own line; the notify question and a sign-in prompt still take the place of the row.
    - Up to 340 px the cell draws the count only: measured at 320 px it is 74 px wide in RU, and a long
      total there makes the bar 124 px tall. The total, where the caller has one, stays in the polite
      region and stands as the first line of «Ещё»: inert text, no menu item, no focus. From 341 px the
      total wraps under the count.

    | Caller | `main` | `more` |
    |---|---|---|
    | tables, search, a GM link, the owner's view of `/s/` | «В список» (gold) | «Печать», «Скопировать текст» |
    | a players' link (`offer`) | «Сообщить, что беру» (gold), its sent and sending words | «В список», «Печать», «Скопировать текст» |
    | own items | «В список» (gold) | the items of `HomebrewBulk` with «Печать» first |
    | `/lists/<uuid>` | «Цены» | today's items |
    | `/lists` | «Скачать JSON (N)» | «Удалить (N)», danger |

    - `requestSend` becomes «Сообщить, что беру» / "Tell the owner" at each width, and it is the first and
      gold action of the bar from 761 px too; «В список» is then plain. Departure: EN is shorter than
      the approved "Tell the owner I take these", which leaves no room for the count at 360 px.
    - «В список» inside «Ещё»: signed in it opens the add sheet; signed out it replaces the row with the
      compact `SignInPrompt`, as «Печать» does, with the `addToList` action that `AddToList` builds today.
      Move that builder to `lib/pending.ts` (`addToListAction`) and use it in both. `AddSheet.barButton()`
      and `answer()` return the focus to «Ещё» where «В список» is an item.
    - `SelAll.svelte` (new) is the tri-state «Все» of `SelectionBar`. From 761 px the bar draws it; up to
      760 px each page draws it in the place of «Выбрать» while `app.selecting`: `ListFind`, `SearchPage`,
      `TablesPage`, `HomebrewPage`, `ListPage`, `ListsPage`. `startSelecting()` focuses `.selall input` in
      each page, wherever it stands. «Все» ticks the drawn rows, as now.

11. **The add menu.** While a list holds the one record, the button of `AddToList` draws `check` in place
    of `plus`, and its name ends with «, уже в списке» / ", already in a list" (new `toListHeld`, visually
    hidden, or appended to `label`). The menu does not change, but its caption gets a second line with the
    record's name, one line cut with an ellipsis, for one record only (visual F17).

12. **The owner's list (Q16, mocks `f22-*`).**
    - From 1000 px: no side column. A full-width head: the name (`renameArea`), the meta line, at the
      right end «Поделиться», «Печать», «Бросить по списку», «Ещё»; under it the notes and, at its right, the
      price switch. Then one caption row for the columns (`aria-hidden`: «№», «Предмет», «Кол-во», «Цена»),
      and the rows with no caption of their own. Each field keeps its `aria-label`.
    - `@media (min-width: 1000px) and (hover: hover) and (pointer: fine)`: the quantity and the price have
      no box until the row is hovered or the field has the focus. On touch they keep the box. An empty
      price shows its `-`.
    - From 1000 px «Заметка» and the row's «Ещё» are icons with their accessible names and a `title`
      (`MoreMenu` gets `icon`); the dot of a filled note stays. This is a named exception of The Same
      Label Rule: ten rows repeat the same two words. Touch size and the 8 px gap hold.
    - From 761 to 999 px: «Поделиться», «Печать» and «Бросить по списку» leave «Ещё» (responsive R15). The
      row's fields stay as they are.
    - Up to 760 px: the name on its own line; under the meta line «Поделиться», wide, and «Ещё» (flows 9,
      10). «Выбрать» stands in the search row, else at the end of this row.
    - «Поделиться» is gold at each width, but plain on an empty list, whose plate has the gold button.
    - `SharePanel` opens directly under the head (visual F14), and the start of the selection closes it.
    - The drop mark is now drawn on the divider, because step 17 removes the 8 px between rows.

13. **Row lines and quiet deletes.** `CompactRow`: the stat line of equipment takes up to two lines, a
    prose line stays one (responsive R9). «Удалить» of a set card and of a rule card moves into a
    `MoreMenu` as a danger item (visual F19); its confirm does not change.

### Steps, part c - tables and search (Q17, Q18)

14. **Redraws in steps (Q17).** `DrawShare` gets `fresh?: string`. A new value restarts the draw: the
    first share at once, the rest in later tasks, `aria-busy` and `data-drawing` meanwhile. The caller
    names what the reader asked for: `TablesPage` the table, the view, the filter segment and the query;
    `SearchPage` the query and the kinds; the two list pages the query and the picks.
    - Do **not** restart on a new `items` identity (the outline said so): an edit of a quantity or a live
      re-read makes a new array too, and a restart would take rows and the focus away. Those draw at once.
    - `whole` (an anchor, a return) keeps its meaning. «Все», the counts and the walk read every row.
    - A restart makes the page shorter for a moment, so a reader deep in the rows can be moved. At each
      width, after a restart with the first row above the header (or the sticky row of step 18), scroll
      the rows' start under it, with no motion.

15. **The detail pane (Q18, mock `f21-tables-1440`).** From 1440 px, in a window over 480 px of height, on
    `/tables/*` and `/search`, `RecordHost` draws the record in a pane in place of the dialog.
    - `RecordHost` gets `walk?: readonly string[]` (the ids that the page draws, in order) and
      `pane?: boolean`. `paneOn = pane && app.large && !app.short`. Its `children` snippet takes a second
      argument, the pane snippet or null, and a third, the id of the open record or null.
    - `RecordPane.svelte`: `<aside>` named «Карточка» / "Card" (new `recordPane`), 420 px wide, right of the
      rows, `position: sticky` at `--anchor-top`, as tall as the window leaves over the selection bar,
      scrolling inside. In the DOM it stands before the rows and after the filter column; `order` puts it
      at the right. Head: «N из M» / "N of M" (new `walkAt`), previous, next, «Открыть страницу».
      Body: `RecordCard` with `dossier` and the new `slim` (the picture over the text at 4:3 and at most
      200 px, no grid, no dock: the grid block of step 3 gets `:not(.slim)`) and `PickRow` with `inModal` (the address does not hold the record).
    - With no record picked the pane shows one line: «Выберите строку - карточка откроется здесь.» /
      "Pick a row - its card opens here." No row opens by itself and no picture loads.
    - A press on a row fills the pane; the row gets `aria-current="true"`, `--surface2` and a lit
      `--muted2` border (`TableRows`, `current`). A mouse press leaves the focus on the row. A keyboard
      press (`event.detail === 0`) moves it to the pane's first control, and Escape in the pane returns
      it to the row. `StatusRegion` says the record's name after each change.
    - Escape in the pane calls `preventDefault()`, because `SelectionBar` listens on the window and would
      drop the ticks: the ticks stay. An open menu in the pane closes first, and that press does no more.
    - No history layer, no `app.dialogOpen`: the page's toast and Back work as on the plain page. A
      navigation empties the pane. A filter or a query keeps the record; «N из M» is not drawn while the
      walk does not hold it. A record that leaves the index closes, as today.
    - A window that crosses 1440 px keeps the record open in the other form.
    - Remove the stat columns: the block of `TablesPage`, `statCols`, `cols` of `RowMain` and `TableRows`,
      the `.sc` cells and case 128. `eqCells` stays (`eqParts` and `statPairs` read it).

16. **Previous and next (flows 11).** One helper in `RecordHost`: the place of the last opened record in
    `walk`, and `go(by)`. The pane and the dialog draw the same two icon buttons, named «Предыдущий
    предмет» / "Previous item" and «Следующий предмет» / "Next item", `max(32px, var(--thumb))` with 8 px
    between them. The first and the last record disable one; if the pressed one goes off, the focus moves
    to the other. A tier rung is outside the walk: both controls then lead from the last walked record.
    - In `RecordModal` they stand in `.modal-head` before «Закрыть»; from 761 px the name's right padding
      grows from 112 to 208 px. The dialog keeps one history entry, so Back closes it in one press. Only
      the tables and `/search` pass a walk; every other page draws no such control.
    - After a walk, closing the dialog puts the focus on the row of the last record, scrolled into view,
      if the page draws it. In the pane the new current row scrolls into view with `block: 'nearest'`.

17. **Flat rows and serif names (Q9, visual F10).** `.rows` of `TableRows` and of `ListPage`: no gap, no box,
    one `--line` divider under each row and one over the first; hover draws `--surface`; a ticked row
    keeps `--surface2`, with a lit border; a GM-only row keeps its box. The override block of `CompactRow`
    goes where it then says the same. The row's picture is 80 px from 761 px (the thumbnail has 160 px).
    - `.row-main .ra` keeps `width: 60px` as its base (up to 760 px), and the 80 px stand in a media block
      with the same selector: the guard of `tools/artwork/lib.test.mjs` reads the base rule. Add an entry
      for 80 px (thumb) to `REVIEW_ART_SIZES`, and correct `docs/artwork.md` where it names a size.
    - The record's name takes `var(--display)` and `--display-weight`: `.rname` (`RowMain`), `.cname`
      (`CompactRow`), the name of a tile, at `--t-small` there. The number, the tail, the tags and a list's
      own name on `/lists` keep the UI face.

18. **A sticky search row on a phone (responsive R8).** Only `/tables/*`, up to 760 px and over 480 px of
    height. `.searchrow` is `position: sticky; top: var(--sticky-h); z-index: 30` on `--sticky-bg`, and
    `top: 0` while the header is away: `:global(header.topbar.away:not(:has(:focus-visible)) ~ main) .searchrow`.
    `.tsec-head` sticks under it, so the current tier is always named; no scroll listener.
    - `watchBarHeight(row, '--find-h')`; `scroll-padding-top` in `tokens.css` adds `var(--find-h, 0px)`, and a
      row in a section adds the height of its head to its `scroll-margin-top` (WCAG 2.4.11, cases 87, 122).
    - After a query, a filter or a view change the scroll rule of step 14 puts the rows' start under the
      sticky row.
    - `/search` stays as it is: at most 300 ranked rows, and the reader refines the text at the top.

19. **Small items.** «Искать везде» from a table calls `app.resetKinds()` before it opens `/search` (B1-n6).
    The start plate of `/search` is at most 720 px wide from 761 px (visual F18).

### Steps, the end

20. **Tests.**
    - Contract walk (`tests/app/contracts.js`): signed out, a row with `tab: 'homebrew'` lights no job; a
      second walk of these nine rows as `gm1` lights `homebrew`. The signed-out walk waits until
      `data-lists` is not `pending`: `undefined` counts as signed in, so an early read lights `homebrew`.
    - `tests/e2e/flows.mjs` presses «Отправить запрос владельцу»: change it to «Сообщить, что беру». The local
      steps do not run this file.
    - Case 129: the longest price in bags («Итого: 12 мешков 3 горсти (без цены: 2)») at 320 and 360 px, RU
      and EN: the bar is at most 72 px; at 320 px the total is the first line of «Ещё».
    - Case 50, 63, 83, 85, 86, 88, 89, 90, 91, 96, 97, 99, 100, 102, 105, 106, 109, 112, 116, 117, 118, 123,
      125, 127, 129, 133, 134, 136, 138, 145, 146, 149, 150, 152 change where they pin what the steps
      change. Read each one before the change; a loosened number needs its cause in the handoff.
    - Case 150: signed in five jobs, signed out four, on 320x640, 360x640, 640x360 and in the header at 761,
      899, 900 and 999 px, RU and EN. The part on the two tabs goes.
    - Case 152: 844x390 and 932x430, the page and the dialog.
    - Case 153: also `#/homebrew ~ select narrow as gm3`, `#/s/player-token-1`, its `~ ticked, compact`, the
      owner's list narrow and in selection, `#/tables/eq_weapon ~ selecting`, one table with the dialog
      open; and each state of the list at 844x390 beside 390, 320 and 760. Also `#/search ~ selecting` and
      `#/lists ~ selecting as gm1`, which hold «Все» beside «Фильтры».
      - Also at 768x1024 and 1024x768, on touch: the owner's list at rest and in selection,
        `#/s/player-token-1` and its `~ ticked`, `#/tables/eq_weapon ~ selecting`, and the table with the
        dialog open. The pane, filled, at 1440x900 on touch.
    - New: 154, the walk and the pane (360, 1180 and 1440 px), with Escape in the pane while rows are
      ticked (the ticks stay) and with a menu open in it (the menu closes, the focus stays in the pane); 155, a request in three presses at 360 px;
      156, the sticky row; 157, one main action in the first screen; 158, the time of a view switch, a
      filter and a query on `/tables/eq_weapon` at 4x CPU (CDP), written to the log and never failing.
    - `FIRST_SCREEN`: also 320x640 and 640x360 for each row. There the check is that the primary content
      starts in the window above any fixed bar; the 40% stays for 360x640 and 1180x720.
    - `sweep.js` and `tests/run-all.js`: the row `320 ru` (RU is the longer language; one language keeps
      the five CI shards). `typo.js`: names in rows and tiles take the second face; a pass at 360 px with
      the spacing of WCAG 1.4.12 on its four pages: no sideways scroll, no cut control.
    - `inventory.js`: a state for each new form: the pane empty and filled, the dialog with the walk, the
      shared page with its offer, the one-row bar of each caller, the owner's list from 1000 px with no
      side column, a roll page before a roll, the fifth job lit. Correct each `why` with an old name.
    - Each touched component test ends with `expectNoA11yViolations`.

21. **Specs and decisions, in the same commit.**
    - Contract set: `routes.json` (`tab` `lists` becomes `homebrew` on the nine rows whose `resolves.hash`
      starts with `#/homebrew`; three `why` texts), `tests/contracts.js` (five jobs or null; `lists` only on
      `#/lists`, `homebrew` only on `#/homebrew...`; the two texts with the old page name), `CONTRACTS.md`
      (the lit job; the reserved source names in the source save and in the import), `ROUTES.md` ("Sections", "Homebrew"), `llms.txt`.
    - `FEATURES.md`: "Rolling", "Tables and search", "Lists", "Account and browser lists" (the send, the bar),
      "Records" (the dock, the walk, the pane), "Homebrew", "Chrome". `STATE.md`: `rolls.done`, the pane.
      `I18N.md`: the names. `META.md`: the budget. `COVERAGE.md`: the cases.
    - `DESIGN.md`: The Seal Rule, The Roll Page Rule, The Dossier Rule, The Head Order Rule, The Same Label
      Rule, The First-Screen Rule (each exception with its number; the `/homebrew` one goes), The Two
      Breakpoints Rule, "Chips", "Cards", "Navigation", "Selection bar", "Compact row"; The Stat Columns
      Rule becomes The Detail Pane Rule. `.impeccable/design.json` follows.
    - `PRODUCT.md`, "Accessibility & Inclusion", the last three rows, each with its check: one main action in
      the first screen (157); the first screen at 320x640 and 640x360 (83); a press answers in 200 ms on a
      desktop and 500 ms at 4x CPU, logged only (158).
    - `review.prompt.md`, "Standing checks" part: four questions for a screen change: is the state visible, can
      the reader undo, is there a way out, does an error say how to recover.
    - `docs/decisions/`, from the template, then `node tools/decisions.js`:
      1. Own items are the fifth job, «Хоумбрю», after sign-in. Supersedes in part the lists job file of
         2026-12-25 (the shared tabs, "a fifth job" as rejected). Rejected: tabs inside «Списки»; a group
         of «Таблицы»; the label «Предметы» for a page of another name.
      2. The default source is named «Без источника»; «Хоумбрю» stays the page and the mark. Amends the
         `hb` mark file of 2026-09-30. Rejected: «Без источника» as the mark on a shared list; one word
         for the page and the source.
      3. The configured bundle ceiling rises to 390 kB. Amends 2026-12-23 and 2026-12-09.
      4. A die is a visible action, and a roll page says when nothing was rolled (Q14). Amends the roll
         page files of 2026-11-04. Rejected: an empty start; a gold fill on five dice.
      5. A shared list leads with the request to its owner (Q15), and the phone bar is one row. Amends the
         files of 2026-09-22 (the top control) and 2026-10-30 (one bar).
      6. A redraw of a long table is spread too (Q17). Amends the 2026-11-04 file. Rejected: a virtual
         list; a restart on each new array.
      7. From 1440 px a table shows the record in a pane (Q18). Amends the 2026-11-05 row file; the stat
         columns have no file of their own, and their rule in `DESIGN.md` goes. Rejected: the open record
         in the address; a pane from 1000 px.
      The dock in short windows needs no file: `DESIGN.md` states it, and nothing was rejected. Cite no Q
      number, batch id or task path in a decision.

22. `npm run screens` once on the final tree. Correct both READMEs where they name a changed control.

23. The handoff names each changed exception, the four budget numbers, and the second review, which runs
    **after** the B3 release (owner, 2026-12-30) with three agents and headless browsers: agent 1 checks
    the 23 findings of `report.md` at each size; agent 2 walks the flows signed out and signed in, and
    **starts one flow at `/i/<id>` signed out**; agent 3 takes the states, long content, keyboard and
    accessibility, the 8 px gap on touch, RU/EN, the Bog Witch source and the Homebrew job. Its fixes
    ship as a follow-up release, then the closeout.

### Standing checks

**Scale**

| State | What the screen shows | Proof |
|---|---|---|
| signed out, signed in, a session being read | 4, 5, 5 jobs; no shift when the session arrives | `tabBar.test.ts`, case 150 |
| count of requests 0, 1, 99, 100 and more | none, «1», «99», «99+» on «Списки» | unchanged, case 150 |
| own items 0, 1, 100 (the limit), 300 | the group «Без источника» last, as the default group now | `homebrew.test.ts`, case 68, golden |
| sources 0, 20 (the limit), 60; one named «Без источника» already | the row «Без источника» last; the named one keeps its place | `homebrew.test.ts` |
| a roll with 1, 2, 4 results; the longest name (120) | lone wide face, two tall faces, four row faces; the name wraps | case 97, golden |
| a table of 0, 1, 529 rows | the plate; one row, both walk controls off; first 60 rows, then steps | case 136, 154 |
| `/s/` with 0, 1, 100 (the limit), 300 entries | 0: no «Взять»; the rest as now, numbers of three digits fit | component test, sweep |
| one past the entry limit in a request | today's refusal, the ticks stay | unchanged |
| the bar: 1, 100, 300 ticks, a long price in bags | one row up to 72 px. Up to 340 px the count only, the total is the first line of «Ещё»; from 341 px the total wraps in its cell | case 129, the long price at 320 and 360 px |
| lists 0, 50 (the limit), 150 in the add menu | unchanged; the record's name adds one line | case 27, 103 |
| the owner's list with the longest name, both notes, 300 rows | the name wraps from 1000 px; two notes side by side; rows in steps | case 105, 132, golden |
| 360 px and 1180 px | each step's narrow and wide form | sweep |
| 1440 and 1920 px | filter 250, rows 698 and more, pane 420; `/search` rows 968 | case 101, 154 |
| a root size of 24 px, the 1.4.12 spacing | the bar wraps to two rows; no cut control | `app/typo` |

Row order: unchanged. Primary action: the dice; «Взять предметы», then «Сообщить, что беру»; «Поделиться»;
«В список» in the pane and the dock. Heights at 360x640: header 63, job bar 57, one-row bar at most 72,
sticky search row 60 and section head 44, dice block about 128. With the keyboard open a menu keeps
the visual viewport rule. The pane scrolls inside; nothing sticky can grow past the window.

**Error scenarios**

| Scenario | Behavior |
|---|---|
| Session not read, or its read fails | five jobs; `/homebrew` shows today's loading line, then the error with «Повторить» |
| Sign-out, or the session ends, on `/homebrew` | the fifth job goes; the sign-in plate; the focus follows `afterSignOut` |
| The request fails (offline, rate, cap, a changed list) | today's toast; ticks and counts stay; the button is on again; the lines come from the ticks at the press |
| The link is revoked in the selection mode | «Список больше не доступен»; the bar goes with the page; nothing was sent |
| An entry goes while it is ticked | `keepTicksIn` drops it; the count is said again |
| The owner lowers the stock during the selection | the taken count clamps, as now |
| The add menu item while signed out | the prompt; after the sign-in the add sheet opens with the same ticks and counts |
| A write of the owner's list fails | today's «Не сохранено» on the meta line; the field keeps the typed value |
| The open record is deleted, or leaves the index | the dialog or the pane closes; the row is gone; the focus goes to `#main` |
| A picture in the pane fails | the kind glyph |
| A conflict in another tab | unchanged |
| A reader already has a source named «Без источника» | it stays and works; a rename of it, or a new one with that name, is refused as a duplicate |
| A file holds a source named «Без источника» or "No source", and it becomes a new source | the import names it «Без источника 2» / "No source 2", in the app and through the API; all its items arrive. That word as a custom name in «Куда» is refused |
| A stale tab | shows the old words; the addresses and the file open in both builds |
| A revert | nothing is stored by B3, so nothing is lost |

**Consistency**: rule 4 (one name in the job, the `h1`, the tab title) for «Хоумбрю»; rule 20 (focus) for the
walk, the pane, the bar's «Ещё» and the sign-in prompt; one bar shape on every list page; the four
record actions keep their names. Departures: a row press ticks only on `/s/`; two icon-only controls in
the owner's rows from 1000 px; the sticky search row is on the tables only; the pane is on the tables
and the search only; `/roll/alt` has no «Свой бросок».

**RU/EN parity**: new in both: `noSource`, `rowHead`, `rowsHead`, `ownRoll`, `takeItems`, `takeLead`,
`toListHeld`, `recordPane`, `walkAt`, the pane's hint, previous and next. Changed in both: the table of step 2,
`requestSend`. EN only: `saveItem`, `hbToMyItems`. ASCII punctuation; both plural sets in `hbSourceStayN`.

### Acceptance

1. `routes.json`, `tests/contracts.js` and `app/contracts` agree: exactly nine rows light `homebrew`, only
   `#/lists` lights `lists`, no other row changes. An unconfigured build draws three jobs, signed out four,
   signed in five. No page draws two tabs over its head.
2. **Case 150 with five jobs**: at 320x640 and 360x640, RU and EN, the bar is one row; each label is whole;
   each job is a target of 44x44 px or more; the five targets do not overlap. In the header at 761, 899,
   900 and 999 px the jobs, with «99+», end 8 px or more before the language switch.
3. **The 8px Gap Rule**: case 153 passes with the states and sizes of step 20, so no two boxed controls on
   touch stand closer than 8 px: the shared page's buttons, the one-row bar, «Все» beside «Фильтры», the
   dice, «Свой бросок» and «Настроить», the walk controls and «Закрыть», the owner's head and row icons.
   This holds on touch from 761 px too: 768x1024, 1024x768 and, for the filled pane, 1440x900.
4. «Мои предметы» and "My items" have no hit in `app/src`, `pages/`, `llms.txt`, `preview/`, `docs/specs`,
   `DESIGN.md` and `docs/fixtures/homebrew-file/README.md`, in a search that folds white space (each run of
   spaces and line breaks reads as one space; a scratchpad script). An own item with no source stands under «Без источника» on `/homebrew`, in the editor, the
   filter, the move sheet, the import and `/tables/homebrew`; on a shared list, in a relation line and on
   paper its mark is still «Хоумбрю».
5. `homebrewFile.test.ts` passes with no changed fixture: a file made before B3 imports the same, and an
   export holds no name of the default source. The one exception has its assertion: a file source named
   «Без источника» / "No source" that becomes a new source gets the suffix « 2».
6. At 844x390 and 932x430, RU and EN, scroll 0: the record page and the dialog show the name and
   «В список» in the window; the dock is one row; the picture stands beside the name; no focus lands under
   the dock; a toast ends above it. At 1180x720 and in the editor's preview nothing moves.
7. Both builds are within the budget. The configured total is 390 kB or less, each limit is the measured
   size, the decision file and the two tables state it.
8. At 360x640, 640x360 and 1180x720 each roll page, record, empty list and shared list has its one main
   action in the window (case 157). At 1180x720 the four names of `/roll/std` are in the window.
9. Before a roll `/roll/std` reads «Строка 1», after it «Бросок N»; a return after a roll shows the result
   with «Бросок N»; a part change on `/roll/vault_of_ages` starts at «Строка 1».
10. At 761 and 999 px `/roll/std` shows its results in two columns and at least as many names in the first
    screen as at 760 px. A lone result at 1180 px is 641 to 760 px wide with a 300 px picture.
11. No page head draws the pin. It works from «Ещё» on each page that had it; on `/roll/std` with no other
    pin it is not offered.
12. From an open `/s/player-token-1` at 360 px a request takes three presses (case 155): «Взять предметы», a
    row, «Сообщить, что беру». A GM link and the owner's own view keep their set.
13. At 360x640, 320x568 and 640x360 the selection bar is one row, at most 72 px, on each of its pages, also
    with a long price in bags; at 320 px the cell shows the count only and the total is the first, inert
    line of «Ещё»; from 341 px the total is in the cell, whole. No control is cut in RU or EN; «Все» above the rows ticks the drawn rows; «Снять выделение» is the last
    item of «Ещё» and returns the focus as today.
14. Signed out on a phone, «В список» in the bar's «Ещё» leads through the sign-in to the add sheet with the
    same ticks and counts.
15. «В список» of a record that a list holds draws the check, and its name says it; after a removal in the
    menu the plus is back.
16. The owner's list: at 1440 px the head spans the page and no field has a box at rest with a mouse; with
    `pointer: coarse` each has one. At 768 px the three actions are in the head. At 360 px the name has its
    own line and «Поделиться» is in the window. The share panel starts under the head.
17. Case 158 logs the three times at 4x CPU; the target is 500 ms. After the last step every row is in the
    page; an edited quantity on a list of 300 keeps its row and its focus.
18. Case 154, 1440x900: no row is open on arrival and no large picture loads; a press on row 1 fills the
    pane, the address does not change, Back leaves the table; next opens the next filtered row; the first
    and the last disable one control; a keyboard press moves the focus to the pane and Escape returns it.
    With rows ticked that Escape keeps every tick; with a menu open in the pane it closes the menu only.
19. Case 154, 360 and 1180 px: the same walk in the dialog; Back closes it in one press; the focus is then
    on the last record's row.
20. Case 156, 360x640: after a scroll of 3000 px on `/tables/eq_weapon` the search box, «Фильтры» and the
    current «Ранг N» are in the window; no Tab stop lands under them.
21. After a kind pick on `/search`, «Искать везде» from a table shows all kinds (B1-n6).
22. Each record name in a row, a list row and a tile draws in Source Serif 4 (`app/typo`).
23. Every `FIRST_SCREEN` row passes; the only raised exceptions are those that steps 5 and 9 name; the
    `/homebrew` exception at 900x720 is gone; an exception looser than 8 px goes down to its measure.
24. The specs, the decision files with both pointers, the index, the three `PRODUCT.md` rows and the
    questions in `review.prompt.md` exist (`derived`, `contracts` stages).
25. Every touched component test ends with `expectNoA11yViolations`; axe covers the open pane, the bar's
    open «Ещё» and a pressed row.

### Verification (targeted; one heavy command at a time)

1. At the end of each run ("Dispatch order"): `npx vitest run <the tests of the touched files>` with
   `VITEST_MAX_WORKERS=4`, then `npm run typecheck`. In parts a and c also
   `node --test tools/artwork/lib.test.mjs` (the art sizes). After step 2 also `node tests/run-all.js contracts,dataint` and the tests of
   `preview/api`. No full `check`, `check:built`, sweep, states or golden run on this host.
2. After part c one `npm run build:test`, then one call at a time: `node tests/app/states.js "--only=<n> ("`
   for 83, 97, 105, 129, 150, 152, 153, 154, 155, 156, 157, 158; `node tests/run-all.js app/contracts`;
   `node tests/run-all.js app/typo`.
3. `VITEST_MAX_WORKERS=4 rtk npm run check:fast` (Bash timeout 600000), `npm run build` with
   `npm run budget`, the configured line, the commit, the push.
4. The first CI run is red on purpose. Take the goldens from it (`.claude/README.md`, "CI credit"), sort the
   diff **by cause** with a script in the scratchpad (the fifth job, the names, the pin, the bar, the owner's
   head, the dice, the walk, the pane, the row DOM); a line with no cause is a finding. `/roll/bog_witch`
   and `/tables/bog_witch` are in the set. Fix each other red suite in the same commit.
5. `npm run screens`, `check:fast`, the second push, a green CI run. The review reads that tree.

Gate cost: two `check:fast` (about 25 min each here), one test build, about 14 local cases, two or three CI
runs (15 min each), one screens run: 2-2.5 h; a remediation cycle 0.75 h more. The plan review runs no
gate. The second review, after the release, reads the built app: about 1 h for the three agents, with
one more remediation cycle and release (0.75-1 h) if it finds a defect. No `check:db`.

### Risks and do-nots

- Do not store the pane, the walk, the rolls or a pressed offer. Do not put a record into the address.
- Do not change the key `hb`, a `book` field, `tools/share-card.mjs` or a file fixture for the rename.
- Do not restart `DrawShare` on a new array.
- The five labels at 320 px in EN take one row in a measured model with 2 px of side padding: "Homebrew" is
  65.4 px, the others 63.7 px. The columns are not exactly equal, so no check may ask for that. If the
  built bar wraps there, report it.
- `position: sticky` on `.searchrow` needs its parent to be `main`: a wrapper around it breaks it.
- The dock rule must not reach the editor's preview: check 1440x450 once.
- `CompactRow` and `TableRows` share the global flat-row rules: change both in one step, or case 98 fails.
- Case 106 counts cut descriptions at 1180 px; at 1440 px the rows are narrower beside the pane, so log it
  there: the pane shows the whole text.
- Fallback, only if the implementer reports that one pass cannot hold the batch: cut before steps 15 and
  16 (the pane and the walk), which then follow as B4 with their own review and release. The criterion is
  a review that cannot be held in one pass. The cost is one more gate set, about 2 h. The stat columns
  and case 128 then stay until B4. Case 154, acceptance 18 and 19, the pane and walk states, decision 7,
  The Detail Pane Rule and the walk and pane part of acceptance 3 (with their sizes in case 153) and 25
  move to B4 too. Steps 17-19 stay in B3.

## B5 - The owner's choices of the second review (implement-ready)

### Objective

Ship P1-P18 of `mocks/second-review.html` (owner, 2026-12-30: "yes to all including P18"). P19 is
"keep as is". Where the page differs from a report, the page wins. One batch, one implementer pass, one
commit. The one split, B4 against B5, is "no choice" against "the owner's choice"; the two ship in one
release after one review of both.

### Start condition and what B5 builds on

Start after B4 is committed. Read each file in its committed form; B4 has no section here (`reviews.md`,
rows "fixed B4" and "accepted B4").

| B4 item | B5 builds on it |
|---|---|
| O5 / S4-1, S4-2: the job signed out, the plate's lead | P6, P10 (the header links), P11 |
| S4-3: `/homebrew` searches as the tables do, `emptySearch` | P8 |
| S4-11: the placeholder «Найти предмет» | P9a |
| S3-7: `Empty` breaks a long word | P8, P13 |
| S3-3: the 340 px rule of `RecordCard` names the buttons only | P9b copies that form |
| S2-3: the sticky media block of `TablesPage` | P9i, P17 |
| S2-7, S2-8: `selFocus.ts` (`restAfter`, `barRest`) | P5, P15, P18 |
| S3-2: the refusal line inside `.ebar` | P2, P9e, P10 (same file) |
| S4-10, S4-15: the `dict.ts` edits | P12 |

### Scope

In: P1-P18. Out: P19; S1-8 (the grid switch takes about 1 s; it is not on the page, so it gets a DEBT
entry, step 19); a «В список» for the owner's ticks (S4-17); a new string, route, id, stored key,
migration or API change.

### Files

| File (in `app/src/`) | Items |
|---|---|
| `components/RequestsPanel.svelte`, `lib/requests.ts` | P1 |
| `components/Seg.svelte`, `HomebrewEditor.svelte` | P2, P3, P9e, P9g, P10 |
| `components/RecordCard.svelte`, `RecordPane.svelte` | P4 |
| `components/ListPage.svelte` | P5, P8, P9f, P10, P14, P15, P16, P18 |
| `components/TableNav.svelte`, `TablesPage.svelte` | P6, P9i, P17 |
| `components/Shell.svelte` | P7 |
| `components/Empty.svelte`, `SharedListPage.svelte`, `ListsPage.svelte`, `HomebrewPage.svelte`, `HomebrewSources.svelte`, `HomebrewCards.svelte` | P8, P9a, P10, P11, P13 |
| `components/ListFind.svelte`, `RollResult.svelte`, `NameField.svelte`, `AccountPage.svelte` | P9b, P9c, P9d, P9i |
| `components/PickRow.svelte` | P9h, P12, P16 |
| `components/TabBar.svelte` | P10 |
| `state/app.svelte.ts` | P11 |
| `components/ListRows.svelte`, `AddToList.svelte`, `lib/dict.ts` | P12 |
| `lib/icons.ts` | P16 |
| `tools/bundle-budget.mjs`, `.claude/README.md` ("The configured bundle budget") | step 19 |
| tests of each touched file, `tests/app/{states,inventory,sweep,typo}.js`, `snapshots/*`, `tests/e2e/flows.mjs` | step 20 |
| `docs/specs/{FEATURES,DEBT,COVERAGE,META}.md`, `DESIGN.md`, `docs/decisions/`, `docs/DECISIONS.md` | step 21 |

### Steps

Put each new CSS rule after the rules that it overrides.

1. **P1, the price of a short request.** `RequestsPanel`: the price cell is `-` when `took` is 0 (not in
   the list, or no stock), else «без цены» for a null price, else `priceText(l.price * took, ...)`. Give
   `requestTotal` the lines as `{ ...l, qty: Math.min(l.qty, stockOf(l.item) ?? 0) }`. `requestTotal`
   skips a line with `qty` 0, also in `unpriced`. The stored line and the price of the send do not change.

2. **P2, the trait and the range as grids.** `Seg` gets `grid?: boolean` (`class:grid`). The `choice`
   snippet of `HomebrewEditor` passes `grid={options.length > 4}` (trait 8, range 5, both sets). Change
   `.hbform :global(.seg)` to `.hbform :global(.seg:not(.grid))`.
   - Box form: `display: grid; gap: 8px; width: 100%; padding: 0; border: 0; background: none;
     border-radius: 0`; each button `justify-content: center; min-height: max(40px, var(--thumb));
     padding: 4px 2px; gap: 3px; letter-spacing: 0; line-height: 1.2; border: 1px solid var(--line);
     border-radius: var(--r-sm)`.
   - `@media (max-width: 600px), (min-width: 800px) and (max-width: 999px)`: each `.seg.grid` takes the box
     form, 2 columns `minmax(0, 1fr)`, `max-width: 360px`; an odd last button spans both.
   - `@media (min-width: 601px) and (max-width: 799px), (min-width: 1000px)`: `.seg.grid:has(> button:nth-child(7))`
     (the trait) takes the box form, 4 columns, `max-width: 720px`. The range keeps its track there.
     From 800 to 999 px the form is 392 px wide, so both take 2 columns.

3. **P3, one row for the language and the tier.** `Seg`, `@media (max-width: 600px)`:
   - selector `:global(:is(form, .cardform)) .seg:not(.grid, :has(> button:nth-child(3):last-child), :has(> button:nth-child(6)))`:
     `flex-wrap: nowrap`; its buttons `padding-inline: 6px; gap: 3px; letter-spacing: 0; line-height: 1.2`.
     Six options or more (a stored «Артефакт» or «Проклятый» tier) keep the wrap.
   - the three-part rule: `repeat(3, minmax(min-content, 1fr))` in place of `minmax(0, 1fr)` (S1-5).

4. **P9g, three equal parts from 1000 px.** `Seg`, `@media (min-width: 1000px)`:
   `:global(form .pairs) .seg:has(> button:nth-child(3):last-child)` takes `display: grid; width: 100%;
   grid-template-columns: repeat(3, minmax(min-content, 1fr))`; its buttons as in the three-part phone rule.

5. **P4, the pane's action row.** `RecordCard`, after `.card.dossier .cardpick`:
   `.card.dossier.slim .cardpick:not(:has(:global(.saveprompt))) { position: sticky; bottom: -16px;
   z-index: 1; padding: 8px 0 16px; margin-bottom: -16px; background: var(--surface) }`. An open sign-in
   prompt ends the stick, so a tall block never covers the pane. Against a focus under the row (WCAG
   2.4.11): `.rpane` gets `scroll-padding-bottom: 80px`, and the row's links and buttons
   `scroll-margin-bottom: -80px`.

6. **P5, P15, P16, P18: the owner's list.**
   - P5: both bar controls read `t.hbRemoveMember` («Убрать» / "Remove") in place of `t.del`.
   - P15: the label is `gmOnlyHide` while `tickedShown > 0 || !ticked.length`. The action does not change.
   - P16: «Поделиться» draws `share`. `icons.ts` gets `edit` (Material Icons edit, Apache 2.0, size 15:
     `M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z`);
     both «Изменить» of `PickRow` draw it.
   - P18: `pressPrint(ids = own.ids, qty = qtyById)`. The new «Печать» (icon `print`, `title`
     `t.printHint`, off with no tick or while `app.printing`) stands after «Цены» and before «Скопировать
     текст» in `actions`, and first in `more`. It passes `ticked` and
     `Object.fromEntries(ticked.map((id) => [id, takenOf(id)]))`, as the shared page prints the taken
     counts. The head «Печать» does not change.

7. **P6, the group signed out.** `TableNav`: `g.id !== 'hb' || !!app.env.cloud`.

8. **P17, no view switch over nothing.** `TablesPage`, narrow `PickerRow` only: draw `viewSwitch` while
   `table !== 'homebrew' || rows.length`.

9. **P11, no start-page pin where a sign-in is needed.** `app.pinOffered`: return false when
   `this.env.cloud`, `this.user === null` and the canonical address is `#/lists` or starts with
   `#/tables/homebrew`. An unread session (`undefined`) still offers it. `ListsPage` narrow head: draw the
   `MoreMenu` while `signedIn || app.pinOffered()`.

10. **P12, no sign-in notes.** `PickRow`: `second = toLists ? t.saveItemNoteList : ''`. Remove
    `newNote` of `ListRows` (prop, markup, the `.lnt` CSS), its use in `AddToList`, and the keys
    `needsSignIn` and `saveItemSignIn` in both languages. Each press still opens its prompt.

11. **P7, large text in the header.** `Shell`: the media query that hides `.brand-txt i` becomes
    `@media (max-width: 340px), (max-width: 21.25em)`. **The chosen condition:** an `em` of a media query
    is the reader's text size, so 340 px at 16 px becomes 425 px at 125% and 510 px at 150%. At the
    default size nothing changes. It also hides the word signed in, where it would fit; that is accepted.
    A container query is rejected: its containment would move the fixed account menu. At 320 px EN and
    150%, 5 px still do not fit (on the page; accepted). Comment the reason at the rule.

12. **P8, one "nothing found".** `Empty.children` becomes optional.
    - `HomebrewPage` items: the plate's one button is `variant="primary"`, normal size: «Сбросить фильтры»
      while a filter is picked, else «Очистить поиск» (`t.clearSearch`), which empties `homebrew/items`
      and focuses the search box.
    - `ListPage` and `SharedListPage`: `glyph="kindItem"`; «Сбросить всё» primary, normal size.
    - `/lists`, sources, sets and rule cards: `<Empty title={t.nothing} />`, no button.

13. **P13, P14.**
    - P13: `Empty`, `@media (max-height: 480px)`: `margin-top: 8px`.
    - P14: in the wide head, wrap `.lnotes` and `.lprices` in `<div class="lfoot">` (only while
      `!compactHead`). `.lfoot`: `grid-column: 1 / -1; grid-row: 3; display: flex; align-items: flex-start;
      gap: 24px`; `.lfoot > .lnotes { flex: 1 }`, `.lfoot > .lprices { flex: none }`. The two `.wide >`
      grid areas go. The mock's fixed 334 px is rejected: it fits the Russian price switch only.

14. **P9a, P9i, at narrow widths.**
    - `HomebrewPage`, `@media (max-width: 380px)` after its 760 px block, as `TablesPage`:
      `.tools :global(.btn.sm), .tools :global(button.selmode) { padding: 0 5px }` and `.grow` at
      `flex-basis: 112px; min-width: 112px`.
    - P9i: `TablesPage` 380 px block: the search input `padding: 0 5px`. `ListFind`, `@media (max-width: 340px)`:
      the same. If a placeholder is still cut at 320 px in RU, take 4 px on the two buttons of that row.

15. **P9b-P9f.**
    - `RollResult`, `@media (max-width: 340px)`: hide the first icon of `.resacts > .btn` and of
      `.resacts > .seldrop > .btn`, `padding-inline: 8px`. Name the buttons, never `svg` under `.seldrop`
      (S3-3). The "held" check goes with the icon there, as on the record dock; the name still says it.
    - `NameField`, `@media (max-width: 600px)`: `.row :global(input) { flex-basis: 100% }`.
    - `AccountPage`, `@media (max-width: 600px)`: `.confirm :global(.numrow > :first-child) { flex-basis: 100% }`.
    - `HomebrewEditor`, `@media (max-width: 340px)`: `.hbform { margin-inline: -2px }`.
    - `ListPage`, `@media (max-width: 440px)`: `.cfields { display: grid; grid-template-columns: repeat(2,
      max-content) }`, `.cfields .lrow-grip { grid-column: 3; grid-row: 1 / span 2 }`, and the field
      captions at `letter-spacing: 0.04em`.

16. **P9h, «Печать» in «Ещё» on a tablet.** `PickRow`: the flag is `app.band !== 'wide'` (761-999 px joins
    the phone). «Печать» and «Изменить» lead «Ещё», on the page and in the dialog. **Departure:** the page
    says "to about 900 px"; 761-999 px is the site's own band (The Two Breakpoints Rule), and an own item
    with «Изменить» still wraps above 900 px.

17. **P10, the targets.**
    - `ListPage`, `@media (pointer: coarse)`: `.lrow-ncell { width: 45px }`, and the «№» caption of `.lcap`
      takes the same width.
    - `TabBar`, `@media (min-width: 761px) and (pointer: coarse)`: `a { min-width: var(--thumb);
      justify-content: center }`.
    - `HomebrewEditor`: `.errlink { line-height: 24px }` (the named 24 px exception).
    - On `(max-width: 600px), (pointer: coarse)`: the rule card link `.url` (`HomebrewCards`) and
      «Открыть для правки» (`.ownline a`, `SharedListPage`) get `padding-block: 12px` with no line that
      moves (`margin-block: -12px` where the link is a box).

18. **Grep before the tests.** `git grep -nE "needsSignIn|saveItemSignIn|нужен вход|Сначала вход|Удалить \(" -- app tests docs/specs`.
    Each «Удалить (N)» of the owner's list becomes «Убрать (N)»; `/lists` and «Хоумбрю» keep «Удалить».

19. **Budget and debt.**
    - About 0.6 kB of room stood before B4. The rule (`.claude/README.md`, "The configured bundle
      budget"): a batch that passes a limit raises it in the same commit to the measured size rounded up
      to the next whole kB (the tool compares the unrounded size); past a ceiling (first load 250, total
      350 unconfigured and 390 configured, `data.js` 350) it stops and asks the owner. Limits before B4:
      209/313 and 213/373, so no ceiling is near. Measure both builds; write `bundle-budget.mjs`, the
      README table, `META.md` and the handoff.
    - `DEBT.md`, next free id: the grid switch of `/tables/eq_weapon` takes 0.8-1.3 s at 4x CPU against
      the 500 ms of `PRODUCT.md`; a first share of 24 rows is the untried fix.

20. **Tests.**
    - Component and unit tests, one assertion for each behavior: `requests.test.ts` (a line with `qty` 0),
      `requestsPanel.test.ts` (100 in place of 180, the `-` cell), `app.test.ts` (`pinOffered`: signed
      out, unread, signed in), `listPage.test.ts` (the print entries of the ticks with their taken counts,
      «Убрать (N)», «Скрыть от игроков (0)», the reset button), `pickRow.test.ts` (the `mid` band; no
      sign-in line), `homebrewPage.test.ts` (both reset buttons and the focus), `homebrewEditor.test.ts`
      (the trait and range groups have `grid`), the tests of `TableNav`, `TablesPage`, `ListsPage` and the
      add menu. Each touched component test ends with `expectNoA11yViolations`; axe covers the grid and
      the bar's «Ещё» with «Печать».
    - `tests/app/states.js`: extend 151 (the position field and the EN header links at 768 on touch, the
      24 px links), 154 (the pane's four controls stay inside the pane at 1440x789 before a scroll, with a
      weapon that has a tier ladder), 157 (the empty list at 640x360 with touch). New, at the next free
      numbers after B4's last: (a) the wraps: each row of acceptance 2, 3 and 9, RU and EN; (b) large
      text: CDP `Page.setFontSizes` (standard 24), signed out, `#/roll/std` at 360 and 390, RU and EN.
      A root style does not move a media query, so `app/typo`'s `LARGE_TEXT` cannot see P7.
    - `inventory.js`: a state for each plate of step 12 that has none, and for the record page at 768;
      correct each `why` with an old word. `flows.mjs`: the words of step 18.

21. **Specs and decision, in the same commit.**
    - `FEATURES.md`: "Tables and search" (the group at all times, the switch), "Lists" (Убрать, «Печать»
      of the ticks, the label with no tick, the share icon, the plates), "Account and browser lists" (the
      price and «Итого» of what is taken; no «нужен вход»), "Records" (the pane's row, `Ещё` to 999 px, no
      sign-in line), "Homebrew" (the plates, the grids, one row), "Chrome" (the pin, the brand line),
      rule 20 («Очистить поиск»).
    - `DESIGN.md`: "Segmented control", "The Phone-First Rule" (the 24 px editor links), "The Same Label
      Rule" (the roll result's icons up to 340 px), "The Dossier Rule", "The Detail Pane Rule", "Empty
      state", "Selection bar", "Navigation" (the brand line by text size).
    - `COVERAGE.md`: the cases.
    - `docs/decisions/`, one file: "A signed-out reader sees the Homebrew group, and no control announces
      a sign-in" (P6, P11, P12). It supersedes in part 2026-09-30, "Homebrew is first-class in the catalog
      pages" (the chip signed in only); write both pointers, then `node tools/decisions.js`. Rejected: the
      group hidden signed out; one note text on each control; a pin that opens a sign-in at each launch.

22. `npm run screens` once on the final tree; commit a changed picture.

### Standing checks

**Scale**

| State | What the screen shows | Proof |
|---|---|---|
| request: enough stock; short; item gone; all lines gone | asked sum; taken sum; `-`; no «Итого» | `requestsPanel.test.ts` |
| owner's list: 0, 1, 100 ticks; over 180 cards | «Печать» off; a set of the ticks; the cap toast | `listPage.test.ts`; the cap is `app.test.ts` |
| owner's bar, 360 px and 1180 px | one row, «Печать» in «Ещё»; up to two lines, nothing cut | 129, golden |
| editor: trait 8, range 5, tier 5, a stored 6th tier | grids; one row; the 6th wraps | case (a), golden |
| longest labels («Характеристика Заклинателя», «Без ранга», EN and RU) | two lines in the box, nothing cut, 320 px | case (a) |
| lists, sources, sets, cards, items: none found, long query | the plate; the word breaks inside it | golden, `unchanged` for empty and one |
| no own item, signed out or in | no view switch at any width | component test |
| pane at 1440x789, weapon with a ladder; prompt open | row at the pane's bottom; no stick with a prompt | 154 |
| header at 100%, 125%, 150%; 320-412 px | no sideways scroll (EN 320 at 150%: 5 px, accepted) | case (b) |
| record page 360, 761, 899, 999, 1000 px | one row of actions | case (a) |

Order of rows: unchanged. Primary action: unchanged on each page. Fold heights: the editor grows by up
to 70 px on a phone (on the page); `/homebrew` at 320 px starts 50 px higher; the owner's list at 1000 px
19 px higher. Sticky regions: the pane's row, inside the pane only. No popup changes its height.

**Error scenarios**

| Scenario | Behavior |
|---|---|
| Loading, failed read | unchanged; the view switch of the own table appears with the first item |
| «Печать» of ticks fails, offline or at the set limit | today's toast; the ticks stay |
| Own items not read at the press | today's `hbNotReady` |
| Another tab removes a ticked entry, or lowers the stock | it leaves the ticks; the printed count and the request's price follow |
| A requested item leaves the list | `-`, outside the total; accept and decline do not change |
| Signed out with `#/lists` pinned | the app opens at the sign-in; another start page replaces the pin (on the page) |
| Session unread | the pin is offered, as now |
| Stale tab, revert | nothing new is stored; old words only |

**Consistency**: one verb «Убрать» for a removal with undo (rows and bar), «Удалить» for a delete (rule
10); one "nothing found" shape, short pages with the title only; «Печать» before «Скопировать текст» in
each bar (the mock of P18 has the other order; the sibling order wins); `share` for «Поделиться» and
`link` for a copy; rule 20 for the two new presses (a print goes to `#main`, «Очистить поиск» to the
box). Departures: the owner's bar has no «В список» (S4-17); the range is a track from 601 px and the
trait a grid; the two links named «Хоумбрю» stay (P19).

**RU/EN parity**: no new string. Reused: `hbRemoveMember`, `clearSearch`, `resetAll`, `resetFilters`,
`print`, `gmOnlyHide`, `nothing`. Removed in both: `needsSignIn`, `saveItemSignIn`.

### Acceptance

1. P1: 9 asked of 5 in stock at 20 gold reads «Возьмут 5», 100 in the row and in «Итого»; a gone item
   reads `-` and is not in «без цены».
2. P2, P3, P9g: in the editor at 320, 360, 390 and 412 px, RU and EN, the trait and range are boxes in 2
   columns, 44 px high or more, 8 px apart, no label cut; language, tier and «Вид» are one row each. At
   1180 px the trait is 4 + 4, the range one row, «Хват» and «Тип урона» three equal parts. At 900 px both
   grids have 2 columns.
3. P9a-P9f, P9i: at the width that each names (320, 320, 390, 412, 320, EN 412, 320) no control stands
   alone on a line, and both placeholders are whole at 320 px in RU.
4. P4: at 1440x789 «В список» is inside the pane on arrival and takes a press; after a scroll of the pane
   each line is readable; a Tab to a link never stops under the row.
5. P5, P15, P18: the bar reads «Убрать (N)», «Скрыть от игроков (0)» with no tick, and «Печать» makes a
   set of the ticked entries only, with their taken counts, at 360 and 1180 px.
6. P6: signed out, the group «Хоумбрю» is in the tables' row and picker sheet, lit on its page.
7. P17: with no own item, the own table draws no view switch on a phone or a desktop.
8. P7: at 150% text, 360 and 390 px, signed out, RU and EN: no sideways scroll, «Войти» whole, the header
   one row. At the default size the word «Daggerheart» shows from 341 px, as before.
9. P9h: at 761, 899 and 999 px «Печать» and «Изменить» are in «Ещё» and the actions are one row; at
   1000 px they are buttons.
10. P8: each of the seven plates has the title «Ничего не найдено»; the search-page three have the glyph
    and a gold button; «Очистить поиск» empties the own search and keeps the focus on its box.
11. P10: on touch the position field is 44 px wide or more, the EN «Roll» and «Lists» too (761-899 px);
    each editor problem link is 24 px high or more; the two other links have a 44 px press area and no
    line moves.
12. P11, P12: signed out, `#/lists` draws no «Ещё», `#/tables/homebrew` offers no pin, and no control
    says that it needs a sign-in; each press still opens its prompt. Signed in, both pins are back.
13. P13: at 640x360 on touch the empty list's button ends above the job bar.
14. P14: at 1000x720 the rows of the owner's list start 19 px higher (303 or less), and the price switch
    overlaps nothing in RU and EN at 1000 and 1139 px.
15. P16: «Поделиться» of the owner's list draws the share icon; «Изменить» of an own item the pencil.
16. Both builds are within their limits; a raised limit is in the four places of step 19.
17. The DEBT entry, the decision file with both pointers, the index and the spec lines of step 21 exist.

### Verification (one heavy command at a time)

1. `VITEST_MAX_WORKERS=4 npx vitest run <the tests of the touched files>`, then `npm run typecheck`.
2. `npm run build:test`, then one call at a time: `node tests/app/states.js "--only=<n> ("` for 83, 105,
   129, 151, 152, 153, 154, 157 and the two new cases; `node tests/run-all.js app/contracts`;
   `node tests/run-all.js app/typo`.
3. `VITEST_MAX_WORKERS=4 rtk npm run check:fast` (Bash timeout 600000); `npm run build`, `npm run budget`,
   then the configured budget line.
4. Commit, push. The first CI run is red where goldens moved. Take them from it, sort the diff by item
   (P1, P5, P6, P8, P11, P12, P15, P17, P18, the `mid` record page); a line with no item is a finding.
5. `npm run screens`, `check:fast`, the second push, a green CI run. One review reads B4 and B5.

No `check:db`: nothing under `supabase/` or `tests/db/`. Gate cost: two `check:fast`, one test build,
about ten local cases, two CI runs, one screens run, one review: 1.5-2.5 h, plus 0.75 h for a remediation.

### Risks and do-nots

- Do not set `container-type` on an ancestor of the header menu (step 11).
- Do not hide `svg` under `.seldrop` or `.morewrap` as a whole: the open menu loses its marks (S3-3).
- `.seg.grid` and `.hbform :global(.seg)` must not fight: keep the `:not(.grid)` of step 2.
- Check the sign-in prompts in the pane (P4) and in the dock: one at a time, as now.
- Do not move «Печать» of the lists' or sets' heads; only `PickRow` and the owner's bar change.
- The ticks of the owner's list are page memory: a Back from the print page finds none. Accepted; the
  head «Печать» leaves the page too.
- Do not touch `issues/homebrew-links/` or add `mocks/` to git.

### Defaults taken while the owner is away (log them in chat)

The P7 condition (step 11); 761-999 px for P9h (step 16); P18 prints the taken counts, «Печать» before
«Скопировать текст»; a request line with nothing taken reads `-`; the range keeps its track from 601 px
except 800-999 px; the pin rule keeps the pin while the session is unread; the grip takes a third column
in P9f; a wrapper in place of the mock's margin for P14; S1-8 goes to `DEBT.md`.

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
| One name for own items (ia P2.3) | planned after all: B3 steps 1 and 2 (owner, 2026-12-25) |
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
- No route, id, file format or API answer changes. B2 changed the lit job of `/lists` and of the
  `/homebrew` routes in `docs/fixtures/urls/routes.json`; B3 gives the `/homebrew` routes their own job.

## Not checked

Real phones, iOS Safari, screen readers, real sign-in and paper. B1 and B2 change touch and history
behavior; the owner's own phone is the first real check after each release.
