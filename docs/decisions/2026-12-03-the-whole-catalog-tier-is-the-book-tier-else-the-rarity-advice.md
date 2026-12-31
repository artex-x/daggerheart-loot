# 2026-12-03 - The whole-catalog tier is the book tier, else the rarity advice

- Superseded in part by "Artifact and cursed are sections of Vault of Ages, not tiers" (2026-12-31): there is no artifact or cursed tier.
- Superseded in part by "A whole-catalog record with no tier fits every tier from 1 to 4" (2026-12-09): a record with neither fits every tier from 1 to 4.
- Task: `randomizer` (owner, 2026-12-03, decision 4).
- Decision: in «Вся база» a record's tier is its printed book tier (`eq.tier`, or `tier` in Vault of Ages, which also gives artifacts `A` and cursed objects `C`), else the alternate tables' advice for its rarity, `RARITY_TIERS` (common and uncommon 1-2, rare 2-3, very rare and legendary 3-4), now a filter there; a record with neither joins only «Все». An own item takes its author's tier. Equipment tier is never read from stats. `app/src/lib/catalogRoll.ts` `tierSet`.
- Rejected: tier for equipment only, items by rarity (two rows that mean different things; most items have no rarity either); a tier inferred from price or stats (a product law forbids it); a fixed tier per book (no source states one).
