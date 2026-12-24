# 2026-12-24 - A search and a roll stay in tab memory until a reload

- Supersedes "A roll mode starts at its first row on each visit; no number crosses tabs" (2026-09-29).
- Task: `ux-review` (owner, 2026-12-24, question Q1: approved as recommended).
- Decision: each search box and each roll mode keeps its own value in tab memory (`AppState.asked`,
  `AppState.rolls`); a reload clears all; nothing is stored, and no number goes from one mode to
  another. A session end or another user drops the owner's own texts and items.
- Rejected: a number that moves between modes (the defect the 2026-09-29 decision fixed);
  `localStorage` (what was asked stays out of storage, `STATE.md`, "The rule").
- Accepted trade-off: an old query can meet the reader; one press clears it.
