# 2026-12-30 - From 1440 px a table shows the record in a pane beside its rows

- Task: `ux-review` (owner, 2026-12-24: approved as recommended).
- Context: to compare records a reader opened and closed a dialog for each row, and a wide row was
  half empty.
- Decision: from 1440 px, in a window over 480 px of height, `/tables/*` and `/search` draw the picked
  record in a 420 px pane (`RecordHost`, `RecordPane`). Below that the dialog stays. Both step to the
  previous and the next row. The stat columns of the equipment tables are gone: the narrower row keeps
  the stat sentence, and the pane shows the labeled pairs.
- Rejected: the open record in the address (a table's address is the table; the pane's link is one
  press away); a pane from 1000 px (the rows column would be under 330 px beside the filters); a
  record open on arrival (a large picture nobody asked for).
- Accepted trade-off: at 1440 px a long description is cut sooner in the row.
- Amends "A row's text takes its row's free width; rows stay one column" (2026-11-05): from 1440 px the pane stands beside that column.
