# 2026-12-24 - Dependencies move in a monthly batch, at least 7 days old

- Task: `global-review` (owner, 2026-12-16: Dependabot alerts on, the shipped packages updated, a monthly rule; the age and the order, planner, 2026-12-24).
- Decision: one batch a month updates the packages, with `npm outdated` and the Dependabot page as its input and only versions at least 7 days old (`--before`). A high or critical alert does not wait. A major gets its own line and its own gate (`.claude/README.md`, "Dependencies").
- Rejected: automatic pull requests (each one costs a CI run, and nothing groups them by gate); an update when an alert asks for it only (the shipped packages were three minors behind); the newest version on the day of its release (a bad release is most often withdrawn in its first days).
- Accepted trade-off: a fix with no high alert can wait about five weeks.
