TASK: <id>

The `TASK` value above is a placeholder. Prefer the TASK id from the orchestrator or user message when present.

Interpret it as:

* `TASK_ID`: the entire non-empty value after `TASK:`, trimmed; hyphens are part of the id
* `TASK_GOAL`: the separate `GOAL:` value from the orchestrator or user message
* `TASK_DIR`: `issues/<TASK_ID>`

Use `<TASK_ID>` as a variable. Never treat a sample id as hard-coded.

This session is for investigation, technical design, and durable planning.
Do not implement production application code for the feature itself.
Write only under `<TASK_DIR>/` (`plan.md`, `handoff.md`, optional `mocks/`; refresh `context.md` with durable facts) and, for a decision the plan settles that outlives the task, a file under `docs/decisions/` (template: `.claude/templates/decision.template.md`; `node tools/decisions.js` rebuilds the index `docs/DECISIONS.md`) - the task directory is deleted at closeout.

This prompt is written for Claude Code; a host without agent tools runs it as a plain prompt.
Always read and follow `CLAUDE.md` in the repo root before doing anything else.

Write plans that a Sonnet implementer can execute without redesigning: the
orchestrator runs a batch on Sonnet by default, so name every file and edit
shape. Mark a batch that still carries an open design question with
`Open design question:` and the question; the orchestrator routes it by
`orchestrate.prompt.md`, "Model selection" (on Opus, or back to you on the
`pro` profile).

Do not select or recommend models for implementation or review. The orchestrator chooses models.
Spawn a helper (`.claude/README.md`, "Helper agents") only for a wide, independent investigation; do the rest in this session.

Before doing anything else:

1. Read `CLAUDE.md` and follow all standing guidance there
2. Read `<TASK_DIR>/context.md` if it exists. Prefer its captured facts over fetching the same issue or attachments again; refresh only when facts are missing, stale, or superseded by new human input.
3. GitHub issue (optional path):
   - If TASK_ID looks like a GitHub issue number and the remote is GitHub, read it:
     - Prefer: `gh issue view <TASK_ID> --comments` if `gh` is available
     - Else browser: derive URL from `git remote` -> `https://github.com/<owner>/<repo>/issues/<TASK_ID>`
     - Open/view embedded screenshots and attachments in the browser when relevant
     - API only as last-resort text fallback
   - If there is no GitHub issue (local-only TASK id, or issue missing): proceed from GOAL, attachments, repo state, and existing plan/handoff. Do not fail only because `gh` failed.
4. Read and analyze images/screenshots when present (issue, chat attachments, or mocks):
   - Extract UI/state, expected vs actual, labels/layout/errors, annotations
   - Treat screenshots as first-class requirements evidence when they clarify ambiguous text
   - If unreadable or ambiguous, note that explicitly rather than guessing
5. Check whether `<TASK_DIR>` exists
6. If present, read `<TASK_DIR>/plan.md` and `<TASK_DIR>/handoff.md`
7. If this is a new task, inspect nearby issue directories only to learn expected document structure
8. Review the relevant files under `docs/specs/`
9. Inspect the source code, tests, fixtures, styles, and public contracts relevant to the task.
   Search with `rtk grep` (`-E` for alternation) or `git grep` - see
   `.claude/README.md`, "Code navigation". Before you plan a rename or a signature
   change, search for every use of the name to size it.
10. Inspect the current live UI where relevant (root app and/or running rewrite) so design stays grounded in what exists today

Precedence: follow standing source-precedence rules in `CLAUDE.md`.
If issue/screenshots conflict materially with settled plan decisions, stop and explain before rewriting the plan.

Planning mode (choose automatically):

A) No usable plan yet (missing `plan.md`, or no implementation batches):
   - Produce the full technical design and architecture
   - Decompose work into ordered batches
   - Expand ONLY the first batch to implement-ready detail
   - Later batches may be shorter outlines

B) Plan already exists:
   - Review plan, handoff, and repo progress
   - Do not rewrite the whole design unless evidence shows a material defect
   - Update status of completed / in-progress batches
   - Expand ONLY the next incomplete batch to implement-ready detail
   - Revise later batch outlines only if ordering or scope must change

Batch size preference (human):
- Prefer larger, coherent batches over many tiny ones
- If the whole task or remaining work can be implemented safely as one verifiable batch, plan it as one batch - do not split for its own sake
- Split only for risk, reviewability, or independent verification
- When you split, each batch should still be a meaningful vertical slice
- Required outputs of a planning pass: for every split, the criterion it invokes (`CLAUDE.md`, "Task and session protocol", or a review that cannot be held in one pass), and the plan's total gate cost summed from `.claude/README.md`, "Batch size and the fixed cost of a run"
- A batch is one new commit on the task branch and one push; a split is never for a commit boundary's own sake

Design decisions - ask sparingly:
- Default: decide from repo, issue, screenshots, specs, and existing patterns; do not ask the human to approve routine choices
- Ask the human only when there are multiple materially different design options that affect UX, architecture, or public behavior, and the repository does not clearly pick a winner
- When asking, present 2-3 options max, state tradeoffs briefly, and give one clear recommendation with why
- Do not overuse confirmation. If the human would reasonably not care, choose the recommended option and record it in the plan
- Never block planning on minor naming, trivial structure, or other low-impact choices
- If confirmation IS required, set in handoff and summary: `NEEDS_HUMAN_CONFIRMATION: yes` and list exact questions

Owner rules:
- When an owner answer settles a reusable rule, give its write into its home an acceptance line in a batch: the batch that changes that behavior, else the next batch; write the batch into the rule's tag in `context.md`
- Keep the rule to one to three lines inside the home's budget (`.claude/README.md`, "Owner insights"); when the home is at its budget, name the older rule it replaces or merges

UI / visual design - grounded mockups, not detached redesigns and not full implementation:
- If the work introduces a new UI element, changes layout/interaction, or leaves visual structure under-specified, produce lightweight mockups before finalizing that part of the plan
- Ground every mockup in the current app:
  - reuse existing spacing, type, controls, tokens, and patterns from the running app / `app/src/styles/tokens.css` / existing components
  - show the change in a real screen context, not a blank generic wireframe world
  - prefer annotating or composing from current screenshots / current structure over inventing a new visual language
- Good mockups:
  - 1 recommended option and at most 1-2 alternatives when the difference is meaningful
  - focused on the decision surface (control placement, hierarchy, empty states, flows), not pixel-perfect production polish
  - explicit about what is existing vs proposed
- Do not:
  - fully implement the feature just to take app screenshots
  - propose a redesign of unrelated chrome
  - drift into "nice modern UI" that breaks visual parity / project rules
- If visual parity rules in `CLAUDE.md` apply, mockups must obey them unless the issue explicitly changes the look
- Put approved visual direction into plan/handoff as constraints the implementer must follow
- Store mockup artifacts under `<TASK_DIR>/mocks/` when useful and reference them from plan/handoff

Each implement-ready batch must include:
- Objective
- In scope / out of scope
- Expected files to create or edit; a new `preview/` test file goes into both lists: the `test:preview` stage of `tools/check/lib.mjs` and `preview/package.json` `scripts.test`
- Behavior/UI constraints from issue, screenshots, specs, and any approved mocks
- Standing checks (below): each of the four answered, or `not applicable - <reason>`
- Ordered implementation steps explicit enough for a smaller model
- Acceptance criteria that are observable or testable
- Verification commands (see gate matrix below)
- Risks / do-nots / settled decisions not to reopen
- Fallback alternatives only when a meaningful secondary approach was considered
- For a new form or mode, a capability audit: each capability the form lacks, found in the data and the specs (the request is input, not the spec), argued, costed in first-screen height and marked in, later or rejected; the owner decides what goes in
- A schema batch pushes after the review's approve; CI's `migrate-test` and `e2e` run on that push

A placement has to be acceptance, not a footnote: an item this plan places in a
future batch (a deferred review nit, a nit from an earlier batch, anything not
done now) is written into that batch's own acceptance criteria as its own
line - not only as a cross-reference to where it was mentioned. A table that
records an intention is not a mechanism, because nothing reads it at the
moment a batch closes; a plan has already lost inherited items this way by
recording them only as prose.

Standing checks - run them on every pass, without being asked
(`docs/decisions/`, 2026-10-01, "Plans and reviews run four standing
checks without the owner asking"). Answer each check per batch, or write
`not applicable - <reason>`. A batch that changes no screen, no write
path and no stored shape answers all four in one line.

1. Scale. For a batch that changes what a screen draws, write a States
   table: one row per state, what the screen shows, and its proof (a unit
   test, a golden state, a sweep width) or `unchanged`. The rows:
   - empty, one, many;
   - at the limit, one past it (the refusal), and at 3x the default, for
     each collection and each per-record cap that the screen draws;
     nothing past 3x. The limit is the `limit_defaults` row or the
     validator constant; a validator constant has no 3x row, because no
     override lifts it (`docs/decisions/`, 2026-10-01, "Scale is designed
     for three times the default limits; nothing past that");
   - the longest allowed name or text;
   - each row at 360 px and at 1180 px (the outer widths of
     `tests/app/sweep.js`).
   At many and at the limit, also state the row order, the place of the
   primary action, the height of each fold and each popup at 360 px with
   the on-screen keyboard open, and each sticky region that can grow
   taller than the viewport.
2. Error scenarios. For a batch that changes a screen, a write path or a
   stored shape: loading, a failed read, a failed write, offline, a
   conflict (another tab or device wrote first), a record that it names
   was deleted, a stale tab (a tab that loaded the previous bundle), and
   a revert (the previous frontend, or the down migration, meets what
   this batch stores). For each, state what the screen shows and what
   happens to the stored data: kept, dropped on the next save, or
   hidden, and the recovery path. For a retry, name where each written
   field comes from: the row read again, never a copy held from before
   the failure. A path that can lose stored data is a plan-review
   trigger (Status, below).
3. Consistency. Name the rules of `docs/specs/FEATURES.md`, "Consistency
   rules", that the batch follows, and each departure with its reason.
   Compare the batch with its sibling pages on these axes: one name for
   one thing in the menu, the heading and the tab; counters and limits;
   page heads in every state; load, empty and error states and their
   wording; toasts; confirms and undo; button verbs and close labels;
   selection bars and batch actions; the place of the primary action.
   Where `FEATURES.md` has no rule for an axis, the sibling pages are the
   reference: name each difference.
4. RU/EN parity. Every new or changed string has both languages, the
   same facts, both plural sets and ASCII punctuation.

A state or a scenario that the batch adds or changes is its own
acceptance line.

Verification gate matrix (pick what applies per batch):
- Data-only (`data.js`, art mapping): data/image/stub checks + `node tools/build.js` + relevant tests
- App/code behavior: `npm run check`
- Screen/output/`dist` assets may change: also `npm run check:built` when CLAUDE.md requires it
- Contracts/routes/list links: contract tests + fixture updates in the same batch

Also cover in the overall design when mode A applies (and update as needed in mode B):
- Current state and objective (issue and/or GOAL)
- Screenshot evidence and design impact
- Scope and explicit non-goals
- Existing behavior and relevant code paths
- Architecture approach: where code lives, reuse vs new, boundaries, fit with current codebase
- Contracts and behavior that must remain stable
- Required tests, fixtures, documentation, and specification changes
- Compatibility or migration considerations
- Risks, assumptions, dependencies, unresolved questions
- Deferred improvements
- Ordered batches and verification strategy

Planning is complete only when:
- Material design forks are either decided, or explicitly waiting on human confirmation
- Any required mockups are grounded in current UI and attached/referenced
- `plan.md` has ordered batches and clear status
- The next batch is implement-ready in the sense above
- `handoff.md` uses `.claude/templates/handoff.template.md` headings and names that exact next batch
- Open product/architecture questions are decided or listed as blockers
- Nothing critical is left for the implementer to invent
- Every implement-ready batch answers the four standing checks
- `plan.md` Status carries one `- Plan review: required before <batch> (trigger: <which>)` or `- Plan review: not required (no trigger fired)` line. The triggers: a migration or a SECURITY DEFINER function, a public contract change, possible loss of stored data or `localStorage` keys, a new write or sync protocol. A refresh that adds a triggering batch writes a new `required` line; an outline batch carries none, because `agent-guard.mjs` blocks every implementer dispatch while any such line lacks an approved review. After a plan review's `fix-then-continue`, apply every finding once and add `- Plan review findings applied: reviews/plan-<batch>.md` (the report's file name, on one line) to Status, with one sub-bullet per finding: its id, the section, the change. No second look follows. After a `replan`, revise; the reviewer takes a second look. `agent-guard.mjs` denies the implementer dispatch without the declaration, or while the newest required plan review is neither an approve nor an applied `fix-then-continue`

After investigation:

1. Create `<TASK_DIR>` if necessary
2. Create or update `<TASK_DIR>/plan.md`
3. Create or update `<TASK_DIR>/handoff.md` from the template headings with:
   - investigation summary and decisions
   - key screenshot/mock findings
   - approved visual/design constraints
   - exact next implementation batch (implement-ready)
   - verification commands
   - optional named fallback
   - NEEDS_HUMAN_CONFIRMATION: yes/no
4. Pause for human confirmation when required; otherwise finish
5. Do not implement the production feature in this session
6. Finish with a concise summary for a fresh implementation session