# 2026-12-25 - One rule serves a window of 480 px of height or less

- Task: `ux-review` (owner, 2026-12-24: approved as recommended).
- Context: a phone on its side showed the header and a part of the picture, and each component had
  its own height rule.
- Decision: `(max-height: 480px)` (`ViewportPort.short`) is the one height step. There the header and
  the job bar leave on a scroll down at each width, the header is out of view while a text field has
  the focus, and the editor's bar is in the flow. From 560 px of width the record picture stands
  beside the name. The record's dock is one row and sticks at every height.
- Rejected: a breakpoint for landscape orientation (a desktop window is landscape too); a dock in the
  card's scroll (the actions are then under the first screen).
- Accepted trade-off: a short desktop window gets the same behavior.
