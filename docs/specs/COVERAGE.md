# Coverage matrix

What the suites in `tests/` and `tests/app/` actually assert, mapped onto the
features in `FEATURES.md`. Update this file whenever the shape of the
coverage changes - adding a suite, moving what a suite is responsible for, or
filling a gap.

Run: `node tests/run-all.js`, or one suite by name (`node tests/run-all.js
nosuch` lists none and exits 1 - `tests/run-all.js`'s own `SUITES` array is
the source of truth for the current list). Every suite's full output is
written to `test-output/<name>.log` whatever the result; the summary only prints
the first dozen failing lines. CI uploads that directory when a job fails.

## Test layers

Four layers (owner, 2026-09-24):

| Layer | Name | Runs | Covers |
|---|---|---|---|
| 1 | Unit and component | vitest with fakes, `npm run test` (inside `npm run check`, and its related files inside `npm run check:fast`); a timing bound runs in the `timed` project (`*.timed.test.ts`), one file at a time after the `unit` files; a `timed` component case measures its bound, and the axe of its state runs in the sibling component test at a small count | pure logic, ports against fake clients, components with axe |
| 2 | Built app in a browser | `tests/app/` goldens, states, sweep, print, contracts, typo, hues over HTTP against `dist-test/`, the build with the deterministic fake cloud | every screen, signed out and signed in, offline and in parallel |
| 3 | Database | `tests/db/`, `npm run check:db`, local Supabase in Docker (PowerShell tool on the owner's Windows host) | RLS, SQL functions, migrations and their reversals |
| 4 | Hosted E2E | `tests/e2e/`, `npm run e2e`, against the test project `rdjxcjkhsklhprmzxajq` | real Auth, network and RLS end to end; the fake-vs-real agreement check |

Rules: pixel and structural comparisons exist only in layer 2. Real network
and real Supabase exist only in layers 3 and 4. A local `npm run check` may
skip the typed lint, the typecheck, the hook selftest and vitest when their
inputs match a recent local pass; CI runs every stage
(`tools/check/lib.test.mjs`, below).

**Layer 2's subject: the test build and the fake cloud.** `npm run
build:test` (`vite build --mode test`) writes `dist-test/`, the same app
with `import.meta.env.VITE_CLOUD_FAKE` defined `true`; `main.ts` then loads
`app/src/ports/fake-cloud.ts` and mounts the app with `{ ...env, cloud }`,
the fake's `CloudPort` in the `cloud` slot `browserEnv()` leaves `null`. The
production build defines it `false`, so the branch and the fake's chunk are
not in `dist/`: `tools/no-fake-in-prod.mjs` (in `npm run check:built` and
CI's `check` job) fails when any `dist/assets/*.js` holds the marker
`dhloot-fake-cloud` or the seed's mail domain `@example.test`, and also when
no `dist-test/assets/*.js` holds the marker, so a renamed marker cannot pass
silently. The test build defines the two `VITE_SUPABASE_*` values empty, so
it never loads the real client. The mode is gated on `command ===
'build'` too, because vitest's own default mode is also `test`.

- The fake is in memory, seeded from `app/src/ports/fake-cloud-seed.ts`: five
  users with fixed ids (`00000000-0000-4000-8000-0000000000nn`) - `gm1`
  (Google and Discord identities, the default a sign-in picks), `gm2`, `gm3`,
  `gm4` (Google only; no state signs in as `gm4`) and `gm5` (the README
  screenshots' list and homebrew; no suite opens it). The seed grows with each release's port member. It also
  holds cloud lists - `gm1` a full list with both notes, a player and a GM
  share link and prices in coins, an empty list and an old one; `gm2` one
  list - whose times are offsets back from boot, so "edited N ago" reads
  the same on every run; `fake-cloud.test.ts` pins them to the database's
  bounds. The fake's `lists` repository serves them per user, hands out
  `uuid(5000)`, `uuid(5001)`, ... from `newId()` (so a golden's address is
  the same on every run), and refuses the 51st list and the 101st entry of a
  list with the `limit` answer (option `limits` lowers them for a unit test).
  `gm1` also holds one homebrew source, «Мастерская Ольхи», with two
  sections, and four homebrew items, which no list entry names yet; `gm2`
  holds none. `gm3` holds 34 items in the default source that
  name catalog records - 15 made from `ci1`, 15 weapons in `q1`'s line, 4
  in the set `saints-ensemble` - for the relation folds on a catalog card,
  and one list, «Склад», of 8 entries with the players' link
  `player-token-3`, for the shared page's filter at its threshold; it links
  `gm4`'s one item, in a source at the 80-code-point name. The fake's `homebrew` repository applies the database's rules
  (keys, validators, the 20 sources and 100 items, the revision check) and
  hands out `hb_newaaaaaaaaaaaaa`, `hb_newaaaaaaaaaaaab`, ... from `newKey()`.
  Its failure switch, option `offline` or `setOffline(on)`, makes `list()`
  fail and every list write answer `network`; signed out, every write
  answers `network` too. `apply` answers `gone` where the database answers
  `P0002`; `setFault(match)` makes an `apply` call answer `fault` (`true`
  every call, a function a call holding a matching write, `false` off);
  `writeCount()` counts the `apply` calls it answered and `opCount()` the
  writes it applied. None of these is part of `CloudPort`.
- `?as=<user>` in the address signs that seed user in, read once at boot;
  without it the page is signed out. `tests/app/driver.js` `open(route, { as })` sets it.
- `?items=<n>` (a whole number 1-1000, else ignored) fills the signed-in
  user's homebrew to n items with generated ones («Предмет 001» ...) and sets
  the item limit to n (`fillItems`); `open(route, { items })` sets it. Case 68
  of `tests/app/states.js` uses it for the 300-item measure; the Items tab's
  filter goldens (`items: 12`) and the fold goldens and sweep pages (`items:
  66`) through an inventory entry's or a sweep page's `items`.
- `?sections=<n>` (a whole number 1-30, with `?items=` only, else ignored)
  gives the user's first source n generated sections «Раздел NN» / "Section
  NN" after its own, and the generated items of its first section take its
  sections round robin (`fillSections`); `open(route, { sections })` sets it,
  for a filter row of more than 12 values.
- `?sources=<n>` (a whole number 1-20, with `?items=` only, else ignored)
  makes n generated named sources «Источник NN» / "Source NN" after the
  user's own, and the generated items that would go to «Хоумбрю» take them
  round robin (`fillSources`); `open(route, { sources })` and an inventory
  entry's or a sweep page's `sources` set it, for a long source chip row and
  the Sources tab's search.
- `?hold=<name>:<mode>[,...]` (`lines`, `items`, `rows`, `item` or `own`, `stall` or `fail`, else
  ignored) makes the fake's read of the requests' lines, of the linked
  homebrew items or of the lists read whole never answer or answer `{ ok: false }` (`hold`);
  `open(route, { hold })` and an inventory entry's `hold` set it, and the
  golden writes `# hold:`. The requests panel's loading and failure goldens
  and the unknown-record row golden use it, and so do the list page's failed
  entries read (`~ details failed as gm1`) and the menu's busy chip (`~ a row
  opened, removing from a list as gm4`); the account address's loading frame and
  the list page's entries loading frame have no golden (`settled` cannot capture it; `listPage.test.ts`
  holds it).
- `?lang=<ru|en>` gives the signed-in user's stored preferences row that
  language (a user with none keeps none); `open(route, { lang })` sets it.
  `tests/app/sweep.js` passes its run's language with every signed-in page
  and checks the page's `lang`, since gm1's row holds `ru`. A change to gm1's
  seed language was rejected: it would move every Russian golden of gm1.
- The test build's clock is fixed at `TEST_NOW` (2026-10-01 12:00 UTC,
  `app/src/ports/clock.ts`; `fakeEnv` defaults to the same), so every state reads
  the same moment whatever day the suites run.
- `<main>` carries `data-lists` in a build with sign-in: `pending` while the
  session is unknown, the account lists' status once signed in (`idle`,
  `loading`, `ready`, `error`), on an account list's page once the account is read
  the read of that list's entries (`loading`, `ready`, `error`), none signed out. The driver's `settled(name)` waits
  up to 6 s until it is absent, `ready` or `error` and `data-homebrew` is neither
  `idle` nor `loading`, and throws at 6 s naming the state and the value;
  `golden.js` calls it before every capture (a signed-out state passes at once),
  and a state that makes account lists in its `enter` calls it first. An unknown
  user throws at boot: the page draws only
  `#boot-error` with the error, and `open()` fails at once naming the user
  (states case 35) - a typo never passes as signed out.
- The query stays in the address, so a reload keeps the session. A
  consequence: `hashRouter.base()` is `href` up to `#` minus a trailing
  `index.html`, so on a signed-in page every link the app writes from
  `base()` carries `index.html?as=<user>`. That is deterministic, so a golden
  may hold it; `base()` is not changed for the test build.
- `window.__dhlootFake` is the port itself, its `setOffline`, `setFault`,
  `writeCount`, `opCount` and its `marker`, in the test build only - how a
  states case reads the session and counts the write requests.
  The driver's `fake(path, ...args)` calls the function at a dotted path on
  it in the page and awaits it (`d.fake('setOffline', true)`,
  `d.fake('auth.signIn', 'google')`, `d.fake('lists.list')`). Its `go(hash)`
  sets `location.hash` in the page as a pasted link does, and `shownAgain()`
  dispatches `visibilitychange`, the shown-again signal; each then settles.
  `accountLists(specs)` makes account lists in the fake as the signed-in
  user (one `create` op each), fires `shownAgain()` and answers each
  list's `{ id, hash }`; `listKeys(id, { until })` reads a list's item keys
  from the fake and, with `until`, repeats until they equal that string (the
  account buffer sends 2 s after the last edit).
  `writesSettled()` waits up to 6 s until no `[data-saving]` is on the page
  (the account write buffer sent and answered; a page with no buffered
  write passes at once), and `hidden()` reads `visibilityState` hidden for
  one `visibilitychange`, then visible again with no event. `golden.js` has
  no generic wait for the buffer: a state that edits an account list's page
  ends its `enter` with `writesSettled()`, unless it is `timed`.
  The fake's homebrew broadcast carries the fake's own tab id, which the
  store ignores as its own write, so a `d.fake(...)` homebrew write never
  refreshes the store inside a state: seed a user whose records exist at
  load (`?as=gm3` holds 34 items) instead.
- `prepare()` keeps a download instead of letting the browser save it: it
  remembers the blob behind each object URL and turns a click on an `<a
  download>` into `window.__download` (`{ filename, blob }`), with no
  navigation. The driver's `download()` answers `{ filename, type, base64 }`
  of the last one, or null; `upload(path)` gives the page's one `<input
  type="file">` a file from disk through CDP (which ignores `hidden`), then
  settles. The driver accepts every `confirm()` and keeps its message
  (`dialog()`), so a case presses «Удалить (N)» and reads the confirm; the
  «Отмена» answer is a component test.
- The test build always has the fake, so signed out it draws the sign-in
  prompt (one plate on the page-level routes, states case 131) where a list would be
  made; the golden and states cases that make a list open `as gm2` (`docs/DECISIONS.md`, 2026-09-25, "The browser suites'
  signed-out states draw the sign-in prompt ...").
- A signed-in golden state carries `as: '<user>'` and an id ending ` as
  <user>`; `golden.js` writes `# as: <user>` into its header only then
  (`tests/app/golden.test.mjs` pins the naming both ways).
- `tests/app/` drive `dist-test/`; `tools/smoke-http.mjs`,
  `tools/bundle-budget.mjs`, `tools/capture-share-fixture.mjs` and the deploy
  collect step drive `dist/`. `tests/app/serve.js` holds the static server
  and the stale-build guard both kinds of caller share; it answers a miss with
  the root `404.html` and status 404, as Pages does. Both builds carry the CSP
  meta (`META.md` section 4), so `lib.js` runs axe by DevTools evaluation: an
  injected inline script tag is refused.

**Layer 4's subject: the test project.** `npm run e2e` (`tests/e2e/run.mjs`,
not a `run-all.js` row) reads `E2E_SUPABASE_URL`,
`E2E_SUPABASE_PUBLISHABLE_KEY`, `E2E_SUPABASE_SECRET_KEY` and
`E2E_USER_EMAIL` from the environment (or `.env.test.local`, never
committed), names any that is missing, and refuses unless the URL is the test
project - before any request. No line, message or file of the run carries a
value of those variables; CI's `e2e` job uploads nothing. In order:

- the probe (`tests/e2e/probe.mjs`): `GET /auth/v1/user` with the
  publishable key and no `Authorization` must answer 401 `no_authorization`,
  and with `Bearer a.b.c` 403 `bad_jwt` for that token, from Node and later
  from a page of the served app - a header added or replaced on the way
  refuses the host (`e2e: refused on this host - node|page: ...`);
- the sweep (every throwaway `<member>+dhloot-e2e-...` user deleted, a
  killed run's too) and the member, `E2E_USER_EMAIL`, found or created,
  never deleted, its preferences row cleared so F2 is a first sign-in that
  seeds it; sessions are minted with the secret key (`generateLink` magic
  link, then `verifyOtp`), never a password;
- the cloud contract over the real adapter (`tests/e2e/contract.mjs`), in
  Node: `createCloud` with a store holding a minted session, cases A-H, J-P, R and S (F,
  the preferences round trip, G, a list through every write, H, its
  share links made, read in both projections, deleted, made again, read
  back with the stopped rows and copied (I, the move of a browser list, retired at
  R10), on a
  throwaway that case E then deletes with its rows, and J, the live topics
  on the member, which proves that PostgREST passes `x-dhloot-tab` to the
  trigger, K the purchase requests and L the import on the same throwaway,
  with the maximal import timed and logged as `contract: import of 50 lists
  of 100 entries: <ms> ms` and the notes-heavy one, about 5.5 MB of rows, as
  `contract: import of a 5 MB file (<bytes> bytes of rows): <ms> ms`
  (1001-2039 ms, and 2313-8748 ms for 5 461 091 bytes, on the test
  project, five runs from this host with the statement triggers,
  2026-09-30). The maximal import is asserted under the case's 15000 ms
  bound, which is client wall clock with the upload and PostgREST; the 8 s
  statement timeout bounds only the database's part. The notes-heavy
  import must succeed, or be refused whole as `tooSlow` with no list
  written (logged as `... refused tooSlow after <ms> ms`; 2026-10-02:
  10699-12325 ms and `57014` three times while the host swapped, and
  175-207 ms of server time on a direct connection minutes later), and its
  time is logged, not asserted: the same call
  took 363 ms and then 5061 ms of server time a minute apart while the
  host swapped, so the e2e no longer catches a slow large import - the
  rolled-back `EXPLAIN` and `pg_stat_statements` measure it
  (`.claude/README.md`, "Measure the test project"; the owner's decision,
  2026-09-30; `docs/decisions/`, 2026-10-02, "E2E case L passes the 5 MB
  import on success or a whole tooSlow refusal")), M the homebrew rows, N the homebrew cards and O a homebrew
  file imported, skipped and updated with its source merged and the bulk
  move with a stale move and a move to a deleted source refused, and P the
  GM-only entries (the players' link, read signed out and by the owner,
  without the entry or its item's id and renumbered, the GM's link marking
  each entry, a signed-out players' request stale, the
  mark taken off, an import keeping it), on the same throwaway, and S the
  print sets (made by the throwaway, so its deletion takes them and the
  member gains no row toward its limit, read by the member: the same sheet
  one id, the item's record with its `hid`, a deleted item counted
  missing, an unknown id null, signed out a make `network`), the
  real-only share checks on two more throwaways
  (signed out, both projections - no `gm_note` key on the player one;
  another user reads the GM link, owns nothing behind it, cannot share the
  list, and copies a GM link with its GM notes and a player link with none;
  a signed-out copy refused; a signed-out port joins the player link's
  private topic with the publishable key, its join retried up to three
  times 2 s apart, and hears the owner's rename with a higher revision and
  the delete as `null` within 10 s each), a create of 101
  entries on another throwaway answered as the `entries_per_list` limit of
  100 (the trigger's DETAIL through PostgREST's `details`), and anon's
  `rpc('delete_account')`, `rpc('my_limit')`, `lists`, `user_prefs`,
  `homebrew_books`, `homebrew_cards` and `homebrew_items` selects refused and
  `get_shared_list` of an unknown token null; the art throwaway's raw
  `rpc('delete_account_requests')` answering a number before its delete;
- the account API (`tests/e2e/account-api.mjs`), in Node: the worker's own
  `handleApi` over the pinned catalog, with the token of an OAuth client named
  `dhloot-e2e` that a throwaway connected through the code flow with PKCE - a
  list created twice (201, 200), a rename over a stale rev (412), an item with
  a version 4 id (201) and a version 5 id (400), a lists file imported, again
  (0 lists) and another file under its `import_id` (its own list), and 401
  `invalid_token` after the disconnect. `sweepApps` deletes every client of
  that name at the start and in the cleanup; a refusal of the admin OAuth
  calls fails the run;
- `npm run build` with the two `VITE_SUPABASE_*` values of the test project
  and no `E2E_*` variable in its environment - the deploy job's own code
  path. `dist/` is left configured for the test project until `npm run
  build` or `check:built` rebuilds it; CI's `e2e` job then runs `npm run
  budget` on it (the limits with the account client chunk);
- the flows in Chrome over that `dist/`, each in its own browser context
  with the browser suites' `prepare()` and driver and the session written
  under the auth storage key (`sb-<ref>-auth-token`): F1 signed out (the chooser, «Войти» in the
  header), F2 the member (the header's name, the email alone, both
  providers «не подключён» with Connect and no alert), F3 sign out (the
  session no longer refreshes on the server), F4 sign out everywhere
  (another session no longer refreshes), F5 delete a throwaway (the user is
  gone), F6 a throwaway's first sign-in seeds its row with `lang: 'ru'`,
  «EN» writes `en` to it, and a fresh session with cleared storage reads
  English back (`dhloot.lang.v1` `en`), F7 the member makes «E2E список» on
  `#/lists`, adds `ci1` from `#/i/ci1`'s menu, renames the list on its page,
  reads the name and the row back after a reload, and deletes it (its lists
  cleared before and after, `deleteListsOf`), F8 the member makes «E2E
  ссылки» with `ci1` and both list notes, «Поделиться» makes two active
  links, a signed-out page reads the player link (the name, the players'
  note, «Обновлено», no GM note) and the GM link (the GM note), the member's
  own page on the player link says «Это ваш список.», the member deletes the
  player link and makes a new one and deletes the GM link, signed out the
  two old links draw «Список больше не доступен» and the new one the list,
  and a throwaway's «Сохранить в мои списки» opens a copy whose rows hold no GM
  note, F10 the member makes «E2E закрытие», types a player note and a new
  name on its page and closes the page less than 500 ms later, inside the
  write buffer's 2 s window, and both edits reach the account (the
  `pagehide` flush); F10 waits for the database while the browser context
  stays open, as a profile outlives a closed tab, because disposing the
  context cancels the flush (measured 2026-09-27 on this host), F11 a
  Node port of the member makes «E2E live» with `ci1` and a players' link;
  a signed-out page on the link waits for `[data-live="live"]`, draws the
  port's rename «E2E live 2» and «Список обновлён» within 10 s (the poll is
  45 s, so only the live path passes) and the delete as «Список больше не
  доступен» within 10 s; then two pages of the member on the list wait for
  `.said[data-live="live"]`, and page B draws page A's typed name within
  10 s of A's writes settling - every write in F7-F11 carries
  `x-dhloot-tab` through the gateway, so a CORS refusal of it fails there.
  F12 a purchase request sent from a signed-out share page, drawn on the
  owner's open page within 10 s, applied, and the lowered stock drawn on the
  share page within 10 s. F13 the member's lists cleared, then on `#/lists`
  «Импорт из файла» with `docs/fixtures/import/example.json` and
  «Импортировать (1)»: the account holds one list «Лавка кузнеца» whose
  entries by position are `ci1` (quantity 2, 150 coins), `q1`, `q313`; a
  list «F13» made by hand, both ticked and «Удалить (2)» with the confirm
  accepted, and the account holds none. F14 the member's homebrew cleared,
  then on `#/homebrew/sources` a source «F14» with a section «Клинки», and on
  `#/homebrew/new` a weapon in them, polled until the rows exist; its
  rename saved and the new revision read back; «Удалить» with the confirm
  accepted, polled until the row is gone; the member's homebrew is removed
  whatever happened (`homebrewOf`, `deleteHomebrewOf`, which read and delete
  the cards too). F15 the member's lists
  and homebrew cleared, then an item made on `#/homebrew/new` and added from
  `#/i/<key>` to a new list, polled until its entry is `source homebrew`
  linking the item; the item renamed, a players' link made, and
  `get_shared_list` read as `anon` until its snapshot holds the new name;
  «Добавить свой предмет» on the list page adds one more, polled until its item row
  and its link exist; the lists and the homebrew removed whatever
  happened. F16 the member's homebrew cleared, then on `#/homebrew/new` a
  loot item that upgrades into `ci1` and is made from `ci2`, both picked by
  name, with a rule card made by «Новая карта правил», polled until the
  card row and the item's `craft`, `craft_from` and `refs` exist; the
  homebrew removed whatever happened. F17 `example.json` imported through
  «Импорт из файла» of «Хоумбрю», again with «Обновить» from
  `example-edited.json`, the two pistols moved to «Холодное оружие» in one
  call, the data zip's `homebrew.json` holding every row, and
  `example-v2.json` imported into lists with the held pistol linked and the
  lamp copied and linked. F18 the member makes an item through the page; a
  fresh signed-out context opens its `#/h/<id>` and draws the name,
  «Предмет другого игрока» and «Сохранить себе», and no «Изменить». F19 a
  Node port of the member makes
  «E2E GM only» with `ci1` and `q1` and a players' link; a signed-out page on
  the link waits for `[data-live="live"]`; the member's page on the list
  presses «Только для мастера: Палаш», and within 10 s the share page has no
  `q1` row and says «1 позиция», the entry holds `gm_only`; a second press
  draws the row again within 10 s; the lists removed whatever happened.
  F20, the last flow, so its item and picture stay for the usage report:
  the member's page uploads `img/ci1.webp` on `#/homebrew/new`, crops it
  and saves; the row's `art` has the `p/` shape and both public files
  answer 200 with an image type; a signed-out page draws the 640 px file on
  `#/h/<id>` and draws it into a canvas (`crossOrigin`, copy-image's
  CORS); the Items tab draws the 160 px file; a throwaway's «Сохранить
  себе» gets a picture of its own, whose files go within 30 s of the
  throwaway's deletion while the member's stay; a conditional request's
  status is logged (`.claude/README.md`, "Usage monitoring").
  A known gap: no
  browser-level test proves the `keepalive` flag - a build with a plain
  `fetch` passes F10 too (measured 2026-09-26 on this host, in both the
  committed form and with the wait inside the page's callback); the flag
  and its rules are proven by `keepaliveFetch`'s unit tests
  (`ports/supabase.test.ts`), and real browsers by the owner's device
  check; rows are polled through the admin
  client (`prefsOf`, `listsOf`, `sharesOf`);
- cleanup, whatever happened: the sweep again, then every session of the
  member ended.

Node runs the app's TypeScript ports through its own type stripping:
`tools/ts-hooks.mjs` maps a `.js` import inside a `.ts` file to its
`.ts` source, and `tsconfig.json`'s `erasableSyntaxOnly` refuses syntax Node
could not strip (docs/DECISIONS.md, "The hosted E2E runs `cloud.contract.ts`
under Node's own type stripping"). In Node auth-js does not use
`localStorage`, so `contract.mjs` hands `createCloud` its store.

**The contract selection.** `app/src/ports/cloud.contract.ts` holds only
what every `CloudPort` does, and runs over the fake (vitest) and the real
adapter (layer 4): A signed out (no session, identities `[]`, no redirect
result); B a port made as the member is signed in as the member, its
identities an array of Google or Discord ones; C an identity it does not
hold is refused `failed`; D sign-out clears the session and announces
`null` once (the real client also announces the current session on
subscribe, so only what follows the sign-out is compared); F the doomed
user's preferences (no row, a whole row saved and read back, a second save
replacing the row); G the same user's lists (a list with two entries
created, created again as one, read back with its notes, money mode,
quantities, prices and order; `update`, `addEntries`, `updateEntry` and
`reorder` read back; a second entry for one record refused; a stale
`reorder` that misses an entry answered `ok`, the given entries first and
the others after them; the entries
and the list removed, the count back where it started - counted relative to
the start, because the fake's `gm2` holds a seeded list), after which E
deletes that same port's account (I, the move of a browser list, retired at
R10); J the live topics on a
fresh member port (`joinLive`: up to three joins 2 s apart, because a
hosted project's first join can be refused while Realtime makes its message
partitions): the owner topic and a new list's share topic joined, a rename
heard on the owner topic with the list, its read-back revision and the
port's own `events.tab` as `by`, and on the share topic with the same
revision, the link's delete heard as `revision: null`, a signed-out port
refused the owner topic, the list removed; K the purchase requests on the
doomed user (a send through the owner's own player link heard with `by:
null`, a replay, the owner's heads read with no lines and its lines read by
id, a decided request absent from both, an apply short then clamped and heard
on the link's share topic as `{ request, status: 'applied', partial: true }`, a
decline heard with the port's tab, and on the share topic as `partial: false`,
and refused twice, a stale item, the sixth send
in a minute, and an unknown link, apply and decline `gone`); L the import on
the doomed user (two lists read back with their notes, money mode and
entries in order, the same rows again a no-op; a second list of 101 entries
refused as `entries_per_list` 100 with the first list absent; every list
removed, then 50 lists of 100 entries in under 15000 ms, a 51st refused as
`lists_per_owner` 50, and the same 50 lists with two notes of 250
characters per entry, 5.0 to 6.0 MB of rows, imported with its time logged
and not asserted); M the homebrew
rows on the doomed user (no rows and the item limit 100 at first, two fresh keys
of the key shape; a source with one section created twice as one, a weapon in
it, a second item under the same key and the kind `weapon` refused; both read
back at revision 1; an item update with its revision answering revision 2, the
same update again answering revision 2, another one with the old revision
`conflict`, a forced one revision 3; a list linking the item by its key, a key
the account lacks and a previous bundle's frozen copy refused; a player share
projecting the link as `recordOf` of the updated item with the item's id beside
it, then the renamed source; the item removed with its entry, its update
`gone`; the source and the list removed); R a live link across accounts (the
member's item linked in the doomed user's list by its id and read back through
`items()`; relinked in place to the doomed user's own item of the same key,
keeping the entry's id, position, quantity, price and notes, and back, a relink
of an unknown entry `gone`; the member's edit moving the list's revision, its
delete removing the entry; `items()` answering nothing for the deleted id and
refused signed out; the signed-out read by id is layer 3's until a port member
reads it); Q own pictures, when the caller gives a picture probe (the
member's upload of both files, the same name again ok and a name of another
shape refused, the public address 200, an item naming the upload, an item
naming a file never uploaded refused `artGone`, `img` in `item()` signed out
and in `items()`, a text-only update keeping the picture, the doomed user's
`copyArt` under a new name and `setArt` only-if-none keeping a picture,
another account's file refused, the address 400 or 404 within 30 s after the
picture is removed and after the doomed user's account deletion); E delete
leaves nothing signed in. A also requires `prefs` and `lists.list()` refused signed out,
`move` answering `network` signed out, `homebrew.load()` not `ok` and `createItem`
answering `network` signed out, B an `ok` read for the member. The seed's own behavior stays in
`fake-cloud.test.ts`: a sign-in as the default user notifying once, the
identities in the seed's order, unlink then the last refused, link, a port
made as `gm2`, `gm1`'s preferences row and none for `gm2`, a saved row kept
to its own port, no read after deletion - on the
test project a sign-in and a link are provider redirects (the mint stands in
for the sign-in), the member holds no Google or Discord identity, and there
is no second seeded user. `redirectResult()` after a real redirect and
`signIn`/`link`/`unlink` against the real server are proven only against
the stub client (`supabase.test.ts`) and by the owner's closeout check.

## Suites

R0c (issue 47, `23c00a6`) deleted the static root (`index.html`, `app.js`,
`style.css`), the fourteen browser suites that drove it, `tests/i18n.js`, and
the parity harness that compared the two apps - "The rewrite against the app
it replaces", below, is what survives of that comparison, as history. Twelve
suite files remain, twenty-two `run-all.js` rows (`app/golden` split four ways,
one per shard; `app/states` split four ways by case index, its own
`--shard=n/4`; `app/sweep` split six ways, one per width plus a second
language row at 1180), plus the `tests/db/` chain, which `run-all.js` does
not run. CI's `browser` matrix runs the rows as five shards
(`--shard=n/5`, packed by the CI-measured weights in `tests/run-all.js`):

- Five `tests/*.js` files, fs/node-only: `contracts` (trimmed to its pure
  half - the docs-name check - plus, in a block of
  their own, `import-v2` and the homebrew files `homebrew-v1` and `homebrew-v2` (each schema's
  `$id`, consts, closed objects and bounds as literals, the
  `homebrew-file/` fixtures canonical with only declared keys, both `llms.txt`
  sections holding their examples and naming every key, value and bound, the
  lines version 2 corrected, both paths in `CONTRACTS.md` and `llms.txt`, the
  version 2 fixtures against `homebrew-v2.json`, each frozen schema's cited
  `llms.txt` section held),
  `import-v3` in a block of its own (its `$id`, consts, closed objects, bounds
  and `gm_only`'s boolean type; `example-v3.json` and `export-v3.json` at
  version 3 with only declared keys and one `gm_only` written as `true`; the
  `llms.txt` section holding `example-v3.json` and naming the key; the path in
  `CONTRACTS.md` and `llms.txt`), and
  the lists file `import-v1`: the schema's `$id`, consts, closed objects and bounds as
  literals, every `docs/fixtures/import/` JSON file canonical, the valid
  fixtures using only declared keys, `llms.txt`'s section holding
  `example.json` verbatim and naming every key, value and bound, and
  `data.zip` read by a walk of its own as one stored `lists.json` equal to
  `export.json` with the CRC of `zlib.crc32`; `llms.txt`'s import section is
  proven three ways - the example imports clean in `lib/bundle.test.ts`,
  the completeness check here, and the blind round: a fresh agent that reads
  only `llms.txt`, `catalog.csv` and `docs/fixtures/import/export.json`
  writes `docs/fixtures/import/from-llms.json` for a fixed request and
  answers five questions on the export; `lib/bundle.test.ts` holds the file
  to the request, and a change to the section repeats the round - one
  round, 2026-09-28, passed; the homebrew section and its version 2
  subsection by a round of their own over `llms.txt`, `catalog.csv` and both
  `export.json` files, request R-A writing
  `docs/fixtures/homebrew-file/from-llms.json` and R-B
  `docs/fixtures/import/from-llms-v2.json`, five questions answered, the
  two files held to the requests by `lib/homebrewFile.test.ts` and
  `lib/bundle.test.ts` - three rounds, 2026-10-02, the third passed after
  two fixes of `llms.txt`; the reading route by a round over `llms.txt`,
  `catalog-index.csv` and `i/en/*.html` only, one round, 2026-10-15,
  passed: R1 "tier 2 physical primary weapons for a Strength fighter, Core
  and Hope & Fear, melee or very close" named the ten ids `catalog.csv`
  holds (`q40 q41 q42 q43 q48 q53 q54 q57 q82 q87`), R2 "three uncommon
  consumables, no Campaign Frames, with their English text" three ids
  (`cc13 cc15 cc17`) whose page text equals `markupText(ende)` with
  whitespace folded, R3 "a lists file for a tier 1 general store of six
  entries with prices" a file that `parseBundle` reads with no error and no
  skip, a one-off proof and not a fixture; the agent's reader cut the 150 KB
  index, so `llms.txt` now gives the record count to check the read
  against), `craft`
  (trimmed to two sections - data invariants and the share stubs), `dataint`,
  `derived`, `stub` (the generated pages - a share stub in `i/` and in
  `i/en/`, the English entry document `en/index.html`, and a site page in
  `pages/` and in `pages/en/` - do not scroll sideways at 320 and 390, read
  with scripts off so the redirect pages stay put - never tested either
  app). `craft`, `dataint`, `derived`, and `stub` read `i/`, `i/en/`,
  `en/`, `pages/` and `pages/en/` off disk; all five are generated, not
  committed (`docs/specs/CONTRACTS.md` section 5). `run-all.js` runs
  `node tools/build.js` once when `i/` is missing and one of these four is
  selected; a direct `node tests/<suite>.js` on a clean checkout still needs
  that build first. `npm run check` and `npm run check:fast` run the build,
  then `derived`, `dataint`, `contracts` and `craft`; `stub` needs puppeteer
  and a fresh `dist-test/`, so it runs in CI's `browser` shards only.
  `npm run check` also runs `test:collect-site`
  (`tools/collect-site.test.mjs`, the deploy guard over a temp tree). `derived` re-renders every
  page in both languages against disk and reads both site cards' JPEG size
  off the file header.
- Seven `tests/app/*.js` suites test the built rewrite in a real Chrome:
  `app/sweep`, `app/golden`, `app/contracts`, `app/states`, `app/typo`,
  `app/hues`, `app/print`. They drive `dist-test/` - what Pages serves, plus
  the fake cloud ("Test layers", above). This is the layer B12 added because
  nothing before it drove the build with a trusted click, a real network, or
  a real clipboard; see "`tests/app/*`" below.
- `tests/e2e/` - layer 4, the hosted E2E, run by `npm run e2e` and CI's
  `e2e` job, not by `npm run check` ("Test layers", above). Its pure half,
  `tests/e2e/lib.test.mjs` (the variables, the project guard, the throwaway
  names, the probe's verdict over every measured refusal shape), runs inside
  `npm run check`.
- `tests/db/` - layer 3, the database, run by `npm run check:db`, not by
  `npm run check`: Docker for every check on a CSS fix is not acceptable,
  and on Windows Docker answers only the PowerShell tool, so run it there.
  `tests/db/run.mjs` takes the host's local stack lock first; while another
  run holds it, it prints the holder and `check:db: BUSY` and exits 3,
  touching nothing (`.claude/README.md`, "Supabase configuration", "The
  local stack lock"). Then it starts the local Supabase stack with the
  database, Auth, Realtime and Kong when it is down (and restarts a stack
  that runs without Auth or Realtime), passes the local API URL, anon key
  and JWT secret to the suite without printing them, runs `supabase db
  reset --local`, then
  every `tests/db/*.test.mjs` one file at a time, releases the lock, and
  prints `check:db: PASS` or `check:db: FAIL` last; a commit that stages
  `supabase/**` or `tests/db/**` needs that PASS for its tree
  (`.claude/README.md`, "Hooks"). A PASS arms that gate by the suite's own
  exit too, when the tree did not change during the run (the
  `gate credit: armed` line before PASS; `.claude/README.md`, "Run a long
  check", "Gate credit"). A test acts as
  a Data API role through `tests/db/roles.mjs`: `asRole` runs `set local
  role anon|authenticated` and sets `request.jwt.claims` to `{ role, sub }`
  inside a transaction that always rolls back, on a direct `postgres`
  connection - RLS reads `auth.uid()` from the claims either way, the
  PostgREST path is layer 4's. `harness.test.mjs` proves the helper (anon
  has no user id and no read of `auth.users`, an authenticated user has the
  given id, a write inside `asRole` is gone after it, and a `setup(tx)` run
  first as the connection's own role - rows the role may not write, such as
  `auth.users` - is seen by the role and rolled back) and pins five
  invariants every schema batch inherits: no `public` table grants anything
  to `anon` (read with `has_table_privilege`, so a grant to `PUBLIC` counts,
  which a probe table proves), every `public` table has row level security,
  and no `public` function is executable by `anon` but the seven listed
  exceptions, `get_shared_list(text)`, its overloads `(text,bigint)` and
  `(text,bigint,jsonb)`, `get_shared_list_preview(text)`,
  `get_item_preview(uuid,text)`,
  `create_purchase_request(uuid,text,jsonb)` and `get_homebrew_item(uuid)`
  (read with
  `has_function_privilege`, which a probe function left to `PUBLIC` proves;
  Supabase's default privileges grant it on every new function, so a
  migration revokes it), and every `public` view is `security_invoker`
  (a view otherwise reads as its owner, past row level security; a probe
  view proves it both ways). `delete-account.test.mjs` holds `delete_account()`:
  security definer with `search_path=public, pg_temp`, EXECUTE for
  `authenticated` and neither `anon` nor `PUBLIC`, the caller's own user
  removed and another kept, a call with no user id refused, `anon`
  refused; and `delete_account_requests()`: pinned the same way, at most 200
  of the caller's requests a call with their lines, another user's kept,
  the caller's lists, entries, shares, items and print sets kept, no user id
  (`28000`) and `anon` refused; and a case that seeds an account at three
  times every default limit, runs `analyze`, and deletes it by those calls
  and `delete_account()`, each under a 4 s statement timeout, logging the
  seed, the calls and the slowest, and `analyze`s again after the rollback;
  a second case on the same seed, with a tenth of the entries carrying both
  notes at 4000 characters, times the owner's reads as PostgREST builds them
  (every pending head, one list's 30 requests with their 300 lines, every
  list's head with its entries' identities, and fifty lists whole), each median
  of three under 4000 ms, the heads' JSON at most 6 000 000 bytes, and logs them.
  Its time is this host's; a miss in CI's `db` job is a `DEBT.md` entry with
  the CI figure, not a retry. `user-prefs.test.mjs` is `user_prefs`'s matrix: `authenticated`
  holds exactly SELECT, INSERT and UPDATE, `anon` nothing, and
  `service_role` SELECT and DELETE (the hosted E2E's admin client, by a
  grant: `auto_expose_new_tables = false` gives a new table's Data API
  roles only TRUNCATE, REFERENCES and TRIGGER by default, which the first
  migration revokes from `anon` and `authenticated`) and never INSERT or
  UPDATE - the test pins the whole set; a user
  inserts, reads, updates and upserts only its own row, cannot delete it,
  and touches none of another's; no user id reads and writes nothing; the
  shape and size checks refuse; the row goes with its user, through
  `delete_account()` too. `limits.test.mjs` holds the count limits: the
  eight defaults, no privilege for `anon` or `authenticated` on either table
  or on `effective_limit()`, an unknown key refused by name, an override
  that raises, lowers or (null) lifts the limit in the trigger and the
  default again once it is deleted, a 101st entry passing under an
  `entries_per_list` override of 200, one insert statement past the entry
  limit and one update statement that moves two entries into a list of 99
  refused with the limit as detail, a note edit passing on a list above a
  lowered entry limit, and `limits:set`'s database half
  (`setLimit`) in its four modes. `lists.test.mjs` is the lists matrix:
  the grants per role, a user's full access to its own lists and entries
  and none to another's, no user id and `anon` refused, the entry touch
  and limit triggers as five statement triggers, the revision and
  `updated_at` one step on every update and on every statement that
  changes entries (three inserted, all edited, two deleted, a move of two
  entries stepping both lists once; an update that matches nothing and a retried insert
  that inserts nothing stepping none), the field checks, the
  51st list and the 101st entry refused (one multi-row statement and a
  move between lists included), `reorder_list()`'s tolerant rule (another
  list's id, a repeated id and a null ignored, an entry not given kept
  after the given ones) and its refusals (not the owner, `anon`, a null
  order), and the rows going with their user. `realtime.test.mjs` holds
  Broadcast from the database with real WebSocket clients through the
  local gateway (`commitAs` commits, because the broadcast trigger is
  deferred to commit, and each case deletes its rows): a list update, a
  reorder of five entries (one revision step, one statement) and one
  `apply_list_writes` call of three writes
  each send one message per topic with the final revision, a share topic's
  payload holds only `revision` (plus Realtime's message `id`), a revoked
  share's topic gets nothing; a refused write and a rolled-back
  transaction send nothing, and so does a `create` that the lists limit
  refuses inside `apply_list_writes` after its insert queued the deferred
  event; a revoke sends `{ revision: null }` once and a
  list delete sends it to each active share's topic; the owner topic gets
  `{ list, revision, by }` on an update, an insert and a delete, `by` from
  the `x-dhloot-tab` request header or null for a malformed one or a
  header set in an earlier transaction on the same connection; `anon` and
  a signed-in user join a share topic, `anon` is refused a malformed one and
  every owner topic, another user is refused the owner topic; each case's
  clients leave when it ends; a client's own send on
  a private channel and a database send to a public channel are not
  delivered; the policies are gone after the reversal.
  `purchase-requests.test.mjs` holds the purchase requests: the table
  privileges and the four functions' definer, `search_path`, EXECUTE and
  result pinned, no direct write; `anon` and another user send through an
  active player or GM token, the row keeps the client's id, the audience,
  30 days to expiry unread and each entry's price, and the call answers nothing; a
  replay of the id on its share inserts nothing and passes the rate and the
  cap, on another share it gets the generic refusal; a null, malformed,
  unknown or stopped token gets that one refusal before the id is read;
  each bad-lines shape, a stale item, a GM-only item through a player token
  (stale, and stored with its price through a GM token), the `request_lines` override, the
  rate of 5 a minute per share and the pending cap of 10 are refused with
  their message and value; a send deletes nothing (the clean-up is
  `lifecycle.test.mjs`'s); two
  committed sends at a cap of 1 give one row, the second waiting on the
  advisory lock (read in `pg_stat_activity`); only the owner reads, applies
  or declines; an apply takes the stock by item (an entry re-added under a
  new id is found, a moved one and another user's are not), answers
  `short` and changes nothing over stock, clamps, deletes an entry taken
  whole and renumbers the positions; two committed applies on one list
  both succeed on the list lock; a decided or expired request is refused;
  the first apply or decline of an unread request caps it at 1 hour from
  then and a read one keeps its expiry; a request read 59 minutes ago is
  decided and one read 61 minutes ago refused as expired; an unread request
  is applied days after its send; ten unread requests 20 days old count
  against the cap;
  a line whose entry is deleted while its send waits in the request
  insert's foreign key check (the wait read in `pg_stat_activity`) keeps a
  null price; a list delete takes its requests; a send puts `{ list, by: null }` on the
  owner topic even with a tab header and nothing on a share topic, a
  decision `{ list, by }` with the header's tab and `{ request, status,
  partial }` on the request's own share topic only (the other share hears
  only an apply's revision), `partial: true` for a clamped apply, and nothing
  for a share stopped after the send; the function's header and grants keep
  the pin test.
  `lifecycle.test.mjs` holds the scheduled clean-up
  (`lifecycle_cleanup()`, the `pg_cron` job `dhloot-lifecycle`; `META.md`
  section 3), every case in one rolled-back transaction so that the hourly
  job sees no seed: the job's schedule, command and user; the reversal
  removes the job and the function and the migration brings them back; the
  requests whose expiry has passed, decided or not, go with their lines and
  the rest stay; a notice read more than an hour ago, or unread and made
  more than 30 days ago, goes and the rest stay; a link stopped 31 days ago goes only when its list and audience
  have a newer row (one stopped 29 days ago, the newest stopped one, the
  active one and one whose newer rows are of the other audience stay); a
  job run that ended 8 days ago goes and one of 6 days stays; a print set
  opened 90 days and 1 minute ago goes and one of 89 days stays; the answer's
  counts equal the rows deleted, and a second call answers zeros; no
  EXECUTE for `anon`, `authenticated` or `service_role` (`42501` for the
  first two), security invoker with its `search_path`; a send leaves every
  expired request in place.
  `list-shares.test.mjs` covers six roles: no
  token, a player link (no `gm_note` key anywhere), a GM link, the owner
  (idempotent create, stop twice, its stopped share read with
  `revoked_at` - the share panel's rule rests on it - a new link after a
  stop, no direct write), another user (no
  access, a read-only GM link, a copy with only its link's notes, counted
  against its own limits, refused signed out or under another user's list
  id) and a stopped link (null,
  no copy), with EXECUTE pinned per function; `get_shared_list(text,
  bigint)` answers `unchanged` at and above the list's revision, the
  projection below it and for a null one, the newer projection after a
  list edit and after an own item's edit named with the old revision, and
  null for a null, malformed, unknown or stopped token, with
  `get_shared_list(text)` unchanged; `get_shared_list(text, bigint, jsonb)`
  (the definer; the two older forms are security invoker) on a player and a
  GM link gives each homebrew entry a 32-hex `rev` and the official ones
  none, leaves out the snapshot that `p_have` names by that `rev` and keeps
  it for another `rev`, answers `unchanged` and null as the two-argument
  form, takes a `p_have` that is not an object or is over 64 KiB as `{}`,
  answers a null `p_have` as `get_shared_list(text)` (no `rev`), and leaves
  both older forms with no `rev`; `rev` changes after an item content edit,
  an `art` change, its source's edit and delete, its set card's edit, a
  named ref card added and deleted, and stays after an edit of a card the
  item does not name and of another item; the definitions of
  `homebrew_item_record` and `homebrew_snapshot_of` are pinned by their md5,
  so a change of the record raises `homebrew_item_rev`'s format number; a
  timed case measures four calls as `anon` on 300 linked records of about
  81 KB at three times the limits, with 300 cards in the owner's account,
  as server time including the conversion to text (`explain (analyze)` of
  `...::text`, median of three): `p_have = {}` under 1500 ms (half the
  hosted `anon` timeout of 3 s), every `rev` held under 300 ms, and the
  `unchanged` answer of the two- and three-argument forms under 50 ms each
  (on the hosted test project 1094 ms, measured 2026-10-22 in a seeded
  transaction that rolled back); its time is this host's, and a
  miss in CI's `db` job is a `DEBT.md` entry with the CI figure; the GM-only entries (a player link
  without them, their `hid` or a `gm_only` key, the rest numbered from 0; a
  GM link with `gm_only` on each entry; the whole projection after a mark
  named with the old revision; a player link's copy without them and a GM
  link's copy keeping the mark and the link).
  `legacy-move-dropped.test.mjs` holds the drop of the browser-list move: a
  signed-in call of the move function is refused as unknown (`42883`); the
  fingerprint column, its check and its index are gone; both limit
  functions stay definer with a fixed `search_path`, no caller EXECUTE and
  no guard; a list or entry past a limit is refused with the old setting
  on; the reversal restores the column, the index, the function and the
  guard (51 lists pass with the setting on), and the migration applies
  again. `list-writes.test.mjs` holds the batch write function
  `apply_list_writes()`, which applies the account write buffer in one
  call: EXECUTE pinned (invoker, `authenticated` only), no user id,
  `anon`, a null or non-array input and more than 200 writes refused;
  150 lists of 300 entries removed in one call under a 4 s statement
  timeout;
  each of the eight writes and the array order of a mixed call; another
  account's item linked by its id and an own one by its key; an entry
  holding a snapshot refused `22023` beside a write that lands; a
  `relink` keeping the entry's id, position, quantity, price and both
  notes; the GM-only mark stored by `update_entry` (one revision), `create`
  and `add`, false without the key, a patch key `hidden` and a null mark
  refused, and kept by a `relink`; another
  user's rows unchanged by a delete, an update or an insert into them; an
  `update`, `update_entry`, `reorder` or `add` of or into a row that is
  deleted or hidden by row level security answers `P0002` while the write
  beside it lands, a create under another user's list id `42501`, and a
  write with no id `22023`; a `reorder` with a stale entry set answered
  `ok` by the tolerant rule; the count limits per write with the key and
  the value, and a create over the entry limit refused whole, leaving no
  list; a refused or malformed write drops only itself; a `40001` fails the whole
  call; a call sent twice changes nothing more. `import-lists.test.mjs` holds
  `import_lists()`, a lists file imported in one transaction: EXECUTE
  pinned (invoker, `authenticated` only, the search path), `anon` and no
  user id refused; a null or non-array input, 1001 lists, a list that is not
  an object or has no `list` object, entries that are not an array and
  5001 entries refused with `22023` before the limit trigger; two lists
  inserted with their entries in order (positions, `official`, no
  `hb_item`) and the count answered, the same call again `0` with no row
  changed; another owner's list id `42501` with nothing inserted and that
  owner's rows unchanged; a second list of 101 entries `limit:
  entries_per_list` (`100`) with the first list absent, two lists for an
  owner of 49 `limit: lists_per_owner` (`50`), an `entries_per_list`
  override of 3 applied and one of 200 taking a list of 150 entries;
  `quantity` 0 and one record twice refused whole by the table, a homebrew
  entry whose key the caller does not hold refused whole with `23503`; a
  link to another account's item by its id and one to an own item by its
  key imported; `gm_only` stored from an official and a by-key homebrew
  entry and false without the key; three lists committed send three owner
  messages with each list's final revision, a refused call none; under a
  `lists_per_owner` override of 1000, 50 lists of 100 entries (after one
  untimed run) and then 1000 lists of 5 entries imported through `commitAs`,
  the account then holding 1000 lists and 5000 entries, both times, their
  ratio and the hosted estimate (ratio x 366 ms, the hosted server time of
  50 lists of 100 entries with statement triggers and the commit, 2026-09-30)
  logged, and only `ratio x 366 < 4000` (half the statement timeout)
  asserted.
  `import-homebrew.test.mjs` holds `import_homebrew()` and
  `move_homebrew_items()`: EXECUTE pinned (invoker, `authenticated` only,
  the search path), `anon` and no user id refused; a null array, an object
  for an array, a null flag, 101 sources, 1001 cards, 1001 items, a key
  twice and a row that is not an object refused with `22023` and nothing
  written; a first import with its counts and every row read back, a second
  one skipping every key with no row changed, an update rewriting the
  changed item and card whole with an unchanged held row left at its
  revision, a held source's names only with `names` and its sections merged
  with or without the flag, a merge past 30 sections refused by the table,
  a held card of another kind skipped, an unknown source on a card and an
  item, a section its source lacks and a section with no source refused
  with `22023`, 101 new items rolling back the call at the default limit and
  300 under an override of 300, a carriage return refused by the table, a
  key another owner holds taken as the caller's own; a move setting the
  source and the section, clearing it, a stale revision rolling back every
  item, another owner's item a conflict, a deleted source, another owner's
  source and a missing section `P0002`, a section with no source, an item
  twice, none and 1001 `22023`, 300 items in one call; one homebrew message
  per committed import and none for a refused one; the source read under a
  share lock, over two connections: a section change held open on the other
  makes the import wait (`55P03` under a 300 ms lock timeout), then the
  import refuses the gone section with no item written; and the worst cases
  committed and asserted under 8 s on the local stack: a first import of
  1000 items, an update import of the 1000 with 300 referenced from lists,
  a move of 300 referenced items (1070, 1022 and 334 ms on this host,
  2026-10-02).
  `homebrew.test.mjs` holds the author's homebrew (`homebrew_books`,
  `homebrew_cards`, `homebrew_items`): the grants (`authenticated` in full,
  `service_role` select and delete, `anon` nothing, row level security on);
  every new or
  re-created function pinned - its definer, its `search_path=public,
  pg_temp` and EXECUTE for `anon`, `authenticated` and `service_role` (the
  eight validators (`homebrew_ids_ok()` and `homebrew_card_valid()` among
  them) and `homebrew_snapshot_of()` for `authenticated` only, the
  trigger functions for nobody, `my_limit()` for `authenticated`,
  `get_shared_list()` for both, no new function for `service_role`);
  every case of `docs/fixtures/homebrew/` accepted or refused as
  `lib/homebrew.ts` does, every snapshot case written by
  `homebrew_snapshot_of()` with its cards as `recordOf()` writes it, the R7
  maximal snapshot under 32768 bytes, the key
  shape, a name with U+0007 refused by the table; another owner's rows
  unread, unchanged and
  undeleted and its source refused for an item; a repeated key per owner
  refused; the id, owner, key and creation time pinned with the revision and
  the edit time moved; the 21st source and the 101st item refused with the
  detail, an override followed and a null one lifting the limit;
  `my_limit()` 100, 20, an override, null, an unknown key `22023` and no
  user `28000`; an own item sent by key linked and a key the owner lacks or
  another owner's refused `23503`, another owner's item linked by its id,
  through a plain insert and `apply_list_writes`; the key and the source
  taken from the linked item and an unknown id refused; an item edit
  bumping each list that links it once, of any owner; a source rename and
  delete bumping the lists linking its items, the delete moving them to no
  source; an item delete removing every entry that links it, of any owner;
  the share projection filled from the live item, its source and section,
  with its `hid`, and an edit shown in the next read; a copy by the owner
  and by another user linking the same items; a user's delete taking its
  sources, items and every link to them in either order; one committed
  `homebrew` message per owner per transaction with the tab, none rolled
  back; `delete_homebrew_items()` pinned (invoker, `authenticated` only,
  the search path), deleting the caller's named items with their list
  entries and answering the count, leaving another account's id and an
  unknown id uncounted, answering 0 on a repeat, refusing null and 1001 ids
  with `22023` and nothing deleted, refused to `anon`, and deleting 300
  items linked from 150 lists of 300 entries of another account in six
  calls of 50 ids as the owner, each under a 4 s statement timeout, logging
  the median and the worst call, writing 45000 deleted notices
  to those lists. `docs/fixtures/homebrew/` holds the validators' shared cases
  for
  `lib/homebrew.test.ts` and this suite; it is not a public contract until
  R7d's file format.
  `homebrew-cards.test.mjs` holds the cards (`homebrew_cards`) and the
  relation keys: every case of `docs/fixtures/homebrew/cards.json` accepted
  or refused as `lib/homebrew.ts` does; an item naming itself in `craft` or
  `craft_from` refused by the table on insert and update; the maximal
  snapshot with its cards over 75000 and under 131072 bytes; another owner's
  cards unread, unchanged and undeleted and its
  source refused for a card; a repeated key refused; the id, owner, key,
  kind and creation time pinned with the revision and the edit time moved;
  the 101st card refused with the detail and an override followed; the
  lists linking an item naming a card bumped once by its insert, update and
  delete, of any owner, and no other list; a source's delete moving its
  cards to no source; the projection embedding the named own cards and
  dropping a deleted one, and another user's copy linking the item, whose
  read embeds them; the cards
  removed with their user; one homebrew message per owner per transaction
  for a card write; a card's book items (`items`): an update of them alone
  bumping no list and writing no notice while a text, a book-items-and-text
  and a `book_id` update do both, `import_homebrew` writing and replacing
  them (an own key refused), and the reversal stripping them.
  `homebrew-links.test.mjs` holds the live links and the change log
  (`20261007130000_homebrew_links.sql`), every seed in a rolled-back
  transaction: the conversion of stored rows (references and own-held
  frozen copies linked, the one copy with no holder deleted, two such
  copies stopping the migration with nothing changed, a live pending request
  moved to 30 days after its creation and an expired and a decided one kept,
  the `snapshot` column kept with every row null and a snapshot refused
  `23514`, the reversal giving
  back a frozen copy of another account's item and a reference to an own
  one); `get_homebrew_item()` (any item read signed out with its record,
  its related items and `mine` false; a valid record and never an owner, a
  source id, another time or another uuid; `updated_at` the latest edit of
  the item, its source and its named cards, outside the revision; `mine` for the author only; null for
  an unknown or a null id; the revision kept for an unchanged read and moved
  by a related item's edit; at most 1000 related items);
  `get_homebrew_items()` (each id that exists, in order, to a signed-in
  call; 1000 ids taken and 1001 refused; `anon` refused); the share
  projection of a link to another account (the snapshot from the item
  owner's source and cards, `hid` beside it; a GM-only link left out of a
  player link with its `hid`, marked on a GM link, and the author's edit
  still bumping the list and writing the notice); the notices (one `changed`
  row per list of another owner on an edit and none for the owner's own
  lists, a read row made unread again by the next change, `deleted` with
  the names and no `hid` on a delete, the list owner's select and delete
  and no insert or update); `mark_list_read()` (the list's unread rows
  read at `now()`, each unread request capped at 1 hour; another owner, no
  user id and `anon` refused); one `notice` message per list owner per
  transaction and none for a read; the touch triggers at 300 linking lists
  timed and asserted under 1 s on the local stack (an item edit 56-370 ms,
  a source rename 91-301 ms, a card edit 83-174 ms, an item delete 79-112
  ms over three runs on this host, 2026-10-07).
  `snapshot-drop.test.mjs` holds the drop of the null column
  `list_entries.snapshot` (`20261010120000_drop_list_entry_snapshot.sql`):
  the column and `list_entries_snapshot_null` absent; in a rolled-back
  transaction the reversal re-adds both, a snapshot is refused `23514`, and
  the migration applies again. `homebrew-links.test.mjs` and the case of
  `usage.test.mjs` that apply the links reversal apply this one first, and
  the pictures' reversal and the print sets' reversal before it.
  `homebrew-no-letter-tier.test.mjs` holds the data step of
  `20261231120000_homebrew_no_letter_tier.sql` in a rolled-back transaction: after the
  reversal, items of the tiers "A" and "C" and a weapon of tier "A" are stored; the migration
  clears the three keys, moves the revisions of the items and of the list that links the
  weapon, leaves a tier 2 row as it was, and a letter is refused `23514`.
  `homebrew-art.test.mjs` holds the own pictures
  (`20261014120000_homebrew_art.sql`), every seed in a rolled-back
  transaction but the lock case: the public bucket of 200 KB WebP and JPEG;
  the insert policy (a member's good name taken, a bad name and `anon`
  refused `42501`, the room of twice the item limit plus 5 counting only the
  caller's files, none without an item limit); `homebrew_items.art` (an own
  upload and a catalog basename taken; a missing file, another user's file,
  a 640 px file without its 160 px one and a released name refused
  `homebrew: art missing`; a bad shape `23514`; an update sending another
  account's `owner_id` refused with the row unchanged; an update that keeps
  the name checks nothing); with the two Vault secrets seeded, the release's
  two `DELETE` requests in `net.http_request_queue` with the address and the
  `apikey` header once no item names a file, at an item delete, a bulk
  delete of two items sharing a picture and `delete_account()`; nothing
  queued without the secrets; a failing `pg_net` call (a malformed address)
  refusing no write and stopping no part of `lifecycle_cleanup()`; the job
  (an unnamed file of 61 minutes queued, one of 59 minutes, a named one and
  `.emptyFolderPlaceholder` not; 2001 unnamed files queue 2000; the released
  names upserted and deleted after a day); the lock per name across two
  committed connections in both orders; the 3x population (45 000 items,
  90 000 files): an account deletion of 300 items with pictures queuing 600
  requests and a job run, timed and asserted under 3 s and 5 s (on this
  host, 2026-10-14: the account deletion 178-381 ms; the job run 1.4-1.5 s
  alone and 2.1-2.9 s inside `check:db`; the plan's target is 1 s); `img`
  beside the item in the three reads and no `img` key without a picture,
  the unchanged revision of an item without one, #70's
  share rules with pictures, one `changed` notice for a picture change; a
  print set keeping no file alive (another user's set of two items naming a
  picture: the art removed from both queues both deletes and the released
  name, and `get_print_set` then answers both entries without `img`); and
  no API role reaching the key, the released names, `art_delete` or the
  triggers.
  `link-previews.test.mjs` holds the preview host's two card reads
  (`20261014120200_link_previews.sql`), every seed in a rolled-back
  transaction: EXECUTE for `anon` and `authenticated`, the ICU collations;
  `get_item_preview` null for a null or unknown id, `22023` for a language
  that is not `ru` or `en` (null included), the drawn item keys, `img` and
  the set card equal to `get_homebrew_item`'s, each line's count equal to
  the one derived from its `related` and only its names, the ICU order
  equal to `localeCompare` in both languages, the 1200-byte cut with the
  count kept, at most 32768 bytes at 300 and 1000 related rows at the
  maxima, the same answer for anon, a third account and the owner;
  `get_shared_list_preview` null exactly when `get_shared_list` is, the
  name, the note cut to 1000 characters and the audience's count, no GM
  note, entry note or price, at most 4096 bytes with 300 entries.
  `print-sets.test.mjs` holds the print sets
  (`20261014120100_print_sets.sql`), every seed in a rolled-back
  transaction but the two-connection cases: EXECUTE for `authenticated`
  only, `anon` refused `42501`, a make with no user `28000` and a read
  null; no direct select, insert, update or delete of `print_sets`; each
  malformed sheet `22023` (not an array, empty, 181 entries, an unknown
  key, both or neither of `k` and `h`, not an object, a `k` with `hb_`, an
  uppercase `k` or uuid, `q` 1, 100, `"3"` and 2.5, a repeated `k` or `h`,
  over 16384 bytes); a 12-character id, the same sheet with its keys in
  another order the same id with `opened_at` moved, another order a new
  id, 180 entries of `h` with `q` 99 taken; a row 91 days old revived by
  the same sheet and read again; the limit at 1000 live sets with its
  detail, an expired set not counted, overrides of 3000 and null; the read
  in order (a `k` entry as stored, an `h` entry with `hid`, the record
  `get_homebrew_item` answers with a null field kept, `img` and `q`, a
  deleted item left out and counted in `missing`), no owner, digest, time
  or other uuid; null for a null, short, malformed, unknown and expired id;
  89 days 23 hours read and 90 days 1 minute not; `opened_at` moved by a
  read 2 days after it and not 1 hour after; the sets gone with
  `delete_account()`; two committed connections ordered by the per-account
  lock (the same sheet one row; two sheets at 999 live sets one id and one
  limit refusal); and 3000 expired sets of one account deleted in one run
  of the job.
  `usage.test.mjs` holds the
  usage report's database half (`tools/supabase/usage.mjs`): `collect` on
  seeded rows against a baseline taken in the same transaction (the sizes,
  every `public` table's rows, `auth_users` and the MAU estimate with users
  seeded at the month's first instant and one day before it), the Storage
  branch this stack has, the near-limit counts with the part above 100 % and
  a null limit that never counts, the homebrew items near and over their
  limit, the owners near and over a lowered print sets limit counting live
  sets only, an account of now counted in `new_accounts_24h` and one of 25 hours
  not, the picture bytes per account of the `homebrew-art` bucket only (60 MB in
  two files over the warn size, 60 MB in another bucket not), the `realtime.messages` rows of the last
  24 hours (one `realtime.send` raises the count by one), the clean-up
  watch (a request expired 3 hours ago, a share stopped 31 days ago with a
  newer row, a run that ended 8 days ago, a notice read 4 hours ago and one
  made 31 days ago unread each count as overdue, and the request of 1 hour,
  the share of 29 days, the run of 6 days, the notice read 2 hours ago and
  the one of 29 days do not; a print set opened 90 days and 3 hours ago
  counts and one of 90 days and 1 hour does not; a seeded failed run is the job's newest run; before the links migration a request decided 27 hours ago counts and one of 3 hours does not), `collect` in a `read only` transaction as
  production runs it, one snapshot row a day with the 400-day
  delete (`today` - 401 gone, `today` - 400 kept), the 28 days before today
  without today's row, and no privilege for `anon`, `authenticated` or
  `service_role` on `usage_snapshots`, with row level security on.
`reversibility.test.mjs`
  is the migration gate: every migration has a reversal of the same name in
  `supabase/reversals/` or the marker `-- additive` (refused over a `drop`,
  `rename` or type change), up-down-up leaves the `db dump` of `public`
  unchanged (with this project's `dhloot_` policies on `realtime.messages`,
  outside `public`, compared too), and the base check resets the database once, to the first
  migration (`supabase db reset --local --version`), then walks the rest
  in order: each reversible one's up then down must leave the schema its
  predecessor left, then it is applied again; an additive one is only
  applied. The walk must end in the schema `apply-pending.test.mjs` left,
  which that test proves equal to the CLI's own reset, so the database is left fully migrated for the files after it and a
  run resets three times whatever the migration count - the first
  migration has none below it and is proven by up-down-up alone. It proves
  itself on `tests/db/fixtures/`: `good` passes; `bad`, whose reversal
  forgets the schema, fails with the difference named (a forgotten index
  alone is invisible there, because dropping a table drops its indexes). CI
  runs it in the `db` job, which `deploy` needs. `apply-pending.test.mjs`
  proves the applier behind CI's `migrate-test` step
  (`tools/supabase/db.mjs`, `applyPending`): from a database reset to the
  first migration it applies the rest oldest first, and every history row
  reads `<version>_<name>.sql` as the CLI's own row does, and the schema it
  leaves equals the `db dump` taken after the CLI's reset, and its realtime
  policies equal the reset's; a history version
  no local file names is listed as foreign and applies nothing; over
  `tests/db/fixtures/pending/` a file whose second statement fails stops
  the run with its name, keeps neither its table nor its history row, and
  keeps the good file before it. It runs first and leaves every migration
  applied, with the CLI's history rows; only a failed run resets.
  `restore-drill.test.mjs` proves the restore drill's load
  (`tools/supabase/restore.mjs`, `restoreDump`) with the fake dumps
  in `tests/db/fixtures/restore-drill/`, written in the CLI's format and
  encrypted at run time to a generated key: a dump whose `auth.users` rows
  name a missing column fails with SQLSTATE `42703`, its report holds no
  fixture value, and it leaves every table and the `limit_defaults` seed
  as before (one transaction); the good dump loads after the truncate,
  every table matches the rows the dump holds, and `limit_defaults` holds
  the dump's values, not the seed's, and the sequence guard lifts the
  dump's low `setval` of `auth.refresh_tokens_id_seq` to the highest id,
  and the clean-up job is active after it; `withLifecyclePaused` pauses the
  job for its function and activates it again, also after a throw, leaves a
  job paused before the load paused after it, hands a failed resume to its
  handler and throws it only when there is none, keeps the load's error
  when the resume fails too, and a job name the database lacks changes
  nothing;
  after `resetLocal` no fixture row is left and the seed is back. It
  resets the database once more, which leaves it fully migrated for the
  files after it.
  `restore-prod.test.mjs` proves the production restore's core
  (`tools/supabase/restore-prod.mjs`, `restoreToTarget`) against a fake
  production: the local database seeded from
  `tests/db/fixtures/restore-prod/current.sql` and reached through the
  same libpq environment as a hosted target. The right ref restores
  `data.sql` after a safety backup whose two `.age` files decrypt to the
  seeded counts: every `public` table equals the dump, a user the backup
  lacks keeps the `auth` row and loses the lists, the backup's user takes
  the backup's email, and the refresh-token sequence, seeded at 80, stays
  at or above 80 although the dump sets it to 3; the safety backup, read back through
  `readSource`, undoes it with no session left; a wrong ref aborts with every
  table as seeded
  and the safety backup kept; no receipt, one 25 h old, one of other
  data, another newest migration or another host refuses before any
  safety backup, and so does a backup whose schema names a table the
  target lacks; `data-bad-column.sql` fails with SQLSTATE `42703`, rolls
  back and reports no fixture value; the clean-up job is active again after
  the restore and after the failed load; a failed resume after a good load
  is its own report line and the restore still passes. The nightly dump:
  the `--exclude` value of `backup.yml` equals `DUMP_EXCLUDES`, and the CLI
  binary's data dump of the seeded stack with the workflow's flags holds
  `auth.users` and no row of the excluded tables and no
  `refresh_tokens_id_seq`; a catalog read finds no foreign key from a kept
  `auth` or `public` relation to an excluded one. The safety backup holds
  no row of the session tables and no `refresh_tokens_id_seq`. A restore
  of `data-no-sessions.sql` (the nightly shape) signs the backup's user
  out (no session, token or MFA claim), keeps the later user's session and
  token, keeps the sequence at 80 and the `flow_state` row. An account of the
  backup that the target lacks is loaded and deleted again in the same
  transaction, with its list, its item and another reader's entry of that item
  (counted before the ref and after the load), and stays deleted after the undo;
  `bringBack` keeps it; a target with no account of the backup is a refusal
  before the safety backup; a dump row with the email of a later account stops
  with `23505` and changes nothing; and with two connections, a
  `delete_account()` that starts while the load holds its lock waits and then
  deletes the restored row. It also reads `main`'s source (the
  TTY check is its first statement, before the key) and proves that a
  failed `dumpDatabase` names neither the password nor the string. It
  resets the database five times.

The table immediately below is kept as a **record**, not a current list: it
describes the twenty suites that tested the deleted static root, and each
one's **fate** - `kept` (fs/node-only, survives as is or trimmed), `ported as
is` (re-pointed at `dist/`, same assertions), `rewritten` (same intent, new
implementation), or `re-homed` (its assertions now live in vitest
component/state tests, or in a `tests/app/` case) - decided in `plan.md`,
"Phase 5 - the testing pyramid, planned", decided 3, and settled by R0b's
audit and R0c's deletion. Every citation of `app.js:N` or `style.css:N` in
this file (here and below) refers to the file's state at its last commit
before deletion, `23c00a6^`: `git show 23c00a6^:app.js` (or `:style.css`,
`:index.html`) reads it.

### The old-app suites (deleted at R0c, `23c00a6`) - kept as a record

| Suite | Kind | Fate | Responsible for |
|---|---|---|---|
| `dataint` | data | kept | ids, numbering, required fields, cross-references, equipment fields, `print_rarity` (on every plain Many Worlds Tavern and Fitzgibbon's record only, a known rarity, never beside an alternate-table rarity), text hygiene, image and stub files, and (since art-tooling B3) an `og/*.jpg` orphan check mirroring the existing `img/*.webp` one, and (task 69) the row thumbnails: one `img/thumb/*.webp` per `img/*.webp`, no orphan, each a 160x160 lossy WebP read from its header; each `img/*.webp` a 640x640 lossy WebP; the errata table of the provenance and rights corrections (section "errata") |
| `derived` | data | kept, re-pointed at R0c | `data.json` / `catalog.csv` / `i/*.html` / `pages/*.html` (`tools/build-pages.js`) rebuilt and compared byte for byte against what `npm run data` (run immediately before, in the same `npm run check`) just wrote - the generator against its own output; neither file is committed, and `git ls-files` of `data.json`, `catalog.csv` and `.nojekyll` prints nothing; counts spelled out in the files `tests/derived.js`'s `COUNT_BEARING_FILES` array names; the source counts of `llms.txt` against the csv and the sums of the two READMEs' Sources tables; no en or em dash in `llms.txt`; `noindex` and the head (`headFacts`) read from `app/index.html` alone - before R0c this also compared it against the now-deleted root `index.html`'s head; the license notice, the credit of the Russian text, the not-affiliated line and the takedown contact in each of their copies; die vectors read from `app/src/lib/dice.ts`'s `DIE_ART` (before R0c: parsed out of `app.js`); the folded print vectors of `app/src/lib/cardVectors.ts` against `card/` (each shape's viewBox, paths and gradient lines against its color, magic and black-and-white files; the three unfolded pairs named and still different); per-source pins (Dread, Vault of Ages, frames, equipment); `deploy.needs` includes the structural `browser` matrix and `site`; `site` builds, runs both `check-site --dir` commands, installs with no script and uploads one artifact, with no secret, environment, permissions block or `if:`; `deploy` has no build step, downloads that artifact and unpacks it under `$RUNNER_TEMP` only, refuses a link and a host control file in it, and names one Pages artifact per attempt; `deploy-replay`'s steps equal `deploy`'s before its first secret, with no secret, environment or permissions block, and it is skipped only on `main`; the decisions registry - `docs/DECISIONS.md` equals `tools/decisions.js`'s render of `docs/decisions/`, every file validates against the template (names, headings, required fields, both-way supersession pointers, the caps on files dated 2026-09-26 or later), the template agrees with the tool, and every quoted `DECISIONS.md` citation resolves to a title (a citation wrapped onto the next line included), every cited `docs/decisions/` path exists, and a file dated 2026-09-26 or later carries no "none recorded" marker; the check's lint split (the typed half is `tsconfig.json`'s `include` and runs uncached; the untyped half and prettier use their caches under `node_modules/.cache/`); `scripts.check` runs its stages through `tools/check/run.mjs`, and CI's check step sets `CHECK_CACHE: 'off'`; "Dashed means drop": no `border` or `outline` declaration of a `.svelte` or `.css` file under `app/src` is dashed, `PrintCard.svelte`'s cut line excepted (DESIGN.md, "The Drop Rule"); "One measure": no `max-width` with a `ch` literal outside `tokens.css`, `PickRow.svelte`'s menu line excepted (DESIGN.md, "The Measure Rule"); a rest name is lowercase mid-sentence in `rud`, no damage term has ё (`rud` and the Russian dictionary), and no «фрейм» stands in `rud`, the Russian dictionary or `README.ru.md` (I18N.md, "Rules") |
| `parity` | migration | **deleted at R0c** (`23c00a6`) | was: the rewrite against the live app, the same script on both, differences reported - see "The rewrite against the app it replaces" below |
| `contracts` | contract | pure half kept; browser half ported to `tests/app/contracts.js` | golden fixtures: list encode and decode, both link variants, truncation, the equipment stat line in both languages, filter group key names against the docs, `data.json` top-level keys against `CONTRACTS.md` section 4, the `craft` of every `data.json` record is a list of known ids |
| `i18n` | source | **deleted at R0c**; superseded by a compile-time check | before R0c: dictionary parity in both directions, and no key the code asks for that is missing (`tests/i18n.js`, parsed out of `app.js`). Now: `app/src/lib/dict.ts`'s `Dict` type makes the same parity a `tsc`/`svelte-check` error in both directions - part of `npm run check`, not a separate suite. The one thing lost: the informational dead-key report (`I18N.md`) |
| `craft` | feature | trimmed to sections 1 and 6; sections 2-5 re-homed: `record.test.ts`, `share.test.ts`, `derived` | data invariants and the share stubs (kept); upgrade chains rendering and copying (re-homed) |
| `notes` | feature | **audited (R0b.1).** Covered already: `listPage.test.ts:112,290,298,318,544,560,562,565,570,574,581,603,614,656`, `state/lists.test.ts:305,325,333`, `lib/lists.test.ts:46,54,58,66,143,153,159`, `listLink.test.ts:39,41,51,60,94`, `sharedListPage.test.ts:134,166,257,273,299,301,335`, `share.test.ts:239,283`, `tests/app/states.js:385`, and the note text frozen in `tests/app/snapshots/_lists_a_noted.txt:59`/`_lists_a_note_opened.txt:44-45`. Ported (R0b.2, landed): the note-field group - the 3-line resting floor, a neighbor box not growing with its sibling, the real 320px ceiling with the text scrolling past it, and the shrink-back - plus the clear cross's `:has(:placeholder-shown)` visibility, both folded into `tests/app/states.js` case 13 (`noteTextareaHeight`, `tests/app/states.js:397-440`). Dropped: the toast's stale `display:none` rule (`Toast.svelte:65` is a popover now, the specificity clash it guarded cannot recur); `noteH` in prefs (no such key exists) | two notes: writing, copying, both links, migrating a v1 list, a v1 link, note field height |
| `lists2` | feature | **audited (R0b.1).** Covered already: `listPage.test.ts:222,388,424,449,487,557` (storage warning, empty roll field, batch actions, price modes/suggestion, reorder; full line map: `plan.md`, "R0b planned"), `listsPage.test.ts:93,101,171,178,190,217`, `sharedListPage.test.ts:106,166,186,213,232,257,272,305,335`, `state/lists.test.ts:305,325,333,341,351,370`, `lib/lists.test.ts:66,143,153,159`, `money.test.ts:20,29,55,105,168,222`, `numField.test.ts:56`, `share.test.ts:50,248,252,283`, `record.test.ts:187,402,412,421,428,442`, `tables.test.ts:182,284,556,920` (row carries its own roll number, selection, filter reset, select-all; full map: `plan.md`), `facets.test.ts:54,66,230`, `tests/app/contracts.js:89,117,186`, `tests/derived.js:200`. Ported this batch (jsdom): `[data-goldhint]` is a `<span>` mirroring `title`, not a button (`listPage.test.ts:293`); the storage notice sits under the heading and above the rows on both `storedList`/`sharedList` routes (`listPage.test.ts:231`); the batch bar holds exactly two buttons with no percentage widget (`listPage.test.ts:437`). Ported (R0b.2, landed): a real HTML5 drag reorder (`tests/app/states.js:539`, case 17 `dragReorder`), the open note area and roll panel surviving a select-all and a money-mode re-render (`tests/app/states.js:600`, case 18 `foldedDetailsSurviveRerender`), and the money-help box's measured width plus the pressed picker button's computed color (`tests/app/states.js:729`, case 22 `moneyHelpAndPressedPicker`). Dropped: `[data-move]`/`.alttable` (markup the rewrite never had); the exact real-data counts 119/59/120 (`tests/app/contracts.js:186` pins the same invariant table-agnostically; `tests/derived.js` pins the dataset sizes); "row numbering is not recomputed under a filter" folded into `data.test.ts`'s real-data guard instead (see `eqtest` below) | list page: reorder, position entry, list search, storage warning, batch actions, upgrade steps, price modes, price suggestion, empty roll field, taking a shared list, per-list roll, kind filter |
| `select` | feature | **audited (R0b.1).** Covered already: `tables.test.ts:285,294,303,313,340,346,373,384,390,400,410,426`, `searchPage.test.ts:121,172`, `lists.test.ts:77,90,105,212,221,248`, `record.test.ts:448,471`, `state/app.test.ts:745,768,782`, `share.test.ts:189`; the two `elementFromPoint` hit-tests are covered *better* by `tests/app/states.js:54,68,86` (a trusted click through the real sticky stack, not a synthetic probe). Ported (R0b.2, landed): the selection bar pinned to the bottom of the viewport at 1000x900, and its buttons not spilling at 360, in `tests/app/states.js:511` (case 16 `selectionBarGeometry`). Dropped: `[data-act="collect"]`/`.row-add` (markup the rewrite never emitted); "an existing-list chip from inside a modal adds the record" (covered by composition - `lists.test.ts:248` proves it is the same `AddToList`, `:90` proves that control adds) | selection, batch add and copy, select all, reset on navigation, card and modal |
| `flows` | feature | **audited (R0b.1).** Covered already: `tables.test.ts:479,649`, `record.test.ts:200,448,471`, `listPage.test.ts:112,118,198`, `state/app.test.ts:552,560`, `sharedListPage.test.ts:106,273`, `share.test.ts:69,93,127,145` - the clipboard half stricter than the legacy suite: `share.test.ts:69` is a parameterised golden over `docs/fixtures/share/records.json`, captured from the live app char-for-char - `std.test.ts:120,130`, `lists.test.ts:248`. Ported this batch: `w118`'s beastform shape (a 5+ line attached block with its own stat line) added to `docs/fixtures/share/records.json` via `tools/capture-share-fixture.mjs`, which `share.test.ts:69`'s golden now names alongside the original eight. **Two divergences lived here; both fixed in R0b.4, and both now guarded again.** (1) A referenced card's `\n` -> `<br>` line breaks and its `daggerheart.su` outbound link - `app.js:886-896`'s `refHTML` writes both - are restored in `RecordCard.svelte`'s refs block as real text nodes (not `{@html}`) split on the line break, plus an `<a>` whose subdomain follows the language on screen (`r.url` in Russian, `r.url.replace('//ru.', '//en.')` in English, `app.js:882-883`). `record.test.ts` now asserts both: the split text nodes around the `<br>`, and the link's href in each language. Both still sit inside a `<details>` closed by default (`FEATURES.md`, "Records"), so a pixel diff cannot see them, but the structural goldens are not blind to both: `d.controls()` (`tests/app/driver.js:171-182`) filters on `offsetParent`, which does distinguish a properly-hidden closed panel from one that only looks closed - that is how a rendering bug in this very batch (the restored link staying hit-testable with the card closed until `RecordCard.svelte` gained style.css:400's own `.refs details:not([open])>*:not(summary){display:none}` rule) was found comparing `_roll_wondrous_pinned.txt`'s `controls` section, corrected in `acef2a8`. The `<br>` line breaks and the link's own text are still a golden blind spot (`d.controls()` reads only `button, a[href], input, select, textarea`, and the accessibility tree's own snapshot never opens a closed `<details>` to read its `<p>`) - `record.test.ts` is the only guard for those two. (2) A frame-armor record's copy text keeping the tier word the live app dropped was tracked as a divergence; the owner's decision ("print the tier on frame equipment") settled it instead of restoring the old app's behavior. `app/src/lib/share.ts`'s `eqLine(...)` call no longer passes `noTier: isFrameRecord(it)` - the tier now prints on every stat line it builds, frame or not. `docs/fixtures/share/records.json` was recaptured with `tools/capture-share-fixture.mjs` (only `f33`'s `ru`/`en` full text changed, gaining the tier word - "Броня · Ранг 1 · ..." / "Armor · Tier 1 · ...") and `share.test.ts`'s golden loop covers all nine ids including it. Dropped: nothing else | modal, list address, clipboard, copying a whole roll |
| `eqtest` | feature | **audited (R0b.1).** Covered already: `data.test.ts:140` (the same real-data `it()` named under "Ported" below - eqtest has no pre-existing data.test.ts coverage of its own, only this batch's), `facets.test.ts:54,66,75,107,166,180,230`, `filters.test.ts:23,82,90,103,143,179,185,196,215`, `label.test.ts:126`, `i18n.test.ts:52,74,80`, `tables.test.ts:507,535,556,681,712` (filter panel draws, narrows on a chip, resets, equipment-table grouping, facet fields; full map: `plan.md`), `share.test.ts:67,93`, `tests/app/hues.js:99`. Ported this batch (jsdom): the real-data guards nothing else made - the 73/69 secondary/armor split, 381 unique English names, 11 Wondrous stat-blocked records, the `core:phy core:mag hnf:phy hnf:mag` book order, `firstT1[0] === 'Broadsword'`, Wondrous = 119 rows, and a filtered Wondrous subset's roll numbers are scattered rather than recomputed to 1..N (`FEATURES.md`, "Tables and search") - one `it()` in `data.test.ts:140`; the filter<->address loop after arriving by a filter link - a further pick does not reopen a folded panel, and a pill dropped while folded is not snapped back to what the link said (`tables.test.ts:791`); reset and the copy-link button hidden while the filter is empty, reachable with the panel folded (`tables.test.ts:565`). Ported (R0b.2, landed): `.rstats` is one tone across weapon/secondary/armor (`tests/app/hues.js:141`). Dropped: the `scrollY > 100` smooth-scroll assertion (the app's own half is covered at `tables.test.ts:856,1018`; the rest is a test of Chrome); the old chip strip above search (markup the rewrite never emitted) | equipment: class, order, filters, filter links, anchors, colors, copying, all sources |
| `print` | feature | **audited (R0b.1), ported whole - landed (R0b.3).** `tests/print.js` entire, transposed onto `fresh()` and the moved driver (`tests/app/driver.js`) as `tests/app/print.js`, plus `tests/parity/specs.js`'s `sheetCounts`/`cardFit`/`printMedia`/`copiedPrintLink`, which die with the harness and are measured nowhere else. `dist/` renders no `[data-act]` anywhere (checked live before the port); the color/black-and-white and "back" controls are gripped by name instead, the fallback `tests/parity/specs.js` already used for the same buttons. On this Windows host, 2026-09-16, the longest-text set's ladder never reaches past the font step - ubuntu CI reaches the art rung on the same route (`print` suite, CI run 35130947774, green on `98ddf52`); a local result is advisory and may legitimately fail a cell CI passes (`CLAUDE.md`). The font-step check stayed; a host-independent rung invariant (if some card's `--pcpad` sits at its own floor, some card's art is hidden) was added beside it so the end of the ladder is still checked wherever it is actually reached. Since print sets (2026-10-14) every sheet opens at `#/p/<id>`: the suite makes each sheet through the fake with `openPrint` (`tests/app/lib.js`) as `gm2`, which has no print layout of its own, and a case that reloads opens one of the 13 seeded sets of `gm4` (`app/src/ports/fake-cloud-seed.ts`, `PRINT_SETS` in `tests/app/lib.js`), because a reload empties the fake. The structural goldens carry the print states on those seeded sets as `gm2` - `#/p/set-twocards` and its black-and-white, compact and compact black-and-white twins, `#/p/set-counted1` (the counted card), the nine-card sheet and the long-text sheet with their three twins each, the ten-card two-sheet state and its compact twin, `#/p/set-maxcards` (the cap: 180 cards on twenty sheets, no note), Dragon's Vault's own worst-case sheet (Frostwyrd's longest rung, the One/Two-Handed grip mark, the Spellcast trait cell, two second strips (Ember, Steampowered Gauntlets) and the set line on both members) and its black-and-white twin, Vault of Ages Volume 4's worst-case sheet (the artifact weapon card, the three set members, a consumable artifact, a folded condition line, two lists) and its black-and-white twin - and the page's own states: signed out (`#/p/set-twocards`), a malformed id (`#/p/bad`), a gone set (`#/p/set-expired1 as gm2`), a deleted item's note (`#/p/set-missing1 as gm2`), nothing left to print (`#/p/set-allgone1 as gm2`), the retired page of an old long link (`#/print/ci1-q1`) and the three signed-out prompts (`#/i/ci1 ~ print signed out`, `#/tables ~ a row ticked, print signed out`, `#/lists/a ~ print signed out`) - as accessibility trees only (`tests/app/inventory.js`) - a tree says nothing about millimeters | sheet grid, card size against the design, versatile weapons, dice by class, armor, black and white, art edges, text fitting, short black-and-white text growing to its cap, the compact 4x4 sheet in either layout, entry points |
| `noart` | feature | **audited (R0b.1).** Covered already: `record.test.ts:249,254,257,304,364`, `printPage.test.ts:226`, `ports.test.ts:215,230`, `tests/app/states.js:330`. Ported this batch (jsdom): no copy-image button for a record with no art at all (`record.test.ts:307`); the broken-art memory survives a navigation away and back (`record.test.ts:319`). **The real-load-failure half was a divergence; fixed in R0b.4.** `RecordActions.svelte:105` now gates the copy-image button on `it.img && !app.artBroken(it.id)`, matching the live app's `hasImage(it)` (`app.js:1684`, used at `:2047`). `record.test.ts` covers the broken-art side beside the existing no-art test, and `tests/app/states.js` case 11 (`brokenArtPath`) gained the real-browser assertion that the button is gone once the picture's own request is aborted. Dropped: the `noart` placeholder class (`desc.ts:109-119` returns only `NO_ART`, no such class exists); `send()` passes a file where there is art, so "share attaches no file" is no longer an impossible case - it is covered by `record.test.ts`'s "attaches no file for a record with no art" and "attaches the picture where there is art" cases; the table-row placeholder (`RowMain.svelte:60` calls the same `artSrc`, duplicative of `record.test.ts`) | records without artwork, and artwork that fails to load |
| `behave` | journey | **audited (R0b.1).** Covered already: `roll.test.ts:57,62,83,167`, `std.test.ts:51,87,94,100,110,120,130`, `alt.test.ts:143,150,165`, `searchPage.test.ts:162,208,235,245`, `shell.test.ts:39,49,69,76,83,191`, `state/app.test.ts:144,152,162,196,202,218,768,864,887`, `ports.test.ts:43,215`, `record.test.ts:169,297,304,341,364`, `share.test.ts:69,110`, `dice.test.ts:10,20,27`, `data.test.ts:87,91,247`, `sections.test.ts:125,137`, `lists.test.ts:231`, `listsPage.test.ts:107,190`, `tables.test.ts:214,649`, `tests/app/states.js:161`. Ported (R0b.2, landed): real history Back/Forward across a table and a section, in `tests/app/states.js:483` (case 15 `historyBackForward`) - `ports.test.ts:694,701` only proves `history.back()` was *called*, not what came back. Dropped: the `dhloot.prefs.v1` group (a removed feature - the rewrite writes only `dhloot.lang.v1`/`dhloot.home.v1`/`dhloot.warn.v1`/`dhloot.lists.v2`); tab counters (`TabBar.svelte:32-40` draws no counter element); the die's literal viewBox (`dice.test.ts:27` already pins it); "no pin control on a record" (`app.test.ts:44` already refuses a pinned non-section); "tables work with no storage" (`ports.test.ts:43` makes the throw structurally unreachable) | rolls, search, language, remembered and corrupt settings, starting section, navigation, copy and share, storage disabled |
| `qa` | regression | **audited (R0b.1).** Covered already: `sweep.js:137,316,324,332,341,356`, `numField.test.ts:12,22,36,48,101`, `roll.test.ts:115,132,139`, `shell.test.ts:31,39,49,174,218,233,249`, `std.test.ts:110`, `searchPage.test.ts:221`, `state/app.test.ts:864`, `tables.test.ts:488,585,663,829`, `listsPage.test.ts:171,190,217`, `lists.test.ts:147,236`, `listPage.test.ts:112,150,638`, `sharedListPage.test.ts:335`, `state/lists.test.ts:63,200,370`, `hash.test.ts:422`, `tests/app/contracts.js:75`, `tests/app/states.js:178,348`. Ported this batch: `scrollbar-gutter: stable` (`tokens.css:93`) asserted in `tests/derived.js:139`; `defer` on both built script tags in the file-URL smoke (retired 2026-09-24 with the IIFE build; `tools/smoke-http.mjs` now asserts the module entry); the og head facts pinned as absolute values, not only "the two heads agree" - the image is not a per-item photo, 1200x630, the file is on disk, `twitter:image === og:image`, `og:locale` - and every stub is `summary` with `og/<id>.jpg` (`tests/derived.js:150`). Ported (R0b.2, landed): tile geometry with `/img/*.webp` blocked at 360 (`tests/app/states.js:644`, case 19 `tileGeometryNoArt`); the storage notice under 140px tall at 320 (`tests/app/states.js:680`, case 20 `storageNoticeAt320`); a **button** keeping focus across a re-render (`tests/app/states.js:704`, case 21 `buttonFocusSurvivesRerender` - `tests/app/states.js:348` remains the *input* case, case 12). **The `.results` live region was a divergence; fixed in R0b.4.** `StdPanel.svelte`, `RollPanel.svelte` and `AltPanel.svelte` now emit `role="status" aria-live="polite"` on the results container, matching the six `app.js` sites (`app.js:2235, 2292, 2325, 2341, 2368, 2391`). `std.test.ts`, `roll.test.ts` and `alt.test.ts` each assert `role`/`aria-live` on that container. Dropped: the one-dash grep and the `baseUrl()` grep over `app.js` (source text R0c deletes; every user-visible range string is pinned positively elsewhere); the unreadable-address rewrite (deliberately superseded by B12.1 - `sharedListPage.test.ts:335`, `sweep.js:316`); the whole-document Cyrillic-in-EN-labels regex - `shell.test.ts:39-55` plus `sweep.js`'s per-page run is the substitute, recorded as a thin spot below | one case per defect from an external report: caret, focus, live regions, contrast, truncated link, two tabs, previews, keyboard |
| `states` | journey | superseded by `tests/parity/specs.js`'s `STATES`, then by `tests/app/states.js`; that inventory itself now lives in `tests/app/inventory.js` | states reachable only by clicking |
| `audit2` | sweep | ported as is | every address, at four widths, in both languages |
| `craftmob` | layout | **audited (R0b.1), ported in five places - all landed.** Already ported (pre-dates R0b.1): the page-level sideways-scroll class at 360/390/768/1180 (`tests/app/sweep.js:255`). Landed (R0b.2): the four craft-heavy worst-case records `#/i/w65`, `#/i/w3`, `#/i/ci19`, `#/i/w2` (`tests/app/sweep.js:54-57`) plus `.craft, .rcraft, .dicebar, .numrow` in the clipped-text selector list with the spill/squeeze-under-60px/`.craft a` tap-height reads (`tests/app/sweep.js:282-303`); the selection-bar overflow at a narrow width (`tests/app/states.js:511`, case 16 `selectionBarGeometry`); the standalone share stub `i/w3.html` at 320/390 (`tests/stub.js`); a selected tile's own fill (`tests/app/hues.js:159`). Thin spots recorded below: the `@media (hover:hover)` guard, and the 320px width | narrow screens, touch highlight, selection bar overflow |
| `typo` | layout | ported as is; `tests/app/typo.js` is in fact stricter than this - its `EXPECTED` set turns "control not found" into a failure the live suite used to swallow | three fonts (the serif on headings and record names alone) and one size scale, every page, both languages; four pages at a root size of 24 px at 360 and 1180 with no sideways scroll and no cut control; the check on every pressed switch and chip (gold and neutral, `/search`'s kind row included) on one center with its label at 360 and 1180; no cut heading, button, label, menu item, alert, status or toast at 1180 (The Whole Message Rule, its allow-list by selector) |
| `hues` | layout | rewritten (reads rendered badges, not injected spans) | badges that can share a list are told apart by hue |

### `tests/app/*` - the same real Chrome, against `dist-test/` (B12)

`tests/app/lib.js` serves `dist-test/` - the test build, the published app
plus the fake cloud, so every screen can be driven signed out and, with
`?as=<user>`, signed in ("Test layers", above) - and refuses to start when it
is missing or stale (`tests/app/serve.js`).

| Suite | Kind | Responsible for |
|---|---|---|
| `app/sweep` | sweep | every address `audit2` covers plus the routes only `app/states` reaches, at 360, 390, 768 and 1180 px in both languages and at 320 px in Russian; axe with `color-contrast` on every cell (RU only at 320/360/390/768, both languages at 1180); a focus-ring walk over six named addresses at 1180; eight pages signed in as gm1 (`#/tables/homebrew`, `#/tables/eq_weapon`, `#/search`, the axe's editor `#/homebrew/hb_emberaxeaaaaaaaa`, `#/lists`, `#/homebrew` and the two account-list pages `#/lists/<uuid(101)>` and `#/lists/<uuid(102)>`), three states of `#/homebrew` as gm1 that open a panel first (the import preview with an 80-code-point source name, `errors.json` refused, the bulk move with three ticked items and the selection bar, its region named), one of `#/lists` as gm1 (the lists import preview of `keys-only-v2.json`, its longest skip line), three as gm3 (the record pages `#/i/ci1`, `#/i/q1`, `#/i/voa4_t3d`) and `#/tables/homebrew` signed out; on every page at 768 and 1180 the header jobs on one row; at every width `#/tables/voa/tA` with the section's top at or below the header's bottom; the tables strip caps (300, 150 and 130 px) and the catalog head's caps (64, 140, 180 and 110 px), from 761 px read from the top of the group chips in the page head to the bottom of the tab slot under it; the print page's states and three drawn sheets (`set-twocards`, `set-missing1`, `set-clipped1` as gm2) at every width, the scaled sheet under 840 px included; on every page the thumb targets (DESIGN.md, "The Phone-First Rule"): `targets` of `tests/app/lib.js` hit-tests every visible pressable control, 44 px at 360 and 390 and 24 px or the WCAG 2.5.8 spacing at 768 and 1180, and each control under the floor outside `TARGET_ALLOW` (a link in running text: a block of 20 more characters that ends as a sentence, so a path line or a link after a label is measured; the skip link, a disabled control, a craft line's link) fails with its selector, name and size |
| `app/typo` | layout | `typo`, re-pointed at `dist/` |
| `app/hues` | layout | color read off rendered badges and the real roll button, not an injected span |
| `app/contracts` | contract | the browser half of `contracts`, re-pointed: an old list link (a plain, a packed and a stray-character `#/l/` address each draw «Страницы по этому адресу нет» with the address kept), every route fixture, the stat line, a share stub's subtitle against its record page's heading line (one record per table, both languages), filter group names, and the own items' values probed as gm1 (`homebrew` `kind`, `src`, `sect`; `eq_weapon` `src`) |
| `app/print` | feature | the deleted `tests/print.js`, transposed onto `dist/` and the moved driver: sheet grid, card size against the design (millimeters, not a tree), versatile weapons, dice by class, armor, black and white, art edges, text fitting, short black-and-white text growing to its cap without a spill (and color never growing), the compact sheet (44x63 mm cards, four to a row on A4, the grow cap and the color ceiling at 44 mm, the design measurements at 70%), entry points; plus the four print specs the deleted parity harness used to run (`sheetCounts`, `cardFit`, `printMedia`, `copiedPrintLink`) - the sheet's counts, the fit ladder's own written numbers at every width (each state's values at 768 and 375 equal to 1100's, under the sheet's screen scale), the sheet under print media, and the copied set link; `sheetCounts` and `cardFit` run over the seven compact states, `printMedia` over `TEN ~ compact` (`copiedPrintLink` runs no compact state); an English pass added at R0c (`sheetCounts`/`printMedia` stay Russian-only, a comment in the file says why); the folded vectors against their files (every `CardVector` of a sheet of every folded shape against the file drawn in its box at device pixel ratio 2, every channel within 8, color and black and white on both sheets); the editor's print view at the preview column's width against the sheet (size, text size in cqw within 0.1, `--pcpad`, picture band and clip verdict, for the axe, gm4's long source line and the clipped draft, whose sheet card says cut, in the four layouts); the whole catalog swept for a clip and for a rules text under its floor outside `UNDER_FLOOR` (four layouts, both languages); under print media the sheet's `main` on no named page and `#/i/q1` on the `plain` page with its 10 mm by 4 mm margin; the sheet in a phone window (360: one card per row, each `min(column, 420)` px wide and centered, no blank place drawn, «Лист 2 из 2» before the second sheet's cards, the dock and the footer after the notes; 768: no sideways scroll, each sheet scaled to the column with the A4 ratio, at 761, 768 and 800 px, for 2 and 20 sheets, the sub line 0 to 18 scaled px under the last sheet and the footer after it; at 1180 the paper size with no transform); the rules text from its base per sheet (4.0cqw, 4.6cqw compact) to its floor (2.6cqw, 3.7cqw compact), color never above its base; the source line alone on the bottom line in the whole width (no «Daggerheart»); a color card whose picture gave way drawing no mark rectangle over a `.pc-tag` or a `.pc-name` line rectangle (by more than 0.5 px), on the long set and on the RU compact `voa4_t4i-voa4_a3`, whose two cards go under the 3.7cqw floor with no spill; the `ul` marker of `voa2_a3` a black en dash; the platform face of `.pc-text` Source Sans 3 (CDP `CSS.getPlatformFontsForNode`); the tier word and every label at 4.5 pt and the rules text at its floor in `smallFields`; the sheet in print media equal at 360 and 1180 for `LONG`, `LONG ~ compact bw` and `TEN` (every element's box and inline style, and the PDF page count) |
| `app/states` | journey | the states only a trusted click, a real clipboard, a real second tab or a real network reaches: new list from the card/bar/modal, two Other frame values picked (fresh and live), `<dialog>` focus/Escape/return, copy text/image, a broken art path (a record card's picture, then a table row's thumbnail: the row asks for `img/thumb/w3.webp`, never `img/w3.webp`, and shows the kind glyph alone after the abort), focus surviving a keystroke, the note textarea's height (plus, R0b.2, the list note-field group's real CSS geometry), a roll's card `<img>` node replaced, real history Back/Forward, the selection bar pinned to the viewport at a narrow width, a real HTML5 drag reorder including a release just past a divider marking both rows at once, a `dragenter` crossing into a row's own child reporting `defaultPrevented`, the 2 px gold drop mark painted in a measured strip on the divider under a noted row - pixel probe via `pngjs`, at the end of the list and in the middle of it, that same row's redrawn mark on its open note box declaring no transition of its own and the base mark's `transition-property` excluding `box-shadow` - read with reduced motion briefly relaxed then restored, and a cancelled drag (dragend, no drop) leaving the order and the marks untouched, and a `dragover` on the list's own note refused (`defaultPrevented`, `dropEffect` `none`), the open note area and roll panel surviving a select-all and a money-mode re-render, tile geometry with art blocked, a button keeping focus across a re-render, the price switch with no «?» on the page plus the pressed picker's color, and (case 26) a touch-emulated viewport where the drag grip is hidden and a committed position both moves a row and announces it through a visually hidden live region, plus that same grip drawn again for a pointer that can hover, and (case 27) the add-to-list menu at 50 lists, at 1100 and 360 wide: no taller than 342 px, its search and «Новый список» inside the menu and the window, the rows scrolling on their own, the five lists holding the record first, and the new-list form started with the query, and (case 28) the minimal worker: a `dhloot-shell-v1` cache seeded from a site page before the app's first load, then the service worker ready, exactly one manifest link, at `./manifest.webmanifest`, the footer linking `pages/install.html`, `pages/privacy.html` and `pages/terms.html` in that order and each fetched with status 200, the page controlled after one reload, the seeded shell cache gone, the entry module in `dhloot-assets-v1`, and neither the document nor `data.js` in any cache; through CDP, `Page.getAppManifest` with no errors and `Page.getInstallabilityErrors` with no errors on a page in the browser's default context (an incognito context answers `in-incognito`) and, before the app loads there, on `pages/install.html` and `pages/en/install.html`, each with its manifest at the app root; (case 29) over the same served `dist-test/`, the four policy outputs (`privacy` and `terms`, in Russian and in English) draw their back links first and last, a heading and the contact address, and in Russian and in English the install guide's first and last children are back links (`../` on `pages/install.html`, `../../` on `pages/en/install.html`), the top one returns from `#/lists` to `#/lists`, and a direct visit opens the app root; (case 24) under reduced motion no animation left running and every transition and animation delay computed as `0s`; (case 30) at 1180x900 each toolbar button of the list note area and its «Очистить» take their own presses at their centers; (case 31) the focused card image's ring read from pixels - at least half of a 3px band inside each edge in the outline color - on the roll card face (`#/roll/wondrous`; the record page draws its picture as no control), whose bottom edge passes under the body's badges; (case 32) at 1180x900 the undo toast a removal inside the record dialog raises drawn inside the open dialog, the only `.toast` with a role, «Вернуть» focused, hit at its center and present in the CDP accessibility tree, its undo restoring the entry with the dialog still open and focus inside it, then after Escape the page's own toast focused and Enter restoring the entry, and a backdrop click still closing the dialog; (case 33) a drag whose own row another tab removes (a `playRemove` mid-drag): the next `dragover` refused (`defaultPrevented`, `dropEffect` `none`), no drag marks left, the release moving nothing, and after the detached grip's `dragend` a `dragenter` on the list note not prevented; (case 35) the test build's cloud on `#/roll/std`: `window.__dhlootFake.auth.session()` `null` without `?as=`, and with `?as=gm1` the seed's `gm1` id and email and `location.search` still `?as=gm1` after arrival, and `open()` with `?as=nobody` failing at once with `unknown user "nobody"`; (case 36) account preferences: as `gm1` in a browser set to English the page turns Russian, `dhloot.lang.v1` is rewritten `ru` and `dhloot.prefs.v1` holds the account's grid and print layout; as `gm2` (no row) the fake's row is seeded from this browser's five values and the page stays English; as `gm2` on `#/p/set-twocards`, a press of «Ч/б» leaves `dhloot.prefs.v1` and the fake's `prefs.load()` as they were, draws it pressed with no note under the bar, survives `d.go` to `#/lists` and back, and a reload draws color; (case 37) a signed-out selection's «Новый список» is the prompt with no provider button, its «Войти» opens `#/account`, «Войти через Google» comes back to `#/tables` with the row still ticked and the bar's menu open over the account's lists and «Новый список», and a second run that leaves `#/account` by a tab before signing in stays on `#/account` with nothing reopened; (case 39) `d.fake('auth.signOut')` on `gm1`'s account list replaces the address with `#/lists` and leaves no account list on screen; (case 40) a rename with no network: «Не сохранено» and «Повторить» in the sub, the edit kept, then online «Повторить» saves it into the fake; (case 41) deleting «Трофеи» on `gm1`'s index: the confirm names the links, the card goes, the toast has no «Вернуть»; (case 42) at 360x740 the sign-in prompt open in the record dialog's menu: the menu and its «Войти» inside `.modal-card` and the window, «Войти» reachable at its center; (case 43) as `gm1` on «Трофеи»: «Поделиться» makes `#/s/share-token-1` and `#/s/share-token-2`, «Скопировать» copies the first, its «Удалить ссылку» then «Создать ссылку» makes `#/s/share-token-3`, `d.go` to the deleted token draws «Список больше не доступен» with the address kept and to the new one «Трофеи» with «Это ваш список.»; back on the list the GM row's «Удалить ссылку» stays «Ссылка удалена» after the panel is folded and opened again, `d.fake('shares.list', ...)` holds no active GM link, «Создать ссылку» makes `#/s/share-token-4`, and nothing copied holds `#/l/`; (case 44) signed out on `#/s/player-token-1`: «Сохранить в мои списки», the prompt, «Войти», «Войти через Google» land on `#/lists/<uuid(5000)>` titled «Лавка кузнеца» with the players' note and no GM note, on the page and in the fake; (case 45) as `gm1` on `#/s/player-token-1`: «Обновлено 3 дня назад», then with the fake's Realtime off (`d.fake('setLive', false)`) an edit through `d.fake('lists.apply', ...)` shows with «Обновлено только что» after `d.shownAgain()`; (case 46) as `gm1` on `#/s/gm-token-1`, Realtime off: the link deleted through the fake draws «Список больше не доступен» after `d.shownAgain()`, the address kept; (case 52) signed out on `#/s/player-token-1` once `.said[data-live="live"]`: `d.fake('play', ...)` from another device draws «Лавка у моста», «Обновлено только что» and the status «Список обновлён» within 1 s with no shown-again signal, and as `gm1` on `#/s/gm-token-1` a delete through the fake draws «Список больше не доступен» within 1 s, the address kept; (case 53) as `gm1` on «Лавка кузнеца» once `.said[data-live="live"]`: another device's rename in the title within 1 s, then with Realtime off a second rename not drawn within 1 s and drawn after `d.shownAgain()`; (case 54) as `gm1` on «Лавка кузнеца» once `.said[data-live="live"]`: a purchase request made through `d.fake('request', ...)` draws «Новое в списке (1)» within 1 s, `#/lists` then says «1 запрос ждёт ответа», and with Realtime off a second request is not drawn within 1 s and is drawn after `d.shownAgain()` («2 запроса ждут ответа»); (case 55) signed out on `#/s/player-token-1`: «Сообщить, что беру» on a ticked row toasts «Запрос отправлен владельцу списка.» and keeps the row ticked with «Запрос отправлен» disabled, five times with «Снять выделение» and a new tick between sends, the `localStorage` and `sessionStorage` keys unchanged, and the sixth send in the minute toasts the rate text with the row kept; (case 56) as `gm1` on «Лавка кузнеца»: «Принять» on a request of ci1 x1 and cc1 x5 toasts «Запрос принят», folds «Решённые в этот раз (1)», removes the cc1 row and leaves ci1 at 1 in the fake; then signed out on `#/s/player-token-1`, a request applied on another device (`d.fake('decide', ...)`) draws cc1's «×2» within 1 s; (case 57) as `gm2`, «Всегда» chosen in the Display row, an add from `#/s/player-token-1`'s bar toasts «Добавлено в «Список второго ГМа». Владелец получил запрос.» and asks nothing; (case 58) as `gm1` on `#/lists`, «Пустой список» and «Лавка кузнеца» ticked and «Скачать JSON (2)» pressed: `d.download()` is `daggerheart-loot-lists-2026-10-01.json` of type `application/json`, its `format`, `version` 1 and `exported_at` `2026-10-01T12:00:00.000Z`, the two lists in index order, `ci1` at quantity 2 and 150 coins, `q1` with its player note, `money_mode` `coin` on «Лавка кузнеца», no `id` on a list, and both boxes still ticked; (case 59) as `gm1`, «Скачать мои данные (ZIP)» on `#/account` downloads `daggerheart-loot-data-2026-10-01.zip` of type `application/zip` starting `PK\x03\x04`, and that file uploaded to «Импорт из файла» on `#/lists` previews «Списков: 3» and «Импортировать (3)», as `docs/fixtures/import/data.zip` does; (case 60) as `gm1`, `example.json` imported: «Импортировано списков: 1», the first card «Лавка кузнеца» «изменён только что», and its page «3 позиции» with the rows `ci1`, `q1`, `q313` in that order, `ci1` at quantity 2 and 150; (case 61) as `gm1`, «Пустой список» and «Трофеи» ticked and «Удалить (2)»: the confirm names both, both cards go, the toast «Удалено списков: 2» has no «Вернуть», and after `d.hidden()` `d.fake('lists.list')` holds «Лавка кузнеца» alone (a reload re-seeds the fake); (case 62) nine account lists made through the fake for `gm1` (twelve cards with its three): two ticked, «порт» typed into «Найти список» leaves «Выбрано 1» and «Удалить (1)», the cleared query draws «Рынок» unticked, the bar's «Все» over «порт» gives «Выбрано: 2» and «Скачать JSON (2)», and at each step the checked pick boxes equal the summary's number; (case 63) as `gm3` at 360x800 and 1180x900, `#/i/q1` draws 7 rungs and «и ещё 12», a click opens 19 rungs with «свернуть» expanded and focused, each rung at least 26 px tall inside the card and no sideways scroll, `#/i/ci1` opens 15 links with the 120-code-point name inside the window, `#/i/voa4_t3d` draws 6 set names and «и ещё 1» and passes axe with the fold open; at 360x800 as `gm1` on `#/homebrew/sets` each tab chip and each card fold button is at least 24 px tall; at 960x720 as `gm1` the editor preview's «В список» opens its menu inside the `overflow-y: auto` `.preview`, its last item inside the preview after `scrollIntoView`, and axe finds nothing; (case 64) as `gm1` on «Лавка кузнеца» at 360x640, scrolled to the end, the row «Добавить свой предмет» pressed: `aria-expanded` true, «Название» inside the viewport and no sideways scroll; with the first row ticked and the page at its maximum scroll, the batch bar drawn and the center of «Добавить в список» hitting that button; a 120-character name added keeps the toast's «Изменить» inside 0..360 with focus still in «Название»; then at 1180x900 on an account list of `gm4`, a row note box opened by «Заметка» and resized by hand (pointerdown, 200px, pointerup) leaves the document on a fold and comes back at 200px on an unfold; (case 49) as `gm1` on «Лавка кузнеца» at 1180x900: ten ArrowUp presses on the first row's quantity and a 20-character list note typed key by key leave the sub on «Сохраняем...» and the fake unchanged, then after `d.writesSettled()` the sub says «Сохранено», `d.fake('writeCount')` rose by 1 and `d.fake('opCount')` by 2, and the fake holds the quantity + 10 and the whole note; three more keys and `d.hidden()` put the longer note in the fake within 1000 ms, before the 2 s window; (case 50) the account menu as `gm1` at 1180x900: a press on the header control opens «Аккаунт», «Выйти» in order with the first focused, Escape closes it and focuses the control, «Аккаунт» lands on `#/account` with the menu closed, the job «Списки» lands on `#/lists` and the job «Хоумбрю» on `#/homebrew` with the focus kept, and «Выйти» on «Лавка кузнеца» lands on `#/lists` with «Вы вышли из аккаунта.» and the header «Войти»; at 360x800 the open menu inside the viewport, each item at least 44px tall, no sideways page scroll, and `#/account` with its starting-section select inside the viewport and no sideways scroll. Cases 1, 2, 3, 23 and 27 open as `gm2` (a signed-out page makes no list); (case 68) as `gm1` with `?items=300` at 1180x900, three navigations from `#/lists` to `#/homebrew` until 300 rows are drawn and three keystrokes «9» in «Найти предмет» to the second frame after each (54 rows drawn), the medians at most 500 ms and 100 ms, printed; (case 73) signed out on `#/tables`, «Первоклассный Спальный Мешок» ticked and «Печать» pressed: the compact prompt «Войдите, чтобы печатать карточки.» replaces the bar's action row, «Отмена» brings it back, a second «Печать», «Войти» and «Войти через Google» end at `#/p/<12>` with one card of that record; (case 69) as `gm1` on «Лавка кузнеца», the row «Ещё»'s «Скрыть от игроков» pressed: at 1180x900 the row's «Заметка» and «Ещё» each at least 24 px tall, at 360x640 a 120-character own item's row with note, eye and cross 44 px wide on the meta box's line inside 0..360, «Скрыть от игроков (2)» inside 0..360, nothing sideways; (case 77) at 360 and 1180 on `#/s/player-token-1`, a players' note written on ci1 (x2) as another device would, ticked: a shared row's select box ends at the row's inner bottom, the checkbox sits on the main line, and a press low in the tick column unticks the row; (case 78) as `gm1` on `#/i/cm26`, the longest catalog name: at 360x740 the `h1` inside 0..360, nothing sideways, two presses of «Сохранить себе» in «Ещё» and the second toast «... (2)» with its «Изменить» inside 0..360, and at 1180x900 the menu under «Ещё», inside the window; (case 83) the first-screen rule: one inventory state per route family at 360x640 and 1180x720, in Russian and in English, the top of the first `[data-primary]` with a height at scroll 0 logged against 40% of the viewport height, each exception by its number (`FIRST_SCREEN`), and at 320x640 and 640x360 the same top above any bar on the window's bottom ( the search with a kind picked at 1180x720 only; the owner's list pages at 768x1024 and 900x720 too, the `mid` rows; the signed-out account), and a page with no such element failing; (case 84) at 1180x720 the filter column stuck under the header ends above the selection bar, its last chip too; (case 85) at 640x360 the shared page's bar at most 45% of the height; (case 86) at 360x640 on `#/tables/eq_weapon`, read from `.topbar`'s rect: a scroll to 800 leaves the header out of the window, 20 px up returns it with the page height unchanged, 5 px up does not, scroll 0 shows it with `[data-primary]` where it was, `page.focus` on the language button draws it at top 0 and hits the button at its center, a trusted click on a job link then a scroll down hides it again, a real Shift+Tab into the header from the search field shows it, and it stays through a scroll under a focused search field, «Ещё», the filter sheet and a row's dialog, each followed by a hide once the holder is gone; a `d.go`, Back, Forward, a reload, a linked section within 40 px under it, `#/i/nope` at its maximum scroll all show it; print computes `display: none` and returns it as it was; `transition-duration` `0.2s` and the hide's `transitionend` with reduced motion relaxed once the header is back at scroll 0, `0s` once restored; at 1180x720 it never moves; (case 87) 30 Shift+Tab presses from row 120 of `#/tables/eq_weapon` at 360x640 and 1180x720, no stop above the header bottom or under another element, the count printed, and `scroll-padding-top` equal to the header's `offsetHeight` at 320 (EN, the wrapped brand row, 152 px), 360, 768 and 1180 px; (case 88) the action row on `#/i/ci1`, signed out and as `gm3`, and the author's own item, RU and EN, at 360x640, 320x568 and 1180x720: every control inside the window and uncut, one line of three controls up to 760 px, one gold primary, «Ещё» opening a menu inside the window with 44 px items at 360; the dialog over `#/tables/eq_weapon` at 360x640, 640x360 and 1180x720: the dock at the card's bottom at every height up to 760 px, at most 0.45 of the height, «Ещё» up from the dock and down from the row below 481 px, inside the card and the window, a copy's toast leaving the dock; at 360x640 a sign-in prompt leaving «Ещё»'s menu 8 px under the button, and the chevron of a rule card on `#/i/mw9`; 150 lists at 360x640: the add menu scrolling inside the window with its search and «Новый список» in view; (case 89) the roll page layout: the head on one line at 761 px, the read-only `h1`, the picker row (the picker first, «Ещё» last and holding still across modes, 8 px under the header, two lines at most with no word cut, the one picker face of the tables and «Хоумбрю») and the results line of «Строка N», on Core rules «Свой бросок», and «Настроить» (one line at 320 px, «Настроить · 2» lit) at 760, 390, 360 and 320 px, the mode sheet's eighteen links and Escape, «Ещё» and its focus, the dice in two rows, the row face at 600 and 640 px, and in a 641 px results column (720 px) the lone result's 300 px picture and the tall faces of two, the longest part on the pickers, and at 320 and 360 px the longest title of «Проклятые предметы» and of Many Worlds Tavern with no word broken; (case 90) a result's row at 360x640 and 1180x720: three labeled controls (two up to 760 px) in the foot of the plate, «Ещё» and the add menu inside the window, 150 lists, the menu under the header with motion on, and the dialog over the result opening its own add menu; (case 91) the `#/homebrew` head from 320 to 1180 px: the read-only `h1`, the picker row, «Ещё» with its focus, the tabs sheet, the one bar with the upward menu, the move sheet, 300 items; (case 92) the editor at 360 and 1180 px, RU and EN: the groups, no «?» and no star, the sticky bar, the preview sheet with its focus, the sticky column, the long title, the pairs from 1000 px, one message per field, the preview's actions in view at 1280x800, the dossier preview at 1600 and not at 1439, and the bar's link line at 320, 360 and 760 with its 44x44 copy button, scroll padding and toast; (case 93) the search page from 320 to 1180 px, RU and EN: the `h1` row with «Ещё» up to 760 px, the search row on one line with a box of at least 140 px (112 px at 320), again with a kind picked through the sheet, the page head, the kind chips on one row and «Выбрать» last from 761 px, a picked kind's count line at the end of the kind row, «Ещё» and the kind sheet with their focus, «Выбрать», the bar's «Все» over the found rows, «Снять выделение» back to «Выбрать», the 300 cap and its count line; (case 94) the account at 360 and 1180 px, RU and EN: no checkbox, the two print rows («Цвет печати», «Размер карты») inside the window, no «Вы вошли как», the two columns' tops at 1180, the delete confirm's list, its filled final button, the typed word and the focus both ways; (case 95) a badge is one box: each «Хоумбрю» badge of `#/i/ci1 as gm3` at 360 and 1180 px, RU and EN, one rect on its name's line and at least 2 px from the boxes of the lines around it, a grid tile's kind badge one rect inside its picture at 360, 390, 412 and 768 px, in and out of the selection mode, one line from 390 px (logged at 360), and a `/roll/std` result of ci1 with no «Core» badge, no relation line and no ladder whose name opens the page that draws them; (case 96) the table head holds still: every table of the picker as gm3 at 1180, 1050, 760 and 390 px, RU and EN, the title row, the chips in the head, the tab slot under it (`.page-below .tabslot`), the search row and the rows region at one Y per band and the chips at one X; (case 97) a roll fits the first screen by its count, the `ROLL_FIT` table beside `FIRST_SCREEN`: the names or the whole roll inside the window at 1180x720 and 1919x980, the row face in a results column under 641 px and at 360 px, the tall face of two results, a lone result 641 to 760 px wide with a 300 px picture; (case 102) the lists page from 320 to 1440 px, RU and EN, as gm1 and with 30 lists: no sideways scroll, the head row of the `h1`, the primary and «Ещё» (both 40 px up to 600 px) up to 760 px, the primary at the column edge from 761 px, one card height per grid row, a 120-character name wrapping inside its card, the bar at most 45% of 640x360 and at `main`'s edge at 1180 and 1440, the count red at the limit; (case 103) the add-to-list menu on `/i/ci1` and a `/roll/std` result at 360 and 1180, RU and EN: «Списки», the checked rows holding the record, 44 px and 36 px rows, inside the window and uncovered, Tab and Shift+Tab in DOM order to «Новый список», Escape back to the toggle; (case 104) the number stepper on `/roll/std`, `/roll/wondrous` and `/roll/alt` at 360, 390, 768 and 1180, RU and EN: the value centered within 1.5 px, «+» at the box's right edge, the box `min(480, column)` wide (the alt pair: its block), 46 px tall, and the price sheet's steppers and the list roll's field (768 and 1180 px) at their own size; (case 101) the page column on wide windows: twelve states (the roll pages, tables, search, the record page and dialog, the error page, `/homebrew`, the editor, `/account`, the print page) at 1366x768, 1920x1080 and 3840x2160 RU and 1920x1080 EN against a 1180x720 baseline: `main` is `min(1440, width - 32)` and centered, the brand and the footer on its left edge, no sideways scroll, the first-screen top within 2 px of the baseline, the dossier and the dialog at most 980 px, the editor form at most 720 px beside a 420 px preview (from 1440 px the preview takes the rest of the column), the account at most 1100 px, the print sheet unscaled, the roll pairs equal with equal gaps, the header height unchanged, a number box at most 480 px, the dossier, form and account on the column's left edge; at 360 and 700 px with the settings open the alt roll's two boxes fill their blocks; 1366x650 tops logged; (case 98) the compact row from 320 to 760 px as gm4 on `LIST_A ~ many`, RU and EN: a one-line row with its line at most 80 px, every quantity field 42x44 and hit at its center, nothing sideways; the Tab order body, field, next body, and after a press body, field, position, price, «Заметка», «Ещё», next body, the focus kept; ten ArrowUp keys one write and a focus none; no network: the number kept and «Не сохранено», «Повторить» saves it; at 761 px the full row with the same number, and at 1440 and 1920 px; a touch viewport: no grip, a typed position moves the row and the region says it; (case 99) search and filter on the owner's page at 360x640 and 1180x720: no search row at 7 entries, the row with «Выбрать» last at 14, the sheet with no link, «Расходники» lights «Фильтры · 1», «Показано 3 из 14», the numbers 9, 10, 11, no grip, a hidden tick leaves the count, «Все» ticks 3; at 1920 px the box no wider than `/search`'s; (case 100) the list head and bars at 360x640: the list «Ещё» inside the window with its seven items in order, the roll, the share panel and the notes from the head, no strip and no pill, one bar at most 45% of 640x360, the price sheet's foot in view at 360x480 and, with 14 ticks, the sheet centered at 1180x720 with the plate radius, «Снять выделение» back to «Выбрать», a `/s/` row unfolded and «Открыть карточку» opening the card; at 1920 px the bar on `main`'s left edge on both pages; (case 105) the list page layout on `LIST_A ~ many` and `#/s/player-token-1` at 768, 1000, 1180, 1920 and 2560 px, RU and EN: at 768 the compact head above the rows, and each row's controls under its body, from 1000 the head over the full column with one caption row, the quantity and the price with no box at rest with a mouse and with one on touch, at 1180 the controls inline, from 1920 a row text ending within 24 px of its quantity, `/s/` in one column with its row text at the row's edge, nothing sideways; (case 106) the Row Text and Field Measure rules: `#/search ~ searched`, `~ capped`, `#/tables/eq_weapon`, `wondrous`, `hnf_consumable`, `voa` and `#/s/player-token-1` at 1180x720, 1440x900 and 1920x1080, RU and EN: no text cap, no clamped box short of its row's edge, no cut inside a word, whole lines, a 1.55 line height, at most 16% of described rows clamped where 20 or more are described (`voa`, `/s/` and the `mt` weapon rows logged, the share of each state printed), the owner's «Фляга Путника» and «Мешок Собирателя» whole from 1440; the clamp 3, 3, 3, 2, 2, 2, 3, 3 lines and the line height at 360, 390, 600, 601, 768, 999, 1000 and 1180 px; the `/s/` tail monospace and not gold, the GM note box without gold; the search box at most 720 px with its next control within 16 px at 1920 on `/search`, the catalog, `/homebrew`, `/lists` and the list page; (case 107) the note switch in a real browser: a players' note typed, the switch to «Только для мастера» and back inside the store's quiet time, the text kept and still there after leaving the page and coming back; the price switch moving the example line; the requests panel folded on arrival, opened and folded by its head; (case 108) the toasts in a real browser at 360x640, RU and EN (DESIGN.md, "The Reading Time Rule"): a plain toast present at 3.5 s and gone by 4.6 s, an error at 5 and 6.5 s and gone by 7.6 s, a pointer on a plain toast holding it past 6 s and the toast gone 2 to 3.6 s after the pointer leaves, the list-limit toast with its email address present at 9 s, gone by 10.6 s and three lines or more at 360 RU, the page's toast above the selection bar, and the overlap of a toast with a roll result's open «Ещё» logged; (case 109) the thumb targets of the open layers the sweep does not open at 360x640, RU and EN (sheets, menus, the selection bars, the record dialog, the add-to-list popover, the account confirm, the editor's sheets and the list page's open states): `targets` of `tests/app/lib.js` finds no control under 44 px that its hit test does not prove (DESIGN.md, "The Phone-First Rule"), on the list page's selection mode, take control, price sheet, share panel, failed save and request folds, the change notices and the record pages' table link too; and the 24 px floor with its spacing at 1180x720 on the share panel, the failed save, the notices and the table link; (case 110) the empty plate on 16 plate states at 360 and 1180 px, RU and EN: a solid border on four sides, the Vault Wall ground, 16 px under the block above it, and the filter column on the plate's top (DESIGN.md, "Empty state", "The Drop Rule"); (case 111) the text measure (DESIGN.md, "The Measure Rule") at 360, 768, 1180, 1440 and 1920 px, RU and EN: every line-class block (the page leads of `/search`, `/homebrew`, `/roll/alt`, `/account`, the `/lists` sign-in lead, a plate's cause and hint, the error sentence) capped at 120ch of its own font, balanced, on one line where its one-line width fits its column and inside its column at 360; the sign-in button within 12 px of its lead at 1180 and 1920; the help panels, the `/s/` notes and the footer license with no line past 70ch and each box as wide as what it holds; the dossier text of `#/i/voa2_a3` at most 80ch; the list page's side-column notes as wide as the column; (case 112) the head order (DESIGN.md, "The Head Order Rule") on four roll routes, `#/tables/eq_weapon`, `eq_armor` and `wondrous`, `#/homebrew` and its Sources, Sets and Rules tabs as gm3, `#/lists` as gm4 and `#/search` at 1180x720, 1000x720, 900x720, 768x1024 and 360x640, RU and EN: the DOM order `h1`, links, help, «Ещё», primary from 1000 px and `h1`, help, «Ещё», primary, links from 761 to 999 px, no «Ещё» on `/roll/std` with nothing pinned, no control after the primary, the row's centers within 8 px and the reading order left to right, the pills alone on the row under the others in the mid band and their gap to the lead at least the gap above them on `/roll/alt`, the primary within 16 px of the column's edge at 1180 and 768 px, no check on the current mode link or a lit chip, each mode link and catalog group chip as wide on every route (the current one keeps its rest width), from 1000 px the homebrew pills on the same lines and top on every tab, the heading «Бросок», «Таблицы», «Хоумбрю» and visually hidden at 360, the roll pills at one left and top per language and size with the document title naming the lit mode, and the first content at most 410 px at 768x1024 and 288 px at 900x720 and 1180x720 (`/tables/*` at 900x720 at most 294 px, the named exception), logged at every size; (case 113) the die marks of `#/roll/alt` at 360x640 with «Настроить» open and 1180x720, RU and EN: two die labels, each with one `svg.dieicon` in an `aria-hidden` box with no text, the label's text the die's word, the mark in `--hope` or `--fear` and not `--gold`, its center within 1 px of the label's, and the Hope field named «Кость Надежды: Результат броска» / "Hope Die: Roll result"; (case 114) the print page head and dock on `#/p/set-emberaxe` as gm2 at 360x640, 390x844, 768x1024 and 1180x720, RU and EN: the back link and the `h1` in one row, from 761 px «Напечатать», the two switch groups and «Ссылка на набор» on one row, up to 760 px the two groups alone, the first sheet within 40% of the height (logged at 390 and 768; not read at 740x360), no sideways scroll, up to 760 px one card per row `min(column, 420)` px wide and centered, the dock with «Напечатать» and «Ещё» in view at scroll 0 and at the last card at 360x640, 390x844 and 740x360, `--pdock-h` and the page's scroll padding its height, «Ещё» opening up with «Ссылка на набор» and the `targets` floor (44 px) with the menu shut and open; «Лист 2 из 2» before the second sheet of `set-tencards` at 360 and 1180; (case 115) the face wait at 1180x720 on `set-longtext`: with the cache off and every `.woff2` held 1500 ms, «Напечатать» disabled while the sheet shows and enabled after, and the cards' written `.pc-text` sizes and `--pcpad` different from a warm open while held and equal to it after; with the `.woff2` requests aborted, the button enabled and no card's text spilling in the fallback face; (case 116) the focus after an in-app navigation at 360 and 1180 px, RU: a keyboard Enter on «Открыть таблицы» and «На главную» of the not-found page, «показать в таблице» on `#/i/ci1`, a roll result's name, a `/lists` card as gm1 and «Новый предмет» as gm3 leaves the focus on `#main`, and a mode link at 1180 px leaves it on the current link (rule 20); (case 117) one scrim: the record dialog, the catalog's filter sheet and the crop dialog draw the same `::backdrop` with no blur, and the crop dialog sits on the window's bottom with top corners only at 360x640 and is 560 px wide and centered with four corners at 1180x720; (case 118) the selection bar on `/lists` as gm1 with one tick: its bottom on the window's bottom at 1180x720 and 768x1024 at scroll 0 and at the page's end, the footer ending above it, and at 360x640 a toast raised from the record dialog's «Ещё» ending above the dialog's dock; every «Ещё» menu at 360x640 (the record dialog's dock at 640 and 440 px of height, the tables, search, roll, lists, list, homebrew item and print pages) opens inside the window or card less a 16 px gutter; (case 119) the record dialog's «Ещё» in the top layer at 1000x720, 1180x720 and 1920x950, signed out and as gm1, and in English at 1180x720: inside the window with a 16 px gutter, the card's `scrollTop` and the picture's top unchanged, Escape returning the focus to «Ещё»; (case 120) the add-to-list popover in the dialog over 12 lists at the same windows, RU and EN: its search field inside the window, the card unscrolled; with no list a short popover opening down; at 360x640 with the field focused and the window cut to 380 px the field stays inside it; (case 121) the filter column on `/tables/eq_weapon` and the editor preview of a 3000-character item: the bottom at or above the window's bottom less 16 px at page scroll 0 and 400, the last section reachable by the column's own scroll, a wheel at its end moving the page, and the sheet unchanged at 360x640; (case 122) a focus on each header control at 320, 360 and 1180 px, and on the first control of the editor's bar, the docks and the job bar, leaving `scrollY` as it was; (case 123) the record dialog's dock in view at 600x500, 760x560 and 700x481, the picture unchanged at 360x640, the dialog's toast above the dock at 740x360 and 360x460, the RU tabs inside the body at 320x568, and the crop dialog's «Готово» in the window at 740x360 with no scroll; (case 124) another device removing the ticked, focused row of a list of seven (the focus on the new third row's tick, the count following) and of a one-row list (the bar's clear control), at 360x640 and 1180x720, RU and EN; (case 125) Escape on the catalog, `/search`, `/lists` and a list at 360x640 and 1180x720: two ticks, the first Escape clearing them with the focus kept, the second leaving the mode with the focus on the select button; an open sheet or add-to-list menu taking the first Escape alone; an open settings panel of `/roll/std` and `/roll/alt` folding on Escape with the focus on its button; (case 126) a record's page link and a header job opening at `scrollY` 0 from 1139 px (360x720) and 929 px (1180x720), Back restoring the offset with the focus on the left record's row, and a filter pick keeping the page, and Back after a header job with the pane open at 1440 px restoring the rows' offset; (case 127) the position, price, quantity, note, take and new-list fields computing 16 px at 360x640, five price digits fitting, the 1180 sizes unchanged, and the row controls' and notes' left edge equal to the text column's at 768x1024 in both modes; (case 129) the one-row bar at 360, 359, 341 and 320 px and at 640x360 in RU and EN with the longest total in bags: at most 72 px, the main action and «Ещё» on one row with no control cut, the total whole in the cell from 360 px and the first, inert line of «Ещё» under it, «Снять выделение» last in «Ещё», «В список» signed out opening the prompt in the bar, and the request sent with its button disabled; (case 130) every option of the three picker roll pages at 360 and 390 px in RU and EN drawing its chosen part with no sideways cut and no third line; (case 131) the seven signed-out routes (`#/lists`, an account list address and `#/lists/nope`, `#/homebrew`, `#/homebrew/new`, `#/tables/homebrew`, `#/p/<id>`) at 320, 360, 768, 1180 and 1920 px in RU and EN drawing one sign-in plate each (one glyph, the route's lead, one «Войти», no error page, no «Открыть таблицы»), the same lead size, button height and text alignment on all seven, a 16 px gap above (18 px under a sub), the focus left where it was, Tab reaching «Войти» before the footer, «Войти» opening the account page, and the list route headed «Списки» in the page and the tab title (case 111 adds the lead and the button on one line at 1180 and 1920 px on three more routes); (case 108 f) no overlap between the toast and an open roll result's «Ещё» at 360x640, RU and EN; (case 132) the note group (DESIGN.md, "The Measure Rule") on `#/s/gm-token-1`, RU and EN, with the players note, the GM note and both on the lead line and on row ci1: at 1440 and 1000 px a pair shares its top with equal widths and heights and each text is at most 70ch, a lone note is wider than 70ch and at most 120ch, at 760 px the lead-line pair stacks, and no state scrolls sideways; (case 133) the owner row's notes and rail (DESIGN.md, "The Measure Rule") on `LIST_A ~ wide, row notes as gm4`, RU and EN, at 1440, 1180, 1000 and 800 px: every pair row of one width has the same arrangement (side by side at 1440, stacked at 800, by the group's width against two of 5/7 of 70ch and the gap between), equal widths, and equal heights side by side, each text at most 70ch, a lone note past 70ch and at most 120ch, the grip and the position cell from the row's inner top to its inner bottom, the position input on the main line, the notes at the text column, no sideways scroll; with row 2 ticked at 1180 px the tick column, the take line at the art's left edge and the notes at the text; on a touch viewport at 1180 px the grip `display: none`, the position cell first and full height, the notes at the text; (case 135) the host's 404 page at 360 px for `/i/nope` and `/en/nowhere/deep`: status 404, both halves, the line of a link that may work again, the four links 40 px tall, no sideways scroll and axe |
| `app/golden` | structural | one accessibility-tree-plus-controls text snapshot per state in `tests/app/inventory.js` (512 states, both languages, four shards), compared byte-for-byte against `tests/app/snapshots/*.txt` - a control gone, a heading moved or a label renamed is a line in `git diff`, not a percentage. Regenerate a golden only with `node tests/app/golden.js --update`; `.claude/hooks/edit-guard.mjs` refuses a hand edit. It says nothing about color, spacing, or which picture sits behind a correct `alt` - that stays `tests/app/sweep.js`'s alone since R0c deleted the pixel harness that used to also watch it. The text a same-shape sibling run folds to its first two and last two occurrences (rule A) and the tail of a name past 64 code points (rule B, `namelen`/`namehash`) are both blind past that boundary. Mostly that is `data.js` catalog text already owned by `tests/derived.js`, `tests/dataint.js` and the contract fixtures, **but not only**: retention is positional, so any node sharing a row's signature falls in the blind interior too. In `_tables_eq_weapon.txt` the five section headings survive, but the buttons of all five sections are one run of 465, so the section links and rows past the first two and the last two are elided, and a rename of one of those is owned by no other suite now that `tests/parity.js` is deleted. What still fails: any attribute value change, any node added or removed (the group total moves), a role or tree-shape change, and a name change in a kept position or in any group of five or fewer. What does **not** fail: a rename inside an elided interior, and a **reorder of two same-signature siblings both inside it** - swapping them leaves the file byte-identical. A node added in front of a run moves its window too: on 2026-10-22 the hidden `h1` name of an account list moved the save status and «только для мастера: N» of the `#/lists/<id>` goldens into the elided interior, and `listPage.test.ts` owns both texts now. |

### The golden format, and why

Rule A groups a node's children by a signature over role + attribute values +
child roles, names excluded, across the whole child list rather than by
consecutive run (a table row is a `checkbox` and a `button` at the same
depth, so run-detection would see runs of one). Rule B caps names at 64 code
points and hashes the whole name (fail-closed), appending `namelen`/
`namehash` only when it fires, so an uncapped line stays byte-identical to
the seed. Order is load-bearing: the sole-`StaticText` transform runs first,
then rule A's signatures, then elision, then rule B's cap. Why 64 and not 40:
40 saves about 0.2 MB more, but cuts the line below where a person can
identify the row from the diff - the seeded format was refused for an
unreadable diff, not for its byte count.

Measured over the real 105-file corpus: seeded 5,204,669 B / 40,361 section
lines; elision alone 3,142,681 -> 664,988 B on tree sections; the cap alone
2,040,411 -> 946,374 B on controls at an unchanged 12,829 lines; both applied
together, ~1,575,000 B / 24,346 lines; largest file 372 KB -> 89 KB. 14,720 of
40,361 lines carried a name over 64 characters, up to 1023 long - cap-only
leaves the line count at 27,532 (bytes, not churn, is what the cap buys).

`golden.js` shards four ways, mirroring the old parity matrix's own
`stateIdx % of !== n` interleave, which spreads the ~7 s `#/tables*` arrivals
across shards instead of piling them into one; a shard runs ~250 s, 2.4x
headroom under the 600 s cap. `--shard` suppresses neither the missing-golden
guard (per-state) nor the stale-file guard (against the whole inventory);
only `--only=` does - the mechanical half of the rule that an `--only=` probe
proves less than a full shard.

`page.accessibility.snapshot()` exists in the installed puppeteer (25.9.0);
two consecutive captures of one arrival were byte-identical on all seven
routes probed. Capture itself costs 12-120 ms; the arrival is ~1.2 s, and ~7 s
on `#/tables*` - why the shard interleave above exists, and why arrival, not
capture, is what a golden run actually pays for. Three serialized
accessibility-tree fields are per-run poison: `elementHandle`,
`backendNodeId`, `loaderId`; with the absolute url they were the
entire non-determinism left in the format. Since 2026-09-24 (`file://`
retired) the `url` is `http://127.0.0.1:<port>/...`, with a new port on every
run: `normUrl` cuts that origin and a leading `index.html`, so the app is its
hash and a site page its relative path. A probe reads computed values, not
matched rules (`cssRules` threw over `file://` before 2026-09-24, and the
probes kept the habit).

`NAME_FN` is `aria-labelledby` (the named elements' text) `|| aria-label ||
textContent || title`, the order a screen reader names a control in (a titled
button is named by its text, `d.click('Печать')`), with recurring
consequences: a table's select-all
cannot be gripped (no `aria-label`/`title` on the label); the own list's
select-all is gripped by its `aria-label` "Выбрать все", which
`tests/app/inventory.js` depends on; every row's own box
is named "Выбрано", so a second row needs `d.click(name, nth)`; a card's
accessible name has no spaces because the live markup had none between
`<b>`, the badge and the empty `<p>` - a Svelte template newline there would
change the inventory. `confirm()` blocks puppeteer; the driver auto-accepts
and records the message.

The controls section and the accessibility tree disagree about the same row
by design and must not be reconciled: matching one against the other matched
462 of 12,829 entries (`NAME_FN` has no inter-element spaces, carries the
roll number, keeps case; the accessibility name inserts spaces, omits the
number, reflects `text-transform`). That is the `Сообщество <i>любое</i>`
class the two instruments keep apart - why the controls section gets the
name cap only and keeps all 12,829 lines.

Chrome's interesting-only accessibility snapshot drops a listbox's option
rows (measured 2026-10-01 on the item picker): a golden of an open combobox
holds the listbox and no options, and its `why` says so. Read the options in
a component test instead.

### app/states - the case-7 flake

A states case-7 flake (a loaded-host contention symptom, the same family
`.claude/README.md`'s "A check reporting zero coverage everywhere" catalogs
elsewhere) was fixed by a two-stage wait with its own message per stage and
no swallow: the page under test carries a `storage` listener and its own
counter, so stage one answers "did Chrome deliver the event" and stage two
"did the page redraw", against a 30 s deadline chosen against `driver.js`'s
`protocolTimeout: 300_000`. Stage-one red is the environment; stage-two red
is the app. Rejected: raising the old 5000 ms wait to 30000 alone (keeps the
swallow); polling from Node with `page.evaluate` (more CDP round trips, the
slow thing under load); reloading the second page (destroys what the case
tests). Stage one can go red twice in a row: on the Linux cloud container on
2026-09-24 it did, with no storage code changed, and the next run and an
independent run both passed - one stage-one red after a re-run is not yet
evidence of an app defect; a stage-two red is.

### app/states - the drag pixel probe's viewport trap

The note-box gold-line probe in case 17 opens its own 1180x1600 page, not
the case's shared 1180x900 one: `drag.ts`'s own 120px edge-scroll band
(`EDGE`) starts `window.scrollBy` under a `dragover` whose `clientY` sits
within 120px of either viewport edge, and that scroll moves the page under
whatever rect the probe already measured. At 1180x900, with every row's note
open, the probed row's own edge sat inside the band and the strip read a
stale class for two of three cases; at 1180x1600 the same code is stable.
Any later probe placed near a row's edge has to clear that band the same way.

### app/states - two harness facts a device-capability case runs into

Measured while adding case 26 (announce a reorder, hide an inert grip):

- **Every page `tests/app/` opens runs under `prefers-reduced-motion:
  reduce`** (`driver.js`'s own `prepare()`), and `tokens.css`'s blanket kill
  forces every computed `transition-duration` to `0s` under it. A duration
  read in any of these suites is `0s` regardless of what is declared, unless
  the case briefly emulates `prefers-reduced-motion: no-preference` for that
  one read and restores `reduce` after (case 17 does this).
- **`page.emulateMediaFeatures` cannot move `hover` or `pointer` at all** -
  Puppeteer rejects both features outright, and a raw CDP
  `Emulation.setEmulatedMedia` with them changes nothing `matchMedia` can
  see. Only `page.setViewport({ isMobile: true, hasTouch: true })` moves
  them (`hover: none`, `pointer: coarse`, `any-hover: none`,
  `any-pointer: coarse`); a plain narrow viewport with no touch still reports
  `hover: hover`. This is why `tests/app/sweep.js`, which walks widths with
  no touch emulation, cannot see a `(hover: none)`/`(any-hover: none)` rule
  and case 26 owns that coverage instead.

### CI matrix notes

The golden suite got a sharded CI job of its own rather than joining
`check`'s pooled step: `check` was already 11m51s, and a 7-17 min suite on
top would make it the critical path - "CI picks the suite up for free" was
wrong at that cost. Measured, the golden CI job costs the workflow nothing
(runs `34753801089` vs `34747570250`): `check` 11m51s -> 11m57s, the four
`golden` shards 1m43s-2m02s each, finishing nine minutes before the gating
job - about 2 min on CI against about 4m20s locally.

### app/sweep - the focus-walk replay

The focus-walk check's shape: each real Tab stop is read twice, focused and
forcibly blurred a settle later, over 894 stops across six `FOCUS_WALK`
addresses. The OR-combined `outline || box || border` check still passed
while blurred on over a third of `#/roll/std`'s stops - a permanent ancestor
drop shadow satisfies the box-shadow arm, a resting gold border satisfies the
border arm. Hence: the indicator is read per depth and must change, focused
against blurred, not merely present.

### flows - the share fixture's own provenance

`tools/capture-share-fixture.mjs` is re-pointed at `dist/` and grips the two
copy buttons by their `dict.ts` accessible names; the fixture is now the
rewrite's own golden, last matched against the live app at `cf96e6f` - the
only provenance anchor left for `docs/fixtures/share/records.json`. Rejected:
deleting the tool and freezing the fixture by hand (a later share-text change
would then need a hand-edited golden).

### contracts / craft - why trimmed, not deleted

`tests/contracts.js` was trimmed, not deleted, and kept its name: four
documents and a hook name it, so a rename would churn `CLAUDE.md`,
`CONTRACTS.md`, `ROUTES.md`, `README.ru.md` and `edit-followup.mjs` for
nothing; it keeps the docs-name check (R10 removed its list-encoding half).
`tests/craft.js` was trimmed to sections 1 and 6. Rejected: re-pointing its
jsdom render at `dist/` instead - Vite's bundle is not a script jsdom can run
with `window.LOOT` seeded, and every grip in the old script is `data-*`
markup the rewrite does not emit.

## Features to suites

Re-pointed at R0c from the old-app suite names above to the surviving homes
their fate column names (each old suite name still appears there for anyone
tracing a feature back through history).

| Feature | Covered by |
|---|---|
| Eighteen roll modes, one roll row per item (`rollPool` in `lib/roll.test.ts`; the real `arazo`, `ph`, `vh` and `fa` pools in `components/roll.test.ts`; the pool pins in `tests/dataint.js`, "table numbering") | `std.test.ts`, `roll.test.ts`, `alt.test.ts`, `tests/app/sweep.js` (also the tables strip cap bands, with its mid-width probe at 500, 600 and 700 px as gm2 in the 768 run) |
| Source switch, cannot be emptied | `state/app.test.ts`, `contracts` (legacy routes set it) |
| Crit jump to the table | `tests/app/states.js`, `tests/app/sweep.js` |
| Tables, list/grid (a pick for this visit), search | `tables.test.ts`, `state/app.test.ts`, `searchPage.test.ts`, `homebrewCatalog.test.ts`, the `#/tables ~ grid` golden, `tests/app/sweep.js` |
| Filter panel, pills, reset, link | `facets.test.ts`, `filters.test.ts`, `tables.test.ts`, `homebrewCatalog.test.ts`, `contracts` |
| Filter group key names | `contracts` |
| Anchors | `tables.test.ts`, `homebrewCatalog.test.ts`, `contracts` |
| Lists: create, reorder, remove, undo | `listPage.test.ts`, `listsPage.test.ts`, `tests/app/states.js` |
| Share links: the panel, the shared page `#/s/<token>`, «Обновлено N назад», the owner's line, «Сохранить в мои списки», the gone page | `lib/hash.test.ts`, `lib/cloudLists.test.ts`, `lib/ago.test.ts`, `state/sharedView.test.ts`, `state/app.test.ts`, `ports/fake-cloud.test.ts` and the contract's case H, `ports/supabase.test.ts`, `ports/lazy-cloud.test.ts`, `components/sharePanel.test.ts`, `sharedListPage.test.ts`, `listPage.test.ts`, `a11y.test.ts`, `tests/app/states.js` cases 43-46, the `~ share` and `#/s/` goldens, `tests/app/contracts.js` (the two `#/s/` fixtures), `tests/contracts.js`, `tests/db/list-shares.test.mjs`, `tests/e2e/run.mjs` (case H, the real-only share checks, flow F8) |
| «Только для мастера» entries: the eye and the row look, the sub's count, the bar's action with its undo, «Скопировать текст» without them, the GM's link look, the owner's line on a players' link, the share panel's toasts and hint, the live drop on a players' page, the privacy sentence | `lib/lists.test.ts` (`gmOnlyCount`), `lib/share.test.ts`, `state/cloudLists.test.ts` (300 marks in two requests), `components/tables.test.ts` (`RowMain`), `listPage.test.ts`, `components/listPage.timed.test.ts` (290 of 300 GM-only and select-all), `sharedListPage.test.ts`, `sharePanel.test.ts`, `ports/fake-cloud.test.ts` (`playEntry`, `playRemove`), `a11y.test.ts`, `tests/derived.js`, `tests/app/states.js` case 69, the `~ gm only as gm1`, `~ gm only ticked as gm1`, `~ gm only hidden as gm1`, `#/s/player-token-1 ~ gm only live`, `#/s/gm-token-1 ~ gm only` and `#/s/player-token-1 ~ gm only as gm1` goldens, `tests/e2e/run.mjs` (case P, flow F19) |
| Purchase requests: the send from a `#/s/` page's bar and its toasts, the request id kept only for a replay after `network`, flow b and `notifyGm`, the owner's panel (the lines against the stock, apply after the write buffer and the lists re-read, short and «Принять доступное», decline, the decided fold with its items and «Скрыть», a replayed decision and a request gone read quietly, a request cut at five lines and the panel at three requests with one fold each, closed and open, at the limits of ten requests of a hundred lines), the reader's request-lines refusal with the limit and the ticked count, the index line, the live arrival, the new-request toast on every page and its move to the panel, the unread count in the tab title, the sender's sent line and the owner's decision heard on the share topic, the add offer of a full accept sent by hand and the add sheet (the list chosen each time, the summary, the two folds, the held key, the copy toggles, the parked toast, the homebrew line the store cannot write) (`state/sharedView.test.ts`, `requestSender.test.ts`, `ports/fake-cloud.test.ts`, `sharedListPage.test.ts`, `addSheet.test.ts`, the `#/s/player-token-1 ~ sent and declined` and `~ sent and applied as gm2` goldens), the Display row «Добавление из чужого списка» | `lib/requests.test.ts`, `lib/live.test.ts` (`readRequestMessage`), `state/requestSender.test.ts`, `state/ownerRequests.test.ts`, `state/cloudLists.test.ts` (the `requests` feed option), `state/app.test.ts` (the add sheet: the offer, the parked toast, the close rules, the sign-in return), `components/addSheet.test.ts`, `lib/lists.test.ts` (`takenRows`, `copyMeta`), `ports/fake-cloud.test.ts` and the contract's case K, `ports/supabase.test.ts` (the select, the RPCs, the answer map, the 20 s abort), `ports/lazy-cloud.test.ts`, `components/requestsPanel.test.ts`, `shell.test.ts` (the move toast, the title count), `ports/ports.test.ts` (`visible()`), `sharedListPage.test.ts`, `listPage.test.ts`, `listsPage.test.ts`, `accountPage.test.ts`, `a11y.test.ts`, `tests/app/states.js` cases 54-57, 65 and 134 (the add sheet's summary above its foot at 360x640 with 8 and 50 lists), the `#/s/player-token-1 ~ ticked`, `#/s/player-token-1 ~ sent`, `#/s/player-token-1 ~ notify question as gm2` (added through the sheet), `~ add sheet as gm2`, `~ add sheet chosen as gm2`, `~ add sheet diff as gm2`, `~ requests as gm1`, `~ many requests as gm1`, `~ short as gm1`, `~ decided as gm1`, `~ requests loading as gm1`, `~ requests failed as gm1`, `#/lists ~ requests as gm1` and `#/roll/std ~ request arrived as gm1` goldens and the four signed-in `#/account` goldens, `tests/db/purchase-requests.test.mjs`, `tests/e2e/run.mjs` (case K, anon's `purchase_requests` and `purchase_request_lines` selects, flow F12) |
| The item page `#/h/<uuid>` (each state, a reader signed out and signed in, the author, the relation links, a rung on its own page, the key collision), every homebrew link as the item address, «Сохранить себе» (the details: the sign-in prompt and the copy after it, a failed own-items read after the sign-in saying `hbLoadFailed`, the relink line and the relinked toast, «Изменить» on the toast, `hbNotReady`, the relink keeping each entry in every linking list, each refusal's text and the read deciding a lost answer; a copy per press under a new key with its cards under derived keys copied once, the numbered names «X (2)» per language (`copyName`), the first press relinking every linking row and the second none, each relinked row moving to the copy's key in each of 50 and 150 lists, a new copy after a reload and for a reader who holds the author's key, the retry key of a lost answer sent again in both orders of landing and dropped at a limit or a refusal and never sent for another account, a retry keeping a picture set on the landed copy meanwhile, no copy of the reader's own item, two calls in one tick making one copy, a new copy and relink after a relink that never ran, the record modal of a list row closing after the save, a pending request line of the old key drawn raw and short; on a catalog record `#/i/<id>` and its modal the same item, two presses making «X» and «X (2)» with the catalog picture and no list row changed, the limit, refusal, network and `hbNotReady` texts, a failed picture write, the signed-out action `{ do: 'saveItem', id }` and its copy after the sign-in, no item with no cloud, an unknown session or unread own items, English, and `copyContentOf` over every record of `data.json`; the `#/i/dve19 ~ saved twice as gm1` and `#/i/ci1 ~ save signed out` states and `app/states` case 78), the change log (the panel «Новое в списке (N)», «новое», «Открыть», «Скрыть» and «Скрыть изменения» by the held ids (one notice, its «Скрыть» only), the read mark only with every request and notice drawn, the per-list read past the row cap, the index line) | `lib/hash.test.ts`, `lib/cloudLists.test.ts` (`itemOf`), `lib/homebrew.test.ts` (`copyRows`, `copyName`, `copyContentOf`, `derivedKey`), `lib/pending.test.ts`, `lib/requests.test.ts` (`noticeOf`), `lib/live.test.ts` (`readNoticeMessage`), `lib/homebrewForm.test.ts` (`deleteItemAsk`), `state/itemView.test.ts`, `state/ownerRequests.test.ts`, `state/app.test.ts`, `ports/fake-cloud.test.ts` and the contract's case R, `ports/supabase.test.ts`, `ports/lazy-cloud.test.ts`, `components/itemPage.test.ts`, `pickRow.test.ts`, `recordHost.test.ts`, `requestsPanel.test.ts`, `listsPage.test.ts`, `record.test.ts`, `a11y.test.ts`, the `#/lists/<gm2 list> ~ one notice as gm2` golden, `tests/derived.js` (the owner's privacy sentence), `tests/contracts.js`, `tests/app/contracts.js` (the three `#/h/` fixtures and the relation probe), the `#/h/` goldens, `tests/e2e/run.mjs` (case R, flow F18); `components/itemPage.test.ts` and `state/app.test.ts` also hold the 45 s re-read, «Обновлено N назад» (`UpdatedLine.svelte`) and the two announcements |
| Lists as a file: the import file `import-v1` and its schema, the data zip, selection and batch deletion on `#/lists`, the card's meta line, «Импорт из файла» (the preview, the reports by list, the one-line refusals, the press and its retry), the three exports and the over-bounds toast | `lib/bundle.test.ts`, `lib/zip.test.ts`, `lib/i18n.test.ts`, `state/cloudLists.test.ts`, `state/app.test.ts`, `ports/fake-cloud.test.ts` and the contract's case L, `ports/supabase.test.ts`, `components/importPanel.test.ts`, `listsPage.test.ts`, `listPage.test.ts`, `accountPage.test.ts`, `a11y.test.ts`, `tests/contracts.js` ("import bundle"), `tests/app/states.js` cases 58-62, the `#/lists ~ lists selected`, `~ import panel`, `~ import preview`, `~ import refused`, `~ imported` and `~ lists deleted` goldens, `tests/db/import-lists.test.mjs`, `tests/e2e/run.mjs` (case L, flow F13) |
| Homebrew: `#/homebrew` (the count, the groups, the batch delete), the sources and sections with every refusal and confirm, the editor (every kind and type, the checks and the summary, the preview with no tier until chosen, the inline source and section, the refused saves, the conflict and gone banners, the edited language with the preview's links in the language on screen, the guard in-app and on unload, Ctrl+S, the delete, the damage die and bonus with the +1..+99 bound and a label each, the tiers («Без ранга» and 1-4, no choice of equipment refused, the copy of an artifact weapon saved with no tier), the two labeled thresholds, the second set's disclosure, its hint behind its «?», unpress and «Очистить второй набор» with its lines dropped, each field «?» closed and open, «Добавить в список» on a saved item's preview, the print view - `PrintPreview.svelte` and `PrintSwitches.svelte`: the view switch, the four layouts as the visit pick, the follow after `PREVIEW_FIT_MS`, the text language, the clip warning after the counter that blocks no save, an empty new item, a weapon with no die, an unsaved picture, a draft's set line), `#/i/<key>` for its author only with «Изменить» and its `#/h/` link, the store (the safe create retry, the read that overlapped a write, the kept arrays, a read asked for during a read made once after it and one asked for in any step as a read ends made too, a dropped read's limits applied, and a bulk delete in calls of 50 ids that stops at a failed call with the earlier rows deleted), the `homebrew` message, the routes and the `hb_` prefix, own keys kept out of lists files; an own item into an account list from `#/homebrew`'s selection bar, the editor and `#/i/<key>`; the catalog pages (`#/tables/homebrew` with its source chips - one per source, the chosen chip by the address, the rewrite of a disagreeing address, the chip kept on every facet write, the ticks kept across a chip press, «Ссылка на таблицу», the offer rule with the chosen chip's rows and a kept pick - own equipment in the equipment tables, merged search, the «Свои предметы» switch); the cards and the relation keys (the schema, the port, the merged index, the editor's «Связи» fold with the item picker and the inline set and rule card forms, the «Хоумбрю» tabs - the tab row, the Items search from eight with the drawn-row strip and the pruned ticks, the ticks kept across the tabs, the Sources tab with its filter links and an empty source as text, the Sets and Rules tabs with their search, counters, card folds by address, members added and removed with every answer, and the guarded card form, the store's card writes, the delete confirms that count relations and card uses, the preview's relations, an own rule card's link); a card's book items (`items`: the picker over book and own items, the writes with each answer, the move between own sets, the 100 and three-rule-card refusals, the card in flight, a gone id, the counts, and the account's own set and rule cards on a book item's page, dialog, own share link, print and copied text, folded past the third); the own relations on catalog cards and rows (the marks, the folds, a linked item's ladder and set bonus, the chip) | `lib/homebrew.test.ts`, `lib/facets.test.ts` (`narrowRows`: every catalog table unchanged, at 100 and 300 own items), `lib/facets.timed.test.ts` (`narrowRows` on 300 own items under 250 ms), `lib/search.test.ts`, `components/homebrewCatalog.test.ts`, `components/switch.test.ts`, `lib/homebrewForm.test.ts`, `lib/label.test.ts`, `lib/desc.test.ts`, `lib/hash.test.ts`, `lib/live.test.ts`, `lib/cloudLists.test.ts`, `lib/data.test.ts` (`lineMembers`, `setKeyOf`, `refsOf`), `lib/homebrew.timed.test.ts` (`withRecords` with 300 cards of 100 book items under 150 ms), `components/sharedListPage.test.ts` (an own share link's book item in the owner's set), `state/homebrew.test.ts`, `state/app.test.ts`, `state/cloudLists.test.ts`, `ports/ports.test.ts` (the unload guard), `components/homebrewPage.test.ts` (also the head's home button and «?», the Items tab's filter with its offer rule, empty state and dropped ticks, and its address `#/homebrew/f_<filter>` - a pick written in place with the ticks kept, the panel opened by an address it did not write and a fold kept over a pill drop, a value no row offers, the strip on a filter address under eight items and its latch, the «Предметы» press, the sign-in return, no write while loading or after a failed read, the pin - the bulk delete's status region and its requests of 50 with the rest kept after a failed one, and rule 20's focus after the delete and the move), `components/filterPanel.test.ts` (a row of fourteen values folds and opens with one button, and the focus after «Сбросить»), `components/homebrewPage.timed.test.ts` (a set of 300 own members and 100 book items), `homebrewEditor.test.ts`, `components/homebrewPrintPreview.test.ts` (over `app/src/test/homebrewEditor.ts` and `app/src/test/layout.ts`), `tests/app/print.js` (the editor's print view: the card's size and fit equal to the sheet's in the four layouts, a 3000-character text, the longest name, a long unbroken word), `components/itemPicker.test.ts`, `record.test.ts` (the author's set and rule card links on the page, the modal and the card; the account's own cards on a book item), `accountMenu.test.ts`, `shell.test.ts` (`data-homebrew`, the titles), `lists.test.ts`, `a11y.test.ts`, `tests/contracts.js`, `tests/app/contracts.js` (the homebrew fixtures of `routes.json`, the gm1 source chip probe, the gm1 Items tab filter probe with two `src` values OR'd, and the `eq_weapon` filter probe), `tests/app/states.js` cases 68, 79 (each picker's list inside a 360x480 window under the top bar, the field at the bottom and in the middle, downward at 1180x900), 80 (the editor's summary and the import's refused-file box in the error look) and 82 (the Items tab filter address: a pick in place, Back from the editor, a reload, a tab press), the sweep's homebrew long-name pages (gm4's editor and Items tab, gm4's item on `#/h/` signed out, an unbroken 80-character set name) and the folded source chips, the `#/homebrew/hb_longsrcaaaaaaaaa as gm4`, `#/homebrew/sets ~ long name as gm4`, `#/tables/homebrew ~ source fold`, `#/homebrew/sources ~ search`, `~ section fold`, `#/homebrew ~ import over the limit` (as gm1), `#/homebrew/hb_longtextaaaaaaaa ~ edit past the cap as gm4` and `#/homebrew/sets/hb_starsleepsetaaaa ~ member removed as gm3` goldens, `components/homebrewPage.test.ts`'s rule 20 cases on the Sources, Sets and Rules tabs, the member undo, the card forms' «?» of «Источник», the Sources search from eight and the folds of sections and members, `components/homebrewEditor.test.ts`'s lists clause while the lists are not read, the `#/homebrew as gm3`, `~ search as gm3`, `~ no match as gm3`, `#/homebrew/sets as gm2` and `#/homebrew/sets/hb_starsleepsetaaaa as gm3` goldens, the `#/tables/homebrew`, `#/tables/homebrew/f_src-hb` (with `~ filters open`), `#/tables/homebrew/f_src-hb_alderworkshopaaa.kind-item`, `#/tables/eq_weapon` and `#/search` gm1 goldens, the `#/homebrew`, `#/homebrew/f_src-hb_alderworkshopaaa`, `#/homebrew/new`, `#/homebrew/<key>` and `#/i/hb_emberaxeaaaaaaaa` goldens (with `#/homebrew ~ add to list`, `#/homebrew/<key> ~ add to list`, `~ second set`, `~ second set cleared` and `~ help open`, `#/homebrew/new ~ armor`, `#/homebrew/sources`, `~ sections`, `#/homebrew/sets`, `#/homebrew/rules`, `~ card edit`, `#/homebrew/rules/hb_alderrulecardaaa ~ item added`, `#/homebrew/sets/hb_aldersetaaaaaaaa ~ official picker open` and `~ official member`, `#/i/q1 ~ own set`, `#/homebrew/new ~ picker open`, `~ new set`, `~ new card` and `#/homebrew/<key> ~ relations`, `#/homebrew/hb_emberaxeaaaaaaaa ~ print preview` and `#/homebrew/new ~ print preview clipped`, all as gm1) and the re-seeded `#/roll/std ~ account menu as gm1`, `tests/db/homebrew.test.mjs`, `tests/db/homebrew-cards.test.mjs`, `tests/e2e/run.mjs` (case M, case N, flows F14 and F16); for the own relations on catalog cards and rows `lib/label.test.ts`, `lib/share.test.ts`, `components/tables.test.ts`, `components/printPage.test.ts`, `lib/help.test.ts`, `tests/app/states.js` case 63 and the six `as gm3` goldens (`#/i/ci1`, `#/i/ci1 ~ more`, `#/i/q1`, `#/i/q1 ~ more`, `#/i/voa4_t3d`, `#/search ~ relations`) |
| Homebrew files: the `homebrew-v1` and `homebrew-v2` files (a card's book items: the export's version 2 always, also with no book items, a v1 file's `items` refused, «Обновить» keeping them for v1 and stating them for v2, the round trip of an export with none over a held card that has some, the confirm's count of the cards that lose a book item (none stated, a subset, other ids) in both languages, the hint's one schema link), «Импорт из файла» on «Хоумбрю» (the lazy chunk and its load states, the preview, the «Куда» rows with their defaults, options and notes, the custom source, skip or update with its confirm, the held and same-name lines with their names and their fold past 10, the fold past 20 rows, every refusal, the press and its retry), the bulk move (the panel, nothing to move, the call with a revision per item, `gone`, `conflict`, `network`, `refused`, 300 items), the three downloads, the data zip's `homebrew.json`, a source and section rename in the language that names it, the lists file version 2 on export and import (the copies line, the item limit refusing the file whole, the wait for the account's items, the `23503` refusal), the two-press restore, and the derived keys (`deriveFile` with every reference followed and at the file bounds, a file of another account sent under derived keys and held on the second import, an own file unchanged, a note naming the file's key, a refused second parse, a lists entry naming a held derived key, the press keeping the preview's plan while the own items are read again, the move into another account with no copy) | `lib/homebrewFile.test.ts`, `lib/homebrewFile.timed.test.ts` (`deriveFile` at the file bounds under 500 ms), `lib/bundle.test.ts`, `lib/zip.test.ts`, `state/homebrew.test.ts`, `state/app.test.ts`, `state/appChunk.test.ts`, `ports/fake-cloud.test.ts` (`export-v2.json`), `ports/supabase.test.ts` (`importedOf`), `components/homebrewImport.test.ts`, `components/homebrewImportChunk.test.ts`, `components/homebrewPage.test.ts`, `components/importPanel.test.ts`, `components/accountPage.test.ts`, `a11y.test.ts`, `tests/contracts.js` (`data-homebrew.zip`, the zip lines of `llms.txt`, `homebrew-v2`), the `#/homebrew ~ import panel`, `~ import preview`, `~ import refused`, `~ imported` and `~ move` goldens as gm1, `#/homebrew ~ import held names` and `~ import held names open` as gm3, `#/lists ~ import preview v2 as gm2`, `#/lists ~ import preview by keys as gm1`, `tests/e2e/run.mjs` (case O, flow F17) |
| Own items in lists: the resolver (an own item linked by its id, another account's record by its `hid`, a catalog row, nothing before the account's items are read, `hbNotReady` and the failed-load line), another account's linked items, read in one `items()` call per read for every list (300 in one list), drawn as a missing record until a read answers and fetched again on the next read, in memory and on every list surface (the list page, the share page, the index's counts and thumbs, the requests panel, print, the selection bar's copy), the undo that writes back what it removed from each caller, the relink in place to the copy's key (`relinkAs`), the export that writes a homebrew entry with its snapshot (the own item or the linked record, with no `hid`) and leaves out and counts one the account no longer holds, «Сохранить себе» copying the links, «Добавить свой предмет» (the row after the last entry and its panel under it, the empty list's hint and row, two writes in order, the new entry last above the row, the refusals, one item after a lost answer, Enter, Escape and «Отмена» back to the row, no item at a full list, the caps and the description counter, the success toast's «Изменить» link to the editor in a new tab) | `lib/cloudLists.test.ts`, `lib/bundle.test.ts` (`toBundle` writing version 1 with no homebrew entry and counting the ones left out), `state/cloudLists.test.ts`, `state/app.test.ts`, `ports/fake-cloud.test.ts` (the seed's links), `components/quickItem.test.ts`, `listPage.test.ts`, `lists.test.ts`, `listsPage.test.ts`, `sharedListPage.test.ts`, `requestsPanel.test.ts`, `printPage.test.ts`, `a11y.test.ts`, the `~ own item`, `~ own item added`, `~ own item refused` goldens of `#/lists/<uuid(101)> as gm1`, `#/lists/<uuid(102)> as gm1`, `#/lists/<uuid(201)> as gm2`, `tests/app/states.js` case 64, the two `gm1` list pages of `tests/app/sweep.js`, `#/p/set-ownitems as gm1` and its `~ colour for this visit`, `#/p/set-emberaxe as gm2`, `tests/e2e/run.mjs` (flow F15) |
| Account lists: groups, "edited N ago", the prompt and the return, save status, the write buffer (the 2 s quiet window, one `apply_list_writes` request per flush, the early flushes, a row gone elsewhere, the split of a request the database keeps failing), delete, limits, the first read of heads and the entries read when needed (`rows`, `detail`: the join, the failure, the guards of an overlapping edit, a created list, a re-read of a list held whole, a restore on heads, an older answer, `clear()`, a list deleted meanwhile, the relink on heads; the list page's wait and failure, the menu's busy chip, the downloads, the owner's count, `data-lists` on a list page) | `lib/cloudLists.test.ts` (`batchSize`, `toCloudHead`), `lib/ago.test.ts`, `lib/pending.test.ts`, `state/cloudLists.test.ts`, `state/app.test.ts`, `ports/fake-cloud.test.ts` and the contract's case G (the first read's entries carry exactly `id,item_key,source,hb_item,position`; `rows` of two lists, of none, of an unknown and a removed list, signed out), `ports/supabase.test.ts` (`apply`, the call and write mappings, the `keepalive` fetch, the head select, `rows` in chunks of 50), `ports/lazy-cloud.test.ts`, `ports/redirect.test.ts`, `ports/ports.test.ts` (the page port), `components/listsPage.test.ts`, `listPage.test.ts`, `lists.test.ts`, `sharedListPage.test.ts`, `sharePanel.test.ts`, `accountPage.test.ts`, `signInPrompt.test.ts`, `shell.test.ts`, `tests/app/states.js` cases 37-42 and 49, the `#/lists as gm1`, `~ load failed`, `~ details failed as gm1`, `~ a row opened, removing from a list as gm4`, account list page and prompt goldens, `tests/db/lists.test.mjs`, `tests/db/delete-account.test.mjs` (the 3x reads), `tests/db/list-writes.test.mjs`, `tests/e2e/run.mjs` (case G, flows F7 and F10) |
| Add to list, menu, search from the eighth, the label, search and create control pinned over scrolling chips, the lists holding the record first, the new-list name taken from the query; the shared rows in the three modes (`ListRows.svelte`: toggle, add, choose) | `components/lists.test.ts`, `listRows.test.ts`, `tables.test.ts` (a selection's menu stays newest first), `listPage.test.ts`, `tests/app/states.js` case 27 |
| Pick lists (rule 21): the select below 8 entries, the panel from 8 (`PickSelect.svelte`, the `pick` mode of `ListRows.svelte`) with its focus, keys and closes; the styled popup and the panel inside a 360 px window, which jsdom cannot show | `components/pickSelect.test.ts`, `listRows.test.ts`, `sourcePicker.test.ts`, the golden `#/homebrew/new ~ source panel as gm1`, `tests/app/states.js` case 162 |
| Quantity, price, price modes, batch prices, the selection total and taken counts | `money.test.ts`, `listPage.test.ts`, `lists.test.ts`, `share.test.ts`, `sharedListPage.test.ts`, `app.test.ts` |
| Consistency rules (`FEATURES.md`, "Chrome"): the counters from `my_limit()` (`ListsRead.listLimit`, `entryLimit`; `HomebrewRead.itemLimit`, `bookLimit`, `cardLimit`; null for no limit, undefined for a failed limit read that keeps the known number, a refusal's value kept) on `#/lists`, an account list's sub, `#/homebrew`, «Источники», «Карты» and a source's sections; one `LoadState` for every account load line; the editor's heading while loading; the create buttons with the plus icon; the toasts and confirms of rules 3 and 5; `maxlength` and the counters; the bulk delete in requests of 50 (ceil(N/50) for N rows) and, after a failed request, the earlier rows deleted, the rest kept with their ticks, the count named and a second press deleting the rest; a 200-character list name at 360; the requests panel and an account list's sub at the limit and at three times it; rule 15's labels (no field help is left: `HelpButton` names a page head's help) | `lib/plural.test.ts` (`countOf`), `lib/homebrew.test.ts` (`counterFrom`), `ports/supabase.test.ts`, `ports/fake-cloud.test.ts`, the contract's cases G and M, `state/homebrew.test.ts`, `state/requestSender.test.ts`, `components/listsPage.test.ts`, `listPage.test.ts`, `homebrewPage.test.ts`, `homebrewEditor.test.ts`, `quickItem.test.ts`, `a11y.test.ts` (the loading and failed account reads), `requestsPanel.test.ts`, `tests/app/states.js` cases 66 and 67, the `#/lists` and `#/homebrew` `gm1` pages of `tests/app/sweep.js` |
| Two notes; a row's note box mounted only while open or filled, each box sized at mount and on its own write (no walk per keystroke), the clear cross's undo through the store, a hand-resized height kept across a fold | `listPage.test.ts` ("a row’s note"), `share.test.ts`, `contracts`, `tests/app/states.js` case 64 |
| An old list link (`#/l/...`): the not-found page, the address kept, a waiting save dropped | `lib/hash.test.ts`, `listPage.test.ts`, `state/app.test.ts`, `app/contracts` ("an old list link"), `routes.json`, the goldens `#/l/ ~ retired` and `#/l/~AAAA` |
| Record card, modal, copy, share, image | `record.test.ts` (the relation lines, the set, the ladder and «Core» on `full` only, another book on every variant, the no-break space before a «Хоумбрю» badge, the numeric-tier chip of loot on `full` only), `share.test.ts`, `tests/app/states.js` |
| Craft chains, referenced cards, sets (the set name before a set bonus in bold italic on the card and in the copied HTML, plain in the copied text) | `record.test.ts`, `tables.test.ts`, `share.test.ts`, `derived` |
| Formatted text (`FEATURES.md`, "Records", "Formatted text"): the grammar, the plain and flat forms, the catalog style, the card, row and print renderers, the clipboard, search, the stubs, the csv and the preview host's cards | `lib/markup.test.ts`, `lib/desc.test.ts`, `components/markup.test.ts` (`Markup.svelte`, `MarkupInline.svelte`), `record.test.ts`, `tables.test.ts`, `printPage.test.ts`, `lib/share.test.ts`, `lib/search.test.ts`, `tools/desc-style.test.mjs` (stage `test:desc-style`: the catalog style rules), `dataint` (no unmatched `*`, the text without its markup, the EN and RU markup shape, the catalog style, the dice guard), `derived`, `craft`, `preview/worker.test.mjs`, `tests/app/states.js` case 74 (the card text's computed look, the table no wider than the card at 360 px), `app/print` (a 3000-character text with a 4x20 table inside its card), the `#/h/<uuid> ~ markup as gm4`, `#/search ~ markup row as gm4` and `#/p/set-markup01 as gm4` goldens |
| Formatted text boxes (`FEATURES.md`, "Consistency rules", rule 18) and both languages of a homebrew form ("Homebrew", "Language"; `I18N.md`, "Record text"): the toolbar's edits, the tab stop, the shortcuts, the cap and its alert under the box until the text changes, «Просмотр», the «?», the switch, one write for both languages, an untouched language as the row holds it, the hidden language's problem, the fallback line; the list and entry note boxes (a read-only box with «Просмотр» only, the draft a focused box keeps, the label and line that name a box) and `HitNote.svelte` (its GM box, and its fold up to 760 px: four lines, one press to the whole, no toggle on a short note) through `Markup` | `lib/markupEdit.test.ts`, `components/markupField.test.ts` (`MarkupField.svelte`; the cap's alert after a button and Ctrl+B, gone on typing, none under the cap, English), the golden `#/homebrew/hb_longtextaaaaaaaa ~ edit past the cap as gm4`, `components/hitNote.test.ts` (the fold, both languages, axe folded and open), `listPage.test.ts` ("the note boxes"), `sharedListPage.test.ts` ("the notes"), `lib/homebrewForm.test.ts`, `lib/homebrew.test.ts` (`textLangOf`), `homebrewEditor.test.ts`, `homebrewPage.test.ts`, `quickItem.test.ts`, `record.test.ts`, `tests/app/states.js` case 75 (the browser's undo of a toolbar edit), the goldens of the editor, the card forms, the quick item and `#/h/<uuid 513>`, `tests/app/states.js` case 76 (list notes at 360), the goldens `#/lists/a ~ note preview`, `~ note open`, `~ note open, gm`, `~ list notes open` and `~ rolled, formatted` |
| Print | `app/print` (`#/p/<id>` sheets made through the fake as `gm2`), `printPage.test.ts` (a switch lasting the visit, nothing stored, no note under the bar; the crumb row, from 761 px «Напечатать», the two groups and the link in order, up to 760 px one card per row at the column's scale (1.37 at 328 px, its fit equal to the full-size one) with the dock and its «Ещё»; «Лист 2 из 2»; «Напечатать» held until the fonts port answers and every card fitted again after a face that was loading, once when none was (`fakeFonts`); each state of `#/p/`; the retired page; the clip warning - its count, its place after the red deleted note, no loop, a layout switch - and the two switches of `PrintSwitches.svelte`, with `fakeLayout` from `app/src/test/layout.ts`), `lib/print.test.ts` (`setLineOf`, `sheetScale`), `crumb.test.ts` (`Crumb.svelte`: the link and the heading, `onback` first, axe), `ports.test.ts` (`ports/fonts.ts`: the browser form with a stubbed font set, none in jsdom, the held fake), `homebrewPrintPreview.test.ts` (the editor's card fitted again after the face), `printPage.test.ts` and `homebrewPrintPreview.test.ts` (the set lead: the name in bold italic, the members in italics, a set line with no members), `printPage.test.ts` also the heading alone while the session is unknown and over the no-data line, the scaled sheet's class and variables, and the fit at half scale equal to the full-size one, `lib/printSet.test.ts`, `lib/hash.test.ts`, `lib/pending.test.ts` (the `print` action), `state/app.test.ts` (the default read from `dhloot.prefs.v1`, a page pick for this visit; the press, the cut, the limit, the failure, the pending print, #70 and D70's reload), `pickRow.test.ts`, `tables.test.ts`, `sharedListPage.test.ts`, `listPage.test.ts` and `lists.test.ts` (the three controls and their prompts), `ports/fake-cloud.test.ts` (the seeded sets), `tests/db/print-sets.test.mjs`, `tests/app/states.js` cases 36 and 73, the `#/p/set-twocards as gm1` and `~ color for this visit as gm1` goldens, the `#/p/set-clipped1 as gm2` golden and the `#/p/` goldens of the print suite; `app/print` also pins the clip warning on `set-clipped1`, its absence on the catalog sheets and in print media, and the 4x20 table case counted exactly when it overflows |
| Language switch | `i18n.test.ts`, `app/src/lib/dict.ts`'s compile-time check, `tests/app/sweep.js`, `tests/app/typo.js` |
| Starting section | `state/app.test.ts`, `tests/app/states.js` |
| Storage unavailable | `ports.test.ts`, `state/app.test.ts` |
| `noindex`, robots | `derived` |
| Data generation | `derived`, `dataint` |
| HTTP-only build | every `tests/app/` suite loads `http://127.0.0.1:<port>/index.html` from `tests/app/lib.js`'s per-process server (`tests/app/serve.js`, over `dist-test/`); `tools/smoke-http.mjs` (hashed module entry, classic `data.js`, `<noscript>` links, over `dist/`) |
| Fake cloud and the test build | `ports/fake-cloud.test.ts` (the cloud contract, `?as=`, the lists repository and its failure switch), `tests/app/states.js` case 35, `tools/no-fake-in-prod.mjs` |
| Accounts: sign-in, the header control and its menu, `#/account` and its Display section, delete account | `ports/redirect.test.ts`, `ports/supabase.test.ts`, `ports/lazy-cloud.test.ts`, `components/accountPage.test.ts`, `components/accountMenu.test.ts`, `components/modeRow.test.ts` (the shared `Menu.svelte`), `shell.test.ts`, `tabBar.test.ts`, `app/states` case 50, `state/app.test.ts`, the five `#/account` goldens, `#/roll/std as gm1` and `#/roll/std ~ account menu as gm1`, `tests/db/delete-account.test.mjs`, `tools/smoke-http.mjs` (no control and the not-found page unconfigured), `contracts` (`#/account` replayed), `app/typo`, `app/sweep`, `tests/e2e/run.mjs` (the contract over the real adapter, flows F1-F5), `tests/e2e/lib.test.mjs` |
| Account preferences: language, starting section, and the default tables view and print layout follow the account; the Display section sets the defaults, its lead line; a page switch saves nothing | `lib/prefs.test.ts`, `state/app.test.ts`, `components/accountPage.test.ts`, `ports/fake-cloud.test.ts` and the contract's case F, `ports/lazy-cloud.test.ts`, `ports/supabase.test.ts`, `tests/db/user-prefs.test.mjs`, `tests/app/states.js` case 36, the `#/tables/dread as gm1` and `#/p/set-twocards as gm1` goldens, `tests/e2e/run.mjs` (case F and anon's `user_prefs` select on the test project, flow F6) |
| Footer nav: install link, policy links | `shell.test.ts`, `state/app.test.ts`, `tests/app/states.js` cases 28 and 29, the goldens, `derived`, `tools/check-site.test.mjs` |
| Policy pages `privacy`, `terms` | `derived` (render, `<noscript>` links, the owner's privacy sentences word for word: the item address and the GM-only entries), `tests/app/states.js` case 29, `tools/check-site.test.mjs` (both languages, contact address) |
| Row thumbnails | `desc.test.ts`, `tables.test.ts`, `listsPage.test.ts`, `dataint`, `tests/sw.test.mjs`, `tests/app/states.js` case 11 |
| Installable app: manifest, icons, service worker (picture and asset caches, no shell) | `tests/sw.test.mjs`, `ports.test.ts`, `derived`, `tests/app/states.js` case 28, `tools/smoke-http.mjs`, `tools/check-site.test.mjs` |
| The old host (`old-host/`): the forwarding root (each forwarding state, the loop guard, the installed app, no script), the unregistering worker, the mirror's file list | `derived` ("the old host forwards to the site"), `tests/sw.test.mjs` ("the old host worker"), `tests/stub.js` (`old-host/index.html` at 320 and 390 px), `tools/check-site.test.mjs` (`mirrorChecks()`) |
| The app document's CSP meta, its loading shell, the frame refusal and the year-long cache of `/assets/` | `tools/check-site.test.mjs` (the meta and `#boot` in `checks()`, the headers in `previewChecks()`), `preview/worker.test.mjs` ("the Pages control files", the app document's headers), `tools/smoke-http.mjs` (both served, the shell gone after mount, no console error under the policy); `connect-src` and `img-src` for the Supabase origin: `npm run e2e` only |
| The site's host: the Pages routes and headers files, `/mcp/*` routed, `names.json` through `env.ASSETS` | `preview/worker.test.mjs` ("the Pages control files", "/h/: names.json"), `tests/contracts.js` (`preview.json` `routes` and `static` rows; every route path covered, none taken by the worker from a rewrite), `tools/check-site.test.mjs` (`previewChecks()`) |
| The read API (`/api/v1/`): the neutral record, the roll pools, the rights values, the projections and their budgets, the worker's answers and CORS | `app/src/lib/apiRecord.test.ts`, `app/src/lib/rollTables.test.ts`, `tools/api-data.test.mjs` (the lean pool equals the app's pool; every record in one chunk; `rev`; schemas and budgets at today's and three times the size; the rights table; the search shards: one line a record, the codes decode to the record, folded names; the summary files: one line a record in search order, each pair `summaryOf` of the record, and `summaryOf`'s cut; the table rows' facet values equal the app's; the file-check data equals the import panel's context; the search ids, order and total equal `rankHits` over names, a table's records equal its rows and a filter equals the page's `passes`, an equipment row's statline equals its record's, each record's price guess equals `money.ts`, `match=word` drops Petal for pet, each at today's and three times the size; the draw files give the pools of `catalogPools(catalogEntries(index), choice)` for «Все», tier 1, tier 1 of Vault of Ages, two books and each frame, each row names its record's line, the `catalog` section's options name the worker's `draw_records`), `preview/api/api.test.mjs` (the whole-catalog draw: `count` and `counts` with a missing key, type order, `dice.pool` equal to the app's pools for a tier, a book and each frame, the retired tiers `A` and `C` and the retired equipment part `A` refused, the part `none`, the clamp, every asked pool empty, an empty `exclude` and `frames` as the default, the whole line of an excluded rung, no record or line twice, each 400 of the body, the draw files read once, the chunk `data_version` re-read then 503; every operation and error row against `docs/fixtures/api/v1/`, the index `GET /api/v1/`, CORS, the data-version re-read, `openapi.json` against the parsers; the search bounds, both `too_broad` caps, each row's summary on `fields=summary`, no summary file read without it and the files of the rows only with it, the batch read's order, `missing`, 10-id cap, one read a chunk and only its answered lines decoded, a search row's table id, the whole-word match, the filter and the file check's reasons, caps and media types, each line's level and id, the schema URL, an enum line's allowed values, the two example files of the check_file description; the file formats: both kinds against their schema, the enum values of the homebrew parser and the bounds of the lists file, each example accepted), `tests/contracts.js` ("read API"), `tests/derived.js` (`tools/api-data.mjs --check`), `tools/check-site.test.mjs` (the static and `--preview` API probes), `.claude/hooks/selftest.mjs` (the `apidata/` and `api/` guard) |
| The MCP endpoint (`POST /mcp`): both protocol eras, the eleven tools built from `openapi.json` (`roll` with the six draw fields), the check order, `Origin` 403, no CORS, no `Authorization`, the 65536 B body cap, every other path under `/mcp/` 404 | `preview/api/mcp.test.mjs` (one case per check-order row and method of each era; each tool's `content` equals the REST bytes; every case against `docs/fixtures/mcp/`; `limit` as an integer, `file` as a string and a file past 32768 bytes as a result; `get_records` with a missing id, 10 ids and past 10 ids; `roll` on `catalog` equals the REST bytes, and `CatalogDraw` equals `RollBody`'s six draw fields; the `instructions` of both endpoints route, link and document, and their price bands and those of `llms.txt` equal `app/src/lib/money.ts`), `tests/contracts.js` (the `tools-list-*` fixtures name the tools of `openapi.json`; `CONTRACTS.md` names each tool and the endpoint URL; `/mcp/*` in `_routes.json`), `tools/check-site.test.mjs` (`previewChecks()`: `GET /mcp` 405, legacy `tools/list` 200, `Origin` 403) |
| The account API (`/api/v1/me/`) and `/mcp/me`: the token check, the `ME_ORIGINS` CORS rule, paging, the protected-resource metadata, each list, share and homebrew operation of `CONTRACTS.md` section 6, "Account API" (the app's AL ops, the read-back and `If-Match` rules, `confirm`, bulk results, the app's prices, files and share links, the import's UUIDv5 retry; the homebrew saves by `If-None-Match` and `If-Match`, the editor's checks, pictures, moves, sources, cards and members, the copy with its relink, the homebrew file out and in with its targets; the purchase requests and notices, a decision with `short` and `clamp`, a request to another reader's shared list, the print sets, the draw with own items), the account tools | `preview/api/me.test.mjs` (token, CORS, routing, paging, metadata, `/mcp/me` 401 and its tool list, each list tool on its operation), `preview/api/me-lists.test.mjs` (one case per behavior of each list operation), `preview/api/me-homebrew.test.mjs` (one case per behavior of each homebrew operation, each homebrew tool on its operation), `preview/api/me-requests.test.mjs` and `preview/api/me-print.test.mjs` (one case per behavior of each request and print-set operation, each of their tools on its operation), `preview/api/me-rolls.test.mjs` (`me-rolls.mjs`: the own entries of the read-1 row equal those of `recordOf`, an own line once and a catalog line id ignored, own items by tier under a `books` pick, `dice.own` 0, an excluded own uuid, read 2 with drawn ids only, 300 own rows, both 422 reads, a deleted item dropped, 401, 403, 403 and 503, `roll_with_my_items` read-only on `/mcp/me` only, the module loaded before `rest.mjs`), all over the stub PostgREST and Storage `preview/api/me-fake.mjs`, whose shapes match the local-stack readings (`.claude/README.md`, "OAuth server and the client token"), every pinned answer against `docs/fixtures/api/v1/me-*.json` and `docs/fixtures/mcp/me-*.json`; `tests/contracts.js` (the `/me` operations and tools in `CONTRACTS.md`, `security` on `/me` only, `me-tools-list.json`), `tools/check-site.test.mjs` (`previewChecks()`: `GET /api/v1/me/lists`, `GET /api/v1/me/homebrew-items`, `GET /api/v1/me/requests` and `POST /mcp/me` 401 naming the metadata, both metadata documents); the real PostgREST is not run: the guard's rows are `tests/db/api-client-guard.test.mjs`'s |
| A card path answers the app document: the record and English-root documents the build writes, the worker's app document and its fallback card page | `derived` ("the app documents": the count, the card fields byte for byte, every record document's `<noscript>` text, `<html lang>`, no redirect), `preview/worker.test.mjs` ("the app document", with the app document read started together with the card's reads of `/h/`, `/s/` and `/tables/`; "a failed shell read", "cardHead and appDocument"), `tools/check-site.test.mjs` (`documents`, the route checks of `previewChecks()`), `tools/smoke-http.mjs` (`/i/ci1` and `/i/en/ci1`, card and `<noscript>` text), `tests/app/serve.js` (the browser suites open the built `i/` and `en/`) |
| The record link's card version (`card-versions.json`, `window.LOOT_V`, `<site>i/<id>?v=<v>`) | `derived` ("the card version map is current"), `tools/data-script.js` through `tests/app/serve.js`'s byte guard, `ports/ports.test.ts` ("the record links' card versions"), `lib/hash.test.ts` (`docs/fixtures/urls/record.json`), `components/record.test.ts`, `state/app.test.ts`, `tests/contracts.js` |

## The rewrite against the app it replaces (history)

Before R0c (issue 47, `23c00a6`), `tests/parity.js` ran every spec against
both `index.html` and the built `dist/`, in both languages at three widths,
failing on any difference not recorded in `VISUAL_DEBT`/`ACCEPTED` - "is
anything missing from the port?" without remembering what the old screen did.
It found a four-times-too-wide modal, a mistranslated tab, a missing
copy-image button, and, in B3.6, three real layout defects a whole-page pixel
percentage had been hiding.

What survives it: `docs/specs/DEBT.md` (defects kept on purpose); the
`ACCEPTED`/`VISUAL_DEBT` sweep that turned every accepted divergence into a
`FEATURES.md`/`STATE.md` bullet first (`30b2744`); the structural goldens
(`tests/app/golden.js`, `inventory.js`, `snapshots/`), seeded at R0a under the
last green parity run's warrant; and the R0c sweep (`git show
92d6a4b:issues/47/sweep.md`), one more read for what a pixel diff and a
static tree could never see - homed in `DEBT.md` at the time (every entry
since paid, moved or dropped; `git show 7b0def9:docs/specs/DEBT.md`) and "Known thin
spots" below.

### Why the replacement is text, not pixels

The caveat that governs every surviving instrument: the parity harness read
the live app as the expectation on every run; every successor (a golden, a
vitest assertion, a `tests/app/` case) freezes or asserts the rewrite's own
output instead. The question survives (is the rewrite right); the second
opinion does not (there is no live app left to check it against).

Rendering after the cut-over is proved by named invariants, numeric laws
asserted against their source, and structural text goldens - never a bitmap.
Rejected, each with its loss: freezing the `typeRuns`/`geometry` JSON (a
golden in JSON clothing - a diff like `668.3 -> 671.1` says nothing about
right or wrong); committed PNG goldens (one machine's figure; a whole-page
percentage is blind to a control; every deliberate change becomes a human
re-blessing a diff image); a hosted visual-regression service (bitmaps behind
a paid approval screen for a no-backend project); Playwright's
`toHaveScreenshot` (goldens, rejected for what they are), while the idea
behind `toMatchAriaSnapshot` was taken via puppeteer's own
`page.accessibility.snapshot()`; vitest browser mode (filed as a spike, never
scheduled); nothing beyond component tests. What no golden catches: a color
swapped for another accessible color, a wrong icon path, a wrong picture
behind a correct `alt` - a human pass is the answer for that class.

Playwright was also rejected for the regression net on measurement, not just
on principle: re-pointing a legacy suite at `dist/` is a selector rewrite,
because each legacy suite gripped the live DOM by `data-act`/`data-open`/
`#modal`/`#selBar` (`behave` 35 such selectors, `lists2` 29, `select` 28,
`print` 24, `flows` 23, `states` 21, `qa` 18, `notes` 12, `eqtest` 9, `noart`
6), and a rewrite of a suite whose assertions already live in a component
test is waste - plus a second browser dependency, a second driver for verbs
`tests/app/driver.js` already has, a second CI install. What puppeteer lacks
(golden management, a trace viewer) serves the golden workflow above, which
was itself rejected.

The R0c sweep's denominator: 519 rows read (431 same, 55 differs, 24 absent,
7 n.a.), 82 homed ((a) 13 rows / 12 entries from reading source directly, (b)
34, (c) 34), committed at `5b2e693`, read at HEAD `7a33c22`. Part E - 148
rows of the deleted instruments' own assertions - found zero observable
divergence; every class-(a) row came from reading source (sweep Parts A, B,
D, F), the classes no instrument could see. `DEBT.md` recorded the 82 homed
rows, not the 519 read; every one is since paid, moved or dropped.

To resurrect it from history: `git show 23c00a6^ -- index.html app.js
style.css tests/lib.js tests/parity.js tests/parity docs/parity.md
tools/probe.mjs tools/parity-ubuntu` plus the fourteen deleted browser suites
(`tests/audit2.js`, `behave.js`, `craftmob.js`, `eqtest.js`, `flows.js`,
`hues.js`, `lists2.js`, `noart.js`, `notes.js`, `print.js`, `qa.js`,
`select.js`, `states.js`, `typo.js`) and `tests/i18n.js`, re-point
`derived.js`/`craft.js`/`contracts.js` at the root files, and restore
`ci.yml`'s `parity` job from `git show b9d84ce^:.github/workflows/ci.yml`.

## What is enforced, and by what

Coverage here is a build failure, not a report somebody reads. Five things
enforce it, and they catch different mistakes:

| Layer | Catches | Where |
|---|---|---|
| Coverage `include` covers everything that ships | a whole directory left out of the measurement | `vite.config.mts` |
| Per-file thresholds (`perFile: true`) | a file with no test, hidden behind a well covered neighbor | `vite.config.mts` |
| Thresholds set per directory | lib's numbers paying for a component's | `vite.config.mts` |
| `expectNoA11yViolations` in every component test, except the three `timed` files (`homebrewPage`, `listPage`, `importPanel`), whose state its sibling test checks | markup a screen reader cannot follow | `app/src/test/a11y.ts` |
| Layer rules in ESLint | logic that reaches for the DOM and stops being testable | `eslint.config.mjs` |

Nothing is disabled per call in `a11y.ts`; `color-contrast` is the only rule
off, and it is off everywhere - jsdom lays nothing out, so it can only see
declared colors; `tests/app/sweep.js` measures contrast for real, over a
rendered page (B12). `nested-interactive` used to be disabled per call, via
`expectNoA11yViolations(container, { allow })`, for the handful of states that
rendered a dismiss button inside its own `<summary>`. That shape was fixed - the button
moved to a sibling - so no component trips the rule any more, and the `allow`
parameter was deleted with it; `nested-interactive` is now checked on every
component like any other rule.

`a11y.test.ts`'s own guard compares a `COVERED` list against every
`*.svelte` file on disk, so a new component fails `npm run check` until it is
named there with a state that renders it under axe; `vite.config.mts`'s
coverage glob reaches a new file automatically, with no matching hook change
needed. Each entry names an existing test file that runs axe. A new test file
calls `expectNoA11yViolations` or joins `NO_AXE` of that guard, which holds nine
files: `button`, `homebrewEditor.index`, `homebrewPage.timed`,
`importPanel.timed`, `keepRowFocus`, `listPage.timed`, `orGrid`, `overlay`,
`stickyTop`.

The field focus ring is held by `derived.js` (no component outside the two boxed
inputs removes an outline) and by `tests/app/states.js` 140 (the ring at rest and
on focus, forced colors off and on). Case 141 takes the add sheet and its toast
with motion on; case 142 holds the header at 180 px, and as one row at 320, 360 and 761 px.

Cases 150-158 hold the navigation, the docks and the reader's main paths: 150 the job bar with five jobs, what hides it, its count, and the five jobs in the header at 761, 899, 900 and 999 px; 151 no control under 44 px with a coarse pointer at 640x360, 768x1024 and 1024x768, and 32 px with a mouse; 152 the record's name and «В список» in the first screen, also at 844x390 and 932x430, the short-window header, the editor's bar and the toast over the dock; 153 the 8 px gap between boxed controls on touch, at phone, tablet and sideways sizes and in the filled pane; 154 the detail pane and the walk; 155 a player's request in three presses; 156 the sticky search row; 157 one main action in the first screen; 158 the times of a view switch, a filter and a query at a 4x CPU throttle, logged and never failed; 159 a refused save and the held mark of the add menu inside the window; 160 the editor's grids and one-row choices and the narrow tool rows with no control alone on a line;
the tracks of the editor and of the roll settings, the note switch, the five values of a weapon, the
author's pane, a section head of the grid, a sheet head, the dice, a row badge, the list roll, the
feet of a result, the steppers and no ring after a list made by Enter; 161 the header one row at a larger browser text size. 151 also holds the position field, the header links and the editor's problem links, 154 the pane's actions at 1440x789, 157 the empty list on a phone on its side. Cases 144-149 hold the ux-review defects in a real browser: 144 Back closes a record
dialog, a filter sheet and the add sheet and never leaves the page; 145 a count is said once,
also inside the sheet; 146 forced colors keep the current place and the carets;
147 a print of /s/ and the footer under a loading line; 148 the search text and the roll
stay until a reload; 149 the rows of /s/ read 1 to N. The router branches are
ports.test.ts, the announced count is resultSaid.test.ts.

Case 143 holds the split of the built app: a signed-out visit asks for neither
page chunk, a retry after a dropped connection draws the page with its
stylesheet, also with a refused stylesheet link of another origin in the document,
and a signed-in reader opens `#/homebrew` with no connection. The
state `#/lists ~ page not loaded` holds the failure line.

**How a suite reaches CI.** `tests/` is invisible to `npm run check`'s own
format and lint steps (`.prettierignore`, `eslint.config.mjs`), so a suite
there is verified only by running it. Conversely, CI picks up a new
`tests/app/` suite with no `ci.yml` edit at all: `tests/run-all.js` resolves
`app/<name>` to `tests/app/<name>.js` and logs to `test-output/`, and no hook
change is needed either.

### Whitespace text nodes are content

`.prettierrc` never sets `htmlWhitespaceSensitivity`, so Prettier uses its
default, `"css"`: whitespace around an element whose default CSS display is
block (`div`, `p`, `h1`, `li`, ...) is treated as insignificant for paint and
reflowed freely on every format, while inline elements and Svelte components
are treated as sensitive. This app also reads `textContent` and accessible
names, for which a whitespace text node between two block elements is very
significant - the two models disagree, and Prettier's own formatting can
silently change what a component renders. Where that risk is real, the whole
subtree is protected with `prettier-ignore` and pinned with a test that reads
`childNodes` directly rather than a joined string (`record.test.ts:271-279`
is the pattern) - a joined-string assertion cannot tell a split text node
from a joined one, and a split node measures a different advance than a
joined one (`git show 23c00a6^:app.js` and the deleted `FilterBar.svelte`, `git show
b6f153a5:app/src/components/FilterBar.svelte`, document a real case: a
one-space expression Svelte trims differently than the live app split one
text node into two, measuring 0.1px wider in English). Setting
`"htmlWhitespaceSensitivity": "strict"` in `.prettierrc` would remove the bug
class entirely (every element becomes sensitive, so Prettier can never add or
remove a whitespace text node), at the cost of reflowing every `.svelte` file
into the hugging style - a project-wide formatting change, not a coverage
fix, and not undertaken here.

The bars differ because the obligations do. `src/lib` is pure and has no
excuse: 95 lines, 95 functions, 85 branches, 90 statements. `src/ports` wraps
browser APIs whose success paths jsdom cannot run at all, so it sits at
70 lines, 80 functions, 55 branches, 70 statements, and the difference is
covered by `tests/app/` driving the built app in a real browser (B12).
Components are at 85 lines, 80 functions, 75 branches, 85 statements; state is
at 95 lines, 95 functions, 85 branches, 90 statements. Three components carry
their own lower branch carve-out in `vite.config.mts` - `Button.svelte` 60,
`RollSelect.svelte` 50, `Badge.svelte` 50 - each named there with the reason
(Svelte compiles every attribute into an update path a small component's own
tests cannot all reach); only `Button`'s is called out in prose below.

**A per-file rule is not a per-file *test* rule.** Nothing requires a
`Foo.test.ts` beside every `Foo.svelte`, and a rule that did would be answered
with tests asserting that a button renders a button. What is required is that
every file is *reached* by some test - `perFile` fails at 0% whether the file
has a test of its own or is exercised through a parent. `TabBar` and
`Seg` have no test files and are at 100% because `shell.test.ts` drives them
through `App`. That is the intended shape.

What this found the day it was turned on, all of it invisible to the previous
global number:

- Components, state and `App.svelte` were **outside the measurement entirely**.
  The reported 88% described `src/lib` and `src/ports` and nothing else.
- `filters.ts` had **no test file**, only incidental coverage through
  `hash.test.ts`. Decoding was covered; `groupIsAny`, `groupHits` and
  `chosenCount` - which are what the filter panel is built out of - were not.
- Five of the ten writers in `hash.ts` had **no test at all**. The parser was
  held to fixtures; the functions that produce the links were not.
- `hashRouter` was written to take an injectable window so it could be tested
  without a browser, and then was not tested.
- Three things existed with **no caller** at the time of this audit: a
  `Button.svelte`, a `statLabels` helper, and the pin-the-start-section API
  on `AppState`. `statLabels` was deleted - markup is written when a screen
  needs it. `Button.svelte` was kept and later given real callers as
  components were extracted (`button.test.ts`, and its own per-file
  threshold carve-out in `vite.config.mts` - Svelte's attribute-update paths
  make full branch coverage impractical for a component this small). The
  pin API was kept and given `app.test.ts`, because it encodes rules read
  off the live app that would otherwise be re-derived, differently, by
  whoever writes that screen.

## The unit suite

`npm run test` runs the ported modules in `app/src/lib` and `app/src/ports`, and
the components, under vitest with coverage thresholds. It is a separate pyramid
from the `tests/app/*` real-Chrome suites and does not replace them: those
drive the built app people use in a real browser; these test its logic and
components in isolation. The check prints only the coverage summary; the
per-file table prints with `npx vitest run --coverage
--coverage.reporter=text`.

| File | Held to |
|---|---|
| `hash.test.ts` | `docs/fixtures/urls/routes.json` (the tables job, and the mode of each roll section, `sectionHash` of the section it parses to), the URL ids of the source products and their old ids (`SECTION_SLUG`, `TABLE_SLUG`, `canonicalHash`) |
| `i18n.test.ts` | `docs/fixtures/statlines/equipment.json`; `fewNames` (up to five names, the rest counted, names not given counted); the labels `llms.txt` names («Импорт из файла», «Новый список», «Скачать JSON», «Скачать мои данные (ZIP)», each with its English) equal to the dictionary's; the English `printTooMany` and `providers` facts, and `sectionLabel` for every section («Списки» for `#/lists`); no ellipsis character in either dictionary; `countPiecesText` in a given plural set, both languages |
| `data.test.ts` | the real catalog (`data.js`, read by `app/src/test/loot.ts`), and the counts the README publishes |
| `money.test.ts` | the worked examples in the app's own help panel |
| `search.test.ts`, `lib/lists.test.ts`, `roll.test.ts` | stated behavior |
| `components/lists.test.ts` | the add-to-list row itself - `listMenuHTML`/`addToListBtn` and `listMemberFor(item)`'s live behavior: the button, the menu headed «Списки», a row's check, `aria-pressed` and count in words (its description), no gold, «Новый список» under a separator, the new-list form, and the toast each raises; with no sign-in configured, no control at all; over the fake cloud, the heading and the prompt in the new-list slot (focused, no row), no row while the session is unknown or the account's lists are read, the return after sign-in from a card, the bar and the record dialog with the lists holding the record first, and account lists made, added to and removed from with an undo, an own item added as a link; a new account list at the list limit refused with the limit text, the form and its draft kept; Enter in the new-list field creates the list, and a create after the blank-name error shows its toast at once |
| `components/tables.test.ts` | the plain table's own behavior - chip nav (six group chips signed out and seven signed in, «Дополнения» lit on each of the fifteen supplement tables with one picker tab that names the book and opens the sheet of the fifteen books, that book current, the chips inside one navigation landmark «Таблицы» / "Tables", the same navigation node after a table switch; a row with no relation line and no «Core» tag, another book kept), the toolbar, selection, sectioned bodies, the row/section anchor - and, off `renderSelBar` (app.js 3706-3721), the selection bar it raises once a row is ticked: the count, the cross, its own add-to-list menu, and copying the whole selection; the equipment panel's offered fields, a picked tier no row answers, the section «Без ранга» with three pieces and no chip, the mark on a row and a tile; `RowMain`'s GM-only state (the dimmed art and the name's visually hidden «, Только для мастера»); a grid tile marking the queried words of its name, a row with no query drawn whole, a table row's bare number |
| `filters.test.ts` | the facet grammar both ways, the predicate and counters the panel is built from, and `chosenLabels` |
| `rowTags.test.ts` | the catalog's tag rule (`FEATURES.md`, "Tables and search"): one case per hidden tag on `eq_weapon`, `core_item`, `wondrous` and `homebrew`; the default book is no flag here but `isCoreBook` (`label.test.ts`) |
| `components/homebrewTabs.test.ts`, `components/homebrewBulk.test.ts` | the head's tabs in both bands and their sheet; the bar's actions of the Items tab: the menu up to 760 px, the move sheet with its answers, the JSON ids, the delete, the focus |
| `components/filterPanel.test.ts`, `components/tableNav.test.ts`, `components/sheet.test.ts`, `components/selectionBar.test.ts`, `components/tableRows.test.ts` | the catalog's list head: the filter column and sheet with «Все», the fold and the focus after «Сбросить»; the two navigation levels, the picker and its sheet with the focus back on the picker after a pick, from 761 px the supplements' one lit picker tab and its sheet, the tab slot holding every group's tabs but the supplements' unseen at both bands, the source tabs and their fold; the sheet's three ways to close; the selection bar's tri-state «Все», summary and clear; a long table's first 60 rows in the first task, the budget shared by the tables of one task, an anchored table and later rows drawn at once - each state with axe; Escape in the bar: the ticks first, the mode on the next press, nothing while idle, with a layer open, once prevented or in a text field; the shared page's bar up to 760 px folds the copy and the notify into «Ещё» (`sharedListPage.test.ts`) |
| `components/keepRowFocus.test.ts` | the focus a removed row leaves: the tick of the row now at the same place, the last row's when the last left, the bar's clear control when none is left or the container leaves with its last row; a focus moved to another control or off a tick stays |
| `components/compactRow.test.ts`, `components/listFind.test.ts` | the list pages up to 760 px and their search row: the compact row's number, kind, price or another book's tag (never «Core»), its one line with no markup only while folded and no line for an entry with no text, the note and GM-only marks with their hidden names, a row the page has not read, `aria-controls` only while open, the quantity field beside the button and the text where none is; the search row's box, «Фильтры · N» and «Выбрать» last, the lists index's row with no filter props, its own box name and the count beside the box, the filter a sheet at the wide band too, no link without a copy action, the focus back on «Фильтры» - each state with axe |
| `components/hitNote.test.ts` | a read-only note up to 760 px: no toggle for a short note, one that reads «Показать полностью» with `aria-expanded` for a long one, «свернуть» once open with the focus kept on the button, no fold and no `ResizeObserver` when `fold` is false, the English names and a re-measure on resize, axe folded and open; the goldens `~ compact, long notes` and `~ compact, long note open` carry the folded and the open lead-line notes at 360 px (WebKit is not run on this host) |
| `ports/fake-cloud.test.ts` | `ports/cloud.contract.ts`, the contract every `CloudPort` meets - `auth` and `prefs`, cases A-F, `lists` through `apply`, case G (with the re-read by held revisions: every list kept when nothing changed, one updated list alone, a stale revision read and an unknown id in neither, a removed list in neither), `shares`, case H (with `read(token, revision)`: `unchanged` at the shown revision, the projection below it and after an edit, a stopped and an unknown token `shared: null`) (case I, the move, retired at R10; "Test layers", "The contract selection") - run over the fake here and over the real adapter in layer 4; the seed's own cases (a sign-in as the default user notifying once, the identities in the seed's order, unlink then the last refused, link, a port made as `gm2`, `gm1`'s preferences row and none for `gm2`, a saved row kept to its own port, no read after deletion); the seeded lists and shares pinned (every record key in `data.json`, unique ids, quantities, prices and positions in bounds, one active share per audience); plus the fake's own refusals, its test options (`linkError` refuses a link and changes nothing, `returned` is the redirect result as given, `offline` and `limits`), the lists repository through `apply` (`gm1`'s three lists with times back from boot and entries in position order, ids from `uuid(5000)`, every write bumping the edit time, an edit of an unknown row or of another user's list answered `gone` and its delete `ok`, a second entry for one record refused, a stale reorder keeping the given order with the other entries after it, a create over the entry limit refused whole with no list left, the writes beside a refused one applied, the 51st list and the 101st entry, offline and signed out answered `network`, no call for no writes offline or signed out, the call and write counters, the fault switch), the share links (the seed links read signed out with no `gm_note` key on the player one, the owner answered to `gm1` only, a list's shares to its owner only, another user's create refused, new shares counted from `share-token-1`, a removed list's link reading nothing, a GM copy with its notes and the list limit, a copy's entries counted against the entry limit, offline), a port of the same world as another user (`as()`), signed out too, an unknown `?as=` user throwing, and `installFakeCloud`; the fake's live topics: a revision bumped once per changed list per write, the seed's and a new share's topic key, one owner and one share message per changed list of an `apply` with `by: 'fake-tab'` and Realtime's `id`, `null` for a removed list and a revoked share, another user's owner topic, a malformed topic and offline answered `down`, `setLive`, `play`, nothing after the leave; contract case J over the fake; the fake's purchase requests (5 a minute per link and one more after the minute, 10 pending per list, unread for up to 30 days and once read expiring an hour later, a decision the first read with an hour left from then, a replay on its own link and the id on another link `gone`, each lines refusal, 101 lines, a stale item, an unknown or stopped link, offline, the owner's read with the prices at the send and nobody else's, apply short then clamped with the entries taken whole deleted and renumbered, a clamp with nothing left `short`, a stock lowered with no renumber, a `request` message with `by` null on a send and the tab on a decision, `request()` and `decide()` with their messages, a list's and an account's requests dropped with them) and contract case K; the fake's import (every list in call order, a retry that changes nothing, the lists and entries limits and another user's list id refusing the whole call with the lists left as they were, 1001 rows and 5001 entries refused, offline and signed out `network`, one owner message per list inserted and none when refused), `docs/fixtures/import/export.json` equal byte for byte to the export of `gm1`'s lists (here, not in `lib/`, which imports no port), and contract case L (and its notes-heavy import refused `tooSlow` with nothing written passing, a `network` answer and a `tooSlow` one that left lists failing); the seeded homebrew pinned (every source, section, item and card key of the key shape and once per account, every content, source and card taken by the validators, the axe in a section of its source, the set card in it and the rule card in none with no item naming either, none for `gm2`, ids of their own) and the fake's homebrew (`gm1`'s source and four items at revision 1 with times back from boot and the limit, fixed keys from `hb_newaaaaaaaaaaaaa` and ids from the list counter, copies apart from the held rows, a create and an id any account holds answered `ok` with nothing changed, a bad or repeated key and refused content, an item in another account's source on create and update, the limits by option with key and value, an update with its revision, the same update again `ok`, another `conflict`, none `gone`, a forced one, refused content, each list linking the item bumped once, of any user, on an item edit and a source rename, an item removed with every entry that links it, of any user, a deleted user's items taken out of every list, a source removed with its items moved to no source one revision up, a key the owner lacks, an unknown item and a previous bundle's frozen copy refused on `apply` and `import`, `relink` in place, gm1's entry linked by its key and the axe read for gm2 through `items()`, the projection of each link from its live item, of any owner, with the item's id beside it, the owner's copy and another user's linking the same items, one `homebrew` message per write with `by: 'fake-tab'` and none refused, offline and signed out, the rows dropped with the account; the cards read at revision 1, a create and an id any account holds answered `ok`, a bad or repeated key, a refused card and another account's source refused, the card limit by option and the default 100, an update with its revision keeping the kind, an item naming itself refused, the lists linking an item naming a card bumped on its update and delete and the projection embedding the named cards, a removed source's cards moved to no source one revision up, offline), and contract cases M, N and R; the fake's homebrew import and move (the rows written, then skipped, then updated with the flag and the source merged, a held card of another kind skipped, every refusal of `import_homebrew` writing nothing, the item limit refusing the call whole and 300 taken under a limit of 300, a move of every item or none with `conflict`, `gone` and `refused`, offline and signed out `network`, one `homebrew` message per import and per move), `docs/fixtures/homebrew-file/export.json` equal byte for byte to the export of `gm1`'s homebrew, `docs/fixtures/import/export-v2.json` to the export of `gm1`'s lists with the axe's live snapshot, `docs/fixtures/import/export-v3.json` to the same export with `di11` marked GM-only, and contract case O; the fake's GM-only entries (a seeded mark, the players' projection without the entry and renumbered, the GM's with `gm_only` on each entry, `relink` keeping the mark, a players' copy without and a GM's copy with it, a players' request stale, `playEntry` marking one entry as another device with its message and false for an unknown list or key, `playRemove` removing one entry as another device with its message and the same false) and contract case P; the fake's print sets (one set for the same sheet whatever the key order of an entry, each refusal of `create_print_set` and 180 entries with `q` 99 taken, the limit by option with key and value, an expired set not counted and revived by the same sheet, another reader's read with the records, `img` and counts and a deleted item counted missing, the last open moved by a read and the set gone 90 days after it, signed out and offline, the sets gone with the account) and contract case S; the homebrew re-read by revision (every row held in `kept`, a changed item alone, a table whole past 50 changed rows), the requests read (every pending head with no lines; the lines of the named pending requests only, a decided id and another owner's id absent, offline not `ok`), a statement-timeout fault through `setFault`, and a `create` or `add` of 5001 entries refused alone with no list made while the other write applies; `?hold=` holding the lines or the linked items read (`stall` never answers, `fail` answers not ok), and nothing held without it; `fillSources` (15 sources with an item each, none without `fillItems`, `?sources=` read with `?items=` only); a decision on the request's own active share topic as `{ request, status, partial }` before an apply's revision, none to the other share or a stopped one, `decideNewest`; the `print` hold (`?hold=print:fail`) |
| `ports/redirect.test.ts` | the provider redirect's way back over a stub window: the callback address, the saved record, and `takeRedirect` - no flag, a code, `error_code` over `error`, an error or tokens in the hash, a stale, future, foreign, overlong (16384) or malformed record, a 3000-character address and a prompt's action returned, a bad action dropped with the way back kept, the language of the page left (an English page returned under `/en/`, an old fragment under a Russian root stored with none) and a bad language dropped with the way back kept, a storage that throws, and the cleaned address in each case |
| `ports/supabase.test.ts` | the real adapter over stubs of the four Supabase clients (`AuthClient`, `PostgrestClient`, `RealtimeClient`, `StorageClient`): each constructor's exact options and address from one base for a hosted, an uppercase `:443/` and a local URL, the auth storage key `sb-<first host label>-auth-token`, the auth client's fetch with no session read and no tab id, the session's token read for every PostgREST, Storage and Realtime request through one fetch (a refresh, a sign-out and another account's sign-in; a header the caller set kept), Realtime's `accessToken` (the token, else the key) and `setAuth` on `INITIAL_SESSION`, `SIGNED_IN` and `TOKEN_REFRESHED` with a changed token and on `SIGNED_OUT`, nothing for a first event with no session, from a synchronous callback, the session and identity mapping, the code exchanged before the session is read, every refusal mapped (`identity_already_exists`, `single_identity_not_deletable`, a throw), identities `[]` signed out and `null` when a signed-in read fails, the way back saved before the provider call, a started redirect kept pending until a back-forward-cache `pageshow` while a refused one answers at once, a store handed in, sign-out scopes, delete then a local sign-out whatever it answers, auth changes forwarded, a prompt's page and action saved and returned by `redirectResult()`; the lists: one read with its entries embedded and sorted by position then id, newest first by `updated_at` then `id`, not `ok` on an error, a throw or no rows, a re-read with the held revisions as one `id,revision` head read when nothing changed (every list `kept`), the head read then one `in('id', ...)` read of the changed lists, the full read with no `kept` past `CHANGED_ROWS_MAX` (50) changed lists, a failed head or changed read not `ok`, the two limits read with a read that holds no revision or after a failed limit read, none on a re-read, a failed rows read keeping the due flag (a failed or thrown limit read as undefined, a null answer as null), every write through one `apply_list_writes` call with the writes as given (no call for none), each write's result (`ok`, a limit with its number or none, a refusal, `P0002` as `gone`), an answer that is not one result per write `refused`, the call's own answer (a statement timeout and a code of class `22`, `23`, `42`, `P0` or `XX` with HTTP 500 a `fault`; a lapsed session - 401, `PGRST301`, `PGRST303`, `28000` -, class `40`, a restart's `57P01`, `57P03`, `55P03`, `53400`, `58030`, a `PGRST*` 5xx, a 404 `PGRST202`, status 0 and a throw `network`; any other error `refused`), the same classifier on a share copy (with `57014` and `PGRST202` read as a plain write reads them), the `keepalive` fetch handed to the auth client and wrapped for the other three (a database write of at most 64 000 bytes flagged, a larger body, a read and an auth request not, a refused flagged request sent once more without the flag, an aborted one not; the prefix parsed as the account clients parse the configured URL, so an uppercase host, `:443` or a trailing slash still match and a path does not), and a fresh v4 id; the preferences row: nothing read or written signed out, the user's own row read with an invalid field dropped, no row as `null`, a failed or thrown read not `ok`, the whole row upserted on `user_id` and a refusal or a throw answered false; `x-dhloot-tab` on every PostgREST request (a write, a read, a `Request` input keeping its own headers) and on no auth request, `revision` in the list read, a private channel with `SUBSCRIBED` as `live`, `CHANNEL_ERROR` (`MissingPartition`), `TIMED_OUT` and `CLOSED` each one `down` that removes the channel and silences it, the leave removing it once, one tab id per port; every write RPC (`apply`, a share's create, revoke and copy) answering `network` after `WRITE_TIMEOUT_MS` with no answer (fake timers), and the timer cleared by an answer; the purchase requests: the heads' keyset pages (one `purchase_requests` select of the six head columns with no lines and `status=pending`, ordered by `id` and limited to `READ_PAGE`, a second page with `gt('id', last)` from a fresh query after a full page (1000 then 1), not `ok` on an error of any page, a throw or another shape), `lines(ids)` with no call for none and in chunks of 50 (51 ids in two calls of 50 and 1, each with the lines embedded, `status=pending`, `in('id', chunk)` and `order('id')`, a failed chunk or a throw not `ok`), and `READ_PAGE` equal to `supabase/config.toml`'s `max_rows`; a share read with `p_since` only when a revision is given and its `{ unchanged: true }` answer; a `57014` from the held-hash overload read once more with the call of before (`{ p_token }` or `{ p_token, p_since }`), its answer used whole or `unchanged`, a second failure not `ok`, and every later read of that token through the call of before, another token's through the overload, with a `SharedView` store driving the fallback and two re-reads; `create_purchase_request`, `apply_purchase_request` and `decline_purchase_request` with their argument names; the answer map (`P0002` at HTTP 500 and `42501` with the owner message `gone`, `42501` with another message `network` at 401 and `refused` at 403, `request: stale`, `decided` and `expired`, a limit with its key and value on a send and `refused` on a decision, a lapsed session, a deadlock and no answer `network`, an apply's answer read or `refused`); `send`, `apply` and `decline` answering `network` after `WRITE_TIMEOUT_MS`; the import: one `import_lists` call with the rows as given, a limit with its value, `22023` and `42501` `refused`, `28000`, status 0, a 5xx and a throw `network`, a statement timeout (`57014`) `refused` with `reason: 'tooSlow'` while a share revoke still reads it as `network`, and no answer still pending at `WRITE_TIMEOUT_MS` and `network` at `IMPORT_TIMEOUT_MS`; the homebrew rows: `load` reading both tables with their selects and `my_limit` with its key, the limit answered, `null` for no limit and undefined for a limit read that fails or throws, not `ok` signed out (no read), on an error of a read, no rows and a throw; a create by `upsert` on `id` ignoring a duplicate, its limit with key and value, `23505` and `23514` `refused`, status 0 and 503 `network`; an update by id and revision answering the new revision, a forced one without the revision, no row matched read back (the patch held `ok` with the row's revision, another row `conflict`, none `gone`, a failed read `network`), a refused and a thrown update; a remove by id; a fresh id and key; every homebrew write `network` after `WRITE_TIMEOUT_MS`; the homebrew import and the bulk move: one `import_homebrew` call with the four arguments and the counts read strictly (a count missing, fractional or negative, a key more, an array or null `refused`), a limit with its value, `22023` and `23514` `refused`, `28000` and a throw `network`, `57014` `refused` with `reason: 'tooSlow'`; one `move_homebrew_items` call with its three arguments, a `move_homebrew_items: conflict` message `conflict`, `P0002` at HTTP 500 `gone`, `57014` `refused` (never `network`), `22023` `refused`, `28000`, a 503 and a throw `network`; the print sets: one `create_print_set` call with the entries as given and its id answered, a limit with its value, `22023` and an answer that is not a string `refused`, `28000`, a 503 and a throw `network`, `network` after `WRITE_TIMEOUT_MS`; one `get_print_set` call, its answer passed through, null as `set: null`, an error and a throw not `ok`; signed out neither function called, a make `network` and a read `set: null`; `CHANGED_ROWS_MAX` (50) names the most ids of one `in.(...)`; a statement timeout (500 `57014`) of an `apply` call a `fault` with `timeout: true`; the homebrew re-read with the revisions held (the three heads alone when nothing changed, the three limits read again after a failed limit read and none after that, a failed rows read keeping the due flag, a changed or new row by `in('id', ...)`, a table whole past 50 changed rows, a failed head or changed read not `ok`, every map empty read whole) |
| `ports/supabase.real.test.ts` | the real adapter over the real auth-js, postgrest-js, realtime-js and storage-js with `fetch` stubbed and a memory store: a session stored under `sb-<ref>-auth-token` sends its token, the key and the tab id with `prefs.load()`'s read of `<origin>/rest/v1/user_prefs` and no auth request; a redirect code and the verifier stored under `sb-<ref>-auth-token-code-verifier` post to `<origin>/auth/v1/token?grant_type=pkce` with the key alone, store the session under `sb-<ref>-auth-token` and remove the verifier; a Google and a Discord start each leave a new verifier (jsdom does not navigate) |
| `ports/lazy-cloud.test.ts` | the lazy port: loaded once on first use, every method delegated, a loaded port's `null` identities passed through, a subscription made when the port arrives or cancelled before, and a failed load answering signed out and refusing (preferences unread, a save refused, the lists unread and an `apply` `network`); a loaded port's preference and list answers passed through, and `newId()` answering before the load; a subscribe that waits for the load, a leave before it that subscribes nothing, `down` when the load fails, and `tab` empty before the load and the loaded port's after it; every request call forwarded, and a failed load reading no request and answering `network` to a send, an apply and a decline; an import forwarded, and `network` when the load fails; every homebrew call forwarded with `newId()` and `newKey()` before the load (the import and the move included), and a failed load reading no homebrew and answering `network` to every homebrew write; both print set calls forwarded, and a failed load answering `network` to a make and not `ok` to a read; the held homebrew revisions and a lines read's request ids forwarded, `lines` forwarded with the other request calls, and a failed load answering not `ok` to `lines`; `session()` rejecting when the load fails, a failed load tried again on the next call and a subscription made before it attached after a later success; `onLoadFailed` told once per failed load to each listener, whichever calls shared it, and nothing after its unsubscribe or a success; with no stored key and no provider return, `session()` and `redirectResult()` null with nothing loaded, and a load for a stored key, a provider return, a call that needs the client, the key's `storage` event and the shown-again signal with the key (the subscription attached and told the next change), none for another key or a subscription removed before the key appears; `authKeyOf` equal to the keys `supabase.test.ts` pins |
| `lib/homebrewFile.test.ts` | the homebrew files `homebrew-v1` and `homebrew-v2`: the drift guards (v1 by its literal `$id` URL and `version.const` 1, v2 by `HOMEBREW_SCHEMA` and `HOMEBREW_VERSION`; consts, property names in export order, `required`, closed objects, every property and definition described, the bounds equal to the validators' constants and the call ceilings at least three times the default limits, the key, relation id, damage and link patterns, every enum; `import-v2.json`'s and `import-v3.json`'s copies of `key`, `relationId`, `eq`, `stats`, `trait`, `range`, `damage` and `damageType` deep-equal, its `snapshotSet` and `snapshotRef` closed with the card fields' bounds and patterns, its snapshot's item fields equal); `parseHomebrew`'s every reason (not JSON, not a homebrew file, another version with its value, no version, empty), the file keys' type and bound and an unknown key, every object rule at its path (a name problem at the object itself, a key's shape and repeat, a card's missing kind and a set card's link, a `book` and a `section` that name nothing, a section with no source), the line of one equipment type in the file and in the account with an own item the file replaces left out, the 50-error cap, the `\r\n` and `\r` turn, the notes (a relation that names nothing in each field, a held card of another kind); every hand-test file of `docs/fixtures/homebrew-file/` canonical and held to its expected result, the file name naming the case; `toHomebrewFile` by creation in schema key order with `book` as the source key and empty arrays written, version 2 byte for byte also with no book items, `homebrewText`, and `export.json` read back clean; `bookItemsDropped` (0 for version 1, a held card stripped, none held, the file's other ids, a subset, a superset, the other kind, a card the file does not name); `deriveFile` (every key the account does not hold derived with each reference field followed, a catalog id, an outside `hb_` reference and a card's `items`, a held source keeping its sections, every key held returning the file itself); `newItemCount` with none, some and all keys held |
| `lib/homebrew.test.ts` | `hasName` over every character of the space class and four that name (U+200B among them), `editLang` with U+180E; `docs/fixtures/homebrew/`, shared with `tests/db/homebrew.test.mjs`: every item and source case with exactly its problems (U+0000 refused here alone: `jsonb` refuses it at input, so no fixture carries it), every card case of `cards.json` with exactly its problems, the relation cases and the `self` rule, every snapshot case written by `recordOf` with its cards and valid, every invalid snapshot refused, the maximal snapshot under `SNAPSHOT_BYTES` and the maximal snapshot with cards over 75 000 bytes and under it, the relations and cards of `withRecords`, a missing or empty language filled from the other, `keyFrom` over fixed bytes, 9 bytes refused, `canonJson`; `copyRows` under the given key with its cards under derived keys, each language numbered against its own names, and of a catalog record; `copyName` (a free name kept, the smallest free number, a 120-code-point base cut, a source's «(N)» not parsed, `X (301)` at 300 items); `copyContentOf` over every record of `data.json` with no problems and its kept and left-out fields; FNV-1a 128 of `''` and `'a'`, `derivedKey`'s three vectors and pattern, `ownKeyFor` keeping a held key and a catalog id; «Сохранить себе» copies with no set and no set card (`copyRows`, `copyContentOf`) |
| `lib/importReport.test.ts` | the lists import's report builders: every error kind of the parse as a line in Russian and in English (missing, type, an id pattern, not an object, long, range, enum, extra, many entries, many lists, a homebrew id, a snapshot), the file's own lines before each list's block, a block's head with the no-name text and a name cut to 40 characters, an entry named by position and item id and by its record when a name lookup knows it, the skip lines (unknown, repeat from the first position, unheld; never the raw id), every refusal's key and version, and `lineText` for each shape of line |
| `lib/homebrewReport.test.ts` | the homebrew import's report builders: every rule of the parse as a line in Russian and in English (an extra key, a type, too many items, a required field, a long text, a long list, an enum, a range, the threshold order, a line of another type, a damage pattern, a key pattern, a control character, a repeated key and a repeated relation id, the item naming itself, an unknown book and section, a card kind), the allowed values of every enum field in both languages, an item placed by position and quoted name in the language on screen, a value cut to 40 characters, the note lines (a relation that names nothing, with the file's own key for a derived one, a held card of another kind) and every refusal's key and version |
| `lib/bundle.test.ts` | the lists file `import-v1`, `import-v2` and `import-v3`: the drift guard (the schema's `$id`, consts, bounds, enums, pattern, property names and `required` equal to the validator's constants and key lists; every property described; the schema's example equal to `example.json`); `parseBundle`'s every reason (not JSON, not a lists file, another version with its value, no lists), every error kind at its path with its list and entry index (missing, type, long in code points, range, enum with homebrew, extra at every level, many for a 1001st list and a 5001st entry), the walk order, the cap of 50 errors and the count of the rest, a value cut to 40 characters, the skips of an unknown id and a repeat; the fixtures (`example.json` clean with every id known, `errors.json` its four errors in file order, `unknown-id.json` its two skips, `v4.json` version 4, `export.json` clean with no row key); the first `json` block of `llms.txt`'s section imports clean; `from-llms.json`, the blind round's file, clean and doing what the GM asked; `toBundle` sparse and in key order, a blank name written as untitled, the round trip; `importPlan`'s ids and positions after the skips; the file names; `decodeText` strict with the byte order mark dropped; a refused file's `names` (a list's name when it is a string, none when `lists` is not an array) and an entry error's `item` (the entry's own valid id, read before its keys); `overBounds` (more than 1000 lists, the names of the lists past 5000 entries in file order, nothing in `export.json`); `dataFileName` by the local day; `import-v2`: its drift guard (its `$id` and version 2, version 1's keys and bounds kept, `snapshot` added, the source enum, closed objects, the tier rule and the byte bound described; each bad tier of a snapshot named at its own path, and the file taken after its repair) and a v2 export with an embedded set and rule card (`url` `""`) and `example-v2.json` passing a walk of the schema; version 1 and 2 read; `example-v2.json` read, `errors-v2.json` its `snapshot` and `hbId` errors, a snapshot of another key, an official entry with one and another source refused, a homebrew entry and a snapshot refused in version 1, a homebrew entry never skipped as unknown and its repeat skipped; the optional snapshot (an entry without one read as its key, the `hbId` error once for an id that is not a key, the schema walk of `keys-only-v2.json` and of an entry without one, `then` requiring no `snapshot` in both schemas), the `unheld` skip and the order unknown, repeat, unheld, `keys-only-v2.json` with the axe held and with nothing held (a skipped entry is no first), the plan linking the held axe and copying the lamp only, `withCopies` never copying an entry without a snapshot, a version 3 entry without one keeping its mark, 5000 entries split by 300 held keys, 101 entries with one unheld planned as 100, a list of unheld skips imported empty; `importPlan` sending every homebrew entry by its key, with one fixed copy per distinct key and snapshot the account does not hold (a later differing snapshot, and a card variant, under a new key), a held card named instead of copied; `toBundle` writing version 1 with the homebrew entries left out and counted, and version 2 with a snapshot, read back; a snapshot without one of its four texts, and an embedded set card without one of its four or a rule card without one of its seven, refused as `snapshot`; `bedroll-shop.json` clean, a walk of the schema, each snapshot equal to `recordOf` of its `bedrolls.json` item, six links with no copy when the account holds the bedrolls and six copies with their cards when it does not; `export-v2.json` clean with the axe as its one homebrew entry; `withCopies` copying a key the account no longer holds with every id kept, and the plan itself when nothing changed; `import-v3`: its drift guard (its `$id` and version 3, the entry keys with `gm_only` a described boolean, every other definition, the entry without `gm_only` and the root equal to `import-v2`'s) and `example-v3.json`, `export-v3.json` and `errors-v3.json` by a walk of the schema; version 3 read and 4 (`v4.json`) refused with its value; `gm_only` true read as the mark and false as none, `errors-v3.json` its two `type` errors with the limit `boolean`, `gm_only` refused as `extra` in a version 1 and a version 2 file, a homebrew entry with its snapshot and the mark; `toBundle` writing version 3 with `"gm_only": true` after `gm_note` on the GM-only entry only and before a homebrew entry's snapshot, read back, and version 1 or 2 with no mark when the only GM-only entry is left out; `importPlan` writing `gm_only: true` on a GM-only entry's row and no key on a shown one's, and keeping it on a fixed copy's link under its key or a new one, the copy unmarked; `export-v3.json` clean with `di11` as its one GM-only entry; `llms.txt`'s version 3 example equal to `example-v3.json` and clean |
| `lib/zip.test.ts` | the data zip: `crc32`'s check value, `zipStored` writing `data.zip` and `data-homebrew.zip` byte for byte, the DOS time and the UTF-8 flag, a round trip of several files; every rule of the reader's contract (`CONTRACTS.md` section 4): no throw on 200 seeded random buffers and every truncation of `data.zip`, no end record or a comment that does not end the file, each bounds breach, the local name and the stored sizes agreeing, the directory's sizes and CRC with flag bit 3, encryption, zip64 markers and a zip64 locator, a second disk, 1000 entries taken and 1001 refused, the counts agreeing, the CRC, a name without flag bit 11; `readDataZip` for `lists.json` and for `homebrew.json`: the named file at the root over a folder's, the shallowest folder's stored one, `packed` for a deflated one, `missing` for none, `many` for two at one depth, the other data file reported as the sibling and never among the other files, the archiver's files and folder entries ignored, five other names and the count of the rest, a byte order mark dropped and `notText` |
| `components/accountPage.test.ts` | `#/account` over the fake cloud: the chooser and its consent links in both languages, sign-in (a prompt's page and action handed to the port, and the return to that page), the redirect state, the title and the loading line while the session is unknown, the five sections as `gm1` in two columns of the page order (no «Вы вошли как», no checkbox, no sign-out note), the badge «Сейчас» on the provider in use and the session's line while the identities are unread, failed or name no row, the delete confirm's list (the counts read, a zero left out, none never read), its `danger-fill` final button and the focus back on «Удалить аккаунт...» after «Отмена», «Ваши данные» (the zip downloaded with its dated name, disabled while the lists load, the failed read and «Повторить»), the Display section (every control reading and writing its setting to this browser and the row, `notifyGm` in the row only through the select «Когда беру из чужого списка» with its three answers and no hint, the two print segments, every segment neutral, no lead line in either language, a pinned table read as «Таблицы», a refused `setHome` toast, absent signed out and while the session is unknown, enabled while an account action runs), disconnect and its hint, connect and `redirecting`, the already-linked alert from `link()` and from the redirect, sign out and everywhere (`'global'`) through `AppState.signOut`, delete with the typed word (trimmed, any case), cancel, every refusal's toast, identities that cannot be read (the alert, no Connect), an account with no provider identity or no email, English, and axe in each state; the start-section option of `#/lists` «Списки» / "Lists"; «Удаляем...» on the disabled delete button while the delete runs; the print defaults as two named rows «Цвет печати» and «Размер карты», axe |
| `ports/ports.test.ts` | every way the browser says no: storage that throws, a page outside a secure context, a dismissed share; and the hash router against a fake window, a typed old fragment of the route on screen rewritten to its path with no announce; the page port firing on `visibilitychange` to hidden and on `pagehide`, not on visible, and unsubscribing both; `visible()` read from the document, and the fake in sight until hidden and again once shown; `reload()` through the window's location and `online()` from the navigator, the fake counting reloads and dropping and returning the connection; a failed app stylesheet loaded again, once for two calls, and a foreign, disabled, in-flight or removed one left alone; the scroll port's scroll to the top, at once and settled |
| `state/app.test.ts` | settings read as untrusted data, which address may be pinned, a refused write, what an old section name sets, an old `#/l/` address kept at construction, after `start()` and through `go()`; the default print layout in `dhloot.prefs.v1` (read at boot, live's `{ view }` shape, broken JSON, written whole by the default setters); a page switch lasting the visit (what is shown and not the default, nothing stored or saved signed in, cleared back on the default, dropped by a Display setter, kept over the account's answer, a new `AppState` showing the default); account preferences (the account wins and saves nothing back, a `home` pinned without navigating, removed at the default or ignored when refused, a first sign-in seeding five values and `notifyGm: 'ask'`, `setHome` (a section, a table, `#/tables/frames`, the default, a refused record or write), `notifyGm` (`ask` by default, in the row and no storage key, applied from a row, `ask` for a row without it and for a new user after another chose `always`, nothing saved signed out), a failed read applying nothing, each setter saving the whole object once signed in and none signed out, a pending read losing to a local edit, sign-out clearing nothing, another user pulling again, the shown-again signal pulling or, after a refused save, saving); account lists (where a list is made in each session state, `none` with no sign-in, the lists read on sign-in, a prompt remembered until `#/account` is left, the return after sign-in with the bar's rows, taken counts and menu or a card's menu, a redirect's action run once the lists are read, a save an older build left for an old `#/l/` address dropped with no list made, sign-out off an account list's page, the shown-again signal and the 45 s re-read on the index and an account list's page only); the account's write buffer (sent at once when the tab is hidden, before a sign-out and at most 5 s for a write that never answers, before a share link's copy and no copy offline); the poll gate: the two 45 s cases with the fake's Realtime off, a share page read on no 45 s tick while its topic is live but still when shown again and again once Realtime is off, the account read on no tick while the owner topic is live and a failed first read still retried, the owner topic left on sign-out, and a share page whose first read failed read again on the next tick and when shown again with no press; purchase requests (no store with no sign-in, the owner's requests read after the lists and cleared on sign-out, on sign-in and on `stop()`, read on the 45 s poll only while the owner topic is down on the lists pages, and when the tab is shown again, `requestToken` for a reader other than the owner only, an unanswered question dropped by a navigation and a cleared selection, a remembered answer saved to the account); the exports (every list as the dated file in the index's order, the given ids in the index's order whatever their order, one list as `<name>.json`, the text equal to `bundleText(toBundle(...))` with the entry names in the language on screen and both notes, a failed download toasted with no bounds toast, the data zip of type `application/zip` whose `readDataZip` gives the same `lists.json`, a list past 5000 entries downloaded whole with the over-bounds toast naming it, past 1000 lists, and both in one toast, a lists file past 5 MB said alone and in the zip, the zip's `homebrew.json` past 5 MB said in both languages, gm2's and gm1's zips restored into an empty account through `parseBundle`, `parseHomebrew` and `toHomebrewRows` with a fixed copy, then a link to it, a lists file whose copies pass the item limit refused whole with nothing written, the copies of a failed lists call kept and linked on the retry, nothing with no sign-in), a toast redrawn in the language switched to; signed out, with and without a cloud, another tab's language, start and display defaults followed with no reload and a page's print pick kept, a bad value after a good one read as the boot's fallback with nothing written, another key ignored, nothing followed signed in or after `stop()`; `ownKeyFor` memoised and following an own items change and a user switch; the export bounds over lists seeded past 5000 entries; a print of a key the reader also holds resolving to the record the page draws (another account's item on `#/h/` and `#/s/`, the own one on `#/tables`); a print that leaves out entries with no record says how many, joined to the 180-card cut, and a pending print says no count; on an account list's page, the open list's linked record of a key two lists link from two accounts; the new-request toast: one, two on a list and several lists, a 200-character name whole, «Открыть» / «Показать» by route and language, the focus flag set by the move and dropped on leaving, none on a refused move, waiting behind an undo and an error toast, replaced by a plain toast or the decline toast, losing the waiting slot to a plain toast and never taking it from one, held in a hidden tab until shown, dropped on sign-out; a chunk that fails to load (no toast at the first failure, `stale` and the action toast «Обновить страницу» at the second, none for an inline caller, nothing counted offline), the reload after the editor's leave question, a returned draft its editor has not taken asked for too (the reload and a closing tab, not a navigation nor the sign-in); an account client that did not load (nobody signed in and nothing said at boot, the reader signed in at the next visible tick, the stale toast at a second failure and not again at the next tick or `online`, each failed «Войти» press counted in a tab with no stored session and the stale toast at the second and each later press, a failed load that another tab's sign-in starts counted, no read at a hidden tick and a read when shown again or when the connection returns); no 45 s re-read in a hidden tab |
| `lib/printSet.test.ts` | the entries a press stores from each record source (catalog, own, linked, a share's snapshot, the item view), the count clamp, the first of a repeat, the cut at 180, 181 and 300; every shape `create_print_set` refuses but the byte bound; `get_print_set`'s answer read in order with the picture merged, an unknown catalog id dropped and an invalid record counted; the 90 days in the gone line and both privacy pages |
| `lib/cloudLists.test.ts`, `lib/ago.test.ts`, `lib/pending.test.ts` | an account list's rows mapped to the local shape (order by position then id, a key only when set), the rows of new entries, the limit texts, a share link's projection mapped to the shared page's shape (the link's notes only, an unknown record dropped and counted), the active share of an audience over its stopped ones; "edited N ago" in both languages at every step and "Updated N ago" at two; a pending action read as untrusted data; `sameProjection` ignoring the revision, the time and the topic key and failing on the audience, the list or an entry; `itemOf` reading `updated_at` and dropping one `Date.parse` cannot read |
| `state/itemView.test.ts` | the `#/h/` item over the fake: loading then ready with its record, related items and the relation lines of its index, `mine` for the author and a re-read on a user change keeping the objects of an equal revision, a failed re-read keeping the shown item, an edit drawn, an item deleted turning `gone`, an unknown id `gone`, a failed read and `retry()`, `close()`, the author's relations over a reader who holds the same key, one index over 300 related items; `changes` counted only for a changed re-read of a drawn record, `updatedAt` from every answer, both reset by `open` of another id and `close()`, an older re-read answer that lands last dropped |
| `components/itemPage.test.ts` | `#/h/<uuid>` through `App`: `ErrorPage` for a malformed id with no read, «Загружаем...», the failed page and «Повторить», `ErrorPage` for an unknown id, an address of 500 characters cut at 80, a reader signed out and signed in (the path line, «Сохранить себе» in «Ещё» with its second line, no edit or table link), the name once as the `h1`, the three relation lines and the set bonus with every link an item address, the author's page, a rung opened on its own page; the page clearing a sign-in's copy for the author and for a gone item; axe in each state; «Обновлено N назад» under the heading (`UpdatedLine.svelte`) just now, minutes and days, no line with no `updated_at`; «Предмет обновлён» once per changed re-read and `noItem` once after a drawn item goes, nothing on a first read that finds nothing, axe in each |
| `components/rollPage.test.ts` | the shell of the nine roll pages through `App`: the `h1` «Бросок» in both bands and with nothing to roll, the mode links in the head from 761 px in the Head Order Rule's order, the picker row of the narrow band (the picker and «Ещё», also with nothing to roll), the results line, «Настроить», «Ещё» and its order, its focus and Escape, the two panes, a band change (a focused mode link kept across 761 px), the focus on the lit control after a mode switch by a mode link or by a supplement at `wide` and `mid`, Escape folding an open «Настроить» with the focus kept on it and leaving Escape to a menu open over the settings, axe in both bands |
| `components/pageHead.test.ts` | the page head alone (DESIGN.md, "The Head Order Rule"): the DOM order with the pills in the row and after the primary, the third level after the head, no pills box without pills, the focus kept on a pill across 1000 px, axe in both forms |
| `components/rollResult.test.ts` | a result's row through `App`: one group named by the record, three labeled controls, outside the plate, no «Печать», the copies, the focus return, a failed copy, the add menu and its side (down near the page top, up with room above, up from a pinned box), axe; a Core result with no «Core» badge and no relation line, another book's badge kept. `orGrid.test.ts` names the `faces` container for one and two results, not for four |
| `lib/catalogRoll.test.ts`, `components/catalogPanel.test.ts` (`catalogRoll.ts`, `CatalogPanel.svelte`) | «Вся база»: the pool counts of the shipped catalog per type and tier, frames off and on, a line once at two tiers, no starting inventory, the book and frame rows, the tier rule, the any-tier rule and `print_rarity`, the draw with no record or line twice in type order, a count per type, the whole line of an excluded rung removed at every tier, the reroll, the clamp; own items off (absent) and on (once), the `recordOf` input, an own line and an own item on a catalog line, 300 own items; through `App`: the first screen and its arrival draw, the count clamped, the reroll and its focus, «Поделиться» in «Ещё», «Настроить» open with the fold, the mode switch keeping each count, the tier picks and the empty plate, the set actions in «Ещё» and in the results line, the draw's add sheet (its lead, no copy fold, the add, the focus back, the entry limit refused whole), the signed-out prompt, the own items switch; axe on each open state. The `addDraw` return is `lib/pending.test.ts` and `state/app.test.ts`; the `#/roll/catalog` states are goldens and a `FIRST_SCREEN` row |
| `components/rollSelect.test.ts` | the picker: the name and the value, a change, axe |
| `components/pickRow.test.ts` | the action row: its order, one primary, «Изменить» for the author, «Ещё» and its items, no image item with no art, the signed-out second line, a press and Escape returning the focus, a list note in a copied text; «Сохранить себе» through `App`: the sign-in prompt and the copy after the sign-in, a failed own-items read after it saying `hbLoadFailed` with nothing written, a modal's return to the item's page, a second press making «X (2)», a new copy after a reload and for a reader who holds the author's key, the first press relinking every linking row and the second none, the relink line on `#/h/` and in a list row's modal with the relinked toast and its «Изменить», `hbNotReady` with nothing written, the refusal, limit and network texts, a lost answer that landed taken as a save, an ok answer that skipped the item with a failed read relinking nothing; the second line's id in the item's `aria-describedby`, gone once nothing links the item; on a catalog record the item disabled while it writes and kept after two presses, no item with no cloud, an unknown session, own items loading or failed, the signed-out action with the record id and a modal's return to `#/i/<id>`, one copy after the sign-in, English; axe |
| `state/sharedView.test.ts` | the open share link's list over the fake: loading then ready, gone for an unknown token, error offline and ready after `retry()`, a re-read that finds nothing new keeping the same object, the owner's edit and a deleted link re-read, a failed re-read keeping the row, the owner check per user id, an answer for a closed token dropped, `close()`; live: the share topic joined once the list is drawn, another device's edit drawn after `COALESCE_MS` with two messages read once, a drawn revision or another shape reading nothing, a revoke drawing `gone` and leaving the topic, `close()` leaving it, a GM note edit on a players' link moving the time with `changes` at 0 and a rename bumping it once; a failed first read read again through `refresh()` with no `loading`; a share topic decision passed to the hook with no re-read |
| `lib/live.test.ts` | the feed's transitions, every pair of the table and `null` for every other, the backoff doubling from 2 s with +/-20 % and capped at 300 s, and the message readers (a purchase request's `request` event not read as a list message, a share topic's decision not read as a revision): the accepted shapes (Realtime's extra `id` included) and the refused ones |
| `state/liveFeed.test.ts` | the feed over a stub events port with fake timers: one subscribe per topic, the first topic left for another, a read on the join, `down` after 10 s with no join and a rejoin after the backoff, a read and a rejoin after a loss with the delay doubling, the backoff reset by a join, a late join, the 5-minute read only while live, `stop` leaving and clearing every timer, a message passed on only while live and never from a left channel |
| `components/sharePanel.test.ts` | the share panel through `App` as `gm1`: both seed links and no create, both links made on open for a list with none, a deleted link kept deleted on the next open until «Создать ссылку», «Скопировать» writing `<base>#/s/<token>` with each row's toast and the hint, naming the GM notes and the GM-only items in RU and EN, a failed change keeping the row, a refused one reloading the panel, a failed read and «Повторить», a list made a moment ago whose buffered create is sent before the links are read; axe open, deleted and failed; «Удалить ссылку» asks the browser's confirm in both languages, and «Отмена» keeps the link and calls no revoke |
| `state/cloudLists.test.ts` | the account list store over the fake, with fake timers: each writer's effect equal to the local store's on the same input and the fake holding the result; the write buffer (nothing sent before 2 s after the last edit, the wait restarted by every edit, ten quantity presses one write, a typed name one write, a list's create before its entries' edits in one request, an edit made during a flush kept for its own window, no merge into the request in flight, a buffer over 60 000 bytes sent as several requests one at a time and in order, `flushNow()`); a lost network keeping the whole request and sending it again with the edits made since, retried every 15 s, on `retry()`, on `refresh()` and after an edit's quiet window with «Не сохранено» kept; a limit and a refusal toasted and re-read (one toast per flush), a refused create taking its buffered writes along, a request refused whole; a row deleted elsewhere (no toast, a re-read, the list's other buffered writes dropped for a gone list, only the entry's for a gone entry, a later refusal of a gone list quiet, a replayed false `gone` keeping the rename); a request the database keeps failing (a fault as a lost network twice, the split at the third counted fault, a lone write dropped, a dropped create's writes, a network answer neither counting nor resetting, results and a whole refusal resetting, the cap ending with the buffer and on `clear()`, at most one counted fault per 15 s, a fault after a long quiet counted); `clear()`, a read overlapping an edit read again, and a re-read that finds nothing new keeping the same array and lists while an edit replaces only its own list; the owner topic: its own write reading nothing, a revision already read or another shape reading nothing, another device's edits read once after `COALESCE_MS`, a list deleted elsewhere read, a message while a write waits or is in flight read only once the buffer is empty, the topic left on `clear()`, every message and the join's read passed to the owner's requests with a `request` event reading no list; `refresh()` while an edit waits reading the account once the buffer drains; an import (the buffer sent before it, the index kept drawn and the imported lists read after it, `clear()` during the call answering `network` and keeping nothing, a lost answer whose lists the read finds answering `ok` and one that wrote nothing `network`, a refusal passed on with no read, new ids per `importRows` call and the same rows sent twice carrying the same ids); a batch removal (two removals of one tick in one request, a refused one drawn again with one toast and the other kept deleted). A write with no answer in 20 s is kept and sent again, as a lost network is: "keeps the whole request on a network failure and sends it again with the edits made since, in one request" and "a lost network". A statement timeout of 200 writes is sent again at once as two of 100 with no wait and no `failed`, a lone timed-out write keeps the counted fault path; a row answered below the held revision keeps the held list, a read that answers after a newer one is dropped, and a read dropped for an edit still applies its limits.; `full()` false with no limit known and below it, true at it and with a list made and not yet sent |
| `components/signInPrompt.test.ts` | the sign-in prompt: one line and one «Войти» that remembers the page and the action and opens `#/account`, «Отмена» in the compact form only, and axe on the plate, compact and boxed forms |
| `lib/prefs.test.ts` | the preferences reader: each valid field kept, `notifyGm`'s three answers kept and any other value dropped, each invalid one and every unknown key dropped, a non-object read as nothing |
| `components/shell.test.ts` | the frame: labels a screen reader needs, the language switch and what it redraws, which tab is lit, the address on the way in, the account control (none unconfigured, where `#/account` is the not-found page with the address kept; «Войти» signed out; the initial and its name signed in; nothing until the session is known; `aria-current` and the title on `#/account`; signed in a menu button with `aria-haspopup`, `aria-expanded` and `aria-controls`, opened and closed by a press and closed by a navigation), which job and mode are lit (a supplement lights «Бросок» and the menu button with its name), the lists job in a build with sign-in and three jobs without one, one job list that moves between the header and the bottom bar with its focus, the header and the bar leaving in a short window, the header wordmark «Лут» / "Loot" with the mark, the ring on `#/account` alone, with the lists job lit on `#/lists` and `#/lists/<id>`, the homebrew job on `#/homebrew`, its tabs and the editor, and no ring on `#/i/ci1` and `#/roll/std`, «Войти» as visible text, the chevron after the initial, `data-lists` (absent signed out and with no sign-in, `pending` before the session, `loading`, `ready` and `error` signed in), `#/lists`, `#/lists/<id>` and `#/l/` with no sign-in drawing the not-found page with the address kept, and axe on four states, a toast redrawn in the language switched to, focus kept; the tab title of `#/lists` «Списки» / "Lists"; an account list titles the tab with its name and a rename retitles it; the `(N) ` prefix for unread requests, none once read, expired or at zero, and `data-requests`; a toast whose action moves to a page (the new-request toast): no focus taken, paused under the pointer, hidden before the move, a focus left on the page handed to `#main` and one the move placed left alone; a link or a move toast that held the focus and is replaced by an error gives the focus back to its origin, else to `#main` (rule 20), with axe; the page of an address with no page (`NoPage`: the address in code, cut at 80 characters, in both languages, home first, the status region saying the title, axe) and a page that throws (the boundary's `ErrorPage` with the message, axe, and «Обновить страницу» drawing the page again); the new page a link opens at the top, a Back or a row link left where the browser puts it, and the focus on the row of the record that was left after Back or after the dialog's page link |
| `components/listsPage.test.ts` | `#/lists` over the fake cloud: a card per list newest edit first with its known-record count, thumbs and the raw text-node structure, no tick and no red «Удалить» outside the selection mode; the head at both bands (the pin, the import toggle and the primary from 761 px; the primary and «Ещё» with the import and the pin up to 760 px; signed out the pin alone; no sub and no help); «Новый список» opening the labeled field with the focus, Enter and «Создать», «Отмена» and Escape with the focus back, a blank name kept, the limit toasted with the field closed and the count red; the count line with «Выбрать», the search from the eighth list with the count in its row from 761 px and under it up to 760 px; the first 24 cards, «Показать ещё (N)» with its focus move, 150 lists at three times the default; the card's «Ещё» (Открыть, Скачать JSON, a separator, «Удалить список») with its download, its confirm and its focus moves; the neutral chip «Новое в списке (N)» for requests and notices, in the link's name, gone once they expire; the selection mode (the bar's «Все» focused, the ticks, the neutral ticked card, the download, the delete with the mode kept on, the last card leaving the mode, «Снять выделение» back to «Выбрать»); the empty plate, the signed-out plate, loading and a failed read with the retry focusing the primary; the import toggle and its panel; axe in each; from 761 px the import in the count row before «Выбрать», not in the head; a create after the blank-name error shows «Список «Клад» создан» at once |
| `components/accountMenu.test.ts` | the header's account menu through the app: its two items in order, the first focused, Down/Up/Home/End with wrap-around, Escape closing it and focusing the control, an outside click, Tab and a link choice closing it, «Выйти» through `AppState.signOut` with its toast and the error toast on a refusal, axe open; on its own, a click on the control left to the control |
| `components/recordPane.test.ts` | the detail pane on a table (`RecordHost`, `RecordPane`, `WalkNav`): empty on arrival, a press that fills it with the row marked, the status and no dialog, the walk with its disabled ends and their focus, a keyboard press and Escape with ticks and with an open menu, a query that leaves the record out, the crossing of 1440 px and of a short window in both directions; the walk in the dialog and the focus after its close; axe |
| `components/tabBar.test.ts` | the job row: four links signed out and five signed in, with their icons and `data-job` in both languages, three with no sign-in, one job lit with `aria-current` on a roll, a table, a search and a lists route (a legacy roll name and a supplement light «Бросок»), none lit on `#/i/`, `#/p/`, `#/s/` and `#/account`; the count of new requests at 0, 1, 99 and 120 with its spoken text; «Бросок» linked to the tab's last roll section and to a pinned roll section; axe |
| `components/modeRow.test.ts` | the modes of the eighteen roll sections: from 761 px four controls (the three own modes and «Дополнения») with `data-section`, the lit one with `aria-current` and its text equal to the page's H1 (Arazo's Artifacts named as the one departure), none on the other routes, the English names, the «Дополнения» button opening the sheet and returning the focus; up to 760 px one picker named «Режим броска: <имя>» with `data-section` and no `aria-current`, the sheet titled «Бросок» with the eighteen links in order, the open one current, «Закрыть» and a same-mode press returning the focus to the picker; axe closed and open (Escape is case 116) |
| `components/pickerButton` (`PickerButton.svelte`, `PickerRow.svelte`, `SheetLinks.svelte`) | reached by `modeRow.test.ts`, `tableNav.test.ts`, `homebrewTabs.test.ts`, `rollPage.test.ts` and the page tests: the picker's name, the sheet's links with counts and the caption group, the picker row's order (picker first, «Ещё» last) on a roll page with and without data; the face and the 8 px place are `app/states` cases 83, 89, 91 and 96 |
| `lib/nav.test.ts` | the jobs and the modes: every roll section lights the roll job and itself as the mode, only the fifteen supplements count as supplements, the tables, search and lists jobs have no mode, the own items light the lists job, a record, a shared list and the account light none; `SUPPLEMENTS` in the order of the tables page's book row, `roll/bw` last |
| `lib/realms.test.ts` | every Many Worlds Tavern realm in release order, each name in both languages, the raw id for an unknown realm |
| `lib/families.test.ts` | every Formidable Flasks family in book order, each name in both languages, the raw id for an unknown family |
| `components/sections.test.ts` | the four picker roll pages through `App` (`PickerRollPanel.svelte`): Vault of Ages by division, communities, the six realms of Many Worlds Tavern (the first realm open, «Мир», the supplements chip lit, Warrin' Warrens rolling 1-21 at random to its 21st card, a held 21 put back to one in a 20-card realm, a held 2 put back to one from The Drome to Hornet Hold, the names in English, no realm rows saying the data did not load), and the seven families of Formidable Flasks (book order, «Семейство» / "Family", a held 2 put back to one in another family); a dataset that did not load; axe on each |
| `components/listPage.test.ts` | `#/lists/<id>` - off `renderOneList` and everything it draws (app.js 2933-3128, the address at 1537-1607, the handlers at 3944-4571): the address kept on mount and on an edit, an old `#/l/` link drawing the not-found page with its address kept, the title input and the actions row, the money picker and its help, the list note, the roll panel (folded/absent/rolled/reset), select-all, a row's position/qty/gold/note/remove with undo, copying, deleting, a row's own modal, the drag port's `onDrop`, `noData`; an account list over the fake cloud: its address kept, no link buttons, «Сохраняем...» (with `data-saving` on the status while a write is buffered or in flight) / «Сохранено» / «Не сохранено» and «Повторить» in the sub with only the failure announced, delete with the confirm and no undo, and the not-found states of an account address (signed out: the error page «Войдите, чтобы открыть список» with «Войти» and «Открыть таблицы»; pending; failed; not held: «Этого списка нет в вашем аккаунте» with the email, or without it, «Списки» and «Открыть таблицы»; one `h1`, axe); `data-live="live"` on the account sync status once the owner topic joins, none with the fake's Realtime off; the requests panel after an open share panel and before the money row; «Скачать JSON» after «Скопировать текст» on an account list, downloading `<name>.json`, a toast redrawn in the language switched to; the price field «Цена» with its «?» closed and open by click and keyboard (`aria-expanded`, the conversion line, axe in both), none in coin mode or on an unpriced row, the line following a typed price; the GM-only eye between «Заметка» and «Убрать из списка» (pressed and cleared with no toast, the GM row, the hidden state, the sub's count while N > 0 and none at 0, the stored mark), the bar's «Скрыть от игроков (N)» / «Показать игрокам (N)» with the ticks kept and an undo of only the changed entries, the count at the limit (at 3x with select-all in `listPage.timed.test.ts`), axe pressed and with the bar open; a row for every stored entry of an account list, one with no record drawing its key and «Предмет не загружен», counted by the sub, the position box and the roll, removed with an undo; «Печать» naming the entries it leaves out; «Загружаем...» on an account address once the session is known, nothing before; the list's name as text in its `h1`; the head at the mid band (the actions in it, the price mode in «Ещё», the one-line input), the focus on the list «Ещё» across the 999/1000 px crossing both ways, the name field from 1000 px that wraps (Enter ends the edit, a pasted line break stored as one space), the note switch keeping the focus on the pressed option, the save status «Повторить» sending the focus to the list «Ещё» and back to itself on a failed retry, «Печать» moving the focus to `#main`, the price sheet's percent field named «Изменить на, %» |
| `components/metaToggle.test.ts` | the meta-line toggle of both list pages: its name, `aria-expanded` closed and open, the hidden chevron, the press; axe in both |
| `components/sharedListPage.test.ts` | `#/s/<token>`, an account list's share link over the fake cloud, its lists seeded by `app/src/test/seed.ts`'s `seedWith` (the list page tests build account lists with its `listOf`, `TWO_LISTS` and `manyLists`, and read one back with `app/src/test/accountList.ts`'s `readList`) - off `renderSharedList` (app.js 3130-3170): the heading and the one-text-node sub with its two note toggles (`MetaToggle`: the chevron, `aria-expanded`, axe), the save button, the bar alone holding add-to-list with a row ticked, and the bar taking rows into a new or an existing list (qty/gold/note, never the GM's own note), both list hitnotes and each entry's own inside its row before the take line (none for an entry with no note), the tails (`×qty`, `×qty · price`, bare price, coin mode), selection and the bar it raises, the take line's «Мин», «-», «+» and «Макс» joined to the count, each disabled at its end, and the focus on the count after a keyboard press at an end, a row's own modal, and English; over the fake cloud, «Сохранить в мои списки» saving into the account signed in, pressed with the prompt under it signed out (a second press folds it; the sign-in saves and opens the copy), and nothing while the session is unknown; the `#/s/` status region: empty after the first read, `data-live="live"` once the share topic joins and none with Realtime off, «Список обновлён» after another device's rename and nothing after a GM note edit; the purchase request: «Сообщить, что беру» signed out and signed in with the ticks and their counts, none for the owner, «Отправляем...» disabled while it runs, the success toast keeping the ticks with «Запрос отправлен» disabled until a changed count, a ticked entry the owner's apply removed dropped from the selection, each refusal's alert keeping them, `stale` read again and `gone` drawing the gone page; flow b: the question after a bar's add, «Сообщить» sending with the joined toast and the ticks kept, «Запомнить ответ» saving `never` or `always`, no question on `always` or `never`, a cleared selection dropping it, and none after a card's own add; the focus on the question when it appears and back on «Добавить в список» after an answer; axe at the end of each case, and in the sending and the question states; a GM-only entry: the GM link's GM row with the hidden state, the players' link without it, the owner's line with the count on a players' link and without it at none or on the GM link; the filter over the real data: no block below 8 entries and the box and the strip at 8, the box alone for 8 alike entries with a filter link in force for nothing, the block latched when the last pill goes, the query clears and a re-read shrinks the list, another list starting unfiltered and folded, a pick narrowing with «N из M» and an in-place address and no second read, a filter link opening the panel pressed, a value no entry answers ignored and left out of the next write, a re-read dropping a value in force, the copy-link button in Russian and English, only the values in force copied and the GM toast on a GM link, a refused clipboard, the query never in the address, no match with «Сбросить всё», a hidden tick kept and select-all on the drawn rows, and English; on `#/s/`: «Загружаем...» while the first read runs (`LoadState`), «Обновлено N назад» through `UpdatedLine.svelte`, a live revoke said once («Список больше не доступен»), and nothing for an unknown token, also after a drawn one; the sent line under the actions (no role), the decline toast and the decision line with «Запрос отправлен» still disabled, the line gone with «Снять выделение» |
| `lib/requests.test.ts` | the owner's request rows read (lines by item, a row of another shape skipped, no array null), an apply's answer read (taken, short, anything else null), the refusals a request function makes and the ones left to the write rules, the pending requests of a list newest first with the greater id first in one millisecond, a request's total, its link, age and time to expiry in both languages (the minutes kept within 1..60), and the short lines' alert; the six head fields of a heads read with no lines (`readRequestHeads`), a row with a bad list id, audience or time skipped |
| `state/requestSender.test.ts` | the reader's send over a stub repository: the success toast and the sent key (the same lines in any order sent, a changed count or `dismiss()` not; no second send and no question for sent lines), each refusal's error toast with the ticks kept, `stale` and `gone` read again (the latter with no toast), the same id after `network` and a new one after success, a refusal or a changed selection (the lines in any order one selection), no second send while one runs; flow b's `never`, `always` and `ask`, «Сообщить» and «Не сообщать» remembered or not, `dismiss()`; nothing written to `localStorage` or `sessionStorage` over the fake; the sent line with its count (1, 100 and 300 lines), the decision toasted once for this page load's own id and none for another, the decision line while the sent mark holds it and none after the ticks change, an apply then a tick change toasting once with no line, the newest 20 ids kept, a new send clearing the decision |
| `state/ownerRequests.test.ts` | the owner's requests over the fake with fake timers: newest first with an expired one hidden, this tab's own message ignored and a burst read once, an arrival counted from the second read, another device's decision removing a request with no reload, a failed read keeping what is shown and a read that started before `clear()` dropped; apply after the write buffer and the lists re-read, a buffer that cannot be sent stopping it, short then clamped, a request that left the pending list losing its short lines, decline and the fold's order, `decided` after this tab's own `network` read quietly, `decided` otherwise said, `gone` from apply and decline read quietly, `expired` and `refused` said, one decision at a time, an answer after `clear()` dropped; `markRead` only while the list holds an unread request, once at a time, a failure retried by the next call and an answer after `clear()` dropped; the heads read and the focused list's lines (no `lines` call with no focus and every list counted from `heads`, only the focused list's lines read, a new request of it read alone by id, a held object kept unless its read mark or expiry moved, `arrived` for the new one only and none on the first read after `clear()`, one decided elsewhere dropped from `heads` and `requests`, one decided here during the read kept gone, a failed heads read keeping both, an expired head never named in a `lines` call, nothing marked read while a request of the list has no lines) and `pendingCounts` in one pass; `status` (`idle`, `loading`, `ready`, `error` after a failed first read and `ready` after the retry, `loading` at a focus whose lines are not held and `error` when that read fails, `ready` kept after a later failure, `loading` kept through a focus change, `idle` after `clear()` during a read); the joined read (calls during a read make one more read and resolve after it, a call in any step as a read ends making a read, never joining the ended one, a stale read after `clear()` leaving a newer read running, a joined read's last pass applying its notices when its requests fail); no read mark before the first heads read answers; the arrival hook with one list id per new request from the second read on, none after `clear()` until a new first read; `unreadCount` dropping a read and an expired request, at the limits (500) and three times them (4500) |
| `components/itemPicker.test.ts` | the item picker on its own: at most eight options with «Ещё N - уточните запрос», «Ничего не найдено», the empty status line kept while the field has focus, ArrowDown and ArrowUp moving `aria-activedescendant` and scrolling the active option into view, Enter and a click picking, a press of the list outside an option keeping it open and the focus in the field, Escape closing until the next input, Backspace removing the last chosen one, a remove button focusing the field, the full picker with and without its text, Enter passing on an empty field, and axe closed, open and full; the list flipped above the field with an inline height when the room under it is too small, and kept under it at the top, axe both ways |
| `lib/folds.test.ts` | `foldRows`: all rows at the fold point, the first shown past it with `more`, a kept row in order, an open fold, the row fold at 21 |
| `components/homebrewEditor.index.test.ts` | the editor's preview index with `withRecords` mocked: no rebuild while the description is typed, a rebuild on a name key, the card showing the typed text at once |
| `components/artField.test.ts` | the picture field: no picture, a saved one, a crop unsaved and cropped again, a removal from each state; the 20 MB refusal before any decode, each refusal of the dialog under the field and the next choice clearing it; the failed crop chunk with «Повторить», and a chunk that fails on every load drawing «Вышла новая версия - обновите страницу.» with «Обновить страницу» after the retry, in RU and EN, the press reloading once and no toast; «Выбрать из предметов» with catalog and own pictures, never one without, another account's or the item itself, eight options and «Ещё N»; the focus after each step; axe in each state |
| `components/cropDialog.test.ts` | the crop dialog over `fakeMedia`: decoding, ready and busy (axe), the refusals at 159 and 8001 px and the bounds 160 and 8000 passing, the arrow keys with and without Shift and the edge, + and - and the range between 1 and 4, a pointer drag, «Готово» rendering 640 then 160 px of one square, the squeeze refusal, «Отмена», Escape and the backdrop answering once, Enter and Ctrl+S kept from a surrounding form, the decoded picture and its preview freed |
| `lib/artCrop.test.ts` | the crop square of a landscape, a portrait and a square picture at zoom 1, 2 and 4, centered and at each corner; the encoder ladder: the first quality that fits, the last one, exactly 200 KB, none, JPEG without WebP, a refused render |
| `components/importLines.test.ts` | `ImportLines.svelte` drawn for a line of each shape (no position, a position alone, with an item id, with a name, with both and a path, in Russian): the text of each `li` equals `lineText`, the count of the lines past `shown`; axe |
| `components/importPanel.test.ts` | «Импорт из файла» through `App` as `gm1`, files from `docs/fixtures/import/` set on the hidden input: the field, its hint and its two links; the picker opened by «Выбрать файл...»; a clean file's preview with no report and `example.json`'s name note; `unknown-id.json`'s report by list (the skips with no raw id in a closed fold «Пропущено: N», the name note in view under both lists); `errors.json`'s four lines with their records and paths; a version 3 file previewed and imported with its GM-only entry marked, `errors-v3.json`'s two `gm_only` lines; the file's own errors in the alert box; every one-line refusal (another version, `v4.json`, and none, each naming versions 1, 2 and 3, also in English, `{}`, `[]`, not JSON, not UTF-8, no lists, a broken zip, a file over 5 MiB unread, a zip over twice that unread, two `lists.json` at one depth, a deflated one, none); `data.zip` previewed; a zip's `homebrew.json` named with its page and its other files named; a bad id and an empty name in words; ten lines a list, then the rest of the list and of the file counted; own items in a version 2 file: the count of those the account lacks, the wait for the account's items in place of the preview, a snapshot without a required text refused, a link refused by the server (`importRefused`, the preview kept, the account's items read again and the next press copying the item with the same list id), a refused copies call said as a refused import, a file whose copies pass the item limit refused whole with nothing written, `bedroll-shop.json` as six copies alone and six links with no copy after `bedrolls.json`; own items without a snapshot: `keys-only-v2.json`'s preview (the head, the copy line, two blocks with their skip lines) and press as gm1, its skip line in English, the wait for a file whose only own entry has none, the file read again when a kept entry's item goes, a skip that stays when its item comes, the same ids after a failed lists call whose copies landed (gm2), a link refused by the server turned into a skip and the rest imported with new ids; the report past 20 lists of 1000 (20 blocks, «и ещё 980 списков», «свернуть»; the read and the render timed, not the single pass over the skips); the press (the toast, the fold, the new card first), a lost answer keeping the preview and the retry sending the same rows, both buttons disabled while it runs, the list limit, a list of 150 entries imported under an entry limit of 200 and refused with the entry limit's toast at the default, a statement timeout; «Отмена» folding with the focus back on the toggle; axe in each state; the hint links `schema/import-v3.json` in both languages |
| `components/homebrewImport.test.ts` | «Импорт из файла» of «Хоумбрю» through `App`, files from `docs/fixtures/homebrew-file/` set on the hidden input: the panel, its hint and its two links; a first import's counts, rows, defaults, options, notes and labels; the press (the toast with its counts, the fold, the new groups); the same file skipped, then `example-edited.json` updated after the confirm (refused once, then sent with the flag); gm1's held source by key with the skip or update group; the held lines of items, cards and sources with their verb, 1, 10 and 11 names with «и ещё 1» and «свернуть», a 120-code-point name; a file of held source keys only with the sources' own skip and update lines; a row whose held source another tab deleted drawn with its default target again after the refusal's read; `no-book.json`'s one row and the custom source refused empty and taken, then made with its items and card; the same-name line with nothing held; a zip's `homebrew.json` with its `lists.json` named; 60 sources folded to 20 and opened; a merge past 30 sections refused in its row with no call; the notes (a relation that names nothing, a held card of the other kind); `errors.json`'s three lines and every other rule in words (a key, a repeated key, a source the file lacks, a link, a long text, an enum, the item naming itself, an unknown key, a range, the threshold order, a repeat, a type); 50 errors and the count of the rest; 101 sources and 1001 items; every one-line refusal and a deflated `homebrew.json`; the item limit with the preview kept, a lost answer and the retry sending the same rows, a refusal and a statement timeout, every control disabled while the call runs, «Отмена» folding with the focus back on the toggle; axe in each state; the item limit before the press (the line, the disabled press it describes, nothing sent; no line for held keys only or with no limit read; English) and a press with a blocking row past the fold (the fold opened and the row's select focused) or an empty custom name (its field focused) |
| `components/importFile.test.ts` | the shared file field alone: a text file read and named, the picker opened, a file past 5 MiB unread, a zip past twice that unread, a 6 MB zip of two 3 MB files read, a zip's data file past 5 MiB refused, a failed read, bytes that are not UTF-8, a zip's named file with its sibling, a zip's text and missing-file refusals, an empty pick, a newer file winning over an older read and an older failure, a zip whose chunk did not load refused as `failed`; axe |
| `components/recordHost.test.ts` | the record modal of a page: closed when the index loses the record it held at the open, kept for a record the index did not hold and with no index; axe |
| `components/sourcePicker.test.ts` | the source select alone: the default source, the named sources by creation in the language on screen or the other, the caller's options, `aria-describedby`, the inline form, the section select for a named source only, each change, every prop given again; axe |
| `components/homebrewImportChunk.test.ts` | the import's lazy chunk mocked to fail once: «Загружаем...» while it loads, «Не получилось загрузить импорт.» with «Повторить», then the panel after the press; first, the chunk failing on every load: the stale line «Вышла новая версия - обновите страницу.» with «Обновить страницу» after «Повторить», in RU and EN, the press reloading once and no toast; axe |
| `components/lazyPage.test.ts` | a page of its own chunk, each loader behind a gate: the heading over «Загружаем...», then the page; the failed line with «Повторить», which loads it; the stale line after the second failure, its press reloading once and no toast; a list's address with no heading while it loads and one `h1` on the failure; RU and EN; a signed-out reader loads no page, a signed-in one loads all seven, and a failed background load is silent and does not count; axe on the loading, failed and stale states. Every other test that renders `App.svelte` imports `app/src/test/pages.ts`, which loads the pages first |
| `state/appChunk.test.ts` | a homebrew download and the data zip with `lib/homebrewFile.ts` mocked to fail: the toast `accountFailed` at the first failure, the stale toast «Вышла новая версия - обновите страницу.» with «Обновить страницу» at the second, in RU and EN, and no file |
| `components/requestsPanel.test.ts` | the requests panel through `App` as `gm1`: two requests newest first with their link, age, the expiry once the drawn panel has read them, lines against the stock (the short class, «нет в списке») and totals, after the action row; apply with its toast, the lowered stock and the fold closed then open; the short alert, «Принять доступное» and its toast; only «Отклонить» when nothing is there; decline; a live arrival said by the new-request toast with «Показать» and no longer by the panel's status region; «Открыть» from `#/lists` focusing the panel head once drawn, the flag then cleared; «Показать» after the request was decided elsewhere handing the focus to `#main`; a change-log notice said in the panel's status region with no toast; no panel with no request; English; a line of a key «Сохранить себе» moved drawn raw and short; axe at the end of each case; a request drawn in a hidden tab left unread until the tab is visible, with axe in both states; four unread requests with the fold closed not read, and read once by the press on «и ещё 1 запрос»; «Загружаем...» in the panel slot while the first read is out; the failure line and «Повторить», whose read hands focus to the panel head or `#main` (rule 20), in both languages; focus after «Принять», «Принять доступное» and «Отклонить» to the request at the pressed place, the one before it, or the panel head |
| `components/loadState.test.ts` | the load line's «Повторить» that leaves when its read answers: focus to the lead control when given, else `#main` (rule 20); focus that moved elsewhere stays; a retry that fails keeps its button focused; a given label in place of «Повторить»; axe |
| `components/homebrewCatalog.test.ts` | the own items in the catalog pages through `App` over the fake cloud: `#/tables/homebrew` as gm1 (one source chip per source with «Хоумбрю» last, the bare address on the first chip, no chip row with one source, 21 chips and a long name, the rewrite of two or unknown `src` values and of another source's section, a chip link keeping `kind` and dropping `sect`, the facets with no source row (no strip on a one-item chip, the chosen chip's two kinds, the section pill on its chip, a picked kind no item answers kept as a pill over «Ничего не найдено»), the chip kept on a kind pick, a pill drop and «Сбросить все», a folded panel kept folded, the ticks kept across a chip press, «Ссылка на таблицу», a chip headed by its sections then «Без раздела»), a source anchor proven with an unsectioned item written through the fake, a source key that scrolls to nothing, a row anchor that plays once the items load, an item anchor's chip, a section key and `hb` scrolling to their sections, signed out, no sign-in configured, gm2's empty state, a failed read with «Повторить»; the axe in `eq_weapon`'s tier 2 after the catalog weapons with its source last and the «Свои предметы» switch hiding both, the own `src` values dropped from the filter while the switch hides the own items and the catalog ones kept; an item edited elsewhere found by its new name in the table box, not by its old one; merged search with the intro sentence and the switch, the three kinds in the kind row with the switch under it and the last kind refused either way; gm2 and signed out with neither; English; the own relations in the dialog of a catalog row, with the switch on and off (the row draws none), and none when the own items fail to load; axe in each drawn state; the source chip fold (12 chips with no fold, 21 folded to 10 and opened and closed by one button that keeps the focus, the chosen chip past the fold kept); the own-items table's empty plate with its title and primary «Новый предмет», search's kind row with «Все» and the switch after it |
| `components/searchPage.test.ts` | `#/search`: the head in both bands (the `h1` row and «Ещё» with the pin up to 760 px, the page head from 761 px), the box focused on arrival, the start state and its three examples (each finding a record over `data.json` in RU and EN, a press filling the box with the focus kept), both languages at once, the assembled stat line, the neutral «Все» and the pick model through the chips and the sheet («Фильтры · 1», the count line), the roller's kinds left on after search's picks, the nothing-found cause for a query and for a query with a kind and the two resets with their focus, a 200-character query with `overflow-wrap: anywhere`, the 300 cap and its count line, the selection mode (no strip, the bar's «Все» over the found rows, «Снять выделение» back to «Выбрать»), the mark and «№ 89» on a row, a row's own modal, `noData`, English, and axe |
| `components/printPage.test.ts` | `#/p/<id>`, each sheet made through the fake as `gm2` (`atSet`) - off `renderPrint`, `printCardHTML` and its helpers, and `fitPrintCards` (app.js 3235-3558), and the four handlers (`doPrint`/`printBack`/`printArt`/`printLink`, 4236-4245): the bar and its controls in order, a sheet's card/blank counts and page breaks, every card shape (loot with and without art, the kind glyph on the light well for no picture on both sheets and for a broken image, no art block in black and white, a head-only table as one row of plain cells, a weapon's tier/tags/burden/die/ribbon/cells, an own weapon and armor with no tier, a versatile weapon's second stat block, a damage bonus, an armored card's shield and threshold strip, an artifact's list markup, a community record's source line), the black-and-white layout, the second-sheet and 180-card cap arithmetic, a set of no known card, `Назад`/print/link handlers, the fit ladder driven end to end under a faked layout, a too-wide bottom line counted by the clip warning, the grow rung's cap and step-back under a faked layout, the compact switch (sixteen places, independent of the color switch both ways, the compact subtitle, the ten-id and 180-id arithmetic at sixteen, kept across a navigation and off on a fresh start, a re-fit on a size change, axe on both compact layouts), the black-and-white choice remembered across a navigation and a new `AppState` over the same storage, `noData`, English, the per-card count from the set, every state of `#/p/` (a malformed id with no read signed in and out, signed out, loading, a failed read and «Повторить», gone, the deleted note, nothing left, a sign-out on the sheet, no sign-in configured), the retired page in both builds, a homebrew row drawn from the set's record and never an own record of the key; a failed read as the error page «Набор не загрузился» with the primary «Повторить» (the status region, axe, the read again and the focus on `#main`), the retired page as `ErrorPage` with one `h1` |

The browser adapters' happy paths are the one thing these cannot reach - a real
clipboard write, a real share sheet - because jsdom has neither. `tests/app/states.js`
exercises the clipboard's rich-text and image writes for exactly this reason
(B12); the share sheet's success
path stays a thin spot below, since no headless browser offers one to drive.
The fallbacks, which is where the logic actually lives, are covered here.

`preview/api/api.test.mjs` and `tools/api-data.test.mjs` run in the same stage under
the ts hooks of `tools/ts-hooks.mjs` (`node --import ./tools/ts-hooks.mjs --test`,
which maps the `.js` imports of the app's modules to their `.ts` files); they cover the
read API (the row "The read API" of the table above).

`preview/worker.test.mjs` is a separate suite again, run under `node
--test` as the stage `test:preview` of `npm run check`: it covers the preview host's
routes through its fetch handler with a fake `fetch` - every family's 200,
404, 503 and oversize cards, the host guard, the 302 home and the 405, the
injection cases, the inline script's `<` escaped (`card`), the byte bounds
with a cancelled stream, the lines and the fold, the path runs past 2048 characters, the catch-all 503, and every
`serve` case of `docs/fixtures/urls/preview.json` (a `static` row only proves
that no route of `public/_routes.json` matches it). It also covers the Pages
control files: `_routes.json` names the card families, `/api/*` and `/mcp/*`,
`_headers` sends `X-Robots-Tag: noindex` on the six text paths, `public/`
holds no `robots.txt`, and `names.json` is read through `env.ASSETS`, not by
a subrequest. Whether Pages applies `_headers` and answers `i/w1.html` with one
308 to `/i/w1` is proven by `tools/check-site.mjs --preview` on the deployed
host (a `manual: true` check reads it without following the redirect). The
route paths' `_redirects` rewrites, the `/en/i/` 301 and the worker's read of
the app document through `env.ASSETS` are proven the same way; before the
landing only a local `wrangler pages dev` probe shows them (`.claude/README.md`,
"Preview host", "Host facts"), a known gap, because `wrangler pages dev` can
differ from production. The real Workers runtime,
the real reads and the CPU time are outside it: `wrangler pages deployment
tail` measures them on the deployed host (`.claude/README.md`, "Preview
host").

`tools/desc-style.test.mjs` is a separate suite, run under `node --test` as
the stage `test:desc-style` of `npm run check`: it covers the catalog style rules of
`tools/desc-style.mjs` (FEATURES.md, "Records", "Catalog style"): the label
heads it writes and the prose it leaves, the rule card features and stat
lines, each bold rule of a cost and the plain penalty, the capitalized
condition, an override and a stale one, the refusal of a star or a table in
the plain text, a second run that changes nothing, and the refusal of a
`data.js` that is not one `JSON.stringify` line. `dataint`'s "catalog style"
check holds the real `data.js` to the same rules.

`tools/screens.lib.test.mjs` is a separate suite, run under `node --test` as the
stage `test:screens` of `npm run check`: it covers the shot table of
`tools/screens.mjs`, the size budgets (400 KB a file, 2.5 MB the set), that every
image exists, that the folder holds no unnamed file, and that `README.md` shows
the English images and `README.ru.md` the Russian ones. `tools/screens.mjs`
itself (the browser half) is not run by CI: it is run by hand with
`npm run screens`, and it does not detect a stale image.

`tools/audit-gate.test.mjs` is a separate suite, run under `node --test` as the
stage `test:audit-gate` of `npm run check`: it covers the root audit gate of
`tools/audit-gate.mjs` (CI's `audit` job): a high chain through the allowlisted
advisory passes, a moderate one stays outside the gate, another high or critical
advisory fails with its package, the day after the expiry date fails, a stale entry
and a changed vulnerable range fail, and output it cannot read fails closed. The
`npm audit` run itself is reached only by CI and by hand.

`tools/artwork/lib.test.mjs` is a separate suite again, run under `node
--test` as its own step in `npm run check`: it covers the artwork refresh tool's pure
logic - name normalization (typographic apostrophes, NFC, the trailing
`v<N>` provenance suffix, case and whitespace), record indexing (`byId`,
`byName` as arrays so a shared name is representable, `byImg` for the
shared-asset groups), destination resolution keyed by a record's `img`
value rather than its id, shared-asset grouping (one pair for four records
sharing one asset, its `og/` file named after the asset and never after a
sharing record), the thumbnail destination `img/thumb/<asset>` in both
planners and `planThumbs` (one target per picture, orphans reported),
collision and duplicate-source-bytes detection, and the
`--map`/`assign` override.
`tools/artwork/run.mjs` (hashing uploads, decoding geometry, the `sharp`
encoder, atomic install, byte verification) is deliberately outside it: it
is a thin wrapper around the filesystem and an encoder, where
the only honest proof is a real image going in and a real file coming out.
`tools/artwork/icons.mjs`, which rasterizes the app icons
(`docs/artwork.md`, "Icons"), and `tools/artwork/cards.mjs`, which renders
the two site share cards ("The site share cards"), are the same class of
encoder wrapper and are outside the suite for the same reason; its own
`--check` compares a fresh render with `og/` by hand. The suite pins the
cards' SVG template (`shareCardSvg`: the viewBox, both languages' text, the
Inter family, an unknown language throwing). So is the `thumbs` verb, like the
rest of `run.mjs`: a real run and `dataint` prove it.

Since art-tooling B3 the same suite also covers `planIngest`, the ingest
counterpart to `planInstall`: assets keyed by distinct asset in `missingAssets`
so `og/<new-record-id>.jpg` cannot arise (the og/-trap case, asserted by
grepping the whole returned object for that string), two brand-new records
sharing one not-yet-installed asset producing one `creates` entry, a record
joining an asset that already exists on disk landing in `shares` with no
filenames, `img: ''` landing in `unarted`, a missing asset with no resolving
source landing in `unsourced` by asset and waiting record ids, and the same
unmatched/ambiguous/duplicate-bytes/`map.assign` handling `planInstall` uses
via the matching helper the two planners share.

The same suite covers the image review page's pure logic: the catalog order,
the picture dates from `git`, the run query, the deck (shared pictures, date
order, skipped verdicts, `ids`), the verdict store (read, set, comment, prune),
the JSON list, the key table (every action of every screen has a key), the
server allowlist, the language key, `cardCss` and `ruleBody`. It also holds the
four card-drift guards of `docs/artwork.md`, "The card follows the site's
card": the classes, the pinned card head, the transpiled label code and the
art sizes. `run.mjs review` and `review/review.mjs` are outside it (a socket
and the DOM); a manual keyboard pass in a browser against the real server is their proof
(`docs/artwork.md`, "Image review").
See `docs/artwork.md`.

`tools/supabase/lib.test.mjs` is a separate suite again, run under `node
--test` as its own step in `npm run check`, right after
`tools/artwork/lib.test.mjs`: it covers the Supabase release tools' pure
logic in both directions - `parseProjectArg` (both projects, `--env-file`,
and a refused `staging` or missing project), `envRefs` (commented
references ignored), `parseEnvFile`, `missingEnv` (only the absent or empty
keys), migration naming, `pairMigrations` (a missing reversal, an orphan
reversal, a bad name), `isAdditiveMarker`, `nonAdditiveStatements` (a
`drop`, a `rename`, `alter table x alter column y type text` and `alter
type` refused; a pure `create` and `alter table x add column` accepted),
`migrationVersion` (the 14 digits; `null` for a bad name), the local
stack preflight (`STACK_SERVICES` with `storage`, `missingContainers` in
order, `stackAdvice` naming the stop-then-rerun remedy and never a plain
`supabase start`), the reset timeout (`resetTimeoutMs`, `resetFailure`
telling a timeout from an interrupt and a failed exit, and `runTimed`
ending a child that never exits within 5 s of a 1 s timeout with piped
stdio), `supabaseBinary` (the override, `.exe` on `win32` only, the next
candidate, null when none resolves) and
`pendingMigrations` (sorted; a bad name listed as pending; everything
pending against an empty history; nothing without a local file), and
`splitDrift` with `driftSummary` (the four `NOT_OWNED` rows alone are no
drift; an owned update, a declared or updated not-owned path, and an
undeclared path outside the set are drift), and the restore drill's pure
half: `localProjectId` (the value, absent, a commented line),
`isAgeIdentity` (a generated identity; not a recipient, empty, lower case
or truncated), `decryptAge` (a round trip; a wrong identity gives one
message that names no key), `pickBackupArtifact` (expired and other names
skipped, none is `null`), `dumpRowCounts` (one and many rows per `INSERT`,
a string that holds `(`, `)`, `;`, `''`, `),(`, `--` and a newline,
`OVERRIDING SYSTEM VALUE` and `ON CONFLICT`, a `COPY` block, `\restrict`
skipped, empty text, an unterminated string or statement refused without
quoting the dump), `dumpPublicTables`, `truncateStatement` and
`drillReport` (a PASS, a count mismatch, a table missing locally, a load
failure with its hint, a failed cleanup turning a PASS into a FAIL, an
early stop, the 2-day `WARN`, a safety backup as the source; no line holds
a fixture email), and the production restore's pure half:
`parseRestoreArgs` (a date, a run id, a stamp, both spellings; both
sources, an unknown argument and a bad value refused), `safetyStamp` and
`staleSafetyStamps`, `dumpColumnValues` (a string holding `,` and `''`, a
`NULL`, a multi-row statement, a missing column and a COPY block
refused), `keyLiteral`, `authDeleteOrder` (the measured graph, a cycle
refused), `quoteQualified`, `keyDeleteStatements` (1000-key chunks, an
empty table, a table without a single key refused), `sequenceGuard`
(qualified names, `GREATEST`), `cliShapedDataDump`, `receiptFor`,
`addReceipt` and `checkReceipt` (every reason, 20 kept, one per source),
`pgEnvFromUrl` (percent-decoding, defaults, no part of the string in an
error), `pushRoute` (the pooler for the test project with a test string; a
string that is not the test project's refused with no part of it in the
message; the CLI path without the variable and for production) and `prodReport` (PASS, ABORTED, a refusal, a load failure with a
SQLSTATE (unchanged), a psql stop without one (state unknown, the undo
line), a verify mismatch, a prefix that stays a prefix; no line holds a fixture
email). The key
is always generated at run time: gitleaks flags a committed age key. The
wrappers that spawn the CLI (`config.mjs`, `db-push.mjs`,
`restore.mjs`, the `main` of `restore-drill.mjs` and `restore-prod.mjs`)
and the scripts that connect to a database
(`db.mjs`, `migrate-test.mjs`, `pending-check.mjs`) are outside it for the
same reason as `run.mjs` above;
`config:push` refuses without a terminal, `db:push` without one unless
`--project test --yes` (with `SUPABASE_DB_URL_TEST` it runs `migrate-test.mjs`,
whose `applyPending` the local suite covers), `check:db` exercises the pairing and marker logic
against the real directories, `db.mjs`'s `applyPending` against the
local stack (`apply-pending.test.mjs`) and the drill's `restoreDump` and
`resetLocal` (`restore-drill.test.mjs`) and the production restore's
`restoreToTarget`, `dumpDatabase` and `readSource` of a safety backup
(`restore-prod.test.mjs`); `restore-drill.mjs`'s `main` (Docker, `gh`,
the key) is proven only by a real `npm run restore:drill`, and
`restore-prod.mjs`'s `main` (a terminal, the hidden prompt, production)
only by the owner's first use or rehearsal,
and `pending-check.mjs` refuses any
connection that is not production (`dbUrlProject`), the local stack too.
`dbUrlProject`, which both scripts use to refuse the wrong project, is
covered here (both hosts, both projects, a foreign ref, a query string,
garbage). `tests/derived.js` pins CI's migration steps (`migrate-test.mjs`,
never `db push`, before `npm run e2e`; a `migrate-prod` job with deploy's
`needs` and `if:`, `pending-check` on a `skip_e2e` dispatch, then `db
push`; `deploy` needs `migrate-prod`), that `SUPABASE_DB_URL_PROD` and
`SUPABASE_USAGE_TOKEN_PROD` are read only inside a job that declares
`environment: production`, and `CLOUDFLARE_API_TOKEN` and
`CLOUDFLARE_ACCOUNT_ID` only inside one that declares `github-pages`, in every
workflow file (`.yml` or `.yaml`), that every job declaring either
Environment (the short form, quoted or not, or the long form with
`name:` on any line of the block) pins each action by a full commit sha with a
`# v<major>`
comment, equal to the same action's tag in `ci.yml`'s other jobs when they use
the action, and
runs every `npm` install (`ci`, `install`, `i`, with `--prefix` too) with
`--ignore-scripts`
and no `npx`, that `ci.yml`'s `db` job installs the same way, `backup.yml`'s
schedule,
recipient, `--schema auth,public`, the `--exclude` list of the Auth sessions, `contents: read`, 30-day retention and
`*.age`-only, fail-closed upload, and `usage.yml`'s schedule, dispatch,
report step, `contents: read`, `environment: production`, no artifact and
no permission of `write` or `write-all` in any scope, quoted or not.

`tools/supabase/backup-art.test.mjs` runs in the same step: the weekly
picture copy over a stubbed listing and fetch (only own picture files, a
file deleted after the list skipped, an answer other than 200, 400 or 404
failing the run, at most 8 downloads in flight, and the request and byte
counts of a bucket of 210 and of 10 000 files). `lib.test.mjs` holds the
drill's tar listing and its `art.tar.age` line.

`tools/supabase/usage-lib.test.mjs` runs in the same `node --test` step as
`tools/supabase/lib.test.mjs`: it covers the nightly usage report's pure
half (bytes under 1 MB read as kB with one decimal, `bytesText`) (`.claude/README.md`, "Usage monitoring") over the fixtures in
`tools/supabase/fixtures/usage/` - the least-squares slope (null below
seven points, real dates across a gap, null points skipped), the forecast
(days left, no growth, the MAU projection to the month's end and "resets
first"), the states at 50 % and 80 % and at 60 and 14 days, info rows that
never warn (the Realtime row among them, a null count read as null with its
note), a `warn` row for no MAU source and for no Storage access,
`mauPlan`, `parseApiCounts`, `fetchApiCounts` (401 and 403 fatal; 429,
500, the timeout, a stalled body and a body without `result[]` a warning), `keepAlive`
(only a 2xx is reached; `apikey` and no `Authorization` header; a network
error and the timeout are a warning), the `lifecycle` check after
`requests` (`ok` at 0 overdue with a recent succeeded run; `warn` at 3
overdue, on a failed newest run, a run 3 hours old, no run on record and
no cron access; the overdue picture files named among the rows, and a
warning when the bucket holds files and a Vault secret is missing), a summary with no `@` and no uuid,
and the exit code. Both HTTP calls take an injected `fetch`, so no case
reaches the network. `usage.mjs`'s `collect`, `readHistory` and
`saveSnapshot` are layer 3 (`tests/db/usage.test.mjs`); its `main` is
proven only by the smoke on the test project and the owner's first
dispatch.

`tools/bundle-budget.test.mjs` holds `tools/bundle-budget.lib.mjs`: the first
load counts the entry, a preloaded chunk and the stylesheet once each, not a
lazy chunk or a font; a missing file, a document with no script and a build with
no `data.js` throw; each of the three limits fails alone and by name. The stage is `test:bundle-budget`.

`tools/check-site.test.mjs` is the same pattern again:
`tools/check-site.lib.mjs`'s `checks()`/`runChecks()` covers the assertion
list itself - a good in-memory site producing no failures, five broken ones
(a missing root falling through to the 404 fallback, a truncated
`assets/app.js`, a share stub with no `og:image`, a manifest with an
absolute `start_url`, a site page `pages/install.html` with no `noindex`,
an English stub `i/en/w1.html` with no `og:image`, an English entry
document `en/index.html` with no `og:title`, and a site with no
`og/_share_en.jpg` and no `pages/en/install.html`) each producing the
expected failure message, and the 404-fallback probe both when it works and
when no fallback exists at all - plus `dirReader`'s GitHub-Pages-missing-path
emulation against a real temporary directory. It also covers the split
into `appChecks()` and `fileChecks()`, the stub's extensionless `og:url`
and its missing app shell, `data.js` without `window.LOOT_V`,
`mirrorChecks()` against an assembled old-host directory (a root that is
the app, the app's worker, an install guide left on, a missing
`catalog-index.csv`), and `previewChecks()`'s robots file, the
`X-Robots-Tag` header field, the `/mcp` probes, the one 308 of `i/w1.html` (read with
`manual: true`), `i/w1?v=x` and the table card's count.
The `--dir` and `--mirror --dir` forms run against the real collect output
in CI's `site`, on every run.
`fetchReader` (the live-URL
transport `tools/check-site.mjs` actually runs post-deploy) is deliberately
outside it, the same argument as `run.mjs` above: a
thin wrapper around a real network call, where the only honest proof is a
real deploy.

`tools/check/lib.test.mjs` runs under `node --test` as the first step of
`npm run check` after gate credit's `begin`, before
`tools/check/run.mjs` runs the stages: it covers the stage cache's pure
half (`tools/check/lib.mjs`) - the selector tables (`TYPED`, `HOOKS`,
`VITEST` and the `ALWAYS` paths, one row per path with its expected
answer), git's quoted paths, the stage key (a selected row, the command,
Node's version, the platform and the arch move it; an unselected row does
not; the git version counts for the selftest only), the off switch
(`CHECK_CACHE=off` and any non-empty `CI`), the store record (newest
first, 8 at most, a malformed record read as empty, a file name without
`:`), and `runStages` with fakes: a
skip on a stored key, a record only after exit 0 with an unchanged key,
none after an edit during the run, a failure that stops the loop with its
code, a spawn error named by its code, off mode reading and writing nothing, a null snapshot running the
stage with no record, and no line with one of `check-observer.mjs`'s
failure markers; `findUp` (found in the start directory, in a parent, and
null up to the root), which finds vitest for `check:fast` from a
`.claude/worktrees/` checkout. It pins the stage table (order, the four cached stages,
`lint:untyped` before `lint:typed` and no `npm run lint`, every `npm run`
script present) and `scripts.check` itself. Three guards read the real
tree: G1 collects every repository path a vitest file builds from its own
directory and every string literal that starts with `../` and leaves
`app/` (a `require`, a `new URL`), adds `data.js` by hand behind
`tools/build-share-pages.js` (G1 does not follow a required module),
requires `VITEST` to select each, and finds no import in `app/` that
leaves `app/`; G2 walks the relative imports from every
`.claude/hooks/*.mjs` and `tests/db/run.mjs`, plus `selftest.mjs`'s
`join(hooksDir, ...)` paths, and requires `HOOKS` to select each; G3
requires `TYPED` to select `tsconfig.json`'s `include` and the lint
config's imports. Each guard also asserts the reads it knows of, so a
broken extractor cannot pass. `run.mjs` (the real git, store and spawn)
is proven by the check itself.

`tests/app/golden.test.mjs` covers `tests/app/
golden.js`'s pure half the same way - the DOM-adjacent normalization and
comparison logic that needs neither `dist/` nor puppeteer, exported under a
`require.main` guard so requiring the file for its exports never trips
either: `collapse`, `normUrl` on both a `dist/index.html` url and a real
outbound link, `clean`'s joined-versus-split text-node rule, rule A's
same-shape-sibling elision at the 5/6 boundary, rule B's name cap at the
63/64/65-code-point boundary (including that two names differing only past
the cut do not hash the same), a `headerOf`/`sectionsOf` round trip through
`render()`'s own line format, and `compareGolden` reporting nothing on
identical text and the right section/line on a real difference. Capturing a
state from a real page (`captureLang`, `captureState`, the toast wait, the
top-level walk over `STATES`) stays inside the `require.main` guard,
puppeteer-only, and is what the CI `browser` matrix's golden shards actually
exercise - this suite is not a substitute for that, only for the arithmetic
around it that a golden run was proving by accident.

`tests/sw.test.mjs` covers `app/public/sw.js`, the real file, run under
`node --test` in a `vm` context with a Map-backed fake `CacheStorage`
(insertion-ordered, as Chrome's `keys()` is), a stub `fetch` and fake
events: install skips waiting and fetches nothing; activate deletes the
retired `dhloot-shell-v1` and an older `dhloot-` cache, keeps the current
three and a foreign one, and claims; it disables the navigation preload
the previous worker left on, before the claim, and still claims with no
preload or a failing `disable()`; in
the failing direction, with the same URL seeded in every current cache, a
navigation (the app, the scope root, `en/`, a hashed file, a stub),
`data.js`, `sw.js`, the manifest, a policy page, `og/`, `data.json`, a URL
with `auth-callback` in its query, a POST, another origin and a path
outside the scope are not answered; a hashed file under `assets/` is
fetched and stored on a miss, answered from the cache on a hit with no
request, not stored on a 404, and the 31st evicts the first; a picture miss
is answered before it is stored and trimmed through `waitUntil`, a 404 miss
is not stored, a full-picture miss without a connection takes no
thumbnail, and the 301st picture evicts the first; a thumbnail miss is
stored in `dhloot-thumb-v1` and not in `dhloot-img-v1`, 301 thumbnails
evict nothing and leave the picture cache alone, the 1501st thumbnail
evicts the first, a thumbnail miss without a connection takes the cached
full picture and an online one is fetched; in both picture caches a hit is
answered before one background fetch through `waitUntil` settles, the same
`ETag` writes nothing, a changed or absent `ETag` on either side replaces
the entry, and a 404 or a failed fetch keeps it without a rejection; one
case fails when `img/thumb/` holds more files than `THUMB_CAP`. At the root
scope of the site's host a picture is cached and a navigation to a card path
is not answered. The same harness loads `old-host/sw.js`, the old host's
worker: install skips waiting, activate deletes every `dhloot-*` cache,
keeps a foreign one and unregisters once, and it has no fetch listener.
Registration, control after one reload, the retired shell cache gone and
the entry module cached are `tests/app/states.js` case 28
(`docs/specs/META.md` section 9).

**"No golden moved" is narrower than it sounds.** A
golden snapshots the accessibility tree plus the control inventory
(`serializeTree`/`controlLine`, above) - no class attribute, no CSS, no
computed style. A CSS-only change can therefore
truthfully claim "no golden moved" while still moving what the page looks
like; that half rests on `tests/app/hues.js` (computed `color` on a handful
of selectors) and axe's `color-contrast` rule, not on the goldens. Do not
read "no golden moved" as "no pixel moved" - it answers structure only.

**The gate rule for "no golden moved".** A batch's
claim that a change moved no golden is proved by all four `--shard=n/4` runs,
or by `--only=` probes that between them reach every route kind the change can
touch - one shard is not enough, and a hand-picked `--only=` proves only what
it measured. B8's three failures fell one each in shards 2, 3 and 4
(`~ removed` in shard 2, `~ prices set` in shard 3, `~ batch deleted` in shard
4), so `--shard=1/4` alone would have come back green and shipped the exact
defect this rule exists to catch. B8 in fact claimed no movement with
`--only=#/i/ci1` and `--only=print`; both were true, and both missed all three
failures, because neither reaches an owned-list route. A prior claim of "no
movement" is worth nothing if the build itself was stale when it was measured -
`tests/app/lib.js` fails closed on a lagging `dist-test/` (`tests/app/serve.js`), both a byte mismatch
against the three files `npm run data` regenerates (the built `data.js`
against `tools/data-script.js`'s bytes, so a stale card version map stops it
too) and an mtime check against
the bundle, before any suite requiring it can run.

**The capture wait.** `golden.js`'s `captureState` calls
`driver.js`'s `d.addressSettled()` immediately before every snapshot - the
ordinary two-language capture and the `timed` toast capture alike - because
`settle()` no longer waits long enough to catch a debounced address write
(see that function's own comment in `driver.js`). Since R10 removed
`ListPage.svelte`'s 150ms address write, no app write needs that wait; it
stays until a later batch drops it with its call sites. Do not flip
`prepare()`'s reduced-motion emulation to make a golden pass faster - read
`prepare()`'s own comment first, it states what the emulation costs and why
it stays.

Three of those fixtures are replayed by `contracts` as well, against the live
app. That is what makes them evidence rather than a record of what the new code
happens to do.

### Component-test traps

Recurring jsdom/Svelte traps that do not surface anywhere else, worth
checking against before reading a component test as a defect:

- jsdom implements `[popover]:not(:popover-open){display:none}` but neither
  `showPopover`/`hidePopover` nor `:popover-open`, so a `popover="manual"`
  element is permanently `display:none` in a component test - findable by
  `getByText`, invisible to `getByRole`; when the function is absent, toggle
  `el.style.display` directly instead.
- A `<svelte:document>`/`<svelte:window>` handler can outlive the prop it
  reads by microseconds (a bubbling native click sees the parent's state
  change before the child's teardown effect runs) - `try`/`catch` the one
  read.
- `$state` wraps stored objects in a proxy, so `toBe` on anything read back
  from a `$state` array/object fails (`store.list = [x]; store.list[0] ===
  x` is `false` in Svelte 5) - use `toEqual`.
- A literal leading space at the start of a Svelte `{#if}`/`{#each}` block is
  dropped by the compiler; emit `{' '}` - not `&nbsp;` (a different advance
  and break opportunity) and not a space inside the tag.
- A locally declared `{#snippet}` rendered with `{@render}` in the same file
  trips `@typescript-eslint/no-confusing-void-expression` every time; pass a
  `Snippet<T>` prop down or extract a component instead.
- `Element.prototype.scrollIntoView` does not exist in this jsdom - a
  `TypeError`, not a no-op - so `vi.spyOn` cannot be used on it; assign
  `Element.prototype.scrollIntoView = vi.fn()` directly.
- jsdom does not apply a Svelte component's scoped `<style>`, so the
  component suite cannot assert a `font-size` or `width` from it - and a
  source-text assertion on the style block is not a substitute (it tests the
  source, not the behavior).
- A record's source badge carries the same string as its section heading, so
  `getByText('Пир зверей')` finds two once a section has rows; assert the
  heading via `.tsec-head .lbl` instead.
- Every find and `waitFor` of Testing Library waits 5 s (`app/vitest-setup.ts`;
  the default 1 s failed under the full coverage run on a loaded host,
  2026-10-14/15). Watch: the lazy crop chunk of `ArtField.svelte` loads late
  under load. Its finds wait 10 s where a failure was measured
  (`homebrewEditor.test.ts` `cropFile`, the crop heading of `artField.test.ts`'s
  chunk-failure case) and 5 s elsewhere (`artField.test.ts` `crop()` and its
  other `hbArtDone` finds); give one of those 10 s when it fails under load.

### Typecheck traps

`svelte-check`/`tsc` traps that never surface in vitest, only in the check
itself: `exactOptionalPropertyTypes` rejects `{ tail: undefined }` for
`tail?: string`, and rejects re-reading `m.qty` after a `(m.qty ?? 0) > 1`
guard; narrowing a `$derived.by` nullable across an `{#if}/{:else if}/
{:else}` chain needs the terminating negative check written bare (nest the
positive-kind branch inside a bare `{:else if !own}`, not the other way
round); an inline arrow's parameter is not contextually typed through a
component prop - write `(v: string) =>` explicitly.

Svelte compiler traps in the same family: a scoped CSS rule no template
element can match is pruned, and `npm run check` fails it as dead CSS (drag
classes are `class:` bindings driven by port callbacks; a sibling rule one
instance cannot match needs `:global(...)` after the base rule); an
`{#if}` inside an element leaves an anchor comment in that element (a
comment - no box, does not split a text run, but visible to a `childNodes`
assertion); authored template comments never reach the DOM;
`<textarea>{x}</textarea>` and `bind:value` both compile to a `.value`
assignment and leave `textContent` empty (no accessible name for a harness
reading it); `.card :global(.card-acts ...)` raises specificity (0,3,0 ->
0,4,0).

## Gaps closed in Phase 0

- **Filter group key names had no test at all.** `llms.txt` documented `rg` and
  `bu`; the code expects `range` and `burden`. A link built from the
  documentation returned the whole table, unfiltered and unmarked. `contracts`
  now probes every documented group on a real table and fails if the group does
  not narrow anything, and fails again if the wrong names reappear in
  `llms.txt`.
- **The list codec had no fixture on disk.** It was covered only by tests that
  encode and decode with the same code, which cannot catch a change of format -
  only a change of behavior. `docs/fixtures/lists/*.json` held the raw
  string and payload for both link variants of six lists, and `contracts`
  re-derived base64url and the checksum with its own implementation, until
  R10 removed the codec with them.
- **Route resolution had no fixture either.** The address-walking sweeps
  (`audit2`, now `tests/app/sweep.js`) check that an address renders, not that
  it resolves to the state it used to. `docs/fixtures/urls/routes.json` pins
  97 rows, each with its resolved address, its lit job and its lit mode,
  including the three legacy section names and the source switch each one sets.
- **`robots.txt` was not in the count check** and still advertised 830 records.
  It is now checked with the other five files.

## Known thin spots

Not blocking, recorded so they are not mistaken for coverage:

- **Width coverage.** The suites run 320-1180 px, and case 101 runs 1366, 1920 and 3840 px. From
  1472 px the layout is width-invariant (the column is fixed), so no sweep width runs past 1180.
  Not asserted: the catalog head at 761-999 px x 720 (tops 291-382 against 288), 1366x650 (roll
  267, `/search` 279 against 260; logged by case 101), and widths under 320 px (280 overflows;
  320 is the floor, DESIGN.md "Layout").

- **Long lists and list focus (cases 136-139).** Case 136 counts the rows drawn per task and
  the time to the first ones on an account list of 100 and 300 entries at 360x640, on an
  unthrottled host. Case 137 holds the focus after Enter, a typed position and «Вернуть» at
  1180 px. Case 138 measures the owner question at 360 and 320 px, RU and EN; case 139 the
  shared head's three lines, the GM line and the idle toast region. Not asserted: what a
  screen reader says.

- **The note group (cases 132 and 133).** Case 132 measures the shared page at 1440, 1000 and
  760 px; case 133 measures the owner row at 1440, 1240, 1180, 1000, 900 and 800 px, with a
  4000-character note beside a short one. A pair stands side by side from a group of
  about 652 px. Not asserted: a list of 300 entries; the widths 1040 and 1900 px
  (CI's page sweep reads overflow at its own widths).

- **`tests/app/typo.js` switches and the cut check.** `SWITCHES` holds no list page's note
  or price switch: each needs an account list with entries, which the loop's open-a-route
  entry cannot make. The Whole Message step reads its pages at 1180 px only: a 360 px pass
  doubles the page loop and its grips differ there (the help is an item of «Ещё»); the roll
  pages alone run the cut check at 360 px too, where the picker holds a long chosen part on two
  lines. Other pages at 360 px are not read by this step.

- `ports/media.ts` (decode, canvas render, the WebP probe) is excluded from
  the unit coverage table, as `ports/image.ts` is: jsdom has no
  `createImageBitmap`, canvas or `toBlob`. `tests/app/states.js` cases 70-72
  drive it in Chrome, case 71 with `toBlob` answering PNG for WebP as
  Safari does. A real Safari (the JPEG path) is checked once per release on
  the owner's iPhone, not by a gate. The draw of an own `p/` file is proved
  by unit cases and the hosted F20, not by a golden: the test build has no
  bucket, so the seeds name catalog pictures only.

- The formatted text box's toolbar edits go through
  `document.execCommand('insertText')`, proven in Chrome only (unit cases and
  `tests/app/states.js` case 75); Firefox and Safari, with `maxlength` and
  Ctrl+B / Cmd+B, are not checked by a gate. Two profiles saving the same
  homebrew item on the hosted test project (the conflict guard of both
  languages) are not run by a gate either; the fake proves the guard.
- The real Supabase client is proven on the test project (layer 4) for the
  session, the identities read, both sign-out scopes and deletion. The
  provider redirect, `link` and `unlink` are proven only against the stub
  client (`ports/supabase.test.ts`), and OAuth itself - the consent screens,
  a cancelled consent - only by the owner's manual check at a release's
  closeout. From a cloud session the browser half runs once
  `.claude/cloud-nss.sh` has put the proxy's authority in `~/.pki/nssdb`
  (`.claude/README.md`, "Cloud sessions").
- The additive lint (`nonAdditiveStatements`, `tools/supabase/lib.mjs`) does
  not see `create or replace` of an existing object, `set not null`,
  `revoke` (flagging it would refuse every table migration's own
  default-grant revoke) or data statements (`update`, `delete`, `insert`): a
  reviewer reads a migration whose reversal is `-- additive` for them.
- The view invariant (`tests/db/harness.test.mjs`, `definerViews`) reads
  `relkind = 'v'` only: a materialized view (`'m'`) has no
  `security_invoker` and is not checked. The first migration that adds one
  extends the invariant.
- The `llms.txt` reading route (index, record page, full files) is not
  proven on a real assistant. Its blind round reads local files, so it
  cannot show that a web fetch reads 150 KB of CSV whole, or that a fetch of
  a stub stops at the page and does not follow its `meta refresh` to the
  client-rendered app. The check: ask claude.ai and ChatGPT to fetch the
  live `catalog-index.csv` and give its last id and row count, and to fetch
  `i/en/q26.html` and quote its text.
- `tests/app/sweep.js` visits `#/account` signed out only (it takes no
  `as`); the signed-in account page is covered by its goldens, the
  `accountPage.test.ts` jsdom tests and E2E flow F2.
- No harness exercises the real install prompt, the installed standalone
  window, or iOS (the Share sheet, the home-screen app's separate storage,
  whether Safari reads the manifest link). `ports.test.ts` covers `standalone()`
  through a stubbed `matchMedia`, and a person confirms the rest on a
  phone (`docs/specs/META.md` section 9).
- No test covers a site page's back link after a switch to the other
  language's copy (`META.md` section 9: the link then opens the app root,
  not the screen left). `tests/app/states.js` case 29 covers each language
  reached from the app; the switch-then-back path was left untested on
  purpose at issue 64, because the limit is accepted, not a guarded rule.
- Across three reviewed batches, four of five real defects a review caught
  were caught by the reviewer, not a gate, and every one was inert
  verification - a check that stayed green while measuring nothing (a lint
  widening that never un-ignored the hooks; an uncovered close-on-navigation
  effect; an apostrophe test that could no longer fail; two `--only` probes
  reaching no owned-list route). Gates are structurally blind to that class.
- Part A's class-(c) cluster from the R0c sweep, still true of the shipped
  app: the rewrite drops the live `id`/`data-*` grips the old app carried on
  nine controls (they served `restoreFocus`, `restoreOpen` and the
  `data-act` dispatcher, none of which the rewrite has), and adds
  `aria-pressed`/`aria-current`/`aria-label` on eight controls where the old
  app had none. Neither loses behavior, but both change what a future
  instrument can grip.
- Language leaks between states through `localStorage` (one origin per
  suite process: each serves `dist-test/` on its own port), so a state run at `en` can leave the next `@ ru` capture in
  English; no verdict is wrong, but a human reading a `_ru_` artifact finds
  English text in it. Same mechanism: a previous pass's created lists leak
  into the next one - a 43 px menu-height difference in one capture was one
  extra list chip carried over from an earlier state.
- Print fitting is measured, not compared to a reference image. `app/print`
  checks geometry against the design's numbers and one pixel property (the
  art edge); it would not catch a purely cosmetic regression elsewhere on
  the card.
- `app/print`'s "leaves the band" check on the damage strip reads each
  label's and value's line box, not its ink: a `Range` spans the font's whole
  ascent and flags clean capitals. Ink outside the line box - a descender
  under `line-height: 1`, a glyph taller than the capitals - can cross the
  ribbon's ornament lines unseen. The label-to-value ink gap is measured by
  hand only (0.50-0.58 mm under a tall first letter on the compact sheet,
  measured 2026-09-23 in Segoe UI).
- `tests/app/states.js` walks click-only states but does not assert much
  about them beyond "did not throw and rendered something".
- The success paths of `clipboard` and `share` cannot run in jsdom:
  there is no real clipboard and no share sheet. Their
  fallbacks - where the logic is - are covered in jsdom; `clipboard`'s
  happy paths run for real in `tests/app/states.js` (B12), which
  is why the `src/ports/**` bar could move; the share sheet's success path is
  the one still without an answer - no headless browser exposes one to drive,
  so the fallback stays what is tested. What the port hands the browser is
  tested: `ports.test.ts` ("the payload of each environment") reads
  `fakeShare().last.sent` for a text-only sheet, a file (phone) and a desktop,
  and `desktopNow` per pointer and platform. A real Windows share sheet is tried
  by the owner.
- Color contrast is switched off in the axe pass, because jsdom lays nothing
  out and resolves no cascade. Before R0c, contrast was measured for real only
  on the live app (the deleted `qa` and `typo` suites); `tests/app/sweep.js`
  runs axe with `color-contrast` on over every address (B12) - the first and,
  since R0c, only gate that measures it, on `dist/`.
- The structural goldens compare only registered states. Missing states
  remain invisible, so each new interaction surface needs a
  `tests/app/inventory.js` entry and a re-seeded golden in the same change
  (`CLAUDE.md`, "Task and session protocol").

### Known gaps (2026-12-24)

Unexplained failures, each passed on a later run unless the line says otherwise:

- e2e: F17 "the data zip did not download"; the contract case "live: no owner
  message named the list, its revision and this port's tab".
- CI `db`, run 51555759195: `tests/db/apply-pending.test.mjs` failed first
  (15 s), each later suite failed, then the job gave no output until its 20 min
  limit canceled it. Earlier `db` jobs took 8 to 10 min. Cause not known.
- CI `app/print`, run 51572064924, first attempt: `Waiting failed: 30000ms
  exceeded`, with no case name or awaited condition in the log.

Not covered:

- No component test draws a filter row of 22 or 300 values, or opens two long
  rows apart (`filterBar.test.ts` had both until `10011729`).
  `lib/folds.test.ts` holds the 12 and 13 boundary.
- No test reads the page count of a page that is not a sheet, so a margin rule
  that changes Ctrl+P of a roll page by a sheet passes `app/print`.
- `DrawShare.svelte` keeps its 60-row draw budget in the module: with fake
  timers, a later render in one test file can start with 0 rows. Production is
  not affected.
- A native `<dialog>` cannot be opened in jsdom - there is no `showModal` - so
  `app/vitest-setup.ts` shims presence and open/closed. The focus trap, Escape,
  the return of focus and the page behind going inert are the browser's;
  `tests/app/states.js`'s dialog-semantics case checks all four for real
  (B12), where `flows` used to on the live app alone.
- A trusted click runs a microtask checkpoint between listeners on the same
  event that neither jsdom's `userEvent` nor `parity`'s `el.click()`
  reproduces - both dispatch on a non-empty call stack, so Svelte 5's flush
  (a microtask) waits until the stack unwinds. `AddToList.svelte`'s
  new-list-form defect was invisible to both for exactly this reason;
  `press`, a real CDP mouse click in `tests/app/driver.js` (B12), is the
  instrument that sees it, and `tests/app/states.js` is what uses it.
- `hover: none` in headless Chrome still cannot render a `@media (hover:hover)`
  branch, in `craftmob` or in `tests/app/sweep.js` alike - no environment
  answers this without real touch/pointer hardware, so it stays a thin spot
  with no batch waiting to close it.
- The `@media (hover:hover)` guard on `.tile:hover`/`.row:hover` (`craftmob`'s
  own instrument was a grep over `style.css`, which R0c deletes). The rewrite
  carries the rule in three component `<style>` blocks - `ListPage.svelte:1415`,
  `RecordCard.svelte:315`, `TableRows.svelte:295,355` - but a grep over Svelte
  source would assert on text the compiler rewrites, so it is not the same
  instrument, and headless Chrome still reports `hover: none` regardless of
  where the rule lives. No environment answers this without real touch/pointer
  hardware (R0b planned, "R0b.1 designed").
- The 320px width `craftmob` swept is below every other instrument's floor
  (`sweep` 360, `parity` 375) and below `style.css`'s narrowest breakpoint
  (430); adding it back costs a sixth `run-all` row and a sixth CI width, so
  it is recorded rather than re-added (R0b planned, "R0b.1 designed").
- `qa`'s whole-document "no Cyrillic in any EN `aria-label`/`title`" regex has
  no single-instrument replacement; `shell.test.ts:39-55` plus
  `tests/app/sweep.js`'s per-page `en` run over 41 addresses is the substitute,
  narrower than a whole-document grep but real rather than a grep over
  `app.js` (R0b planned, "R0b.1 designed").

**The R0c sweep's class-(b) findings** (`git show 92d6a4b:issues/47/sweep.md`,
written while HEAD was `7a33c22`) - a question a deleted instrument asked that nothing surviving
asks, with **no known divergence** between the two apps (unlike the rows
`DEBT.md` once held, where a divergence *was* found). Full detail, row by row,
is in `sweep.md`; grouped here so the list stays readable:

- The list page's roll panel (`<details class="panel lroll">`) opens itself
  live whenever a roll result already exists (`app.js:3026`); no reachable
  path was found that needs the rewrite's equivalent to auto-open, so this is
  a lost question, not a known gap (sweep Part A).
- Three behaviors ported byte-for-byte with no instrument watching either
  side any more: the capture-phase `dragover` edge-auto-scroll while
  dragging a list row near a viewport edge, and the `pointerdown`/`pointerup`
  pair that marks a note box `data-manual` once the person has resized it by
  hand (sweep Part D - all three read `same`, all three lose their last
  watcher at R0c).
- The exact text of a multi-row selection export (`selCopied`) is asserted
  only for its two names and the absent `-` separator, never the whole
  string (sweep Part E(i), `copiedSelection`).
- Heading typography (weight, line-height, letter-spacing, color) and the
  page background are read by nothing surviving; `tests/app/typo.js` checks
  only font family and the size scale, only at 1180px, and never a measured
  text advance - the two things B3.6 added specifically because a
  whole-page pixel percentage could not see a control-sized defect (sweep
  Part E(i), `visuals` and `typeRuns`).
- No surviving instrument measures the geometry (position and size) of
  `.card`, `.cardpick` or `.foot` at more than one width on any state;
  `tests/app/sweep.js` checks only for sideways overflow (sweep Part E(i),
  `geometry`).
- The craft-chain relationship (a record that upgrades into or comes from
  another) is exercised on Frostwyrd (`record.test.ts`) and one synthetic
  chain (`tables.test.ts`), never across the full set of real chained records
  the way `tests/craft.js` sections 2-5 did, and no assertion says a
  chainless item's card or list export carries *no* craft line (sweep Part
  E(ii-a), 13 rows). The captions ("Получается из" / "Улучшается до") are
  rendered by the goldens `#/i/dve25` (both) and `#/roll/wondrous ~ stepped`
  (forward); chain order and the two arrows are pinned in `record.test.ts`
  and `tables.test.ts`, and the share stub's order in `tests/craft.js`.
- Three legacy suites carried an implicit "the page never threw" tripwire
  (a `pageerror` listener failing the run) that `tests/app/contracts.js`,
  `tests/app/hues.js` and `tests/app/typo.js` do not attach; `contracts.js`
  also dropped its floor of "at least twenty route fixtures" and "at least
  ten stat-line fixtures" exist at all, so a fixture file emptied to a
  couple of entries would still pass every surviving check (sweep Part
  E(ii-c), E(ii-d), E(ii-f)).
- `tests/app/states.js`'s per-case assertions are narrower than
  `tests/states.js`'s blanket sweep over 24 click-reached states at two
  widths: only 22 of the legacy 24 states have any arrival assertion at all;
  nothing checks for a console/page error or the literal word "undefined"
  in a click-reached state; sideways-scroll and tap-target-size checks cover
  only the selection bar and phone width respectively rather than every
  state; and only one of six overlay classes (`.dropmenu`, `.modal-box`,
  the modal `.card`, `.helpbox`, `.ffilter`, `#selBar`) is checked for
  staying inside the viewport, at one width (sweep Part E(ii-e), 7 rows).
- `tests/i18n.js`'s dead-key report (a dictionary key with no `t().key`
  reader anywhere) has no surviving replacement; `svelte-check` does not
  flag an unused object property (sweep Part E(iii)).
- `tools/**` is outside every coverage gate: the "Coverage `include` covers
  everything that ships" row above is `app/src/**` only. `tools/build.js`,
  `tools/build-share-pages.js` and `tools/build-pages.js` are byte-compared
  by `tests/derived.js`, and
  `tools/smoke-http.mjs`/`tools/bundle-budget.mjs` run on every CI build,
  but `tools/capture-share-fixture.mjs` is unmitigated - it produces
  `docs/fixtures/share/records.json`, the evidence `share.test.ts:69`'s
  golden is held to, so a drift in the generator and a drift in the fixture
  agree with each other. No threshold is proposed here; a second coverage
  runner for `tools/**` is not worth it for one script. The obligation this
  bullet states only the negative half of: a new file under `tools/**` gets
  its pure half a `node --test` suite wired into `npm run check`, and a
  paragraph here - `tools/**` and `tests/**` both sit outside the vitest
  thresholds, `eslint .`'s ignores, and `.prettierignore`.
- Axe runs with `color-contrast` RU-only at 360/390/768 (`sweep.js:356`,
  both languages at 1180). Contrast and heading order are a function of
  tokens and DOM order, not of which language occupies a node, so this is a
  deliberate gap, not an oversight.
- `NoData.svelte` (`FEATURES.md`, "data did not load") has no
  `tests/app/inventory.js` entry: reaching it needs `data.js` blocked
  entirely, which no address can express. It is unreachable by a structural
  golden for that reason, not by omission; vitest's component tests are its
  only coverage.
