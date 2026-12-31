# 2026-12-31 - A long list select becomes a search panel; every select popup looks alike

- Task: `pick-controls` (owner, 2026-12-31: make the repeated "pick from a list" controls consistent; the defaults were taken while the owner was away).
- Decision: every select takes the customizable select where the engine has it; «Источник», «Раздел» and «Комплект» turn into the «В список» panel from 8 of the reader's entries (`docs/specs/FEATURES.md`, "Consistency rules", rule 21).
- Rejected: the styled popup only for a fine pointer (phones keep two looks); the panel at every length (a search box for three sources); no panel (20-30 rows with no search); a second row component for the panel (two copies of the rows and the search box).
- Evidence: `appearance: base-select` works in Chrome 156 and WebKit 27.2, not in Firefox 158 (measured 2026-12-31).
- Accepted trade-off: from 8 entries the phone's own picker is not used.
