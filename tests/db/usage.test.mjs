/*
  The nightly usage report's database half (tools/supabase/usage.mjs):
  collect() on seeded rows relative to a baseline (the host volume can hold
  committed Auth rows), the Storage branch this stack has, the new accounts
  of 24 hours, the picture bytes per account, the near-limit
  counts with the part above 100 % (print sets: live sets only), the
  one-row-a-day upsert and the 400-day delete, the 28-day history before
  today, the realtime.messages rows of the last 24 hours, the clean-up watch
  (a request, a stopped share, a run, a notice and a print set each past its
  retention plus 2 hours counted, each one inside it not; the newest run of
  the job; the 24-hour request retention on a database before the links
  migration), and no Data API role on
  public.usage_snapshots. .claude/README.md, "Usage monitoring".
*/
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { asRole, connect, realtimePartition } from './roles.mjs';
import { collect, readHistory, saveSnapshot } from '../../tools/supabase/usage.mjs';
import { mauPlan, monthStart } from '../../tools/supabase/usage-lib.mjs';

const A = '00000000-0000-4000-8000-0000000000a1';
const B = '00000000-0000-4000-8000-0000000000b2';
const DAY_MS = 86_400_000;
const PRIVS = ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER'];
const PUBLIC_TABLES = [
  'homebrew_art_released',
  'homebrew_books',
  'homebrew_cards',
  'homebrew_items',
  'limit_defaults',
  'list_entries',
  'list_notices',
  'list_shares',
  'lists',
  'print_sets',
  'purchase_request_lines',
  'purchase_requests',
  'usage_snapshots',
  'user_limit_overrides',
  'user_prefs'
];
const TODAY = '2030-01-15';
const dayBefore = (n) =>
  new Date(Date.parse(`${TODAY}T00:00:00Z`) - n * DAY_MS).toISOString().slice(0, 10);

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

async function planOf(tx) {
  const rows = await tx`
    select table_schema || '.' || table_name || '.' || column_name as name
    from information_schema.columns
    where table_schema = 'auth' and table_name in ('users', 'sessions')`;
  return mauPlan(rows.map((r) => r.name));
}

const rowsOf = (m) => Object.fromEntries(m.tables.map((t) => [t.name, t.rows]));

describe('collect()', () => {
  it('reads the sizes, every public table and the MAU estimate over a baseline', async () => {
    const now = new Date();
    const start = monthStart(now);
    const { base, next, plan } = await rolledBack(async (tx) => {
      const base = await collect(tx, now);
      const plan = await planOf(tx);
      if (plan.users) {
        await tx`insert into auth.users (id, email, last_sign_in_at) values
          (${A}, 'usage-a@example.test', ${start}),
          (${B}, 'usage-b@example.test', ${new Date(start.getTime() - DAY_MS)})`;
      } else {
        await tx`insert into auth.users (id, email) values
          (${A}, 'usage-a@example.test'), (${B}, 'usage-b@example.test')`;
      }
      await tx`insert into public.lists (id, owner_id)
        select gen_random_uuid(), ${A} from generate_series(1, 3)`;
      const [{ id }] = await tx`select id from public.lists where owner_id = ${A} limit 1`;
      await tx`insert into public.list_entries (id, list_id, item_key, position)
        select gen_random_uuid(), ${id}, 'k' || g, g from generate_series(1, 2) as g`;
      return { base, next: await collect(tx, now), plan };
    });
    assert.ok(next.db_bytes > 0);
    assert.equal(next.auth_users, base.auth_users + 2);
    assert.deepEqual(
      next.tables.map((t) => t.name),
      PUBLIC_TABLES
    );
    const was = rowsOf(base);
    const is = rowsOf(next);
    for (const name of PUBLIC_TABLES) {
      const seeded = { lists: 3, list_entries: 2 }[name] ?? 0;
      assert.equal(is[name], was[name] + seeded, name);
    }
    if (plan.users || plan.sessions) {
      assert.equal(next.mau, base.mau + (plan.users ? 1 : 0));
    } else {
      assert.equal(base.mau, null);
      assert.equal(next.mau, null);
    }
  });

  it('reads the Storage branch this stack has', async (t) => {
    const out = await rolledBack(async (tx) => {
      const [{ present }] =
        await tx`select to_regclass('storage.objects') is not null as present`;
      const base = await collect(tx, new Date());
      if (!present) return { present, base };
      let insertError = null;
      try {
        await tx.savepoint(async (sp) => {
          await sp`insert into storage.buckets (id, name) values ('usage-test', 'usage-test')`;
          await sp`insert into storage.objects (bucket_id, name, metadata)
            values ('usage-test', 'usage-test.bin', ${tx.json({ size: 1234 })}::jsonb)`;
        });
      } catch (err) {
        insertError = err.message;
      }
      const [direct] = await tx`
        select coalesce(sum((metadata->>'size')::bigint), 0)::bigint as bytes,
          count(*)::bigint as n from storage.objects`;
      return { present, base, next: await collect(tx, new Date()), insertError, direct };
    });
    if (!out.present) {
      assert.equal(out.base.storage_bytes, 0);
      assert.equal(out.base.storage_objects, 0);
      assert.equal(out.base.storage_note, 'no storage.objects');
      return;
    }
    if (out.insertError) {
      t.diagnostic(`storage.objects insert failed on this stack: ${out.insertError}`);
      assert.equal(out.next.storage_bytes, Number(out.direct.bytes));
      assert.equal(out.next.storage_objects, Number(out.direct.n));
      return;
    }
    assert.equal(out.next.storage_bytes, out.base.storage_bytes + 1234);
    assert.equal(out.next.storage_objects, out.base.storage_objects + 1);
  });

  it('counts the accounts of the last 24 hours as new, and no older one', async () => {
    const out = await rolledBack(async (tx) => {
      const base = await collect(tx, new Date());
      await tx`insert into auth.users (id, email, created_at) values
        (${A}, 'usage-a@example.test', now()),
        (${B}, 'usage-b@example.test', now() - interval '25 hours')`;
      return { base, next: await collect(tx, new Date()) };
    });
    assert.equal(out.next.new_accounts_24h, out.base.new_accounts_24h + 1);
  });

  it('sums the picture bytes per account, of the picture bucket only', async () => {
    const out = await rolledBack(async (tx) => {
      const base = await collect(tx, new Date());
      await tx`insert into auth.users (id, email) values
        (${A}, 'usage-a@example.test'), (${B}, 'usage-b@example.test')`;
      await tx`insert into storage.buckets (id, name) values ('usage-test', 'usage-test')`;
      const put = (
        bucket,
        name,
        owner,
        size
      ) => tx`insert into storage.objects (bucket_id, name, owner_id, metadata)
        values (${bucket}, ${name}, ${owner}, ${tx.json({ size })}::jsonb)`;
      await put('homebrew-art', `p/${'a'.repeat(32)}.webp`, A, 30_000_000);
      await put('homebrew-art', `p/${'b'.repeat(32)}.webp`, A, 30_000_000);
      await put('usage-test', 'usage-test.bin', B, 60_000_000);
      return { base, next: await collect(tx, new Date()) };
    });
    assert.equal(out.next.storage_owners_over_cap, out.base.storage_owners_over_cap + 1);
    assert.equal(
      out.next.storage_top_owner_bytes,
      Math.max(out.base.storage_top_owner_bytes, 60_000_000)
    );
  });

  it('counts the owners and lists near a limit, above 100 % too, and never a null limit', async () => {
    const out = await rolledBack(async (tx) => {
      await tx`insert into auth.users (id, email) values
        (${A}, 'usage-a@example.test'), (${B}, 'usage-b@example.test')`;
      const near = async () => (await collect(tx, new Date())).near_limits;
      const base = await near();
      await tx`insert into public.lists (id, owner_id)
        select gen_random_uuid(), ${A} from generate_series(1, 40)`;
      const [{ id }] = await tx`select id from public.lists where owner_id = ${A} limit 1`;
      await tx`insert into public.list_entries (id, list_id, item_key, position)
        select gen_random_uuid(), ${id}, 'k' || g, g from generate_series(1, 80) as g`;
      const at80 = await near();
      // Set after the inserts: the limit triggers refuse them otherwise.
      await tx`insert into public.user_limit_overrides (user_id, key, value)
        values (${A}, 'lists_per_owner', 10), (${A}, 'entries_per_list', 50)`;
      const above = await near();
      await tx`insert into public.user_limit_overrides (user_id, key, value)
        values (${B}, 'lists_per_owner', null)`;
      await tx`insert into public.lists (id, owner_id)
        select gen_random_uuid(), ${B} from generate_series(1, 60)`;
      const unlimited = await near();
      return { base, at80, above, unlimited };
    });
    const plus = (a, b) =>
      Object.fromEntries(Object.keys(a).map((k) => [k, a[k] + (b[k] ?? 0)]));
    assert.deepEqual(out.at80, plus(out.base, { owners_near: 1, lists_near: 1 }));
    assert.deepEqual(
      out.above,
      plus(out.base, { owners_near: 1, owners_over: 1, lists_near: 1, lists_over: 1 })
    );
    assert.deepEqual(out.unlimited, out.above);
  });

  it('counts the owners near and over the homebrew items limit', async () => {
    const out = await rolledBack(async (tx) => {
      await tx`insert into auth.users (id, email) values
        (${A}, 'usage-a@example.test'), (${B}, 'usage-b@example.test')`;
      const near = async () => (await collect(tx, new Date())).near_limits;
      const base = await near();
      const items = (owner, n) => tx`
        insert into public.homebrew_items (id, owner_id, key, content)
        select gen_random_uuid(), ${owner},
          'hb_' || lpad(translate(g::text, '0123456789', 'abcdefghij'), 16, 'a'),
          jsonb_build_object('kind', 'item', 'ru', 'Предмет ' || g)
        from generate_series(1, ${n}::int) as g`;
      await items(A, 80);
      await items(B, 79);
      const at80 = await near();
      // Set after the inserts: the limit trigger refuses them otherwise.
      await tx`insert into public.user_limit_overrides (user_id, key, value)
        values (${A}, 'homebrew_items_per_owner', 50)`;
      const above = await near();
      return { base, at80, above };
    });
    const plus = (a, b) =>
      Object.fromEntries(Object.keys(a).map((k) => [k, a[k] + (b[k] ?? 0)]));
    assert.deepEqual(out.at80, plus(out.base, { items_near: 1 }));
    assert.deepEqual(out.above, plus(out.base, { items_near: 1, items_over: 1 }));
  });

  it('counts the owners near and over a lowered print sets limit, live sets only', async () => {
    const out = await rolledBack(async (tx) => {
      await tx`insert into auth.users (id, email) values
        (${A}, 'usage-a@example.test'), (${B}, 'usage-b@example.test')`;
      const near = async () => (await collect(tx, new Date())).near_limits;
      const base = await near();
      const sets = (owner, n, ago) => tx`
        insert into public.print_sets (owner_id, entries, digest, opened_at)
        select ${owner}, '[{"k": "ci1"}]'::jsonb, md5(${ago} || g), now() - ${ago}::interval
        from generate_series(1, ${n}::int) as g`;
      await sets(A, 80, '1 day');
      await sets(B, 79, '1 day');
      // Expired: the limit counts only the live sets.
      await sets(B, 30, '91 days');
      await tx`insert into public.user_limit_overrides (user_id, key, value)
        values (${A}, 'print_sets_per_owner', 100), (${B}, 'print_sets_per_owner', 100)`;
      const at80 = await near();
      await tx`update public.user_limit_overrides set value = 50
        where user_id = ${A} and key = 'print_sets_per_owner'`;
      const above = await near();
      return { base, at80, above };
    });
    const plus = (a, b) =>
      Object.fromEntries(Object.keys(a).map((k) => [k, a[k] + (b[k] ?? 0)]));
    assert.deepEqual(out.at80, plus(out.base, { sets_near: 1 }));
    assert.deepEqual(out.above, plus(out.base, { sets_near: 1, sets_over: 1 }));
  });

  it('counts a print set past 90 days and 2 hours after its last open, and not one inside it', async () => {
    const out = await rolledBack(async (tx) => {
      const base = await collect(tx, new Date());
      await tx`insert into auth.users (id, email) values (${A}, 'usage-a@example.test')`;
      await tx`insert into public.print_sets (owner_id, entries, digest, opened_at) values
        (${A}, '[{"k": "ci1"}]', 'late', now() - interval '90 days 3 hours'),
        (${A}, '[{"k": "ci2"}]', 'due', now() - interval '90 days 1 hour')`;
      return { base, next: await collect(tx, new Date()) };
    });
    assert.equal(out.next.lifecycle_overdue, out.base.lifecycle_overdue + 1);
  });

  it('counts the realtime.messages rows of the last 24 hours over a baseline', async () => {
    await realtimePartition(sql);
    const out = await rolledBack(async (tx) => {
      const base = await collect(tx, new Date());
      await tx`select realtime.send(${tx.json({ revision: 1 })}::jsonb, 'revision',
        ${'share:' + crypto.randomUUID()}, true)`;
      return { base, next: await collect(tx, new Date()) };
    });
    assert.equal(typeof out.base.realtime_rows_24h, 'number');
    assert.equal(out.next.realtime_rows_24h, out.base.realtime_rows_24h + 1);
  });

  it('counts each row past its retention plus 2 hours, none inside it, and reads the newest run of the job', async () => {
    const list = crypto.randomUUID();
    const share = crypto.randomUUID();
    const out = await rolledBack(async (tx) => {
      const base = await collect(tx, new Date());
      await tx`insert into auth.users (id, email) values (${A}, 'usage-a@example.test')`;
      await tx`insert into public.lists (id, owner_id) values (${list}, ${A})`;
      await tx`insert into public.list_shares (id, list_id, audience) values (${share}, ${list}, 'player')`;
      // Stopped 31 and 29 days ago, both older than the active row.
      for (const stopped of ['31 days', '29 days']) {
        await tx`insert into public.list_shares (id, list_id, audience, token, created_at, revoked_at)
          values (${crypto.randomUUID()}, ${list}, 'player', ${'u'.repeat(40) + stopped.slice(0, 2) + 'x'},
            now() - interval '60 days', now() - ${stopped}::interval)`;
      }
      // Expired 3 hours and 1 hour ago.
      const put = (expired) => tx`insert into public.purchase_requests
        (id, list_id, share_id, audience, status, created_at, expires_at, decided_at)
        values (${crypto.randomUUID()}, ${list}, ${share}, 'player', 'declined',
          now() - interval '30 hours', now() - ${expired}::interval, now() - interval '29 hours')`;
      await put('3 hours');
      await put('1 hour');
      // Read 4 and 2 hours ago; unread and made 31 and 29 days ago.
      const note = (key, readAgo, madeAgo) => tx`insert into public.list_notices
        (list_id, item_key, kind, name, created_at, read_at)
        values (${list}, ${key}, 'changed', ${tx.json({ en: 'x', ru: 'x' })}, now() - ${madeAgo}::interval,
          now() - ${readAgo}::interval)`;
      await note('hb_readfouraaaaaaaa', '4 hours', '5 hours');
      await note('hb_readtwoaaaaaaaaa', '2 hours', '5 hours');
      await note('hb_madethirtyoneaaa', null, '31 days');
      await note('hb_madetwentynineaa', null, '29 days');
      const [{ jobid }] =
        await tx`select jobid from cron.job where jobname = 'dhloot-lifecycle'`;
      // Ended 8 and 6 days ago, then the newest, failed.
      await tx`insert into cron.job_run_details (jobid, runid, command, status, start_time, end_time)
        values (${jobid}, 9000000004, 'select 1', 'succeeded',
            now() - interval '8 days', now() - interval '8 days'),
          (${jobid}, 9000000005, 'select 1', 'succeeded',
            now() - interval '6 days', now() - interval '6 days'),
          (${jobid}, 9000000003, 'select public.lifecycle_cleanup()', 'failed',
            now() + interval '1 minute', now() + interval '2 minutes')`;
      return { base, next: await collect(tx, new Date()) };
    });
    // The request of 3 hours, the share of 31 days, the run of 8 days, the
    // notice read 4 hours ago and the one made 31 days ago.
    assert.equal(out.next.lifecycle_overdue, out.base.lifecycle_overdue + 5);
    assert.equal(out.next.lifecycle_last.status, 'failed');
    assert.match(out.next.lifecycle_last.start_time, /^\d{4}-\d\d-\d\dT/);
    assert.equal(out.next.lifecycle_note, undefined);
  });

  it('counts an unnamed picture file over 3 hours old and warns on a missing storage key', async () => {
    const hex = (c) => c.repeat(32);
    const out = await rolledBack(async (tx) => {
      const base = await collect(tx, new Date());
      await tx`insert into auth.users (id, email) values (${A}, 'usage-a@example.test')`;
      // Seeded as postgres: no session sets owner_id, and no trigger reads it here.
      const put = (
        name,
        age
      ) => tx`insert into storage.objects (bucket_id, name, owner_id, created_at)
        values ('homebrew-art', ${name}, ${A}, now() - ${age}::interval)`;
      await put(`p/${hex('a')}.webp`, '4 hours');
      await put(`t/${hex('a')}.webp`, '4 hours');
      await put(`p/${hex('b')}.webp`, '2 hours');
      await put(`p/${hex('c')}.webp`, '4 hours');
      await put(`t/${hex('c')}.webp`, '4 hours');
      await put('.emptyFolderPlaceholder', '4 hours');
      // c is named by an item, so only a's two files are overdue.
      await tx`insert into public.homebrew_items (id, owner_id, key, content, art)
        values (${crypto.randomUUID()}, ${A}, 'hb_usageartaaaaaaaa',
          ${tx.json({ kind: 'item', ru: 'Скатка' })}, ${`p/${hex('c')}.webp`})`;
      const unkeyed = await collect(tx, new Date());
      await tx`select vault.create_secret('http://127.0.0.1:54321', 'dhloot_api_url')`;
      await tx`select vault.create_secret('usage-test-key', 'dhloot_storage_key')`;
      return { base, unkeyed, keyed: await collect(tx, new Date()) };
    });
    assert.equal(out.unkeyed.lifecycle_files, out.base.lifecycle_files + 2);
    assert.equal(out.unkeyed.lifecycle_overdue, out.base.lifecycle_overdue + 2);
    assert.equal(out.unkeyed.lifecycle_files_key, false);
    assert.equal(out.keyed.lifecycle_files_key, undefined);
  });

  it('takes the 24-hour request retention on a database before the links migration', async () => {
    const reversal = (name) =>
      readFileSync(new URL(`../../supabase/reversals/${name}.sql`, import.meta.url), 'utf8');
    const list = crypto.randomUUID();
    const share = crypto.randomUUID();
    const out = await rolledBack(async (tx) => {
      // Reversals run newest first: the print sets, the pictures, then the snapshot
      // drop, whose reversal re-adds the list_entries.snapshot that the links reversal
      // writes.
      await tx.unsafe(reversal('20261014120100_print_sets'));
      await tx.unsafe(reversal('20261014120000_homebrew_art'));
      await tx.unsafe(reversal('20261010120000_drop_list_entry_snapshot'));
      await tx.unsafe(reversal('20261007130000_homebrew_links'));
      const base = await collect(tx, new Date());
      await tx`insert into auth.users (id, email) values (${A}, 'usage-a@example.test')`;
      await tx`insert into public.lists (id, owner_id) values (${list}, ${A})`;
      await tx`insert into public.list_shares (id, list_id, audience) values (${share}, ${list}, 'player')`;
      // Decided 27 and 3 hours ago, both expired more than 2 hours ago.
      for (const decided of ['27 hours', '3 hours']) {
        await tx`insert into public.purchase_requests
            (id, list_id, share_id, audience, status, created_at, expires_at, decided_at)
          values (${crypto.randomUUID()}, ${list}, ${share}, 'player', 'declined',
            now() - interval '30 hours', now() - interval '29 hours', now() - ${decided}::interval)`;
      }
      return { base, next: await collect(tx, new Date()) };
    });
    assert.equal(out.next.lifecycle_overdue, out.base.lifecycle_overdue + 1);
  });

  it('runs in a read only transaction, as the nightly report does', async () => {
    const m = await sql.begin('read only', (tx) => collect(tx, new Date()));
    assert.ok(m.db_bytes > 0);
  });
});

describe('the snapshot history', () => {
  it('keeps one row a day and deletes the rows older than 400 days', async () => {
    const out = await rolledBack(async (tx) => {
      await saveSnapshot(tx, TODAY, { run: 1 });
      await saveSnapshot(tx, TODAY, { run: 2 });
      const same =
        await tx`select metrics from public.usage_snapshots where taken_on = ${TODAY}`;
      await tx`insert into public.usage_snapshots (taken_on, metrics) values
        (${dayBefore(401)}, '{}'), (${dayBefore(400)}, '{}'), (${dayBefore(399)}, '{}')`;
      await saveSnapshot(tx, TODAY, { run: 3 });
      const days = await tx`select taken_on::text as d from public.usage_snapshots order by 1`;
      return { same: same.map((r) => r.metrics), days: days.map((r) => r.d) };
    });
    assert.deepEqual(out.same, [{ run: 2 }]);
    assert.deepEqual(out.days, [dayBefore(400), dayBefore(399), TODAY]);
  });

  it('reads the 28 days before today, oldest first, without today', async () => {
    const history = await rolledBack(async (tx) => {
      await tx`insert into public.usage_snapshots (taken_on, metrics) values
        (${TODAY}, '{"d": 0}'), (${dayBefore(1)}, '{"d": 1}'),
        (${dayBefore(29)}, '{"d": 29}'), (${dayBefore(28)}, '{"d": 28}')`;
      return readHistory(tx, TODAY);
    });
    assert.deepEqual(history, [
      { taken_on: dayBefore(28), metrics: { d: 28 } },
      { taken_on: dayBefore(1), metrics: { d: 1 } }
    ]);
  });

  it('grants no Data API role anything, with row level security on', async () => {
    const rows = await sql`
      select r.role, p.priv
      from unnest(array['anon', 'authenticated', 'service_role']) as r(role)
      cross join unnest(${PRIVS}::text[]) as p(priv)
      where has_table_privilege(r.role, 'public.usage_snapshots'::regclass, p.priv)`;
    assert.deepEqual([...rows], []);
    const [r] =
      await sql`select relrowsecurity from pg_class where oid = 'public.usage_snapshots'::regclass`;
    assert.equal(r.relrowsecurity, true);
    await assert.rejects(
      asRole(
        sql,
        { role: 'authenticated', sub: A },
        (tx) => tx`select * from public.usage_snapshots`
      ),
      /permission denied/
    );
  });
});
