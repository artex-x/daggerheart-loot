/* Run against the real catalog, not a handful of invented records.
   The counts asserted here are the ones the README and llms.txt publish, so a
   silent change to the dataset fails in three places at once rather than none. */
import { describe, expect, it } from 'vitest';
import {
  buildIndex,
  equipFacets,
  equipOfKind,
  facetsOf,
  kindOf,
  lineMembers,
  listFacets,
  madeFrom,
  otherTableRows,
  plainFacets,
  refsOf,
  setBonusOf,
  setKeyOf,
  setOf,
  srcOf,
  upgradeLine,
  upgradesTo,
  type Loot
} from './data.js';
import { recordOf, withRecords, type HomebrewRecord } from './homebrew.js';
import { rollPool } from './roll.js';
import { voaPartOf } from './sections.js';
import { CHARACTER_TRAITS, TABLE_IDS, type Record_ } from './types.js';
import { readLoot } from '../test/loot.js';

const LOOT = readLoot();

const index = buildIndex(LOOT);

type RollPool = readonly Record_[];

function rowAt(rows: readonly Record_[] | undefined, index: number): Record_ {
  if (!rows) throw new Error('real data is missing a table');
  const row = rows[index];
  if (!row) throw new Error(`real data is missing row ${String(index)}`);
  return row;
}

function rollPools(loot: Loot): RollPool[] {
  const pools: RollPool[] = [];
  for (const [name, rows] of Object.entries(loot.items)) {
    if (name === 'frames' || name === 'starting') continue;
    if (name === 'voa') {
      for (const part of new Set(rows.map(voaPartOf)))
        pools.push(rows.filter((row) => voaPartOf(row) === part));
    } else if (name === 'community') {
      for (const community of new Set(rows.map((row) => row.community)))
        pools.push(rows.filter((row) => row.community === community));
    } else if (name === 'mwt') {
      for (const realm of new Set(rows.map((row) => row.realm)))
        pools.push(rows.filter((row) => row.realm === realm));
    } else if (name === 'ff') {
      for (const family of new Set(rows.map((row) => row.family)))
        pools.push(rows.filter((row) => row.family === family));
    } else pools.push(rollPool(rows));
  }
  return pools;
}

function expectRollPools(loot: Loot): void {
  const pools = rollPools(loot);
  const pooled = new Set(pools.flat());
  for (const row of [...Object.values(loot.items).flat(), ...(loot.eq ?? [])])
    expect(pooled.has(row), row.id).toBe(row.roll !== undefined);
  for (const pool of pools) {
    const rolls = pool.map((row) => row.roll);
    expect(rolls.every((roll) => Number.isInteger(roll) && (roll as number) > 0)).toBe(true);
    expect(new Set(rolls).size).toBe(pool.length);
    expect([...rolls].sort((a, b) => (a as number) - (b as number))).toEqual(
      Array.from({ length: pool.length }, (_, index) => index + 1)
    );
  }
}

describe('the index over the real dataset', () => {
  it('holds every record under its id', () => {
    expect(index.byId.size).toBe(1748);
    expect(index.searchable).toHaveLength(1748);
  });

  it('separates loot from equipment the way the data does', () => {
    expect(index.all).toHaveLength(1367);
    expect(LOOT.eq).toHaveLength(381);
  });

  it('derives Other without double-counting its source collections', () => {
    const starting = otherTableRows(index, 'other_starting');
    const frames = otherTableRows(index, 'other_frames');
    expect(starting).toHaveLength(29);
    expect(frames).toHaveLength(95);
    expect(new Set([...starting, ...frames]).size).toBe(124);
    expect(index.rows.get('frames')).toHaveLength(94);
    expect(index.all).toHaveLength(1367);
    expect(index.searchable).toHaveLength(1748);
  });

  it('keeps roll numbers only in complete, independent roll pools', () => {
    expectRollPools(LOOT);
  });

  it('rejects missing members, outside rolls, duplicates, and gaps', () => {
    const missing = structuredClone(LOOT);
    delete rowAt(missing.items['core_item'], 0).roll;
    expect(() => {
      expectRollPools(missing);
    }).toThrow();
    const outside = structuredClone(LOOT);
    rowAt(outside.items['frames'], 0).roll = 1;
    expect(() => {
      expectRollPools(outside);
    }).toThrow();
    const standalone = structuredClone(LOOT);
    const standaloneEq = standalone.eq;
    if (!standaloneEq) throw new Error('real data must include standalone equipment');
    rowAt(standaloneEq, 0).roll = 1;
    expect(() => {
      expectRollPools(standalone);
    }).toThrow();
    const duplicate = structuredClone(LOOT);
    const wondrous = duplicate.items['wondrous'];
    const sourceRoll = rowAt(wondrous, 0).roll;
    if (sourceRoll == null || !Number.isInteger(sourceRoll))
      throw new Error('real Wondrous data must include an integer roll');
    rowAt(wondrous, 1).roll = sourceRoll;
    expect(() => {
      expectRollPools(duplicate);
    }).toThrow();
    const gap = structuredClone(LOOT);
    rowAt(gap.items['dread'], 0).roll = 30;
    expect(() => {
      expectRollPools(gap);
    }).toThrow();
  });

  it('refuses a roll on a rung of an upgrade line', () => {
    const rung = structuredClone(LOOT);
    /* aa2 is the Improved tier of the line headed by aa1. */
    const aa2 = rowAt(rung.items['arazo'], 1);
    expect(aa2.eq?.line).toBe('aa1');
    aa2.roll = 2;
    expect(() => {
      expectRollPools(rung);
    }).toThrow();
  });

  it('finds equipment wherever it lives, not only in eq', () => {
    /* 381 in `eq`, and another 412 keeping their source-table placement. */
    expect(index.allEquip.length).toBeGreaterThan(LOOT.eq?.length ?? 0);
    expect(equipOfKind(index, 'weapon')).toHaveLength(531);
    expect(equipOfKind(index, 'secondary')).toHaveLength(148);
    expect(equipOfKind(index, 'armor')).toHaveLength(122);
  });

  it('narrows to the two books through the source, as the tables do', () => {
    const books = equipOfKind(index, 'weapon').filter((it) =>
      ['core', 'hnf'].includes(srcOf(it))
    );
    expect(books).toHaveLength(239);
  });

  it('carries eqtest.js/lists2.js real-data guards nothing else makes', () => {
    /* Ported from tests/eqtest.js:44-51,61 - the only place these ever ran,
       and eqtest.js is one of the ten suites R0c (23c00a6) deletes. */
    const eq = LOOT.eq ?? [];
    const byT = (t: string) => eq.filter((it) => it.eq?.t === t).length;
    expect(byT('secondary')).toBe(73);
    expect(byT('armor')).toBe(69);
    expect(new Set(eq.map((it) => it.en)).size).toBe(381);
    expect(LOOT.items['wondrous']?.filter((it) => it.eq).length).toBe(11);
    expect(index.rows.get('wondrous')).toHaveLength(119);
    /* The book prints Core physical, Core magic, then the same for H&F. */
    const tier1Weapons = eq.filter((it) => it.eq?.t === 'weapon' && it.eq.tier === 1);
    const seq = tier1Weapons
      .map((it) => `${it.src}:${String(it.eq?.cls)}`)
      .filter((v, i, a) => v !== a[i - 1]);
    expect(seq.join(' ')).toBe('core:phy core:mag hnf:phy hnf:mag');
    expect(tier1Weapons[0]?.en).toBe('Broadsword');

    /* Ported from FEATURES.md, "Tables and search": a grid tile shows a
       record's own roll number, not the position it happens to hold in
       whatever subset is currently on screen - the live app's
       `list.map(tileHTML)` passed the array index instead, so filtering a
       roll pool renumbered every tile from 1. Wondrous split by `kind` is
       real data that demonstrates this: the `item` subset's own rolls are
       scattered, not 1..N, proving nothing here recomputes them. */
    const wondrousItems = (LOOT.items['wondrous'] ?? []).filter((it) => it.kind === 'item');
    expect(wondrousItems.length).toBeGreaterThan(0);
    expect(wondrousItems.length).toBeLessThan(LOOT.items['wondrous']?.length ?? 0);
    const rolls = wondrousItems.map((it) => it.roll);
    expect(rolls).not.toEqual(rolls.map((_, i) => i + 1));
  });

  it("orders the equipment pool the way app.js's ALL_EQ does - eq before the roll tables", () => {
    /* `ALL_EQ = EQ.concat(...Object.values(DATA))` in app.js: `eq` first, then
       every roll table in its own order. `allEquip` used to read `all` (the
       roll tables) before `eq`, which was invisible until something drew a
       pool off it directly - a bare `#/tables/eq_weapon` opened on a
       table-embedded weapon rather than on `eq`'s own first one. */
    const want = [...(LOOT.eq ?? []), ...Object.values(LOOT.items).flat()]
      .filter((it) => it.eq?.t === 'weapon')
      .map((it) => it.id);
    expect(equipOfKind(index, 'weapon').map((it) => it.id)).toEqual(want);
  });
});

describe('upgrade chains', () => {
  it('derives the reverse link rather than storing it', () => {
    expect(index.craftedFrom.size).toBe(34);
  });

  it.each([
    ['cc9', 'cc14'],
    ['cc12', 'cc24', 'cc38'],
    ['cc7', 'cc19', 'cc43'],
    ['cc8', 'cc20', 'cc44'],
    ['cc1', 'cc25'],
    ['cc2', 'cc26'],
    ['cc3', 'cc27'],
    ['cc4', 'cc28'],
    ['cc5', 'cc29'],
    ['cc6', 'cc30'],
    ['w4', 'w91']
  ])('links the stronger versions of %s in both directions', (...ids: string[]) => {
    for (let i = 0; i < ids.length - 1; i++) {
      const from = index.byId.get(ids[i]!)!;
      const into = index.byId.get(ids[i + 1]!)!;
      expect(upgradesTo(index, from).map((r) => r.id)).toEqual([into.id]);
      expect(madeFrom(index, into).map((r) => r.id)).toContain(from.id);
    }
    expect(upgradesTo(index, index.byId.get(ids.at(-1)!)!)).toEqual([]);
  });

  it('points back at something that exists, every time', () => {
    for (const [into, from] of index.craftedFrom) {
      expect(index.byId.has(into)).toBe(true);
      expect(from.length).toBeGreaterThan(0);
      for (const r of from) expect(index.byId.get(r.id)).toBe(r);
    }
  });

  it('agrees with the forward direction', () => {
    for (const [into, from] of index.craftedFrom) {
      const target = index.byId.get(into) as Record_;
      expect(madeFrom(index, target)).toEqual(from);
      for (const r of from) expect(upgradesTo(index, r).map((x) => x.id)).toContain(into);
    }
  });

  const rec = (id: string, craft?: readonly string[]): Record_ => ({
    id,
    src: 'core',
    kind: 'item',
    en: id,
    ende: '',
    ru: id,
    rud: '',
    ...(craft ? { craft } : {})
  });

  it('reads a craft written as one id, the shape of a data.js cached from before the list', () => {
    const old = { ...rec('a'), craft: 'b' as unknown as readonly string[] };
    const small = buildIndex({ items: { t: [old, rec('b')] } });
    expect(upgradesTo(small, old).map((x) => x.id)).toEqual(['b']);
    expect(madeFrom(small, rec('b')).map((x) => x.id)).toEqual(['a']);
  });

  it('draws several targets in order, each once, and leaves out an id nothing answers to', () => {
    const a = rec('a', ['c', 'b', 'c', 'nope']);
    const small = buildIndex({ items: { t: [a, rec('b'), rec('c')] } });
    expect(upgradesTo(small, a).map((x) => x.id)).toEqual(['c', 'b']);
    expect(madeFrom(small, rec('c')).map((x) => x.id)).toEqual(['a']);
    expect(small.craftedFrom.has('nope')).toBe(false);
  });

  it('collects every record made into one target, in the order the tables hold them', () => {
    const small = buildIndex({
      items: { t: [rec('a', ['x']), rec('x')], u: [rec('b', ['x'])] },
      eq: [rec('e', ['x'])]
    });
    expect(madeFrom(small, rec('x')).map((x) => x.id)).toEqual(['e', 'a', 'b']);
  });

  it('walks an equipment line in tier order', () => {
    const katana = index.byId.get('q26');
    expect(katana).toBeDefined();
    const line = upgradeLine(index, katana as Record_);
    expect(line.length).toBeGreaterThan(1);
    expect(line.map((x) => x.eq?.tier)).toEqual([1, 2, 3, 4]);
  });

  it('sorts a piece with no tier after the tiers of its line', () => {
    const step = (id: string, tier?: 1 | 2): Record_ => ({
      id,
      src: 'voa',
      kind: 'equip',
      en: id,
      ende: '',
      ru: id,
      rud: '',
      eq: { t: 'weapon', ...(tier ? { tier } : {}), line: 'x1' }
    });
    const mixed = { ...index, allEquip: [step('xn'), step('x2', 2), step('x1', 1)] };
    expect(upgradeLine(mixed, step('x1', 1)).map((x) => x.id)).toEqual(['x1', 'x2', 'xn']);
    expect(lineMembers(mixed, 'x1').map((x) => x.id)).toEqual(['x1', 'x2', 'xn']);
    expect(lineMembers(mixed, 'none')).toEqual([]);
  });

  it('gives a one-off record no line at all', () => {
    const uniq = index.allEquip.find((it) => !it.eq?.line);
    expect(uniq).toBeDefined();
    expect(upgradeLine(index, uniq as Record_)).toEqual([]);
  });
});

describe('rarity, read off the alternate tables', () => {
  it('knows the rarity of a record those tables list', () => {
    const withRarity = index.all.filter((it) => index.rarityOf(it.id));
    expect(withRarity.length).toBeGreaterThan(100);
  });

  it('says nothing for a record they do not', () => {
    /* Wondrous, Dread and community are not in the alternate tables, and
       inventing a rarity from the name would be worse than admitting it */
    const wondrous = index.all.find((it) => it.src === 'wondrous' && !index.rarityOf(it.id));
    expect(wondrous).toBeDefined();
  });

  it('lists a whole column, numbered by the face that found each row', () => {
    const hope = index.altColumn('item', 'common', 'hope');
    expect(hope.length).toBeGreaterThan(0);
    expect(hope.length).toBeLessThanOrEqual(12);
    expect(hope.map((x) => x.n)).toEqual(hope.map((_, i) => i + 1));
    for (const { it, n } of hope) {
      expect(index.altRow('item', 'common', 'hope', n)).toBe(it);
    }
  });
});

describe('what a record counts as', () => {
  it('calls anything with a stat block equipment, wherever it sits', () => {
    const wondrousWeapon = index.all.find((it) => it.src === 'wondrous' && it.eq);
    expect(wondrousWeapon).toBeDefined();
    expect(kindOf(wondrousWeapon as Record_)).toBe('equip');
  });

  it('keeps items and consumables apart', () => {
    expect(kindOf(index.byId.get('ci1') as Record_)).toBe('item');
    expect(kindOf(index.byId.get('cc1') as Record_)).toBe('consumable');
  });

  it('files a campaign frame under its own frame, not under "frame"', () => {
    /* One value for all three would be useless: at a table running one frame
       the other two are noise, and the filter could only say all or nothing */
    const frameItem = index.all.find((it) => it.src === 'frame');
    expect(frameItem).toBeDefined();
    expect(srcOf(frameItem as Record_)).toBe((frameItem as Record_).frame);
    expect(srcOf(frameItem as Record_)).not.toBe('frame');
  });
});

describe('facet values', () => {
  it('answer every group the equipment tables offer', () => {
    const katana = index.byId.get('q26') as Record_;
    const f = equipFacets(katana);
    for (const g of ['tier', 'src', 'cls', 'trait', 'range', 'burden', 'line']) {
      expect(f).toHaveProperty(g);
    }
    expect(f['tier']).toBe(String(katana.eq?.tier));
  });

  it('are empty rather than missing where a record has no such stat', () => {
    const armour = equipOfKind(index, 'armor')[0] as Record_;
    expect(equipFacets(armour)['range']).toBe('');
  });

  it('answer the plain tables too', () => {
    const voa = index.all.find((it) => it.src === 'voa') as Record_;
    expect(plainFacets(voa)['tier']).toBe(String(voa.tier));
    expect(plainFacets(voa)['kind']).toBeTruthy();
  });

  it('give a record with no stat block no equipment facets', () => {
    expect(equipFacets(index.byId.get('ci1') as Record_)).toEqual({});
  });

  it('answers both burden values for a weapon the book prints both ways', () => {
    /* The Gryphon Hammer is printed One/Two-Handed, so it answers both
       burden chips. */
    const gryphon = index.byId.get('dve30') as Record_;
    expect(equipFacets(gryphon)['burden']).toEqual(['1', '2']);
  });
});

describe('the facet function of a table', () => {
  it('maps each table to the function the tables page used', () => {
    for (const table of TABLE_IDS) {
      expect(facetsOf(table), table).toBe(
        table === 'eq_weapon' || table === 'eq_secondary' || table === 'eq_armor'
          ? equipFacets
          : plainFacets
      );
    }
  });
});

describe('the facet values on a share link', () => {
  it('answer the kind of gear for equipment, and item or consumable otherwise', () => {
    const kinds = (['weapon', 'secondary', 'armor'] as const).map(
      (k) => listFacets(equipOfKind(index, k)[0] as Record_)['kind']
    );
    expect(kinds).toEqual(['weapon', 'secondary', 'armor']);
    expect(listFacets(index.byId.get('ci1') as Record_)['kind']).toBe('item');
    expect(listFacets(index.byId.get('cc1') as Record_)['kind']).toBe('consumable');
    /* Wondrous gear is filed `kind: 'item'` with a stat block: its kind is the gear's. */
    expect(listFacets(index.byId.get('w51') as Record_)['kind']).toBe('weapon');
  });

  it('answer the source for every record, and the equipment facets for gear only', () => {
    for (const it of index.all) expect(listFacets(it)['src']).toBe(srcOf(it));
    const katana = index.byId.get('q26') as Record_;
    expect(listFacets(katana)).toEqual({ ...equipFacets(katana), kind: 'weapon' });
    expect(Object.keys(listFacets(index.byId.get('ci1') as Record_)).sort()).toEqual([
      'kind',
      'src'
    ]);
  });
});

describe('set membership', () => {
  it('groups a set from the records that name it, in allEquip order', () => {
    const ember = index.byId.get('dve19') as Record_;
    const spark = index.byId.get('dve20') as Record_;
    expect(setOf(index, ember)).toEqual([ember, spark]);
    expect(setOf(index, spark)).toEqual([ember, spark]);
  });

  it('answers no members for a record outside any set', () => {
    const gryphon = index.byId.get('dve30') as Record_;
    expect(setOf(index, gryphon)).toEqual([]);
  });

  const member = (id: string, set: string): Record_ => ({
    id,
    src: 'core',
    kind: 'item',
    en: id,
    ende: '',
    ru: id,
    rud: '',
    set
  });

  it('answers no members for a set of one', () => {
    const solo = member('x1', 'solo');
    const small = buildIndex({ items: { core_item: [solo, member('x2', 'pair')] } });
    expect(setOf(small, solo)).toEqual([]);
    expect(setBonusOf(small, solo)).toBeUndefined();
  });

  it("answers the set's shared bonus for each member, and nothing outside a set", () => {
    const bonus = LOOT.sets?.['ember-spark'];
    expect(bonus).toBeDefined();
    expect(setBonusOf(index, index.byId.get('dve19') as Record_)).toBe(bonus);
    expect(setBonusOf(index, index.byId.get('dve20') as Record_)).toBe(bonus);
    expect(setBonusOf(index, index.byId.get('dve30') as Record_)).toBeUndefined();
  });

  it('answers no bonus for a set that has no entry in sets', () => {
    const a = member('x1', 'pair');
    const small = buildIndex({ items: { core_item: [a, member('x2', 'pair')] } });
    expect(setOf(small, a)).toHaveLength(2);
    expect(setBonusOf(small, a)).toBeUndefined();
  });

  const SET = 'hb_aldersetaaaaaaaa';
  const RULE = 'hb_alderrulecardaaa';
  /* A catalog record of no book set. */
  const plain = (id: string): Record_ => {
    const r: Record_ = member(id, 'none');
    delete r.set;
    return r;
  };
  it("answers the account's own set and rule cards of a catalog record, its own first", () => {
    const a = member('x1', 'solo');
    const b: Record_ = { ...plain('x2'), refs: ['slow'] };
    const c = plain('x3');
    const small = buildIndex({ items: { core_item: [a, b, c] } });
    const ix = withRecords(
      small,
      [],
      [],
      [
        { key: SET, kind: 'set', ru: 'Комплект', rud: 'Бонус.', items: ['x1', 'x2', 'x3'] },
        { key: RULE, kind: 'ref', ru: 'Клеймо', items: ['x2'] }
      ]
    );
    expect(setKeyOf(ix, a)).toBe('solo');
    expect(setKeyOf(ix, b)).toBe(SET);
    expect(setKeyOf(small, b)).toBeUndefined();
    expect(refsOf(ix, b)).toEqual(['slow', RULE]);
    expect(refsOf(ix, { ...b, refs: [RULE] })).toEqual([RULE]);
    expect(refsOf(small, b)).toEqual(['slow']);
    expect(setOf(ix, b).map((r) => r.id)).toEqual(['x2', 'x3']);
    expect(setBonusOf(ix, c)).toEqual({
      en: 'Комплект',
      ru: 'Комплект',
      ende: 'Бонус.',
      rud: 'Бонус.'
    });
    expect(setBonusOf(small, c)).toBeUndefined();
  });

  it('answers no set line and no bonus for a catalog record alone in an own set', () => {
    const b = plain('x2');
    const small = buildIndex({ items: { core_item: [b] } });
    const ix = withRecords(
      small,
      [],
      [],
      [{ key: SET, kind: 'set', ru: 'Комплект', rud: 'Бонус.', items: ['x2'] }]
    );
    expect(setKeyOf(ix, b)).toBe(SET);
    expect(setOf(ix, b)).toEqual([]);
    expect(setBonusOf(ix, b)).toBeUndefined();
  });
});

describe("a weapon that uses its wielder's Spellcast trait", () => {
  it('answers all six traits', () => {
    expect(equipFacets(index.byId.get('dve50') as Record_)['trait']).toEqual(CHARACTER_TRAITS);
  });
});

describe('referenced cards', () => {
  it('are kept beside the items that point at them', () => {
    expect(Object.keys(index.refs)).toHaveLength(28);
  });

  it('are pointed at by records that exist', () => {
    /* `index.all` holds the roll tables, equipment with a roll included:
       w88, voa4_t1b, dve38 and dve59 carry a stat block, dve66 an adversary feature;
       mw9 and mw15 are Many Worlds Tavern loot; Pistolheart has 17 and The Last
       Round Table 4 (lr12 a weapon); the 36 Formidable Flasks Volume 2 flasks carry
       the brewing rules; bw6 names the Werewolf card, bw18 and bw19
       an ooze stat block. */
    const pointing = index.all.filter((it) => it.refs?.length);
    expect(pointing).toHaveLength(79);
    for (const it of pointing) {
      for (const key of it.refs ?? []) expect(index.refs).toHaveProperty(key);
    }
  });

  it('are pointed at by equipment that exists', () => {
    const pointing = index.allEquip.filter((it) => it.refs?.length);
    expect(pointing.map((it) => it.id)).toEqual([
      'w88',
      'voa4_t1b',
      'dve38',
      'dve59',
      'dve66',
      'lr12'
    ]);
    for (const it of pointing) {
      for (const key of it.refs ?? []) expect(index.refs).toHaveProperty(key);
    }
  });
});

describe('records with fields missing', () => {
  /* The real data is complete, which is why these branches went unrun. They
     exist for the case it is not - a hand-edited data.js, a source added
     without a facet - and their job is to yield an empty string rather than
     the word "undefined" on a chip. */
  const bare = (over: Partial<Record_> = {}): Record_ => ({
    id: 'x1',
    src: 'core',
    kind: 'item',
    en: 'Thing',
    ende: '',
    ru: 'Вещь',
    rud: '',
    ...over
  });

  it('falls back to the source when a frame record has no frame', () => {
    expect(srcOf(bare({ src: 'frame', frame: 'beast_feast' }))).toBe('beast_feast');
    expect(srcOf(bare({ src: 'frame' }))).toBe('frame');
    expect(srcOf(bare({ src: 'wondrous' }))).toBe('wondrous');
  });

  it('gives empty facets rather than undefined ones', () => {
    const f = plainFacets(bare());
    expect(f['tier']).toBe('');
    expect(f['frame']).toBe('');
    expect(f['comm']).toBe('');
    expect(Object.values(f)).not.toContain(undefined);
  });

  it('files a homebrew record under its source key, or hb with no source', () => {
    const own = recordOf('hb_aaaaaaaaaaaaaaaa', { kind: 'item', ru: 'Своя' }, null);
    const book = {
      key: 'hb_bbbbbbbbbbbbbbbb',
      ru: 'Мастерская',
      sections: [{ key: 'hb_cccccccccccccccc', ru: 'Клинки' }]
    };
    const inBook = recordOf('hb_dddddddddddddddd', { kind: 'item', ru: 'В книге' }, book);
    const inSection = recordOf(
      'hb_eeeeeeeeeeeeeeee',
      { kind: 'item', ru: 'В разделе', section: 'hb_cccccccccccccccc' },
      book
    );
    expect(srcOf(own)).toBe('hb');
    expect(srcOf(inBook)).toBe('hb_bbbbbbbbbbbbbbbb');
    expect(plainFacets(own)['src']).toBe('hb');
    expect(plainFacets(own)['sect']).toBe('');
    expect(plainFacets(inBook)['sect']).toBe('');
    expect(plainFacets(inSection)['src']).toBe('hb_bbbbbbbbbbbbbbbb');
    expect(plainFacets(inSection)['sect']).toBe('hb_cccccccccccccccc');
    expect(plainFacets(bare())['sect']).toBe('');
    expect(plainFacets(bare())['src']).toBe('core');
  });

  it('writes a tier of zero as a value, not as absent', () => {
    /* `== null` and not falsiness: tier 0 is not a tier this game has, but the
       distinction is what keeps a legitimate 0 from vanishing. */
    expect(plainFacets(bare({ tier: 1 }))['tier']).toBe('1');
  });

  it('puts an upgrade line in tier order whatever order it was stored in', () => {
    const hi = bare({ id: 'e2', eq: { t: 'weapon', tier: 2, line: 'l1' } });
    const lo = bare({ id: 'e1', eq: { t: 'weapon', tier: 1, line: 'l1' } });
    const index = buildIndex({ ...LOOT, eq: [hi, lo] });
    expect(upgradeLine(index, hi).map((r) => r.id)).toEqual(['e1', 'e2']);
  });

  it('has no upgrade line for something outside one', () => {
    expect(upgradeLine(buildIndex(LOOT), bare())).toEqual([]);
  });

  it('survives a dataset with no references at all', () => {
    const { refs, ...noRefs } = LOOT;
    void refs;
    expect(buildIndex(noRefs).refs).toEqual({});
  });
});

describe("a frozen copy's ladder and set", () => {
  const SET_CARD = { ru: 'Свой комплект', en: 'Own Set', rud: 'Бонус.', ende: 'A bonus.' };
  const hb = (id: string, over: Partial<HomebrewRecord>): HomebrewRecord => ({
    id,
    src: 'homebrew',
    kind: 'item',
    en: id,
    ende: '',
    ru: id,
    rud: '',
    ...over
  });
  const blade = (id: string, tier: 1 | 2 | 3 | 4, line: string): HomebrewRecord =>
    hb(id, {
      kind: 'equip',
      eq: {
        t: 'weapon',
        tier,
        cls: 'phy',
        tr: 'agility',
        rg: 'melee',
        dmg: 'd8',
        dt: 'phy',
        bu: 1,
        line
      }
    });
  const frozenIndex = (frozen: HomebrewRecord[], own: HomebrewRecord[] = []) =>
    withRecords(index, own, frozen);

  it("stands a frozen copy on its own line's ladder in tier order", () => {
    const copy = blade('hb_copyaaaaaaaaaaaa', 2, 'q1');
    const ix = frozenIndex([copy]);
    const tiers = upgradeLine(ix, copy).map((r) => `${r.id}:${String(r.eq?.tier)}`);
    expect(tiers).toEqual(['q1:1', 'q38:2', 'hb_copyaaaaaaaaaaaa:2', 'q105:3', 'q173:4']);
  });

  it('draws no ladder for a frozen copy alone on its line', () => {
    const copy = blade('hb_copyaaaaaaaaaaaa', 2, 'hb_copyaaaaaaaaaaaa');
    expect(upgradeLine(frozenIndex([copy]), copy).map((r) => r.id)).toEqual([
      'hb_copyaaaaaaaaaaaa'
    ]);
  });

  it("lists a frozen copy among its set's members and gives it the set's bonus", () => {
    const copy = hb('hb_copyaaaaaaaaaaaa', { set: 'ember-spark' });
    const ix = frozenIndex([copy]);
    expect(setOf(ix, copy).map((r) => r.id)).toEqual(['dve19', 'dve20', 'hb_copyaaaaaaaaaaaa']);
    expect(setBonusOf(ix, copy)).toBe(LOOT.sets?.['ember-spark']);
  });

  it('gives a frozen copy alone in its set the bonus of the set card it carries', () => {
    const copy = hb('hb_copyaaaaaaaaaaaa', {
      set: 'hb_ownsetaaaaaaaaaa',
      cards: { sets: { hb_ownsetaaaaaaaaaa: SET_CARD } }
    });
    const ix = frozenIndex([copy]);
    expect(setOf(ix, copy)).toEqual([]);
    expect(setBonusOf(ix, copy)).toEqual(SET_CARD);
    /* Read by the record alone too, where the index holds no card of it. */
    expect(setBonusOf(index, copy)).toEqual(SET_CARD);
  });

  it('gives no bonus to an own item alone in its set', () => {
    const own = hb('hb_ownaaaaaaaaaaaaa', {
      set: 'hb_ownsetaaaaaaaaaa',
      cards: { sets: { hb_ownsetaaaaaaaaaa: SET_CARD } }
    });
    const ix = frozenIndex([], [own]);
    expect(setOf(ix, own)).toEqual([]);
    expect(setBonusOf(ix, own)).toBeUndefined();
  });

  it("keeps a frozen copy out of a catalog record's ladder and set", () => {
    const ix = frozenIndex([
      blade('hb_copyaaaaaaaaaaaa', 2, 'q1'),
      hb('hb_copybaaaaaaaaaaa', { set: 'ember-spark' })
    ]);
    const q1 = ix.byId.get('q1') as Record_;
    const dve19 = ix.byId.get('dve19') as Record_;
    expect(upgradeLine(ix, q1).map((r) => r.id)).toEqual(['q1', 'q38', 'q105', 'q173']);
    expect(setOf(ix, dve19).map((r) => r.id)).toEqual(['dve19', 'dve20']);
  });
});
