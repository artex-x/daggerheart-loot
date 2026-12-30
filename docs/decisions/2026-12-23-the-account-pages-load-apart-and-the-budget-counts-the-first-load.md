# 2026-12-23 - The account pages load apart and the budget counts the first load

- Amended by "The configured bundle ceiling rises to 390 kB" (2026-12-30): the configured total's ceiling is 390 kB.
- Task: `global-review` (owner, 2026-12-16: split the signed-in pages after the stale-tab work, and the 350 kB ceiling accepted in advance).
- Context: a first visit loaded one script with the seven pages that only a signed-in reader uses, and the budget counted the sum of every chunk, so a split raised its number.
- Decision: `LazyPage` loads those pages on demand. The account, connect, homebrew, editor, list and lists pages are one chunk (`components/accountPages.ts`); the print page is another. Once a user is known the app loads both in the background, silently and without the stale count.
- Decision: `npm run budget` gates three gzip sizes: the first load (what `dist/index.html` names), the total without `data.js`, and `data.js`. Limits: 202, 305 and 300 kB unconfigured; 208, 367 and 300 kB configured. The standing rule raises one; ceilings: 250 first load, 350 and 370 total, 350 `data.js`.
- Measured 2026-12-23, first load and total: 277.6 and 296.4 to 201.0 and 304.6 kB unconfigured; 281.8 and 355.7 to 207.0 and 366.0 kB configured (placeholder values; one more kB in the limits for the real ones).
- Decision: `AppState.chunk` first loads again a stylesheet that failed (`PagePort.lostStyles`): Vite asks for a chunk's stylesheet once a page load, so a retry drew the page unstyled.
- Rejected: a raised ceiling alone (every visit pays for pages it cannot open); one chunk a page (the total grew by 23.7 kB of lost shared compression, over the planned 8 kB); no background load (a loading line on the first account page, and no page after the connection drops); a split of `data.js` by language (its own decision, not made).
- Amends "The unconfigured bundle ceiling rises to 300 kB" (2026-11-05): the total's ceiling is 350 kB, and the first load and `data.js` have limits.
- Amends "The configured bundle ceiling rises to 370 kB" (2026-12-09): the first load and `data.js` have limits beside the total's 370 kB.
