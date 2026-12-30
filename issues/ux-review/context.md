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
