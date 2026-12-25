# Handoff - TASK ux-review
<!-- Status is a snapshot: replace it, never append. Budget and compaction: .claude/skills/handoff/SKILL.md -->

## Status
- Task status: in_progress
- Last agent: implementer (B2 review remediation, 2026-12-25)
- NEEDS_HUMAN_CONFIRMATION: no (the owner approved Q1-Q20, 2026-12-24)
- Branch: `claude/ux-review`
- Base / starting commit: 8df5e7ea (the merge of main after release 1)
- Pushed: yes; wait for the CI run of the remediation commit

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
- Name: the release squash of B2, after a green CI run of the tip
- Remediation (`reviews/B2.md`): blocker 1, risks 1-2 and nits 1-4 fixed; risks 3-4 go to the B3
  refresh. Run 51735269042 was red in cases 101 (the test now reads a centered dossier, as planned),
  127 (13 px is the smallest step) and 129 (the phone selection bar's padding is 9 px, was 10)
- Acceptance 15 departs: `/homebrew` at 900x720 is a new First-Screen exception (`DESIGN.md`)
- Verified locally: state cases 101, 111, 127, 129, 150, 151, 152; golden `#/lists`; `check:fast`
- Second commit of B2: the goldens from run 51719391010 (each diff group has a planned cause: the
  fourth job, «Списки», the tabs, the stat pairs, the dock wrapper, «Печать» under «Ещё», the lead),
  the README pictures, and the red cases 65, 74, 77, 83, 89, 91, 94, 95, 96, 98, 100, 111, 112, 126,
  128 and `app/print`
- Product changes of that commit, for the review: `PrintCard` keeps the old dark well `#0a0810` (the
  screen token changed the printed card); tile badge tracking 0.03em; stat column gap 12px (was 16);
  `.pickrow` side inset 2px up to 340px
- Test expectations changed with a cause: 44 px picker; 65 limit 1070; homebrew at 900x720 starts at
  317 at most; half a pixel of tolerance in case 83
- Verified locally: each listed state case alone, `app/print`, `check:fast`. Not run: the golden
  shards, `app/contracts`, `app/typo`, `app/hues`, the sweeps, e2e (CI)
- After the release: B3 needs a planner refresh (outline in `plan.md`)
- Risks and do-nots: `plan.md`, "B2", the last section
- Fallback: not used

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
- Previous sha: 91f306a3
