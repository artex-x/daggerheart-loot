/* The four sections that roll inside a chosen part of their book.
 *
 * Vault of Ages has no roll table of its own, so the book's own six divisions
 * are the choice: four tiers, then artifacts and cursed objects, which are
 * sections rather than tiers and exist nowhere else. Community items are
 * grouped by the community they belong to, and the roll is a d10 inside one.
 * Many Worlds Tavern is one card set per realm, and the roll is inside
 * one realm's deck. Formidable Flasks rolls a d6 inside one family.
 *
 * The list of communities is derived from the records rather than written down
 * again. app.js keeps a hardcoded pair list, and a second copy of nine proper
 * names in two languages is a second thing to get wrong; the records already
 * carry both, in the book's order.
 */

import type { Index } from './data.js';
import type { Dict } from './dict.js';
import { SECTION_PROP } from './sectionProps.js';
import type { Lang, Record_, TableId } from './types.js';

/** One choice of a picker: the id the rows are looked up by, and its chip caption. */
export interface Part {
  id: string;
  label: string;
}

/** The parts of Vault of Ages, in its order: the four tiers, artifacts, cursed objects. The
 *  ids are frozen address words (docs/specs/ROUTES.md, "Filter grammar"), not ranks. */
export const VOA_PARTS = ['1', '2', '3', '4', 'A', 'C'] as const;
export type VoaPart = (typeof VOA_PARTS)[number];

/** Returns the part of Vault of Ages a record is printed in, or `''` for none. */
export function voaPartOf(it: Pick<Record_, 'tier' | 'voa_section'>): VoaPart | '' {
  if (it.voa_section === 'artifact') return 'A';
  if (it.voa_section === 'cursed') return 'C';
  return it.tier == null ? '' : (String(it.tier) as VoaPart);
}

/** Returns the mark of one artifact or cursed object, or `''` for any other record. */
export function voaMark(
  it: Pick<Record_, 'voa_section'>,
  t: Pick<Dict, 'voaArtifact1' | 'voaCursed1'>
): string {
  if (it.voa_section === 'artifact') return t.voaArtifact1;
  return it.voa_section === 'cursed' ? t.voaCursed1 : '';
}

/**
 * What a Vault of Ages section is called.
 *
 * Plural here, because it names a shelf of the book. The singular forms are a
 * different string - a badge on one card reads "Артефакт", not "Артефакты".
 */
export function voaSectionName(part: VoaPart, t: Dict): string {
  if (part === 'A') return t.voaArtifact;
  if (part === 'C') return t.voaCursed;
  return `${t.tier} ${part}`;
}

/** The six divisions as picker choices. */
export function voaParts(t: Dict): Part[] {
  return VOA_PARTS.map((id) => ({ id, label: voaSectionName(id, t) }));
}

/** The records of one section, in the order the book prints them. */
export function voaGroup(index: Index, part: string): readonly Record_[] {
  return (index.rows.get('voa') ?? []).filter((x) => voaPartOf(x) === part);
}

/** The sections of an equipment table: the four tiers, then the pieces with no tier. */
export const EQ_PARTS = ['1', '2', '3', '4', 'none'] as const;
export type EqPart = (typeof EQ_PARTS)[number];

/** Returns the section of its equipment table a piece stands in. */
export function eqPartOf(it: Pick<Record_, 'eq'>): EqPart {
  return it.eq?.tier == null ? 'none' : (String(it.eq.tier) as EqPart);
}

/** Returns the heading of an equipment table's section. */
export function eqPartName(part: EqPart, t: Dict): string {
  return part === 'none' ? t.hbNoTier : `${t.tier} ${part}`;
}

export interface Community {
  /** The English name, which is also the value stored on a record. */
  id: string;
  ru: string;
}

/**
 * Every community that has records, in the order the records are in.
 *
 * First appearance wins, so the order is the book's without anybody restating
 * it. A community with no records would not appear - which is right: an empty
 * chip that rolls nothing is worse than no chip.
 */
export function communities(index: Index): Community[] {
  const seen = new Map<string, Community>();
  for (const it of index.rows.get('community') ?? []) {
    const id = it.community;
    if (!id || seen.has(id)) continue;
    seen.set(id, { id, ru: it.community_ru ?? id });
  }
  return [...seen.values()];
}

export function communityName(c: Community, lang: Lang): string {
  return lang === 'ru' ? c.ru : c.id;
}

/** The ten records of one community, which is what the d10 rolls over. */
export function communityGroup(index: Index, id: string): readonly Record_[] {
  return (index.rows.get('community') ?? []).filter((x) => x.community === id);
}

/** Every community as a picker choice, in the records' order. */
export function communityParts(index: Index | null, lang: Lang): Part[] {
  return index
    ? communities(index).map((c) => ({ id: c.id, label: communityName(c, lang) }))
    : [];
}

/** The sections of a sectioned table as picker choices, in book order: the realms of Many
 *  Worlds Tavern, the families of Formidable Flasks. A fixed set: it does not wait for the
 *  index. */
export function sectionParts(table: TableId, lang: Lang): Part[] {
  const prop = SECTION_PROP[table];
  return prop ? prop.order.map((id) => ({ id, label: prop.name(id, lang) })) : [];
}

/** The records of one section of a sectioned table, in card order: what its roll picks from. */
export function sectionGroup(index: Index, table: TableId, id: string): readonly Record_[] {
  const prop = SECTION_PROP[table];
  return prop ? (index.rows.get(table) ?? []).filter((x) => prop.valueOf(x) === id) : [];
}
