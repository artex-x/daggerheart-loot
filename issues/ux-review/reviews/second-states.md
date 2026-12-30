# Second review - states, long content, keyboard, wraps (ux-review, agent 3 of 3)

Verdict: fix-then-close. The empty, loading, failed and offline states hold, and no control pair is closer than
8 px on touch. Two defects are blockers: Enter on «Отмена» creates the object (S3-1), and a failed save of an item
shows nothing in the window (S3-2). The owner's wrap points (O2, O3, O7) each have a small CSS fix, checked at
320 to 412 px in RU and EN.

Reviewed: the test build at `http://127.0.0.1:61189`, headless Chrome through puppeteer and `tests/app/driver.js`.
Each defect was reproduced. "Checked" on a fix means a rule injected into the page, not a change of the code; a
fix without that word was not run. Scripts and screenshots:
`C:\Users\Ignat\AppData\Local\Temp\claude\s\260831353450\scratchpad\second-states`.

| Id | Severity | Size | Defect |
|---|---|---|---|
| S3-1 | blocker | all | Enter on «Отмена» creates or renames the source or the section |
| S3-2 | blocker | all | A refused or failed save of an item shows its message out of the window |
| S3-3 | risk | up to 340 px | The add-to-list menu does not show which lists hold the item |
| S3-4 | risk | all | The Bog Witch help says that the book has no rule cards; it has three |
| S3-5 | risk | 320-360 px | The language and the tier controls take two rows (O2) |
| S3-6 | risk | all | The trait and the range controls have ragged rows in one track (O7) |
| S3-7 | risk | phones | A long word in a search widens the page |
| S3-8 | nit | touch | Three text links are about 20 px high |
| S3-9 | nit | all | Two buttons of the account page drop the keyboard focus |
| S3-10 | nit | all | `/search` does not say that the own items did not load |
| S3-11 | nit | all | «Скачать JSON» gives an empty file for «Без источника» with 0 items |

## Blockers

### S3-1 - Enter on «Отмена» does the action

- Steps: as `gm1`, open `/homebrew/sources`, press «Новый источник», type «Абв». Press Tab twice, so the focus is
  on «Отмена», then Enter.
- Expected: the form closes and nothing is made. Space does this.
- Actual: the toast «Источник «Абв» создан», and the source is in the account. With an empty name the form stays
  open and the focus goes back to the field, so Enter can never cancel.
- Also reproduced: a new section («Разделы», «Новый раздел») and a rename: «Пистоли» became «Пистоли ЛИШНЕЕ» at
  1180 px. The item editor uses the same component for a new source and a new section (by code).
- Cause: `onkeydown` of `NameField.svelte` is on the group and takes Enter from each control in it.
- Smallest fix: `if (e.key === 'Enter' && e.target === el)`. `CardForm.svelte` already tests its target.
- Test: a component test presses Enter on «Отмена» and reads no `onsubmit` and one `oncancel`.

### S3-2 - A failed save says nothing that the reader can see

- Steps: `/homebrew/new` as `gm1`, type a name, go offline (`setOffline` of the fake), press «Сохранить». The same
  with 100 items of 100 (`?items=100`).
- Expected: the refusal in the window. The other failures of the app show a toast or a line at the control.
- Actual: the button returns to its normal state and nothing else changes. The message is at the end of the form:

  | Size | Message, from the window's top: new item | Stored axe | Window height |
  |---|---|---|---|
  | 320x640 | 1543 px | not read | 640 |
  | 390x844 | 1342 px | 2354 px | 844 |
  | 768x1024 | 1274 px | 2167 px | 1024 |
  | 1180x800 | 1234 px | 1846 px | 800 |
  | 1920x1080 | 1234 px | 1846 px | 1080 |

  A reader who leaves then meets the leave question at best, and loses the item at worst. A screen reader hears
  the alert.
- Cause: `.refused` stands after `.ebar` in `HomebrewEditor.svelte`. The bar sticks to the bottom; the line does not.
- Smallest fix: move the `{#if refused}` paragraph into `.ebar` as its first child, with `flex: 1 0 100%`. Checked
  at 390x844: the message is over the buttons. The bar is 115 px for a new item and 167 px for a stored one, only
  while the message shows. The upload line «Загружаем картинку...» has the same place and can move with it.
- `FEATURES.md` ("Saving") says "under the buttons" in three places: change it to "over the buttons, in the bar".
- Test: a browser case at 390 and 1180 px presses «Сохранить» offline and reads the alert inside the window.

## Risks

### S3-3 - At 320 px the add menu hides its marks

- Steps: 320 px, as `gm1`, `/i/ci1`, press «В список». The record dialog does the same.
- Expected: a check at «Лавка кузнеца» and «Трофеи», which hold the item, as at 360 px.
- Actual: no check. The names only stand at different indents (the empty column of «Пустой список» stays). A press
  on «Лавка кузнеца» to add the item takes it out («Убрано из «Лавка кузнеца»», with «Вернуть»). The plus of
  «Новый список» is hidden too. `aria-pressed` is correct.
- Cause: the 340 px block of `RecordCard.svelte` hides each `svg` inside `.seldrop` and `.morewrap`, the open menus
  included.
- Smallest fix: delete the first selector of that rule,
  `.cardpick > :global(:is(.btn, .seldrop, .morewrap) svg)`. The other two name the buttons only.
- Test: a browser case at 320 px opens the menu and reads the check as drawn.

### S3-4 - The Bog Witch help is wrong

- Steps: `/roll/bog_witch`, «Ещё», «Об этой книге». Then `/i/bw18`.
- Actual: «... поэтому карточек правил у книги нет.» / "so the book has no rule cards.", while «Вязкое Зелье
  Лечения» draws the rule card «Крошечная Алая Слизь». Commit d8433b80 added three rule cards and did not change
  the help.
- The three cards: `werewolf` (bw6, a transformation), `tiny-red-ooze` (bw18) and `tiny-green-ooze` (bw19), both
  adversaries.
- Smallest fix in `help.ts`: RU «Состояния, которые вводят зелья, описаны прямо в их тексте; трансформация и два
  противника вынесены в карточки правил.», EN "The conditions the potions bring are defined in their own text; the
  transformation and the two adversaries are on rule cards." The help golden moves.

### S3-5 and S3-6 - the wraps of the item editor

See "Wrap table", rows 1 to 4.

### S3-7 - A long word in a search widens the page

- Steps: 360 px, `/tables/bog_witch`, type 30 letters with no space in «Найти в таблице». The same on `/homebrew`.
- Expected: the text breaks inside the plate, as on `/search`.
- Actual: the text passes the plate by 52 px and the page scrolls sideways by 55 px (36 px on `/homebrew`). With 60
  letters it is 262 px, and the gold «Искать «...» везде» is cut at both edges. No defect at 1180 px.
- Smallest fix, in `Empty.svelte`: `.empty { overflow-wrap: anywhere; }` and `.empty > :global(*) { max-width: 100%; }`,
  with `height: auto; min-height: 44px` for the plate's button. Checked at 360 px with 60 letters.
- If S4-6 changes the plates, do both in one step.

## Nits

- **S3-8** - Under The Phone-First Rule a text link grows its padded box to 44 px. At 360 px these do not: the
  problem links of the editor's summary (19.5 px, up to eight in a column), the link of an own rule card
  (`a.url`, 20.8 px) and «Открыть для правки» on the owner's own shared page (20 px). Fix: `padding-block` with an
  equal negative margin for the last two; for the summary, 44 px rows make it about 200 px taller, so 24 px rows
  with a named exception in `DESIGN.md` are the better choice.
- **S3-9** - `/account`, 390 and 1180 px. «Скачать мои данные (ZIP)» and «Отключить Google» disable themselves
  while they work, and the focus falls to `body`. The pattern of S2-7 and D144. Fix with S2-7, or add them to that
  entry. «Отключить» of a connected app is correct.
- **S3-10** - `/search` as `gm1` with a failed read of the own items (`?hold=own:fail`): «топор» finds the catalog
  records only, and no line says that the own ones are missing. «Вся база» and `/tables/homebrew` say it. Fix: one
  `LoadState` line over the results. If the bundle has no room, a `DEBT.md` entry.
- **S3-11** - `/homebrew/sources` as `gm2`: «Без источника», «0 предметов», and «Скачать JSON» downloads a file with
  no items. Fix: draw the button from one item.

## Wrap table

Phone sizes 320, 360, 390 and 412 px, RU and EN, each control in the states of `tests/app/inventory.js` that open on a
phone. "Fits" is the smallest width where one row holds after the fix.

### Bad wraps

| # | Control | Where it breaks | Smallest fix | Fits |
|---|---|---|---|---|
| 1 | Editor and set or rule form: «Язык текста» | RU 320, 360: «RU (не заполнен)» over «EN (не заполнен)» in one track. Set and rule form: each label breaks into two lines in its pill | A below | 320, RU and EN |
| 2 | Editor: «Ранг» with «Без ранга» | RU 320, 360 and EN 320: «4» alone | A below | EN 320, RU 360. At RU 320 one row too, with «Без ранга» in two lines (47 px high) |
| 3 | Editor: «Характеристика», 8 options, also in the second stat set | Each size. RU 320: 5 rows; RU 360: 4 rows, «Характеристика Заклинателя» and «Любая» alone; RU 390: 3 rows. RU 768-1440: 6 + 2; EN 1024 touch: «Any» alone | B below | Cannot fit one row: 8 x 44 px is 352 px, and the form has 250 to 342 px |
| 4 | Editor: «Дистанция», 5 options, also in the second stat set | RU and EN 320-412: 3 + 2 or 4 + 1 | B below | Cannot fit one row on a phone. One row from 1000 px and at 768 |
| 5 | Editor from 1000 px: «Хват», and «Тип урона» in RU up to 1024 | «Одноручное/двуручное» alone in RU and EN to 1440 px; «Оба» alone | C below | Not a phone wrap |
| 6 | Editor: the text tools | RU and EN 320: the table button alone, for 2 px | `@media (max-width: 340px) { .hbform { margin-inline: -2px; } }` | 320, checked |
| 7 | A name field: «Новый источник», «Новый раздел», a rename | RU 390, 412 and EN 360-412: «Отмена» alone | `NameField.svelte`, up to 600 px: `.row :global(input) { flex-basis: 100%; }` | The field on its row, both buttons on the next, checked |
| 8 | `/homebrew`: search, «Фильтры», «Выбрать» | RU 320: «Выбрать» alone (S1-9) | The 380 px block of `TablesPage.svelte`: `padding: 0 5px` for both buttons, 112 px for the box | 320, checked |
| 9 | `/roll/catalog`: «Перебросить», «В список», «Ещё» | RU and EN 320: «Ещё» alone (S1-9) | `RollResult.svelte`, up to 340 px: hide the first icon of the two boxed buttons, `padding-inline: 8px` | 320, checked. Name the buttons, not `svg` in `.seldrop` (S3-3) |
| 10 | The list's open row: position, price, «Note», «More» | EN 412: «More» alone. EN 320: the position alone | `.cfields`, up to 440 px: `display: grid; grid-template-columns: repeat(2, max-content)`, label `letter-spacing: 0.04em` | An even 2 x 2, checked. A grip in the row was not checked |
| 11 | `/account`, the delete confirm | RU and EN 412: «Отмена» alone. RU 320: both buttons alone | Up to 600 px, the field at `flex-basis: 100%`: `.confirm :global(.numrow > :first-child)` | 360, checked. RU 320 keeps two button rows: 156 + 10 + 89 px in 250 px |

**A - one row for the language and the tier.** In `Seg.svelte`, up to 600 px, for each control that is not the
three-part one:

```css
:is(form, .cardform) .seg:not(.grid, :has(> button:nth-child(3):last-child)) { flex-wrap: nowrap; }
/* its buttons */ { padding-inline: 6px; gap: 3px; letter-spacing: 0; line-height: 1.2; }
```

- It must win over `.hbform :global(.seg) { flex-wrap: wrap }` of `HomebrewEditor.svelte`.
- Checked with each option pressed at 320, 360 and 390 px, RU and EN: one row, each option 44x44 px or more, no
  label out of its option. The RU language control is 248 px in the 250 px of the form at 320 px.
- With it, take S1-5: `repeat(3, minmax(min-content, 1fr))` for the three-part control. Checked together.

**B - an even grid for a control that cannot fit (O7).** A prop `grid` of `Seg.svelte`, set where `choice` of the
editor has more than four options. The options are bordered boxes with no track:

```css
.seg.grid { display: grid; width: 100%; max-width: 360px; grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px; padding: 0; border: 0; background: none; border-radius: 0; }
.seg.grid button { justify-content: center; padding-inline: 2px; gap: 3px; letter-spacing: 0; line-height: 1.2;
  border: 1px solid var(--line); border-radius: var(--r-sm); }
.seg.grid button:last-child:nth-child(odd) { grid-column: 1 / -1; }
```

- Trait: 4 rows of 2. Range: 2 rows of 2, and «Очень далеко» over the full width.
- Checked at 320, 360, 390 and 412 px, RU and EN, with the first, the third and the longest option pressed: no cut
  label, each option 44 px high or more, 8 px between them. «Характеристика Заклинателя» takes two lines.
- Three columns do not work: «Характеристика» does not fit 78 px at 320 px.
- Cost: the trait is 205 px high at each phone size. Now it is 222 px at 320, 178 at 360 and 134 at 390.
- From 601 px, recommended: the same grid with 4 columns for the trait (4 + 4) and the present track for the range.
  Checked at 640, 768 and 1000-1440 px. From 800 to 999 px the form is 392 px wide, and there it needs 2 columns.
  If the bundle has no room, use the grid up to 600 px only; the phone was the owner's point.

**C - the three-part control from 1000 px.** Give `.pairs` the equal columns that the phone has. Checked at 1180 and
1440 px, RU and EN. In RU at 1000-1024 px a label passes its option by some pixels without `min-content` (S1-5).

### Accepted wraps

| Control | Why it stays |
|---|---|
| Tier, source and kind chips of the filters | Separate chips, not one track; the names are data |
| «Просмотр» after the text tools, RU 320-390 and EN 320-360 | It needs 340 px and stands at the right edge as its own action |
| Critical success of the alternate tables; «Войти» and «Отмена», «Создать» and «Отмена» in the add menu | Full-width stacked buttons by design |
| «Сделать скидку» in the price sheet, RU 320-390 | 92 + 142 + 116 px do not fit 326 px; the hint fills its row at 360 |
| «Выбрать файл» and «Выбрать из предметов» beside the picture | 162 px of room at 320 px; two equal actions in a column |
| Source rows of `/homebrew/sources`: «Разделы», «Ещё»; «Скачать JSON» at RU 320 | The name takes its line; the buttons stay together at the right |
| Footer links: «API» alone in EN 360-390 | Text links. «API» is indented by 13 px, because its 44 px box centers it |
| Note switch of the list, RU 320: two lines in each option | One row, 44 px; no lone option |
| «Найти предмет» and «Открыть таблицы» of the not-found page, RU 320 | Two actions, one under the other |

## Checked with no defect

- **States**: 24 loading and failed states (`?hold=`: `item`, `own`, `items`, `print`, `connect`, `apps`), 24 empty and
  offline ones, and the limits (100 items, 20 sources). Each names the cause and has «Повторить» where a read
  failed, except S3-2 and S3-10. The sizes of «Повторить» follow rule 6.
- **8px gap**: no pair under 8 px in the 327 states that ran to their end, at 320 and 390 px, RU and EN, nor on 16
  pages at 768x1024, 1024x768 and 640x360 with touch.
- **axe**, color contrast on: one rule, `scrollable-region-focusable` on the open item picker, two states. Not a
  defect: the arrow keys scroll it and the active row stays in view.
- **Keyboard**: sheets, menus, the picker, the set and rule forms, the import, the filters and the selection give the
  focus back, except S3-1, S3-9 and the S2 items.
- **Bog Witch**: roll, table, grid, filters, help and seven records in RU and EN; only S3-4.
- **RU/EN**: both languages hold at 320 px in all of the above.
- **Homebrew job (O5)**: five jobs signed out, simulated with a copied link. One row at 320, 360, 761, 768, 820 and
  1000 px, RU and EN, with no sideways scroll; from 761 px at least 43 px stay before the language switch.
  "Roll" and "Lists" are then 39 and 43 px wide for signed-out readers too (S1-4).

## Limits

- 388 states were opened at a phone size. 61 did not run to their end, because their steps press a control of the
  wide layout; most have a phone twin. Their open states were not measured.
- The print sheets, except seven states, were left out. Real phones, a screen reader and a real network loss were not
  tested: offline is the switch of the fake backend.
- No code was changed and no suite was run. The bundle cost was not measured. My guess is that A, B, S1-5 and rows 6
  to 10 take most of the free 0.6 kB. Then take S3-1, S3-2 and S3-3 first (S3-3 removes bytes), next A and B, then
  the rest.
