/* Facet filtering, on its own.
 *
 * It had no test file until now: `hash.test.ts` exercised it in passing, on the
 * way to checking an address, which covered decoding and left the selection
 * predicate and the panel's two counters dark. Those three are what the filter
 * panel is built out of, so they are the ones a component would have found
 * broken. The grammar itself is frozen - docs/specs/ROUTES.md - and the golden
 * side of it is replayed against the live app by tests/contracts.js. */

import { describe, expect, it } from 'vitest';
import { equipFacets } from './data.js';
import {
  chosenCount,
  chosenLabels,
  decodeFilter,
  encodeFilter,
  RETIRED_RANKS,
  retiredFor,
  EQ_GROUPS,
  groupHits,
  groupIsAny,
  groupsFor,
  inForceOf,
  toggledFilter,
  LIST_GROUPS,
  passes
} from './filters.js';
import { CHARACTER_TRAITS, TABLE_IDS } from './types.js';
import { readLoot } from '../test/loot.js';

const LOOT = readLoot();

describe('which groups a table offers', () => {
  it('gives equipment tables the groups their kind has', () => {
    expect(groupsFor('eq_weapon')).toEqual(EQ_GROUPS.weapon);
    expect(groupsFor('eq_secondary')).toEqual(EQ_GROUPS.secondary);
    expect(groupsFor('eq_armor')).toEqual(EQ_GROUPS.armor);
  });

  it('leaves armor without class, trait, range or burden', () => {
    /* Not an omission: no armor in either book carries any of the four. */
    for (const absent of ['cls', 'trait', 'range', 'burden']) {
      expect(groupsFor('eq_armor'), absent).not.toContain(absent);
    }
  });

  it('leaves secondary weapons without burden', () => {
    /* Every secondary in both books is one-handed. */
    expect(groupsFor('eq_secondary')).not.toContain('burden');
    expect(groupsFor('eq_weapon')).toContain('burden');
  });

  it('gives the homebrew table kind, source and section', () => {
    expect(groupsFor('homebrew')).toEqual(['kind', 'src', 'sect']);
  });

  it('gives a table with nothing to sort by an empty list, not a default', () => {
    expect(groupsFor('core_item')).toEqual([]);
    expect(groupsFor('alt_consumable')).toEqual([]);
  });

  it('never offers a group twice, on any table', () => {
    for (const t of TABLE_IDS) {
      const g = groupsFor(t);
      expect(new Set(g).size, t).toBe(g.length);
    }
  });

  it("gives a share link kind, source and every equipment group, in the weapons' order", () => {
    expect(LIST_GROUPS).toEqual([
      'kind',
      'src',
      'tier',
      'cls',
      'trait',
      'range',
      'burden',
      'line'
    ]);
    const weapon = EQ_GROUPS.weapon;
    expect(LIST_GROUPS.filter((g) => weapon.includes(g)).sort()).toEqual([...weapon].sort());
    expect(encodeFilter({ line: ['uniq'], kind: ['weapon'] }, LIST_GROUPS)).toBe(
      'f_kind-weapon.line-uniq'
    );
  });
});

describe('reading the address', () => {
  it('reads a group with one value and a group with several', () => {
    expect(decodeFilter('f_tier-1-2.cls-mag', groupsFor('eq_weapon'))).toEqual({
      tier: ['1', '2'],
      cls: ['mag']
    });
  });

  it('is not a filter without the prefix', () => {
    const groups = groupsFor('eq_weapon');
    expect(decodeFilter('tier-1', groups)).toEqual({});
    expect(decodeFilter('anchor-name', groups)).toEqual({});
    expect(decodeFilter('', groups)).toEqual({});
    expect(decodeFilter('f_', groups)).toEqual({});
  });

  it('drops a repeat: a value is picked or it is not', () => {
    expect(decodeFilter('f_tier-1-1-2', groupsFor('eq_weapon'))).toEqual({ tier: ['1', '2'] });
  });

  it('drops a retired tier of an equipment table and a share link, and keeps the section of Vault of Ages', () => {
    const groups = groupsFor('eq_weapon');
    const retired = retiredFor('eq_weapon');
    expect(retired).toBe(RETIRED_RANKS);
    expect(decodeFilter('f_tier-A', groups, retired)).toEqual({});
    expect(decodeFilter('f_tier-2-A.cls-mag', groups, retired)).toEqual({
      tier: ['2'],
      cls: ['mag']
    });
    expect(decodeFilter('f_tier-A-C', groupsFor('voa'), retiredFor('voa'))).toEqual({
      tier: ['A', 'C']
    });
  });

  it('does not fail on a group named like a member of Object.prototype', () => {
    const groups = groupsFor('eq_weapon');
    for (const retired of [undefined, RETIRED_RANKS]) {
      expect(decodeFilter('f_constructor-1.cls-mag', groups, retired)).toEqual({
        constructor: ['1'],
        cls: ['mag']
      });
    }
  });

  it('ignores a group with a name and no values', () => {
    const groups = groupsFor('eq_weapon');
    expect(decodeFilter('f_tier.cls-mag', groups)).toEqual({ cls: ['mag'] });
    expect(decodeFilter('f_-1.cls-mag', groups)).toEqual({ cls: ['mag'] });
  });

  it('still reads the older underscore separator', () => {
    /* Links written before the separator changed are in other people's chats. */
    expect(decodeFilter('f_tier-1_cls-mag', groupsFor('eq_weapon'))).toEqual({
      tier: ['1'],
      cls: ['mag']
    });
  });

  it('does not mistake an underscore inside a value for a separator', () => {
    /* `frame-beast_feast` is one group whose value has an underscore, and
       reading it the old way would produce two groups and lose the value. This
       is the case that made the separator a dot. */
    expect(decodeFilter('f_frame-beast_feast', groupsFor('other_frames'))).toEqual({
      frame: ['beast_feast']
    });
    expect(decodeFilter('f_kind-armor.frame-beast_feast', groupsFor('other_frames'))).toEqual({
      kind: ['armor'],
      frame: ['beast_feast']
    });
  });

  it('reads the old separator only when every piece names a group the table offers', () => {
    /* The owner's report: picking "Пир зверей" then "Колоссы Сухоземья" writes
       `f_frame-beast_feast-colossus`, which splits on `_` into `frame-beast`
       and `feast-colossus` - both "look like a group" if the heuristic only
       checks shape. `feast` is nobody's group, so the heuristic must ask
       `groups` and fall through to the dot reading: one group, two values. */
    expect(decodeFilter('f_frame-beast_feast-colossus', groupsFor('other_frames'))).toEqual({
      frame: ['beast_feast', 'colossus']
    });
  });

  it('reads homebrew keys, whose underscore is never the old separator', () => {
    const groups = groupsFor('homebrew');
    expect(
      decodeFilter('f_src-hb-hb_alderworkshopaaa.sect-hb_sectbladesaaaaaa', groups)
    ).toEqual({ src: ['hb', 'hb_alderworkshopaaa'], sect: ['hb_sectbladesaaaaaa'] });
    expect(decodeFilter('f_src-hb_alderworkshopaaa', groups)).toEqual({
      src: ['hb_alderworkshopaaa']
    });
  });

  it('reads the second pair the heuristic broke the same way', () => {
    expect(decodeFilter('f_frame-dark_heart-motherboard', groupsFor('other_frames'))).toEqual({
      frame: ['dark_heart', 'motherboard']
    });
  });

  it('still reads the old form when the table really does offer those groups', () => {
    /* The existing case, kept: on eq_weapon, `tier` and `cls` both name real
       groups, so the legacy underscore reading is still the right one. */
    expect(decodeFilter('f_tier-1_cls-phy', groupsFor('eq_weapon'))).toEqual({
      tier: ['1'],
      cls: ['phy']
    });
  });

  it('does not take the legacy reading for a table whose groups do not match', () => {
    /* The same segment, decoded against a table that does not offer `tier` or
       `cls`, must not take the legacy reading - and must not throw. The exact
       shape of the foreign key is noise the table ignores; only that no
       `frame` key appears, and that a foreign group narrows nothing. */
    const other = groupsFor('other_frames');
    const decoded = decodeFilter('f_tier-1_cls-phy', other);
    expect(decoded['frame']).toBeUndefined();
    expect(() => decodeFilter('f_tier-1_cls-phy', other)).not.toThrow();
    const of = (): string => 'beast';
    expect(passes(decoded, other, of)).toBe(true);
  });
});

describe('writing the address', () => {
  it('writes the groups in the order the table offers them', () => {
    /* The order is the panel's order too, so a link and the panel agree. */
    const state = { cls: ['mag'], tier: ['1'], src: ['core'] };
    expect(encodeFilter(state, groupsFor('eq_weapon'))).toBe('f_tier-1.src-core.cls-mag');
  });

  it('leaves an untouched filter out of the link entirely', () => {
    expect(encodeFilter({}, groupsFor('eq_weapon'))).toBe('');
    expect(encodeFilter({ tier: [] }, groupsFor('eq_weapon'))).toBe('');
  });

  it('drops a group this table does not offer', () => {
    /* Otherwise a link copied from the weapon table would carry burden onto
       armor, where nothing has it, and empty the page. */
    expect(encodeFilter({ burden: ['2'], tier: ['1'] }, groupsFor('eq_armor'))).toBe(
      'f_tier-1'
    );
  });

  it('round-trips everything the weapon table can hold', () => {
    const state = {
      tier: ['1', '3'],
      src: ['core', 'hnf'],
      cls: ['phys'],
      trait: ['agi'],
      range: ['melee', 'far'],
      burden: ['2'],
      line: ['a']
    };
    const groups = groupsFor('eq_weapon');
    expect(decodeFilter(encodeFilter(state, groups), groups)).toEqual(state);
  });
});

describe('what the filter lets through', () => {
  it('narrows nothing while nothing is picked', () => {
    expect(groupIsAny({}, 'tier')).toBe(true);
    expect(groupIsAny({ tier: [] }, 'tier')).toBe(true);
    expect(groupIsAny({ tier: ['1'] }, 'tier')).toBe(false);
  });

  it('ORs the values inside one group', () => {
    const state = { tier: ['1', '2'] };
    expect(groupHits(state, 'tier', '1')).toBe(true);
    expect(groupHits(state, 'tier', '2')).toBe(true);
    expect(groupHits(state, 'tier', '3')).toBe(false);
  });

  it('lets anything through a group nobody touched', () => {
    expect(groupHits({}, 'tier', 'whatever')).toBe(true);
  });

  it('hits under either value when a record answers with more than one - a burden of "any"', () => {
    const state = { burden: ['1'] };
    expect(groupHits(state, 'burden', ['1', '2'])).toBe(true);
    expect(groupHits({ burden: ['2'] }, 'burden', ['1', '2'])).toBe(true);
    expect(groupHits({ burden: ['3'] }, 'burden', ['1', '2'])).toBe(false);
  });

  it('ANDs the groups against each other', () => {
    const row: Record<string, string> = { tier: '1', cls: 'mag', src: 'core' };
    const of = (g: string): string => row[g] ?? '';
    const groups = ['tier', 'cls', 'src'];

    expect(passes({ tier: ['1'], cls: ['mag'] }, groups, of)).toBe(true);
    expect(passes({ tier: ['1'], cls: ['phys'] }, groups, of)).toBe(false);
    expect(passes({}, groups, of)).toBe(true);
  });

  it('ignores a group carried in for a facet this table has not got', () => {
    /* A link from the weapon table opened on armor must show armor, not an
       empty page. */
    const row: Record<string, string> = { tier: '1' };
    const of = (g: string): string => row[g] ?? '';
    expect(passes({ tier: ['1'], burden: ['2'] }, ['tier'], of)).toBe(true);
  });

  it('lets a Spellcast weapon through under each of the six traits', () => {
    const spellblade = LOOT.items['dv']?.find((it) => it.id === 'dve50');
    expect(spellblade).toBeDefined();
    if (!spellblade) return;
    const of = (g: string) => equipFacets(spellblade)[g] ?? '';
    for (const trait of CHARACTER_TRAITS) {
      expect(passes({ trait: [trait] }, ['trait'], of), trait).toBe(true);
    }
  });
});

describe('how many are picked', () => {
  it('counts values, not groups', () => {
    expect(chosenCount({ tier: ['1', '2'], cls: ['mag'] }, ['tier', 'cls'])).toBe(3);
  });

  it('counts nothing for an untouched filter', () => {
    expect(chosenCount({}, ['tier', 'cls'])).toBe(0);
    expect(chosenCount({ tier: [] }, ['tier'])).toBe(0);
  });

  it('does not count a group this table does not offer', () => {
    /* This number is what the reset button reads: counting an invisible group
       would offer a reset that appears to do nothing. */
    expect(chosenCount({ tier: ['1'], burden: ['2'] }, ['tier'])).toBe(1);
  });
});

describe('the chosen values, named', () => {
  const rows = [
    {
      group: 'tier',
      label: 'Ранг',
      values: [
        { value: '1', label: '1' },
        { value: '2', label: '2' }
      ]
    },
    {
      group: 'burden',
      label: 'Хват',
      values: [
        { value: '1', label: 'Одноручное' },
        { value: '2', label: 'Двуручное' }
      ]
    }
  ];

  it('names a bare number by its row and a word by itself, in row order', () => {
    expect(chosenLabels(rows, { burden: ['2'], tier: ['1'] })).toEqual([
      { group: 'tier', value: '1', label: 'Ранг 1' },
      { group: 'burden', value: '2', label: 'Двуручное' }
    ]);
    expect(chosenLabels(rows, {})).toEqual([]);
  });
});

describe('the picks in force and a toggled pick', () => {
  const rows = [
    {
      group: 'kind',
      label: 'Kind',
      values: [
        { value: 'item', label: 'Item' },
        { value: 'weapon', label: 'Weapon' }
      ]
    }
  ] as never;

  it('drops a value no row offers and keeps the row order', () => {
    expect(inForceOf(rows, { kind: ['weapon', 'gone', 'item'], src: ['core'] })).toEqual({
      kind: ['item', 'weapon']
    });
    expect(inForceOf(rows, { kind: ['gone'] })).toEqual({});
  });

  it('adds a value in the row order and drops a picked one', () => {
    expect(toggledFilter(rows, { kind: ['weapon'] }, 'kind', 'item')).toEqual({
      kind: ['item', 'weapon']
    });
    expect(toggledFilter(rows, { kind: ['item', 'weapon'] }, 'kind', 'item')).toEqual({
      kind: ['weapon']
    });
    expect(toggledFilter(rows, {}, 'src', 'core')).toEqual({ src: [] });
  });
});
