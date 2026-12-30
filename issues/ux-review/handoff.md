# Handoff - TASK ux-review
<!-- Status is a snapshot: replace it, never append. Budget and compaction: .claude/skills/handoff/SKILL.md -->

## Status
- Task status: in_progress
- Last agent: implementer (B3 review remediation, 2026-12-30)
- NEEDS_HUMAN_CONFIRMATION: no
- Branch: `claude/ux-review`, with `origin/main` d8433b80 (the Bog Witch rule cards) merged in
- Previous sha (before the B3 review fixes): 3c75eae2. B3 = a8cce237, the merge a64d9a9e, 3c75eae2 and the
  commit with the review fixes
- Pushed: yes, with the review fixes
- Released: release 1 = main 11a8264e (B1), release 2 = main 16739b8c (B2), gap fix f08153a4

## Completed
- B1 and B2 are on `main`. Reviews: `reviews/B1.md`, `reviews/plan-B2.md`, `reviews/B2.md`; register
  `reviews.md`. Each had one remediation pass and no second look.
- Gap fix 4ff8f686 (8 px between controls) with case 153, released as f08153a4.
- CI run 51763690218 (eefe9b50): `app/sweep 768` timed out once on the craft card page (30 s), and passed
  on the re-run and in a local run (2026-12-25). A second timeout there is a defect to investigate.

## Verification
- B3 on this host: the cases of `app/states` that B3 edited or put at risk, each run alone on the built app;
  `app/contracts` and `app/typo` whole; `check:fast`. The full gate is the CI run of the pushed commit.
- First CI run 52704519811 (a64d9a9e), red on purpose: `check`, `db` and `e2e` green; 443 goldens taken from
  it. A script grouped their changed lines by pattern; the control, heading and text patterns were read and
  each has a B3 cause, the bare text dump was read only in part. Its other failures: a 112 px sticky search
  row at 320 px (fixed in code), and stale checks in `sweep`, `hues` and cases 111 and 133.
- Budget (2026-12-30, gzip kB, limit in brackets): unconfigured first load 208.8 (209), total 312.4 (313);
  configured with placeholder values 212.8 (213), 372.4 (373, ceiling 390). `data.js` 285.2.
- Not checked by anyone: real phones, iOS Safari, screen readers, real sign-in, paper print. The owner's
  phone test gave no finding.

## B3 review remediation
- `reviews/B3.md`: blocker 1 (case 154 asserts the one-line action row, RU and EN), risks 1 and 2 and nits
  1-6 are fixed. `/search` now closes the pane's record when no row is left (`FEATURES.md`, "Records").
- Commands, 2026-12-30: `npm run format:check` (one file, then written); eslint on the changed files, clean;
  vitest on recordPane, tables, searchPage, listPage, rollPage: 393 passed, 2 failed in the first run
  (the title-only «Заметка» assertion, now updated; the 300-row case timed out under the parallel load and
  passed with its whole file alone); `node --test tools/artwork/lib.test.mjs` passed; `build:test`;
  `node tests/app/states.js "--only=154 (the pane"` passed (73.9 s).
- `check:fast` with the default vitest workers failed on a loaded host: 85 of 5170, mostly 30 s timeouts and
  timing budgets across touched and untouched files (`HyperX NGenuity2Helper` held one core). One run with
  `VITEST_MAX_WORKERS=3` was stopped from outside; the next one passed on the committed tree.
- CI goldens can change: the dialog with a walk now holds a status region, and previous, next, the icon
  «Заметка» and «Ещё» carry no label equal to their tooltip. Take them from the CI run.

## B3 for the review
- Acceptance: line 4 was searched with a script and line 7 measured in this run; the other lines rest on the
  cases and component tests that the plan names, not on a separate walk of the list. Each inherited item (B2-r3 step 4, B2-r4 step 3, B1-n6
  step 19) is built.
- First-screen exceptions changed by B3 (`DESIGN.md`, "The First-Screen Rule"): `/roll/std` 312 at 360 px
  and 304 at 900x720; `/s/` 283, its long name 357 at 360 px and 339 at 640x360; the owner's list long
  name 347 at 1180 px, with requests 304, 322 (900x720) and 355 (1180 px). The plan names only the first,
  the `/s/` rows and 304.
- Deviations to judge:
  - from 761 to 999 px the lead of `/roll/std` and `/roll/alt` is read, not drawn, so the results start
    in the first screen;
  - from 1440 px case 106 logs the cut descriptions of the tables and the search and does not count them;
  - case 83 runs its 320x640 and 640x360 checks in Russian only (694 s with both languages here);
  - the dialog's name padding is 112 px plus the two controls (216 px on touch), not 208;
  - the total leaves the bar's cell under 360 px, not 341;
  - the pane draws only while the rows or a record are drawn;
  - `/roll/std` keeps five dice in one row in a short window from 560 px; a lone result at 1000 px keeps the
    96 px picture (the column is under 641 px);
  - icons go from the empty plate in a short window, the picker row's primary up to 340 px and the players'
    link actions up to 400 px;
  - from 761 to 999 px the owner's selection bar takes two lines.
- Defects found by the browser cases and fixed in code: the dialog head cut «Закрыть» and the walk at the
  card's top; a focus in the header scrolled a table on a phone; a drop just past the last row of a flat
  list was refused; the position fields of two rows and the chips of `/search` stood under 8 px on touch;
  the sticky search row of a table took two lines at 320 px.

## Next batch
- None to build. A green CI run of the pushed commit (with its goldens), then the B3 release.
- Then (owner, 2026-12-30) the second review with three agents and headless browsers: agent 1 checks the
  23 findings of `report.md` at each size; agent 2 walks the flows signed out and signed in and starts
  one flow at `/i/<id>` signed out; agent 3 takes the states, long content, keyboard and accessibility,
  the 8 px gap on touch, RU/EN, the Bog Witch source and the Homebrew job. It also takes the B3 review's
  risks 3 and 4 and nit 7. Its fixes ship as a follow-up release; then the closeout.

## Blockers
- None.

## Deferred
- `plan.md`, "Items not planned": each dropped P3 item with its reason.

## Notes
- Mocks: `issues/ux-review/mocks/`, untracked. Never `git add` the directory.
- `issues/homebrew-links/` is untracked and belongs to another task. Do not stage it.
- `plan.md` holds no full text of B1 and B2 any more: `git show 196a1eda:issues/ux-review/plan.md`.
- Release rule: each batch is one release: the review, a green CI run, then the squash.
- Session end partial progress (if any): none
- Closeout (after B3): move durable items, delete `issues/ux-review/`, delete the task branch, restore the
  sleep timer (`context.md`).
