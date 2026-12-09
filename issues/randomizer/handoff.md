# Handoff - TASK randomizer
<!-- Status is a snapshot: replace it, never append. Budget and compaction: .claude/skills/handoff/SKILL.md -->

## Status
- Task status: in_progress (B1 shipped on the task branch; B2 next)
- Last agent: implementer (B1)
- NEEDS_HUMAN_CONFIRMATION: no
- Branch: `claude/randomizer`
- Base / starting commit: `0e37bb14` on `main`
- Pushed: yes at `6f43018e` (`f1188258` docs, `54152411` feat, `6f43018e` merge of
  `origin/main` at `c9fcbe65`); this handoff update is a later docs commit

## Completed
- Batch name/id: B1 - the «Вся база» roll mode
- What shipped: `/roll/catalog` (`catalogRoll.ts`, `CatalogPanel.svelte`), the count and
  «Настроить» (count mode, tier, source, frames, own items), «Перебросить», the set actions,
  the `draw` add sheet, the signed-out `addDraw` return, the API exclusion (one `set`
  predicate), specs, contract fixtures, six decision records, the owner rules (DESIGN.md "Do",
  `plan.prompt.md`), 8 new goldens, 56 re-seeded goldens, `roll-ru.webp` and `roll-en.webp`.
- The three B2-review items B1 carries: (1) `ownEntries` takes the `recordOf` shape, an own
  line joins only own records of the same own key, a catalog line id on an own item is
  ignored - `catalogRoll.test.ts` "reads the recordOf shape and joins only the own records of
  one own line"; (2) exclusion by whole entry - "removes the whole line of an excluded rung at
  every tier" and the reroll test; (3) `ROLL_MODES[s] !== 'set'` in `tools/api-data.mjs`,
  `tools/api-data.test.mjs` and `service.mjs`; `api.test.mjs` allows `set` and asserts
  `POST /api/v1/rolls/catalog` is 404.
- Files changed: `git diff 0e37bb14 HEAD --stat`.
- Previous sha (batch diff base): `0e37bb14`
- Deviations and rationale (for the batch review):
  - The fake-cloud test build uses a seeded random source (`seeded(1)` in `lib/roll.ts`, set in
    `main.ts` inside the `VITE_CLOUD_FAKE` branch) so that the draw on arrival gives a stable
    golden. Checked: after `npm run screens` (production `dist/` and `dist-test/`), the
    mulberry32 constant `1831565813` and `installFakeCloud` occur in `dist-test/assets/index-*.js`
    only, in no file of `dist/assets/`.
  - «По типам» uses singular English type labels (`EQ_TYPE`).
  - «Перебросить» uses the existing `die` icon.
  - `BOOK_SRC` is exported from `facets.ts` for `DRAW_BOOKS`.
  - New: the bundle budget rises to 292 kB unconfigured (measured 291.4) and 350 kB configured
    (349.5 with placeholder values) - the configured limit is now at the owner's 350 kB ceiling,
    so the next app-code growth needs a code split or an owner decision.
  - New: in Russian the four roll pills wrap («Дополнения ▾» on a second line) up to about
    1029 px on a page with the help; no overlap, no clipped label; named in DESIGN.md's Head
    Order Rule.
  - Plan "Files" named `SheetLinks.svelte` and `hash.ts`; neither needed a change (the sheet
    reads `SECTIONS`; `roll/all` already resolves).
- Review: required (trigger: a public contract change - the app section id `roll/catalog`),
  report issues/randomizer/reviews/B1.md (verdict fix-then-continue)
- Remediation of the B1 review (one cycle): B1-1 the reroll focuses the first enabled button
  of the new card (`.btn:not(:disabled)`); B1-3 `reroll` finds its slot by record id; B1-2 three
  component tests (own items failed read, no switch with zero own items, the return after
  sign-in gives the same cards and the open `draw` sheet); B1-4 the «Вся база» row in
  `README.md` and `README.ru.md`; B1-5 the roll head probe at 1050 px in `tests/app/sweep.js`
  (768 run, `#/roll/vault_of_ages` and `#/roll/catalog`); B1-6 FEATURES.md cites the decision
  record; B1-8 a line in the inventory comment. Not mine: B1-7 (squash message), B1-9 (bundle).
  No spent-pool state is reachable after a reroll (the old card frees its unit), so the B1-1
  test asserts the focus inside the new card on an enabled control; the selector covers the
  disabled case.

## Verification
- Commands run (exact) and results:
  - `rtk npm run build:test` - built.
  - `MSYS_NO_PATHCONV=1 node tests/app/golden.js --update "--only=#/roll/"` - 61 states, 48
    roll goldens re-seeded; every changed line adds the «Вся база» / "Whole catalog" link or
    its label (checked with `git diff -U0` filtered on those two strings: nothing else).
  - `MSYS_NO_PATHCONV=1 rtk node tests/app/golden.js --update "--only=#/account"` - 9 states,
    8 account goldens re-seeded: the start-section option «Вся база» and the elided-sibling
    count 13 of 17 -> 14 of 18 only.
  - `rtk node tests/run-all.js app/print,app/contracts,app/states,app/typo,app/hues,stub` -
    states 1/4, 4/4, contracts, typo, hues, stub ok; states 3/4 failed case 89 (the mode sheet
    expected 14 links, now 15: fixed in `tests/app/states.js`); states 2/4 case 68 (601 ms over
    500) and app/print (a 30 s wait) failed under the 8-way load.
  - Re-runs alone: `rtk node tests/app/states.js "--only=89 ("` passed (154.6 s);
    `rtk node tests/app/states.js "--only=68 ("` passed (357 ms median);
    `rtk node tests/run-all.js app/print` passed (695 s).
  - `rtk node tests/app/states.js "--only=83 ("` passed; `#/roll/catalog` first card: 360x640
    246 px RU and EN (limit 256), 1180x720 174 px (288), 768x1024 221 px (410), 900x720 221 px
    (288).
  - The RU head at 1000, 1050, 1100, 1139 px (a scratch puppeteer script over
    `tests/app/lib.js`): `#/roll/catalog` one line, no overlap, no clipping, no sideways scroll;
    `#/roll/std` and supplement pages wrap «Дополнения ▾» to a second line up to 1029 px, no
    overlap, no clipping.
  - The keyboard line at 360x480 (an 800 px phone less a 320 px keyboard, as case 79): a
    scratch puppeteer script opened «Настроить», picked «По типам» and focused each of the
    five counters: each at 276-314 px, under the 110 px top bar and inside the window. No
    committed test holds this line.
  - `rtk npm run screens` - roll-ru and roll-en written, the others unchanged.
  - `rtk npm run check:fast` run 1: vitest failed 3 stale tests (`a11y.test.ts` COVERED list,
    `accountPage.test.ts` 18 options, `i18n.test.ts` 17 labels): fixed. Run 2: prettier,
    svelte-check (838 files, 0 errors), vitest (4994 passed) ok; the budget failed (291.4 of
    287 kB): raised as above. Run 3: PASS in 1113 s (vitest 4994 passed, budget 291.4 of
    292 kB), `gate credit: armed`. The run takes longer than the 600 s foreground cap; the tool
    moved it to the background and the session waited for its exit.
  - After the merge of `origin/main` (`c9fcbe65`, a data text change): `rtk npm run
    build:test`; `MSYS_NO_PATHCONV=1 rtk node tests/app/golden.js "--only=#/roll/catalog"` -
    8 states unchanged; `rtk node tests/run-all.js contracts,dataint,derived` - all passed.
  - `rtk git push -u origin claude/randomizer` - new branch, pushed at `6f43018e`.
- CI run 48205361286 on `95c9e3ce` failed in `browser (4)` and `browser (5)` (app/sweep at 390
  and 360): on `#/roll/catalog` the count input measured 48x38 and its stepper 40x38. Fix
  `cbf305ed` (`CatalogPanel.svelte`: the count boxes take `max(38px, var(--thumb))`, «Бросить»
  beside the count takes the box height, the «По типам» counters share the rule; DESIGN.md
  names the 40/42 px line).
  - `rtk npm run build:test`; a scratch puppeteer script over `tests/app/lib.js` `targets`
    (floor 40, menu 44) on `#/roll/catalog` at 360 and 390, RU and EN, also with «По типам»
    open: no small target; counter input 48x40, steppers 40x40, «Бросить» 175x42 (360) and
    205x42 (390) beside the count, 313x40 and 343x40 in «По типам».
  - `rtk node tests/app/states.js "--only=83 ("` passed; `#/roll/catalog` first card 360x640
    248 px RU and EN (limit 256; was 246), 1180x720 174 px (288), 768x1024 221 px (410),
    900x720 221 px (288).
  - `MSYS_NO_PATHCONV=1 rtk node tests/app/golden.js "--only=#/roll/catalog"`: 8 states
    unchanged, no re-seed.
  - `rtk npm run check:fast`: PASS in 530 s (vitest 1797 passed, budget 291.4 of 292 kB
    unconfigured); the configured 350 kB budget is not measured locally.
  - Pushed `cbf305ed` (`origin/main` already merged). The full app/sweep is left to CI.
- Remediation checks: `rtk npx vitest run app/src/components/catalogPanel.test.ts` 19 passed;
  `rtk npm run build:test`; the roll head probe at 1050 px (RU and EN, `#/roll/vault_of_ages`
  and `#/roll/catalog`, a scratch copy of the sweep probe): no overlap, no part outside the
  head, no sideways scroll; `MSYS_NO_PATHCONV=1 node tests/app/golden.js "--only=#/roll/catalog"`
  8 states unchanged; `rtk node tests/app/states.js "--only=83 ("` passed.
- Gates: `check:fast` passed (run 3 and the fix run); CI is the full gate.

## Next batch (implement-ready)
- Name: B2 - the draw in the read API, MCP and the account tier (plan.md, section 11, "B2")
- Objective, scope, files, steps, acceptance, verification and do-nots: plan.md, B2.
- Read first: `CLAUDE.md`; context.md; plan.md Status, sections 3, 8 and B2; the B1 review
  report when it exists.
- Risks / do-nots: the configured bundle budget is at its 350 kB ceiling; B2 is API-side, but
  any app-code growth fails the configured budget in CI's `e2e`.

## Blockers
- None.

## Deferred
- None new. plan-B1-9 (nit 18) is three acceptance lines of the expanded B2.

## Notes
- Mocks path: `issues/randomizer/mocks/index.html`; `option-b-roll-mode.html` (frames 1-8),
  `option-b-edges.html` (9-12), `option-b-sheet.html` (13-15, 17-20), `option-b-desktop.html`
  (21-22). Pink dashed outline = new.
- Screenshot findings: no mock changed in this pass; every plan-B2 finding is in the engine, the
  API or the tests. The index's MCP paragraph says "не больше 10 записей": B2 step 5 can set 5;
  the mock is direction, the plan wins.
- Cleanup performed / retained artifacts: `mocks/build/` kept (it regenerates every page).
- B2 needs no migration, RLS change or RPC: `GET /homebrew_items` and `POST
  /rpc/get_homebrew_items` are already in the guard's lists; no `check:db`.
- Session end partial progress (if any): none
- Durable items written to their homes this batch (file, section): none (B1 and B2 write the
  decision records and the owner rules).
