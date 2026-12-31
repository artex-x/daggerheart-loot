# Third review, agent A - phone, by eye, sizes

## Verdict

**Fix, then close.** No blocker. The S1 findings are closed, except two small remains (T1-3, T1-8).
The by-eye pass found four defects worth a fix release: the head of the filter sheet (T1-1), the dice labels
(T1-2), the pressed option of the editor (T1-3) and the badge over the chevron at 320 px (T1-4). The rest are nits.

B5-r5 is confirmed. Recommended: an own item keeps «Печать» in «Ещё» at every width (T1-5).

## Method and limits

- Phone: Galaxy S24, Brave, signed in, live site. 29 captures in Russian: rolls, tables, search, lists, a list, homebrew,
  sources, the item editor, the filter sheet, the record dialog, menus, the account. Nothing was typed, saved or sent.
- The phone screen was off at the start. A swipe opened it with no code. At the end the lock screen was on again.
- The two account captures held an e-mail address. I deleted them.
- `/en/...` addresses opened in Russian on the phone. I read this as the account's language and did not check it.
- By eye: the inventory states at 360 px RU, about 240 of them looked at, a sample of 20 at 320 px RU and of 24 at 360 px EN.
  A probe in the page also measured text near an edge, cut text, lone items and sideways scroll in about 475 states at
  each of 360 RU, 320 RU and 360 EN. Most supplement tables and most print sheets were left out.
- Sizes: 26 states at 600, 760, 761, 768, 1000x720, 1180x720 and 640x360; 54 states at 1440 and 1920. RU.
- No measured state scrolls sideways, except the accepted 5 px of EN 320 px at 150% text.
- "Tried" means a rule put into the page. No build was made and no bundle size was measured.
- Not checked: iOS Safari, landscape on the phone, the phone in English, TalkBack.
- Files: `C:\Users\Ignat\AppData\Local\Temp\claude\s\260831353450\scratchpad\third-a`.

## The S1 findings

| Item | State | Proof |
|---|---|---|
| S1-1 filter sheet | closed | 360, 600, 768: after the sheet closes the first row is at 168, 168 and 116 px |
| S1-2 forced colors | closed | 360: only the current job has the Highlight line |
| S1-3 large text | closed | 320, 360, 390, RU and EN, signed in and out, 125% and 150%: header 63 px, no overflow. EN 320 at 150%: 5 px, accepted |
| S1-4 targets | closed | Nine pages at 320 to 1180, 844x390, 640x360, RU and EN (`/search` in RU only): no visible target under 44 px |
| S1-5 label out of its part | closed, but see T1-3 | The label is inside the pill, with 2 px left |
| S1-6 rows at 1000 px | closed | The column line starts 28 px over the first row, which is at 331 px |
| S1-7 the covered button | closed | 640x360: the button ends at 300 px |
| S1-8 the grid switch | left on purpose | D168, not measured again |
| S1-9 lone wraps | partly | «Ещё» and `/homebrew` hold. The placeholders do not hold in all cases: T1-8 |
| B3-r3 the pane's row | closed | 1440x600, 789, 900 and 1920x969: the button ends 17 px over the pane's edge |
| B3-n7 rows' start | closed | 360: the first row is at 168 px; 1440: at 281 px |

## Defects

| Id | Severity | Kind | Size |
|---|---|---|---|
| T1-1 | risk | defect | RU, up to 374 px; the title wraps to 399 px |
| T1-2 | risk | defect | up to 440 px about, RU and EN |
| T1-3 | risk | defect | editor, up to 390 px, 800-860 px, from 1000 px |
| T1-4 | risk | defect | RU, 320 to 345 px, the owner's list |
| T1-5 | nit | owner choice (B5-r5) | from 1000 px |
| T1-6 | nit | defect | up to 760 px |
| T1-7 | nit | defect | all phones |
| T1-8 | nit | defect | 320 px |
| T1-9 | nit | defect | up to 760 px |
| T1-10 | nit | defect | all |
| T1-11 | nit | defect | up to 760 px |
| T1-12 | nit | defect | phones |
| T1-13 | nit | defect | up to 430 px |
| T1-14 | nit | defect | RU, 320 to 335 px |
| T1-15 | nit | defect | see the list |
| T1-16..T1-19 | nit | owner choice | see below |

**T1-1. The title of the filter sheet lies on the button «Ссылка на фильтры».**
- Steps: RU, 360 px, `/tables/eq_weapon`, pick one filter, open «Фильтры». The shared list does the same.
- Expected: one line, and no text on a control.
- Actual: «Фильтры · 1» takes two lines and the word goes 8 px into the button. At 344 px it is 24 px, at 320 px 48 px and
  three lines. At 375 and 390 px the title still wraps to two lines, in WebKit and Firefox too. English fits.
- Smallest fix, up to 480 px: draw the link as its icon, with the words still in its name, and
  `.sheet-head h2 { white-space: nowrap; }`. Tried from 320 to 430 px: one line and at least 54 px of room. Give the icon
  button `min-width: 44px`: without it, it is about 38 px wide.

**T1-2. The labels of 2d12 and 3d12 nearly touch the lower edge of their box.**
- Steps: `/roll/std` on a phone. Seen on the S24, in WebKit and in Firefox.
- Actual: from 320 to 430 px the two-line label ends 0.6 px over the border, and the number starts at the upper border.
  The boxes of 4d12 and 5d12 have 3 px. EN: 2d12 has the same; 3d12 fits on one line at 360 px with 3 px at the sides.
- The room is small: The First-Screen Rule lets the first result start at 312 px, and it starts at 309 px.
  `padding-block: 4px` gives 321 px, so it breaks the rule.
- Smallest fix, in the phone block of `DiceBar.svelte`: `.die { padding-block: 1px 2px; }` and `.d { line-height: 1.1; }`.
  Tried with 2 and 3 px: 3.6 px under the label, but the result starts at 313.6 px. With 1 and 2 px it is 311.6 px by
  calculation, with 2.6 px under the label. Measure it in the build.

**T1-3. The text of the pressed option touches the edge of its pill in the editor.**
- Steps: an own weapon, 360 px. Seen on the S24.
- Actual: «Снаряжение» has 2.0 px at 360 and 3.8 px at 375; «Магический» 2.5 px at 360. At 320 px «Двуручное» has 2 px too. EN
  "Two-Handed" has 2 px at 360. From 800 to 860 px the options have 2 px too, and from 1000 px «Магический» has 2 px at the check.
  The pill's round corner makes it look cut.
- Cause: `padding-inline: 2px` with three equal parts, whatever the length of the word.
- Smallest fix, in `Seg.svelte`: `repeat(3, minmax(min-content, auto))` and `padding-inline: 6px` for the three-part rules.
  Tried at ten widths from 320 to 1440, RU and EN: 6 px or more on each side and one row. Two cases still overflow by
  19 px (RU 320) and 6 px (RU 1000) in one control: keep 2 px for the option that is a two-line label, or test it there.

**T1-4. «ОСНОВНОЕ ОРУЖИЕ» leaves its badge and lies on the chevron at 320 px.**
- Steps: RU, 320 px with touch, the owner's list «Лавка кузнеца», «Выбрать».
- Actual: the text ends 27 px past the badge at 320, 17 px at 330, 7 px at 340 px. From 360 px on touch it is inside. With no
  selection at 320 px the last letter touches the border (1 px). With a mouse at 360 px (345 px of page) it is 2 px out.
- The same rows break names inside a word: «Первоклассн-ый Спальн...», «Разговарива-ющие».
- Smallest fix, in `CompactRow.svelte` for 359 px or less: a badge may take two lines (`white-space: normal`). Not tried. A narrower
  last column (34 px) and a 4 px gap alone were tried and leave 15 px out at 320 px.

**T1-5 (B5-r5). «Ещё» stands alone on the author's own item from 1000 px.**
- Measured at 1000, 1180, 1440 and 1920 px in RU and at 1000 px in EN, on `/i/hb_...` and `/h/...`: four buttons, then «Ещё».
- Now: «Печать» is a button from 1000 px. Proposed: for an own item it is in «Ещё» at every width; one more press to print.
- It is the only page where the row breaks, and the catalog item keeps its button. The editor's preview at 1440 and 1920 px has
  the same form: «Поделиться» alone under two buttons.

**T1-6. The words of «Список / Сетка» stand 4 px from the pill, so «Сетка» looks stuck to it.**
- Steps: any table on a phone. Seen on the S24. RU and EN, 320 to 760 px.
- Cause: `padding-inline: 4px` in `TablesPage.svelte`.
- Fix: `padding-inline: 8px; letter-spacing: 0`. Tried from 320 to 412 px: the control grows by 9 px at most and nothing overflows.
  «Предметы» in the picker is already cut to «Предм...» at 305 px of page: check that case.

**T1-7. The head of a reference card falls apart on a phone.**
- Steps: `/i/lr6`, `/i/ff40`, or `/roll/wondrous_environments`, RU, 360 px.
- Actual: the icon stands alone on the first line, the name starts under it, and the caret has an empty last line of its own.
  `/i/ff40`: 119 px high.
- Fix, in `RecordCard.svelte`: `.refs summary` as a grid `auto minmax(0, 1fr) auto` (icon, name with the subtitle under it, caret).
  Tried at 320 to 1180 px, RU and EN: 119 becomes 80 px. From 1180 px a one-line card grows from 28 to 45 px, so keep the rule to
  760 px.

**T1-8. Placeholders lose their last letters at 320 px.** The rest of S1-9.
- «Найти в таблице» with «Фильтры · N» (116 px of text in 102 px), and «Найти в списке» with «Выбрать» beside it in some states
  (107 in 101). At 360 px too: «Найти карту: заклинание, черта, противник...» in the editor (320 in 260 px).
- Fix: «Найти» in the first two at 340 px or less, or accept. Cut the third to «Найти карту».

**T1-9. «Выбрать» stands alone or in the middle of its row.**
- `/lists` with fewer than 8 lists: «3 списка из 50», then the button beside the text, and the right half is empty. `/homebrew` with few
  items: the button alone at the left, 44 px of height for it.
- Expected: the button at the right edge, as on every other page.
- Fix: `margin-left: auto` on the button in both rows.

**T1-10. A two-part control has an empty right half.** The class of O2 and O7.
- «Любые / По типам» in the settings of `/roll/catalog` (290 px of track, 170 px used) at all widths, and «Пропустить / Обновить» in the
  homebrew import.
- Fix: `align-self: start` or `width: fit-content` on the control, or two equal parts.

**T1-11. The sign-in prompt of the dock fills half of its box.**
- Steps: signed out, `/h/<id>`, «Сохранить себе»; or `/i/ci1`, «Печать». «Войти» and «Отмена» are 135 px wide, one under the other, at
  the left of a 328 px box. The same prompt in the selection bar has them side by side.
- Fix: side by side, as in the selection bar.

**T1-12. A gold frame around the whole page after Enter in a name field.**
- Steps: `/lists`, «Новый список», type a name, press Enter (on a phone: the keyboard's key). 360 and 1180 px.
- Actual: the focus goes to `#main` and its ring is drawn inside the text column (`outline-offset: -2px`), so it cuts the first
  letters of the lines. After a tap on «Создать» there is no ring.
- Fix: `#main:focus-visible { outline: none; }`: `#main` is only a target of the focus, not a control. Check the skip link then.

**T1-13. The second line of the shared list starts with a dot.**
- The GM's link, RU, 320 to 430 px: «10 позиций · Обновлено только что», then «· Заметка · Только для мастера».
- Fix: put each separator at the end of the part before it.

**T1-14. «ВОЗЬМУТ» and «СТАНЕТ» run together in a purchase request.**
- RU, 320 px: 0 px between them (330: 2 px, 340: 5 px, 360: 9 px).
- Fix: `letter-spacing: 0` on `td.n::before`. Tried: 8 px at 320.

**T1-15. Small ones, each one line of CSS or copy.**
- No gap: `/p/<id>` with all cards gone, the red line stands on «На главную» (0 px); `/search` with failed own items, «Повторить»
  stands on the first row's line (1 px); the grid of the homebrew table, the section's name 2.6 px over the tiles.
- The grid tile of an own item with one language prints its name twice. Leave the second line out.
- «Добавить в список» with no lists says «Ничего не найдено». It should say «Списков пока нет».
- The editor's damage row: the die's field is 8 px lower than the bonus field and 38 against 46 px high at 1180 px; 2 px at 360 px.
- The import preview with a long source name breaks «1 предмет» into letters. Add `white-space: nowrap` to the count.
- The footer: «API» is centered in 44 px, so it has a wider gap, and it stands alone and indented at 360 px EN and at 600 px RU.
- «Просмотр» stands alone under the text tools of the rule card form up to 390 px.
- 320 px, the ticks of a table: the longest word of a name is cut by up to 8 px («Разговаривающие»), on `/search` by up to 19 px.
- A roll result: the tag «WONDROUS ENVIRONMENTS» takes two lines in a full-width box at 360 px.

## Owner choices

- **T1-16. Three badges, one per line, in search rows on a phone.** «Основное оружие», «Уникальное» and the book take about 100 px of
  each row. Recommended: the smaller badges of the list rows (`CompactRow`) there too. Trade-off: smaller text.
- **T1-17. Notes of an open list row** are boxes of different widths (158 and 198 px at 360 px). On the shared page they fill the row.
  Recommended: fill the row on a phone.
- **T1-18. The stats of a weapon:** «Урон» stands 6 px higher than «Дистанция», because its value is larger, and «Класс» is alone on the
  last line. Recommended: keep; the values share one line.
- **T1-19. 1440 and 1920 px:** the tool rows end at about 70% of the width and the empty pane is a small plate over an empty column.
  Recommended: keep. No other page looks unbalanced; the pair, the lone card and the plates (O14-O16) look right.

## Engines

WebKit 27.2 and Firefox 158, 20 pages at 390 and 1440 px, RU: no script error, no sideways scroll, and the same layout as Chromium. The
sticky row of the pane and the `fit-content` grid of an open row are right in both.

- To check on a real iPhone or in a real Firefox: in both headless engines the bottom bar shows the text under it sharp, not blurred. Both
  engines support and report `backdrop-filter: blur(14px)`, so this can be a limit of the headless picture. If it is real, raise
  the bar's opacity from 0.86 to 0.96.

## Suggested order

1. T1-1, T1-2, T1-3, T1-4.
2. T1-6, T1-7, T1-9 to T1-14: CSS only, small.
3. T1-15 and T1-8 as far as the bundle allows (0.3 kB left).
4. T1-5, T1-16 and T1-17 on the owner's page.
