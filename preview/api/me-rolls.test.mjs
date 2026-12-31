// The whole-catalog draw with the reader's own items (docs/specs/CONTRACTS.md section 6,
// "Account API") through the worker's fetch handler, over the stub Supabase of me-fake.mjs.
// The own entries are checked against the web's functions (`recordOf`, `ownEntries`); the
// answers are compared byte for byte with docs/fixtures/api/v1/me-roll-catalog.json and
// docs/fixtures/mcp/me-roll-tools-call.json. `npm run check` runs it in the stage test:preview.
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  API_FIXTURES,
  ENV,
  GM,
  HOST,
  MCP_FIXTURES,
  OTHER,
  fakeSupabase,
  mint,
  pinned
} from './me-fake.mjs';
import { ownRecordOf } from './me-rolls.mjs';
import { clearCache } from './rest.mjs';
import { ownEntries } from '../../app/src/lib/catalogRoll.ts';
import { recordOf } from '../../app/src/lib/homebrew.ts';

const { default: worker } = await import('../worker.mjs');

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const TOKEN = mint();
const uuid = (n) => `bbbbbbbb-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ABC = 'abcdefghijklmnopqrstuvwxyz';
const keyOf = (n) => 'hb_aaaaaaaaaaaaaa' + ABC[Math.floor(n / 26) % 26] + ABC[n % 26];
const blade = (tier, line) => ({
  t: 'weapon',
  tier,
  cls: 'phy',
  tr: 'agility',
  rg: 'melee',
  dmg: 'd8',
  dt: 'phy',
  bu: 1,
  line
});

/* Own items: a tier 4 item, an own two-tier weapon line headed by item 2, a weapon in a
   catalog line (its own entry) and a consumable with no tier. */
const LINE = keyOf(2);
const CONTENTS = [
  { kind: 'item', en: 'Hollow Crown', ru: 'Полая корона', tier: 4 },
  { kind: 'equip', en: 'Ember Blade', eq: blade(1, LINE) },
  { kind: 'equip', en: 'Ember Blade+', eq: blade(2, LINE) },
  { kind: 'equip', en: 'Borrowed Edge', eq: blade(3, 'q1') },
  { kind: 'consumable', en: 'Bitter Tonic', ru: 'Горькая настойка' }
];

/* A tier 4 roll of Vault of Ages with its two artifact items kept out: of the catalog's items
   the cursed object alone (no tier fits every tier), of the own items the crown. */
const CROWN = { counts: { item: 5 }, tiers: ['4'], books: ['voa'] };
const ARTIFACTS = ['voa2_a1', 'voa2_a2'];

let fake;
const realFetch = globalThis.fetch;
const realRandom = Math.random;
beforeEach(() => {
  clearCache();
  fake = fakeSupabase();
  globalThis.fetch = fake.fetch;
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

function seed(contents = CONTENTS, owner = GM, from = 1) {
  contents.forEach((content, i) =>
    fake.state.db.items.push({
      id: uuid(from + i),
      owner_id: owner,
      key: keyOf(from + i),
      book_id: null,
      content,
      art: null,
      revision: 1
    })
  );
}

const drawRest = (body, token = TOKEN) =>
  worker.fetch(
    new Request(HOST + '/api/v1/me/rolls/catalog', {
      method: 'POST',
      headers: {
        ...(token === null ? {} : { Authorization: 'Bearer ' + token }),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    }),
    ENV
  );
const draw = async (body, token) => {
  const res = await drawRest(body, token);
  const text = await res.text();
  return { status: res.status, text, body: JSON.parse(text) };
};
const mcp = (body) =>
  worker.fetch(
    new Request(HOST + '/mcp/me', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + TOKEN,
        'Content-Type': 'application/json',
        'MCP-Protocol-Version': '2025-06-18'
      },
      body: JSON.stringify(body)
    }),
    ENV
  );
const read2 = () =>
  fake.state.calls.filter((c) => c.path === 'rpc/get_homebrew_items').map((c) => c.body.p_ids);
const isOwn = (r) => /^[0-9a-f-]{36}$/.test(r.record.id);

describe('POST /me/rolls/catalog', () => {
  it('reads the same own entries from the read-1 row as from recordOf', () => {
    const rows = CONTENTS.map((c, i) => ({
      id: uuid(i + 1),
      key: keyOf(i + 1),
      kind: c.kind,
      tier: c.tier ?? null,
      eq_t: c.eq?.t ?? null,
      eq_tier: c.eq?.tier ?? null,
      line: c.eq?.line ?? null
    }));
    const web = ownEntries(
      CONTENTS.map((c, i) => recordOf(keyOf(i + 1), c, null, [], uuid(i + 1)))
    );
    const worker = ownEntries(rows.map(ownRecordOf));
    assert.deepEqual(worker, web);
    /* The own line joins its two records; the catalog line id is ignored. */
    assert.equal(web[1].line, LINE);
    assert.equal(web[2].line, LINE);
    assert.equal(web[3].line, 0);
    assert.deepEqual(ownRecordOf({ ...rows[1], eq_tier: null }).eq, {
      t: 'weapon',
      line: LINE
    });
  });

  it('draws the catalog and the own items in one pool, and answers the linked record', async () => {
    seed();
    random(0.9, 0.5, 0.2);
    const res = await drawRest({ ...CROWN, exclude: ARTIFACTS });
    const text = await res.text();
    pinned(join(API_FIXTURES, 'me-roll-catalog.json'), text);
    const body = JSON.parse(text);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('cache-control'), 'private, no-store');
    assert.equal(body.format, 'daggerheart-loot/api-roll');
    /* The pool counts the two records that exclude keeps out. */
    assert.equal(body.dice.pool.item, 4);
    assert.equal(body.dice.own, 1);
    assert.equal(body.results.length, 2);
    assert.ok(body.results.some((r) => r.record.id === 'voa2_c1'));
    const own = body.results.find(isOwn);
    assert.equal(own.record.id, uuid(1));
    assert.ok(!text.includes(TOKEN));
    assert.deepEqual(read2(), [[uuid(1)]]);
    /* The record is the one list_my_homebrew_items with ids answers. */
    const listed = await worker.fetch(
      new Request(HOST + '/api/v1/me/homebrew-items?ids=' + uuid(1), {
        headers: { Authorization: 'Bearer ' + TOKEN }
      }),
      ENV
    );
    assert.deepEqual(own.record, (await listed.json()).records[0]);
  });

  it('keeps own items under a books pick, and draws an own line once', async () => {
    seed();
    /* ff holds no item: the pool is the own item alone. */
    const crown = await draw({ ...CROWN, books: ['ff'] });
    assert.deepEqual(
      crown.body.results.map((r) => r.record.id),
      [uuid(1)]
    );
    const low = await draw({ ...CROWN, books: ['ff'], tiers: ['1'] });
    assert.deepEqual(low.body.results, []);
    /* ff holds no weapon: the weapons are the own line (one entry) and the own item. */
    for (let k = 0; k < 10; k++) {
      const w = await draw({ counts: { weapon: 5 }, books: ['ff'] });
      assert.equal(w.body.dice.pool.weapon, 2, w.text);
      assert.equal(w.body.results.length, 2);
      const ids = w.body.results.map((r) => r.record.id);
      assert.ok(!(ids.includes(uuid(2)) && ids.includes(uuid(3))), ids.join());
    }
  });

  it('draws an own item with no tier at every tier, and refuses the retired tier C', async () => {
    seed();
    for (const tier of ['1', '2', '3', '4']) {
      const at = await draw({ counts: { consumable: 5 }, tiers: [tier], books: ['ff'] });
      assert.equal(at.status, 200);
      assert.ok(
        at.body.results.some((r) => r.record.id === uuid(5)),
        at.text
      );
    }
    const cursed = await draw({ counts: { consumable: 5 }, tiers: ['C'], books: ['ff'] });
    assert.deepEqual([cursed.status, cursed.body.error.code], [400, 'bad_request']);
  });

  it('answers the catalog draw with dice.own 0 when the reader has no own item', async () => {
    seed(CONTENTS, OTHER);
    const { status, body } = await draw({ count: 3 });
    assert.equal(status, 200);
    assert.equal(body.dice.own, 0);
    assert.ok(!body.results.some(isOwn));
    assert.deepEqual(read2(), []);
  });

  it('removes an excluded own uuid, and never sends an id of the body to read 2', async () => {
    seed();
    seed([{ kind: 'item', en: 'Not mine', tier: 4 }], OTHER, 40);
    const out = await draw({ ...CROWN, exclude: [uuid(1).toUpperCase(), uuid(40)] });
    assert.equal(out.status, 200);
    assert.equal(out.body.results.length, 3);
    assert.ok(!out.body.results.some(isOwn));
    assert.equal(out.body.dice.own, 1);
    assert.deepEqual(read2(), []);
    const kept = await draw({ ...CROWN, exclude: [uuid(40)] });
    assert.deepEqual(read2(), [[uuid(1)]]);
    assert.equal(kept.body.results.filter(isOwn).length, 1);
  });

  it('reads 300 own rows, and answers 422 past 65536 bytes of either read', async () => {
    seed(
      Array.from({ length: 300 }, (_, i) => ({
        kind: 'equip',
        en: 'Blade ' + String(i),
        eq: { t: 'weapon', tier: 1 + (i % 4), line: keyOf(500 + i) }
      })),
      GM,
      100
    );
    const many = await draw({ count: 5 });
    assert.equal(many.status, 200);
    assert.equal(many.body.dice.own, 300);
    fake.state.fail = (name, _b, method) =>
      name === 'homebrew_items' && method === 'GET'
        ? new Response('[' + '"x",'.repeat(20000) + '"x"]', { status: 200 })
        : undefined;
    const big = await draw({ count: 1 });
    assert.deepEqual([big.status, big.body.error.code], [422, 'answer_too_large']);
    assert.match(big.body.error.message, /roll\/catalog/);
    fake.state.fail = (name) =>
      name === 'get_homebrew_items'
        ? new Response('[' + '"x",'.repeat(20000) + '"x"]', { status: 200 })
        : undefined;
    const drawn = await draw({ counts: { weapon: 5 }, books: ['ff'] });
    assert.deepEqual([drawn.status, drawn.body.error.code], [422, 'answer_too_large']);
  });

  it('drops an own item deleted between the two reads', async () => {
    seed();
    fake.state.fail = (name) =>
      name === 'get_homebrew_items' ? new Response('[]', { status: 200 }) : undefined;
    const { status, body } = await draw({ ...CROWN, exclude: ARTIFACTS });
    assert.equal(status, 200);
    assert.equal(body.results.length, 1);
    assert.ok(!body.results.some(isOwn));
  });

  it('answers 401, 403, 403 and 503 as every account operation', async () => {
    const none = await draw({ count: 1 }, null);
    assert.deepEqual([none.status, none.body.error.code], [401, 'unauthorized']);
    const own = await draw({ count: 1 }, mint({ client_id: undefined }));
    assert.deepEqual([own.status, own.body.error.code], [403, 'forbidden']);
    fake.state.guard = true;
    const guard = await draw({ count: 1 });
    assert.deepEqual([guard.status, guard.body.error.code], [403, 'forbidden']);
    fake.state.guard = false;
    fake.state.fail = () => new Response('{}', { status: 500 });
    const down = await draw({ count: 1 });
    assert.deepEqual([down.status, down.body.error.code], [503, 'unavailable']);
    fake.state.fail = () => undefined;
    const bad = await draw({ count: 1, tiers: [] });
    assert.deepEqual([bad.status, bad.body.error.code], [400, 'bad_request']);
    assert.ok(![none, own, guard, down, bad].some((r) => r.text.includes(TOKEN)));
  });

  it('is the read-only MCP tool roll_with_my_items on /mcp/me only', async () => {
    const list = await (await mcp({ jsonrpc: '2.0', id: 1, method: 'tools/list' })).json();
    const tool = list.result.tools.find((t) => t.name === 'roll_with_my_items');
    assert.equal(tool.annotations.readOnlyHint, true);
    assert.equal(tool.annotations.idempotentHint, false);
    assert.equal(tool.annotations.destructiveHint, false);
    assert.deepEqual(Object.keys(tool.inputSchema.properties), [
      'count',
      'counts',
      'tiers',
      'books',
      'frames',
      'exclude'
    ]);
    seed();
    random(0.9, 0.5, 0.2);
    const body = {
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: {
        name: 'roll_with_my_items',
        arguments: { ...CROWN, exclude: ARTIFACTS }
      }
    };
    const res = await mcp(body);
    const parsed = await res.json();
    const record = {
      request: {
        method: 'POST',
        path: '/mcp/me',
        headers: {
          'Content-Type': 'application/json',
          'MCP-Protocol-Version': '2025-06-18',
          Authorization: 'Bearer <client token>'
        },
        body
      },
      answer: {
        status: res.status,
        headers: {
          'content-type': res.headers.get('content-type'),
          'cache-control': res.headers.get('cache-control')
        },
        body: parsed
      }
    };
    pinned(
      join(MCP_FIXTURES, 'me-roll-tools-call.json'),
      JSON.stringify(record, null, 2) + '\n'
    );
    const result = parsed.result.structuredContent;
    assert.equal(result.format, 'daggerheart-loot/api-roll');
    assert.equal(result.dice.own, 1);
    assert.ok(!JSON.stringify(parsed).includes(TOKEN));
    const plain = await (
      await worker.fetch(
        new Request(HOST + '/mcp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'MCP-Protocol-Version': '2025-06-18' },
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' })
        }),
        ENV
      )
    ).json();
    assert.ok(!plain.result.tools.some((t) => t.name === 'roll_with_my_items'));
  });

  it('loads me-rolls.mjs before rest.mjs without an error', () => {
    const res = spawnSync(
      process.execPath,
      [
        '--import',
        './tools/ts-hooks.mjs',
        '--input-type=module',
        '-e',
        "await import('./preview/api/me-rolls.mjs'); const r = await import('./preview/api/rest.mjs'); if (typeof r.runMe !== 'function') process.exit(2);"
      ],
      { cwd: ROOT, encoding: 'utf8' }
    );
    assert.equal(res.status, 0, res.stderr);
  });
});
