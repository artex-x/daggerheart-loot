// CLI of the fast pre-check `npm run check:fast`: the cheap failures of the
// gate before a push pays for a CI run. Its exit 0 arms the task-branch
// commit gate (gate-credit.mjs, `check-fast`). The plan of what runs is
// fastPlan in lib.mjs; the procedure is .claude/README.md, "Run a long
// check", "The fast pre-check".
//
//   node tools/check/fast.mjs [--base=<rev>]   changes against <rev>, default HEAD

import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { FAST_STAGES, fastPlan, findUp } from './lib.mjs';

const ROOT = path.resolve(import.meta.dirname, '..', '..');

function git(args) {
  const r = spawnSync('git', args, {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024
  });
  if (r.error || r.status !== 0) {
    throw new Error(`check:fast: git ${args.join(' ')} failed`);
  }
  return r.stdout.split('\n').filter(Boolean);
}

/** Returns the changed and untracked paths against `base` that exist. */
function changedPaths(base) {
  const paths = [
    ...git(['diff', '--name-only', base]),
    ...git(['ls-files', '--others', '--exclude-standard'])
  ];
  return [...new Set(paths)].filter((p) => existsSync(path.join(ROOT, p)));
}

/** Runs one step and returns its exit code; a spawn that cannot start is 1. */
function step(name, run) {
  const started = Date.now();
  const r = run();
  const code = r.error ? 1 : r.status === null ? 1 : r.status;
  const seconds = Math.round((Date.now() - started) / 1000);
  if (code === 0) console.log(`check:fast: ${name} passed (${seconds} s)`);
  else console.log(`check:fast: ${name} failed (exit ${code})`);
  return code;
}

function main(argv) {
  const baseArg = argv.find((a) => a.startsWith('--base='));
  const base = baseArg ? baseArg.slice('--base='.length) : 'HEAD';
  const started = Date.now();
  const plan = fastPlan(changedPaths(base));
  const steps = [
    [
      'stage-table',
      () =>
        spawnSync(
          process.execPath,
          ['--test', '--test-reporter=dot', 'tools/check/lib.test.mjs'],
          { cwd: ROOT, stdio: 'inherit' }
        )
    ],
    [
      'stages',
      () =>
        spawnSync(
          process.execPath,
          ['tools/check/run.mjs', `--only=${FAST_STAGES.join(',')}`],
          { cwd: ROOT, stdio: 'inherit' }
        )
    ]
  ];
  if (plan.related.length > 0) {
    const vitest = findUp(ROOT, path.join('node_modules', 'vitest', 'vitest.mjs'), existsSync);
    if (vitest === null) {
      console.log(`check:fast: vitest not found from ${ROOT}. Run npm ci in ${ROOT}.`);
      console.log('check:fast: FAIL at vitest');
      return 1;
    }
    // No shell: the argument list is not bound by cmd.exe's 8191 characters.
    const args = [vitest, 'related', ...plan.related.map((p) => path.join(ROOT, p)), '--run'];
    if (plan.sources.length > 0) {
      args.push('--coverage', ...plan.sources.map((p) => `--coverage.include=${p}`));
    }
    steps.push([
      'vitest',
      () => spawnSync(process.execPath, args, { cwd: ROOT, stdio: 'inherit' })
    ]);
  }
  if (plan.budget) {
    steps.push([
      'budget',
      () => {
        const build = spawnSync('npm run build', { cwd: ROOT, shell: true, stdio: 'inherit' });
        if (build.error || build.status !== 0) return build;
        return spawnSync('npm run budget', { cwd: ROOT, shell: true, stdio: 'inherit' });
      }
    ]);
  }
  for (const [name, run] of steps) {
    const code = step(name, run);
    if (code !== 0) {
      console.log(`check:fast: FAIL at ${name}`);
      return code;
    }
  }
  const seconds = Math.round((Date.now() - started) / 1000);
  console.log(
    `check:fast: PASS in ${seconds} s - this arms the task-branch commit gate; CI's run on the pushed commit is the full gate`
  );
  return 0;
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (error) {
  console.log(error.message);
  process.exitCode = 2;
}
