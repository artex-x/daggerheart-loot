# 2026-12-23 - The price guess follows the SRD for equipment and community sheets for loot

- Task: `price-guidance` (owner, 2026-12-23).
- Context: the app said that the book has no prices. The SRD 2.0 has an Average Costs table (p. 91) with one range per tier for weapons and armor. It has no price for loot.
- Decision: equipment takes the Average Costs ranges, one per tier for weapons, secondaries and armor. The uncommon and legendary item bands now hold the prices of both community sheets; the other item bands and the consumable bands stay. `app/src/lib/money.ts` owns the numbers. `price_guess` values are data, not frozen. In the bag mode a range has one unit, written once: the largest unit that divides both ends, or the handful with rounding.
- Rejected: the cited sheet's min-max for equipment (an official range exists, and its middle is nearer to that sheet's own median); SRD ranges for consumables (a legendary one would cost 1500 with no source); a resale rate (none is official); a price per item name (a second data set to maintain); a higher band for named equipment (no data field marks an item as named, and the SRD gives one range per tier); a range with a unit on each end, such as "8 handfuls - 1 bag" (two units in one range are harder to compare; the owner chose one measure).
- Accepted trade-off: an artifact and a tier 4 weapon have the same guess.
