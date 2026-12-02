import { describe, expect, it } from 'vitest';
import { FAMILY_ORDER, familyName } from './families.js';

describe('familyName', () => {
  it('names every Formidable Flasks family in both languages, in book order', () => {
    expect(FAMILY_ORDER).toEqual([
      'types',
      'hearth',
      'wild',
      'shadow',
      'storm',
      'dream',
      'gambler'
    ]);
    expect(FAMILY_ORDER.map((id) => familyName(id, 'ru'))).toEqual([
      'Базовые Фляги',
      'Очажные Варева',
      'Дикие Варева',
      'Теневые Варева',
      'Грозовые Варева',
      'Варева Сновидений',
      'Азартные Варева'
    ]);
    expect(FAMILY_ORDER.map((id) => familyName(id, 'en'))).toEqual([
      'Basic Flasks',
      'Hearthbrews',
      'Wildbrews',
      'Shadowbrews',
      'Stormbrews',
      'Dreambrews',
      "Gambler's Brews"
    ]);
  });

  it('falls back to the raw id for a family it does not know', () => {
    expect(familyName('unknown_family', 'en')).toBe('unknown_family');
  });
});
