# 2026-12-30 - Own items are the fifth job, Homebrew

- Task: `ux-review` (owner, 2026-12-25: "I find it not very intuitive that new items live under lists").
- Decision: «Хоумбрю» / "Homebrew" is the fifth job, drawn after «Списки» signed in and out
  (owner, 2026-12-30: "let's show it always"). It lights on `/homebrew`, its tabs and the editor;
  signed out those addresses open the sign-in plate, which up to 760 px says what the page is for.
  The job, the `h1`, the tab title and the
  start-section option have the one name. `docs/fixtures/urls/routes.json` pins the lit job.
- Rejected: tabs inside «Списки» (release 2: a new item is not a list); a group of «Таблицы» (a table
  is read, own items are made); the label «Предметы» on the phone bar for a page of another name (it
  breaks The Same Label Rule); the job only for a signed-in reader (the first form of this decision:
  a reader who is signed out could not learn that own items exist).
- Accepted trade-off: five jobs at 320 px leave 64 px each, and from 761 to 899 px the header draws
  no job icons.
- Supersedes in part "Lists is the fourth job, and a phone has a bottom bar" (2026-12-25): the shared tabs of the lists and the own items, and its rejection of a fifth job.
