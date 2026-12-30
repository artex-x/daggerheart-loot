/* Domain types. Plain descriptions of what sits in data.js and what the address
   bar understands - with no assumption about who renders any of it. */

import type { FrameId } from './frames.js';
import type { Family } from './families.js';
import type { Rarity } from './money.js';
import type { Realm } from './realms.js';
import type { Volume } from './sectionProps.js';

export type Lang = 'ru' | 'en';

/** The three kinds a record can filter under - Core rules, the alternate
 *  tables and search all narrow by these, search over all three at once. */
export const KINDS = ['item', 'consumable', 'equip'] as const;
export type Kind = (typeof KINDS)[number];

export type EquipKind = 'weapon' | 'secondary' | 'armor';

export type DamageType = 'phy' | 'mag' | 'any';

/** Which section of the book a weapon is printed in. Not the damage type. */
export type EquipClass = 'phy' | 'mag';

export const CHARACTER_TRAITS = [
  'agility',
  'strength',
  'finesse',
  'instinct',
  'presence',
  'knowledge'
] as const;

/** `spellcast` is a weapon that uses its wielder's Spellcast trait, whichever
 *  of the six that is; `any` is a weapon its wielder attacks with by any trait. */
export type Trait = (typeof CHARACTER_TRAITS)[number] | 'spellcast' | 'any';

export type Range = 'melee' | 'veryclose' | 'close' | 'far' | 'veryfar';

/** Equipment tier. Always from a book: never inferred from the stats. */
export type Tier = 1 | 2 | 3 | 4;

/** Vault of Ages adds artifacts and cursed objects on top of the tiers. */
export type VoaTier = Tier | 'A' | 'C';

export const TABLE_IDS = [
  'core_item',
  'core_consumable',
  'hnf_item',
  'hnf_consumable',
  'wondrous',
  'community',
  'dread',
  'voa',
  'dv',
  'arazo',
  'mwt',
  'ph',
  'lr',
  'vh',
  'fa',
  'ff',
  'mt',
  'gb',
  'bw',
  'other_starting',
  'other_frames',
  'alt_item',
  'alt_consumable',
  'eq_weapon',
  'eq_secondary',
  'eq_armor',
  'homebrew'
] as const;

export type TableId = (typeof TABLE_IDS)[number];

/** The table a bare `#/tables` opens on. */
export const BARE_TABLE: TableId = 'core_item';

export function isTableId(v: string): v is TableId {
  return (TABLE_IDS as readonly string[]).includes(v);
}

/** The twenty-one sections: what may be pinned as the start. The tab bar draws five tabs
 *  over them; the supplements share one (`nav.ts`). */
export const SECTIONS = [
  'roll/std',
  'roll/alt',
  'roll/catalog',
  'roll/wondrous',
  'roll/dread',
  'roll/voa',
  'roll/dv',
  'roll/arazo',
  'roll/community',
  'roll/mwt',
  'roll/ph',
  'roll/lr',
  'roll/vh',
  'roll/fa',
  'roll/ff',
  'roll/mt',
  'roll/gb',
  'roll/bw',
  'tables',
  'lists',
  'search'
] as const;

export type Section = (typeof SECTIONS)[number];

export function isSection(v: string): v is Section {
  return (SECTIONS as readonly string[]).includes(v);
}

/** The stat block. Not only records in `eq` carry one. */
export interface Equip {
  t: EquipKind;
  /** `'A'` only for equipment the book prints in Vault of Ages' Artifacts
   *  section; the record's own `tier` is then `'A'` too. Never inferred from
   *  the stats. */
  tier: Tier | 'A';
  cls?: EquipClass;
  tr?: Trait;
  rg?: Range;
  dmg?: string;
  dt?: DamageType;
  /** Burden: 1 one-handed, 2 two-handed, 'any' either way (the book prints
   *  both; the print card draws the one-handed mark captioned `1/2`). */
  bu?: 1 | 2 | 'any';
  /** Armor Score and base thresholds - armor only. */
  as?: number | null;
  /** Major and Severe damage thresholds - the pair the data actually carries. */
  th?: readonly [number, number] | null;
  /** `id` of the first item in the upgrade line; empty on one-offs. */
  line?: string;
  /** A second stat set - a Versatile weapon's, or one the weapon's own
   *  feature switches to. The print card draws both strips. */
  alt?: Pick<Equip, 'tr' | 'rg' | 'dmg' | 'dt'>;
}

/**
 * A rulebook card a description points at, carried in the data so the text
 * travels with the record rather than sending the reader to a website.
 * `url` is the Russian page; the English one differs by subdomain.
 */
export interface RefCard {
  en: string;
  ensub: string;
  ende: string;
  ru: string;
  rusub: string;
  rud: string;
  url: string;
}

/** A set's shared bonus, stored once and drawn on every member. */
export interface SetCard {
  en: string;
  ru: string;
  ende: string;
  rud: string;
}

export interface Record_ {
  id: string;
  src: string;
  kind: Kind;
  en: string;
  ende: string;
  ru: string;
  rud: string;
  img?: string;
  /** Number in its own table. */
  roll?: number;
  /** The ids of what this upgrades into, in drawing order. Only one direction is stored. */
  craft?: readonly string[];
  /** Keys into `refs`: the Core cards a description points at. */
  refs?: string[];
  eq?: Equip;
  /** The type of an editor draft that has no tier yet; only `previewOf` sets it. */
  eqType?: EquipKind;
  /** The tier of Vault of Ages and Mighty Treasures loot (or a Vault of Ages section letter), or `'A'`
   * beside an artifact's `eq.tier` - not equipment tier, which lives on
   * `eq.tier` and is required there. The two overlap on 1-4 by coincidence
   * of range, not by meaning: never read this field where `eq.tier` is
   * meant, and never derive either from stats (`CLAUDE.md`). */
  tier?: VoaTier;
  recall?: number;
  frame?: FrameId;
  starting?: boolean;
  community?: string;
  community_ru?: string;
  /** The Many Worlds Tavern realm, the card set the record is printed in. */
  realm?: Realm;
  /** The Pistolheart volume the record is printed in. */
  vol?: Volume;
  /** The Formidable Flasks part: a basic flask of the one-page table, or a Volume 2 family. */
  family?: Family;
  /** The rarity the book prints for the item (the A-Z list wins over the print card); only
   *  the whole-catalog tier rule reads it. */
  print_rarity?: Rarity;
  /** The set this record belongs to; members are derived by grouping, never
   *  stored. A lowercase key, `[a-z0-9-]+`. */
  set?: string;
}

/** A line of an import report: the object's place and name, when it has them, then the
 *  text and the JSON path; `item` is a record id drawn in code after the name. */
export interface ReportLine {
  pos?: string;
  name?: string;
  item?: string;
  text: string;
  path?: string;
}
