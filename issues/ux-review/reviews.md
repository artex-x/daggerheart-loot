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

B1: no second review look (one remediation cycle, orchestrator's default).
