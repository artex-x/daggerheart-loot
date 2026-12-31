/* How a record reads in a language.
 *
 * Two separate things live here, and docs/specs/I18N.md says why they must stay
 * separate: the interface dictionary is small, typed and reviewed, while record
 * text is 1748 pairs maintained with the data. This module only handles the
 * second kind - picking the right field off a record, and turning a stat block
 * into words.
 *
 * The equipment vocabulary follows daggerheart.su, which is the translation the
 * rest of the app quotes, so a weapon reads the same here and there. These maps
 * are not the only copy: `tools/share-card.mjs`'s own `EQ_*` tables
 * duplicate them for the share stubs and preview cards in both languages, and `i18n.test.ts`
 * pins the two equal pair for pair.
 *
 * Pure module: the language arrives as an argument. */

import type { Dict } from './dict.js';
import { plural } from './plural.js';
import type {
  DamageType,
  EquipClass,
  EquipKind,
  Lang,
  Range,
  Record_,
  Trait
} from './types.js';

/** A Russian and an English word for the same thing. */
type Pair = readonly [string, string];

const pick = (p: Pair | undefined, lang: Lang): string => (p ? p[lang === 'ru' ? 0 : 1] : '');

export const EQ_TYPE: Record<EquipKind, Pair> = {
  weapon: ['Основное оружие', 'Primary weapon'],
  secondary: ['Вторичное оружие', 'Secondary weapon'],
  armor: ['Броня', 'Armor']
};

export const EQ_TRAIT: Record<Trait, Pair> = {
  agility: ['Проворность', 'Agility'],
  strength: ['Сила', 'Strength'],
  finesse: ['Искусность', 'Finesse'],
  instinct: ['Инстинкт', 'Instinct'],
  presence: ['Влияние', 'Presence'],
  knowledge: ['Знание', 'Knowledge'],
  spellcast: ['Характеристика Заклинателя', 'Spellcast'],
  any: ['Любая', 'Any']
};

export const EQ_RANGE: Record<Range, Pair> = {
  melee: ['Вплотную', 'Melee'],
  veryclose: ['Близко', 'Very Close'],
  close: ['Средне', 'Close'],
  far: ['Далеко', 'Far'],
  veryfar: ['Очень далеко', 'Very Far']
};

export const EQ_DT: Record<DamageType, Pair> = {
  phy: ['физ', 'phy'],
  mag: ['маг', 'mag'],
  any: ['физ/маг', 'phy/mag']
};

export const EQ_BURDEN: Record<string, Pair> = {
  '1': ['Одноручное', 'One-Handed'],
  '2': ['Двуручное', 'Two-Handed'],
  any: ['Одноручное/двуручное', 'One/Two-Handed']
};

export const EQ_CLS: Record<EquipClass, Pair> = {
  phy: ['Физическое', 'Physical'],
  mag: ['Магическое', 'Magic']
};

export const EQ_LINE: Record<string, Pair> = {
  line: ['Есть улучшение', 'Upgradable'],
  uniq: ['Уникальные', 'Unique']
};

export const eqWord = (
  map: Record<string, Pair>,
  key: string | undefined,
  lang: Lang
): string => (key == null ? '' : pick(map[key], lang));

/* ---------- record text ---------- */

/**
 * Russian falls back to English per field, because a record may arrive before
 * its translation does. English never falls back: English is the source.
 */
export function nameOf(it: Record_, lang: Lang): string {
  return lang === 'ru' ? it.ru || it.en : it.en;
}

export function descOf(it: Record_, lang: Lang): string {
  return lang === 'ru' ? it.rud || it.ende : it.ende;
}

/* ---------- the stat line ---------- */

/** The words the stat line needs that are not in the vocabulary maps. */
export interface StatLabels {
  tier: string;
  thresholds: string;
  armorScore: string;
}

/**
 * A stat block as a list of pieces, in the order the card and the table row
 * both use. Joined with a middle dot wherever one line is enough.
 *
 * The tier is taken from a book, and left out where the book prints none. Wondrous
 * does not print one next to the item, but its "Loot items by environment"
 * table binds each piece to a location and the location has a tier. It is never
 * guessed from the stats: damage bands for adjacent tiers overlap, and the
 * guess that used to live here lied.
 *
 * `opts.noTier` has no production caller (D11/Q6 - the tier prints everywhere,
 * including on frame equipment). It stays only for `i18n.test.ts`'s old-app
 * parity fixture, which still needs to render a pre-D11 line for `f1`; do not
 * delete it as an unused variant without checking that test first.
 */
export function eqParts(
  it: Record_,
  lang: Lang,
  labels: StatLabels,
  opts: { noType?: boolean; noTier?: boolean } = {}
): string[] {
  const e = it.eq;
  if (!e) return [];

  const out: string[] = opts.noType ? [] : [pick(EQ_TYPE[e.t], lang)];
  /* The API's rows hold `null` for no tier. */
  if (!opts.noTier && e.tier != null) out.push(`${labels.tier} ${String(e.tier)}`);
  out.push(...eqCells(it, lang, labels));
  return out.filter(Boolean);
}

/** One part of a record's stat block. */
export interface StatPair {
  label: string;
  value: string;
  /** The part that leads the block: a weapon's damage. */
  main?: true;
}

/**
 * Returns the stat block of a full record card: a weapon's damage, range, trait, burden and
 * class, an armor's thresholds and score, each with its label. A part the record lacks is
 * left out; a record with no `eq` returns none.
 */
export function statPairs(
  it: Record_,
  lang: Lang,
  t: Pick<Dict, 'pcDmg' | 'eqRange' | 'eqTrait' | 'eqBurden' | 'eqClass' | 'eqTh' | 'eqScore'>
): StatPair[] {
  const cells = eqCells(it, lang, { tier: '', thresholds: '', armorScore: '' });
  const order: [string, number][] =
    it.eq?.t === 'armor'
      ? [
          [t.eqTh, 0],
          [t.eqScore, 1]
        ]
      : [
          [t.pcDmg, 3],
          [t.eqRange, 2],
          [t.eqTrait, 1],
          [t.eqBurden, 4],
          [t.eqClass, 0]
        ];
  return order.flatMap(([label, at]): StatPair[] => {
    const value = cells[at]?.trim();
    if (!value) return [];
    return [at === 3 ? { label, value, main: true } : { label, value }];
  });
}

/** Returns the chip of a full loot card, its tier. */
export function cardStats(it: Record_, labels: Pick<StatLabels, 'tier'>): string[] {
  return typeof it.tier === 'number' ? [`${labels.tier} ${String(it.tier)}`] : [];
}

/**
 * Returns the stat parts in fixed slots: a weapon's class, trait, range, damage and
 * burden, an armor's thresholds and score. A part the record lacks is an empty string,
 * so each part keeps its index for `statPairs`. A record with no `eq` returns none.
 */
export function eqCells(it: Record_, lang: Lang, labels: StatLabels): string[] {
  const e = it.eq;
  if (!e) return [];
  if (e.t === 'armor') {
    return [
      e.th ? `${labels.thresholds} ${String(e.th[0])}/${String(e.th[1])}` : '',
      e.as != null ? `${labels.armorScore} ${String(e.as)}` : ''
    ];
  }
  /* A character without a Spellcast trait cannot equip a magic weapon, so every
     weapon names its class, secondary too; it is never inferred from the damage type. */
  return [
    e.cls ? pick(EQ_CLS[e.cls], lang) : '',
    eqWord(EQ_TRAIT, e.tr, lang),
    eqWord(EQ_RANGE, e.rg, lang),
    (e.dmg ?? '') + (e.dt ? ' ' + pick(EQ_DT[e.dt], lang) : ''),
    eqWord(EQ_BURDEN, e.bu == null ? undefined : String(e.bu), lang)
  ];
}

/**
 * Returns the stats of a list's compact row, most useful first: armor's thresholds
 * and score; another piece's damage with its type, range, burden and trait. A piece
 * left blank drops; a record with no `eq` returns none.
 */
export function eqRowParts(it: Record_, lang: Lang, labels: StatLabels): string[] {
  const e = it.eq;
  if (!e) return [];
  if (e.t === 'armor') {
    return [
      e.th ? `${labels.thresholds} ${String(e.th[0])}/${String(e.th[1])}` : '',
      e.as != null ? `${labels.armorScore} ${String(e.as)}` : ''
    ].filter(Boolean);
  }
  return [
    (e.dmg ?? '') + (e.dmg && e.dt ? ' ' + pick(EQ_DT[e.dt], lang) : ''),
    eqWord(EQ_RANGE, e.rg, lang),
    eqWord(EQ_BURDEN, e.bu == null ? undefined : String(e.bu), lang),
    eqWord(EQ_TRAIT, e.tr, lang)
  ].filter(Boolean);
}

export function eqLine(
  it: Record_,
  lang: Lang,
  labels: StatLabels,
  opts: { noType?: boolean; noTier?: boolean } = {}
): string {
  return eqParts(it, lang, labels, opts).join(' · ');
}

/**
 * Returns the line of a weapon's second stat set: trait, range and damage with its type.
 * Empty for a record with no second set, or one whose pieces are all blank.
 */
export function altLine(it: Record_, lang: Lang, t: Pick<Dict, 'altSet'>): string {
  const alt = it.eq?.alt;
  if (!alt) return '';
  const parts = [
    eqWord(EQ_TRAIT, alt.tr, lang),
    eqWord(EQ_RANGE, alt.rg, lang),
    ((alt.dmg ?? '') + (alt.dt ? ' ' + pick(EQ_DT[alt.dt], lang) : '')).trim()
  ].filter(Boolean);
  return parts.length ? `${t.altSet}: ${parts.join(' · ')}` : '';
}

/* ---------- the list page's selection summary ---------- */

/**
 * Returns a list page's selection summary: the ticked entries, verb and noun
 * agreed with the count, then the taken pieces when they differ -
 * "Выбрана 1 позиция", "Выбрано 4 позиции · 9 шт." (docs/specs/FEATURES.md,
 * "Lists").
 */
export function selCountText(entries: number, pieces: number, lang: Lang, t: Dict): string {
  return countPiecesText(entries, pieces, t.selectedN, lang, t);
}

/**
 * Returns the entries in the plural set `set`, then the pieces when they differ:
 * «2 позиции · 7 шт.». The selection summary and the sender's sent line share it.
 */
export function countPiecesText(
  entries: number,
  pieces: number,
  set: string,
  lang: Lang,
  t: Pick<Dict, 'pcsN'>
): string {
  const head = plural(entries, set, lang);
  return pieces === entries ? head : `${head} · ${t.pcsN.replace('%n', String(pieces))}`;
}

/** Returns the first five names joined with commas, then `andMore` with the count of the
 *  rest and `more` names not given: «А», «Б», «В», «Г», «Д» и ещё 2. */
export function fewNames(names: readonly string[], t: Pick<Dict, 'andMore'>, more = 0): string {
  const rest = names.length - 5 + more;
  const head = names.slice(0, 5).join(', ');
  return rest > 0 ? head + ' ' + t.andMore.replace('%n', String(rest)) : head;
}
