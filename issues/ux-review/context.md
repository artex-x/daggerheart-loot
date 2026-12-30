# ux-review

Owner request (2026-12-24, chat): UI/UX and visual review of the whole app.
Find gaps and useful design improvements. Five independent studies by separate
agents. Cover every supported resolution and every user flow, authenticated
flows included. Use the impeccable skill, other guidelines and best practice.
State whether the project's usability standards must be raised.

## Decisions already settled
- Report only. No production code changes.
- Owner, 2026-12-24: radical changes of layout, style, color and the like are
  acceptable when they benefit the user. Studies can propose a redesign; say
  what it replaces and why it is better. This does not change the product laws
  in `CLAUDE.md`.
- Owner, 2026-12-24: studies can also challenge recorded decisions
  (`docs/decisions/`), `DESIGN.md`, the specs, `docs/specs/DEBT.md` entries
  and the product laws in `CLAUDE.md`. Name each challenged rule, give its
  recorded reason and say why it must change. A proposal only: nothing changes
  without the owner's yes.
- Owner, 2026-12-24: "lets plan everything and create mocks before after if
  change is visual not behavioral". Plan all findings of `report.md`, all three
  waves. Each visual change gets a before/after mock; a behavior-only change
  gets none. Where a change needs an owner decision, plan the report's
  recommended option and mark it as not yet approved.
- Mocks: `issues/ux-review/mocks/`, keyed by the finding number of `report.md`.
- Owner, 2026-12-24: "Yes to all, start". All of Q1-Q20 in `plan.md`, "Owner
  questions", are approved as recommended. B1 starts; the orchestrator
  continues through the plan, one batch at a time. NEEDS_HUMAN_CONFIRMATION
  is cleared.
  - Homes of the reusable rules: visual direction, type, color, touch size and
    short windows (Q7-Q9, Q12): `DESIGN.md` and `docs/decisions/`. Navigation
    (Q10): `docs/decisions/` and `docs/specs/ROUTES.md`, `FEATURES.md`. The new
    usability rules (Q19): `PRODUCT.md`, "Accessibility & Inclusion", each with
    its test. Writes: B1 the kept search and roll (Q1), Back, the releases (Q20)
    and four Q19 rows; B2 Q7-Q13 and two Q19 rows; B3 Q14-Q18 and three Q19 rows.
- Owner, 2026-12-24: "can we minimize amout of batches? 8 sounds like too much".
  The plan has three batches, one for each release of Q20.
- Owner, 2026-12-24: "sounds good" to a second, smaller review after B3 and
  before the B3 release lands on `main`. Two agents: (1) re-capture all sizes
  and confirm that each of the 23 findings is closed; (2) walk the flows,
  signed out and signed in, for new defects. The owner can test on a real phone
  after the B2 release is live.
- Owner, 2026-12-25 00:30 local: the owner is away (AFK). Take the recommended
  option at each choice and log it in chat. The orchestrator set the Windows
  sleep timer on charger power to 0; restore it with
  `powercfg /change standby-timeout-ac 30` when the work ends.
- Owner, 2026-12-25: "I will be afk next few hours so feel free to land and
  deliver everything get back to me only if some strong blocker". This
  approves each push to `main`, each release squash and the closeout,
  including the deletion of the task branch. Do not stop to ask; log each
  default in chat. Report only a strong blocker.
- B2 refresh, 2026-12-25, defaults taken for the absent owner (home: the B2 decision files, except
  the split): the configured bundle ceiling rises from 370 to 390 kB only if B2 passes 370; the
  one-row selection bar, and previous and next in the dialog, ship with B3; the tabs «Списки» and
  «Мои предметы» stand over the page head; Source Serif 4 is the static 600 package.
- This host is slow (`check:fast` 25 min and more): from B2 CI runs the browser suites and writes the
  golden texts (`.claude/README.md`, "CI credit").
- Owner, 2026-12-25: own items leave the «Списки» tabs ("I find it not very
  intuitive that new items live under lists"; "looks better, let's reco4rd t
  this way"). B3 does it: a fifth job, signed in only; phone bar label
  «Предметы» / "Items" on one line; page title and desktop header «Мои
  предметы» / "My items". Mock: `mocks/own-items-options.html`, option A.
  This changes release 2 (four jobs, shared tabs) and departs from The Same
  Label Rule for this one label (two lines took too much space). Home:
  `docs/decisions/`, `FEATURES.md`, `ROUTES.md`, `DESIGN.md`, with the
  contract fixture `docs/fixtures/urls/routes.json`.
- Owner, 2026-12-25, later ("lgtm"; replaces the names in the item above): the
  fifth job and the page are «Хоумбрю» / "Homebrew" everywhere (bar, desktop
  header, title), so The Same Label Rule holds. The default source (items with
  no source) is renamed «Без источника» / "No source"; check the stored name,
  import and export before the change. Mock: the first figure of
  `mocks/own-items-options.html`.
- Owner, 2026-12-30: "You may push to main and release without asking, after the review and a
  green CI run. Contact me only for a serious blocker." Do not ask about Q1-Q20 again.
- Owner, 2026-12-30: B3 keeps the 8px Gap Rule (`DESIGN.md`): no two controls closer than 8 px on
  touch. The second review uses headless browsers (the owner keeps Brave closed).
- Owner, 2026-12-30: the phone test section of the request held only its template text, so there
  is no phone finding to place.
- Owner, 2026-12-30: "I am AFK, proceed with b3 delivery and additional round of review using
  browser on all resolutions as described in the plan, stop only if real blocker appears". Take
  the recommended option at each choice and log it in chat. This covers the push to `main`, the
  release and the closeout.
- Owner, 2026-12-30, later: "no need to wait for additional review for b3 delivery". B3 lands on
  `main` after its batch review and a green CI run. The two-agent review runs after that release;
  its fixes ship as a follow-up release, then the closeout. This replaces the order of 2026-12-24.
- Owner, 2026-12-30: "Add the third". The second review has three agents, headless: (1) all sizes,
  each of the 23 findings closed; (2) flows, signed out and in; (3) empty, loading, error and offline
  states, long content, keyboard and accessibility, the 8px gap on touch sizes, RU/EN parity, the
  Bog Witch source and the Homebrew job.
- `origin/main` 161a8947 (the Bog Witch source, `bw`, a new roll page, table and goldens) is merged
  into the branch (2026-12-30).
- B3 refresh, 2026-12-30, defaults taken for the absent owner (homes: the B3 decision files, `plan.md`,
  "B3" step 21): the default source has no stored name, so «Без источника» is a change of screen words;
  «Хоумбрю» stays the mark of an own record on shared lists, badges and paper; the configured bundle
  ceiling rises from 370 to 390 kB; the record dock holds in each window of 480 px of height or less;
  the request button is "Tell the owner" in English; a press on a row ticks it on the shared page only.
- Owner, 2026-12-30, phone screenshots of the item editor (follow-up release). Later: "I am not
  enforcing, just asking, you decide", also for the header. (O1) Decided: `Crumb.svelte` stays as is; a
  short heading stays beside the way back, to keep the first card high. O4 removes the clutter. (O2) The language control and the tier control each stay on one line on a phone.
  (O3) Find the other controls that wrap the same way and fix them too. Home: `FEATURES.md`, `DESIGN.md`.
  (O4, orchestrator's decision on the owner's "you decide") In the item editor, the line under the
  heading is not drawn while it would only say «Хоумбрю» (no source and no tier). Home: `FEATURES.md`.
- Owner, 2026-12-30 (O7), phone screenshot: the editor's trait control (8 options, ragged rows in one
  pill track) "also looks strange"; the range control below it has the same form. Recommended fix: a
  Seg that cannot fit one row draws its options as an even grid of bordered options, not a pill track.
- Owner, 2026-12-30 (O8): when the second review ends, make an HTML page with three parts per item:
  the problem, the current state (screenshot), and the proposal (the "after" mock screenshot). Orchestrator's default, told to the
  owner: clear defects with no visible design change may be fixed meanwhile; visual changes and product
  choices wait for the owner's answer to the page.
- Owner, 2026-12-30 (O9): "yes to all including P18" - P1-P17 of `mocks/second-review.html` as
  recommended, P18 now (not later), P19 keep as is. This is batch B5, after B4 (the plain defects).
  The page's departures from the reports (P4, P7, P9h, P9i, P16) win. Homes as the reports name them.
- Owner, 2026-12-30 (O10): "plan, prefer less batches, start implementing assuming i am afk". B5 is
  one batch. B4 and B5 ship in one release, after one review of both (orchestrator's default). Take the
  recommended option at each choice and log it in chat.
- Owner, 2026-12-30 (O11): after the B4+B5 release, one more review round, the same four reviews again
  (sizes, flows, states and wraps, consistency), two heavy agents at a time. Closeout comes after it.
  Default for its result (owner AFK): fix plain defects and ship; put visual changes and product choices
  on a page as in O8 and wait.
- Owner, 2026-12-30 (O12): "maybe some additional checks make sense for final review". Added to the
  third round (orchestrator's choice): (a) a by-eye pass over phone screenshots of every page and state
  for anything that looks broken, since the owner's finds passed the measured checks; (b) a signed-out,
  read-only pass on the live site after the release; (c) a regression check of the B4+B5 diff against
  the behavior before it; (d) WebKit and Firefox only if an engine is already on this computer, with
  no download. Both engines are installed now (the owner asked, 2026-12-30): Firefox 158 for Puppeteer
  (`browser: 'firefox'`, checked headless on the live site); WebKit 27.2 in
  `C:\Users\Ignat\.dhloot\webkit` (set `PLAYWRIGHT_BROWSERS_PATH` to its `browsers` folder; its
  `node_modules/playwright`).
- Owner, 2026-12-30 (O14), two 1920 px screenshots of `/search`: the start plate (720 px) must match the
  «Ничего не найдено» plate (full content width); "maybe there are other views like this". Part of B5,
  with P8. Reverses B3 step 19 (visual F18) by the owner's choice. Check each narrowed plate:
  `SearchPage.svelte`, `TablesPage.svelte`, `HomebrewPage.svelte`, `ListsPage.svelte`,
  `ListFind.svelte` (some 720px rules there narrow other things than a plate), and each other `Empty`.
  One rule: two plates of one page have one width. Home: `DESIGN.md`.
- Owner, 2026-12-30 (O15), 1920 px screenshot of `/roll/std` with two results: "looks skewed here". Cause:
  `RollResult.svelte` caps `.dealt` at 380 px in a `1fr auto 1fr` grid of `OrGrid.svelte` and does not
  center it, so both cards sit at the left of their columns. Fix (part of B5): the pair is symmetric in
  the results column, each card centered in its half (`margin-inline: auto`). Check the lone 760 px
  result and the 2x2 roll the same way.
- Owner, 2026-12-30 (O16), same page with one result: "should it take full screen or be rendered
  somehow differently?" Decided by the owner ("Full width"): the lone card fills the
  results column (no 760 px cap), picture 300 px at the left, text measure capped near 70 characters,
  the actions at their natural width at the card's foot (no stretched «В список»). Part of B5; this
  replaces the 760 px of `DESIGN.md`, "The Roll Page Rule", and replaces O15 for the lone case.
- Owner, 2026-12-30 (O17), screenshot of the desktop filter column of a homebrew table: "maybe we can
  also do smth about filter chips when there is 1 chip per line". Recommended default, unless the owner
  answers otherwise: in the filter column (and the filter sheet) the chips of a row grow to fill it
  (`flex: 1 1 auto`, label centered), so a lone chip is a full-width bar and no row is ragged; «и ещё N»
  keeps its own width. CSS only. Part of B5.
- Owner, 2026-12-30 (O18): "stretched look good, maybe there are other components like this". Rule:
  filter chips stretch wherever they wrap inside a narrow column or a sheet: the filter column and sheet,
  and the roll control pane (`StdPanel`, `AltPanel`, `CatalogPanel`). A wide row (the `/search` kinds)
  and navigation tabs (`TableNav`, `HomebrewTabs`) do not stretch. Home: `DESIGN.md`. The third review
  looks for further cases.
  B4+B5 review, risk 2 (decided for the absent owner): the roll settings do not stretch from 761
  to 999 px; two chips there read as large buttons. From 601 to 760 px they stay stretched.
- Owner, 2026-12-30 (O19): "make sure reviewer validates that everything we spotted was fixed". The
  B4+B5 review carries one checklist table with a row and a result for every item: O1-O18, P1-P19,
  every S1-S4 finding, and the B3 review's open rows in `reviews.md`. Each row: fixed (with the proof),
  not fixed, or left on purpose (with the reason). An item left on purpose is named to the owner.
- Phone check works (2026-12-30): `C:\Users\Ignat\.dhloot\android\platform-tools\adb.exe`, Galaxy S24
  (SM-S921B, Android 17, 1080x2340, density 480, font scale 1.0). Brave answers on
  `adb forward tcp:<port> localabstract:chrome_devtools_remote`. Open a new tab by `PUT /json/new`;
  do not read `/json/list` beyond that tab. Auto Blocker was on: the owner turned it off (or its USB
  switch) for this; remind them to turn it back on, and USB debugging off.
- REVERT AFTER THE PHONE REVIEW (owner, 2026-12-30: "change settings not to lock it, but revert after
  review"): the phone had `stay_on_while_plugged_in` = 0 (`screen_off_timeout` = 120000, unchanged).
  `adb shell svc power stayon usb` set it to 2. Revert: `adb shell settings put global
  stay_on_while_plugged_in 0` and `adb shell settings put system screen_off_timeout 120000` (also
  changed, to 2147483647, after the screen went off anyway), then `adb forward --remove-all` and
  `adb kill-server`. Method that works:
  `adb shell am start -a android.intent.action.VIEW -d <url> com.brave.browser` opens the page in
  front (each call adds a tab: add `--es com.android.browser.application_id uxreview` to reuse one, and
  close the added tabs at the end); then `adb exec-out screencap -p` (Bash). A CDP tab made by `Target.createTarget` does not come
  to the front, and `Page.captureScreenshot` hangs. The phone is 360x641 at dpr 3.
  Seen on the first capture, for the third review: on `/roll/std` the 2d12 and 3d12 labels wrap to two
  lines, and their text nearly touches the box's top and bottom (the second die row looks different).
- Owner, 2026-12-30 (O13): phone check over adb approved, in the final review round. The owner connects
  the phone (USB debugging, Brave open) then: tell them when the round starts and wait for them, but do
  not block the other reviews. Download Google's Android platform-tools at that time (approved), outside
  the checkout (`C:\Users\Ignat\.dhloot\`). Open only a new tab on the loot site; touch no other tab.
  Remind them to turn USB debugging off afterwards.
- Owner, 2026-12-30 (O5): "let's show it always" - the «Хоумбрю» job is in the bar for signed-out
  readers too; `/homebrew` keeps its sign-in plate. Replaces "signed in only" of 2026-12-25. Home:
  `docs/decisions/`, `FEATURES.md`, `ROUTES.md`, `DESIGN.md`. Follow-up release.
- Owner, 2026-12-30 (O6): the second review also covers consistency; a separate consistency reviewer is
  acceptable. The orchestrator dispatches one (report `reviews/second-consistency.md`) when a slot is free.
- The mocks directory is untracked scratch: never `git add` it.
- Task id `ux-review` (chosen by the orchestrator).

## Inputs
- Standards: `PRODUCT.md`, `DESIGN.md`, `docs/specs/`, `docs/specs/DEBT.md`
  (kept defects: do not report as new).
- Widths: 320 360 390 600 760 761 768 1000 1180 1440 1920, and 640x360.
- Test build `dist-test/` with the fake backend, served at
  `http://127.0.0.1:50600`; `?as=gm1..gm5` signs in
  (`app/src/ports/fake-cloud-seed.ts`).
- Screenshots and metrics (session scratchpad):
  `C:/Users/Ignat/AppData/Local/Temp/claude/s/620465676432/scratchpad/shots`
  and `.../scratchpad/metrics.json`.
- Not covered by the fake backend: real provider sign-in, real server errors,
  real devices.

## Output
- Each study: `issues/ux-review/studies/<lens>.md`.
- Synthesis: `issues/ux-review/report.md`.
