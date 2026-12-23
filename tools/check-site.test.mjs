/*
  node:test over check-site.lib.mjs's `checks()`/`runChecks()` - an in-memory
  good site and several broken ones, driven through the exact same injected-
  reader contract `fetchReader`/`dirReader` implement, so this is unit
  coverage for the assertions themselves rather than for either transport.
  `dirReader` itself is covered separately
  below against a real temp directory, since it is the one with filesystem
  logic worth proving (the GitHub-Pages-404 emulation).
*/
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import {
  appChecks,
  checks,
  fileChecks,
  mirrorChecks,
  runChecks,
  dirReader,
  entryOf,
  UNKNOWN_PATH,
  NOT_FOUND_MARKER,
  previewChecks,
  SCHEMA_IDS
} from './check-site.lib.mjs';

/** An in-memory site: `files` maps a request path (`''` for root) to
 *  `{ type, body }`. A miss falls back to `files['404.html']` with a 404
 *  status - the same rule `dirReader` applies to a real directory, and the
 *  one GitHub Pages itself applies to the live site. */
function memoryReader(files) {
  return async (path) => {
    const key = path === '' ? 'index.html' : path;
    if (key in files)
      return { status: 200, type: files[key].type || '', body: files[key].body };
    if ('404.html' in files) {
      return {
        status: 404,
        type: files['404.html'].type || 'text/html',
        body: files['404.html'].body
      };
    }
    return { status: 404, type: '', body: '' };
  };
}

const SITE_PAGE =
  '<meta name="robots" content="noindex, nofollow"><meta property="og:title" content="x">' +
  '<main id="app-page"></main>';
const CONTACT = '<a href="mailto:daggerheart.loot@gmail.com">mail</a>';
const SITE = 'https://daggerheart-loot.pages.dev/';
const stub = (link) =>
  '<meta property="og:image" content="og/1.jpg">' +
  `<meta property="og:url" content="${SITE}${link}">`;
const POLICY =
  '<meta http-equiv="Content-Security-Policy" content="default-src \'self\'; ' +
  "script-src 'self'; object-src 'none'\">";
const BOOT = '<div id="boot"><p>Loading...</p></div>';
/* The app document the build writes; `card` is the head of one path. */
const app = (lang = 'ru', card = '', body = '') =>
  `<!doctype html>\n<html lang="${lang}">\n${POLICY}<meta name="robots" content="noindex, nofollow">` +
  card +
  BOOT +
  '<div id="app"></div>' +
  body +
  '<script type="module" crossorigin src="/assets/index-a1B2.js"></script>';
/* A record document's readable text (tools/share-card.mjs recordNoscript). */
const TEXT = '<noscript>\n<article>\n<h1>Name</h1>\n<p>Text</p>\n</article>\n</noscript>';
/* The mirror's redirect page of a record: the card, then the way into the site. */
const redirect = (link) =>
  stub(link) + `<script>location.replace(${JSON.stringify(SITE + link)});</script>`;
const EN_TITLE = '<meta property="og:title" content="x">';

const GOOD = {
  'index.html': { type: 'text/html', body: app() },
  'assets/index-a1B2.js': { type: 'application/javascript', body: 'x'.repeat(30000) },
  'data.js': {
    type: 'application/javascript',
    body: 'window.LOOT = {}\nwindow.LOOT_V = {};\n'
  },
  'data.json': { type: 'application/json', body: '{}' },
  'catalog.csv': { type: 'text/csv', body: 'id\n' },
  'catalog-index.csv': { type: 'text/csv', body: 'id\n' },
  'names.json': {
    type: 'application/json',
    body: JSON.stringify({ format: 'daggerheart-loot/names', version: 1 })
  },
  'llms.txt': { type: 'text/plain', body: 'ok' },
  'robots.txt': { type: 'text/plain', body: 'User-agent: *\nAllow: /' },
  ...Object.fromEntries(
    Object.entries(SCHEMA_IDS).map(([f, id]) => [
      f,
      { type: 'application/json', body: JSON.stringify({ $id: id }) }
    ])
  ),
  'i/w1.html': { type: 'text/html', body: app('ru', stub('i/w1'), TEXT) },
  'i/en/w1.html': { type: 'text/html', body: app('en', stub('i/en/w1'), TEXT) },
  'en/index.html': { type: 'text/html', body: app('en', EN_TITLE) },
  'apidata/version.json': {
    type: 'application/json',
    body: JSON.stringify({ format: 'daggerheart-loot/api-version', version: 1 })
  },
  'api/v1/catalog/index.json': {
    type: 'application/json',
    body: JSON.stringify({
      format: 'daggerheart-loot/api-catalog',
      version: 1,
      chunks: [SITE + 'api/v1/catalog/0.json'],
      records: [{ id: 'ci1', rev: 'a', chunk: 0 }]
    })
  },
  'api/v1/catalog/0.json': {
    type: 'application/json',
    body: JSON.stringify({
      format: 'daggerheart-loot/api-catalog-chunk',
      version: 1,
      records: [
        { id: 'cx', image: null },
        { id: 'ci1', image: { full: SITE + 'img/ci1.webp' } }
      ]
    })
  },
  'img/ci1.webp': { type: 'image/webp', body: 'x' },
  'img/thumb/ci1.webp': { type: 'image/webp', body: 'x' },
  'og/_share.jpg': { type: 'image/jpeg', body: 'x' },
  'og/_share_en.jpg': { type: 'image/jpeg', body: 'x' },
  'card/die-d12-bw.svg': { type: 'image/svg+xml', body: '<svg></svg>' },
  'manifest.webmanifest': {
    type: 'application/manifest+json',
    body: '{"start_url":"./","scope":"./"}'
  },
  'sw.js': { type: 'application/javascript', body: "const ASSETS = 'dhloot-assets-v1';" },
  'icons/icon-192.png': { type: 'image/png', body: 'x' },
  'pages/install.html': {
    type: 'text/html',
    body:
      '<meta name="robots" content="noindex, nofollow"><meta property="og:title" content="x">' +
      '<main id="app-page"></main>'
  },
  'pages/en/install.html': { type: 'text/html', body: SITE_PAGE },
  'pages/terms.html': { type: 'text/html', body: SITE_PAGE },
  'pages/en/terms.html': { type: 'text/html', body: SITE_PAGE },
  'pages/ai.html': { type: 'text/html', body: SITE_PAGE },
  'pages/en/ai.html': { type: 'text/html', body: SITE_PAGE },
  'pages/developers.html': { type: 'text/html', body: SITE_PAGE },
  'pages/en/developers.html': { type: 'text/html', body: SITE_PAGE },
  'pages/privacy.html': { type: 'text/html', body: SITE_PAGE + CONTACT },
  'pages/en/privacy.html': { type: 'text/html', body: SITE_PAGE + CONTACT },
  '404.html': { type: 'text/html', body: `<!doctype html><div id="app-404"></div>` }
};

describe('checks() against a good site', () => {
  it('reports nothing', async () => {
    const bad = await runChecks(memoryReader(GOOD));
    assert.deepEqual(bad, []);
  });

  it('serves the 404 fallback for an unrelated unknown path too - the same rule Pages applies', async () => {
    const read = memoryReader(GOOD);
    const meta = await read('some/other/unknown/path.html');
    assert.equal(meta.status, 404);
    assert.ok(meta.body.includes(NOT_FOUND_MARKER));
  });
});

describe('checks() against broken sites', () => {
  it('catches a root that does not return 200 (no index.html - falls through to 404.html)', async () => {
    const { 'index.html': _dropped, ...withoutIndex } = GOOD;
    const bad = await runChecks(memoryReader(withoutIndex));
    assert.ok(
      bad.some((m) => /root returned 404, not 200/.test(m)),
      `expected a root-status failure, got: ${JSON.stringify(bad)}`
    );
  });

  for (const f of Object.keys(SCHEMA_IDS)) {
    it(`catches a missing ${f}, and one that names another $id`, async () => {
      const withoutSchema = Object.fromEntries(Object.entries(GOOD).filter(([k]) => k !== f));
      const missing = await runChecks(memoryReader(withoutSchema));
      assert.ok(
        missing.some((m) => m.includes(`${f} returned 404, not 200`)),
        `expected a schema-status failure, got: ${JSON.stringify(missing)}`
      );
      for (const body of [JSON.stringify({ $id: 'https://example.test/x.json' }), 'not json']) {
        const bad = await runChecks(
          memoryReader({ ...GOOD, [f]: { type: 'application/json', body } })
        );
        assert.ok(
          bad.some((m) => m.includes(`${f} names another $id`)),
          `expected an $id failure, got: ${JSON.stringify(bad)}`
        );
      }
    });
  }

  it('catches a tiny entry module that is not a real build', async () => {
    const broken = {
      ...GOOD,
      'assets/index-a1B2.js': { type: 'application/javascript', body: 'tiny' }
    };
    const bad = await runChecks(memoryReader(broken));
    assert.deepEqual(bad, ['the entry module is only 4 bytes - not a real build']);
  });

  it('catches a page whose entry is a classic script, not one hashed module', async () => {
    const broken = {
      ...GOOD,
      'index.html': {
        type: 'text/html',
        body:
          '<meta name="robots" content="noindex, nofollow"><div id="app"></div>' +
          '<script defer src="./assets/app.js"></script>'
      }
    };
    const bad = await runChecks(memoryReader(broken));
    assert.ok(
      bad.includes('the published page does not reference exactly one assets/*.js module') &&
        bad.includes('the entry module returned 404, not 200'),
      `expected an entry failure, got: ${JSON.stringify(bad)}`
    );
  });

  it('catches a root page that loads Cloudflare Web Analytics', async () => {
    const broken = {
      ...GOOD,
      'index.html': {
        type: 'text/html',
        body: app(
          'ru',
          '',
          '<script defer src="https://static.cloudflareinsights.com/beacon.min.js"></script>'
        )
      }
    };
    const bad = await runChecks(memoryReader(broken));
    assert.deepEqual(bad, [
      'the published page loads Cloudflare Web Analytics - the privacy pages say the site has no analytics; switch it off in the Pages project'
    ]);
  });

  it('catches a worker that still carries the retired shell cache', async () => {
    const broken = {
      ...GOOD,
      'sw.js': {
        type: 'application/javascript',
        body: "const SHELL = 'dhloot-shell-v1'; const ASSETS = 'dhloot-assets-v1';"
      }
    };
    const bad = await runChecks(memoryReader(broken));
    assert.deepEqual(bad, [
      'sw.js is not the current service worker - no dhloot-assets-v1, or a shell cache'
    ]);
  });

  it('catches a privacy page that lost the contact address', async () => {
    const broken = { ...GOOD, 'pages/en/privacy.html': { type: 'text/html', body: SITE_PAGE } };
    const bad = await runChecks(memoryReader(broken));
    assert.deepEqual(bad, ['pages/en/privacy.html does not name the contact address']);
  });

  it('catches a share stub with no og:image', async () => {
    const broken = {
      ...GOOD,
      'i/w1.html': { type: 'text/html', body: '<p>no preview here</p>' }
    };
    const bad = await runChecks(memoryReader(broken));
    assert.ok(
      bad.some((m) => /i\/w1\.html has lost its preview image/.test(m)),
      `expected an og:image failure, got: ${JSON.stringify(bad)}`
    );
  });

  it('catches a manifest whose start_url is absolute', async () => {
    const broken = {
      ...GOOD,
      'manifest.webmanifest': {
        type: 'application/manifest+json',
        body: '{"start_url":"/daggerheart-loot/"}'
      }
    };
    const bad = await runChecks(memoryReader(broken));
    assert.deepEqual(bad, ['manifest.webmanifest does not parse as JSON with start_url "./"']);
  });

  it('catches a site page that lost its noindex', async () => {
    const broken = {
      ...GOOD,
      'pages/install.html': {
        type: 'text/html',
        body: '<meta property="og:title" content="x"><main id="app-page"></main>'
      }
    };
    const bad = await runChecks(memoryReader(broken));
    assert.deepEqual(bad, [
      'pages/install.html lost its noindex, its id="app-page" marker or its og:title'
    ]);
  });

  it('catches an English record page with no og:image', async () => {
    const broken = {
      ...GOOD,
      'i/en/w1.html': { type: 'text/html', body: '<p>no preview here</p>' }
    };
    const bad = await runChecks(memoryReader(broken));
    assert.deepEqual(bad, [
      'i/en/w1.html has lost its preview image (og:image)',
      'i/en/w1.html has an og:url that does not end with i/en/w1',
      'i/en/w1.html is not an html page with noindex ("text/html")',
      'i/en/w1.html is not the app document: no <div id="app"> or not exactly one entry module',
      `i/en/w1.html has no Content-Security-Policy meta with script-src 'self' and object-src 'none'`,
      'i/en/w1.html has no <div id="boot">, the loading shell',
      'i/en/w1.html is not the English app document: no <html lang="en">',
      "i/en/w1.html does not carry the record's text in a <noscript> block"
    ]);
  });

  it('catches a record document without its readable text', async () => {
    const broken = {
      ...GOOD,
      'i/w1.html': { type: 'text/html', body: app('ru', stub('i/w1')) }
    };
    const bad = await runChecks(memoryReader(broken));
    assert.deepEqual(bad, ["i/w1.html does not carry the record's text in a <noscript> block"]);
  });

  it('catches a record path that is the redirect stub, or whose og:url keeps .html', async () => {
    const broken = {
      ...GOOD,
      'i/w1.html': { type: 'text/html', body: redirect('i/w1') },
      'i/en/w1.html': { type: 'text/html', body: app('en', stub('i/en/w1.html'), TEXT) }
    };
    const bad = await runChecks(memoryReader(broken));
    assert.deepEqual(bad, [
      'i/w1.html is not an html page with noindex ("text/html")',
      'i/w1.html is not the app document: no <div id="app"> or not exactly one entry module',
      `i/w1.html has no Content-Security-Policy meta with script-src 'self' and object-src 'none'`,
      'i/w1.html has no <div id="boot">, the loading shell',
      "i/w1.html does not carry the record's text in a <noscript> block",
      'i/en/w1.html has an og:url that does not end with i/en/w1'
    ]);
  });

  it('catches an English record page in Russian', async () => {
    const broken = {
      ...GOOD,
      'i/en/w1.html': { type: 'text/html', body: app('ru', stub('i/en/w1'), TEXT) }
    };
    const bad = await runChecks(memoryReader(broken));
    assert.deepEqual(bad, [
      'i/en/w1.html is not the English app document: no <html lang="en">'
    ]);
  });

  it('catches a data.js without the card version map', async () => {
    const broken = {
      ...GOOD,
      'data.js': { type: 'application/javascript', body: 'window.LOOT = {}' }
    };
    const bad = await runChecks(memoryReader(broken));
    assert.deepEqual(bad, ['data.js does not carry window.LOOT_V, the card version map']);
  });

  it('catches an English entry document that lost its og:title', async () => {
    const broken = { ...GOOD, 'en/index.html': { type: 'text/html', body: app('en') } };
    const bad = await runChecks(memoryReader(broken));
    assert.deepEqual(bad, ['en/index.html lost its noindex or its og:title']);
  });

  it('catches an English entry document that is the redirect page, not the app', async () => {
    const broken = {
      ...GOOD,
      'en/index.html': {
        type: 'text/html',
        body: '<meta name="robots" content="noindex">' + EN_TITLE + '<html lang="en">'
      }
    };
    const bad = await runChecks(memoryReader(broken));
    assert.deepEqual(bad, [
      'en/index.html is not the app document: no <div id="app"> or not exactly one entry module',
      `en/index.html has no Content-Security-Policy meta with script-src 'self' and object-src 'none'`,
      'en/index.html has no <div id="boot">, the loading shell'
    ]);
  });

  it('catches an app document with no CSP meta, and one whose policy lets any script run', async () => {
    const good = GOOD['en/index.html'].body;
    for (const body of [
      good.replace(POLICY, ''),
      good.replace("script-src 'self'", "script-src 'self' 'unsafe-inline'")
    ]) {
      const bad = await runChecks(
        memoryReader({ ...GOOD, 'en/index.html': { type: 'text/html', body } })
      );
      assert.deepEqual(bad, [
        `en/index.html has no Content-Security-Policy meta with script-src 'self' and object-src 'none'`
      ]);
    }
  });

  it('catches an app document with no loading shell', async () => {
    const body = GOOD['en/index.html'].body.replace(BOOT, '');
    const bad = await runChecks(
      memoryReader({ ...GOOD, 'en/index.html': { type: 'text/html', body } })
    );
    assert.deepEqual(bad, ['en/index.html has no <div id="boot">, the loading shell']);
  });

  it('reads the entry module from /assets/ and from ./assets/', () => {
    for (const src of ['/assets/index-a1B2.js', './assets/index-a1B2.js'])
      assert.equal(
        entryOf(`<script type="module" src="${src}"></script>`),
        'assets/index-a1B2.js'
      );
    assert.equal(entryOf('<script type="module" src="assets/index-a1B2.js"></script>'), null);
  });

  it('catches a missing English site card and English site page', async () => {
    const {
      'og/_share_en.jpg': _card,
      'pages/en/install.html': _page,
      ...withoutEnglish
    } = GOOD;
    const bad = await runChecks(memoryReader(withoutEnglish));
    assert.ok(
      bad.some((m) => /og\/_share_en\.jpg/.test(m)) &&
        bad.some((m) => /pages\/en\/install\.html/.test(m)),
      `expected an English card and page failure, got: ${JSON.stringify(bad)}`
    );
  });

  it('catches a site with no 404 fallback at all (status is still 404, but the body is not the way-home page)', async () => {
    const { '404.html': _dropped, ...withoutFallback } = GOOD;
    const bad = await runChecks(memoryReader(withoutFallback));
    assert.ok(
      bad.some((m) => /404 response body is not the bilingual way-home page/.test(m)),
      `expected a 404-marker failure, got: ${JSON.stringify(bad)}`
    );
  });
});

describe('dirReader - the GitHub Pages missing-path emulation, against a real directory', () => {
  it('serves an existing file with status 200', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'check-site-'));
    try {
      writeFileSync(join(dir, 'index.html'), '<div id="app"></div>');
      const read = dirReader(dir);
      const meta = await read('');
      assert.equal(meta.status, 200);
      assert.equal(meta.type, 'text/html');
      assert.equal(meta.robots, '');
      assert.ok(meta.body.includes('id="app"'));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('falls back to 404.html with status 404 for a path that does not exist', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'check-site-'));
    try {
      writeFileSync(join(dir, '404.html'), '<div id="app-404"></div>');
      const read = dirReader(dir);
      const meta = await read(UNKNOWN_PATH);
      assert.equal(meta.status, 404);
      assert.ok(meta.body.includes('id="app-404"'));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('returns an empty 404 when neither the path nor 404.html exists', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'check-site-'));
    try {
      const read = dirReader(dir);
      const meta = await read(UNKNOWN_PATH);
      assert.equal(meta.status, 404);
      assert.equal(meta.body, '');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('checks() shape', () => {
  it('is the exact, named set of {path, test, message} descriptors - not just "more than a few"', () => {
    const list = checks();
    // `list.length > 10` could not catch an assertion silently vanishing in
    // a refactor, because a refactor that dropped several checks would
    // still pass it.
    // The exact count and the exact sorted distinct path set close that.
    assert.equal(list.length, 94);
    assert.equal(list.length, appChecks().length + fileChecks({ documents: true }).length);
    const paths = [
      ...new Set(list.map((c) => (typeof c.path === 'function' ? '<entry>' : c.path)))
    ].sort();
    assert.deepEqual(paths, [
      '',
      '<entry>',
      'api/v1/catalog/index.json',
      'apidata/version.json',
      'card/die-d12-bw.svg',
      'catalog-index.csv',
      'catalog.csv',
      'data.js',
      'data.json',
      'en/index.html',
      'i/en/w1.html',
      'i/w1.html',
      'icons/icon-192.png',
      'img/ci1.webp',
      'img/thumb/ci1.webp',
      'llms.txt',
      'manifest.webmanifest',
      'names.json',
      'og/_share.jpg',
      'og/_share_en.jpg',
      'pages/ai.html',
      'pages/developers.html',
      'pages/en/ai.html',
      'pages/en/developers.html',
      'pages/en/install.html',
      'pages/en/privacy.html',
      'pages/en/terms.html',
      'pages/install.html',
      'pages/privacy.html',
      'pages/terms.html',
      'robots.txt',
      'schema/homebrew-v1.json',
      'schema/homebrew-v2.json',
      'schema/import-v1.json',
      'schema/import-v2.json',
      'schema/import-v3.json',
      'sw.js',
      UNKNOWN_PATH
    ]);
    for (const c of list) {
      assert.ok(typeof c.path === 'string' || typeof c.path === 'function');
      assert.equal(typeof c.test, 'function');
      assert.ok(typeof c.message === 'string' || typeof c.message === 'function');
    }
  });
});

describe('mirrorChecks() against the old host, from a directory', () => {
  const MOVED =
    '<meta name="robots" content="noindex, nofollow"><div id="app-moved">' +
    '<a href="https://daggerheart-loot.pages.dev/">daggerheart-loot.pages.dev</a></div>';
  const UNREGISTER = 'self.registration.unregister();';
  /* The deploy's _old: the site minus assets/, data.js and the install guide, with the
     forwarding root and the unregistering worker. */
  const mirror = (over = {}) => {
    const files = Object.fromEntries(
      Object.entries(GOOD).filter(
        ([k]) =>
          !k.startsWith('assets/') &&
          k !== 'data.js' &&
          k !== 'pages/install.html' &&
          k !== 'pages/en/install.html'
      )
    );
    Object.assign(files, {
      'index.html': { type: 'text/html', body: MOVED },
      'sw.js': { type: 'application/javascript', body: UNREGISTER },
      'i/w1.html': { type: 'text/html', body: redirect('i/w1') },
      'i/en/w1.html': { type: 'text/html', body: redirect('i/en/w1') },
      'en/index.html': {
        type: 'text/html',
        body:
          '<meta name="robots" content="noindex, nofollow">' +
          EN_TITLE +
          `<script>location.replace(${JSON.stringify(SITE + 'en/')} + location.hash);</script>`
      },
      ...over
    });
    const dir = mkdtempSync(join(tmpdir(), 'check-site-mirror-'));
    for (const [k, v] of Object.entries(files)) {
      if (v === null) continue;
      mkdirSync(dirname(join(dir, k)), { recursive: true });
      writeFileSync(join(dir, k), v.body);
    }
    return dir;
  };
  const run = async (over) => {
    const dir = mirror(over);
    try {
      return await runChecks(dirReader(dir), mirrorChecks());
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };

  it('reports nothing for the assembled mirror', async () => {
    assert.deepEqual(await run(), []);
  });

  it('catches a root that is the app, not the forwarding page', async () => {
    const bad = await run({ 'index.html': GOOD['index.html'] });
    assert.ok(bad.includes('the mirror root lost its noindex or its id="app-moved" text'));
    assert.ok(bad.includes('the mirror root loads the app; it should only forward'));
  });

  it("catches the app's worker in place of the unregistering one", async () => {
    const bad = await run({ 'sw.js': GOOD['sw.js'] });
    assert.deepEqual(bad, ["the mirror's sw.js is not the worker that unregisters itself"]);
  });

  it('catches an install guide left on the mirror', async () => {
    const bad = await run({ 'pages/install.html': GOOD['pages/install.html'] });
    assert.deepEqual(bad, ['the mirror serves pages/install.html (200), not 404']);
  });

  it('catches a mirror record page that is the app or does not redirect to the site', async () => {
    const bad = await run({
      'i/w1.html': { type: 'text/html', body: app('ru', stub('i/w1')) },
      'i/en/w1.html': { type: 'text/html', body: stub('i/en/w1') },
      'en/index.html': { type: 'text/html', body: app('en', EN_TITLE) }
    });
    assert.deepEqual(bad, [
      "the stub i/w1.html is the app shell, not the record's own page",
      'the stub i/w1.html does not redirect to ' + SITE + 'i/w1',
      'the stub i/en/w1.html does not redirect to ' + SITE + 'i/en/w1',
      "the mirror's en/index.html does not redirect to " + SITE + 'en/ with the fragment'
    ]);
  });

  it('requires catalog-index.csv, as the site does', async () => {
    const bad = await run({ 'catalog-index.csv': null });
    assert.ok(bad.includes('catalog-index.csv returned 404, not 200'));
    assert.ok(
      mirrorChecks().some((c) => c.path === 'catalog-index.csv') &&
        checks().some((c) => c.path === 'catalog-index.csv')
    );
  });
});

describe('previewChecks() against the preview host', () => {
  const CARD =
    '<meta name="robots" content="noindex, nofollow"><meta property="og:title" content="x">';
  const TOKEN = 's/' + 'A'.repeat(43);
  const ITEM = 'h/00000000-0000-4000-8000-000000000000';
  /* The route paths that _redirects answers with the app document. */
  const ROUTES = ['roll/std', 'tables', 'tables/', 'lists/x', 'i/hb_aaaaaaaaaaaaaaaa'];
  const EN_ROUTES = ['en/search', 'en/tables', 'en/tables/', 'i/en/hb_aaaaaaaaaaaaaaaa'];
  /* The read API's answers, each with the CORS headers the worker sends. */
  const NOT_FOUND = JSON.stringify({ error: { code: 'not_found' } });
  const API = {
    'api/v1/rolls': {
      status: 200,
      cors: '*',
      body: JSON.stringify({ format: 'daggerheart-loot/api-rolls' })
    },
    'OPTIONS api/v1/rolls/std': {
      status: 204,
      cors: '*',
      allowMethods: 'GET, POST, OPTIONS',
      allowHeaders: 'Content-Type',
      maxAge: '86400',
      body: ''
    },
    'api/v1/records/ci1': { status: 200, cors: '*', body: '{}' },
    'api/v1/': {
      status: 200,
      cors: '*',
      body: JSON.stringify({ format: 'daggerheart-loot/api-index' })
    },
    'api/v1/records/zzzz': { status: 404, cors: '*', body: NOT_FOUND },
    api: { status: 404, cors: '*', body: NOT_FOUND },
    'POST api/v1/rolls/std': {
      status: 200,
      cors: '*',
      body: JSON.stringify({ format: 'daggerheart-loot/api-roll', results: [{}, {}] })
    },
    'api/v1/records?q=sword': {
      status: 200,
      cors: '*',
      body: JSON.stringify({ format: 'daggerheart-loot/api-search', total: 1, rows: [{}] })
    },
    'POST api/v1/file-checks': {
      status: 200,
      cors: '*',
      body: JSON.stringify({ format: 'daggerheart-loot/api-file-check', ok: true })
    }
  };
  const TOOLS = [
    'list_rolls',
    'roll',
    'list_tables',
    'get_table',
    'search_catalog',
    'get_record',
    'get_records',
    'get_homebrew_item',
    'get_shared_list',
    'check_file',
    'get_file_format'
  ].map((name) => ({ name }));
  const CONNECT = 'connect/' + 'a'.repeat(32);
  const NO_FRAME = { csp: "frame-ancestors 'none'", frame: 'DENY' };
  const ENTRY = entryOf(app('ru'));
  /* A host that answers as the preview host does; `over` replaces one path's answer. */
  const host = (over = {}) => {
    const files = {
      'robots.txt': {
        status: 200,
        body: '# Readable data, for an agent\nUser-agent: *\nAllow: /\nContent-Signal: search=no\n'
      },
      'llms.txt': { status: 200, robots: 'noindex', body: 'ok' },
      'catalog-index.csv': { status: 200, robots: 'noindex', body: 'id\n' },
      mcp: { status: 405, allow: 'POST', cors: '', body: '' },
      'POST mcp': { status: 200, cors: '', body: JSON.stringify({ result: { tools: TOOLS } }) },
      'POST mcp +Origin': { status: 403, cors: '', body: '{}' },
      'POST mcp/me': {
        status: 401,
        cors: '',
        auth: 'Bearer resource_metadata="https://daggerheart-loot.pages.dev/.well-known/oauth-protected-resource/mcp/me"',
        body: '{}'
      },
      ...Object.fromEntries(
        ['api/v1/me/lists', 'api/v1/me/homebrew-items', 'api/v1/me/requests'].map((p) => [
          p,
          {
            status: 401,
            cors: '',
            auth: 'Bearer resource_metadata="https://daggerheart-loot.pages.dev/.well-known/oauth-protected-resource/api/v1/me"',
            body: '{}'
          }
        ])
      ),
      ...Object.fromEntries(
        ['api/v1/me', 'mcp/me'].map((r) => [
          '.well-known/oauth-protected-resource/' + r,
          {
            status: 200,
            cors: '*',
            body: JSON.stringify({
              resource: 'https://daggerheart-loot.pages.dev/' + r,
              authorization_servers: ['https://x.supabase.co/auth/v1']
            })
          }
        ])
      ),
      'i/w1?v=x': { status: 200, body: app('ru', stub('i/w1')) },
      'manual:i/w1.html': { status: 308, location: '/i/w1', body: '' },
      'h/not-a-uuid': { status: 404, body: app('ru', CARD) },
      's/x': { status: 404, body: app('ru', CARD) },
      'manual:s/x': { status: 404, ...NO_FRAME, body: app('ru', CARD) },
      '': { status: 200, body: app('ru') },
      'manual:': { status: 200, ...NO_FRAME, body: app('ru') },
      [ENTRY]: { status: 200, cache: 'public, max-age=31536000, immutable', body: 'x' },
      'p/x': { status: 404, body: app('ru', CARD) },
      [TOKEN]: { status: 404, body: app('ru', CARD) },
      [ITEM]: { status: 404, body: app('ru', CARD) },
      'tables/core_item': {
        status: 200,
        body: app('ru', CARD + '<meta property="og:description" content="128 entries">')
      },
      ...Object.fromEntries(
        ROUTES.map((p) => ['manual:' + p, { status: 200, body: app('ru') }])
      ),
      ...Object.fromEntries(
        EN_ROUTES.map((p) => ['manual:' + p, { status: 200, body: app('en') }])
      ),
      'manual:en/i/w1': { status: 301, location: '/i/en/w1', body: '' },
      ...Object.fromEntries(
        [CONNECT, 'en/' + CONNECT].map((p) => [
          'manual:' + p,
          { status: 200, ...NO_FRAME, body: app('ru') }
        ])
      ),
      ...API,
      ...over
    };
    return async (path, { manual = false, init } = {}) => {
      const method = init?.method && init.method !== 'GET' ? init.method + ' ' : '';
      const origin = init?.method === 'POST' && init.headers?.Origin ? ' +Origin' : '';
      const f = files[method + (manual ? 'manual:' : '') + path + origin];
      return {
        status: f.status,
        type: 'text/html',
        robots: f.robots ?? '',
        location: f.location ?? '',
        cors: f.cors,
        credentials: f.credentials,
        allow: f.allow,
        allowMethods: f.allowMethods,
        allowHeaders: f.allowHeaders,
        maxAge: f.maxAge,
        frame: f.frame ?? '',
        csp: f.csp ?? '',
        cache: f.cache ?? '',
        auth: f.auth ?? '',
        body: f.body
      };
    };
  };

  for (const [name, path, status] of [
    ['a consent page', CONNECT, 200],
    ['a root', '', 200],
    ['a worker answer', 's/x', 404]
  ]) {
    it(`names ${name} that a frame may hold`, async () => {
      const bad = await runChecks(
        host({ ['manual:' + path]: { status, csp: '', frame: '', body: app('ru') } }),
        previewChecks()
      );
      assert.equal(bad.length, 1);
      assert.ok(bad[0].startsWith(path || 'root'), bad[0]);
      assert.match(bad[0], /not frame-ancestors 'none' and DENY/);
    });
  }

  it('names an entry module that a repeat visit asks for again', async () => {
    const bad = await runChecks(
      host({
        [ENTRY]: { status: 200, cache: 'public, max-age=0, must-revalidate', body: 'x' }
      }),
      previewChecks()
    );
    assert.equal(bad.length, 1);
    assert.match(
      bad[0],
      /sends Cache-Control "public, max-age=0, must-revalidate", not immutable/
    );
  });

  it('reports nothing for a host that answers every check', async () => {
    assert.deepEqual(await runChecks(host(), previewChecks()), []);
  });

  it('names the card read and the secrets when the well-formed token answers 503', async () => {
    const bad = await runChecks(
      host({ [TOKEN]: { status: 503, body: app('ru', CARD) } }),
      previewChecks()
    );
    assert.equal(bad.length, 1);
    assert.match(bad[0], /returned 503, not 404 - the read get_shared_list_preview failed/);
    assert.match(bad[0], /SUPABASE_URL and SUPABASE_KEY/);
  });

  it('names the item read and the secrets when the well-formed uuid answers 503', async () => {
    const bad = await runChecks(
      host({ [ITEM]: { status: 503, body: app('ru', CARD) } }),
      previewChecks()
    );
    assert.equal(bad.length, 1);
    assert.match(bad[0], /returned 503, not 404 - the read get_item_preview failed/);
    assert.match(bad[0], /SUPABASE_URL and SUPABASE_KEY/);
  });

  for (const [path, answer, pattern] of [
    ['robots.txt', { status: 404, body: '' }, /robots\.txt returned 404/],
    ['robots.txt', { status: 200, body: 'nothing' }, /no User-agent line/],
    [
      'robots.txt',
      { status: 200, body: 'User-agent: *\nAllow: /\n' },
      /not the site's own file/
    ],
    ['llms.txt', { status: 200, body: 'ok' }, /llms\.txt has no X-Robots-Tag: noindex/],
    [
      'catalog-index.csv',
      { status: 200, robots: 'all', body: 'id' },
      /catalog-index\.csv has no X-Robots-Tag: noindex \(got "all"\)/
    ],
    ['mcp', { status: 200, allow: 'POST', body: '' }, /GET mcp returned 200, not 405/],
    ['mcp', { status: 405, allow: 'GET', body: '' }, /GET mcp sends Allow "GET", not POST/],
    [
      'mcp',
      { status: 405, allow: 'POST', cors: '*', body: '' },
      /GET mcp sends Access-Control/
    ],
    ['POST mcp', { status: 415, cors: '', body: '{}' }, /POST mcp tools\/list returned 415/],
    [
      'POST mcp',
      {
        status: 200,
        cors: '',
        body: JSON.stringify({ result: { tools: [{ name: 'roll' }] } })
      },
      /does not list the tools of openapi\.json/
    ],
    [
      'POST mcp',
      { status: 200, cors: '*', body: JSON.stringify({ result: { tools: TOOLS } }) },
      /POST mcp sends Access-Control/
    ],
    [
      'POST mcp +Origin',
      { status: 200, cors: '', body: '{}' },
      /with an Origin header returned 200, not 403/
    ],
    [
      'POST mcp/me',
      { status: 404, cors: '', body: '' },
      /POST mcp\/me without a token returned 404/
    ],
    [
      'POST mcp/me',
      { status: 401, cors: '', auth: 'Bearer', body: '' },
      /not 401 naming the metadata/
    ],
    [
      'api/v1/me/lists',
      { status: 404, cors: '*', body: '{}' },
      /api\/v1\/me\/lists without a token returned 404/
    ],
    [
      'api/v1/me/lists',
      {
        status: 401,
        cors: '*',
        auth: 'Bearer resource_metadata="https://daggerheart-loot.pages.dev/.well-known/oauth-protected-resource/api/v1/me"',
        body: '{}'
      },
      /origin "\*", not 401 naming the metadata and no CORS/
    ],
    [
      'api/v1/me/homebrew-items',
      { status: 404, cors: '', body: '{}' },
      /api\/v1\/me\/homebrew-items without a token returned 404/
    ],
    [
      'api/v1/me/requests',
      { status: 404, cors: '', body: '{}' },
      /api\/v1\/me\/requests without a token returned 404/
    ],
    [
      '.well-known/oauth-protected-resource/mcp/me',
      { status: 404, body: '{}' },
      /oauth-protected-resource\/mcp\/me returned 404, not its metadata/
    ],
    ['i/w1?v=x', { status: 404, body: '' }, /i\/w1\?v=x returned 404/],
    [
      'manual:i/w1.html',
      { status: 200, body: stub('i/w1') },
      /i\/w1\.html answered 200 to "", not one 308 to \/i\/w1/
    ],
    [
      'manual:i/w1.html',
      { status: 308, location: '/i/w1.html', body: '' },
      /not one 308 to \/i\/w1/
    ],
    [
      'tables/core_item',
      { status: 200, body: CARD + '<meta property="og:description" content="a table">' },
      /names\.json was not read/
    ],
    ['h/not-a-uuid', { status: 200, body: CARD }, /h\/not-a-uuid returned 200, not 404/],
    ['s/x', { status: 404, body: '<p>no meta</p>' }, /s\/x has no noindex/],
    ['p/x', { status: 302, body: '' }, /p\/x returned 302/],
    ['tables/core_item', { status: 503, body: CARD }, /tables\/core_item returned 503/],
    ['tables/core_item', { status: 200, body: '<p></p>' }, /lost its noindex or its og:title/],
    [
      'tables/core_item',
      { status: 200, body: CARD + '<meta property="og:description" content="128 entries">' },
      /tables\/core_item is not the app document with its card/
    ],
    [ITEM, { status: 404, body: CARD }, /is not the app document - the worker could not read/],
    ['i/w1?v=x', { status: 200, body: redirect('i/w1') }, /not the record's app document/],
    ['manual:roll/std', { status: 404, body: '' }, /roll\/std returned 404, not 200/],
    ['manual:tables', { status: 302, location: '/', body: '' }, /tables returned 302, not 200/],
    [
      'manual:lists/x',
      { status: 200, body: '<meta name="robots" content="noindex">' },
      /lists\/x is not the app document/
    ],
    [
      'manual:en/search',
      { status: 200, body: app('ru') },
      /en\/search is not the English app document/
    ],
    [
      'manual:en/i/w1',
      { status: 308, location: '/i/en/w1', body: '' },
      /en\/i\/w1 answered 308 to "\/i\/en\/w1", not one 301 to \/i\/en\/w1/
    ]
  ]) {
    it(`fails on ${path} answering ${answer.status}`, async () => {
      const bad = await runChecks(host({ [path]: answer }), previewChecks());
      assert.ok(
        bad.some((m) => pattern.test(m)),
        bad.join('; ')
      );
    });
  }

  for (const [path, answer, pattern] of [
    [
      'api/v1/rolls',
      { status: 200, cors: '', body: '{"format":"daggerheart-loot/api-rolls"}' },
      /api\/v1\/rolls sends Access-Control-Allow-Origin ""/
    ],
    ['api/v1/', { status: 404, cors: '*', body: NOT_FOUND }, /api\/v1\/ returned 404/],
    [
      'api/v1/rolls',
      {
        status: 200,
        cors: '*',
        credentials: 'true',
        body: '{"format":"daggerheart-loot/api-rolls"}'
      },
      /credentials "true"/
    ],
    [
      'OPTIONS api/v1/rolls/std',
      { status: 200, cors: '*', body: '' },
      /preflight of api\/v1\/rolls\/std returned 200, not 204/
    ],
    [
      'OPTIONS api/v1/rolls/std',
      {
        status: 204,
        cors: '*',
        allowMethods: 'GET, POST, OPTIONS',
        allowHeaders: 'Content-Type',
        maxAge: '600',
        body: ''
      },
      /max-age "600"/
    ],
    ['OPTIONS api/v1/rolls/std', { status: 204, cors: '', body: '' }, /sends origin ""/],
    [
      'api/v1/records/zzzz',
      { status: 404, cors: '', body: NOT_FOUND },
      /api\/v1\/records\/zzzz sends no Access-Control-Allow-Origin/
    ],
    [
      'api/v1/records/zzzz',
      { status: 404, cors: '*', body: '<html>' },
      /not the JSON 404 not_found/
    ],
    ['api', { status: 302, cors: '*', body: '' }, /api returned 302, not the JSON 404/],
    [
      'POST api/v1/rolls/std',
      { status: 415, cors: '*', body: '{}' },
      /POST api\/v1\/rolls\/std returned 415/
    ],
    [
      'POST api/v1/rolls/std',
      {
        status: 200,
        cors: '*',
        body: JSON.stringify({ format: 'daggerheart-loot/api-roll', results: [1, 2, 3, 4, 5] })
      },
      /more than four results/
    ],
    [
      'api/v1/records?q=sword',
      { status: 200, cors: '*', body: '{"format":"daggerheart-loot/api-rolls"}' },
      /api\/v1\/records\?q=sword returned 200, not a daggerheart-loot\/api-search answer/
    ],
    [
      'POST api/v1/file-checks',
      { status: 200, cors: '*', body: '{"ok":false}' },
      /POST api\/v1\/file-checks of a one-list lists file returned 200, not ok/
    ]
  ]) {
    it(`fails on the API path ${path} answering ${answer.status}`, async () => {
      const bad = await runChecks(host({ [path]: answer }), previewChecks());
      assert.ok(
        bad.some((m) => pattern.test(m)),
        bad.join('; ')
      );
    });
  }

  it('is the exact set of preview paths', () => {
    const list = previewChecks();
    assert.equal(list.length, 108);
    assert.deepEqual(
      [...new Set(list.map((c) => (typeof c.path === 'function' ? '<entry>' : c.path)))].sort(),
      [
        '',
        '<entry>',
        '.well-known/oauth-protected-resource/api/v1/me',
        '.well-known/oauth-protected-resource/mcp/me',
        'api',
        'api/v1/',
        'api/v1/me/homebrew-items',
        'api/v1/me/lists',
        'api/v1/me/requests',
        'api/v1/file-checks',
        'api/v1/records/ci1',
        'api/v1/records/zzzz',
        'api/v1/records?q=sword',
        'api/v1/rolls',
        'api/v1/rolls/std',
        'catalog-index.csv',
        CONNECT,
        'en/' + CONNECT,
        ITEM,
        'h/not-a-uuid',
        'i/w1.html',
        'i/w1?v=x',
        'llms.txt',
        'mcp',
        'mcp/me',
        'p/x',
        'robots.txt',
        TOKEN,
        's/x',
        'tables/core_item',
        'en/i/w1',
        ...ROUTES,
        ...EN_ROUTES
      ].sort()
    );
  });
});

describe('the static API probes of checks()', () => {
  /* A site that measures headers: `cors` and `credentials` come from the answer. */
  const measured = (over = {}) => {
    const read = memoryReader(GOOD);
    return async (path, opts) => ({
      ...(await read(path, opts)),
      cors: '*',
      credentials: '',
      ...(over[path] ?? {})
    });
  };

  it('reports nothing when the catalog files answer Access-Control-Allow-Origin: *', async () => {
    assert.deepEqual(await runChecks(measured(), checks()), []);
  });

  it('fails the catalog index and the picture that answer without the header', async () => {
    const bad = await runChecks(
      measured({
        'api/v1/catalog/index.json': { cors: '' },
        'img/ci1.webp': { cors: '' }
      }),
      checks()
    );
    assert.equal(bad.length, 2, bad.join('; '));
    assert.match(bad[0], /api\/v1\/catalog\/index\.json sends Access-Control-Allow-Origin ""/);
    assert.match(bad[1], /a catalog picture sends Access-Control-Allow-Origin ""/);
  });

  it('fails a catalog index that answers credentials', async () => {
    const bad = await runChecks(
      measured({ 'api/v1/catalog/index.json': { credentials: 'true' } }),
      checks()
    );
    assert.equal(bad.length, 1);
  });

  it('only reports the header of the internal version file', async () => {
    const lines = [];
    const bad = await runChecks(measured({ 'apidata/version.json': { cors: '' } }), checks(), {
      onInfo: (l) => lines.push(l)
    });
    assert.deepEqual(bad, []);
    assert.deepEqual(lines, ['apidata/version.json sends Access-Control-Allow-Origin: (none)']);
  });

  it('fails a version file that is not one, and an index that is not the catalog', async () => {
    const files = {
      ...GOOD,
      'apidata/version.json': { type: 'application/json', body: '{}' },
      'api/v1/catalog/index.json': { type: 'application/json', body: '{"chunks":[]}' }
    };
    const bad = await runChecks(memoryReader(files), checks());
    assert.ok(bad.some((m) => /apidata\/version\.json is not/.test(m)));
    assert.ok(bad.some((m) => /api\/v1\/catalog\/index\.json is not/.test(m)));
  });
});
