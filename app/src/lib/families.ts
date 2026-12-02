/* The parts of Formidable Flasks, and what each one is called.
 *
 * The first die of the books' 2d6 picks the part: the six basic flasks of the one-page
 * table, then the six families of Volume 2. A record names its part as a Many Worlds
 * Tavern record names its realm (`realms.ts`). The order is the books'.
 *
 * Pure module: no DOM, no data beyond what is handed in, no runtime import, so the
 * generators under `tools/` can require it. */

import type { Lang } from './types.js';

/** The parts, in book order: the one-page table first. */
export const FAMILY_ORDER = [
  'types',
  'hearth',
  'wild',
  'shadow',
  'storm',
  'dream',
  'gambler'
] as const;

export type Family = (typeof FAMILY_ORDER)[number];

const FAMILY_LABEL: Record<Lang, Record<Family, string>> = {
  ru: {
    types: 'Базовые Фляги',
    hearth: 'Очажные Варева',
    wild: 'Дикие Варева',
    shadow: 'Теневые Варева',
    storm: 'Грозовые Варева',
    dream: 'Варева Сновидений',
    gambler: 'Азартные Варева'
  },
  en: {
    types: 'Basic Flasks',
    hearth: 'Hearthbrews',
    wild: 'Wildbrews',
    shadow: 'Shadowbrews',
    storm: 'Stormbrews',
    dream: 'Dreambrews',
    gambler: "Gambler's Brews"
  }
};

/** A part's name, or the raw id where it names a part nothing here knows. */
export function familyName(id: string, lang: Lang): string {
  return (FAMILY_LABEL[lang] as Record<string, string>)[id] ?? id;
}
