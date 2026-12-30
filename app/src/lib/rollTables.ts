/* Which table and which rows each roll section rolls over.
 *
 * Moved out of `App.svelte` on its second use: the app's panels and the read API's service
 * (`preview/api/service.mjs`) both take a roll's rows from `rowsOf`, so the pool the API
 * rolls over is the pool the app draws (docs/specs/FEATURES.md, "Rolling").
 *
 * Pure module: no DOM, no data. */

import type { Index } from './data.js';
import type { Dict } from './dict.js';
import {
  communityGroup,
  communityParts,
  sectionGroup,
  sectionParts,
  voaGroup,
  voaParts
} from './sections.js';
import type { Part } from './sections.js';
import type { Lang, Record_, Section } from './types.js';

/** The eighteen sections that roll. */
export type RollSection = Extract<Section, `roll/${string}`>;

/** How a roll section rolls: `std` (Nd12 over two books), `alt` (two dice over a rarity),
 *  `table` (one number over a whole table), `part` (one number inside a chosen part of a
 *  book) or `set` (a draw of several records over the whole catalog, `catalogRoll.ts`). */
export type RollMode = 'std' | 'alt' | 'table' | 'part' | 'set';

export const ROLL_MODES: Record<RollSection, RollMode> = {
  'roll/std': 'std',
  'roll/alt': 'alt',
  'roll/catalog': 'set',
  'roll/wondrous': 'table',
  'roll/dread': 'table',
  'roll/voa': 'part',
  'roll/dv': 'table',
  'roll/arazo': 'table',
  'roll/community': 'part',
  'roll/mwt': 'part',
  'roll/ph': 'table',
  'roll/lr': 'table',
  'roll/vh': 'table',
  'roll/fa': 'table',
  'roll/ff': 'part',
  'roll/mt': 'table',
  'roll/gb': 'table',
  'roll/bw': 'table'
};

/* The sections that roll a single number over a whole table. Vault of Ages,
   Communities, Many Worlds Tavern and Formidable Flasks roll one number too, but inside a
   part of their book, so `PICKER_ROLL` names the part and its rows for one shared panel. Core rules
   and the alternate tables roll several cards at once, and the alternate tables roll
   two dice, so both have panels of their own. */
export const ROLL_TABLE: Partial<Record<Section, { table: string }>> = {
  'roll/wondrous': { table: 'wondrous' },
  'roll/dread': { table: 'dread' },
  'roll/dv': { table: 'dv' },
  'roll/arazo': { table: 'arazo' },
  'roll/ph': { table: 'ph' },
  'roll/lr': { table: 'lr' },
  'roll/vh': { table: 'vh' },
  'roll/fa': { table: 'fa' },
  'roll/mt': { table: 'mt' },
  'roll/gb': { table: 'gb' },
  'roll/bw': { table: 'bw' }
};

export interface PickerRoll {
  section: 'voa' | 'community' | 'mwt' | 'ff';
  label: keyof Dict;
  parts: (t: Dict, lang: Lang, index: Index | null) => Part[];
  rows: (index: Index, id: string) => readonly Record_[];
}

export const PICKER_ROLL: Partial<Record<Section, PickerRoll>> = {
  'roll/voa': {
    section: 'voa',
    label: 'voaSection',
    parts: (t) => voaParts(t),
    rows: voaGroup
  },
  'roll/community': {
    section: 'community',
    label: 'communityLabel',
    parts: (_t, lang, index) => communityParts(index, lang),
    rows: communityGroup
  },
  'roll/mwt': {
    section: 'mwt',
    label: 'realmLabel',
    parts: (_t, lang) => sectionParts('mwt', lang),
    rows: (index, id) => sectionGroup(index, 'mwt', id)
  },
  'roll/ff': {
    section: 'ff',
    label: 'familyLabel',
    parts: (_t, lang) => sectionParts('ff', lang),
    rows: (index, id) => sectionGroup(index, 'ff', id)
  }
};

/** Returns the rows a roll section draws from, before the rungs of upgrade lines are left
 *  out (`rollPool`): a `table` section's whole table, a `part` section's rows of `part`,
 *  and none for `std`, `alt` and `set`, which roll over several tables at once. */
export function rowsOf(section: Section, index: Index, part?: string): readonly Record_[] {
  const cfg = ROLL_TABLE[section];
  if (cfg) return index.rows.get(cfg.table) ?? [];
  const picker = PICKER_ROLL[section];
  if (picker && part !== undefined) return picker.rows(index, part);
  return [];
}
