# Handoff - TASK ux-review
<!-- Status is a snapshot: replace it, never append. Budget and compaction: .claude/skills/handoff/SKILL.md -->

## Status
- Task status: in_progress
- Last agent: planner (B2 refresh, 2026-12-25)
- NEEDS_HUMAN_CONFIRMATION: no (the owner approved Q1-Q20, 2026-12-24)
- Branch: `claude/ux-review`
- Base / starting commit: d9ef6d82
- Pushed: yes (the B1 commit and its remediation commit)

## Completed
- Batch name/id: B1 - Defects, Back, continuity and copy (steps 1-13, acceptance 1-23)
- What shipped: a search text and a roll stay in the tab; Back closes the top dialog; the defects
  and the wording of the UX review; after the review, a source chip and Back keep the table text,
  a new own item empties the own item texts, a table switch says no count, the specs match
- Files changed: `app/src/` (`state/app.svelte.ts`, `ports/router.ts`, `lib/dict.ts`, the page
  components and their tests), `tests/app/` (`states.js`, `inventory.js`, `golden.js`,
  `contracts.js`, goldens), `tests/e2e/flows.mjs`, `docs/specs/`, `docs/decisions/`, the READMEs
- Kept behavior: a page scrolled under an open dialog returns to the offset of the open (the
  browser restores it on `back()`); the fix leaves entries in `manual` scroll restoration after a
  navigation from a dialog, so the reason and the trade-off are in the Back decision
- Kept behavior: the filter sheet that a filter link opens holds one history entry, so the first
  Back closes it; `tests/app/contracts.js` names this count
- Deviations and rationale: the toast key is `copySaved` (`listCopied` already names another toast);
  the question button keeps its words through a new key `notifyNo`; the art track is 76px (8px gap),
  because 80px made the RU weapon rows taller (case 128); the way back takes its own line only when
  the name does not fit beside it, because an own line always broke the First-Screen Rule (case 83);
  the second skip link takes the first control of the first row, not the section head's link;
  the request sentence drops the summary's last period («шт.. »); a Sets or Rules address that
  names a card drops the kept text on a followed link
- Existing inventory states cover the empty list, the note line and the table with no match
- Review: `reviews/B1.md`, fix-then-continue; one remediation pass done: both blockers, risks 1-4
  and 6 and local nits 1-5 fixed, risk 5 kept (above), risk 7 goes to the B2 refresh
- Acceptance 6 and 16: case 144 (toast and add sheet) and case 149; all others as written

## Verification
- Commands run (exact): `npm run build:test`; `node tests/app/states.js "--only=<n> ("` for 78, 83, 84,
  88, 92, 108, 116, 125, 126, 128, 141, 144-149; `node tests/app/golden.js --update --shard=n/4`;
  `rtk npm run check:fast`
- Results: each state case passed; `golden.js "--only=#/s/"` (compare) unchanged; `check:fast` is
  the commit gate of this batch, green as `VITEST_MAX_WORKERS=4 rtk npm run check:fast` (101 files,
  4154 tests). Two runs before it failed on timeouts and timing bounds under host load (other
  programs held about 3 cores). The unconfigured budget passed its limits by 0.7 and 0.9 kB, raised to
  203 and 306 (standing rule, `.claude/README.md`); configured with placeholder values: 206.8 of
  208 and 366.2 of 367
- CI run 51669234831 of ec610d92: red (browser 1, 3, 4, 5 and e2e), fixed in the remediation:
  goldens held or missed the delayed count (`golden.js` drops it); plate probes measured to a
  hidden status; cases 12 and 52 read the old placeholder and the first region; the share filter
  link holds the sheet's history entry; F13 expected the index after a create
- Remediation: `contracts.js`; `states.js --only=` 12, 52, 110, 131, 149; `golden.js --only=`
  `#/search`, `#/tables/eq_secondary`, `#/tables/homebrew/f_`, `#/tables/eq_weapon/f_src`, the two
  `#/lists` states; `golden.test.mjs`; `npm run screens`; `check:fast` passed (57 files, 2373
  tests, budget in limits). Not run locally: the e2e F13 change and the full golden shards
- Gates: CI run of the remediation commit is pending

## Next batch (implement-ready)
- Name: B2 - Foundation, navigation, record and docks
- Plan review: **required before B2** (`docs/fixtures/urls/routes.json` changes the lit job); report
  `reviews/plan-B2.md`. The implementer waits for its approve or for its applied findings
- Objective: the color, type and touch foundation; «Списки» in one navigation with a bottom bar on a
  phone; the main action always in view on a record and in the editor
- In scope, out of scope, files, steps 1-17: `plan.md`, "B2", parts a, b and c and "the end"
- Acceptance: `plan.md`, "B2", lines 1-19
- Moved out of B2, each with an acceptance line in B3: the one-row selection bar with «Все» above the
  rows (part b); previous and next in the dialog, serif row names, nit 6 (part c)
- Budget (B1-r7): 366.2 kB configured now. There is no dead text to cut. Steps 3, 8 and 11 remove
  CSS and one effect; only if the total passes 370 kB the ceiling goes to 390 kB in the same commit, with its
  decision file
- Verification commands, one heavy command at a time, never a full local browser run:
  - in each part `VITEST_MAX_WORKERS=4 npx vitest run <touched tests>`; `npm run typecheck` once
  - `npm run build:test`; `node tests/app/states.js "--only=<n> ("` for 50, 83, 85, 86, 88, 92, 102,
    109, 122, 123, 131, 142, 150, 151, 152; `node tests/run-all.js app/contracts`, then `app/typo`,
    then `app/hues`; `node tests/app/sweep.js 360`
  - `VITEST_MAX_WORKERS=4 rtk npm run check:fast`; the configured budget line of `.claude/README.md`
  - push; take the goldens from the first (red) CI run; `npm run screens`; push; a green CI run
- Risks and do-nots: `plan.md`, "B2", the last section. The main one: the first screen at 360x640
- Fallback: cut after part b, with its own review and release

## Blockers
- None.

## Deferred
- `plan.md`, "Items not planned": each dropped P3 item with its reason
- Review nit 6 («Искать везде» keeps the kind pick): B3 part c. Nit 7: closed in the B2 plan, the
  code does not do it

## Notes
- Mocks path: `issues/ux-review/mocks/`, `f<NN>-<slug>-before.jpg` and `-after.jpg`; `probe-*` files
  are the mock builders' scratch. The directory is untracked: never `git add` it.
- Screenshot findings: departures from a mock are in `plan.md` (f01 gap 12 px; f06 without the
  sentence; f09 keeps the triangle; f12 one row)
- Release: each batch is one release (Q20): the review's approve, a green CI run, then the squash
- Cleanup performed / retained artifacts: none
- Session end partial progress (if any): none
- Durable items written to their homes this batch (file, section): three `docs/decisions/` files of
  2026-12-24; `FEATURES.md`, `STATE.md`, `COVERAGE.md`, `DESIGN.md`, `PRODUCT.md`
- CI fix: run 51688011772 of c0a0a273 failed only `app/states` "148 (kept): an anchored row stays
  hidden". The case was stale: `d.go` writes the hash, which arrives as Back does. It now follows
  the row link of `/i/ci1`. `rtk npm run build:test`; `node tests/app/states.js "--only=148 ("`
  passed twice; `rtk npm run check:fast` before the commit
- Previous sha: c0a0a273 (the remediation: ec610d92; B1 itself: d9ef6d82). For B2: the CI fix
  commit that follows c0a0a273, or the merge of `origin/main` that follows the B1 squash
