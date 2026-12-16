/* The account list store over the fake cloud: its writers, a write buffer sent as one request two seconds after the last edit,
 * a lost network kept and retried, a row deleted elsewhere dropped quietly, a
 * request the database keeps failing halved, and re-reads that redraw only
 * what changed. docs/specs/FEATURES.md, "Account and browser lists". */

import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { importPlan, type ImportList } from '../lib/bundle.js';
import {
  BATCH_BYTES,
  entrySource,
  toCloudList,
  type EntrySource,
  type ListOp
} from '../lib/cloudLists.js';
import { dict, type Msg } from '../lib/dict.js';
import { recordOf } from '../lib/homebrew.js';
import { countOf } from '../lib/plural.js';
import { fakeCloud, type FakeCloud, type FakeCloudOptions } from '../ports/fake-cloud.js';
import { SEED, uuid } from '../ports/fake-cloud-seed.js';
import type { ListRepository, ListWrites } from '../ports/index.js';
import { COALESCE_MS } from '../lib/live.js';
import {
  CloudLists,
  DETAIL_READS,
  FAULT_LIMIT,
  QUIET_MS,
  RETRY_MS
} from './cloudLists.svelte.js';

const t = () => dict('ru');
const said: { msg: string; error?: boolean | undefined }[] = [];
const say = (msg: Msg, error?: boolean): void => {
  said.push({ msg: msg(t(), 'ru'), error });
};
const REFUSED_TEXT =
  'Изменение не сохранилось: сервер его не принял. Показан список из аккаунта.';

/* Every answer of the fake is already resolved; a flush is a chain of them. */
const settle = async (): Promise<void> => {
  for (let i = 0; i < 40; i++) await Promise.resolve();
};
/* The buffer's quiet window passes, and the flush it starts settles. */
const quiet = async (): Promise<void> => {
  await vi.advanceTimersByTimeAsync(QUIET_MS);
  await settle();
};
const later = async (ms: number): Promise<void> => {
  await vi.advanceTimersByTimeAsync(ms);
  await settle();
};

const SHOP = uuid(101);
const EMPTY = uuid(102);
const TROPHIES = uuid(103);
/* «Лавка кузнеца»'s first entry's row id. */
const CI1_ROW = uuid(1101);
/* gm1's own axe: «Лавка кузнеца» and gm2's list link it. */
const AXE = 'hb_emberaxeaaaaaaaa';
const AXE_ID = uuid(511);

/* The store after its first read; every list's entries read too unless `heads`, so a case
   of a writer starts from a list a page has opened. */
async function loaded(options: FakeCloudOptions = {}, as = 'gm1', heads = false) {
  const cloud = fakeCloud(SEED, as, options);
  const store = new CloudLists(cloud.lists, say, t);
  await store.load();
  if (!heads) await store.detail(store.lists.map((l) => l.id));
  /* The fake's own `apply`, for a test that wraps the spy's answer. */
  const real = cloud.lists.apply.bind(cloud.lists);
  const apply = vi.spyOn(cloud.lists, 'apply');
  return { cloud, store, apply, real };
}

/* A lists file's rows, every id from the port, no homebrew held. */
const rowsOf = (cloud: FakeCloud, lists: readonly ImportList[]) =>
  importPlan(lists, {
    newId: () => cloud.lists.newId(),
    newKey: () => cloud.homebrew.newKey(),
    hasItem: () => false,
    hasCard: () => false,
    keyFor: (key) => key,
    cardKeyFor: (key) => key
  }).rows;

async function serverList(repo: ListRepository, id: string) {
  const read = await repo.rows([id]);
  if (!read.ok) throw new Error('the read failed');
  return read.lists.find((l) => l.id === id);
}

/** The writes of each `apply` call, by kind. */
const kinds = (apply: { mock: { calls: [ListOp[]][] } }): string[][] =>
  apply.mock.calls.map(([ops]) => ops.map((o) => o.op));
/** How many writes each `apply` call carried. */
const sizes = (apply: { mock: { calls: [ListOp[]][] } }): number[] =>
  apply.mock.calls.map(([ops]) => ops.length);

type Apply = ListRepository['apply'];

/**
 * Holds the next `apply` call until `release()`; the fake applies it then.
 * `answer` replaces what the fake would answer for that call.
 */
function holdNext(apply: MockInstance<Apply>, real: Apply, answer?: ListWrites) {
  let open: () => void = () => undefined;
  const gate = new Promise<void>((r) => {
    open = r;
  });
  apply.mockImplementationOnce(async (ops) => {
    await gate;
    return answer ?? real(ops);
  });
  return { release: open };
}

beforeEach(() => {
  said.length = 0;
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('reading the account', () => {
  it('loads the lists newest edit first', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const store = new CloudLists(cloud.lists, say, t);
    expect(store.status).toBe('idle');
    const loading = store.load();
    expect(store.status).toBe('loading');
    await loading;
    expect(store.status).toBe('ready');
    expect(store.lists.map((l) => l.name)).toEqual([
      'Пустой список',
      'Лавка кузнеца',
      'Трофеи'
    ]);
    expect(await store.detail([SHOP])).toBe(true);
    const shop = store.get(SHOP);
    expect(shop?.money).toBe('coin');
    expect(shop?.note).toBe('Открыта с рассвета до заката.');
    expect(shop?.meta?.['ci1']).toEqual({ qty: 2, gold: 150 });
    expect(shop?.meta?.['voa2_a3']).toEqual({ hnote: 'Проклят.' });
    expect(shop?.entryIds['ci1']).toBe(CI1_ROW);
    expect(store.saved).toBe(true);
  });

  it('says error when the first read fails, signed out or offline', async () => {
    const out = new CloudLists(fakeCloud(SEED).lists, say, t);
    await out.load();
    expect(out.status).toBe('error');
    const { store } = await loaded({ offline: true });
    expect(store.status).toBe('error');
  });

  it('keeps the same array and the same lists when a re-read finds nothing new', async () => {
    const { store } = await loaded();
    const drawn = store.lists;
    const shop = store.get(SHOP);
    await store.refresh();
    expect(store.lists).toBe(drawn);
    expect(store.get(SHOP)).toBe(shop);
  });

  it("re-reads another device's edit, redrawing that list alone", async () => {
    const { cloud, store } = await loaded();
    const trophies = store.get(TROPHIES);
    await cloud.lists.apply([{ op: 'update', id: SHOP, patch: { name: 'Лавка у моста' } }]);
    await store.refresh();
    expect(store.lists[0]?.name).toBe('Лавка у моста');
    expect(store.get(TROPHIES)).toBe(trophies);
  });

  it('reads first with no revisions, then names the revision of every list it holds', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const list = vi.spyOn(cloud.lists, 'list');
    const store = new CloudLists(cloud.lists, say, t);
    await store.load();
    expect(list.mock.calls[0]).toEqual([]);
    const first = await cloud.lists.list();
    const held = first.ok ? Object.fromEntries(first.lists.map((l) => [l.id, l.revision])) : {};
    await store.refresh();
    expect(list.mock.calls[2]).toEqual([held]);
    expect(Object.keys(held)).toEqual(expect.arrayContaining([SHOP, EMPTY, TROPHIES]));
    expect(await cloud.lists.list(held)).toMatchObject({ lists: [] });
  });

  it("drops a list deleted elsewhere, keeping every other list's object", async () => {
    const { cloud, store } = await loaded();
    const shop = store.get(SHOP);
    await cloud.lists.apply([{ op: 'remove', id: TROPHIES }]);
    await store.refresh();
    expect(store.get(TROPHIES)).toBeUndefined();
    expect(store.get(SHOP)).toBe(shop);
    expect(store.lists).toHaveLength(2);
  });

  it('reads again, drawing nothing, when a kept list is one the store does not hold', async () => {
    const { cloud, store } = await loaded();
    const list = vi.spyOn(cloud.lists, 'list');
    list.mockResolvedValueOnce({
      ok: true,
      lists: [],
      kept: [uuid(9999)],
      listLimit: 50,
      entryLimit: 100
    });
    const drawn = store.lists;
    await store.refresh();
    await settle();
    expect(list).toHaveBeenCalledTimes(2);
    expect(store.lists).toBe(drawn);
    expect(store.status).toBe('ready');
  });

  it('keeps the unchanged lists of a full re-read by their updated_at', async () => {
    const { cloud, store } = await loaded();
    const full = await cloud.lists.list();
    const list = vi.spyOn(cloud.lists, 'list');
    list.mockResolvedValueOnce(full);
    const drawn = store.lists;
    await store.refresh();
    expect(store.lists).toBe(drawn);
  });

  it('keeps what is shown when a silent re-read fails', async () => {
    const { cloud, store } = await loaded();
    const drawn = store.lists;
    cloud.setOffline(true);
    await store.refresh();
    expect(store.lists).toBe(drawn);
    expect(store.status).toBe('ready');
  });

  it('re-reads while in error on refresh without a loading flash', async () => {
    const { cloud, store } = await loaded({ offline: true });
    expect(store.status).toBe('error');
    cloud.setOffline(false);
    const reading = store.refresh();
    expect(store.status).toBe('error');
    await reading;
    expect(store.status).toBe('ready');
    expect(store.lists.map((l) => l.name)).toContain('Лавка кузнеца');
  });

  it('keeps error while the network is still gone', async () => {
    const { store } = await loaded({ offline: true });
    await expect(store.refresh()).resolves.toBeUndefined();
    expect(store.status).toBe('error');
    expect(store.lists).toEqual([]);
  });

  it('re-reads nothing before the first load', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const list = vi.spyOn(cloud.lists, 'list');
    const store = new CloudLists(cloud.lists, say, t);
    await store.refresh();
    expect(list).not.toHaveBeenCalled();
  });

  it('refreshes nothing while an edit waits in the buffer', async () => {
    const { cloud, store } = await loaded();
    const list = vi.spyOn(cloud.lists, 'list');
    store.rename(SHOP, 'Новое');
    await store.refresh();
    expect(list).not.toHaveBeenCalled();
  });

  it('drops a read that overlapped an edit, and reads again once the edit is in', async () => {
    const { cloud, store } = await loaded();
    const list = vi.spyOn(cloud.lists, 'list');
    const pending = store.refresh();
    store.rename(SHOP, 'Новое');
    await pending;
    await quiet();
    expect(list).toHaveBeenCalledTimes(2);
    expect(store.get(SHOP)?.name).toBe('Новое');
    expect((await serverList(cloud.lists, SHOP))?.name).toBe('Новое');
  });

  it('a read dropped for an edit still applies its limits', async () => {
    const { cloud, store } = await loaded();
    const real = cloud.lists.list.bind(cloud.lists);
    vi.spyOn(cloud.lists, 'list')
      .mockImplementationOnce(async (known) => {
        const r = await real(known);
        return r.ok ? { ...r, listLimit: 7, entryLimit: 9 } : r;
      })
      .mockImplementation(async (known) => {
        /* As the real port's re-read: no limit read. */
        const r = await real(known);
        return r.ok ? { ...r, listLimit: undefined, entryLimit: undefined } : r;
      });
    const pending = store.refresh();
    store.rename(SHOP, 'Новое');
    await pending;
    expect([store.listLimit, store.entryLimit]).toEqual([7, 9]);
    await quiet();
    expect(store.get(SHOP)?.name).toBe('Новое');
    expect([store.listLimit, store.entryLimit]).toEqual([7, 9]);
  });

  it('keeps a list made while the first read was in flight', async () => {
    const cloud = fakeCloud(SEED, 'gm2');
    const store = new CloudLists(cloud.lists, say, t);
    const loading = store.load();
    store.create('Пока грузится');
    await loading;
    await quiet();
    expect(store.status).toBe('ready');
    expect(store.lists.map((l) => l.name)).toEqual(['Пока грузится', 'Список второго ГМа']);
  });

  it('forgets everything on clear, the buffered writes too', async () => {
    const { cloud, store } = await loaded();
    cloud.setOffline(true);
    store.rename(SHOP, 'Не дойдёт');
    await quiet();
    expect(store.sync).toBe('failed');
    store.clear();
    expect(store.status).toBe('idle');
    expect(store.lists).toEqual([]);
    expect(store.sync).toBe('saved');
    cloud.setOffline(false);
    store.retry();
    await later(RETRY_MS);
    expect((await serverList(cloud.lists, SHOP))?.name).toBe('Лавка кузнеца');
  });

  it('drops the buffer and its timer on clear', async () => {
    const { store, apply } = await loaded();
    store.rename(SHOP, 'Не уйдёт');
    store.clear();
    await quiet();
    expect(apply).not.toHaveBeenCalled();
  });

  it('drops an answer that arrives after clear', async () => {
    const { store, apply, real } = await loaded();
    const held = holdNext(apply, real, { ok: true, results: [{ ok: true }] });
    store.rename(SHOP, 'x');
    await quiet();
    store.clear();
    held.release();
    await settle();
    expect(store.sync).toBe('saved');
    const read = store.load();
    store.clear();
    await read;
    expect(store.status).toBe('idle');
  });
});

describe("reading a list's entries", () => {
  /* The store after its first read alone, with spies on both reads. */
  async function heads() {
    const got = await loaded({}, 'gm1', true);
    const realRows = got.cloud.lists.rows.bind(got.cloud.lists);
    const list = vi.spyOn(got.cloud.lists, 'list');
    const rows = vi.spyOn(got.cloud.lists, 'rows');
    return { ...got, list, rows, realRows };
  }
  /* Holds the next `rows` call until `release()`; the fake answers it then. */
  function holdRows(rows: MockInstance<ListRepository['rows']>, real: ListRepository['rows']) {
    let open: () => void = () => undefined;
    const gate = new Promise<void>((r) => {
      open = r;
    });
    rows.mockImplementationOnce(async (ids) => {
      await gate;
      return real(ids);
    });
    return { release: open };
  }

  it('loads each list with its ids, row ids and links, and no meta; every state absent', async () => {
    const { store } = await heads();
    const shop = store.get(SHOP);
    expect(shop?.ids).toHaveLength(10);
    expect(shop?.entryIds['ci1']).toBe(CI1_ROW);
    expect(shop?.links).toEqual({ [AXE]: AXE_ID });
    expect(store.lists.every((l) => !('meta' in l))).toBe(true);
    expect(store.lists.map((l) => store.detailOf(l.id))).toEqual([
      'absent',
      'absent',
      'absent'
    ]);
  });

  it('reads a list once with one rows call, and joins two calls at once', async () => {
    const { store, rows } = await heads();
    const a = store.detail([SHOP]);
    expect(store.detailOf(SHOP)).toBe('loading');
    const b = store.detail([SHOP]);
    expect(await Promise.all([a, b])).toEqual([true, true]);
    expect(rows).toHaveBeenCalledOnce();
    expect(rows).toHaveBeenCalledWith([SHOP]);
    expect(store.detailOf(SHOP)).toBe('ready');
    expect(store.get(SHOP)?.meta?.['ci1']).toEqual({ qty: 2, gold: 150 });
    expect(await store.detail([SHOP])).toBe(true);
    expect(rows).toHaveBeenCalledOnce();
  });

  it('says error and keeps the heads when the rows read fails; the next call reads', async () => {
    const { store, rows } = await heads();
    const shop = store.get(SHOP);
    rows.mockResolvedValueOnce({ ok: false });
    expect(await store.detail([SHOP])).toBe(false);
    expect(store.detailOf(SHOP)).toBe('error');
    expect(store.get(SHOP)).toBe(shop);
    expect(await store.detail([SHOP])).toBe(true);
    expect(rows).toHaveBeenCalledTimes(2);
  });

  it('answers false at once before the account is read', async () => {
    const store = new CloudLists(fakeCloud(SEED, 'gm1').lists, say, t);
    expect(await store.detail([SHOP])).toBe(false);
  });

  it('sends an add before the rows read, and the answer holds the added row', async () => {
    const { cloud, store, rows, apply } = await heads();
    store.add(EMPTY, ['w1'], () => true);
    expect(await store.detail([EMPTY])).toBe(true);
    expect(apply.mock.invocationCallOrder[0]).toBeLessThan(
      rows.mock.invocationCallOrder[0] ?? 0
    );
    expect(store.get(EMPTY)?.ids).toEqual(['w1']);
    expect((await serverList(cloud.lists, EMPTY))?.list_entries.map((e) => e.item_key)).toEqual(
      ['w1']
    );
  });

  it('reads again after an edit of the list while its rows read runs, keeping the edit', async () => {
    const { store, rows, realRows } = await heads();
    const held = holdRows(rows, realRows);
    const reading = store.detail([EMPTY]);
    await settle();
    store.add(EMPTY, ['w1'], () => true);
    held.release();
    expect(await reading).toBe(true);
    expect(rows).toHaveBeenCalledTimes(2);
    expect(store.get(EMPTY)?.ids).toEqual(['w1']);
  });

  it('keeps the answer after an edit of another list while the rows read runs', async () => {
    const { store, rows, realRows } = await heads();
    const held = holdRows(rows, realRows);
    const reading = store.detail([SHOP]);
    await settle();
    store.rename(EMPTY, 'Другое');
    held.release();
    expect(await reading).toBe(true);
    expect(rows).toHaveBeenCalledOnce();
    expect(store.detailOf(SHOP)).toBe('ready');
  });

  it('says error after DETAIL_READS reads that each overlapped an edit of the list', async () => {
    const { store, rows, realRows } = await heads();
    rows.mockImplementation(async (ids) => {
      store.rename(EMPTY, 'Снова ' + String(rows.mock.calls.length));
      return realRows(ids);
    });
    expect(await store.detail([EMPTY])).toBe(false);
    expect(rows).toHaveBeenCalledTimes(DETAIL_READS);
    expect(store.detailOf(EMPTY)).toBe('error');
  });

  it('reads on after an edit of another list made during its flush', async () => {
    const { store, rows, apply, real } = await heads();
    store.rename(EMPTY, 'Первое');
    const flush = holdNext(apply, real);
    const reading = store.detail([SHOP]);
    await settle();
    store.rename(EMPTY, 'Второе');
    flush.release();
    expect(await reading).toBe(true);
    expect(rows).toHaveBeenCalledOnce();
    expect(store.detailOf(SHOP)).toBe('ready');
  });

  it('says error when the flush before the read finds no network, and reads once back online', async () => {
    const { cloud, store, rows } = await heads();
    store.rename(EMPTY, 'Офлайн');
    cloud.setOffline(true);
    expect(await store.detail([SHOP])).toBe(false);
    expect(store.detailOf(SHOP)).toBe('error');
    expect(store.sync).toBe('failed');
    expect(rows).not.toHaveBeenCalled();
    cloud.setOffline(false);
    expect(await store.detail([SHOP])).toBe(true);
    expect(rows).toHaveBeenCalledOnce();
  });

  it('keeps a list held whole when the re-read rows answer is older than its head, then reads it again', async () => {
    const { cloud, store, list, rows, realRows } = await heads();
    await store.detail([SHOP]);
    const old = await realRows([SHOP]);
    const shop = store.get(SHOP);
    rows.mockClear();
    await cloud.lists.apply([{ op: 'update_entry', id: CI1_ROW, patch: { quantity: 7 } }]);
    rows.mockResolvedValueOnce(old);
    await store.refresh();
    await settle();
    expect(list).toHaveBeenCalledTimes(2);
    expect(rows).toHaveBeenCalledTimes(2);
    expect(store.get(SHOP)).not.toBe(shop);
    expect(store.get(SHOP)?.meta?.['ci1']).toEqual({ qty: 7, gold: 150 });
    expect(store.detailOf(SHOP)).toBe('ready');
  });

  it('makes a created list ready with no rows read', async () => {
    const { store, rows } = await heads();
    const l = store.create('Новый', { ids: ['ci1'], meta: { ci1: { qty: 2 } } });
    expect(store.detailOf(l.id)).toBe('ready');
    expect(await store.detail([l.id])).toBe(true);
    expect(rows).not.toHaveBeenCalled();
  });

  it("re-reads another device's edit of a list held whole with one head read and one rows read", async () => {
    const { cloud, store, list, rows } = await heads();
    await store.detail([SHOP]);
    rows.mockClear();
    await cloud.lists.apply([
      { op: 'update_entry', id: CI1_ROW, patch: { quantity: 5, player_note: 'чужое' } }
    ]);
    await store.refresh();
    expect(list).toHaveBeenCalledOnce();
    expect(rows).toHaveBeenCalledOnce();
    expect(rows).toHaveBeenCalledWith([SHOP]);
    expect(store.get(SHOP)?.meta?.['ci1']).toEqual({ qty: 5, gold: 150, note: 'чужое' });
    expect(store.detailOf(SHOP)).toBe('ready');
  });

  it('keeps a list held whole, its meta and revision, when the re-read rows read fails; the next re-read reads it', async () => {
    const { cloud, store, list, rows } = await heads();
    await store.detail([SHOP]);
    const shop = store.get(SHOP);
    rows.mockClear();
    await cloud.lists.apply([{ op: 'update_entry', id: CI1_ROW, patch: { quantity: 5 } }]);
    rows.mockResolvedValueOnce({ ok: false });
    await store.refresh();
    expect(store.get(SHOP)).toBe(shop);
    expect(store.status).toBe('ready');
    await store.refresh();
    expect(list).toHaveBeenCalledTimes(2);
    expect(rows).toHaveBeenCalledTimes(2);
    expect(store.get(SHOP)?.meta?.['ci1']).toEqual({ qty: 5, gold: 150 });
  });

  it('writes meta for the added keys only on a list with heads only, and keeps it absent', async () => {
    const { store, rows } = await heads();
    store.add(SHOP, ['w1'], () => true, { w1: { qty: 3 } });
    expect(store.get(SHOP)?.meta).toEqual({ w1: { qty: 3 } });
    expect(store.detailOf(SHOP)).toBe('absent');
    expect(rows).not.toHaveBeenCalled();
  });

  it('writes nothing for a restore on a list with heads only', async () => {
    const { store, apply } = await heads();
    store.removeEntry(SHOP, 'q1');
    await quiet();
    apply.mockClear();
    store.restoreEntry(SHOP, 'q1', 1, { qty: 2 });
    await quiet();
    expect(apply).not.toHaveBeenCalled();
    expect(store.get(SHOP)?.ids).not.toContain('q1');
  });

  it('reads again for a rows answer older than the head it holds', async () => {
    const { store, rows, realRows } = await heads();
    const real = await realRows([SHOP]);
    if (!real.ok || !real.lists[0]) throw new Error('the read failed');
    rows.mockResolvedValueOnce({ ok: true, lists: [{ ...real.lists[0], revision: 0 }] });
    expect(await store.detail([SHOP])).toBe(true);
    expect(rows).toHaveBeenCalledTimes(2);
  });

  it('drops a rows answer that clear() overtook, and a clear() during the flush sets nothing', async () => {
    const { store, rows, apply, real, realRows } = await heads();
    const held = holdRows(rows, realRows);
    const reading = store.detail([SHOP]);
    await settle();
    store.clear();
    held.release();
    expect(await reading).toBe(false);
    expect(store.lists).toEqual([]);
    expect(store.detailOf(SHOP)).toBe('absent');

    await store.load();
    store.rename(SHOP, 'В пути');
    const flush = holdNext(apply, real);
    const second = store.detail([SHOP, EMPTY]);
    await settle();
    store.clear();
    flush.release();
    expect(await second).toBe(false);
    expect([store.detailOf(SHOP), store.detailOf(EMPTY)]).toEqual(['absent', 'absent']);
    expect(rows).toHaveBeenCalledOnce();
  });

  it('drops a list deleted elsewhere while its entries load, and reads the account again', async () => {
    const { cloud, store, list, rows, realRows } = await heads();
    const held = holdRows(rows, realRows);
    const reading = store.detail([TROPHIES]);
    await settle();
    await cloud.lists.apply([{ op: 'remove', id: TROPHIES }]);
    held.release();
    expect(await reading).toBe(true);
    await settle();
    expect(store.get(TROPHIES)).toBeUndefined();
    expect(store.detailOf(TROPHIES)).toBe('absent');
    expect(list).toHaveBeenCalledOnce();
  });

  it('relinks an entry of a list with heads only with one write and no rows read', async () => {
    const { store, rows, apply } = await heads();
    expect(store.relinkAs(SHOP, AXE, AXE, uuid(9100))).toBe(true);
    await quiet();
    expect(kinds(apply)).toEqual([['relink']]);
    expect(rows).not.toHaveBeenCalled();
    expect(store.detailOf(SHOP)).toBe('absent');
  });
});

describe('the writers', () => {
  it('is full at the list limit, a list not yet sent counted, and never with no limit known', async () => {
    const none = new CloudLists(fakeCloud(SEED, 'gm1').lists, say, t);
    expect(none.listLimit).toBeNull();
    expect(none.full()).toBe(false);
    const below = await loaded({ limits: { lists: 4 } });
    expect(below.store.lists).toHaveLength(3);
    expect(below.store.full()).toBe(false);
    below.store.create('Четвёртый');
    expect(below.store.full()).toBe(true);
    const at = await loaded({ limits: { lists: 3 } });
    expect(at.store.full()).toBe(true);
  });

  it('changes a list through every writer and sends the result', async () => {
    const { cloud, store } = await loaded();
    const knows = (id: string): boolean => id !== 'ghost';
    const steps: [string, (s: CloudLists) => unknown][] = [
      [
        'rename',
        (s) => {
          s.rename(SHOP, '  Лавка  ');
        }
      ],
      [
        'qty',
        (s) => {
          s.setMeta(SHOP, 'q1', 'qty', 3);
        }
      ],
      [
        'no price',
        (s) => {
          s.setMeta(SHOP, 'ci1', 'gold', 0);
        }
      ],
      [
        'note',
        (s) => {
          s.setMeta(SHOP, 'q313', 'note', 'Пыльный');
        }
      ],
      [
        'no hnote',
        (s) => {
          s.setMeta(SHOP, 'voa2_a3', 'hnote', '');
        }
      ],
      [
        'list note',
        (s) => {
          s.setNote(SHOP, 'note', '  Закрыто  ');
        }
      ],
      [
        'no gm note',
        (s) => {
          s.setNote(SHOP, 'hnote', '');
        }
      ],
      [
        'money',
        (s) => {
          s.setMoney(SHOP, 'bag');
        }
      ],
      ['move', (s) => s.move(SHOP, 'di11', 0)],
      ['still', (s) => s.move(SHOP, 'di11', 0)],
      [
        'remove',
        (s) => {
          s.removeEntry(SHOP, 'q1');
        }
      ],
      [
        'restore',
        (s) => {
          s.restoreEntry(SHOP, 'q1', 1, { note: 'Вернули' });
        }
      ],
      [
        'again',
        (s) => {
          s.restoreEntry(SHOP, 'q1', 1, { note: 'Вернули' });
        }
      ],
      [
        'remove last',
        (s) => {
          s.removeEntry(SHOP, 'q35');
        }
      ],
      [
        'restore last',
        (s) => {
          s.restoreEntry(SHOP, 'q35', 99, {});
        }
      ],
      ['add', (s) => s.add(SHOP, ['q2', 'ci1', 'ghost'], knows, { q2: { qty: 4, hnote: 'h' } })]
    ];
    /* Only `move` and `add` answer: a move that happened, a move to the same place, and the
       ids an add wrote (`ci1` was there, `ghost` is unknown). */
    const ANSWERS = [
      ...Array<undefined>(8).fill(undefined),
      true,
      false,
      ...Array<undefined>(5).fill(undefined),
      ['q2']
    ];
    const IDS = [
      'di11',
      'q1',
      'ci1',
      'q313',
      'cc1',
      'voa2_a3',
      'q23',
      'w51',
      'hb_emberaxeaaaaaaaa',
      'q35',
      'q2'
    ];
    expect(steps.map(([, run]) => run(store))).toEqual(ANSWERS);
    expect(store.get(SHOP)?.ids).toEqual(IDS);
    await quiet();
    expect(store.sync).toBe('saved');
    const row = await serverList(cloud.lists, SHOP);
    const got = row && toCloudList(row);
    expect(got?.ids).toEqual(IDS);
    expect(got?.name).toBe('  Лавка  ');
    expect(got?.note).toBe('Закрыто');
    expect(got?.hnote).toBeUndefined();
    expect(got?.money).toBeUndefined();
    expect(got?.meta?.['q1']).toEqual({ note: 'Вернули' });
    expect(got?.meta?.['q2']).toEqual({ qty: 4 });
    expect(got?.meta?.['ci1']).toEqual({ qty: 2 });
    expect(row?.list_entries.map((e) => e.position)).toEqual(
      row?.list_entries.map((_, i) => i)
    );
  });

  it('does nothing for a list or an entry it does not hold', async () => {
    const { store, apply } = await loaded();
    const drawn = store.lists;
    store.rename('nope', 'x');
    store.setNote('nope', 'note', 'x');
    store.setMoney('nope', 'coin');
    store.setMeta(SHOP, 'ghost', 'qty', 2);
    store.removeEntry(SHOP, 'ghost');
    store.restoreEntry('nope', 'q1', 0, {});
    expect(store.move('nope', 'q1', 0)).toBe(false);
    expect(store.add('nope', ['q1'], () => true)).toEqual([]);
    expect(store.add(SHOP, ['ci1'], () => true)).toEqual([]);
    expect(store.lists).toBe(drawn);
    await quiet();
    expect(apply).not.toHaveBeenCalled();
    expect(store.sync).toBe('saved');
  });

  it('leaves a homebrew key out of an add and a create by default, and out of the ids it answers', async () => {
    const { store, apply } = await loaded();
    const HB = 'hb_smithpotionaaaaa';
    expect(store.add(SHOP, [HB], () => true)).toEqual([]);
    expect(store.get(SHOP)?.ids).not.toContain(HB);
    expect(store.add(SHOP, [HB, 'q2'], () => true)).toEqual(['q2']);
    expect(store.get(SHOP)?.entryIds[HB]).toBeUndefined();
    const l = store.create('С топором', { ids: [HB, 'ci1'] });
    expect(l.ids).toEqual(['ci1']);
    expect(Object.keys(l.entryIds)).toEqual(['ci1']);
    await quiet();
    const sent = JSON.stringify(apply.mock.calls);
    expect(sent).not.toContain(HB);
  });

  it('puts the edited list first and keeps the other lists as they were', async () => {
    const { store } = await loaded();
    const [empty, , trophies] = store.lists;
    store.rename(SHOP, 'Лавка!');
    expect(store.lists.map((l) => l.id)).toEqual([SHOP, EMPTY, TROPHIES]);
    expect(store.lists[1]).toBe(empty);
    expect(store.lists[2]).toBe(trophies);
  });

  it('creates a list first, with its entries, its name trimmed or untitled', async () => {
    const { cloud, store } = await loaded({}, 'gm2');
    const l = store.create('  Клад  ', {
      ids: ['ci1', 'q1'],
      meta: { ci1: { qty: 2, gold: 5, note: 'n', hnote: 'h' } },
      money: 'coin',
      note: 'p',
      hnote: 'g'
    });
    expect(l.id).toBe(uuid(5000));
    expect(store.lists[0]).toBe(l);
    expect(store.create('   ').name).toBe('Без названия');
    await quiet();
    const row = await serverList(cloud.lists, l.id);
    expect(row).toMatchObject({
      name: 'Клад',
      money_mode: 'coin',
      player_note: 'p',
      gm_note: 'g'
    });
    expect(
      row?.list_entries.map((e) => [e.item_key, e.quantity, e.price_coins, e.gm_note])
    ).toEqual([
      ['ci1', 2, 5, 'h'],
      ['q1', 1, null, '']
    ]);
  });

  it('cuts a name to 200 characters and a note to 4000, counting code points', async () => {
    const { cloud, store } = await loaded();
    /* A character outside the BMP: two UTF-16 units, one character to the database. */
    const long = (n: number): string => '\u{1F5E1}'.repeat(n);
    const l = store.create(long(250), {
      ids: ['ci1'],
      meta: { ci1: { note: long(4100), hnote: long(4100) } },
      note: long(4100),
      hnote: long(4100)
    });
    store.rename(SHOP, long(201));
    store.setNote(SHOP, 'note', long(4001));
    store.setNote(SHOP, 'hnote', long(4001));
    store.setMeta(SHOP, 'ci1', 'note', long(4001));
    store.setMeta(SHOP, 'ci1', 'hnote', long(4001));
    const chars = (s: string | undefined): number => Array.from(s ?? '').length;
    expect([l.name, l.note, l.hnote].map(chars)).toEqual([200, 4000, 4000]);
    const shop = store.get(SHOP);
    expect([shop?.name, shop?.note, shop?.hnote, shop?.meta?.['ci1']?.note].map(chars)).toEqual(
      [200, 4000, 4000, 4000]
    );
    await quiet();
    const made = await serverList(cloud.lists, l.id);
    const row = await serverList(cloud.lists, SHOP);
    const ci1 = row?.list_entries.find((e) => e.item_key === 'ci1');
    expect(
      [
        made?.name,
        made?.player_note,
        made?.gm_note,
        made?.list_entries[0]?.player_note,
        made?.list_entries[0]?.gm_note,
        row?.name,
        row?.player_note,
        row?.gm_note,
        ci1?.player_note,
        ci1?.gm_note
      ].map(chars)
    ).toEqual([200, 4000, 4000, 4000, 4000, 200, 4000, 4000, 4000, 4000]);
  });

  it('removes a list for good', async () => {
    const { cloud, store } = await loaded();
    store.remove(TROPHIES);
    expect(store.get(TROPHIES)).toBeUndefined();
    await quiet();
    expect(await serverList(cloud.lists, TROPHIES)).toBeUndefined();
    await store.refresh();
    expect(store.get(TROPHIES)).toBeUndefined();
  });
});

describe('the write buffer', () => {
  it('sends nothing until two seconds after the last edit', async () => {
    const { store, apply } = await loaded();
    store.rename(SHOP, 'Новое');
    expect(store.sync).toBe('saving');
    await later(QUIET_MS - 1);
    expect(apply).not.toHaveBeenCalled();
    expect(store.sync).toBe('saving');
    await later(1);
    expect(apply).toHaveBeenCalledOnce();
    expect(store.sync).toBe('saved');
  });

  it('restarts the wait on every edit', async () => {
    const { store, apply } = await loaded();
    store.rename(SHOP, 'a');
    await later(1500);
    store.setNote(SHOP, 'note', 'n');
    await later(500);
    expect(apply).not.toHaveBeenCalled();
    await later(1500);
    expect(apply.mock.calls).toEqual([
      [
        [
          { op: 'update', id: SHOP, patch: { name: 'a' } },
          { op: 'update', id: SHOP, patch: { player_note: 'n' } }
        ]
      ]
    ]);
  });

  it('sends ten presses of one quantity as one write with the last value', async () => {
    const { cloud, store, apply } = await loaded();
    for (let n = 3; n <= 12; n++) store.setMeta(SHOP, 'ci1', 'qty', n);
    await quiet();
    expect(apply.mock.calls).toEqual([
      [[{ op: 'update_entry', id: CI1_ROW, patch: { quantity: 12 } }]]
    ]);
    const row = await serverList(cloud.lists, SHOP);
    expect(row?.list_entries.find((e) => e.id === CI1_ROW)?.quantity).toBe(12);
  });

  it('sends a typed name once, after the writes before it', async () => {
    const { cloud, store, apply } = await loaded();
    store.rename(SHOP, 'a');
    store.rename(SHOP, 'ab');
    store.rename(SHOP, 'abc');
    store.setMoney(SHOP, 'bag');
    await quiet();
    expect(
      apply.mock.calls.map(([ops]) => ops.map((o) => (o.op === 'update' ? o.patch : o)))
    ).toEqual([[{ name: 'abc' }, { money_mode: 'bag' }]]);
    expect(await serverList(cloud.lists, SHOP)).toMatchObject({
      name: 'abc',
      money_mode: 'bag'
    });
  });

  it("keeps a list's create before its entries' edits", async () => {
    const { store, apply } = await loaded({}, 'gm2');
    const l = store.create('Клад');
    store.add(l.id, ['ci1', 'q1'], () => true);
    store.setMeta(l.id, 'ci1', 'qty', 3);
    store.setNote(l.id, 'note', 'n');
    store.move(l.id, 'q1', 0);
    await quiet();
    expect(kinds(apply)).toEqual([['create', 'add', 'update_entry', 'update', 'reorder']]);
    expect(store.sync).toBe('saved');
    expect(said).toEqual([]);
  });

  it('keeps an edit made during a flush for its own quiet window', async () => {
    const { store, apply, real } = await loaded();
    const held = holdNext(apply, real);
    store.rename(SHOP, 'a');
    await quiet();
    store.setNote(SHOP, 'note', 'n');
    held.release();
    await settle();
    expect(kinds(apply)).toEqual([['update']]);
    expect(store.sync).toBe('saving');
    await later(QUIET_MS - 1);
    expect(apply).toHaveBeenCalledOnce();
    await later(1);
    expect(apply.mock.calls[1]).toEqual([
      [{ op: 'update', id: SHOP, patch: { player_note: 'n' } }]
    ]);
    expect(store.sync).toBe('saved');
  });

  it('never merges an edit into the request in flight', async () => {
    const { cloud, store, apply, real } = await loaded();
    const held = holdNext(apply, real);
    store.rename(SHOP, 'a');
    await quiet();
    store.rename(SHOP, 'ab');
    held.release();
    await quiet();
    expect(apply.mock.calls).toEqual([
      [[{ op: 'update', id: SHOP, patch: { name: 'a' } }]],
      [[{ op: 'update', id: SHOP, patch: { name: 'ab' } }]]
    ]);
    expect((await serverList(cloud.lists, SHOP))?.name).toBe('ab');
  });

  it('splits a buffer over 60 000 bytes into requests sent one after another, in order', async () => {
    const { cloud, store, apply, real } = await loaded({}, 'gm2');
    const keys = Array.from({ length: 20 }, (_, i) => 'k' + String(i));
    const l = store.create('Длинные заметки', { ids: keys });
    for (const k of keys) store.setMeta(l.id, k, 'note', 'я'.repeat(4000));
    let flying = 0;
    let most = 0;
    apply.mockImplementation(async (ops) => {
      most = Math.max(most, ++flying);
      await Promise.resolve();
      const r = await real(ops);
      flying--;
      return r;
    });
    await quiet();
    expect(apply.mock.calls.length).toBeGreaterThan(2);
    expect(most).toBe(1);
    for (const [ops] of apply.mock.calls) {
      /* `batchSize` counts each write and a comma; the array adds one bracket more. */
      expect(new TextEncoder().encode(JSON.stringify(ops)).length).toBeLessThanOrEqual(
        BATCH_BYTES + 1
      );
    }
    const sent = apply.mock.calls.flatMap(([ops]) => ops);
    expect(sent.map((o) => o.op)).toEqual(['create', ...keys.map(() => 'update_entry')]);
    const row = await serverList(cloud.lists, l.id);
    expect(row?.list_entries.every((e) => e.player_note.length === 4000)).toBe(true);
    expect(store.sync).toBe('saved');
  });

  it('keeps the whole request on a network failure and sends it again with the edits made since, in one request', async () => {
    const { cloud, store, apply } = await loaded();
    cloud.setOffline(true);
    store.rename(SHOP, 'a');
    store.setMoney(SHOP, 'bag');
    await quiet();
    expect(store.sync).toBe('failed');
    store.setNote(SHOP, 'note', 'n');
    cloud.setOffline(false);
    await quiet();
    expect(sizes(apply)).toEqual([2, 3]);
    expect(store.sync).toBe('saved');
    expect(await serverList(cloud.lists, SHOP)).toMatchObject({
      name: 'a',
      money_mode: 'bag',
      player_note: 'n'
    });
  });

  it('keeps «Не сохранено» for an edit while not saved, and retries after the quiet window', async () => {
    const { cloud, store, apply } = await loaded();
    cloud.setOffline(true);
    store.rename(SHOP, 'a');
    await quiet();
    cloud.setOffline(false);
    store.rename(SHOP, 'ab');
    expect(store.sync).toBe('failed');
    await later(QUIET_MS - 1);
    expect(store.sync).toBe('failed');
    await later(1);
    expect(store.sync).toBe('saved');
    expect(apply.mock.calls.map(([ops]) => ops)).toEqual([
      [{ op: 'update', id: SHOP, patch: { name: 'a' } }],
      [{ op: 'update', id: SHOP, patch: { name: 'ab' } }]
    ]);
  });

  it('flushNow sends at once and says whether the buffer emptied', async () => {
    const { cloud, store, apply, real } = await loaded({ limits: { entries: 9 } });
    store.rename(SHOP, 'a');
    expect(await store.flushNow()).toBe(true);
    expect(apply).toHaveBeenCalledOnce();

    cloud.setOffline(true);
    store.rename(SHOP, 'b');
    expect(await store.flushNow()).toBe(false);
    expect(store.sync).toBe('failed');
    cloud.setOffline(false);
    expect(await store.flushNow()).toBe(true);

    /* During a running flush it waits, then sends what came after. */
    const held = holdNext(apply, real);
    store.rename(SHOP, 'c');
    await quiet();
    store.setNote(SHOP, 'note', 'd');
    const flushed = store.flushNow();
    held.release();
    expect(await flushed).toBe(true);
    expect(apply.mock.calls.slice(-2).map(([ops]) => ops.length)).toEqual([1, 1]);

    /* A refused write counts as gone. */
    store.add(SHOP, ['q2'], () => true);
    expect(await store.flushNow()).toBe(true);
    expect(said).toHaveLength(1);
    expect(await store.flushNow()).toBe(true);
  });
});

describe('the GM-only mark', () => {
  const Q1_ROW = uuid(1102);
  const opsOf = (apply: { mock: { calls: [ListOp[]][] } }): ListOp[] =>
    apply.mock.calls.flatMap(([ops]) => ops);

  it('sends three presses as one write with the last value, and draws it at once', async () => {
    const { cloud, store, apply } = await loaded();
    store.setGmOnly(SHOP, 'q1', true);
    store.setGmOnly(SHOP, 'q1', false);
    store.setGmOnly(SHOP, 'q1', true);
    expect(store.get(SHOP)?.meta?.['q1']).toEqual({
      note: 'Последний в наличии.',
      gmOnly: true
    });
    await quiet();
    expect(apply.mock.calls).toEqual([
      [[{ op: 'update_entry', id: Q1_ROW, patch: { gm_only: true } }]]
    ]);
    const row = await serverList(cloud.lists, SHOP);
    expect(row?.list_entries.find((e) => e.id === Q1_ROW)?.gm_only).toBe(true);
    store.setGmOnly(SHOP, 'ghost', true);
    await quiet();
    expect(apply).toHaveBeenCalledOnce();
  });

  it('sends a mark over 300 entries after the quiet window in two requests of 200 and 100 writes', async () => {
    const { cloud, store, apply } = await loaded({ limits: { entries: 300 } });
    store.add(
      SHOP,
      Array.from({ length: 290 }, (_, i) => 'x' + String(i)),
      () => true
    );
    await quiet();
    expect(store.get(SHOP)?.ids).toHaveLength(300);
    apply.mockClear();
    for (const id of store.get(SHOP)?.ids ?? []) store.setGmOnly(SHOP, id, true);
    await quiet();
    expect(apply.mock.calls.map(([ops]) => ops.length)).toEqual([200, 100]);
    expect(opsOf(apply).every((o) => o.op === 'update_entry')).toBe(true);
    const row = await serverList(cloud.lists, SHOP);
    expect(row?.list_entries.filter((e) => e.gm_only)).toHaveLength(300);
  });

  it('writes a removed GM-only entry back GM-only on its undo', async () => {
    const { store, apply } = await loaded();
    store.setGmOnly(SHOP, 'q1', true);
    await quiet();
    const meta = store.get(SHOP)?.meta?.['q1'] ?? {};
    store.removeEntry(SHOP, 'q1');
    store.restoreEntry(SHOP, 'q1', 1, meta);
    await quiet();
    const add = opsOf(apply).find((o) => o.op === 'add');
    expect(add?.op === 'add' && add.entries.map((e) => [e.item_key, e.gm_only])).toEqual([
      ['q1', true]
    ]);
  });

  it("writes no gm_only key for an add from a GM link's selection or a create of shown entries", async () => {
    const { store, apply } = await loaded();
    store.add(SHOP, ['q2'], () => true, { q2: { gmOnly: true, qty: 2 } });
    store.create('Копия', { ids: ['q1'] });
    await quiet();
    const rows = opsOf(apply).flatMap((o) =>
      o.op === 'add' || o.op === 'create' ? o.entries : []
    );
    expect(rows.map((e) => e.item_key)).toEqual(['q2', 'q1']);
    for (const e of rows) expect('gm_only' in e).toBe(false);
    expect(store.get(SHOP)?.meta?.['q2']).toEqual({ qty: 2 });
  });
});

describe('a lost network', () => {
  it('keeps the edit, says not saved, retries every 15 s, and saves when the network is back', async () => {
    const { cloud, store } = await loaded();
    cloud.setOffline(true);
    store.rename(SHOP, 'Офлайн');
    expect(store.sync).toBe('saving');
    await quiet();
    expect(store.sync).toBe('failed');
    expect(store.saved).toBe(false);
    expect(store.get(SHOP)?.name).toBe('Офлайн');
    await later(RETRY_MS);
    expect(store.sync).toBe('failed');
    cloud.setOffline(false);
    await later(RETRY_MS);
    expect(store.sync).toBe('saved');
    expect((await serverList(cloud.lists, SHOP))?.name).toBe('Офлайн');
  });

  it('sends at once on retry, and on refresh while a write waits', async () => {
    const { cloud, store } = await loaded();
    cloud.setOffline(true);
    store.rename(SHOP, 'Раз');
    await quiet();
    cloud.setOffline(false);
    store.retry();
    await settle();
    expect(store.sync).toBe('saved');
    cloud.setOffline(true);
    store.rename(SHOP, 'Два');
    await quiet();
    cloud.setOffline(false);
    await store.refresh();
    await settle();
    expect(store.sync).toBe('saved');
    expect((await serverList(cloud.lists, SHOP))?.name).toBe('Два');
  });

  it('replaces a waiting edit of the same field with the newer one', async () => {
    const { cloud, store, apply } = await loaded();
    cloud.setOffline(true);
    store.rename(SHOP, 'a');
    await quiet();
    store.rename(SHOP, 'ab');
    cloud.setOffline(false);
    store.retry();
    await settle();
    expect(apply.mock.calls.map(([ops]) => ops)).toEqual([
      [{ op: 'update', id: SHOP, patch: { name: 'a' } }],
      [{ op: 'update', id: SHOP, patch: { name: 'ab' } }]
    ]);
  });
});

describe('held writes', () => {
  it('answers the unsent writes in order, the request in flight included, with no seq', async () => {
    const { store, apply, real } = await loaded();
    store.rename(SHOP, 'Первое');
    const { release } = holdNext(apply, real);
    const sent = store.flushNow();
    await settle();
    store.rename(TROPHIES, 'Второе');
    expect(store.unsent()).toEqual([
      expect.objectContaining({
        list: SHOP,
        write: { op: 'update', id: SHOP, patch: { name: 'Первое' } }
      }),
      expect.objectContaining({
        list: TROPHIES,
        write: { op: 'update', id: TROPHIES, patch: { name: 'Второе' } }
      })
    ]);
    expect(store.unsent().some((o) => 'seq' in o)).toBe(false);
    release();
    await sent;
  });

  it('sends held writes after clear() in order as one request, and draws them after the re-read', async () => {
    const { cloud, store, apply } = await loaded();
    store.rename(SHOP, 'Держим');
    const made = store.create('Новый');
    const held = store.unsent();
    store.clear();
    await store.load();
    expect(store.get(made.id)).toBeUndefined();
    store.resend(held);
    await settle();
    expect(kinds(apply)).toEqual([['update', 'create']]);
    expect(store.sync).toBe('saved');
    expect(store.get(SHOP)?.name).toBe('Держим');
    expect(store.lists.some((l) => l.id === made.id)).toBe(true);
    expect((await serverList(cloud.lists, SHOP))?.name).toBe('Держим');
  });

  it('drops a resent write to a list deleted meanwhile with no toast', async () => {
    const { cloud, store } = await loaded();
    store.rename(EMPTY, 'Поздно');
    const held = store.unsent();
    store.clear();
    expect(await cloud.lists.apply([{ op: 'remove', id: EMPTY }])).toMatchObject({ ok: true });
    await store.load();
    said.length = 0;
    store.resend(held);
    await settle();
    expect(store.sync).toBe('saved');
    expect(said).toEqual([]);
    expect(store.get(EMPTY)).toBeUndefined();
  });

  it('keeps «Не сохранено» and the retry when a resend finds no network', async () => {
    const { cloud, store } = await loaded();
    store.rename(SHOP, 'Сеть');
    const held = store.unsent();
    store.clear();
    await store.load();
    cloud.setOffline(true);
    store.resend(held);
    await settle();
    expect(store.sync).toBe('failed');
    cloud.setOffline(false);
    await later(RETRY_MS);
    expect(store.sync).toBe('saved');
    expect((await serverList(cloud.lists, SHOP))?.name).toBe('Сеть');
  });
});

describe('a refused write', () => {
  it('says the entry limit with its number and re-reads the list', async () => {
    const { store } = await loaded({ limits: { entries: 9 } });
    expect(store.add(SHOP, ['q2'], () => true)).toEqual(['q2']);
    expect(store.get(SHOP)?.ids).toContain('q2');
    await quiet();
    expect(said).toEqual([
      {
        msg: 'Достигнут предел позиций в списке: 9. Нужно больше - напишите на daggerheart.loot@gmail.com.',
        error: true
      }
    ]);
    expect(store.get(SHOP)?.ids).not.toContain('q2');
    expect(store.sync).toBe('saved');
  });

  it('says the entry limit alone when an add is refused', async () => {
    const { store } = await loaded({ limits: { entries: 9 } });
    store.restoreEntry(SHOP, 'q2', 0, {});
    await quiet();
    expect(said).toEqual([
      {
        msg: 'Достигнут предел позиций в списке: 9. Нужно больше - напишите на daggerheart.loot@gmail.com.',
        error: true
      }
    ]);
    expect(store.get(SHOP)?.ids).not.toContain('q2');
  });

  it("applies a reorder that misses another device's new entry with no toast, that entry after the given ones", async () => {
    const { cloud, store, real } = await loaded();
    await real([
      {
        op: 'add',
        list_id: SHOP,
        entries: [
          {
            id: uuid(9001),
            item_key: 'q2',
            source: 'official',
            hb_item: null,
            position: 10,
            quantity: 1,
            price_coins: null,
            player_note: '',
            gm_note: ''
          }
        ]
      }
    ]);
    store.move(SHOP, 'di11', 0);
    await quiet();
    expect(said).toEqual([]);
    expect((await serverList(cloud.lists, SHOP))?.list_entries.map((e) => e.item_key)).toEqual([
      'di11',
      'ci1',
      'q1',
      'q313',
      'cc1',
      'voa2_a3',
      'q23',
      'w51',
      'q35',
      'hb_emberaxeaaaaaaaa',
      'q2'
    ]);
  });

  it('drops only a refused write, toasts once and re-reads', async () => {
    const { cloud, store } = await loaded({ limits: { entries: 9 } });
    store.rename(SHOP, 'Лавка у моста');
    store.add(SHOP, ['q2'], () => true);
    store.setNote(SHOP, 'note', 'Закрыто');
    await quiet();
    expect(said.map((s) => s.msg)).toEqual([
      'Достигнут предел позиций в списке: 9. Нужно больше - напишите на daggerheart.loot@gmail.com.'
    ]);
    expect(await serverList(cloud.lists, SHOP)).toMatchObject({
      name: 'Лавка у моста',
      player_note: 'Закрыто'
    });
    expect(store.get(SHOP)?.ids).not.toContain('q2');
    expect(store.get(SHOP)?.name).toBe('Лавка у моста');
  });

  it('says the list limit once, and drops the new list with the writes sent beside it', async () => {
    const { store } = await loaded({ limits: { lists: 3 } });
    const l = store.create('Четвёртый');
    store.add(l.id, ['ci1'], () => true);
    await quiet();
    expect(said.map((s) => s.msg)).toEqual([
      'Достигнут предел списков в аккаунте: 3. Нужно больше - напишите на daggerheart.loot@gmail.com.'
    ]);
    expect(store.get(l.id)).toBeUndefined();
    expect(store.listLimit).toBe(3);
  });

  it('keeps the list and entry limits of a read, and clears them on sign-out', async () => {
    const { store } = await loaded({ limits: { lists: 7, entries: 9 } });
    expect([store.listLimit, store.entryLimit]).toEqual([7, 9]);
    store.clear();
    expect([store.listLimit, store.entryLimit]).toEqual([null, null]);
  });

  it('keeps a known limit through a limit read that failed, and takes no limit as null', async () => {
    const { cloud, store } = await loaded({ limits: { lists: 50, entries: 100 } });
    const list = vi.spyOn(cloud.lists, 'list');
    list.mockResolvedValueOnce({
      ok: true,
      lists: [],
      kept: store.lists.map((l) => l.id),
      listLimit: undefined,
      entryLimit: undefined
    });
    await store.refresh();
    expect([store.listLimit, store.entryLimit]).toEqual([50, 100]);
    expect(countOf(store.lists.length, store.listLimit, t().listsN, 'ru', t().ofLimit)).toBe(
      '3 списка из 50'
    );
    list.mockResolvedValueOnce({
      ok: true,
      lists: [],
      kept: store.lists.map((l) => l.id),
      listLimit: null,
      entryLimit: undefined
    });
    await store.refresh();
    expect([store.listLimit, store.entryLimit]).toEqual([null, 100]);
  });

  it("drops a refused create with the list's writes still in the buffer", async () => {
    const { store, apply, real } = await loaded({ limits: { lists: 3 } });
    const held = holdNext(apply, real);
    const l = store.create('Четвёртый');
    await quiet();
    store.add(l.id, ['ci1'], () => true);
    store.rename(SHOP, 'Лавка у моста');
    held.release();
    await quiet();
    expect(kinds(apply)).toEqual([['create'], ['update']]);
    expect(said).toHaveLength(1);
    expect(store.get(l.id)).toBeUndefined();
  });

  it('says a refusal and shows the list from the account again', async () => {
    const { store, apply } = await loaded();
    apply.mockResolvedValueOnce({ ok: true, results: [{ ok: false, error: 'refused' }] });
    store.rename(SHOP, 'Не примут');
    await quiet();
    expect(said).toEqual([{ msg: REFUSED_TEXT, error: true }]);
    expect(store.get(SHOP)?.name).toBe('Лавка кузнеца');
  });

  it('drops what a request refused whole sent, toasts once and re-reads', async () => {
    const { cloud, store, apply } = await loaded();
    apply.mockResolvedValueOnce({ ok: false, error: 'refused' });
    store.rename(SHOP, 'Не примут');
    store.setNote(SHOP, 'note', 'Тоже');
    await quiet();
    expect(said).toEqual([{ msg: REFUSED_TEXT, error: true }]);
    expect(store.get(SHOP)?.name).toBe('Лавка кузнеца');
    expect(store.sync).toBe('saved');
    expect((await serverList(cloud.lists, SHOP))?.name).toBe('Лавка кузнеца');
  });
});

describe('a row deleted elsewhere', () => {
  /* Through the fake's own `apply`, so the spy counts only the store's calls. */
  const removedOnTheServer = async (real: Apply, op: ListOp): Promise<void> => {
    await real([op]);
  };

  it('drops an edit to a list deleted elsewhere with no toast and re-reads', async () => {
    const { store, real } = await loaded();
    await removedOnTheServer(real, { op: 'remove', id: SHOP });
    store.rename(SHOP, 'Уже нет');
    await quiet();
    expect(said).toEqual([]);
    expect(store.sync).toBe('saved');
    expect(store.get(SHOP)).toBeUndefined();
  });

  it("drops the gone list's other buffered writes", async () => {
    const { store, apply, real } = await loaded();
    await removedOnTheServer(real, { op: 'remove', id: SHOP });
    const held = holdNext(apply, real);
    store.rename(SHOP, 'Уже нет');
    await quiet();
    store.setNote(SHOP, 'note', 'n');
    store.setMeta(SHOP, 'ci1', 'qty', 5);
    held.release();
    await quiet();
    await later(RETRY_MS);
    expect(kinds(apply)).toEqual([['update']]);
    expect(said).toEqual([]);
    expect(store.sync).toBe('saved');
  });

  it("drops only a gone entry's writes and keeps the list's", async () => {
    const { cloud, store, apply, real } = await loaded();
    await removedOnTheServer(real, { op: 'remove_entries', ids: [CI1_ROW] });
    const held = holdNext(apply, real);
    store.setMeta(SHOP, 'ci1', 'qty', 5);
    store.rename(SHOP, 'Лавка у моста');
    await quiet();
    store.setMeta(SHOP, 'ci1', 'qty', 6);
    held.release();
    await quiet();
    expect(kinds(apply)).toEqual([['update_entry', 'update']]);
    expect(said).toEqual([]);
    expect((await serverList(cloud.lists, SHOP))?.name).toBe('Лавка у моста');
    expect(store.get(SHOP)?.ids).not.toContain('ci1');
  });

  it('reads a later refusal of a gone list as gone', async () => {
    const { store, apply } = await loaded();
    apply.mockResolvedValueOnce({
      ok: true,
      results: [
        { ok: false, error: 'gone' },
        { ok: false, error: 'refused' }
      ]
    });
    store.rename(SHOP, 'Уже нет');
    store.move(SHOP, 'di11', 0);
    await quiet();
    expect(kinds(apply)[0]).toEqual(['update', 'reorder']);
    expect(said).toEqual([]);
  });

  it('drops an add into a list deleted elsewhere with no toast', async () => {
    const { store, real } = await loaded();
    await removedOnTheServer(real, { op: 'remove', id: SHOP });
    store.add(SHOP, ['q2'], () => true);
    await quiet();
    expect(said).toEqual([]);
    expect(store.get(SHOP)).toBeUndefined();
  });

  it("keeps the list's rename when a replayed request answers a false gone", async () => {
    const { cloud, store, apply, real } = await loaded();
    /* The list's last entry: its removal sends no reorder. */
    store.setMeta(SHOP, AXE, 'qty', 5);
    store.removeEntry(SHOP, AXE);
    apply.mockResolvedValueOnce({ ok: false, error: 'network' });
    await quiet();
    expect(store.sync).toBe('failed');
    const held = holdNext(apply, real, {
      ok: true,
      results: [{ ok: false, error: 'gone' }, { ok: true }]
    });
    store.retry();
    await settle();
    store.rename(SHOP, 'Лавка у моста');
    held.release();
    await quiet();
    expect(kinds(apply)).toEqual([
      ['update_entry', 'remove_entries'],
      ['update_entry', 'remove_entries'],
      ['update']
    ]);
    expect((await serverList(cloud.lists, SHOP))?.name).toBe('Лавка у моста');
    expect(said).toEqual([]);
    expect(store.sync).toBe('saved');
  });
});

describe('a request the database keeps failing', () => {
  /* Four writes to four fields of «Лавка кузнеца»; the rename is the last. */
  const four = (store: CloudLists, name = 'bad'): void => {
    store.setNote(SHOP, 'note', 'a');
    store.setNote(SHOP, 'hnote', 'b');
    store.setMoney(SHOP, 'bag');
    store.rename(SHOP, name);
  };
  const isBad = (op: ListOp): boolean => op.op === 'update' && op.patch.name === 'bad';

  it('is FAULT_LIMIT, 3', () => {
    expect(FAULT_LIMIT).toBe(3);
  });

  it('treats a fault as a lost network twice', async () => {
    const { cloud, store, apply } = await loaded();
    cloud.setFault(true);
    four(store);
    await quiet();
    expect(store.sync).toBe('failed');
    await later(RETRY_MS - 1);
    expect(apply).toHaveBeenCalledOnce();
    await later(1);
    expect(sizes(apply)).toEqual([4, 4]);
    expect(store.sync).toBe('failed');
    expect(said).toEqual([]);
  });

  it('splits the request in half after the third fault', async () => {
    const { cloud, store, apply } = await loaded();
    cloud.setFault(isBad);
    four(store);
    await quiet();
    await later(RETRY_MS);
    expect(sizes(apply)).toEqual([4, 4]);
    await later(RETRY_MS);
    /* The third fault: the first half goes at once and lands, then the
       second half faults. */
    expect(sizes(apply)).toEqual([4, 4, 4, 2, 2]);
    await later(RETRY_MS);
    await later(RETRY_MS);
    expect(sizes(apply)).toEqual([4, 4, 4, 2, 2, 2, 2, 1, 1]);
    await later(RETRY_MS);
    expect(said).toEqual([]);
    await later(RETRY_MS);
    expect(sizes(apply)).toEqual([4, 4, 4, 2, 2, 2, 2, 1, 1, 1, 1]);
    expect(said).toEqual([{ msg: REFUSED_TEXT, error: true }]);
    expect(store.sync).toBe('saved');
    const row = await serverList(cloud.lists, SHOP);
    expect(row).toMatchObject({
      name: 'Лавка кузнеца',
      player_note: 'a',
      gm_note: 'b',
      money_mode: 'bag'
    });
    expect(store.get(SHOP)?.name).toBe('Лавка кузнеца');
  });

  it('drops a single write the database keeps failing', async () => {
    const { cloud, store, apply } = await loaded();
    cloud.setFault(true);
    store.rename(SHOP, 'bad');
    await quiet();
    await later(RETRY_MS);
    await later(RETRY_MS);
    expect(sizes(apply)).toEqual([1, 1, 1]);
    expect(said).toEqual([{ msg: REFUSED_TEXT, error: true }]);
    expect(store.sync).toBe('saved');
    await later(RETRY_MS);
    expect(apply).toHaveBeenCalledTimes(3);
  });

  it("takes a dropped create's buffered writes with it", async () => {
    const { cloud, store, apply } = await loaded({}, 'gm2');
    cloud.setFault((op) => op.op === 'create');
    const l = store.create('Клад');
    store.rename(l.id, 'Клад дракона');
    await quiet();
    await later(RETRY_MS);
    await later(RETRY_MS);
    await later(RETRY_MS);
    await later(RETRY_MS);
    expect(sizes(apply)).toEqual([2, 2, 2, 1, 1, 1]);
    await later(RETRY_MS);
    expect(apply).toHaveBeenCalledTimes(6);
    expect(said).toHaveLength(1);
    expect(store.get(l.id)).toBeUndefined();
  });

  it('neither counts nor resets on a network answer between faults', async () => {
    const { cloud, store, apply } = await loaded();
    cloud.setFault(true);
    four(store);
    await quiet();
    await later(RETRY_MS);
    cloud.setOffline(true);
    await later(RETRY_MS);
    cloud.setOffline(false);
    await later(RETRY_MS);
    /* Counted at 2 s and 17 s; offline at 32 s; the third counted at 47 s. */
    expect(sizes(apply)).toEqual([4, 4, 4, 4, 2]);
  });

  it('resets the count on an answer with results', async () => {
    const { cloud, store, apply } = await loaded();
    cloud.setFault(true);
    four(store, 'x');
    await quiet();
    await later(RETRY_MS);
    cloud.setFault(false);
    await later(RETRY_MS);
    expect(store.sync).toBe('saved');
    cloud.setFault(true);
    four(store, 'y');
    await quiet();
    await later(RETRY_MS);
    expect(sizes(apply)).toEqual([4, 4, 4, 4, 4]);
  });

  it('resets the count on a request refused whole', async () => {
    const { cloud, store, apply } = await loaded();
    cloud.setFault(true);
    four(store, 'x');
    await quiet();
    await later(RETRY_MS);
    apply.mockResolvedValueOnce({ ok: false, error: 'refused' });
    await later(RETRY_MS);
    expect(said).toHaveLength(1);
    four(store, 'y');
    await quiet();
    await later(RETRY_MS);
    expect(sizes(apply)).toEqual([4, 4, 4, 4, 4]);
  });

  it('ends the cap with the buffer', async () => {
    const { cloud, store, apply } = await loaded();
    cloud.setFault(isBad);
    store.setNote(SHOP, 'note', 'a');
    store.rename(SHOP, 'bad');
    await quiet();
    for (let i = 0; i < 5; i++) await later(RETRY_MS);
    expect(sizes(apply)).toEqual([2, 2, 2, 1, 1, 1, 1]);
    expect(store.sync).toBe('saved');
    store.setNote(SHOP, 'note', 'b');
    store.setNote(SHOP, 'hnote', 'c');
    store.setMoney(SHOP, 'bag');
    await quiet();
    expect(sizes(apply).slice(-1)).toEqual([3]);
  });

  it('ends the count and the cap on clear', async () => {
    const { cloud, store, apply } = await loaded();
    cloud.setFault(isBad);
    store.setNote(SHOP, 'note', 'a');
    store.rename(SHOP, 'bad');
    await quiet();
    await later(RETRY_MS);
    await later(RETRY_MS);
    /* Split: the note landed, the rename faulted once more, counted. */
    expect(sizes(apply)).toEqual([2, 2, 2, 1, 1]);
    store.clear();
    await store.load();
    cloud.setFault(true);
    store.setNote(SHOP, 'note', 'x');
    store.setMoney(SHOP, 'coin');
    await quiet();
    await later(RETRY_MS);
    await later(RETRY_MS);
    expect(sizes(apply).slice(5)).toEqual([2, 2, 2, 1]);
  });

  it('counts at most one fault per RETRY_MS', async () => {
    const { cloud, store, apply } = await loaded();
    cloud.setFault(true);
    store.setNote(SHOP, 'note', 'a');
    store.rename(SHOP, 'b');
    await quiet();
    /* 0: the first fault, counted. */
    await later(100);
    store.retry();
    await settle();
    await later(9_900);
    store.retry();
    await settle();
    /* 100 ms and 10 s: not counted; the timer is re-armed from 10 s. */
    expect(sizes(apply)).toEqual([2, 2, 2]);
    expect(store.sync).toBe('failed');
    await later(RETRY_MS);
    /* 25 s: the second counted fault. */
    expect(sizes(apply)).toEqual([2, 2, 2, 2]);
    await later(100);
    store.retry();
    await settle();
    /* 25.1 s: not counted. */
    expect(sizes(apply)).toEqual([2, 2, 2, 2, 2]);
    await later(RETRY_MS - 1);
    expect(sizes(apply)).toEqual([2, 2, 2, 2, 2]);
    await later(1);
    /* 40.1 s: the third counted fault, and the split. */
    expect(sizes(apply)).toEqual([2, 2, 2, 2, 2, 2, 1]);
  });

  it('counts a fault after a long quiet', async () => {
    const { cloud, store, apply } = await loaded();
    cloud.setFault(true);
    store.rename(SHOP, 'a');
    await quiet();
    cloud.setFault(false);
    await later(RETRY_MS);
    expect(store.sync).toBe('saved');
    await later(45_000);
    cloud.setFault(true);
    store.setNote(SHOP, 'note', 'b');
    store.setMoney(SHOP, 'bag');
    await quiet();
    await later(RETRY_MS);
    await later(RETRY_MS);
    expect(sizes(apply)).toEqual([1, 1, 2, 2, 2, 1]);
  });
});

describe('the owner topic', () => {
  /* A store that watches gm1's topic over the fake, with its handlers kept so a
     test can send a message the fake would not. */
  async function watching() {
    const cloud = fakeCloud(SEED, 'gm1');
    const handlers: { message(event: string, payload: unknown): void }[] = [];
    const events = {
      tab: cloud.events.tab,
      subscribe: (topic: string, on: Parameters<typeof cloud.events.subscribe>[1]) => {
        handlers.push(on);
        return cloud.events.subscribe(topic, on);
      }
    };
    const store = new CloudLists(cloud.lists, say, t, { events, random: () => 0.5 });
    await store.load();
    await store.detail(store.lists.map((l) => l.id));
    store.watch(SEED.users.gm1.id);
    await later(COALESCE_MS);
    const real = cloud.lists.apply.bind(cloud.lists);
    const apply = vi.spyOn(cloud.lists, 'apply');
    const list = vi.spyOn(cloud.lists, 'list');
    return { cloud, store, apply, real, list, handlers };
  }

  it('joins, and reads nothing for its own write', async () => {
    const { store, list } = await watching();
    expect(store.live).toBe(true);
    store.rename(SHOP, 'Своё');
    await quiet();
    await later(COALESCE_MS);
    expect(list).not.toHaveBeenCalled();
  });

  it('reads nothing for a revision already read, or a message of another shape', async () => {
    const { list, handlers } = await watching();
    const on = handlers[0];
    on?.message('list', { list: SHOP, revision: 1, by: 'other-device', id: '1' });
    on?.message('list', { list: uuid(999), revision: null, by: 'other-device' });
    on?.message('revision', { revision: 5 });
    await later(COALESCE_MS);
    expect(list).not.toHaveBeenCalled();
  });

  it("re-reads once, after the coalescing window, for another device's edits", async () => {
    const { cloud, store, list } = await watching();
    cloud.play(SHOP, { name: 'Лавка у моста' });
    cloud.play(SHOP, { name: 'Лавка у реки' });
    await later(COALESCE_MS - 1);
    expect(list).not.toHaveBeenCalled();
    await later(1);
    expect(list).toHaveBeenCalledOnce();
    expect(store.get(SHOP)?.name).toBe('Лавка у реки');
  });

  it('re-reads for a list deleted elsewhere', async () => {
    const { store, list, handlers } = await watching();
    handlers[0]?.message('list', { list: SHOP, revision: null, by: 'other-device' });
    await later(COALESCE_MS);
    expect(list).toHaveBeenCalledOnce();
    expect(store.status).toBe('ready');
  });

  it('re-reads only once the buffer is empty, for a message while a write waits', async () => {
    const { cloud, store, list } = await watching();
    store.setNote(SHOP, 'note', 'моё');
    cloud.play(SHOP, { name: 'Лавка у моста' });
    await later(COALESCE_MS);
    expect(list).not.toHaveBeenCalled();
    await quiet();
    expect(list).toHaveBeenCalledOnce();
    expect(store.get(SHOP)).toMatchObject({ name: 'Лавка у моста', note: 'моё' });
  });

  it('keeps an unsent local edit of a field when another device writes the same field', async () => {
    const { cloud, store, list } = await watching();
    store.setMeta(SHOP, 'q1', 'note', 'моё');
    cloud.playEntry(SHOP, 'q1', { player_note: 'чужое' });
    await later(COALESCE_MS);
    expect(list).not.toHaveBeenCalled();
    await quiet();
    expect(list).toHaveBeenCalledOnce();
    expect(store.get(SHOP)?.meta?.['q1']?.note).toBe('моё');
    const row = await serverList(cloud.lists, SHOP);
    expect(row?.list_entries.find((e) => e.item_key === 'q1')?.player_note).toBe('моё');
  });

  it('re-reads only once the request in flight has landed, for a message meanwhile', async () => {
    const { cloud, store, list, apply, real } = await watching();
    const held = holdNext(apply, real);
    store.setNote(SHOP, 'note', 'моё');
    await later(QUIET_MS);
    cloud.play(SHOP, { name: 'Лавка у моста' });
    await later(COALESCE_MS);
    expect(list).not.toHaveBeenCalled();
    held.release();
    await settle();
    expect(list).toHaveBeenCalledOnce();
    expect(store.get(SHOP)?.name).toBe('Лавка у моста');
  });

  it('leaves the topic on clear', async () => {
    const { store, cloud, list } = await watching();
    store.clear();
    expect(store.live).toBe(false);
    cloud.play(SHOP, { name: 'Лавка у моста' });
    await later(COALESCE_MS);
    expect(list).not.toHaveBeenCalled();
  });

  it('reads the account once the buffer drains when refresh() comes while an edit waits', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const store = new CloudLists(cloud.lists, say, t);
    await store.load();
    const list = vi.spyOn(cloud.lists, 'list');
    store.rename(SHOP, 'Своё');
    await store.refresh();
    expect(list).not.toHaveBeenCalled();
    await quiet();
    expect(list).toHaveBeenCalledOnce();
    expect(store.get(SHOP)?.name).toBe('Своё');
  });

  it('passes every message and the join refetch to the requests; a request event reads no list', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const requests = { message: vi.fn(), refetch: vi.fn() };
    const store = new CloudLists(cloud.lists, say, t, {
      events: cloud.events,
      random: () => 0.5,
      requests
    });
    await store.load();
    const list = vi.spyOn(cloud.lists, 'list');
    store.watch(SEED.users.gm1.id);
    await later(COALESCE_MS);
    expect(requests.refetch).toHaveBeenCalledOnce();
    list.mockClear();
    cloud.request('player-token-1', [{ item: 'ci1', qty: 1 }]);
    await later(COALESCE_MS);
    expect(requests.message).toHaveBeenCalledWith('request', {
      list: SHOP,
      by: null,
      id: expect.any(String) as unknown
    });
    expect(list).not.toHaveBeenCalled();
  });
});

describe('an import', () => {
  const FILE: ImportList[] = [
    {
      name: 'Новая лавка',
      money_mode: 'coin',
      player_note: '',
      gm_note: '',
      entries: [
        {
          item_key: 'ci1',
          source: 'official',
          snapshot: null,
          quantity: 2,
          price_coins: 150,
          player_note: '',
          gm_note: ''
        }
      ]
    },
    { name: 'Пустой', money_mode: 'bag', player_note: '', gm_note: '', entries: [] }
  ];

  it('sends the buffer first, keeps the index drawn, and reads the imported lists', async () => {
    const { cloud, store, apply } = await loaded();
    const imp = vi.spyOn(cloud.lists, 'import');
    const made = store.create('Буфер');
    const rows = rowsOf(cloud, FILE);
    const statuses: string[] = [];
    const realList = cloud.lists.list.bind(cloud.lists);
    vi.spyOn(cloud.lists, 'list').mockImplementationOnce(() => {
      statuses.push(store.status);
      return realList();
    });
    expect(await store.import(rows)).toEqual({ ok: true });
    expect(apply.mock.invocationCallOrder[0]).toBeLessThan(
      imp.mock.invocationCallOrder[0] ?? 0
    );
    expect(statuses).toEqual(['ready']);
    expect(store.status).toBe('ready');
    expect(store.get(made.id)).toBeDefined();
    /* The import's re-read takes heads; the entries come with the list's own read. */
    expect(store.detailOf(rows[0]?.list.id ?? '')).toBe('absent');
    expect(await store.detail([rows[0]?.list.id ?? ''])).toBe(true);
    expect(store.get(rows[0]?.list.id ?? '')?.meta?.['ci1']).toEqual({ qty: 2, gold: 150 });
    expect(store.get(rows[1]?.list.id ?? '')?.ids).toEqual([]);
    expect(said).toEqual([]);
  });

  it('answers network for a call that clear() overtook, and keeps nothing', async () => {
    const { cloud, store } = await loaded();
    let open: () => void = () => undefined;
    const gate = new Promise<void>((r) => {
      open = r;
    });
    const real = cloud.lists.import.bind(cloud.lists);
    vi.spyOn(cloud.lists, 'import').mockImplementationOnce(async (rows) => {
      await gate;
      return real(rows);
    });
    const answer = store.import(rowsOf(cloud, FILE));
    await settle();
    store.clear();
    open();
    expect(await answer).toEqual({ ok: false, error: 'network' });
    expect(store.lists).toEqual([]);
  });

  it('answers ok for a lost answer whose lists the read finds', async () => {
    const { cloud, store } = await loaded();
    const real = cloud.lists.import.bind(cloud.lists);
    vi.spyOn(cloud.lists, 'import').mockImplementationOnce(async (rows) => {
      await real(rows);
      return { ok: false, error: 'network' };
    });
    const rows = rowsOf(cloud, FILE);
    expect(await store.import(rows)).toEqual({ ok: true });
    expect(store.get(rows[0]?.list.id ?? '')).toBeDefined();
  });

  it('answers network for a lost call that wrote nothing', async () => {
    const { cloud, store } = await loaded();
    vi.spyOn(cloud.lists, 'import').mockResolvedValueOnce({ ok: false, error: 'network' });
    const rows = rowsOf(cloud, FILE);
    expect(await store.import(rows)).toEqual({ ok: false, error: 'network' });
    expect(store.get(rows[0]?.list.id ?? '')).toBeUndefined();
  });

  it('passes a refusal on without a read', async () => {
    const { cloud, store } = await loaded({ limits: { lists: 3 } });
    const list = vi.spyOn(cloud.lists, 'list');
    expect(await store.import(rowsOf(cloud, FILE))).toMatchObject({
      ok: false,
      error: 'limit',
      key: 'lists_per_owner'
    });
    expect(list).not.toHaveBeenCalled();
    expect(store.lists).toHaveLength(3);
  });

  it('makes new ids on every call; the same rows sent twice carry the same ids', async () => {
    const { cloud, store } = await loaded();
    const a = rowsOf(cloud, FILE);
    const b = rowsOf(cloud, FILE);
    expect(a[0]?.list.id).not.toBe(b[0]?.list.id);
    expect(a[0]?.entries[0]?.id).not.toBe(b[0]?.entries[0]?.id);
    const imp = vi.spyOn(cloud.lists, 'import').mockResolvedValueOnce({
      ok: false,
      error: 'network'
    });
    await store.import(a);
    await store.import(a);
    expect(imp.mock.calls[1]?.[0]).toEqual(imp.mock.calls[0]?.[0]);
    expect(store.lists.filter((l) => l.name === 'Новая лавка')).toHaveLength(1);
  });
});

describe('a batch removal', () => {
  it('sends two removals made in one tick as one request', async () => {
    const { cloud, store, apply } = await loaded();
    store.remove(EMPTY);
    store.remove(TROPHIES);
    await quiet();
    expect(kinds(apply)).toEqual([['remove', 'remove']]);
    const read = await cloud.lists.list();
    expect(read.ok ? read.lists.map((l) => l.id) : null).toEqual([SHOP]);
  });

  it('draws a list the server kept again, with one toast, and keeps the other deleted', async () => {
    const { store, apply, real } = await loaded();
    /* The first removal lands; the server refuses the second. */
    apply.mockImplementationOnce(async (ops) => {
      await real(ops.slice(0, 1));
      return { ok: true, results: [{ ok: true }, { ok: false, error: 'refused' }] };
    });
    store.remove(EMPTY);
    store.remove(TROPHIES);
    expect(store.lists.map((l) => l.id)).toEqual([SHOP]);
    await quiet();
    expect(said).toEqual([{ msg: REFUSED_TEXT, error: true }]);
    expect(store.lists.map((l) => l.id)).toEqual([SHOP, TROPHIES]);
  });
});

describe('homebrew entries', () => {
  const GM2_LIST = uuid(201);
  const own = (keys: readonly string[]) => (key: string) =>
    entrySource(
      key,
      {
        ready: true,
        has: (k) => keys.includes(k),
        hidOf: (k) => (keys.includes(k) ? AXE_ID : null)
      },
      undefined
    );

  /* A store over `as`'s port of `cloud`, whose account holds the items of `held`. */
  async function resolved(
    as: string,
    sourceOf: (key: string) => EntrySource | null,
    held: readonly string[] = [],
    cloud: FakeCloud = fakeCloud(SEED, as)
  ) {
    const port = cloud.as(as);
    const items = vi.spyOn(port.lists, 'items');
    const store = new CloudLists(
      port.lists,
      say,
      t,
      {
        events: port.events,
        random: () => 0.5,
        homebrew: {
          message: () => undefined,
          refetch: () => undefined,
          has: (k) => held.includes(k)
        }
      },
      sourceOf
    );
    await store.load();
    await store.detail(store.lists.map((l) => l.id));
    await settle();
    const apply = vi.spyOn(port.lists, 'apply');
    return { cloud, port, store, apply, items };
  }

  /* The entries as the server holds them: the key, the source and the linked item. */
  async function written(repo: ListRepository, id: string) {
    const l = await serverList(repo, id);
    return l?.list_entries.map((e) => [e.item_key, e.source, e.hb_item]);
  }

  it("reads another account's linked item into `linked`, and no record for an own item", async () => {
    const gm2 = await resolved('gm2', own([]));
    expect(gm2.store.get(GM2_LIST)?.links).toEqual({ [AXE]: AXE_ID });
    expect(gm2.store.get(GM2_LIST)?.linked?.[AXE]).toMatchObject({
      id: AXE,
      hid: AXE_ID,
      src: 'homebrew',
      ru: 'Топор Тлеющих Углей'
    });
    expect(gm2.items.mock.calls).toEqual([[[AXE_ID]]]);
    const gm1 = await resolved('gm1', own([AXE]), [AXE]);
    expect(gm1.store.get(SHOP)?.links).toEqual({ [AXE]: AXE_ID });
    expect(gm1.store.get(SHOP)?.linked).toBeUndefined();
    expect(gm1.items).not.toHaveBeenCalled();
  });

  it('draws a linked item the read cannot fetch as a missing record, and fetches it on the next read', async () => {
    const cloud = fakeCloud(SEED, 'gm2');
    const port = cloud.as('gm2');
    const items = vi.spyOn(port.lists, 'items').mockResolvedValueOnce({ ok: false });
    const store = new CloudLists(port.lists, say, t);
    await store.load();
    await settle();
    expect(items).toHaveBeenCalledOnce();
    expect(store.get(GM2_LIST)?.linked).toBeUndefined();
    const kept = store.get(GM2_LIST);
    expect(kept?.ids).toContain(AXE);
    cloud.play(GM2_LIST, { name: 'Другое' });
    await store.refresh();
    await settle();
    expect(store.get(GM2_LIST)?.linked?.[AXE]).toMatchObject({ id: AXE, hid: AXE_ID });
    /* A failed read later keeps the records known. */
    items.mockResolvedValueOnce({ ok: false });
    const linked = store.get(GM2_LIST)?.linked;
    cloud.play(GM2_LIST, { name: 'Третье' });
    await store.refresh();
    await settle();
    expect(store.get(GM2_LIST)?.name).toBe('Третье');
    expect(store.get(GM2_LIST)?.linked?.[AXE]).toBe(linked?.[AXE]);
  });

  it('reads the linked items of every list in one call per read, 300 of them in one list', async () => {
    const cloud = fakeCloud(SEED, 'gm1', { limits: { items: 400, entries: 400 } });
    const base32 = (n: number): string =>
      Array.from({ length: 4 }, (_, i) =>
        'abcdefghijklmnopqrstuvwxyz234567'.charAt(Math.floor(n / 32 ** (3 - i)) % 32)
      ).join('');
    const made = Array.from({ length: 300 }, (_, i) => ({
      id: uuid(20000 + i),
      key: 'hb_linkedaaaaaa' + base32(i),
      book_id: null,
      content: { kind: 'item' as const, ru: 'Связь ' + String(i) }
    }));
    for (const row of made) expect((await cloud.homebrew.createItem(row)).ok).toBe(true);
    const gm2 = cloud.as('gm2');
    const list = uuid(21000);
    expect(
      await gm2.lists.apply([
        {
          op: 'create',
          list: { id: list, name: '300', money_mode: 'bag', player_note: '', gm_note: '' },
          entries: made.map((row, i) => ({
            id: uuid(22000 + i),
            item_key: row.key,
            source: 'homebrew' as const,
            hb_item: row.id,
            position: i,
            quantity: 1,
            price_coins: null,
            player_note: '',
            gm_note: ''
          }))
        }
      ])
    ).toMatchObject({ ok: true, results: [{ ok: true }] });
    const { store, items } = await resolved('gm2', own([]), [], cloud);
    expect(items).toHaveBeenCalledOnce();
    expect(items.mock.calls[0]?.[0]).toHaveLength(301);
    expect(Object.keys(store.get(list)?.linked ?? {})).toHaveLength(300);
  });

  it('writes an own item by its id, a catalog record as official, and leaves an unknown key out', async () => {
    const { port, store } = await resolved('gm1', own([AXE]), [AXE]);
    const other = 'hb_nobodysitemaaaaa';
    expect(store.add(EMPTY, [AXE, 'q2', other], () => true)).toEqual([AXE, 'q2']);
    expect(store.get(EMPTY)?.links).toEqual({ [AXE]: AXE_ID });
    await quiet();
    expect(await written(port.lists, EMPTY)).toEqual([
      [AXE, 'homebrew', AXE_ID],
      ['q2', 'official', null]
    ]);
  });

  it("writes a link to another account's item on a create, with its record at once", async () => {
    const gm2 = await resolved('gm2', own([]));
    const linked = gm2.store.get(GM2_LIST)?.linked?.[AXE];
    expect(linked).toBeDefined();
    const { port, store } = await resolved(
      'gm2',
      (key) =>
        entrySource(
          key,
          { ready: true, has: () => false, hidOf: () => null },
          key === AXE ? linked : undefined
        ),
      [],
      gm2.cloud
    );
    const l = store.create('Копия', { ids: [AXE, 'q1'] });
    expect(l.ids).toEqual([AXE, 'q1']);
    expect(l.links).toEqual({ [AXE]: AXE_ID });
    expect(l.linked?.[AXE]).toMatchObject({ id: AXE, hid: AXE_ID });
    await quiet();
    expect(await written(port.lists, l.id)).toEqual([
      [AXE, 'homebrew', AXE_ID],
      ['q1', 'official', null]
    ]);
  });

  it('reads a new link it has no record of at once', async () => {
    const CAP = 'hb_whispercapaaaaaa';
    const cap = { ...recordOf(CAP, { kind: 'item', ru: 'Шапка' }, null), hid: uuid(513) };
    const { store, items } = await resolved('gm2', (key) =>
      entrySource(
        key,
        { ready: true, has: () => false, hidOf: () => null },
        key === CAP ? cap : undefined
      )
    );
    items.mockClear();
    store.add(GM2_LIST, [CAP], () => true);
    await settle();
    expect(items).toHaveBeenCalledOnce();
    expect(store.get(GM2_LIST)?.linked?.[CAP]).toMatchObject({ id: CAP, hid: uuid(513) });
  });

  it('writes nothing for a homebrew key while the account items are not read', async () => {
    const { store, apply } = await resolved('gm1', (key) =>
      entrySource(key, { ready: false, has: () => true, hidOf: () => AXE_ID }, undefined)
    );
    expect(store.add(EMPTY, [AXE], () => true)).toEqual([]);
    await quiet();
    expect(apply).not.toHaveBeenCalled();
  });

  it("an undo of a link from the record's list menu links the same item", async () => {
    /* The resolver finds nothing now: the undo must not ask it. */
    const { port, store } = await resolved('gm2', () => null);
    const linked = store.get(GM2_LIST)?.linked?.[AXE];
    store.removeEntry(GM2_LIST, AXE);
    expect(store.get(GM2_LIST)?.links).toBeUndefined();
    expect(store.get(GM2_LIST)?.linked).toBeUndefined();
    store.restoreEntry(GM2_LIST, AXE, 1, {});
    expect(store.get(GM2_LIST)?.linked?.[AXE]).toBe(linked);
    await quiet();
    expect(await written(port.lists, GM2_LIST)).toEqual([
      ['q23', 'official', null],
      [AXE, 'homebrew', AXE_ID]
    ]);
  });

  it('an undo of an own link and of a catalog row writes each as it was', async () => {
    const { port, store } = await resolved('gm1', () => null, [AXE]);
    store.removeEntry(SHOP, AXE);
    store.removeEntry(SHOP, 'di11');
    store.restoreEntry(SHOP, 'di11', 8, {});
    store.restoreEntry(SHOP, AXE, 9, { gold: 800 });
    await quiet();
    expect((await written(port.lists, SHOP))?.slice(-2)).toEqual([
      ['di11', 'official', null],
      [AXE, 'homebrew', AXE_ID]
    ]);
    expect(said).toEqual([]);
  });

  it('takes the refused path for a link whose item was deleted meanwhile', async () => {
    const { port, store } = await resolved('gm1', own([AXE]), [AXE]);
    store.removeEntry(SHOP, AXE);
    await quiet();
    expect((await port.homebrew.removeItem(AXE_ID)).ok).toBe(true);
    store.restoreEntry(SHOP, AXE, 9, {});
    await quiet();
    expect(said).toEqual([{ msg: REFUSED_TEXT, error: true }]);
    expect(store.get(SHOP)?.ids).not.toContain(AXE);
  });

  it('relinks an entry in place to an item of another key, keeping its place, quantity, price, notes and mark', async () => {
    const { cloud, port, store, apply } = await resolved('gm2', () => null);
    const copy = uuid(9100);
    const COPY_KEY = 'hb_mycopyaxeaaaaaaa';
    expect(
      (
        await port.homebrew.createItem({
          id: copy,
          key: COPY_KEY,
          book_id: null,
          content: { kind: 'item', ru: 'Мой топор' }
        })
      ).ok
    ).toBe(true);
    store.setMeta(GM2_LIST, AXE, 'qty', 3);
    store.setMeta(GM2_LIST, AXE, 'gold', 40);
    store.setMeta(GM2_LIST, AXE, 'note', 'Игрокам');
    store.setMeta(GM2_LIST, AXE, 'hnote', 'Себе');
    store.setGmOnly(GM2_LIST, AXE, true);
    await quiet();
    const before = store.get(GM2_LIST);
    const at = before?.ids.indexOf(AXE) ?? -1;
    const meta = before?.meta?.[AXE];
    const rowId = before?.entryIds[AXE];
    apply.mockClear();
    expect(store.relinkAs(GM2_LIST, 'hb_nosuchitemaaaaaa', COPY_KEY, copy)).toBe(false);
    expect(store.relinkAs(GM2_LIST, AXE, COPY_KEY, copy)).toBe(true);
    const after = store.get(GM2_LIST);
    expect(after?.ids.indexOf(COPY_KEY)).toBe(at);
    expect(after?.ids).not.toContain(AXE);
    expect(after?.meta?.[COPY_KEY]).toEqual(meta);
    expect(after?.entryIds[COPY_KEY]).toBe(rowId);
    expect(after?.links).toEqual({ [COPY_KEY]: copy });
    await quiet();
    expect(kinds(apply).flat()).toEqual(['relink']);
    const row = (await serverList(cloud.as('gm2').lists, GM2_LIST))?.list_entries[at];
    expect(row).toMatchObject({
      id: rowId,
      item_key: COPY_KEY,
      hb_item: copy,
      quantity: 3,
      price_coins: 40,
      player_note: 'Игрокам',
      gm_note: 'Себе',
      gm_only: true
    });
    expect(said).toEqual([]);
  });

  it('relinks nothing onto a key another entry of the list holds', async () => {
    const { store } = await resolved('gm2', () => null);
    const other = store.get(GM2_LIST)?.ids.find((k) => k !== AXE);
    if (!other) throw new Error('one entry');
    expect(store.relinkAs(GM2_LIST, AXE, other, uuid(9100))).toBe(false);
  });

  it('forgets what it removed on a sign-out', async () => {
    const { store, apply } = await resolved('gm1', () => null);
    store.removeEntry(SHOP, AXE);
    await quiet();
    store.clear();
    await store.load();
    apply.mockClear();
    store.restoreEntry(SHOP, AXE, 9, {});
    await quiet();
    expect(apply).not.toHaveBeenCalled();
    expect(store.get(SHOP)?.ids).not.toContain(AXE);
  });
});

describe('the linked records in memory', () => {
  it('keeps the linked object through a note, a quantity and a rename, so a page keeps its index', async () => {
    const cloud = fakeCloud(SEED, 'gm2');
    const store = new CloudLists(cloud.lists, say, t);
    await store.load();
    await settle();
    const list = uuid(201);
    const linked = store.get(list)?.linked;
    expect(linked).toBeDefined();
    store.setMeta(list, 'q23', 'note', 'Под прилавком');
    store.setMeta(list, AXE, 'qty', 3);
    store.rename(list, 'Другое имя');
    expect(store.get(list)?.linked).toBe(linked);
  });
});

describe('a statement timeout', () => {
  it('halves a timed-out request at once, with no wait and no «Не сохранено»', async () => {
    const { cloud, store, apply, real } = await loaded({ limits: { lists: 300 } });
    cloud.setFault(true, { timeout: true });
    apply.mockImplementationOnce(async (ops) => {
      const r = await real(ops);
      cloud.setFault(false);
      return r;
    });
    for (let i = 0; i < 200; i++) store.create('Список ' + String(i));
    const seen: string[] = [];
    const watch = setInterval(() => {
      seen.push(store.sync);
    }, 1);
    await quiet();
    clearInterval(watch);
    expect(sizes(apply)).toEqual([200, 100, 100]);
    expect(seen).not.toContain('failed');
    expect(store.sync).toBe('saved');
    expect(said).toEqual([]);
    expect(store.lists).toHaveLength(203);
  });

  it('keeps the counted fault path for a lone timed-out write', async () => {
    const { cloud, store, apply } = await loaded();
    cloud.setFault(true, { timeout: true });
    store.rename(SHOP, 'x');
    await quiet();
    expect(sizes(apply)).toEqual([1]);
    expect(store.sync).toBe('failed');
    await later(RETRY_MS);
    expect(sizes(apply)).toEqual([1, 1]);
  });
});

describe('overlapping reads', () => {
  it('keeps the held list when a read answers it at a lower revision', async () => {
    const { cloud, store } = await loaded();
    const held = store.get(SHOP);
    const read = await cloud.lists.list();
    if (!read.ok) throw new Error('the read failed');
    const older = read.lists.map((l) =>
      l.id === SHOP
        ? { ...l, revision: 0, name: 'Старое', updated_at: '2020-01-01T00:00:00Z' }
        : l
    );
    vi.spyOn(cloud.lists, 'list').mockResolvedValueOnce({ ...read, lists: older });
    cloud.play(SHOP, { name: 'Новое' });
    await store.refresh();
    expect(store.get(SHOP)).toBe(held);
  });

  it('drops an older read that answers after a newer one', async () => {
    const { cloud, store } = await loaded();
    const stale = await cloud.lists.list();
    let release: () => void = () => undefined;
    vi.spyOn(cloud.lists, 'list').mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = () => {
            resolve(stale);
          };
        })
    );
    const older = store.refresh();
    await cloud.as('gm1').lists.apply([{ op: 'remove', id: TROPHIES }]);
    await store.refresh();
    expect(store.get(TROPHIES)).toBeUndefined();
    release();
    await older;
    await settle();
    expect(store.get(TROPHIES)).toBeUndefined();
  });
});
