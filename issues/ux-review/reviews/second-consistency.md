# Second review - consistency (ux-review, agent 4)

## Verdict

**Fix, then close.** No blocker. The large structure is consistent: the record surfaces, the menus, the
selection bars, the confirms and the undo follow one set of rules. The defects are small and most of them
are one word, one icon or one condition. Four need the follow-up release: S4-1 (what O5 touches), S4-2 (the
signed-out plate), S4-3 (the own-items search) and S4-4 («Удалить» for a removal with undo). Most fixes
remove code or use a string that exists, so they should fit in the 0.6 kB. I measured no bundle.

Reviewed: the test build at `http://127.0.0.1:61189`, headless, through `tests/app/driver.js`; 22 addresses
signed out and as `gm1`, at 390x844 and 1180x800 in Russian; the record surfaces at 1440x900 too; the
dictionary in both languages; the code of the shared components. "Code" means that I read the case and did
not draw it. Items of `second-flows.md`, `second-sizes.md`, `DEBT.md` and O1-O6 are not repeated. Scripts and
screenshots: `C:\Users\Ignat\AppData\Local\Temp\claude\s\260831353450\scratchpad\second-consistency`.

| Id | Severity | Kind | Two things that differ |
|---|---|---|---|
| S4-1 | risk | defect (decided, O5) | «Списки» and «Хоумбрю» signed out: what O5 touches |
| S4-2 | risk | defect | The signed-out plates of the two jobs |
| S4-3 | risk | defect | The search of own items on `/homebrew` against `/tables/homebrew` and `/search` |
| S4-4 | risk | defect | «Удалить (N)» of the owner's list against «Убрать из списка» |
| S4-5 | risk | owner choice | The «Хоумбрю» group of the tables, signed out |
| S4-6 | nit | defect | Empty results: four designs for one state |
| S4-7 | nit | owner choice | «Открывать при запуске», signed out |
| S4-8 | nit | owner choice | Which controls say that they need a sign-in |
| S4-9 | nit | defect | «Тип» in the filter, «Вид» in the editor |
| S4-10 | nit | defect | «К моим предметам» and "My lists page" after the renames |
| S4-11 | nit | defect | «Поиск» against «Найти ...» in a page's own search box |
| S4-12 | nit | defect | Two icons for «Поделиться», one icon for «Изменить» and «Заметка» |
| S4-13 | nit | defect | The view switch over an empty «Хоумбрю» table, phone only |
| S4-14 | nit | defect | A failed import of lists against a failed import of items |
| S4-15 | nit | defect | Words: RU against EN, and one thing with two names |
| S4-16 | nit | owner choice | Two different links named «Хоумбрю» on one screen |
| S4-17 | nit | owner choice | «Печать» and «В список» for ticked rows of the owner's list |
| S4-18 | nit | defect (spec) | A spec line says that the shared page has no selection mode |

## Signed out against signed in

### S4-1 - what O5 touches - risk - defect, already decided

- Now: signed out, the bar has four jobs; `/homebrew` opens by its address and lights no job. `/lists` lights its
  job.
- Follow «Списки»: draw the job, light it, keep the plate.
- Fix: `TabBar.svelte`, `all.slice(0, app.env.cloud ? 5 : 3)`. `jobOf` already gives the job. The row then no
  longer waits for the session, so the comment about `undefined` goes.
- The room is enough. I added a fifth link to the signed-out header in the page: one row and no cut label in
  RU and EN at 320, 360, 761, 800, 900 and 1000 px. The smallest gap to «RU | EN» is 43 px (RU, 761 px).
- Also change, in the same commit:
  - `tabBar.test.ts` (two cases that expect four), `shell.test.ts` ("draws four jobs signed out"),
    `tests/app/states.js` (the case with `out.jobs === 4`), the signed-out goldens;
  - `FEATURES.md` "Chrome" (the navigation and "lights no job"), `DESIGN.md` "Jobs", the comment at the top of
    `nav.ts`, and the decision of 2026-12-30, which says "only for a signed-in reader";
  - S4-2, and the answers to S4-5 and S4-7.

### S4-2 - the plate of «Хоумбрю» does not say what the page is for - risk - defect

- Now, 390 px, signed out: «Списки» says «Соберите находки в список и отправьте игрокам ссылкой. Список
  хранится в аккаунте...». «Хоумбрю» says only «Войдите, чтобы создавать свои предметы.» From 761 px a line
  under the heading explains the page; on a phone it is absent.
- Follow «Списки». After O5 each signed-out reader can press the job, and «Хоумбрю» alone does not explain it.
- Fix: up to 760 px, pass ``lead={`${t.hbEmpty} ${t.hbSignIn}`}`` in `HomebrewPage.svelte`. Both strings exist in
  RU and EN: «Свой предмет ищется вместе с книгами, виден в «Таблицах» и попадает в списки. Войдите, чтобы
  создавать свои предметы.» Do not use it from 761 px, where the line under the heading says the same.

### S4-5 - the «Хоумбрю» group of the tables is hidden signed out - risk - owner choice

- Now: signed in, the tables have the group «Хоумбрю». Signed out it is absent, and its address opens a sign-in
  plate. At 1180 px that page then lights no group. At 390 px the picker says «Хоумбрю», and by the code its
  sheet does not list it.
- This is O5 one level down. The decision of 2026-09-30 hides the group and gives no reason for it.
- Recommended: show it always, as O5. Fix: `groups = TABLE_NAV` in `TableNav.svelte`, with the build that has no
  sign-in still excluded (`!!app.env.cloud`). The signed-in head already has this width: the rows start at
  244 px with and without the group at 1000, 1080 and 1180 px in RU and EN.
- Trade-off: a signed-out reader gets one more link that ends at a plate.

### S4-7 - the pin, signed out - nit - owner choice

- Now: signed out, `/lists` and `/tables/homebrew` offer «Открывать при запуске»; `/homebrew` does not. The spec
  gives the reason for `/homebrew` (owner, 2026-11-04): the app would open at a sign-in wall. The reason is the
  same for the other two.
- Recommended: follow `/homebrew`, and draw no pin on the three pages signed out. On `/lists` «Ещё» then has
  no item, so it goes too: `pin={signedIn}` in the wide head and the menu inside `{#if signedIn}` in the narrow.
- Trade-off: a reader who pinned the page and signed out unpins it by a pin on another page, as on `/homebrew`.

### S4-8 - who says that a sign-in is needed - nit - owner choice

- Now, signed out: «Сохранить себе» has the second line «Сначала вход в аккаунт». On a phone «Печать» stands in
  the same menu, needs the same sign-in and says nothing. The add menu's «Новый список» says «нужен вход»: a
  third wording. «Сохранить в мои списки» says nothing.
- Recommended: no control says it. Each press opens a prompt that gives the reason and «Отмена», so the lines
  add no information. Remove `saveItemSignIn` and `needsSignIn` with their uses. This frees bytes.
- It removes visible text, so it needs the owner's yes (`DESIGN.md`, The Clarity Rule). If the owner keeps the
  lines, use one wording and add it to «Печать».

## Page against page

### S4-3 - `/homebrew` finds names only and says that it read the descriptions - risk - defect

- Steps: as `gm3`, type «деревянный», a word of 15 descriptions.

  | Page | Result |
  |---|---|
  | `/tables/homebrew` | 15 rows |
  | `/search` («деревянный клинок») | 15 rows |
  | `/homebrew` | 0, «Нет совпадений с «деревянный» в названиях и описаниях этой таблицы.» |

- The sentence is false in two parts: the search does not read descriptions, and the page is not a table. The
  reader concludes that the item does not exist.
- Follow the tables and the search. The same own items must answer the same words. `FEATURES.md` ("The Items
  tab") names the name-only rule, so the spec line changes too.
- Fix: in `HomebrewPage.svelte` filter with `matches` from `lib/search.ts`, with `statLineFor` as the tables do,
  and use `t.emptySearch` in place of `t.emptyQuery`. `matchRecords` and `recordMatches` then have no caller:
  delete them. If there is no room for it, correct the sentence only.
- Add one case with a word of a description.

### S4-4 - one action, «Убрать» in the row and «Удалить» in the bar - risk - defect

- Now, on the owner's list: a row's menu says «Убрать из списка», and the toast says «Убрано из списка» with
  «Вернуть». The bar says «Удалить (1)», in red, for the same action with the same toast.
- On `/lists` and `/homebrew` the same red «Удалить (N)» is a real delete: it asks, and it has no undo. The owner
  can fear that the own item goes. The set and rule cards already say «Убрать» for a member.
- Follow the row. Fix: `t.hbRemoveMember` («Убрать» / "Remove") in place of `t.del` in the two places of the bar in
  `ListPage.svelte`. Update `FEATURES.md` "Lists" and the tests that press «Удалить (N)» there.

### S4-6 - four designs for "nothing found" - nit - defect

| Page | Glyph | Cause | Button |
|---|---|---|---|
| Tables, search | yes | yes | gold: «Сбросить фильтры», «Очистить поиск» or «Искать ... везде» |
| Owner's list, shared list | no | no | small and plain: «Сбросить всё» |
| `/homebrew`, a text | yes | yes | none |
| `/homebrew`, a filter | yes | yes | small and plain: «Сбросить фильтры» (code) |
| `/lists`, sources, sets, rule cards | no | no | none, and the line is not a heading (code) |

- Follow the search page (`DESIGN.md`, "Empty state": the cause and one reset).
- Fix, smallest first:
  1. `/homebrew`: with no filter picked, draw «Очистить поиск» (`t.clearSearch`), which empties `homebrew/items`.
     Make both buttons primary and of the normal size.
  2. The two list pages: `glyph="kindItem"`, and the button primary and of the normal size. «Сбросить всё» is the
     correct word there, because it empties the text and the filter.
  3. `/lists`, sources and cards: `<Empty title={t.nothing} />`. No button: the box above has its own cross.

### S4-11 - the prompt of a page's own search box - nit - defect

- Now: «Найти в таблице», «Найти в списке», «Найти список», «Найти источник», «Найти комплект», «Найти карту
  правил», but «Поиск» on the Items tab. «Поиск» is the word of `/search`, which reads the whole catalog. The
  box is already named «Найти предмет» for a screen reader.
- Fix: `placeholder={t.hbFindOwn}` in `HomebrewPage.svelte`, and one word in `FEATURES.md`.

### S4-13 - the view switch with nothing to view - nit - defect, phone against desktop

- Now: `/tables/homebrew` signed out at 390 px draws «Список | Сетка» over the sign-in plate. From 761 px it
  does not. By the code the same holds for an account with no own item.
- Follow the desktop. Fix: draw it in the narrow `PickerRow` of `TablesPage.svelte` only when
  `table !== 'homebrew' || rows.length`.

### S4-14 - a failed import - nit - defect

- Code: items say «Не получилось импортировать. Проверьте соединение...». Lists say «Не получилось. Проверьте
  соединение...». Rule 2 wants the verb and allows the short line on the account page only.
- Fix: `t.hbImportFailed` in the last branch of `send()` in `ImportPanel.svelte`; its text names no item.
- The four downloads use the short line too. Name them in the departure of rule 2: a new string costs more than
  it gives.

### S4-17 - ticked rows of the owner's list - nit - owner choice

- Now: tables, search, `/homebrew` and the shared page offer «В список» and «Печать» for ticked rows. The owner's
  own list offers neither. To print three cards of a shop, the owner opens the players' link to the same list.
- Recommended: add «Печать» in a later task, because the head prints the whole list only. Leave «В список» out.
  The bundle has no room now, and at 1180 px the bar's line is almost full.

## Names, icons and words

### S4-9 - «Тип» and «Вид» - nit - defect

- Now: on one job, «Хоумбрю», the filter says «Тип: Предметы, Расходники, Снаряжение» and the editor says «Вид:
  Предмет, Расходник, Снаряжение». In English it is "Type" and "Kind". The filters of the search, the tables
  and the rolls say «Тип», and «Вид» also names the list or grid switch.
- Follow «Тип». Fix, dictionary only: `hbKind` to «Тип» / "Type", and «Вид, источник» to «Тип, источник» in
  `quickNote` ("Its type, source"). The next field stays «Тип снаряжения». Update `FEATURES.md`.

### S4-10 - old names after the renames - nit - defect (rule 4)

- The editor's missing item, and its "deleted on another device" box, lead to the page «Хоумбрю» with a button
  «К моим предметам» / "To my items". The missing list leads to its page with «Списки».
  Fix: use `t.srcHomebrew` in both places and delete `hbToMyItems`. The way back of the editor has that name.
- `pages/src/en/privacy.html` sends the reader to "the My lists page"; the page is "Lists". The Russian copy is
  correct. Fix the words; it costs no bundle.

### S4-12 - icons - nit - defect

- «Поделиться» has the share icon on a record, in the dialog, the pane and a roll result. On the owner's list it
  has the chain, which means "copy a link" everywhere else. Fix: `<Icon name="share" />` in `ListPage.svelte`.
- «Изменить» of an own item has the speech bubble, which is the note's icon in the list rows. On the set and rule
  cards «Изменить» has no icon. Fix: remove the icon from the two «Изменить» in `PickRow.svelte`, and correct
  "with the same icons" in `FEATURES.md`. Or keep it: no function is lost.

### S4-15 - words - nit - defect

All are changes of the dictionary. Take them in one edit.

| Concept | Now | Follow |
|---|---|---|
| The GM's link, RU | «Ссылка мастера» on the page, «Ссылка для мастера» in the panel, the toasts, the request | «Ссылка для мастера» |
| The GM's link, EN | "GM link" (three places) and "GM's link" (three places) | "GM's link", as "Players' link" |
| The GM's note on a GM link | the button «Заметка мастера» opens the box «Только для мастера» | the button takes `noteHid`; `noteGmLink` goes |
| A row of a list, EN | "10 items of 100", then "limit of %n entries", "1 entry without a price", "hidden entries" | "item"; RU is «позиция» in all of them |
| The fold of the requests, EN | "Open" / "Show less" for «Открыть» / «Свернуть» | "Open" / "Close" |
| A failed copy, RU | «Не удалось скопировать», all other failures «Не получилось ...» | «Не получилось» (four strings) |
| The reader's own copy | «Сохранить себе» / "Save to Homebrew"; the English failure says "to your items" | "Could not save the item to Homebrew." |
| The product in the two imports, RU | «Приложение читает версии ...» for lists, «Сайт читает версии ...» for items | «Сайт» in both (EN: "The site") |

### S4-16 - two links «Хоумбрю» on one screen - nit - owner choice

- Now: signed in, from 761 px, `/tables` shows the job «Хоумбрю» in the header and the group «Хоумбрю» in the
  row under it. The first edits the items and the second reads them. The switch beside the equipment tables
  names the same items «Свои предметы».
- Recommended: keep both names. The word is the source of the records, as «Core» is, and the underline shows the
  level. With «Свои предметы» the head takes one more line in RU at 1000 px: the rows start at 275 px and not
  at 244 (measured in the page). At 1080 and 1180 px, and in EN, nothing moves.
- Condition for the other answer: the owner sees readers press the wrong link.

### S4-18 - a stale line - nit - defect in the spec

- `FEATURES.md`, "Chrome", "Escape" says "the shared page has no mode and keeps its bar". The build has the mode:
  «Взять предметы» opens it, the second Escape leaves it, and the focus returns to «Взять предметы» (1180 px).
  The build is correct and equal to the other pages. Fix the sentence.

## Consistent, no change

- **Record surfaces.** The dialog, the pane and the page have the same actions in the same order and the same
  «Ещё», for a catalog record and an own item, signed out and in. Up to 760 px «Печать» and «Изменить» lead «Ещё».
- **Selection bars.** «Снять выделение» is last in each one. The main action is the page's next step.
- **Confirms and undo.** A server delete asks, and its text names the consequence. A removal from a list or a card
  has «Вернуть». The account delete is a named departure.
- **Sign-in plates.** All five pages draw one plate. A prompt after a press has «Отмена».
- **Creates.** «Новый <...>» with the plus on each page; the forms say «Создать».
- **Different, and the specs say so:** the print set that is not found keeps its page heading (contract); a row of
  `/homebrew` opens the editor and not the card; list filters are a sheet at each width; the shared page's add
  is a sheet; «Удалить список» says its noun because the page also has entries.

## Suggested order

1. S4-1, S4-2 with O5. Ask the owner about S4-5 and S4-7 together, as "the rest of O5".
2. S4-3 with the first step of S4-6 (one file).
3. S4-4, S4-9, S4-10, S4-11, S4-12, S4-14, S4-15: words and icons, one set of goldens.
4. S4-13, the rest of S4-6, S4-18.
5. S4-8 and S4-17 wait for the owner. S4-16: no change.

## Limits

- The fake backend only. Real phones, a real screen reader and paper were not tested.
- `/nope` and an unknown `/i/` address did not draw through my script; I read their code.
- English was checked in the dictionary, and on the page only for the widths of S4-1 and S4-16.
- No fix was built. "In the page" means that a script changed the drawn page.
