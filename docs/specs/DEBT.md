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
- **How to verify the fix**: a `tests/db/` or Worker test uploads a body that is no picture as
  `image/webp` and reads a refusal.
