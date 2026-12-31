# vault-only-ranks

Owner request (2026-12-30, chat, during ux-review): artifact and cursed ranks belong to Vault of Ages
only. A homebrew item never holds them. B1 implemented on `claude/vault-only-ranks`, not pushed
(`handoff.md`).

## Queue
Owner, 2026-12-31: away (AFK); deliver this task after ux-review closes, then `issues/pick-controls/`.
Push, squash and release are approved after a review and a green CI run. Take the recommended option at
each choice and log it; stop only on a real blocker.

## Scope, replaced 2026-12-31 (wins over every older line below that disagrees)
Owner: "I want NOT TO HAVE Artifact or Cursed tiers at all. we should remove them and replace with some
different mechanism. so these items will become "No tier" (match Any tier) but also be marked as
cursed/artifacts in their sections".
- The tier values `A` and `C` go away everywhere: book records (9 artifacts, 5 cursed, one of them
  equipment, all Vault of Ages), homebrew, rank filters and rolls (catalog roll and tables), API, MCP,
  files.
- Such a record has no tier, so it fits every tier 1-4 (`docs/decisions/2026-12-09-...`).
- It keeps a mark "artifact" or "cursed item", carried by its section (as «Великородное» for community
  items). The planner settles the mechanism and what the card, table, print and search show.
- An artifact can then come up in a tier 1 roll. Accepted by the owner (2026-12-31): "it's OK if
  narrative allows to grant artifact that early, otherwise DM will reroll". No roll option to exclude
  them.
- Owner, 2026-12-31: the mechanism is specific to the source, not a common one; community items are
  the model ("I can roll highborne item if no one in my campaign is highborne, so what"). Plan artifact
  and cursed as sections of Vault of Ages that behave as a community does (its table sections, its own
  roll page pick, the path line, print), with no special case in common filters or rank code. So
  rolling only artifacts stays possible from the Vault of Ages roll page, if that page picks by
  section as the community page does (check).
- Public contracts change (`CONTRACTS.md`, fixtures, `llms.txt`, `data.js` and the generated files, old
  links with an `A` or `C` filter): plan review before the first batch. The dir name is older than
  the scope.

## Settled by the planner, 2026-12-31 (owner AFK, the recommended option taken; `plan.md` D1-D6)
- The mark is a record field `voa_section` (`artifact`, `cursed`) on the 14 Vault of Ages records.
- The Vault of Ages roll page and table keep their six sections, anchors `tA` and `tC`, the filter
  `f_tier-A` and the API part `A`: frozen words that name a section of the book. The table's row is now
  called «Раздел книги».
- `f_tier-A` on the weapon table opens the whole table; the API refuses `A` and `C` as a tier (400).
- Oath of Balance stands under a new section «Без ранга» of the weapon table.
- The tables' rank filter 1-4 does not show untiered records ("reads the book tier only", unchanged);
  only the «Вся база» roll matches them with every rank.
- Artifacts and cursed objects keep their legendary price guess and their print card.
- Homebrew equipment may have no rank, by an explicit «Без ранга» chip; without it a copy of Oath of
  Balance could not be stored. Copies carry no mark.
- The file schemas and the API v1 values narrow in place (recorded exceptions), one migration, one release.
- An old file with `A` or `C` stays refused, with no conversion (owner); the lists import now names the
  bad field and its path.

## Carried from ux-review (closed 2026-12-31)
- Restore the laptop power settings when the whole queue is done (not before), in PowerShell:
  `powercfg /change standby-timeout-ac 30` and `powercfg /change monitor-timeout-ac 10`. Carry this line
  into `issues/pick-controls/context.md` when this task closes.
- Owner reports of the reviews: `C:\Users\Ignat\.dhloot\notes\ux-review-2026-12\`.

## Settled
- "keep it simple": no new source, section or label, and no conversion code.
- `A` and `C` leave the allowed homebrew values. A file or an API call that brings one gets the existing
  invalid-value error. A new file format version is the planner's call (the orchestrator sees no need).
- The API change is part of the task (owner, 2026-12-31).
- A copy of a book artifact or cursed item: the copy has no rank. The planner settles how the copy path
  drops it, so that the copy does not fail with the error.
- Filters, rolls, search, print, lists and shared links keep working.

## Facts
- Production, 2026-12-30: 69 homebrew items, none with `A` or `C` (the owner's 2 items were set to no
  rank). Copies of items inside saved and shared lists were not counted.
- Homebrew database checks allow `"A"` and `"C"` (`supabase/migrations/*homebrew*.sql`).

## Surfaces to check
- Editor tier controls and `app/src/lib/homebrewForm.ts`.
- Copy of a book item (`save_item_copy`, the editor's copy).
- Homebrew file import and export, `docs/fixtures/homebrew-file/`.
- Read and write API, MCP tools, `openapi.json`, `llms.txt`, `docs/specs/CONTRACTS.md`.
- Database validation functions: a migration, so the plan is reviewed before the first batch.
