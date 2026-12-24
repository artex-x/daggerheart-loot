# 2026-12-24 - ux-review lands on main in three releases

- Task: `ux-review` (owner, 2026-12-24, question Q20: approved).
- Decision: each of the three batches is one release: its review approves, CI is green, and the
  orchestrator squashes it onto `main`; `claude/ux-review` then merges `origin/main` and carries on.
- Rejected: one squash at closeout (the fixes wait weeks for the reader); eight batches (the fixed
  cost of a run, `.claude/README.md`, "Batch size and the fixed cost of a run").
- Relation: for ux-review, three squashes replace the one squash of the 2026-10-21 decision
  (`docs/decisions/2026-10-21-a-task-branch-pushes-every-batch-a-green-ci-run-gates-main.md`).
