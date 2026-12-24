# Study: visual design and hierarchy

This study judges hierarchy, density, type, color, use of space, imagery, consistency and identity.

DEGRADED: single-context (delegated read-only run). Method: impeccable `critique.md` and
`critique-rubric.md`. No production code, build, test or git write. Snapshot not saved.
Questions skipped: delegated run.

Paths: `shots/` is `C:/Users/Ignat/AppData/Local/Temp/claude/s/620465676432/scratchpad/shots/`.
`visual/` is the sibling directory `.../scratchpad/visual/`.

## Verdict

The product is calm, consistent and well built. It is not yet designed around what the person
reads: the roll result, the stat line, the item art and the list name. Almost all surfaces have
the same dark violet value, the same hairline and the same small type. Controls and navigation
are often as loud as content.

Design specificity: partly authored. The item art, the kind tags, the numbered badges and the
print card belong to this product. The screen shell (dark violet plates, pill chips, one gold
accent) can serve an unrelated catalog with no change.

Heuristics score: 28/40 (Good, at the low limit).

| # | Heuristic | Score | Next point |
|---|---|---|---|
| 1 | Visibility of system status | 3 | F2 |
| 2 | Match with the real world | 3 | F3 |
| 3 | User control and freedom | 3 | F14 |
| 4 | Consistency and standards | 2 | F1, F2, F13, F16 |
| 5 | Error prevention | 3 | F18 |
| 6 | Recognition rather than recall | 3 | F4, F11 |
| 7 | Flexibility and efficiency | 3 | F7 |
| 8 | Aesthetic and minimal design | 2 | F5, F8, F9, F10 |
| 9 | Error recovery | 3 | not judged in depth |
| 10 | Help and documentation | 3 | F4 |

Cognitive load: 3 failed items of 8 (moderate): visual hierarchy, minimal choices, single focus.

Detector: `detect --json app/src` returns no findings. URL scans of `/tables/core_item`,
`/roll/std` (390x844) and `/tables/eq_weapon` (1440x900) each report `hover-layout-shift` on
the skip link `a.skip`. This is a false positive: the link is out of the flow until focus.
No overlay was injected.

## What works

- Grid view. The art is the strongest asset and it reads well at 1920 (`visual/w-grid.png`).
- Record dialog and phone dock. One gold action, clear order, actions under the thumb
  (`visual/d-dialog.png`, `visual/m-dialog.png`).
- Compact list row at 360. It holds name, kind, price and quantity with no boxes
  (`shots/shared-player.ru.360x740.full.jpg`).

## Findings

Effort: S is less than one day, M is some days, L is a redesign batch.

### P1

**F1. Weapon and armor rows from 1440px have no gap between picture and text.** (S)
- Evidence: `visual/weap-1440.png`, `shots/tables-weapon.ru.1920x1080.jpg`. Measured gap: 0px
  at 1440 and 1920, 12px at 1180. The name touches the picture. The picture also sits further
  from the row edge than on other tables.
- Change: restore the 12px column gap in the `.row-main.cols` grid. Add the measurement to
  `tests/app/states.js` case 128.

**F2. The core roll page has no visible main action.** (M)
- Evidence: `shots/roll-std.ru.1180x720.jpg`, `.1920x1080.jpg`. The loudest element is the
  navigation pill "Обычные правила". The five dice, which make the roll, look like quiet list
  rows. Alternate tables, catalog and book modes have a gold "Бросить"
  (`shots/roll-alt.ru.1180x720.jpg`). The page also opens with "Бросок 1" and four cards that
  look like a real roll.
- Change: draw the dice as large buttons (two columns on desktop, 64px high, 19px die name)
  with a gold border and gold die glyph. Draw the mode pills as a neutral segmented control.
  Before the first press, label the result "Строка 1" (not "Бросок 1").

**F3. The record stat line gives all values the same weight.** (M)
- Evidence: `shots/record-weapon.ru.1920x1080.jpg`, `shots/roll-voa.ru.1920x1080.jpg`. Six
  equal grey chips. Damage, range and trait do not stand out. "Ранг 1" shows three times
  (meta line, chip, tier ladder). The chips look like filter controls.
- Change: a stat block with label above value. Damage is 23px; trait, range and burden are
  16px. Keep tier only in the tier ladder. For armor: thresholds and score large.

**F4. An empty owned list is a dead end.** (S)
- Evidence: `shots/list-gm1.ru.1180x720.jpg`, `.360x740.jpg`, `.1920x1080.jpg`. The page shows
  only "Добавить свой предмет", which is the rare path. The lists index empty state is good
  (`shots/list-empty-user.ru.1180x720.jpg`), so the two pages disagree.
- Change: an `Empty` plate with "Список пуст", a primary "Открыть таблицы" and plain "Поиск"
  and "Бросок". Move "Добавить свой предмет" below it. The sets tab has the same gap
  ("0 предметов" and no next step, `shots/homebrew-sets.ru.360x740.jpg`).

**F5. The owner list page is a form, not a list.** (M)
- Evidence: `visual/d-owner-list.png`. Each row has four bordered controls (quantity, price,
  note, more). Five visible rows show about 20 boxes and repeat the captions "КОЛ-ВО" and
  "ЦЕНА". The list name sits at the top right, so the eye starts at an empty search box.
- Change: put the list name and its actions in a full-width head above both columns. Draw
  quantity and price as borderless values that get a box on hover and focus. Put one caption
  row above the columns. Draw note and more as icon buttons with accessible names.
  This challenges "The Same Label Rule".

### P2

**F6. Wide screens stretch rows and leave reading pages empty.** (L)
- Evidence: `shots/tables.ru.1920x1080.jpg` (description lines of about 150 characters and a
  60px picture in a 1440px row), `shots/record-weapon.ru.1920x1080.jpg` and
  `shots/search.ru.1920x1080.jpg` (content sits left, large empty areas).
- Change: from 1440px use list and detail. Rows take about 760px, a sticky dossier takes the
  rest. Center the record page dossier.

**F7. The roll result list repeats heavy chrome.** (M)
- Evidence: `shots/roll-std.ru.360x740.full.jpg`. Four cards give twelve bordered buttons and
  three "ИЛИ" dividers. The buttons have the same weight as the cards.
- Change: put the actions inside the card foot as text buttons. Use one "ИЛИ" style line
  without a pill. On phone show "В список" plus "Ещё" (Share goes into "Ещё").

**F8. Too many navigation layers look alike.** (M)
- Evidence: `shots/tables-voa.ru.1180x720.jpg`, `shots/tables.ru.1180x720.jpg`. Job tabs, group
  pills, underlined tabs, view segments, filter chips and help buttons stack above the rows.
  A pill means group navigation, filter, toggle, language and the "ИЛИ" label.
- Change: group navigation becomes underlined tabs or a left rail from 1000px. Pills stay
  only for filters. The book picker becomes one titled select at the head.

**F9. Rare utilities take the page head.** (S)
- Evidence: `shots/roll-std.ru.1180x720.jpg`, `shots/search.ru.1180x720.jpg`. "Открывать при
  запуске" (a setting used about once) has a border and sits next to the title on most pages.
- Change: move the pin into the account menu or "Ещё" at all widths. Keep help as a text link.

**F10. The default table view wastes the art.** (M)
- Evidence: `shots/tables.ru.1180x720.jpg`, `.360x740.jpg`, `shots/tables-armor.ru.1180x720.jpg`.
  At 60px dark objects on dark wells are hard to identify, armor most of all.
- Change: 80px thumbnails from 761px, a lighter art well (`#1d1a27`) with a soft center light,
  and grid as the default for item and consumable tables.

**F11. The rules text is the faintest text on a row.** (S)
- Evidence: `shots/tables.ru.1920x1080.jpg`, `shots/tables-voa.ru.1180x720.jpg`. The text a GM
  reads aloud is muted and 13-14px. Stats are bold and muted, so two grey levels compete.
- Change: description in `--txt-soft` at 15px. Stats in `--txt` at 14px. Muted only for meta.

**F12. Landscape phone shows chrome or picture, not content.** (S)
- Evidence: `shots/record.ru.640x360.jpg` (the picture fills the screen, no name),
  `shots/roll-std.ru.640x360.jpg` (the first result starts near 300px of 360px).
- Change: for height under 481px put the record picture beside the text at 40% width, let the
  header scroll away from the start, and draw the dice in one row.

**F13. The editor heading is cut.** (S)
- Evidence: `shots/homebrew-edit.ru.360x740.jpg` shows "Топор Тлеющих Уг...". `DESIGN.md`,
  "The Whole Message Rule", says the heading above the name field shows the whole name.
- Change: put the back link on its own line and let the `h1` wrap.

**F14. The Share panel opens far from its button.** (S)
- Evidence: `visual/d-owner-share-menu.png`. The button is in the right panel. The panel opens
  in the left column and pushes all rows down. It stays open in selection mode
  (`visual/d-owner-select.png`).
- Change: use a popover at the button, or the `Sheet` that other modal tasks use.

**F15. Three-option segmented controls break into two rows on phone.** (S)
- Evidence: `shots/homebrew-edit.ru.360x740.jpg`, `shots/homebrew-new.ru.360x740.jpg`. The pill
  track becomes a box with a loose third option.
- Change: equal-width columns in one row, or a full-width stacked radio group.

### P3

**F16. Header height grows at 320px.** (S) `shots/roll-std.en.320x640.jpg`: brand, then
language and account, then jobs, about 150px of 640. The language switch is also louder than
the inactive jobs. Change: move language into the account menu up to 360px, or use a single
"RU/EN" text button.

**F17. The add-to-list popover covers the record name on phone.** (S) `visual/m-addmenu.png`.
Change: open it as a sheet up to 760px.

**F18. The search start plate does not align with the search row.** (S)
`shots/search.ru.1920x1080.jpg`: the box is 720px, the plate is 1440px, its text is centered.
Change: give the plate the width of the search row.

**F19. Destructive actions sit at the same level as daily actions.** (S)
`shots/homebrew-sets.ru.360x740.jpg`, `shots/homebrew-rules.ru.1180x720.jpg`: a red "Удалить"
is the most colorful object on the tab. Change: move it into "Ещё".

## Personas

- GM at a live session (laptop): F2 (where do I roll), F3 (damage lookup), F11.
- Player on a phone (Casey): the shared list is good. F12 in landscape, F17.
- First-time visitor (Jordan): F2, F4, F8.

## Usability standards: should they rise?

Yes, add four checks. They are cheap and each catches a finding above.

1. Each roll page and each empty state has one visible main action (F2, F4).
2. First-screen test also at 640x360, and the record name must be in it (F12).
3. No heading is cut at 320-390px (F13). `tests/app/typo.js` reads headings at 1180 only.
4. Picture to text gap of at least 8px in every row and width (F1).

## Alternative directions

### A. "Vault Index, lit" (recommended)

Keep the dark violet and the single gold. Add value contrast, hierarchy and art. Reason: the
art is painted on dark grounds and the table is often a dim room. Trade-off: the look stays
close to the current one and is less distinctive than B.

| Token | Now | Proposed |
|---|---|---|
| `--bg` | `#0e0c15` | `#0b0a10` |
| `--surface` | `#1a1626` | `#1b1727` |
| `--surface2` | `#221d31` | `#272139` |
| `--line` | `#312a45` | `#3a3353` |
| `--muted` | `#9b93b3` | `#b1aac7` |
| `--art-well` | `#0a0810` | `#1d1a27` |

- Type: add a display face for `h1` and record names, Source Serif 4 Variable 600 (self-hosted,
  Cyrillic). Sizes 28 (record), 23 (page), 18 (card). Source Sans 3 for all else.
- Surfaces: rows are flat with dividers. Plates only for panels, cards and dialogs.
- Gold: main action and current page. Group navigation uses a gold underline, not a fill.
- Roll: left rail with five large dice buttons. Right: a 2x2 result grid, art 4:3 on top,
  actions in the card foot. Phone: dice fixed at the bottom in one row, results above.
- Tables: from 1000px a left rail for groups and books with filters below. From 1440px rows
  plus a dossier pane.
- Record: centered dossier, stat block (F3), one gold "В список".
- Owner list: full-width head (name, count, total, Share, Print, Roll), then a column table.

### B. "Card table" (radical)

A warm light theme that matches the printed card: screen and paper become one product.

- Tokens: `--bg #f2ede2`, `--surface #fffdf8`, `--line #d8cdb6`, `--txt #1e1828`,
  `--muted #5c5470`, gold fill `#d8ab5e` with `#1a1206` text, link `#76500f`.
- Kind hues darkened for the light ground: item `#3d52b8`, consumable `#45691c`, weapon
  `#9a4a24`, secondary `#963a68`, armor `#136b66`. Measure contrast before use.
- Art stays in dark wells, so no art change. Display serif as in A.
- Key screens: the roll result is a hand of cards in card proportion; grid tiles are small
  cards; the list is a parchment ledger with ruled rows.
- Cost: every golden, the share cards, the contrast checks and the icons. A dim game room
  gets a bright screen, so it needs a dark theme too. That doubles the visual test matrix.

Recommendation: A. Choose B only if the owner wants a distinct brand more than low cost.

## Challenged decisions (proposals only)

| Rule | Recorded reason | Why change |
|---|---|---|
| Seal Rule and Roll Page Rule: a die is plain (`DESIGN.md`) | a die is an action, gold marks a choice | the main action is invisible on the core roll (F2) |
| Seal Rule: the current place takes a gold fill | one mark for "you are here" | navigation outshines actions; use an underline |
| Head Order Rule: the pin is in the page head | one head order on all pages | a rare setting takes prime space (F9) |
| The Same Label Rule | a control is never only an icon where its label fits | ten rows repeat the same two words (F5) |
| Stat Columns only from 1440px; stat sentence elsewhere | columns need width | the sentence is hard to scan (F3, F11); use two or three short columns from 1000px |
| Row Text Rule: no measure on rows | a 70ch cap left 54% of a row empty | long lines (F6); a detail pane fixes both |
| The Ten Steps Rule | a locked scale stops drift | no display step for a record name; add 28px |
| Local Font Rule and "one family" | no third-party request, same print on all machines | a second self-hosted face keeps both and adds identity |
| First-Screen Rule viewports | 360x640 and 1180x720 are the main use | landscape phone is not covered (F12) |
| Proposed rule "The Detail Pane" from 1600px | a direction, not yet accepted | accept it from 1440px, the width of the column |

No product law in `CLAUDE.md` needs a change. No `DEBT.md` entry is reported as new.

## What I could not check

- Real devices, touch feel, hover states, motion, 200% zoom, forced colors.
- Real sign-in, server errors, loading states, toasts, the crop dialog, import flows.
- Paper print. The print page was judged on screen only.
- Contrast ratios over art and over the card fade. No new contrast measurement was made.
- Not all 666 shots. Widths 360, 1180 and 1920 were read for the main routes; 320, 600-1000,
  1440 and 640x360 were sampled. English was sampled only.
