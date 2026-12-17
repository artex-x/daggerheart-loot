/* The lazy port: loads once, delegates everything, and answers like a
   signed-out, refusing port when the load fails. */
import { describe, expect, it, vi } from 'vitest';
import { HOMEBREW_KEY } from '../lib/homebrew.js';
import { fakeCloud } from './fake-cloud.js';
import { SEED, uuid } from './fake-cloud-seed.js';
import { authKeyOf, lazyCloud } from './lazy-cloud.js';
import { memoryStorage } from './storage.js';
import type { CloudPort, Session } from './types.js';

const KEY = 'sb-abcdefgh-auth-token';
const STORED = '{"access_token":"x"}';

describe('lazyCloud', () => {
  it('loads nothing until it is used, then once', async () => {
    const load = vi.fn(() => Promise.resolve(fakeCloud(SEED, 'gm1')));
    const { auth } = lazyCloud(load);
    expect(load).not.toHaveBeenCalled();
    await auth.session();
    await auth.identities();
    expect(load).toHaveBeenCalledOnce();
  });

  it('delegates every method to the loaded port', async () => {
    const real = fakeCloud(SEED);
    const { auth } = lazyCloud(() => Promise.resolve(real));
    expect(await auth.redirectResult()).toBeNull();
    expect(await auth.signIn('google', { hash: '#/lists' })).toEqual({ ok: true });
    expect((await auth.session())?.email).toBe('gm1@example.test');
    expect(await auth.identities()).toHaveLength(2);
    expect(await auth.unlink(uuid(12))).toEqual({ ok: true });
    expect(await auth.link('discord')).toEqual({ ok: true });
    expect(await auth.signOut('global')).toEqual({ ok: true });
    expect(await real.auth.session()).toBeNull();
    await auth.signIn('google');
    expect(await auth.deleteAccount()).toEqual({ ok: true });
  });

  it('subscribes once the port arrives, and forwards changes', async () => {
    const real = fakeCloud(SEED);
    const { auth } = lazyCloud(() => Promise.resolve(real));
    const seen: (Session | null)[] = [];
    const off = auth.onChange((s) => seen.push(s));
    await auth.session();
    await real.auth.signIn('google');
    expect(seen.map((s) => s?.userId)).toEqual([uuid(1)]);
    off();
    await real.auth.signOut();
    expect(seen).toHaveLength(1);
  });

  it('cancels a subscription removed before the port arrives', async () => {
    const real = fakeCloud(SEED);
    const { auth } = lazyCloud(() => Promise.resolve(real));
    const fn = vi.fn();
    auth.onChange(fn)();
    await auth.session();
    await real.auth.signIn('google');
    expect(fn).not.toHaveBeenCalled();
  });

  it('passes a null identities answer through', async () => {
    const real = fakeCloud(SEED, 'gm1');
    const { auth } = lazyCloud(() =>
      Promise.resolve({
        ...real,
        auth: { ...real.auth, identities: () => Promise.resolve(null) }
      })
    );
    expect(await auth.identities()).toBeNull();
  });

  it("passes the loaded port's preference answers through", async () => {
    const { prefs } = lazyCloud(() => Promise.resolve(fakeCloud(SEED, 'gm2')));
    expect(await prefs.load()).toEqual({ ok: true, prefs: null });
    expect(await prefs.save({ view: 'grid' })).toBe(true);
    expect(await prefs.load()).toEqual({ ok: true, prefs: { view: 'grid' } });
    const out = lazyCloud(() => Promise.resolve(fakeCloud(SEED)));
    expect(await out.prefs.load()).toEqual({ ok: false });
    expect(await out.prefs.save({ view: 'grid' })).toBe(false);
  });

  it('forwards every list call to the loaded port, and makes ids before it loads', async () => {
    const load = vi.fn(() => Promise.resolve(fakeCloud(SEED, 'gm2')));
    const { lists } = lazyCloud(load);
    expect(lists.newId()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[0-9a-f]{4}-[0-9a-f]{12}$/
    );
    expect(load).not.toHaveBeenCalled();
    const e = {
      id: uuid(7001),
      item_key: 'ci1',
      source: 'official' as const,
      hb_item: null,
      position: 0,
      quantity: 1,
      price_coins: null,
      player_note: '',
      gm_note: ''
    };
    const row = {
      id: uuid(7000),
      name: 'К',
      money_mode: 'bag' as const,
      player_note: '',
      gm_note: ''
    };
    expect(
      await lists.apply([
        { op: 'create', list: row, entries: [] },
        { op: 'add', list_id: uuid(7000), entries: [e] }
      ])
    ).toEqual({ ok: true, results: [{ ok: true }, { ok: true }] });
    const read = await lists.list();
    expect(read.ok && read.lists.map((l) => l.name)).toEqual(['Список второго ГМа', 'К']);
    expect(
      await lists.import([{ list: { ...row, id: uuid(7003), name: 'Импорт' }, entries: [] }])
    ).toEqual({ ok: true });
    const after = await lists.list();
    expect(after.ok && after.lists.map((l) => l.name)).toContain('Импорт');
    const known = after.ok
      ? Object.fromEntries(after.lists.map((l) => [l.id, l.revision]))
      : {};
    const again = await lists.list(known);
    expect(again.ok && again.lists).toEqual([]);
    expect(again.ok && again.kept).toHaveLength(Object.keys(known).length);
    const whole = await lists.rows([uuid(7000)]);
    expect(whole.ok && whole.lists.map((l) => l.list_entries.length)).toEqual([1]);
    const items = await lists.items([uuid(511)]);
    expect(items.ok && items.items.map((i) => i.hid)).toEqual([uuid(511)]);
    expect(load).toHaveBeenCalledOnce();
  });

  it('forwards the known revisions and the shown revision', async () => {
    const real = fakeCloud(SEED, 'gm1');
    const list = vi.spyOn(real.lists, 'list');
    const read = vi.spyOn(real.shares, 'read');
    const { lists, shares } = lazyCloud(() => Promise.resolve(real));
    await lists.list();
    await lists.list({ [uuid(101)]: 1 });
    expect(list.mock.calls).toEqual([[], [{ [uuid(101)]: 1 }]]);
    const first = await shares.read('player-token-1');
    const revision = first.ok ? (first.shared?.revision ?? 0) : 0;
    expect(await shares.read('player-token-1', revision)).toEqual({
      ok: true,
      unchanged: true
    });
    const held = new Map([['h1', { rev: 'r1', snapshot: {} }]]);
    await shares.read('player-token-1', revision, held);
    expect(read.mock.calls).toEqual([
      ['player-token-1'],
      ['player-token-1', revision],
      ['player-token-1', revision, held]
    ]);
  });

  it('forwards the held homebrew revisions and the request ids a lines read names', async () => {
    const real = fakeCloud(SEED, 'gm1');
    const load = vi.spyOn(real.homebrew, 'load');
    const lines = vi.spyOn(real.requests, 'lines');
    const { homebrew, requests } = lazyCloud(() => Promise.resolve(real));
    const known = { books: {}, items: { [uuid(511)]: 1 }, cards: {} };
    await homebrew.load();
    await homebrew.load(known);
    expect(load.mock.calls).toEqual([[], [known]]);
    await requests.lines(['r1']);
    expect(lines.mock.calls).toEqual([[['r1']]]);
  });

  it('forwards every share call to the loaded port', async () => {
    const { shares, lists } = lazyCloud(() => Promise.resolve(fakeCloud(SEED, 'gm1')));
    const read = await shares.list(uuid(101));
    expect(read.ok && read.shares).toHaveLength(2);
    const made = await shares.create(uuid(103), 'gm');
    expect(made).toEqual({ ok: true, id: uuid(3001), token: 'share-token-1' });
    expect(await shares.revoke(uuid(3001))).toEqual({ ok: true });
    const shared = await shares.read('player-token-1');
    expect(shared.ok && shared.shared?.list.name).toBe('Лавка кузнеца');
    expect(await shares.ownerOf('player-token-1')).toBe(uuid(101));
    expect(await shares.clone('player-token-1', lists.newId())).toEqual({ ok: true });
  });

  it('forwards every request call to the loaded port', async () => {
    const { requests } = lazyCloud(() => Promise.resolve(fakeCloud(SEED, 'gm1')));
    const id = uuid(6100);
    expect(await requests.send(id, 'player-token-1', [{ item: 'ci1', qty: 1 }])).toEqual({
      ok: true
    });
    const read = await requests.list();
    expect(read.ok && read.requests.map((r) => r.id)).toEqual([id]);
    const lines = await requests.lines([id]);
    expect(lines.ok && lines.requests.map((r) => [r.id, r.lines.length])).toEqual([[id, 1]]);
    expect(await requests.apply(id, false)).toEqual({ ok: true, taken: 1 });
    expect(await requests.decline(id)).toEqual({ ok: false, error: 'decided' });
    expect(await requests.markRead(uuid(101))).toEqual({ ok: true });
    expect(await requests.notices()).toEqual({ ok: true, notices: [] });
    expect(await requests.notices(uuid(101))).toEqual({ ok: true, notices: [] });
    expect(await requests.hideNotices(uuid(101), [uuid(681)])).toEqual({ ok: true });
  });

  it('reads an item by its id through the loaded port', async () => {
    const { lists } = lazyCloud(() => Promise.resolve(fakeCloud(SEED)));
    const read = await lists.item(uuid(511));
    expect(read.ok && (read.item as { hid: string }).hid).toBe(uuid(511));
  });

  it('forwards every homebrew call to the loaded port, and makes ids and keys before it loads', async () => {
    const load = vi.fn(() => Promise.resolve(fakeCloud(SEED, 'gm1')));
    const { homebrew } = lazyCloud(load);
    expect(homebrew.newId()).toMatch(/^[0-9a-f-]{36}$/);
    expect(homebrew.newKey()).toMatch(HOMEBREW_KEY);
    expect(load).not.toHaveBeenCalled();
    const read = await homebrew.load();
    expect(
      read.ok && [read.books.length, read.items.length, read.cards.length, read.itemLimit]
    ).toEqual([1, 4, 2, 100]);
    const book = { id: uuid(7010), key: 'hb_bookbbbbbbbbbbbb', content: { ru: 'Источник' } };
    expect(await homebrew.createBook(book)).toEqual({ ok: true });
    expect(await homebrew.updateBook(uuid(7010), { ru: 'Источник II' }, 1)).toEqual({
      ok: true,
      revision: 2
    });
    const item = {
      id: uuid(7011),
      key: 'hb_itemcccccccccccc',
      book_id: uuid(7010),
      content: { kind: 'item' as const, ru: 'Предмет' }
    };
    expect(await homebrew.createItem(item)).toEqual({ ok: true });
    expect(
      await homebrew.updateItem(uuid(7011), { content: item.content, book_id: null }, 1)
    ).toEqual({ ok: true, revision: 2 });
    expect(await homebrew.removeItem(uuid(7011))).toEqual({ ok: true });
    expect(await homebrew.removeItems([uuid(511)])).toEqual({ ok: true });
    const card = {
      id: uuid(7012),
      key: 'hb_carddddddddddddd',
      kind: 'set' as const,
      book_id: uuid(7010),
      content: { ru: 'Комплект' }
    };
    expect(await homebrew.createCard(card)).toEqual({ ok: true });
    expect(
      await homebrew.updateCard(
        uuid(7012),
        { content: { ru: 'Комплект II' }, book_id: null },
        1
      )
    ).toEqual({ ok: true, revision: 2 });
    expect(await homebrew.removeCard(uuid(7012))).toEqual({ ok: true });
    const moved = { id: uuid(512), revision: 1 };
    expect(await homebrew.moveItems([moved], uuid(7010), null)).toEqual({ ok: true });
    expect(
      await homebrew.import({
        books: [],
        cards: [],
        items: [
          { id: uuid(7013), key: 'hb_itemeeeeeeeeeeee', book: null, content: item.content }
        ],
        update: false
      })
    ).toMatchObject({ ok: true, counts: { items_created: 1 } });
    expect(await homebrew.removeBook(uuid(7010))).toEqual({ ok: true });
    expect(load).toHaveBeenCalledOnce();
  });

  it('forwards both print set calls to the loaded port', async () => {
    const { prints } = lazyCloud(() => Promise.resolve(fakeCloud(SEED, 'gm1')));
    const made = await prints.create([{ k: 'ci1', q: 2 }, { h: uuid(511) }]);
    expect(made.ok).toBe(true);
    const read = made.ok ? await prints.read(made.id) : null;
    expect(read?.ok && (read.set as { entries: unknown[] }).entries).toHaveLength(2);
  });

  it('forwards the connected-app calls to the loaded port', async () => {
    const { apps } = lazyCloud(() => Promise.resolve(fakeCloud(SEED, 'gm1')));
    const read = await apps.list();
    expect(read.ok && 'apps' in read ? read.apps.map((a) => a.name) : null).toEqual([
      'Claude',
      'Charkeeper',
      'ChatGPT'
    ]);
    expect(await apps.details('a'.repeat(32))).toMatchObject({
      ok: true,
      request: { name: 'Claude' }
    });
    expect(await apps.deny('a'.repeat(32))).toMatchObject({ ok: true });
    expect(await apps.approve('a'.repeat(32))).toEqual({ ok: true, gone: true });
    expect(await apps.deny('a'.repeat(32))).toEqual({ ok: true, gone: true });
    expect(await apps.approve('b'.repeat(32))).toMatchObject({ ok: true });
    expect(
      await apps.revoke(read.ok && 'apps' in read ? (read.apps[0]?.clientId ?? '') : '')
    ).toBe(true);
  });

  it('loads again after a failed load, and attaches an earlier subscription then', async () => {
    const real = fakeCloud(SEED);
    const load = vi
      .fn<() => Promise<CloudPort>>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(real);
    const { auth } = lazyCloud(load);
    const seen: (Session | null)[] = [];
    auth.onChange((s) => seen.push(s));
    await expect(auth.session()).rejects.toThrow('did not load');
    expect(await auth.session()).toBeNull();
    expect(load).toHaveBeenCalledTimes(2);
    await real.auth.signIn('google');
    expect(seen.map((s) => s?.userId)).toEqual([uuid(1)]);
  });

  it('answers signed out and refuses every change when the load fails', async () => {
    const { auth, prefs, lists, shares, requests, homebrew, prints, apps } = lazyCloud(() =>
      Promise.reject(new Error('offline'))
    );
    const fn = vi.fn();
    const off = auth.onChange(fn);
    await expect(auth.session()).rejects.toThrow(
      'The account client did not load. Read the session again later.'
    );
    expect(await auth.identities()).toEqual([]);
    expect(await auth.redirectResult()).toBeNull();
    const failed = { ok: false, error: 'failed' };
    expect(await auth.signIn('google')).toEqual(failed);
    expect(await auth.link('discord')).toEqual(failed);
    expect(await auth.unlink('x')).toEqual(failed);
    expect(await auth.signOut()).toEqual(failed);
    expect(await auth.deleteAccount()).toEqual(failed);
    expect(await prefs.load()).toEqual({ ok: false });
    expect(await prefs.save({ view: 'grid' })).toBe(false);
    expect(await lists.list()).toEqual({ ok: false });
    expect(await lists.rows([uuid(101)])).toEqual({ ok: false });
    const unsent = { ok: false, error: 'network' };
    expect(await lists.apply([{ op: 'remove', id: 'x' }])).toEqual(unsent);
    expect(await lists.import([])).toEqual(unsent);
    expect(await lists.items(['x'])).toEqual({ ok: false });
    expect(await shares.list('x')).toEqual({ ok: false });
    expect(await shares.read('t')).toEqual({ ok: false });
    expect(await shares.create('x', 'player')).toEqual(unsent);
    expect(await shares.revoke('x')).toEqual(unsent);
    expect(await shares.clone('t', 'x')).toEqual(unsent);
    expect(await shares.ownerOf('t')).toBeNull();
    expect(await requests.list()).toEqual({ ok: false });
    expect(await requests.lines(['x'])).toEqual({ ok: false });
    expect(await requests.send('x', 't', [{ item: 'ci1', qty: 1 }])).toEqual(unsent);
    expect(await requests.apply('x', false)).toEqual(unsent);
    expect(await requests.decline('x')).toEqual(unsent);
    expect(await requests.markRead('x')).toEqual(unsent);
    expect(await requests.notices()).toEqual({ ok: false });
    expect(await requests.notices('x')).toEqual({ ok: false });
    expect(await requests.hideNotices('x', ['y'])).toEqual(unsent);
    expect(await lists.item('x')).toEqual({ ok: false });
    expect(await homebrew.load()).toEqual({ ok: false });
    const book = { id: 'x', key: 'hb_bookbbbbbbbbbbbb', content: { ru: 'a' } };
    expect(await homebrew.createBook(book)).toEqual(unsent);
    expect(await homebrew.updateBook('x', { ru: 'a' }, null)).toEqual(unsent);
    expect(await homebrew.removeBook('x')).toEqual(unsent);
    const content = { kind: 'item' as const, ru: 'a' };
    expect(
      await homebrew.createItem({ id: 'x', key: 'hb_itemcccccccccccc', book_id: null, content })
    ).toEqual(unsent);
    expect(await homebrew.updateItem('x', { content, book_id: null }, 1)).toEqual(unsent);
    expect(await homebrew.removeItem('x')).toEqual(unsent);
    expect(await homebrew.removeItems(['x'])).toEqual(unsent);
    const card = { id: 'x', key: 'hb_carddddddddddddd', kind: 'ref' as const };
    expect(await homebrew.createCard({ ...card, book_id: null, content: { en: 'a' } })).toEqual(
      unsent
    );
    expect(await homebrew.updateCard('x', { content: { en: 'a' }, book_id: null }, 1)).toEqual(
      unsent
    );
    expect(await homebrew.removeCard('x')).toEqual(unsent);
    expect(await homebrew.import({ books: [], cards: [], items: [], update: false })).toEqual(
      unsent
    );
    expect(await homebrew.moveItems([{ id: 'x', revision: 1 }], null, null)).toEqual(unsent);
    expect(await prints.create([{ k: 'ci1' }])).toEqual(unsent);
    expect(await prints.read('AbCdEf-_1234')).toEqual({ ok: false });
    expect(await apps.details('a'.repeat(32))).toEqual({ ok: false });
    expect(await apps.approve('a'.repeat(32))).toEqual({ ok: false });
    expect(await apps.deny('a'.repeat(32))).toEqual({ ok: false });
    expect(await apps.list()).toEqual({ ok: false });
    expect(await apps.revoke('x')).toBe(false);
    off();
    expect(fn).not.toHaveBeenCalled();
  });

  it('subscribes once the port arrives, and names its tab id only then', async () => {
    const real = fakeCloud(SEED);
    const { events, auth } = lazyCloud(() => Promise.resolve(real));
    expect(events.tab).toBe('');
    const seen: string[] = [];
    events.subscribe('share:' + uuid(112), {
      message: () => undefined,
      status: (s) => seen.push(s)
    });
    await auth.session();
    await Promise.resolve();
    expect(seen).toEqual(['live']);
    expect(events.tab).toBe(real.events.tab);
  });

  it('subscribes nothing for a leave before the port arrives', async () => {
    const real = fakeCloud(SEED);
    const subscribe = vi.spyOn(real.events, 'subscribe');
    const { events, auth } = lazyCloud(() => Promise.resolve(real));
    const status = vi.fn();
    events.subscribe('share:' + uuid(112), { message: () => undefined, status })();
    await auth.session();
    await Promise.resolve();
    expect(subscribe).not.toHaveBeenCalled();
    expect(status).not.toHaveBeenCalled();
  });

  it('tells each failed load once to every listener, whichever call started it', async () => {
    const real = fakeCloud(SEED);
    const load = vi
      .fn<() => Promise<CloudPort>>()
      .mockRejectedValueOnce(new Error('gone'))
      .mockRejectedValueOnce(new Error('gone'))
      .mockResolvedValue(real);
    const cloud = lazyCloud(load);
    const fn = vi.fn();
    const other = vi.fn();
    cloud.onLoadFailed?.(fn);
    const off = cloud.onLoadFailed?.(other);
    await Promise.all([cloud.auth.signIn('google'), cloud.shares.read('t')]);
    expect(fn).toHaveBeenCalledOnce();
    expect(other).toHaveBeenCalledOnce();
    off?.();
    await cloud.lists.list();
    expect(fn).toHaveBeenCalledTimes(2);
    expect(other).toHaveBeenCalledOnce();
    await cloud.lists.list();
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('answers down to a subscribe when the load fails', async () => {
    const { events } = lazyCloud(() => Promise.reject(new Error('offline')));
    const status = vi.fn();
    events.subscribe('share:' + uuid(112), { message: () => undefined, status });
    await vi.waitFor(() => {
      expect(status).toHaveBeenCalledWith('down');
    });
    expect(events.tab).toBe('');
  });
});

describe('lazyCloud for a reader with no stored session', () => {
  const gated = (initial: Record<string, string> = {}, redirect = false) => {
    const storage = memoryStorage(initial);
    const real = fakeCloud(SEED, 'gm1');
    const load = vi.fn(() => Promise.resolve(real));
    return { storage, real, load, cloud: lazyCloud(load, { storage, key: KEY, redirect }) };
  };

  it('answers signed out and loads nothing with no key and no provider return', async () => {
    const { load, cloud } = gated();
    const fn = vi.fn();
    cloud.auth.onChange(fn);
    expect(await cloud.auth.session()).toBeNull();
    expect(await cloud.auth.redirectResult()).toBeNull();
    expect(load).not.toHaveBeenCalled();
    expect(fn).not.toHaveBeenCalled();
  });

  it('loads for a stored key', async () => {
    const { load, cloud } = gated({ [KEY]: STORED });
    expect((await cloud.auth.session())?.email).toBe('gm1@example.test');
    expect(load).toHaveBeenCalledOnce();
  });

  it('loads for a provider return', async () => {
    const { load, cloud } = gated({}, true);
    expect(await cloud.auth.redirectResult()).toBeNull();
    expect(load).toHaveBeenCalledOnce();
  });

  for (const [name, fired] of [
    ["the key's own event", KEY],
    ['the shown-again signal', null]
  ] as const) {
    it(`loads once on ${name} after another tab writes the key, and attaches the subscription`, async () => {
      const { storage, load, cloud, real } = gated();
      const seen: (Session | null)[] = [];
      cloud.auth.onChange((s) => seen.push(s));
      storage.set(KEY, STORED);
      storage.fireExternalChange(fired);
      storage.fireExternalChange(fired);
      await vi.waitFor(() => {
        expect(load).toHaveBeenCalledOnce();
      });
      expect((await cloud.auth.session())?.userId).toBe(uuid(1));
      expect(load).toHaveBeenCalledOnce();
      expect(seen).toEqual([]);
      await real.auth.signOut();
      expect(seen).toEqual([null]);
    });
  }

  it("loads nothing on another key's event", async () => {
    const { storage, load, cloud } = gated();
    cloud.auth.onChange(vi.fn());
    storage.set('dhloot.prefs.v1', '{}');
    storage.fireExternalChange('dhloot.prefs.v1');
    await Promise.resolve();
    expect(load).not.toHaveBeenCalled();
  });

  it('loads on demand for a call that needs the client', async () => {
    const { load, cloud } = gated();
    const read = await cloud.lists.list();
    expect(read.ok).toBe(true);
    expect(load).toHaveBeenCalledOnce();
  });

  it('loads nothing for a subscription removed before the key appears', async () => {
    const { storage, load, cloud } = gated();
    cloud.auth.onChange(vi.fn())();
    storage.set(KEY, STORED);
    storage.fireExternalChange(KEY);
    await Promise.resolve();
    expect(load).not.toHaveBeenCalled();
  });

  it("names the key from the project's address as supabase-js does", () => {
    /* The keys supabase.test.ts pins for the account clients. */
    expect(authKeyOf('https://abcdefghijklmnopqrst.supabase.co')).toBe(
      'sb-abcdefghijklmnopqrst-auth-token'
    );
    expect(authKeyOf('https://ABC.supabase.co:443/')).toBe('sb-abc-auth-token');
    expect(authKeyOf('http://127.0.0.1:54321')).toBe('sb-127-auth-token');
  });
});
