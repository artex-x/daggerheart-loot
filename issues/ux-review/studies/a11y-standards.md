# Study: accessibility, inclusion and the usability standard

Purpose: answer the owner question "do we need to increase usability standards?".

## Direct answer

Yes, in part. Keep the WCAG 2.2 AA target. Raise the bar in five areas where the documents
set no number or a low number: interaction speed, touch target size on phones, text contrast
and size, forced colors, and the 320 px floor.

The app meets most of its own bar. It misses it in two places: status messages for search and
filters (WCAG 4.1.3), and a non-drag way to move the picture crop (WCAG 2.5.7).

The largest user problem is not an accessibility rule. It is the speed of the long tables on a
slow phone: the grid view switch took 3.6-4.2 s in my measurement.

## What the project holds today

Documents:

- `PRODUCT.md`, "Accessibility & Inclusion": WCAG 2.2 AA. The text says that the assistant
  recommended the value and the owner may change it.
- `DESIGN.md`: 40 px thumb targets up to 600 px, 44 px menu items and rows, 24 px or WCAG
  spacing at every width, one focus ring, 320 px as the narrowest width, 3:1 field borders.

Tests (read from the code, not run):

- axe in jsdom for each component, `color-contrast` off (`app/src/test/a11y.ts`).
- `tests/app/sweep.js`: widths 360, 390, 768, 1180. axe with contrast on, target hit test,
  sideways scroll, unnamed controls. A focus ring walk on 6 addresses, 1180 px, Russian.
- `tests/app/states.js`: dialogs, Escape, reduced motion (case 24), field ring with forced
  colors (case 140), some 320 px states.
- `tools/bundle-budget.mjs`: gzip size budget. No time budget.
- No gate for: a 320 px sweep, text spacing, browser font size, forced colors beyond the field
  ring, status messages, load time, interaction time.

## Standards

Cost: S is some lines, M is one batch, L is more than one batch.

| Area | Current bar | Enforced by | Recommended bar | Cost, and the test |
|---|---|---|---|---|
| WCAG 2.2 AA | Target | axe, sweep | Keep | - |
| Status messages (4.1.3) | In AA, not checked | Toast and selection bar tests only | Keep AA, add a check for each result count | S. Component test |
| Dragging (2.5.7) | In AA, reorder only is named | Reorder tests | Each drag has a single-pointer alternative | S. Component test |
| Text contrast | AA 4.5:1 (lowest token 4.55:1) | sweep | AAA 7:1 (1.4.6) for text a player reads; AA for captions of disabled things | S tokens, goldens stay, `app/hues` check |
| Text size | 11.5 px badge, 12 px label, px units | `app/typo` | rem units; no text below 13 px | M. `app/typo` also at a 24 px root size |
| Target size | 40 px phone, 24 px desktop | sweep `targets` | 44 px up to 600 px (WCAG 2.5.5, Apple 44 pt). 48 px for dice | M. Change `floor` in sweep; re-seed goldens |
| Focus appearance (2.4.13 AAA) | 2 px gold, 2 px offset, 7.7:1 or more | focus walk, `derived.js` | Already met. Adopt it in writing | none |
| Focus not obscured (2.4.11) | AA | `scroll-padding` | Already met in my tab walks | none |
| Skip and order | One skip link | none | Add a skip to results on tables and search | S. states case |
| Reflow (1.4.10) | 320 px in DESIGN.md | Some 320 states | 320 in the sweep; 320x256 header cap | M. One more sweep row in CI (the other rows take 500-990 s) |
| Text spacing (1.4.12) | In AA, not checked | none | Keep; add one check | S. Inject CSS in sweep at 360 |
| Forced colors | Field ring only | states 140 | Each selected or current state stays visible | S-M. states case with `forced-colors: active` |
| Reduced motion | All motion off | states 24 | Keep | none |
| Screen reader | axe, names, live regions | component tests | Add one manual NVDA and VoiceOver pass for each large feature | M, manual |
| Language (3.1.1, 3.1.2) | `html lang` follows; record text carries `lang` | shell tests, sweep | Keep | none |
| Load (LCP, CLS) | Size budget only | bundle-budget | LCP 2.5 s on a middle phone and 4G; CLS 0.1 | M. A lab run with throttle, warn only at first |
| Interaction (INP) | No bar | none | 200 ms desktop, 500 ms worst case at 4x CPU | L for the fix. A timed puppeteer case |
| Nielsen heuristics | Not named | review prompts | Add 4 questions to the review prompt: visible status, undo, exit, error recovery | S |

## Findings

"Own bar" means the app misses a rule that the project already holds. "Low bar" means the app
meets the rule and the rule is too low.

### P0

None found.

### P1

**F1. Long tables are slow to respond (low bar: no rule exists).**
Evidence: `/tables/eq_weapon`, 360x740, 4x CPU, 1.6 Mbit/s, 150 ms, brotli proxy, two or
three runs. Event duration: open "Фильтры" 0.98-1.19 s, switch to "Сетка" 3.55-4.23 s, type in
the search field 0.90-1.12 s. LCP 5.9-6.3 s. At 1x CPU: 80, 440, 184 ms, LCP 3.3 s. Other
pages at 4x CPU: 0.3-0.4 s. The table page holds 14371 elements.
The record `docs/decisions/2026-11-04-a-long-table-draws-its-rows-over-several-tasks.md`
measured first paint only. It also says that rows which arrive after the first draw "draw at
once".
Change: use the 60-row slices for a view switch, a filter change and a search too. Show that
the list is busy while it draws. Add the INP bar.

**F2. Search and filter results are silent (own bar, WCAG 4.1.3 AA).**
Evidence: on `/search`, I typed "меч" and then a string with no match. The only live region
stayed empty, also for "Ничего не найдено". On `/tables/eq_weapon` a tier chip changed
"Показано N из 529" with no announcement. Roll results are announced, so the pattern exists.
Change: one polite live region per list page. It says the count, or "nothing found", after the
typing stops.

### P2

**F3. Forced colors hide the current section (low bar).**
Evidence: with `forced-colors: active`, all three header tabs have the same yellow underline,
text color and weight. Table sub-tabs behave the same. `TabBar.svelte` and `TableNav.svelte`
use `border-bottom: 2px solid transparent`, and forced colors paint a transparent border.
`aria-current` is correct, so a screen reader is not affected.
Change: inside `@media (forced-colors: active)`, set the resting border to `Canvas` and the
current border to `Highlight`.

**F4. The CSS triangle shows as a square in forced colors.**
Evidence: screenshots show a filled square after "В список" and "Настроить". The cause is
`border: 4px solid transparent` in `Button.svelte` (also `ListPage.svelte`,
`RecordCard.svelte`). Change: use the chevron icon of `Icon.svelte`.

**F5. The picture crop needs a drag to move (own bar, WCAG 2.5.7 AA).**
Evidence: `CropDialog.svelte` has pointer drag and arrow keys to move, and "-", a range and
"+" to zoom. It has no press control to move. Arrow keys do not satisfy 2.5.7, which asks for
a single pointer without a drag. Change: a press on the picture centers the crop there, or
four arrow buttons.

**F6. The browser font size setting has no effect (low bar).**
Evidence: with the Chrome default size raised from 16 to 24 px, `/i/q1` kept body 16 px and
heading 23 px. All type tokens in `tokens.css` are px. Page zoom works, so WCAG 1.4.4 passes.
A reader with low vision who sets the size once gets nothing. Change: express the ten steps in
rem. Layout breakpoints then need a check at 200 %.

**F7. Small and pale text for the dim table (low bar).**
Evidence: `--muted2` #8a83a3 is 4.55:1 on `--surface2` and 4.93:1 on a panel. `--muted`
#9b93b3 is 5.60:1. Badges are 11.5 px and labels 12 px. The weapon table has 785 elements
with their own text below 13 px at 360 px.
Change: see "Redesign proposals".

**F8. Layout shift on a signed-in list page.**
Evidence: CLS 0.15 at 1180 px and 0.19 at 360 px on a slow connection. The one source is the
footer. It draws first, then the lazy account page pushes it down. Signed-out pages: 0.
Change: hold the page height while the chunk loads.

**F9. At 320 px the header takes 152 px (bar gap).**
Evidence: at 320x256 (1280x1024 at 400 % zoom) and at 320 px width the header wraps to three
rows. That is 59 % of a 256 px window. DESIGN.md bounds it at 360 px only (112 px). The header
hides on a scroll down, so content stays reachable, and no sideways scroll exists. No gate
sweeps 320 px.

**F10. Many tab stops before the first result.**
Evidence: `/tables/eq_weapon`, 1180 px: 57 controls in `main` come before the first row, and
the page has about 600 tab stops. The skip link goes to `main` only.
Change: a second skip link "to results".

### P3

**F11.** The 1.4.12 text spacing test cuts no content, but clamped summaries show less text,
and two cards of the print preview overflow their text box under the override. The full text
opens from each row.

Known defects D144 (number field focus) and D147 (add sheet arrow keys) stay as recorded.
I suggest to pull D144 forward: it loses the keyboard place, and the fix pattern exists in
`PickQty.svelte`.

## What works

- axe (WCAG A, AA, 2.2 AA and best practice) on 26 addresses at 360 and 1180 px and on about
  18 open states: one result, `target-size` on two craft links of `/i/dve25`, which a
  recorded decision allows.
- Tab walks forward and back at 1180x720, 360x740, 640x360 and 320x256: no control hidden
  under the header or off screen, each focused control had an outline.
- Sheets and record dialogs are modal, named, trap focus, close on Escape and return focus.
  Menus close on Escape and return focus. Delete of a list uses a native confirm.
- No sideways scroll on 12 addresses at 320 px and under the text spacing override.
- A failed save in the editor moves focus to an error summary and links the field.
- Page titles follow the route; focus moves to `main` after an in-page link.

## Audit score (impeccable method)

Accessibility 3/4, performance 2/4, theming 3/4 (forced colors), responsive 3/4.
Implementation integrity: not scored, I did not run the detector.

## Redesign proposals

1. **Phone navigation.** Replace the two or three row sticky header up to 600 px with a one row
   top bar (brand, account) and a bottom tab bar for "Бросок", "Таблицы", "Поиск". Move the
   language switch into the account menu or a "more" menu. Better because: the three jobs move
   into the thumb zone, the header falls from 111-152 px to about 56 px, and there is room for
   44 px targets. Cost L: header spec, selection bar position, goldens.
2. **Text colors.** `--muted2` takes the value of today's `--muted` (#9b93b3, 5.6:1) and
   `--muted` becomes about #b0a9c8 (7.3:1 on `--surface2`, 8.7:1 on the page). Secondary text
   then meets 7:1 and captions gain contrast. The violet character stays. Cost S.
3. **Type scale.** Ten steps in rem. Merge 11.5 px badge and 12 px label into one 13 px step.
   Fewer uppercase tracked labels in Russian. Cost M: row wrapping changes, goldens.
4. **Control size.** `--thumb` 44 px up to 600 px and on `pointer: coarse` above 600 px (a
   tablet gets 24-32 px today). Cost M.

## Challenged decisions

Proposals only.

| Rule | Recorded reason | Why change it |
|---|---|---|
| `DESIGN.md`, "The Phone-First Rule": 40 px thumb | The size of the mode row and the dice; cites Android Tier 2 and Apple | The cited guidance asks for 48 dp and 44 pt (from my knowledge, not fetched now). 40 px does not meet its own sources |
| `DESIGN.md`, "The Phone-First Rule": the floor follows width (600 px) | Phone first | A touch tablet at 768 px or more gets the 24 px floor. Use `pointer: coarse` |
| `DESIGN.md`, header 111 px at 360 px (at most 112) | Keep the first screen for content | The floor width is 320 px, where it is 152 px. Bound 320 px, or take proposal 1 |
| `DESIGN.md`, ten type steps, enforced by a test | A locked scale stops drift | Keep the lock. Change the unit to rem and the two smallest values |
| `DESIGN.md`, "Ash Violet Low" 4.93:1 | The old value 3.89:1 failed AA | AA is a minimum. The players read on phones in low light |
| `docs/decisions/2026-11-04-a-long-table-draws-its-rows-over-several-tasks.md` | Fixes first paint; rejects `content-visibility` and a virtual list | Interaction time was not measured. Keep the rejection of a virtual list, extend the slices to redraws. Reopen paging by tier if that is not enough |
| `PRODUCT.md`: target WCAG 2.2 AA, an assistant default | No owner answer | The owner can now decide: AA, plus 2.5.5, 1.4.6 (text) and 2.4.13 |
| `CLAUDE.md`: classic-script `data.js`, no async bootstrap | Cached apart from the bundle | Keep it. Note only: `data.js` is 199 kB (brotli) and first content waits for it. Measure production LCP before any change |

## What I could not check

- No real screen reader, real device, real touch gesture, iOS Safari or Android text scaling.
- Forced colors and performance used Chrome emulation on this host. Other browser jobs can
  run at the same time, so treat the times as approximate. The test build holds the fake
  cloud, not the real client, and I added brotli with a local proxy.
- Signed-in pages in English: the stored preference of `gm1` draws them in Russian, also on an
  `/en/` address.
- The crop dialog at run time (F5 is from the source), real provider sign-in and real server
  errors.
- Text in the Nielsen list beyond the items above; other studies cover general UX.

Scripts and screenshots:
`C:/Users/Ignat/AppData/Local/Temp/claude/s/620465676432/scratchpad/a11y/`.
