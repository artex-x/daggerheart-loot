# Study: user flows and interaction

This study lists the problems and the design options found in a walk through the user flows.

Method: headless puppeteer against the test build at `http://127.0.0.1:50600`, at 360x740
(touch) and 1180x720, signed out and as `gm1`, `gm2`, `gm3`. Heuristics and severity come from
the impeccable critique rubric. Screenshots and scripts are in
`C:/Users/Ignat/AppData/Local/Temp/claude/s/620465676432/scratchpad/flows/` (below: `flows/`).

## Verdict

The build is solid. No flow is blocked, no script error occurred, and errors, delete confirms,
undo and the pending action after sign-in work well. The weak point is continuity. The app
loses the reader's place (dialog and Back, search text, roll result), and it hides its own
second half (lists and own items) behind the avatar. On a phone, the main player actions are
two or three taps deep.

Do the usability standards need to increase? Yes, in four areas. Add these rules:

1. The system Back action closes the top layer (dialog, sheet). It does not leave the page.
2. A return to a page (Back or a tab) keeps its query, its roll result and its scroll position.
3. A control has one effect. A control with the name "add" never removes.
4. A primary task of a persona is visible on a 360 px screen without a menu.

WCAG 2.2 AA does not cover these items.

## Heuristic scores

| # | Heuristic | Score (0-4) | Main reason |
|---|---|---|---|
| 1 | Visibility of system status | 3 | Toasts and "Saved" are clear. A card does not show that its item is in a list until the menu opens. |
| 2 | Match with the real world | 3 | Good game terms. Roll numbers on a shared list read as list positions. |
| 3 | User control and freedom | 2 | Undo is good. Back and tab switches lose state. |
| 4 | Consistency and standards | 3 | Phone and desktop show different numbers and different note visibility. The add menu toggles. |
| 5 | Error prevention | 3 | Unsaved-changes guard and typed account delete. Add can remove. |
| 6 | Recognition, not recall | 2 | Lists, own items and purchase requests are hidden in menus. |
| 7 | Flexibility and efficiency | 2 | Bulk select exists. No shortcuts, no next/previous in the dialog. |
| 8 | Aesthetic and minimalist design | 3 | Calm and consistent. The pin control takes a prime position. |
| 9 | Error recovery | 3 | Failed list load has "Retry". Form errors name the field. |
| 10 | Help and documentation | 3 | Contextual "?" help exists. |
| | Total | 27/40 | Good. The gaps are in continuity and discoverability. |

Cognitive load: 2 failed items of 8 (working memory across pages, minimal choices in the
equipment filter sheet and in the header row of the desktop roll page). Moderate.

## Flow coverage

"ok" = the flow completes with no defect that I saw. A number points to a finding.

| Flow | Sign-in | Widths | Result |
|---|---|---|---|
| Roll: std, alt, catalog, supplements (7 opened), mode picker | out, in | 360, 1180 | 2 |
| Tables: browse, filter, dialog, record page, scroll restore | out, in | 360, 1180 | 1 (scroll restore ok) |
| Search: query, no result, record and back | out | 360, 1180 | 2 |
| Record dialog and record page | out | 360, 1180 | 1, 11 |
| Add to list (menu, bulk from table) | out, in | 360, 1180 | 4 |
| Create, delete list; remove entry and undo | in | 360, 1180 | ok, 12 |
| Quantity, price, notes (entry and view) | in | 360, 1180 | 6 |
| Draw from a list | in | 360 | ok |
| Share panel, player link, GM link (panel only) | in | 360, 1180 | 7 |
| Player view and filter entry | out, in | 360, 1180 | 6, 7 |
| Save a shared list, with sign-in in the middle | out to in | 360 | ok |
| Purchase request: send | out | 360 | 5 |
| Notices on a list | in (gm2) | 360, 1180 | ok |
| Print from a list; print signed out | in, out | 360, 1180 | ok, R5 |
| Import: bad file, good file preview | in | 360 | ok (not committed) |
| Homebrew: items, sources, sets, rules, empty, signed out | in, out | 360, 1180 | 3 |
| Homebrew editor: empty save, leave with changes | in | 360, 1180 | ok |
| Account page, account delete panel | in, out | 360, 1180 | ok, 14 |
| Connect an app: consent page | in, out | 360, 1180 | ok (not answered) |
| Language switch with a filter; pin start page | out | 360 | ok |
| Back and forward | out | 360, 1180 | 1, 2 |
| Keyboard only: roll, table, dialog, list | out, in | 1180 | 13 |
| Unknown and old addresses | out | 360 | ok (unknown share: D152, kept) |
| `?hold=rows:fail` on a list | in | 360 | ok |
| Offline after load | out | 360 | tables open |

## Findings

No P0.

### 1. [P1] Back with an open dialog leaves the page

- Flow: browse tables on a phone.
- Steps: open `/roll/std`, press "Таблицы", press row 1, use the system Back.
- What happens: the URL is `/tables` while the dialog is open. Back goes to `/roll/std`. The
  dialog and the table are both gone.
- Why it hurts: on Android, Back is the usual way to close a sheet. The reader loses the table.
  The first history entry can be outside the app.
- Change: push one history entry when a dialog or a bottom sheet opens. Back closes it. Put the
  open item in the address. `PRODUCT.md`, principle 2, already says that the address holds
  "the open item".
- Evidence: `flows/d.cjs` output; `flows/m-table-dialog.png`.
- Effort: M.

### 2. [P1] Search text and roll result are lost after Back

- Flow: search, and roll.
- Steps A: `/search`, type a word, open a result, "Открыть страницу", Back.
- Steps B: `/roll/std`, press "5d12" ("Бросок 40"), open a card, Back.
- What happens: A shows an empty search field and no results. B shows "Бросок 1". A switch to
  "Поиск" and back to "Бросок" does the same. Verified at both widths.
- Why it hurts: in a live session, the GM rolls, checks one rule, and the result is gone. The
  player types the same query again. This breaks "The session does not stop".
- Change: keep the query, the roll result and the scroll position in tab memory (or in
  `history.state`) until a reload. Add a short "last rolls" list (see idea 2).
- Evidence: `flows/e.cjs` output; `flows/m-search-after-back.png`;
  `app/src/components/SearchPage.svelte:68` (`let q = $state('')`).
- Effort: S for the query, M for the roll.

### 3. [P1] Lists and own items are hidden behind the avatar

- Flow: any.
- What happens: the header has "Roll", "Tables", "Search". "Мои списки" and "Мои предметы" are
  only in the account menu. A signed-out reader sees no path to lists except the "В список"
  menu.
- Why it hurts: a list is the inventory of a player and the loot of a GM. A new user does not
  look for it under the initial "G". New requests and notices are also out of sight on other
  pages (opinion: the tab title count and the toast do not replace a badge).
- Change: add a "Lists" destination with a count badge. See redesign R1.
- Evidence: `flows/d-list.png`, `flows/m-gm2-lists.png`.
- Effort: M.

### 4. [P2] "Add to list" removes the item when the list already holds it

- Flow: add to list.
- Steps: as `gm1`, on a roll card press "В список", press "Трофеи" (it has a check mark).
- What happens: the count goes from 2 to 1. The toast says "Убрано из «Трофеи»" with "Вернуть"
  for about 7 s.
- Why it hurts: the control has the name "add". A GM who wants one more copy removes the entry
  and its count, price and note from view.
- Change: a press on a list that holds the item adds one (count +1). Show "in list: 2" with
  "-" and "+" controls, and a separate "Remove". Or rename the menu "Lists" and use real
  checkboxes.
- Evidence: `flows/m-add-menu.png`; `flows/f.cjs` output.
- Effort: M.

### 5. [P2] The purchase request is buried and anonymous

- Flow: player asks the GM for an item (phone).
- Steps: open `/s/player-token-1`, press "Выбрать", tick the box, press "Ещё", press
  "Отправить запрос владельцу".
- What happens: five actions. The page shows no sign before step 2 that a request is possible.
  The request goes with all pieces of the entry ("2 шт.") and no sender name. The sent line
  is memory only (`FEATURES.md`, "Purchase requests: the send"), so a reload removes it. A
  press on the row in select mode opens the row and does not tick it ("Выбрано 0").
- Why it hurts: this is the main action of a player with the GM. With one players' link and
  four players, the GM cannot see who asks.
- Change: put a button "Ask for this" in each open row. In select mode, make the whole row
  toggle the tick. Add an optional name field, remembered on the device. Start the count at 1.
- Evidence: `flows/m-share-select.png`, `flows/m-request.png`; `FEATURES.md` lines near
  "Purchase requests: the send".
- Effort: M (name field also needs the database).

### 6. [P2] Phone hides the notes that the GM wrote for the players

- Flow: player view and owner list, 360 px.
- What happens: desktop shows the box "Для игроков: Последний в наличии." below the item.
  Phone shows only a small speech icon until the row opens.
- Why it hurts: the note is often the important fact (price rule, last piece, curse hint).
  Players use a phone about 80% of the time.
- Change: show one line of the player note in the closed row, in place of the stat line or
  below it.
- Evidence: `flows/d-share-player.png`, `flows/m-share-player.png`.
- Effort: S.

### 7. [P2] Numbers on a shared list mean different things on phone and desktop

- Flow: player view.
- What happens: desktop shows "№ 1", "№ 1", "№ 3", "№ 51" on some rows and none on others
  (these are roll numbers of the source table). Phone shows 1 to 10 (list positions).
- Why it hurts: two rows with "№ 1" look like an error. "Take number 3" means different items
  at the table.
- Change: show the list position on both widths. Keep the book number in the open row.
- Evidence: `flows/d-share-player.png`, `flows/m-share-player.png`.
- Effort: S.

### 8. [P3] A new list from the index does not open

Create a list with "Новый список". The page stays on the index. The next step is almost always
to open the list. Change: open the new list. Evidence: `flows/g.cjs` output. Effort: S.

### 9. [P3] The list name is cut on a phone

At 360 px the owner sees "Список втор..." because the name shares one line with "Выбрать" and
"Ещё". Change: give the name its own line. Evidence: `flows/m-gm2-list.png`. Effort: S.

### 10. [P3] "Share" is not visible on the owner's list on a phone

"Поделиться" and "Печать" are in "Ещё". The share panel then has four more buttons. Change: one
visible "Share" button next to the list name. Evidence: `flows/m-list.png`. Effort: S.

### 11. [P3] The dialog has no next/previous and no visible "open page" link

Arrow keys and swipes do nothing. The link to the record page is the picture only. Change: add
previous and next controls that follow the filtered table order, and a text link. Evidence:
`flows/m-dialog.png`, `flows/o.cjs` output. Effort: M.

### 12. [P3] List delete uses the browser confirm box

The text is good. The box has the browser style and "OK/Cancel" labels, not "Delete". This is
a recorded standard (`FEATURES.md`, standard 10), so see the challenged list. Effort: M.

### 13. [P3] No accelerators for a keyboard user

15 Tab presses reach "1d12". About 79 reach the menu of the tenth list entry. "/" does not
focus search. Change: "/" for search, "r" to roll again, arrows in the dialog and in rows.
Show them in the help box. Effort: M.

### 14. [P3] Account setting "Когда беру из чужого списка" is hard to understand (opinion)

The label and the values ("Спрашивать", "Сообщать владельцу") do not say what "take" does.
Change: add one line of help below the control. Effort: S.

## Personas

- GM at the table (Alex): loses the roll on Back (2); cannot see requests from the roll page
  (3); no keyboard shortcut (13).
- Player on a phone (Casey): Back leaves the list or the table (1); request is deep (5); note
  is hidden (6).
- New user (Jordan): does not find lists (3); "add" removes (4).

## Design ideas

Small:

1. Show a mark on "В список" when the item is in a list.
2. A "last rolls" strip (5 entries) under the roll button, in tab memory.
3. On the desktop roll page, move the pin control ("Открывается при запуске") to "Ещё". It is a
   rare action next to the mode tabs.
4. After an add, the toast offers "Open list".

Bigger redesigns (each replaces a current layout):

- R1. Phone: a bottom navigation bar with Roll, Tables, Search, Lists (badge). It replaces the
  top tab row. It puts primary actions in the thumb zone, removes one row above the content,
  and shows lists and requests. Desktop: add "Lists" to the top bar. Own items become a
  sub-section of Lists or stay in the account menu.
- R2. A "loot tray" for the session: each roll or table pick can go into a tray that stays at
  the bottom of every page. The GM then presses once: "Share with players" or "Save as list".
  It replaces the per-card menu as the main path of a live session. It keeps the current menu
  for direct adds.
- R3. A player inventory view for `/s/`: large rows, player note visible, price and count in
  one right column, and a sticky "Ask the GM" bar. It replaces the table-like view with
  search, filter and select controls at the top. Filters stay behind one icon.
- R4. Record detail as a routed sheet (phone) and a side panel (desktop, from 1000 px). The
  table stays visible and usable, Back closes the sheet, and previous/next walk the rows. It
  replaces the modal dialog.
- R5. Print preview on a phone: show small sheet thumbnails with a page count in place of one
  full-width card per screen. Evidence: `flows/m-print.png`. Effort: M.

Recommended order: R4 (fixes 1 and 11), then finding 2, then R1.

## Challenged decisions

Proposals only. The owner decides.

| Rule and recorded reason | Why change it | Proposal |
|---|---|---|
| "A roll mode starts at its first row on each visit" (`docs/decisions/2026-09-29-...first-row-on-each-visit.md`). Reason: no number must cross between modes; per-mode memory changes all modes. | The reason covers a number that moves to another table. It does not require the loss of a result after Back from a record card. | Keep one memory for each mode. Recommended: restore on Back and on tab return. |
| Homebrew from the account menu, not a tab (`docs/decisions/2026-09-26-homebrew-is-reached-from-the-account-menu.md`), and the Lists tab removed at R10 (`2026-10-28-r10-...`). Reason: golden churn, and a signed-out reader gets a tab that only asks for sign-in; account things belong to the account control. | Lists are a core task, not an account setting. A sign-in page behind a visible tab explains the feature. | Restore "Lists" as a destination (R1). Own items can stay in the menu. |
| Up to 760 px, "Send a request" is in "Ещё" (`FEATURES.md`, purchase requests; `DESIGN.md`, "The Phone-First Rule"). Reason: one action row of 118 px. | The bar height wins over the main player action. | Make the request the primary button on a players' link; move "Print" to "Ещё". |
| A delete that cannot be undone asks the browser confirm (`FEATURES.md`, standard 10). Reason: the server delete has no undo. | A soft delete with a short restore period makes undo possible and removes the dialog. It costs a database change. Low priority. | Keep for now; consider with the next database task. |
| Do not persist filters, search text or selections (`docs/specs/STATE.md`). | No change to storage is necessary. Tab memory or `history.state` is sufficient for finding 2. | Keep the rule; change the page behavior. |

## Not checked

- Real provider sign-in, real server errors, latency, Realtime between two people. The fake
  state does not cross page loads, so I did not test the owner side of accept and decline.
- Real devices, the virtual keyboard, swipe gestures, screen readers.
- Widths other than 360 and 1180 (other studies cover them).
- Saved edits in the homebrew editor, image upload and crop, set and rule membership edits,
  the final import press, ZIP download, clipboard results, PWA install.
- "Allow" and "Refuse" on the consent page (they leave the test site), account delete commit,
  provider unlink.
- `gm4` long-content states. Forward navigation was not tested apart from Back.
