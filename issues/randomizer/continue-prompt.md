# Continue prompt - TASK randomizer (start after the weekly limit resets, 2026-12-08 21:00 UTC)

Paste the block below as the first message of a fresh orchestrator session in `E:\dev\daggerheart-loot`.

```
You are the orchestrator. Follow .claude/prompts/orchestrate.prompt.md

TASK: randomizer
GOAL: continue. Ship the «Вся база» / "Whole catalog" roll mode (batch B1) from the finished, twice-reviewed plan, then B2 (the MCP draw tools) only after B1 is green on CI and I say go.

State when this prompt was written (2026-12-03, about 20:00 UTC; verify, do not trust):
- Branch `claude/randomizer`, cut from `main` at 0e37bb14, checkout E:\dev\daggerheart-loot (no worktree). `issues/randomizer/` held the scratch files (context.md, plan.md, handoff.md, reviews.md, reviews/plan-B1.md, reviews/plan-B2.md, mocks/) and may or may not be committed.
- An implementer (Opus) built B1 and stopped at the usage wrap-up (2026-12-03 19:59 UTC): 61 changed paths, UNCOMMITTED, nothing pushed, `check:fast` not run, so no gate has passed. Branch `claude/randomizer` has no commit of its own yet. Done: steps 1-7 and part of 8 (engine `app/src/lib/catalogRoll.ts` with tests; the mode `roll/catalog`; `CatalogPanel.svelte`; `RollPage`/`RollResult`/`RecordActions`/`AddSheet` changes; the `addDraw` sign-in return; the `set` predicate in `tools/api-data.mjs`, `preview/api/service.mjs` and tests; specs, `routes.json`, `llms.txt`, DESIGN.md, six decision records, `docs/DECISIONS.md`; 8 new `#/roll/catalog` goldens). Vitest on changed files, svelte-check, eslint, prettier and `tests/run-all.js contracts,dataint,derived` passed. First card measured 244.4 px at 360x640 in the dev server.
- Left undone, in order: (1) re-seed the existing roll and account goldens, about 55 (`MSYS_NO_PATHCONV=1 node tests/app/golden.js --update "--only=#/roll/"`, then `"--only=#/account"`), reading each diff; (2) the focused browser suites; (3) `npm run screens` for `roll-en.webp`; (4) the remaining heights (1180x720, 768x1024, 900x720, the Russian head at 1050 px); (5) `rtk npm run check:fast` in the foreground, Bash timeout 600000; (6) commit `issues/randomizer/` first (docs), then the code commit; (7) merge `origin/main`, push; (8) update handoff.md Completed and Verification. Deviations to review: a seeded random source for the fake-cloud test build only (`seeded(1)` in `lib/roll.ts`, set in `main.ts`), singular English type labels in «По типам», the existing `die` icon for «Перебросить», `BOOK_SRC` exported from `facets.ts`.
- Authority order if the files disagree: `git status --short` and `git log --oneline main..claude/randomizer` first, then issues/randomizer/handoff.md "Session end partial progress", then this block.
- Step 3a below therefore applies: dispatch ONE fresh implementer (Opus) with the uncommitted tree in its brief; do not resume the finished one.
- Plan reviews: B1 and B2 are both fix-then-continue with every finding applied (plan.md Status, "Plan review findings applied: reviews/plan-B1.md" and "reviews/plan-B2.md"). Do not run them again. No second look is pending.
- Owner decisions 1-24 are settled in context.md ("Settled decisions"). Do not reopen them. No owner question is open.
- B1 uses the Opus tier (pro profile, writer test 2: a public route `roll/catalog` and a new pending action in stored state). Usage profile is `pro`.

Do this, in order:
1. Read CLAUDE.md. Run `ListAgents`, `git rev-parse HEAD`, `git status --short`, `git log --oneline -5` and `git log --oneline main..claude/randomizer`. If a subagent shows `running`, or HEAD is not what handoff.md records, report both and end the turn without a dispatch.
2. Read the usage (`mcp__ccd_session_mgmt__get_usage`, load it with ToolSearch). At 5-hour 90 % or more, or weekly 95 % or more, report the reading and resetsAt and stop. Otherwise create the usage tick after the first dispatch (orchestrate.prompt.md, "Usage guards").
3. Read issues/randomizer/context.md, handoff.md, plan.md Status, reviews.md. Decide the state:
   a. Nothing committed for B1, edits uncommitted or absent: dispatch ONE fresh implementer on `opus` (a resume replays a cold transcript; agent ages are unknown, so spawn). The brief names the plan.md B1 sections (Files, Steps 1-9, Acceptance, Do-nots), the three plan-B2 items B1 carries (own-line rule with the `recordOf`-shaped `ownEntries` input, exclusion by whole entry, the one `set` predicate and the tests it breaks), says the working tree may hold uncommitted edits that the handoff names, that it continues from the progress line, and names the gates: `rtk npm run check:fast` in the FOREGROUND with the Bash timeout at 600000 (a subagent's backgrounded `npm run check` is denied; if it exceeds 600 s it stops and reports), the focused runs and the golden re-seed in foreground calls that each fit 600 s, `npm run screens`, merge the latest `origin/main` (never a rebase), push, no PR. No `Co-Authored-By` or any AI attribution in any commit message.
   b. B1 committed and pushed: run one background `node E:/dev/daggerheart-loot/.claude/hooks/ci-credit.mjs <sha>` and read its result. Red outside `e2e`: `gh run view <id> --log-failed`, resume or spawn one writer once. A failed or cancelled `e2e` alone: `gh run rerun <id> --failed` once, then the credit again.
   c. B1 green on CI: dispatch the reviewer (batch review, B1 changed contracts, UI and stored state; tier of the batch's writer, Opus) with the report path `issues/randomizer/reviews/B1.md`; check its "Standing checks" section; act on the verdict with at most one remediation cycle; add rows to reviews.md.
4. After B1 is reviewed and green, STOP and ask me before B2. B2 (the `catalog` section of the public `roll` tool and the account tool `roll_with_my_items` on `/mcp/me`) is implement-ready in plan.md section 8 and B2, and needs no migration and no `check:db`. Its writer tier is Opus (public contract); its gate cost is about 30 min.
5. Closeout is mine: do not squash, push `main`, delete the branch or delete `issues/randomizer/` without my yes (CLAUDE.md "Task and session protocol" and orchestrate.prompt.md "Task closeout and cleanup"; durable items go to their homes first: decision 12 to DESIGN.md "Do's and Don'ts", decision 10 to `.claude/prompts/plan.prompt.md`, the host fact on the Browser pane's preview tab to `.claude/README.md` near line 977).

Other facts the plan already holds, so do not re-derive them:
- First card at 360x640 at most 256 px; at 1180x720 at most 288 px; the fourth roll pill re-seeds about 55 goldens and `roll-en.webp`.
- Own items never reach the public `roll` tool or a shared link; no migration; one pool and tier implementation for the web mode and the Worker (`catalogRoll.ts`).
- Answer format stays `api-roll` v1 with `results.maxItems` 10 for the `set` mode only (B2).
- Host cost: at most two heavy agents, never two heavy runs on one tree; one `Test timed out` line is a reason to re-run before it is a reason to investigate.
```
