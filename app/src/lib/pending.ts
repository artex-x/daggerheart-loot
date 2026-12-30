/* What a sign-in prompt remembers: the page to come back to, the action
 * to finish there, and the edits a session end held. It crosses the provider redirect in `dhloot.auth.return`
 * (docs/specs/STATE.md), so it is read back as untrusted data.
 * Pure module. docs/specs/FEATURES.md, "Account". */

import { LIST_OPS, type HeldOp } from './cloudLists.js';
import { isHomebrewKey } from './homebrew.js';
import { readDraft, type ItemDraft } from './homebrewForm.js';
import { printEntriesValid, type PrintSetEntry } from './printSet.js';

/** An action a signed-out reader started and a sign-in finishes: reopen the add-to-list
 *  menu of `key` with `ids` ticked (and their taken counts); save the open share link's list
 *  (`#/s/` only); save a copy of the homebrew item `hid` or of the catalog record `id`
 *  («Сохранить себе»); make a print set of `entries` (`print`; `cut` counts the records
 *  past the 180-card cap); or show the «Вся база» draw `ids` again and open its add sheet
 *  (`addDraw`). */
export type PendingAction =
  | {
      do: 'addToList';
      key: string;
      ids: string[];
      picked?: Record<string, number>;
    }
  | { do: 'saveList' }
  | { do: 'saveItem'; hid: string }
  | { do: 'saveItem'; id: string }
  | { do: 'print'; entries: PrintSetEntry[]; cut?: number }
  | { do: 'addDraw'; ids: string[] };

/** The open editor's draft a session end keeps: the item's key (null for a new item), the
 *  revision the draft was loaded at, and the form's values. */
export interface HeldDraft {
  key: string | null;
  revision: number | null;
  draft: ItemDraft;
}

/** What a session this tab did not end leaves unsent for `user`: the account's buffered
 *  list writes in order, and the editor's draft (docs/specs/STATE.md, "Memory"). */
export interface HeldEdits {
  user: string;
  ops: HeldOp[];
  draft?: HeldDraft;
}

/** Where a sign-in returns to, what it finishes there, and the edits it sends. */
export interface SignInAfter {
  hash: string;
  action?: PendingAction;
  held?: HeldEdits;
}

/** The most held writes a record carries: far past one session's edits. */
export const HELD_OPS_MAX = 5000;
const HELD_KEY_MAX = 200;

const KEY = /^[\w-]{1,64}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ID = /^[A-Za-z0-9_-]{1,64}$/;
/** The most rows a page can tick: a table's whole body. */
const IDS_MAX = 180;
const QTY_MAX = 99;
/** The most records a print press cuts: past this the action is not one this app writes. */
const CUT_MAX = 9999;
/** The most records one draw shows: five type counters of ten. */
const DRAW_MAX = 50;

/** Returns the print action a signed-out press leaves, with `cut` only when over 0. */
export function printAction({ entries, cut }: { entries: PrintSetEntry[]; cut: number }): {
  do: 'print';
  entries: PrintSetEntry[];
  cut?: number;
} {
  return cut > 0 ? { do: 'print', entries, cut } : { do: 'print', entries };
}

/** Returns the action a signed-out press of «В список» leaves: the opener's `key`, the ids
 *  and the taken counts that were narrowed. */
export function addToListAction(
  key: string,
  ids: readonly string[],
  picked: ReadonlyMap<string, number>
): PendingAction {
  const counts = Object.fromEntries(
    ids.flatMap((id) => {
      const n = picked.get(id);
      return n === undefined ? [] : [[id, n]];
    })
  );
  return {
    do: 'addToList',
    key,
    ids: [...ids],
    ...(Object.keys(counts).length ? { picked: counts } : {})
  };
}

function readPrintAction(r: Record<string, unknown>): PendingAction | null {
  const { entries, cut } = r;
  if (!printEntriesValid(entries)) return null;
  if (cut !== undefined) {
    if (typeof cut !== 'number' || !Number.isInteger(cut) || cut < 1 || cut > CUT_MAX) {
      return null;
    }
  }
  return printAction({ entries: entries.map((e) => ({ ...e })), cut: cut ?? 0 });
}

function readPicked(v: unknown, ids: readonly string[]): Record<string, number> | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const out: Record<string, number> = {};
  for (const [id, n] of Object.entries(v)) {
    if (!ids.includes(id)) return null;
    if (typeof n !== 'number' || !Number.isInteger(n) || n < 1 || n > QTY_MAX) return null;
    out[id] = n;
  }
  return out;
}

const isUuid = (v: unknown): v is string => typeof v === 'string' && UUID.test(v);
const isObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);

/* Whether the list id a write carries is `list`; a write that names entries only carries
   none. */
function carriesList(op: string, write: Record<string, unknown>, list: string): boolean {
  switch (op) {
    case 'create': {
      const row = write['list'];
      return isObject(row) && row['id'] === list;
    }
    case 'update':
    case 'remove':
      return write['id'] === list;
    case 'add':
    case 'reorder':
      return write['list_id'] === list;
    default:
      return true;
  }
}

/* The list id an op carries must be its item's `list`; an `id` or an `ids` member must be a
   UUID. `update_entry`, `relink` and `remove_entries` carry no list id: their `id` is an
   entry's. The server checks the rest under the same user's row level security. */
function readHeldOp(v: unknown): HeldOp | null {
  if (!isObject(v)) return null;
  const { key, list, create, write } = v;
  if (!isUuid(list)) return null;
  if (key !== undefined && (typeof key !== 'string' || key.length > HELD_KEY_MAX)) return null;
  if (create !== undefined && typeof create !== 'boolean') return null;
  if (!isObject(write)) return null;
  const op = write['op'];
  if (typeof op !== 'string' || !(LIST_OPS as readonly string[]).includes(op)) return null;
  const { id, ids } = write;
  if (id !== undefined && !isUuid(id)) return null;
  if (ids !== undefined && (!Array.isArray(ids) || !ids.every(isUuid))) return null;
  if (!carriesList(op, write, list)) return null;
  return {
    ...(key !== undefined ? { key } : {}),
    list,
    ...(create !== undefined ? { create } : {}),
    write: write as unknown as HeldOp['write']
  };
}

function readHeldDraft(v: unknown): HeldDraft | null {
  if (!isObject(v)) return null;
  const { key, revision, draft } = v;
  if (key !== null && (typeof key !== 'string' || !isHomebrewKey(key))) return null;
  if (
    revision !== null &&
    (typeof revision !== 'number' || !Number.isInteger(revision) || revision < 0)
  ) {
    return null;
  }
  const d = readDraft(draft);
  return d ? { key, revision, draft: d } : null;
}

/** Returns the held edits `v` describes, or null when its user, its ops or any one op is not
 *  what this app writes, or when it holds nothing. A bad draft costs the draft alone. */
export function readHeld(v: unknown): HeldEdits | null {
  if (!isObject(v)) return null;
  const { user, ops, draft } = v;
  if (!isUuid(user)) return null;
  if (!Array.isArray(ops) || ops.length > HELD_OPS_MAX) return null;
  const read: HeldOp[] = [];
  for (const o of ops) {
    const op = readHeldOp(o);
    if (!op) return null;
    read.push(op);
  }
  const d = draft === undefined ? null : readHeldDraft(draft);
  if (!read.length && !d) return null;
  return { user, ops: read, ...(d ? { draft: d } : {}) };
}

/** Returns the action `v` describes, or null when any part of it is not one this app
 *  writes. */
export function readPending(v: unknown): PendingAction | null {
  if (!v || typeof v !== 'object') return null;
  const r = v as Record<string, unknown>;
  if (r['do'] === 'saveList') return { do: 'saveList' };
  if (r['do'] === 'print') return readPrintAction(r);
  if (r['do'] === 'addDraw') {
    const { ids } = r;
    if (!Array.isArray(ids) || ids.length < 1 || ids.length > DRAW_MAX) return null;
    const catalog = (id: unknown): id is string =>
      typeof id === 'string' && ID.test(id) && !isHomebrewKey(id);
    if (!ids.every(catalog) || new Set(ids).size !== ids.length) return null;
    return { do: 'addDraw', ids: [...ids] };
  }
  if (r['do'] === 'saveItem') {
    const { hid, id } = r;
    if (hid !== undefined && id !== undefined) return null;
    if (hid !== undefined) {
      return typeof hid === 'string' && UUID.test(hid) ? { do: 'saveItem', hid } : null;
    }
    return typeof id === 'string' && ID.test(id) && !isHomebrewKey(id)
      ? { do: 'saveItem', id }
      : null;
  }
  if (r['do'] !== 'addToList') return null;
  const { key, ids, picked } = r;
  if (typeof key !== 'string' || !KEY.test(key)) return null;
  if (!Array.isArray(ids) || ids.length < 1 || ids.length > IDS_MAX) return null;
  if (!ids.every((id): id is string => typeof id === 'string' && ID.test(id))) return null;
  if (new Set(ids).size !== ids.length) return null;
  const action: PendingAction = { do: 'addToList', key, ids: [...ids] };
  if (picked !== undefined) {
    const counts = readPicked(picked, ids);
    if (!counts) return null;
    if (Object.keys(counts).length) action.picked = counts;
  }
  return action;
}
