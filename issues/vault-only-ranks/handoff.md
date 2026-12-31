# Handoff - TASK vault-only-ranks

## Status
- Task status: in_progress (B1 reviewed and remediated; the push is blocked)
- Last agent: implementer (2026-12-31)
- NEEDS_HUMAN_CONFIRMATION: no
- Branch: `claude/vault-only-ranks`, cut from `main` 64b4164f
- Base / starting commit: 64b4164f
- Pushed: no (the push guard refuses, see "Blockers")

## Completed
- Batch name/id: B1 - remove the letter tiers, whole (the fallback split was not used)
- What shipped: `plan.md`, "Batch B1", steps 1-12.
- Previous sha (batch diff base): 64b4164f
- Deviations and rationale:
  - `docs/fixtures/api/v1/catalog.json` gained two records, `voa4_a2` and `voa4_a3`: without them no API
    fixture held an equipment piece with no tier or a consumable artifact.
  - The golden `#/tables/eq_weapon ~ grid artifact` shows the mark alone: that table hides the kind badge.
    A component test draws both badges.
  - `formProblems` puts `eq.tier` first among the stat block's problems, not last: the summary keeps its
    order.
  - `cloudLists.ts` reads only a number as a related item's tier (a letter cannot reach it).
- Review: required (trigger: a migration, a public contract change), report
  `issues/vault-only-ranks/reviews/b1.md`
- Review remediation (diff base 6fe8b4df; verdict fix-then-continue, no second review): blocker 1 fixed
  (`decodeFilter` reads `retired` through `Object.hasOwn`; cases in `filters.test.ts` and `hash.test.ts`);
  nit 1 fixed (`hbErrTier` names «Без ранга» / No tier; golden `#/homebrew/new ~ problems as gm1`
  re-seeded); nit 2 fixed (the "Deferred" line).

## Verification
- Before step 1: `git fetch origin`; `origin/main` is 64b4164f and its last migration is `20261113120000`.
  The production read of 2026-12-30 is the orchestrator's (0 items); none ran here.
- `npm run check:db` (PowerShell, Rancher started for it): PASS, 616 tests; the new
  `homebrew-no-letter-tier.test.mjs` and the reversibility walk are in it.
- `VITEST_MAX_WORKERS=3 npm run test`: 5591 passed, coverage thresholds held.
- The `test:preview` list of `tools/check/lib.mjs` (with `tools/ts-hooks.mjs`): passed after the regeneration
  with `UPDATE_API_FIXTURES=1 UPDATE_MCP_FIXTURES=1`.
- `node tests/run-all.js contracts,dataint,derived`: ok. `node tests/run-all.js app/contracts`: ok (836 s).
- `npm run format:check`, `npm run lint:untyped`, `npm run lint:typed`: clean.
- Goldens: re-seeded locally, all four shards (`node tests/app/golden.js --update --shard=n/4`): 2 new,
  2 deleted, the rest changed as expected. CI compares them.
- `npm run screens`: all eight shots `unchanged`.
- `rtk npm run check:fast`: exit 0, before the commit.
- Remediation: the two new tests failed before the fix (`retired[name]?.includes is not a function`) and
  pass after it. `format:check`, `lint:untyped`, `lint:typed`: clean. `node tests/run-all.js
  contracts,dataint,derived`: ok. `VITEST_MAX_WORKERS=3 rtk npm run check:fast`: PASS, 5336 tests, 1208 s.
  `check:db` not run again: the remediation changes nothing under `supabase/` or `tests/db/`.
- Gates: CI `check` failed on 8ac403c (`test:artwork`, the pinned card head hash). Fixed: `renderCard`
  needs no change, `CARD_HEAD_SHA256` updated (2026-12-31). The stages `check:fast` skips and the full
  `npm run test` pass locally. CI of the fix commit: not yet read. The "Pushed: no" line and
  "Blockers" below are stale: the branch is pushed.

## Next batch
- None. After the push: CI green on the exact tree, then the squash onto `main`, then the read-only production checks of
  `plan.md`, "Verification", item 5. The orchestrator repeats the production read of homebrew items with
  `A` or `C` before the release.

## Blockers
- The push hook refused `git push` of `claude/vault-only-ranks` (2026-12-31): the branch adds migration
  `20261231120000_homebrew_no_letter_tier.sql`, and no report under `issues/*/reviews/` says
  "Verdict: approve" for its tree. `b1.md` says "fix-then-continue". A review must approve the remediated
  tree; then push. No second path was tried.

## Deferred
- `homebrew_snapshot_of()` and `homebrew_snapshot_valid()` keep a dead `'A'` branch on purpose (D6).

## Notes
- Mocks path: none.
- Closeout message to the owner, two defaults that they can reverse: the rank filter of the tables shows
  Oath of Balance under «Все» only; homebrew equipment may have no rank.
- Cleanup performed / retained artifacts: the local Supabase stack and Rancher Desktop are stopped.
- Session end partial progress (if any): none
- Durable items written to their homes this batch: `docs/decisions/2026-12-31-artifact-and-cursed-are-sections-of-vault-of-ages-not-tiers.md`
  and six "Superseded in part" lines; `docs/specs/` CONTRACTS (sections 4 and 6), ROUTES, FEATURES, COVERAGE;
  `.claude/README.md`, "Undo a deploy that carried a migration"; `llms.txt`; both READMEs.
