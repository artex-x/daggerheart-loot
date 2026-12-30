# 2026-12-30 - A new question redraws a long table in steps too

- Task: `ux-review` (owner, 2026-12-24: approved as recommended).
- Context: a view switch, a filter or a query redrew every row in one task, 0.9 to 4.2 s on a slow
  phone in the lab.
- Decision: `DrawShare` takes `fresh`, the name of what the reader asked for: the table, the view, the
  filter and the query. A new value draws the first 60 rows and then 60 more per task. After it the
  page puts the rows' start under the header when the reader was past it.
- Rejected: a restart on each new array (an edited quantity and a live re-read make a new array too,
  and would take rows and the focus away); a virtual list (find in page, print and anchors need
  their own paths).
- Accepted trade-off: for about a second the browser's find in page misses the last rows.
- Amends "A long table draws its first 60 rows in the first task and the rest after it" (2026-11-04): a new question of the reader draws in steps again.
