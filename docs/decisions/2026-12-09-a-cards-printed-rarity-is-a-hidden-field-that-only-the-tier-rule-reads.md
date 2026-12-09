# 2026-12-09 - A card's printed rarity is a hidden field that only the tier rule reads

- Task: `randomizer` (planner's recommendation, owner AFK, 2026-12-09; the Fitzgibbon's values, owner, 2026-12-09).
- Decision: the Many Worlds Tavern and Fitzgibbon's loot records carry `print_rarity` in `data.js`, the rarity the book prints for the item (the A-Z list wins over the print card, as for the text, so fa8 Familiar's Collar is uncommon). Only the whole-catalog tier rule reads it (`catalogRoll.ts` `tierSet`, after the alternate tables' rarity), by the alternate tables' advice. No card, chip or filter shows it; the API record's `rarity`, the search facet, `catalog.csv` and the price guess stay the alternate tables' only.
- Rejected: a rarity label or chip on the card and the print card (a print redraw against the Figma nodes; the rarity covers about a fifth of the catalog); `rarity` everywhere (the values of documented API and CSV fields change); a code-side map (data in code; `data.js` is canonical); a new top-level key (it changes the `data.json` shape).
- Evidence: the card banner («Rare Loot») and the card line «Item - Rare», transcribed 2026-12-09.
- Supersedes in part "Many Worlds Tavern ships no rarity and no flavor text" (2026-10-18): the rarity ships as a hidden field.
- Supersedes in part "Fitzgibbon's Antiques & Oddities is source fa, one pool of 36" (2026-11-18): the rarity ships as a hidden field.
