/* The whole-catalog roll («Вся база», docs/specs/FEATURES.md, "Rolling"): the pools by
 * type, tier and source, the draw with no record and no upgrade line twice, and the reroll
 * of one card. Every caller builds its pools from entries, so the app's own items and a
 * stored projection go through the same rules.
 *
 * Pure module: no DOM, no data beyond what is handed in. */

import { RARITY_TIERS } from './alt.js';
import { srcOf, type Index } from './data.js';
import { BOOK_SRC } from './facets.js';
import { FRAME_ORDER, type FrameId } from './frames.js';
import { isHomebrewKey, isHomebrewRecord } from './homebrew.js';
import type { Rarity } from './money.js';
import type { Random } from './roll.js';
import type { Record_ } from './types.js';

/** The five types a draw counts, in the order the results show them. */
export const DRAW_TYPES = ['weapon', 'secondary', 'armor', 'item', 'consumable'] as const;
export type DrawType = (typeof DRAW_TYPES)[number];

/** The values of the tier row: the four tiers, artifacts and cursed objects. */
export const DRAW_TIERS = ['1', '2', '3', '4', 'A', 'C'] as const;
export type DrawTier = (typeof DRAW_TIERS)[number];

/** The «Книги» row: the books in book order, then the community items. */
export const DRAW_BOOKS: readonly string[] = [...BOOK_SRC, 'community'];

/** The most records one counter draws. */
export const DRAW_CAP = 10;

/** One record of the pool: its type, its tiers by the tier rule, its source (a frame's id
 *  for frame gear, `own` for an own item) and its upgrade line, 0 for none. */
export interface DrawEntry {
  id: string;
  type: DrawType;
  tiers: readonly DrawTier[];
  src: string;
  line: string | 0;
  /** The row id of an own item. */
  hid?: string;
}

/** What narrows the pools: no tier means every record, no book every book, no frame none.
 *  A record with no tier fits every tier from 1 to 4. */
export interface DrawChoice {
  tiers: readonly DrawTier[];
  books: readonly string[];
  frames: readonly FrameId[];
}

/** One unit of a draw: a record, or the records of one upgrade line at the picked tiers. */
export interface PoolEntry {
  key: string;
  ids: readonly string[];
}

export interface DrawPools {
  byType: Readonly<Record<DrawType, readonly PoolEntry[]>>;
  /** The unit key of every entry handed in, kept or not: an excluded record removes its
   *  whole unit. */
  keyOf: ReadonlyMap<string, string>;
}

/** The minimal record an own entry reads: `recordOf`'s fields that the draw needs. */
export type OwnRecord = Pick<Record_, 'id' | 'kind' | 'tier' | 'eq'> & { hid?: string };

const FRAMES: readonly string[] = FRAME_ORDER;

const typeOf = (it: Pick<Record_, 'kind' | 'eq'>): DrawType =>
  it.eq ? it.eq.t : it.kind === 'consumable' ? 'consumable' : 'item';

/** Returns a record's tiers: the book tier where printed (`eq.tier`, else `tier`), else the
 *  alternate tables' advice for its rarity: the alternate tables' own rarity, else the
 *  rarity the book prints (`print_rarity`); else none. */
export function tierSet(
  it: Pick<Record_, 'eq' | 'tier' | 'print_rarity'>,
  rarity?: Rarity
): DrawTier[] {
  const printed = it.eq ? it.eq.tier : it.tier;
  if (printed !== undefined) return [String(printed) as DrawTier];
  const r = rarity ?? it.print_rarity;
  return r ? ((RARITY_TIERS[r].match(/\d/g) ?? []) as DrawTier[]) : [];
}

/** Returns one entry per catalog record of the pool: the equipment of `allEquip` and the
 *  plain records of the tables, with no starting inventory and no own item. */
export function catalogEntries(index: Index): DrawEntry[] {
  const starting = new Set(index.rows.get('starting') ?? []);
  const seen = new Set<string>();
  const out: DrawEntry[] = [];
  const add = (it: Record_): void => {
    if (seen.has(it.id) || starting.has(it) || isHomebrewRecord(it)) return;
    seen.add(it.id);
    out.push({
      id: it.id,
      type: typeOf(it),
      tiers: tierSet(it, index.rarityOf(it.id)),
      src: srcOf(it),
      line: it.eq?.line ? it.eq.line : 0
    });
  };
  for (const it of index.allEquip) add(it);
  for (const [table, rows] of index.rows) {
    if (table === 'homebrew' || table === 'starting') continue;
    for (const it of rows) if (!it.eq) add(it);
  }
  return out;
}

/** Returns one entry per own record, its tier by its author. An own line joins only the own
 *  records that name the same own key; a catalog line id on an own item is ignored. */
export function ownEntries(records: readonly OwnRecord[]): DrawEntry[] {
  return records.map((it) => {
    const line = it.eq?.line;
    const entry: DrawEntry = {
      id: it.id,
      type: typeOf(it),
      tiers: tierSet(it),
      src: 'own',
      line: line && isHomebrewKey(line) ? line : 0
    };
    if (it.hid !== undefined) entry.hid = it.hid;
    return entry;
  });
}

/* A record with no tier fits every tier from 1 to 4, never artifacts or cursed objects. */
const ANY_TIER: readonly DrawTier[] = DRAW_TIERS.slice(0, 4);

function keeps(e: DrawEntry, choice: DrawChoice): boolean {
  const tiers = e.tiers.length ? e.tiers : ANY_TIER;
  if (choice.tiers.length && !tiers.some((t) => choice.tiers.includes(t))) return false;
  if (e.src === 'own') return true;
  if (FRAMES.includes(e.src)) return (choice.frames as readonly string[]).includes(e.src);
  return !choice.books.length || choice.books.includes(e.src);
}

const keyOfEntry = (e: DrawEntry): string => (e.line === 0 ? e.id : 'line:' + e.line);

/** Returns the pools of `choice` by type: an upgrade line is one unit that holds its
 *  records at the picked tiers. */
export function catalogPools(entries: readonly DrawEntry[], choice: DrawChoice): DrawPools {
  const keyOf = new Map<string, string>();
  const units = new Map<string, { type: DrawType; ids: string[] }>();
  for (const e of entries) {
    const key = keyOfEntry(e);
    keyOf.set(e.id, key);
    if (!keeps(e, choice)) continue;
    const unit = units.get(key);
    if (unit) unit.ids.push(e.id);
    else units.set(key, { type: e.type, ids: [e.id] });
  }
  const byType: Record<DrawType, PoolEntry[]> = {
    weapon: [],
    secondary: [],
    armor: [],
    item: [],
    consumable: []
  };
  for (const [key, u] of units) byType[u.type].push({ key, ids: u.ids });
  return { byType, keyOf };
}

/** Returns a count kept in 0-`DRAW_CAP`, at most `pool` and at least `min` where the pool
 *  holds that many. */
export function clampCount(n: number, pool: number, min = 0): number {
  return Math.max(0, Math.min(Math.max(n, min), DRAW_CAP, pool));
}

const at = (n: number, random: Random): number => Math.min(n - 1, Math.floor(random() * n));

function takenKeys(pools: DrawPools, ids: readonly string[]): Set<string> {
  return new Set(ids.map((id) => pools.keyOf.get(id) ?? id));
}

/* Draws up to `n` units of `from` that `taken` does not hold, one record of each. */
function drawFrom(
  from: readonly PoolEntry[],
  n: number,
  random: Random,
  taken: Set<string>
): string[] {
  const out: string[] = [];
  let left = from.filter((u) => !taken.has(u.key));
  for (let i = 0; i < n && left.length; i++) {
    const unit = left[at(left.length, random)];
    if (!unit) break;
    taken.add(unit.key);
    left = left.filter((u) => u !== unit);
    const id = unit.ids[at(unit.ids.length, random)];
    if (id !== undefined) out.push(id);
  }
  return out;
}

const typeRank = (pools: DrawPools): Map<string, number> => {
  const rank = new Map<string, number>();
  DRAW_TYPES.forEach((t, i) => {
    for (const u of pools.byType[t]) for (const id of u.ids) rank.set(id, i);
  });
  return rank;
};

/** Returns `n` records from every type at once, none of a unit that `exclude` holds, in
 *  type order and in draw order within a type. */
export function drawAny(
  pools: DrawPools,
  n: number,
  random: Random,
  exclude: readonly string[] = []
): string[] {
  const all = DRAW_TYPES.flatMap((t) => pools.byType[t]);
  const ids = drawFrom(all, n, random, takenKeys(pools, exclude));
  const rank = typeRank(pools);
  return ids
    .map((id, i) => ({ id, i, r: rank.get(id) ?? 0 }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map((x) => x.id);
}

/** Returns `counts[type]` records of each type, none of a unit that `exclude` holds, in
 *  type order. */
export function drawByType(
  pools: DrawPools,
  counts: Readonly<Partial<Record<DrawType, number>>>,
  random: Random,
  exclude: readonly string[] = []
): string[] {
  const taken = takenKeys(pools, exclude);
  return DRAW_TYPES.flatMap((t) => drawFrom(pools.byType[t], counts[t] ?? 0, random, taken));
}

/** Returns one record of `type` whose unit holds no record of `onScreen`, or null when the
 *  pool has none left. */
export function rerollOne(
  pools: DrawPools,
  type: DrawType,
  onScreen: readonly string[],
  random: Random
): string | null {
  return drawFrom(pools.byType[type], 1, random, takenKeys(pools, onScreen))[0] ?? null;
}
