# Third review - flows, regression and live site (ux-review, agent B)

Verdict: fix-then-close, with no blocker. S2-1 to S2-10 are closed. The fix of S2-1 brings one regression
from 1440 px: Back can move the reader to the top of a long table (T2-1). Fix it in the next release. The
other two are small. The live site is clean.

Reviewed: the released tree (4a3dd86d; `app/` equals the branch tip) at `http://127.0.0.1:52352`, in headless
Chrome through `tests/app/driver.js`, and the Back flows also in WebKit 27.2. The live site was read signed
out, in fresh profiles. Scripts and screenshots:
`C:\Users\Ignat\AppData\Local\Temp\claude\s\260831353450\scratchpad\third-b`.

| Id | Severity | Kind | Size | Defect |
|---|---|---|---|---|
| T2-1 | risk | defect, regression | from 1440 px | Back jumps to the row of the detail pane, although the reader had scrolled away from it |
| T2-2 | nit | defect | all | Back to a long table takes back a scroll that the reader makes while the rows draw |
| T2-3 | nit | defect | all | «Выйти» on `/account` drops the keyboard focus |

## Defects

### T2-1 - Back jumps to the row of the detail pane

- Steps, signed in at 1440x900:
  1. Open `/tables/eq_weapon` and press the 4th row. The pane shows the record.
  2. Press «Выбрать», tick that row, scroll down and tick the 41st row (scroll 3844).
  3. Press «Печать» in the bar, then Back.
- A second path, signed out: press the 4th row, scroll to 4000, press «Поиск» in the header, then Back.
- Expected: the scroll before the press, as with no record in the pane.
- Actual: the page goes near the top, to the row of the pane.

  | Table and path | Size | Scroll before | After Back | After Back, no record in the pane |
  |---|---|---|---|---|
  | `eq_weapon`, print | 1440 | 3844 | 247 | 3844 |
  | `eq_weapon`, search | 1440 | 4000 | 136 | 4000 |
  | `eq_weapon`, search | 1920 | 4000 | 46 | 4000 |
  | `dragons_vault`, search | 1440 | 5000 | 127 | 5000 |
  | `dragons_vault`, search | 1920 | 5000 | 37 | 5000 |
  | `alt_item`, search | 1440 | 5000 | 162 | 5000 |
  | `alt_item`, search | 1920 | 5000 | 72 | 5000 |

  WebKit does the same (1440 px, search: 4000 to 137). In a table of 60 rows (`core_item`) the scroll
  is kept, but the focus goes to the row of the pane, 1714 px above the window.
- A way that keeps the pressed link («Списки», «Бросок») is correct: the focus stays on the link.
- Cause: `Shell.svelte` notes `aside[data-record]` as the left row, also when that row is out of the window.
  Before this release `place()` only focused that row with `preventScroll`. Now it also scrolls to it.
- Smallest fix: note the pane's record only while its row is in the window. The dialog's record stays noted
  always, because previous and next can move it (the second form of S2-1). With no noted row the focus goes to
  `#main` and the browser's restore holds. Past the first 60 rows that is D167, as before.
- Test: case 126 with the pane open, a scroll of 4000 px in `eq_weapon`, the search and Back, at 1440 px.

### T2-2 - Back takes back the reader's own scroll

- Steps: open row 301 of `/tables/eq_weapon`, «Открыть страницу», Back. Scroll up while the rows still draw.
- Expected: after the reader scrolls, the page does not move by itself.
- Actual: the page first shows the rows near number 60, then jumps to row 301, also after the reader's scroll.

  | Size | CPU | Rows first drawn to the jump | Scroll of the reader | After the jump |
  |---|---|---|---|---|
  | 390x844 | 1x | 0.5 s | 6536 to 5936 | 42247 |
  | 390x844 | 4x | 4.6 s | 6536 to 6236 | 42247 |
  | 1180x800 | 1x | 0.9 s | 5813 to 5213 | 31222 |
  | 1180x800 | 4x | 4.3 s | 5813 to 5213 | 31222 |

  The scroll was made by a script, and this host is slow, so the times are an upper estimate.
- The jump goes to the correct row. The wait is the price of the small fix of S2-1; only the lost scroll is new.
- Smallest fix: in `place()`, let a `wheel`, `touchmove` or scroll key during the wait drop the scroll and keep
  the focus with `preventScroll`. If it is not fixed, add one line to D167.

### T2-3 - «Выйти» on the account page drops the focus

- Steps: as `gm1` open `/account`, focus «Выйти» or «Выйти на всех устройствах», press Enter. Seen at
  390 and 1180 px.
- Expected: the focus on the header's «Войти» (`FEATURES.md`, rule 20, the case «Выйти»). The «Выйти» of
  the header menu does this, also on `/account`.
- Actual: `document.activeElement` is `body`. The next Tab goes to «Войти через Google», and the toast says
  the sign-out, so the harm is small.
- Cause: the new `giveBack` of `AccountPage.svelte` focuses the pressed button, which has left the page. The
  defect is probably older: before `giveBack` nothing moved the focus there (read in the diff, not run).
- Smallest fix: when `at` has left the page, focus the header's «Войти», else `#main`.

## The S2 findings

| Id | Result | Proof |
|---|---|---|
| S2-1 | closed; T2-1 and T2-2 come from its fix | `eq_weapon` row 301 at six sizes: the offset within 6 px, the focus on the row, the row in the window. After 8 steps of the walk the row is in the window. An own list of 100 entries at 390, 1180 and 1440: within 1 px. WebKit at 390, 768, 1180 and 1440: the same |
| S2-2 | closed | 390, 768, 1440 and WebKit: the same offset, the focus on row 41 |
| S2-3 | closed | 320, 360, 390: the row ends and the line starts at 177 px |
| S2-4 | closed | 390, 768, 1440: 5 taken, «100 зол.», «Итого: 100 зол. · 1 позиция без цены». An item that left the list draws `-` and counts in no total |
| S2-5 | closed | 390, 1180: the focus stays in the dialog; 1440: in the pane |
| S2-6 | closed | Record page, dialog, roll card and selection bar, signed out and in, Cancel and Create: «Новый список» |
| S2-7 | closed | After the send and after Escape: «Ещё» at 390, «Все» at 1180 and 1440 |
| S2-8 | closed | «Ещё» at 390, «Печать» at 1180 and 1440 |
| S2-9 | closed | «Скрыть от игроков (0)» |
| S2-10 | closed | No second «Хоумбрю» in the head |

## Regression of 4a3dd86d

The diff of each component was read, and these were run with no defect:

- Selection bars: the catalog, the owner's list and the shared page; Escape order; «Убрать» with undo; the prices sheet.
- Print: the ticks print only themselves with their taken counts (sword 1, potion 5), and the whole list still
  prints whole. Back returns to the list.
- Filter sheet: a pick and close, then a record and Back. A later Back does not move the rows.
- Chips and segmented controls: Space and Enter toggle and keep the focus, at 390 and 1180. The stretched chips
  also take the keys in the filter sheet.
- Empty states: the shared page and own items, with their reset and its focus.
- Name fields: Enter on «Отмена» closes the form and makes nothing; Enter in the field creates.
- Account: «Отключить» gives the focus to «Подключить»; the ZIP button keeps it.
- Pins: none signed out on `/lists`, `/homebrew` and own items; present signed in.
- Own items search: 15 of 39 for «деревянный»; Back from the editor returns to the row.

## Flows walked with no other defect

- Rolls: the alternate tables with a language switch, the whole catalog with a reroll and «Все в список»,
  Bog Witch at four sizes, Back and Forward.
- Dialog and pane: the open menu and Back, two Escape presses, a reload, a window that crosses 1440 px.
- Shared list: a record and Back, a request from a signed-out reader, the sign-in, the owner's receipt, accept.
  The GM link with «Сохранить в мои списки» through the sign-in.
- «Хоумбрю»: the tabs, a new source, an empty save, Back.

## Live site

`https://daggerheart-loot.pages.dev`, 22 addresses in RU and EN at 390 and 1440 px, 88 page loads:

- No page error, no console warning, no failed request, no broken picture, no sideways scroll.
- The only console errors are the 404 answers of the three wrong addresses that were asked on purpose
  (`/i/nosuch`, an unknown `/h/`, an unknown `/s/`). Each draws its own page.
- Deep links are correct: a filter, an anchor, the old ids (`wondrous`, `frames`), the old `#/` form in both
  languages, `/i/en/q1`. Each main page keeps `noindex, nofollow`.
- The release is live: the signed-out bar has «Хоумбрю», and the lone roll result fills its column.
- Nothing was sent, created or signed in.

## Limits

- The fake lives in one page, so two readers at one time were not tested.
- Firefox, a real phone, a screen reader and paper were not tested here.
- No code was changed, so no proposed fix was run.
- Look and wraps belong to the other agents. The screenshots here were read only for flow errors.
- D142 to D168, B3-r4 and B5R-r5 are not repeated.
