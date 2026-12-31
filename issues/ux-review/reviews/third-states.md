# Third review - states, wraps and consistency (ux-review, agent C)

Verdict: fix-then-close, with no blocker. The S3 findings are closed, except one link of the kind of S3-8
(T3-7). The S4 findings are closed, or left by the owner's choice. The empty, loading, failed and offline states
hold. The new defects are in the look of the segmented controls, and two of them come from B5 (T3-1, T3-2).
Most fixes are CSS. T3-1 and T3-2 share one fix that removes two rules, so it should need no new room.

Reviewed: the released build at `http://127.0.0.1:52352`, headless Chrome through `tests/app/driver.js`. Each
defect was reproduced. "Checked" on a fix means a rule injected into the page, not a change of the code. Scripts and
screenshots: `C:\Users\Ignat\AppData\Local\Temp\claude\s\260831353450\scratchpad\third-c`.

| Id | Severity | Kind | Size | Defect |
|---|---|---|---|---|
| T3-1 | risk | defect, from B5 | from 1000 px, mouse | The labels of «Тип урона» and «Хват» stand at the left of their parts |
| T3-2 | risk | defect, half from B5 | «Дистанция» 601-799 and from 1000 px; «Сколько» all | Two tracks are far wider than their options |
| T3-3 | risk | defect | RU, about 1016-1100 px and 673-727 px | «Ещё» stands alone under each roll result |
| T3-4 | risk | defect | touch, up to 360 px and from 1000 px | The steppers of the two duality dice are 34-38 px wide |
| T3-5 | nit | defect | RU, 320-390 px | The note switch of a list row has two lines in each option |
| T3-6 | nit | defect, from B5 | 600 px, 800-999 px | The grids stop at 360 px beside controls that fill the form |
| T3-7 | nit | defect | touch | The link of a rule card on a record is 29 px high |
| T3-8 | nit | defect | RU, 320 px | A long name leaves its row in the selection mode |
| T3-9 | nit | defect | all | «Ещё» of a source does not name the source |
| T3-10 | nit | owner choice | all | The editor's tracks have square corners, all other tracks are pills |
| T3-11 | nit | owner choice | up to 760 px | The filter sheet of `/search` says «Показать 0» before a search |
| T3-12 | nit | owner choice | all | «Нечего бросать» has no glyph and a small plain button |

## Defects

### T3-1 - labels at the left of equal parts

- Steps: a mouse, 1180x800, as `gm1`, `/homebrew/hb_emberaxeaaaaaaaa`, «Характеристики». Screenshot
  `shots/j1.png`: now at the left, with the fix at the right.
- Expected: each label in the middle of its part, as on a phone and at 1024 px with touch.
- Actual: «Оба» touches the pressed «Магический», and 77 px stay free after it. The label is off the middle by half
  of the difference between its free sides:

  | Width | «Тип урона», difference | «Хват», difference |
  |---|---|---|
  | 1000 | 6, 0, 56 px | 9, 0, 0 px |
  | 1180 | 27, 9, 77 px | 26, 16, 0 px |
  | 1440, 1920 | 31, 13, 81 px | 30, 20, 0 px |

  EN is the same: 57, 52 and 77 px at 1440 px. «Тип урона» of the second set uses the same component.
- Cause: P9g made equal columns from 1000 px. `justify-content: center` of `Seg.svelte` stands only in the block for
  600 px and touch.
- Smallest fix: move `justify-content: center` to the base rule `.seg button`. Checked at 1000, 1180 and 1920 px.
- Test: case 160 reads the free sides of each label at 1180 px with a mouse.

### T3-2 - a track much wider than its options

- Steps: (a) the same form at 768 and 1180 px, «Дистанция». (b) `/roll/catalog`, «Настроить», «Сколько».
- Expected: the track ends after its last option, as «Ранг», «Класс», the view switch and the prices do.
- Actual: the track fills the column and its right part is empty. It reads as a place for more options.

  | Control | Width: track, empty part |
  |---|---|
  | «Дистанция» | 768: 698, 239. 1000: 557, 106. 1180: 657, 206. 1920: 682, 231 |
  | «Range» (EN) | 768: 698, 327. 1920: 682, 319 |
  | «Сколько» | 360: 290, 105. 768: 698, 513. 900: 815, 632. From 1000: 282, 99 |

  «Дистанция» also has round ends there, while the other tracks of the form have square ones.
- Cause: B5 changed `.hbform :global(.seg)` to `.seg:not(.grid)`, so «Дистанция» lost `fit-content` and the corner.
  «Сколько» never had a width; it is older than this task.
- Smallest fix: `width: fit-content; max-width: 100%` in the base `.seg` of `Seg.svelte`. Then delete the same two
  lines from `CardForm.svelte` and `HomebrewEditor.svelte`. The grid and the three-part rules keep their
  `width: 100%`, because they are more specific. Checked with T3-1 at seven widths from 360 to 1920 px: the editor,
  the set form, the catalog roll, the account, the tables, the print page and a list. Only the two controls change:
  «Дистанция» is 455 px and «Сколько» 187 px. The square corner of «Дистанция» needs its own rule, or T3-10.

### T3-3 - «Ещё» alone under a roll result

- Steps: Russian, 1024x768 with touch, `/roll/std`. The same on `/roll/alt`, and on `/roll/catalog` with three items.
- Expected: one line of actions, as in EN and at the other widths.
- Actual: «Ещё» takes a second line in each of the cards. This is the class of O3. A tablet on its side has 1024 px.

  | Page | Touch | Mouse |
  |---|---|---|
  | `/roll/std`, `/roll/alt` | 1016-1084 px | 1032-1100 px |
  | `/roll/catalog`, two columns | 673-709 and 1016-1052 px | 691-727 and 1032-1068 px |

- Cause: a card of two columns has 288 to 328 px there, less than a 360 px phone gives, and all icons stay.
- Smallest fix: the 359 px block of `RollResult.svelte` (no first icon, 8 px at the sides) also for
  `(min-width: 601px) and (max-width: 760px), (min-width: 1000px) and (max-width: 1120px)`. Checked with the icon of
  «Ещё» also off: no wrap at any scanned width, touch and mouse. The first line of the media query is the only change
  if the icon of «Ещё» can stay; that form was not checked. `DESIGN.md`, "The Dossier Rule" and "The Same Label Rule",
  name the 359 px.
- Test: case 160 or its sibling, `/roll/std` and `/roll/catalog` at 1024 px with touch, in Russian.

### T3-4 - narrow steppers of the duality dice

- Steps: touch, `/roll/alt`; up to 760 px press «Настроить».
- Expected: 44 px in each direction ("The Phone-First Rule"), as the other steppers.
- Actual: «-» and «+» are 33.8 px wide at 320, 38.4 at 360 and 37.5 at 1000, 1024, 1180 and 1366 px. They are 46 px
  high. RU and EN. The buttons shrink, because the two boxes share the row.
- Smallest fix: `flex: none` for `button` in `NumberField.svelte`. Checked: 44 px at 320, 360 and 1024 px, and no other
  control under the floor at 360 and 1024. The value keeps 50 px at 360 and 46 px at 1024. At 320 px it keeps 30 px,
  so the field is narrower than 44 px there; two digits need about 23 px. Accept that, because the buttons are pressed
  more often.
- The rule is older than B5. The sweep does not see it: it presses no «Настроить» there and has no touch run of the
  alternate page from 1000 px (from my scan; I did not read each case).

### T3-5 - the note switch of a list row

- Steps: Russian, 360x760, as `gm1`, the list «Лавка кузнеца», unfold row 1 or 2, «Заметка».
- Actual: «Для / игроков» and «Только для / мастера», 60 px high, at 320, 360 and 390 px. One line at 412 px and in EN.
  The second review accepted it at 320 px only. The same switch in the list's head has one line at 360 px.
- Smallest fix: give the compact rule of forms in `Seg.svelte` (6 px at the sides, 3 px of gap, no tracking) to `.narea`
  too. Checked: 46 px and one line at 360, 390 and 412 px; at 320 px two lines in 49 px.

### T3-6 - two right edges in one form

- Steps: the editor at 600, 820 and 900 px.
- Actual: «Характеристика» and «Дистанция» are 360 px wide. «Хват» and «Тип» under and over them are 530 px at 600
  and 392 px at 820 px, so the right edges differ by 170 and 32 px. At 900 px the form has 457 px.
- Smallest fix: delete `max-width: 360px` in the two-column block of `Seg.svelte`. Checked at 600 and 900 px: both
  grids fill the form.
- If the owner prefers narrow boxes at 600 px, keep it. That is the only reason for the limit.

### T3-7 - the link of a rule card

- Steps: 390 px, `/i/mw9` or `/i/lr6`, open the rule card. The same at 768 px with touch, and on `/i/bw18`.
- Actual: «daggerheart.su» is 100 x 29 px. The same link of an own rule card on `/homebrew/rules` has 44 px since B5
  (S3-8), so one kind has two sizes.
- Smallest fix: `padding: 12px 9px` for `.refs details > a` in `RecordCard.svelte`, up to 600 px and on touch. Checked
  at 390 px.

### T3-8 - a long name in the selection mode

- Steps: Russian, 320 px, `/search`, «меч», «Выбрать».
- Actual: «Меч-Разрушитель» passes its row by 19 px and the window by 3 px, so its last letter is cut. Three more names
  pass the row by 4 to 14 px. The same for two names on `/tables/dragons_vault` and two on `/tables/core_consumable`,
  where the row of «Зелье Сосредоточенности» is drawn 5 px to the left of its neighbors (`shots/s320.png`).
  Nothing at 340 px and up, nor out of the selection.
- Smallest fix: `overflow-wrap: anywhere` for `.rname` in `RowMain.svelte`. Checked: no name leaves its row.

### T3-9 - «Ещё» with no name of its source

- Steps: `/homebrew/sources` as `gm1`, read the name of «Ещё» in a source's row.
- Actual: «Ещё», once for each source and once in the head. A list card says «Ещё: Лавка кузнеца», a set or rule card
  «Ещё: Клеймо Ольхи», a roll result «Ещё: <предмет>». A screen reader cannot tell the sources apart.
- Smallest fix: `label={t.moreOf.replace('%s', () => ...)}` with the source's name on `MoreMenu` in
  `HomebrewSources.svelte`. The string exists. The goldens of the sources move.

## Owner choices

### T3-10 - the corner of the editor's tracks

- Now: in the item editor the tracks have 9 px corners with a round pressed pill inside. In the set and rule forms,
  the account, the roll, the tables, the lists and the header the track is a pill. Two of them stand on one screen:
  «Класс» in the form and «На экране | На печати» beside it. `DESIGN.md` says "a pill track".
- The square corner was for a track that wraps. After O2 and O7 only the tier with the stored «Артефакт» still wraps.
- Recommended: take the pill everywhere: delete `border-radius` in `HomebrewEditor.svelte`. It also ends the
  odd corner of «Дистанция» in T3-2, and with T3-2 the rule keeps `flex-wrap` alone. Trade-off: that one six-option
  tier has a round track with two rows on a phone.

### T3-11 - «Показать 0»

- Now: 390 px, `/search` with an empty box, «Фильтры»: the gold button says «Показать 0», while «Все» is on. The reader
  has not searched, so 0 reads as "nothing exists".
- Recommended: with no query, «Готово» in place of «Показать 0». Trade-off: one more condition in `FilterPanel.svelte`.
  If the bundle has no room, leave it.

### T3-12 - the plate «Нечего бросать»

- Now: `/roll/catalog` with «Проклятые предметы» and «Core»: a plate with no glyph and a small plain «Изменить, что
  бросить». The five nothing-found plates of P8 have the glyph and a gold button.
- Recommended: keep it, and name it as a departure in `DESIGN.md`, "Empty state": it is a roll, not a search, and the
  gold of the page is «Бросить». Add the glyph only if the owner wants one look.

## The S3 and S4 findings

| Id | Result | Proof in this round |
|---|---|---|
| S3-1 | closed | 390, 1180: Enter on «Отмена» closes the form, nothing is made, the focus is on «Новый источник» |
| S3-2 | closed | The limit of 100: the message at 675-738 of 800 px and 815-836 of 900 px. Offline at 360: over the buttons |
| S3-3 | closed | 320: both checks and the plus are drawn |
| S3-4 | closed | The new sentence in RU and EN |
| S3-5, S3-6 | closed | Rows 1 to 4 of the wrap table at 320-412 px, RU and EN. T3-1, T3-2 and T3-6 are their wide side |
| S3-7 | closed | 60 letters at 390 and 1180: no sideways scroll, the text 10 px inside the button |
| S3-8 | three links closed | T3-7 is a fourth of the same kind |
| S3-9 | closed | The focus on the ZIP button and on «Подключить Google» |
| S3-10 | closed | The line and «Повторить» over the results, 390 and 1180 |
| S3-11 | closed | No «Скачать JSON» at 0 items |
| S4-1, S4-2, S4-5, S4-7 | closed | Signed out, RU and EN, 360 px: five jobs, the right one lit, the plate says what the page is for, no pin |
| S4-3 | closed | Not run again: `reviews/third-flows.md` has it |
| S4-4, S4-12, S4-17 | closed | «Убрать (2)», «Печать» and the share icon at 390 and 1180 |
| S4-6 | closed | The five plates at 390 and 1440: one title, one glyph, one gold button. T3-12 is a sixth case |
| S4-8, S4-9, S4-11, S4-13 | closed | Seen on the pages at 360-390 px |
| S4-10, S4-14, S4-15, S4-18 | closed in `reviews/B5.md` | Words and a spec line; not read again |
| S4-16 | left by the owner | P19 |

## Wraps at 320, 360, 390 and 412 px

459 phone states of `tests/app/inventory.js`; 391 ran to their end, RU and EN. No page scrolls sideways.

- Rows 1 to 11 of the second review's table are fixed. New: T3-5 and T3-8.
- Still two lines, accepted: each choice of three with a long word («Основное оружие», «Одноручное/двуручное»), equal
  parts in one row; «Характеристика Заклинателя» in its box; at RU 320 «Без ранга», and «RU (не заполнен)» in the
  narrow set form inside the editor.
- A lone stretched chip («Артефакты», «Броня») is the result of O17.
- From 1000 px the author's own item still has «Ещё» alone: B5R-r5, on the owner's page.

## Checked with no defect

- **States**: 24 empty, loading, failed and offline states at 360 px, by screenshot. Each names its cause and has a
  way out. A list made offline says «Не сохранено» with «Повторить».
- **8px gap**: no pair under 8 px in the crawl at 320 and 390 px, nor on 18 pages at 768x1024, 1024x768 and 640x360
  with touch.
- **axe** with color contrast: the crawl in Russian at 360 px, and 18 pages at 768, 1024 (EN) and 1440. Only the known
  `scrollable-region-focusable` of the open item picker.
- **Keyboard**: sheets, menus, forms, filters, the selection and the account give the focus back.
- **Consistency**: the filter chips fill the column and the sheet on all seven surfaces; the start and the nothing-found
  plate have one width at 1440; the lone result is one design on the catalog and the supplements; the pair is
  symmetric; the selection bars have one order. On the bars, the red of «Убрать» equals the red of «Убрать из списка» in
  the row's menu.
- **Bog Witch**: the roll at five widths, the table, the filters, the help and three records.
- **Homebrew job**: signed out and in, RU and EN.

## Limits

- 68 states did not run to their end, because their steps press a control of the wide layout or a folded one. Most
  have a phone twin.
- The print sheets were left out. The fake backend only; no phone, no screen reader, no WebKit or Firefox here.
- The 44 px targets and axe were read in Russian in the crawl; EN only on the wide pages at 1024.
- No code was changed, no suite was run and no bundle was measured.
- `DEBT.md`, B5R-r5, T2-1 to T2-3 and the wrap of the die labels on `/roll/std` (a find of the phone check) are not
  repeated.

## Suggested order

1. T3-1, T3-2 and T3-6 with T3-10, if the owner agrees: one edit of `Seg.svelte` that mostly deletes.
2. T3-3 and T3-4: two short CSS rules and one case each.
3. T3-5, T3-7, T3-8 and T3-9.
4. T3-11 and T3-12 on the owner's page.
