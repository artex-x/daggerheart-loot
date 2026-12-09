# 2026-12-03 - A whole-catalog upgrade line shows at a random picked tier

- Task: `randomizer` (owner, 2026-12-03, decision 5).
- Decision: in «Вся база» an upgrade line is one entry, as in every roll; at several picked tiers or «Все» it shows at a random tier among the picked tiers it has, and at one picked tier at that tier. A record on screen removes its whole line from a reroll. `app/src/lib/catalogRoll.ts`; `docs/specs/FEATURES.md`, "Rolling", "Whole catalog".
- Rejected: the line head only (a tier 3 pick would then never draw a line); each rung as its own entry (a line four times as likely, the defect the 2026-11-07 decision fixed).
- Amends "One roll row per item: an upgrade line is rolled at its head" (2026-11-07): a random tier on a roll holds for «Вся база» only.
