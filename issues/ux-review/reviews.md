# Review register - ux-review

Reports: `reviews/<batch>.md`.

| Id | Severity | Scope | Status |
|---|---|---|---|
| B1-b1 source chip press empties the search box on `/tables/homebrew` | blocker | local | fixed B1 (c0a0a273) |
| B1-b2 specs keep old behavior and words (acceptance 20) | blocker | local | fixed B1 |
| B1-r1 two goldens capture the wrong page | risk | local | fixed B1 |
| B1-r2 Back to an anchored table drops typed text | risk | local | fixed B1 |
| B1-r3 `npm run screens` not run; README words are old | risk | local | fixed B1 |
| B1-r4 result count announced on arrival | risk | local | fixed B1 (late own items: spec says so) |
| B1-r5 closing a dialog restores the scroll of its open | risk | local | named (kept, in the Back decision) |
| B1-r6 weak or missing tests (acceptance 11, 19, case 149) | risk | local | fixed B1 |
| B1-r7 configured bundle total has 3.8 kB left for B2 and B3 | risk | deferred-scope | planned (B2 step 14) |
| B1-n1..n5 local nits of the report | nit | local | fixed B1 |
| B1-n6 "search everywhere" keeps the kind pick | nit | deferred-scope | placed (B3 part c) |
| B1-n7 lists index announces from a hidden box | nit | deferred-scope | closed (`ListFind` draws only with 8 lists or more) |

| B2-b1 keyboard focus under the dock in the record dialog | blocker | local | fixed B2 (1af668a9) |
| B2-r1 signed-out RU lead on `/lists` wraps; case 111 no longer sees it | risk | local | fixed B2 |
| B2-r2 two sign-in prompts open in one dock | risk | local | fixed B2 |
| B2-r3 configured budget has 1.9 kB left for B3 | risk | deferred-scope | placed (B3 step 4) |
| B2-r4 dock in short windows wider than 760 px | risk | deferred-scope | placed (B3 step 3) |
| B2-n1..n4 local nits of the report | nit | local | fixed B2 |
| plan-B3-b1 one-row selection bar passes 72 px at 320 px | blocker | local | fixed plan |
| plan-B3-b2 no check of the 8px Gap Rule on touch from 761 px | blocker | local | fixed plan |
| plan-B3-r1 reserved name «Без источника» changes the import | risk | local | fixed plan |
| plan-B3-r2 search for the old page name misses wrapped lines | risk | local | fixed plan |
| plan-B3-r3 Escape in the detail pane also clears ticks | risk | local | fixed plan |
| plan-B3-r4 80 px row picture: artwork tool, test and doc omitted | risk | local | fixed plan |
| plan-B3-r5 batch has no safe stop: one implementer per part | risk | local | fixed plan |
| plan-B3-n1..n7 local nits of the report | nit | local | fixed plan |
| B3-b1 detail pane action row draws as four lines | blocker | local | fixed B3 |
| B3-r1 dialog previous/next announce nothing | risk | local | fixed B3 |
| B3-r2 image review has no 80 px row (plan step 17) | risk | local | fixed B3 |
| B3-r3 pane's gold action under the fold at 1440x789 | risk | deferred-scope | open (second review) |
| B3-r4 owner sees the player's offer for a moment | risk | deferred-scope | open (second review) |
| B3-n1..n6 local nits of the report | nit | local | fixed B3 |
| B3-n7 rows scroll skipped after a same-table row link | nit | deferred-scope | open (second review) |

B1: no second review look (one remediation cycle, orchestrator's default).
