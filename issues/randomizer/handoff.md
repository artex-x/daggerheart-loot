# Handoff - TASK randomizer
<!-- Status is a snapshot: replace it, never append. Budget and compaction: .claude/skills/handoff/SKILL.md -->

## Status
- Task status: in_progress (B1 on `main` at `9a9e35fe`, deployed; B2 and its review fix pass
  on the task branch, CI next)
- Last agent: implementer (B2 fix pass)
- NEEDS_HUMAN_CONFIRMATION: no
- Branch: `claude/randomizer-api`, cut from `main` at `9a9e35fe`
- Base / starting commit: `9a9e35fe` on `main`
- Pushed: yes at `b885d3fc` (linear, no merge commit) before this pass; this pass pushes its
  code commit and this docs commit

## Completed
- Batch name/id: B2 - the draw in the read API, MCP and the account tier, with its review
  fix pass (`reviews/B2.md`)
- What shipped (B2, `71e69c88`): `roll` on the section `catalog` (REST
  `POST /api/v1/rolls/catalog`, `/mcp`, `/mcp/me`), the account operation
  `POST /api/v1/me/rolls/catalog` and its `/mcp/me` tool `roll_with_my_items`
  (`readOnlyHint` through `x-mcp-read-only`); `parseDrawBody`, `DRAW_RECORDS` and
  `rollWithMyItems` in `preview/api/me-rolls.mjs`; `drawCatalog` and `drawEntries` in
  `service.mjs`; `drawFiles` in `tools/api-data.mjs` (`apidata/draw/<type>.json`); openapi,
  fixtures, CONTRACTS.md, `llms.txt`, both developer pages, META.md, COVERAGE.md,
  FEATURES.md, the decision record, `.claude/README.md`.
- What shipped (fix pass): `preview/package.json` `scripts.test` runs
  `api/me-rolls.test.mjs` (the CI failure); `drawCatalog` with `counts` reads, decodes and
  pools only the asked types (a count above 0), own entries included, so `dice.pool` is 0 for
  a type not asked (`count` unchanged); `roll-catalog-types.json` re-recorded (only
  `dice.pool` moved); the tests "draws counts by type" and "reads the draw files once ... and
  only the asked ones for counts"; the `RollAnswer.dice` description and CONTRACTS.md state
  the new `pool`; the CPU reason in CONTRACTS.md, the decision record and the `DRAW_RECORDS`
  comment (the cap bounds the chunk reads; a cold 5-record draw still models past 10 ms);
  the `.claude/README.md` draw bullet names the cold lever and is back under its net-zero
  budget (364 762 B against 364 765 B); the 422 says "The account's own items ...";
  `plan.prompt.md` names both lists for a new `preview/` test file.
- Files changed: `git diff b885d3fc --stat` (fix pass); B2 `git diff 9a9e35fe 71e69c88 --stat`.
- Previous sha (batch diff base): `b885d3fc`
- Deviations and rationale (for the batch review):
  - `draw_records` is 5, not 10 (the plan's fallback; the reason is now the chunk reads).
  - `dice.counts` holds all five keys (a key not asked is 0).
  - With `counts`, own items of a type not asked leave the pool too, so `dice.own` counts
    only the own items of the asked types (the choice admits no other).
  - `me-roll-catalog.json` and `me-roll-tools-call.json` did not change on re-record: both
    draw with `count`.
  - Two tests changed, not one: "draws counts by type" asserted the full five pools.
  - `tools/api-data.mjs` imports `DRAW_RECORDS` from `me-rolls.mjs`; the account path also
    lists 405; every pinned `data_version` moved (the draw files join the hash).
- Inherited lines: plan-B1-9's three lines pass (B2). B1-9: no file under `app/` changed.
- Review: required (trigger: a public contract change - the `catalog` section of `roll`,
  the account operation and its tool), report issues/randomizer/reviews/B2.md
  (fix-then-continue; every finding has its row in `reviews.md`)

## Verification
- Commands run (exact):
  - `node --test --test-name-pattern="runs every preview test file" tools/check/lib.test.mjs`
  - `node --test --test-reporter=dot tools/check/lib.test.mjs`
  - `node --import ./tools/ts-hooks.mjs --test --test-reporter=dot` over the worker stage
    (`preview/worker.test.mjs`, `api`, `mcp`, `me`, `me-lists`, `me-homebrew`, `me-requests`,
    `me-print`, `me-rolls`, `tools/api-data.test.mjs`), once with
    `UPDATE_API_FIXTURES=1 UPDATE_MCP_FIXTURES=1`, then plain
  - `node --import ./tools/ts-hooks.mjs <scratchpad>/drawcpu.mjs E:/dev/daggerheart-loot 1 0
    5 '<counts json>'`, three fresh processes a case
  - `rtk node tests/run-all.js contracts,dataint,derived`
  - `rtk npm run check:built`
  - `rtk npm run check:fast`
- Results:
  - lib.test.mjs: the case passes; the whole file passes (94 tests).
  - Worker stage: all pass; the re-record changed `roll-catalog-types.json` `dice.pool` only.
  - Cold draw on Node (warm in brackets), 5 records: `counts` over one type `{armor:5}`
    3.4-4.1 ms (1.2-1.6); three types 5.7-6.9 (2.0-2.5); five types 8.0-8.4 (2.7-2.9);
    `count` 5 9.0-9.7 (3.0-3.5). Model 4.4 + 1.7 x Node: 10-11 ms, 14-16, 18-19, 20-21.
  - `contracts,dataint,derived`: all passed. `check:built`: exit 0.
  - `check:fast`: run 1 failed in prettier on the planner's scratch file
    `mocks/build/b3-expect.mjs`; I ran `prettier --write` on it (not committed); run 2 PASS
    in 322 s, `gate credit: armed`.
- Gates: other - the worker stage, `contracts,dataint,derived`, `check:built`,
  `lib.test.mjs`, `check:fast`; `npm run check` and `e2e` are CI's run of the pushed tip.
  No `check:db`: nothing under `supabase/` or `tests/db/` changed.

## Next batch (implement-ready)
- Name: none. CI on the fix-pass tip, then the task closeout (decision 26: directory removal,
  durable homes, DEBT), then the squash of `claude/randomizer-api` onto `main`. B3
  (`plan-B3.md`) runs on its own branch after that.
- Next steps for the orchestrator: after the squash deploys, take one cold request and a
  burst of 10 (1 s apart) on REST `POST /api/v1/rolls/catalog` with `{"count":5}`, and read
  the Exceeded CPU and 1102 counts of the same window (REST, because the Pages metrics do not
  show `/mcp`); `roll_with_my_items` with 100 own items is the owner's step. Any Exceeded CPU
  or 1102 calls for the paid Worker plan or the cold lever (Deferred).
- Owner items to name at the closeout: the cold draw models past 10 ms at the cap of 5 (the
  live reading decides); B1-9 (a lazy `CatalogPanel` chunk before any app growth);
  `lib.test.mjs` outside `check:fast` (Deferred).

## Blockers
- None.

## Deferred
- The cold lever of the draw: the parse, the decode and the pool build cost the most; the
  build writes each type's pool units, and the Worker drops its extra full passes
  (`unitAt`, `kept`, `typeRank`). A pool cache per choice helps only a warm repeat.
- `check:fast` never runs `tools/check/lib.test.mjs`, so a drift between the stage table and
  the test files shows first in CI's `check` job; measure the file and add it to
  `tools/check/fast.mjs` if it stays cheap.

## Notes
- Mocks path: `issues/randomizer/mocks/index.html`; its MCP paragraph says "не больше 10
  записей"; the shipped cap is 5 (the mock is direction).
- Screenshot findings: none; no screen changed.
- Cleanup performed / retained artifacts: `check:fast` runs prettier over the whole tree, and
  B2 ran `prettier --write` on six untracked planner scratch files
  (`issues/randomizer/mocks/build/b3-*`, formatting only); none is committed. The untracked
  `issues/randomizer/plan-B3.md`, `reviews/plan-B3.md` and the uncommitted decisions 27-28 in
  `context.md` are the planner's and are not committed here.
- Session end partial progress (if any): none
- Durable items written to their homes this batch (file, section): CONTRACTS.md section 6
  ("Whole-catalog draw", "Account API"); `docs/decisions/2026-12-09-own-items-join-an-mcp-draw-through-an-account-tool.md`;
  `.claude/README.md`, "Quotas, recovery and failure"; `.claude/prompts/plan.prompt.md`.
