# Plan - TASK grandams-bags

## Status
- B0 done (review fix-then-continue, `reviews/B0.md`; findings in `reviews.md`). B1, R1, closeout: not started.
- Plan review: required before B1 (trigger: public contract - new ids, route and source in `CONTRACTS.md`, `docs/fixtures/`, `llms.txt`).

## Batches
| Batch | Content | Writer | Review | Split criterion |
|---|---|---|---|---|
| B0 | `ru` and `rud` of the 24 records in `gb-draft.json`; `gb-translation-notes.md` | implementer, sonnet | opus, `reviews/B0.md`, one fix pass | writes only under `issues/`, no product gate |
| B1 | The source end to end (add-source) | add-source | R1 | public contract, new route and filter value |
| R1 | Review of B1, one remediation commit, green CI | reviewer, opus | - | - |
| closeout | `/handoff`, squash onto `main` | orchestrator | - | - |

## B1 outline
1. Count `images\`: 24 required.
2. Merge the 24 records from `gb-draft.json` into `data.js` (drop `tier_printed`; `eq` blocks only on gb1, gb21); `node tools/desc-style.mjs --write` (`gb` joins `isLabelled`); `node tools/build.js`.
3. `node tools/artwork/run.mjs ingest` (`docs/artwork.md`).
4. Wire source `gb` by the Fitzgibbon's pattern: the checklist in `add-source.prompt.md`, Phase 2 step 7, and the file list of 81fc808f (no rules cards, no sections).
5. Specs, fixtures, `llms.txt`, READMEs, counts (`tests/derived.js` `COUNT_BEARING_FILES`), goldens, `tests/app/inventory.js`, bundle ceiling if needed, the kit row in `.claude/README.md`, the decision file, and the `docs/specs/I18N.md` bullet (B0-N4: Latin product name; Frostbitten «Обморожен» with the label shared with dve11 kept; «Бросок Судьбы с Костью Надежды»; Gum «Гам»; litres; one rendering per holiday name). `desc-style.mjs` also needs «Обмороженной», «Обморожена» and "Frostbitten" (B0-N5).
6. Settle and verify:
   - lists in Flask of Comfort and Party Cracker: the draft's "- " lines match 24 shipped records (w6 has a d6 list; measured 2026-12-18); confirm screen, copy and print;
   - Party Cracker (679 characters EN, 802 RU; shipped maximum 874 EN, 847 RU) fits the print card, both layouts, both sheets;
   - the print strip of gb1 and gb21.
7. UI pass at 360-1440 px, RU and EN: tables, roll, supplements menu and chip panel, search, record, list, print; First-Screen Rule; rule 16 at 360; no third breakpoint. Fix local findings.
8. `rtk npm run check:fast`, commit, push.

Verification: `node tests/run-all.js dataint`, `node tests/derived.js`, the `test:preview` command of `tools/check/lib.mjs`, `npm run check:built`, `rtk npm run check:fast`, then CI.

## Standing checks
- Scale: +24 records, +48 images and 24 `og/` files; the bundle budget and the data size are measured in B1.
- Error scenarios: a missing picture fails `dataint`; an image count below 24 stops B1 with the names.
- Consistency: flat source, same wiring as `fa`; ids gb1-gb24 are frozen after release; `gb` is free of the `hb` homebrew prefix.
- RU/EN parity: every record has `ru` and `rud`; numbers and conditions match (B0 review); UI strings added in both languages.
