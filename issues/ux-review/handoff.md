# Handoff - TASK ux-review
<!-- Status is a snapshot: replace it, never append. Budget and compaction: .claude/skills/handoff/SKILL.md -->

## Status
- Task status: in_progress
- Last agent: implementer (B1)
- NEEDS_HUMAN_CONFIRMATION: no (the owner approved Q1-Q20, 2026-12-24)
- Branch: `claude/ux-review`
- Base / starting commit: d9ef6d82
- Pushed: yes (the B1 commit of the branch)

## Completed
- Batch name/id: B1 - Defects, Back, continuity and copy (steps 1-13, acceptance 1-23)
- Deviations and rationale: the toast key is `copySaved` (`listCopied` already names another toast);
  the question button keeps its words through a new key `notifyNo`; the art track is 76px (8px gap),
  because 80px made the RU weapon rows taller (case 128); the way back takes its own line only when
  the name does not fit beside it, because an own line always broke the First-Screen Rule (case 83);
  the second skip link takes the first control of the first row, not the section head's link;
  the request sentence drops the summary's last period («шт.. »); a Sets or Rules address that
  names a card drops the kept text
- Existing inventory states cover the empty list, the note line and the table with no match
- Review: required (public behavior, router change); not run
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
- Gates: CI run of the pushed commit is pending

## Next batch (implement-ready)
- Name: B2 - Foundation, navigation, record and docks (outline; needs the planner refresh first)
- Objective and scope: `plan.md`, "B2"
- Plan review: required before B2 (`docs/fixtures/urls/routes.json` changes)

## Blockers
- None.

## Deferred
- `plan.md`, "Items not planned": each dropped P3 item with its reason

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
- Previous sha: d9ef6d82
