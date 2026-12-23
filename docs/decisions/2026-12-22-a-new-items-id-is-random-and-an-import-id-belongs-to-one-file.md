# 2026-12-22 - A new item's id is random and an import id belongs to one file

- Task: `global-review` (owner, 2026-12-16, the import rule; planner and plan review, 2026-12-22, the id rule).
- Context: whoever knows an item's id reads the item, and an assistant that writes a pattern makes a guessable one; every id of an import came from `import_id` alone, so an edited file under the same one added nothing.
- Decision: the account API takes only a version 4 uuid as the id of a new homebrew item (400 `bad_request` else); a held row is never checked. The ids of an import are UUIDv5 values under `import_id`, the reader and the file's JSON (`docs/specs/CONTRACTS.md` section 6, "Retries", "Homebrew saves"). It is a named exception to the v1 freeze, for security.
- Rejected: version 7 (the item's public key gives back the last 10 bytes of the id, and the other 6 are its creation time, so a person with a homebrew or lists file and an approximate time can search for the id; version 4 keeps 48 random bits unknown, and a later removal is a second break).
- Rejected: an id the Worker makes (the client's own id would not open the row); a 409 for a reused `import_id` (it needs a migration); documents only (an assistant that ignores them still publishes a guessable address).
- Accepted trade-off: an edited file on a retry gives a second copy, and a retry that crosses this deploy imports twice.
- Limits: a version 4 pattern (`aaaaaaaa-0000-4000-8000-000000000001`) passes, and a connected app can write `homebrew_items` through PostgREST directly. The rule stops an accident, not a hostile app.
