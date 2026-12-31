/*
  The data step of 20261231120000_homebrew_no_letter_tier.sql: a stored tier
  "A" or "C" is cleared, the items and the list that links one move their
  revision, and a row with a number keeps its content. The check then refuses
  a letter and takes a stat block with no tier. The seed runs in a
  transaction that rolls back. docs/specs/FEATURES.md, "Homebrew".
*/
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connect } from './roles.mjs';

const SUPABASE = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  'supabase'
);
const NAME = '20261231120000_homebrew_no_letter_tier.sql';
const UP = readFileSync(path.join(SUPABASE, 'migrations', NAME), 'utf8');
const DOWN = readFileSync(path.join(SUPABASE, 'reversals', NAME), 'utf8');

const id = (n) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const A = id(161);
const LIST = id(16001);
const COIN = id(16101);
const STAFF = id(16102);
const BLADE = id(16103);
const RING = id(16104);
const ALL = [COIN, STAFF, BLADE, RING];
const EQ = {
  t: 'weapon',
  cls: 'phy',
  tr: 'strength',
  rg: 'melee',
  dmg: 'd12+1',
  dt: 'phy',
  bu: 2
};

let sql;
before(() => {
  sql = connect();
});
after(async () => {
  await sql.end();
});

/* Runs `fn(tx)` as the connection's own role and rolls it back. */
async function rolledBack(fn) {
  const rollback = new Error('rollback');
  let result;
  await assert.rejects(
    sql.begin(async (tx) => {
      result = await fn(tx);
      throw rollback;
    }),
    (err) => err === rollback
  );
  return result;
}

const items = async (tx) =>
  Object.fromEntries(
    (
      await tx`select id, content, revision::int as revision from public.homebrew_items
        where id = any(${ALL})`
    ).map((r) => [r.id, r])
  );
const listRevision = async (tx) =>
  (await tx`select revision::int as r from public.lists where id = ${LIST}`)[0].r;

describe('the migration that removes the letter tiers', () => {
  it('clears each stored letter, moves the revisions and leaves the other row as it was', async () => {
    const out = await rolledBack(async (tx) => {
      await tx`insert into auth.users (id) values (${A})`;
      await tx.unsafe(DOWN);
      await tx`insert into public.homebrew_items (id, owner_id, key, content) values
        (${COIN}, ${A}, 'hb_cursedcoinaaaaaa', ${tx.json({ kind: 'item', ru: 'Монета', tier: 'C' })}),
        (${STAFF}, ${A}, 'hb_ancientstaffaaaa', ${tx.json({ kind: 'item', ru: 'Посох', tier: 'A' })}),
        (${BLADE}, ${A}, 'hb_sunbladeaaaaaaaa', ${tx.json({
          kind: 'equip',
          ru: 'Клинок',
          eq: { ...EQ, tier: 'A' }
        })}),
        (${RING}, ${A}, 'hb_ringaaaaaaaaaaaa', ${tx.json({ kind: 'item', ru: 'Кольцо', tier: 2 })})`;
      await tx`insert into public.lists (id, owner_id, name) values (${LIST}, ${A}, 'L')`;
      await tx`insert into public.list_entries (id, list_id, item_key, source, hb_item, position)
        values (${id(16201)}, ${LIST}, 'hb_sunbladeaaaaaaaa', 'homebrew', ${BLADE}, 0)`;
      const before = { items: await items(tx), list: await listRevision(tx) };
      await tx.unsafe(UP);
      const after = { items: await items(tx), list: await listRevision(tx) };
      const refused = await tx
        .savepoint(
          (sp) => sp`update public.homebrew_items
            set content = ${sp.json({ kind: 'item', ru: 'Монета', tier: 'C' })}
            where id = ${COIN}`
        )
        .then(
          () => null,
          (e) => e
        );
      return { before, after, refused };
    });
    assert.deepEqual(out.after.items[COIN].content, { kind: 'item', ru: 'Монета' });
    assert.deepEqual(out.after.items[STAFF].content, { kind: 'item', ru: 'Посох' });
    assert.deepEqual(out.after.items[BLADE].content, { kind: 'equip', ru: 'Клинок', eq: EQ });
    for (const i of [COIN, STAFF, BLADE]) {
      assert.ok(out.after.items[i].revision > out.before.items[i].revision, i);
    }
    assert.ok(out.after.list > out.before.list, 'the list that links the blade moves');
    assert.deepEqual(out.after.items[RING], out.before.items[RING]);
    assert.equal(out.refused?.code, '23514');
    assert.match(out.refused.message, /homebrew_items_content_check/);
  });
});
