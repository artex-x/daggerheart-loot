# 2026-12-30 - A signed-out reader sees the Homebrew group, and no control announces a sign-in

- Supersedes in part "Homebrew is first-class in the catalog pages; the roll pages are excluded" (2026-09-30): the group chip of `#/tables/homebrew` drawn only signed in.
- Task: `ux-review` (owner, 2026-12-30).
- Decision: the group «Хоумбрю» is in the tables' row and picker sheet wherever sign-in is configured, signed out too. A control draws no note that it needs a sign-in; the press opens the
  sign-in prompt. A reader known to be signed out gets no start-page pin on `#/lists` and `#/tables/homebrew`; a session not yet read still offers it.
- Rejected: the group hidden signed out; one note text on each control; a pin that opens a sign-in at each launch.
