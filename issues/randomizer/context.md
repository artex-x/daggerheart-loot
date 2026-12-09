# Shared task context - TASK randomizer

## Goal
- Answer a consumer's request for a whole-database randomizer. Brainstorm options, design, and prepare mocks only. No production code, no spec edits beyond the planner's own task files.
- The owner has one idea already: a "Generate" (or similar) button inside lists.

## Consumer feedback (verbatim, RU, 2026-12-03)
"Already so much in the database. I think a full randomizer over the whole database would be useful.
1. Generate 1 random consumable, armor, primary or secondary weapon.
2. Generate 1 random item of tier I, II, III, IV or an artifact.
3. Generate a random set of items of a chosen tier: X primary weapons, X secondary weapons, X kinds of armor, X consumables.
Let the person choose the category, the tier and the number of items."

## Facts measured 2026-12-03 (orchestrator, `data.js` `window.LOOT`)
- `eq` (381 equipment records, `kind: 'equip'`) carry `eq.t` in {weapon, secondary, armor} and `eq.tier` in 1-4 (an artifact is `tier: 'A'`, FEATURES.md line 399-405 and 2758). Weapons by tier: T1 37, T2 67, T3 68, T4 67 (1h and 2h together). Secondary: T1 13, T2-T4 20 each. Armor: T1 8, T2 21, T3 20, T4 20.
- Plain items and consumables (`L.items.*`, 18 collections, ~1290 records) mostly have NO tier; 144 carry `tier`. Core rules give them rarity only (common..legendary, `L.alt`). So "item of tier I-IV" is not a field for most records. This is the main open design question.
- Consumables: `core_consumable` 120, `hnf_consumable` 120, plus supplements (wondrous 59, ff 42, ...). Kinds in the data: `item`, `consumable`, `equip`.
- 18 sources; the roll pages already cover 14 of them.

## Facts measured 2026-12-03 (planner, `mocks/build/pools.js`)
- The counts above are `L.eq` only. The whole catalog (`allEquip`: `L.eq` plus the supplements' records with `eq`), frames and starting excluded: primary weapons T1-T4 73/140/140/113 records (275 items at any tier, a line counted once), secondary 22/39/33/27, armor 12/32/29/29; tier `A` only `voa4_a3`.
- Plain items 550, consumables 307. A book tier on them exists only in Vault of Ages (1-4, `A` 9 records, `C` 5). Rarity exists only through `L.alt`: 240 Core and H&F records, 24 per kind per rarity.
- The only rarity-to-tier map in the repo is the alternate tables' advice, `RARITY_TIERS` in `app/src/lib/alt.ts` (shown as a caption, never a filter). The Core book links rarity to a place, not a tier.
- `/roll/vault_of_ages` sections are tiers 1-4, artifacts and cursed (`VOA_SECTIONS`): request 2 is covered for that one book.
- Lists need an account: signed out, `/lists` draws the sign-in plate only.
- `AddSheet.svelte` («Добавить в список», the share page's sheet) adds many records to a chosen or new list; a generator can reuse it.
- The Browser pane opens a mock as a `data:` URL with no network: pictures and links between pages do not load there.

## What the app already has (the planner must reuse, not duplicate)
- 14 roll pages at `/roll/*` (`RollPage`), spec `docs/specs/FEATURES.md` "Rolling" (lines 7-135). Core rules rolls dice; results are `RecordCard variant="face"`, with «В список» / «Поделиться» / «Ещё» under each result.
- "Roll on this list" («Бросить по списку»): a list of 2+ entries opens a roll panel at the top of the rows column and picks one entry (FEATURES.md lines 797-805). It is a roll over a list, not a generator into a list.
- Lists, selection mode, share, print (9 cards per A4), sign-in and `add_to_list` exist. A generator that writes into a list reuses the list store and the «В список» path.
- The MCP layer already exposes `list_rolls`, `roll`, `list_tables`, `get_table` (a reader's agent can roll). A generator touches the read API and `llms.txt` only if it adds a route.
- Product laws: never infer equipment tier from stats; use the source book data. Public contracts default to no change. Keep `noindex`. RU/EN parity. Mocks check 360x640 first (DESIGN.md line 609).

## Settled decisions
Owner answers, 2026-12-03, one by one. Each rule's home is `.claude/README.md`, "Owner insights", unless noted.
1. Surface: option B, a new roll mode. Option A, C and D are dropped.
2. Name «Вся база» / "Whole catalog", address `/roll/catalog` (`roll/all` is a legacy alias).
3. No list entry: never B2, no button in a list. The owner revised the earlier list idea.
4. Tier of a plain item or consumable: R1, the Vault of Ages tier plus the alternate tables' advice (`RARITY_TIERS`) as a filter.
5. «Любой ранг»: one entry per upgrade line, shown at a random tier.
6. REVISED 2026-12-03 (the first answer excluded frames; the owner then changed it): campaign-frame equipment joins the pool, each frame (setting) as its own entry in the books row, on by default, and a reader who does not want one deselects it. Starting equipment stays out unless the plan shows a use case for it (the owner named frames only). The planner must cost this: how many frame entries the books row holds and how it fits at 360 px (a group chip «Фреймы» that expands to each frame is an option to weigh against one chip per frame); the pool counts with and without frames; the R1 tier rule for frame items (they have no book tier); whether a frame item is equipment (`eq`) or a plain item, so the category counts hold; and the warning that a default-on frame item may not suit every table (a frame's gear belongs to one campaign setting and has no roll number today). Recommend default on or off by decision 12.
7. No help panel; the pool size under each type says what is rolled.
8. Card actions: «Перебросить», «В список», «Ещё»; «Поделиться» lives in «Ещё».
9. Main button verb «Бросить».
10. Scope is not the consumer's list (owner, 2026-12-03). The feedback is input, not a spec. The planner audits the form for missing capabilities: for example cursed items, which are their own tier in Vault of Ages and are missing from the mocks; other kinds, artifacts, source filters, two-handed or range filters, duplicates, a seed or a re-share of the same draw, a draw count cap. Each addition is argued from the data and the specs, costed in first-screen height, and marked "in B1", "later" or "rejected" with a reason. The owner decides what goes in.
11. Copy without a list (owner, 2026-12-03): the mocks lost a "copy all" action. A reader who does not want to add the set to a list first needs «Скопировать все» for the whole set, as text, next to «Все в список»; a per-card copy stays in «Ещё». The planner checks `docs/specs/FEATURES.md` for the existing copy formats (the roll pages' «Скопировать все варианты», the list's «Скопировать текст») and reuses them, and checks whether print or share of the unsaved set is worth the same treatment (audit, decision 10).
12. Design principle (owner, 2026-12-03): consistent with the other roll modes, clear for the real use cases, not over-complicated, yet flexible enough. Every control and every audit addition is judged on that trade-off. For each one the plan names: the roll-page pattern it reuses or departs from (and why), the use case it serves, what it costs in complexity (controls, first-screen height, state, contract), and the simpler default for a reader who touches nothing. Prefer a sensible default over a control; prefer one form over two modes; a departure from the roll pages needs a use case that the roll pages cannot serve. The plan carries a "Trade-off findings" section with the use cases first (GM prepping loot, a table-side single roll, a shop or reward set, a reroll of one card), then a table that maps each control to a use case and a verdict. Home for the rule once settled: `DESIGN.md`, "Do's and Don'ts".
13. Homebrew in the pool (owner, 2026-12-03, an open question, not a decision): should the reader's own homebrew items join the draw? The planner decides nothing alone; it lays out the options and recommends. Facts to start from: homebrew is per reader and needs sign-in (FEATURES.md and `STATE.md`, the homebrew group at `/tables/homebrew`); a reader who is not signed in has none, so the form must work with and without it; a homebrew item has no book tier, so the R1 tier rule (decision 4) needs a rule for it (own tier field, or "any tier only"); a result from homebrew must not leak into a shared or copied link for another reader. Options to weigh: no homebrew in B1; an opt-in chip «Моё» in the books row, shown only when the reader has homebrew; always on when signed in. Judge it by decision 12.
14. MCP support (owner, 2026-12-03, an open question): should a reader's agent reach the same draw through the MCP endpoint? Facts to start from: the Worker already answers the read API and MCP with `list_rolls`, `roll` (on a section) and `list_tables` / `get_table`; `create_list`, `add_to_list` and the other list tools need the reader's token; `llms.txt` and `CONTRACTS.md` freeze the public routes and tool shapes (`docs/specs/META.md` covers the backend). The planner reads those, and `api/` and the MCP tool definitions, to answer: does a new roll section `catalog` appear in `list_rolls` and work through `roll` with no change; or does a set draw (tier, a count per type, books, the decision-13 homebrew chip) need a new tool or new `roll` parameters; how a draw is made deterministic or random on the server (the Worker stores nothing); whether the agent can add the set to a list in one call; whether homebrew is reachable (the reader's own token only); the RU/EN names in the tool output; and the contract and test impact (`tests/contracts.js`, `docs/fixtures/`, `llms.txt`). Options to weigh: none in B1 (the web mode only, MCP later); `catalog` as a roll section with the existing tool; a new tool for sets. Judge it by decision 12: the same pool and tier rules as the web mode, with no second implementation.

Owner answers during planner pass 2 (2026-12-03, in chat):
15. The tier row and the books row follow the catalog's filter-row pattern: «Все» first as the default, picks gold, several allowed ("keep consistent with filter options").
16. Scope: include MCP and homebrew; reject everything else; defer nothing.
17. Counts: the happy path is "N random items"; a per-type breakdown is a separate mode for fine tuning («Любые» / «По типам»), not an additive form.
18. The first-screen counter shows a bare number, with no unit text («предметов», «по типам»), as the other roll pages' number fields.

Owner answers to the five open decisions of the plan review pass (2026-12-03, one by one in chat):
19. Frames: their own «Сеттинги» row in «Настроить», one chip per frame, all off, no «Все» (recommended option; decision 6's on-by-default is superseded).
20. Cursed items get their own tier chip «Проклятые предметы» in the «Ранг» row.
21. Own items over MCP: INCLUDED (the owner chose the non-recommended option). B2 adds an account operation and a `/mcp/me` tool that draws including the reader's own items. The planner must re-plan B2: the token path, RLS and the account relay, one shared `catalogRoll.ts`, the contract and test impact, and a plan review of its own.
22. «Бросить» sits beside the counter at 360 px (recommended; the first card stays at about 246 px).
23. A signed-out «Все в список» carries the drawn ids (1-50) through the sign-in return (`addDraw` in `dhloot.auth.return`) and reopens the add sheet.
24. MCP draw does not write: the tools draw only (`roll` section `catalog`, and `roll_with_my_items` on `/mcp/me`); an agent adds the set with the existing `add_to_list`. No `list_id` and no `draw_id` in B2 (owner, 2026-12-03, recommended option).

25. Release run, owner AFK (2026-12-09, in chat: "plan full release of this feature including b3 reviews squash cleanip"). The plan has no B3; the orchestrator reads "b3" as B2. Authorized without a further question: B2 after B1 is reviewed and green, both batch reviews, the closeout, the squash onto `main`, the push of `main` (it deploys), deletion of `claude/randomizer` after `main`'s run is green, and the removal of `issues/randomizer/`. This replaces the earlier "stop and ask before B2" and "closeout is mine". Take the recommended option at each choice and log it in chat. Stop only for: a security or data-loss risk, a destructive operation outside this list, a lost user-visible feature, a product law, a permission denial, a gate still red after the one remediation cycle, or a `replan` from a second look.

26. Split release (owner, 2026-12-09, chat "let's do it then"): B1 lands alone. After B1's review is approved and its CI is green: squash `claude/randomizer` onto `main` (keep `issues/randomizer/`), push, watch the deploy, delete the branch. B2 then runs on a new branch cut from `main`. The task closeout (directory removal, durable homes, DEBT) runs after B2. This supersedes the single squash of decision 25; the rest of decision 25 stands.

Rule homes and the batch that writes them: decision 12 -> DESIGN.md "Do's and Don'ts" (B1); decision 10 -> `plan.prompt.md` (the planner's pass owns the audit step; orchestrator agreed 2026-12-03, replacing the earlier `.claude/README.md` tag).

## Facts measured 2026-12-03 (planner pass 2, `mocks/build/audit.js`)
- Frame equipment carries a printed `eq.tier` (Beast Feast all tier 1; Colossus and Dark Heart 4-tier lines); only the two frame consumables have no tier. The app names frames «Сеттинги» / "Frames".
- Cursed: VoA `tier: 'C'`, 5 items. Artifacts: 8 plain VoA records and `voa4_a3`.
- With all frames on, tier 1 equipment is about one third frame gear (primary 31 of 104).
- `ROLL_SECTIONS` (`tools/api-data.mjs`) and `ROLL_SECTION_OF` (`preview/api/service.mjs`) derive from the app's `SECTIONS`: a new app roll section joins `list_rolls` by itself unless excluded.
- Live `/roll/dragons_vault` at 360x640: a 40 px control row, first card at 246 px.

## Facts measured 2026-12-03 (planner refresh for decisions 19-24, `mocks/build/apisize.js`)
- B2 draw projection: 1641 records in five per-type files `apidata/draw/<type>.json`, compact
  rows. Sizes 15 927 (weapon) / 4 810 (secondary) / 3 791 (armor) / 15 046 (item) / 8 149
  (consumable) B; the largest about 47 781 B at 3x, under `BUDGET.small` (65 536 B). One file of
  lean records would be 331 718 B; one file of compact rows about 143 KB at 3x, past
  `BUDGET.large`.
- The own-items reads need no database change: `GET /homebrew_items` and `POST
  /rpc/get_homebrew_items` are already in the guard's allow lists
  (`20261113120000_api_client_guard.sql`, the only migration that defines the guard), and RLS
  `homebrew_items_select` returns only the reader's rows. No migration, no RLS change, no new
  RPC; no file under `supabase/` or `tests/db/` changes, so `check:db` does not apply to B2.
- The own heads read is about 100 B per row: 100 items (the default limit) about 10 KB, 300
  (3x) about 30 KB, under `ME_READ_MAX` (65 536 B).
- Rebuilt mocks, URL-encoded: index 24 122, roll mode 70 130, edges 34 754, sheet 50 261,
  desktop 33 914. Browser pane at 360x640 and 1280x800: no console message, no sideways scroll
  on any page (inner scroll on purpose: the index's pool table, the desktop page's 1180 px
  frames).

## Open questions for the planner
- Where does the generator live: a list button, a new `/roll/*` mode, a search-page action, or more than one?
- What is a "tier" for a plain item or consumable, given that most have only rarity? Options to weigh: rarity-to-tier map (needs a source-book basis, not an inference), tier only for equipment, or a rarity picker for items.
- Is the result a reroll-in-place list, or a set written into a real list? Single draw vs set draw as two modes or one form?
- Source scope: Core only, or every source, or a source filter reusing the shared chips? Homebrew entries included?
- Weighted by record, or one-roll-row-per-item parity with the roll pages (`docs/decisions/2026-11-07-one-roll-row-per-item-an-upgrade-line-is-rolled-at-its-head.md`)? Upgrade lines and duplicates in a set.
- Reroll one card, lock a card, reroll all. Persistence of the last settings (memory only vs localStorage; see `STATE.md`).
- Four standing checks in the plan: scale, error scenarios (a pool smaller than X, empty pool), consistency, RU/EN parity.

## Key paths
- Specs: `docs/specs/FEATURES.md` (Rolling, lists), `STATE.md`, `ROUTES.md`, `CONTRACTS.md`, `COVERAGE.md`, `I18N.md`
- Design system: `DESIGN.md`, `app/src/styles/tokens.css`
- Code hot paths: `app/src/components/` (`RollPage`, `RecordCard`, list page and its roll panel), `app/src/lib/` (pure logic for a pool and a draw), `app/src/ports/`
- Mocks: `issues/randomizer/mocks/` (scratch; closeout deletes it). Browser pane opens a mock only from `mocks/index.html` or the single path `m23-editor-feedback.html` of that directory, copy under about 88 000 URL-encoded characters (`.claude/README.md` line 977). Each `navigate` to the copy opens a new pane tab: set the viewport on that tab.

## Command costs
Not applicable: this task writes no code. If a mock needs a visual check, use the Browser pane at 360x640 and 1280 px; no `npm run` gate runs for scratch under `issues/`.

## Which machine is authoritative
- This host (Windows 11). No recorded numbers needed.

## Reasons already disproved
- None.

## Constraints
- Contracts: a new route or a new roll mode touches `CONTRACTS.md`, `ROUTES.md`, `docs/fixtures/`, `tests/contracts.js`, `llms.txt` and triggers a plan review. A UI-only addition inside the list page does not. The planner declares this on the Status line.
- i18n: every string needs RU and EN. Product text RU.
- Task branch rule: a `claude/randomizer` branch is needed only if code lands; a mocks-and-design pass stays uncommitted scratch under `issues/randomizer/`.

## Do not re-fetch unless
- The human adds new feedback or a decision.
- context.md lacks a fact you need.
