# 2026-12-25 - The page is darker, and headings and record names draw in Source Serif 4

- Task: `ux-review` (owner, 2026-12-24: direction A, "Vault Index, lit").
- Decision: the page ground is `#0b0a10` with lighter plates and a lighter art well. The page and
  section headings and the names of record cards draw in Source Serif 4 at weight 600, with a new
  28 px step for a record from 761 px. A full card draws equipment stats as labeled pairs.
- Decision: the face is the static package `@fontsource/source-serif-4`, `600.css` alone: its six
  subsets carry a `unicode-range`. A Russian page fetches 36.3 kB (latin 21.5, cyrillic 14.8), an
  English page 21.5 kB. The build holds 12 more files, 167.3 kB in total, and a page fetches only
  the woff2 files it needs.
- Rejected: a light theme (direction B: it needs a second dark one and doubles the visual checks);
  the variable package (one weight is used, and its file is larger); the per-subset style sheets
  (they have no `unicode-range`, so one heading can fetch all of them); new share cards (`og/`,
  `i/*.html` and the icons keep `#0e0c15`; each messenger already holds the old pictures).
- Accepted trade-off: a second face to load. Georgia draws the names until it arrives. Names in
  table rows, list rows and tiles keep the UI face until the rows are redrawn.
- Amends "The UI font is Source Sans 3, self-hosted from the build's own origin" (2026-10-29).
