# DEBT.md - defects kept on purpose, owed to a named task

A live defect the app ships on purpose, with the task that owes its fix. Each
entry reads **Where** / **What** / **Why deferred** / **How to verify the
fix**, is written in the batch that decides to defer it, and is deleted by
the batch that pays it. Sections are the tasks that owe the entries; a
section with no entry left is deleted. A kept design is a decision
(`docs/decisions/`), not an entry; a refactor question with no
user-visible defect does not belong here. Why this file is the home:
`docs/DECISIONS.md`, "Kept defects live in `docs/specs/DEBT.md`, grouped by
the task that owes them".

## Visual leftovers (task `57-debt`, owner first)

### D131 - four catalog cards print their rules text under the compact floor

- **Where**: `app/src/components/PrintCard.svelte` (`SHORTFALL`), on the compact sheet.
- **What**: under the compact floor of 3.7cqw (4.5 pt), these cards print at (cqw):
  RU color `voa4_t4i` 3.4, `voa4_a3` 3.3 (the longer rest-limit wording, owner,
  2026-12-22), `mt1` 3.6 and `mt20` 3.5; RU black and white `voa4_a3` 3.4; EN color
  `mt20` 3.5. A color card shrinks so its burden and tier marks clear the tags and the
  name; the black-and-white card shrinks so its text prints whole (`FEATURES.md`,
  "Print").
- **Why deferred**: at the floor the text overruns the card, and a smaller mark or a cut text
  changes the Figma layout. A shorter Russian text (6-7 % fewer characters, tried on
  2026-11-12) did not lift `voa4_t4i` or `voa4_a3` above 3.4cqw (the fit steps by 0.1cqw, so 3.5cqw does
  not fit either), so the owner had the previous wording restored.
- **How to verify the fix**: `UNDER_FLOOR` in `tests/app/print.js` is empty and the
  catalog sweep passes.

## Account and API leftovers (task `57-debt`, owner first)

### D142 - only the ZIP download has the link to the AI page

- **Where**: `app/src/components/ListsPage.svelte`, `ListPage.svelte`, `HomebrewSources.svelte` and
  the homebrew selection bar (every «Скачать JSON»); `AccountPage.svelte` has the one link.
- **What**: the owner asked for one link «Читать эти данные через ИИ-ассистента или API» in each
  export place (2026-11-12). It is only in «Ваши данные» beside «Скачать мои данные (ZIP)»
  (`FEATURES.md`, "Exports"); «Скачать JSON» sits in menus and selection bars that have no row
  for a link.
- **Why deferred**: a link in a menu or a selection bar is a layout change of four places;
  the AFK default of 2026-11-17 kept the one link, and the owner confirms or asks for the rest.
- **How to verify the fix**: a component test of each place that downloads JSON reads the link
  to `ai.html` of the language on screen, and ends with `expectNoA11yViolations`.

### D143 - a name with a `$` pattern changes the sentence it is put into

- **Where**: every `.replace('%s', value)` with a string value in `app/src/` (for example
  `RequestsPanel.svelte`, `noticeChanged` and `noticeDeleted`, and `ListsPage.svelte`, the
  `quoted` names of the gone lists).
- **What**: `String.prototype.replace` reads `` $` ``, `$'`, `$&` and `$$` in a string value, so a
  list or item name that holds one copies part of the sentence into it. Another reader writes
  the names of a notice, so the text is not only the reader's own.
- **Why deferred**: a project-wide change of about 90 call sites; Svelte escapes the text, so no
  markup gets through, and about 20 call sites (the connected apps, the cards tab) already use
  `replace('%s', () => value)`.
- **How to verify the fix**: a unit test puts the name `` a$`b `` into `noticeChanged` and
  `quoted` and reads the name unchanged in the sentence; no string-valued `.replace('%s'` is left
  in `app/src/`.

## Number field leftovers (task `number-field-focus`, owner first)

### D144 - a number field loses the keyboard focus when a step disables its own button

- **Where**: `app/src/components/NumberField.svelte` (the «-» and «+» buttons at the range ends).
- **What**: a keyboard reader who presses «-» or «+» to the end of the range disables that button,
  and a disabled button cannot hold the focus, so the focus falls to the page and the reader
  loses the place. `PickQty.svelte` moves the focus to the field in that case; `NumberField` does
  not.
- **Why deferred**: found while the take count got its own steps; `NumberField` is outside that
  change, and a fix touches every number field in the app.
- **How to verify the fix**: a component test presses «+» by keyboard (`click` with `detail === 0`)
  up to the maximum and reads the focus on the field, and the same for «-» at the minimum.

## Menu placement leftovers (task `57-debt`, owner first)

### D145 - a three-line toast can still sit under a menu that ends above the toast band

- **Where**: `app/src/components/overlay.ts` (`TOAST_BAND`, `--overlay-clear`), `Toast.svelte`.
- **What**: `openOverlay` lifts the toast only when a menu reaches the bottom 80 px of the window.
  A three-line toast is 110-130 px tall, so a menu that ends 80 to 130 px above the bottom edge
  still overlaps it.
- **Why deferred**: found in the PH1 review; the band is a fixed number and a measured toast
  height needs a layout read on every toast.
- **How to verify the fix**: `tests/app/` opens a menu that ends 100 px above the bottom, shows a
  three-line toast, and reads no overlap of the two boxes.

### D146 - a menu can flip from down to up in the middle of a scroll

- **Where**: `app/src/components/overlay.ts` (`place`).
- **What**: `place()` chooses the side again on every call, so a menu that fits below the control
  can jump above it while the page scrolls and the room below shrinks.
- **Why deferred**: found in the PH1 review; keeping the side needs a rule for when to release it
  (a resize, a new open), which is a design choice.
- **How to verify the fix**: a component test scrolls the control toward the bottom edge after the
  menu opens and reads `data-side` unchanged until the next open or resize.

## Add sheet leftovers (task `57-debt`, owner first)

### D147 - the list rows of the add sheet are radios with no arrow-key navigation

- **Where**: `app/src/components/ListRows.svelte` (the `choose` mode, `role="radio"` rows).
- **What**: each row is a tab stop and the arrow keys do nothing, so a keyboard reader with 50
  lists tabs through every row to reach «Новый список» and the folds. The search box from 8
  lists narrows the rows. The APG radio group wants a roving tabindex.
- **Why deferred**: found in the B1 review of the add sheet; the change touches the `toggle` and
  `add` modes of the same component on every page, and no owner rule asks for it yet.
- **How to verify the fix**: a component test presses the arrow keys in the sheet's rows and
  reads the checked row and the single tab stop moving with them.

## Homebrew art leftovers (task `57-debt`, owner first)

### D149 - the picture bucket takes any bytes that say they are a picture

- **Where**: `supabase/migrations/20261014120000_homebrew_art.sql` (the MIME list of the
  `homebrew-art` bucket); `preview/api/me-homebrew.mjs` (`webpSize`, the check it goes around).
- **What**: the bucket reads the declared type only. The account API checks the WebP header, but
  the app uploads straight to Storage, so a signed-in session can put any file of 200 KB or less
  at a public URL by declaring `image/webp` or `image/jpeg`. Storage answers the declared
  picture type, so a browser does not run the file.
- **Why deferred**: a nit of the security review; the fix is a check in the database or every
  upload through the Worker, which costs a request of the daily limit for each picture.
  Production sends such a file with no `X-Content-Type-Options` and no
  `Content-Security-Policy` (GET, 2026-12-24; a HEAD answers other cache headers).
- **How to verify the fix**: a `tests/db/` or Worker test uploads a body that is no picture as
  `image/webp` and reads a refusal.

## Global review leftovers (task `57-debt`, owner first)

### D150 - the import button counts what the press skips

- **Where**: `app/src/components/HomebrewImport.svelte` (the «Импортировать (N)» label and the
  "already there" name lines).
- **What**: with «Пропустить», the button counts the held objects too (7 where 5 are skipped),
  and the "already there" line shows the names of the file, not the names the account holds.
- **Why deferred**: it works as `FEATURES.md` says; postponed, so that the last release
  of the review holds only its risk and two small fixes (2026-12-24).
- **How to verify the fix**: a component test imports a file of held keys with new names and
  reads the count that the press writes and the held names.

### D151 - a roll result under 240 px of content breaks the name into letters

- **Where**: `app/src/components/RecordCard.svelte`, a roll result, at 200 % zoom of a 360 px
  phone.
- **What**: the picture stays beside the text, so the name breaks to one or two letters a line.
- **Why deferred**: it is under the 320 px floor of WCAG 1.4.10.
- **How to verify the fix**: `tests/app/` reads `/en/roll/std` at 180 px and the picture stands
  above the text.

### D152 - an unknown share link says that the owner removed it

- **Where**: `app/src/lib/dict.ts` (`shareGoneSub`), the `/s/<token>` page.
- **What**: a mistyped address reads «Владелец удалил эту ссылку или список.», which is false.
- **Why deferred**: a nit of the second test pass; a new text in both languages.
- **How to verify the fix**: the page of an unknown token also names a wrong address, as
  `/p/<id>` does, in both languages.

### D153 - a failed «Выйти» signs the device out and says that it failed

- **Where**: `app/src/ports/supabase.ts` (`signOut` returns `failed` for each error).
- **What**: auth-js clears this device on a failed `local` sign-out, and the toast «Не
  получилось. Проверьте соединение и попробуйте ещё раз.» then contradicts the page.
- **Why deferred**: older than the dependency update that showed it; no data is lost.
- **How to verify the fix**: a port test fails a `local` sign-out and reads no failure toast on
  a signed-out page.

### D154 - a failed background load of the signed-in pages is not retried

- **Where**: `app/src/components/pages.ts` (`loadPages` stops at the first failure).
- **What**: `FEATURES.md` says both chunks load once signed in; after one failure nothing loads
  the rest until the user changes, so the print page can need a connection when it opens.
- **Why deferred**: a page still loads when it opens.
- **How to verify the fix**: a test fails the first load, raises the `online` signal and reads
  the print page loaded.

### D155 - one lost background stylesheet fails a later chunk

- **Where**: `app/src/ports/page.ts` (`lostStyles`) and the chunk load of `app.svelte.ts`.
- **What**: a chunk load waits for every failed app stylesheet, not only its own, so a print
  stylesheet lost in the background can fail a download and count toward the stale line.
- **Why deferred**: it needs two failures in one page load.
- **How to verify the fix**: a test loses the print stylesheet and then downloads with no
  failure.

### D157 - very narrow windows scroll sideways a little

- **Where**: a page at 301 px with a classic scrollbar (the header wraps from 300 px of window
  width, the scrollbar included); `#/search` content at 180 px.
- **What**: the page scrolls about 15 px sideways.
- **Why deferred**: under the 320 px floor, and not a regression.
- **How to verify the fix**: `tests/app/` reads no sideways scroll at both widths.

### D158 - a short line in a folded request shows no reason

- **Where**: `app/src/components/RequestsPanel.svelte` (`LINES_SHOWN`).
- **What**: a request of more than five lines can be short only in a folded line, so
  «Принять доступное» draws with no visible reason.
- **Why deferred**: the fold opens with one press.
- **How to verify the fix**: a component test seeds a short sixth line and reads the reason on
  the fold row or at the button.

### D160 - «Сохранить как новый» drops the picture of a held draft

- **Where**: `app/src/lib/pending.ts` (`HeldDraft` has no picture name) and
  `HomebrewEditor.svelte`.
- **What**: the draft that a session end held for an item deleted elsewhere loads with no saved
  picture, so the new item has none.
- **Why deferred**: it needs a session end and a delete on another device together.
- **How to verify the fix**: a component test carries such a draft and reads the picture name
  in the create.

### D161 - the session-ended toast stays after a sign-in in another tab

- **Where**: `app/src/state/app.svelte.ts` (`sessionEnded`).
- **What**: the error toast still asks to sign in although the reader is signed in again.
- **Why deferred**: a close press removes it.
- **How to verify the fix**: a state test signs the same user in and reads no toast.

### D162 - two actions have the name «Обновить страницу»

- **Where**: `app/src/App.svelte` (the error boundary) and the stale-code line.
- **What**: the boundary's button draws the page again and does not reload; the stale line's
  button of the same name reloads.
- **Why deferred**: `COVERAGE.md` pins the redraw; a new label or a real reload is a product
  choice.
- **How to verify the fix**: a component test reads two names, or a reload from the boundary.

### D163 - the terms do not name the backup that outlives a delete

- **Where**: `pages/src/terms.html` and `pages/src/en/terms.html`, "Your content".
- **What**: the terms allow the site to store content «пока вы их не удалите»; a backup holds it
  up to 30 more days. The privacy page says so.
- **Why deferred**: the privacy page is correct and the terms link to it.
- **How to verify the fix**: both terms pages name the 30 days or send the reader to them.

### D164 - the backup row of the usage report can warn on a normal day

- **Where**: `tools/supabase/usage-lib.mjs` (`BACKUP_WARN_HOURS = 36`).
- **What**: scheduled runs drift by hours, so a healthy backup can pass 36 h before the report
  reads it.
- **Why deferred**: a warning leaves the run green; `fail` waits for 72 h.
- **How to verify the fix**: a unit test of the row at the longest normal gap reads `ok`.

### D165 - the fake's own items use the rest-limit wording that the catalog forbids

- **Where**: `app/src/ports/fake-cloud-seed.ts` («Раз за отдых»); a README screen shows one.
- **What**: `I18N.md` requires «раз до следующего отдыха»; `tests/derived.js` checks the
  catalog text only.
- **Why deferred**: fixture text; a change moves goldens and the README screens.
- **How to verify the fix**: the seed holds no «раз за ... отдых».

### D167 - a Back with no left row can land short on a long table

- **Where**: `DrawShare` (long tables, lists and homebrew pages); `place()` in `Shell.svelte`.
- **What**: the browser restores the scroll while the page holds its first 60 rows and clamps it.
  A Back to the row of a record waits for the rows and brings the row into the window; a return
  with no left row (from another job) stays where the clamp put it.
- **Why deferred**: the cure draws every row in one task on a `history` arrival, which costs a long
  task on a slow phone.
- **How to verify the fix**: scroll `/tables/eq_weapon` to 20000 px, open another job, press Back,
  and read the same offset.

### D168 - the grid switch of a long table takes about 1 s on a slow phone

- **Where**: the «Сетка» switch of `/tables/eq_weapon` (`DrawShare`).
- **What**: the switch takes 0.8-1.3 s at 4x CPU against the 500 ms of `PRODUCT.md`.
- **Why deferred**: a first share of 24 rows is the untried fix; it was not asked for.
- **How to verify the fix**: case 158 of `tests/app/states.js` logs a view switch under 500 ms.

### D169 - three small wraps and cuts on a phone

- **Where**: the search placeholders of a table («Найти в таблице» beside «Фильтры · N») and of a
  list («Найти в списке» beside «Выбрать»); the card picker's placeholder in the item editor;
  «Просмотр» in its row; the two-line supplement tag.
- **What**: at 320 px the two placeholders lose their last letters, and «Просмотр» and the tag take a
  line of their own (measured 2026-12-30).
- **Why deferred**: a nit; the short placeholder «Найти» says less, and the wraps have no named fix.
- **How to verify the fix**: at 320x640 in Russian each placeholder fits its field.

## Pick list leftovers (task `57-debt`, owner first)

### D170 - a long picker name takes two lines on a narrow phone

- **Where**: `app/src/components/RollSelect.svelte`, the roll pages with a picker.
- **What**: at 320 and 360 px a long name of the choice takes two lines, so the results line and
  the first card move down (Russian, measured 2026-12-31). The roll button does not move.
- **Why deferred**: a fixed two-line height stops it and costs 10 px of the first screen on each
  choice; the owner decides.
- **How to verify the fix**: `tests/app/` reads one top of «Свой бросок» for each choice at 320 px.

### D171 - the roll button under the picker does not read as one design

- **Where**: `app/src/components/RollPanel.svelte`, the two columns from 1000 px.
- **What**: the button goes under the picker when the longest option leaves no room, and it is then
  narrower than the picker. In English it is beside the picker for some sources and under it for
  others, so it moves on a change of source.
- **Why deferred**: the fix (the button always takes its own line) adds 48 px of height in English;
  the owner decides.
- **How to verify the fix**: at 1180 px the button has one place under the picker on every source,
  in both languages.

### D172 - in a sheet, a press on the scrim closes an open list and the sheet together

- **Where**: a `<select>` popup and the `PickSelect.svelte` panel inside a `Sheet`.
- **What**: the press closes both, so a choice that was not sent is lost.
- **Why deferred**: a nit of the review; the reader opens the sheet again.
- **How to verify the fix**: `tests/app/` presses the scrim with the list open and finds the sheet
  still open.

### D173 - the focus is lost if the entries drop under 8 while the pick panel is open

- **Where**: `app/src/components/PickSelect.svelte` (`long`).
- **What**: the panel stays while it is open; its close then replaces the button with a select, and
  the focus falls to the page (by reading the code, not reproduced).
- **Why deferred**: it needs a delete on another device while the panel is open.
- **How to verify the fix**: a component test opens the panel at 8 entries, drops to 7, presses
  Escape and reads the focus on the select.
