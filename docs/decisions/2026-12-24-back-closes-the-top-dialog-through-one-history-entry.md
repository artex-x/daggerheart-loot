# 2026-12-24 - Back closes the top dialog through one history entry

- Task: `ux-review` (owner, 2026-12-24, item 2 of the review).
- Decision: an open dialog or sheet registers with the router (`RouterPort.layer`). The router
  holds one history entry for all open layers; Back closes the top one through the dialog's own
  close, and no address changes.
- Rejected: the open record in the address (a change of a public contract); one history entry per
  layer (a close would need a counted traversal); menus and popovers as layers (Escape closes them,
  Back does not).
- Accepted trade-off: after a reload with a dialog open, one Back press does nothing. A closed
  dialog leaves one dead Forward entry, and one dead Back after that Forward. An open dialog drops
  the forward history. A page that the reader scrolls under an open dialog returns to the offset
  of the open, because the browser restores it on the router's `back()`.
- Rejected for the offset: `history.scrollRestoration` `manual` around the entry. The mode stays on
  two entries, and a navigation from a dialog leaves the entry under it with no restore on a later
  Back.
