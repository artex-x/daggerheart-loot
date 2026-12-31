// The read API end to end through the worker's fetch handler: a stub ASSETS over
// renderApiData(<the pinned catalog>) in memory and a stub Supabase, no network. Every answer
// is compared byte for byte with docs/fixtures/api/v1/<case>.json; UPDATE_API_FIXTURES=1
// writes them. `npm run check` runs it as the stage test:preview (tools/check/lib.mjs), with
// the ts hooks that map the app's `.js` imports to their `.ts` sources.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { SUMMARY_MAX, readAudit, renderApiData, summaryOf } from '../../tools/api-data.mjs';
import { createService } from './service.mjs';
import { buildIndex } from '../../app/src/lib/data.ts';
import { parseRollBody, clearCache, OPENAPI_ETAG } from './rest.mjs';
import { DRAW_RECORDS } from './me-rolls.mjs';
import { catalogEntries, catalogPools } from '../../app/src/lib/catalogRoll.ts';
import { ROLL_MODES } from '../../app/src/lib/rollTables.ts';
import { CARD_KINDS, ITEM_ENUMS } from '../../app/src/lib/homebrew.ts';
import { MONEY_MODES } from '../../app/src/lib/money.ts';

const { default: worker } = await import('../worker.mjs');

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const FIXTURES = join(ROOT, 'docs', 'fixtures', 'api', 'v1');
const CATALOG = JSON.parse(readFileSync(join(FIXTURES, 'catalog.json'), 'utf8'));
const OPENAPI = JSON.parse(readFileSync(join(ROOT, 'preview', 'api', 'openapi.json'), 'utf8'));
const UPDATE = process.env.UPDATE_API_FIXTURES === '1';
/** The ETag of a projection: the data and the API version. */
const projectionTag = (dv) => `"${dv}-${OPENAPI.info.version}"`;

const SITE = 'https://daggerheart-loot.pages.dev/';
const HOST = 'https://daggerheart-loot.pages.dev';
const SUPA = 'https://test-project.supabase.co';
const KEY = 'sb_publishable_test';
const HID = '0b8f2c1e-1234-4abc-8def-0123456789ab';
const HB = 'hb_abcdefghijklmnop';
const TOKEN = 'A'.repeat(20) + 'b_c-' + 'z'.repeat(19);

const FILES = renderApiData(CATALOG.loot, CATALOG.audit, CATALOG.versions);

/* An edited catalog: the text of one record differs, so every data_version differs. */
function editedFiles() {
  const loot = structuredClone(CATALOG.loot);
  loot.items.core_item[0].ende = 'An edited description.';
  return renderApiData(loot, CATALOG.audit, CATALOG.versions);
}

const NAMES = {
  format: 'daggerheart-loot/names',
  version: 1,
  items: Object.fromEntries(
    [...Object.values(CATALOG.loot.items).flat(), ...CATALOG.loot.eq].map((r) => [
      r.id,
      [r.ru, r.en]
    ])
  ),
  sets: {},
  tables: {}
};

/* ---------- the stubs ---------- */

const state = {
  files: FILES,
  names: NAMES,
  assetFails: false,
  fetches: [],
  rpcCalls: [],
  rpc: () => ({ status: 200, body: null })
};

const json = (v, status = 200, headers = {}) =>
  new Response(typeof v === 'string' ? v : JSON.stringify(v), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers }
  });

const ENV = {
  SITE,
  PAGES_HOST: 'daggerheart-loot.pages.dev',
  SUPABASE_URL: SUPA,
  SUPABASE_KEY: KEY,
  ASSETS: {
    async fetch(url) {
      const path = String(url).slice(SITE.length);
      state.fetches.push(path);
      if (state.assetFails) throw new Error('assets down');
      if (path === 'names.json') return json(state.names);
      const body =
        typeof state.files === 'function' ? state.files(path) : state.files.get(path);
      return body === undefined ? new Response('missing', { status: 404 }) : json(body);
    }
  }
};

const realFetch = globalThis.fetch;
const realRandom = Math.random;

beforeEach(() => {
  clearCache();
  state.files = FILES;
  state.names = NAMES;
  state.assetFails = false;
  state.fetches = [];
  state.rpcCalls = [];
  state.rpc = () => ({ status: 200, body: null });
  globalThis.fetch = async (url, init) => {
    assert.ok(String(url).startsWith(SUPA + '/rest/v1/rpc/'), 'only Supabase RPCs: ' + url);
    const name = String(url).slice((SUPA + '/rest/v1/rpc/').length);
    const args = JSON.parse(init.body);
    state.rpcCalls.push({ name, args, headers: new Headers(init.headers) });
    const r = state.rpc(name, args);
    return json(r.body, r.status ?? 200);
  };
});
afterEach(() => {
  globalThis.fetch = realFetch;
  Math.random = realRandom;
});

/** Makes `Math.random` answer `values` in order, then 0. */
function random(...values) {
  let i = 0;
  Math.random = () => values[i++] ?? 0;
}

const call = (path, init = {}) => worker.fetch(new Request(HOST + path, init), ENV);
const post = (path, body, headers = {}) =>
  call(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body)
  });

/** Compares the body of `res` with fixtures/<name>.json byte for byte. */
async function fixture(name, res) {
  const body = await res.text();
  const file = join(FIXTURES, name + '.json');
  if (UPDATE) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, body);
  }
  assert.ok(
    existsSync(file),
    `The fixture ${name}.json is missing. Run with UPDATE_API_FIXTURES=1.`
  );
  assert.equal(body, readFileSync(file, 'utf8'), `${name}.json differs from the answer`);
  return JSON.parse(body);
}

function assertApiHeaders(res) {
  assert.equal(res.headers.get('access-control-allow-origin'), '*');
  assert.equal(res.headers.get('access-control-allow-credentials'), null);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(
    res.headers.get('content-security-policy'),
    "default-src 'none'; frame-ancestors 'none'; sandbox"
  );
  assert.equal(res.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.equal(res.headers.get('referrer-policy'), 'no-referrer');
  assert.equal(res.headers.get('vary'), null);
}

/* ---------- homebrew and list answers ---------- */

const snapshot = (over = {}) => ({
  id: HB,
  src: 'homebrew',
  kind: 'item',
  en: 'Lantern',
  ru: 'Фонарь',
  ende: 'It **glows**.',
  rud: 'Он **светится**.',
  ...over
});
const itemAnswer = (item = snapshot(), extra = {}) => ({
  hid: HID,
  mine: false,
  revision: '3',
  item,
  related: [],
  updated_at: '2026-11-12T10:00:00Z',
  ...extra
});
const entry = (over = {}) => ({
  id: 'e1',
  item_key: 'ci1',
  source: 'official',
  position: 0,
  quantity: 2,
  price_coins: null,
  player_note: '',
  snapshot: null,
  ...over
});
const listAnswer = (entries, audience = 'player') => ({
  audience,
  revision: 5,
  updated_at: '2026-11-12T10:00:00Z',
  topic_key: 'topic',
  list: {
    name: 'Loot',
    money_mode: 'bag',
    player_note: 'Players see this.',
    ...(audience === 'gm' ? { gm_note: 'Only the GM sees this.' } : {})
  },
  entries
});

/* ---------- tests ---------- */

describe('reads', () => {
  it('answers the roll sections and the tables with an ETag', async () => {
    const res = await call('/api/v1/rolls');
    assert.equal(res.status, 200);
    assertApiHeaders(res);
    assert.equal(res.headers.get('content-type'), 'application/json; charset=utf-8');
    assert.equal(res.headers.get('cache-control'), 'public, max-age=300');
    const body = await fixture('rolls', res);
    assert.equal(res.headers.get('etag'), projectionTag(body.data_version));
    assert.equal(body.sections.length, 18);
    await fixture('tables', await call('/api/v1/tables'));
  });

  it('answers 304 to a matching If-None-Match', async () => {
    const first = await call('/api/v1/tables');
    const res = await call('/api/v1/tables', {
      headers: { 'If-None-Match': first.headers.get('etag') }
    });
    assert.equal(res.status, 304);
    assertApiHeaders(res);
    assert.equal(await res.text(), '');
    assert.equal(res.headers.get('etag'), first.headers.get('etag'));
  });

  it('answers HEAD with the headers of GET and no body', async () => {
    const res = await call('/api/v1/rolls', { method: 'HEAD' });
    assert.equal(res.status, 200);
    assertApiHeaders(res);
    assert.equal(await res.text(), '');
  });

  it('answers a table whole, and an equipment table by tier part', async () => {
    const whole = await fixture(
      'table-wondrous_environments',
      await call('/api/v1/tables/wondrous_environments')
    );
    assert.ok(whole.rows.length > 0 && !('part' in whole));
    assert.equal((await call('/api/v1/tables/wondrous')).status, 200);
    const part = await fixture(
      'table-eq_weapon-1',
      await call('/api/v1/tables/eq_weapon?part=1')
    );
    assert.equal(part.part, '1');
    assert.ok(part.rows.every((r) => r.part === '1'));
    const voa = await fixture(
      'table-vault_of_ages-A',
      await call('/api/v1/tables/vault_of_ages?part=A')
    );
    assert.ok(voa.rows.length > 1);
    assert.ok(voa.rows.every((r) => r.part === 'A' && r.tier === null));
    const none = await fixture(
      'table-eq_weapon-none',
      await call('/api/v1/tables/eq_weapon?part=none')
    );
    assert.deepEqual(
      none.rows.map((r) => [r.id, r.tier, r.part]),
      [['voa4_a3', null, 'none']]
    );
    assert.doesNotMatch(none.rows[0].statline.ru, /Ранг|Артефакт|undefined|null/);
  });

  it('answers 404 for the retired part A of an equipment table, and an empty part none as no rows', async () => {
    assert.equal((await call('/api/v1/tables/eq_weapon?part=A')).status, 404);
    const armor = await call('/api/v1/tables/eq_armor?part=none');
    assert.equal(armor.status, 200);
    assert.deepEqual((await armor.json()).rows, []);
  });

  it('reads a retired tier of an equipment filter as no filter, and the section of vault_of_ages as one', async () => {
    const rows = async (path) => (await (await call('/api/v1/tables/' + path)).json()).rows;
    assert.deepEqual(
      await rows('eq_weapon?part=1&filter=f_tier-A'),
      await rows('eq_weapon?part=1')
    );
    assert.deepEqual(await rows('eq_weapon?part=none&filter=f_tier-2'), []);
    assert.deepEqual(
      (await rows('vault_of_ages?filter=f_tier-A')).map((r) => r.part),
      ['A', 'A', 'A', 'A']
    );
  });

  it('rolls the artifacts and the cursed objects as parts of vault_of_ages', async () => {
    for (const [part, ids] of [
      ['A', ['voa2_a1', 'voa2_a2', 'voa4_a2', 'voa4_a3']],
      ['C', ['voa2_c1']]
    ]) {
      const res = await post('/api/v1/rolls/vault_of_ages', { part, value: 1 });
      const body = await res.json();
      assert.equal(res.status, 200, part);
      assert.equal(body.dice.max, ids.length, part);
      assert.equal(body.results[0].record.id, ids[0]);
    }
  });

  it('answers 400 with the part list on an equipment table without part', async () => {
    const res = await call('/api/v1/tables/eq_weapon');
    assert.equal(res.status, 400);
    const body = await fixture('error-table-part-required', res);
    assert.equal(body.error.code, 'bad_request');
    assert.match(body.error.message, /part/);
    assert.match(body.error.message, /1, 2, 3, 4, none/);
  });

  it('answers 404 for an unknown table, part, record and path', async () => {
    assert.equal((await call('/api/v1/tables/zzzz')).status, 404);
    assert.equal((await call('/api/v1/tables/homebrew')).status, 404);
    assert.equal((await call('/api/v1/tables/eq_weapon?part=9')).status, 404);
    const res = await call('/api/v1/records/zzzz');
    assert.equal(res.status, 404);
    assertApiHeaders(res);
    await fixture('error-not-found', res);
  });

  it('answers a catalog record', async () => {
    const res = await call('/api/v1/records/ci1');
    const body = await fixture('record-ci1', res);
    assert.equal(body.rights.license, 'dpcgl');
    assert.equal(body.id, body.key);
    assert.equal(
      res.headers.get('etag'),
      projectionTag(JSON.parse(FILES.get('apidata/version.json')).data_version)
    );
    const weapon = await fixture('record-q23', await call('/api/v1/records/q23'));
    assert.equal(weapon.stats.alt.range, 'melee');
    assert.equal(weapon.rights.license, 'dpcgl');
    assert.match(weapon.link.ru, /\/i\/q23\?v=/);
    const owner = await call('/api/v1/records/ci2');
    assert.equal((await owner.json()).rights.license, 'owner');
  });

  it('answers the OpenAPI document', async () => {
    const res = await call('/api/v1/openapi.json');
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), OPENAPI);
  });

  it('names the API version in the ETag of a projection, so a release revalidates', async () => {
    const res = await call('/api/v1/tables');
    const { data_version: dv } = await res.json();
    assert.equal(res.headers.get('etag'), `"${dv}-1.8.0"`);
    const bare = await call('/api/v1/tables', { headers: { 'If-None-Match': `"${dv}"` } });
    assert.equal(bare.status, 200);
    const held = await call('/api/v1/tables', {
      headers: { 'If-None-Match': res.headers.get('etag') }
    });
    assert.equal(held.status, 304);
  });

  it('derives the OpenAPI ETag from the document, so an edit without a version bump revalidates', async () => {
    const res = await call('/api/v1/openapi.json');
    const etag = res.headers.get('etag');
    assert.equal(etag, `"${OPENAPI_ETAG}"`);
    assert.ok(etag.startsWith(`"${OPENAPI.info.version}-`));
    assert.notEqual(etag, `"${OPENAPI.info.version}"`);
    const again = await call('/api/v1/openapi.json', { headers: { 'If-None-Match': etag } });
    assert.equal(again.status, 304);
  });

  it('answers the index at /api/v1/ with the documents, the sign-in rules and the limits', async () => {
    const res = await call('/api/v1/');
    assert.equal(res.status, 200);
    assertApiHeaders(res);
    assert.equal(res.headers.get('etag'), `"${OPENAPI_ETAG}"`);
    const body = await fixture('index', res);
    assert.equal(body.format, 'daggerheart-loot/api-index');
    assert.equal(body.api_version, OPENAPI.info.version);
    assert.equal(body.links.openapi, SITE + 'api/v1/openapi.json');
    assert.equal(body.links.llms_txt, SITE + 'llms.txt');
    assert.equal(body.links.developers.en, SITE + 'pages/en/developers.html');
    assert.equal(body.links.mcp, OPENAPI.info['x-mcp-endpoint']);
    assert.equal(body.links.mcp_me, OPENAPI.info['x-mcp-me-endpoint']);
    assert.match(
      body.auth.account,
      /answer 401 without a token and after the user disconnects the app/
    );
    assert.equal(body.limits.search_rows, 50);
    assert.equal((await call('/api/v1/', { method: 'POST' })).status, 405);
  });
});

describe('rolls', () => {
  it('rolls the Core mode with dice, and resolves a typed number', async () => {
    random(0.3, 0.3);
    const dice = await post('/api/v1/rolls/std', { dice: 2, sources: ['core'] });
    assert.equal(dice.headers.get('cache-control'), 'no-store');
    const body = await fixture('roll-std-dice', dice);
    assert.deepEqual(body.dice, { kind: 'nd12', count: 2, faces: [4, 4], total: 8 });
    assert.ok(body.results.length <= 4);
    const typed = await fixture(
      'roll-std-typed',
      await post('/api/v1/rolls/std', { total: 3 })
    );
    assert.deepEqual(typed.dice, { kind: 'typed', total: 3 });
    assert.equal(typed.results.length, 4);
    assert.ok(typed.results.every((r) => r.n === 3));
  });

  it('rolls the alternate tables, with and without a critical success', async () => {
    random(0.1, 0.4);
    const plain = await fixture(
      'roll-alt-plain',
      await post('/api/v1/rolls/alt', { rarity: 'common' })
    );
    assert.deepEqual(plain.dice, { kind: 'duality', hope: 2, fear: 5, crit: false });
    assert.ok(!('bump' in plain));
    assert.deepEqual(
      plain.results.map((r) => r.col),
      ['hope', 'fear', 'hope', 'fear']
    );
    random(0.3, 0.3);
    const crit = await fixture(
      'roll-alt-crit',
      await post('/api/v1/rolls/alt', { rarity: 'common' })
    );
    assert.deepEqual(crit.bump, { rarity: 'uncommon' });
    const top = await fixture(
      'roll-alt-legendary-crit',
      await post('/api/v1/rolls/alt', { rarity: 'legendary', hope: 4, fear: 4 })
    );
    assert.equal(top.dice.crit, true);
    assert.ok(!('bump' in top));
  });

  it('rolls a table, a part and a typed value', async () => {
    random(0.5);
    const table = await fixture(
      'roll-table',
      await post('/api/v1/rolls/wondrous_environments', {})
    );
    assert.equal(table.dice.kind, 'pick');
    assert.equal(table.results.length, 1);
    assert.equal(table.results[0].n, table.dice.value);
    const part = await fixture(
      'roll-part',
      await post('/api/v1/rolls/vault_of_ages', { part: '1', value: 2 })
    );
    assert.equal(part.part, '1');
    assert.equal(part.results[0].n, 2);
    assert.equal((await post('/api/v1/rolls/wondrous', { value: 1 })).status, 200);
  });

  it('answers an empty application/json body on a table roll, and any case of the media type', async () => {
    const empty = await call('/api/v1/rolls/dread_gm_toolbox', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    assert.equal(empty.status, 200);
    const mixed = await post(
      '/api/v1/rolls/dread_gm_toolbox',
      {},
      { 'Content-Type': 'Application/JSON; charset=utf-8' }
    );
    assert.equal(mixed.status, 200);
  });

  it('refuses a bad body with the field named', async () => {
    const both = await post('/api/v1/rolls/std', { dice: 1, total: 2 });
    assert.equal(both.status, 400);
    assert.match((await fixture('error-roll-std-both', both)).error.message, /dice/);
    assert.equal((await post('/api/v1/rolls/std', {})).status, 400);
    assert.equal((await post('/api/v1/rolls/alt', { rarity: 'mythic' })).status, 400);
    assert.equal((await post('/api/v1/rolls/alt', { rarity: 'rare', hope: 3 })).status, 400);
    assert.equal((await post('/api/v1/rolls/vault_of_ages', {})).status, 400);
    assert.equal((await post('/api/v1/rolls/vault_of_ages', { part: 'Q' })).status, 404);
    assert.equal((await post('/api/v1/rolls/dread', { value: 9999 })).status, 400);
    assert.equal((await post('/api/v1/rolls/std', '{nope')).status, 400);
    assert.equal((await post('/api/v1/rolls/std', '[1]')).status, 400);
  });

  it('refuses a non-JSON body before reading it, and a large body', async () => {
    const text = await call('/api/v1/rolls/std', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: 'dice=1'
    });
    assert.equal(text.status, 415);
    assertApiHeaders(text);
    assert.equal(
      (await fixture('error-unsupported-media-type', text)).error.code,
      'unsupported_media_type'
    );
    assert.equal((await post('/api/v1/rolls/std', { pad: 'x'.repeat(4097) })).status, 413);
    const big = await post('/api/v1/rolls/std', ' '.repeat(4097));
    assert.equal(big.status, 413);
    await fixture('error-too-large', big);
  });

  it('answers 405 before the section check, and 404 for an unknown section', async () => {
    const put = await call('/api/v1/rolls/zzzz', { method: 'PUT', body: 'text' });
    assert.equal(put.status, 405);
    assert.equal(put.headers.get('allow'), 'POST, OPTIONS');
    assert.equal((await post('/api/v1/rolls/zzzz', {})).status, 404);
    const get = await call('/api/v1/rolls/std');
    assert.equal(get.status, 405);
    await fixture('error-method-not-allowed', get);
  });

  it('gives a 2049-character run no section', async () => {
    assert.equal((await post('/api/v1/rolls/' + 'a'.repeat(2049), {})).status, 404);
    assert.equal((await call('/api/v1/records/' + 'a'.repeat(2049))).status, 404);
  });

  it('rolls every section by its id and by its old id', async () => {
    const rolls = JSON.parse(FILES.get('apidata/rolls.json'));
    for (const s of rolls.sections) {
      const body =
        s.mode === 'part'
          ? { part: s.parts[0].id }
          : s.mode === 'alt'
            ? { rarity: 'common' }
            : s.mode === 'std'
              ? { dice: 1 }
              : s.mode === 'set'
                ? { count: 1 }
                : {};
      const res = await post('/api/v1/rolls/' + s.id, body);
      assert.equal(res.status, 200, s.id);
      for (const alias of s.ids)
        assert.equal((await post('/api/v1/rolls/' + alias, body)).status, 200, alias);
    }
  });
});

describe('the whole-catalog draw', () => {
  const ENTRIES = catalogEntries(buildIndex(CATALOG.loot));
  const TYPES = ['weapon', 'secondary', 'armor', 'item', 'consumable'];
  const poolsOf = (choice) => {
    const p = catalogPools(ENTRIES, { tiers: [], books: [], frames: [], ...choice });
    return Object.fromEntries(TYPES.map((t) => [t, p.byType[t].length]));
  };
  const typeOf = (id) => ENTRIES.find((e) => e.id === id).type;
  const draw = async (body) => {
    const res = await post('/api/v1/rolls/catalog', body);
    return { status: res.status, body: await res.json() };
  };

  it('draws count records from every type, in type order, with the pools before exclude', async () => {
    random(0.1, 0.5, 0.9, 0.3, 0.7, 0.2);
    const res = await post('/api/v1/rolls/catalog', { count: 3, tiers: ['2'] });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    const body = await fixture('roll-catalog', res);
    assert.equal(body.format, 'daggerheart-loot/api-roll');
    assert.equal(body.section, 'catalog');
    assert.deepEqual(body.dice, { kind: 'draw', count: 3, pool: poolsOf({ tiers: ['2'] }) });
    assert.equal(body.results.length, 3);
    const ranks = body.results.map((r) => TYPES.indexOf(typeOf(r.record.id)));
    assert.deepEqual(
      ranks,
      [...ranks].sort((a, b) => a - b)
    );
    for (const r of body.results) {
      const { tiers } = ENTRIES.find((e) => e.id === r.record.id);
      assert.ok(tiers.length === 0 || tiers.includes('2'), r.record.id);
      assert.ok(Number.isInteger(r.n) && r.n >= 1);
    }
  });

  it('draws a record with no tier at each tier, and refuses the retired tiers A and C', async () => {
    const ff = ENTRIES.filter((e) => e.src === 'ff');
    assert.ok(ff.length > 0 && ff.every((e) => e.tiers.length === 0));
    for (const tier of ['1', '2', '3', '4']) {
      const choice = { tiers: [tier], books: ['ff'] };
      const { status, body } = await draw({ count: 5, ...choice });
      assert.equal(status, 200, tier);
      assert.deepEqual(body.dice.pool, poolsOf(choice), tier);
      assert.equal(body.dice.pool.consumable, ff.length, tier);
      assert.ok(body.results.length > 0, tier);
    }
    for (const tier of ['A', 'C']) {
      const { status, body } = await draw({ count: 1, tiers: [tier], books: ['ff'] });
      assert.deepEqual([status, body.error.code], [400, 'bad_request'], tier);
      assert.match(body.error.message, /tiers.*: 1, 2, 3, 4\./, tier);
      const search = await call('/api/v1/records?tier=' + tier);
      assert.equal(search.status, 400, tier);
      assert.match((await search.json()).error.message, /tier.*1, 2, 3, 4\b(?!, )/, tier);
    }
  });

  it('draws counts by type from the picked books, a missing key as 0', async () => {
    random(0.4, 0.6, 0.2, 0.8, 0.1);
    const res = await post('/api/v1/rolls/catalog', {
      counts: { weapon: 2, armor: 1, consumable: 2 },
      books: ['core', 'hnf']
    });
    const body = await fixture('roll-catalog-types', res);
    const want = { weapon: 2, secondary: 0, armor: 1, item: 0, consumable: 2 };
    const pool = poolsOf({ books: ['core', 'hnf'] });
    for (const t of TYPES) {
      if (!want[t]) pool[t] = 0;
      want[t] = Math.min(want[t], pool[t]);
    }
    assert.deepEqual(body.dice, { kind: 'draw', counts: want, pool });
    assert.deepEqual(
      body.results.map((r) => typeOf(r.record.id)),
      TYPES.flatMap((t) => Array(want[t]).fill(t))
    );
    for (const r of body.results) assert.ok(['core', 'hnf'].includes(r.record.source.id));
  });

  it('answers the pools of the app for a tier, a book and each frame', async () => {
    for (const choice of [
      { tiers: ['1'] },
      { tiers: ['1', '4'] },
      { books: ['voa'] },
      { tiers: ['1'], books: ['voa'] },
      ...['beast_feast', 'colossus', 'dark_heart', 'motherboard'].map((f) => ({
        frames: [f]
      }))
    ]) {
      const { status, body } = await draw({ count: 1, ...choice });
      assert.equal(status, 200, JSON.stringify(choice));
      assert.deepEqual(body.dice.pool, poolsOf(choice), JSON.stringify(choice));
    }
    /* The cursed object alone: a tier 1 roll of its book, the other records kept out. */
    const others = ENTRIES.filter((e) => e.src === 'voa' && e.id !== 'voa2_c1');
    const cursed = await draw({
      count: 5,
      tiers: ['1'],
      books: ['voa'],
      exclude: others.map((e) => e.id)
    });
    assert.equal(cursed.body.results.length, 1);
    assert.equal(cursed.body.results[0].record.id, 'voa2_c1');
    assert.equal(cursed.body.results[0].record.tier, null);
    assert.ok(poolsOf({ frames: ['beast_feast'] }).weapon > poolsOf({}).weapon);
  });

  it('takes an empty exclude and an empty frames as the default', async () => {
    random(0.3, 0.6);
    const a = await (await post('/api/v1/rolls/catalog', { count: 2 })).text();
    random(0.3, 0.6);
    const b = await (
      await post('/api/v1/rolls/catalog', { count: 2, exclude: [], frames: [] })
    ).text();
    assert.equal(a, b);
  });

  it('removes the whole entry of an excluded id: one rung keeps its line out at every tier', async () => {
    const rungs = ENTRIES.filter((e) => e.src === 'arazo');
    assert.ok(rungs.length > 1 && new Set(rungs.map((e) => e.line)).size === 1);
    const all = await draw({ counts: { weapon: 5 }, books: ['arazo'] });
    assert.deepEqual([all.body.dice.pool.weapon, all.body.results.length], [1, 1]);
    for (const rung of rungs) {
      const out = await draw({ counts: { weapon: 5 }, books: ['arazo'], exclude: [rung.id] });
      assert.equal(out.status, 200);
      assert.deepEqual(out.body.results, [], rung.id);
      assert.equal(out.body.dice.pool.weapon, 1);
      assert.equal(out.body.dice.counts.weapon, 0);
    }
  });

  it('answers 200 with no results when every asked pool is empty', async () => {
    const { status, body } = await draw({ counts: { weapon: 3 }, books: ['ff'] });
    assert.equal(status, 200);
    assert.deepEqual(body.results, []);
    assert.deepEqual(body.dice.counts, {
      weapon: 0,
      secondary: 0,
      armor: 0,
      item: 0,
      consumable: 0
    });
    assert.equal(body.dice.pool.weapon, 0);
  });

  it('draws up to draw_records records, no record and no line twice', async () => {
    for (let k = 0; k < 20; k++) {
      const { body } = await draw({ count: DRAW_RECORDS });
      assert.equal(body.results.length, DRAW_RECORDS);
      const keys = body.results.map((r) => {
        const e = ENTRIES.find((x) => x.id === r.record.id);
        return e.line === 0 ? e.id : 'line:' + e.line;
      });
      assert.equal(new Set(keys).size, keys.length);
    }
  });

  it('refuses a bad draw body with the field named', async () => {
    const both = await post('/api/v1/rolls/catalog', { count: 1, counts: { item: 1 } });
    assert.equal(both.status, 400);
    assert.match((await fixture('error-roll-catalog-both', both)).error.message, /count/);
    const ids = (n) => Array.from({ length: n }, (_, i) => 'r' + String(i));
    for (const [body, field] of [
      [{}, /count/],
      [{ count: DRAW_RECORDS + 1 }, /count/],
      [{ count: 0 }, /count/],
      [{ counts: {} }, /counts/],
      [{ counts: { weapon: DRAW_RECORDS, item: 1 } }, /counts/],
      [{ counts: { shield: 1 } }, /counts/],
      [{ counts: { item: 1.5 } }, /counts/],
      [{ count: 1, tiers: [] }, /tiers/],
      [{ count: 1, books: [] }, /books/],
      [{ count: 1, books: ['zzz'] }, /books/],
      [
        { count: 1, frames: ['beast_feast', 'colossus', 'dark_heart', 'motherboard', 'x'] },
        /frames/
      ],
      [{ count: 1, exclude: ids(51) }, /exclude/],
      [{ count: 1, exclude: ['bad id'] }, /exclude/]
    ]) {
      const res = await draw(body);
      assert.equal(res.status, 400, JSON.stringify(body));
      assert.match(res.body.error.message, field, JSON.stringify(body));
    }
    assert.equal((await draw({ count: 1, exclude: ids(50) })).status, 200);
  });

  it('reads the draw files once while the isolate keeps them, and only the asked ones for counts', async () => {
    const reads = (t) => state.fetches.filter((p) => p === `apidata/draw/${t}.json`).length;
    const { body } = await draw({ counts: { armor: 1, item: 0 } });
    for (const t of TYPES) assert.equal(reads(t), t === 'armor' ? 1 : 0, t);
    for (const t of TYPES) if (t !== 'armor') assert.equal(body.dice.pool[t], 0, t);
    assert.ok(body.dice.pool.armor > 0);
    await draw({ count: 2 });
    await draw({ count: 2 });
    for (const t of TYPES) assert.equal(reads(t), 1, t);
  });

  it('reads the files again once when a chunk names another data_version, then answers 503', async () => {
    const edited = editedFiles();
    const mixed = new Map(FILES);
    for (const [path, body] of edited)
      if (path.startsWith('api/v1/catalog/')) mixed.set(path, body);
    state.files = mixed;
    const res = await post('/api/v1/rolls/catalog', { count: 1 });
    assert.equal(res.status, 503);
    assert.equal(state.fetches.filter((p) => p === 'apidata/draw/weapon.json').length, 2);
    state.files = FILES;
  });
});

describe('homebrew items and shared lists', () => {
  it('answers a homebrew item with the neutral record', async () => {
    state.rpc = () => ({
      body: itemAnswer(snapshot({ refs: ['vicious-entangle'], set: 'ember-spark' }))
    });
    const res = await call('/api/v1/homebrew-items/' + HID.toUpperCase());
    assert.equal(res.headers.get('cache-control'), 'no-store');
    const body = await fixture('homebrew-item', res);
    assert.equal(body.id, HID);
    assert.equal(body.key, HB);
    assert.equal(body.origin, 'homebrew');
    assert.equal(body.rights.license, 'owner');
    assert.deepEqual(state.rpcCalls[0].args, { p_id: HID });
    assert.ok(body.set.members.includes(HB));
  });

  it('answers 404 for an unknown item and 404 for a bad id', async () => {
    assert.equal((await call('/api/v1/homebrew-items/' + HID)).status, 404);
    assert.equal((await call('/api/v1/homebrew-items/nope')).status, 404);
    assert.equal(state.rpcCalls.length, 1);
  });

  it('answers 422 for an answer past 65536 bytes, 503 for a failure', async () => {
    state.rpc = () => ({ body: itemAnswer(snapshot({ ende: 'x'.repeat(70000) })) });
    const big = await call('/api/v1/homebrew-items/' + HID);
    assert.equal(big.status, 422);
    assert.equal((await fixture('error-answer-too-large', big)).error.code, 'answer_too_large');
    state.rpc = () => ({ status: 500, body: { message: 'boom' } });
    const down = await call('/api/v1/homebrew-items/' + HID);
    assert.equal(down.status, 503);
    assertApiHeaders(down);
    await fixture('error-unavailable', down);
  });

  it('answers a players list and a GM list', async () => {
    const entries = [
      entry(),
      entry({
        id: 'e2',
        item_key: HB,
        source: 'homebrew',
        position: 1,
        hid: HID,
        snapshot: snapshot()
      }),
      entry({ id: 'e3', item_key: 'zzz', position: 2 })
    ];
    state.rpc = () => ({ body: listAnswer(entries) });
    const player = await fixture(
      'shared-list-player',
      await call('/api/v1/shared-lists/' + TOKEN)
    );
    assert.equal(player.entries.length, 2);
    assert.equal(player.dropped, 1);
    assert.ok(!('gm_note' in player));
    assert.equal(player.entries[1].record.key, HB);
    assert.deepEqual(state.rpcCalls[0].args, { p_token: TOKEN });
    state.rpc = () => ({
      body: listAnswer(
        entries.map((e) => ({ ...e, gm_note: 'g', gm_only: false })),
        'gm'
      )
    });
    const gm = await fixture('shared-list-gm', await call('/api/v1/shared-lists/' + TOKEN));
    assert.equal(gm.gm_note, 'Only the GM sees this.');
    assert.equal(gm.entries[0].gm_only, false);
  });

  it('answers 404 for a stopped share and for a short token', async () => {
    assert.equal((await call('/api/v1/shared-lists/' + TOKEN)).status, 404);
    assert.equal((await call('/api/v1/shared-lists/short')).status, 404);
    assert.equal(state.rpcCalls.length, 1);
  });

  it('ignores an Authorization header and never forwards it', async () => {
    state.rpc = (name) => ({
      body: name === 'get_homebrew_item' ? itemAnswer() : listAnswer([entry()])
    });
    for (const path of ['/api/v1/homebrew-items/' + HID, '/api/v1/shared-lists/' + TOKEN]) {
      const plain = await (await call(path)).text();
      clearCache();
      const authed = await (
        await call(path, { headers: { Authorization: 'Bearer secret' } })
      ).text();
      assert.equal(authed, plain);
    }
    assert.equal(state.rpcCalls.length, 4);
    for (const c of state.rpcCalls) {
      assert.equal(c.headers.get('authorization'), null);
      assert.equal(c.headers.get('apikey'), KEY);
    }
  });

  it('measures how many entries fit under the 65536-byte cap', (t) => {
    const size = (v) => Buffer.byteLength(JSON.stringify(v));
    const fit = (make, audience) => {
      let n = 1;
      while (size(listAnswer(make(n + 1), audience)) <= 65536) n++;
      return n;
    };
    const catalog = (n) =>
      Array.from({ length: n }, (_, i) =>
        entry({
          id: '5b0f3c1e-1234-4abc-8def-' + String(i).padStart(12, '0'),
          item_key: 'ci' + String(1 + (i % 60)),
          position: i
        })
      );
    const longText = {
      ende: 'x'.repeat(1500),
      rud: 'я'.repeat(1500),
      ru: 'я'.repeat(60),
      en: 'x'.repeat(60)
    };
    const homebrew = (n) =>
      Array.from({ length: n }, (_, i) => {
        const key = 'hb_' + 'a'.repeat(15) + String.fromCharCode(97 + (i % 26));
        return entry({
          id: 'e' + String(i),
          item_key: key,
          source: 'homebrew',
          position: i,
          hid: '5b0f3c1e-1234-4abc-8def-' + String(i).padStart(12, '0'),
          snapshot: snapshot({ id: key, ...longText })
        });
      });
    const counts = {
      catalogPlayers: fit(catalog, 'player'),
      catalogGm: fit(
        (n) => catalog(n).map((e) => ({ ...e, gm_note: '', gm_only: false })),
        'gm'
      ),
      homebrew: fit(homebrew, 'player')
    };
    t.diagnostic(JSON.stringify(counts));
    assert.ok(
      counts.catalogPlayers >= 300 && counts.catalogPlayers <= 600,
      'players ' + counts.catalogPlayers
    );
    assert.ok(
      counts.catalogGm >= 250 && counts.catalogGm < counts.catalogPlayers,
      'gm ' + counts.catalogGm
    );
    assert.ok(counts.homebrew >= 6 && counts.homebrew <= 16, 'homebrew ' + counts.homebrew);
  });
});

describe('CORS and routing', () => {
  it('answers a preflight on any path under /api/ with no file read', async () => {
    for (const path of [
      '/api/v1/rolls',
      '/api/v1/rolls/std',
      '/api/v1/nope',
      '/api',
      '/api/'
    ]) {
      const res = await call(path, {
        method: 'OPTIONS',
        headers: { Origin: 'https://example.org', 'Access-Control-Request-Method': 'POST' }
      });
      assert.equal(res.status, 204, path);
      assert.equal(await res.text(), '');
      assert.equal(res.headers.get('access-control-allow-origin'), '*');
      assert.equal(res.headers.get('access-control-allow-methods'), 'GET, POST, OPTIONS');
      assert.equal(res.headers.get('access-control-allow-headers'), 'Content-Type');
      assert.equal(res.headers.get('access-control-max-age'), '86400');
      assert.equal(res.headers.get('access-control-allow-credentials'), null);
      assert.equal(res.headers.get('vary'), null);
      assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    }
    assert.deepEqual(state.fetches, []);
    assert.deepEqual(state.rpcCalls, []);
  });

  it('carries the CORS and security headers on every answer', async () => {
    state.rpc = () => ({ body: null });
    const answers = [
      await call('/api/v1/rolls'),
      await call('/api/v1/rolls', { headers: { 'If-None-Match': '*' } }),
      await call('/api/v1/records/zzzz'),
      await call('/api/v1/rolls', { method: 'DELETE' }),
      await call('/api'),
      await call('/api/v1/nope'),
      await post('/api/v1/rolls/std', 'nope'),
      await call('/api/v1/rolls', { method: 'HEAD' })
    ];
    for (const res of answers) assertApiHeaders(res);
    assert.deepEqual(
      answers.map((r) => r.status),
      [200, 304, 404, 405, 404, 404, 400, 200]
    );
    assert.equal(answers[3].headers.get('allow'), 'GET, HEAD, OPTIONS');
  });

  it('answers a thrown error as JSON with the security headers', async () => {
    const env = {
      ...ENV,
      SUPABASE_URL: {
        toString() {
          throw new Error('boom');
        }
      }
    };
    const res = await worker.fetch(new Request(HOST + '/api/v1/rolls'), env);
    assert.equal(res.status, 503);
    assertApiHeaders(res);
    assert.equal(res.headers.get('content-type'), 'application/json; charset=utf-8');
    assert.equal((await res.json()).error.code, 'unavailable');
  });

  it('answers 503 when ASSETS fails', async () => {
    state.assetFails = true;
    const res = await call('/api/v1/rolls');
    assert.equal(res.status, 503);
    assertApiHeaders(res);
  });

  it('keeps the host guard first, with no CORS header', async () => {
    const res = await worker.fetch(
      new Request('https://abc123.daggerheart-loot.pages.dev/api/v1/rolls?x=1', {
        method: 'OPTIONS'
      }),
      ENV
    );
    assert.equal(res.status, 301);
    assert.equal(res.headers.get('access-control-allow-origin'), null);
    assert.equal(res.headers.get('location'), HOST + '/api/v1/rolls?x=1');
  });

  it('leaves the cards and the other paths to the worker', async () => {
    assert.equal((await call('/mcp')).status, 405);
    assert.equal((await call('/api/v1/catalog/index.json')).status, 404);
  });
});

describe('two data versions', () => {
  it('re-reads a cached file once, then answers the right record', async () => {
    assert.equal((await call('/api/v1/records/ci1')).status, 200);
    const other = editedFiles();
    state.files = other;
    state.fetches = [];
    const res = await call('/api/v1/records/ci1');
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.text.en, 'An edited description.');
    assert.equal(state.fetches.filter((p) => p === 'apidata/records/index.json').length, 1);
  });

  it('answers 503 at the second mismatch', async () => {
    assert.equal((await call('/api/v1/records/ci1')).status, 200);
    const other = editedFiles();
    state.files = (path) => (path.startsWith('apidata/') ? FILES.get(path) : other.get(path));
    const res = await call('/api/v1/records/ci1');
    assert.equal(res.status, 503);
    assertApiHeaders(res);
  });
});

describe('one record per line', () => {
  const chunkOf = (id) => {
    const index = JSON.parse(FILES.get('apidata/records/index.json'));
    return index.chunks.findIndex((ids) => ids.includes(id));
  };

  it('answers a record from the line that holds it', async () => {
    const res = await call('/api/v1/records/ci1');
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.id, 'ci1');
    assert.match(body.link.ru, /\/i\/ci1\?v=[0-9a-z]+$/);
    const n = chunkOf('ci1');
    assert.deepEqual(
      state.fetches.filter((p) => p.startsWith('api/v1/catalog/')),
      [`api/v1/catalog/${String(n)}.json`]
    );
  });

  it('answers 503 after one re-read when the line holds another id', async () => {
    const n = chunkOf('ci1');
    const path = `api/v1/catalog/${String(n)}.json`;
    const lines = FILES.get(path).split('\n');
    const pos = JSON.parse(FILES.get('apidata/records/index.json')).chunks[n].indexOf('ci1');
    [lines[pos + 1], lines[pos + 2]] = [lines[pos + 2], lines[pos + 1]];
    const broken = new Map(FILES);
    broken.set(path, lines.join('\n'));
    state.files = broken;
    const res = await call('/api/v1/records/ci1');
    assert.equal(res.status, 503);
    assert.equal(state.fetches.filter((p) => p === path).length, 2);
  });

  it('builds the index of a roll file once while the isolate keeps the file', async () => {
    const first = await post('/api/v1/rolls/std', { total: 3 });
    assert.equal(first.status, 200);
    assert.equal((await post('/api/v1/rolls/std', { total: 3 })).status, 200);
    assert.equal(state.fetches.filter((p) => p === 'apidata/roll/std.json').length, 1);
    const chunkReads = state.fetches.filter((p) => p.startsWith('api/v1/catalog/')).length;
    assert.ok(chunkReads >= 2);
  });

  it('calls the index builder once for two rolls of one cached file', async () => {
    let builds = 0;
    const service = createService({
      assets: async (path) => JSON.parse(FILES.get(path)),
      text: async (path) => FILES.get(path),
      bytes: async (path) => new TextEncoder().encode(FILES.get(path)),
      rpc: async () => ({ value: null }),
      site: { base: SITE, art: SITE },
      cache: new Map(),
      build: (data) => {
        builds += 1;
        return buildIndex(data);
      }
    });
    await service.roll('std', parseRollBody('std', { total: 3 }));
    await service.roll('std', parseRollBody('std', { total: 3 }));
    assert.equal(builds, 1);
  });

  it('decodes only the head and the answered record line of each chunk a batch read reads', async () => {
    const whole = wholeFiles();
    const enc = new TextEncoder();
    let decoded = 0;
    const utf8 = new TextDecoder();
    const service = createService({
      assets: async (path) => JSON.parse(whole.get(path)),
      text: async (path) => whole.get(path),
      bytes: async (path) => enc.encode(whole.get(path)),
      decode: (b) => ((decoded += b.byteLength), utf8.decode(b)),
      rpc: async () => ({ value: null }),
      site: { base: SITE, art: SITE },
      cache: new Map()
    });
    const wide = JSON.parse(whole.get('apidata/records/index.json')).chunks;
    const ten = wide.slice(0, 10).map((list) => list[0]);
    const { body } = await service.getRecords(ten);
    assert.equal(body.records.length, 10);
    const lineBytes = body.records.reduce(
      (n, r) => n + enc.encode(JSON.stringify(r)).byteLength + 1,
      0
    );
    const chunkBytes = wide
      .slice(0, 10)
      .reduce(
        (n, _, i) => n + enc.encode(whole.get(`api/v1/catalog/${String(i)}.json`)).byteLength,
        0
      );
    const heads = wide
      .slice(0, 10)
      .reduce(
        (n, _, i) =>
          n +
          enc.encode(whole.get(`api/v1/catalog/${String(i)}.json`).split('\n', 1)[0])
            .byteLength,
        0
      );
    assert.equal(decoded, heads + lineBytes);
    assert.ok(decoded * 5 < chunkBytes, `${String(decoded)} of ${String(chunkBytes)} bytes`);
  });

  it('answers 503 when a roll row names a line that holds another id', async () => {
    const roll = JSON.parse(FILES.get('apidata/roll/std.json'));
    for (const rows of Object.values(roll.items)) for (const r of rows) r.l += 1;
    const broken = new Map(FILES);
    broken.set('apidata/roll/std.json', JSON.stringify(roll) + '\n');
    state.files = broken;
    const res = await post('/api/v1/rolls/std', { total: 3 });
    assert.equal(res.status, 503);
    assert.equal(state.fetches.filter((p) => p === 'apidata/roll/std.json').length, 2);
  });
});

describe('the catalog files', () => {
  it('renders the bulk catalog to its fixtures', () => {
    const paths = [...FILES.keys()].filter((p) => p.startsWith('api/v1/catalog/'));
    assert.ok(paths.includes('api/v1/catalog/index.json'));
    for (const path of paths) {
      const file = join(FIXTURES, 'catalog', path.slice('api/v1/catalog/'.length));
      if (UPDATE) {
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, FILES.get(path));
      }
      assert.ok(existsSync(file), `${path}: the fixture is missing`);
      assert.equal(
        FILES.get(path),
        readFileSync(file, 'utf8'),
        `${path} differs from its fixture`
      );
    }
  });

  it('lists every record once, in the chunk that holds it', () => {
    const index = JSON.parse(FILES.get('api/v1/catalog/index.json'));
    const seen = new Set();
    for (const { id, rev, chunk } of index.records) {
      assert.ok(!seen.has(id));
      seen.add(id);
      const file = JSON.parse(FILES.get(new URL(index.chunks[chunk]).pathname.slice(1)));
      assert.ok(file.records.some((r) => r.id === id));
      assert.equal(typeof rev, 'string');
    }
    assert.equal(
      index.data_version,
      JSON.parse(FILES.get('apidata/version.json')).data_version
    );
  });
});

describe('openapi.json and the parsers', () => {
  it('lists the paths the router answers', async () => {
    const samples = {
      '/api/v1/': 'GET',
      '/api/v1/openapi.json': 'GET',
      '/api/v1/rolls': 'GET',
      '/api/v1/rolls/{section}': 'POST',
      '/api/v1/tables': 'GET',
      '/api/v1/tables/{table}': 'GET',
      '/api/v1/records': 'GET',
      '/api/v1/records/{id}': 'GET',
      '/api/v1/records-by-id': 'GET',
      '/api/v1/homebrew-items/{uuid}': 'GET',
      '/api/v1/shared-lists/{token}': 'GET',
      '/api/v1/file-checks': 'POST',
      '/api/v1/file-formats/{file_kind}': 'GET'
    };
    const t0 = Object.entries(OPENAPI.paths).filter(([p]) => !p.startsWith('/api/v1/me/'));
    assert.deepEqual(t0.map(([p]) => p).sort(), Object.keys(samples).sort());
    for (const [path, ops] of t0) {
      const method = Object.keys(ops)[0];
      assert.equal(method.toUpperCase(), samples[path], path);
      assert.ok(ops[method].operationId && ops[method].summary.split(' ').length <= 10, path);
      /* The two documents are no tool: the MCP instructions carry what they say. */
      assert.ok(
        ops[method]['x-mcp-tool'] || path.endsWith('openapi.json') || path === '/api/v1/',
        path
      );
      const res = await call(path.replace(/\{[a-z]+\}/, 'zzzz'), {
        method: 'OPTIONS'
      });
      assert.equal(res.status, 204);
    }
    const noFormat = Object.values(OPENAPI.paths)
      .flatMap((o) => Object.values(o))
      .flatMap((op) => op.parameters ?? []);
    assert.ok(!noFormat.some((p) => p.name === 'format'));
    /* A T0 operation declares no security; every account operation declares the OAuth one. */
    assert.deepEqual(Object.keys(OPENAPI.components.securitySchemes), ['supabaseOAuth']);
    for (const [path, ops] of Object.entries(OPENAPI.paths)) {
      for (const op of Object.values(ops)) {
        const me = path.startsWith('/api/v1/me/');
        assert.deepEqual(op.security, me ? [{ supabaseOAuth: [] }] : undefined, path);
      }
    }
  });

  it('holds every body field and enum to the parsers', () => {
    const props = OPENAPI.components.schemas.RollBody.properties;
    const mode = {
      dice: 'std',
      total: 'std',
      sources: 'std',
      rarity: 'alt',
      hope: 'alt',
      fear: 'alt',
      part: 'part',
      value: 'table',
      count: 'set',
      counts: 'set',
      tiers: 'set',
      books: 'set',
      frames: 'set',
      exclude: 'set'
    };
    const ok = (m, body) => parseRollBody(m, body);
    for (const v of props.sources.items.enum) ok('std', { dice: 1, sources: [v] });
    for (const v of props.kinds.items.enum) {
      ok('std', { dice: 1, kinds: [v] });
      ok('alt', { rarity: 'common', kinds: [v] });
    }
    for (const v of props.rarity.enum) ok('alt', { rarity: v });
    assert.throws(() => ok('alt', { rarity: 'zzz' }));
    assert.throws(() => ok('std', { dice: 1, sources: ['zzz'] }));
    for (const f of ['dice', 'total']) {
      const { minimum, maximum } = props[f];
      ok('std', { [f]: minimum });
      ok('std', { [f]: maximum });
      assert.throws(() => ok('std', { [f]: minimum - 1 }));
      assert.throws(() => ok('std', { [f]: maximum + 1 }));
    }
    for (const f of ['hope', 'fear']) {
      const { minimum, maximum } = props[f];
      const other = f === 'hope' ? 'fear' : 'hope';
      ok('alt', { rarity: 'rare', [f]: minimum, [other]: maximum });
      assert.throws(() => ok('alt', { rarity: 'rare', [f]: maximum + 1, [other]: 1 }));
      assert.throws(() => ok('alt', { rarity: 'rare', [f]: minimum - 1, [other]: 1 }));
    }
    ok('part', { part: 'x', value: props.value.minimum });
    assert.throws(() => ok('table', { value: props.value.minimum - 1 }));
    const { minimum: least, maximum: most } = props.count;
    ok('set', { count: least });
    ok('set', { count: most });
    assert.throws(() => ok('set', { count: least - 1 }));
    assert.throws(() => ok('set', { count: most + 1 }));
    assert.equal(most, DRAW_RECORDS);
    for (const [t, p] of Object.entries(props.counts.properties)) {
      ok('set', { counts: { [t]: 1 } });
      assert.throws(() => ok('set', { counts: { [t]: p.maximum + 1 } }));
      assert.throws(() => ok('set', { counts: { [t]: p.minimum - 1 } }));
    }
    for (const v of props.tiers.items.enum) ok('set', { count: 1, tiers: [v] });
    for (const v of props.books.items.enum) ok('set', { count: 1, books: [v] });
    ok('set', { count: 1, frames: props.frames.items.enum });
    const ids = (n) => Array.from({ length: n }, (_, i) => 'r' + String(i));
    ok('set', { count: 1, exclude: ids(props.exclude.maxItems) });
    assert.throws(() => ok('set', { count: 1, exclude: ids(props.exclude.maxItems + 1) }));
    assert.throws(() => ok('set', { count: 1, tiers: ['Z'] }));
    assert.deepEqual(Object.keys(props).sort(), [...Object.keys(mode), 'kinds'].sort());
    for (const m of Object.values(ROLL_MODES))
      assert.ok(['std', 'alt', 'table', 'part', 'set'].includes(m));
  });

  it('states the rules the contract promises', () => {
    const text = OPENAPI.info.description;
    for (const needle of [
      'Daggerheart System Reference Document 2.0',
      'Access-Control-Allow-Origin: *',
      'Access-Control-Max-Age: 86400',
      'preflight',
      '/api/v1/me/',
      'ignores an Authorization header',
      'acts on the HTTP status',
      'ignore unknown fields',
      '/api/v1/catalog/index.json',
      'at most one request per user action',
      'escapes them before display'
    ]) {
      assert.ok(text.includes(needle), needle);
    }
    assert.match(
      OPENAPI.components.schemas.Rights.description,
      /English text is SRD 2\.0 Public Game Content/
    );
    assert.match(
      OPENAPI.components.schemas.Rights.description,
      /Russian text is a third-party translation/
    );
    assert.ok(
      OPENAPI.components.schemas.CatalogIndex && OPENAPI.components.schemas.CatalogChunk
    );
  });
});

/* ---------- search, filter and file checks ---------- */

const DV = JSON.parse(FILES.get('apidata/version.json')).data_version;
const SHARD_HEAD = (dv) =>
  `{"format":"daggerheart-loot/api-search-shard","version":1,"data_version":"${dv}"}`;

const SUMMARY_HEAD = (dv) =>
  `{"format":"daggerheart-loot/api-search-summary","version":1,"data_version":"${dv}"}`;

/** Returns the files with one stub search shard of the given record lines, and one summary
 *  file whose line for each record is its id and `s<n>` in both languages. */
function withShard(lines, dv = DV) {
  const files = new Map(FILES);
  files.set('apidata/search/0.txt', SHARD_HEAD(dv) + '\n' + lines.join('\n') + '\n');
  const summaries = lines.map((l, n) => `${l.split('\t')[2]}\ts${String(n)}\ts${String(n)}`);
  files.set('apidata/summary/0.txt', SUMMARY_HEAD(dv) + '\n' + summaries.join('\n') + '\n');
  const index = JSON.parse(FILES.get('apidata/search/index.json'));
  index.shards = 1;
  index.summaries = [lines.length];
  files.set('apidata/search/index.json', JSON.stringify(index) + '\n');
  return files;
}
const stubLine = (i, name) => `00000${name}\t${name}\tid${String(i)}\t\t${name}\t${name}`;

let WHOLE = null;
/** Returns the files of the whole catalog of data.js, built once: the pinned catalog is too
 *  small for the read counts of the search summaries and the batch read. */
function wholeFiles() {
  if (WHOLE !== null) return WHOLE;
  globalThis.window = {};
  createRequire(import.meta.url)(join(ROOT, 'data.js'));
  const versions = createRequire(import.meta.url)(
    '../../tools/build-share-pages.js'
  ).cardVersions();
  const loot = globalThis.window.LOOT;
  delete globalThis.window;
  WHOLE = renderApiData(
    loot,
    readAudit(join(ROOT, 'docs', 'rights', 'records.json')),
    versions
  );
  return WHOLE;
}

const get = (query) => call('/api/v1/records?' + query);

describe('the catalog search', () => {
  it('finds a record by a Russian and an English word form, in rank order', async () => {
    const res = await get('q=' + encodeURIComponent('зелья potions'));
    assert.equal(res.status, 200);
    assertApiHeaders(res);
    assert.equal(res.headers.get('cache-control'), 'public, max-age=300');
    assert.equal(res.headers.get('etag'), projectionTag(DV));
    const body = await fixture('records-q', res);
    assert.equal(body.format, 'daggerheart-loot/api-search');
    assert.ok(body.total > 0 && body.rows.length === body.total);
    const keys = [
      'id',
      'name',
      'kind',
      'source',
      'table',
      'table_id',
      'tier',
      'rarity',
      'link'
    ];
    for (const row of body.rows) assert.deepEqual(Object.keys(row), keys);
    const hnf = body.rows.find((r) => r.table === 'hnf_consumable' || r.table === 'hnf_item');
    assert.ok(hnf, 'the query finds a Hope & Fear record');
    assert.equal(hnf.table_id, hnf.table.replace('hnf_', 'hope_and_fear_'));
    const summed = await fixture(
      'records-q-summary',
      await get('q=' + encodeURIComponent('зелья potions') + '&fields=summary')
    );
    assert.deepEqual(
      summed.rows.map((r) => r.id),
      body.rows.map((r) => r.id)
    );
    for (const row of summed.rows) {
      assert.deepEqual(Object.keys(row), [...keys.slice(0, 2), 'summary', ...keys.slice(2)]);
    }
    const again = await get('q=' + encodeURIComponent('зелья potions'));
    const etag = again.headers.get('etag');
    assert.equal(
      (await get('q=' + encodeURIComponent('зелья potions') + '&limit=20')).status,
      200
    );
    const cached = await call('/api/v1/records?q=' + encodeURIComponent('зелья potions'), {
      headers: { 'If-None-Match': etag }
    });
    assert.equal(cached.status, 304);
  });

  it('gives each row the link of the record', async () => {
    const body = await (await get('q=bedroll')).json();
    assert.equal(body.rows[0].id, 'ci1');
    const record = await (await call('/api/v1/records/ci1')).json();
    assert.deepEqual(body.rows[0].link, record.link);
    assert.deepEqual(body.rows[0].name, record.name);
  });

  it('answers a facet alone in catalog order, cut to limit, with the full total', async () => {
    const res = await get('kind=weapon&tier=1&limit=1');
    const body = await fixture('records-facets', res);
    assert.equal(body.rows.length, 1);
    assert.ok(body.total > 1);
    const all = await (await get('kind=weapon&tier=1&limit=50')).json();
    const order = JSON.parse(FILES.get('api/v1/catalog/index.json')).records.map((r) => r.id);
    const ids = all.rows.map((r) => r.id);
    assert.deepEqual(
      ids,
      order.filter((id) => ids.includes(id))
    );
    assert.ok(all.rows.every((r) => r.kind === 'weapon' && r.tier === 1));
  });

  it('narrows a table facet as the table lists its records', async () => {
    const body = await (await get('table=eq_weapon&limit=50')).json();
    const rows = [];
    for (const part of ['1', '2', '3', '4', 'none']) {
      rows.push(...(await (await call('/api/v1/tables/eq_weapon?part=' + part)).json()).rows);
    }
    assert.equal(body.total, rows.length);
    assert.deepEqual(body.rows.map((r) => r.id).sort(), rows.map((r) => r.id).sort());
    assert.ok((await (await get('table=alt_item&limit=50')).json()).total > 0);
  });

  it('answers 400 naming q when nothing is asked', async () => {
    const res = await call('/api/v1/records');
    assert.equal(res.status, 400);
    const body = await fixture('error-records-q-missing', res);
    assert.equal(body.error.code, 'bad_request');
    assert.match(body.error.message, /\bq\b/);
    for (const q of ['', '%20', '%22%22']) {
      const r = await get('q=' + q);
      assert.equal(r.status, 400, q);
      assert.match((await r.json()).error.message, /\bq\b/, q);
    }
    assert.equal((await get('q=&kind=armor')).status, 200);
  });

  it('refuses each bad parameter with a 400 that names the field and never echoes it', async () => {
    const cases = [
      ['q=' + 'a'.repeat(201), 'q'],
      ['q=' + encodeURIComponent(Array(9).fill('ring').join(' ')), 'q'],
      ['q=ring&limit=0', 'limit'],
      ['q=ring&limit=51', 'limit'],
      ['q=ring&limit=x1y', 'limit'],
      ['q=ring&limit=1.5', 'limit'],
      ['kind=ZZZkind', 'kind'],
      ['tier=ZZZtier', 'tier'],
      ['rarity=ZZZrarity', 'rarity'],
      ['source=ZZZsource', 'source'],
      ['table=ZZZtable', 'table'],
      ['q=ring&kind=', 'kind'],
      ['q=ring&fields=ZZZfields', 'fields'],
      ['q=ring&fields=summary,ZZZtext', 'fields'],
      ['q=ring&fields=', 'fields'],
      ['q=ring&match=ZZZmatch', 'match'],
      ['q=ring&match=', 'match']
    ];
    for (const [query, field] of cases) {
      const res = await get(query);
      assert.equal(res.status, 400, query);
      const body = await res.json();
      assert.equal(body.error.code, 'bad_request', query);
      assert.match(body.error.message, new RegExp(`\\b${field}\\b`), query);
      assert.ok(!body.error.message.includes('ZZZ'), query);
    }
    assert.equal((await get('q=' + 'a'.repeat(200))).status !== 400, true);
    assert.equal(
      (await get('q=' + encodeURIComponent(Array(8).fill('ring').join(' ')))).status,
      200
    );
    assert.equal((await get('q=ring&limit=50')).status, 200);
  });

  it('matches whole words with match=word: a subset of the substring search, never inside a word', async () => {
    for (const q of ['pet', 'кольцо тишины', 'potions', 'ring']) {
      const loose = await (await get('q=' + encodeURIComponent(q) + '&limit=50')).json();
      const res = await get('q=' + encodeURIComponent(q) + '&limit=50&match=word');
      assert.equal(res.status, 200, q);
      const word = await res.json();
      const ids = new Set(loose.rows.map((r) => r.id));
      assert.ok(
        word.rows.every((r) => ids.has(r.id)),
        q
      );
      assert.ok(word.total <= loose.total, q);
    }
    const loose = await (await get('q=ring&limit=50')).json();
    const word = await (await get('q=ring&limit=50&match=word')).json();
    const inside = (r) => /bearings|anchoring/i.test(r.name.en);
    assert.ok(loose.rows.some(inside), 'the substring search finds Ball Bearings');
    assert.ok(!word.rows.some(inside), 'match=word finds no Ball Bearings');
    assert.ok(
      word.rows.some((r) => /\bring\b/i.test(r.name.en)),
      'match=word finds a Ring'
    );
    const potions = await (await get('q=potions&match=word')).json();
    assert.ok(
      potions.rows.some((r) => /\bpotion\b/i.test(r.name.en)),
      'a stem form matches'
    );
  });

  it('refuses a parameter given twice, on every operation that reads a query', async () => {
    for (const [path, name] of [
      ['/api/v1/records?q=ring&q=sword', 'q'],
      ['/api/v1/records?kind=armor&kind=weapon', 'kind'],
      ['/api/v1/records?q=ring&fields=summary&fields=summary', 'fields'],
      ['/api/v1/records?q=ring&match=word&match=word', 'match'],
      ['/api/v1/tables/eq_weapon?part=1&part=2', 'part'],
      ['/api/v1/tables/wondrous?filter=f_kind-item&filter=f_kind-consumable', 'filter']
    ]) {
      const res = await call(path);
      assert.equal(res.status, 400, path);
      const body = await res.json();
      assert.match(body.error.message, new RegExp(`\\b${name}\\b`), path);
    }
    const missing = await call('/api/v1/tables/nope?part=1&part=2');
    assert.equal(missing.status, 404);
  });

  it('answers 400 too_broad past 300 kept lines and past 3000 anchor positions', async () => {
    const kept = (n) => withShard(Array.from({ length: n }, (_, i) => stubLine(i, 'zzz')));
    state.files = kept(300);
    const ok = await get('q=zzz');
    assert.equal(ok.status, 200);
    assert.equal((await ok.json()).total, 300);
    clearCache();
    state.files = kept(301);
    const res = await get('q=zzz');
    assert.equal(res.status, 400);
    assertApiHeaders(res);
    const body = await fixture('error-records-too-broad', res);
    assert.equal(body.error.code, 'too_broad');
    assert.match(body.error.message, /\bq\b/);

    const head = (SHARD_HEAD(DV).match(/a/g) ?? []).length;
    const line = (n) => `00000${'a'.repeat(n)}\tb\tid1\t\tb\tb`;
    clearCache();
    state.files = withShard([line(3000 - head)]);
    assert.equal((await get('q=a')).status, 200);
    clearCache();
    state.files = withShard([line(3001 - head)]);
    const broad = await get('q=a');
    assert.equal(broad.status, 400);
    assert.equal((await broad.json()).error.code, 'too_broad');
  });

  it('counts a hit in the five code characters for nothing, and a line once', async () => {
    state.files = withShard(['0000oabc	abc	id1		abc	abc']);
    assert.equal((await (await get('q=o')).json()).total, 0);
    clearCache();
    state.files = withShard(['00000boo	boo	id2		boo	boo']);
    const body = await (await get('q=o')).json();
    assert.deepEqual(
      body.rows.map((r) => r.id),
      ['id2']
    );
  });

  it('re-reads once when a shard head names another data version, then answers 503', async () => {
    const other = editedFiles();
    state.files = (path) =>
      path === 'apidata/search/0.txt' ? other.get(path) : FILES.get(path);
    const res = await get('q=ring');
    assert.equal(res.status, 503);
    assertApiHeaders(res);
    assert.equal(state.fetches.filter((p) => p === 'apidata/search/0.txt').length, 2);
    assert.equal(state.fetches.filter((p) => p === 'apidata/search/index.json').length, 2);
  });

  it('answers 503 when the index or a shard cannot be read', async () => {
    state.files = (path) => (path === 'apidata/search/0.txt' ? undefined : FILES.get(path));
    assert.equal((await get('q=ring')).status, 503);
    clearCache();
    state.files = (path) =>
      path === 'apidata/search/index.json' ? undefined : FILES.get(path);
    assert.equal((await get('q=ring')).status, 503);
  });

  it('answers 405 to another method and keeps the route out of the record path', async () => {
    const res = await call('/api/v1/records', { method: 'POST' });
    assert.equal(res.status, 405);
    assert.equal(res.headers.get('allow'), 'GET, HEAD, OPTIONS');
    assert.equal((await call('/api/v1/records/')).status, 404);
  });

  it('reads no summary file without fields=summary, and with it only the files of the rows', async () => {
    const whole = wholeFiles();
    state.files = whole;
    const shards = JSON.parse(whole.get('apidata/search/index.json')).shards;
    const searchFiles = [
      'apidata/search/index.json',
      ...Array.from({ length: shards }, (_, n) => `apidata/search/${String(n)}.txt`)
    ];
    /* The file of each id, from the built summary files themselves. */
    const fileOf = new Map();
    for (const [path, text] of whole) {
      if (!path.startsWith('apidata/summary/')) continue;
      for (const line of text.split('\n').slice(1)) fileOf.set(line.split('\t')[0], path);
    }
    const count = new Set(fileOf.values()).size;
    assert.ok(count > 2, 'the catalog has more than two summary files');
    const sizes = [];
    for (const query of ['q=ring&limit=50', 'kind=item&limit=50', 'q=bedroll']) {
      clearCache();
      state.fetches = [];
      const plain = await (await get(query)).json();
      assert.ok(plain.rows.length > 0, query);
      assert.ok(
        plain.rows.every((r) => !('summary' in r)),
        query
      );
      assert.deepEqual(
        state.fetches.filter((p) => p.startsWith('apidata/')).sort(),
        [...searchFiles].sort(),
        query
      );
      clearCache();
      state.fetches = [];
      const summed = await (await get(query + '&fields=summary')).json();
      const wanted = new Set(summed.rows.map((r) => fileOf.get(r.id)));
      sizes.push(wanted.size);
      assert.deepEqual(
        state.fetches.filter((p) => p.startsWith('apidata/')).sort(),
        [...searchFiles, ...wanted].sort(),
        query
      );
      /* A warm search reads nothing, with or without summaries. */
      state.fetches = [];
      await get(query + '&fields=summary');
      await get(query);
      assert.deepEqual(
        state.fetches.filter((p) => p.startsWith('apidata/')),
        [],
        query
      );
    }
    /* One search reads several files and another fewer than all, so a read of every file fails. */
    assert.ok(Math.max(...sizes) > 1 && Math.min(...sizes) < count, String(sizes));
    clearCache();
    state.fetches = [];
    const none = await (await get('q=zzzqqq&fields=summary')).json();
    assert.equal(none.total, 0);
    assert.ok(!state.fetches.some((p) => p.startsWith('apidata/summary/')));
  });

  it('gives each row the summary of its record text, from the record of the same id', async () => {
    const rows = [];
    for (const query of ['kind=weapon&limit=50', 'kind=item&limit=50', 'q=ring&limit=50']) {
      rows.push(...(await (await get(query + '&fields=summary')).json()).rows);
    }
    assert.ok(rows.length > 20);
    let cut = 0;
    for (const row of rows) {
      const record = await (await call('/api/v1/records/' + row.id)).json();
      for (const lang of ['ru', 'en']) {
        const want = summaryOf(record.plain[lang], record.stats?.statline[lang] ?? '');
        assert.equal(row.summary[lang], want, `${row.id} ${lang}`);
        assert.ok(row.summary[lang].length <= SUMMARY_MAX, row.id);
        assert.ok(!/[\t\n\r]/.test(row.summary[lang]), row.id);
        if (row.summary[lang].endsWith('...')) cut++;
      }
      assert.ok(row.summary.en.length > 0, row.id);
    }
    assert.ok(cut > 0, 'a long text is cut');
  });

  it('re-reads once when a summary file names another data version or id, then answers 503', async () => {
    const other = editedFiles();
    state.files = (path) =>
      path === 'apidata/summary/0.txt' ? other.get(path) : FILES.get(path);
    const res = await get('q=bedroll&fields=summary');
    assert.equal(res.status, 503);
    assertApiHeaders(res);
    assert.equal(state.fetches.filter((p) => p === 'apidata/summary/0.txt').length, 2);
    /* The default search never reads the bad file, so it still answers. */
    clearCache();
    state.fetches = [];
    assert.equal((await get('q=bedroll')).status, 200);
    assert.ok(!state.fetches.some((p) => p.startsWith('apidata/summary/')));
    clearCache();
    state.fetches = [];
    const files = withShard([stubLine(0, 'zzz')]);
    files.set('apidata/summary/0.txt', SUMMARY_HEAD(DV) + '\nother\ts\ts\n');
    state.files = files;
    assert.equal((await get('q=zzz&fields=summary')).status, 503);
    assert.equal(state.fetches.filter((p) => p === 'apidata/summary/0.txt').length, 2);
    clearCache();
    state.files = withShard([stubLine(0, 'zzz')]);
    const body = await (await get('q=zzz&fields=summary')).json();
    assert.deepEqual(body.rows[0].summary, { ru: 's0', en: 's0' });
  });

  it('re-reads once when a summary file changes data version between two searches, then answers it', async () => {
    const old = withShard([stubLine(0, 'zzz')], 'aaaa');
    const fresh = withShard([stubLine(0, 'zzz')]);
    let summaryReads = 0;
    /* The first summary read is of the old deploy; the index and shards are of the new one. */
    state.files = (path) => {
      if (path !== 'apidata/summary/0.txt') return fresh.get(path);
      summaryReads++;
      return summaryReads === 1 ? old.get(path) : fresh.get(path);
    };
    const res = await get('q=zzz&fields=summary');
    assert.equal(res.status, 200);
    assert.deepEqual((await res.json()).rows[0].summary, { ru: 's0', en: 's0' });
    assert.equal(summaryReads, 2);
  });

  it('re-reads once when the cached search index has no summaries, then answers the fresh index', async () => {
    const old = new Map(withShard([stubLine(0, 'zzz')]));
    const index = JSON.parse(old.get('apidata/search/index.json'));
    delete index.summaries;
    old.set('apidata/search/index.json', JSON.stringify(index) + '\n');
    const fresh = withShard([stubLine(0, 'zzz')]);
    let reads = 0;
    state.files = (path) => {
      if (path !== 'apidata/search/index.json') return fresh.get(path);
      reads++;
      return reads === 1 ? old.get(path) : fresh.get(path);
    };
    const res = await get('q=zzz&fields=summary');
    assert.equal(res.status, 200);
    assert.deepEqual((await res.json()).rows[0].summary, { ru: 's0', en: 's0' });
    assert.equal(reads, 2);
    /* Without fields=summary the old index answers as it is, on one read. */
    clearCache();
    reads = 0;
    const plain = await get('q=zzz');
    assert.equal(plain.status, 200);
    assert.ok(!('summary' in (await plain.json()).rows[0]));
    assert.equal(reads, 1);
  });
});

/* ---------- the batch read ---------- */

const ids = (list) => call('/api/v1/records-by-id?ids=' + list.join(','));

describe('the batch read', () => {
  const chunks = JSON.parse(FILES.get('apidata/records/index.json')).chunks;

  it('answers the records of the ids in their order, each once, and names the missing ids', async () => {
    const res = await ids(['q23', 'zzzz', 'ci1', 'q23']);
    assert.equal(res.status, 200);
    assertApiHeaders(res);
    assert.equal(res.headers.get('cache-control'), 'public, max-age=300');
    assert.equal(res.headers.get('etag'), projectionTag(DV));
    const body = await fixture('records-by-id', res);
    assert.equal(body.format, 'daggerheart-loot/api-record-batch');
    assert.equal(body.data_version, DV);
    assert.deepEqual(
      body.records.map((r) => r.id),
      ['q23', 'ci1']
    );
    assert.deepEqual(body.missing, ['zzzz']);
    for (const record of body.records) {
      assert.deepEqual(record, await (await call('/api/v1/records/' + record.id)).json());
    }
    const cached = await call('/api/v1/records-by-id?ids=q23,zzzz,ci1', {
      headers: { 'If-None-Match': projectionTag(DV) }
    });
    assert.equal(cached.status, 304);
  });

  it('reads each chunk once and answers 10 ids, with every id missing as an empty list', async () => {
    /* The pinned catalog has 4 chunks; the whole catalog has more than 10. */
    const whole = wholeFiles();
    state.files = whole;
    const wide = JSON.parse(whole.get('apidata/records/index.json')).chunks;
    assert.ok(wide.length >= 10, 'the catalog has at least 10 chunks');
    /* The last id of each of 10 chunks, in reverse chunk order, so an order by chunk or a wrong
       chunk-to-result pairing fails. */
    const ten = wide
      .slice(0, 10)
      .map((list) => list[list.length - 1])
      .reverse();
    const res = await ids(ten);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.deepEqual(
      body.records.map((r) => r.id),
      ten
    );
    const read = state.fetches.filter((p) => p.startsWith('api/v1/catalog/'));
    for (const r of body.records) {
      const one = await (await call('/api/v1/records/' + r.id)).json();
      assert.deepEqual(r, one, r.id);
    }
    assert.equal(read.length, new Set(read).size);
    const wanted = new Set(ten.map((id) => wide.findIndex((list) => list.includes(id))));
    assert.equal(wanted.size, 10);
    assert.equal(read.length, 10);
    state.fetches = [];
    const gone = await (await ids(['zzzz', 'yyyy'])).json();
    assert.deepEqual(gone.records, []);
    assert.deepEqual(gone.missing, ['zzzz', 'yyyy']);
    assert.ok(!state.fetches.some((p) => p.startsWith('api/v1/catalog/')));
  });

  it('refuses each bad ids value with a 400 that names ids and never echoes it', async () => {
    const many = Array.from({ length: 11 }, (_, i) => `ZZZ${String(i)}`).join(',');
    const res = await call('/api/v1/records-by-id?ids=' + many);
    assert.equal(res.status, 400);
    assertApiHeaders(res);
    const body = await fixture('error-records-by-id-too-many', res);
    assert.equal(body.error.code, 'bad_request');
    for (const query of [
      '',
      'ids=',
      'ids=ci1,',
      'ids=,ci1',
      'ids=ZZZ%20x',
      'ids=ZZZ!',
      'ids=' + 'Z'.repeat(65),
      'ids=' + 'Z,'.repeat(700) + 'Z',
      'ids=ci1&ids=q23'
    ]) {
      const r = await call('/api/v1/records-by-id?' + query);
      assert.equal(r.status, 400, query);
      const e = (await r.json()).error;
      assert.equal(e.code, 'bad_request', query);
      assert.match(e.message, /\bids\b/, query);
      assert.ok(!e.message.includes('ZZZ'), query);
    }
    assert.ok(!state.fetches.some((p) => p.startsWith('api/v1/catalog/')));
  });

  it('answers 405 to another method, and 503 after one re-read when a line holds another id', async () => {
    const post = await call('/api/v1/records-by-id?ids=ci1', { method: 'POST' });
    assert.equal(post.status, 405);
    assert.equal(post.headers.get('allow'), 'GET, HEAD, OPTIONS');
    const n = chunks.findIndex((list) => list.includes('ci1'));
    const path = `api/v1/catalog/${String(n)}.json`;
    const lines = FILES.get(path).split('\n');
    const pos = chunks[n].indexOf('ci1');
    [lines[pos + 1], lines[pos + 2]] = [lines[pos + 2], lines[pos + 1]];
    const broken = new Map(FILES);
    broken.set(path, lines.join('\n'));
    state.files = broken;
    const res = await ids(['ci1']);
    assert.equal(res.status, 503);
    assert.equal(state.fetches.filter((p) => p === path).length, 2);
  });
});

describe('the table filter', () => {
  it('narrows a table as the tables page does for the same segment', async () => {
    const res = await call('/api/v1/tables/eq_weapon?part=2&filter=f_burden-2');
    const body = await fixture('table-eq_weapon-2-filter', res);
    const ids = body.rows.map((r) => r.id);
    assert.ok(ids.includes('q39') && !ids.includes('q38'));
    const whole = await (await call('/api/v1/tables/eq_weapon?part=2')).json();
    assert.ok(whole.rows.length > body.rows.length);
  });

  it('never answers the facet values f, with or without a filter', async () => {
    for (const path of [
      '/api/v1/tables/eq_weapon?part=1',
      '/api/v1/tables/eq_weapon?part=1&filter=f_cls-phy',
      '/api/v1/tables/wondrous',
      '/api/v1/tables/vault_of_ages?filter=f_tier-1'
    ]) {
      const body = await (await call(path)).json();
      assert.ok(body.rows.length > 0, path);
      assert.ok(
        body.rows.every((r) => !('f' in r)),
        path
      );
    }
  });

  it('ignores a group the table does not offer, and a filter on a table with no groups', async () => {
    const whole = await (await call('/api/v1/tables/wondrous')).json();
    const same = await (await call('/api/v1/tables/wondrous?filter=f_tier-1')).json();
    assert.deepEqual(same.rows, whole.rows);
    const core = await (await call('/api/v1/tables/core_item')).json();
    const filtered = await (await call('/api/v1/tables/core_item?filter=f_kind-item')).json();
    assert.deepEqual(filtered.rows, core.rows);
  });

  it('refuses a filter without f_ or past 512 characters', async () => {
    for (const filter of ['tier-1', 'x_tier-1', 'f_' + 'a'.repeat(511)]) {
      const res = await call('/api/v1/tables/eq_weapon?part=1&filter=' + filter);
      assert.equal(res.status, 400, filter.slice(0, 20));
      assert.match((await res.json()).error.message, /\bfilter\b/);
    }
    assert.equal(
      (await call('/api/v1/tables/eq_weapon?part=1&filter=f_' + 'a'.repeat(510))).status,
      200
    );
  });
});

const LISTS = (lists, version = 1) =>
  JSON.stringify({ format: 'daggerheart-loot/lists', version, lists });
const HOMEBREW = (items, version = 2) =>
  JSON.stringify({ format: 'daggerheart-loot/homebrew', version, books: [], cards: [], items });
const check = (text, headers = {}) => post('/api/v1/file-checks', text, headers);

describe('the file check', () => {
  it('accepts a lists file and names its skips by position', async () => {
    const res = await check(
      LISTS([{ name: 'Loot', entries: [{ id: 'ci1' }, { id: 'nope' }, { id: 'ci1' }] }])
    );
    assert.equal(res.status, 200);
    assertApiHeaders(res);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.equal(res.headers.get('etag'), null);
    const body = await fixture('file-check-lists-ok', res);
    assert.equal(body.ok, true);
    assert.deepEqual(body.counts, { lists: 1, entries: 1, skipped: 2 });
    assert.deepEqual(
      body.lines.map((l) => l.list),
      [0, 0]
    );
    assert.deepEqual(
      body.lines.map((l) => [l.level, l.id]),
      [
        ['skip', 'nope'],
        ['skip', 'ci1']
      ]
    );
    assert.equal(body.file.schema, SITE + 'schema/import-v1.json');
  });

  it('gives the error lines of a lists file in both languages, naming an entry by item id', async () => {
    const res = await check(
      LISTS([{ name: '', entries: [{ id: 'ci1', quantity: 0 }, { id: 'bad id' }] }])
    );
    const body = await fixture('file-check-lists-errors', res);
    assert.equal(body.reason, 'errors');
    assert.equal(body.message, null);
    assert.equal(body.counts, null);
    assert.match(body.lines[1].text.en, /ci1/);
    assert.ok(!body.lines[1].text.en.includes('Premium Bedroll'));
    assert.match(body.lines[1].text.ru, /Позиция 1/);
    assert.ok(body.lines.every((l) => l.level === 'error'));
    assert.equal(body.lines[0].id, null);
    assert.equal(body.lines[1].id, 'ci1');
  });

  it('gives the error lines of a homebrew file, and its notes when it is good', async () => {
    const res = await check(HOMEBREW([{ key: 'x' }]));
    const body = await fixture('file-check-homebrew-errors', res);
    assert.equal(body.reason, 'errors');
    assert.ok(body.lines.every((l) => l.list === null && l.level === 'error' && l.id === 'x'));
    assert.equal(body.file.schema, SITE + 'schema/homebrew-v2.json');
    const good = await (
      await check(
        HOMEBREW([
          { key: 'hb_aaaaaaaaaaaaaaaa', en: 'Lamp', ru: 'Лампа', kind: 'item', craft: ['zzz'] }
        ])
      )
    ).json();
    assert.equal(good.ok, true);
    assert.deepEqual(good.counts, { books: 0, sections: 0, cards: 0, items: 1 });
    assert.equal(good.lines.length, 1);
    assert.equal(good.lines[0].level, 'note');
    assert.equal(good.lines[0].id, 'hb_aaaaaaaaaaaaaaaa');
    assert.equal(good.file.format, 'daggerheart-loot/homebrew');
  });

  it('names the allowed values of a value outside its list, in both languages', async () => {
    const body = await (
      await check(
        HOMEBREW([
          {
            key: 'hb_aaaaaaaaaaaaaaaa',
            en: 'Axe',
            kind: 'equip',
            eq: {
              t: 'weapon',
              tier: 1,
              cls: 'physical',
              tr: 'agility',
              rg: 'melee',
              dmg: 'd8',
              dt: 'phy',
              bu: 1
            }
          }
        ])
      )
    ).json();
    assert.deepEqual(body.lines[0].text, {
      ru: 'Предмет 1, «Axe»: eq.cls «physical»: недопустимое значение - допустимые: "phy", "mag" items[0].eq.cls',
      en: 'Item 1, "Axe": eq.cls "physical": not an allowed value - allowed: "phy", "mag" items[0].eq.cls'
    });
  });

  it("accepts the two example files of check_file's description with no line", async () => {
    const text = OPENAPI.paths['/api/v1/file-checks'].post.description;
    const m = /A lists file: (\{.*?\})\. A homebrew file: (\{.*?\})\./.exec(text);
    assert.ok(m, 'the description holds no example files');
    for (const [file, format] of [
      [m[1], 'daggerheart-loot/lists'],
      [m[2], 'daggerheart-loot/homebrew']
    ]) {
      const body = await (await check(file)).json();
      assert.equal(body.file.format, format);
      assert.equal(body.ok, true, file);
      assert.deepEqual(body.lines, [], file);
    }
    const lists = JSON.parse(m[1]);
    assert.equal(lists.lists[0].entries[0].quantity, 2);
    assert.equal(typeof lists.lists[0].entries[0].player_note, 'string');
  });

  it('knows a catalog record, set and rule card from the build, as the panel would', async () => {
    const [set] = Object.keys(CATALOG.loot.sets);
    const [ref] = Object.keys(CATALOG.loot.refs);
    const item = (extra) => ({
      key: 'hb_aaaaaaaaaaaaaaaa',
      en: 'Lamp',
      kind: 'item',
      ...extra
    });
    const known = await (
      await check(HOMEBREW([item({ craft: ['ci1'], set, refs: [ref] })]))
    ).json();
    assert.equal(known.ok, true);
    assert.deepEqual(known.lines, []);
    const unknown = await (
      await check(HOMEBREW([item({ craft: ['zzz1'], set: 'zzz2', refs: ['zzz3'] })]))
    ).json();
    assert.equal(unknown.lines.length, 3);
  });

  it('refuses a file that is not JSON, of another format, or of an unknown version', async () => {
    const empty = await (await check('')).json();
    assert.equal(empty.reason, 'not_json');
    assert.deepEqual(empty.message, {
      ru: 'Это не файл JSON.',
      en: 'This is not a JSON file.'
    });
    assert.equal((await check('{nope')).status, 200);
    const unknown = await fixture(
      'file-check-unknown-format',
      await check(JSON.stringify({ format: 'other' }))
    );
    assert.equal(unknown.reason, 'unknown_format');
    assert.deepEqual(unknown.file, { format: null, version: null, schema: null });
    assert.match(unknown.message.en, /lists file/);
    assert.match(unknown.message.en, /items file/);
    const version = await (await check(LISTS([{ name: 'a', entries: [] }], 9))).json();
    assert.equal(version.reason, 'version');
    assert.deepEqual(version.file, {
      format: 'daggerheart-loot/lists',
      version: 9,
      schema: SITE + 'schema/import-v3.json'
    });
    assert.match(version.message.en, /9/);
    const noVersion = await (
      await check(JSON.stringify({ format: 'daggerheart-loot/lists', lists: [] }))
    ).json();
    assert.equal(noVersion.reason, 'version');
    assert.equal(noVersion.file.version, null);
    const none = await (await check(LISTS([]))).json();
    assert.equal(none.reason, 'empty');
    const hbVersion = await (
      await check(JSON.stringify({ format: 'daggerheart-loot/homebrew', version: 7 }))
    ).json();
    assert.equal(hbVersion.reason, 'version');
    assert.equal(hbVersion.file.version, 7);
    const hbEmpty = await (await check(HOMEBREW([]))).json();
    assert.equal(hbEmpty.reason, 'empty');
  });

  it('skips a homebrew entry without a snapshot as unheld, because there is no account', async () => {
    const res = await check(
      LISTS([{ name: 'Mine', entries: [{ id: 'hb_aaaaaaaaaaaaaaaa', source: 'homebrew' }] }], 2)
    );
    const body = await res.json();
    assert.equal(body.ok, true);
    assert.equal(body.counts.skipped, 1);
    assert.equal(body.lines.length, 1);
    assert.ok(!body.lines[0].text.en.includes('hb_'));
  });

  it('reports the first 50 errors and counts the rest', async () => {
    const entries = Array.from({ length: 60 }, () => ({ id: 'ci1', quantity: 0 }));
    const body = await (await check(LISTS([{ name: 'Many', entries }]))).json();
    assert.equal(body.lines.length, 50);
    assert.equal(body.more, 10);
  });

  it('answers the first 50 skip lines of a good lists file and counts the rest in more', async () => {
    const entries = Array.from({ length: 60 }, (_, i) => ({ id: 'nope' + String(i) }));
    const body = await (
      await check(LISTS([{ name: 'Skips', entries: [{ id: 'ci1' }, ...entries] }]))
    ).json();
    assert.equal(body.ok, true);
    assert.equal(body.counts.skipped, 60);
    assert.equal(body.lines.length, 50);
    assert.equal(body.more, 10);
    assert.equal(body.lines[0].text.en, 'Item 2: skipped - the data has no such record');
  });

  it('answers 413 past 32768 bytes before any file is read or parsed, and accepts 32768', async () => {
    const big = await check(' '.repeat(32769));
    assert.equal(big.status, 413);
    assertApiHeaders(big);
    const body = await fixture('error-file-check-too-large', big);
    assert.equal(body.error.code, 'too_large');
    assert.deepEqual(state.fetches, []);
    const edge = await check(' '.repeat(32768));
    assert.equal(edge.status, 200);
    assert.equal((await edge.json()).reason, 'not_json');
  });

  it('reads bytes that are not UTF-8 as no JSON, as the import panel does, and never as too large', async () => {
    const bytes = (body) =>
      call('/api/v1/file-checks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body
      });
    const enc = (s) => [...new TextEncoder().encode(s)];
    const cp1251 = new Uint8Array([
      ...enc('{"format":"daggerheart-loot/lists","version":2,"lists":[{"name":"'),
      0xcf,
      0xf0,
      ...enc('","entries":[]}]}')
    ]);
    for (const body of [cp1251, new Uint8Array(32768).fill(0xff)]) {
      const res = await bytes(body);
      assert.equal(res.status, 200);
      const answer = await res.json();
      assert.equal(answer.reason, 'not_json');
      assert.equal(answer.message.en, 'This is not a JSON file.');
    }
  });

  it('answers 415 to another media type, 405 to GET, and reads no file for either', async () => {
    const res = await call('/api/v1/file-checks', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: '{}'
    });
    assert.equal(res.status, 415);
    assert.equal((await res.json()).error.code, 'unsupported_media_type');
    const get405 = await call('/api/v1/file-checks');
    assert.equal(get405.status, 405);
    assert.equal(get405.headers.get('allow'), 'POST, OPTIONS');
    assert.deepEqual(state.fetches, []);
  });

  it('reads the records index and the file-check data once while they are cached', async () => {
    await check(LISTS([{ name: 'a', entries: [{ id: 'ci1' }] }]));
    await check(LISTS([{ name: 'b', entries: [{ id: 'ci2' }] }]));
    assert.deepEqual(
      state.fetches.filter((p) => p.startsWith('apidata/')),
      ['apidata/records/index.json', 'apidata/file-check.json']
    );
  });

  it('re-reads once on a data version mismatch, then answers 503', async () => {
    const other = editedFiles();
    state.files = (path) =>
      path === 'apidata/file-check.json' ? other.get(path) : FILES.get(path);
    const res = await check(LISTS([{ name: 'a', entries: [{ id: 'ci1' }] }]));
    assert.equal(res.status, 503);
  });
});

describe('the file formats', () => {
  it('answers the format of a lists file and of a homebrew file, with the schema and an example', async () => {
    for (const kind of ['lists', 'homebrew']) {
      const res = await call('/api/v1/file-formats/' + kind);
      assert.equal(res.status, 200);
      assertApiHeaders(res);
      assert.equal(res.headers.get('cache-control'), 'public, max-age=300');
      const body = await fixture('file-format-' + kind, res);
      assert.equal(res.headers.get('etag'), projectionTag(body.data_version));
      assert.equal(body.kind, kind);
      const schema = JSON.parse(
        readFileSync(join(ROOT, body.file.schema.slice(SITE.length)), 'utf8')
      );
      assert.equal(schema.properties.version.const, body.file.version);
      assert.equal(schema.properties.format.const, body.file.format);
      assert.equal(body.example.format, body.file.format);
      assert.equal(body.example.version, body.file.version);
      assert.ok(body.rules.length > 0);
      assert.ok(
        body.fields.every((f) => typeof f.path === 'string' && typeof f.note === 'string')
      );
    }
    assert.equal((await call('/api/v1/file-formats/zip')).status, 404);
  });

  it("lists the fields of the newest version with the parsers' own values and bounds", async () => {
    const lists = await (await call('/api/v1/file-formats/lists')).json();
    const row = (body, path) => body.fields.find((f) => f.path === path);
    assert.deepEqual(row(lists, 'lists[].money_mode').values, [...MONEY_MODES]);
    assert.deepEqual(
      ['id', 'quantity', 'price_coins', 'player_note', 'gm_note', 'gm_only'].map(
        (k) => row(lists, 'lists[].entries[].' + k)?.path
      ),
      ['id', 'quantity', 'price_coins', 'player_note', 'gm_note', 'gm_only'].map(
        (k) => 'lists[].entries[].' + k
      )
    );
    const quantity = row(lists, 'lists[].entries[].quantity');
    assert.deepEqual([quantity.min, quantity.max, quantity.default], [1, 99, 1]);
    assert.equal(row(lists, 'lists[].entries[].id').required, true);
    assert.ok(!lists.fields.some((f) => f.path.includes('snapshot.')));
    const homebrew = await (await call('/api/v1/file-formats/homebrew')).json();
    for (const [path, values] of Object.entries(ITEM_ENUMS)) {
      assert.deepEqual(row(homebrew, 'items[].' + path)?.values, [...values], path);
    }
    assert.deepEqual(row(homebrew, 'cards[].kind').values, [...CARD_KINDS]);
    assert.equal(row(homebrew, 'items[].key').required, true);
  });

  it('accepts the example of each format in the file check', async () => {
    for (const kind of ['lists', 'homebrew']) {
      const { example } = await (await call('/api/v1/file-formats/' + kind)).json();
      const body = await (await check(JSON.stringify(example))).json();
      assert.equal(body.ok, true, kind);
      assert.deepEqual(body.lines, [], kind);
    }
  });
});
