/* The account API on the hosted test project: the worker's own handler, driven in Node over
 * the pinned catalog, with a real connected app's token against the real guard, row level
 * security and functions (docs/specs/COVERAGE.md, "Test layers"). Nothing of a token, a code
 * or an address is printed. */

import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { ENV as FAKE_ENV } from '../../preview/api/me-fake.mjs';
import { uuidV5 } from '../../preview/api/me.mjs';
import { handleApi } from '../../preview/api/rest.mjs';
import { appClient, createThrowaway, mint } from './admin.mjs';

/** Signs `client` in for the user of `session` through the code flow with PKCE, as an app
 *  does; returns the app's access token and the user's own port. */
async function connect(env, client, session) {
  const url = env.E2E_SUPABASE_URL;
  const key = env.E2E_SUPABASE_PUBLISHABLE_KEY;
  const redirect = client.redirect_uris[0];
  const verifier = randomBytes(32).toString('base64url');
  const query = new URLSearchParams({
    response_type: 'code',
    client_id: client.client_id,
    redirect_uri: redirect,
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
    state: randomUUID()
  });
  const start = await fetch(`${url}/auth/v1/oauth/authorize?${String(query)}`, {
    headers: { apikey: key },
    redirect: 'manual'
  });
  const location = start.headers.get('location');
  const id = location && new URL(location).searchParams.get('authorization_id');
  assert.ok(id, 'the authorize answer names no authorization: ' + String(start.status));

  const user = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const set = await user.auth.setSession({
    access_token: session.access_token,
    refresh_token: session.refresh_token
  });
  assert.equal(set.error, null, 'the session was refused');
  /* An approve needs a details read first, else 404. */
  const details = await user.auth.oauth.getAuthorizationDetails(id);
  assert.equal(details.error?.code, undefined, 'reading the authorization');
  const approved = await user.auth.oauth.approveAuthorization(id, {
    skipBrowserRedirect: true
  });
  assert.equal(approved.error?.code, undefined, 'approving the authorization');
  const code = new URL(approved.data.redirect_url).searchParams.get('code');
  assert.ok(code, 'the approval gave no code');

  const res = await fetch(`${url}/auth/v1/oauth/token`, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirect,
      client_id: client.client_id,
      code_verifier: verifier
    })
  });
  const answer = await res.json();
  assert.ok(
    typeof answer.access_token === 'string',
    'no token: ' + String(res.status) + ' ' + String(answer.error_code ?? answer.error)
  );
  return { token: answer.access_token, user };
}

export async function runAccountApi(env, admin) {
  const client = await appClient(admin);
  const { email } = await createThrowaway(admin, env.E2E_USER_EMAIL);
  const { token, user } = await connect(env, client, await mint(env, admin, email));

  const workerEnv = {
    ...FAKE_ENV,
    SUPABASE_URL: env.E2E_SUPABASE_URL,
    SUPABASE_KEY: env.E2E_SUPABASE_PUBLISHABLE_KEY
  };
  const call = async (method, path, body, headers = {}) => {
    const request = new Request(FAKE_ENV.SITE + 'api/v1/me/' + path, {
      method,
      headers: {
        Authorization: 'Bearer ' + token,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...headers
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });
    const res = await handleApi(request, workerEnv, new URL(request.url));
    const text = await res.text();
    return { status: res.status, body: text === '' ? null : JSON.parse(text) };
  };
  const expect = (got, status, what) => {
    assert.equal(got.status, status, `${what}: ${String(got.body?.error?.code)}`);
    return got.body;
  };

  const list = { id: randomUUID(), name: 'E2E API', entries: [{ record_id: 'ci1' }] };
  const made = expect(await call('POST', 'lists', list), 201, 'a list create');
  expect(await call('POST', 'lists', list), 200, 'the create again');
  expect(await call('PATCH', 'lists/' + list.id, { name: 'E2E API 2' }), 200, 'a rename');
  const stale = await call(
    'PATCH',
    'lists/' + list.id,
    { name: 'E2E API 3' },
    { 'If-Match': `"${made.rev}"` }
  );
  expect(stale, 412, 'a rename over a stale rev');

  const item = { content: { kind: 'item', en: 'E2E lamp' } };
  const fresh = { 'If-None-Match': '*' };
  const put = (id) => call('PUT', 'homebrew-items/' + id, item, fresh);
  expect(await put(randomUUID()), 201, 'an item create');
  const weak = await uuidV5(randomUUID(), 'item');
  expect(await put(weak), 400, 'an item create with a version 5 id');

  const file = (name) =>
    JSON.stringify({
      format: 'daggerheart-loot/lists',
      version: 1,
      lists: [{ name, entries: [{ id: 'ci1' }, { id: 'cc1' }] }]
    });
  const importId = randomUUID();
  const load = async (name) => {
    const got = await call('POST', 'imports', { file: file(name), import_id: importId });
    return expect(got, 200, 'an import').created.lists;
  };
  assert.equal(await load('E2E file A'), 1, 'file A makes its list');
  assert.equal(await load('E2E file A'), 0, 'file A again makes none');
  assert.equal(await load('E2E file B'), 1, 'file B under the same import_id makes its own');

  const revoked = await user.auth.oauth.revokeGrant({ clientId: client.client_id });
  assert.equal(revoked.error?.code, undefined, 'revoking the grant');
  const ended = expect(await call('GET', 'lists'), 401, 'a read after the revoke');
  assert.equal(ended.error.code, 'invalid_token');
}
