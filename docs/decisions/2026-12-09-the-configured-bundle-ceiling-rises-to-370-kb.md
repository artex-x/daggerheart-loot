# 2026-12-09 - The configured bundle ceiling rises to 370 kB

- Amended by "The account pages load apart and the budget counts the first load" (2026-12-23): the first load and `data.js` have limits beside the total's 370 kB.
- Task: `mighty-treasures` (the owner, 2026-12-09: raise the ceiling by a decision file).
- Decision: the configured ceiling of `tools/bundle-budget.mjs` is 370 kB and the configured
  budget is 351. The owner confirmed the 370 kB step on 2026-12-10: it is the smallest earlier
  step (250 to 270, 20 kB); the measured need is 351 kB. The unconfigured ceiling stays 300 kB
  (292.0 of 292 measured). The standing rule holds: a passed budget rises to the measured total
  rounded up, in the same commit; past a ceiling the batch stops and asks the owner.
- Rejected: cutting bytes from `help.ts` or `dict.ts` (a shorter help box than the sibling books, or a refactor outside the task, for 0.1 kB);
  the budget set at the ceiling at once (it hides a growth of 19 kB); a raise past 370 (no measured need).
- Context: the source `mt` (its help box, names and descriptor) took the configured build
  to 350.1 kB, measured 2026-12-09 with the test project's real values, over the 350 kB
  ceiling of "The configured bundle ceiling rises to 350 kB"; each new source adds help text
  and dictionary strings, so the ceiling binds every later source.
- Consequence: the account client chunk may grow by about 19 kB more before the owner is asked again.
- Amends "The configured bundle ceiling rises to 350 kB" (2026-10-14): the configured ceiling is 370 kB.
