/*
  The production restore's core (tools/supabase/restore-prod.mjs,
  restoreToTarget) against a fake production: the local database, seeded
  from tests/db/fixtures/restore-prod/current.sql and reached through the
  same libpq environment path as a hosted target. The right ref restores
  the backup after an encrypted safety backup, keeps a user the backup
  lacks and never lowers the sequence, with the clean-up job active again
  after the load; a resume that fails after a good load is its own report
  line and leaves the verdict PASS; the safety backup undoes it; a wrong
  ref, a missing or stale receipt and a failing load write nothing. main
  refuses without a terminal before it reads the key, and no error holds
  the connection string. The nightly dump's flags and the safety backup
  leave out the Auth session tables (DUMP_EXCLUDES): a restore of such a
  backup signs the restored reader out and keeps a later reader's
  sessions. An account that production no longer holds is deleted again in
  the load's transaction, unless the owner brings it back, and a delete
  during the load is not lost. .claude/README.md, "Restore production (owner)".
*/
import { spawnSync } from 'node:child_process';
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { generateX25519Identity, identityToRecipient } from 'age-encryption';
import { connect, rowCounts } from '../../tools/supabase/db.mjs';
import {
  DUMP_EXCLUDES,
  decryptAge,
  dumpRowCounts,
  localProjectId,
  pgEnvFromUrl,
  prodReport,
  receiptFor,
  restoreScript,
  supabaseCli
} from '../../tools/supabase/lib.mjs';
import {
  LIFECYCLE_JOB,
  LOCAL_PG_ENV,
  dumpDatabase,
  newestMigration,
  readSource,
  resetLocal,
  sha256
} from '../../tools/supabase/restore.mjs';
import { restoreToTarget } from '../../tools/supabase/restore-prod.mjs';
import { commitAs } from './roles.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const FIXTURES = path.join(HERE, 'fixtures', 'restore-prod');
const DRILL_FIXTURES = path.join(HERE, 'fixtures', 'restore-drill');
const CONTAINER = `supabase_db_${localProjectId(
  readFileSync(path.join(ROOT, 'supabase', 'config.toml'), 'utf8')
)}`;
const MIGRATIONS_DIR = path.join(ROOT, 'supabase', 'migrations');
const REF = 'fakeprodref';
const HOST = 'restore-test-host';
const TABLES = [
  'auth.flow_state',
  'auth.mfa_amr_claims',
  'auth.refresh_tokens',
  'auth.sessions',
  'auth.users',
  'public.limit_defaults',
  'public.list_entries',
  'public.list_shares',
  'public.lists',
  'public.user_limit_overrides',
  'public.user_prefs'
];
const FIXTURE_VALUES = ['@example.invalid', 'drill-secret-value', 'token-', 'list of'];
const A_ID = 'a0000000-0000-4000-8000-00000000000a';
const D_ID = 'd0000000-0000-4000-8000-00000000000d';
const C_ID = 'c0000000-0000-4000-8000-00000000000c';

const dbUrl = process.env.DHLOOT_DB_URL;
const read = (dir, name) => readFileSync(path.join(dir, name), 'utf8');
const SCHEMA = read(DRILL_FIXTURES, 'schema.sql');
const temps = [];
let identity;
let recipient;
let seeded;
// The last case resets; the after hook resets only when it did not finish.
let clean = false;

function tempDir() {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'restore-prod-test-'));
  temps.push(dir);
  return dir;
}

function source(id, dataText, schemaText = SCHEMA) {
  return { id, name: id, schemaText, dataText, dataHash: sha256(Buffer.from(dataText)) };
}

function receiptOf(src, overrides = {}) {
  return receiptFor({
    source: src.id,
    schemaHash: sha256(Buffer.from(src.schemaText)),
    dataHash: src.dataHash,
    newestMigration: newestMigration(),
    host: HOST,
    at: new Date(),
    ...overrides
  });
}

async function restore(
  src,
  { receipts, typed = REF, safetyRoot = tempDir(), bringBack = false }
) {
  const said = [];
  const state = await restoreToTarget({
    container: CONTAINER,
    pgEnv: LOCAL_PG_ENV,
    dbUrl,
    source: src,
    receipts,
    newestMigration: newestMigration(),
    migrationsDir: MIGRATIONS_DIR,
    host: HOST,
    now: new Date(),
    recipient,
    safetyRoot,
    expectRef: REF,
    bringBack,
    confirm: async () => typed,
    say: (line) => said.push(line)
  });
  const report = prodReport(state);
  return { state, report, said };
}

async function withSql(fn) {
  const sql = connect(dbUrl);
  try {
    return await fn(sql);
  } finally {
    await sql.end();
  }
}

/* Answers whether the clean-up job is active. */
const jobActive = () =>
  withSql(async (sql) => {
    const [{ active }] =
      await sql`select active from cron.job where jobname = ${LIFECYCLE_JOB}`;
    return active;
  });

const seed = () => withSql((sql) => sql.unsafe(read(FIXTURES, 'current.sql')));

/* Row counts, emails, session and token ids, C's lists and the sequence. */
const snapshot = () =>
  withSql(async (sql) => ({
    counts: Object.fromEntries(await rowCounts(sql, TABLES)),
    emails: (await sql`select email from auth.users order by email`).map((r) => r.email),
    sessions: (await sql`select id::text as id from auth.sessions order by id`).map(
      (r) => r.id
    ),
    tokens: (await sql`select id::int as id from auth.refresh_tokens order by id`).map(
      (r) => r.id
    ),
    listsOfC: (
      await sql`select count(*)::int as n from public.lists where owner_id = ${C_ID}`
    )[0].n,
    seq: (await sql`select last_value::int as v from auth.refresh_tokens_id_seq`)[0].v
  }));

async function decryptDir(dir) {
  const out = {};
  for (const [key, file] of [
    ['schema', 'schema.sql.age'],
    ['data', 'data.sql.age']
  ]) {
    out[key] = new TextDecoder().decode(
      await decryptAge(readFileSync(path.join(dir, file)), identity)
    );
  }
  return out;
}

const noFixtureValue = (lines) => {
  for (const line of lines) {
    for (const value of FIXTURE_VALUES) assert.ok(!line.includes(value), line);
  }
};

before(async () => {
  if (!dbUrl)
    throw new Error('DHLOOT_DB_URL is not set. Run the suite through `npm run check:db`.');
  identity = await generateX25519Identity();
  recipient = await identityToRecipient(identity);
  await seed();
  seeded = await snapshot();
});
after(() => {
  for (const dir of temps) rmSync(dir, { recursive: true, force: true });
  if (!clean) assert.equal(resetLocal(), true, 'supabase db reset --local failed');
});

const SESSION_TABLES = DUMP_EXCLUDES.filter((n) => TABLES.includes(n));

describe('the nightly data dump', () => {
  it('leaves the Auth session tables and the token sequence out with the workflow flags', () => {
    const workflow = readFileSync(
      path.join(ROOT, '.github', 'workflows', 'backup.yml'),
      'utf8'
    );
    const flags = [...workflow.matchAll(/--exclude (\S+)/g)];
    assert.equal(flags.length, 1, 'backup.yml has one --exclude value');
    const value = flags[0][1];
    assert.equal(value, DUMP_EXCLUDES.join(','));
    const r = spawnSync(
      supabaseCli(),
      ['db', 'dump', '--local', '--data-only', '--schema', 'auth,public', '--exclude', value],
      {
        cwd: ROOT,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: 120000,
        maxBuffer: 256 << 20
      }
    );
    assert.equal(r.status, 0, `supabase db dump exited ${r.status}`);
    const counts = dumpRowCounts(r.stdout);
    assert.equal(counts.get('auth.users'), 2);
    for (const name of DUMP_EXCLUDES) assert.equal(counts.has(name), false, name);
    assert.equal(
      r.stdout.includes('refresh_tokens_id_seq'),
      false,
      'the dump holds the sequence'
    );
  });

  // The dump loads with session_replication_role = replica, so no foreign key
  // refuses a kept row that names an excluded one: the list must be closed.
  it('has no foreign key from a kept auth or public relation to an excluded one', async () => {
    const rows = await withSql(
      (sql) => sql`
        select fn.nspname || '.' || f.relname as "from", tn.nspname || '.' || t.relname as "to"
        from pg_constraint c
        join pg_class f on f.oid = c.conrelid
        join pg_namespace fn on fn.oid = f.relnamespace
        join pg_class t on t.oid = c.confrelid
        join pg_namespace tn on tn.oid = t.relnamespace
        where c.contype = 'f' and fn.nspname in ('auth', 'public')`
    );
    const edges = rows
      .filter((r) => !DUMP_EXCLUDES.includes(r.from) && DUMP_EXCLUDES.includes(r.to))
      .map((r) => `${r.from} -> ${r.to}`);
    assert.deepEqual(edges, [], `kept relations reference excluded ones: ${edges.join(', ')}`);
  });
});

describe('restoreToTarget', () => {
  const backup = source('run 1', read(FIXTURES, 'data.sql'));
  let firstSafety;

  /* The backup with a second account D, which production does not hold: a list and an
     item with a picture. A's first list links D's item and holds one record. */
  const insertD = `INSERT INTO "auth"."users" ("instance_id", "id", "aud", "role", "email", "created_at", "updated_at") VALUES
	('00000000-0000-0000-0000-000000000000', '${D_ID}', 'authenticated', 'authenticated', 'backup-d@example.invalid', '2026-09-20 10:00:00+00', '2026-09-20 10:00:00+00');

INSERT INTO "public"."lists" ("id", "owner_id", "name") VALUES
	('d1000000-0000-4000-8000-000000000001', '${D_ID}', 'Backup list of D');

INSERT INTO "public"."homebrew_items" ("id", "owner_id", "key", "book_id", "content", "art") VALUES
	('d2000000-0000-4000-8000-000000000001', '${D_ID}', 'hb_restoreofdaaaaaa', NULL, '{"kind": "item", "ru": "Скатка"}', 'p/${'d'.repeat(32)}.webp');

INSERT INTO "public"."list_entries" ("id", "list_id", "item_key", "source", "hb_item", "position") VALUES
	('a2000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', 'w1', 'official', NULL, 0),
	('a2000000-0000-4000-8000-000000000002', 'a1000000-0000-4000-8000-000000000001', 'hb_restoreofdaaaaaa', 'homebrew', 'd2000000-0000-4000-8000-000000000001', 1);

`;
  const withD = source(
    'run 7',
    backup.dataText.replace('SELECT pg_catalog.setval', `${insertD}SELECT pg_catalog.setval`)
  );
  const rowsOfD = () =>
    withSql(async (sql) => {
      const [row] = await sql`select
        (select count(*)::int from auth.users where id = ${D_ID}) as users,
        (select count(*)::int from public.lists where owner_id = ${D_ID}) as lists,
        (select count(*)::int from public.homebrew_items where owner_id = ${D_ID}) as items`;
      return { ...row };
    });

  it('restores the backup after a safety backup, keeps C and never lowers the sequence', async () => {
    const { state, report, said } = await restore(backup, { receipts: [receiptOf(backup)] });
    assert.equal(report.verdict, 'PASS', report.lines.join('\n'));
    // The rows and the prompt's prefix were printed before the confirm.
    assert.ok(said.includes('rows (production now -> backup):'));
    assert.deepEqual(said, report.lines.slice(0, said.length));

    firstSafety = state.safety.dir;
    assert.deepEqual(readdirSync(firstSafety).sort(), ['data.sql.age', 'schema.sql.age']);
    const safety = await decryptDir(firstSafety);
    const safetyCounts = dumpRowCounts(safety.data);
    for (const name of TABLES) {
      const want = SESSION_TABLES.includes(name) ? 0 : seeded.counts[name];
      assert.equal(safetyCounts.get(name) ?? 0, want, `safety ${name}`);
    }
    for (const name of SESSION_TABLES) assert.ok(seeded.counts[name] > 0, `seeded ${name}`);
    assert.equal(safety.data.includes('refresh_tokens_id_seq'), false, 'safety sequence');

    const now = await snapshot();
    const dump = dumpRowCounts(backup.dataText);
    for (const name of TABLES.filter((t) => t.startsWith('public.'))) {
      assert.equal(now.counts[name], dump.get(name) ?? 0, name);
    }
    assert.deepEqual(now.emails, ['backup-a@example.invalid', 'now-c@example.invalid']);
    assert.equal(now.listsOfC, 0);
    assert.deepEqual(now.tokens, [1, 2, 3, 50]);
    assert.ok(now.seq >= 80, `refresh_tokens_id_seq is ${now.seq}`);
    assert.equal(await jobActive(), true);
    noFixtureValue(report.lines);
  });

  it('undoes the restore from the safety backup', async () => {
    const stamp = path.basename(firstSafety);
    const read_ = readSource({ kind: 'safety', stamp }, process.env, {
      safetyRoot: path.dirname(firstSafety)
    });
    const texts = await decryptDir(firstSafety);
    assert.equal(read_.id, `safety ${stamp}`);
    const undo = source(read_.id, texts.data, texts.schema);
    const { report } = await restore(undo, { receipts: [receiptOf(undo)] });
    assert.equal(report.verdict, 'PASS', report.lines.join('\n'));
    const now = await snapshot();
    assert.equal(now.listsOfC, 2);
    assert.deepEqual(now.emails, ['now-a@example.invalid', 'now-c@example.invalid']);
    assert.ok(now.seq >= 80, `refresh_tokens_id_seq is ${now.seq}`);
    assert.deepEqual(now.sessions, []);
  });

  it('aborts on a wrong ref, writes nothing and keeps the safety backup', async () => {
    assert.equal(resetLocal(), true, 'supabase db reset --local failed');
    await seed();
    const { state, report } = await restore(backup, {
      receipts: [receiptOf(backup)],
      typed: 'zzmrftmzefcqehhyztjq'
    });
    assert.equal(report.verdict, 'ABORTED', report.lines.join('\n'));
    assert.deepEqual(await snapshot(), seeded);
    assert.ok(existsSync(path.join(state.safety.dir, 'data.sql.age')));
    assert.ok(report.lines.some((l) => l.includes(state.safety.dir)));
  });

  it('refuses before any safety backup without a matching receipt', async () => {
    const day = 3600 * 1000;
    for (const [receipts, reason] of [
      [[], 'none'],
      [[receiptOf(backup, { at: new Date(Date.now() - 25 * day) })], 'older than 24 h'],
      [[{ ...receiptOf(backup), dataHash: 'other' }], 'other data'],
      [
        [receiptOf(backup, { newestMigration: '20990101000000_x.sql' })],
        'other newest migration'
      ],
      [[receiptOf(backup, { host: 'another-host' })], 'other host']
    ]) {
      const safetyRoot = path.join(tempDir(), 'safety');
      const { state, report } = await restore(backup, { receipts, safetyRoot });
      assert.equal(report.verdict, 'FAIL');
      assert.match(state.failure, new RegExp(`receipt: ${reason}\\)`));
      assert.match(state.failure, /npm run restore:drill -- --backup 1/);
      assert.equal(state.safety, undefined);
      assert.equal(existsSync(safetyRoot), false);
    }
    assert.deepEqual(await snapshot(), seeded);
  });

  it('refuses before any safety backup when the target lacks a table of the backup', async () => {
    const wider = source(
      'run 3',
      backup.dataText,
      `${SCHEMA}\nCREATE TABLE IF NOT EXISTS "public"."not_in_target" ("id" "uuid" NOT NULL);\n`
    );
    const safetyRoot = path.join(tempDir(), 'safety');
    const { state, report } = await restore(wider, {
      receipts: [receiptOf(wider)],
      safetyRoot
    });
    assert.equal(report.verdict, 'FAIL');
    assert.match(
      state.failure,
      /the target lacks public\.not_in_target; apply the migrations first/
    );
    assert.equal(state.safety, undefined);
    assert.equal(existsSync(safetyRoot), false);
    assert.deepEqual(await snapshot(), seeded);
  });

  it('rolls a failing load back, keeps the safety backup and reports no value', async () => {
    // The drill's fixture under A's id: a backup with no account of the target is refused.
    const bad = source(
      'run 2',
      read(DRILL_FIXTURES, 'data-bad-column.sql').replaceAll(
        'd0000000-0000-4000-8000-000000000001',
        A_ID
      )
    );
    const { state, report } = await restore(bad, { receipts: [receiptOf(bad)] });
    assert.equal(report.verdict, 'FAIL');
    assert.equal(state.load.sqlstate, '42703');
    assert.deepEqual(await snapshot(), seeded);
    assert.equal(await jobActive(), true);
    assert.ok(existsSync(path.join(state.safety.dir, 'data.sql.age')));
    noFixtureValue(report.lines);
  });

  it('reports a failed resume after a good load as its own line and still passes', async () => {
    // The load's last statement makes every new postgres session read-only:
    // the verify only reads, and the resume's update of cron.job fails.
    const readOnly = source(
      'run 4',
      `${backup.dataText}\nALTER ROLE postgres SET default_transaction_read_only = on;\n`
    );
    try {
      const { state, report } = await restore(readOnly, { receipts: [receiptOf(readOnly)] });
      assert.equal(report.verdict, 'PASS', report.lines.join('\n'));
      assert.match(state.resume.jobid, /^\d+$/);
      assert.ok(
        report.lines.includes(
          `the clean-up job was not resumed: ${state.resume.message}; run select cron.alter_job(${state.resume.jobid}, active := true)`
        ),
        report.lines.join('\n')
      );
      assert.equal(await jobActive(), false);
    } finally {
      await withSql(async (sql) => {
        await sql.unsafe('set default_transaction_read_only = off');
        await sql.unsafe('alter role postgres reset default_transaction_read_only');
      });
      await withSql(
        (sql) => sql`select cron.alter_job(jobid, active := true)
        from cron.job where jobname = ${LIFECYCLE_JOB}`
      );
    }
  });

  /* The restore's order keeps the pictures (.claude/README.md, "Backups and restore"):
     TRUNCATE fires no row trigger, and the load runs with session_replication_role =
     replica, so the owner check refuses no restored picture and the release queues no
     delete, with the file deletion's Vault secrets set. */
  it('loads an item that names a picture, refuses nothing and queues no file delete', async () => {
    const art = `p/${'a'.repeat(32)}.webp`;
    const item = 'a2000000-0000-4000-8000-000000000001';
    const withArt = source(
      'run 5',
      backup.dataText.replace(
        'SELECT pg_catalog.setval',
        `INSERT INTO "public"."homebrew_items" ("id", "owner_id", "key", "book_id", "content", "art", "revision", "created_at", "updated_at") VALUES
	('${item}', 'a0000000-0000-4000-8000-00000000000a', 'hb_restoreartaaaaaa', NULL, '{"kind": "item", "ru": "Скатка"}', '${art}', 1, '2026-09-23 10:00:00+00', '2026-09-23 10:00:00+00');

SELECT pg_catalog.setval`
      )
    );
    const requests = () =>
      withSql(
        async (sql) =>
          (await sql`select last_value::bigint as n from net.http_request_queue_id_seq`)[0].n
      );
    await withSql(async (sql) => {
      await sql`select vault.create_secret('http://127.0.0.1:9', 'dhloot_api_url')`;
      await sql`select vault.create_secret('restore-test-key', 'dhloot_storage_key')`;
    });
    try {
      const was = await requests();
      const { report } = await restore(withArt, { receipts: [receiptOf(withArt)] });
      assert.equal(report.verdict, 'PASS', report.lines.join('\n'));
      const [row] = await withSql(
        (sql) => sql`select art from public.homebrew_items where id = ${item}`
      );
      assert.equal(row?.art, art);
      assert.equal(await requests(), was);
    } finally {
      await withSql(
        (sql) => sql`delete from vault.secrets
          where name in ('dhloot_api_url', 'dhloot_storage_key')`
      );
    }
  });

  describe('an account deleted since the backup', () => {
    let lostSafety;

    it('loads it, deletes it again in the same transaction and verifies what stays', async () => {
      assert.equal(resetLocal(), true, 'supabase db reset --local failed');
      await seed();
      const { state, report, said } = await restore(withD, { receipts: [receiptOf(withD)] });
      assert.equal(report.verdict, 'PASS', report.lines.join('\n'));
      assert.ok(
        said.includes(
          'accounts: 1 of 2 are not in production; the restore deletes them again. If they were lost, stop and add --bring-back-accounts'
        ),
        said.join('\n')
      );
      assert.ok(report.lines.includes('accounts deleted again: 1'), report.lines.join('\n'));
      noFixtureValue(report.lines);
      lostSafety = state.safety.dir;

      const now = await snapshot();
      assert.deepEqual(now.emails, ['backup-a@example.invalid', 'now-c@example.invalid']);
      assert.deepEqual(await rowsOfD(), { users: 0, lists: 0, items: 0 });
      assert.equal(now.counts['public.lists'], 2);
      // A's entry of D's item goes with the item; A's own entry stays.
      const entries = await withSql(
        (sql) => sql`select item_key from public.list_entries order by item_key`
      );
      assert.deepEqual(
        entries.map((r) => r.item_key),
        ['w1']
      );
    });

    it('stays deleted after the undo', async () => {
      const texts = await decryptDir(lostSafety);
      const undo = source(`safety ${path.basename(lostSafety)}`, texts.data, texts.schema);
      const { report } = await restore(undo, { receipts: [receiptOf(undo)] });
      assert.equal(report.verdict, 'PASS', report.lines.join('\n'));
      assert.ok(report.lines.includes('accounts: none was deleted since the backup'));
      assert.deepEqual((await snapshot()).emails, [
        'now-a@example.invalid',
        'now-c@example.invalid'
      ]);
      assert.deepEqual(await rowsOfD(), { users: 0, lists: 0, items: 0 });
    });

    it('is a refusal before the safety backup when production holds no account of the backup', async () => {
      assert.equal(resetLocal(), true, 'supabase db reset --local failed');
      await seed();
      const onlyD = source('run 8', backup.dataText.replaceAll(A_ID, D_ID));
      const safetyRoot = path.join(tempDir(), 'safety');
      const { state, report } = await restore(onlyD, {
        receipts: [receiptOf(onlyD)],
        safetyRoot
      });
      assert.equal(report.verdict, 'FAIL');
      assert.equal(
        state.failure,
        "production holds none of the backup's 1 account; to bring them back, add --bring-back-accounts; nothing was written"
      );
      assert.equal(state.safety, undefined);
      assert.equal(existsSync(safetyRoot), false);
      assert.deepEqual(await snapshot(), seeded);
    });

    it('stops the load when its owner signed in again under a new id', async () => {
      const again = source(
        'run 9',
        withD.dataText.replace('backup-d@example.invalid', 'now-c@example.invalid')
      );
      const { state, report } = await restore(again, { receipts: [receiptOf(again)] });
      assert.equal(report.verdict, 'FAIL');
      assert.equal(state.load.sqlstate, '23505');
      assert.ok(
        report.lines.some((l) => l.includes('signed in again under a new id')),
        report.lines.join('\n')
      );
      assert.deepEqual(await snapshot(), seeded);
      noFixtureValue(report.lines);
    });

    it('comes back with --bring-back-accounts', async () => {
      const { report, said } = await restore(withD, {
        receipts: [receiptOf(withD)],
        bringBack: true
      });
      assert.equal(report.verdict, 'PASS', report.lines.join('\n'));
      assert.ok(
        said.includes(
          'accounts: 1 of 2 are not in production; they come back (--bring-back-accounts)'
        ),
        said.join('\n')
      );
      assert.ok(!report.lines.some((l) => l.startsWith('accounts deleted again')));
      assert.deepEqual(await rowsOfD(), { users: 1, lists: 1, items: 1 });
    });

    /* The load deletes A's row and inserts it again under the same id. A delete
       that waited on the old row would delete 0 rows after the commit and report
       success; one that waits on the table takes its snapshot after the commit. */
    it('is gone when delete_account() runs while a load holds the lock', async () => {
      const [lock] = restoreScript({
        tables: [],
        order: [],
        keys: new Map(),
        keyColumns: new Map(),
        sequences: []
      }).prefix.split('\n');
      const load = connect(dbUrl);
      const reader = connect(dbUrl);
      try {
        let deleted;
        await load.begin(async (tx) => {
          await tx.unsafe(lock);
          await tx`delete from auth.users where id = ${A_ID}`;
          deleted = commitAs(
            reader,
            { role: 'authenticated', sub: A_ID },
            (r) => r`select public.delete_account()`
          );
          // A rejection is read by the await after the commit.
          deleted.catch(() => {});
          let waits = 0;
          for (let i = 0; i < 100 && !waits; i++) {
            await sleep(100);
            [{ n: waits }] =
              await tx`select count(*)::int as n from pg_locks where not granted`;
          }
          assert.ok(waits > 0, 'the account delete did not wait for the load');
          await tx`insert into auth.users (instance_id, id, aud, role, email)
            values ('00000000-0000-0000-0000-000000000000', ${A_ID}, 'authenticated',
              'authenticated', 'backup-a@example.invalid')`;
        });
        await deleted;
        const rows = await load`select id from auth.users where id = ${A_ID}`;
        assert.equal(rows.length, 0, 'the account is alive after its delete reported success');
      } finally {
        await reader.end();
        await load.end();
      }
    });
  });

  it('restores a backup without the session tables: signs A out, keeps C signed in', async () => {
    assert.equal(resetLocal(), true, 'supabase db reset --local failed');
    await seed();
    const noSessions = source('run 6', read(FIXTURES, 'data-no-sessions.sql'));
    const { report } = await restore(noSessions, { receipts: [receiptOf(noSessions)] });
    assert.equal(report.verdict, 'PASS', report.lines.join('\n'));
    const now = await snapshot();
    assert.deepEqual(now.emails, ['backup-a@example.invalid', 'now-c@example.invalid']);
    assert.deepEqual(now.sessions, ['c3000000-0000-4000-8000-00000000000c']);
    assert.deepEqual(now.tokens, [50]);
    assert.equal(now.counts['auth.mfa_amr_claims'], 0);
    assert.equal(now.counts['auth.flow_state'], 1);
    assert.equal(now.seq, 80);
    noFixtureValue(report.lines);
  });

  it('leaves no fixture row after the reset', async () => {
    assert.equal(resetLocal(), true, 'supabase db reset --local failed');
    const now = await snapshot();
    assert.equal(now.counts['auth.users'], 0);
    assert.equal(now.counts['public.lists'], 0);
    clean = true;
  });
});

describe('the terminal wall and the connection string', () => {
  // A spawn-level probe of main needs a terminal; the order is read from
  // the source: the TTY check is main's first statement, before the key.
  it('refuses without a terminal before it takes the key', () => {
    const text = readFileSync(path.join(ROOT, 'tools', 'supabase', 'restore-prod.mjs'), 'utf8');
    const main = text.slice(text.indexOf('async function main()'));
    const body = main.slice(main.indexOf('{') + 1).trimStart();
    assert.ok(
      body.startsWith('if (!(process.stdin.isTTY && process.stdout.isTTY))'),
      'the TTY check is not the first statement of main'
    );
    const take = main.indexOf('takeIdentity(process.env)');
    assert.ok(take > 0, 'main does not call takeIdentity(process.env)');
    for (const call of [
      'dockerAnswers(',
      'childEnv(',
      'readSource(',
      'gh(',
      'ensureStackWithAuth(',
      'runningContainer(',
      'readHidden('
    ]) {
      const at = main.indexOf(call);
      assert.ok(at === -1 || at > take, `${call} runs before the key is taken`);
    }
  });

  it('keeps the password and the string out of a failed dump', () => {
    const password = 'fake-secret-pw';
    const url = `postgresql://postgres.fakeref:${password}@127.0.0.1:1/postgres`;
    const pgEnv = pgEnvFromUrl(url);
    assert.throws(
      () => dumpDatabase({ container: CONTAINER, pgEnv }),
      (err) =>
        /^pg_dump failed: /.test(err.message) &&
        !err.message.includes(password) &&
        !err.message.includes('postgresql://')
    );
  });
});
