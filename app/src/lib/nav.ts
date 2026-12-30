/* The navigation has four jobs, and a mode row on the roll sections
 * (docs/decisions/2026-12-25-lists-is-the-fourth-job-and-a-phone-has-a-bottom-bar.md).
 * The sections and their addresses do not change; only what lights does.
 *
 * Pure module: no DOM, no data. */

import type { Route } from './hash.js';
import type { Section } from './types.js';

/** The supplement roll sections, in menu order. */
export const SUPPLEMENTS = [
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
  'roll/bw'
] as const satisfies readonly Section[];

/** The four jobs of the navigation. */
export type Job = 'roll' | 'tables' | 'search' | 'lists';

/** Returns whether a section is a supplement, that is, reached through the mode picker's sheet. */
export function isSupplement(s: Section | null): boolean {
  return s !== null && (SUPPLEMENTS as readonly Section[]).includes(s);
}

/** Returns whether a section is one of the eighteen roll sections. */
export function isRoll(s: Section | null): boolean {
  return s !== null && s.startsWith('roll/');
}

/** Returns the job that lights for a route: every roll section is the roll job, and the
 *  lists, one list, «Мои предметы» and its editor are the lists job. */
export function jobOf(r: Route): Job | null {
  switch (r.kind) {
    case 'section':
      return r.section.startsWith('roll/') ? 'roll' : (r.section as Exclude<Job, 'roll'>);
    case 'tables':
      return 'tables';
    case 'storedList':
    case 'homebrew':
    case 'homebrewItem':
      return 'lists';
    default:
      return null;
  }
}

/** Returns the mode row control that lights for a section, or null off the roll sections.
 *  A supplement lights the menu button, which names that supplement. */
export function modeOf(s: Section | null): Section | null {
  return isRoll(s) ? s : null;
}
