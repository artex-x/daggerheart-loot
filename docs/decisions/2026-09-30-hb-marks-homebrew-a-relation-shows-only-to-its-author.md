# 2026-09-30 - (HB) marks homebrew, and a homebrew relation shows only to its author

- Superseded in part by "Relations and the Core tag draw on the full record card only" (2026-11-04): a row draws no relation line.
- Amended by "The default source is named No source" (2026-12-30): the default source is «Без источника» where sources are listed; the mark stays.
- Task: `persist-7-homebrew` (owner's items 3-6, answer to Q5 and the marker answer, 2026-09-30; planner, passes 2-4).
- Decision: one marker everywhere, the Latin text HB in both languages. A named source's tag reads
  «<source> (HB)» as plain text and the default source's «Хоумбрю»; a homebrew name inside a
  relation line (upgrades, made from, set members) reads «<name> (HB)»; a homebrew rung on an
  upgrade ladder draws an «HB» label beside its tier, titled «<name> (HB)». From R7c the merged
  index derives upgrades, made-from, set members and ladders over the catalog plus the signed-in
  account's own records, so a catalog card shows a homebrew relation to its author alone; a frozen
  copy in a list joins `byId` only and adds nothing to a catalog card. A relation line and a ladder
  draw every catalog record, the record and three homebrew ones, then «и ещё N» (a button with
  `aria-expanded`); a row draws its catalog names, one homebrew name and the count.
- Rejected: a dashed source badge (the owner chose the text, Q5); a dashed ladder rung (a second marker; the owner chose one, 2026-09-30); «ХБ» in Russian (it reads as х/б); a second relation line per origin (two labels for one arrow); drawing a viewer's frozen copies on catalog cards (the owner's item 6).
- Later: the card's relation lines draw the badge «Хоумбрю»: `docs/decisions/2026-11-04-the-record-page-is-a-dossier-with-one-more-menu.md`.
