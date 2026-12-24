/*
  The layer 3 harness proves itself, and pins five invariants every schema
  batch inherits: no `public` table grants anything to anon, every `public`
  table has row level security enabled, no `public` function is executable
  by anon but the listed exceptions, every security definer function of
  `public` fixes its search_path and grants PUBLIC nothing, and every
  `public` view is `security_invoker`.
*/
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { asRole, connect } from './roles.mjs';

const USER = '00000000-0000-4000-8000-000000000001';

let sql;
before(() => {
  sql = connect();
});
after(async () => {
  await sql.end();
});

describe('asRole', () => {
  it('acts as anon with no user id', async () => {
    const row = await asRole(sql, { role: 'anon' }, async (tx) => {
      const [r] = await tx`select current_user as who, auth.uid() as uid`;
      return r;
    });
    assert.equal(row.who, 'anon');
    assert.equal(row.uid, null);
  });

  it('acts as an authenticated user with the given id', async () => {
    const row = await asRole(sql, { role: 'authenticated', sub: USER }, async (tx) => {
      const [r] = await tx`select current_user as who, auth.uid() as uid`;
      return r;
    });
    assert.equal(row.who, 'authenticated');
    assert.equal(row.uid, USER);
  });

  it('refuses anon a read of auth.users', async () => {
    await assert.rejects(
      asRole(sql, { role: 'anon' }, (tx) => tx`select id from auth.users limit 1`),
      /permission denied/
    );
  });

  it('refuses a role other than anon or authenticated', async () => {
    await assert.rejects(
      asRole(sql, { role: 'service_role' }, () => null),
      /not anon/
    );
  });

  it('runs a setup as its own role first, visible to the role and rolled back', async () => {
    await sql.unsafe(`
      create schema harness_probe;
      create table harness_probe.t (n int);
      grant usage on schema harness_probe to authenticated;
      grant select on harness_probe.t to authenticated;`);
    try {
      const n = await asRole(
        sql,
        {
          role: 'authenticated',
          sub: USER,
          setup: (tx) => tx`insert into harness_probe.t values (7)`
        },
        async (tx) => {
          const [r] =
            await tx`select current_user as who, sum(n)::int as n from harness_probe.t`;
          assert.equal(r.who, 'authenticated');
          return r.n;
        }
      );
      assert.equal(n, 7);
      const [r] = await sql`select count(*)::int as n from harness_probe.t`;
      assert.equal(r.n, 0);
    } finally {
      await sql`drop schema harness_probe cascade`;
    }
  });

  it('rolls back every write made inside it', async () => {
    await sql.unsafe(`
      create schema harness_probe;
      create table harness_probe.t (n int);
      grant usage on schema harness_probe to authenticated;
      grant insert, select on harness_probe.t to authenticated;`);
    try {
      await asRole(sql, { role: 'authenticated', sub: USER }, async (tx) => {
        await tx`insert into harness_probe.t values (1)`;
        const [r] = await tx`select count(*)::int as n from harness_probe.t`;
        assert.equal(r.n, 1);
      });
      const [r] = await sql`select count(*)::int as n from harness_probe.t`;
      assert.equal(r.n, 0);
    } finally {
      await sql`drop schema harness_probe cascade`;
    }
  });
});

// has_table_privilege, not information_schema.role_table_grants: the view
// lists grants made to anon by name and misses a grant to PUBLIC, which
// anon holds too.
function anonPrivileges(db) {
  return db`
    select c.relname, p.priv
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    cross join unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE',
      'REFERENCES', 'TRIGGER']) as p(priv)
    where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm', 'f')
      and has_table_privilege('anon', c.oid, p.priv)
    order by c.relname, p.priv`;
}

describe('public schema invariants', () => {
  it('grants nothing on a public table to anon', async () => {
    const rows = await anonPrivileges(sql);
    assert.deepEqual(
      rows.map((r) => `${r.relname}: ${r.priv}`),
      []
    );
  });

  it('sees a grant to PUBLIC as a grant to anon', async () => {
    const rollback = new Error('rollback');
    let rows;
    await assert.rejects(
      sql.begin(async (tx) => {
        await tx.unsafe(`
          create table public.harness_public_probe (n int);
          revoke all on public.harness_public_probe from anon;
          grant select on public.harness_public_probe to public;`);
        rows = await anonPrivileges(tx);
        throw rollback;
      }),
      (err) => err === rollback
    );
    assert.deepEqual(
      rows.map((r) => `${r.relname}: ${r.priv}`),
      ['harness_public_probe: SELECT']
    );
  });

  it('enables row level security on every public table', async () => {
    const rows = await sql`
      select c.relname
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity`;
    assert.deepEqual(
      rows.map((r) => r.relname),
      []
    );
  });
});

// has_function_privilege sees a grant to PUBLIC as well as one to anon;
// Supabase's default privileges grant EXECUTE on every new public function
// to anon, so a migration has to revoke it.
// The deliberate exceptions: a share link opens signed out, its holder
// sends a purchase request, an item opens by its id, and the preview host reads
// the two card reads get_item_preview and get_shared_list_preview, and PostgREST
// runs the pre-request guard api_client_guard for every role. In
// code-point order ("C"), as JS sorts: the database's own collation puts
// `(text,bigint)` before `(text)`.
const EXPECTED_ANON_FUNCTIONS = [
  'api_client_guard()',
  'create_purchase_request(uuid,text,jsonb)',
  'get_homebrew_item(uuid)',
  'get_item_preview(uuid,text)',
  'get_shared_list(text)',
  'get_shared_list(text,bigint)',
  'get_shared_list(text,bigint,jsonb)',
  'get_shared_list_preview(text)'
];
function anonFunctions(db) {
  return db`
    select p.oid::regprocedure::text as fn
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'EXECUTE')
    order by p.oid::regprocedure::text collate "C"`;
}

// A definer function runs as its owner, past row level security: a caller's
// search_path must not choose what it reads, and each grant is by name.
function openDefiners(db) {
  return db`
    select p.oid::regprocedure::text as fn
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef
      and (not coalesce(p.proconfig @> array['search_path=public, pg_temp'], false)
        or has_function_privilege('public', p.oid, 'EXECUTE'))
    order by p.oid::regprocedure::text collate "C"`;
}

describe('public function invariants', () => {
  it('lets anon execute only the listed public functions', async () => {
    const rows = await anonFunctions(sql);
    assert.deepEqual(
      rows.map((r) => r.fn),
      EXPECTED_ANON_FUNCTIONS
    );
  });

  it('sees a function left executable by PUBLIC', async () => {
    const rollback = new Error('rollback');
    let rows;
    await assert.rejects(
      sql.begin(async (tx) => {
        await tx.unsafe(`
          create function public.harness_fn_probe() returns int language sql as 'select 1';
          revoke execute on function public.harness_fn_probe() from anon;
          grant execute on function public.harness_fn_probe() to public;`);
        rows = await anonFunctions(tx);
        throw rollback;
      }),
      (err) => err === rollback
    );
    assert.deepEqual(
      rows.map((r) => r.fn),
      [...EXPECTED_ANON_FUNCTIONS, 'harness_fn_probe()'].sort()
    );
  });

  it('fixes the search_path of every definer function and grants PUBLIC none', async () => {
    const rows = await openDefiners(sql);
    assert.deepEqual(
      rows.map((r) => r.fn),
      []
    );
  });

  it('sees a definer function without a search_path or open to PUBLIC, and not one with both', async () => {
    const rollback = new Error('rollback');
    const seen = [];
    const look = async (tx) => seen.push((await openDefiners(tx)).map((r) => r.fn));
    await assert.rejects(
      sql.begin(async (tx) => {
        await tx.unsafe(`
          create function public.harness_definer_probe() returns int
            language sql security definer as 'select 1';
          grant execute on function public.harness_definer_probe() to public;`);
        await look(tx);
        await tx.unsafe(
          'alter function public.harness_definer_probe() set search_path = public, pg_temp'
        );
        await look(tx);
        await tx.unsafe(
          'revoke execute on function public.harness_definer_probe() from public'
        );
        await look(tx);
        throw rollback;
      }),
      (err) => err === rollback
    );
    assert.deepEqual(seen, [['harness_definer_probe()'], ['harness_definer_probe()'], []]);
  });
});

// A view runs as its owner unless it is security_invoker, and the owner is
// not held by row level security: such a view reads every user's rows.
function definerViews(db) {
  return db`
    select c.relname
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'v'
      and not exists (
        select 1 from unnest(coalesce(c.reloptions, '{}'::text[])) as o(opt)
        where lower(o.opt) in
          ('security_invoker=true', 'security_invoker=on', 'security_invoker=1')
      )
    order by 1`;
}

describe('public view invariants', () => {
  it('makes every public view security_invoker', async () => {
    const rows = await definerViews(sql);
    assert.deepEqual(
      rows.map((r) => r.relname),
      []
    );
  });

  it('sees a view without security_invoker, and not the same view with it', async () => {
    const rollback = new Error('rollback');
    let without;
    let withIt;
    await assert.rejects(
      sql.begin(async (tx) => {
        await tx.unsafe('create view public.harness_view_probe as select 1 as n');
        without = await definerViews(tx);
        await tx.unsafe('alter view public.harness_view_probe set (security_invoker = true)');
        withIt = await definerViews(tx);
        throw rollback;
      }),
      (err) => err === rollback
    );
    assert.deepEqual(
      without.map((r) => r.relname),
      ['harness_view_probe']
    );
    assert.deepEqual(
      withIt.map((r) => r.relname),
      []
    );
  });
});
