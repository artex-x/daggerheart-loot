# Responsive, touch and print study

This study checks every route at every supported width, touch and mobile use,
and print. It changes no code.

## Verdict

The layout is stable. No route at any tested width scrolls sideways. The print
output is correct. The weak points are these:

- The thumb size follows the window width, not the input. A tablet or a phone
  in landscape gets 26-32px controls.
- Short windows (640x360, 667x375) have no design. The header, the pictures and
  the bars take most of the height.
- On a phone, the record page puts its actions below the first screen.
- From 761px, the editor has no Save control in reach.

Raise the usability standard in three points (see "Standards").

## Method and evidence

- `shots/` and `metrics.json` (RU at 12 sizes; EN at 320, 360, 768, 1180).
- Contact sheets, one per route and language:
  `<scratchpad>/responsive/<route>.<lang>.jpg`.
- Headless Chromium against the test build for dialogs, sheets, menus, the
  selection bar, landscape, short windows, edge widths and print PDF.
- `<scratchpad>` is
  `C:/Users/Ignat/AppData/Local/Temp/claude/s/620465676432/scratchpad`.

## Coverage

`ok` = no finding. An R number points to "Findings". All cells were viewed.

| Route | 320 | 360-390 | 600-760 | 761-999 | 1000-1180 | 1440-1920 | 640x360 |
|---|---|---|---|---|---|---|---|
| /roll/std, alt | R4 | ok | R1 (601+) | R1 R7 | ok | ok | R1 R2 |
| /roll/catalog, voa, mwt | R4 | ok | R1 | R1 R7 | R13 | R13 | R2 |
| /tables, alt, voa, armor, weapon, filtered | R4 R8 | R8 | R1 R8 | R1 | ok | R13 (weapon) | R2 |
| /tables/homebrew | R4 | ok | R1 | R1 | ok | ok | R2 |
| /search | R4 | R12 | R1 | R1 | ok | ok | R2 |
| /i/ (item, weapon), /h/ | R3 R4 | R3 | R3 | R1 | ok | ok | R2 R3 |
| /lists (out, gm, empty) | R4 | ok | R1 | R1 | ok | ok | ok |
| /lists/<id> (filled, empty) | R4 R9 | R9 | R1 R9 R10 | R1 R15 | R14 | R14 | R2 |
| /s/ (player, gm, dead) | R4 R9 | R9 | R1 R9 | R1 | ok | ok | R2 |
| /p/ (signed in, out) | R4 R11 | R11 | R11 | ok | ok | ok | R2 |
| /account (out, in) | R4 | ok | R1 | R1 | ok | ok | ok |
| /connect | R4 | ok | ok | R1 | ok | ok | R2 |
| /homebrew (items, many, out, sets, sources, rules) | R4 | ok | R1 | R1 | ok | ok | R2 |
| /homebrew/new, edit | R4 R16 | R16 | R1 | R1 R6 | R6 | R6 | R2 R6 |
| Not found | ok | ok | ok | ok | ok | ok | ok |
| Record dialog, filter and table sheets | ok, R17 | ok, R17 | ok | R1 | R1 | R1 | R2 |
| Selection bar | R5 | R5 | ok | ok | ok | ok | R2 R5 |

## Findings

No P0.

### P1

**R1. Touch devices above 600px get small targets.** Effort M.

- Widths: 601 and wider with touch. This includes 640x360, 844x390, 768x1024
  and 1024x768.
- Evidence: `--thumb: 40px` is inside `max-width: 600px` (`tokens.css`). With
  touch emulation, `/roll/std` has 6 controls under 40px at 600px and 28 at
  601px. 15 of them are under 32px. The rank buttons of an item are 26x26.
  Header controls are 30-31px. The list page at 1024x768 has 68 controls under
  40px.
- Proposal: set the thumb size on `(max-width: 600px), (any-pointer: coarse)`.
  Keep the dense layout for a mouse only. The controls pass WCAG 2.5.8 (24px),
  but not the project's own thumb size.

**R2. Short windows have no layout.** Effort M.

- Sizes: 640x360, 667x375, and each phone in landscape up to 760px.
- `/i/q1` at 640x360 and 667x375: the first screen shows the header and a part
  of the picture. It shows no name and no action.
- Record dialog at 640x360: the actions are at y=463 to 563 in a 360px window.
- Selection bar at 640x360: 123px bar plus 105px header = 63% of the height.
- Print page: a 60px dock and the header leave a narrow strip of the first card.
- Filter sheet: head and foot leave about 100px for the chips.
- Proposal: add one height query (`max-height: 480px`) to the shell. In it,
  hide the header on scroll at all widths, draw the record picture beside the
  text from 560px of width, and draw the selection bar and the dialog dock as
  one row.

**R3. The record page hides its actions on a phone and a small tablet.**
Effort M.

- Sizes: 320x640, 360x640, 360x740, 600x900, 760x900.
- Evidence: a 4:3 picture uses the full width. At 360x640 the actions start
  below the screen. At 760x900 the picture is about 550px high and "В список"
  is below the screen.
- A shared item link is the player's entry point. The dialog has a dock; the
  page has none.
- Proposal: on the page up to 760px, use the same bottom dock as the dialog,
  and limit the picture to 40dvh. From 560px, draw picture and text in two
  columns.

### P2

**R4. At 320px the header has three rows (152px).** Effort S.

- Evidence: `metrics.json` `mainTop` is 152 at 320 and 110 at 360. Language and
  account wrap under the brand. 152 of 640 is 24%.
- Related wraps at 320: the "Ещё" button of a roll card takes its own line;
  "Выбрать" takes its own line on tables and "Мои предметы".
- `/s/<gm>` primary content starts at 397px of 640 (62%).
- Proposal: under 360px, hide the second brand line and draw the language
  switch as one button, or move it into the account menu.

**R5. The selection bar is 179px on a phone.** Effort M.

- Sizes: 320x640, 360x640: 28% of the height, in three rows plus a count row.
- Proposal: one row: count, gold "В список", "Ещё" (print, copy text, clear).
  Put "Все" in the row above the results. This gives about 100px of content.

**R6. The editor has no Save control in reach from 761px.** Effort M.

- Sizes: 761 and wider; also each height under 481px.
- Evidence: on `/homebrew/new` at 761, 768, 999 and 1000, "Сохранить" is at
  y=1162. The edit page is about 3000px high at 761. Up to 760px a sticky bar
  holds Save.
- At 761-998 the preview toggle is at y=1249, below the form. There is no
  "Предпросмотр" control as on a phone.
- Proposal: keep the sticky action bar at all widths. From 761px, keep the
  "Предпросмотр" button until the preview column starts.

**R7. The roll page gives less at 761-999px than at 760px.** Effort M.

- Evidence: at 760x900, `/roll/std` shows four results in two columns. At
  761x900 it shows three, in one column of about 370px beside a 320px pane.
  `/roll/catalog` at 761 and 768 draws a tall, narrow text column.
- Proposal: keep the one-column control layout (dice in a row, results in two
  columns) up to 999px. Start the side pane at 1000px.

**R8. Long tables lose search, filters and position on a phone.** Effort M.

- Evidence: weapons at 360px are 84555px high (about 130 screens). After a
  scroll down, the header hides and the search row is off screen. A scroll up
  returns only the header.
- Proposal: make a compact sticky row (search, "Фильтры", current rank) that
  follows the header. Add a rank jump to it.

**R9. The player's list cuts the stat line and the description.** Effort S.

- Sizes: 320-390 (RU), 320-360 (EN) on `/s/` and `/lists/<id>`.
- Evidence: "d8 физ · Вплотную · Одноручное · Проворн..." loses the trait.
- Proposal: let the stat line take two lines. Keep the one-line clamp for prose.

**R10. No left and right safe area, except in the selection bar.** Effort S.

- Evidence (code only): `index.html` sets `viewport-fit=cover`.
  `safe-area-inset-left` is used only in `SelectionBar.svelte`. The page gutter
  is 16px. A notch in landscape is wider than that.
- Proposal: `--wrap: min(1440px, 100% - 32px - env(safe-area-inset-left) -
  env(safe-area-inset-right))`, plus the same insets on the header. Check on a
  real iPhone.

**R11. The phone print page does not show the sheet.** Effort M.

- Sizes: up to 760px.
- Evidence: the preview is one card per row (4834px for nine cards at 360px).
  The paper instruction ("Печатайте на A4, масштаб 100 %") is at y=4495, after
  all cards. No width shows the number of sheets.
- Proposal: put the instruction and "9 карточек, 1 лист" above the first card.
  Offer a small sheet view as an option.

### P3

- **R12.** With a focused field at 360x360 (keyboard height simulated), the
  111px header stays. On `/search` about one result is visible. Proposal: hide
  the header while a text field has focus and the window is short. Effort S.
- **R13.** At 1440-1920 the weapon rows spread five stat columns across 1100px,
  and the eye loses the line. The single roll card stays about 320px wide with
  an empty area beside it (from 1180). Proposal: limit the row's column block
  and use the row face or a larger card for one result. Effort S.
- **R14.** An empty list shows only "Добавить свой предмет", with no
  explanation and no link to tables or roll. From 1000px the list name is in the
  right column, so the page starts without a title at the left. Effort S.
- **R15.** At 761-999 (tablet) the owner's list puts "Поделиться", "Печать" and
  "Бросить по списку" in "Ещё", although the row has about 400px free.
  Effort S.
- **R16.** At 320-360 the editor cuts the item name in the `h1`, and the third
  option of a segmented control wraps alone. Effort S.
- **R17.** "Закрыть" of a bottom sheet is at the top (y=109 of 640 for
  filters). `Sheet.svelte` has no swipe handler. The footer button helps in the
  filter sheet only. Effort S.
- **R18.** A browser print of `/s/<token>` is readable, but it prints "Сохранить
  себе", search, "Фильтры" and "Выбрать", and the player note is faint. Hide
  controls in print and print the notes in black. Effort S.

## Print results

| Case | Result |
|---|---|
| 9 cards, color, 63x88, from a 360 and a 1180 window | 1 A4 page, 3x3, same output |
| Black and white, compact 44x63 | 1 A4 page, four columns, card size correct |
| `/s/` by browser print | 1 page, readable (R18) |
| `/tables/eq_weapon` by browser print | 61 pages; not a product flow |

## Standards

Raise these three:

1. The thumb size (40px) applies to each touch input, at all widths.
2. The First-Screen Rule also checks 640x360, and it includes the primary
   action on `/i/` and `/h/`, not only the content.
3. The First-Screen Rule also checks 320x640 with a header budget of 112px.

Add a sweep case for each in `tests/app/`.

## Redesign ideas

1. **Bottom navigation up to 760px and in short windows.** It replaces the
   second header row. The header becomes one 52px row (brand, account). Roll,
   Tables and Search go to the thumb zone. The selection bar and the dock take
   its place while they are open. Effort L.
2. **One action dock for all record surfaces on touch** (page, dialog, roll
   result). It replaces the wrapped button rows. Effort M.
3. **Sticky context row on long surfaces**: table name, search, filter count,
   rank jump. Effort M.
4. **Master-detail from 1000px on tables and search**: rows at the left, the
   dossier at the right in place of the dialog. It uses the width that R13
   reports. Effort L.
5. **Container queries for the roll results**, so that the column count follows
   the free width and not the window. It removes the 760/761 step. Effort M.

## Challenged decisions

Proposals only. The owner decides.

| Rule | Recorded reason | Why change |
|---|---|---|
| The Phone-First Rule: thumb size up to 600px (owner, 2026-11-05) | Players use a phone; Android and Apple touch guidance | The same guidance is about touch, not width. Tablets and landscape phones are touch devices (R1). |
| The Two Breakpoints Rule: "Do not add another system breakpoint" | A small and predictable system | It has no height axis. Short windows need one shared query, not per-component patches (R2). |
| The Dossier Rule: the dock is not sticky under 481px of height | Two button rows take almost half of the height | One compact row solves the cost. Now the actions are off screen (R2). |
| The Dossier Rule: the page has no dock; the picture is 4:3 full width | The page and the dialog are one dossier | The page does not match the dialog on a phone (R3). |
| Header holds the three jobs; The Hidden Header Rule | A phone reader needs the rows more than the jobs | Bottom navigation gives both (idea 1). |
| The Roll Page Rule: control pane from 761px | One layout for all roll pages | 761-999 shows less than 760 (R7). |
| The First-Screen Rule checks 360x640 and 1180x720 | Representative sizes | 320 is a supported width, and landscape is common (R2, R4). |

## Not checked

- No physical device. No iOS Safari, Firefox or Samsung Internet.
- Touch gestures (drag, scroll across controls, swipe) were not tested.
  Emulation shows sizes and layout only.
- The on-screen keyboard was simulated by a short window. A real keyboard can
  move fixed bars in another way.
- The notch insets (R10) are a code finding.
- Paper output, printer margins and card fit were not checked on paper.
- EN was viewed only at 320, 360, 768 and 1180.
- Toasts, the crop dialog, the add sheet, confirm dialogs, request flows and
  the `large` editor preview controls were not opened in this study.
