# 2026-12-09 - Mighty Treasures is source mt, one pool of 28 by volume

- Superseded in part by "Mighty Treasures is one flat list with no volume sections" (2026-12-10): the table is one flat list; `names.json` has no `mtVolumes`; the records carry no `vol`, so the `volume` column serves `ph` only.
- Superseded in part by "Mighty Treasures loot carries the tier its book prints" (2026-12-23): the 13 items carry their printed tier.
- Task: `mighty-treasures` (owner, 2026-12-04 and 2026-12-09; defaults while the owner was away, 2026-12-09).
- Decision: one source `mt`, ids mt1-mt28 in book order (mt1-mt15 Volume 1, mt16-mt28 Volume 2), roll = id number, one random pool. The table is sectioned by the record field `vol`, as Pistolheart (`SECTION_PROP.mt`), by the owner's choice. The 15 weapons and armor are single records with their printed tier and stats, also in the equipment tables; mt20's Versatile stats are `eq.alt`.
- Decision: no rarity, no item tier, no flavor text, no rule cards (the conditions are defined in the item text); names drop "The"; mt28 keeps "Traveler's Flask" and its picture is matched by id.
- Decision: each volume links to its product page in the help box, both READMEs and `llms.txt`; the source label stays plain text, as for every source (owner, 2026-12-09).
- Decision (defaults): `names.json` gains the key `mtVolumes` for the volume counts; the `volume` column of `catalog.csv` serves both books.
- Rejected: two sources, one per volume (one author, one product line); one pool per volume (breaks the single random pool); a flat table as Fitzgibbon's (owner: volume sections); a printed item tier chip, a rarity chip or a hidden `print_rarity` on the 13 items (the owner ships no rarity, and the books print a tier, not a rarity); a volume link on the record page (new UI on one source); one `volumes` map keyed by table (a version 2 change of `names.json`); an `mt_volume` column (two columns for one concept).
- Consequence: the 13 items have no tier, so the whole-catalog draw fits them to every tier from 1 to 4 ("A whole-catalog record with no tier fits every tier from 1 to 4").
