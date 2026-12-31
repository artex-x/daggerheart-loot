# 2026-12-09 - A whole-catalog record with no tier fits every tier from 1 to 4

- Superseded in part by "Artifact and cursed are sections of Vault of Ages, not tiers" (2026-12-31): 1-4 is every tier.
- Task: `randomizer` (owner, 2026-12-09, decision 27).
- Decision: in «Вся база», `roll` on the section `catalog` and `roll_with_my_items`, a record with no book tier and no rarity joins each pick of «1»-«4» and «Все», never «Артефакты» or «Проклятые предметы»; an own item with no tier follows the same rule. The card still shows no tier. One rule for every caller: `app/src/lib/catalogRoll.ts`, the pool filter. Accepted trade-off: in a tier-pick draw of «Любые», about half the entries are loot with no tier.
- Rejected: joins only «Все» (a tier pick dropped the plain loot of nine supplements); an "only tiered" switch (a control for a rare need; the «Книги» row narrows the sources); environment and room tiers (a place's tier, not the item's; the shipped Wondrous equipment takes its location's tier because equipment needs a tier for its stats, and the book says its loot is "listed alphabetically, not by power level", so the same read is not extended to loot); the community items' order as a rarity (an inference with no printed boundary).
- Supersedes in part "The whole-catalog tier is the book tier, else the rarity advice" (2026-12-03): a record with neither joins only «Все».
