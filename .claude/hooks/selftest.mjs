// Feeds every hook real-shaped payloads and asserts exit code and JSON.
// Wired into `npm run check` (see package.json). Never touches this
// repository's tree or state: every hook spawn points LOOT_HOOK_ROOT and
// LOOT_HOOK_STATE_DIR at a throwaway git repo in the OS temp directory,
// built once and reused, removed in a finally.
//
// See .claude/README.md, "Hooks", which documents this file's own case
// numbering inline (numbered #1 upward in the comments below).

import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const hooksDir = path.dirname(fileURLToPath(import.meta.url));

const ALL_SCRIPTS = [
  'lib.mjs',
  'tree-key.mjs',
  'session-start.mjs',
  'bash-guard.mjs',
  'check-observer.mjs',
  'edit-guard.mjs',
  'edit-followup.mjs',
  'session-stop.mjs',
  'gate-credit.mjs',
  'stack-lock.mjs',
  'agent-guard.mjs',
  'read-guard.mjs'
];

let pass = 0;
let fail = 0;
const failures = [];

function check(label, cond, detail) {
  if (cond) {
    pass++;
  } else {
    fail++;
    failures.push(detail ? `${label}: ${detail}` : label);
  }
}

// ---------- scratch repo ----------

let scratchRoot;
let scratchState;

/** This file runs inside `npm run check`, so a box without git must skip,
 * not fail the whole gate. Every case below needs a real git repository. */
function gitAvailable() {
  try {
    const r = spawnSync('git', ['--version'], { encoding: 'utf8' });
    return !r.error && r.status === 0;
  } catch {
    return false;
  }
}

function gitSh(args, cwd = scratchRoot) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (r.status !== 0) {
    throw new Error(`git ${args.join(' ')} failed (${r.status}): ${r.stderr}`);
  }
  return r.stdout;
}

function gitCommit(message, cwd = scratchRoot) {
  return gitSh(
    [
      '-c',
      'user.email=hooks-selftest@example.com',
      '-c',
      'user.name=hooks-selftest',
      'commit',
      '-q',
      '-m',
      message
    ],
    cwd
  );
}

function writeFile(rel, content) {
  const full = path.join(scratchRoot, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content);
}

function appendFile(rel, content) {
  fs.appendFileSync(path.join(scratchRoot, rel), content);
}

function cacheFilePath() {
  return path.join(scratchState, '.check-cache.json');
}

/** The scratch repository with `/` separators, for a `cd` the observer
 * resolves: a `cd` to a directory that does not exist records nothing. */
function scratchPosix() {
  return scratchRoot.replace(/\\/g, '/');
}

function clearCache() {
  fs.rmSync(cacheFilePath(), { force: true });
}

function scratchLockPath() {
  return path.join(scratchState, 'dhloot-local-stack.lock');
}

function setupScratch() {
  scratchRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'loot-hooks-root-'));
  scratchState = fs.mkdtempSync(path.join(os.tmpdir(), 'loot-hooks-state-'));

  writeFile('README.md', '# scratch\n\nLicense: MIT.\n');
  writeFile('README.ru.md', '# scratch ru\n');
  writeFile('data.js', 'window.LOOT = [];\n');
  writeFile('data.json', '[]\n');
  writeFile('catalog.csv', 'id\n');
  writeFile('i/cc1.html', '<html></html>\n');
  writeFile('pages/install.html', '<html></html>\n');
  writeFile('pages/src/install.html', '<section></section>\n');
  writeFile('dist/index.html', '<html></html>\n');
  writeFile('dist-test/index.html', '<html></html>\n');
  writeFile('package-lock.json', '{}\n');
  writeFile('docs/specs/CONTRACTS.md', '# contracts\n');
  writeFile('docs/fixtures/lists/x.json', '{}\n');
  writeFile('tests/contracts.js', '// contracts test\n');
  writeFile('llms.txt', 'llms\n');
  writeFile('app/src/lib/x.ts', 'export const x = 1;\n');
  // Mixed case on purpose: the Stop hook's record->match chain has to survive
  // relPath()'s win32 case folding (case #60).
  writeFile('app/src/components/PageHead.svelte', '<h1>x</h1>\n');
  writeFile('tests/app/snapshots/x_state.txt', '# x_state\n');
  // The generated decisions index and one decision file (#260-#263).
  writeFile('docs/DECISIONS.md', '# Decisions\n');
  writeFile('docs/decisions/2026-09-26-x.md', '# 2026-09-26 - X\n');
  // Near-misses for edit-guard's deny list, none of which may deny (#39a).
  writeFile('app/data.json', '{}\n');
  writeFile('docs/i/x.html', '<html></html>\n');
  writeFile('input/x.html', '<html></html>\n');
  writeFile('app/dist/x.html', '<html></html>\n');
  writeFile('tests/app/snapshot.txt', '# not inside snapshots/\n');
  writeFile('tests/app-snapshots/x.txt', '# not tests/app/snapshots/\n');
  writeFile('issues/orphan-demo/context.md', '# context\n');
  writeFile('issues/orphan-demo/plan.md', '# plan\n');
  writeFile('issues/orphan-demo/handoff.md', '# handoff\n');
  // A committed file citing issues/orphan-demo/plan.md, for the orphan-task rule
  // (#102-#104): it stays clean throughout, so no dirty-path count moves.
  writeFile('tools/cites-plan.js', '// See issues/orphan-demo/plan.md section 4.\n');
  // Rule 2r's plain node shape needs the script's directory (#275, #298). A
  // tracked file keeps it: `git stash push -u` removes an empty directory.
  writeFile('tools/supabase/.gitkeep', '');

  // Not `main`, whatever init.defaultBranch says: rules 2e and 2x judge `main`
  // apart, and the cases that need it switch to it themselves.
  gitSh(['init', '-q', '--initial-branch=master']);
  gitSh(['add', '-A']);
  gitCommit('chore: scratch init');

  // handoff.md is deliberately old, so the staleness test (55) can rely on
  // "older than a written source file" without depending on wall-clock
  // ordering inside this one test run.
  const old = new Date('2020-01-01T00:00:00Z');
  fs.utimesSync(path.join(scratchRoot, 'issues/orphan-demo/handoff.md'), old, old);

  // Two tracked files modified and left unstaged: the "2+ dirty paths"
  // baseline that the blanket-stage and Stop cases need something to see.
  appendFile('app/src/lib/x.ts', '// touched\n');
  appendFile('README.md', '\ntouched\n');
  appendFile('app/src/components/PageHead.svelte', '<p>touched</p>\n');
}

/** Restore the "several tracked files modified, nothing staged" baseline the
 * later cases assume, after a sub-case has had to commit the tree clean. */
function dirtyBaseline() {
  appendFile('app/src/lib/x.ts', '// touched again\n');
  appendFile('README.md', '\ntouched again\n');
  appendFile('app/src/components/PageHead.svelte', '<p>touched again</p>\n');
}

function teardownScratch() {
  for (const dir of [scratchRoot, scratchState]) {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      // best effort
    }
  }
}

// ---------- hook invocation ----------

function runHook(hookName, payload, opts = {}) {
  const hookPath = path.join(hooksDir, hookName);
  const input = payload === undefined ? '' : JSON.stringify(payload);
  const result = spawnSync(process.execPath, [hookPath], {
    input,
    encoding: 'utf8',
    env: {
      ...process.env,
      // Every case runs as a desktop session with a clean gitleaks scan
      // unless it says otherwise: the host running the selftest may be a
      // cloud session, and CI has no gitleaks binary.
      CLAUDE_CODE_REMOTE: '',
      LOOT_GITLEAKS_CMD: JSON.stringify([process.execPath, '-e', 'process.exit(0)']),
      LOOT_HOOK_ROOT: opts.root !== undefined ? opts.root : scratchRoot,
      LOOT_HOOK_STATE_DIR: opts.state !== undefined ? opts.state : scratchState,
      // Never the host's real lock: another checkout's check:db would
      // otherwise decide the stack-command cases here.
      DHLOOT_STACK_LOCK: scratchLockPath(),
      ...(opts.env || {})
    }
  });
  let json = {};
  const trimmed = (result.stdout || '').trim();
  if (trimmed) {
    try {
      json = JSON.parse(trimmed);
    } catch {
      json = { __parseError: true };
    }
  }
  return { status: result.status, stdout: result.stdout, stderr: result.stderr, json };
}

function isDeny(result) {
  return !!(
    result.json &&
    result.json.hookSpecificOutput &&
    result.json.hookSpecificOutput.permissionDecision === 'deny'
  );
}

function denyReason(result) {
  return (
    (result.json &&
      result.json.hookSpecificOutput &&
      result.json.hookSpecificOutput.permissionDecisionReason) ||
    ''
  );
}

function isSilent(result) {
  return result.status === 0 && !(result.stdout || '').trim();
}

function systemMessage(result) {
  return (result.json && result.json.systemMessage) || '';
}

function bashPayload(command, extra = {}) {
  return {
    session_id: extra.session_id || 's-bash',
    cwd: extra.cwd || scratchRoot,
    hook_event_name: 'PreToolUse',
    tool_name: 'Bash',
    tool_input: { command, run_in_background: extra.run_in_background === true },
    agent_id: 'a1',
    agent_type: 'implementer'
  };
}

function editPayload(filePath, extra = {}) {
  return {
    session_id: extra.session_id || 's-edit',
    cwd: extra.cwd || scratchRoot,
    hook_event_name: extra.event || 'PreToolUse',
    tool_name: extra.tool_name || 'Write',
    tool_input: { file_path: filePath },
    agent_id: 'a1',
    agent_type: 'implementer'
  };
}

// ---------- bash-guard.mjs: deny cases (#1-17) ----------

function testBashDenyCases() {
  const cases = [
    ['#1 git reset --hard', 'git reset --hard', 'discards every uncommitted change'],
    ['#2 whitespace collapse', 'git   reset   --hard HEAD~1', '--hard'],
    ['#3 git global options', 'git -C . reset --hard', '--hard'],
    ['#4 segmentation', 'npm test && git reset --hard', '--hard'],
    ['#5 git clean -fd', 'git clean -fd', null],
    ['#6 flag cluster -xdf', 'git clean -xdf', null],
    ['#7 git clean --force', 'git clean --force', null],
    [
      '#8 git push --force',
      'git push --force origin main',
      'rewrites history the remote already has'
    ],
    ['#9 git push -f cluster', 'git push -f origin main', 'force-with-lease'],
    // #22b - every force form is denied, including a lease that would have
    // refused to clobber a moved ref.
    [
      '#22b git push --force-with-lease',
      'git push --force-with-lease origin main',
      'force-with-lease'
    ],
    [
      '#177 git push --force-if-includes',
      'git push --force-if-includes origin main',
      'force-if-includes'
    ],
    [
      '#178 git push +refspec',
      'git push origin +main',
      'rewrites history the remote already has'
    ],
    ['#10 git checkout --', 'git checkout -- app/src/lib/x.ts', null],
    ['#11 git restore', 'git restore app/src/lib/x.ts', null],
    ['#12 git stash drop', 'git stash drop', null],
    ['#13 rm -rf app', 'rm -rf app', null],
    // Regression guards for the four reviewer blockers and the sanitizer
    // gaps found with them. Each of these was probed as ALLOWED before.
    ['#13a rm -rf . (repo root)', 'rm -rf .', 'rm -r'],
    ['#13b rm -rf ./ (repo root)', 'rm -rf ./', 'rm -r'],
    ['#13c env wrapper', 'env git reset --hard', '--hard'],
    ['#13d quoted flag', 'git reset "--hard"', '--hard'],
    ['#13e command after a heredoc', 'cat <<EOF\nbody\nEOF\ngit reset --hard', '--hard'],
    [
      '#13f command on a later line',
      'npm test\ngit push --force',
      'rewrites history the remote already has'
    ],
    ['#13g wrapper + quoted flag', 'command git clean "-fd"', 'deletes untracked files'],
    [
      'TL5 git restore --staged --worktree',
      'git restore --staged --worktree app/src/lib/x.ts',
      null
    ],
    ['TL6 rm -r app (no -f)', 'rm -r app', 'rm -r']
  ];
  for (const [label, command, fragment] of cases) {
    const result = runHook('bash-guard.mjs', bashPayload(command));
    check(`${label}: exit 0`, result.status === 0);
    check(`${label}: denies`, isDeny(result), JSON.stringify(result.json));
    if (fragment)
      check(
        `${label}: reason mentions "${fragment}"`,
        denyReason(result).includes(fragment),
        denyReason(result)
      );
  }
}

// ---------- bash-guard.mjs: silent cases (#18-25) ----------

function testBashSilentCases() {
  const cases = [
    ['#18 echo quoting', 'echo "git reset --hard"'],
    // `-n` moved to 2j's deny (#112); this case keeps `-r` only so it still
    // proves the quoted-command shape stays silent under `grep -rn`'s parent
    // rule (2b's git-clean detection reading inside a reader's argument).
    ['#19 grep quoting', "grep -r 'git clean -fd' docs/"],
    ['#20 heredoc', "cat > x.md <<'EOF'\ngit reset --hard\nEOF"],
    ['#21 git clean -nd (dry-run)', 'git clean -nd'],
    ['#22 git push --dry-run', 'git push --dry-run'],
    // Pushing is the agent's to do now; #22b moved to the deny list -
    // every force form is denied.
    ['#22a git push', 'git push'],
    ['#22c git push --force --dry-run', 'git push --force --dry-run'],
    ['#23 git restore --staged', 'git restore --staged app/src/lib/x.ts'],
    ['#24 rm -rf dist', 'rm -rf dist'],
    ['#25 git add named file', 'git add app/src/lib/x.ts'],
    // The quote stripper now preserves a quoted span that is one inert word,
    // so a flag cannot hide in quotes. A span with a space or a shell
    // metacharacter in it still vanishes, and so cannot invent a segment.
    [
      '#25a message naming a blocked command',
      'git commit -m "docs: warn about git reset --hard"'
    ],
    ['#25b message with a semicolon', 'git commit -m "chore: a; then b"'],
    ['#25c rm -rf outside the repo', 'rm -rf /tmp/elsewhere'],
    ['#25d rm -rf node_modules', 'rm -rf node_modules'],
    ['TL6c rm -r dist', 'rm -r dist'],
    ['TL6e rm -r dist-test', 'rm -r dist-test'],
    ['TL6d rm -r i', 'rm -r i']
  ];
  for (const [label, command] of cases) {
    const result = runHook('bash-guard.mjs', bashPayload(command));
    check(`${label}: exit 0`, result.status === 0);
    check(`${label}: silent`, isSilent(result), result.stdout);
  }
}

// ---------- bash-guard.mjs: rule 2i, orphan task-directory citation (#102-#107, #172-#186) ----------

function testOrphanPlan() {
  const target = 'issues/orphan-demo/plan.md';
  const citingFile = path.join(scratchRoot, 'tools', 'cites-plan.js');

  {
    const result = runHook('bash-guard.mjs', bashPayload(`rm ${target}`));
    check(
      '#102 rm issues/orphan-demo/plan.md: denies',
      isDeny(result),
      JSON.stringify(result.json)
    );
    check(
      '#102 rm issues/orphan-demo/plan.md: reason names the citing file and the target',
      denyReason(result).includes('tools/cites-plan.js') && denyReason(result).includes(target),
      denyReason(result)
    );
  }
  {
    const result = runHook('bash-guard.mjs', bashPayload(`git rm ${target}`));
    check(
      '#103 git rm issues/orphan-demo/plan.md: denies',
      isDeny(result),
      JSON.stringify(result.json)
    );
  }
  {
    const original = fs.readFileSync(citingFile, 'utf8');
    fs.writeFileSync(citingFile, '// nothing to see here.\n');
    const result = runHook('bash-guard.mjs', bashPayload(`rm ${target}`));
    check('#104 no remaining citation: silent', isSilent(result), JSON.stringify(result.json));
    fs.writeFileSync(citingFile, original);
  }
  {
    const result = runHook('bash-guard.mjs', bashPayload('rm issues/orphan-demo/handoff.md'));
    check(
      '#105 rm handoff.md: silent - nothing cites this file',
      isSilent(result),
      result.stdout
    );
  }
  {
    const result = runHook('bash-guard.mjs', bashPayload('rm app/src/lib/x.ts'));
    check('#106 rm an unrelated file: silent', isSilent(result), result.stdout);
  }
  {
    const result = runHook('bash-guard.mjs', bashPayload(`echo rm ${target}`));
    check(
      '#107 echo rm issues/orphan-demo/plan.md: silent - READERS already covers it',
      isSilent(result),
      result.stdout
    );
  }

  // TL3a - a citation qualified as `git show <sha>:path` resolves through
  // history, not the working tree, so it does not keep the plan.md target
  // alive on its own.
  {
    const original = fs.readFileSync(citingFile, 'utf8');
    fs.writeFileSync(citingFile, `// See \`git show 1234567:${target}\` for the old text.\n`);
    const result = runHook('bash-guard.mjs', bashPayload(`rm ${target}`));
    check(
      'TL3a sha-qualified citation only: silent',
      isSilent(result),
      JSON.stringify(result.json)
    );
    fs.writeFileSync(citingFile, original);
  }

  // TL3b - a sha-qualified line and a plain live citation together: only the
  // live one counts, and it is the one named in the deny reason.
  {
    const original = fs.readFileSync(citingFile, 'utf8');
    fs.writeFileSync(
      citingFile,
      `// See \`git show 1234567:${target}\` for history.\n// Also cited directly: ${target}\n`
    );
    const result = runHook('bash-guard.mjs', bashPayload(`rm ${target}`));
    check('TL3b denies', isDeny(result), JSON.stringify(result.json));
    check(
      'TL3b names exactly the live citation, not the sha-qualified one',
      denyReason(result).includes('is still cited by 1 tracked line') &&
        denyReason(result).includes('tools/cites-plan.js:2') &&
        !denyReason(result).includes('tools/cites-plan.js:1'),
      denyReason(result)
    );
    fs.writeFileSync(citingFile, original);
  }

  // #172-#176 - rule 2i covers any file under issues/<id>/, or the
  // directory itself, not only a single still-cited plan.md.
  // tools/cites-plan.js still cites `issues/orphan-demo/plan.md`, and the
  // unslashed `issues/orphan-demo` is a substring of that citation, so a
  // directory-level target sees the same hit a plan.md-only target would.
  {
    const result = runHook('bash-guard.mjs', bashPayload('git rm -r issues/orphan-demo'));
    check(
      '#172 git rm -r issues/orphan-demo: denies',
      isDeny(result),
      JSON.stringify(result.json)
    );
    check(
      '#172 git rm -r issues/orphan-demo: names the citing file',
      denyReason(result).includes('tools/cites-plan.js'),
      denyReason(result)
    );
  }
  {
    const result = runHook('bash-guard.mjs', bashPayload('git rm -r issues/orphan-demo/'));
    check(
      '#173 git rm -r issues/orphan-demo/ (trailing slash): denies',
      isDeny(result),
      JSON.stringify(result.json)
    );
  }
  {
    const original = fs.readFileSync(citingFile, 'utf8');
    fs.writeFileSync(citingFile, `// See \`git show 1234567:${target}\` for the old text.\n`);
    const result = runHook('bash-guard.mjs', bashPayload('git rm -r issues/orphan-demo'));
    check(
      '#174 git rm -r issues/orphan-demo: silent once the citing file is sha-qualified',
      isSilent(result),
      JSON.stringify(result.json)
    );
    fs.writeFileSync(citingFile, original);
  }
  {
    const result = runHook('bash-guard.mjs', bashPayload('rm issues/orphan-demo/context.md'));
    check(
      '#175 rm issues/orphan-demo/context.md: silent - nothing cites it',
      isSilent(result),
      result.stdout
    );
  }
  {
    // A citation living only inside the very directory being retired is a
    // self-citation: it goes away in the same commit, so it must not block
    // the deletion. Blank out the one external citation first (as #104
    // does), so the only remaining citation of `issues/orphan-demo/` is the one
    // written inside `issues/orphan-demo/handoff.md` itself. Write, track and commit
    // both changes so `git grep` (tracked files only) can see them, then
    // restore both files and the commit.
    const citingOriginal = fs.readFileSync(citingFile, 'utf8');
    fs.writeFileSync(citingFile, '// nothing to see here.\n');
    const handoffPath = path.join(scratchRoot, 'issues', 'orphan-demo', 'handoff.md');
    const handoffOriginal = fs.readFileSync(handoffPath, 'utf8');
    fs.writeFileSync(
      handoffPath,
      `${handoffOriginal}\nSelf-citation: issues/orphan-demo/ retires with this file.\n`
    );
    gitSh(['add', 'tools/cites-plan.js', 'issues/orphan-demo/handoff.md']);
    gitCommit('test: temporary self-citation for #176');
    const result = runHook('bash-guard.mjs', bashPayload('git rm -r issues/orphan-demo'));
    check(
      '#176 git rm -r issues/orphan-demo: silent - the only citation is inside issues/orphan-demo/ itself',
      isSilent(result),
      JSON.stringify(result.json)
    );
    fs.writeFileSync(citingFile, citingOriginal);
    fs.writeFileSync(handoffPath, handoffOriginal);
    gitSh(['add', 'tools/cites-plan.js', 'issues/orphan-demo/handoff.md']);
    gitCommit('test: restore #176 fixture');
  }

  // #179-#182 - the directory needle is unslashed and identifier-boundary-
  // aware, and the self-citation exemption covers all of issues/, not just
  // the target's own task id.
  {
    // #179 - a bare-name citation, no trailing slash and no filename (the
    // dominant real shape: `(issues/<id>, <label>)`), is invisible to a
    // slashed needle `issues/orphan-demo/` and must deny.
    const original = fs.readFileSync(citingFile, 'utf8');
    fs.writeFileSync(citingFile, '// See (issues/orphan-demo, B1) for context.\n');
    const result = runHook('bash-guard.mjs', bashPayload('git rm -r issues/orphan-demo'));
    check(
      '#179 git rm -r issues/orphan-demo: denies a bare-name citation with no trailing slash',
      isDeny(result),
      JSON.stringify(result.json)
    );
    check(
      '#179: names the citing file',
      denyReason(result).includes('tools/cites-plan.js'),
      denyReason(result)
    );
    fs.writeFileSync(citingFile, original);
  }
  {
    // #180 - an unslashed needle must not match a sibling task id it is a
    // prefix of: issues/orphan-demo is not a citation of issues/orphan-demo-followup.
    const original = fs.readFileSync(citingFile, 'utf8');
    fs.writeFileSync(citingFile, '// See issues/orphan-demo-followup/plan.md section 4.\n');
    const result = runHook('bash-guard.mjs', bashPayload('git rm -r issues/orphan-demo'));
    check(
      '#180 git rm -r issues/orphan-demo: silent - issues/orphan-demo-followup is a different task',
      isSilent(result),
      JSON.stringify(result.json)
    );
    fs.writeFileSync(citingFile, original);
  }
  {
    // #181 - two occurrences on one line, the sha-qualified one first: a
    // first-occurrence-only scan would exempt the whole line.
    const original = fs.readFileSync(citingFile, 'utf8');
    fs.writeFileSync(
      citingFile,
      `// git show 1234567:${target} and also directly ${target}.\n`
    );
    const result = runHook('bash-guard.mjs', bashPayload(`rm ${target}`));
    check(
      '#181 rm issues/orphan-demo/plan.md: denies - a live second occurrence follows a sha-qualified first',
      isDeny(result),
      JSON.stringify(result.json)
    );
    fs.writeFileSync(citingFile, original);
  }
  {
    // #182 - self-citation is not scoped to the target's own directory: a
    // citation living only inside a *different* issues/<id>/
    // (not the one being retired) is still scratch citing scratch, and must
    // not block the deletion either. Blank the external citation, add a
    // sibling task directory with the only remaining citation, commit both,
    // then restore.
    const citingOriginal = fs.readFileSync(citingFile, 'utf8');
    fs.writeFileSync(citingFile, '// nothing to see here.\n');
    const otherPath = path.join(scratchRoot, 'issues', 'other-task', 'note.md');
    fs.mkdirSync(path.dirname(otherPath), { recursive: true });
    fs.writeFileSync(otherPath, 'Cites issues/orphan-demo from a different task directory.\n');
    gitSh(['add', 'tools/cites-plan.js', 'issues/other-task/note.md']);
    gitCommit('test: temporary cross-task citation for #182');
    const result = runHook('bash-guard.mjs', bashPayload('git rm -r issues/orphan-demo'));
    check(
      '#182 git rm -r issues/orphan-demo: silent - the only citation is inside a different issues/<id>/',
      isSilent(result),
      JSON.stringify(result.json)
    );
    fs.writeFileSync(citingFile, citingOriginal);
    gitSh(['rm', '-q', 'issues/other-task/note.md']);
    gitSh(['add', 'tools/cites-plan.js']);
    gitCommit('test: restore #182 fixture');
  }

  // #183-#184 - a bare `issues`/`issues/` target denies outright,
  // unconditionally: there is no legitimate single command that retires all
  // of issues/ at once, and the citation audit would still allow it the
  // moment every directory happened to be citation-free.
  {
    const result = runHook('bash-guard.mjs', bashPayload('git rm -r issues'));
    check('#183 git rm -r issues: denies', isDeny(result), JSON.stringify(result.json));
    check(
      '#183: reason names the bare-issues danger, not a citation count',
      denyReason(result).includes('every task directory'),
      denyReason(result)
    );
  }
  {
    const result = runHook('bash-guard.mjs', bashPayload('git rm -r issues/'));
    check(
      '#184 git rm -r issues/ (trailing slash): denies',
      isDeny(result),
      JSON.stringify(result.json)
    );
  }

  // #185-#186 - a GitHub issue link and a task-directory path are the same
  // characters, so a line whose only occurrence is part of a URL must not
  // deny; a bare occurrence alongside one must still deny (every occurrence
  // on the line is scanned, not only the first).
  {
    const original = fs.readFileSync(citingFile, 'utf8');
    fs.writeFileSync(
      citingFile,
      '// See https://github.com/artex-x/daggerheart-loot/issues/orphan-demo for background.\n'
    );
    const result = runHook('bash-guard.mjs', bashPayload('git rm -r issues/orphan-demo'));
    check(
      '#185 git rm -r issues/orphan-demo: silent - the only occurrence is part of a GitHub issue URL',
      isSilent(result),
      JSON.stringify(result.json)
    );
    fs.writeFileSync(citingFile, original);
  }
  {
    const original = fs.readFileSync(citingFile, 'utf8');
    fs.writeFileSync(
      citingFile,
      '// See https://github.com/artex-x/daggerheart-loot/issues/orphan-demo and issues/orphan-demo directly.\n'
    );
    const result = runHook('bash-guard.mjs', bashPayload('git rm -r issues/orphan-demo'));
    check(
      '#186 git rm -r issues/orphan-demo: denies - a bare occurrence follows the URL-qualified one',
      isDeny(result),
      JSON.stringify(result.json)
    );
    fs.writeFileSync(citingFile, original);
  }
}

// ---------- bash-guard.mjs: blanket staging (#14-15) ----------

function testBlanketStaging() {
  {
    const result = runHook('bash-guard.mjs', bashPayload('git add -A'));
    check('#14 git add -A: denies', isDeny(result));
    check(
      '#14 git add -A: reason',
      denyReason(result).includes('Stage the files this batch touched'),
      denyReason(result)
    );
  }
  {
    const result = runHook('bash-guard.mjs', bashPayload('git commit -a -m "x"'));
    check('#15 git commit -a: denies', isDeny(result));
  }
  // The idiomatic spellings are clusters, and an equality test against a
  // whole token missed every one of them.
  for (const [label, command] of [
    ['#15a git commit -am', 'git commit -am "x"'],
    ['#15b git commit -avm', 'git commit -avm "x"'],
    ['#15c git add -Av', 'git add -Av'],
    ['#15d git add --all', 'git add --all']
  ]) {
    const result = runHook('bash-guard.mjs', bashPayload(command));
    check(`${label}: denies`, isDeny(result), JSON.stringify(result.json));
  }
  // ...and the flag test must still not fire on unrelated short flags.
  for (const [label, command] of [
    ['#15e git commit -m only', 'git commit -m "chore: x"'],
    ['#15f git add -N', 'git add -N app/src/lib/x.ts']
  ]) {
    const result = runHook('bash-guard.mjs', bashPayload(command));
    check(
      `${label}: no blanket-stage deny`,
      !denyReason(result).includes('Stage the files this batch touched'),
      denyReason(result)
    );
  }
}

// ---------- bash-guard.mjs: commit attribution (#16) ----------

function testCommitAttribution() {
  const result = runHook(
    'bash-guard.mjs',
    bashPayload('git commit -m "fix: x" -m "Co-Authored-By: Claude <n@a.com>"')
  );
  check('#16 attribution: denies', isDeny(result));
  check(
    '#16 attribution: reason',
    denyReason(result).includes('AI attribution'),
    denyReason(result)
  );
}

// ---------- bash-guard.mjs: commit gate (#17, 26, 27, 28) ----------
// Implemented as testCommitGateAsync() below, since it needs to import
// tree-key.mjs directly to compute an independent key for #27.

async function importTreeKey() {
  const mod = await import(pathToFileUrlHref('tree-key.mjs'));
  return mod;
}

function pathToFileUrlHref(name) {
  return new URL(`./${name}?t=${Date.now()}`, import.meta.url).href;
}

// #188 - in a linked worktree `.git` is a file, so a key built from
// `<root>/.git/index` was null there and every commit gate failed open.
async function testWorktreeTreeKey() {
  const wtRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'loot-hooks-wt-'));
  const wtState = fs.mkdtempSync(path.join(os.tmpdir(), 'loot-hooks-wt-state-'));
  const saved = [process.env.LOOT_HOOK_ROOT, process.env.LOOT_HOOK_STATE_DIR];
  try {
    fs.rmSync(wtRoot, { recursive: true, force: true });
    gitSh(['worktree', 'add', '-q', '--detach', wtRoot]);
    check(
      '#188 setup: worktree .git is a file',
      fs.statSync(path.join(wtRoot, '.git')).isFile()
    );
    process.env.LOOT_HOOK_ROOT = wtRoot;
    process.env.LOOT_HOOK_STATE_DIR = wtState;
    const { treeKey } = await importTreeKey();
    const key = treeKey();
    check('#188 tree key: non-null in a linked worktree', typeof key === 'string', String(key));
  } finally {
    ['LOOT_HOOK_ROOT', 'LOOT_HOOK_STATE_DIR'].forEach((name, i) => {
      if (saved[i] === undefined) Reflect.deleteProperty(process.env, name);
      else process.env[name] = saved[i];
    });
    spawnSync('git', ['worktree', 'remove', '--force', wtRoot], {
      cwd: scratchRoot,
      encoding: 'utf8'
    });
    for (const dir of [wtRoot, wtState]) fs.rmSync(dir, { recursive: true, force: true });
    spawnSync('git', ['worktree', 'prune'], { cwd: scratchRoot, encoding: 'utf8' });
  }
}

// #314-#316 - indexRows() with its own copy path, as tools/check/run.mjs
// calls it: the stage runner must never race a hook over `.check-index`.
async function testIndexRows() {
  const copyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'loot-hooks-rows-'));
  const exclude = path.join(scratchRoot, '.git', 'info', 'exclude');
  const savedExclude = fs.existsSync(exclude) ? fs.readFileSync(exclude, 'utf8') : null;
  const saved = [process.env.LOOT_HOOK_ROOT, process.env.LOOT_HOOK_STATE_DIR];
  try {
    process.env.LOOT_HOOK_ROOT = scratchRoot;
    process.env.LOOT_HOOK_STATE_DIR = scratchState;
    fs.mkdirSync(path.dirname(exclude), { recursive: true });
    fs.writeFileSync(exclude, `${savedExclude || ''}\nrows-ignored.txt\n`);
    writeFile('rows-untracked.txt', 'untracked\n');
    writeFile('rows-ignored.txt', 'ignored\n');
    const checkIndex = path.join(scratchState, '.check-index');
    const before = fs.existsSync(checkIndex) ? fs.statSync(checkIndex).mtimeMs : null;
    const { indexRows } = await importTreeKey();
    const rows = indexRows(scratchRoot, path.join(copyDir, 'index'));
    const paths = (rows || []).map((line) => line.slice(line.indexOf('\t') + 1));
    check('#314 indexRows lists an untracked file', paths.includes('rows-untracked.txt'));
    check('#315 indexRows omits a gitignored file', !paths.includes('rows-ignored.txt'));
    const after = fs.existsSync(checkIndex) ? fs.statSync(checkIndex).mtimeMs : null;
    check(
      '#316 indexRows with its own copy path leaves .check-index untouched',
      before === after && fs.existsSync(path.join(copyDir, 'index')),
      `${before} -> ${after}`
    );
  } finally {
    ['LOOT_HOOK_ROOT', 'LOOT_HOOK_STATE_DIR'].forEach((name, i) => {
      if (saved[i] === undefined) Reflect.deleteProperty(process.env, name);
      else process.env[name] = saved[i];
    });
    for (const name of ['rows-untracked.txt', 'rows-ignored.txt']) {
      fs.rmSync(path.join(scratchRoot, name), { force: true });
    }
    if (savedExclude === null) fs.rmSync(exclude, { force: true });
    else fs.writeFileSync(exclude, savedExclude);
    fs.rmSync(copyDir, { recursive: true, force: true });
  }
}

// ---------- bash-guard.mjs: persistence-era families (#202-#240) ----------
//
// 2l gitleaks, 2m the check:db commit rule, 2n hosted Supabase writes, 2o
// the cloud push rule, and the PowerShell input path.

function psPayload(command, extra = {}) {
  return { ...bashPayload(command, extra), tool_name: 'PowerShell' };
}

function fakeGitleaks(name, body) {
  const file = path.join(scratchState, name);
  fs.writeFileSync(file, body);
  return JSON.stringify([process.execPath, file]);
}

async function testPersistenceGuards() {
  process.env.LOOT_HOOK_ROOT = scratchRoot;
  process.env.LOOT_HOOK_STATE_DIR = scratchState;
  const { treeKey, writeCache } = await importTreeKey();
  gitSh(['reset']);
  clearCache();
  clearDbCache();

  // ----- 2l gitleaks -----
  // Shaped like no real credential, so the live gitleaks rule never flags
  // this file; the fake scanner reports it as the finding's secret.
  const secret = 'selftest-placeholder-finding-value';
  const finding = JSON.stringify([
    { File: 'app/src/lib/x.ts', StartLine: 3, RuleID: 'generic-api-key', Secret: secret }
  ]);
  const leaky = fakeGitleaks(
    'gitleaks-leak.cjs',
    `process.stdout.write(${JSON.stringify(finding)}); process.exit(99);`
  );
  {
    const result = runHook('bash-guard.mjs', bashPayload('git commit -m "chore: x"'), {
      env: { LOOT_GITLEAKS_CMD: leaky }
    });
    check('#202 gitleaks finding: denies', isDeny(result), result.stdout);
    check(
      '#202 gitleaks finding: names file:line (rule)',
      denyReason(result).includes('app/src/lib/x.ts:3 (generic-api-key)'),
      denyReason(result)
    );
    check(
      '#202 gitleaks finding: never echoes the secret',
      !result.stdout.includes(secret),
      result.stdout
    );
  }
  {
    const result = runHook('bash-guard.mjs', bashPayload('git commit -m "chore: x"'));
    check('#203 gitleaks clean, nothing staged: silent', isSilent(result), result.stdout);
  }
  {
    const result = runHook('bash-guard.mjs', bashPayload('git commit -m "chore: x"'), {
      env: { LOOT_GITLEAKS_CMD: JSON.stringify(['loot-no-such-gitleaks-binary']) }
    });
    check('#204 gitleaks missing: not denied', !isDeny(result));
    check(
      '#204 gitleaks missing: says not scanned',
      systemMessage(result).includes('gitleaks is not on PATH'),
      systemMessage(result)
    );
  }
  {
    const slow = fakeGitleaks('gitleaks-slow.cjs', 'setTimeout(() => process.exit(0), 3000);');
    const result = runHook('bash-guard.mjs', bashPayload('git commit -m "chore: x"'), {
      env: { LOOT_GITLEAKS_CMD: slow, LOOT_GITLEAKS_TIMEOUT_MS: '300' }
    });
    check('#205 gitleaks timeout: not denied', !isDeny(result));
    check(
      '#205 gitleaks timeout: says not scanned',
      systemMessage(result).includes('no answer in 300 ms'),
      systemMessage(result)
    );
  }
  {
    const marker = path.join(scratchState, 'gitleaks-ran');
    const marking = fakeGitleaks(
      'gitleaks-mark.cjs',
      `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'x');`
    );
    fs.rmSync(marker, { force: true });
    runHook('bash-guard.mjs', bashPayload('git commit --dry-run -m "chore: x"'), {
      env: { LOOT_GITLEAKS_CMD: marking }
    });
    check('#206 a --dry-run commit never runs gitleaks', !fs.existsSync(marker));
    runHook('bash-guard.mjs', bashPayload('git status'), {
      env: { LOOT_GITLEAKS_CMD: marking }
    });
    check('#207 a non-commit command never runs gitleaks', !fs.existsSync(marker));
    runHook('bash-guard.mjs', bashPayload('git commit -m "chore: x"'), {
      env: { LOOT_GITLEAKS_CMD: marking }
    });
    check('#207a a commit runs gitleaks', fs.existsSync(marker));
    fs.rmSync(marker, { force: true });
  }

  {
    // #232-#235 - `-a` and a pathspec commit unstaged changes too, so the
    // rule scans twice: the index, then the unstaged diff (no `--staged`).
    const log = path.join(scratchState, 'gitleaks-argv');
    const logging = fakeGitleaks(
      'gitleaks-log.cjs',
      `require('node:fs').appendFileSync(${JSON.stringify(log)}, JSON.stringify(process.argv.slice(2)) + '\\n');`
    );
    const scans = (command) => {
      fs.rmSync(log, { force: true });
      runHook('bash-guard.mjs', bashPayload(command), { env: { LOOT_GITLEAKS_CMD: logging } });
      if (!fs.existsSync(log)) return [];
      return fs
        .readFileSync(log, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((line) => JSON.parse(line));
    };
    const staged = (argv) => argv.includes('--staged');
    // The dirty tree is parked, so rule 2c (blanket staging) lets `-a` reach
    // this rule.
    gitSh(['stash', 'push', '-q', '-u']);
    try {
      {
        const runs = scans('git commit -am "chore: x"');
        check(
          '#232 commit -am: two scans, the second without --staged',
          runs.length === 2 && staged(runs[0]) && !staged(runs[1]),
          JSON.stringify(runs)
        );
      }
      {
        const runs = scans('git commit -m "chore: x" app/src/lib/x.ts');
        check(
          '#233 pathspec commit: two scans, the second without --staged',
          runs.length === 2 && staged(runs[0]) && !staged(runs[1]),
          JSON.stringify(runs)
        );
      }
      for (const command of [
        'git commit -m "chore: x" --pathspec-from-file=paths.txt',
        'git commit -m "chore: x" --pathspec-from-file paths.txt'
      ]) {
        const runs = scans(command);
        check(
          `#233a ${command}: two scans, the second without --staged`,
          runs.length === 2 && staged(runs[0]) && !staged(runs[1]),
          JSON.stringify(runs)
        );
      }
      {
        const runs = scans('git commit -m "chore: x"');
        check(
          '#234 plain commit: one scan, with --staged',
          runs.length === 1 && staged(runs[0]),
          JSON.stringify(runs)
        );
      }
      fs.rmSync(log, { force: true });
      const unstagedLeak = fakeGitleaks(
        'gitleaks-unstaged-leak.cjs',
        `if (!process.argv.includes('--staged')) { process.stdout.write(${JSON.stringify(finding)}); process.exit(99); }`
      );
      const env = { env: { LOOT_GITLEAKS_CMD: unstagedLeak } };
      {
        const result = runHook('bash-guard.mjs', bashPayload('git commit -m "chore: x"'), env);
        check('#235 unstaged finding, plain commit: silent', isSilent(result), result.stdout);
      }
      for (const command of [
        'git commit -am "chore: x"',
        'git commit -m "chore: x" app/src/lib/x.ts'
      ]) {
        const result = runHook('bash-guard.mjs', bashPayload(command), env);
        check(`#235 unstaged finding: denies ${command}`, isDeny(result), result.stdout);
        check(
          `#235 unstaged finding: names file:line (rule) for ${command}`,
          denyReason(result).includes('app/src/lib/x.ts:3 (generic-api-key)'),
          denyReason(result)
        );
      }
    } finally {
      gitSh(['stash', 'pop', '-q']);
    }
  }

  // ----- 2m the check:db commit rule -----
  writeFile('supabase/config.toml', 'project_id = "scratch"\n');
  gitSh(['add', 'supabase/config.toml']);
  {
    const result = runHook('bash-guard.mjs', bashPayload('git commit -m "chore: db"'));
    check('#208 staged supabase/ without check:db: denies', isDeny(result), result.stdout);
    check(
      '#208 deny names check:db, PowerShell and the timeout',
      ['npm run check:db', 'PowerShell', '600000'].every((s) => denyReason(result).includes(s)),
      denyReason(result)
    );
  }
  {
    const key = treeKey();
    writeCache(key);
    const result = runHook('bash-guard.mjs', bashPayload('git commit -m "chore: db"'));
    check('#209 check cache alone does not satisfy the db rule', isDeny(result), result.stdout);
    check(
      '#209 the deny is the check:db one',
      denyReason(result).includes('npm run check:db') &&
        !denyReason(result).includes('`npm run check` has not passed'),
      denyReason(result)
    );
    writeCache(key, '.check-db-cache.json', 'npm run check:db');
    const armed = runHook('bash-guard.mjs', bashPayload('git commit -m "chore: db"'));
    check('#210 matching check and check:db caches: silent', isSilent(armed), armed.stdout);
  }
  {
    const result = runHook(
      'bash-guard.mjs',
      bashPayload('SKIP_CHECK_GATE=1 git commit -m "chore: db"')
    );
    check('#211 bypass with both caches valid: silent', isSilent(result), result.stdout);
    clearDbCache();
    const bypass = runHook(
      'bash-guard.mjs',
      bashPayload('SKIP_CHECK_GATE=1 git commit -m "chore: db"')
    );
    check('#212 bypass: not denied', !isDeny(bypass));
    check(
      '#212 bypass: names check:db',
      systemMessage(bypass).includes('bypassed') &&
        systemMessage(bypass).includes('npm run check:db'),
      systemMessage(bypass)
    );
  }
  gitSh(['reset']);
  fs.rmSync(path.join(scratchRoot, 'supabase'), { recursive: true, force: true });
  gitSh(['add', 'app/src/lib/x.ts']);
  {
    writeCache(treeKey());
    clearDbCache();
    const result = runHook('bash-guard.mjs', bashPayload('git commit -m "chore: x"'));
    check('#213 a staged app/ file needs no check:db', isSilent(result), result.stdout);
  }
  gitSh(['reset']);
  clearCache();

  {
    // #236-#237 - a pathspec commit takes the named paths' unstaged changes,
    // so the gate counts them; an unstaged path outside the pathspec is not.
    writeFile('supabase/migrations/x.sql', 'select 1;\n');
    gitSh(['add', 'supabase/migrations/x.sql']);
    gitCommit('chore: a migration');
    const appFile = path.join(scratchRoot, 'app', 'src', 'lib', 'x.ts');
    const appText = fs.readFileSync(appFile, 'utf8');
    try {
      appendFile('supabase/migrations/x.sql', 'select 2;\n');
      writeCache(treeKey());
      clearDbCache();
      const result = runHook(
        'bash-guard.mjs',
        bashPayload('git commit -m x supabase/migrations/x.sql')
      );
      check(
        '#236 pathspec commit of an unstaged migration: denies',
        isDeny(result),
        result.stdout
      );
      check(
        '#236 the deny is the check:db one',
        denyReason(result).includes('npm run check:db'),
        denyReason(result)
      );
      appendFile('app/src/lib/x.ts', '// changed\n');
      writeCache(treeKey());
      const other = runHook('bash-guard.mjs', bashPayload('git commit -m x app/src/lib/x.ts'));
      check(
        '#237 pathspec outside the unstaged migration: silent',
        isSilent(other),
        other.stdout
      );
    } finally {
      fs.writeFileSync(appFile, appText);
      gitSh(['reset', '-q', '--soft', 'HEAD~1']);
      gitSh(['reset', '-q', 'HEAD', '--', 'supabase']);
      fs.rmSync(path.join(scratchRoot, 'supabase'), { recursive: true, force: true });
      clearCache();
    }
  }

  // ----- 2n the Supabase CLI allowlist -----
  const hostedDeny = [
    'npx supabase db push',
    'npx supabase@2.117.0 db push --linked',
    'npx supabase db reset',
    'npx supabase db reset --linked',
    'npx supabase db reset --local --db-url postgres://x',
    'npx supabase migration repair --status applied 20261001120000',
    'npx supabase migration down',
    'npx supabase --workdir . db push',
    'npm run db:push -- --project prod',
    'rtk npm run db:push',
    'node ./node_modules/supabase/dist/supabase.js db push',
    'node_modules/.bin/supabase db push',
    './node_modules/.bin/supabase.cmd db push',
    'supabase.exe db push',
    'npx.cmd supabase db push',
    'npx supabase migration up --linked',
    'npx supabase migration up --db-url postgres://x',
    'npx -p supabase supabase db push',
    'npx --package supabase supabase db push',
    'npx --package=supabase supabase db push',
    'npm exec supabase -- config push',
    'npm exec -- supabase config push',
    'npm x supabase -- db push',
    'npx supabase db push --dry-run=false',
    'npx supabase db push --local=false',
    'npx supabase db reset --local=false',
    'npx supabase migration down --local=false',
    'npx supabase db push --local --linked',
    'rtk npx supabase db push',
    'rtk proxy npx supabase db push'
  ];
  for (const command of hostedDeny) {
    const result = runHook('bash-guard.mjs', bashPayload(command));
    check(`#214 hosted write denied: ${command}`, isDeny(result), result.stdout);
    check(
      `#214 hosted write reason: ${command}`,
      denyReason(result).includes('test project only'),
      denyReason(result)
    );
  }
  const hostedSilent = [
    'npx supabase db reset --local',
    'npx supabase db push --dry-run',
    'npx supabase db push --local',
    'npx supabase status',
    'npx supabase migration down --local',
    'npx supabase config diff --project-ref rdjxcjkhsklhprmzxajq',
    'npm run config:diff -- --project prod',
    'echo npx supabase db push',
    'node node_modules/supabase/dist/supabase.js config diff --project-ref rdjxcjkhsklhprmzxajq',
    'node node_modules/supabase/dist/supabase.js db reset --local',
    'node_modules/.bin/supabase start -x gotrue',
    'npx.cmd supabase status',
    'npm exec supabase -- migration list --local',
    'npx supabase migration up',
    'npx supabase migration up --local',
    'npx supabase db push --dry-run=true',
    'node tools/supabase/config.mjs diff --project test',
    'npx supabase-other db push'
  ];
  for (const command of hostedSilent) {
    const result = runHook('bash-guard.mjs', bashPayload(command, { session_id: 's-hosted' }));
    check(`#215 local or read-only allowed: ${command}`, isSilent(result), result.stdout);
  }
  // The test project is the agent's (owner decision 2026-09-25): these named
  // the test ref and were denied before it.
  const testProject = [
    'supabase db push --project-ref rdjxcjkhsklhprmzxajq',
    'npx supabase db reset --local --project-ref rdjxcjkhsklhprmzxajq',
    'npx --yes supabase config push --project-ref rdjxcjkhsklhprmzxajq',
    'npm run config:push -- --project test',
    'node node_modules/supabase/dist/supabase.js config push --project-ref rdjxcjkhsklhprmzxajq',
    'npm.cmd run config:push -- --project test',
    'npx supabase migration up --project-ref rdjxcjkhsklhprmzxajq',
    'npx supabase --project-ref rdjxcjkhsklhprmzxajq config push'
  ];
  for (const command of testProject) {
    const result = runHook(
      'bash-guard.mjs',
      bashPayload(command, { session_id: 's-test-ref' })
    );
    check(`#238 the test project is the agent's: ${command}`, isSilent(result), result.stdout);
  }
  const allowlistDeny = [
    'npx supabase functions deploy x',
    'npx supabase secrets set A=b',
    'npx supabase link --project-ref rdjxcjkhsklhprmzxajq',
    'npx supabase login',
    'npx supabase db dump --db-url postgres://x',
    'npx supabase db dump',
    'npx supabase migration list',
    'npx supabase migration list --linked',
    'npx supabase storage ls ss:///',
    'npx supabase frobnicate',
    'npx supabase projects list',
    'npx supabase db push --project-ref zzmrftmzefcqehhyztjq',
    'npx supabase db push --db-url "$SUPABASE_DB_URL"',
    'npx supabase db push --db-url postgresql://postgres.zzmrftmzefcqehhyztjq:x@aws-0-eu-west-1.pooler.supabase.com:5432/postgres',
    'npm run db:push -- --project prod --yes',
    'npm run db:push',
    // `--version <ts>` on `db reset` is the reset's target migration, not
    // the CLI's version.
    'npx supabase db reset --project-ref zzmrftmzefcqehhyztjq --version 20260925120000',
    'npx supabase db reset --linked --version 20260925120000',
    'npx supabase db reset --db-url postgres://x -v',
    // The test ref in the query string is not the target.
    'npx supabase db push --db-url postgresql://postgres.rdjxcjkhsklhprmzxajq:x@aws-0-eu-west-1.pooler.supabase.com:5432/postgres?user=postgres.zzmrftmzefcqehhyztjq',
    'npx supabase db push --db-url postgresql://postgres:x@db.zzmrftmzefcqehhyztjq.supabase.co:5432/postgres?application_name=postgres.rdjxcjkhsklhprmzxajq',
    'npx supabase db push --db-url postgresql://postgres:x@db.rdjxcjkhsklhprmzxajq.supabase.co.example.com:5432/postgres'
  ];
  for (const command of allowlistDeny) {
    const result = runHook('bash-guard.mjs', bashPayload(command));
    check(`#239 not on the allowlist: ${command}`, isDeny(result), result.stdout);
    check(
      `#239 reason: ${command}`,
      denyReason(result).includes('test project only'),
      denyReason(result)
    );
  }
  const allowlistSilent = [
    'npx supabase db push --help',
    'npx supabase db reset --linked -h',
    'npx supabase --help',
    'npx supabase -v',
    'npx supabase --version',
    'npx supabase db push --db-url postgresql://postgres:x@db.rdjxcjkhsklhprmzxajq.supabase.co:5432/postgres',
    'npx supabase db dump --local -f x.sql',
    'npx supabase db dump --dry-run --db-url postgres://x',
    'npx supabase migration list --local',
    'npx supabase gen types --local',
    'npx supabase db diff --local',
    'npx supabase migration new x',
    'npx supabase functions serve',
    'npx supabase db start',
    'npx supabase completion bash',
    'npx supabase',
    'npm run db:push -- --project test --yes',
    'npx supabase db push --project-ref rdjxcjkhsklhprmzxajq --yes',
    'npx supabase db reset --project-ref rdjxcjkhsklhprmzxajq',
    'npx supabase db dump --project-ref rdjxcjkhsklhprmzxajq -f x.sql',
    'npx supabase db push --db-url postgresql://postgres.rdjxcjkhsklhprmzxajq:x@aws-0-eu-west-1.pooler.supabase.com:5432/postgres',
    'npx supabase migration repair --project-ref rdjxcjkhsklhprmzxajq --status applied 20260925120000'
  ];
  for (const command of allowlistSilent) {
    const result = runHook('bash-guard.mjs', bashPayload(command, { session_id: 's-allow' }));
    check(`#240 on the allowlist: ${command}`, isSilent(result), result.stdout);
  }
  // #241-#242 - npm's `run` aliases and flags on either side of the verb, and
  // the package runners besides npx and npm exec.
  const runnerDeny = [
    'npm run-script db:push -- --project prod',
    'npm --silent run db:push -- --project prod',
    'npm --loglevel=silent run config:push -- --project prod',
    'npm --loglevel silent run db:push -- --project prod',
    'npm rum db:push',
    'npm run --silent config:push -- --project prod',
    'npm --registry x run db:push -- --project prod',
    'rtk npm run-script db:push',
    'bunx supabase db push --linked',
    'pnpx supabase db push',
    'pnpm exec supabase db reset --linked',
    'yarn dlx supabase link',
    'yarn exec supabase db push',
    'bun x supabase db push --linked',
    'pnpm dlx --package supabase supabase db push'
  ];
  for (const command of runnerDeny) {
    const result = runHook('bash-guard.mjs', bashPayload(command));
    check(`#241 runner or npm alias denied: ${command}`, isDeny(result), result.stdout);
    check(
      `#241 reason: ${command}`,
      denyReason(result).includes('test project only'),
      denyReason(result)
    );
  }
  const runnerSilent = [
    'npm -s run db:push -- --project test',
    'npm run-script db:push -- --project test',
    'npm --silent urn config:push -- --project test',
    'bunx supabase status',
    'pnpm dlx supabase@2 db reset --local',
    'bun x supabase migration list --local',
    'yarn exec supabase migration new lists',
    'pnpm install',
    'yarn dlx other-tool db push',
    'npm run config:diff -- --project prod'
  ];
  for (const command of runnerSilent) {
    const result = runHook('bash-guard.mjs', bashPayload(command, { session_id: 's-runner' }));
    check(`#242 runner or npm alias allowed: ${command}`, isSilent(result), result.stdout);
  }
  {
    // An npm flag is outside rule 2r's one plain shape; rule 2n still reads
    // the script past the value flag, so the prod form keeps its 2n deny.
    const flag = (command) =>
      runHook('bash-guard.mjs', bashPayload(command, { session_id: 's-runner' }));
    const test = flag('npm --registry x run db:push -- --project test');
    check(
      '#242 an npm flag is outside the plain shape: npm --registry x run db:push -- --project test',
      !denyReason(test).includes('test project only') &&
        denyReason(test).includes('cannot tell which checkout'),
      denyReason(test)
    );
    const prod = flag('npm --registry x run db:push -- --project prod');
    check(
      '#242 rule 2n reads the script past an npm value flag: npm --registry x run db:push -- --project prod',
      isDeny(prod) && denyReason(prod).includes('test project only'),
      denyReason(prod)
    );
  }
  // #248-#249 - `limits:set` writes a hosted project's rows: the test
  // project only, as db:push.
  for (const command of [
    'npm run limits:set -- --project prod --user x --key lists_per_owner --value 200',
    'npm run limits:set -- --user x --key lists_per_owner --default'
  ]) {
    const result = runHook('bash-guard.mjs', bashPayload(command));
    check(
      `#248 limits:set off the test project denied: ${command}`,
      isDeny(result),
      result.stdout
    );
  }
  {
    const command =
      'npm run limits:set -- --project test --user x --key lists_per_owner --value 200';
    const result = runHook('bash-guard.mjs', bashPayload(command, { session_id: 's-limits' }));
    check(`#249 limits:set on the test project allowed`, isSilent(result), result.stdout);
  }

  // ----- 2q the owner's backup key file -----
  for (const [command, payload] of [
    ['cat .env.restore.local', bashPayload],
    ['cat "./.env.restore.local"', bashPayload],
    ['Get-Content E:\\x\\.env.restore.local', psPayload],
    ['node --env-file=.env.restore.local x.mjs', bashPayload],
    ['type .env.restore.local', bashPayload],
    ['sort < .env.restore.local', bashPayload]
  ]) {
    const result = runHook('bash-guard.mjs', payload(command));
    check(`#264 key file denied: ${command}`, isDeny(result), result.stdout);
    check(
      `#264 key file reason: ${command}`,
      denyReason(result).includes('backup key'),
      denyReason(result)
    );
  }
  for (const command of [
    'npm run restore:drill',
    'git commit -m "docs: name .env.restore.local"',
    'rtk grep BACKUP_AGE_IDENTITY docs',
    'cat .env.restore.local.example'
  ]) {
    const result = runHook('bash-guard.mjs', bashPayload(command, { session_id: 's-key' }));
    check(
      `#265 key file not named: ${command}`,
      !denyReason(result).includes('backup key'),
      denyReason(result)
    );
  }
  for (const payload of [bashPayload, psPayload]) {
    const result = runHook(
      'bash-guard.mjs',
      payload('npm run restore:drill', { session_id: 's-key-drill' })
    );
    check(`#265 the drill runs silently (${payload.name})`, isSilent(result), result.stdout);
  }

  // ----- 2n the owner-only production restore -----
  for (const [command, payload] of [
    ['npm run restore:prod -- --backup 2026-09-27', bashPayload],
    ['npm run restore:prod -- --project test', bashPayload],
    ['npm run-script restore:prod', bashPayload],
    ['npm --silent run restore:prod', bashPayload],
    ['rtk npm run restore:prod', bashPayload],
    ['npm run "restore:prod"', bashPayload],
    ['pnpm restore:prod', bashPayload],
    ['pnpm run restore:prod', bashPayload],
    ['yarn restore:prod', bashPayload],
    ['yarn run restore:prod', bashPayload],
    ['bun run restore:prod', bashPayload],
    ['node tools/supabase/restore-prod.mjs --backup 2026-09-27', bashPayload],
    ['node --env-file=x tools/supabase/restore-prod.mjs', bashPayload],
    ['rtk proxy node tools/supabase/restore-prod.mjs', bashPayload],
    ['npx node tools/supabase/restore-prod.mjs', bashPayload],
    ['node E:/dev/daggerheart-loot/tools/supabase/restore-prod.mjs', bashPayload],
    ['npm.cmd run restore:prod', psPayload],
    ['node .\\tools\\supabase\\restore-prod.mjs', psPayload]
  ]) {
    const result = runHook('bash-guard.mjs', payload(command));
    check(`#266 owner restore denied: ${command}`, isDeny(result), result.stdout);
    check(
      `#266 owner restore reason: ${command}`,
      denyReason(result).includes('Only the owner runs it'),
      denyReason(result)
    );
  }
  for (const command of [
    'npm run restore:drill',
    'npm run restore:drill -- --backup 2026-09-27',
    'npm run restore:drill -- --safety 20260927T101500Z',
    'git add tools/supabase/restore-prod.mjs',
    'git diff -- tools/supabase/restore-prod.mjs',
    'git commit -m "docs: describe restore:prod"',
    'node --test tests/db/restore-prod.test.mjs',
    'rtk grep restore:prod docs',
    'git grep restore:prod',
    'git log -S restore:prod'
  ]) {
    const result = runHook('bash-guard.mjs', bashPayload(command, { session_id: 's-owner' }));
    check(
      `#267 owner restore not matched: ${command}`,
      !denyReason(result).includes('Only the owner runs it'),
      denyReason(result)
    );
  }

  // ----- 2o the cloud push rule -----
  const original = gitSh(['rev-parse', '--abbrev-ref', 'HEAD']).trim();
  const cloud = { env: { CLAUDE_CODE_REMOTE: 'true' } };
  try {
    gitSh(['checkout', '-q', '-B', 'task-x']);
    const cloudDeny = [
      'git push origin main',
      'git push origin HEAD:main',
      'git push origin HEAD:refs/heads/main',
      'git push --all',
      'git push origin --tags',
      'git push origin --delete task-x',
      'git push origin other-branch'
    ];
    for (const command of cloudDeny) {
      const result = runHook('bash-guard.mjs', bashPayload(command), cloud);
      check(`#216 cloud push denied: ${command}`, isDeny(result), result.stdout);
      check(
        `#216 cloud push reason: ${command}`,
        denyReason(result).includes('never `main`'),
        denyReason(result)
      );
    }
    for (const command of [
      'git push -u origin task-x',
      'git push origin HEAD',
      'git push',
      'git push -u origin task-x 2>&1 | tail -3',
      'git push origin task-x > push.log'
    ]) {
      const result = runHook('bash-guard.mjs', bashPayload(command), cloud);
      check(`#217 cloud push of the current branch allowed: ${command}`, isSilent(result));
    }
    {
      const result = runHook('bash-guard.mjs', bashPayload('git push origin HEAD'));
      check('#218 outside a cloud session the rule is off', isSilent(result), result.stdout);
    }
    gitSh(['checkout', '-q', '-B', 'main']);
    {
      const result = runHook('bash-guard.mjs', bashPayload('git push'), cloud);
      check('#219 cloud push from main: denied', isDeny(result), result.stdout);
    }
  } finally {
    gitSh(['checkout', '-q', original]);
    for (const branch of ['task-x', 'main']) {
      if (branch !== original)
        spawnSync('git', ['branch', '-q', '-D', branch], { cwd: scratchRoot });
    }
  }

  // ----- PowerShell input -----
  {
    const result = runHook('bash-guard.mjs', psPayload('git reset --hard'));
    check('#220 PowerShell git reset --hard: denies', isDeny(result), result.stdout);
  }
  {
    gitSh(['add', 'app/src/lib/x.ts']);
    clearCache();
    const result = runHook('bash-guard.mjs', psPayload('git commit -m "chore: x"'));
    check('#221 PowerShell commit with a stale cache: denies', isDeny(result), result.stdout);
    gitSh(['reset']);
  }
  {
    const result = runHook('bash-guard.mjs', psPayload('rm -r C:\\Temp\\x'));
    check(
      '#222 PowerShell rm of a Windows path outside: silent',
      isSilent(result),
      result.stdout
    );
  }
  {
    const result = runHook(
      'bash-guard.mjs',
      psPayload('Remove-Item -Recurse -Force .\\app', { session_id: 's-ps' })
    );
    check('#223 PowerShell Remove-Item is not judged', isSilent(result), result.stdout);
  }
  {
    const result = runHook('bash-guard.mjs', psPayload('npx supabase db reset --linked'));
    check('#224 PowerShell hosted write: denies', isDeny(result), result.stdout);
  }
  {
    const result = runHook('bash-guard.mjs', psPayload('git reset `\n  --hard'));
    check('#225 PowerShell backtick continuation: still denies', isDeny(result), result.stdout);
  }
  for (const command of [
    'node node_modules\\supabase\\dist\\supabase.js config push',
    '.\\node_modules\\.bin\\supabase.cmd db push',
    'npx.cmd supabase migration up --linked'
  ]) {
    const result = runHook('bash-guard.mjs', psPayload(command));
    check(
      `#227 PowerShell hosted write through the CLI entry: ${command}`,
      isDeny(result),
      result.stdout
    );
  }
  {
    const result = runHook(
      'bash-guard.mjs',
      psPayload('node node_modules\\supabase\\dist\\supabase.js config diff --project-ref x', {
        session_id: 's-ps-diff'
      })
    );
    check('#228 PowerShell read-only config diff: silent', isSilent(result), result.stdout);
  }
  {
    const bash = runHook('bash-guard.mjs', bashPayload('git.exe reset --hard'));
    check('#229 git.exe reset --hard: denies (Bash)', isDeny(bash), bash.stdout);
    const ps = runHook('bash-guard.mjs', psPayload('git.exe reset --hard'));
    check('#229 git.exe reset --hard: denies (PowerShell)', isDeny(ps), ps.stdout);
  }

  // ----- the check:db long-check reminder -----
  {
    const result = runHook(
      'bash-guard.mjs',
      psPayload('npm run check:db', { session_id: 's-longcheck-db' })
    );
    check(
      '#226 check:db reminder names PowerShell',
      systemMessage(result).includes('PowerShell'),
      systemMessage(result)
    );
    check(
      '#226 check:db reminder is not the check one',
      !systemMessage(result).includes('396-544 s'),
      systemMessage(result)
    );
    check(
      '#226 check:db reminder names BUSY and the credit',
      systemMessage(result).includes('check:db: BUSY') &&
        systemMessage(result).includes('by its own exit'),
      systemMessage(result)
    );
  }
  clearCache();
  clearDbCache();
}

// ---------- bash-guard.mjs: long-check reminder (#29-30) ----------

function testLongCheck() {
  const session = 's-longcheck';
  {
    const result = runHook(
      'bash-guard.mjs',
      bashPayload('npm run check', { session_id: session })
    );
    check(
      '#29 long-check: first fire',
      systemMessage(result).includes('stay in this turn'),
      systemMessage(result)
    );
    check('#29 long-check: message includes 600000', systemMessage(result).includes('600000'));
    check(
      '#29 long-check: message includes the canonical invocation',
      systemMessage(result).includes('rtk npm run check'),
      systemMessage(result)
    );
  }
  {
    const result = runHook(
      'bash-guard.mjs',
      bashPayload('npm run check', { session_id: session })
    );
    check('#30 long-check: once per session', isSilent(result), result.stdout);
  }
  // #31 - a run-all shard is not exempt: it packs a whole `browser` matrix
  // row (440-840s measured), not a small slice like golden/sweep's own
  // --shard/width arguments, so it must still get the reminder.
  {
    const result = runHook(
      'bash-guard.mjs',
      bashPayload('node tests/run-all.js --shard=1/4', { session_id: 's-longcheck-shard' })
    );
    check(
      '#31 long-check: run-all --shard is not exempt',
      systemMessage(result).includes('stay in this turn'),
      systemMessage(result)
    );
    check(
      '#31 long-check: run-all names the 440-840s row cost',
      systemMessage(result).includes('440-840s'),
      systemMessage(result)
    );
  }
  // #31b - a bare states.js call runs every case serially (about 30 min).
  {
    const result = runHook(
      'bash-guard.mjs',
      bashPayload('node tests/app/states.js', { session_id: 's-longcheck-states' })
    );
    check(
      '#31b long-check: bare states.js gets the reminder with its cost',
      systemMessage(result).includes('about 30 min serial'),
      systemMessage(result)
    );
  }
  // #31c - a sharded states.js call is the one-row form and gets no reminder.
  {
    const result = runHook(
      'bash-guard.mjs',
      bashPayload('node tests/app/states.js --shard=2/4', {
        session_id: 's-longcheck-states-shard'
      })
    );
    check('#31c long-check: states.js --shard is silent', isSilent(result), result.stdout);
  }
}

// ---------- bash-guard.mjs: rule 2g, backgrounded check (#64-#75) ----------

function testBackgroundCheck() {
  const session = 's-bgcheck';
  const cases = [
    ['#64 background check: plain', 'npm run check'],
    ['#65 background check: recorded shape, piped', 'npm run check 2>&1 | tail -20'],
    [
      '#66 background check: recorded shape, cd-prefixed and file-redirected',
      'cd E:/dev/daggerheart-loot && npm run check > "C:/Users/x/scratchpad/check3.log" 2>&1'
    ],
    [
      '#67 background check: recorded shape, chained',
      'npm run check 2>&1 | grep -E "Test Files|Tests |FAIL" ; echo CHECK_EXIT=$?\nnpm run check:built 2>&1 | tail -15'
    ],
    // RTK rewrites a bare `npm run check` into `rtk npm run check` before
    // this hook sees it, so the same backgrounding deny has to fire on the
    // rewritten shape too, plain and wrapped in `nohup`.
    ['#140 background check: rtk-prefixed', 'rtk npm run check'],
    ['#141 background check: nohup rtk-prefixed', 'nohup rtk npm run check']
  ];
  for (const [label, command] of cases) {
    const result = runHook(
      'bash-guard.mjs',
      bashPayload(command, { run_in_background: true, session_id: session })
    );
    check(`${label}: exit 0`, result.status === 0);
    check(`${label}: denies`, isDeny(result), JSON.stringify(result.json));
    check(
      `${label}: reason includes the canonical invocation`,
      denyReason(result).includes('rtk npm run check'),
      denyReason(result)
    );
    check(`${label}: reason includes 600000`, denyReason(result).includes('600000'));
  }

  // #68 - the bypass belongs to the gate, not this rule.
  for (const command of [
    'npm run -s check',
    'SKIP_CHECK_GATE=1 npm run check',
    'nohup npm run check'
  ]) {
    const result = runHook(
      'bash-guard.mjs',
      bashPayload(command, { run_in_background: true, session_id: session })
    );
    check(`#68 background check: -s/env/nohup "${command}": denies`, isDeny(result));
  }

  // #69 - foreground is not denied by this rule (it may still speak).
  {
    const result = runHook(
      'bash-guard.mjs',
      bashPayload('npm run check', { run_in_background: false, session_id: 's-bgcheck-fg' })
    );
    check(
      '#69 background check: foreground is not denied',
      !isDeny(result),
      JSON.stringify(result.json)
    );
  }

  // #70 - a hand-built payload with no run_in_background key at all.
  {
    const payload = bashPayload('npm run check', { session_id: 's-bgcheck-absent' });
    delete payload.tool_input.run_in_background;
    const result = runHook('bash-guard.mjs', payload);
    check(
      '#70 background check: absent field is inert',
      !isDeny(result),
      JSON.stringify(result.json)
    );
  }

  // #71 - a non-boolean flag must not be read as true.
  {
    const payload = bashPayload('npm run check', { session_id: 's-bgcheck-nonbool' });
    payload.tool_input.run_in_background = 'true';
    const result = runHook('bash-guard.mjs', payload);
    check(
      '#71 background check: non-boolean flag is inert',
      !isDeny(result),
      JSON.stringify(result.json)
    );
  }

  // #72 - other families are not this rule's business.
  for (const command of [
    'npm run check:built',
    'npm run check:fast',
    'node tests/run-all.js app/states',
    'node tests/run-all.js contracts',
    'npx vitest run --coverage'
  ]) {
    const result = runHook(
      'bash-guard.mjs',
      bashPayload(command, { run_in_background: true, session_id: 's-bgcheck-other' })
    );
    check(`#72 background check: other family "${command}": not denied`, !isDeny(result));
  }

  // #73 - readers and quoted mentions must not be read as the check itself.
  for (const command of [
    'echo npm run check',
    'grep -r "npm run check" .claude',
    'git log --grep "npm run check"',
    'cat notes.txt'
  ]) {
    const result = runHook(
      'bash-guard.mjs',
      bashPayload(command, { run_in_background: true, session_id: 's-bgcheck-readers' })
    );
    check(`#73 background check: reader/mention "${command}": not denied`, !isDeny(result));
  }

  // #74 - deny wins over the reminder: no systemMessage alongside a deny.
  {
    const result = runHook(
      'bash-guard.mjs',
      bashPayload('npm run check', { run_in_background: true, session_id: 's-bgcheck-wins' })
    );
    check('#74 background check: deny wins, isDeny', isDeny(result));
    check('#74 background check: deny wins, no systemMessage', !systemMessage(result));
  }

  // #75 - after #64's deny in this same session, the foreground retry still
  // gets the long-check reminder (the deny does not consume the once marker).
  {
    const result = runHook(
      'bash-guard.mjs',
      bashPayload('npm run check', { run_in_background: false, session_id: session })
    );
    check(
      '#75 background check: foreground retry still gets the reminder',
      systemMessage(result).includes('stay in this turn') &&
        systemMessage(result).includes('600000'),
      systemMessage(result)
    );
  }
}

// ---------- bash-guard.mjs: rule 2k, a check whose result the tool cannot
// report (#154-#166) ----------
//
// The denied shapes are the two measured in the transcripts: a pipe (the
// tool reports the last stage's status, so a failed check reads as a pass)
// and a file redirect (the stdout never reaches check-observer.mjs, so the
// gate cannot arm). The allowed list is what must keep working - the bare
// canonical form, a `cd` prefix, other scripts, and a check named only
// inside a quoted commit message.

function testBlindCheck() {
  const deniedCases = [
    // The exact recorded shapes, including the one that survived RTK's
    // prefix being accepted.
    ['#154 pipe: recorded tail form', 'npm run check 2>&1 | tail -n 120'],
    ['#155 pipe: pipefail prefix', 'set -o pipefail; npm run check 2>&1 | tail -n 120'],
    ['#156 pipe: rtk-prefixed', 'rtk npm run check 2>&1 | tail -150'],
    ['#157 pipe: after cd &&', 'cd E:/dev/x && npm run check 2>&1 | grep -E "Tests "'],
    ['#158 pipe: check:built', 'npm run check:built | tail -5'],
    ['#159 pipe: check is a later stage', 'true | npm run check'],
    ['#160 redirect: to a log file', 'npm run check > /tmp/check.log 2>&1'],
    ['#161 redirect: append', 'npm run check >> out.txt'],
    ['#162 redirect: then echo $?', 'rtk npm run check > out.log 2>&1; echo EXIT=$?']
  ];
  for (const [label, command] of deniedCases) {
    const result = runHook('bash-guard.mjs', bashPayload(command, { session_id: 's-blind' }));
    check(`${label}: exit 0`, result.status === 0);
    check(`${label}: denies`, isDeny(result), JSON.stringify(result.json));
    check(
      `${label}: reason includes the canonical invocation`,
      denyReason(result).includes('rtk npm run check'),
      denyReason(result)
    );
    check(`${label}: reason includes 600000`, denyReason(result).includes('600000'));
  }

  // #163 - the deny wins over the long-check reminder, as rule 2g's does.
  {
    const result = runHook(
      'bash-guard.mjs',
      bashPayload('npm run check | tail -n 5', { session_id: 's-blind-wins' })
    );
    check('#163 blind check: deny wins, isDeny', isDeny(result));
    check('#163 blind check: deny wins, no systemMessage', !systemMessage(result));
  }

  // #164 - everything the rule must not touch. The canonical form is the
  // point of the rule, so a false block here is worse than no rule at all.
  const allowedCases = [
    ['#164a bare', 'npm run check'],
    ['#164b rtk-prefixed bare', 'rtk npm run check'],
    ['#164c cd prefix', 'cd app && rtk npm run check'],
    ['#164d check:built bare', 'npm run check:built'],
    ['#164e a different script, piped', 'npm run test 2>&1 | tail -n 20'],
    ['#164f run-all, piped', 'node tests/run-all.js contracts | tail -5'],
    ['#164g check:fast, piped', 'npm run check:fast | tail -n 5']
  ];
  for (const [label, command] of allowedCases) {
    const result = runHook(
      'bash-guard.mjs',
      bashPayload(command, { session_id: `s-blind-ok-${label.slice(0, 6)}` })
    );
    check(`${label}: not denied`, !isDeny(result), JSON.stringify(result.json));
  }

  // #165 - a check named only inside a quoted commit message is text, not a
  // command: sanitize() drops quoted content that is not a single inert
  // word, so the rule never sees it.
  {
    const result = runHook(
      'bash-guard.mjs',
      bashPayload('git commit -m "ban npm run check | tail in the guide"', {
        session_id: 's-blind-quoted'
      })
    );
    check('#165 blind check: quoted message is not a command', !isDeny(result));
  }

  // #166 - a backgrounded piped check still denies under rule 2g, which
  // runs first and names the backgrounding rather than the pipe.
  {
    const result = runHook(
      'bash-guard.mjs',
      bashPayload('npm run check 2>&1 | tail -n 40', {
        run_in_background: true,
        session_id: 's-blind-bg'
      })
    );
    check('#166 blind check: backgrounded still denies', isDeny(result));
    check(
      '#166 blind check: backgrounding is the reason given',
      denyReason(result).includes('backgrounded'),
      denyReason(result)
    );
  }
}

// ---------- bash-guard.mjs: rule 2j, RTK-bypass readers (#112-#125,
// narrowed: #135, #137, #139, corrected on remediation against a direct
// `rtk hook check` probe of the installed `rtk 0.48.0`:
// #116-#117 reverted to deny (tail is never rewritten, any position), #136
// retired (a chain prefix never blocks grep's rewrite), #144-#153 added)
// ----------
//
// The remediation round's own briefed boundary ("anything in a pipeline is
// never rewritten") turned out to be wrong too, caught by actually running
// `rtk hook check` on both a pipe's leading stage AND its final stage
// rather than trusting the generalisation: `cat f | grep -n x` comes back
// `cat f | rtk grep -n x` (rewritten - it is the pipe's final stage), while
// `grep -n x f | wc -l` and `grep -rn x . | head -50` (leading stage) and
// `a | grep -n x | b` (middle stage) do not rewrite at all. `tail -c` gets
// none of that nuance - `cat f | tail -c 20` does not rewrite either, so
// tail denies in every position once matched, pipe or not.

function testRtkReaders() {
  const allowedCases = [
    ['#112 grep -n bare leading', 'grep -n foo app/src/lib/x.ts'],
    ['#113 grep -rn cluster bare leading', "grep -rn 'x' docs/"],
    ['#114 grep --line-number bare leading', 'grep --line-number x f'],
    // #144-#149 (remediation): a list operator (`&&`, `;`, an env-var
    // prefix) never blocks RTK's rewrite of `grep -n`, on either side of
    // it - measured via `rtk hook check` on each exact shape.
    ['#144 grep -n env-assignment prefix', 'A=1 grep -n foo path.ts'],
    ['#145 grep -n after cd &&', 'cd docs && grep -n x f'],
    ['#146 grep -n after ;', 'true; grep -n x f'],
    ['#147 grep -n after echo &&', 'echo ok && grep -n x f'],
    ['#148 grep -n before &&', 'grep -n x f && echo ok'],
    // #149 - the correction that overturned the remediation's own briefed
    // table: `grep -n` as a pipe's FINAL stage rewrites cleanly. "anything
    // in a pipeline is never rewritten" is true for every other stage, not
    // this one.
    ['#149 grep -n as a pipe final stage', 'cat f | grep -n x']
  ];
  for (const [label, command] of allowedCases) {
    const result = runHook('bash-guard.mjs', bashPayload(command));
    check(`${label}: exit 0`, result.status === 0);
    check(`${label}: not denied`, !isDeny(result), JSON.stringify(result.json));
  }

  const denyCases = [
    // #115 - repurposed on remediation: the old command here (`cat f |
    // grep -n x`) is #149 now and must NOT deny. A pipe's leading, non-
    // final stage is what genuinely never rewrites.
    ['#115 grep -n as a pipe leading stage', 'grep -n x f | wc -l', 'rtk grep'],
    ['#118 xargs grep -n', 'find . -name "*.ts" | xargs grep -n x', 'rtk grep'],
    // #116-#117 - reverted from allow back to deny on remediation: `tail
    // -c`/`--bytes` has no rewrite RTK can produce in any position (it
    // lacks a byte-offset mode), so there is no leading-position exemption
    // to grant it the way there is for `grep -n`.
    ['#116 tail -c bare leading', 'tail -c 200 f', 'rtk read'],
    ['#117 tail --bytes bare leading', 'tail --bytes=200 f', 'rtk read'],
    ['#135 grep -n inside $(...)', 'echo $(grep -n x f)', 'rtk grep'],
    ['#137 tail -c inside $(...)', 'echo $(tail -c 5 f)', 'rtk read'],
    ['#138 tail -c after cd &&', 'cd docs && tail -c 5 f', 'rtk read'],
    ['#139 grep -n inside backtick substitution', 'echo `grep -n x f`', 'rtk grep'],
    // #150-#151 (remediation, item 2): the leading command of a pipe was a
    // real hole - silent under the previous narrowing, since it only
    // checked segments after the first.
    ['#150 grep -n as the leading command of a pipe', 'grep -rn x . | head -50', 'rtk grep'],
    ['#151 tail -c piped', 'tail -c 5 f | wc -l', 'rtk read'],
    // #152-#153 (remediation, bonus coverage for the corrected boundary):
    // a middle pipe stage, and an unsupported wrapper (`nohup`, `xargs`,
    // `time` - not `env`/`command`, which are transparent to RTK but
    // treated the same here since `unwrap()` cannot tell the two groups
    // apart on its own).
    ['#152 grep -n in a pipe middle stage', 'a | grep -n x | b', 'rtk grep'],
    ['#153 grep -n wrapped by nohup', 'nohup grep -n x f', 'rtk grep']
  ];
  for (const [label, command, fragment] of denyCases) {
    const result = runHook('bash-guard.mjs', bashPayload(command));
    check(`${label}: exit 0`, result.status === 0);
    check(`${label}: denies`, isDeny(result), JSON.stringify(result.json));
    check(
      `${label}: reason mentions "${fragment}"`,
      denyReason(result).includes(fragment),
      denyReason(result)
    );
  }

  // #119 - the canonical check invocation is never this rule's business.
  // #119 - `tail -n` as a pipe's final stage is rewritable, so 2j must let
  // it through. This case used to carry the then-canonical check
  // invocation, `set -o pipefail; npm run check 2>&1 | tail -n 120`; rule 2k
  // now denies that shape outright, so the same 2j property is asserted
  // against a command 2k does not cover, and the current canonical
  // invocation is checked alongside it.
  {
    const result = runHook(
      'bash-guard.mjs',
      bashPayload('set -o pipefail; node tests/run-all.js contracts 2>&1 | tail -n 120')
    );
    check(
      '#119 tail -n final stage: not denied by 2j',
      !isDeny(result),
      JSON.stringify(result.json)
    );
  }
  {
    const result = runHook('bash-guard.mjs', bashPayload('rtk npm run check'));
    check(
      '#119b canonical check: not denied by 2j or 2k',
      !isDeny(result),
      JSON.stringify(result.json)
    );
  }

  const silentCases = [
    ['#120 git grep -n', 'git grep -n "issues/orphan-demo/plan\\.md"'],
    ['#121 rtk grep -n', 'rtk grep -n x docs/'],
    ['#122 tail -n', 'tail -n 120 f'],
    ['#123 grep -r', 'grep -r x docs/'],
    ['#124 echo', 'echo "grep -n x"'],
    // A known limitation (README, "Known limitations"): a quoted `sh -c`
    // span is erased with its quotes like every other quoted command, so
    // this is silent rather than denied.
    ['#125 quoted sh -c', 'sh -c "grep -n x f"']
  ];
  for (const [label, command] of silentCases) {
    const result = runHook('bash-guard.mjs', bashPayload(command));
    check(`${label}: exit 0`, result.status === 0);
    check(`${label}: silent`, isSilent(result), result.stdout);
  }
}

// ---------- bash-guard.mjs: rule 2w, an RTK command piped into head or tail (#302-#304) ----------

function testRtkPipe() {
  const denyCases = [
    ['git log', 'git log --oneline | head -20', 'git log -<n>'],
    ['git global flags', 'git -C docs --no-pager status | head', 'git.exe log -20'],
    ['git branch', 'git branch -a | tail -5', 'git.exe'],
    ['git worktree list', 'git worktree list | head', 'git.exe'],
    ['ls', 'ls -la i | head', '`ls <dir>`'],
    ['ls after cd', 'cd app && ls | tail -3', '`ls <dir>`'],
    ['cat', 'cat f | head -50', 'rtk read <file> --max-lines'],
    ['grep leading', 'grep -r x docs | head -20', 'rtk grep --max'],
    ['grep middle', 'git grep x | grep -v y | head', 'rtk grep --max'],
    ['rg', 'rg x app | head', 'rtk grep --max'],
    [
      'vitest recorded',
      'npx vitest run app/src/lib/dice.test.ts 2>&1 | tail -5',
      'npx vitest run <files>'
    ],
    [
      'vitest pipefail and cd',
      'set -o pipefail; cd app && npx vitest run 2>&1 | tail -n 30',
      'npx vitest run <files>'
    ],
    ['vitest bare', 'vitest run | head', 'npx vitest run <files>'],
    ['vitest env prefix', 'FORCE_COLOR=0 npx vitest run | tail', 'npx vitest run <files>'],
    ['prettier', 'npx prettier --check . | tail', 'npx prettier --list-different <paths>'],
    ['eslint', 'npx eslint .claude/hooks | tail -20', 'npx eslint <paths>']
  ];
  for (const [label, command, fragment] of denyCases) {
    const result = runHook('bash-guard.mjs', bashPayload(command));
    check(`#302 ${label}: exit 0`, result.status === 0);
    check(`#302 ${label}: denies`, isDeny(result), JSON.stringify(result.json));
    check(
      `#302 ${label}: reason mentions "${fragment}"`,
      denyReason(result).includes(fragment),
      denyReason(result)
    );
    check(`#302 ${label}: reason names 0.48.0`, denyReason(result).includes('0.48.0'));
  }

  const allowedCases = [
    ['git show', 'git show HEAD | head -50'],
    ['git diff', 'git diff | tail -20'],
    ['git diff --stat', 'git diff --stat | head'],
    ['git log -p', 'git log -p -3 | head -100'],
    ['git log --patch', 'git log --patch | head'],
    ['git push', 'git push -u origin HEAD 2>&1 | tail -3'],
    ['git.exe log', 'git.exe log --oneline | head -20'],
    ['git.exe status', 'git.exe status | head'],
    ['git grep', 'git grep -n x | head'],
    ['final stage grep', 'git status | grep x'],
    ['wc', 'ls | wc -l'],
    ['cat into grep', 'cat f | grep x'],
    ['rtk grep', 'rtk grep x docs | head'],
    ['node', 'node tests/run-all.js contracts | tail -5'],
    ['npm run test', 'npm run test 2>&1 | tail -n 20'],
    ['svelte-check', 'npx svelte-check | tail'],
    ['vitest coverage', 'npx vitest run --coverage 2>&1 | tail -40'],
    ['vitest into grep', 'npx vitest run | grep FAIL'],
    ['time wrapper', 'time npx vitest run | tail'],
    ['substitution', 'echo $(git log | head -1)'],
    ['quoted', 'echo "ls | head"'],
    ['no pipe', 'git log --oneline -20'],
    ['head on a file', 'head -50 f'],
    ['grep -l', 'grep -rl x docs | head'],
    ['grep -c', 'grep -c x f | head'],
    ['grep --count', 'grep --count x f | head'],
    ['rg --files', 'rg --files app | head'],
    ['git log -3p', 'git log -3p | head'],
    ['git log -U5', 'git log -U5 | head'],
    ['git log --word-diff', 'git log --word-diff | head'],
    ['cat heredoc', 'cat <<EOF | head\nx\nEOF']
  ];
  for (const [label, command] of allowedCases) {
    const result = runHook('bash-guard.mjs', bashPayload(command));
    check(`#303 ${label}: exit 0`, result.status === 0);
    check(`#303 ${label}: not denied`, !isDeny(result), JSON.stringify(result.json));
  }

  {
    const ps = runHook('bash-guard.mjs', psPayload('git log --oneline | head -5'));
    check('#303 PowerShell git log: denies', isDeny(ps), JSON.stringify(ps.json));
    const exe = runHook('bash-guard.mjs', psPayload('git.exe log | head'));
    check('#303 PowerShell git.exe log: not denied', !isDeny(exe), JSON.stringify(exe.json));
  }

  const precedenceCases = [
    ['2j grep -n', 'grep -n x f | head', 'rtk grep -n <pattern>'],
    ['2j tail -c', 'ls | tail -c 100', '--bytes'],
    ['2k npm run check', 'npm run check 2>&1 | tail -n 5', 'rtk npm run check']
  ];
  for (const [label, command, fragment] of precedenceCases) {
    const result = runHook('bash-guard.mjs', bashPayload(command));
    check(`#304 ${label}: denies`, isDeny(result), JSON.stringify(result.json));
    check(
      `#304 ${label}: keeps its own message "${fragment}"`,
      denyReason(result).includes(fragment),
      denyReason(result)
    );
  }
}

// ---------- edit-guard.mjs (#31-39, #35a) ----------

function testEditGuard() {
  const denyCases = [
    ['#31 data.json', path.join(scratchRoot, 'data.json'), 'node tools/build.js'],
    ['#32 catalog.csv', path.join(scratchRoot, 'catalog.csv'), null],
    ['#32a names.json', path.join(scratchRoot, 'names.json'), 'node tools/build.js'],
    [
      '#32c apidata/rolls.json',
      path.join(scratchRoot, 'apidata', 'rolls.json'),
      'node tools/build.js'
    ],
    [
      '#32d api/v1/catalog/index.json',
      path.join(scratchRoot, 'api', 'v1', 'catalog', 'index.json'),
      'node tools/build.js'
    ],
    [
      '#32b catalog-index.csv',
      path.join(scratchRoot, 'catalog-index.csv'),
      'node tools/build.js'
    ],
    ['#33 i/cc1.html', path.join(scratchRoot, 'i', 'cc1.html'), null],
    ['#33b en/index.html', path.join(scratchRoot, 'en', 'index.html'), 'node tools/build.js'],
    [
      '#33c pages/en/install.html',
      path.join(scratchRoot, 'pages', 'en', 'install.html'),
      'pages/src/en/<id>.html'
    ],
    [
      '#33a pages/install.html',
      path.join(scratchRoot, 'pages', 'install.html'),
      'node tools/build.js'
    ],
    ['#34 dist/index.html', path.join(scratchRoot, 'dist', 'index.html'), 'npm run build'],
    [
      '#34a dist-test/index.html',
      path.join(scratchRoot, 'dist-test', 'index.html'),
      'npm run build:test'
    ],
    ['#35 package-lock.json', path.join(scratchRoot, 'package-lock.json'), 'npm install'],
    [
      '#35a tests/app/snapshots/x_state.txt',
      path.join(scratchRoot, 'tests', 'app', 'snapshots', 'x_state.txt'),
      'node tests/app/golden.js --update'
    ],
    [
      '#260 docs/DECISIONS.md (generated index)',
      path.join(scratchRoot, 'docs', 'DECISIONS.md'),
      'node tools/decisions.js'
    ]
  ];
  for (const [label, filePath, fragment] of denyCases) {
    const result = runHook('edit-guard.mjs', editPayload(filePath));
    check(`${label}: denies`, isDeny(result));
    if (fragment)
      check(`${label}: reason`, denyReason(result).includes(fragment), denyReason(result));
  }

  // #36 - Windows normalization: backslashes and an upper-case drive letter
  // only mean anything as path separators on win32. On POSIX a backslash is
  // just another filename character, so the very same string can never
  // resolve to data.json there - path.isAbsolute() is false for it, and it
  // ends up as one odd relative filename, not a path into the repo root.
  // Asserting "denies" unconditionally baked in Windows-only path shape;
  // this case could only ever pass on this one OS. Assert per-platform
  // instead, so the suite proves the real contract on both.
  const upperDrive = scratchRoot
    .replace(/^([a-z]):/i, (m, d) => `${d.toUpperCase()}:`)
    .replace(/\//g, '\\');
  const windowsPath = `${upperDrive}\\data.json`;
  if (process.platform === 'win32') {
    const result = runHook('edit-guard.mjs', editPayload(windowsPath));
    check('#36 Windows-normalized path: denies', isDeny(result));
  } else {
    const result = runHook('edit-guard.mjs', editPayload(windowsPath));
    check(
      '#36 backslash-string on POSIX: not data.json, stays silent',
      isSilent(result),
      result.stdout
    );
  }

  const silentCases = [
    ['#37 data.js', path.join(scratchRoot, 'data.js')],
    ['#38 docs/fixtures', path.join(scratchRoot, 'docs', 'fixtures', 'lists', 'x.json')],
    ['#39 outside repo', path.join(os.tmpdir(), 'elsewhere.txt')],
    // #39a - relPath() now returns '.' for the repo root instead of null, so
    // bash-guard can deny `rm -rf .`. edit-guard must not start denying on
    // that sentinel, and its near-miss paths must stay clean.
    ['#39a repo root itself', scratchRoot],
    // The worker's API code is source, not the generated apidata/ or api/v1/catalog/.
    ['#39f preview/api/service.mjs', path.join(scratchRoot, 'preview', 'api', 'service.mjs')],
    ['#39g tools/api-data.mjs', path.join(scratchRoot, 'tools', 'api-data.mjs')],
    ['#39b app/data.json', path.join(scratchRoot, 'app', 'data.json')],
    ['#39c docs/i/x.html', path.join(scratchRoot, 'docs', 'i', 'x.html')],
    ['#39d input/x.html', path.join(scratchRoot, 'input', 'x.html')],
    ['#39e app/dist/x.html', path.join(scratchRoot, 'app', 'dist', 'x.html')],
    [
      '#39f tests/app/snapshot.txt (no trailing slash)',
      path.join(scratchRoot, 'tests', 'app', 'snapshot.txt')
    ],
    [
      '#39g tests/app-snapshots/x.txt (near-miss dir name)',
      path.join(scratchRoot, 'tests', 'app-snapshots', 'x.txt')
    ],
    [
      '#39h pages/src/install.html (authored)',
      path.join(scratchRoot, 'pages', 'src', 'install.html')
    ],
    [
      '#39i pages/src/en/install.html (authored)',
      path.join(scratchRoot, 'pages', 'src', 'en', 'install.html')
    ],
    [
      '#39j docs/en/x.html (near-miss dir name)',
      path.join(scratchRoot, 'docs', 'en', 'x.html')
    ],
    [
      '#261 docs/decisions/2026-09-26-x.md (authored)',
      path.join(scratchRoot, 'docs', 'decisions', '2026-09-26-x.md')
    ]
  ];
  for (const [label, filePath] of silentCases) {
    const result = runHook('edit-guard.mjs', editPayload(filePath));
    check(`${label}: silent`, isSilent(result), result.stdout);
  }

  // #196-#199 - a migration that a remote-tracking ref holds is history: CI
  // applies every pushed migration. Git is the record; no ref, no deny.
  const pushed = '20261001120000_lists.sql';
  const fresh = '20261002120000_share_links.sql';
  const migration = (name) => path.join(scratchRoot, 'supabase', 'migrations', name);
  const noRepo = fs.mkdtempSync(path.join(os.tmpdir(), 'loot-hooks-norepo-'));
  let committed = false;
  try {
    writeFile(`supabase/migrations/${pushed}`, 'select 1;\n');
    gitSh(['add', `supabase/migrations/${pushed}`]);
    gitCommit('chore: a pushed migration');
    committed = true;
    gitSh(['update-ref', 'refs/remotes/origin/main', 'HEAD']);
    {
      const result = runHook('edit-guard.mjs', editPayload(migration(pushed)));
      check('#196 pushed migration: denies', isDeny(result), result.stdout);
      check(
        '#196 pushed migration: names the ref',
        denyReason(result).includes('origin/main'),
        denyReason(result)
      );
    }
    writeFile(`supabase/migrations/${fresh}`, 'select 2;\n');
    {
      const result = runHook('edit-guard.mjs', editPayload(migration(fresh)));
      check('#197 migration on no ref: silent', isSilent(result), result.stdout);
    }
    // #243-#244 - rule 2p: the same lock for a deletion or a rename, which
    // never reaches edit-guard. No `origin` remote here, so no fetch.
    const renamed = '20261003120000_renamed.sql';
    for (const command of [
      `git rm supabase/migrations/${pushed}`,
      `git rm --cached supabase/migrations/${pushed}`,
      `git -C . rm -q supabase/migrations/${pushed}`,
      `git mv supabase/migrations/${pushed} supabase/migrations/${renamed}`,
      `git mv supabase/migrations/${fresh} supabase/migrations/${pushed}`,
      `rm supabase/migrations/${pushed}`,
      `rm -f ./supabase/migrations/${pushed}`,
      `mv supabase/migrations/${pushed} ${renamed}`
    ]) {
      const result = runHook('bash-guard.mjs', bashPayload(command));
      check(`#243 pushed migration: denies ${command}`, isDeny(result), result.stdout);
      check(
        `#243 pushed migration: names the ref for ${command}`,
        denyReason(result).includes('origin/main') && denyReason(result).includes(pushed),
        denyReason(result)
      );
    }
    for (const command of [
      `git rm supabase/migrations/${fresh}`,
      `rm supabase/migrations/${fresh}`,
      `mv supabase/migrations/${fresh} supabase/migrations/${renamed}`,
      `git mv app/src/lib/x.ts app/src/lib/y.ts`
    ]) {
      const result = runHook('bash-guard.mjs', bashPayload(command, { session_id: 's-2p' }));
      check(`#244 migration on no ref: allows ${command}`, isSilent(result), result.stdout);
    }
    // #251-#252 - rule 2p expands a directory and a glob in the last
    // segment, because the shell does it after the hook has judged the
    // command. A directory that only receives (a move's destination) is not
    // expanded.
    const future = '20990101120000_future.sql';
    writeFile(`supabase/migrations/${future}`, 'select 4;\n');
    for (const command of [
      'git rm -r supabase/migrations',
      'git rm -r -q supabase/migrations/',
      'git rm -r --cached supabase',
      'mv supabase/migrations supabase/old',
      'rm supabase/migrations/2026*.sql',
      'git rm supabase/migrations/202610?1120000_lists.sql'
    ]) {
      const result = runHook('bash-guard.mjs', bashPayload(command));
      check(`#251 expanded pushed migration: denies ${command}`, isDeny(result), result.stdout);
      check(
        `#251 expanded pushed migration: names it for ${command}`,
        denyReason(result).includes(pushed),
        denyReason(result)
      );
    }
    for (const command of [
      'rm supabase/migrations/2099*.sql',
      'git rm supabase/migrations/*_share_links.sql',
      `mv supabase/migrations/${future} supabase/migrations/`,
      'git mv app/src/lib/x.ts supabase/migrations'
    ]) {
      const result = runHook('bash-guard.mjs', bashPayload(command, { session_id: 's-2p' }));
      check(
        `#252 expansion finds no pushed file: allows ${command}`,
        isSilent(result),
        result.stdout
      );
    }
    gitSh(['update-ref', '-d', 'refs/remotes/origin/main']);
    {
      const result = runHook('edit-guard.mjs', editPayload(migration(pushed)));
      check('#198 no remote ref holds it: allows', isSilent(result), result.stdout);
    }
    {
      const result = runHook(
        'bash-guard.mjs',
        bashPayload(`git rm supabase/migrations/${pushed}`, { session_id: 's-2p' })
      );
      check('#245 rule 2p: no remote ref holds it: allows', isSilent(result), result.stdout);
    }
    {
      const result = runHook(
        'edit-guard.mjs',
        editPayload(path.join(noRepo, 'supabase', 'migrations', pushed)),
        { root: noRepo, env: { GIT_CEILING_DIRECTORIES: path.dirname(noRepo) } }
      );
      check('#199 not a git repository: allows', isSilent(result), result.stdout);
    }
  } finally {
    spawnSync('git', ['update-ref', '-d', 'refs/remotes/origin/main'], { cwd: scratchRoot });
    if (committed) {
      gitSh(['reset', '-q', '--soft', 'HEAD~1']);
      gitSh(['reset', '-q', 'HEAD', '--', 'supabase']);
    }
    fs.rmSync(path.join(scratchRoot, 'supabase'), { recursive: true, force: true });
    fs.rmSync(noRepo, { recursive: true, force: true });
  }

  // #246-#247 - a migration pushed from elsewhere: `origin` (a bare
  // repository beside the scratch root) holds it on a branch this clone has
  // not fetched. Both guards fetch before they read the refs.
  const bare = fs.mkdtempSync(path.join(os.tmpdir(), 'loot-hooks-origin-'));
  const elsewhere = '20261004120000_elsewhere.sql';
  const original = gitSh(['rev-parse', '--abbrev-ref', 'HEAD']).trim();
  let remoteAdded = false;
  try {
    gitSh(['init', '-q', '--bare'], bare);
    gitSh(['remote', 'add', 'origin', bare]);
    remoteAdded = true;
    gitSh(['checkout', '-q', '-b', 'pushed-elsewhere']);
    writeFile(`supabase/migrations/${elsewhere}`, 'select 3;\n');
    gitSh(['add', `supabase/migrations/${elsewhere}`]);
    // A pathspec commit: whatever else sits in the index stays on `original`.
    gitSh([
      '-c',
      'user.email=hooks-selftest@example.com',
      '-c',
      'user.name=hooks-selftest',
      'commit',
      '-q',
      '-m',
      'chore: a migration pushed from another clone',
      '--',
      `supabase/migrations/${elsewhere}`
    ]);
    gitSh(['push', '-q', 'origin', 'pushed-elsewhere']);
    gitSh(['checkout', '-q', original]);
    gitSh(['branch', '-q', '-D', 'pushed-elsewhere']);
    const unfetch = () =>
      spawnSync('git', ['update-ref', '-d', 'refs/remotes/origin/pushed-elsewhere'], {
        cwd: scratchRoot
      });
    unfetch();
    {
      const result = runHook('edit-guard.mjs', editPayload(migration(elsewhere)));
      check(
        '#246 unfetched pushed migration: edit-guard denies',
        isDeny(result),
        result.stdout
      );
      check(
        '#246 unfetched pushed migration: names the fetched ref',
        denyReason(result).includes('origin/pushed-elsewhere'),
        denyReason(result)
      );
    }
    unfetch();
    {
      const result = runHook(
        'bash-guard.mjs',
        bashPayload(`git rm supabase/migrations/${elsewhere}`)
      );
      check('#247 unfetched pushed migration: rule 2p denies', isDeny(result), result.stdout);
    }
    // #253 - offline: `origin` cannot be reached, so the fetch fails and the
    // guard reads the ref this clone already holds (the fail-open path still
    // denies what a local ref records).
    gitSh(['fetch', '-q', 'origin']);
    gitSh(['remote', 'set-url', 'origin', path.join(bare, 'no-such-repository')]);
    {
      const result = runHook('edit-guard.mjs', editPayload(migration(elsewhere)));
      check(
        '#253 origin unreachable, local ref holds it: denies',
        isDeny(result),
        result.stdout
      );
      check(
        '#253 origin unreachable: names the local ref',
        denyReason(result).includes('origin/pushed-elsewhere'),
        denyReason(result)
      );
    }
  } finally {
    const branch = spawnSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], {
      cwd: scratchRoot,
      encoding: 'utf8'
    });
    if ((branch.stdout || '').trim() !== original) {
      spawnSync('git', ['checkout', '-q', original], { cwd: scratchRoot });
    }
    spawnSync('git', ['branch', '-q', '-D', 'pushed-elsewhere'], { cwd: scratchRoot });
    if (remoteAdded) spawnSync('git', ['remote', 'remove', 'origin'], { cwd: scratchRoot });
    fs.rmSync(path.join(scratchRoot, 'supabase'), { recursive: true, force: true });
    fs.rmSync(bare, { recursive: true, force: true });
  }
}

// ---------- edit-followup.mjs (#40-44) ----------

function testEditFollowup() {
  const session = 's-followup';

  {
    const result = runHook(
      'edit-followup.mjs',
      editPayload(path.join(scratchRoot, 'data.js'), {
        session_id: session,
        event: 'PostToolUse'
      })
    );
    check(
      '#40 data.js reminder',
      systemMessage(result).includes('node tools/build.js'),
      systemMessage(result)
    );
    // #40b - the reminder's own content is checked, not only that it fires.
    // The reminder used to overclaim that a forgotten rebuild makes
    // tests/derived.js fail - it cannot, since npm run check regenerates
    // the files immediately before comparing them. The message now points
    // at tests/derived.js's COUNT_BEARING_FILES array by name instead of a
    // line range: a range that five files must track moved the moment the
    // file was touched again.
    check(
      '#40b data.js reminder names the derived files array by identifier',
      systemMessage(result).includes("tests/derived.js's COUNT_BEARING_FILES array"),
      systemMessage(result)
    );
  }
  {
    const result = runHook(
      'edit-followup.mjs',
      editPayload(path.join(scratchRoot, 'data.js'), {
        session_id: session,
        event: 'PostToolUse'
      })
    );
    check('#41 data.js reminder once per session', isSilent(result), result.stdout);
  }
  // #42 - the real repo file is docs/specs/CONTRACTS.md (mixed case;
  // CLAUDE.md and this directory both spell it that way). The rule used to
  // compare against a lowercase literal directly: relPath() lower-cases its
  // return value on win32, so it matched there, but on POSIX relPath() keeps
  // real casing and the comparison never matched - the reminder could not
  // fire on Linux for CONTRACTS.md, ROUTES.md, or any other mixed-case
  // literal in this file. Fixed by folding both sides with pathKey() at the
  // rule site (lib.mjs); this case now exercises that fix on whichever
  // platform runs it.
  {
    const result = runHook(
      'edit-followup.mjs',
      editPayload(path.join(scratchRoot, 'docs', 'specs', 'CONTRACTS.md'), {
        session_id: session,
        event: 'PostToolUse'
      })
    );
    check(
      '#42 contract reminder',
      systemMessage(result).includes('docs/fixtures/'),
      systemMessage(result)
    );
  }
  {
    const result = runHook(
      'edit-followup.mjs',
      editPayload(path.join(scratchRoot, 'app', 'src', 'lib', 'x.ts'), {
        session_id: session,
        event: 'PostToolUse'
      })
    );
    check('#44 unremarkable write: silent', isSilent(result), result.stdout);
    const stateRaw = fs.readFileSync(path.join(scratchState, '.hook-state.json'), 'utf8');
    const state = JSON.parse(stateRaw);
    check(
      '#44 write recorded',
      Boolean(state.sessions[session] && state.sessions[session].wrote['app/src/lib/x.ts'])
    );
  }
  // #262-#263 - a decision file write reminds to rebuild the generated
  // index, once per session.
  const decision = path.join(scratchRoot, 'docs', 'decisions', '2026-09-26-x.md');
  {
    const result = runHook(
      'edit-followup.mjs',
      editPayload(decision, { session_id: session, event: 'PostToolUse' })
    );
    check(
      '#262 decision file reminder',
      systemMessage(result).includes('node tools/decisions.js'),
      systemMessage(result)
    );
  }
  {
    const result = runHook(
      'edit-followup.mjs',
      editPayload(decision, { session_id: session, event: 'PostToolUse' })
    );
    check('#263 decision file reminder once per session', isSilent(result), result.stdout);
  }
}

// ---------- check-observer.mjs (#45-49) ----------

// vitest's `text-summary` block, the only coverage output the check prints.
const COVERAGE_SUMMARY =
  '=============================== Coverage summary ===============================\n' +
  'Statements   : 97.6% ( 4500/4610 )\n' +
  'Lines        : 97.6% ( 4141/4210 )\n' +
  '================================================================================\n';

async function testCheckObserver() {
  clearCache();
  const passingResponse = {
    exit_code: 0,
    stdout: 'some output\n' + COVERAGE_SUMMARY,
    stderr: '',
    interrupted: false
  };

  {
    const payload = {
      session_id: 's-observer',
      cwd: scratchRoot,
      hook_event_name: 'PostToolUse',
      tool_name: 'Bash',
      tool_input: { command: 'npm run check', run_in_background: false },
      tool_response: passingResponse
    };
    const result = runHook('check-observer.mjs', payload);
    check('#45 check-observer: exit 0', result.status === 0);
    const cacheRaw = fs.readFileSync(cacheFilePath(), 'utf8');
    const cache = JSON.parse(cacheRaw);
    const mod = await importTreeKey();
    process.env.LOOT_HOOK_ROOT = scratchRoot;
    process.env.LOOT_HOOK_STATE_DIR = scratchState;
    const expectedKey = mod.treeKey();
    check(
      '#45 check-observer: cache key matches independent computation',
      cache.key === expectedKey,
      `${cache.key} vs ${expectedKey}`
    );
  }

  clearCache();
  {
    const payload = {
      session_id: 's-observer',
      cwd: scratchRoot,
      hook_event_name: 'PostToolUse',
      tool_name: 'Bash',
      tool_input: { command: 'npm run check', run_in_background: false },
      tool_response: {
        exit_code: 1,
        stdout: COVERAGE_SUMMARY + '2 FAILED\n',
        stderr: '',
        interrupted: false
      }
    };
    runHook('check-observer.mjs', payload);
    check('#46 failure markers: no cache written', !fs.existsSync(cacheFilePath()));
  }

  clearCache();
  {
    const payload = {
      session_id: 's-observer',
      cwd: scratchRoot,
      hook_event_name: 'PostToolUse',
      tool_name: 'Bash',
      tool_input: { command: 'npm run check', run_in_background: true },
      tool_response: passingResponse
    };
    runHook('check-observer.mjs', payload);
    check('#47 run_in_background: no cache written', !fs.existsSync(cacheFilePath()));
  }

  clearCache();
  {
    const payload = {
      session_id: 's-observer',
      cwd: scratchRoot,
      hook_event_name: 'PostToolUse',
      tool_name: 'Bash',
      tool_input: { command: 'npm run check:built', run_in_background: false },
      tool_response: passingResponse
    };
    runHook('check-observer.mjs', payload);
    check('#48 check:built: no cache written', !fs.existsSync(cacheFilePath()));
  }

  clearCache();
  {
    const payload = {
      session_id: 's-observer',
      cwd: scratchRoot,
      hook_event_name: 'PostToolUse',
      tool_name: 'Bash',
      tool_input: { command: 'npm run check:fast', run_in_background: false },
      tool_response: passingResponse
    };
    runHook('check-observer.mjs', payload);
    check('#49 check:fast: no cache written', !fs.existsSync(cacheFilePath()));
  }

  // #167-#171 - the verdict line. The hook already knows the failure
  // markers and whether it armed; stating so is what stops a worker
  // spending a second ~165s run to learn it. Silence outside a real,
  // foreground check invocation is part of the contract: the line must
  // never appear against some other command's output.
  //
  // These payloads carry `exit_code` because the hook must handle a host
  // that sends one. This host does not - probed 2026-09-18, a successful
  // Bash call reaches a PostToolUse hook as `{stdout, stderr, interrupted,
  // isImage, noOutputExpected}` with no exit code anywhere, and a failed
  // one does not reach it at all. So #168's FAIL line is asserted here and
  // is not expected to appear live; see check-observer.mjs's header.
  clearCache();
  {
    const payload = {
      session_id: 's-observer-says',
      cwd: scratchRoot,
      hook_event_name: 'PostToolUse',
      tool_name: 'Bash',
      tool_input: { command: 'rtk npm run check', run_in_background: false },
      tool_response: passingResponse
    };
    const result = runHook('check-observer.mjs', payload);
    check(
      '#167 verdict: a pass says PASS with the exit code',
      systemMessage(result).includes('PASS (exit 0)'),
      systemMessage(result)
    );
    check(
      '#167 verdict: a pass says the gate armed',
      systemMessage(result).includes('armed'),
      systemMessage(result)
    );
  }

  clearCache();
  {
    const payload = {
      session_id: 's-observer-says',
      cwd: scratchRoot,
      hook_event_name: 'PostToolUse',
      tool_name: 'Bash',
      tool_input: { command: 'rtk npm run check', run_in_background: false },
      tool_response: {
        exit_code: 1,
        stdout: COVERAGE_SUMMARY + '2 FAILED\n',
        stderr: '',
        interrupted: false
      }
    };
    const result = runHook('check-observer.mjs', payload);
    check(
      '#168 verdict: a failure says FAIL with the exit code',
      systemMessage(result).includes('FAIL (exit 1)'),
      systemMessage(result)
    );
    check('#168 verdict: a failure still writes no cache', !fs.existsSync(cacheFilePath()));
  }

  clearCache();
  {
    const payload = {
      session_id: 's-observer-says',
      cwd: scratchRoot,
      hook_event_name: 'PostToolUse',
      tool_name: 'Bash',
      tool_input: { command: 'rtk npm run check', run_in_background: false },
      tool_response: {
        exit_code: 0,
        stdout: 'nothing useful\n',
        stderr: '',
        interrupted: false
      }
    };
    const result = runHook('check-observer.mjs', payload);
    check(
      '#169 verdict: unattributable output says the gate is not armed',
      systemMessage(result).includes('not armed'),
      systemMessage(result)
    );
    check(
      '#169 verdict: unattributable output writes no cache',
      !fs.existsSync(cacheFilePath())
    );
  }

  clearCache();
  {
    const payload = {
      session_id: 's-observer-says',
      cwd: scratchRoot,
      hook_event_name: 'PostToolUse',
      tool_name: 'Bash',
      tool_input: { command: 'npm run test', run_in_background: false },
      tool_response: passingResponse
    };
    const result = runHook('check-observer.mjs', payload);
    check(
      '#170 verdict: silent for a command that is not the check',
      !systemMessage(result),
      result.stdout
    );
  }

  clearCache();
  {
    const payload = {
      session_id: 's-observer-says',
      cwd: scratchRoot,
      hook_event_name: 'PostToolUse',
      tool_name: 'Bash',
      tool_input: { command: 'npm run check', run_in_background: true },
      tool_response: passingResponse
    };
    const result = runHook('check-observer.mjs', payload);
    check('#171 verdict: silent for a backgrounded run', !systemMessage(result), result.stdout);
  }

  // #250 - the per-file table's header alone no longer attributes a run:
  // the check prints only the summary block since the table pushed its
  // output past the tool's cap (.claude/README.md, "Run a long check").
  clearCache();
  {
    const result = runHook('check-observer.mjs', {
      session_id: 's-observer-says',
      cwd: scratchRoot,
      hook_event_name: 'PostToolUse',
      tool_name: 'Bash',
      tool_input: { command: 'rtk npm run check', run_in_background: false },
      tool_response: {
        exit_code: 0,
        stdout: 'All files | 96 |\n',
        stderr: '',
        interrupted: false
      }
    });
    check(
      '#250 the table header without the summary: not armed',
      systemMessage(result).includes('not armed'),
      systemMessage(result)
    );
    check(
      '#250 the table header without the summary: no cache',
      !fs.existsSync(cacheFilePath())
    );
  }

  // #49a-g - the observer must only trust stdout it can attribute to a real
  // check run. Every "no cache" case here was probed writing a cache entry.
  const attributionCases = [
    [
      '#49a redirect then grep (the check FAILED)',
      'npm run check > o.txt 2>&1 || true; grep "Coverage summary" o.txt',
      passingResponse,
      false
    ],
    [
      '#49b echo naming the command',
      'echo "npm run check says Coverage summary"',
      passingResponse,
      false
    ],
    ['#49c stdout redirected away', 'npm run check > o.txt', passingResponse, false],
    [
      '#49d unrecognized numeric failure field',
      'npm run check',
      { status: 1, stdout: COVERAGE_SUMMARY, stderr: '', interrupted: false },
      false
    ],
    [
      '#49e piped to tail (the plain pipe, still accepted)',
      'npm run check 2>&1 | tail -n 120',
      passingResponse,
      true
    ],
    // #49f - found the hard way while committing this very batch: a leading
    // `cd <dir> &&` is habit, not a second output producer, and rejecting it
    // made the gate unsatisfiable for an agent that types one.
    [
      '#49f leading cd',
      `cd "${scratchPosix()}" && npm run check 2>&1 | tail -n 130`,
      passingResponse,
      true
    ],
    // #49g - but a trailing command after the check is still not trusted:
    // its stdout is the last thing written, and it is not the check's.
    [
      '#49g cd, check, then something else',
      'cd /repo && npm run check && echo "Coverage summary"',
      passingResponse,
      false
    ],
    // #92-#101 - row 30, the set -o pipefail prefix: the four accepted
    // shapes and the six refused ones are the whole of what it promises.
    [
      '#92 pipefail prefix, semicolon',
      'set -o pipefail; npm run check 2>&1 | tail -n 120',
      passingResponse,
      true
    ],
    [
      '#93 pipefail prefix, &&',
      'set -o pipefail && npm run check 2>&1 | tail -n 120',
      passingResponse,
      true
    ],
    [
      '#94 cd then pipefail',
      `cd "${scratchPosix()}" && set -o pipefail; npm run check 2>&1 | tail -n 120`,
      passingResponse,
      true
    ],
    [
      '#95 pipefail then cd',
      `set -o pipefail; cd "${scratchPosix()}" && npm run check 2>&1 | tail -n 120`,
      passingResponse,
      true
    ],
    [
      '#96 pipefail then echo (forgery)',
      'set -o pipefail; echo "Coverage summary"',
      passingResponse,
      false
    ],
    [
      '#97 pipefail, redirect, grep (forgery)',
      'set -o pipefail; npm run check > o.txt 2>&1; grep "Coverage summary" o.txt',
      passingResponse,
      false
    ],
    [
      '#98 pipefail, something between, check',
      'set -o pipefail; true; npm run check 2>&1 | tail -n 120',
      passingResponse,
      false
    ],
    [
      '#99a other set forms are not stripped: -eo pipefail',
      'set -eo pipefail; npm run check 2>&1 | tail -n 120',
      passingResponse,
      false
    ],
    [
      '#99b other set forms are not stripped: -x',
      'set -x; npm run check 2>&1 | tail -n 120',
      passingResponse,
      false
    ],
    [
      '#100 pipefail, check:built',
      'set -o pipefail; npm run check:built 2>&1 | tail -n 120',
      passingResponse,
      false
    ],
    // #101 - beside #92, which arms on the same stdout with exit_code: 0,
    // this is the case that shows the prefix tightens the gate rather than
    // loosening it: with no failure marker in the output, only the prefix
    // carrying the real exit code stops this from arming.
    [
      '#101 pipefail carries the status',
      'set -o pipefail; npm run check 2>&1 | tail -n 120',
      { exit_code: 1, stdout: COVERAGE_SUMMARY, stderr: '', interrupted: false },
      false
    ],
    // #142-#143 - the gate has to arm on the shape RTK's own hook actually
    // produces, `rtk npm run check`, not only on the bare invocation a
    // human types by hand.
    ['#142 rtk-prefixed check arms the gate', 'rtk npm run check', passingResponse, true],
    [
      '#143 rtk-prefixed check still refuses on failure',
      'rtk npm run check',
      { exit_code: 1, stdout: COVERAGE_SUMMARY, stderr: '', interrupted: false },
      false
    ]
  ];
  for (const [label, command, response, shouldCache] of attributionCases) {
    clearCache();
    runHook('check-observer.mjs', {
      session_id: 's-observer',
      cwd: scratchRoot,
      hook_event_name: 'PostToolUse',
      tool_name: 'Bash',
      tool_input: { command, run_in_background: false },
      tool_response: response
    });
    check(
      `${label}: ${shouldCache ? 'cache written' : 'no cache written'}`,
      fs.existsSync(cacheFilePath()) === shouldCache
    );
  }
  clearCache();
}

// ---------- check-observer.mjs: npm run check:db (#189-#195) ----------

function dbCacheFilePath() {
  return path.join(scratchState, '.check-db-cache.json');
}

function clearDbCache() {
  fs.rmSync(dbCacheFilePath(), { force: true });
}

function observerPayload(tool, command, response, background = false) {
  return {
    session_id: 's-observer-db',
    cwd: scratchRoot,
    hook_event_name: 'PostToolUse',
    tool_name: tool,
    tool_input: { command, run_in_background: background },
    tool_response: response
  };
}

async function testCheckDbObserver() {
  const passText = '> node tests/db/run.mjs\n# pass 12\ncheck:db: PASS\n';
  const failText = '> node tests/db/run.mjs\n# fail 1\ncheck:db: FAIL\n';
  process.env.LOOT_HOOK_ROOT = scratchRoot;
  process.env.LOOT_HOOK_STATE_DIR = scratchState;
  const { treeKey } = await importTreeKey();

  const armCases = [
    ['#189 Bash', 'Bash', { stdout: passText, stderr: '', interrupted: false }],
    ['#190 PowerShell stdout shape', 'PowerShell', { stdout: passText, stderr: '' }],
    ['#191 PowerShell output shape', 'PowerShell', { output: passText }],
    ['#191a PowerShell string shape', 'PowerShell', passText]
  ];
  for (const [label, tool, response] of armCases) {
    clearCache();
    clearDbCache();
    const result = runHook(
      'check-observer.mjs',
      observerPayload(tool, 'npm run check:db', response)
    );
    check(
      `${label}: check:db PASS arms the db gate`,
      systemMessage(result).includes('Commit gate armed for supabase/ and tests/db/'),
      systemMessage(result)
    );
    const cache = fs.existsSync(dbCacheFilePath())
      ? JSON.parse(fs.readFileSync(dbCacheFilePath(), 'utf8'))
      : null;
    check(
      `${label}: db cache holds the tree key`,
      cache && cache.key === treeKey() && cache.command === 'npm run check:db',
      JSON.stringify(cache)
    );
    check(`${label}: check:db never writes the check cache`, !fs.existsSync(cacheFilePath()));
  }

  clearDbCache();
  {
    const result = runHook(
      'check-observer.mjs',
      observerPayload('PowerShell', 'npm run check:db', { stdout: failText, stderr: '' })
    );
    check('#192 check:db FAIL: says FAIL', systemMessage(result).includes('FAIL'));
    check('#192 check:db FAIL: no db cache', !fs.existsSync(dbCacheFilePath()));
  }

  clearCache();
  {
    runHook(
      'check-observer.mjs',
      observerPayload('PowerShell', 'npm run check', {
        stdout: COVERAGE_SUMMARY,
        stderr: ''
      })
    );
    check('#193 npm run check from PowerShell arms nothing', !fs.existsSync(cacheFilePath()));
  }

  clearDbCache();
  {
    const result = runHook(
      'check-observer.mjs',
      observerPayload('PowerShell', 'npm run check:db', { stdout: passText }, true)
    );
    check('#194 backgrounded check:db arms nothing', !fs.existsSync(dbCacheFilePath()));
    check('#194 backgrounded check:db is silent', isSilent(result), result.stdout);
  }

  clearDbCache();
  {
    const result = runHook(
      'check-observer.mjs',
      observerPayload('PowerShell', 'npm run check:db', { stdout: 'nothing useful\n' })
    );
    check('#195 check:db without its PASS line: not armed', !fs.existsSync(dbCacheFilePath()));
    check(
      '#195 check:db without its PASS line: says so',
      systemMessage(result).includes('not armed'),
      systemMessage(result)
    );
  }
  clearDbCache();
  {
    const result = runHook(
      'check-observer.mjs',
      observerPayload('PowerShell', `cd ${scratchRoot}; npm run check:db`, {
        stdout: passText
      })
    );
    check(
      '#230 PowerShell `cd <dir>; npm run check:db` arms the db gate',
      systemMessage(result).includes('Commit gate armed for supabase/ and tests/db/'),
      systemMessage(result)
    );
  }
  clearCache();
  clearDbCache();
}

// ---------- pathKey() portability (#61-63) ----------
//
// pathKey() is now pure string folding with no process.platform branch (see
// lib.mjs), so unlike relPath() (which genuinely behaves differently per OS
// because path.resolve/relative do), these assertions are not platform-
// dependent and are real evidence on any host, this Windows box included -
// they do not merely happen to pass here the way the old #36 case did.

async function testPathKeyPortability() {
  const { pathKey } = await import(pathToFileUrlHref('lib.mjs'));

  check(
    '#61 pathKey folds mixed case the same on every platform',
    pathKey('docs/specs/CONTRACTS.md') === 'docs/specs/contracts.md'
  );
  check(
    '#61a pathKey folds a POSIX-shaped forward-slash path (no OS path resolution involved)',
    pathKey('App/Src/Components/PageHead.svelte') === 'app/src/components/pagehead.svelte'
  );
  check(
    '#62 pathKey is idempotent / already-lowercase input is unchanged',
    pathKey('docs/specs/contracts.md') === 'docs/specs/contracts.md'
  );
  // #63 - the comparison edit-followup.mjs's remind:contract group actually
  // performs: fold both the recorded path and the hand-written literal, then
  // compare. This is exactly what #42 exercises end to end through the real
  // hook; this restates it as a direct, OS-independent unit check of the
  // helper the fix relies on.
  check(
    '#63 folded comparison matches CONTRACTS.md against the lowercase literal',
    pathKey('docs/specs/CONTRACTS.md') === pathKey('docs/specs/contracts.md')
  );
}

// ---------- session-start.mjs (#50) ----------

function testSessionStart() {
  const payload = {
    session_id: 's-start',
    cwd: scratchRoot,
    hook_event_name: 'SessionStart',
    source: 'startup'
  };
  const result = runHook('session-start.mjs', payload);
  check('#50 session-start: exit 0', result.status === 0);
  const ctx =
    (result.json.hookSpecificOutput && result.json.hookSpecificOutput.additionalContext) || '';
  check('#50 session-start: names the branch', /Repo: branch/.test(ctx), ctx);
  check(
    '#50 session-start: names the dirty count',
    /Working tree: \d+ changed paths/.test(ctx),
    ctx
  );
  check(
    '#200 session-start: no cloud block outside a cloud session',
    !/Cloud session/.test(ctx)
  );

  {
    const cloud = runHook('session-start.mjs', payload, {
      env: { CLAUDE_CODE_REMOTE: 'true', LOOT_SKIP_PROBES: '1' }
    });
    const cloudCtx =
      (cloud.json.hookSpecificOutput && cloud.json.hookSpecificOutput.additionalContext) || '';
    check(
      '#201 session-start: cloud block in a cloud session',
      /Cloud session\./.test(cloudCtx)
    );
    check(
      '#201 session-start: seven probes, skipped',
      (cloudCtx.match(/: skipped$/gm) || []).length === 7,
      cloudCtx
    );
    check(
      '#201 session-start: the NSS probe runs cloud-nss.sh --check',
      /proxy authority in NSS: skipped$/m.test(cloudCtx) &&
        /\[script, '--check'\]/.test(
          fs.readFileSync(path.join(hooksDir, 'session-start.mjs'), 'utf8')
        ) &&
        /\$\{1:-\}" = --check/.test(
          fs.readFileSync(path.join(hooksDir, '..', 'cloud-nss.sh'), 'utf8')
        ),
      cloudCtx
    );
    check(
      '#201 session-start: the three cloud rules',
      cloudCtx.includes('A whole release runs on one host.') &&
        cloudCtx.includes('No production secret enters this environment.') &&
        cloudCtx.includes('Push only the current task branch, never `main`.'),
      cloudCtx
    );
  }
}

// ---------- session-stop.mjs (#51-55) ----------

async function testSessionStop() {
  const { recordWrite } = await import(pathToFileUrlHref('lib.mjs'));
  process.env.LOOT_HOOK_ROOT = scratchRoot;
  process.env.LOOT_HOOK_STATE_DIR = scratchState;

  // #51 - stop_hook_active guards against any loop
  {
    const result = runHook('session-stop.mjs', {
      session_id: 's-stop-active',
      cwd: scratchRoot,
      hook_event_name: 'Stop',
      stop_hook_active: true
    });
    check('#51 stop_hook_active: silent', isSilent(result), result.stdout);
  }

  // #55 - handoff.md older than a written source file -> staleness sentence
  {
    const session = 's-stop-stale';
    recordWrite(session, 'app/src/lib/x.ts');
    const result = runHook('session-stop.mjs', {
      session_id: session,
      cwd: scratchRoot,
      hook_event_name: 'Stop',
      stop_hook_active: false
    });
    check(
      '#55 staleness: message present',
      systemMessage(result).includes('handoff.md is older'),
      systemMessage(result)
    );
  }

  // #52 / #60 - a wrote entry that is still dirty -> systemMessage names the
  // path. Driven through edit-followup.mjs, not recordWrite(), and with a
  // MIXED-CASE path: recording and matching are two different normalizations
  // on win32, and a pre-normalized literal certified the bug instead of
  // catching it. PageHead.svelte stands in for every Svelte component,
  // CLAUDE.md and both READMEs - the files most likely left uncommitted.
  const stopSession = 's-stop-dirty';
  const mixedCase = 'app/src/components/PageHead.svelte';
  {
    const recorded = runHook(
      'edit-followup.mjs',
      editPayload(path.join(scratchRoot, ...mixedCase.split('/')), {
        session_id: stopSession,
        event: 'PostToolUse'
      })
    );
    check('#60 mixed-case write: silent', isSilent(recorded), recorded.stdout);
  }
  {
    const result = runHook('session-stop.mjs', {
      session_id: stopSession,
      cwd: scratchRoot,
      hook_event_name: 'Stop',
      stop_hook_active: false
    });
    check(
      '#52 uncommitted work: names the path',
      systemMessage(result).includes(mixedCase),
      systemMessage(result)
    );

    // #53 - the same state again -> silent (once per path set)
    const second = runHook('session-stop.mjs', {
      session_id: stopSession,
      cwd: scratchRoot,
      hook_event_name: 'Stop',
      stop_hook_active: false
    });
    check('#53 repeat with unchanged state: silent', isSilent(second), second.stdout);
  }

  // #54 - active task with no handoff.md -> no staleness sentence
  {
    writeFile('issues/99/context.md', '# no handoff here\n');
    const session = 's-stop-nohandoff';
    recordWrite(session, 'app/src/lib/x.ts');
    const result = runHook('session-stop.mjs', {
      session_id: session,
      cwd: scratchRoot,
      hook_event_name: 'Stop',
      stop_hook_active: false
    });
    check(
      '#54 no handoff.md: no staleness sentence',
      !systemMessage(result).includes('handoff.md is older'),
      systemMessage(result)
    );
  }

  // #108-#111 - this session's own untracked writes, named in a sentence
  // separate from "uncommitted work", excluding docs/ and the task-document
  // set (row 39).
  const candSession = 's-stop-candidates';
  writeFile('tools/scratch-tmp.js', '// scratch\n');
  recordWrite(candSession, 'tools/scratch-tmp.js');
  {
    const result = runHook('session-stop.mjs', {
      session_id: candSession,
      cwd: scratchRoot,
      hook_event_name: 'Stop',
      stop_hook_active: false
    });
    check(
      '#108 untracked session write: named',
      systemMessage(result).includes('tools/scratch-tmp.js'),
      systemMessage(result)
    );
  }

  writeFile('issues/99/plan.md', '# scratch plan\n');
  writeFile('docs/specs/NEW.md', '# scratch spec\n');
  recordWrite(candSession, 'issues/99/plan.md');
  recordWrite(candSession, 'docs/specs/NEW.md');
  {
    const result = runHook('session-stop.mjs', {
      session_id: candSession,
      cwd: scratchRoot,
      hook_event_name: 'Stop',
      stop_hook_active: false
    });
    check(
      '#109 excluded untracked writes: neither name appears',
      !systemMessage(result).includes('issues/99/plan.md') &&
        !systemMessage(result).includes('docs/specs/NEW.md'),
      systemMessage(result)
    );
  }

  const candCaseSession = 's-stop-candidate-case';
  const candMixedCase = 'tools/ScratchTmp.js';
  writeFile(candMixedCase, '// scratch\n');
  {
    const recorded = runHook(
      'edit-followup.mjs',
      editPayload(path.join(scratchRoot, ...candMixedCase.split('/')), {
        session_id: candCaseSession,
        event: 'PostToolUse'
      })
    );
    check('#110 setup write: silent', isSilent(recorded), recorded.stdout);
  }
  {
    const result = runHook('session-stop.mjs', {
      session_id: candCaseSession,
      cwd: scratchRoot,
      hook_event_name: 'Stop',
      stop_hook_active: false
    });
    check(
      '#110 mixed-case candidate: named with its own spelling',
      systemMessage(result).includes(candMixedCase),
      systemMessage(result)
    );
  }
  {
    const result = runHook('session-stop.mjs', {
      session_id: candCaseSession,
      cwd: scratchRoot,
      hook_event_name: 'Stop',
      stop_hook_active: false
    });
    check('#111 second Stop, unchanged state: silent', isSilent(result), result.stdout);
  }

  // #299 - the review register and the reports are task documents; a sibling
  // scratch file in the same directory is still a candidate.
  const reviewSession = 's-stop-reviews';
  const reviewFiles = [
    'issues/orphan-demo/reviews/B1.md',
    'issues/orphan-demo/reviews.md',
    'issues/orphan-demo/scratch.js'
  ];
  try {
    for (const rel of reviewFiles) {
      writeFile(rel, '# scratch\n');
      runHook(
        'edit-followup.mjs',
        editPayload(path.join(scratchRoot, ...rel.split('/')), {
          session_id: reviewSession,
          event: 'PostToolUse'
        })
      );
    }
    const result = runHook('session-stop.mjs', {
      session_id: reviewSession,
      cwd: scratchRoot,
      hook_event_name: 'Stop',
      stop_hook_active: false
    });
    check(
      '#299 the scratch sibling is still a candidate',
      systemMessage(result).includes('issues/orphan-demo/scratch.js'),
      systemMessage(result)
    );
    check(
      '#299 reviews.md and reviews/ are not candidates',
      !systemMessage(result).includes('reviews'),
      systemMessage(result)
    );
  } finally {
    for (const rel of reviewFiles) fs.rmSync(path.join(scratchRoot, rel), { force: true });
    fs.rmSync(path.join(scratchRoot, 'issues/orphan-demo/reviews'), {
      recursive: true,
      force: true
    });
  }

  // Clean up this block's own untracked scratch so testFailOpen() sees the
  // tree it expects.
  fs.rmSync(path.join(scratchRoot, 'tools/scratch-tmp.js'), { force: true });
  fs.rmSync(path.join(scratchRoot, 'issues/99/plan.md'), { force: true });
  fs.rmSync(path.join(scratchRoot, 'docs/specs/NEW.md'), { force: true });
  fs.rmSync(path.join(scratchRoot, candMixedCase), { force: true });
}

// ---------- session-stop.mjs: task-document size budget (#126-#130) ----------

async function testTaskBudget() {
  const { recordWrite, activeTask, getWrote } = await import(pathToFileUrlHref('lib.mjs'));
  process.env.LOOT_HOOK_ROOT = scratchRoot;

  // Force every issues/<id> directory that exists at this point to a fixed,
  // safely old mtime, so activeTask()'s "newest file wins" comparison for
  // the fresh issues/98 writes below is a strict inequality regardless of
  // filesystem mtime resolution or readdirSync() order - the same pattern
  // setupScratch() already uses for issues/orphan-demo/handoff.md. A real code/
  // comment discrepancy on its own (an earlier version of this pin covered
  // only issues/99/context.md, not every directory as its comment claimed),
  // worth keeping regardless, but NOT what caused CI's failures below - an
  // mtime-tie theory was chased here and was wrong; the actual cause is the
  // session-state isolation just below.
  const old = new Date('2020-01-01T00:00:00Z');
  const issuesRoot = path.join(scratchRoot, 'issues');
  for (const dirEntry of fs.readdirSync(issuesRoot, { withFileTypes: true })) {
    if (!dirEntry.isDirectory()) continue;
    const dirPath = path.join(issuesRoot, dirEntry.name);
    for (const fileEntry of fs.readdirSync(dirPath, { withFileTypes: true })) {
      if (!fileEntry.isFile()) continue;
      fs.utimesSync(path.join(dirPath, fileEntry.name), old, old);
    }
  }

  // This block's session gets its own state directory, isolated from every
  // other test's sessions, so #126-#130 depend on nothing the rest of the
  // suite does to the shared state - not on session count, not on ordering.
  // The production prune that once evicted this block's own `s-stop-budget`
  // session on CI (GitHub-hosted runner, `e2ada3f`: recordWrite()'s entry
  // was pruned before session-stop.mjs ever read it back, writtenPaths came
  // back [], budgetSentences()'s prefix check failed, no budget sentence
  // fired - found via budgetDiagnostics() below, on its first real failure)
  // is fixed in lib.mjs's saveState() (the session being written is
  // reserved before the rest are ranked; cap raised to MAX_SESSIONS) and
  // pinned directly by #131-#134 below (task `hook-state-cap`). This
  // block's isolation stays regardless, per that task's plan section 4.5.
  const taskBudgetState = fs.mkdtempSync(path.join(os.tmpdir(), 'loot-hooks-budget-state-'));
  const previousStateDir = process.env.LOOT_HOOK_STATE_DIR;
  process.env.LOOT_HOOK_STATE_DIR = taskBudgetState;

  try {
    // Self-diagnosing detail for #126/#127/#128: when the budget sentence
    // fails to appear, this says WHY instead of just showing the (empty)
    // systemMessage - what activeTask() resolved to (id, dir, which docs it
    // sees), what this session's own recorded writes are, and what
    // budgetSentences()'s own statSync calls would see for each task
    // document. Computed in this process, right after the hook subprocess
    // returns, against the same LOOT_HOOK_ROOT/LOOT_HOOK_STATE_DIR. This is
    // what actually found the session-pruning bug above, on its first real
    // CI failure: `writtenPaths(session=s-stop-budget) = []` against a
    // correctly-resolved activeTask() and a found-on-disk handoff.md
    // pointed straight at "the write was recorded, then lost" instead of
    // leaving another guess. Kept permanently as insurance for whatever
    // fails here next.
    const TASK_DOC_NAMES = ['context.md', 'plan.md', 'handoff.md'];
    function budgetDiagnostics(sessionId, result) {
      const task = activeTask();
      const taskLine = task
        ? `activeTask() -> id=${task.id} dir=${task.dir} hasContext=${task.hasContext} hasPlan=${task.hasPlan} hasHandoff=${task.hasHandoff}`
        : 'activeTask() -> null (no issues/<id>/ directory found)';
      const writtenPaths = Object.keys(getWrote(sessionId));
      const sizeLines = TASK_DOC_NAMES.map((name) => {
        if (!task) return `${name}: (no active task to look under)`;
        try {
          const stat = fs.statSync(path.join(task.dir, name));
          return `${name}: found, ${stat.size} bytes`;
        } catch (err) {
          return `${name}: not found (${err.code || err.message})`;
        }
      });
      return [
        taskLine,
        `writtenPaths(session=${sessionId}) = ${JSON.stringify(writtenPaths)}`,
        `statSync per task document: ${sizeLines.join('; ')}`,
        `systemMessage = ${JSON.stringify(systemMessage(result))}`
      ].join('\n');
    }

    const session = 's-stop-budget';
    const results = [];

    // #126 - past the 150 KB warn line
    writeFile('issues/98/handoff.md', 'x'.repeat(160 * 1024));
    recordWrite(session, 'issues/98/handoff.md');
    {
      const result = runHook(
        'session-stop.mjs',
        {
          session_id: session,
          cwd: scratchRoot,
          hook_event_name: 'Stop',
          stop_hook_active: false
        },
        { state: taskBudgetState }
      );
      results.push(result);
      check(
        '#126 task document past 150 KB: names the file and the budget',
        systemMessage(result).includes('issues/98/handoff.md') &&
          systemMessage(result).includes('150 KB'),
        budgetDiagnostics(session, result)
      );
    }

    // #127 - past the 300 KB collapse line, names the skill
    writeFile('issues/98/plan.md', 'x'.repeat(310 * 1024));
    recordWrite(session, 'issues/98/plan.md');
    {
      const result = runHook(
        'session-stop.mjs',
        {
          session_id: session,
          cwd: scratchRoot,
          hook_event_name: 'Stop',
          stop_hook_active: false
        },
        { state: taskBudgetState }
      );
      results.push(result);
      check(
        '#127 task document past 300 KB: names the file, the budget, and the skill',
        systemMessage(result).includes('issues/98/plan.md') &&
          systemMessage(result).includes('300 KB') &&
          systemMessage(result).includes('handoff/SKILL.md'),
        budgetDiagnostics(session, result)
      );
    }

    // #128 - same state again -> silent (once per dedupe key). Silence here
    // only means something if the prior call (#127) actually fired: a
    // completely dead budgetSentences() would make #128, #129 and #130 all
    // pass vacuously (isSilent / no-"KB" / no-"decision" are all trivially
    // true when nothing is ever emitted) - exactly how this block scored 3
    // of 5 green during the CI regression above, with only #126/#127
    // catching it. Assert the precondition explicitly rather than relying
    // on that.
    {
      const prior = results[results.length - 1];
      check(
        '#128 precondition: #127 actually fired (not silent)',
        !isSilent(prior),
        `${prior.stdout}\n${budgetDiagnostics(session, prior)}`
      );
      const result = runHook(
        'session-stop.mjs',
        {
          session_id: session,
          cwd: scratchRoot,
          hook_event_name: 'Stop',
          stop_hook_active: false
        },
        { state: taskBudgetState }
      );
      results.push(result);
      check('#128 repeat with unchanged state: silent', isSilent(result), result.stdout);
    }

    // #129 - a bystander session that wrote outside the task directory never
    // gets a budget sentence, even though the active task is now issues/98.
    {
      const bystander = 's-stop-bystander';
      recordWrite(bystander, 'app/src/lib/x.ts');
      const result = runHook(
        'session-stop.mjs',
        {
          session_id: bystander,
          cwd: scratchRoot,
          hook_event_name: 'Stop',
          stop_hook_active: false
        },
        { state: taskBudgetState }
      );
      results.push(result);
      check(
        '#129 bystander session: no KB mentioned',
        !systemMessage(result).includes('KB'),
        systemMessage(result)
      );
    }

    // #130 - the Stop hook never emits a `decision` key.
    check(
      '#130 no result carries a decision key',
      results.every(
        (r) => !(r.json && Object.prototype.hasOwnProperty.call(r.json, 'decision'))
      ),
      JSON.stringify(results.map((r) => r.json))
    );
  } finally {
    // Restore the shared state dir for every later test, and discard this
    // block's own isolated one - nothing after this point should ever read
    // from it.
    process.env.LOOT_HOOK_STATE_DIR = previousStateDir;
    fs.rmSync(taskBudgetState, { recursive: true, force: true });
  }

  // Clean up this block's own scratch so testFailOpen() sees the tree it
  // expects. issues/99/context.md is left in place (only its mtime was
  // changed above, to a fixed 2020 date); nothing from here on depends on
  // which issues/<id>/ directory activeTask() resolves to - testFailOpen()
  // feeds malformed input that every script (including session-stop.mjs)
  // must reject before ever reaching activeTask().
  fs.rmSync(path.join(scratchRoot, 'issues/98'), { recursive: true, force: true });
}

// ---------- session-state cap and writer reservation (#131-#134) ----------
// Task `hook-state-cap`: saveState() (lib.mjs) reserves the session being
// written before ranking the rest, so it always survives its own save, and
// raises the cap from 5 to MAX_SESSIONS. These cases pin that reservation,
// the recency ranking, and the exact cap - all against a private state
// directory, the same `testTaskBudget()` isolation shape, since these cases
// deliberately saturate the file and must not disturb any other block's
// sessions.

async function testStateCap() {
  const { recordWrite, getWrote, once, MAX_SESSIONS } = await import(
    pathToFileUrlHref('lib.mjs')
  );

  const capState = fs.mkdtempSync(path.join(os.tmpdir(), 'loot-hooks-cap-state-'));
  const previousStateDir = process.env.LOOT_HOOK_STATE_DIR;
  process.env.LOOT_HOOK_STATE_DIR = capState;

  function readCapState() {
    return JSON.parse(fs.readFileSync(path.join(capState, '.hook-state.json'), 'utf8'));
  }

  try {
    // #131 - the writer survives its own write at saturation: this is the
    // standalone probe (eight `other-*` writers then one writer, all inside
    // one second), run at MAX_SESSIONS scale. Under the pre-fix prune (no
    // reservation, cap 5) this is exactly the shape that silently dropped
    // `s-stop-budget` on CI (measured 2026-09-16).
    // Which `other-*` ids survive alongside the writer is unspecified under
    // a full tie (plan 4.3) and is not asserted.
    for (let i = 1; i <= MAX_SESSIONS + 8; i++) {
      recordWrite(`other-${i}`, 'app/src/lib/x.ts');
    }
    recordWrite('s-cap-writer', 'app/src/lib/x.ts');
    {
      const wrote = getWrote('s-cap-writer');
      check(
        '#131 writer survives its own write at saturation: its write is intact',
        Object.keys(wrote).length === 1 && wrote['app/src/lib/x.ts'] !== undefined,
        JSON.stringify(wrote)
      );
      const ids = Object.keys(readCapState().sessions);
      check(
        '#131 writer survives its own write at saturation: capped at MAX_SESSIONS, writer present',
        ids.length === MAX_SESSIONS && ids.includes('s-cap-writer'),
        `count=${ids.length} (MAX_SESSIONS=${MAX_SESSIONS}) ids=${JSON.stringify(ids)}`
      );
    }

    // #132 - eviction is by least-recent `at`, and the cap is exact. Seed
    // MAX_SESSIONS hand-made entries with distinct, ascending `at` (e-1
    // oldest), all far in the past; one more write must evict exactly e-1.
    {
      const sessions = {};
      for (let i = 1; i <= MAX_SESSIONS; i++) {
        sessions[`e-${i}`] = { at: 1000000 + i, seen: [], wrote: {} };
      }
      fs.writeFileSync(path.join(capState, '.hook-state.json'), JSON.stringify({ sessions }));
      recordWrite('s-cap-new', 'app/src/lib/x.ts');
      const ids = Object.keys(readCapState().sessions);
      check(
        '#132 eviction is by least-recent at, and the cap is exact',
        !ids.includes('e-1') &&
          ids.includes('e-2') &&
          ids.includes(`e-${MAX_SESSIONS}`) &&
          ids.includes('s-cap-new') &&
          ids.length === MAX_SESSIONS,
        `count=${ids.length} (MAX_SESSIONS=${MAX_SESSIONS}) ids=${JSON.stringify(ids)}`
      );
    }

    // #133 - once() keeps the writer at a tied saturation: this is the Stop
    // hook's actual dedupe path (session-stop.mjs's `once()` calls), which
    // is what really lost `s-stop-budget` on CI. Seed MAX_SESSIONS entries
    // all tied at the current second, so the writer's own save ties with
    // every one of them.
    {
      const now = Math.floor(Date.now() / 1000);
      const sessions = {};
      for (let i = 1; i <= MAX_SESSIONS; i++) {
        sessions[`t-${i}`] = { at: now, seen: [], wrote: {} };
      }
      fs.writeFileSync(path.join(capState, '.hook-state.json'), JSON.stringify({ sessions }));
      const first = once('s-cap-once', 'k');
      const second = once('s-cap-once', 'k');
      check(
        '#133 once() keeps the writer at a tied saturation: seen once, not twice',
        first === true && second === false,
        `first=${first} second=${second}`
      );
    }

    // #134 - end to end: session-stop.mjs reads the retained entry, with the
    // file still saturated by #133's tied entries. Precondition asserted
    // first (the #128 pattern): app/src/lib/x.ts is left dirty by
    // dirtyBaseline() at the end of testCommitGateAsync() and nothing
    // between there and here commits it; if that ever changes, this names
    // the precondition instead of #134 failing mutely.
    {
      const porcelain = gitSh(['status', '--porcelain']);
      check(
        '#134 precondition: app/src/lib/x.ts is dirty in the scratch tree',
        porcelain.includes('app/src/lib/x.ts'),
        porcelain
      );
      recordWrite('s-cap-stop', 'app/src/lib/x.ts');
      const result = runHook(
        'session-stop.mjs',
        {
          session_id: 's-cap-stop',
          cwd: scratchRoot,
          hook_event_name: 'Stop',
          stop_hook_active: false
        },
        { state: capState }
      );
      check(
        '#134 end to end: session-stop.mjs reads the retained entry',
        systemMessage(result).includes('app/src/lib/x.ts'),
        systemMessage(result)
      );
      check(
        '#134 end to end: no decision key',
        !(result.json && Object.prototype.hasOwnProperty.call(result.json, 'decision')),
        JSON.stringify(result.json)
      );
    }

    // #187 - saveState() writes a temp file and renames it over the state
    // file, so a concurrent reader never parses a half write and no temp
    // file is left behind.
    {
      const stateFile = path.join(capState, '.hook-state.json');
      const inodeBefore = fs.statSync(stateFile).ino;
      recordWrite('s-cap-atomic', 'app/src/lib/x.ts');
      // Only a rename replaces the file; an in-place write keeps its inode.
      const inodeAfter = fs.statSync(stateFile).ino;
      let parsed = false;
      try {
        parsed = !!readCapState().sessions['s-cap-atomic'];
      } catch {
        parsed = false;
      }
      const leftovers = fs.readdirSync(capState).filter((f) => f.endsWith('.tmp'));
      check(
        '#187 state save is a temp file renamed over the state: new inode, parses, no temp left',
        inodeAfter !== inodeBefore && parsed && leftovers.length === 0,
        `inode ${inodeBefore}->${inodeAfter} parsed=${parsed} leftovers=${JSON.stringify(leftovers)}`
      );
    }
  } finally {
    process.env.LOOT_HOOK_STATE_DIR = previousStateDir;
    fs.rmSync(capState, { recursive: true, force: true });
  }
}

// ---------- host guards: 2t, 2u, 2v (#272-#275, #281-#282) ----------

function writeScratchLock(body) {
  fs.writeFileSync(scratchLockPath(), typeof body === 'string' ? body : JSON.stringify(body));
}

function clearScratchLock() {
  fs.rmSync(scratchLockPath(), { force: true });
}

function testHostGuards() {
  // ----- 2v a hand run of gate-credit.mjs -----
  for (const [command, payload] of [
    ['node .claude/hooks/gate-credit.mjs arm check', bashPayload],
    ['node .claude/hooks/gate-credit.mjs begin check-db', bashPayload],
    ['rtk proxy node .claude/hooks/gate-credit.mjs arm check', bashPayload],
    ['node .\\.claude\\hooks\\gate-credit.mjs arm check', psPayload]
  ]) {
    const result = runHook('bash-guard.mjs', payload(command));
    check(`#272 gate credit by hand denied: ${command}`, isDeny(result), result.stdout);
    check(
      `#272 reason: ${command}`,
      denyReason(result).includes('SKIP_CHECK_GATE=1'),
      denyReason(result)
    );
  }
  for (const command of [
    'rtk grep gate-credit.mjs .claude',
    'npm run check',
    'node .claude/hooks/selftest.mjs'
  ]) {
    const result = runHook('bash-guard.mjs', bashPayload(command, { session_id: 's-credit' }));
    check(`#273 gate credit not matched: ${command}`, !isDeny(result), denyReason(result));
  }

  // ----- 2t a .env file read into the shell or the transcript -----
  for (const [command, payload] of [
    ['. .env.test.local', bashPayload],
    ['source .env', bashPayload],
    ['cat .env.test.local', bashPayload],
    ['cat supabase/.env', bashPayload],
    ['cat "./.env.test.local"', bashPayload],
    ['cat < .env', bashPayload],
    ['head -n 3 .env', bashPayload],
    ['rtk read .env.test.local', bashPayload],
    ['type .env.local', psPayload],
    ['Get-Content .env.test.local', psPayload],
    ['gc ./.env.test.local', psPayload],
    ['. ./.env.test.local', psPayload]
  ]) {
    const result = runHook('bash-guard.mjs', payload(command));
    check(`#274 .env reader denied: ${command}`, isDeny(result), result.stdout);
    check(
      `#274 reason names --env-file: ${command}`,
      denyReason(result).includes('--env-file'),
      denyReason(result)
    );
  }
  for (const command of [
    'node --env-file=.env.test.local tools/supabase/db-push.mjs --project test --yes',
    'npm run e2e',
    'git grep .env.test.local',
    'rtk grep ".env" README.md',
    'cat README.md',
    'echo .env',
    'git commit -m "never cat .env.test.local"'
  ]) {
    const result = runHook('bash-guard.mjs', bashPayload(command, { session_id: 's-env' }));
    check(`#275 not a .env reader: ${command}`, !isDeny(result), denyReason(result));
  }
  {
    const result = runHook('bash-guard.mjs', bashPayload('cat .env.restore.local'));
    check(
      '#275 the key file keeps rule 2q',
      denyReason(result).includes('backup key'),
      denyReason(result)
    );
  }

  // ----- 2u a manual local-stack command under a foreign lock -----
  const otherRoot = path.join(os.tmpdir(), 'loot-hooks-other-checkout');
  const freshLock = () => ({
    task: 'other-task',
    branch: 'main',
    root: otherRoot,
    command: 'npm run check:db',
    at: new Date().toISOString(),
    nonce: '0123456789abcdef'
  });
  const stackCommands = [
    ['npx supabase db reset --local', bashPayload],
    ['npx supabase start', bashPayload],
    ['npx supabase stop', bashPayload],
    ['node node_modules/supabase/dist/supabase.js db reset --local', bashPayload],
    ['npx.cmd supabase db reset --local', psPayload]
  ];
  const otherCommands = [
    'npx supabase status',
    'npx supabase migration new x',
    'npx supabase db push --project-ref rdjxcjkhsklhprmzxajq --dry-run'
  ];
  try {
    writeScratchLock(freshLock());
    for (const [command, payload] of stackCommands) {
      const result = runHook('bash-guard.mjs', payload(command));
      check(`#281 foreign stack lock denies: ${command}`, isDeny(result), result.stdout);
      check(
        `#281 reason names the holder: ${command}`,
        denyReason(result).includes('other-task') && denyReason(result).includes('45 minutes'),
        denyReason(result)
      );
    }
    for (const command of otherCommands) {
      const result = runHook('bash-guard.mjs', bashPayload(command, { session_id: 's-stack' }));
      check(`#282 not a local-stack command: ${command}`, !isDeny(result), denyReason(result));
    }
    writeScratchLock('process-guards 2026-09-27T09:00\n');
    {
      const result = runHook('bash-guard.mjs', bashPayload('npx supabase db reset --local'));
      check('#281 a raw lock is foreign: denies', isDeny(result), result.stdout);
      check(
        '#281 a raw lock: the reason quotes its line',
        denyReason(result).includes('process-guards 2026-09-27T09:00'),
        denyReason(result)
      );
    }
    for (const [label, body] of [
      ['a lock of this checkout', { ...freshLock(), root: scratchRoot }],
      [
        'a stale lock',
        { ...freshLock(), at: new Date(Date.now() - 46 * 60 * 1000).toISOString() }
      ],
      ['no lock', null]
    ]) {
      if (body) writeScratchLock(body);
      else clearScratchLock();
      for (const [command, payload] of stackCommands) {
        const result = runHook('bash-guard.mjs', payload(command, { session_id: 's-stack' }));
        check(`#282 ${label}: not denied: ${command}`, !isDeny(result), denyReason(result));
      }
    }
  } finally {
    clearScratchLock();
  }
}

// ---------- bash-guard.mjs: rule 2g is a subagent rule (#271) ----------

function testBackgroundCheckScope() {
  const payload = bashPayload('npm run check', {
    run_in_background: true,
    session_id: 's-bg-scope'
  });
  const sub = runHook('bash-guard.mjs', payload);
  check('#271 background check in a subagent: denies', isDeny(sub), sub.stdout);
  delete payload.agent_id;
  delete payload.agent_type;
  const main = runHook('bash-guard.mjs', payload);
  check('#271 background check in the main session: not denied', !isDeny(main), main.stdout);
  const empty = runHook('bash-guard.mjs', { ...payload, agent_id: '' });
  check('#271 an empty agent_id: not denied', !isDeny(empty), empty.stdout);
}

// ---------- check-observer.mjs: BUSY and gate credit (#283-#285) ----------

async function testCreditObserver() {
  process.env.LOOT_HOOK_ROOT = scratchRoot;
  process.env.LOOT_HOOK_STATE_DIR = scratchState;
  const { treeKey, writeCache } = await importTreeKey();
  const readJson = (file) =>
    fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
  clearCache();
  clearDbCache();

  const busyText =
    'check:db: the local stack is held by other-task (main, C:/probe), npm run check:db, since x; it is free when that run ends, or 45 minutes after it started.\ncheck:db: BUSY\nnpm error code 3\n';
  for (const response of [{ stdout: busyText, stderr: '' }, busyText]) {
    const result = runHook(
      'check-observer.mjs',
      observerPayload('PowerShell', 'npm run check:db', response)
    );
    check(
      `#283 check:db BUSY (${typeof response}): says BUSY`,
      systemMessage(result).includes('BUSY') && systemMessage(result).includes('Nothing ran'),
      systemMessage(result)
    );
    check(
      `#283 check:db BUSY (${typeof response}): no db cache`,
      !fs.existsSync(dbCacheFilePath())
    );
  }

  writeCache(treeKey(), '.check-cache.json', 'npm run check', 'exit');
  {
    const result = runHook(
      'check-observer.mjs',
      observerPayload('Bash', 'npm run check', {
        stdout: 'the output was persisted\n',
        stderr: '',
        interrupted: false
      })
    );
    check(
      '#284 unattributable check, armed by its exit: says PASS',
      systemMessage(result).includes("npm run check: PASS - armed by the check's own exit."),
      systemMessage(result)
    );
  }
  writeCache(treeKey(), '.check-db-cache.json', 'npm run check:db', 'exit');
  {
    const result = runHook(
      'check-observer.mjs',
      observerPayload('PowerShell', 'npm run check:db', { stdout: 'nothing useful\n' })
    );
    check(
      '#284 unattributable check:db, armed by its exit: says PASS',
      systemMessage(result).includes("npm run check:db: PASS - armed by the check's own exit."),
      systemMessage(result)
    );
  }
  writeCache(treeKey(), '.check-cache.json', 'npm run check', 'observer');
  {
    const result = runHook(
      'check-observer.mjs',
      observerPayload('Bash', 'npm run check', {
        stdout: 'x\n',
        stderr: '',
        interrupted: false
      })
    );
    check(
      '#284 unattributable check, cache written by the observer: not credited to an exit',
      !systemMessage(result).includes('armed by the check') &&
        systemMessage(result).includes('not armed'),
      systemMessage(result)
    );
  }
  writeCache('0000000000000000', '.check-cache.json', 'npm run check', 'exit');
  {
    const result = runHook(
      'check-observer.mjs',
      observerPayload('Bash', 'npm run check', {
        stdout: 'x\n',
        stderr: '',
        interrupted: false
      })
    );
    check(
      '#284 unattributable check, cache of another tree: not armed',
      systemMessage(result).includes('not armed'),
      systemMessage(result)
    );
  }

  const passing = { stdout: 'x\n' + COVERAGE_SUMMARY, stderr: '', interrupted: false };
  writeCache(treeKey(), '.check-cache.json', 'npm run check', 'exit');
  runHook('check-observer.mjs', observerPayload('Bash', 'npm run check', passing));
  {
    const cache = readJson(cacheFilePath());
    check(
      '#285 an attributed pass keeps the by-exit record of the same tree',
      cache && cache.key === treeKey() && cache.by === 'exit',
      JSON.stringify(cache)
    );
  }
  clearCache();
  runHook('check-observer.mjs', observerPayload('Bash', 'npm run check', passing));
  {
    const cache = readJson(cacheFilePath());
    check(
      '#285 an attributed pass with no cache writes by observer',
      cache && cache.key === treeKey() && cache.by === 'observer',
      JSON.stringify(cache)
    );
  }
  clearCache();
  clearDbCache();
}

// ---------- gate-credit.mjs (#268-#270) ----------

function runCredit(args, env = {}) {
  return spawnSync(process.execPath, [path.join(hooksDir, 'gate-credit.mjs'), ...args], {
    encoding: 'utf8',
    env: {
      ...process.env,
      LOOT_HOOK_ROOT: scratchRoot,
      LOOT_HOOK_STATE_DIR: scratchState,
      ...env
    }
  });
}

async function testGateCredit() {
  process.env.LOOT_HOOK_ROOT = scratchRoot;
  process.env.LOOT_HOOK_STATE_DIR = scratchState;
  const { treeKey } = await importTreeKey();
  const pendingPath = (name) => path.join(scratchState, `.${name}-pending.json`);
  const readJson = (file) =>
    fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
  // git cannot find a repository, so treeKey() is null in that process.
  const noGit = { GIT_DIR: path.join(scratchState, 'no-such-git-dir') };
  clearCache();
  clearDbCache();

  for (const [name, cacheFile, command] of [
    ['check', cacheFilePath(), 'npm run check'],
    ['check-db', dbCacheFilePath(), 'npm run check:db']
  ]) {
    const begin = runCredit(['begin', name]);
    check(
      `#268 ${name} begin: exit 0 and silent`,
      begin.status === 0 && !begin.stdout.trim(),
      begin.stdout + begin.stderr
    );
    check(`#268 ${name} begin: writes the pending file`, fs.existsSync(pendingPath(name)));
    const arm = runCredit(['arm', name]);
    check(`#268 ${name} arm: exit 0`, arm.status === 0, arm.stderr);
    check(
      `#268 ${name} arm: says armed`,
      arm.stdout.trim() === `gate credit: armed (${command} exited 0)`,
      arm.stdout
    );
    const cache = readJson(cacheFile);
    check(
      `#268 ${name} arm: the cache holds the current key, by exit`,
      cache && cache.key === treeKey() && cache.by === 'exit' && cache.command === command,
      JSON.stringify(cache)
    );
    check(`#268 ${name} arm: removes the pending file`, !fs.existsSync(pendingPath(name)));
  }
  {
    clearDbCache();
    const mod = await import(pathToFileUrlHref('gate-credit.mjs'));
    const printed = [];
    const write = process.stdout.write;
    process.stdout.write = (chunk) => {
      printed.push(String(chunk));
      return true;
    };
    try {
      mod.beginCredit('check-db');
      mod.armCredit('check-db');
    } finally {
      process.stdout.write = write;
    }
    check(
      '#268 beginCredit and armCredit (tests/db/run.mjs): armed',
      printed.join('') === 'gate credit: armed (npm run check:db exited 0)\n' &&
        readJson(dbCacheFilePath())?.by === 'exit',
      printed.join('')
    );
  }

  clearCache();
  {
    runCredit(['begin', 'check']);
    appendFile('app/src/lib/x.ts', '// changed during the run\n');
    const arm = runCredit(['arm', 'check']);
    check(
      '#269 a covered file changed during the run: not armed',
      arm.status === 0 &&
        arm.stdout.trim() === 'gate credit: not armed - the tree changed during the run',
      arm.stdout
    );
    check(
      '#269 a covered file changed during the run: no cache',
      !fs.existsSync(cacheFilePath())
    );
  }

  clearCache();
  clearDbCache();
  {
    fs.rmSync(pendingPath('check'), { force: true });
    const arm = runCredit(['arm', 'check']);
    check('#270 arm with no pending file: exit 0, silent', isSilent(arm), arm.stdout);
    check('#270 arm with no pending file: no cache', !fs.existsSync(cacheFilePath()));
  }
  for (const args of [['begin', 'nope'], ['arm', 'nope'], ['frob', 'check'], []]) {
    const result = runCredit(args);
    check(`#270 CLI "${args.join(' ')}": exit 0, silent`, isSilent(result), result.stdout);
  }
  check(
    '#270 an unknown name writes nothing',
    !fs.existsSync(pendingPath('nope')) && !fs.existsSync(cacheFilePath())
  );
  {
    const missing = path.join(scratchState, 'no-such-dir', 'deeper');
    const env = { LOOT_HOOK_STATE_DIR: missing };
    const begin = runCredit(['begin', 'check'], env);
    const arm = runCredit(['arm', 'check'], env);
    check(
      '#270 an unwritable state directory: exit 0, silent',
      isSilent(begin) && isSilent(arm),
      begin.stdout + arm.stdout + begin.stderr + arm.stderr
    );
    check('#270 an unwritable state directory: no cache', !fs.existsSync(missing));
  }
  for (const [label, beginEnv, armEnv] of [
    ['at the start', noGit, {}],
    ['at the end', {}, noGit]
  ]) {
    runCredit(['begin', 'check'], beginEnv);
    const arm = runCredit(['arm', 'check'], armEnv);
    check(
      `#270 a null tree key ${label}: says it could not be read`,
      arm.status === 0 &&
        arm.stdout.trim() === 'gate credit: not armed - the tree key could not be read',
      arm.stdout
    );
    check(`#270 a null tree key ${label}: no cache`, !fs.existsSync(cacheFilePath()));
  }
  // #287 - two overlapping runs: a pending file written by another run's
  // shell holds a key this run never tested, even when it equals the tree.
  {
    clearCache();
    const foreign = { key: treeKey(), at: Math.floor(Date.now() / 1000), ppid: 999999999 };
    fs.writeFileSync(pendingPath('check'), JSON.stringify(foreign));
    const arm = runCredit(['arm', 'check']);
    check(
      '#287 a pending key of another run: not armed',
      arm.status === 0 &&
        arm.stdout.trim() === 'gate credit: not armed - another run began after this one',
      arm.stdout
    );
    check('#287 a pending key of another run: no cache', !fs.existsSync(cacheFilePath()));
    check(
      '#287 a pending key of another run: the pending file stays',
      readJson(pendingPath('check'))?.ppid === 999999999
    );
    fs.rmSync(pendingPath('check'), { force: true });
  }
  // beginCredit replaces an older pending file, whatever it held.
  {
    fs.writeFileSync(pendingPath('check'), JSON.stringify({ key: 'x', ppid: 999999999 }));
    runCredit(['begin', 'check']);
    const pending = readJson(pendingPath('check'));
    check(
      '#287 begin replaces an older pending file with its own key and ppid',
      pending && pending.key === treeKey() && pending.ppid === process.pid,
      JSON.stringify(pending)
    );
    fs.rmSync(pendingPath('check'), { force: true });
  }
  clearCache();
  clearDbCache();
}

// ---------- check:fast, the task-branch gate, the main push, the CI credit (#317-#345) ----------

/** The gate-state lines of the real .claude/.gitignore: a gate file that
 * is not ignored changes the tree key it records. */
const GATE_STATE_IGNORE = [
  '.check-cache.json',
  '.check-index',
  '.check-index-*',
  '.check-db-cache.json',
  '.check-pending.json',
  '.check-db-pending.json',
  '.check-fast-pending.json',
  '.check-fast-pass.json',
  ''
].join('\n');

function fastPassPath(state = scratchState) {
  return path.join(state, '.check-fast-pass.json');
}

function clearFast() {
  clearCache();
  fs.rmSync(fastPassPath(), { force: true });
  fs.rmSync(path.join(scratchState, '.check-fast-pending.json'), { force: true });
}

async function testCheckFast() {
  process.env.LOOT_HOOK_ROOT = scratchRoot;
  process.env.LOOT_HOOK_STATE_DIR = scratchState;
  const { treeKey, writeCache, commitKey } = await importTreeKey();
  const readJson = (file) =>
    fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
  const originalBranch = gitSh(['rev-parse', '--abbrev-ref', 'HEAD']).trim();

  clearFast();
  {
    runCredit(['begin', 'check-fast']);
    const arm = runCredit(['arm', 'check-fast']);
    const record = readJson(fastPassPath());
    check(
      '#317 check:fast arms its own record by its exit',
      arm.stdout.trim() === 'gate credit: armed (npm run check:fast exited 0)' &&
        record &&
        record.key === treeKey() &&
        record.by === 'exit',
      arm.stdout + JSON.stringify(record)
    );
    check('#317 check:fast does not write the full gate', !fs.existsSync(cacheFilePath()));
  }
  clearFast();
  {
    runCredit(['begin', 'check-fast']);
    appendFile('app/src/lib/x.ts', '// changed during check:fast\n');
    const arm = runCredit(['arm', 'check-fast']);
    check(
      '#317 a covered file changed during check:fast: no record',
      arm.stdout.trim() === 'gate credit: not armed - the tree changed during the run' &&
        !fs.existsSync(fastPassPath()),
      arm.stdout
    );
  }

  // #318-#322 - rule 2e takes the check:fast record on a task branch only.
  const other = fs.mkdtempSync(path.join(os.tmpdir(), 'loot-hooks-other-'));
  gitSh(['init', '-q'], other);
  const commit = (command = 'git commit -m "chore: fast"') =>
    runHook('bash-guard.mjs', bashPayload(command, { session_id: 's-fast-gate' }));
  gitSh(['add', 'app/src/lib/x.ts']);
  try {
    gitSh(['checkout', '-q', '-B', 'claude/fast-task']);
    clearFast();
    writeCache(treeKey(), '.check-fast-pass.json', 'npm run check:fast', 'exit');
    {
      const result = commit();
      check(
        '#318 a task-branch commit passes on the check:fast record',
        isSilent(result),
        result.stdout
      );
    }
    for (const [label, command] of [
      [
        'a git -C into another checkout',
        `git -C ${other.replace(/\\/g, '/')} commit -m "chore: x"`
      ],
      ['git checkout main && git commit', 'git checkout main && git commit -m "chore: x"'],
      ['git switch main; git commit', 'git switch main; git commit -m "chore: x"'],
      [
        'a second commit after a switch to main',
        'git commit -m "chore: a"; git switch main; git commit -m "chore: b"'
      ],
      [
        'rtk git checkout main && rtk git commit',
        'rtk git checkout main && rtk git commit -m "chore: x"'
      ]
    ]) {
      const result = commit(command);
      check(
        `#319 ${label}: the check:fast record does not count`,
        isDeny(result) &&
          denyReason(result).includes('only the full gate counts') &&
          denyReason(result).includes('ci-credit.mjs'),
        denyReason(result)
      );
    }
    gitSh(['checkout', '-q', '-B', 'main']);
    {
      const result = commit();
      check(
        '#320 a commit on main is denied with only the check:fast record',
        isDeny(result) &&
          denyReason(result).includes('ci-credit.mjs') &&
          denyReason(result).includes('npm run check'),
        denyReason(result)
      );
    }
    gitSh(['checkout', '-q', '--detach']);
    {
      const result = commit();
      check('#320 a detached HEAD is denied with only the check:fast record', isDeny(result));
    }
    gitSh(['checkout', '-q', '-B', 'claude/fast-task']);
    gitSh(['symbolic-ref', 'HEAD', 'refs/heads/claude/unborn']);
    {
      const result = commit();
      check(
        '#321 an unreadable branch is denied with only the check:fast record',
        isDeny(result)
      );
    }
    gitSh(['symbolic-ref', 'HEAD', 'refs/heads/claude/fast-task']);
    clearFast();
    {
      const result = commit();
      check(
        '#322 a task-branch deny names check:fast',
        isDeny(result) && denyReason(result).includes('rtk npm run check:fast'),
        denyReason(result)
      );
    }
    writeCache(treeKey(), '.check-fast-pass.json', 'npm run check:fast', 'exit');
    appendFile('app/src/lib/x.ts', '// moved after check:fast\n');
    gitSh(['add', 'app/src/lib/x.ts']);
    {
      const result = commit();
      check('#322 a stale check:fast record is denied', isDeny(result), result.stdout);
    }
  } finally {
    gitSh(['reset', '-q']);
    fs.rmSync(other, { recursive: true, force: true });
  }

  // #323-#325 - rule 2x: a push that updates main needs the full gate's key.
  clearFast();
  try {
    const head = gitSh(['rev-parse', 'HEAD']).trim();
    const push = (command) =>
      runHook('bash-guard.mjs', bashPayload(command, { session_id: 's-main-push' }));
    for (const command of [
      'git push origin HEAD:main',
      'git push origin claude/fast-task:refs/heads/main',
      'git push origin :main',
      'git push origin --delete main',
      'rtk git push origin HEAD:main',
      'rtk proxy git push origin HEAD:main',
      'git --no-pager push origin HEAD:main',
      'git -P push origin HEAD:main',
      'git push origin HEAD:heads/main'
    ]) {
      const result = push(command);
      check(
        `#323 "${command}" from a task branch is denied without the key`,
        isDeny(result) && denyReason(result).includes('updates `main`'),
        denyReason(result)
      );
    }
    {
      // The matching refspec updates main too; rule 2r denies it as wide
      // before rule 2x, which reads it as main (mainPushSources).
      const result = push('git push origin :');
      check(
        '#323 the matching refspec "git push origin :" is denied',
        isDeny(result) && denyReason(result).includes('--all'),
        denyReason(result)
      );
    }
    {
      const result = push('git push -u origin claude/fast-task');
      check(
        '#323 a push of the task branch is not judged by 2x',
        !isDeny(result),
        denyReason(result)
      );
    }
    {
      const result = push('git push --dry-run origin HEAD:main');
      check('#323 a dry-run push to main is allowed', !isDeny(result), denyReason(result));
    }
    writeCache(commitKey(head), '.check-cache.json', 'ci run 1', 'ci');
    {
      const result = push('git push origin HEAD:main');
      check(
        '#324 "git push origin HEAD:main" with the key: allowed',
        !isDeny(result),
        denyReason(result)
      );
    }
    gitSh(['checkout', '-q', '-B', 'main']);
    {
      const result = push('git push');
      check(
        '#325 "git push" on main with the key: allowed',
        !isDeny(result),
        denyReason(result)
      );
    }
    clearCache();
    for (const command of ['git push', 'git push origin HEAD', 'rtk git push origin HEAD']) {
      const result = push(command);
      check(
        `#325 "${command}" on main without the key: denied`,
        isDeny(result) && denyReason(result).includes('ci-credit.mjs'),
        denyReason(result)
      );
    }
    // A bare push whose @{push} is origin/main updates main from a task branch.
    gitSh(['checkout', '-q', '-B', 'claude/fast-task']);
    gitSh(['update-ref', 'refs/remotes/origin/main', 'HEAD']);
    gitSh(['config', 'branch.claude/fast-task.remote', 'origin']);
    gitSh(['config', 'branch.claude/fast-task.merge', 'refs/heads/main']);
    gitSh(['config', 'push.default', 'upstream']);
    gitSh(['remote', 'add', 'origin', 'https://example.invalid/r.git']);
    try {
      const result = push('git push');
      check(
        '#325 a bare push whose @{push} is origin/main: denied without the key',
        isDeny(result) && denyReason(result).includes('updates `main`'),
        denyReason(result)
      );
    } finally {
      spawnSync('git', ['config', '--unset', 'push.default'], { cwd: scratchRoot });
      spawnSync('git', ['remote', 'remove', 'origin'], { cwd: scratchRoot });
      spawnSync('git', ['update-ref', '-d', 'refs/remotes/origin/main'], { cwd: scratchRoot });
    }
    {
      const result = push('rtk git push --force origin x');
      check('#326 the blocklist judges rtk git push --force', isDeny(result), result.stdout);
    }
  } finally {
    clearFast();
    gitSh(['checkout', '-q', originalBranch]);
    spawnSync('git', ['branch', '-q', '-D', 'claude/fast-task'], { cwd: scratchRoot });
    if (originalBranch !== 'main') {
      spawnSync('git', ['branch', '-q', '-D', 'main'], { cwd: scratchRoot });
    }
  }

  // #330 - treeKey() takes one index copy per process and deletes it after the read.
  {
    const keys = await Promise.all(
      [0, 1, 2].map(
        () =>
          new Promise((resolve) => {
            const child = spawn(
              process.execPath,
              [
                '--input-type=module',
                '-e',
                `import { treeKey } from ${JSON.stringify(pathToFileUrlHref('tree-key.mjs'))}; process.stdout.write(String(treeKey()));`
              ],
              {
                env: {
                  ...process.env,
                  LOOT_HOOK_ROOT: scratchRoot,
                  LOOT_HOOK_STATE_DIR: scratchState
                }
              }
            );
            let out = '';
            child.stdout.on('data', (d) => {
              out += d;
            });
            child.on('close', () => resolve(out));
          })
      )
    );
    check(
      '#330 three treeKey processes at once on a dirty tree give one key',
      keys.every((k) => k === treeKey() && k !== 'null'),
      keys.join(' ')
    );
    check(
      '#330 no .check-index-* copy is left behind',
      !fs.readdirSync(scratchState).some((name) => name.startsWith('.check-index-')),
      fs.readdirSync(scratchState).join(' ')
    );
  }

  // #331 - `cd <checkout> && npm run check` reads and writes that checkout's
  // records, not the session's.
  const wt = path.join(scratchRoot, '.claude', 'worktrees', 'cd-check');
  const wtState = path.join(wt, '.claude');
  const wtPosix = wt.replace(/\\/g, '/');
  gitSh(['worktree', 'add', '-q', '--detach', wt]);
  try {
    fs.mkdirSync(wtState, { recursive: true });
    fs.writeFileSync(path.join(wtState, '.gitignore'), GATE_STATE_IGNORE);
    fs.appendFileSync(path.join(wt, 'app/src/lib/x.ts'), '// worktree change\n');
    const wtKey = treeKey(wt);
    fs.writeFileSync(
      path.join(wtState, '.check-cache.json'),
      JSON.stringify({ key: wtKey, at: 1, command: 'npm run check', by: 'exit' })
    );
    {
      const result = runHook(
        'check-observer.mjs',
        observerPayload('Bash', `cd ${wtPosix} && rtk npm run check`, {
          stdout: 'the output was persisted\n',
          stderr: '',
          interrupted: false
        })
      );
      check(
        '#331 cd <checkout> && check, armed by its exit there: says PASS',
        systemMessage(result) === "npm run check: PASS - armed by the check's own exit.",
        systemMessage(result)
      );
    }
    fs.rmSync(path.join(wtState, '.check-cache.json'), { force: true });
    clearCache();
    {
      runHook(
        'check-observer.mjs',
        observerPayload('Bash', `cd ${wtPosix} && rtk npm run check`, {
          stdout: 'x\n' + COVERAGE_SUMMARY,
          stderr: '',
          interrupted: false
        })
      );
      const cache = readJson(path.join(wtState, '.check-cache.json'));
      check(
        "#331 an attributed pass after cd writes that checkout's cache only",
        cache && cache.key === wtKey && !fs.existsSync(cacheFilePath()),
        JSON.stringify(cache)
      );
    }
    const attributed = { stdout: 'x\n' + COVERAGE_SUMMARY, stderr: '', interrupted: false };
    fs.rmSync(path.join(wtState, '.check-cache.json'), { force: true });
    clearCache();
    {
      const result = runHook(
        'check-observer.mjs',
        observerPayload('Bash', 'cd /no/such/dir && rtk npm run check', attributed)
      );
      check(
        '#331 a cd to a missing directory records nothing in the session checkout',
        !fs.existsSync(cacheFilePath()) &&
          systemMessage(result).includes('nothing is recorded'),
        systemMessage(result)
      );
    }
    // Git Bash names a drive `/e/...`; on win32 the observer maps it to `E:/...`.
    const shapes = [
      [`set -o pipefail; cd ${wtPosix} && rtk npm run check`, 'pipefail then cd']
    ];
    if (process.platform === 'win32') {
      const gitBash = wtPosix.replace(/^([A-Za-z]):/, (_, d) => `/${d.toLowerCase()}`);
      shapes.push([`cd ${gitBash} && rtk npm run check`, 'a Git Bash drive path']);
    }
    for (const [command, label] of shapes) {
      fs.rmSync(path.join(wtState, '.check-cache.json'), { force: true });
      clearCache();
      runHook('check-observer.mjs', observerPayload('Bash', command, attributed));
      const cache = readJson(path.join(wtState, '.check-cache.json'));
      check(
        `#331 ${label}: writes that checkout's cache only`,
        cache && cache.key === wtKey && !fs.existsSync(cacheFilePath()),
        JSON.stringify(cache)
      );
    }
  } finally {
    spawnSync('git', ['worktree', 'remove', '--force', wt], {
      cwd: scratchRoot,
      encoding: 'utf8'
    });
    fs.rmSync(path.join(scratchRoot, '.claude'), { recursive: true, force: true });
    spawnSync('git', ['worktree', 'prune'], { cwd: scratchRoot, encoding: 'utf8' });
  }

  {
    const first = runHook(
      'bash-guard.mjs',
      bashPayload('npm run check:fast', { session_id: 's-fast' })
    );
    check(
      '#332 the check:fast reminder names its cost and the task-branch gate',
      systemMessage(first).includes('npm run check:fast') &&
        systemMessage(first).includes('600000') &&
        systemMessage(first).includes('task branch'),
      systemMessage(first)
    );
    const second = runHook(
      'bash-guard.mjs',
      bashPayload('npm run check:fast', { session_id: 's-fast' })
    );
    check(
      '#332 the check:fast reminder fires once per session',
      isSilent(second),
      second.stdout
    );
  }
  {
    const payload = bashPayload('rtk npm run check', {
      run_in_background: true,
      session_id: 's-fast-bg'
    });
    const sub = runHook('bash-guard.mjs', payload);
    check(
      '#327 rule 2g names check:fast for a subagent backgrounded check',
      isDeny(sub) && denyReason(sub).includes('rtk npm run check:fast'),
      sub.stdout
    );
  }
  for (const command of [
    'LOOT_GH_CMD=x node .claude/hooks/ci-credit.mjs abc',
    'env LOOT_HOOK_ROOT=/tmp/x node .claude/hooks/ci-credit.mjs abc',
    'export LOOT_GH_CMD=x; node .claude/hooks/ci-credit.mjs abc'
  ]) {
    const result = runHook(
      'bash-guard.mjs',
      bashPayload(command, { session_id: 's-ci-override' })
    );
    check(
      `#349 rule 2v denies a ci-credit.mjs run with an override: ${command}`,
      isDeny(result) && denyReason(result).includes('LOOT_GH_CMD'),
      denyReason(result)
    );
  }
  {
    const ps = runHook(
      'bash-guard.mjs',
      psPayload("$env:LOOT_GH_CMD = 'x'; node .claude/hooks/ci-credit.mjs abc")
    );
    check('#349 rule 2v denies the PowerShell override', isDeny(ps), JSON.stringify(ps.json));
    const plain = runHook(
      'bash-guard.mjs',
      bashPayload('node .claude/hooks/ci-credit.mjs abc', { session_id: 's-ci-plain' })
    );
    check('#349 a plain ci-credit.mjs run is allowed', !isDeny(plain), denyReason(plain));
  }
  clearFast();
}

// ---------- ci-credit.mjs (#333-#345) ----------

/** The job `name` of a `greenRun` result. */
const jobOf = (g, name) => g.jobs.find((j) => j.name === name);

/** A run and its jobs that credit `sha`; each case breaks one field. */
function greenRun(sha) {
  return {
    run: {
      path: '.github/workflows/ci.yml',
      head_repository: { full_name: 'o/r' },
      repository: { full_name: 'o/r' },
      event: 'push',
      status: 'completed',
      conclusion: 'success',
      head_sha: sha,
      head_branch: 'claude/x',
      run_attempt: 1
    },
    jobs: [
      'changes',
      'check',
      'browser (1)',
      'browser (2)',
      'browser (3)',
      'browser (4)',
      'browser (5)',
      'db',
      'e2e',
      'audit',
      'secrets',
      'site',
      'deploy-replay',
      'deploy'
    ].map((name) => ({
      name,
      status: 'completed',
      conclusion: name === 'deploy' ? 'skipped' : 'success'
    }))
  };
}

async function testCiCredit() {
  const { verifyRun, differingPaths, REQUIRED_JOBS, isE2eFree, e2eRuns } = await import(
    pathToFileUrlHref('ci-credit.mjs')
  );
  const sha = 'a'.repeat(40);
  check(
    '#333 a green run of the sha credits it',
    verifyRun(...Object.values(greenRun(sha)), sha).length === 0
  );
  check(
    '#333 REQUIRED_JOBS has thirteen jobs',
    REQUIRED_JOBS.length === 13,
    JSON.stringify(REQUIRED_JOBS)
  );
  const broken = [
    [
      'another workflow path',
      (g) => (g.run.path = '.github/workflows/backup.yml'),
      'not .github/workflows/ci.yml'
    ],
    ['a fork', (g) => (g.run.head_repository.full_name = 'fork/r'), 'head repository fork/r'],
    ['a pull request event', (g) => (g.run.event = 'pull_request'), 'pull_request'],
    ['another sha', (g) => (g.run.head_sha = 'b'.repeat(40)), 'not ' + sha],
    ['not completed', (g) => (g.run.status = 'in_progress'), 'in_progress'],
    ['not success', (g) => (g.run.conclusion = 'failure'), 'concluded failure'],
    [
      'a failed job',
      (g) => (jobOf(g, 'browser (1)').conclusion = 'failure'),
      'browser (1) concluded failure'
    ],
    ['a skipped e2e', (g) => (jobOf(g, 'e2e').conclusion = 'skipped'), 'e2e concluded skipped'],
    [
      'a skipped deploy-replay',
      (g) => (jobOf(g, 'deploy-replay').conclusion = 'skipped'),
      'deploy-replay concluded skipped'
    ],
    [
      'a missing site job',
      (g) => (g.jobs = g.jobs.filter((j) => j.name !== 'site')),
      'site is not in the run'
    ],
    [
      'a missing job',
      (g) => (g.jobs = g.jobs.filter((j) => j.name !== 'secrets')),
      'secrets is not in the run'
    ],
    [
      'a failed changes job',
      (g) => (jobOf(g, 'changes').conclusion = 'failure'),
      'changes concluded failure'
    ]
  ];
  for (const [label, breakIt, needle] of broken) {
    const g = greenRun(sha);
    breakIt(g);
    const reasons = verifyRun(g.run, g.jobs, sha);
    check(
      `#334 verifyRun refuses ${label}`,
      reasons.some((r) => r.includes(needle)),
      reasons.join('; ')
    );
  }
  // #350 - one re-run of a failed e2e on the same commit counts.
  const attempt2 = ({
    firstE2e = 'failure',
    firstCheck = 'success',
    attempt = 2,
    e2eNow = 'success'
  } = {}) => {
    const g = greenRun(sha);
    g.run.run_attempt = attempt;
    jobOf(g, 'e2e').conclusion = e2eNow;
    if (e2eNow !== 'success') g.run.conclusion = 'failure';
    const first = greenRun(sha);
    jobOf(first, 'e2e').conclusion = firstE2e;
    jobOf(first, 'check').conclusion = firstCheck;
    return verifyRun(g.run, g.jobs, sha, { firstJobs: first.jobs });
  };
  {
    const reasons = attempt2();
    check(
      '#350 attempt 2 with the failed e2e re-run green arms',
      reasons.length === 0,
      reasons.join('; ')
    );
    const cancelled = attempt2({ firstE2e: 'cancelled' });
    check(
      '#350 a cancelled e2e re-run green arms',
      cancelled.length === 0,
      cancelled.join('; ')
    );
    const timedOut = attempt2({ firstE2e: 'timed_out' });
    check('#350 a timed-out e2e re-run green arms', timedOut.length === 0, timedOut.join('; '));
    const greenFirst = attempt2({ firstE2e: 'success' });
    check(
      '#350 attempt 2 after a green e2e in attempt 1 refuses',
      greenFirst.some((r) => r.includes("attempt 1's e2e concluded success")),
      greenFirst.join('; ')
    );
    const third = attempt2({ attempt: 3 });
    check(
      '#350 a third attempt does not count',
      third.some((r) => r.includes('attempt 3')),
      third.join('; ')
    );
    const outside = attempt2({ firstCheck: 'failure' });
    check(
      '#350 a failure outside e2e in attempt 1 never arms',
      outside.some((r) => r.includes("attempt 1's check concluded failure")),
      outside.join('; ')
    );
    const again = attempt2({ e2eNow: 'failure' });
    check(
      '#350 an e2e that fails again in attempt 2 refuses',
      again.some((r) => r.includes('e2e concluded failure')),
      again.join('; ')
    );
    const g = greenRun(sha);
    g.run.run_attempt = 2;
    const blind = verifyRun(g.run, g.jobs, sha);
    check(
      '#350 attempt 2 without the jobs of attempt 1 refuses',
      blind.some((r) => r.includes('attempt 1')),
      blind.join('; ')
    );
  }
  // #351 - the path rule of a skipped e2e.
  check(
    '#351 isE2eFree: .claude/, issues/, docs/ and *.md; not docs/fixtures/ or code',
    [
      '.claude/hooks/x.mjs',
      'issues/t/plan.md',
      'docs/specs/X.md',
      'docs/a.txt',
      'README.md',
      'app/x.md'
    ].every(isE2eFree) &&
      ![
        'docs/fixtures/lists/x.json',
        'app/src/x.ts',
        '.github/workflows/ci.yml',
        'package.json',
        'tools/a.mjs',
        'supabase/migrations/x.sql'
      ].some(isE2eFree)
  );
  check(
    '#351 e2eRuns: a docs-only push of a task branch skips; main, a dispatch, code, no diff run',
    !e2eRuns({
      event: 'push',
      ref: 'refs/heads/claude/x',
      paths: ['docs/a.md', '.claude/hooks/x.mjs']
    }) &&
      e2eRuns({ event: 'push', ref: 'refs/heads/main', paths: ['docs/a.md'] }) &&
      e2eRuns({
        event: 'workflow_dispatch',
        ref: 'refs/heads/claude/x',
        paths: ['docs/a.md']
      }) &&
      e2eRuns({
        event: 'push',
        ref: 'refs/heads/claude/x',
        paths: ['docs/a.md', 'app/src/x.ts']
      }) &&
      e2eRuns({ event: 'push', ref: 'refs/heads/claude/x', paths: [] }) &&
      e2eRuns({ event: 'push', ref: 'refs/heads/claude/x', paths: null })
  );
  {
    const g = greenRun(sha);
    jobOf(g, 'e2e').conclusion = 'skipped';
    const skip = verifyRun(g.run, g.jobs, sha, { e2eSkip: true });
    const run = verifyRun(g.run, g.jobs, sha, { e2eSkip: false });
    check(
      '#351 a skipped e2e arms when the rule says skip',
      skip.length === 0,
      skip.join('; ')
    );
    check(
      '#351 a skipped e2e refuses when the rule says run',
      run.some((r) => r.includes('the path rule says it runs')),
      run.join('; ')
    );
  }
  check(
    '#335 differingPaths names each path once, sorted',
    JSON.stringify(
      differingPaths(['1 a 0\tx', '1 b 0\ty'], ['1 a 0\tx', '1 c 0\ty', '1 d 0\tz'])
    ) === JSON.stringify(['y', 'z'])
  );

  // A checkout of its own that holds the script, run from another cwd with
  // no LOOT_HOOK_ROOT: the script judges and writes the checkout of its file.
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'loot-ci-credit-'));
  const tools = fs.mkdtempSync(path.join(os.tmpdir(), 'loot-ci-credit-gh-'));
  const git = (args) => gitSh(args, fixture);
  try {
    fs.mkdirSync(path.join(fixture, '.claude', 'hooks'), { recursive: true });
    for (const name of ['ci-credit.mjs', 'tree-key.mjs', 'lib.mjs']) {
      fs.copyFileSync(path.join(hooksDir, name), path.join(fixture, '.claude', 'hooks', name));
    }
    fs.writeFileSync(path.join(fixture, '.claude', '.gitignore'), GATE_STATE_IGNORE);
    fs.mkdirSync(path.join(fixture, '.github', 'workflows'), { recursive: true });
    fs.writeFileSync(path.join(fixture, '.github', 'workflows', 'ci.yml'), 'name: check\n');
    fs.writeFileSync(path.join(fixture, 'a.txt'), 'a\n');
    git(['init', '-q']);
    git(['add', '-A']);
    gitCommit('chore: fixture', fixture);
    git(['update-ref', 'refs/remotes/origin/main', 'HEAD']);
    fs.writeFileSync(
      path.join(fixture, '.github', 'workflows', 'ci.yml'),
      'name: check\n# x\n'
    );
    git(['add', '-A']);
    gitCommit('ci: change ci.yml', fixture);
    const head = git(['rev-parse', 'HEAD']).trim();
    const specFile = path.join(tools, 'spec.json');
    const fakeGh = path.join(tools, 'gh.mjs');
    fs.writeFileSync(
      fakeGh,
      [
        "import fs from 'node:fs';",
        "const spec = JSON.parse(fs.readFileSync(process.env.LOOT_FAKE_GH, 'utf8'));",
        'const a = process.argv.slice(2);',
        "const id = a[0] === 'api' ? (/\\/runs\\/(\\d+)/.exec(a[1]) || [])[1] : null;",
        'const one = (spec.runs && spec.runs[id]) || spec;',
        "if (a[0] === 'run' && a[1] === 'list') {",
        '  process.stdout.write(JSON.stringify(spec.list));',
        "} else if (a[0] === 'run' && a[1] === 'watch') {",
        '  process.exit(0);',
        "} else if (a[0] === 'api' && a[1].includes('/attempts/1/jobs')) {",
        '  process.stdout.write(JSON.stringify({ jobs: one.firstJobs || one.jobs }));',
        "} else if (a[0] === 'api' && a[1].includes('/jobs')) {",
        '  process.stdout.write(JSON.stringify({ jobs: one.jobs }));',
        "} else if (a[0] === 'api') {",
        '  process.stdout.write(JSON.stringify(one.run));',
        '} else process.exit(3);',
        ''
      ].join('\n')
    );
    const env = {
      ...process.env,
      LOOT_GH_CMD: JSON.stringify([process.execPath, fakeGh]),
      LOOT_FAKE_GH: specFile
    };
    delete env.LOOT_HOOK_ROOT;
    delete env.LOOT_HOOK_STATE_DIR;
    const credit = (args, extraEnv = {}) =>
      spawnSync(
        process.execPath,
        [path.join(fixture, '.claude', 'hooks', 'ci-credit.mjs'), ...args],
        {
          cwd: scratchRoot,
          encoding: 'utf8',
          env: { ...env, ...extraEnv }
        }
      );
    const row = (databaseId, event, minute) => ({
      databaseId,
      event,
      createdAt: `2026-10-21T14:${minute}:00Z`
    });
    const writeSpec = (g, list = [row(42, 'push', '00')], runs = {}) =>
      fs.writeFileSync(specFile, JSON.stringify({ ...g, list, runs }));
    const cachePath = path.join(fixture, '.claude', '.check-cache.json');
    const dbPath = path.join(fixture, '.claude', '.check-db-cache.json');
    const clearFixture = () => {
      fs.rmSync(cachePath, { force: true });
      fs.rmSync(dbPath, { force: true });
    };
    {
      const keys = spawnSync(
        process.execPath,
        [
          '--input-type=module',
          '-e',
          `import { commitKey, treeKey } from ${JSON.stringify(
            pathToFileURL(path.join(fixture, '.claude', 'hooks', 'tree-key.mjs')).href
          )}; process.stdout.write(String(commitKey('HEAD') === treeKey() && treeKey() !== null));`
        ],
        { cwd: fixture, encoding: 'utf8', env }
      );
      check(
        '#336 commitKey(HEAD) equals treeKey() on a clean tree',
        keys.stdout === 'true',
        keys.stdout + keys.stderr
      );
    }
    writeSpec(greenRun(head));
    clearFixture();
    {
      const r = credit([head]);
      const cache = fs.existsSync(cachePath)
        ? JSON.parse(fs.readFileSync(cachePath, 'utf8'))
        : null;
      const db = fs.existsSync(dbPath) ? JSON.parse(fs.readFileSync(dbPath, 'utf8')) : null;
      check(
        '#337 from another cwd it arms the checkout that holds it',
        r.status === 0 &&
          r.stdout.includes(`ci credit: armed for ${head.slice(0, 12)} (run 42)`) &&
          cache?.by === 'ci' &&
          cache?.command === 'ci run 42' &&
          db?.key === cache?.key &&
          !fs.existsSync(cacheFilePath()),
        r.stdout + r.stderr
      );
      check(
        '#338 a ci.yml that differs from origin/main is accepted with the note',
        r.stdout.includes('ci credit: note - ci.yml differs from origin/main'),
        r.stdout
      );
    }
    clearFixture();
    {
      const failed = greenRun(head);
      failed.run.conclusion = 'failure';
      writeSpec(
        greenRun(head),
        [
          row(41, 'push', '00'),
          row(44, 'pull_request', '30'),
          row(43, 'workflow_dispatch', '20')
        ],
        { 41: failed }
      );
      const r = credit([head]);
      check(
        '#339 an older failed push run and a newer green dispatch run: the dispatch arms',
        r.status === 0 && r.stdout.includes('(run 43)'),
        r.stdout
      );
    }
    clearFixture();
    {
      const g = greenRun(head);
      jobOf(g, 'e2e').conclusion = 'skipped';
      writeSpec(g);
      const r = credit([head, '--run', '42']);
      check(
        '#340 a refused run exits 1, says why and writes nothing',
        r.status === 1 &&
          r.stdout.includes('e2e concluded skipped') &&
          !fs.existsSync(cachePath),
        r.stdout
      );
    }
    writeSpec(greenRun(head));
    fs.writeFileSync(path.join(fixture, 'stray.txt'), 'x\n');
    {
      const r = credit([head]);
      check(
        '#341 an untracked file refuses and names the path',
        r.status === 1 && r.stdout.includes('stray.txt') && !fs.existsSync(cachePath),
        r.stdout
      );
    }
    fs.rmSync(path.join(fixture, 'stray.txt'));
    {
      const r = credit([head], { GIT_INDEX_FILE: path.join(tools, 'no-such-index') });
      check(
        '#342 a tree key that cannot be read refuses',
        r.status === 1 && r.stdout.includes('could not be read') && !fs.existsSync(cachePath),
        r.stdout
      );
    }
    {
      const g = greenRun(head);
      g.run.status = 'in_progress';
      writeSpec(g);
      const r = credit([head, '--run', '42']);
      check(
        '#343 a run still in progress after the watch refuses',
        r.status === 1 &&
          r.stdout.includes('ci credit: waiting on run 42') &&
          r.stdout.includes('in_progress'),
        r.stdout
      );
    }
    {
      const r = credit([head], {
        LOOT_GH_CMD: JSON.stringify([path.join(tools, 'no-such-gh')])
      });
      check(
        '#344 gh that does not start refuses and names the cause',
        r.status === 1 && r.stdout.includes('gh did not start') && !fs.existsSync(cachePath),
        r.stdout
      );
    }
    for (const args of [[], [head, '--run'], [head, '--run', 'x'], [head, 'extra']]) {
      const r = credit(args);
      check(`#345 usage "${args.join(' ')}": exit 2`, r.status === 2, r.stdout);
    }
    {
      const r = credit(['no-such-ref']);
      check(
        '#345 a sha that does not resolve refuses',
        r.status === 1 && r.stdout.includes('not a commit'),
        r.stdout
      );
    }
    // #352 - the credit applies the path rule to a skipped e2e: the head
    // changed ci.yml since origin/main, so e2e runs; a docs-only commit on
    // top of a moved origin/main skips.
    clearFixture();
    {
      const g = greenRun(head);
      jobOf(g, 'e2e').conclusion = 'skipped';
      writeSpec(g);
      const r = credit([head]);
      check(
        '#352 a skipped e2e after a ci.yml change refuses',
        r.status === 1 &&
          r.stdout.includes('the path rule says it runs') &&
          !fs.existsSync(cachePath),
        r.stdout
      );
    }
    git(['update-ref', 'refs/remotes/origin/main', 'HEAD']);
    fs.mkdirSync(path.join(fixture, 'docs'), { recursive: true });
    fs.writeFileSync(path.join(fixture, 'docs', 'note.md'), '# note\n');
    git(['add', 'docs/note.md']);
    gitCommit('docs: a note', fixture);
    const docsHead = git(['rev-parse', 'HEAD']).trim();
    {
      const g = greenRun(docsHead);
      jobOf(g, 'e2e').conclusion = 'skipped';
      writeSpec(g);
      const r = credit([docsHead]);
      check(
        '#352 a skipped e2e after a docs-only change arms',
        r.status === 0 && r.stdout.includes('ci credit: armed'),
        r.stdout
      );
    }
    {
      const e2e = spawnSync(
        process.execPath,
        [path.join(fixture, '.claude', 'hooks', 'ci-credit.mjs'), '--e2e-rule'],
        {
          cwd: scratchRoot,
          encoding: 'utf8',
          env: {
            ...env,
            GITHUB_EVENT_NAME: 'push',
            GITHUB_REF: 'refs/heads/claude/x',
            GITHUB_SHA: docsHead
          }
        }
      );
      check(
        '#352 --e2e-rule says false for the docs-only push',
        e2e.stdout.trim() === 'e2e=false',
        e2e.stdout + e2e.stderr
      );
      const main = spawnSync(
        process.execPath,
        [path.join(fixture, '.claude', 'hooks', 'ci-credit.mjs'), '--e2e-rule'],
        {
          cwd: scratchRoot,
          encoding: 'utf8',
          env: {
            ...env,
            GITHUB_EVENT_NAME: 'push',
            GITHUB_REF: 'refs/heads/main',
            GITHUB_SHA: docsHead
          }
        }
      );
      check(
        '#352 --e2e-rule says true on main',
        main.stdout.trim() === 'e2e=true',
        main.stdout + main.stderr
      );
    }
    // A move from app/ into docs/ changes app/: --no-renames lists both sides.
    fs.mkdirSync(path.join(fixture, 'app'), { recursive: true });
    fs.writeFileSync(path.join(fixture, 'app', 'moved.ts'), 'export const moved = 1;\n');
    git(['add', 'app/moved.ts']);
    gitCommit('feat: a code file', fixture);
    git(['update-ref', 'refs/remotes/origin/main', 'HEAD']);
    git(['mv', 'app/moved.ts', 'docs/moved.ts']);
    gitCommit('docs: move the code file under docs/', fixture);
    const movedHead = git(['rev-parse', 'HEAD']).trim();
    {
      const rule = spawnSync(
        process.execPath,
        [path.join(fixture, '.claude', 'hooks', 'ci-credit.mjs'), '--e2e-rule'],
        {
          cwd: scratchRoot,
          encoding: 'utf8',
          env: {
            ...env,
            GITHUB_EVENT_NAME: 'push',
            GITHUB_REF: 'refs/heads/claude/x',
            GITHUB_SHA: movedHead
          }
        }
      );
      check(
        '#352 --e2e-rule says true for a move from app/ into docs/',
        rule.stdout.trim() === 'e2e=true',
        rule.stdout + rule.stderr
      );
      const g = greenRun(movedHead);
      jobOf(g, 'e2e').conclusion = 'skipped';
      writeSpec(g);
      clearFixture();
      const r = credit([movedHead]);
      check(
        '#352 a skipped e2e after a move from app/ into docs/ refuses',
        r.status === 1 &&
          r.stdout.includes('the path rule says it runs') &&
          !fs.existsSync(cachePath),
        r.stdout
      );
    }
  } finally {
    fs.rmSync(fixture, { recursive: true, force: true });
    fs.rmSync(tools, { recursive: true, force: true });
  }
}

// ---------- stack-lock.mjs (#276-#280) ----------

async function testStackLock() {
  const names = ['DHLOOT_STACK_LOCK', 'DHLOOT_TASK'];
  const saved = names.map((name) => process.env[name]);
  process.env.DHLOOT_STACK_LOCK = scratchLockPath();
  process.env.DHLOOT_TASK = 'selftest-task';
  process.env.LOOT_HOOK_ROOT = scratchRoot;
  process.env.LOOT_HOOK_STATE_DIR = scratchState;
  const lockMod = await import(pathToFileUrlHref('stack-lock.mjs'));
  const readBody = () => JSON.parse(fs.readFileSync(scratchLockPath(), 'utf8'));
  const ago = (ms) => new Date(Date.now() - ms).toISOString();
  const rawLine = 'process-guards 2026-09-27T09:00';
  try {
    clearScratchLock();
    check(
      '#276 DHLOOT_STACK_LOCK names the lock path',
      lockMod.stackLockPath() === scratchLockPath()
    );
    const first = lockMod.takeStackLock({ command: 'npm run check:db' });
    check(
      '#276 take on no file: ok, with a 16-hex nonce',
      first.ok === true && /^[0-9a-f]{16}$/.test(first.nonce),
      JSON.stringify(first)
    );
    const body = readBody();
    check(
      '#276 take on no file: the body carries every field',
      body.task === 'selftest-task' &&
        typeof body.branch === 'string' &&
        body.branch.length > 0 &&
        body.root === scratchRoot &&
        body.pid === process.pid &&
        body.host === os.hostname() &&
        body.command === 'npm run check:db' &&
        !Number.isNaN(Date.parse(body.at)) &&
        body.nonce === first.nonce,
      JSON.stringify(body)
    );

    const second = lockMod.takeStackLock({ command: 'npm run restore:drill' });
    check(
      '#277 a second take under a fresh lock with a live pid: busy',
      second.ok === false && second.lock && second.lock.holder.nonce === first.nonce,
      JSON.stringify(second)
    );
    check(
      '#277 holderText names the task, the root and the command',
      lockMod.holderText(second.lock).includes('selftest-task') &&
        lockMod.holderText(second.lock).includes(scratchRoot) &&
        lockMod.holderText(second.lock).includes('npm run check:db'),
      lockMod.holderText(second.lock)
    );

    lockMod.releaseStackLock('ffffffffffffffff');
    check('#278 a release with a wrong nonce keeps the lock', fs.existsSync(scratchLockPath()));
    lockMod.releaseStackLock(first.nonce);
    check('#278 a release with the right nonce removes it', !fs.existsSync(scratchLockPath()));

    const deadPid = spawnSync(process.execPath, ['-e', '0']).pid;
    for (const [label, write] of [
      [
        '46 minutes old',
        () => writeScratchLock({ ...body, nonce: 'a'.repeat(16), at: ago(46 * 60 * 1000) })
      ],
      [
        'a dead pid on this host',
        () => writeScratchLock({ ...body, nonce: 'a'.repeat(16), at: ago(0), pid: deadPid })
      ],
      [
        'a raw lock with an old mtime',
        () => {
          writeScratchLock(`${rawLine}\n`);
          const old = new Date(Date.now() - 46 * 60 * 1000);
          fs.utimesSync(scratchLockPath(), old, old);
        }
      ]
    ]) {
      write();
      const taken = lockMod.takeStackLock({ command: 'npm run check:db' });
      check(
        `#279 ${label}: taken over`,
        taken.ok === true && readBody().nonce === taken.nonce,
        JSON.stringify(taken)
      );
      lockMod.releaseStackLock(taken.nonce);
    }

    writeScratchLock(`${rawLine}\n`);
    const raw = lockMod.takeStackLock({ command: 'npm run check:db' });
    check('#280 a raw lock with a fresh mtime: busy', raw.ok === false, JSON.stringify(raw));
    check(
      '#280 holderText quotes the raw line',
      lockMod.holderText(raw.lock).includes(rawLine),
      lockMod.holderText(raw.lock)
    );
    check(
      '#280 a busy take leaves the raw lock unchanged',
      fs.readFileSync(scratchLockPath(), 'utf8') === `${rawLine}\n`
    );
    check('#280 a raw lock is foreign', lockMod.foreignStackLock() !== null);
    writeScratchLock({ ...body, at: ago(0) });
    check('#280 a lock of this checkout is not foreign', lockMod.foreignStackLock() === null);

    // #286 - a BUSY check:db returns before it records a pending key, so it
    // cannot replace the key of the suite that holds the lock. The BUSY path
    // returns before `docker info`.
    const pendingDb = path.join(scratchState, '.check-db-pending.json');
    fs.rmSync(pendingDb, { force: true });
    const held = {
      ...body,
      task: 'other-task',
      root: path.join(os.tmpdir(), 'loot-hooks-other-checkout'),
      pid: process.pid,
      at: ago(0),
      nonce: 'b'.repeat(16)
    };
    writeScratchLock(held);
    const busy = spawnSync(
      process.execPath,
      [path.join(hooksDir, '..', '..', 'tests', 'db', 'run.mjs')],
      {
        encoding: 'utf8',
        timeout: 30000,
        env: {
          ...process.env,
          DHLOOT_STACK_LOCK: scratchLockPath(),
          LOOT_HOOK_ROOT: scratchRoot,
          LOOT_HOOK_STATE_DIR: scratchState
        }
      }
    );
    check(
      '#286 check:db under a held lock: exit 3',
      busy.status === 3,
      busy.stdout + busy.stderr
    );
    check(
      '#286 check:db under a held lock: BUSY last, naming the holder',
      /check:db: BUSY\s*$/.test(busy.stdout) && busy.stdout.includes('other-task'),
      busy.stdout
    );
    check('#286 check:db under a held lock: no pending key', !fs.existsSync(pendingDb));
    check('#286 check:db under a held lock: the lock stays', readBody().nonce === held.nonce);
  } finally {
    clearScratchLock();
    names.forEach((name, i) => {
      if (saved[i] === undefined) Reflect.deleteProperty(process.env, name);
      else process.env[name] = saved[i];
    });
  }
}

// ---------- lib.mjs parseReviewHead: the report head and its template (#293) ----------

async function testReviewHead() {
  const { parseReviewHead } = await import(pathToFileUrlHref('lib.mjs'));
  const none = { verdict: null, reviewed: null, scope: null };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const sha = 'a'.repeat(40);
  let text = fs.readFileSync(
    path.join(hooksDir, '..', 'templates', 'review.template.md'),
    'utf8'
  );
  for (const [from, to] of [
    ['approve | fix-then-continue | replan', 'approve'],
    ['<full HEAD sha>', sha],
    ['batch <id> | plan before <id>', 'plan before B1']
  ]) {
    const next = text.replace(from, to);
    check(`#293 the template holds the placeholder: ${from}`, next !== text);
    text = next;
  }
  const filled = parseReviewHead(text);
  check(
    '#293 the filled template parses',
    same(filled, { verdict: 'approve', reviewed: sha, scope: { kind: 'plan', id: 'B1' } }),
    JSON.stringify(filled)
  );
  for (const [label, input, expected] of [
    [
      'a heading form parses as all null',
      '# Review - B1\n\n## Verdict: fix-then-continue\n',
      none
    ],
    [
      'a malformed Reviewed: line gives null',
      'Verdict: replan\nReviewed: xyz\n',
      { verdict: 'replan', reviewed: null, scope: null }
    ],
    [
      'Scope: batch B2',
      'Scope: batch B2\n',
      { verdict: null, reviewed: null, scope: { kind: 'batch', id: 'B2' } }
    ],
    ['a non-string gives all null', undefined, none],
    ['a Verdict: on line 31 is not read', `${'x\n'.repeat(30)}Verdict: approve\n`, none],
    [
      'a CRLF head and an upper-case sha',
      'Verdict: approve\r\nReviewed: ABCDEF1\r\n',
      { verdict: 'approve', reviewed: 'abcdef1', scope: null }
    ]
  ]) {
    const head = parseReviewHead(input);
    check(`#293 ${label}`, same(head, expected), JSON.stringify(head));
  }
}

// ---------- agent-guard.mjs: the plan review before an implementer (#288-#292, #305-#307) ----------

function agentPayload(subagentType, prompt) {
  return {
    session_id: 's-agent',
    cwd: scratchRoot,
    hook_event_name: 'PreToolUse',
    tool_name: 'Agent',
    tool_input: { subagent_type: subagentType, prompt, description: 'x' }
  };
}

function testAgentGuard() {
  const taskDir = path.join(scratchRoot, 'issues', 'x');
  const reset = () => fs.rmSync(taskDir, { recursive: true, force: true });
  const plan = (status) => {
    reset();
    writeFile(
      'issues/x/plan.md',
      `# Plan - x\n\n## Status\n\n- Task status: in_progress\n${status}\n## 1. Design\n\nText.\n`
    );
  };
  const review = (name, text) => writeFile(`issues/x/reviews/${name}`, text);
  const implementer = (prompt = 'TASK: x\n\nImplement the next batch.') =>
    runHook('agent-guard.mjs', agentPayload('implementer', prompt));
  try {
    // #288 silent
    plan('');
    for (const [label, result] of [
      ['no TASK line', implementer('Implement the next batch of x.')],
      ['a reviewer dispatch', runHook('agent-guard.mjs', agentPayload('reviewer', 'TASK: x'))],
      ['a planner dispatch', runHook('agent-guard.mjs', agentPayload('planner', 'TASK: x'))],
      ['a TASK: <id> placeholder', implementer('TASK: <id>\n\nImplement.')],
      ['no plan.md', implementer('TASK: no-such-task\n\nImplement.')],
      [
        'a payload without tool_input',
        runHook('agent-guard.mjs', {
          ...agentPayload('implementer', 'TASK: x'),
          tool_input: undefined
        })
      ]
    ]) {
      check(`#288 agent-guard silent: ${label}`, isSilent(result), result.stdout);
    }
    plan('- Plan review: not required (no trigger fired)\n');
    {
      const result = implementer();
      check(
        '#288 agent-guard silent: a plan review not required',
        isSilent(result),
        result.stdout
      );
    }

    // #289 deny, "declare it"
    for (const [label, write] of [
      [
        'a Status without the line (a line outside Status does not count)',
        () => {
          plan('');
          appendFile('issues/x/plan.md', '\n- Plan review: not required (no trigger fired)\n');
        }
      ],
      [
        'no Status heading and no line',
        () => {
          reset();
          writeFile('issues/x/plan.md', '# Plan - x\n\nText.\n');
        }
      ],
      ['a malformed line', () => plan('- Plan review: maybe\n')]
    ]) {
      write();
      const result = implementer();
      check(`#289 agent-guard denies: ${label}`, isDeny(result), result.stdout);
      check(
        `#289 reason: ${label}`,
        denyReason(result).includes('declares no plan review') &&
          denyReason(result).includes('docs/decisions/'),
        denyReason(result)
      );
    }

    // #290 deny, required and not approved
    const required = '- Plan review: required before B1 (trigger: a migration)\n';
    const unappliedFragments = [
      'reviews/plan-B1.md',
      'plan-B1.md: fix-then-continue',
      'Plan review findings applied: reviews/plan-B1.md',
      'dispatch tool: Agent'
    ];
    for (const [label, write, seen, fragments] of [
      ['no reviews/ directory', () => {}, 'seen: none'],
      [
        'plan-B1.md reads fix-then-continue',
        () => review('plan-B1.md', 'Verdict: fix-then-continue\n'),
        'plan-B1.md: fix-then-continue',
        unappliedFragments
      ],
      [
        'plan-B1.md has the heading form',
        () => review('plan-B1.md', '## Verdict: approve\n'),
        'plan-B1.md: (no Verdict: line)'
      ],
      [
        'only a batch report approves',
        () => review('B1.md', 'Verdict: approve\n'),
        'seen: none'
      ]
    ]) {
      plan(required);
      write();
      const result = implementer();
      check(`#290 agent-guard denies: ${label}`, isDeny(result), result.stdout);
      const expected = fragments || ['reviews/plan-B1.md', seen, '(dispatch tool: Agent)'];
      check(
        `#290 reason names the file, the seen list and the tool: ${label}`,
        expected.every((fragment) => denyReason(result).includes(fragment)),
        denyReason(result)
      );
    }

    // #291 silent, approved
    for (const [label, status, write] of [
      ['plan-B1.md approves', required, () => review('plan-B1.md', 'Verdict: approve\n')],
      [
        'a second look approves',
        required,
        () => {
          review('plan-B1.md', 'Verdict: fix-then-continue\n');
          review('plan-B1-2.md', 'Verdict: approve\n');
        }
      ],
      [
        'the template layout',
        required,
        () =>
          review(
            'plan-B1.md',
            '# Review - plan before B1 (x)\n\nVerdict: approve\nReviewed: abcdef1\nScope: plan before B1\n'
          )
      ],
      [
        'a batch id with a dot',
        '- Plan review: required before B11.1 (trigger: a migration)\n',
        () => review('plan-B11.1.md', 'Verdict: approve\n')
      ]
    ]) {
      plan(status);
      write();
      const result = implementer();
      check(`#291 agent-guard silent: ${label}`, isSilent(result), result.stdout);
    }

    // #292 two required lines, one approved
    plan(`${required}- Plan review: required before B3 (trigger: a sync protocol)\n`);
    review('plan-B1.md', 'Verdict: approve\n');
    {
      const result = implementer();
      check('#292 the unapproved second line denies', isDeny(result), result.stdout);
      check(
        '#292 the reason names plan-B3.md',
        denyReason(result).includes('reviews/plan-B3.md') &&
          !denyReason(result).includes('reviews/plan-B1.md'),
        denyReason(result)
      );
    }

    const applied = (name) => `- Plan review findings applied: reviews/${name}\n`;

    // #305 silent, the newest report approves or is an applied fix-then-continue
    for (const [label, status, write] of [
      [
        'an applied fix-then-continue',
        required + applied('plan-B1.md'),
        () => review('plan-B1.md', 'Verdict: fix-then-continue\n')
      ],
      [
        'an applied line with an issues/ prefix, backticks and trailing text',
        `${required}- Plan review findings applied: \`issues/x/reviews/plan-B1.md\` (2026-10-01, findings 1-3)\n`,
        () => review('plan-B1.md', 'Verdict: fix-then-continue\n')
      ],
      [
        "a replan's second look reads fix-then-continue and is applied",
        required + applied('plan-B1-2.md'),
        () => {
          review('plan-B1.md', 'Verdict: replan\n');
          review('plan-B1-2.md', 'Verdict: fix-then-continue\n');
        }
      ],
      [
        'the numerically newest report approves (-10 after -9)',
        required,
        () => {
          review('plan-B1-9.md', 'Verdict: replan\n');
          review('plan-B1-10.md', 'Verdict: approve\n');
        }
      ],
      [
        'a newer report without a Verdict: line is skipped',
        required + applied('plan-B1.md'),
        () => {
          review('plan-B1.md', 'Verdict: fix-then-continue\n');
          review('plan-B1-2.md', 'Draft.\n');
        }
      ],
      [
        'an applied fix-then-continue under a batch id with a dot',
        '- Plan review: required before B11.1 (trigger: a migration)\n' +
          applied('plan-B11.1.md'),
        () => review('plan-B11.1.md', 'Verdict: fix-then-continue\n')
      ]
    ]) {
      plan(status);
      write();
      const result = implementer();
      check(`#305 agent-guard silent: ${label}`, isSilent(result), result.stdout);
    }

    // #306 deny, the newest report is a replan or an unapplied fix-then-continue
    for (const [label, status, write, fragments] of [
      [
        'a replan with an applied line naming it',
        required + applied('plan-B1.md'),
        () => review('plan-B1.md', 'Verdict: replan\n'),
        ['reads "Verdict: replan"', 'second look', 'reviews/plan-B1.md', 'dispatch tool: Agent']
      ],
      [
        'an older approve does not pass a newer replan',
        required,
        () => {
          review('plan-B1.md', 'Verdict: approve\n');
          review('plan-B1-2.md', 'Verdict: replan\n');
        },
        ['reviews/plan-B1-2.md', 'replan']
      ],
      [
        'an applied line naming an older report',
        required + applied('plan-B1.md'),
        () => {
          review('plan-B1.md', 'Verdict: fix-then-continue\n');
          review('plan-B1-2.md', 'Verdict: fix-then-continue\n');
        },
        ['Plan review findings applied: reviews/plan-B1-2.md']
      ],
      [
        'an applied line outside Status does not count',
        required,
        () => {
          review('plan-B1.md', 'Verdict: fix-then-continue\n');
          appendFile('issues/x/plan.md', `\n${applied('plan-B1.md')}`);
        },
        ['findings applied']
      ],
      [
        'an applied line naming another batch',
        required + applied('plan-B3.md'),
        () => review('plan-B1.md', 'Verdict: fix-then-continue\n'),
        ['Plan review findings applied: reviews/plan-B1.md']
      ],
      [
        'an applied line with no report',
        required + applied('plan-B1.md'),
        () => {},
        ['reviews/plan-B1.md', 'Verdict: approve', 'seen: none']
      ],
      [
        'the numerically newest report is a replan (-10 after -9)',
        required,
        () => {
          review('plan-B1-9.md', 'Verdict: approve\n');
          review('plan-B1-10.md', 'Verdict: replan\n');
        },
        ['reviews/plan-B1-10.md', 'replan']
      ]
    ]) {
      plan(status);
      write();
      const result = implementer();
      check(`#306 agent-guard denies: ${label}`, isDeny(result), result.stdout);
      check(
        `#306 reason names the report and what is missing: ${label}`,
        fragments.every((fragment) => denyReason(result).includes(fragment)),
        denyReason(result)
      );
    }

    // #307 two required lines, the first an applied fix-then-continue
    const twoRequired =
      `${required}- Plan review: required before B3 (trigger: a sync protocol)\n` +
      applied('plan-B1.md');
    plan(twoRequired);
    review('plan-B1.md', 'Verdict: fix-then-continue\n');
    review('plan-B3.md', 'Verdict: approve\n');
    {
      const result = implementer();
      check(
        '#307 agent-guard silent: an applied fix-then-continue and an approve',
        isSilent(result),
        result.stdout
      );
    }
    plan(twoRequired);
    review('plan-B1.md', 'Verdict: fix-then-continue\n');
    review('plan-B3.md', 'Verdict: fix-then-continue\n');
    {
      const result = implementer();
      check('#307 the unapplied second line denies', isDeny(result), result.stdout);
      check(
        '#307 the reason names plan-B3.md only',
        denyReason(result).includes('reviews/plan-B3.md') &&
          !denyReason(result).includes('reviews/plan-B1.md'),
        denyReason(result)
      );
    }
  } finally {
    reset();
  }
}

// ---------- read-guard.mjs: the Read and Grep tools on a .env file (#300) ----------

function readPayload(toolName, toolInput) {
  return {
    session_id: 's-read',
    cwd: scratchRoot,
    hook_event_name: 'PreToolUse',
    tool_name: toolName,
    tool_input: toolInput
  };
}

function testReadGuard() {
  for (const [label, payload] of [
    ['Read .env', readPayload('Read', { file_path: path.join(scratchRoot, '.env') })],
    [
      'Read .env.test.local',
      readPayload('Read', { file_path: path.join(scratchRoot, '.env.test.local') })
    ],
    [
      'Read supabase/.env',
      readPayload('Read', { file_path: path.join(scratchRoot, 'supabase', '.env') })
    ],
    [
      'Read SUPABASE/.ENV.LOCAL',
      readPayload('Read', { file_path: path.join(scratchRoot, 'SUPABASE', '.ENV.LOCAL') })
    ],
    [
      'Read a .env file outside the repository',
      readPayload('Read', { file_path: path.join(os.tmpdir(), '.env.probe') })
    ],
    [
      'Read a backslash path',
      readPayload('Read', { file_path: 'E:\\dev\\daggerheart-loot\\.env.process-guards-probe' })
    ],
    ['Grep with a .env path', readPayload('Grep', { pattern: 'x', path: '.env.test.local' })],
    ['Grep with a .env glob', readPayload('Grep', { pattern: 'x', glob: '.env*' })]
  ]) {
    const result = runHook('read-guard.mjs', payload);
    check(`#300 read-guard denies: ${label}`, isDeny(result), result.stdout);
    check(
      `#300 reason names --env-file: ${label}`,
      denyReason(result).includes('--env-file'),
      denyReason(result)
    );
  }
  for (const [label, payload] of [
    ['Read README.md', readPayload('Read', { file_path: path.join(scratchRoot, 'README.md') })],
    [
      'Read .gitignore',
      readPayload('Read', { file_path: path.join(scratchRoot, '.gitignore') })
    ],
    [
      'Read docs/env/x.md',
      readPayload('Read', { file_path: path.join(scratchRoot, 'docs', 'env', 'x.md') })
    ],
    [
      'Read envelope.md',
      readPayload('Read', { file_path: path.join(scratchRoot, 'envelope.md') })
    ],
    [
      'Read app/src/lib/x.ts',
      readPayload('Read', { file_path: path.join(scratchRoot, 'app', 'src', 'lib', 'x.ts') })
    ],
    ['Grep by pattern', readPayload('Grep', { pattern: 'PASSWORD', path: '.' })],
    ['a Write payload', readPayload('Write', { file_path: '.env', content: 'x' })],
    ['a payload without tool_input', readPayload('Read', undefined)]
  ]) {
    const result = runHook('read-guard.mjs', payload);
    check(`#300 read-guard silent: ${label}`, isSilent(result), result.stdout);
  }
}

// ---------- the reviewer: edit-guard.mjs and bash-guard.mjs rule 2s (#294-#297) ----------

function asReviewer(payload) {
  return { ...payload, agent_type: 'reviewer' };
}

function testReviewerGuards() {
  const at = (...parts) => path.join(scratchRoot, ...parts);
  for (const [label, file, tool] of [
    ['Write a batch report', at('issues', 'x', 'reviews', 'B1.md'), 'Write'],
    ['Edit a batch report', at('issues', 'x', 'reviews', 'B1.md'), 'Edit'],
    ['MultiEdit a batch report', at('issues', 'x', 'reviews', 'B1.md'), 'MultiEdit'],
    ['Write a second plan look', at('issues', 'x', 'reviews', 'plan-B1-2.md'), 'Write']
  ]) {
    const result = runHook(
      'edit-guard.mjs',
      asReviewer(editPayload(file, { tool_name: tool }))
    );
    check(`#294 reviewer report write allowed: ${label}`, isSilent(result), result.stdout);
  }
  for (const [label, file, tool] of [
    ['the register', at('issues', 'x', 'reviews.md'), 'Write'],
    ['a plan', at('issues', 'x', 'plan.md'), 'Write'],
    ['source', at('app', 'src', 'lib', 'x.ts'), 'Write'],
    ['a non-.md file under reviews/', at('issues', 'x', 'reviews', 'notes.txt'), 'Write'],
    ['a spec', at('docs', 'specs', 'CONTRACTS.md'), 'Write'],
    ['a path outside the repository', path.join(os.tmpdir(), 'x.md'), 'Write'],
    ['NotebookEdit on a report', at('issues', 'x', 'reviews', 'B1.md'), 'NotebookEdit']
  ]) {
    const result = runHook(
      'edit-guard.mjs',
      asReviewer(editPayload(file, { tool_name: tool }))
    );
    check(`#295 reviewer write denied: ${label}`, isDeny(result), result.stdout);
    check(
      `#295 reason: ${label}`,
      denyReason(result).includes('reviews/') && denyReason(result).includes('read-only'),
      denyReason(result)
    );
  }
  for (const file of [at('issues', 'x', 'plan.md'), at('app', 'src', 'lib', 'x.ts')]) {
    const result = runHook('edit-guard.mjs', editPayload(file));
    check(
      `#295 the implementer's write is unchanged: ${file}`,
      isSilent(result),
      result.stdout
    );
  }

  // #301 A worktree session runs the main checkout's hook copy, so
  // LOOT_HOOK_ROOT stays scratchRoot while cwd is the worktree.
  const wt = at('.claude', 'worktrees', 'w');
  gitSh(['worktree', 'add', '-q', '--detach', wt]);
  try {
    const inWt = (...parts) => path.join(wt, ...parts);
    for (const [label, file, cwd, want] of [
      [
        'its own report, from the worktree',
        inWt('issues', 'x', 'reviews', 'B1.md'),
        wt,
        'allow'
      ],
      [
        'its own report, from a subdirectory',
        inWt('issues', 'x', 'reviews', 'B1.md'),
        inWt('app'),
        'allow'
      ],
      [
        'the main checkout report, from the worktree',
        at('issues', 'x', 'reviews', 'B1.md'),
        wt,
        'deny'
      ],
      [
        'the worktree report, from the main checkout',
        inWt('issues', 'x', 'reviews', 'B1.md'),
        scratchRoot,
        'allow'
      ],
      [
        'a worktree plan, from the main checkout',
        inWt('issues', 'x', 'plan.md'),
        scratchRoot,
        'deny'
      ],
      [
        'a worktree source file, from the main checkout',
        inWt('app', 'src', 'lib', 'x.ts'),
        scratchRoot,
        'deny'
      ],
      [
        'a worktree source file, from the worktree',
        inWt('app', 'src', 'lib', 'x.ts'),
        wt,
        'deny'
      ]
    ]) {
      const result = runHook('edit-guard.mjs', asReviewer(editPayload(file, { cwd })));
      const ok = want === 'allow' ? isSilent(result) : isDeny(result);
      const verdict = want === 'allow' ? 'allowed' : 'denied';
      check(`#301 reviewer in a worktree: ${label} is ${verdict}`, ok, result.stdout);
    }
    for (const [label, file] of [
      ['its own data.json', inWt('data.json')],
      ['the main checkout data.json', at('data.json')]
    ]) {
      const result = runHook('edit-guard.mjs', editPayload(file, { cwd: wt }));
      check(`#301 worktree session: ${label} is denied`, isDeny(result), result.stdout);
    }
  } finally {
    spawnSync('git', ['worktree', 'remove', '--force', wt], {
      cwd: scratchRoot,
      encoding: 'utf8'
    });
    fs.rmSync(at('.claude'), { recursive: true, force: true });
    spawnSync('git', ['worktree', 'prune'], { cwd: scratchRoot, encoding: 'utf8' });
  }

  // ----- 2s the reviewer's read-only Bash -----
  for (const [command, payload] of [
    ['git commit -m "x"', bashPayload],
    ['git add x', bashPayload],
    ['git stash', bashPayload],
    ['git checkout x', bashPayload],
    ['git push', bashPayload],
    ['rm x', bashPayload],
    ['touch x', bashPayload],
    ['mkdir y', bashPayload],
    ['cp a b', bashPayload],
    ['echo x > f', bashPayload],
    ['echo x >> f', bashPayload],
    ['echo x 2> err.log', bashPayload],
    ['sed -i s/a/b/ f', bashPayload],
    ['perl -pi -e s/a/b/ f', bashPayload],
    ['npm run check', bashPayload],
    ['npm ci', bashPayload],
    ['npx supabase db reset --local', bashPayload],
    ['rtk git commit -m "x"', bashPayload],
    ['git branch -D feature', bashPayload],
    ['git branch -d feature', bashPayload],
    ['git branch --delete feature', bashPayload],
    ['git branch -m a b', bashPayload],
    ['git tag -d v1', bashPayload],
    ['git tag --delete v1', bashPayload],
    ['prettier --write .', bashPayload],
    ['npx prettier --write .', bashPayload],
    ['npx prettier -w README.md', bashPayload],
    ['npx eslint --fix .', bashPayload],
    ['Set-Content f x', psPayload],
    ['ni f', psPayload],
    ['Out-File f', psPayload],
    ['del x', psPayload],
    ['erase x', psPayload],
    ['rd y', psPayload],
    ['copy a b', psPayload],
    ['move a b', psPayload],
    ['ren a b', psPayload],
    ['md y', psPayload]
  ]) {
    const result = runHook(
      'bash-guard.mjs',
      asReviewer(payload(command, { session_id: 's-review' }))
    );
    check(`#296 reviewer write denied: ${command}`, isDeny(result), result.stdout);
    check(
      `#296 reason: ${command}`,
      denyReason(result).includes('read-only') && denyReason(result).includes('Write tool'),
      denyReason(result)
    );
  }
  {
    // The blocklist runs first and keeps its own message.
    const result = runHook('bash-guard.mjs', asReviewer(bashPayload('git checkout -- x')));
    check(
      '#296 git checkout -- x keeps the blocklist message',
      isDeny(result) && denyReason(result).includes('overwrites working-tree changes'),
      denyReason(result)
    );
  }
  for (const [command, payload] of [
    ['git diff HEAD~1', bashPayload],
    ['git log --oneline 2>&1', bashPayload],
    ['git show HEAD:package.json', bashPayload],
    ['git status', bashPayload],
    ['git stash list', bashPayload],
    ['git branch -vv', bashPayload],
    ['git branch --contains HEAD', bashPayload],
    ['git tag -l', bashPayload],
    ['npx prettier --check .', bashPayload],
    ['rtk grep x .', bashPayload],
    ['node tests/derived.js', bashPayload],
    ['node .claude/hooks/selftest.mjs', bashPayload],
    ['npx supabase status', bashPayload],
    ['npx supabase db push --help', bashPayload],
    ['npm ls', bashPayload],
    ['npm view x', bashPayload],
    ['echo x > /dev/null', bashPayload],
    ['echo x >&2', bashPayload],
    ['cat README.md', bashPayload],
    ['sed -n 1,3p README.md', bashPayload],
    ['echo x > $null', psPayload],
    ['Get-Content README.md', psPayload]
  ]) {
    const result = runHook(
      'bash-guard.mjs',
      asReviewer(payload(command, { session_id: 's-review' }))
    );
    check(`#297 reviewer read allowed: ${command}`, !isDeny(result), denyReason(result));
  }
  for (const command of ['rm x', 'touch x', 'npm run check']) {
    const result = runHook(
      'bash-guard.mjs',
      bashPayload(command, { session_id: 's-review-impl' })
    );
    check(
      `#297 the implementer is not judged by 2s: ${command}`,
      !denyReason(result).includes('read-only'),
      denyReason(result)
    );
  }
}

// ---------- bash-guard.mjs rule 2r: a migration push after an approving review (#298) ----------

async function testMigrationPush() {
  const saved = [process.env.LOOT_HOOK_ROOT, process.env.LOOT_HOOK_STATE_DIR];
  process.env.LOOT_HOOK_ROOT = scratchRoot;
  process.env.LOOT_HOOK_STATE_DIR = scratchState;
  const { writeCache, commitKey } = await importTreeKey();
  const originalBranch = gitSh(['rev-parse', '--abbrev-ref', 'HEAD']).trim();
  const originalHead = gitSh(['rev-parse', 'HEAD']).trim();
  const reviews = path.join(scratchRoot, 'issues', 'x', 'reviews');
  const report = (name, text) => writeFile(`issues/x/reviews/${name}`, text);
  const head = (verdict, sha) => `Verdict: ${verdict}\nReviewed: ${sha}\nScope: batch B9\n`;
  const commitFile = (rel, content, message) => {
    writeFile(rel, content);
    gitSh(['add', rel]);
    gitCommit(message);
    return gitSh(['rev-parse', 'HEAD']).trim();
  };
  const tree = () => gitSh(['rev-parse', 'HEAD:supabase/migrations']).trim();
  const pushes = [
    'npm run db:push -- --project test --yes',
    'node --env-file=.env.test.local tools/supabase/db-push.mjs --project test --yes',
    'npx supabase db push --project-ref rdjxcjkhsklhprmzxajq',
    'npx supabase migration up --db-url postgresql://postgres.rdjxcjkhsklhprmzxajq:x@aws-0.pooler.supabase.com:6543/postgres',
    'node --env-file=.env.test.local tools/supabase/migrate-test.mjs'
  ];
  const run = (command, opts) =>
    runHook('bash-guard.mjs', bashPayload(command, { session_id: 's-migration-push' }), opts);
  const expectDenied = (label, ...needles) => {
    for (const command of pushes) {
      const result = run(command);
      check(`#298 ${label}: denied: ${command}`, isDeny(result), result.stdout);
      check(
        `#298 ${label}: reason: ${command}`,
        needles.every((needle) => denyReason(result).includes(needle)),
        denyReason(result)
      );
    }
  };
  const expectAllowed = (label) => {
    for (const command of pushes) {
      const result = run(command);
      check(`#298 ${label}: allowed: ${command}`, !isDeny(result), denyReason(result));
    }
  };
  // Each of `pushes` is denied with every needle and none of `absent`.
  const scriptsDenied = (title, needles, absent = []) => {
    for (const command of pushes) {
      const result = run(command);
      const reason = denyReason(result);
      check(`${title}: denied: ${command}`, isDeny(result), result.stdout);
      check(
        `${title}: reason: ${command}`,
        needles.every((needle) => reason.includes(needle)) &&
          !absent.some((needle) => reason.includes(needle)),
        reason
      );
    }
  };
  const scriptsAllowed = (title) => {
    for (const command of pushes) {
      const result = run(command);
      check(`${title}: allowed: ${command}`, !isDeny(result), denyReason(result));
    }
  };
  const migrationFile = (name) => path.join(scratchRoot, 'supabase/migrations', name);
  try {
    const c1 = commitFile(
      'supabase/migrations/20261101120000_reviewed.sql',
      'select 1;\n',
      'chore: a reviewed migration'
    );
    const treeC1 = tree();
    expectDenied('no report', treeC1.slice(0, 12), 'Verdict: approve', 'seen: none');
    {
      const result = run('npx supabase db push --project-ref rdjxcjkhsklhprmzxajq --dry-run');
      check('#298 a dry run is allowed', !isDeny(result), denyReason(result));
    }
    {
      const result = run('npm run db:push -- --project prod --yes');
      check(
        '#298 production keeps rule 2n',
        isDeny(result) &&
          denyReason(result).includes('allowlist') &&
          !denyReason(result).includes('Verdict: approve'),
        denyReason(result)
      );
    }
    report('B9.md', head('approve', c1));
    expectAllowed('an approving report on C1');
    // C2 commits the dirty README.md as it is; the soft reset below makes it
    // dirty again with the same text.
    gitSh(['add', 'README.md']);
    gitCommit('docs: C2');
    expectAllowed('C2 keeps the migrations tree');

    const c3 = commitFile(
      'supabase/migrations/20261102120000_second.sql',
      'select 2;\n',
      'chore: a second migration'
    );
    const treeC3 = tree();
    expectDenied('a changed migrations tree', treeC3.slice(0, 12));
    report('B10.md', head('fix-then-continue', c3));
    expectDenied('a fix-then-continue report', 'B10.md: fix-then-continue');
    report('B10.md', `## ${head('approve', c3)}`);
    expectDenied('a malformed head', 'B10.md: no Verdict: line');
    report('B10.md', head('approve', c3));
    expectAllowed('an approving report on C3');

    writeFile('supabase/migrations/20261103120000_new.sql', 'select 3;\n');
    expectDenied('an untracked migration', 'uncommitted');
    fs.rmSync(path.join(scratchRoot, 'supabase/migrations/20261103120000_new.sql'));
    expectAllowed('the untracked migration deleted');

    report('B10.md', head('approve', '0123456789abcdef0123456789abcdef01234567'));
    expectDenied('a Reviewed: sha that does not exist', treeC3.slice(0, 12));

    // A cloud push: CI applies a pushed branch's migrations to the test project.
    const cloud = { env: { CLAUDE_CODE_REMOTE: 'true' } };
    gitSh(['checkout', '-q', '-B', 'task-y']);
    gitSh(['update-ref', 'refs/remotes/origin/main', c1]);
    {
      const result = run('git push -u origin task-y', cloud);
      check('#298 cloud push of a new migrations tree: denied', isDeny(result), result.stdout);
      check(
        '#298 cloud push: the reason is 2r',
        denyReason(result).includes('Verdict: approve'),
        denyReason(result)
      );
    }
    {
      const result = run('git push --dry-run', cloud);
      check('#298 cloud dry-run push: allowed', !isDeny(result), denyReason(result));
    }
    {
      const result = run('git push -u origin task-y');
      check(
        '#298 a local push is judged by 2r too',
        isDeny(result) &&
          denyReason(result).includes('Verdict: approve') &&
          denyReason(result).includes('20261102120000_second.sql'),
        denyReason(result)
      );
    }
    // #359 - only a batch review approves; a plan review and a report with
    // no Scope: line approve nothing, on both paths.
    report('plan-B10.md', `Verdict: approve\nReviewed: ${c3}\nScope: plan before B10\n`);
    report('noscope.md', `Verdict: approve\nReviewed: ${c3}\n`);
    scriptsDenied('#359 a plan review or a report with no Scope: line approves nothing', [
      'plan-B10.md: approve (plan before B10; only a batch review counts)',
      'noscope.md: approve (no Scope: line; only a batch review counts)',
      '20261102120000_second.sql'
    ]);
    {
      const result = run('git push -u origin task-y');
      check(
        '#359 a plan review approves no push',
        isDeny(result) && denyReason(result).includes('plan-B10.md: approve (plan before B10'),
        denyReason(result)
      );
    }
    fs.rmSync(path.join(reviews, 'plan-B10.md'));
    fs.rmSync(path.join(reviews, 'noscope.md'));
    report('B10.md', head('approve', c3));
    {
      const result = run('git push -u origin task-y', cloud);
      check(
        '#298 cloud push with an approving report: allowed',
        !isDeny(result),
        denyReason(result)
      );
    }
    report('B10.md', head('fix-then-continue', c3));
    gitSh(['update-ref', 'refs/remotes/origin/main', c3]);
    {
      const result = run('git push -u origin task-y', cloud);
      check('#298 cloud push of the same tree: allowed', !isDeny(result), denyReason(result));
    }

    // #346 - every refspec source is judged, not HEAD; per file, a blob on
    // origin/main, on the branch's own origin ref or in an approved tree passes.
    gitSh(['checkout', '-q', '-B', 'other-x']);
    const c4 = commitFile(
      'supabase/migrations/20261105120000_other.sql',
      'select 5;\n',
      'chore: another branch migration'
    );
    gitSh(['checkout', '-q', 'task-y']);
    {
      const result = run('git push origin other-x');
      check(
        '#346 a push is judged by its refspec source, not HEAD',
        isDeny(result) && denyReason(result).includes('20261105120000_other.sql'),
        denyReason(result)
      );
    }
    {
      const result = run(`git push origin ${c4}:refs/heads/x`);
      check('#346 a sha source is judged', isDeny(result), denyReason(result));
    }
    for (const command of ['git push --all origin', 'git push --mirror origin']) {
      const result = run(command);
      check(
        `#346 "${command}" is denied`,
        isDeny(result) && denyReason(result).includes('--all'),
        denyReason(result)
      );
    }
    {
      const result = run('git push origin no-such-branch');
      check(
        '#346 a source that does not resolve is denied',
        isDeny(result) && denyReason(result).includes('does not resolve'),
        denyReason(result)
      );
    }
    {
      const result = run('git push -u origin task-y');
      check(
        '#346 a source with every file on origin/main: allowed',
        !isDeny(result),
        denyReason(result)
      );
    }
    gitSh(['update-ref', 'refs/remotes/origin/other-x', c4]);
    {
      const result = run('git push origin other-x');
      check(
        "#347 every file on the branch's own origin ref: allowed",
        !isDeny(result),
        denyReason(result)
      );
    }
    // The union tree of a merge: main's files and the other branch's file.
    gitSh(['checkout', '-q', 'task-y']);
    writeFile('supabase/migrations/20261105120000_other.sql', 'select 5;\n');
    gitSh(['add', 'supabase/migrations/20261105120000_other.sql']);
    gitCommit('chore: merge-union tree');
    {
      const result = run('git push -u origin task-y');
      check(
        "#360 a file only on another branch's origin ref denies a push",
        isDeny(result) && denyReason(result).includes('20261105120000_other.sql'),
        denyReason(result)
      );
    }
    gitSh(['update-ref', 'refs/remotes/origin/task-y', 'HEAD']);
    {
      const result = run('git push -u origin task-y');
      check(
        '#361 a push whose files are on its own origin ref: allowed',
        !isDeny(result),
        denyReason(result)
      );
    }
    // With no refspec or HEAD, the destination is the current branch's ref.
    for (const command of ['git push origin', 'git push origin HEAD']) {
      const result = run(command);
      check(
        `#361 the current branch's own origin ref counts: allowed: ${command}`,
        !isDeny(result),
        denyReason(result)
      );
    }
    const ownSha = commitFile(
      'supabase/migrations/20261106120000_own.sql',
      'select 6;\n',
      'chore: own'
    );
    {
      const result = run('git push -u origin task-y');
      check(
        '#347 a union tree with one new file: denied, the file named',
        isDeny(result) &&
          denyReason(result).includes('20261106120000_own.sql') &&
          !denyReason(result).includes('20261105120000_other.sql'),
        denyReason(result)
      );
    }

    // #363 - a push that may change migrations is judged only as one plain
    // command; in any other command a source that depends on the checkout,
    // or a file on neither origin/main nor the branch it updates, denies.
    report('B12.md', head('approve', ownSha));
    const pushCase = (command, payload = bashPayload) =>
      runHook('bash-guard.mjs', payload(command, { session_id: 's-migration-push' }));
    const posixRoot = (
      scratchPosix().includes('~') ? fs.realpathSync.native(scratchRoot) : scratchRoot
    ).replace(/\\/g, '/');
    for (const [command, payload] of [
      ['git push -u origin task-y', bashPayload],
      ['rtk git push -u origin task-y', bashPayload],
      ['git.exe push -u origin task-y', bashPayload],
      ['git --no-pager push -u origin task-y', bashPayload],
      ['git push -u origin task-y 2>&1', bashPayload],
      ['git push origin task-y > push.log', bashPayload],
      [`git -C ${posixRoot} push -u origin task-y`, bashPayload],
      ['cd sub && git push --dry-run origin task-y', bashPayload],
      ['cd sub && git push origin --delete old-x', bashPayload],
      ['cd sub && git push origin :old-x', bashPayload],
      ['git push origin ":old-x"', bashPayload],
      ['git push origin task-y:refs/heads/task-y', bashPayload],
      ['cd sub && git push origin other-x', bashPayload],
      ['git fetch origin && git push origin other-x', bashPayload],
      ['echo git push -u origin task-y', bashPayload],
      ['git push origin --delete old-x; git status', psPayload],
      ['git push origin', bashPayload],
      ['git push -o x -u origin task-y', bashPayload],
      ['git push --follow-tags -u origin task-y', bashPayload]
    ]) {
      const result = pushCase(command, payload);
      check(
        `#363 a plain push, a dry run or a delete: allowed: ${command}`,
        !isDeny(result),
        denyReason(result)
      );
    }
    const expectPushDenied = (title, command, needles, payload = bashPayload) => {
      const result = pushCase(command, payload);
      const reason = denyReason(result);
      check(
        `${title}: ${command}`,
        isDeny(result) && needles.every((needle) => reason.includes(needle)),
        reason
      );
    };
    for (const [command, payload] of [
      ['cd sub && git push -u origin task-y', bashPayload],
      ['git fetch origin && git push -u origin task-y', bashPayload],
      ['git push -u origin task-y | tee log', bashPayload],
      ['(git push -u origin task-y)', bashPayload],
      ['env -C sub git push -u origin task-y', bashPayload],
      ['sudo git push -u origin task-y', bashPayload],
      ['X=1 git push -u origin task-y', bashPayload],
      ['git -c push.default=current push -u origin task-y', bashPayload],
      ['git --git-dir=.git push -u origin task-y', bashPayload],
      ['git --work-tree=. push -u origin task-y', bashPayload],
      ['git --bare push -u origin task-y', bashPayload],
      ['git -C ~/x push -u origin task-y', bashPayload],
      ['git push -u origin "task-y"', bashPayload],
      ['git submodule foreach git push -u origin task-y', bashPayload],
      ['git --git-dir .git push -u origin task-y', bashPayload],
      ['git --work-tree . push -u origin task-y', bashPayload],
      ['git --exec-path=/x push -u origin task-y', bashPayload],
      ['Set-Location sub; git push -u origin task-y', psPayload],
      ['git push -u origin task-y; git status', psPayload],
      // An inert quoted word is read as the shell reads it: task-y is judged.
      ['git push origin "task-y":claude/x', bashPayload],
      ['/usr/bin/git push -u origin task-y', bashPayload]
    ]) {
      expectPushDenied(
        '#363 a push in a command that is not one plain push denies, approved or not',
        command,
        ['cannot tell which checkout', '20261106120000_own.sql'],
        payload
      );
    }
    for (const command of [
      'cd sub && git push',
      'git fetch origin && git push origin HEAD',
      'git push origin HEAD:refs/heads/x | tee log',
      'cd sub && git push origin @',
      'cd sub && git push origin task-y~1:refs/heads/x',
      'cd sub && git push origin task-y:HEAD',
      'git push origin "$(git rev-parse HEAD)":claude/x',
      // A refspec that the sanitizer erases, or that a substitution or
      // xargs supplies, beside a named one.
      'git push origin other-x "$(git branch --show-current)"',
      'git push origin other-x $(git branch --show-current)',
      'git push origin other-x `git branch --show-current`',
      'git push origin other-x "HEAD~0:refs/heads/claude/z"',
      'git push origin other-x "+task-y"',
      'git push origin other-x "task-y@{0}:refs/heads/claude/z"',
      'echo task-y | xargs git push origin other-x'
    ]) {
      expectPushDenied(
        '#363 a source or destination that depends on the checkout denies',
        command,
        ['depends on the checkout']
      );
    }
    expectPushDenied(
      '#363 an unknown name does not resolve',
      'cd sub && git push origin no-such-branch',
      ['does not resolve']
    );
    for (const command of ['git push origin :', 'cd sub && git push origin :']) {
      expectPushDenied('#363 the matching refspec is wide', command, ['--all']);
    }
    {
      const result = pushCase('git push origin +:');
      check('#363 the matching refspec with a force is denied', isDeny(result), result.stdout);
    }
    // Push config that sends a push where its refspecs do not say is wide.
    for (const [key, value, command] of [
      ['remote.origin.mirror', 'true', 'git push origin task-y'],
      ['remote.origin.push', 'refs/heads/*:refs/heads/*', 'git push origin task-y'],
      ['push.default', 'upstream', 'git push origin task-y'],
      ['push.default', 'upstream', 'cd sub && git push origin other-x']
    ]) {
      gitSh(['config', key, value]);
      try {
        expectPushDenied(`#363 ${key}=${value} is wide`, command, ['--all']);
      } finally {
        spawnSync('git', ['config', '--unset', key], { cwd: scratchRoot });
      }
    }
    gitSh(['config', 'push.default', 'upstream']);
    try {
      const result = pushCase('git push origin task-y:refs/heads/task-y');
      check(
        '#363 push.default=upstream leaves a refspec with a destination alone',
        !isDeny(result),
        denyReason(result)
      );
    } finally {
      spawnSync('git', ['config', '--unset', 'push.default'], { cwd: scratchRoot });
    }
    fs.rmSync(path.join(reviews, 'B12.md'));
    expectPushDenied(
      '#363 a URL remote has no destination ref',
      'git push https://example.invalid/r.git task-y',
      ['20261105120000_other.sql']
    );

    // #364 - the trade-off: a named push that adds no new file passes in any
    // command, and a bare push in a chain denies also when it changes nothing.
    gitSh(['checkout', '-q', '-B', 'clean-x', c3]);
    {
      const result = pushCase('git fetch origin && git push -u origin clean-x');
      check(
        '#364 a chained named push with every file on origin/main: allowed',
        !isDeny(result),
        denyReason(result)
      );
    }
    expectPushDenied('#364 a chained bare push denies', 'git fetch origin && git push', [
      'depends on the checkout'
    ]);
    gitSh(['checkout', '-q', 'task-y']);

    // #365 - the upstream is no base: a branch whose upstream is another
    // branch's origin ref is judged against origin/main and its own ref.
    // `git remote remove` deletes the origin refs, so finally puts them back.
    const originRefs = ['main', 'other-x', 'task-y'].map((b) => [
      `refs/remotes/origin/${b}`,
      gitSh(['rev-parse', `refs/remotes/origin/${b}`]).trim()
    ]);
    gitSh(['remote', 'add', 'origin', 'https://example.invalid/r.git']);
    try {
      gitSh(['branch', '-q', 'carry-x', c4]);
      gitSh(['config', 'branch.carry-x.remote', 'origin']);
      gitSh(['config', 'branch.carry-x.merge', 'refs/heads/other-x']);
      expectPushDenied(
        '#365 an upstream on another branch is no source',
        'git push origin carry-x',
        ['20261105120000_other.sql']
      );
      gitSh(['config', 'branch.task-y.remote', 'origin']);
      gitSh(['config', 'branch.task-y.merge', 'refs/heads/task-y']);
      {
        const result = pushCase('git push');
        const reason = denyReason(result);
        check(
          '#365 a bare push follows @{push}: its own ref covers other.sql',
          isDeny(result) &&
            reason.includes('20261106120000_own.sql') &&
            !reason.includes('20261105120000_other.sql'),
          reason
        );
      }
      report('B12.md', head('approve', ownSha));
      {
        const result = pushCase('git push');
        check(
          '#365 a bare push with an approving report: allowed',
          !isDeny(result),
          denyReason(result)
        );
      }
    } finally {
      fs.rmSync(path.join(reviews, 'B12.md'), { force: true });
      for (const key of ['branch.task-y.remote', 'branch.task-y.merge']) {
        spawnSync('git', ['config', '--unset', key], { cwd: scratchRoot });
      }
      spawnSync('git', ['remote', 'remove', 'origin'], { cwd: scratchRoot });
      for (const [ref, sha] of originRefs) gitSh(['update-ref', ref, sha]);
      spawnSync('git', ['branch', '-q', '-D', 'carry-x'], { cwd: scratchRoot });
    }

    // #353 - a script write is judged per file, and a file only on another
    // branch's origin ref is unknown to it and to a push (#360).
    scriptsDenied(
      '#353 a file only on another origin/* ref denies a script write',
      ['20261105120000_other.sql', '20261106120000_own.sql', 'git fetch origin'],
      ['20261101120000_reviewed.sql', '20261102120000_second.sql']
    );
    gitSh(['branch', 'origin/main', ownSha]);
    try {
      scriptsDenied('#353 a local branch named origin/main does not shadow the remote ref', [
        '20261106120000_own.sql'
      ]);
      const result = run('git push -u origin task-y');
      check(
        '#353 a local branch named origin/main does not shadow the remote ref for a push',
        isDeny(result) && denyReason(result).includes('20261106120000_own.sql'),
        denyReason(result)
      );
    } finally {
      gitSh(['branch', '-q', '-D', 'origin/main']);
    }

    // #354 - a merge of main: every file on origin/main allows a script
    // write with no approving report.
    report('B9.md', head('fix-then-continue', c1));
    gitSh(['update-ref', 'refs/remotes/origin/main', ownSha]);
    scriptsAllowed('#354 every file on origin/main');
    writeFile('supabase/migrations/20261107120000_dirty.sql', 'select 7;\n');
    scriptsDenied('#354 an untracked migration still denies', ['uncommitted']);
    fs.rmSync(migrationFile('20261107120000_dirty.sql'));
    writeFile('supabase/migrations/20261101120000_reviewed.sql', 'select 11;\n');
    scriptsDenied('#354 an uncommitted change to a tracked migration still denies', [
      'uncommitted'
    ]);
    writeFile('supabase/migrations/20261101120000_reviewed.sql', 'select 1;\n');

    // #357 - a write that is not one plain command denies, also when every
    // file is on origin/main: the hook cannot pin its checkout.
    const R = 'rdjxcjkhsklhprmzxajq';
    const W = 'npm run db:push -- --project test --yes';
    const expectUnpinned = (title, command, payload = bashPayload, opts = {}, needles = []) => {
      const result = runHook(
        'bash-guard.mjs',
        payload(command, { session_id: 's-migration-push' }),
        opts
      );
      const reason = denyReason(result);
      check(
        `${title}: ${command}`,
        isDeny(result) &&
          reason.includes('cannot tell which checkout') &&
          needles.every((needle) => reason.includes(needle)),
        reason
      );
    };
    const notPlain = '#357 a write that is not one plain command denies';
    for (const [command, payload] of [
      [`cd sub && ${W}`, bashPayload],
      ['npm --prefix sub run db:push -- --project test --yes', bashPayload],
      ['npm --prefix=sub run db:push -- --project test --yes', bashPayload],
      ['npm -C sub run db:push -- --project test --yes', bashPayload],
      [`npx supabase --workdir sub db push --project-ref ${R}`, bashPayload],
      [`npx supabase --workdir=sub db push --project-ref ${R}`, bashPayload],
      [
        'pushd sub; node --env-file=.env.test.local tools/supabase/db-push.mjs --project test --yes',
        bashPayload
      ],
      [
        'Set-Location sub; node --env-file=.env.test.local tools/supabase/migrate-test.mjs',
        psPayload
      ],
      ['sl sub; node --env-file=.env.test.local tools/supabase/migrate-test.mjs', psPayload],
      [`(cd sub && ${W})`, bashPayload],
      [`( cd sub && ${W} )`, bashPayload],
      [`{ cd sub; ${W}; }`, bashPayload],
      [`builtin cd sub && ${W}`, bashPayload],
      [`& { Set-Location sub; ${W} }`, psPayload],
      [`cd.. ; ${W}`, psPayload],
      ['npm run --prefix sub db:push -- --project test --yes', bashPayload],
      ['npm run db:push --prefix sub -- --project test --yes', bashPayload],
      ['npm run db:push --prefix=sub -- --project test --yes', bashPayload],
      ['npm run db:push -C sub -- --project test --yes', bashPayload],
      [`env --chdir=sub ${W}`, bashPayload],
      [`SUPABASE_WORKDIR=sub npx supabase db push --project-ref ${R}`, bashPayload],
      [`env SUPABASE_WORKDIR=sub npx supabase db push --project-ref ${R}`, bashPayload],
      [`export SUPABASE_WORKDIR=sub; npx supabase db push --project-ref ${R}`, bashPayload],
      [`$env:SUPABASE_WORKDIR='sub'; npx supabase db push --project-ref ${R}`, psPayload],
      // A prefix, a keyword, a sourced script or a script block before a cd.
      [`command cd sub && ${W}`, bashPayload],
      [`time cd sub && ${W}`, bashPayload],
      [`X=1 cd sub && ${W}`, bashPayload],
      [`CDPATH=x cd sub && ${W}`, bashPayload],
      [`eval cd sub && ${W}`, bashPayload],
      [`! cd sub; ${W}`, bashPayload],
      [`if true; then cd sub; fi; ${W}`, bashPayload],
      [`for d in sub; do cd $d; ${W}; done`, bashPayload],
      [`source x.sh; ${W}`, bashPayload],
      [`. ./x.sh; ${W}`, bashPayload],
      [`try { cd sub; ${W} } catch {}`, psPayload],
      [`Invoke-Command -ScriptBlock { Set-Location sub; ${W} }`, psPayload],
      [`. { Set-Location sub; ${W} }`, psPayload],
      [`'sub' | ForEach-Object { Set-Location $_; ${W} }`, psPayload],
      [`Set-Item env:SUPABASE_WORKDIR sub; npx supabase db push --project-ref ${R}`, psPayload],
      [
        `Set-Item -Path Env:SUPABASE_WORKDIR -Value sub; npx supabase db push --project-ref ${R}`,
        psPayload
      ],
      [`\${env:SUPABASE_WORKDIR}='sub'; npx supabase db push --project-ref ${R}`, psPayload],
      [`env --chd=sub ${W}`, bashPayload],
      [`env X=1 env --chdir=sub ${W}`, bashPayload],
      // The shell expands ~ and $VAR in a script path; the hook does not.
      [
        'node --env-file=.env.test.local ~/x/tools/supabase/db-push.mjs --project test --yes',
        bashPayload
      ],
      ['node --env-file=.env.test.local $TMP/x/tools/supabase/migrate-test.mjs', bashPayload],
      // Outside the plain shape.
      [`${W} | tee log`, bashPayload],
      [`npx supabase db push --project-ref ${R} --workdir=sub`, bashPayload],
      ['npm run db:push --userconfig x -- --project test --yes', bashPayload],
      [`node node_modules/supabase/dist/supabase.js db push --project-ref ${R}`, bashPayload]
    ]) {
      expectUnpinned(notPlain, command, payload);
    }
    // The owner's trade-off: an approved write in a chain needs its own call.
    expectUnpinned(notPlain, `git fetch origin && ${W}`, bashPayload, {}, [W]);
    // The script reads <script dir>/../../supabase/migrations, which is not
    // the checkout that git names for the script's directory.
    fs.mkdirSync(path.join(scratchRoot, 'copy', 'tools', 'supabase'), { recursive: true });
    try {
      expectUnpinned(
        notPlain,
        'node --env-file=.env.test.local copy/tools/supabase/db-push.mjs --project test --yes'
      );
    } finally {
      fs.rmSync(path.join(scratchRoot, 'copy'), { recursive: true, force: true });
    }
    // npm runs the nearest package.json and the CLI the nearest supabase/
    // above cwd, so a cwd below the toplevel is not plain; a node script path
    // still pins the checkout.
    const preview = path.join(scratchRoot, 'preview');
    fs.mkdirSync(preview, { recursive: true });
    try {
      const inPreview = (command, extra = {}) =>
        bashPayload(command, { ...extra, cwd: preview });
      for (const command of [
        W,
        `npx supabase db push --project-ref ${R}`,
        `node_modules/.bin/supabase db push --project-ref ${R}`
      ]) {
        expectUnpinned(notPlain, command, inPreview);
      }
      const result = runHook(
        'bash-guard.mjs',
        inPreview(
          'node --env-file=.env.test.local ../tools/supabase/db-push.mjs --project test --yes',
          {
            session_id: 's-migration-push'
          }
        )
      );
      check(
        '#357 a node script path pins the checkout from a subdirectory',
        !denyReason(result).includes('cannot tell which checkout'),
        denyReason(result)
      );
    } finally {
      fs.rmSync(preview, { recursive: true, force: true });
    }
    // A quote or a Bash escape inside a word splits it for the hook only.
    for (const command of [
      `npx supabase db push --project-ref ${R} --work''dir=sub`,
      `npx supabase db push --project-ref ${R} --work\\dir=sub`,
      "npm run db:push -- --project 'test' --yes",
      'node "tools/supabase/db-push.mjs" --project test --yes'
    ]) {
      expectUnpinned(notPlain, command);
    }
    // Supabase CLI 2.117.0 reads the hook's inherited SUPABASE_WORKDIR too.
    for (const command of pushes) {
      expectUnpinned(
        '#357 the hook process SUPABASE_WORKDIR denies a plain write',
        command,
        bashPayload,
        { env: { SUPABASE_WORKDIR: 'sub' } }
      );
    }
    scriptsAllowed('#357 the plain forms stay allowed');
    for (const command of [
      `rtk ${W}`,
      'npm run -s db:push -- --project test --yes',
      `git fetch origin && npx supabase db push --project-ref ${R} --dry-run`
    ]) {
      const result = run(command);
      check(
        `#357 a plain or dry-run form stays allowed: ${command}`,
        !isDeny(result),
        denyReason(result)
      );
    }
    {
      const result = run('npm -C sub run db:push -- --project prod --yes');
      check(
        '#357 npm -C takes a value, so rule 2n still reads the script',
        isDeny(result) && denyReason(result).includes('allowlist'),
        denyReason(result)
      );
    }

    // #358 - a write is found by its tokens in any segment, so a launcher
    // flag that hides the program does not hide the write.
    for (const command of [
      `env -C sub ${W}`,
      `env --chdir sub ${W}`,
      'exec npm --prefix sub run db:push -- --project test --yes',
      `npx --prefix sub supabase db push --project-ref ${R}`,
      `npm exec --prefix sub -- supabase db push --project-ref ${R}`,
      `then ${W}`,
      `do ${W}`,
      'env -C sub node tools/supabase/migrate-test.mjs',
      // Accepted: a non-reader command that names a write script denies.
      'npx eslint tools/supabase/db-push.mjs',
      // find with an action, and a git command that runs another command.
      `find . -maxdepth 0 -execdir ${W} +`,
      'find sub -maxdepth 0 -exec node {}/tools/supabase/migrate-test.mjs +',
      `find . -ok ${W} +`,
      `rtk find . -execdir ${W} +`,
      `git bisect run ${W}`,
      `git submodule foreach ${W}`,
      `git rebase -x ${W} HEAD~1`,
      `git rebase --exec ${W} HEAD~1`,
      // A global option with a separate value hides the sub-command.
      `git --git-dir .git bisect run ${W}`,
      // win32 opens a name without case.
      'node --env-file=.env.test.local copy/tools/supabase/DB-PUSH.mjs --project test --yes',
      'env -C sub node tools/supabase/Migrate-Test.mjs',
      `env -C sub npx SUPABASE db push --project-ref ${R}`,
      `cd sub && node_modules/.bin/SUPABASE db push --project-ref ${R}`
    ]) {
      expectUnpinned('#358 a write found by its tokens denies', command);
    }
    for (const [command, payload] of [
      ['git grep db-push.mjs', bashPayload],
      ['git log -S migrate-test.mjs', bashPayload],
      ['git add tools/supabase/db-push.mjs', bashPayload],
      ['rtk grep migrate-test.mjs tools', bashPayload],
      ['rtk read tools/supabase/db-push.mjs', bashPayload],
      ['cat tools/supabase/db-push.mjs', bashPayload],
      ['ls tools/supabase/db-push.mjs', bashPayload],
      ['Get-Content tools/supabase/migrate-test.mjs', psPayload],
      ['rtk proxy grep db:push .claude', bashPayload],
      ['find tools -name db-push.mjs', bashPayload],
      ['git rebase --continue', bashPayload]
    ]) {
      const result = runHook(
        'bash-guard.mjs',
        payload(command, { session_id: 's-migration-push' })
      );
      check(
        `#358 a reader that names a write script is not denied: ${command}`,
        !isDeny(result),
        denyReason(result)
      );
    }

    // #355 - a union of origin/main's files and an approved tree's files
    // allows a script write, though no single tree equals HEAD's.
    gitSh(['checkout', '-q', '-B', 'own-only', c3]);
    const ownOnly = commitFile(
      'supabase/migrations/20261106120000_own.sql',
      'select 6;\n',
      'chore: own only'
    );
    gitSh(['checkout', '-q', 'task-y']);
    gitSh(['update-ref', 'refs/remotes/origin/main', c4]);
    report('B11.md', head('approve', ownOnly));
    scriptsAllowed('#355 a union of origin/main and an approved tree');

    // #356 - a known name with a different blob, and a known blob under a
    // new name, are unknown files.
    commitFile(
      'supabase/migrations/20261105120000_other.sql',
      'select 55;\n',
      'chore: a changed body'
    );
    scriptsDenied(
      '#356 a known name with a different blob denies a script write',
      ['20261105120000_other.sql'],
      ['20261106120000_own.sql']
    );
    {
      const result = run('git push -u origin task-y');
      check(
        '#356 a known name with a different blob denies a push',
        isDeny(result) && denyReason(result).includes('20261105120000_other.sql'),
        denyReason(result)
      );
    }
    commitFile(
      'supabase/migrations/20261108120000_copy.sql',
      'select 6;\n',
      'chore: a copied body'
    );
    scriptsDenied('#356 a known blob under a new name denies a script write', [
      '20261108120000_copy.sql'
    ]);

    // #362 - a push that updates main with files unknown to origin/main
    // passes only as a plain push with a CI credit of the source's tree.
    const tip = gitSh(['rev-parse', 'HEAD']).trim();
    const mainDenied = (title, command, needles) =>
      expectPushDenied(title, command, ['20261108120000_copy.sql', ...needles]);
    mainDenied('#362 a push of main without a credit', 'git push origin HEAD:main', [
      'ci-credit.mjs'
    ]);
    writeCache(commitKey(tip), '.check-cache.json', 'ci run 1', 'ci');
    {
      const result = pushCase('git push origin HEAD:main');
      check(
        '#362 a push of main with a CI credit: allowed',
        !isDeny(result),
        denyReason(result)
      );
    }
    mainDenied(
      '#362 the credit counts for main only',
      'git push origin HEAD:refs/heads/claude/z',
      []
    );
    mainDenied(
      '#362 the credit counts only for the plain push',
      'git fetch origin && git push origin task-y:main',
      ['cannot tell which checkout']
    );
    writeCache(commitKey(tip), '.check-cache.json', 'npm run check', 'exit');
    mainDenied('#362 a local check is no credit for rule 2r', 'git push origin HEAD:main', [
      'ci-credit.mjs'
    ]);
    writeCache(commitKey(c3), '.check-cache.json', 'ci run 2', 'ci');
    mainDenied('#362 a stale credit denies', 'git push origin HEAD:main', []);
    clearCache();
  } finally {
    clearCache();
    ['LOOT_HOOK_ROOT', 'LOOT_HOOK_STATE_DIR'].forEach((name, i) => {
      if (saved[i] === undefined) Reflect.deleteProperty(process.env, name);
      else process.env[name] = saved[i];
    });
    for (const ref of [
      'refs/remotes/origin/main',
      'refs/remotes/origin/other-x',
      'refs/remotes/origin/task-y'
    ]) {
      spawnSync('git', ['update-ref', '-d', ref], { cwd: scratchRoot });
    }
    gitSh(['checkout', '-q', originalBranch]);
    for (const branch of [
      'task-y',
      'other-x',
      'own-only',
      'origin/main',
      'clean-x',
      'carry-x'
    ]) {
      spawnSync('git', ['branch', '-q', '-D', branch], { cwd: scratchRoot });
    }
    // A soft reset keeps the working tree, so the dirty baseline survives.
    gitSh(['reset', '-q', '--soft', originalHead]);
    gitSh(['reset', '-q']);
    fs.rmSync(path.join(scratchRoot, 'supabase'), { recursive: true, force: true });
    fs.rmSync(path.dirname(reviews), { recursive: true, force: true });
    dirtyBaseline();
  }
}

// ---------- worktree gates read the session's checkout (#308-#313) ----------
//
// A worktree session runs the main checkout's hook copy, so LOOT_HOOK_ROOT
// stays scratchRoot while cwd is the worktree.

async function testWorktreeGates() {
  const wt = path.join(scratchRoot, '.claude', 'worktrees', 'x');
  const wtState = path.join(wt, '.claude');
  const saved = [process.env.LOOT_HOOK_ROOT, process.env.LOOT_HOOK_STATE_DIR];
  gitSh(['worktree', 'add', '-q', '--detach', wt]);
  try {
    // The real .claude/.gitignore keeps the gate state out of the tree key.
    fs.mkdirSync(wtState, { recursive: true });
    fs.writeFileSync(path.join(wtState, '.gitignore'), GATE_STATE_IGNORE);
    fs.appendFileSync(path.join(wt, 'app/src/lib/x.ts'), '// worktree change\n');
    gitSh(['add', 'app/src/lib/x.ts'], wt);
    const { treeKey, writeCache } = await importTreeKey();
    const commit = () =>
      runHook('bash-guard.mjs', bashPayload('git commit -m "chore: wt"', { cwd: wt }));

    // The worktree's own gate-credit copy: its repoRoot() is the worktree.
    process.env.LOOT_HOOK_ROOT = wt;
    process.env.LOOT_HOOK_STATE_DIR = wtState;
    writeCache(treeKey(), '.check-cache.json', 'npm run check', 'exit');
    process.env.LOOT_HOOK_ROOT = scratchRoot;
    process.env.LOOT_HOOK_STATE_DIR = scratchState;
    clearCache();
    {
      const result = commit();
      check('#308 a worktree pass arms a worktree commit', isSilent(result), result.stdout);
    }

    fs.rmSync(path.join(wtState, '.check-cache.json'), { force: true });
    writeCache(treeKey(), '.check-cache.json', 'npm run check', 'exit');
    {
      const result = commit();
      check(
        '#309 a pass recorded only in the main checkout does not arm a worktree commit',
        isDeny(result) && denyReason(result).includes('has not passed for this working tree'),
        result.stdout
      );
    }
    clearCache();
    {
      const response = { stdout: 'x\n' + COVERAGE_SUMMARY, stderr: '', interrupted: false };
      runHook('check-observer.mjs', {
        ...observerPayload('Bash', 'npm run check', response),
        cwd: wt
      });
      const file = path.join(wtState, '.check-cache.json');
      const cache = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
      check(
        "#311 an attributed PASS in a worktree writes the worktree's cache",
        cache && cache.key === treeKey(wt) && !fs.existsSync(cacheFilePath()),
        JSON.stringify(cache)
      );
    }
    gitSh(['reset', '-q'], wt);

    try {
      writeScratchLock({
        task: 'wt-task',
        branch: 'main',
        root: wt,
        command: 'npm run check:db',
        at: new Date().toISOString(),
        nonce: '0123456789abcdef'
      });
      const reset = (cwd) =>
        runHook('bash-guard.mjs', bashPayload('npx supabase db reset --local', { cwd }));
      const own = reset(wt);
      check("#312 rule 2u: the worktree's own lock allows it", !isDeny(own), denyReason(own));
      const main = reset(scratchRoot);
      check('#312 rule 2u: the worktree lock is foreign to the main checkout', isDeny(main));
    } finally {
      clearScratchLock();
    }

    fs.mkdirSync(path.join(wt, 'supabase', 'migrations'), { recursive: true });
    fs.writeFileSync(path.join(wt, 'supabase/migrations/20261104120000_wt.sql'), 'select 4;\n');
    gitSh(['add', 'supabase/migrations/20261104120000_wt.sql'], wt);
    gitCommit('chore: a worktree migration', wt);
    const reviewed = gitSh(['rev-parse', 'HEAD'], wt).trim();
    const push = () =>
      runHook(
        'bash-guard.mjs',
        bashPayload('npx supabase db push --project-ref rdjxcjkhsklhprmzxajq', { cwd: wt })
      );
    {
      const result = push();
      check(
        '#310 setup: no worktree report denies the push',
        isDeny(result) && denyReason(result).includes('seen: none'),
        denyReason(result)
      );
    }
    // A script named by path in another checkout pushes that checkout's
    // migrations, so that checkout's tree and reports decide.
    fs.mkdirSync(path.join(wt, 'tools', 'supabase'), { recursive: true });
    const siblingPush = () =>
      runHook(
        'bash-guard.mjs',
        bashPayload(
          `node --env-file=.env.test.local ${wt.replace(/\\/g, '/')}/tools/supabase/db-push.mjs --project test --yes`
        )
      );
    {
      const result = siblingPush();
      check(
        "#348 a sibling checkout's db-push.mjs is judged against that checkout",
        isDeny(result) && denyReason(result).includes('seen: none'),
        denyReason(result)
      );
    }
    fs.mkdirSync(path.join(wt, 'issues', 'x', 'reviews'), { recursive: true });
    fs.writeFileSync(
      path.join(wt, 'issues', 'x', 'reviews', 'B9.md'),
      `Verdict: approve\nReviewed: ${reviewed}\nScope: batch B9\n`
    );
    {
      const result = push();
      check(
        "#310 rule 2r finds a report in the worktree's issues/",
        !isDeny(result),
        denyReason(result)
      );
    }
    {
      const result = siblingPush();
      check(
        "#348 the sibling checkout's own report approves it",
        !isDeny(result),
        denyReason(result)
      );
    }
  } finally {
    ['LOOT_HOOK_ROOT', 'LOOT_HOOK_STATE_DIR'].forEach((name, i) => {
      if (saved[i] === undefined) Reflect.deleteProperty(process.env, name);
      else process.env[name] = saved[i];
    });
    clearCache();
    spawnSync('git', ['worktree', 'remove', '--force', wt], {
      cwd: scratchRoot,
      encoding: 'utf8'
    });
    fs.rmSync(path.join(scratchRoot, '.claude'), { recursive: true, force: true });
    spawnSync('git', ['worktree', 'prune'], { cwd: scratchRoot, encoding: 'utf8' });
  }

  // Only a `.git` file marks a checkout: an empty nested `.git` directory
  // made the commit gate and gitleaks fail open.
  const sub = path.join(scratchRoot, 'sub');
  fs.mkdirSync(path.join(sub, '.git'), { recursive: true });
  gitSh(['add', 'app/src/lib/x.ts']);
  clearCache();
  try {
    const result = runHook(
      'bash-guard.mjs',
      bashPayload('git commit -m "chore: sub"', { cwd: sub })
    );
    check(
      '#313 an empty nested .git directory does not open the commit gate',
      isDeny(result) && denyReason(result).includes('has not passed for this working tree'),
      result.stdout
    );
  } finally {
    gitSh(['reset', '-q']);
    fs.rmSync(sub, { recursive: true, force: true });
  }
}

// ---------- settings.json names each hook by the project dir (#366) ----------

// A relative hook path resolves against the session's cwd: after a persisted
// `cd app` node exited 1 (MODULE_NOT_FOUND), which Claude Code reads as a
// non-blocking error, so every guard was silent (.claude/README.md, "Hooks").
function testSettingsHookPaths() {
  const settings = JSON.parse(
    fs.readFileSync(path.join(hooksDir, '..', 'settings.json'), 'utf8')
  );
  const commands = [];
  for (const groups of Object.values(settings.hooks || {})) {
    for (const group of groups) {
      for (const hook of group.hooks || []) commands.push(hook.command);
    }
  }
  check(
    '#366 settings.json: eight hook commands',
    commands.length === 8,
    String(commands.length)
  );
  const shape = /^node "\$\{CLAUDE_PROJECT_DIR\}\/\.claude\/hooks\/[a-z-]+\.mjs"$/;
  for (const command of commands) {
    check(`#366 settings.json: ${command} names the project dir`, shape.test(command));
  }
  const guard = commands.find((c) => c.includes('/bash-guard.mjs'));
  check('#366 settings.json: bash-guard.mjs is wired', Boolean(guard));
  if (!guard) return;
  // Replaced here, not by the shell: Windows `shell: true` is cmd.exe, which
  // does not expand `${...}`.
  const repoRoot = path.resolve(hooksDir, '..', '..');
  const result = spawnSync(
    guard.replace('${CLAUDE_PROJECT_DIR}', repoRoot.replace(/\\/g, '/')),
    {
      shell: true,
      cwd: path.join(repoRoot, 'app'),
      input: JSON.stringify(bashPayload('git status | head -1')),
      encoding: 'utf8',
      env: {
        ...process.env,
        CLAUDE_CODE_REMOTE: '',
        LOOT_HOOK_ROOT: scratchRoot,
        LOOT_HOOK_STATE_DIR: scratchState,
        DHLOOT_STACK_LOCK: scratchLockPath()
      }
    }
  );
  let json;
  try {
    json = JSON.parse((result.stdout || '').trim() || '{}');
  } catch {
    json = { __parseError: true };
  }
  check(
    '#366 bash-guard from app/: exit 0',
    result.status === 0,
    `status=${result.status} stderr=${result.stderr}`
  );
  check('#366 bash-guard from app/: denies by rule 2w', isDeny({ json }), result.stdout);
}

// ---------- fail-open contract, all twelve scripts (#56-58) ----------

function testFailOpen() {
  const stdins = [
    ['#56 empty stdin', undefined],
    ['#57 {} stdin', {}],
    ['#58 not-json stdin', '__RAW__not json']
  ];
  for (const script of ALL_SCRIPTS) {
    for (const [label, payload] of stdins) {
      const hookPath = path.join(hooksDir, script);
      const input =
        payload === '__RAW__not json'
          ? 'not json'
          : payload === undefined
            ? ''
            : JSON.stringify(payload);
      const result = spawnSync(process.execPath, [hookPath], {
        input,
        encoding: 'utf8',
        env: { ...process.env, LOOT_HOOK_ROOT: scratchRoot, LOOT_HOOK_STATE_DIR: scratchState }
      });
      check(
        `${script} ${label}: exit 0`,
        result.status === 0,
        `status=${result.status} stderr=${result.stderr}`
      );
      // session-start.mjs is the one deliberate exception: its report comes
      // entirely from git and the issues/ scan, never from the hook's own
      // stdin payload, so it still speaks on malformed input as long as the
      // scratch repo itself is readable. The fail-open contract it owes is
      // "never crash, never touch anything on bad input" - proven here by
      // exit 0 and, when it does speak, well-formed JSON - not silence.
      if (script === 'session-start.mjs') {
        const trimmed = (result.stdout || '').trim();
        const parses =
          !trimmed ||
          (() => {
            try {
              JSON.parse(trimmed);
              return true;
            } catch {
              return false;
            }
          })();
        check(`${script} ${label}: well-formed or silent`, parses, result.stdout);
      } else {
        check(`${script} ${label}: no stdout`, !(result.stdout || '').trim(), result.stdout);
      }
    }
  }
}

// ---------- run ----------

async function main() {
  if (!gitAvailable()) {
    console.log('.claude/hooks/selftest.mjs: skipped (git is not on PATH)');
    return;
  }
  setupScratch();
  try {
    testBashDenyCases();
    testBashSilentCases();
    testOrphanPlan();
    testBlanketStaging();
    testCommitAttribution();
    await testCommitGateAsync();
    await testWorktreeTreeKey();
    await testIndexRows();
    await testPersistenceGuards();
    testHostGuards();
    testReviewerGuards();
    await testMigrationPush();
    await testWorktreeGates();
    testLongCheck();
    testBackgroundCheck();
    testBackgroundCheckScope();
    testBlindCheck();
    testRtkReaders();
    testRtkPipe();
    testEditGuard();
    testEditFollowup();
    await testReviewHead();
    testAgentGuard();
    testReadGuard();
    await testCheckObserver();
    await testCheckDbObserver();
    await testCreditObserver();
    await testGateCredit();
    await testCheckFast();
    await testCiCredit();
    await testStackLock();
    await testPathKeyPortability();
    testSessionStart();
    await testSessionStop();
    await testTaskBudget();
    await testStateCap();
    testSettingsHookPaths();
    testFailOpen();
  } finally {
    teardownScratch();
  }

  if (fail > 0) {
    console.error(`\n.claude/hooks/selftest.mjs: ${pass} passed, ${fail} FAILED\n`);
    for (const f of failures) console.error(`  - ${f}`);
    process.exit(1);
  }
  console.log(`.claude/hooks/selftest.mjs: ${pass} passed, 0 failed`);
}

async function testCommitGateAsync() {
  clearCache();

  gitSh(['add', 'app/src/lib/x.ts']);
  {
    const result = runHook('bash-guard.mjs', bashPayload('git commit -m "chore: x"'));
    check('#17 gate: denies', isDeny(result));
    check(
      '#17 gate: reason',
      denyReason(result).includes('has not passed for this working tree'),
      denyReason(result)
    );
  }

  process.env.LOOT_HOOK_ROOT = scratchRoot;
  process.env.LOOT_HOOK_STATE_DIR = scratchState;
  const { treeKey, writeCache } = await importTreeKey();
  const key = treeKey();
  check('#27 setup: tree key computed', typeof key === 'string' && key.length > 0, String(key));
  writeCache(key);
  {
    const result = runHook('bash-guard.mjs', bashPayload('git commit -m "chore: x"'));
    check('#27 gate: silent once cached', isSilent(result), result.stdout);
  }

  // #27a - the gate's most important safety property: a cache that was
  // valid a moment ago must stop counting the instant the tree moves.
  appendFile('app/src/lib/x.ts', '// moved since the cached run\n');
  {
    const result = runHook('bash-guard.mjs', bashPayload('git commit -m "chore: x"'));
    check('#27a gate: stale cache denies', isDeny(result), JSON.stringify(result.json));
    check(
      '#27a gate: stale cache reason',
      denyReason(result).includes('has not passed for this working tree'),
      denyReason(result)
    );
  }

  clearCache();
  gitSh(['reset']);
  appendFile('issues/orphan-demo/plan.md', '\nmore plan\n');
  gitSh(['add', 'issues/orphan-demo/plan.md']);
  {
    const result = runHook('bash-guard.mjs', bashPayload('git commit -m "docs: plan"'));
    check('#26 gate: exempt path silent', isSilent(result), result.stdout);
  }

  // #27b - TL2: appending to an exempt path (a handoff) after the cache is
  // armed must not disarm it for a commit that only touches covered files -
  // tree-key.mjs's fingerprint now drops isExempt() rows before hashing, so
  // writing a handoff mid-batch can no longer redden an already-passing gate.
  gitSh(['reset']);
  clearCache();
  {
    const key2 = treeKey();
    writeCache(key2);
    appendFile('issues/orphan-demo/handoff.md', '\nmore handoff\n');
    gitSh(['add', 'app/src/lib/x.ts']);
    const result = runHook('bash-guard.mjs', bashPayload('git commit -m "chore: x"'));
    check(
      '#27b gate: appending to an exempt handoff does not disarm an armed cache',
      isSilent(result),
      result.stdout
    );
    gitSh(['reset']);
  }

  gitSh(['reset']);
  clearCache();
  gitSh(['add', 'app/src/lib/x.ts']);
  {
    const result = runHook(
      'bash-guard.mjs',
      bashPayload('SKIP_CHECK_GATE=1 git commit -m "chore: x"')
    );
    check('#28 gate bypass: not denied', !isDeny(result));
    check(
      '#28 gate bypass: message',
      systemMessage(result).includes('bypassed'),
      systemMessage(result)
    );
  }

  // #28a - the bypass is an env prefix, not a word. Talking about it in a
  // commit message used to be enough to skip the gate.
  {
    const result = runHook(
      'bash-guard.mjs',
      bashPayload('git commit -m "feat: add SKIP_CHECK_GATE=1 support"')
    );
    check('#28a prose bypass: still denies', isDeny(result), JSON.stringify(result.json));
  }

  // #59 - `git commit -am` must reach the gate, not just the blanket-stage
  // rule. Proven on a clean tree plus exactly one modified file, so the
  // blanket-stage rule (which needs 2+ dirty paths) cannot be what denies,
  // and with an empty index, so only the unstaged union can supply a path.
  gitSh(['reset']);
  gitSh(['add', '-A']);
  gitCommit('chore: scratch clean');
  clearCache();
  appendFile('app/src/lib/x.ts', '// gate union\n');
  {
    const result = runHook('bash-guard.mjs', bashPayload('git commit -am "chore: x"'));
    check('#59 -am cluster: gate denies', isDeny(result), JSON.stringify(result.json));
    check(
      '#59 -am cluster: gate reason',
      denyReason(result).includes('has not passed for this working tree'),
      denyReason(result)
    );
  }
  {
    const result = runHook('bash-guard.mjs', bashPayload('git commit -m "chore: x"'));
    check('#59 without -a: empty index stays silent', isSilent(result), result.stdout);
  }

  dirtyBaseline();
  gitSh(['reset']);
  clearCache();
}

main();
