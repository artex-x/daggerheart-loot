# 2026-12-30 - The configured bundle ceiling rises to 390 kB

- Task: `ux-review` (the recommended default for the absent owner, 2026-12-30).
- Context: the configured total was 368.5 kB under its ceiling of 370 kB, measured before the change.
- Decision: the configured total's ceiling in `tools/bundle-budget.mjs` is 390 kB. The other ceilings
  stay: 250 kB first load, 350 kB unconfigured total, 350 kB `data.js`. The standing rule still raises
  a limit to the measured size and stops at a ceiling.
- Reason: 20 kB is the smallest earlier step, and the first load, which a visit waits for, keeps its
  ceiling; the total holds chunks that load behind the page.
- Rejected: a cut of the serif names or of the detail pane (approved changes); a lazy chunk for the
  pane (the total counts it, and the first press would wait).
- Amends "The account pages load apart and the budget counts the first load" (2026-12-23): the configured total's ceiling is 390 kB.
- Amends "The configured bundle ceiling rises to 370 kB" (2026-12-09): the ceiling is 390 kB.
