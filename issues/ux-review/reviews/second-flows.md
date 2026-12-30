# Second review - flows (ux-review, agent 2 of 3)

Verdict: fix-then-close. The flows work from end to end at each size. Two defects break "Back keeps the
place" (`FEATURES.md`, "Chrome"): fix S2-1 and S2-2 in the follow-up release. The owner can also read a
wrong sum in a short request (S2-4). The rest is small.

Reviewed: the test build of the released tree at `http://127.0.0.1:61189`, headless Chrome through
puppeteer and `tests/app/driver.js`. Each defect below was reproduced, S2-1 to S2-4 at two sizes or more.
Scripts and screenshots: `C:\Users\Ignat\AppData\Local\Temp\claude\s\260831353450\scratchpad\second-flows`.

| Id | Severity | Size | Defect |
|---|---|---|---|
| S2-1 | blocker | all | Back to a long table, list or homebrew page loses the place past the first 60 rows |
| S2-2 | blocker | all | Back to `/search` always goes to the top and into the search box |
| S2-3 | nit | up to 760 px | The sticky search row covers the top of the count line |
| S2-4 | risk | all | A short purchase request shows the price of the asked count, not of the taken count |
| S2-5 | risk | under 1440 px | A tier rung in the record dialog drops the keyboard focus |
| S2-6 | risk | all | «Отмена» and «Создать» in the add-to-list menu drop the keyboard focus |
| S2-7 | nit | all | A bar button that disables itself drops the keyboard focus |
| S2-8 | nit | up to 760 px | «Отмена» of the bar's print prompt focuses «В список», not «Ещё» |
| S2-9 | nit | all | The owner's bar with no tick reads «Показать игрокам (0)» |
| S2-10 | nit | all | The editor of an item with no source says «Хоумбрю» twice in its head |

## Blockers

### S2-1 - Back past the first 60 rows loses the place

- Steps: signed out, open `/tables/eq_weapon`. Scroll to row 301 («Посох Огня») and open it. Press
  «Открыть страницу», then Back.
- Expected: the browser's own scroll restore, with the focus on the row that was left, in view.
- Actual: the focus goes to the correct row, but the window shows other rows.

  | Size | Scroll before | Scroll after Back | Focused row, from the window's top |
  |---|---|---|---|
  | 390x844 | 42247 | 6536 | 36131 px below |
  | 768x1024 | 30649 | 5787 | 25357 px below |
  | 1440x900 (pane) | 32186 | 5773 | 26847 px below |
  | 1920x1080 (pane) | 31896 | 5593 | 26826 px below |
  | 640x360 | 29298 | 53058 | 23621 px above (the last section, «Артефакты») |

- The same defect elsewhere:
  - the grid view (390 px: 28881 to 8375);
  - a return from another page with no record (scroll 20000 to 6104 at 390 px and 5666 at 1440 px);
  - «Хоумбрю» with 100 items (6286 to 4513 at 390 px, 7770 to 5546 at 1440 px);
  - a list of 100 entries (6000 to 4830 at 390 px, 6000 to 5687 at 1440 px).
- A second form: previous and next move the record away from the row that opened the dialog. Open row 56
  at 390 px, press «Следующий предмет» 12 times, then «Открыть страницу» and Back. The scroll is kept
  (5815), and the focused row is 2067 px down in a window of 844 px.
- Cause: `DrawShare` draws 60 rows in the first task. The browser restores the scroll against that short
  page and clamps it. At 640x360 the later rows then move the page (inferred: scroll anchoring).
  `Shell.svelte` focuses the row with `preventScroll: true`. Case 126 does not see it: `core_item` has 60
  rows and the case opens the 13th.
- It is older than this task's releases (`DrawShare` is in `ffaa451a`), but finding 3 is not closed.
- Smallest fix: in `place()` of `Shell.svelte`, for a Back with a noted row, wait while
  `[data-drawing]` is in the page. Then, when the row is not in the window, call
  `app.env.scroll.into(row, { block: 'center' })`. This covers the record flow and the second form, and
  keeps the step drawing.
- Not covered by that fix: a return with no noted row. The full cure draws the rows whole on a
  `history` arrival (`whole` of `DrawShare`), at the cost of the long first task on a slow phone.
  Recommended: the small fix now, and the rest as a `DEBT.md` entry.
- Test: case 126 with a row past the 60th of `eq_weapon`, at 360 and 1440 px, asserts that the focused
  row is inside the window.

### S2-2 - Back to `/search` goes to the top

- Steps: open `/search`, type «зелье» (76 results). Scroll to the 16th row, open it, press «Открыть
  страницу», then Back.
- Expected: the scroll before the press, and the focus on the row of the record.
- Actual: scroll 0 and the focus in the search box.
  - 390x844: 1444 to 0, and 4717 to 0 for the 41st row.
  - 1440x900: 1281 to 0, and 3731 to 0.
  - The text and the results are kept.
  - On a real phone this focus can also open the keyboard (inferred, not tested).
- Cause: `SearchPage.svelte` passes `focus` to `SearchBox` on each mount. The focus scrolls to the box, and
  `place()` in `Shell.svelte` then stops, because the focus is not on `#main`.
- Smallest fix: `focus={app.arrival === 'go'}`. It needs S2-1 for a row past the 60th.
- Test: the same case on `/search`.

## Risks

### S2-4 - A short request shows a sum for items that nobody takes

- Steps: as `gm1`, open «Лавка кузнеца». A request for 9 «Зелье Быстрого Шага» arrives; the list has 5 at
  20 gold each. Open «Новое в списке». Seen at 390, 768 and 1440 px, and in English at 1180 px.
- Expected: «Возьмут 5», «Цена 100 зол.», «Итого: 100 зол.».
- Actual: «Просили 9, в списке 5: возьмут 5», then «Цена 180 зол.» and «Итого: 180 зол.» over «Принять
  доступное». An owner who takes payment by this line asks for 80 gold too much. When the item has left
  the list, the row reads «нет в списке» and the sum is still 180.
- Cause: `RequestsPanel.svelte` uses `l.price * l.qty`, and `requestTotal` uses the asked count.
- The spec names this text («Итого: 180 зол. · 1 позиция без цены») and `requestsPanel.test.ts` and two
  goldens pin it, so the fix changes the rule. Recommended, because the column stands beside «Возьмут».
- Smallest fix: multiply by `took` in the cell, and give `requestTotal` the lines with
  `qty: Math.min(l.qty, stockOf(l.item) ?? 0)`. Keep the price of the send. Leave a line that is not in the
  list out of the count of lines with no price. Update `FEATURES.md`, the test and the goldens.

### S2-5 - A tier rung in the dialog drops the focus

- Steps: at 390 or 1180 px open «Секира» in `/tables/eq_weapon` and press the rung of tier 4
  (tested with a tap and a click).
- Expected: the focus stays on a control of the dialog, as in the pane at 1440 px (rule 20).
- Actual: `document.activeElement` is `body`. A keyboard reader loses the place. Escape and Tab still
  work, and the status says the new name.
- Cause: `swap()` in `RecordHost.svelte` returns early without the pane.
- Smallest fix: drop the early return, and use the dialog's first enabled button when there is no pane.

### S2-6 - The add-to-list menu drops the focus

- Steps: open `/i/q1`, press «В список», «Новый список», then «Отмена». Do it signed out (the sign-in
  prompt), and signed in (the name field). Signed in, also type a name and press «Создать».
- Expected: the focus on «Новый список», which holds the place again (rule 20).
- Actual: the focus is on `body` in all three cases, with the menu open. Signed out: 390, 320, 768 and
  1440 px, also with the keyboard only. Signed in: 390 and 1180 px.
- Smallest fix: in `AddToList.svelte`, after `cancelNew` and `createNew`, wait for `tick()` and focus the
  «Новый список» button with `preventScroll`. One helper serves both.

## Nits

- **S2-3** - Phones, 320, 360 and 390 px, RU and EN. Open `/tables/eq_weapon/f_tier-2.cls-mag` and do not
  scroll. The sticky search row ends at 177 px and the count line starts at 172 px, so the tops of «Ранг 2,
  Магическое» and «Показано 52 из 531» are cut. A query does the same («Показано 2 из 60»). Cause: the
  `margin: -4px 0 6px` of `.count.line` in `TablesPage.svelte`, made for the row before it stuck. Fix:
  `.count.line { margin-top: 0; }` in the sticky media block.
- **S2-7** - The pressed control turns off and the focus falls to `body`. Two places, a pattern like D144:
  - «Сообщить, что беру» after the send (390 and 1440 px; keyboard at 1180 px; the next Tab goes to
    «В список»);
  - Escape in a selection while the focus is on «В список» (390 and 1440 px; the spec says "the focus
    kept").
  Fix: focus «Снять выделение» (up to 760 px «Ещё») when the pressed control is disabled. If the bundle has
  no room, record it with D144.
- **S2-8** - 390 px, signed out. Tick two rows of `/tables/core_item`, press «Ещё», «Печать», «Отмена». The
  focus goes to «В список», and the reader came from «Ещё». `cancelPrompt()` in `SelBar.svelte` falls
  back to `barAdd()` when the print button is in the menu. Fix: fall back to the bar's «Ещё» button.
- **S2-9** - The owner's list page, 1180 and 1440 px. Press «Выбрать»: the disabled action reads «Показать
  игрокам (0)», and the first tick of a shown entry turns it to «Скрыть от игроков (1)». No entry is
  hidden, so the first label is false. Fix in `ListPage.svelte`: `tickedShown > 0 || !ticked.length`.
- **S2-10** - `/homebrew/new` and the editor of an item with no source, 390 and 1440 px. The head reads
  «<- Хоумбрю», «Новый предмет» and, under them, «Хоумбрю» again. The line helps only with a source
  («Хоумбрю · Мастерская Ольхи · ...»). The new page name makes the two equal. Fix: do not draw `.esub`
  while it is only the page's name.

## Observation, no fix asked

- At 1440 px in the selection mode, the row that the pane shows and the ticked rows have the same ground
  and border. Only the empty box tells them apart. This is as `FEATURES.md` says.

## Flows walked with no defect

- `/i/q1` signed out at 390, 320, 768 and 1440 px: the add menu, «Ещё», «показать в таблице», Back, and the
  sign-in from «Печать» to the print set.
- Rolls: Core rules, the alternate tables with a language switch, «Вся база» with a reroll and «Все в
  список», and Bog Witch through the picker. Back to a roll keeps its result.
- The dialog and the pane: previous and next, a rung outside the filter, Escape in each layer, Back with an
  open menu, a reload with an open dialog, a window that crosses 1440 px, and the order of the three
  Escape presses in a selection.
- Lists: create, delete, the list roll, notes with undo, prices, removal with undo, the own item in one
  press, and a stopped and a new share link.
- Shared list: the players' link signed out and as `gm2`, the filter with hidden ticks, the add sheet, the
  question after an add, and the request. The GM link signed out: «Сохранить в мои списки» through the
  sign-in.
- The owner's receipt: the toast, the panel, «Принять», «Принять доступное», the focus after each answer,
  and the count on the job. A request sent signed out was then seen by `gm1` in the same page.
- «Хоумбрю»: a new item, the leave question, a new source, a set member with undo, the move sheet, the bulk
  delete, and «Сохранить себе».
- Print from a record and from a list, both layouts, Back, «Назад» and Forward. Sign-out from a list and
  from «Хоумбрю».
- No page error came from the app, and no page scrolled sideways.

## Limits

- The fake backend lives in one page, so two readers at the same time were not tested. The owner's
  requests came from the fake, except the one sent signed out.
- Real phones, iOS Safari, a real screen reader, a real provider sign-in and paper were not tested.
- No code was changed, so no proposed fix was run.
- Known items B3-r3, B3-r4, B3-n7 and the `DEBT.md` entries are not repeated here.
