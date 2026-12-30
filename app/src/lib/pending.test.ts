import { describe, expect, it } from 'vitest';
import { draftOf } from './homebrewForm.js';
import {
  addToListAction,
  HELD_OPS_MAX,
  printAction,
  readHeld,
  readPending
} from './pending.js';

const HID = '00000000-0000-4000-8000-000000000511';

const add = (over: Record<string, unknown> = {}) => ({
  do: 'addToList',
  key: 'sel',
  ids: ['ci1', 'q1'],
  ...over
});

describe('readPending', () => {
  it('reads every action', () => {
    expect(readPending({ do: 'saveList', extra: 1 })).toEqual({ do: 'saveList' });
    expect(readPending({ do: 'saveItem', hid: HID, extra: 1 })).toEqual({
      do: 'saveItem',
      hid: HID
    });
    expect(readPending({ do: 'saveItem', id: 'dve19' })).toEqual({
      do: 'saveItem',
      id: 'dve19'
    });
    expect(readPending(add({ picked: { ci1: 2 } }))).toEqual({
      do: 'addToList',
      key: 'sel',
      ids: ['ci1', 'q1'],
      picked: { ci1: 2 }
    });
    /* An older tab wrote a typed list name; it reads back without it and still reopens the menu. */
    expect(readPending(add({ name: 'Клад' }))).toEqual({
      do: 'addToList',
      key: 'sel',
      ids: ['ci1', 'q1']
    });
    expect(readPending(add({ picked: {} }))).toEqual({
      do: 'addToList',
      key: 'sel',
      ids: ['ci1', 'q1']
    });
  });

  it('refuses what this app never writes', () => {
    for (const bad of [
      null,
      'addToList',
      { do: 'deleteList' },
      add({ key: '' }),
      add({ key: 'a b' }),
      add({ key: 7 }),
      add({ ids: [] }),
      add({ ids: 'ci1' }),
      add({ ids: Array.from({ length: 181 }, (_, i) => 'q' + String(i)) }),
      add({ ids: ['ci1', 'ci1'] }),
      add({ ids: ['ci1', 'bad id'] }),
      add({ ids: ['ci1', 3] }),
      add({ picked: { ci1: 0 } }),
      add({ picked: { ci1: 100 } }),
      add({ picked: { ci1: 1.5 } }),
      add({ picked: { ci1: '2' } }),
      add({ picked: { w1: 2 } }),
      add({ picked: [2] }),
      add({ picked: null }),
      { do: 'saveItem' },
      { do: 'saveItem', hid: 'hb_emberaxeaaaaaaaa' },
      { do: 'saveItem', hid: HID + '0' },
      { do: 'saveItem', hid: 7 },
      { do: 'saveItem', id: 'bad id' },
      { do: 'saveItem', id: 'x'.repeat(65) },
      { do: 'saveItem', id: 7 },
      { do: 'saveItem', id: 'hb_emberaxeaaaaaaaa' },
      { do: 'saveItem', hid: HID, id: 'dve19' }
    ]) {
      expect(readPending(bad), JSON.stringify(bad)).toBeNull();
    }
    expect(
      readPending(add({ ids: Array.from({ length: 180 }, (_, i) => 'q' + String(i)) }))
    ).not.toBeNull();
  });
});

describe('the add-to-list action', () => {
  it('carries the narrowed counts of its own ids only, and reads back as it was written', () => {
    const bare = addToListAction('sel', ['ci1', 'cc21'], new Map([['q1', 3]]));
    expect(bare).toEqual({ do: 'addToList', key: 'sel', ids: ['ci1', 'cc21'] });
    const counted = addToListAction('sel', ['ci1', 'cc21'], new Map([['cc21', 2]]));
    expect(counted).toEqual({ ...bare, picked: { cc21: 2 } });
    expect(readPending(JSON.parse(JSON.stringify(counted)))).toEqual(counted);
  });
});

describe('the print action', () => {
  const ks = (n: number) => Array.from({ length: n }, (_, i) => ({ k: 'c' + String(i) }));
  const print = (over: Record<string, unknown> = {}) => ({
    do: 'print',
    entries: ks(1),
    ...over
  });

  it('reads 1 and 180 entries, with and without the count cut', () => {
    expect(readPending(print())).toEqual({ do: 'print', entries: [{ k: 'c0' }] });
    expect(readPending(print({ entries: ks(180) }))).toMatchObject({ do: 'print' });
    expect(readPending(print({ entries: [{ h: HID, q: 3 }], cut: 1 }))).toEqual({
      do: 'print',
      entries: [{ h: HID, q: 3 }],
      cut: 1
    });
    expect(readPending(print({ cut: 9999 }))).toMatchObject({ cut: 9999 });
  });

  it('refuses an action with no entry, past 180, a bad entry or a bad cut', () => {
    for (const bad of [
      print({ entries: [] }),
      print({ entries: ks(181) }),
      print({ entries: 'ci1' }),
      print({ entries: [{ k: 'ci1', q: 1 }] }),
      print({ cut: 0 }),
      print({ cut: -1 }),
      print({ cut: 1.5 }),
      print({ cut: 10000 }),
      print({ cut: '1' })
    ]) {
      expect(readPending(bad), JSON.stringify(bad)).toBeNull();
    }
  });

  it('copies each entry it reads', () => {
    const entries = [{ k: 'ci1' }];
    const read = readPending({ do: 'print', entries });
    expect(read && read.do === 'print' && read.entries[0]).not.toBe(entries[0]);
  });

  it('builds the action with the cut only over 0', () => {
    expect(printAction({ entries: [{ k: 'ci1' }], cut: 0 })).toEqual({
      do: 'print',
      entries: [{ k: 'ci1' }]
    });
    expect(printAction({ entries: [{ k: 'ci1' }], cut: 2 })).toEqual({
      do: 'print',
      entries: [{ k: 'ci1' }],
      cut: 2
    });
  });
});

describe('the draw action', () => {
  const ids = (n: number) => Array.from({ length: n }, (_, i) => 'q' + String(i));

  it('reads 1 to 50 catalog ids in their order', () => {
    expect(readPending({ do: 'addDraw', ids: ['w2', 'ci1'], extra: 1 })).toEqual({
      do: 'addDraw',
      ids: ['w2', 'ci1']
    });
    expect(readPending({ do: 'addDraw', ids: ids(50) })).toMatchObject({ do: 'addDraw' });
  });

  it('refuses no id, past 50, a repeat, a bad id and an own item', () => {
    for (const bad of [
      { do: 'addDraw' },
      { do: 'addDraw', ids: [] },
      { do: 'addDraw', ids: ids(51) },
      { do: 'addDraw', ids: 'ci1' },
      { do: 'addDraw', ids: ['ci1', 'ci1'] },
      { do: 'addDraw', ids: ['bad id'] },
      { do: 'addDraw', ids: [7] },
      { do: 'addDraw', ids: ['hb_emberaxeaaaaaaaa'] }
    ]) {
      expect(readPending(bad), JSON.stringify(bad)).toBeNull();
    }
  });
});

describe('readHeld', () => {
  const USER = '00000000-0000-4000-8000-000000000001';
  const LIST = '00000000-0000-4000-8000-000000000101';
  const OTHER = '00000000-0000-4000-8000-000000000102';
  const ENTRY = '00000000-0000-4000-8000-000000000201';
  const row = { id: LIST, name: 'Лавка', money_mode: 'coins', player_note: '', gm_note: '' };
  const ops = [
    { list: LIST, create: true, write: { op: 'create', list: row, entries: [] } },
    { key: 'list:name', list: LIST, write: { op: 'update', id: LIST, patch: { name: 'Б' } } },
    { list: LIST, write: { op: 'add', list_id: LIST, entries: [] } },
    { list: LIST, write: { op: 'update_entry', id: ENTRY, patch: { quantity: 2 } } },
    { list: LIST, write: { op: 'relink', id: ENTRY, hb_item: ENTRY } },
    { list: LIST, write: { op: 'remove_entries', ids: [ENTRY] } },
    { list: LIST, write: { op: 'reorder', list_id: LIST, ids: [ENTRY] } },
    { list: LIST, write: { op: 'remove', id: LIST } }
  ];
  const draft = { key: null, revision: null, draft: draftOf(null) };

  it('reads every op the buffer writes, and a draft', () => {
    expect(readHeld({ user: USER, ops })).toEqual({ user: USER, ops });
    expect(readHeld({ user: USER, ops: [], draft })).toEqual({ user: USER, ops: [], draft });
    const saved = { key: 'hb_emberaxeaaaaaaaa', revision: 3, draft: draftOf(null) };
    expect(readHeld({ user: USER, ops, draft: saved })?.draft).toEqual(saved);
  });

  it('refuses a bad user, a bad ops array, and nothing held', () => {
    for (const bad of [
      null,
      'x',
      [],
      { user: 'gm1', ops },
      { user: USER },
      { user: USER, ops: {} }
    ]) {
      expect(readHeld(bad)).toBeNull();
    }
    expect(readHeld({ user: USER, ops: [] })).toBeNull();
    const many = Array.from({ length: HELD_OPS_MAX + 1 }, () => ops[1]);
    expect(readHeld({ user: USER, ops: many })).toBeNull();
    expect(readHeld({ user: USER, ops: many.slice(1) })?.ops).toHaveLength(HELD_OPS_MAX);
  });

  it('drops the whole hold for one bad op', () => {
    const update = ops[1] as { key: string; list: string; write: Record<string, unknown> };
    for (const bad of [
      'op',
      { ...update, list: 'shop' },
      { ...update, key: 7 },
      { ...update, key: 'k'.repeat(201) },
      { ...update, create: 'yes' },
      { ...update, write: null },
      { ...update, write: { ...update.write, op: 'drop' } },
      /* Another list's id, or a non-UUID id. */
      { ...update, write: { ...update.write, id: OTHER } },
      { ...update, write: { op: 'update_entry', id: 'e1', patch: {} } },
      { list: LIST, write: { op: 'create', list: { ...row, id: OTHER }, entries: [] } },
      { list: LIST, write: { op: 'create', entries: [] } },
      { list: LIST, write: { op: 'add', list_id: OTHER, entries: [] } },
      { list: LIST, write: { op: 'reorder', list_id: LIST, ids: [ENTRY, 'e2'] } },
      { list: LIST, write: { op: 'remove_entries', ids: 'e1' } },
      { list: LIST, write: { op: 'remove', id: OTHER } }
    ]) {
      expect(readHeld({ user: USER, ops: [...ops, bad] }), JSON.stringify(bad)).toBeNull();
    }
  });

  it('drops a bad draft and keeps the ops', () => {
    for (const bad of [
      'draft',
      { ...draft, key: 'ci1' },
      { ...draft, revision: -1 },
      { ...draft, revision: 1.5 },
      { ...draft, draft: { ...draftOf(null), kind: 'spell' } }
    ]) {
      expect(readHeld({ user: USER, ops, draft: bad })).toEqual({ user: USER, ops });
    }
  });
});
