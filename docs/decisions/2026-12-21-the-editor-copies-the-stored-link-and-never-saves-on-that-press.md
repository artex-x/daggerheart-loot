# 2026-12-21 - The editor copies the stored item's link and never saves on that press

- Task: `homebrew-links` (owner accepted the design, 2026-12-21).
- Decision: the editor's copy and share take the stored item, a line says when the link
  does not show the unsaved edits (FEATURES.md, "The editor").
- Rejected: a "save and copy" button (a clipboard call after an await loses the user
  gesture on Safari, and a press that writes would change what players see).
