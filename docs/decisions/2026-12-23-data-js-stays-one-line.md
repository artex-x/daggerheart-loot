# 2026-12-23 - data.js stays one line

- Task: `global-review` (owner, 2026-12-16).
- Decision: `data.js` stays one line of JSON after `window.LOOT=`.
- Rejected: one record per line (more bytes to every reader; `catalog.csv` gives a line per record for review).
