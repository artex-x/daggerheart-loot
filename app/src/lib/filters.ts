/* Facet filtering: parsing and building the `f_` segment, and the predicate.
 *
 * The grammar is frozen: docs/specs/ROUTES.md, "Filter grammar", and
 * docs/specs/CONTRACTS.md item 1. The group names are part of that contract, and
 * not as a formality: a group a table does not offer is skipped silently, the
 * table stays whole, and a typo in the documentation looks like a working link.
 * That is exactly how `rg` and `bu` survived in llms.txt until Phase 0.
 *
 * Pure module: no DOM, no data. Which values a facet can take is the caller's
 * business - only the group names and their order live here. */

import type { FacetRow } from './facets.js';
import type { EquipKind, TableId } from './types.js';

/** What is picked: group -> values. An empty group means "any". */
export type FilterState = Record<string, string[]>;

/* Order matters: groups are written to the address in it, and the panel is
   drawn in it. */
const EQ_COMMON = ['tier', 'src'] as const;
const EQ_LINE = ['line'] as const;

export const EQ_GROUPS: Record<EquipKind, readonly string[]> = {
  weapon: [...EQ_COMMON, 'cls', 'trait', 'range', 'burden', ...EQ_LINE],
  /* Every secondary weapon in both books is one-handed - nothing to sort by */
  secondary: [...EQ_COMMON, 'cls', 'trait', 'range', ...EQ_LINE],
  /* Armor has no class, trait, range or burden */
  armor: [...EQ_COMMON, ...EQ_LINE]
};

export const EQ_TABLE: Record<string, EquipKind> = {
  eq_weapon: 'weapon',
  eq_secondary: 'secondary',
  eq_armor: 'armor'
};

/* Plain tables have fewer groups. `kind` exists only where there really is more
   than one kind: on core_item the kind *is* the table. */
const PLAIN_GROUPS: Partial<Record<TableId, readonly string[]>> = {
  wondrous: ['kind'],
  dread: ['kind'],
  dv: ['kind'],
  arazo: ['kind'],
  mwt: ['kind', 'realm'],
  ph: ['kind', 'vol'],
  lr: ['kind'],
  vh: ['kind'],
  fa: ['kind'],
  ff: ['family'],
  mt: ['kind'],
  gb: ['kind'],
  bw: ['kind'],
  voa: ['kind', 'tier'],
  other_frames: ['kind', 'frame'],
  community: ['comm'],
  homebrew: ['kind', 'src', 'sect']
};

/** The groups of a share link's filter, in address order (docs/specs/ROUTES.md,
 *  "Filter grammar"). A list mixes the gear the equipment tables split, so its
 *  `kind` names `weapon`, `secondary` and `armor` where a table names `equip`. */
export const LIST_GROUPS: readonly string[] = [
  'kind',
  'src',
  'tier',
  'cls',
  'trait',
  'range',
  'burden',
  'line'
];

/** The retired values of the `tier` group on a share link and on the equipment tables: an old
 *  link that holds one opens as if it did not (docs/specs/ROUTES.md, "Filter grammar"). */
export const RETIRED_RANKS: FilterState = { tier: ['A', 'C'] };

/** Returns the retired values of a table's groups; `voa` has none, its `tier` group names the
 *  sections of the book. */
export function retiredFor(table: TableId): FilterState {
  return EQ_TABLE[table] ? RETIRED_RANKS : {};
}

/** The groups a table offers, in the order they are written to the address. */
export function groupsFor(table: TableId): readonly string[] {
  const kind = EQ_TABLE[table];
  if (kind) return EQ_GROUPS[kind];
  return PLAIN_GROUPS[table] ?? [];
}

/* ---------- the address ---------- */

/**
 * Parses `f_tier-1-2.cls-mag`.
 *
 * The older group separator - an underscore - is read only where it can still
 * be the right reading: when there is no dot and every piece's head names a
 * group the table offers. `frame-beast_feast` fails that test, and rightly so:
 * the underscore there belongs to the value. Values like it are why the
 * separator became a dot. `frame-beast_feast-colossus` fails it for a sharper
 * reason - it splits into `frame-beast` and `feast-colossus`, and both "look
 * like a group" if all the heuristic checks is the shape; `feast` is nobody's
 * group, so the heuristic must ask `groups` instead.
 *
 * A value `retired` names is dropped, and its group when nothing else is left.
 */
export function decodeFilter(
  segment: string,
  groups: readonly string[],
  retired: FilterState = {}
): FilterState {
  const out: FilterState = {};
  if (!segment.startsWith('f_')) return out;
  const body = segment.slice(2);
  if (!body) return out;

  const legacy =
    !body.includes('.') &&
    body.split('_').every((g) => {
      const i = g.indexOf('-');
      return i > 0 && groups.includes(g.slice(0, i));
    });
  for (const group of legacy ? body.split('_') : body.split('.')) {
    const parts = group.split('-');
    const name = parts.shift();
    if (!name) continue;
    /* The name comes from the address: `constructor` must not reach an inherited member */
    const gone = Object.hasOwn(retired, name) ? retired[name] : undefined;
    const kept = parts.filter((v) => !gone?.includes(v));
    if (!kept.length) continue;
    /* A repeat in the link means nothing: a value is either picked or not */
    out[name] = [...new Set(kept)];
  }
  return out;
}

/**
 * Builds the segment back. Only groups this table offers are written, and only
 * non-empty ones: an untouched filter leaves the link short.
 */
export function encodeFilter(state: FilterState, groups: readonly string[]): string {
  const parts = groups
    .map((g) => {
      const on = state[g];
      return on?.length ? g + '-' + on.join('-') : '';
    })
    .filter(Boolean);
  return parts.length ? 'f_' + parts.join('.') : '';
}

/* ---------- selection ---------- */

/** An empty group means "any", so an untouched filter narrows nothing. */
export function groupIsAny(state: FilterState, group: string): boolean {
  return !state[group]?.length;
}

/** Values inside one group are OR'd. A record that answers with more than one
 *  value (a burden of `'any'` answers `'1'` and `'2'` at once) hits the group
 *  if any of them does. */
export function groupHits(
  state: FilterState,
  group: string,
  value: string | readonly string[]
): boolean {
  if (groupIsAny(state, group)) return true;
  const selected = state[group] ?? [];
  const values = typeof value === 'string' ? [value] : value;
  return values.some((v) => selected.includes(v));
}

/**
 * Groups narrow each other.
 *
 * Only the groups the table offers are checked: a value carried in by a link for
 * a facet this table does not have must not empty the page.
 */
export function passes(
  state: FilterState,
  groups: readonly string[],
  valueOf: (group: string) => string | readonly string[]
): boolean {
  return groups.every((g) => groupHits(state, g, valueOf(g)));
}

/** How many values are actually picked - for the button label and for "reset". */
export function chosenCount(state: FilterState, groups: readonly string[]): number {
  return groups.reduce((n, g) => n + (state[g]?.length ?? 0), 0);
}

/** One picked value, named as the reader sees it. */
export interface Chosen {
  group: string;
  value: string;
  label: string;
}

/**
 * Returns everything picked, in the order the rows are drawn - `fChosen` in app.js.
 * A bare number takes its row's name («Ранг 1»). The test is on the value's label,
 * not the value: the burden row's values are `1` and `2`, but its labels are words.
 */
export function chosenLabels(rows: readonly FacetRow[], picked: FilterState): Chosen[] {
  return rows.flatMap((row) =>
    row.values
      .filter((v) => picked[row.group]?.includes(v.value))
      .map((v) => ({
        group: row.group,
        value: v.value,
        label: /^\d+$/.test(v.label) ? row.label + ' ' + v.label : v.label
      }))
  );
}

/** Returns the picks that are in force: a picked value no row offers is dropped, and
 *  each group keeps its row's order (docs/specs/ROUTES.md, "Filter grammar"). */
export function inForceOf(rows: readonly FacetRow[], picked: FilterState): FilterState {
  const out: FilterState = {};
  for (const row of rows) {
    const on = picked[row.group] ?? [];
    const kept = row.values.map((v) => v.value).filter((v) => on.includes(v));
    if (kept.length) out[row.group] = kept;
  }
  return out;
}

/** Returns `state` with `value` of `group` picked, or dropped when it was picked; the
 *  group keeps its row's order. */
export function toggledFilter(
  rows: readonly FacetRow[],
  state: FilterState,
  group: string,
  value: string
): FilterState {
  const order = rows.find((r) => r.group === group)?.values.map((v) => v.value) ?? [];
  const current = state[group] ?? [];
  const next = current.includes(value)
    ? current.filter((v) => v !== value)
    : order.filter((v) => current.includes(v) || v === value);
  return { ...state, [group]: next };
}
