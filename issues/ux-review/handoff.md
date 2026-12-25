# Handoff - TASK ux-review
<!-- Status is a snapshot: replace it, never append. Budget and compaction: .claude/skills/handoff/SKILL.md -->

## Status
- Task status: in_progress
- Last agent: implementer (B2, 2026-12-25)
- NEEDS_HUMAN_CONFIRMATION: no (the owner approved Q1-Q20, 2026-12-24)
- Branch: `claude/ux-review`
- Base / starting commit: 8df5e7ea (the merge of main after release 1)
- Pushed: yes (the first B2 commit; its CI run is red on purpose, see "Next batch")

## Completed
- Batch name/id: B2 - Foundation, navigation, record and docks (steps 1-16; step 17 and the goldens
  are open, below)
- What shipped: the new colors, `rem` steps from 13 px, 44 px on touch; «Списки» as the fourth job with
  a count, the bottom bar and the one-row header; the shared tabs; the stat block; one dock on the
  record page and in the dialog; one height rule; the editor's bar at every width
- Budget (four numbers, measured): configured first load 208.6 and total 368.1 kB, unconfigured 204.5
  and 307.9 kB; the limits are 209, 369, 205 and 308 by the standing rule. The configured total is
  under 370, so there is no ceiling decision: B3 carries the item, with 1.9 kB left
- Fonts: 12 more files, 167.3 kB; the configured build has 42 files, so the asset cap is 180
- Deviations and rationale: the record page's dock is `position: fixed`, not sticky in the article,
  because a short text at 760x900 left it in the middle of the window (the dialog's dock is sticky as
  planned); the tabs are drawn by `App.svelte` over the page, so they stay over a chunk that failed and
  keep the focus across a switch; the job bar keeps the focus across 761 px by its index, as the mode
  pills do; from 761 to 899 px the jobs and the brand are 32 px tighter, or «Войти» leaves the window;
  up to 600 px the brand's second line has no tracking, because 13 px is wider than 11.5 px;
  `ModeRow` and the owner row's fields take the thumb size too (not in the plan's list); the three
  equal columns of step 5 hold up to 600 px in any `<form>`
- Placed lines: acceptance 19 (B1 nit 7) is closed with no edit; the B3 lines of the plan are unchanged

## Verification
- Commands run (exact): `npm run build:test`; `node tests/app/states.js "--only=<n> ("` for 50, 83, 85,
  86, 88, 92, 102, 109, 118, 122, 123, 131, 142, 150, 151, 152; `node tests/run-all.js` for `app/typo`,
  `app/hues`, `app/contracts`, `derived`, `contracts`; `node tests/app/sweep.js 360`; the configured
  budget line and `npm run build && npm run budget`; `rtk npm run check:fast`
- Results: each one passed on the final tree of its files. Case 83: every row passes with no new
  exception; five exceptions went down and one is gone (`DESIGN.md`, "The First-Screen Rule"). The
  `pointer: coarse` emulation works. The whole component suite passed in parts
- Not run locally: the golden shards, the other sweep widths, `app/print`, the other state cases, e2e
- Gates: the first CI run of B2 is expected red: the goldens hold the old navigation

## Next batch (implement-ready)
- Name: B2, the second commit: goldens, README pictures (step 17), then the review of B2
- Steps: (1) from the red CI run `gh run download <id> --pattern "failure-output-browser-*"`, copy
  `golden/*.txt` into `tests/app/snapshots/`, and read the diff by cause: the fourth job, the place of the
  job list, the tabs, the account menu, «Списки», the lead of the sign-in plate, the stat pairs, the
  place of the actions, «Предпросмотр» at 768 px (the three new states `#/i/ci1 ~ dock`,
  `#/i/q313 ~ armor dialog` and `#/lists ~ narrow` have theirs). A line with no cause is a finding
  (2) fix every other red suite of that run (3) `npm run screens` (4) `check:fast`, commit, push, a green
  CI run (5) the review reads that tree
- After the release: B3 needs a planner refresh (outline in `plan.md`)
- Risks and do-nots: `plan.md`, "B2", the last section
- Fallback: not used; one pass held the batch

## Blockers
- None.

## Deferred
- `plan.md`, "Items not planned": each dropped P3 item with its reason
- Review nit 6 («Искать везде» keeps the kind pick): B3 part c

## Notes
- Mocks path: `issues/ux-review/mocks/`, `f<NN>-<slug>-before.jpg` and `-after.jpg`; `probe-*` files
  are the mock builders' scratch. The directory is untracked: never `git add` it.
- Screenshot findings: departures from a mock are in `plan.md` (f01 gap 12 px; f06 without the
  sentence; f09 keeps the triangle; f12 one row)
- Release: each batch is one release (Q20): the review's approve, a green CI run, then the squash
- Cleanup performed / retained artifacts: none
- Session end partial progress (if any): none
- Durable items written to their homes this batch (file, section): four `docs/decisions/` files of
  2026-12-25 with four pointers; `DESIGN.md`, `FEATURES.md`, `ROUTES.md`, `STATE.md`, `CONTRACTS.md`,
  `META.md`, `COVERAGE.md`, `PRODUCT.md`, `docs/artwork.md`, `.claude/README.md` (budget)
- Previous sha: 8df5e7ea
