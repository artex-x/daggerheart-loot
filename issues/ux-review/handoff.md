# Handoff - TASK ux-review
<!-- Status is a snapshot: replace it, never append. Budget and compaction: .claude/skills/handoff/SKILL.md -->

## Status
- Task status: in_progress
- Last agent: implementer (B5, the owner's choices of the second review, 2026-12-30)
- NEEDS_HUMAN_CONFIRMATION: no
- Branch: `claude/ux-review`, with `origin/main` 2c1f253a (one picture) merged in
- Previous sha (before the B5 commit): 6495fa4b (B4)
- Pushed: yes, with B5
- Released: B1 (main 11a8264e), B2 (16739b8c, gap fix f08153a4), B3 (277ab9f9). B4 and B5 are not released.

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

## B5 checks (2026-12-30)
- `typecheck`, `lint`, format: clean. Focused vitest on the touched files: green after the fixes of the
  old strings. `app/states` cases 83, 89, 97, 101, 105, 129, 131, 151, 152, 153, 154, 157, 160, 161, each
  alone with `node tests/app/states.js "--only=<n> ("` (`run-all.js` ignores the filter and runs all);
  `app/contracts`, `app/typo`. `screens` (five pictures changed). `check:fast`: the commit gate.
- Not checked: real phones, iOS Safari, screen readers. CI supplies the goldens of B4 and B5; the new
  states have no golden text yet.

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

## B5
- Scope: `plan.md`, "B5" (P1-P18), and O14-O18 (`context.md`). Specs: `FEATURES.md`, `DESIGN.md`,
  `DEBT.md` D168, `COVERAGE.md` (cases 160, 161), one new decision file.
- O14: the start plate of `/search` lost its 720 px; no other plate of a page was narrowed. O15: two
  tall faces center in their halves; the 2x2 is row faces that fill each half. O16: the lone card has no
  cap. O17/O18: `ChipRow fill`, used by the filter column and sheet and the three roll panels, at every
  width (the roll settings are full width up to 999 px).
- Added beyond the plan: `inventory.js` states `#/i/q1 ~ mid band` and `#/homebrew/sources ~ no match as gm1`;
  no state for the sets and rule card "nothing found" plates. No new assertion for P13 (case 157 covers
  its effect).
- Case 131 (CI run 52793553153 of B4): the case was wrong; the phone plate of `#/homebrew` says what the
  page is for (`FEATURES.md`, "Homebrew"). Fixed in the case.

## Next batch
- One review of B4 and B5 (the reviewer checks that each spotted item is fixed, owner), then CI's goldens,
  then the release.

## Blockers
- None.

## Deferred
- `plan.md`, "Items not planned": each dropped P3 item with its reason.

## Notes
- Mocks: `issues/ux-review/mocks/`, untracked. Never `git add` the directory.
- `issues/homebrew-links/` is untracked and belongs to another task. Do not stage it.
- `plan.md` holds no full text of B1 and B2 any more: `git show 196a1eda:issues/ux-review/plan.md`.
- B5 budget (gzip kB, limit in brackets): unconfigured first load 209.4 (210), total 313.6 (314, raised
  from 313); configured with placeholder values 213.3 (214), 373.5 (374, ceiling 390). `data.js` 285.9.
- Release rule: each batch is one release: the review, a green CI run, then the squash.
- Session end partial progress (if any): none
- Closeout (after the follow-up release): move durable items, delete `issues/ux-review/`, delete the task branch, restore the
  sleep timer (`context.md`).
