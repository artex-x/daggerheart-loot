/* Prices: how a number of coins is spoken, and what a thing is worth.
 *
 * A price is always stored as a whole number of coins. The conversion lives
 * only here, so the display mode can never damage the data. The core book talks
 * in handfuls, bags and chests rather than hundreds of coins, and a list where
 * everything costs "750 gold" reads worse than one made of bags.
 *
 * Pure module: the language arrives as an argument, not from any state. */

import type { Dict } from './dict.js';
import { plural } from './plural.js';
import type { Lang, Record_, VoaTier } from './types.js';

export type MoneyMode = 'bag' | 'coin';

/** The book's own units first; coins are the optional rule, hence the default. */
export const MONEY_MODES: readonly MoneyMode[] = ['bag', 'coin'];
export const MONEY_DEFAULT: MoneyMode = 'bag';

/**
 * The mode a list displays its prices in - the live `moneyMode` (app.js
 * 1290-1292). Untrusted storage may hold anything in `money`, so the value is
 * checked against `MONEY_MODES` rather than trusted outright.
 */
export function moneyMode(list: { money?: MoneyMode } | null | undefined): MoneyMode {
  return list?.money && (MONEY_MODES as readonly string[]).includes(list.money)
    ? list.money
    : MONEY_DEFAULT;
}

/* Each unit word is a form set for `plural()` (docs/specs/I18N.md, "Rules"). */
type Step = { n: number } & Record<Lang, string>;

const MONEY_STEP: readonly Step[] = [
  { n: 1000, ru: '%n сундук|%n сундука|%n сундуков', en: '%n chest|%n chests' },
  { n: 100, ru: '%n мешок|%n мешка|%n мешков', en: '%n bag|%n bags' },
  { n: 10, ru: '%n горсть|%n горсти|%n горстей', en: '%n handful|%n handfuls' },
  { n: 1, ru: '%n монета|%n монеты|%n монет', en: '%n coin|%n coins' }
];

/**
 * How a price reads: at most two units, rounded to the nearest, the way money
 * is spoken of at the table. 750 is 7 bags 5 handfuls; 899 is already 9 bags;
 * 804 is simply 8 bags, because four coins on top add nothing but precision
 * nobody came here for.
 *
 * The sum is rounded to the unit the string will end on *before* it is broken
 * up, so a carry ("10 handfuls" becoming a bag) falls out on its own instead of
 * having to be caught afterwards.
 */
export function priceText(
  coins: number,
  mode: MoneyMode,
  lang: Lang,
  coinWord = lang === 'ru' ? 'зол.' : 'gp'
): string {
  const n = Math.max(0, Math.round(coins) || 0);
  if (!n) return '';
  if (mode !== 'bag') return `${String(n)} ${coinWord}`;

  /* Coins do not appear in this reading at all, so the smallest unit is a
     handful, and anything under one rounds up to it rather than reading empty. */
  const steps = MONEY_STEP.filter((s) => s.n >= 10);
  const top = steps.find((s) => n >= s.n) ?? steps[steps.length - 1];
  if (!top) return '';
  const next = steps[steps.indexOf(top) + 1] ?? top;
  const res = next.n;
  const rounded = Math.max(res, Math.round(n / res) * res);

  const out: string[] = [];
  let left = rounded;
  for (const st of steps) {
    if (out.length >= 2 || left < st.n) continue;
    const v = Math.floor(left / st.n);
    out.push(plural(v, st[lang], lang));
    left -= v * st.n;
  }
  return out.join(' ');
}

/**
 * Returns the total line of a selection, or '' when no taken entry has a
 * price. The sum is rounded once, so it can differ from the sum of the
 * rounded line prices (docs/DECISIONS.md, "A list entry's price is the price
 * of one unit").
 */
export function totalText(
  total: { coins: number; unpriced: number },
  mode: MoneyMode,
  lang: Lang,
  t: Dict
): string {
  const p = totalParts(total, mode, lang, t);
  if (!p) return '';
  return p.unpriced ? `${p.label} ${p.value} ${p.unpriced}` : `${p.label} ${p.value}`;
}

/** Returns `totalText`'s three parts for a bar that sets the value apart:
 *  "Итого:", the price, and "(без цены: N)" or ''. Null with no total. */
export function totalParts(
  total: { coins: number; unpriced: number },
  mode: MoneyMode,
  lang: Lang,
  t: Dict
): { label: string; value: string; unpriced: string } | null {
  if (total.coins <= 0) return null;
  return {
    label: `${t.total}:`,
    value: priceText(total.coins, mode, lang),
    unpriced: total.unpriced > 0 ? `(${t.unpricedN.replace('%n', String(total.unpriced))})` : ''
  };
}

/* ---------- what a thing is worth ----------
   A suggestion, not a price list. Equipment is read off its tier, loot off its
   rarity; where there is no rarity the middle of the scale is honester than a
   number invented from the name. */

export type Rarity = 'common' | 'uncommon' | 'rare' | 'very_rare' | 'legendary';

export type Band = readonly [number, number];

/* SRD 2.0 p. 91, Average Costs: weapons and armor share one range per tier. */
const SRD_EQ: readonly Band[] = [
  [10, 50],
  [100, 200],
  [500, 1000],
  [1000, 2000]
];

const GUESS_EQ: Record<string, readonly Band[]> = {
  weapon: SRD_EQ,
  secondary: SRD_EQ,
  armor: SRD_EQ
};

const GUESS_RAR: Record<'item' | 'consumable', Record<Rarity, Band>> = {
  item: {
    common: [80, 120],
    uncommon: [100, 200],
    rare: [400, 600],
    very_rare: [800, 1200],
    legendary: [1000, 2000]
  },
  consumable: {
    common: [15, 25],
    uncommon: [30, 50],
    rare: [50, 70],
    very_rare: [70, 90],
    legendary: [100, 150]
  }
};

/** Vault of Ages and Mighty Treasures loot carry a tier where other sets carry a rarity. */
const TIER_RAR: Record<string, Rarity> = {
  '1': 'common',
  '2': 'uncommon',
  '3': 'rare',
  '4': 'very_rare',
  A: 'legendary',
  C: 'legendary'
};

/**
 * The band a record falls in, or null when there is nothing to go on.
 *
 * `rarityOf` is the alternate tables read backwards: they are the only place a
 * loot record's rarity is written down. Records outside them - Wondrous, Dread,
 * community - have none, and get the middle of the scale.
 */
export function guessBand(
  it: Record_,
  rarityOf: (id: string) => Rarity | undefined
): Band | null {
  if (it.eq) {
    /* An artifact weapon has no equipment band; it prices as the artifact
       section's loot does. */
    if (it.eq.tier === 'A') return GUESS_RAR.item.legendary;
    const byKind = GUESS_EQ[it.eq.t];
    return byKind?.[it.eq.tier - 1] ?? null;
  }
  const kind = it.kind === 'consumable' ? 'consumable' : 'item';
  const r = rarityOf(it.id) ?? (it.tier == null ? undefined : TIER_RAR[String(it.tier)]);
  return r ? GUESS_RAR[kind][r] : GUESS_RAR[kind].uncommon;
}

/** The middle of the band, or 0 when the record gives nothing to go on. */
export function guessPrice(it: Record_, rarityOf: (id: string) => Rarity | undefined): number {
  const band = guessBand(it, rarityOf);
  return band ? Math.round((band[0] + band[1]) / 2) : 0;
}

/**
 * Shift a price by a percentage.
 *
 * Rounded to a whole number, because a price is coins and there are no
 * fractional coins, and never allowed to reach zero - that would not be a
 * discount, it would lose the price altogether.
 */
export function reprice(gold: number, percent: number): number {
  return Math.max(1, Math.round((gold * (100 + percent)) / 100));
}

/** `Rarity` read back into the dictionary key that names it (app.js's `RAR_KEY`). */
const RAR_KEY: Record<Rarity, keyof Dict> = {
  common: 'common',
  uncommon: 'uncommon',
  rare: 'rare',
  very_rare: 'veryRare',
  legendary: 'legendary'
};

/** Tiers 1-4 of Vault of Ages and Mighty Treasures loot read "Tier N"; 'A' and 'C' are the artifact and
 *  cursed-object sections, which are not tiers at all (app.js's `voaTierName`,
 *  920-924). */
function voaTierName(tier: VoaTier, t: Dict): string {
  if (tier === 'A') return t.voaArtifact;
  if (tier === 'C') return t.voaCursed;
  return `${t.tier} ${String(tier)}`;
}

/**
 * Returns a band in the list's money mode. In the bag mode the range has one unit,
 * written once: the largest that divides both ends, else the handful with
 * rounding (docs/specs/FEATURES.md, "Lists").
 */
function bandText([min, max]: Band, mode: MoneyMode, lang: Lang, t: Dict): string {
  if (mode !== 'bag') return `${String(min)}-${String(max)} ${t.goldUnit}`;
  /* As in `priceText`: the coin divides every number and is never read here. */
  const steps = MONEY_STEP.filter((s) => s.n >= 10);
  const step = steps.find((s) => min % s.n === 0 && max % s.n === 0) ?? steps[steps.length - 1];
  if (!step) return '';
  const lo = Math.round(min / step.n);
  return `${String(lo)}-${plural(Math.round(max / step.n), step[lang], lang)}`;
}

/**
 * The band's own label - which fact it was read off: a rank for equipment, a
 * rarity for loot the alternate tables know, a tier of Vault of Ages and Mighty Treasures
 * loot where there is one, or a plain admission that none of those apply. The live
 * `guessWhy` (`git show 23c00a6^:app.js`).
 */
export function guessWhy(
  it: Record_,
  rarityOf: (id: string) => Rarity | undefined,
  t: Dict,
  mode: MoneyMode,
  lang: Lang
): string {
  const band = guessBand(it, rarityOf);
  if (!band) return t.guessNoTier;
  const rarity = rarityOf(it.id);
  const src = it.eq
    ? voaTierName(it.eq.tier, t)
    : rarity
      ? t[RAR_KEY[rarity]]
      : it.tier != null
        ? voaTierName(it.tier, t)
        : t.guessNoRarity;
  return `${src} · ${bandText(band, mode, lang, t)}`;
}
