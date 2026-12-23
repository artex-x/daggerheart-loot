# 2026-12-22 - The API version rises with each addition and stands in the ETag

- Task: `global-review` (owner, 2026-12-16).
- Amends "API v1 is public read, frozen, with a v2 beside it for a break" (2026-11-12): what the version number says inside v1.
- Context: four widenings shipped under one number, and a projection's `ETag` named the data only, so a client kept an old shape of the same data.
- Decision: `info.version` rises with each change of the API, the minor number for an addition and the patch number for a fix, in the same commit. A projection's `ETag` is `"<data_version>-<api_version>"`, opaque to a client. The CORS rule stays as it is.
- Rejected: a version that names the path only (a client cannot tell what a deploy added); a hash of the answer as the `ETag` (the Worker would build the body before it can answer 304); `If-None-Match` in the CORS headers (the rule is frozen, and a browser revalidates by itself).
- Accepted trade-off: each release makes a client read each file once more.
