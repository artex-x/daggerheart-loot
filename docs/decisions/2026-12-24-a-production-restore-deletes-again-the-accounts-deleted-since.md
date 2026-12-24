# 2026-12-24 - A production restore deletes again the accounts deleted since the backup

- Task: `global-review` (owner, 2026-12-16: always, with no prompt; the option and the refusal are the planner's recommendation; the owner chose to keep `--bring-back-accounts`, 2026-12-24).
- Context: a restore brought back every account of the backup, so an account that its owner had deleted was live again. No table records a deletion.
- Decision: "deleted" is an account of the backup that production does not hold at the load, read inside the load's transaction. The same transaction deletes it after the load, with its cascades, so it is never live. The report gives the count before the typed ref, names no cause, and gives the number deleted again after.
- Decision: `--bring-back-accounts` keeps them, for accounts that an accident removed. A production that holds none of the backup's accounts is a refusal that names the option.
- Decision: the transaction starts with a `SHARE ROW EXCLUSIVE` lock on `auth.users`, so an account delete during the load waits and then deletes the restored row.
- Rejected: a prompt (owner); no option (the one tool for a lost project then restores nobody); a table of deleted accounts (it keeps the id of a person who asked to be deleted); a second transaction for the delete (the account is live between the two).
- Accepted trade-off: after a partial loss a restore without the option deletes the lost accounts and prints PASS; the count line is the one warning, and the same backup with the option brings them back (`.claude/README.md`, "Restore production (owner)"). A reader who deleted an account and signed in again blocks the load (`23505`): the new account is deleted by hand, the next run deletes the old one again, so the reader has no account and signs in again.
- Amends "Production restore is an owner-run command gated by a same-backup drill" (2026-09-26): the second delete, the lock and the option.
