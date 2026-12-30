# Handoff - TASK ux-review
<!-- Status is a snapshot: replace it, never append. Budget and compaction: .claude/skills/handoff/SKILL.md -->

## Status
- Task status: in_progress
- Last agent: implementer (B4, the plain defects of the second review, 2026-12-30)
- NEEDS_HUMAN_CONFIRMATION: no
- Branch: `claude/ux-review`, with `origin/main` 2c1f253a (one picture) merged in
- Previous sha (before the B4 commit): 79b77271, the merge of `origin/main` over 6900d3e2
- Pushed: yes, with B4
- Released: B1 (main 11a8264e), B2 (16739b8c, gap fix f08153a4), B3 (277ab9f9). B4 is not released.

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

## B4
- Scope and outcome per finding: `reviews.md`. Specs: `FEATURES.md`, `ROUTES.md`, `DESIGN.md`, `DEBT.md` D167,
  `COVERAGE.md` (case 159), the fifth-job decision.
- Changed beyond the reports: the four-job header rules of `TabBar` are gone, so a build with no sign-in
  draws its three jobs with the old wide insets from 761 to 899 px. `matchRecords` and `recordMatches` are
  deleted.
- S2-7 moves the focus to «Все» from 761 px (the report names «Снять выделение»): the same helper.
- Commands, 2026-12-30: `npm run lint` and `format:check` (one unused import and the format of five files,
  fixed); `build:test`; cases 126, 142, 146, 150 and 159 of `app/states`, each alone, and `app/contracts`,
  passed; `golden.js --update` for the new state; `check:fast` (the commit gate). Its first vitest run had
  7 failures of 4119: five old strings in tests (fixed) and two 30 s timeouts on a loaded host, which
  passed alone. A second run with `VITEST_MAX_WORKERS=3`: 4119 of 4119 passed, then the budget.
- Budget (gzip kB, measured, new limit in brackets): unconfigured first load 209.1 (210), total 312.9 (313);
  configured with placeholder values 213.0 (214), 372.9 (374, ceiling 390). The fixes of the second review
  add the code. `data.js` 285.9.
- The new tests of S3-1, S3-2, S2-2, S4-3, S2-5 and S2-6 fail at 79b77271 (a detached worktree, 6 of 6).
  The browser blocks of case 126, 146 and 159 were not run at the base; the reports measured those defects.
- Goldens: the signed-out header (five jobs), the renamed words, the sign-in plate, and one new state,
  `#/search ~ own items read failed as gm1`, come from the CI run.
- Not checked: real phones, iOS Safari, screen readers.

## Next batch
- B5 (`plan.md`, "B5"): the owner's answers to `mocks/second-review.html` (O9) and O14-O17. It starts on
  the B4 commit. B4 and B5 ship in one release after one review and a green CI run with its goldens.
- `plan.md` was being written while B4 was built, so the B4 commit does not hold it.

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
- Closeout (after the follow-up release): move durable items, delete `issues/ux-review/`, delete the task branch, restore the
  sleep timer (`context.md`).
