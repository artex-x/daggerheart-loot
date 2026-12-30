# 2026-12-30 - A die is a visible action, and a row shown on arrival is not a roll

- Task: `ux-review` (owner, 2026-12-24: approved as recommended).
- Context: five plain rows of text were the main action of `/roll/std`, and the page opened with
  «Бросок 1», which reads as a real roll.
- Decision: a die has a gold border and glyph, a large count and the caption «Бросить», and no fill.
  Until a roll or a typed number the results line reads «Строка N» (`AppState.rolls.done`, tab memory).
  From 761 to 999 px the page is one column. A lone result is the row face with a 300 px picture. The
  pin is an item of «Ещё» at every width.
- Rejected: an empty start (the shown cards say at once what the page gives); a gold fill on five
  dice (five equal primaries); the pin in the head (a control that is set once took the first row).
- Accepted trade-off: the caption takes 20 px, so the first result of `/roll/std` starts lower at 360x640.
- Amends "The roll pages share one layout, and a result is a card face with its own row" (2026-11-04): the dice, the results line, the pin, and the actions inside the plate.
- Amends "A roll result is the tall face only when the roll fits one line" (2026-11-04): the tall face is for two results; a lone one is a wide row face.
