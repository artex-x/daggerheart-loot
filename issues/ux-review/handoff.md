# Handoff - TASK ux-review
<!-- Status is a snapshot: replace it, never append. Budget and compaction: .claude/skills/handoff/SKILL.md -->

## Status
- Task status: paused until the weekly usage reset (2026-12-29 21:00 UTC); weekly usage was 89 %
- Last agent: orchestrator (release 2, 2026-12-25)
- NEEDS_HUMAN_CONFIRMATION: no
- Branch: `claude/ux-review`, with `origin/main` 16739b8c merged in
- Released: release 1 = main 11a8264e (B1), release 2 = main 16739b8c (B2)

## Completed
- B1 and B2 are on `main`. Reviews: `reviews/B1.md`, `reviews/plan-B2.md`, `reviews/B2.md`; register
  `reviews.md`. Each had one remediation pass and no second look.
- B2 departures from the plan: the record page's dock is `position: fixed`; `App.svelte` draws the
  two tabs; `/homebrew` at 900x720 is a new First-Screen exception (acceptance 15).
- B2 budget at its first commit: configured first load 208.6 and total 368.1 kB (ceiling 370),
  unconfigured 204.5 and 307.9 kB. Fonts added 12 files; the asset cap is 180.
- Gap fix 4ff8f686 (8 px between controls) and its follow-up: tighter insets on the 320 px search row and the pickrow, case 63 scrolls the fold button clear of the dock.
- CI run 51763690218 (eefe9b50): `app/sweep 768` timed out once on the craft card page (30 s), passed
  on the re-run of the job and in a local run of the whole 768 sweep (2026-12-25). The gate does not
  count a browser re-run, so the owner approved one fresh full run. A second timeout there is a
  defect to investigate, not a flake.

## Verification
- CI green for 1af668a9 (run 51743387985); the release run on `main` is 51745926941.
- Not checked by anyone: real phones, iOS Safari, screen readers, real sign-in, paper print.

## Next batch
- Name: B3 - Roll, lists, tables and the standards (outline in `plan.md`)
- Step 1: planner refresh. It settles B2-r3 (the configured total has about 1.9 kB left) and B2-r4
  (the dock in short windows wider than 760 px, for example 844x390).
- The refresh also places: own items as a fifth job (`context.md`, 2026-12-25; it changes a public
  contract fixture, so a plan review is due).
- Then B3, its review, the second two-agent review (`context.md`), the last release and the closeout.
- Agent ages are unknown: each resume is a spawn.

## Blockers
- None. Do not start B3 before the weekly reset.

## Deferred
- `plan.md`, "Items not planned": each dropped P3 item with its reason
- Review nit 6 («Искать везде» keeps the kind pick): B3 part c

## Notes
- Mocks: `issues/ux-review/mocks/`, untracked. Never `git add` it.
- Release rule: each batch is one release: the review, a green CI run, then the squash.
- Closeout (after B3): move durable items, delete `issues/ux-review/`, delete the task branch.
