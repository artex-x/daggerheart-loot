# 2026-12-25 - The touch size follows the input, and text is 13 px or more, in rem

- Task: `ux-review` (owner, 2026-12-24: approved as recommended).
- Context: a control was 40 px up to 600 px and 24-32 px above it, so a tablet had a mouse layout.
  Captions were 11.5 and 12 px, and px sizes ignored the browser's text size.
- Decision: `--thumb` is 44 px up to 600 px and on each device whose main input is touch
  (`pointer: coarse`) at any width, else 0. A mouse keeps the dense layout.
- Decision: the type steps are in `rem`, and no text of the app is under 13 px. Secondary text is
  7:1 or more and captions 5:1 or more on every panel (`DESIGN.md`, "The Type Steps Rule").
- Rejected: `any-pointer: coarse` (a laptop with a touch screen loses the dense layout, and its main
  input is a mouse); a wider width breakpoint (a small desktop window would get the touch layout).
- Accepted trade-off: Android can report a coarse pointer with a mouse attached; that device keeps
  the large controls. The print card keeps its own sizes in pt and px.
