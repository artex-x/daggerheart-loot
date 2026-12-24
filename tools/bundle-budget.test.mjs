// Checks the bundle budget's rules: what a first load counts, and the three limits.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { firstLoadOf, verdict } from './bundle-budget.lib.mjs';

const HTML = `<script src="/data.js"></script>
<script type="module" crossorigin src="/assets/index-1.js"></script>
<link rel="modulepreload" crossorigin href="/assets/shared-1.js">
<link rel="modulepreload" crossorigin href="/assets/shared-1.js">
<link rel="stylesheet" crossorigin href="/assets/index-1.css">
<link rel="preload" as="font" href="/assets/face-1.woff2">
<link rel="icon" href="/icon.svg">`;

const sizes = new Map([
  ['data.js', 1000],
  ['assets/index-1.js', 100],
  ['assets/shared-1.js', 20],
  ['assets/index-1.css', 3],
  ['assets/ListsPage-1.js', 5000]
]);

describe('the first load', () => {
  it('counts the entry, a preloaded chunk and the stylesheet once each, and no lazy chunk or font', () => {
    assert.equal(firstLoadOf(HTML, sizes), 123);
  });

  it('throws on a file the build does not have', () => {
    const less = new Map(sizes);
    less.delete('assets/shared-1.js');
    assert.throws(() => firstLoadOf(HTML, less), /shared-1\.js/);
  });

  it('throws on a document with no script', () => {
    assert.throws(() => firstLoadOf('<p>nothing</p>', sizes), /names no script/);
    assert.throws(
      () => firstLoadOf('<link rel="stylesheet" href="/assets/index-1.css">', sizes),
      /names no script/
    );
  });
});

describe('the limits', () => {
  const KB = 1024;
  const limits = { first: 2, total: 3, data: 4 };
  const at = { first: 2 * KB, total: 3 * KB, data: 4 * KB };

  it('pass at the limit, with one line each', () => {
    const { lines, failures } = verdict(at, limits);
    assert.deepEqual(failures, []);
    assert.deepEqual(
      lines.map((line) => line.trim()),
      ['2.0 kB of 2  first load', '3.0 kB of 3  total', '4.0 kB of 4  data.js']
    );
  });

  it('throw on a build with no data.js', () => {
    assert.throws(() => verdict({ ...at, data: undefined }, limits), /no data\.js/);
  });

  for (const [key, name] of [
    ['first', 'first load'],
    ['total', 'total'],
    ['data', 'data.js']
  ]) {
    it(`fail alone and by name: ${name}`, () => {
      const { failures } = verdict({ ...at, [key]: at[key] + KB }, limits);
      assert.deepEqual(failures, [
        `${name}: budget of ${String(limits[key])} kB exceeded by 1.0 kB`
      ]);
    });
  }
});
