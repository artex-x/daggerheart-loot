# Review - plan before B1 (randomizer)

Verdict: fix-then-continue
Reviewed: 0e37bb14acb27a9661f74646c7c06c9610c25527
Scope: plan before B1

<!-- The three lines above are read by .claude/hooks/agent-guard.mjs and
bash-guard.mjs rule 2r (lib.mjs, parseReviewHead): keep them first, one
value each, no markup. Then the sections of review.prompt.md, "Output
format". -->

Tree state read: `main` at `0e37bb14`, clean except the uncommitted scratch
`issues/randomizer/` (context.md, plan.md, handoff.md, mocks/ with build/). The plan,
handoff, the four mocks and the two measuring scripts were read as they stand there.

Data claims re-run: `node issues/randomizer/mocks/build/audit.js E:/dev/daggerheart-loot`,
`node .../pools.js`, and two `node -e` probes over `data.js` (frame counts per frame, record
shapes, the tiers 1+2 union). Every pool figure in plan.md 2.1 and 2.3 matches the data,
with one wrong frame count (N1).

## Blockers

1. **Own equipment joins the draw with «Свои предметы» off, and twice with it on.**
   Plan section 11, B1 "Files", says `catalogPools` "reads `index.allEquip`, `index.rows`
   (`homebrew` only when `own`)". Signed in, `withRecords` (`app/src/lib/homebrew.ts`)
   already appends every own equipment record to `index.allEquip`
   (`allEquip: [...base.allEquip, ...own.filter((it) => it.eq)]`). So with the switch off
   the own weapons and armor are in the pool, and with it on they come once from
   `allEquip` and once from `rows.get('homebrew')`.
   Change: in B1 "Files" and section 3.6, state that the equipment pool takes
   `index.allEquip` without `isHomebrewRecord` records, and that own records (equipment
   and plain) come only from `rows.get('homebrew')` while `own` is on. Add to B1 step 1
   and "Acceptance": a unit test over a signed-in index with an own weapon - switch off,
   the weapon is in no pool; switch on, it is in the primary pool exactly once.

2. **A signed-out «Все в список» loses the drawn set across the sign-in.** Plan 4 and B1
   "Acceptance" say "signed out it shows the sign-in prompt, as «В список» on a result does
   today". Today that works because the sign-in returns to the record's own page with the
   menu open (FEATURES.md, "Rolling": "A roll is page memory, so a sign-in from the row's
   «В список» returns to the record's own page"). A draw has no page, and section 3.8 makes
   the return a fresh visit («Любые · 1», one new result). The reader who asked to keep six
   records comes back to one different record. Plan 10.2 does not name this.
   Change (planner picks one, names it in 10.2 and in the owner questions):
   - Recommended: carry the drawn ids in the sign-in return's `action`
     (`dhloot.auth.return`, `app/src/lib/pending.ts` already carries the add-to-list rows,
     up to 180 ids). On return, `/roll/catalog` draws those records as the result and opens
     the add sheet. Cost: a `pending.ts` action kind or reuse, its validator test, the
     STATE.md paragraph on `dhloot.auth.return`, and a `tests/app/states.js` case.
   - Other: signed out, «Все в список» opens a prompt that says the draw is not kept and
     offers «Скопировать все» first; 10.2 names the loss.

## Risks

1. **The frames recommendation departs from the existing source row, and the default-path
   figure is missing.** The equipment tables and the share page put the frames into the
   same `src` row as the books (`EQ_SRC` and `LIST_SRC` in `app/src/lib/facets.ts`:
   `[...BOOK_SRC, 'community', ...FRAME_ORDER]`), where «Все» covers them. So the "Other"
   option (decision 6 as written) is the existing pattern, and the recommended separate row
   «Сеттинги» (no «Все», empty means none) is a departure. It also sits under «Книги», whose
   empty state means all: two rows of one fold with opposite empty states. Plan 9.2 cites
   "The equipment tables' frame chips" as the reused pattern, which is not accurate.
   The tier-1 evidence holds (verified: primary 31 of 104, secondary 12 of 34, armor 7 of
   19). At the zero-touch default («Любые», «Все») frames are 52 of 1326 entries (3.9%).
   Change: state both figures in 3.5 and in handoff Blocker 1; add a section 6 row for the
   separate frames row and its empty-means-none state; correct the 9.2 pattern cell. The
   recommendation itself can stand; the owner needs the consistency cost to decide.

2. **The add sheet cost is understated as "a source kind".** `AddSheet.svelte` is the share
   page's sheet: the lead `addSheetLeadSel` («Добавится выбранное: %s»), the «Что
   копировать» fold (price and player note, meaningless for a draw), `barButton()` as the
   focus target, the request sender's `afterAdd` for `sel`, and the gone-effect on
   `app.sel`. Change: B1 "Files" names a new `AddSheetSource` kind for drawn ids (each at
   quantity 1, no carry), the «Что копировать» fold hidden for it, its own lead string in
   RU and EN, the rule 20 focus target after an add or a close (the picker row's «Ещё» up
   to 760 px, the results line's «Все в список» from 761 px), and a component test with
   axe.

3. **A list at its entry limit.** Plan 5 ("Cap on counts") and 10.1 say «Все в список»
   "adds up to the free places". The store does not do that today: `cloudLists.add`
   (`app/src/state/cloudLists.svelte.ts`) writes every fresh id, and the database refuses
   the 101st entry with «Достигнут предел позиций в списке: 100. ...» (FEATURES.md,
   "Limits"). Change (recommended): keep the existing refusal, add "a list at its entry
   limit" to 10.2 with its screen and a test, and delete "adds up to the free places".
   Other: specify a partial add, its summary line in the sheet and its strings.

4. **The counter component and the keyboard.** B1 "Files" names `NumRow.svelte` or
   `PickQty.svelte`. `NumRow` is a layout wrapper and `PickQty` is the list take line; the
   existing «− N +» field of the roll pages is `NumberField.svelte` inside `NumRow`. It is
   a text input (`inputmode="numeric"`), so 10.1's "No text field: the counters open no
   keyboard" is false once it is reused. Change: name `NumberField.svelte`, delete the "no
   text field" line, and add to 10.1 the five «По типам» counters inside «Настроить» at
   360 px with the on-screen keyboard open (the focused field stays in view).

5. **A fourth pill changes the 14 existing roll pages, and the do-not says the opposite.**
   The new sheet row and pill re-draw every roll page head: 55 existing goldens draw the
   mode names (every `tests/app/snapshots/_roll_*.txt` and the `#/account` goldens with the
   start-section option), and README's `docs/img/screens/roll-en.webp` shows the head. From
   1000 to 1139 px the head row (the `h1`, four pills, the labeled pin and help) is not
   measured; the pills may wrap in Russian. B1 "Do-nots" says "no change to another roll
   mode". Change: B1 steps name the re-seed of the existing roll and account goldens and
   `npm run screens`; B1 "Acceptance" adds the sweep at 1050 px RU and the First-Screen
   check at 768x1024 and 900x720; the do-not reads "no change to another roll mode's
   controls or results"; section 11's gate cost adds the golden re-seed.

## Nits

1. `local` - Data: Colossus of the Drylands has 21 records (5 lines of 4 tiers, 20
   equipment records, and «Динамит»), not 25 (plan 2.2). The four frames sum to 94
   (36 + 21 + 36 + 1).
2. `local` - Section 6 misses five departures. Add a row for each, with its reason:
   (a) a line shown at a random picked tier: the decision
   `2026-11-07-one-roll-row-per-item-an-upgrade-line-is-rolled-at-its-head.md` lists "a
   random tier on a roll" as rejected; B1's decision records must amend it;
   (b) a counter on the first screen, where the other roll pages keep the manual entry in
   «Настроить» (FEATURES.md, "Rolling");
   (c) a random result on arrival, where "A mode starts at its first row on every visit";
   (d) «Свои предметы» off by default here, on by default on search and the equipment
   tables (STATE.md, `homebrewShown`);
   (e) filter-row chips («Все» first) in «Настроить», where the own modes' source and type
   chips toggle (all on drawn neutral, narrowed drawn gold).
3. `local` - Decision records: B1's list has no record for the surface (decision 1-3:
   option B; A, C, D and the list button rejected). Rejected alternatives need a home under
   `docs/decisions/` before closeout deletes the plan.
4. `local` - Word reuse: «Набор скопирован» and «Набор: %d позиций» use «Набор», the app's
   word for a print set («Набор не загрузился», `printSetGone`). Rule 4 and one word for
   one meaning. Use another noun or the bulk form of rule 5. Also `rollHead` is `'Бросок
   %s'` with no colon, while plan 3.4, 4 and the mocks write «Бросок: 6 предметов»; pick
   one, and name the count's plural key (`hbItemsN` is the existing «%n предмет|...»).
5. `local` - Plan 10.4 lacks strings the plan and mocks use: the results line at total 0
   (mock «Бросок: ничего»), the lit «Настроить» label for each narrowing (the «По типам»
   mode, tiers - mock «Ранги 1, 2», books - «Core, Hope & Fear», the cursed chip, own items
   on) and its count rule, the disabled «Перебросить» reason, the stepper names of the six
   counters, the add sheet's draw lead, and the own-items caption (mock «выключено · 12
   подходят»). Also say whether a «Книги» pick narrows the own items.
6. `local` - Own items while loading: 3.6 draws the switch "only while the account holds an
   item", section 7 draws it disabled with «Загружаем...» while the items load, when the
   holding is not yet known. Take the search page's rule (no switch until the read ends)
   or name the layout shift.
7. `local` - Rule 20 focus is not stated: after «Перебросить» the pressed card is replaced
   (recommended target: the new card's «Перебросить»); after «Бросить» to one result the
   «Ещё» set items leave.
8. `local` - B1 "Acceptance": add 1180x720 RU and EN at or under 288 px and a `FIRST_SCREEN`
   row `#/roll/catalog` in `tests/app/states.js`. "Pool captions equal 2.3 ... with each
   frame on" cannot be checked: 2.3 holds the all-off and all-on rows only, and its "All
   tiers" column leaves out the 14 artifact and cursed entries that the «Все» caption
   counts. Rephrase as a snapshot of the counts, checked against 2.3's two rows.
9. `local` - Mock drift: frame 5 says the by-type total runs "до 20", and `ctrl()` in
   `mocks/build/build.js` disables «+» at 20. The plan caps each counter at 10 («Любые»
   1-10, by type up to 50). Fix the annotation or note the drift in the handoff.
10. `local` - Owner-rule budgets: DESIGN.md "Do" holds 8 of its 8 rules; `.claude/README.md`
    is net zero; its "Owner insights" table sends a step of one role (decision 10, the
    planner's capability audit) to `plan.prompt.md`. B1 step 7 says "inside their budgets"
    without naming the rule it merges or replaces. Name it, or route decision 10 to
    `plan.prompt.md` with the orchestrator's agreement.
11. `local` - Contract and count surface, named per file: `docs/fixtures/urls/routes.json`;
    the "seventeen" / "fourteen" counts in CONTRACTS.md (the section names line), ROUTES.md
    (the `SECTIONS` paragraph, the header jobs paragraph), DESIGN.md (The Roll Page Rule,
    "Picker row"), FEATURES.md ("Rolling", "Chrome", rule 4), COVERAGE.md (the
    `modeRow.test.ts` row and a new ownership row for this mode), and the comments in
    `ModeRow.svelte`, `RollPage.svelte`, `nav.ts`, `dict.ts`, `types.ts`; STATE.md
    `dhloot.home.v1` gains a value; the `RARITY_TIERS` comment in `alt.ts` ("nothing filters
    on them") changes; `nav.test.ts` (`ROLL_OWN`) and `rollTables.test.ts` (14 sections)
    change. Link cards and a sitemap are not applicable: `tools/share-card.mjs` and
    `preview/worker.mjs` draw no roll card, and the repository has no sitemap. Say so in
    the plan.
12. `local` - The Status line names only B1's trigger. Add B2's (the MCP `roll` schema and
    `POST /api/v1/rolls/{section}` body), so the orchestrator cannot skip it.
13. `local` - Handoff against the template: Notes lacks "Screenshot findings" and "Session
    end partial progress"; "Out of scope" sits on the "In scope" line; the "Review" line
    does not use the template's form.
14. `local` - Plan 10.1, "3x": the scope draws two capped collections that the row omits -
    own items at three times the item limit (the switch caption and the pools), and the
    target list at its entry limit (Risk 3). Replace "not applicable".
15. `local` - The tables' frame filter row reads «Сеттинг» (`frameF`); the subchip reads
    «Сеттинги» (`subFrames`). Plan 2.2 cites both for the row label «Сеттинги». Pick one
    with its reason.
16. `local` - B1 verification: `check:fast` at 676-840 s passes the 600 s foreground cap;
    run it with `run_in_background` (`.claude/README.md`, "Batch size and the fixed cost of
    a run").
17. `local` - The capability table in section 5 omits «Сохранить себе», which the record
    «Ещё» holds (DESIGN.md, The Dossier Rule). Add it as kept.
18. `deferred-scope` - B2: give `exclude` a cap (the body limit is 4096 bytes); state that
    `tiers` on the catalog roll applies R1 while `search_catalog`'s `tier` facet does not
    (a Core item with only a rarity answers no tier in search); the mock's partial
    `counts` object against plan 8's five keys.

## Deviations

- Handoff: "the owner changed the form four times during the pass; the plan and mocks
  follow the last answer". Accepted: decisions 15-18 in context.md match plan 3.2-3.5.
- Handoff: open owner decisions with NEEDS_HUMAN_CONFIRMATION: yes. Accepted; each has a
  recommendation first.

On the four open decisions:
1. Frames off in their own row: the tier-1 evidence holds. The plan must add the
   consistency cost and the 3.9% default-path figure (Risk 1).
2. «Проклятые предметы» chip: holds. The data holds `tier: 'C'` on 5 VoA items
   (`voa2_c1`-`voa2_c5`), the VoA roll page rolls the section, and the word is `voaCursed`.
3. Own items over MCP rejected: holds. `roll` is the public tier and reads no token. The
   alternative adds an account operation and a `/mcp/me` tool; it reuses the module, so
   it is an owner trade-off, not a rule.
4. «Бросить» beside the counter: holds. 246 px plus a 40 px button and an 8 px gap is about
   294 px, past 256 px. For the «Любые» default the row works at 360 px: the counter takes
   about 124 px and the gold «Бросить» the rest of the 328 px line, both 40 px tall.

## Standing checks

1. Scale: checked - plan 10.1 against the draw caps (1-10, by type 0-10 each, 50), the
   pools of 2.3, the 50-card result, the open source fold (643 px at 360), the own items
   and the target list. Findings: the 3x row omits own items and the list limit (Nit 14);
   the list limit behavior is wrong (Risk 3); the counter opens a keyboard (Risk 4); the
   head at 1000-1139 px with four pills is unmeasured (Risk 5).
2. Error scenarios: checked - plan 10.2, section 7, the add sheet's write path
   (`AddSheet.svelte`, `cloudLists.add`), the sign-in return (STATE.md,
   `dhloot.auth.return`, `pending.ts`) and the pin's stale and revert cases. Findings: the
   signed-out round trip loses the draw (Blocker 2); the full list (Risk 3). No stored data
   is lost on any path; the pin value `#/roll/catalog` is safe in an older build.
3. Consistency: checked - FEATURES.md "Rolling", "Tables and search" (filter rows),
   "Consistency rules" 1-20, "Purchase requests: the add sheet", "Limits"; DESIGN.md The
   Clarity Rule, The Roll Page Rule, The Dossier Rule, The Head Order Rule, The
   First-Screen Rule; `facets.ts` source rows; `NumberField.svelte`; dict keys `voaCursed`,
   `ownSwitch`, `subFrames`, `frameF`, `rollHead`, `rollCopied`, `itemsN`. Findings: five
   unnamed departures (Nit 2), the frames row (Risk 1), «Набор» and the colon (Nit 4), the
   label «Сеттинги» (Nit 15). Mocks: the mock stylesheet's values equal `tokens.css`; the
   only values outside it are the annotation color `--ann` and the verdict badges, which
   are mock notation, not product.
4. RU/EN parity: checked - plan 10.4 against the strings in plan 3-7 and the mocks, and
   the existing keys it calls existing (all present in both languages in `dict.ts`).
   Findings: missing strings (Nit 5); the plural key for «6 предметов» is not named
   (Nit 4). ASCII punctuation holds in the new strings.

Owner rules: checked - context.md tags decision 12 for DESIGN.md "Do's and Don'ts" (B1)
and decision 10 for `.claude/README.md` "Owner insights" (B1); both are acceptance lines of
B1 and not yet written, as expected before B1. The "Do" list is at its budget of 8 and
`.claude/README.md` is net zero, and step 7 names no merge (Nit 10).

## Suggested next action

The planner applies Blockers 1-2, Risks 1-5 and the `local` nits in one remediation pass
(plan.md, handoff.md and the frame 5 annotation). The orchestrator then puts the four open
questions to the owner, with the Risk 1 figures and the Blocker 2 choice added. The
implementer starts B1 after the answers, with no second plan look. Nit 18 goes to B2's
expansion.

## Checks still needed

- The live 246 px first card on `/roll/dragons_vault` at 360x640: not reproduced. The
  reviewer's read-only probe stopped because `dist-test/` is stale ("run npm run build:test
  first"), and a build writes files. B1 measures it (B1 step 8).
- The roll head with four pills at 1000-1139 px in Russian, and at 768x1024 and 900x720:
  unmeasured (Risk 5).
- The mocks were not re-opened in the Browser pane; the handoff's 360 and 1280 measurements
  were taken as recorded.
