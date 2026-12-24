# 2026-12-22 - The app document carries a CSP meta and every page refuses a frame

- Task: `global-review` (planner, 2026-12-17; the app document had no CSP and no frame protection, and every file of the site was revalidated on each visit).
- Amends "The persistence programme leaves out templates, wishlists and open counts" (2026-11-19): the deferred CSP meta policy is built.
- Context: the session token is in `localStorage`, no document but the consent page refused a frame, and nothing limited where a script could load from or send to.
- Decision: the build writes one CSP meta into the app document (`csp` in `vite.config.mts`; `docs/specs/META.md` section 4), and the record, English and Worker documents copy it. `frame-ancestors 'none'` and `X-Frame-Options: DENY` are headers on every static file and on the Worker's app document.
- Rejected: the whole policy as a header (the Supabase origin is a build value, and the Worker would need the same value); nonces (the document has no inline script); no policy (one injected script could read the session token and send it anywhere).
- Rejected: a `/connect` block kept beside `/*` (Pages joins the values of two matching blocks with a comma, and `DENY, DENY` is not a valid value).
- Accepted trade-off: `style-src` allows inline styles, because Svelte writes style attributes.
- Accepted trade-off: a new external origin needs an edit of the policy, and a browser test cannot inject an inline script tag; it uses DevTools evaluation.
- Status: accepted.
