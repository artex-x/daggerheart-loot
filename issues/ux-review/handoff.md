# Handoff - TASK ux-review
<!-- Status is a snapshot: replace it, never append. Budget and compaction: .claude/skills/handoff/SKILL.md -->

## Status
- Task status: in_progress
- Last agent: planner (B3 plan review findings applied, 2026-12-30)
- NEEDS_HUMAN_CONFIRMATION: no
- Branch: `claude/ux-review`, with `origin/main` 161a8947 (the Bog Witch source) merged in
- Base / starting commit of B3: 0c8343a1
- Pushed: yes at 196a1eda (161a8947, 0c8343a1 and 9711bac3 are not on the remote task branch yet)
- Released: release 1 = main 11a8264e (B1), release 2 = main 16739b8c (B2), gap fix f08153a4

## Completed
- B1 and B2 are on `main`. Reviews: `reviews/B1.md`, `reviews/plan-B2.md`, `reviews/B2.md`; register
  `reviews.md`. Each had one remediation pass and no second look.
- Gap fix 4ff8f686 (8 px between controls) with case 153, released as f08153a4.
- CI run 51763690218 (eefe9b50): `app/sweep 768` timed out once on the craft card page (30 s), and passed
  on the re-run and in a local run (2026-12-25). A second timeout there is a defect to investigate.

## Verification
- CI green for 1af668a9 (run 51743387985); the release run on `main` is 51745926941. The merge
  0c8343a1 has no CI run named here yet.
- Budget measured on 0c8343a1 (2026-12-30, `npm run build` with `npm run budget`; the configured build with
  placeholder values): unconfigured first load 204.9 and total 308.3 kB (limits 205 and 309), configured
  208.9 and 368.5 kB (limits 210 and 369, ceiling 370). The merge added 0.4 kB. `dist/` is left
  unconfigured.
- Not checked by anyone: real phones, iOS Safari, screen readers, real sign-in, paper print. The owner's
  phone test gave no finding.

## Next batch (implement-ready)
- Name: B3 - Roll, lists, tables and the standards (`plan.md`, "B3")
- Plan review: done, report `reviews/plan-B3.md` (fix-then-continue). Each finding is in `plan.md`, "Status".
  No second look.
- **Dispatch**: one implementer for each part, in this order: part a (steps 1-8), part b (9-13), part c with
  the end (14-23). Runs 1 and 2 leave their work uncommitted in this tree and write the partial progress
  line in "Notes". Run 3 runs the one set of gates and makes the one commit; then one review. What each run
  leaves: `plan.md`, "Dispatch order".
- Objective: one visible main action on each page; the fifth job «Хоумбрю» after sign-in; the owner's
  list and the long tables quick to read; the last usability checks.
- In scope: Q14-Q19, the fifth job and the source name «Без источника», B2-r3, B2-r4, B1-n6 and each item
  that B2 moved here. Out of scope: `plan.md`, "Out of scope".
- Steps: 23 in three parts and an end; each part ends with its focused checks only.
- Acceptance: 25 lines. Lines 2, 3 and 6 hold the five-job bar at 320 px, the 8 px gap and the dock in
  short windows.
- Settled in the refresh:
  - the default source has no stored name: the rename changes screen words, no file and no address;
  - the configured bundle ceiling rises from 370 to 390 kB in the batch, with a decision file;
  - the dock and the record sheet hold up to 760 px or at 480 px of height or less;
  - B3 stays one batch. The fallback cut takes steps 15 and 16 (the pane and the walk) with their tests,
    states, acceptance lines, decision and rule; steps 17-19 stay.
- Verification commands: `plan.md`, "Verification". CI writes the goldens.
- Then (owner, 2026-12-30): the B3 batch review, a green CI run and the B3 release; after it the second
  review with three agents (headless browsers, `plan.md` step 23; one flow starts at `/i/<id>` signed
  out); its fixes as a follow-up release; the closeout.
- Agent ages are unknown: each resume is a spawn.

## Blockers
- None.

## Deferred
- `plan.md`, "Items not planned": each dropped P3 item with its reason.

## Notes
- Mocks: `issues/ux-review/mocks/`, untracked. B3 reads `f14-*`, `f15-*`, `f20-*`, `f21-*`, `f22-*` and the
  first figure of `own-items-options.html`. Never `git add` the directory.
- `issues/homebrew-links/` is untracked and belongs to another task. Do not stage it.
- `plan.md` holds no full text of B1 and B2 any more: `git show 196a1eda:issues/ux-review/plan.md`.
- Release rule: each batch is one release: the review, a green CI run, then the squash.
- Session end partial progress (if any): none
- Closeout (after B3): move durable items, delete `issues/ux-review/`, delete the task branch, restore the
  sleep timer (`context.md`).
