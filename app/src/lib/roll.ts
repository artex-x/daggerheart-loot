/* The roll engines.
 *
 * Nine modes, and the only thing they share is that a person may also type the
 * number instead of rolling for it. Randomness arrives as an argument so the
 * engines can be tested for what they guarantee - the range, the clamping, the
 * carry - rather than for what they happened to produce.
 *
 * Pure module: no DOM, no data. */

import type { Dict } from './dict.js';
import { clamp } from './numField.js';
import type { Rarity } from './money.js';
import type { Record_ } from './types.js';

/** Re-exported because `roll.test.ts` imports it alongside the engines it
 *  exercises - `coreRoll` (below) clamps its dice total into the 1-60 table
 *  range with it, and the test pins that clamp along with everything else in
 *  the file. The one real caller, not a speculative future one. */
export { clamp };

/** A source of randomness. `Math.random` in the app, something fixed in tests. */
export type Random = () => number;

/** Returns a repeatable source of randomness for `seed` (mulberry32): the test build's, so
 *  a draw on arrival («Вся база») gives the same golden on every run. */
export function seeded(seed: number): Random {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One die of n faces, 1..n. */
export function die(n: number, rnd: Random = Math.random): number {
  return 1 + Math.floor(rnd() * n);
}

/**
 * The Core roll: N twelve-sided dice against the same 1-60 table.
 *
 * Rarity only decides how many dice, which is why there is no rarity picker on
 * that screen - each button is labeled with the count and the rarities it
 * covers. Five dice can reach 60 exactly; the clamp is for the input, not the
 * dice.
 */
export function rollNd12(n: number, rnd: Random = Math.random): number {
  let sum = 0;
  for (let i = 0; i < n; i++) sum += die(12, rnd);
  return sum;
}

/** The Core table is 1-60 however the number was arrived at. */
export const CORE_MAX = 60;

export function coreRoll(dice: number, rnd: Random = Math.random): number {
  return clamp(rollNd12(dice, rnd), 1, CORE_MAX);
}

/**
 * The alternate tables roll two dice with names rather than a sum: Hope and
 * Fear pick a column each. Equal faces are a critical success, which is what
 * offers the jump to the table one rarity up.
 */
export interface Duality {
  hope: number;
  fear: number;
}

export function rollDuality(rnd: Random = Math.random): Duality {
  return { hope: die(12, rnd), fear: die(12, rnd) };
}

export const isCrit = (d: Duality): boolean => d.hope === d.fear;

export const RARITY_ORDER: readonly Rarity[] = [
  'common',
  'uncommon',
  'rare',
  'very_rare',
  'legendary'
];

/** One step up, and no further than the top - a crit on legendary stays there. */
export function nextRarity(r: Rarity): Rarity {
  const at = RARITY_ORDER.indexOf(r);
  return RARITY_ORDER[Math.min(at + 1, RARITY_ORDER.length - 1)] ?? r;
}

/**
 * Where the range is not a real die - 119 in Wondrous, 29 in Dread, a list of
 * whatever length - the button says "Roll 1-N" instead of naming a die that
 * does not exist. Same call either way; only the label differs.
 */
export function pick(count: number, rnd: Random = Math.random): number {
  return count > 0 ? die(count, rnd) : 0;
}

/** Whether a record is a rung of an upgrade line: a tier past the line's head, which names
 *  the line. The twin of `isRung` in tests/dataint.js; change both together. */
export function isRung(it: Record_): boolean {
  return !!it.eq?.line && it.eq.line !== it.id;
}

/** Returns the rows a roll draws from: a table's rows without the rungs of its upgrade
 *  lines, so a line is one roll row, its head (docs/specs/FEATURES.md, "Rolling"). */
export function rollPool(rows: readonly Record_[]): readonly Record_[] {
  return rows.filter((it) => !isRung(it));
}

/** Whether a range has a die of its own, which is what the label turns on. */
const REAL_DICE = [4, 6, 8, 10, 12, 20, 100] as const;

export function hasRealDie(count: number): boolean {
  return (REAL_DICE as readonly number[]).includes(count);
}

/**
 * The roll button's own label: a real die where the range has one, "Roll 1-N" where it
 * does not - 119 and 29 are not dice anybody owns. Moved here on its second use (the list
 * page's roll panel, alongside `RollPanel`'s).
 */
export function rollLabel(max: number, t: Dict): string {
  return hasRealDie(max) ? `${t.roll} d${String(max)}` : `${t.roll} 1-${String(max)}`;
}
