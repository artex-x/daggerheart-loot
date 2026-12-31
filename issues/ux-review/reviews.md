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
| B3-r3 pane's gold action under the fold at 1440x789 | risk | deferred-scope | fixed B5 (P4) |
| B3-r4 owner sees the player's offer for a moment | risk | deferred-scope | accepted B4 (`FEATURES.md`, shared page) |
| B3-n1..n6 local nits of the report | nit | local | fixed B3 |
| B3-n7 rows scroll skipped after a same-table row link | nit | deferred-scope | fixed B4 |
| S2-1 Back past the first 60 rows shows the wrong place | blocker | local | fixed B4 on tables and `/homebrew`, on the list pages by the B4+B5 remediation (a return with no left row: D167) |
| S2-2 Back to `/search` goes to the top and the search box | blocker | local | fixed B4 |
| S2-3 sticky search row cuts the count line | nit | local | fixed B4 |
| S2-4 short request shows the price of the asked count | risk | local | fixed B5 |
| S2-5 tier rung in the record dialog drops the focus | risk | local | fixed B4 |
| S2-6 add menu Cancel and Create drop the focus | risk | local | fixed B4 |
| S2-7, S2-8, S2-10 nits of `reviews/second-flows.md` | nit | local | fixed B4 |
| S2-9 the owner's bar with no tick | nit | local | fixed B5 |
| S1-1 filter sheet close returns the reader deep in the rows | risk | local | fixed B4 |
| S1-2 forced colors mark no current job in the phone bar | risk | local | fixed B4 |
| S1-3 150% text cuts the signed-out header on phones | risk | local | fixed B5 |
| S1-4..S1-9 nits of `reviews/second-sizes.md` | nit | local | fixed B5 |
| S4-1..S4-3 of `reviews/second-consistency.md` (O5, homebrew plate and search) | risk | local | fixed B4 |
| S4-4 «Удалить» for a removal with undo | risk | local | fixed B5 |
| S4-9..S4-11, S4-14, S4-15, S4-18 nits of the consistency report | nit | local | fixed B4 |
| S4-6, S4-12, S4-13 | nit | local | fixed B5 |
| S4-5, S4-7, S4-8, S4-16, S4-17 product choices for the owner | nit | local | fixed B5 |
| S3-1 Enter on Cancel in a name field does the action | blocker | local | fixed B4 |
| S3-2 save failure message out of the window | blocker | local | fixed B4 |
| S3-3, S3-4 of `reviews/second-states.md` | risk | local | fixed B4 |
| S3-7 a long word on a gold button | risk | local | scroll fixed B4, the button's text by the B4+B5 remediation |
| S3-5, S3-6 and the wrap table | risk | local | fixed B5 |
| S3-9..S3-11 nits of the states report | nit | local | fixed B4 |
| S3-8 three text links about 20 px high | nit | local | fixed B5 |

| O14..O18 empty plates, result cards, filter chips | risk | local | fixed B5 |
| B5-c131 case 131 expected the one-line lead on a phone | risk | local | fixed B5 (the case) |
| B5R-b1 the owner's list scrolls sideways at 320 px with a mouse | blocker | local | fixed remediation |
| B5R-b2 S2-1 not fixed on the owner's list | blocker | local | fixed remediation (case 126) |
| B5R-r1 the gold button's text leaves the button (S3-7) | risk | local | fixed remediation |
| B5R-r2 roll settings chips from 761 to 999 px | risk | local | fixed remediation (no stretch) |
| B5R-r3 one option alone from 800 to 841 px in the editor | risk | local | fixed remediation |
| B5R-r4 case 160 checks the wrong roll page | risk | local | fixed remediation |
| B5R-r5 «Ещё» alone on the author's own item from 1000 px | risk | deferred-scope | open: the owner's page of the third round |
| B5R-n1..n8 local nits of `reviews/B5.md` | nit | local | fixed remediation |
| T2-1 from 1440 px Back jumps to the pane's row, also off screen | risk | local | fixed B6 (case 126) |
| T2-2 Back takes back the reader's scroll | nit | local | fixed B6 (no new test) |
| T2-3 «Выйти» on `/account` drops the focus | nit | local | fixed B6 (no new test) |
| T1-1, T1-2, T1-4 sheet head, dice labels, list badge at 320 px | risk | local | fixed B6 (case 160) |
| T1-3 pressed option touches its pill | risk | local | fixed B6 (O32); at 320 px 2 px a side stay |
| T3-1..T3-4 labels, track ends, lone «Ещё», steppers | risk | local | fixed B6 (case 160) |
| T1-5 and B5R-r5 «Ещё» alone on the author's item | nit | local | fixed B6 (O22, C2) |
| T1-6, T1-7, T1-9..T1-11, T1-13, T1-14 of `reviews/third-sizes.md` | nit | local | fixed B6; T1-10 by the T3-2 fix |
| T1-12 gold frame around the page after Enter in a name field | nit | local | fixed B6 remediation: the two script moves to `#main` pass `focusVisible: false` (case 160); not tried in WebKit or Firefox |
| T1-8 cut placeholders at 320 px | nit | local | card picker fixed; table and list search accepted (the report's choice) |
| T1-15 small ones | nit | local | fixed B6, the grid section head in the remediation (case 160); «Просмотр» alone and the two-line supplement tag stay (no fix named) |
| T1-16, T1-17, T1-18, T3-10, T3-11 owner choices C1, C5, C3, C6, C4 | nit | local | fixed B6 (O22, O23, O25); C3 (T1-18) was recorded as done and built only in the remediation (case 160) |
| T1-19, T3-12 (C7, C8) | nit | local | kept by the owner (O22) |
| T3-5..T3-9 of `reviews/third-states.md` | nit | local | fixed B6; T3-5 only in the remediation (case 160) |
| C5-D open list row in two equal columns | risk | local | fixed B6 (O23) |
| Owner: «Нечего бросать» with every count at 0 blames the tier and source | nit | local | fixed B6 (`catalogPanel.test.ts`) |
| O28 «Бросок по списку» wastes space; O29 rule blocks wider than the text | risk | local | fixed B6, second commit (case 160) |
| O31 «Изменить, что бросить» does nothing visible on a desktop: now «Сбросить настройки» | nit | local | fixed B6 (`catalogPanel.test.ts`) |
| O32 one width rule for every segmented control; replaces the equal thirds of P9g and from 800 to 860 px, so T1-3 closes from 601 px (2 px a side stay at 320 px) | risk | local | fixed B6; the roll settings under 1000 px and «Хват» from 1000 px only in the remediation (case 160) |
| B6R-1..B6R-4 blockers of `reviews/B6.md`: «Сколько» short on a phone, «Хват» out of its track, C3 not built, case 98 | blocker | local | fixed remediation (cases 98 and 160) |
| B6R-r2, B6R-r3, B6R-r4 note switch height, «Ещё» of the RU pane, missing checks | risk | local | fixed remediation (case 160) |
| B6R-r1 the `audit` job: two high `ws` advisories; `minimatch` | risk | deferred-scope | fixed remediation: lockfile only, `ws` 8.23.4, `minimatch` 11.0.31 |
| B6R nits: stat pill cut on a phone row face, grid section head, budget numbers, COVERAGE, DESIGN blank line | nit | local | fixed remediation (no test for the stat pill) |
| B6R nit: a lone wide result loses its icons from 601 to 760 and from 1000 to 1120 px | nit | deferred-scope | left: `DESIGN.md` states the rule by the window |

B1: no second review look (one remediation cycle, orchestrator's default).
