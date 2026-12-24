# 2026-12-24 - The deploy job publishes a site that another job built

- Task: `global-review` (owner, 2026-12-16: two jobs, and a Cloudflare token limited to Pages; the installs of `deploy`, planner, 2026-12-24).
- Context: `deploy` ran `npm ci` with install scripts, the build and `npx wrangler` in the job that holds the Cloudflare token and the Pages write.
- Decision: `ci.yml`'s job `site` builds, collects, checks and packs the site on every run, with no secret, environment or permissions block. `deploy` publishes its artifact `site`: it installs the root packages and `preview/` with `--ignore-scripts`, runs no build and no `npx`, and pins each action by sha. `migrate-prod` waits for `site`.
- Decision: the artifact is untrusted input. `deploy` unpacks it under `$RUNNER_TEMP`, never in the checkout, and refuses a symbolic link or a host control file in it. It keeps one name for every attempt, 30 days on `main`, 1 day elsewhere, and `deploy` restores no npm cache. `tests/derived.js` holds these rules.
- Rejected: only the deploy tool in `deploy` (the Worker imports `@orama/stemmers` through `app/src/lib`); `node_modules/@orama` in the artifact (it breaks at the Worker's next import); a Worker bundle made in `site` (it puts wrangler in that job too); an artifact named by attempt (a re-run of `deploy` alone does not find it).
- Accepted trade-off: the first `main` run after a change of the token step or the Pages steps is their only proof.
- Supersedes in part "A job with a production secret runs no install script and pins its actions" (2026-10-22): its rejection for `deploy`; the rules now hold for `environment: github-pages` too.
- Amends "A run outside main replays the deploy's steps before its first secret" (2026-10-29): the build and the checks of the collected files are in `site`; the replay needs `site` and runs the publish path up to the Worker bundle.
