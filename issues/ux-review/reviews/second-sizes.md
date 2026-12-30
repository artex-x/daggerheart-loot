# Second review, agent 1 - sizes and the 23 findings

## Verdict

**Fix, then close.** 19 of the 23 findings are closed, 4 are partly closed (9, 11, 18, 23), none is open.
There is no blocker. Four defects are worth the follow-up release: S1-1 (the filter sheet), S1-2 (forced
colors on a phone), S1-3 (large text on a phone) and B3-r3 (the pane's action row). All four are small.

| Open item | Judgement |
|---|---|
| B3-r3, the pane's gold action under the fold | Real. Fix it (CSS only) |
| B3-r4, the owner sees the player's offer for a moment | Real, harmless. Cheap fix, or accept it with one spec line |
| B3-n7, the rows' start after a link to a row of the same table | Confirmed. Fix it (one line) |
| Owner's list with requests at 1180x720, rows at 49% | Accept. No change at 1180. See S1-6 for 1000 px |

## Method and limits

- Build: `http://127.0.0.1:61189`, headless, through `tests/app/driver.js`, `inventory.js`, and the `gaps` and
  `targets` checks of `lib.js`. Touch emulation up to 768 px and at 640x360.
- Russian: 21 pages at 320x640, 360x640, 390x844, 600x900, 760x900, 761x900, 768x1024, 1000x720, 1180x720,
  1440x900, 1920x1080 and 640x360 (252 captures, no error).
- English: the same pages at 320, 360, 768 and 1180 px. Two states (search results, table selection) were
  opened in Russian and switched to English.
- No capture scrolls sideways at the normal text size. No two boxed controls stand under 8 px on touch.
- "Checked with an injected rule" means that the CSS ran in the page, not in a build. No bundle size was
  measured for any fix.
- Not checked: real phones, iOS Safari, a real screen reader, real sign-in, paper.
- Scripts, metrics and screenshots:
  `C:\Users\Ignat\AppData\Local\Temp\claude\s\260831353450\scratchpad\second-sizes`.

## The 23 findings

| # | Finding | State | Proof |
|---|---|---|---|
| 1 | No gap between picture and name from 1440 px | closed | The gap is 12 px, picture 80 px, inset 8 px, on weapons and armor at 1180, 1440 and 1920 |
| 2 | Back with a dialog open leaves the page | closed | 320, 360, 600, 768, 1000, 1180, 640x360: one Back closes the dialog and the path stays. The filter sheet too, up to 760 px. The scroll side effect is S1-1 |
| 3 | Search text and roll result are lost | closed | 360 and 1180: after tab changes and one Back the table keeps «лук», the search «меч», the roll «Бросок 8» with the same four names |
| 4 | Two number systems on a shared list | closed | 1 to 10 at 360, 768, 1180 and 1440, on the players' and the GM link |
| 5 | Result counts are silent | closed | The live region says «Показано 161 из 161», «Ничего не найдено», «Показано 66 из 531» at 360 and 1180 |
| 6 | An empty owned list is a dead end | closed | The plate with «Открыть таблицы», «Поиск», «Бросок» at all 12 sizes. At 640x360 on touch see S1-7 |
| 7 | The editor cuts the item name | closed | 320, 360 and 390: the `h1` is whole; at 320 and 360 the back link has its own line |
| 8 | A phone hides the players' note | closed | «Для игроков: Последний в наличии.» under the folded row at 320, 360, 600 and 760 |
| 9 | Forced colors show all tabs as current; carets | **partly** | Header, mode row, table tabs and chips mark the current one, and carets are triangles. The phone job bar does not: S1-2 |
| 10 | Unclear copy | closed | "Choose a burden.", "Request accepted", the short sent line, «Найти в таблице», «Найти в списке» are in the dictionary or on the page |
| 11 | 26-32 px controls on touch above 600 px | **partly** | Eight pages at 601 to 1180, 844x390 and 640x360: all targets are 44 px or more, except the two of S1-4 |
| 12 | The record page hides "Add to list" | closed | The dock ends in the window at 320, 360, 390, 600, 760 and 640x360. From 761 px the button starts at 331-580 px |
| 13 | The header is 152 px at 320 px | closed | 63 px at every size, 10% of 640 |
| 14 | "Tell the owner" is five steps deep | closed | Three presses, and the request goes, at 320, 360, 640x360, 768 and 1180. The bar is 63 px on a phone |
| 15 | No visible roll action, a result before a roll | closed | Gold-bordered dice under «Бросить», «Строка 1» before a roll. The gold button starts at 123 px on phones |
| 16 | Short windows show no name and no action | closed | 640x360: the page and the dialog show the name at 126 px and the dock at 289-360. The dialog also at 844x390 and 932x430. Note: `/roll/std` shows no result name there (309 px, the bar starts at 303), as the rule allows |
| 17 | No Save in reach from 761 px | closed | «Сохранить» is in the window at 761, 768, 999, 1000, 1180, 1440, 1920 and on phones. In a window of 480 px or less it stays in the flow: a named choice in `DESIGN.md` |
| 18 | Slow long tables | **partly** | `/tables/eq_weapon`, 390 px, 4x CPU, three runs alone: grid 848-1261 ms (3.6-4.2 s before), filter 458-531 ms, query 246-276 ms. The grid switch still misses the 500 ms target: S1-8 |
| 19 | Lists in the navigation, a bottom bar | closed | One row of four jobs signed out, five signed in, at 320 to 1440 in RU and EN. In the header the last job ends 77 px or more before the language switch |
| 20 | Visual direction | closed | Page `rgb(11, 10, 16)`, Source Serif 4 on headings and record names, flat rows with dividers, the stat block on a record |
| 21 | List and detail side by side | closed | The pane at 1440 and 1920, the dialog at 1439. The action row is one line. Its place in a low window is B3-r3 |
| 22 | The owner's list head and quiet fields | closed | From 1000 px the head spans the page. The quantity and the price have no border with a mouse and have one on touch |
| 23 | Text colors and `rem` | **partly** | No text under 13 px (the print card's paper text excluded), captions 6.0:1 or more, sizes follow the root. With large text the signed-out header is cut on phones: S1-3 |

## The open items

### B3-r3 - risk - fix

- The gold row of a weapon with a tier ladder starts at 798 px. The pane ends at 773 px (1440x789), 714 px
  (1536x730) and 704 px (1440x720). At 1440x900 and 1920x969 it fits. The first Core item, with no ladder,
  fits at each of these sizes. After a scroll of the page the row 41 of both tables fits too.
- So the defect meets a laptop reader on the first press of a weapon table.
- Smallest fix, in `RecordCard.svelte`:

  ```css
  .card.dossier.slim .cardpick {
    position: sticky;
    bottom: -16px;
    z-index: 1;
    padding: 8px 0 16px;
    margin-bottom: -16px;
    background: var(--surface);
  }
  ```

  Checked with an injected rule: the button is inside the pane and takes the press at 1440x789, 1536x730,
  1440x900 and 1440x600. The rule must stand after `.card.dossier .cardpick`, or its padding is lost.
  Add the check to case 154 at 1440x789.

### B3-r4 - nit - fix cheaply, or accept

- With an owner check slowed by 600 ms, `gm1` first sees «Взять предметы» with its line, then the owner's
  line and the gold save. The rows move from 282 to 316 px (360), 292 to 352 (768) and 276 to 336 (1180).
- With the fake's instant answer the frame log shows no such state. In production the gap is one request,
  because `SharedView.open` starts the owner check only after the list is read.
- Smallest fix, in `open()`: start `#checkOwner` before the read and await it before `#ready`. It adds no wait
  for a signed-out player. A page whose session resolves late can still show the flash. I did not build it.
- Do not hide the offer until the check answers: then each signed-in player sees the jump.

### B3-n7 - nit - fix

- After a link to row 200 of the same table, the first question leaves the reader deep in the rows: at
  360 px a query keeps `scrollY` 29220; at 1180 and 1440 px a filter pick keeps 5683 and 5690. After a plain
  scroll to the same row the same questions put the rows' start under the header.
- Smallest fix, in `rowsStart.svelte.ts`: read `app().navigations` in the effect outside `untrack`, so a
  navigation alone updates the stamp. The effect then runs with `asked` false and moves nothing. I did not
  build it.

### The owner's list with requests at 1180x720

- The rows start at 354 px (49%). Two whole rows and the head of the third are in the window.
- Accept it. The strip «Новое в списке (2)» at 234-286 px is what the owner came for, it ends inside the first
  40% (288 px), and the job shows the count. At 1440x900 the rows start at 39%, at 1920x1080 at 33%.
- A move of the strip or of the search row costs more than the gain.

## New defects

| Id | Severity | Size |
|---|---|---|
| S1-1 | risk | up to 999 px, where the filters are a sheet |
| S1-2 | risk | up to 760 px, forced colors |
| S1-3 | risk | 320 to 390 px, large text, signed out |
| S1-4 | nit | 761 px and wider, touch |
| S1-5 | nit | 320 and 340 px, RU |
| S1-6 | nit | 1000 to 1139 px |
| S1-7 | nit | 640x360, touch |
| S1-8 | nit | phones |
| S1-9 | nit | 320 px, and 761-768 px |

**S1-1. A filter picked in the sheet leaves the reader deep in the rows.**
- Steps: `/tables/eq_weapon` at 360x640, scroll to 12000 px, «Фильтры», pick «2», close the sheet.
- Expected (`FEATURES.md`, "Tables and search"): the reader is put at the rows' start, at every width.
- Actual: the pick moves the page to 72 px, then the close returns it to 12000 px. The result is the same with
  Escape, «Показать N» and Back, at 360 and 600 px; at 768 and 900 px (Escape only) too. From 25796 px the
  reader lands at the end of the page, by the footer. `/search` does the same (9000 px). The owner's list and
  `/s/` use the same helper; I did not check them.
- Cause: the browser restores the offset on the router's `back()`. The Back decision of 2026-12-24 accepts
  that offset, but B3 added a rule that it breaks.
- Smallest fix, in `rowsStart.svelte.ts`: if a dialog is open when the question changes, repeat the scroll one
  frame after the next `popstate` (`once`), and only if no navigation came between. Checked in the page: 360 px
  ends at 72 px and 900 px at 252 px, and the focus is on «Фильтры · 1». Add a case with the sheet, and one line
  to the Back decision.

**S1-2. In forced colors the phone job bar marks no current job.** The open part of finding 9.
- Steps: 360x640, forced colors on, any page.
- Expected: a Highlight line on the current job only.
- Actual: all jobs have the same line, `rgb(255, 255, 0)`. The words have the same color and weight.
- Cause: in `TabBar.svelte` the forced-colors rules `a` and `a.on` weigh less than `.bar a` and `.bar a.on`.
- Smallest fix: write them as `.tabs a` and `.tabs a.on`; they stand later in the file, so they win. An
  injected rule of the same effect marks one job. Add the bar to the forced-colors case at 360 px.

**S1-3. With large text the signed-out header is cut on a phone.** The open part of finding 23.
- Steps: a root size of 24 px (150%), 360 px, signed out, `/roll/std`.
- Expected (`app/typo`): no sideways scroll and no cut control.
- Actual: the page scrolls sideways by 35 px in RU and 39 px in EN, and «Войти» is cut. At 390 px it is 5 and
  9 px, at 125% on 360 px 1 and 4 px. Signed in it fits at 150%, and `app/typo` runs signed in only, so it
  does not see this.
- Smallest fix, in the 600 px block of `Shell.svelte`:
  `.brand, .brand-txt { min-width: 0; overflow: hidden; }`. The brand gives way and the header stays 63 px.
  Checked with an injected rule: no overflow at 125% and 150%, nor at 200% on 390 px; at 200% on 320 px 3-4 px
  are left. Check the brand's focus ring, which `overflow` can cut. Add one signed-out page to `LARGE_TEXT`.

**S1-4. Two targets under 44 px on a tablet.** The open part of finding 11.
- The position field of the owner's row is 39 px wide (768, 1000, 1024, 1180, 844x390). In English, signed in,
  the header jobs "Roll" and "Lists" are 39 and 43 px wide from 761 to 899 px.
- Expected (`DESIGN.md`, "The Phone-First Rule"): 44x44 px at every width on touch.
- Smallest fix: on `pointer: coarse`, `min-width: var(--thumb)` with centered content for `.five a`, and 45 px
  for `.lrow-ncell`. Checked with an injected rule at 768, 1000 and 1024: no small target, no gap under 8 px.
  From 1000 px the «№» caption column must follow the new width.

**S1-5. The label leaves its option in the editor's three-part control.**
- Steps: `/homebrew/hb_emberaxeaaaaaaaa` as `gm1` at 320 px, RU.
- Actual: «Снаряжение» passes its pill by 5 px on each side and touches «Расходник»; «Магический» by 4 px. At
  340 px it is 2 and 1 px. English fits.
- Smallest fix, in `Seg.svelte`: `repeat(3, minmax(min-content, 1fr))`. Checked at 320, 340 and 360 in RU and EN:
  no label leaves its option and the control stays in its row.

**S1-6. The owner's list starts lower at 1000 px than the rule allows.**
- At 1000x720 the rows start at 322 px (45%), with requests at 392 px (54%). At 1100 and 1139 px it is 303 px.
  No case measures this width, and `DESIGN.md` names no exception.
- Cause: the two notes share the name's column and wrap to three lines beside a free area.
- Smallest fix: name 1000x720 in The First-Screen Rule. Better, if there is room: let the notes run under the
  buttons, `.wide > .lnotes { grid-area: 3 / 1 / 4 / 3; margin-right: 334px; }`. An injected rule gives 303 px at
  1000 and 284 px at 1100. The 334 px fits the Russian price switch only.

**S1-7. The bottom bar covers the lower edge of the empty list's button.**
- 640x360 on touch, `/lists/<empty>`: «Открыть таблицы» ends at 310 px and the bar starts at 303 px. Case 157
  uses a mouse window, where the button is lower and passes.
- Smallest fix: in a window of 480 px or less, `margin-top` of the plate 16 to 8 px. Checked: it ends at 301.6 px.
  Run case 157 at 640x360 with touch.

**S1-8. The grid switch takes about 1 s at 4x CPU.** The open part of finding 18.
- 848, 953 and 1261 ms on this host; the target in `PRODUCT.md` is 500 ms and only warns.
- Smallest fix to try: a first share of 24 rows in place of 60 for the grid. I did not measure it. If it does not
  help, accept the number: the switch is about three to four times faster than before.

**S1-9. Lone wraps.** No function is lost; take them only if they cost nothing.
- 320 px: «Ещё» of the result on `/roll/catalog` stands alone under two buttons (RU and EN); «Выбрать» on
  `/homebrew` stands alone under the search row (RU), so the rows start at 237 px in place of 185; the
  placeholders «Найти в таблице» and «Найти в списке» lose their last letters.
- 761 and 768 px: «Ещё» of the record page stands alone on a second line.

## Suggested order

1. S1-1 with B3-n7 (one file), S1-2, S1-3, B3-r3.
2. S1-4, S1-5, S1-7: CSS only.
3. B3-r4 and S1-6: the small fix or a spec line.
4. S1-8 and S1-9: optional.
