# 2026-12-16 - A session end holds the unsent edits for the same user

- Task: `global-review` (planner default, accepted by the plan review, 2026-12-16; the close prompt while «Не сохранено» is the owner's D-uxa2 A).
- Decision: a session end that this tab did not start (not `AppState.signOut()` nor `deleteAccount()`) holds the buffered writes (`CloudLists.unsent()`) and a dirty editor's draft for that user in `AppState.held`, says «Сессия закончилась - войдите, чтобы сохранить изменения.», and keeps an account list's page. The same user's sign-in sends the writes after the account's first read (`CloudLists.resend`); another user's drops them (`docs/specs/FEATURES.md`, "Account and browser lists", "Homebrew").
- Decision: in this tab the held edits cross the provider redirect in the existing return record `dhloot.auth.return` as `held`, read back by `readHeld` (`docs/specs/STATE.md`).
- Rejected: memory only (sign-in is a provider redirect, so the plate's «Войти» leaves the page and its promise would be false in this tab); `localStorage` (a held edit would outlive the tab and reach a later session or another reader).
- Context: before this, a sign-out in another tab or a lapsed session cleared the account store at once, and this tab's buffered list writes and the open editor's draft were lost.
- Accepted trade-off: a resend can make again a list or an entry that was made with its answer lost and then deleted elsewhere, and can replace a newer value written elsewhere; both follow from the network retry, over a longer gap.
- Accepted trade-off: after an account delete in another tab, this tab holds edits for a user who no longer exists and shows the toast; naming it costs less than a special case.
- Accepted trade-off: a reload, a stay of more than 10 minutes at the provider, a storage that refuses the record, and a picture file chosen in the editor lose the held edits.
