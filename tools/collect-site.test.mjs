/*
  node:test over the `guard` mode of tools/collect-site.sh: the smallest tree
  it accepts, then one break per case. Each failure asserts its `::error::`
  line, so a typo in one of the guard's lists cannot pass.
*/
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const SCRIPT = resolve(import.meta.dirname, 'collect-site.sh');

/** Returns the bash that runs the script, or null. On Windows `bash` on the
 * PATH can be WSL's; Git for Windows' launcher puts /usr/bin first, so
 * `find`, `cmp` and `diff` are GNU. */
function findBash() {
  if (process.platform !== 'win32') return 'bash';
  const r = spawnSync('git', ['--exec-path'], { encoding: 'utf8' });
  if (r.error || r.status !== 0) return null;
  const bash = resolve(r.stdout.trim(), '..', '..', '..', 'bin', 'bash.exe');
  return existsSync(bash) ? bash : null;
}

const BASH = findBash();
const SKIP = BASH === null ? 'Git Bash not found (git --exec-path)' : false;

const REQUIRED_FILES = [
  'index.html',
  'data.js',
  'data.json',
  'catalog-index.csv',
  'names.json',
  'llms.txt',
  'robots.txt',
  'LICENSE',
  '404.html',
  'manifest.webmanifest',
  'sw.js',
  'icons/icon-192.png',
  'pages/install.html',
  'pages/en/install.html',
  'pages/privacy.html',
  'pages/en/privacy.html',
  'pages/terms.html',
  'pages/en/terms.html',
  'pages/ai.html',
  'pages/en/ai.html',
  'pages/developers.html',
  'pages/en/developers.html',
  'schema/import-v1.json',
  'schema/import-v2.json',
  'schema/import-v3.json',
  'schema/homebrew-v1.json',
  'schema/homebrew-v2.json',
  'apidata/version.json',
  'api/v1/catalog/index.json',
  'api/v1/catalog/0.json',
  'og/_share.jpg',
  'og/_share_en.jpg',
  'img/ci1.webp',
  'img/thumb/ci1.webp',
  'card/die-d12-bw.svg',
  'i/w1.html',
  'i/en/w1.html',
  'en/index.html',
  'icons/maskable-512.png',
  'icons/favicon.svg',
  'assets/index-abc.js'
];

function put(root, rel, body = 'x\n') {
  const full = join(root, rel);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, body);
}

/** Returns a temp directory with the smallest tree `guard` accepts. */
function goodTree() {
  const root = mkdtempSync(join(tmpdir(), 'collect-site-'));
  for (const rel of REQUIRED_FILES) put(root, join('_site', rel));
  put(root, '_site/catalog.csv', 'id,name\nw1,x\n');
  put(root, '_site/index.html', '<html></html>\n');
  put(root, 'dist/index.html', '<html></html>\n');
  put(root, 'dist/assets/index-abc.js');
  return root;
}

function runGuard(root, env = {}) {
  return spawnSync(BASH, [SCRIPT, 'guard'], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, ...env }
  });
}

function withTree(change, fn) {
  const root = goodTree();
  try {
    change(root);
    fn(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

function assertFails(r, line) {
  assert.equal(r.status, 1, `stdout: ${r.stdout}\nstderr: ${r.stderr}`);
  assert.ok(r.stdout.includes(line), `no "${line}" in: ${r.stdout}`);
}

describe('collect-site.sh guard', { skip: SKIP }, () => {
  it('accepts the smallest good tree', () => {
    withTree(
      () => {},
      (root) => {
        const r = runGuard(root);
        assert.equal(r.status, 0, `stdout: ${r.stdout}\nstderr: ${r.stderr}`);
        assert.match(r.stdout, /published files: \d+/);
      }
    );
  });

  it('refuses a forbidden name', () => {
    withTree(
      (root) => put(root, '_site/tools/x.js'),
      (root) => assertFails(runGuard(root), '::error::tools must not be published')
    );
  });

  it('refuses a second file in en/', () => {
    withTree(
      (root) => put(root, '_site/en/other.html'),
      (root) => assertFails(runGuard(root), '::error::_site/en holds more than index.html')
    );
  });

  it('refuses a document count that differs from catalog.csv', () => {
    withTree(
      (root) => put(root, '_site/i/w2.html'),
      (root) =>
        assertFails(
          runGuard(root),
          '::error::_site/i has 2 app documents but catalog.csv has 1 data rows'
        )
    );
  });

  it('refuses a tree above the file limit', () => {
    withTree(
      () => {},
      (root) =>
        assertFails(
          runGuard(root, { SITE_FILE_LIMIT: '5' }),
          `::error::_site holds ${REQUIRED_FILES.length + 1} files, above 5; Cloudflare Pages takes 20,000 per deployment`
        )
    );
  });
});
