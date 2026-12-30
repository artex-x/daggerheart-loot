# 2026-12-30 - The default source is named No source

- Task: `ux-review` (owner, 2026-12-25).
- Context: one word named the page and the group of the items that name no source. The group has no
  stored name: an item with no source holds no `book`, and `hb` is its key in addresses and facets.
- Decision: the group is «Без источника» / "No source" on every screen that lists sources. «Хоумбрю» /
  "Homebrew" stays the page's name and the mark of an own record on a badge, a path, a shared list and
  paper. Both words are reserved in both languages: a source save refuses them as `duplicate`, and an
  import that would make such a source names it «Без источника 2».
- Rejected: «Без источника» as the mark on a shared list (a player then cannot tell the item from a
  book's); one word for the page and the group (the owner's finding); a stored name (a migration and
  a file version for a screen word).
- Consequence: no address, key or file changes. A source that already has the name keeps it.
- Amends "(HB) marks homebrew, and a homebrew relation shows only to its author" (2026-09-30): the default source is «Без источника» where sources are listed; the mark stays.
