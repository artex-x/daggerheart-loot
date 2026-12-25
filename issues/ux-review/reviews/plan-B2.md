# Review - plan before B2 (ux-review)

Verdict: fix-then-continue
Reviewed: c0a0a273562f67ce5f322be563b8f7a09b2656b4
Scope: plan before B2

The design is sound and no finding needs a redesign. Four gaps would stop a required check or ship a
visible defect. Each one is a text change to `plan.md`. The review ran no suite: it read the code,
calculated contrast, and made one read-only probe of `dist-test/`.

## Blockers

1. **Steps 10 and 16: the stat block breaks two pinned checks that the plan does not name.**
   - `tests/app/contracts.js`, "the stat line", opens `#/i/<id>` and compares `.eqstats span` with the
     frozen fixture `docs/fixtures/statlines/equipment.json`. Step 10 removes these chips from the
     full card, so the case fails for each record in the fixture. The implementer must then choose
     alone between a changed fixture and a removed check.
   - `tools/artwork/lib.test.mjs` pins the sha256 of the card head (`CARD_HEAD_SHA256`) and the art
     sizes (`REVIEW_ART_SIZES`). `docs/artwork.md`, "The card follows the site's card", asks for a
     check of `renderCard` in the same commit.
   - Change: in step 10 and the file table add (a) "the fixture does not change; the browser case
     reads the stat line from the record's table row, which keeps it; `i18n.test.ts` proves
     `statPairs` against the same fixture"; (b) `tools/artwork/review/review.mjs` (`renderCard` draws
     the stat block), `tools/artwork/lib.mjs` (`REVIEW_CARD_CLASSES`, `REVIEW_ART_SIZES`) and
     `tools/artwork/lib.test.mjs` (the hash). In step 16 add `FEATURES.md`, "Records", the line
     "Every weapon's stat line - record card, ...": the card names the class as a pair, on a
     secondary weapon too.

2. **Step 1 and "Out of scope": the static pages cannot keep all of the old ground color.**
   `tests/derived.js` holds `--bg`, both manifest colors, the `theme-color` of `app/index.html` and
   the `theme-color` of each static page to one value (`META.md`, "The manifest and the icons").
   `tools/build-pages.js` takes that value from the manifest, but its body and `details pre` grounds
   are the literal `#0e0c15`. As written, a page gets a new browser bar over an old ground.
   - Change: remove "the static pages" from the out-of-scope line. In step 1 set both literals of
     `tools/build-pages.js` to `#0b0a10` and run `node tools/build.js`. Keep `i/*.html`, `og/` and the
     icons on the old ground.
   - In step 16 extend the `docs/artwork.md` item: "Icons" and the share card text both call
     `#0e0c15` the `--bg` color, and both keep the old value now.

3. **Step 2: the three font imports have no `unicode-range`.** `latin-600.css` and
   `cyrillic-600.css` of `@fontsource/source-serif-4` 5.3.2 were read on the CDN: neither has a
   `unicode-range`. Three faces then claim every character, and the browser can fetch all three files
   (54.6 kB) for one heading. `600.css` holds the same faces with their ranges, as the `wght.css`
   that `main.ts` imports for the UI face does.
   - Change: import `@fontsource/source-serif-4/600.css` only. A Russian page then fetches latin
     (21.5 kB) and cyrillic (14.8 kB); an English page fetches latin.
   - Correct the "Rejected: fewer font subsets (0.3 kB)" text of step 14 if it relies on the three
     imports.

4. **Step 11: from 761 px the actions leave the text.** The picture spans both rows and is taller than
   a short text, so the browser shares the extra height between two `auto` rows. A probe with a
   392 px picture, a 150 px body and a 40 px row put the actions 117 px under the text; today the gap
   is 14 px (`gap: 8px` and `margin-top: 6px`).
   - Change: "`grid-template-rows: auto 1fr`; `column-gap: 32px`; the row gap keeps today's 14 px".
     The probe then gave its set gap. Add an acceptance line: at 1180 px on `/i/q1` the actions start
     where they start today (within 2 px).

## Risks

1. **Step 3 holds three errors in its file lists.**
   - "`CompactRow` line 350 takes `var(--thumb)`": that line is `line-height: 44px` of the quantity
     box. With a mouse at 601-760 px `--thumb` is 0, and the line height becomes 0. Change: drop the
     item; the box is 44 px at each width already.
   - `SharedListPage` is in both lists. Its one block has `min-width: var(--thumb)`. Change: keep it
     only in the second list.
   - `Menu.svelte` is in no list. Its items are 44 px only up to 600 px, so a tablet keeps smaller
     menu items, against Q7. Change: `min-height: var(--thumb)` with no media wrapper, the
     `FEATURES.md` line "An item is 44px tall at 600px and below", and one open menu in case 151.
2. **Step 6 misses a shipped text.** `pages/src/privacy.html` sends the reader to «на странице «Мои
   списки»». The page has the name «Списки» after B2. Change: add the file (then
   `node tools/build.js`), and `ROUTES.md`, which names the account menu's «Мои списки». The English
   page says "lists page" and stays.
3. **Step 16 contradicts acceptance 5.** Step 16 changes "each `#/homebrew...` row". The fixture has
   12 such rows, and three resolve to `#/roll/std` (`#/homebrew/f_kind-item/x`,
   `#/homebrew/sources/hb_aldersetaaaaaaaa`, `#/homebrew/pistols`); they keep `roll`. Change: key the
   rule and the `tests/contracts.js` check on `resolves.hash`. No row covers `/lists/<id>`: name it in
   `nav.test.ts`. Add `app/src/lib/hash.test.ts`, which calls `jobOf` over the fixture, to the files.
4. **The new font files are outside the measured limits.** `npm run budget` counts no font. The asset
   cache holds "four deploys of 32 files" with a cap of 140 (`META.md`; `app/public/sw.js`), and the
   static package emits a `.woff` beside each `.woff2`. Change: step 16 records the added font bytes in
   the font decision, counts the files of the configured build again, and applies the cap rule of
   `META.md` to `sw.js`, its test and the text.
5. **Step 7: the job bar can hold the focus while it is out of view.** At 480 px of height or less it
   leaves with the header. The header returns for a keyboard focus inside it
   (`.away:not(:has(:focus-visible))`). Change: give the bar the same condition (WCAG 2.4.11), and
   test it at 640x360 in case 150.
6. **A shared record link on a phone lands on a page with no job list.** The brand link opens the
   roll page only. The owner approved this in Q10 ("it hides while a selection bar or an action bar
   shows"), so the plan stays. Change: decision file 3 names this cost, and the flow walk after B3
   starts one flow at `/i/<id>` signed out.

## Nits

1. `local` - Step 7: `--nav-h` must go into both `scroll-padding-bottom` rules of `tokens.css` and
   both `.toast.page` rules of `Toast.svelte`. Each has a second rule for 480 px of height.
2. `local` - Step 7: `barsHeight()` in `overlay.ts` also runs for a menu in a dialog, where the job bar
   is behind the backdrop. Count the bars only outside a dialog, as `headerBottom` does.
3. `local` - Step 8: the effect that resets `head` on a band change must also read `app.short`.
4. `local` - Scale table: "the first card starts at 256 px or higher" can be read two ways. Write "at
   most 256 px from the top".
5. `local` - `recordHost.test.ts` expects `.card-body > .cardpick:last-child`. Name it as changed on
   purpose.

## Deviations

The defaults that the planner took for the absent owner:

| Default | Judgment |
|---|---|
| The configured ceiling rises to 390 kB only past 370 | Accepted. The build is at 366.2 kB, 20 kB is the last step, the first load keeps its ceiling, and the limit stays at the measured size. The owner told the task to take the recommended option; the orchestrator logs it in chat |
| The one-row selection bar goes to B3 part b | Accepted. Q15 changes the same bar, and B3 has the acceptance line |
| Previous and next in the dialog go to B3 part c | Accepted. The pane needs the same walk, and B3 has the acceptance line |
| No job bar on a record, print or editor page on a phone | Accepted. Q10 and Q11 hold the trade-off (risk 6) |
| The static serif package | Accepted for one weight, with the import of blocker 3 |
| The two tabs stand over the page head | Accepted. A switch moves nothing, and the plan names the departure |
| The class pair and the damage in the UI face; one sign-in plate | Accepted. The plan names each departure with its reason |
| Serif names in rows wait for B3 | Accepted. The owner accepts a mix between batches |

Batch size: accepted. One contract change gives the split, and the plan states the gate cost and a
fallback cut. No migration, `SECURITY DEFINER` function, data loss or sync protocol is in scope.

## Standing checks

1. Scale: checked - the States table against the badge, `/lists` at 50 and 150, the ladder, the add
   menu and the longest names, at 360 and 1180 px. The sign-in prompt is 98 px at 360x640 and 58 px at
   640x360 (measured), so the dock with it stays under the plan's 45%. Gap: menu items on a tablet
   (risk 1).
2. Error scenarios: checked - the table against `LoadState`, `ItemPage` and the editor. The batch
   stores nothing. The tabs stay over a failed load.
3. Consistency: checked - `FEATURES.md`, "Chrome" and "Records", `DESIGN.md`, the sibling pages. Gaps:
   the static pages (blocker 2), the review page's card (blocker 1), the bar's focus rule (risk 5).
4. RU/EN parity: checked - `menuLists`, `copySaved`, `hbImportZipLists`, `signInToCreate` and
   `jobListsNew` have both languages and ASCII punctuation. `signInToCreate` has one caller. Gap: the
   Russian privacy page (risk 2).

Owner rules: checked - Q7-Q13 and the two Q19 rows go to `DESIGN.md`, `PRODUCT.md` and four decision
files (step 16), as `context.md` asks.

Calculated contrast on the new `--surface2`: `--muted` 7.01, `--muted2` 5.30, `--field-line` 3.61,
`--fear` 4.01. The values of step 1 meet Q8, and `--fear-text` is necessary.

## Suggested next action

The planner applies the four blockers, the six risks and the local nits to `plan.md` (one pass, no
second look). Then the implementer starts B2, after the B1 squash and the merge of `origin/main`.

## Checks still needed

- CI run 51688011772 of c0a0a273 was in progress at the time of this review. B1 needs it green before
  its squash.
- After part c: the four budget numbers, the file count and the fetched font files of the configured
  build.
- `pointer: coarse` under the browser emulation (step 15 stops and reports if it is absent).
- The Back press, the bottom bar and the safe area on a real phone, by the owner after the B2 release.
