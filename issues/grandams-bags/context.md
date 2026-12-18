# Shared task context - TASK grandams-bags

## Goal
- Add "Grandam's Bags of Magic, Mischief and Merriment" (Faidwen Homebrewery) as source `gb`: 24 entries (18 items, 4 consumables, 2 primary weapons with `eq` blocks), 24 generated pictures, Russian text.
- Product page (owner): https://heartofdaggers.com/products/grandams-bags-of-magic-mischief-and-merriment/ - in the help box, both READMEs, `llms.txt` and the source label.

## Inputs
- Folder outside the repository: `C:\Users\Ignat\Downloads\Grandam's Bags\`
  - `records-draft.json` (copied to `gb-draft.json`), `card-text-audit.md` (copied to `gb-audit.md`)
  - `FINAL-ART.md`, `final-art-registry.json`
  - `images\` - 24 PNGs `<English name> v1.png`, 1254x1254 (counted 2026-12-17: all 24 present)
  - the book PDF, `image-context\` (prompts, item files, the book's art crops)

## Book revision (2026-12-18)
- The publisher issued a revised PDF: `C:\Users\Ignat\Downloads\Grandams-Bags-of-Magic-Mischief-and-Merriment-1.pdf` (same 16 pages, same size). Compared with the first PDF by text extraction and by page render: only page 13 differs, in one two-line box.
- The change: the Black Hole Pudding description was a copy of the Tannenweb Staff description (the layout error in `gb-audit.md`); it now reads a flavor line about Grandam baking tiny hungry stars into the pudding. It is flavor and is not shipped, so no record, translation or picture changes.
- Use the `-1` PDF as the book reference for B1 page checks.

## Decisions already settled
Owner's recommended options; B1 writes them to a decision file under `docs/decisions/`.
- One source `gb`, name "Grandam's Bags of Magic, Mischief and Merriment", short label "Grandam's Bags". Ids gb1-gb24, roll = the printed d24 number, one flat list of 24, no sections.
- Card text = the item card's feature (the fuller of the two prints) plus the description sentences that state a rule (Snow Bag, Silver Bells). No poem, no flavor (`docs/decisions/2026-10-18-many-worlds-tavern-ships-no-rarity-and-no-flavor-text.md`). Plain text only; `node tools/desc-style.mjs --write` adds bold costs and italic conditions.
- The 2 weapons (gb1 Mistletoe tier 1, gb21 Tannenweb Staff tier 2) are also in the equipment tables with printed stats. The printed tier of the other 22 is not shipped (`tier_printed` is a working field).
- "Mistletoe" for the printed "Missletoe"; "Toy Soldier" (card title: "Tin Soldier"); "Flask of Comfort" (card title: "Comort").
- Tannenweb Staff: physical d6+3, as its card says.
- Party Cracker keeps the six results as a list; its "Comforting" label is dropped; "PC's" is "PCs".
- No rules cards: Frostbitten is defined in the feature.

## Key paths
- Prompts: `.claude/prompts/add-source.prompt.md`, `orchestrate.prompt.md`
- Pattern source (flat list): Fitzgibbon's `fa`, commit 81fc808f (file list: `git show --stat 81fc808f`). Also `mt` (48b2adad, 36a0d933).
- Earlier translation notes and B0 verdict: `git show 5516bc1e:issues/mighty-treasures/mt-translation-notes.md`, `git show 5516bc1e:issues/mighty-treasures/reviews/B0.md`
- Corpus: `data.js` (`window.LOOT`, one line)

## Command costs
| Command | Wall clock | Fits one call? |
|---|---|---|
| `npm run check:fast` | 215-310 s (up to 900 s under load) | yes (timeout 600000) |
| `npm run check:built` | a few minutes | yes |
| `npm run check` | 10-18 min cold | no |

## Constraints
- RU: skill `daggerheart-ru-terms`, ru.daggerheart.su, the shipped corpus. Weapon features read `***Имя:*** ...`. The product name stays in Latin.
- Start gate (2026-12-17): `issues/global-review/` is open but parked (weekly limit; B5 not started). The owner chose to run this task anyway. Its B6 (llms.txt, READMEs, contracts) and B12 (`data.js`, Mighty Treasures tiers) overlap B1: whichever lands second merges `main` and re-reads these files.
- Usage: weekly (all models) 87 % at start, reset 2026-12-22 21:00 UTC.

## Do not re-fetch unless
- Human provides new info
- context.md is missing a fact you need
