/* The whole-catalog roll: the pool counts of the shipped catalog, the tier rule, the
   source rows, the upgrade lines, the own items and the draw without repeats. */

import { describe, expect, it } from 'vitest';
import { readLoot } from '../test/loot.js';
import {
  DRAW_BOOKS,
  DRAW_TIERS,
  DRAW_TYPES,
  catalogEntries,
  catalogPools,
  clampCount,
  drawAny,
  drawByType,
  ownEntries,
  rerollOne,
  tierSet,
  type DrawChoice,
  type DrawEntry,
  type DrawPools,
  type DrawType
} from './catalogRoll.js';
import { buildIndex, type Loot } from './data.js';
import { FRAME_ORDER } from './frames.js';
import {
  recordOf,
  withRecords,
  type HomebrewContent,
  type HomebrewRecord
} from './homebrew.js';
import type { Random } from './roll.js';

const base = buildIndex(readLoot());
const entries = catalogEntries(base);
const ALL: DrawChoice = { tiers: [], books: [], frames: [] };
const FRAMES_ON: DrawChoice = { tiers: [], books: [], frames: [...FRAME_ORDER] };

const sizes = (pools: DrawPools): Record<DrawType | 'total', number> => {
  const out = { total: 0 } as Record<DrawType | 'total', number>;
  for (const t of DRAW_TYPES) {
    out[t] = pools.byType[t].length;
    out.total += out[t];
  }
  return out;
};

/* A sequence of fixed values, then the last one again. */
const seq =
  (...v: number[]): Random =>
  () =>
    v.length > 1 ? (v.shift() ?? 0) : (v[0] ?? 0);

describe('the pools of the shipped catalog', () => {
  it('counts every record once, frames off and on', () => {
    expect(sizes(catalogPools(entries, ALL))).toEqual({
      weapon: 275,
      secondary: 70,
      armor: 72,
      item: 550,
      consumable: 307,
      total: 1274
    });
    expect(sizes(catalogPools(entries, FRAMES_ON))).toEqual({
      weapon: 306,
      secondary: 82,
      armor: 79,
      item: 550,
      consumable: 309,
      total: 1326
    });
  });

  it('counts each tier, frames off and on', () => {
    const at = (tiers: DrawChoice['tiers'], frames: DrawChoice['frames']) =>
      sizes(catalogPools(entries, { tiers, books: [], frames }));
    /* Weapon, secondary, armor, item, consumable at tiers 1-4, A and C. */
    const row = (t: Record<DrawType | 'total', number>) => [
      t.weapon,
      t.secondary,
      t.armor,
      t.item,
      t.consumable
    ];
    expect(DRAW_TIERS.map((t) => row(at([t], [])))).toEqual([
      [73, 22, 12, 373, 216],
      [140, 39, 32, 434, 244],
      [140, 33, 29, 397, 229],
      [113, 27, 29, 338, 195],
      [1, 0, 0, 7, 1],
      [0, 0, 0, 5, 0]
    ]);
    expect(DRAW_TIERS.map((t) => row(at([t], [...FRAME_ORDER])))).toEqual([
      [104, 34, 19, 373, 218],
      [146, 44, 35, 434, 246],
      [146, 38, 32, 397, 231],
      [119, 32, 32, 338, 197],
      [1, 0, 0, 7, 1],
      [0, 0, 0, 5, 0]
    ]);
    expect(at(['1'], []).total).toBe(696);
    expect(at(['1'], [...FRAME_ORDER]).total).toBe(748);
    expect(at(['C'], [])).toEqual({
      weapon: 0,
      secondary: 0,
      armor: 0,
      item: 5,
      consumable: 0,
      total: 5
    });
    expect(at(['A'], []).total).toBe(9);
  });

  it('counts a line once at two tiers', () => {
    expect(sizes(catalogPools(entries, { tiers: ['1', '2'], books: [], frames: [] }))).toEqual({
      weapon: 149,
      secondary: 44,
      armor: 34,
      item: 452,
      consumable: 252,
      total: 931
    });
  });

  it('puts a record with no tier in each pool of tiers 1-4 and in no pool of A or C', () => {
    const untiered = entries.find((e) => e.tiers.length === 0);
    expect(untiered).toBeDefined();
    const holds = (tier: (typeof DRAW_TIERS)[number]): boolean =>
      catalogPools(entries, { tiers: [tier], books: [], frames: [] }).byType[
        untiered?.type ?? 'item'
      ].some((u) => u.ids.includes(untiered?.id ?? ''));
    expect(DRAW_TIERS.map(holds)).toEqual([true, true, true, true, false, false]);
    expect(
      sizes(catalogPools(entries, { tiers: ['1', '2', '3', '4'], books: [], frames: [] })).total
    ).toBe(1260);
  });

  it('fills tier 4 with Formidable Flasks from its loot with no tier', () => {
    expect(sizes(catalogPools(entries, { tiers: ['4'], books: ['ff'], frames: [] }))).toEqual({
      weapon: 0,
      secondary: 0,
      armor: 0,
      item: 0,
      consumable: 42,
      total: 42
    });
  });

  it('holds no starting inventory and no record twice', () => {
    const starting = new Set((base.rows.get('starting') ?? []).map((r) => r.id));
    expect(entries.some((e) => starting.has(e.id))).toBe(false);
    expect(new Set(entries.map((e) => e.id)).size).toBe(entries.length);
  });

  it('narrows by book, and a book pick leaves the frames to their own row', () => {
    const core = sizes(catalogPools(entries, { tiers: [], books: ['core'], frames: [] }));
    const frames = sizes(
      catalogPools(entries, { tiers: [], books: ['core'], frames: ['beast_feast'] })
    );
    expect(core.total).toBeGreaterThan(0);
    expect(frames.total).toBeGreaterThan(core.total);
    expect(DRAW_BOOKS).toHaveLength(14);
    expect(DRAW_BOOKS.at(-1)).toBe('community');
  });
});

describe('tierSet', () => {
  it('takes the book tier, else the advice for the rarity, else none', () => {
    expect(tierSet({ eq: { t: 'weapon', tier: 3 } })).toEqual(['3']);
    expect(tierSet({ tier: 'C' })).toEqual(['C']);
    expect(tierSet({}, 'rare')).toEqual(['2', '3']);
    expect(tierSet({}, 'legendary')).toEqual(['3', '4']);
    expect(tierSet({})).toEqual([]);
  });

  it('reads the printed rarity after the alternate tables and the book tier', () => {
    expect(tierSet({ print_rarity: 'uncommon' })).toEqual(['1', '2']);
    expect(tierSet({ print_rarity: 'uncommon' }, 'legendary')).toEqual(['3', '4']);
    expect(tierSet({ tier: 2, print_rarity: 'legendary' })).toEqual(['2']);
    expect(base.byId.get('mw14')?.print_rarity).toBe('legendary');
    expect(entries.find((e) => e.id === 'mw14')?.tiers).toEqual(['3', '4']);
  });
});

/* A small catalog: one two-tier line, two plain items and a consumable. */
const SMALL: Loot = {
  items: {
    core_item: [
      { id: 'i1', src: 'core', kind: 'item', en: 'A', ende: '', ru: 'А', rud: '' },
      { id: 'i2', src: 'core', kind: 'item', en: 'B', ende: '', ru: 'Б', rud: '' }
    ],
    core_consumable: [
      { id: 'c1', src: 'core', kind: 'consumable', en: 'C', ende: '', ru: 'В', rud: '' }
    ]
  },
  eq: [
    {
      id: 'w1',
      src: 'core',
      kind: 'equip',
      en: 'W1',
      ende: '',
      ru: 'О1',
      rud: '',
      eq: { t: 'weapon', tier: 1, line: 'w1' }
    },
    {
      id: 'w2',
      src: 'core',
      kind: 'equip',
      en: 'W2',
      ende: '',
      ru: 'О2',
      rud: '',
      eq: { t: 'weapon', tier: 2, line: 'w1' }
    }
  ]
};
const small = buildIndex(SMALL);
const smallPools = catalogPools(catalogEntries(small), ALL);

describe('the draw', () => {
  it('draws no record and no line twice, in type order', () => {
    const ids = drawAny(smallPools, 10, seq(0.99, 0.5, 0, 0.3, 0.7));
    expect(ids).toHaveLength(4);
    expect(new Set(ids).size).toBe(4);
    expect(ids.filter((id) => id === 'w1' || id === 'w2')).toHaveLength(1);
    expect(['w1', 'w2']).toContain(ids[0]);
    expect(ids.at(-1)).toBe('c1');
  });

  it('draws a count per type and stops at the pool', () => {
    const ids = drawByType(smallPools, { weapon: 3, item: 1, consumable: 0 }, () => 0);
    expect(ids).toEqual(['w1', 'i1']);
  });

  it('removes the whole line of an excluded rung at every tier', () => {
    for (let r = 0; r < 1; r += 0.1) {
      const random: Random = () => r;
      expect(drawAny(smallPools, 4, random, ['w2'])).not.toContain('w1');
      expect(drawByType(smallPools, { weapon: 2 }, random, ['w2'])).toEqual([]);
      expect(rerollOne(smallPools, 'weapon', ['w1'], random)).toBeNull();
    }
  });

  it('rerolls one card from the pool minus the cards on screen', () => {
    expect(rerollOne(smallPools, 'item', ['i1'], () => 0)).toBe('i2');
    expect(rerollOne(smallPools, 'item', ['i1', 'i2'], () => 0)).toBeNull();
  });

  it('shows a line at a random picked tier and at the one picked tier', () => {
    expect(drawByType(smallPools, { weapon: 1 }, seq(0, 0.99))).toEqual(['w2']);
    const two = catalogPools(catalogEntries(small), { tiers: ['2'], books: [], frames: [] });
    expect(drawByType(two, { weapon: 1 }, () => 0)).toEqual(['w2']);
  });

  it('clamps a count to the cap, the pool and the floor', () => {
    expect(clampCount(11, 100)).toBe(10);
    expect(clampCount(7, 5)).toBe(5);
    expect(clampCount(0, 5, 1)).toBe(1);
    expect(clampCount(3, 0, 1)).toBe(0);
    expect(clampCount(-2, 5)).toBe(0);
  });
});

const content = (over: Partial<HomebrewContent>): HomebrewContent => ({
  kind: 'equip',
  en: 'Own',
  ru: 'Своё',
  ...over
});
const ownOf = (key: string, c: HomebrewContent): HomebrewRecord =>
  recordOf(key, c, null, [], 'hid-' + key);

const rung = base.allEquip.find((it) => it.eq?.line && it.eq.line !== it.id);
const catalogLine = rung?.eq?.line ?? '';

describe('own items', () => {
  const weapon = ownOf('hb_ownweaponaaaaaaa', content({ eq: { t: 'weapon', tier: 2 } }));
  const signedIn = withRecords(base, [weapon], []);

  it('keeps an own weapon out of the pools with the switch off', () => {
    const off = catalogPools(catalogEntries(signedIn), ALL);
    expect(off.byType.weapon.some((u) => u.ids.includes(weapon.id))).toBe(false);
    expect(sizes(off).total).toBe(1274);
  });

  it('puts an own weapon in the primary pool exactly once with the switch on', () => {
    const own = ownEntries(signedIn.rows.get('homebrew') ?? []);
    const on = catalogPools([...catalogEntries(signedIn), ...own], ALL);
    const hits = DRAW_TYPES.flatMap((t) => on.byType[t]).filter((u) =>
      u.ids.includes(weapon.id)
    );
    expect(hits).toHaveLength(1);
    expect(on.byType.weapon.includes(hits[0] as never)).toBe(true);
    const books = catalogPools([...catalogEntries(signedIn), ...own], {
      tiers: [],
      books: ['hnf'],
      frames: []
    });
    expect(books.byType.weapon.some((u) => u.ids.includes(weapon.id))).toBe(true);
    const tier3 = catalogPools(own, { tiers: ['3'], books: [], frames: [] });
    expect(tier3.byType.weapon).toEqual([]);
  });

  it('reads the recordOf shape and joins only the own records of one own line', () => {
    const head = ownOf(
      'hb_ownheadaaaaaaaaa',
      content({ eq: { t: 'weapon', tier: 1, line: 'hb_ownheadaaaaaaaaa' } })
    );
    const next = ownOf(
      'hb_ownnextaaaaaaaaa',
      content({ eq: { t: 'weapon', tier: 2, line: 'hb_ownheadaaaaaaaaa' } })
    );
    const onCatalog = ownOf(
      'hb_owncatalogaaaaaa',
      content({ eq: { t: 'weapon', tier: 2, line: catalogLine } })
    );
    const own: DrawEntry[] = ownEntries([head, next, onCatalog]);
    expect(own.map((e) => [e.id, e.src, e.line, e.tiers])).toEqual([
      ['hb_ownheadaaaaaaaaa', 'own', 'hb_ownheadaaaaaaaaa', ['1']],
      ['hb_ownnextaaaaaaaaa', 'own', 'hb_ownheadaaaaaaaaa', ['2']],
      ['hb_owncatalogaaaaaa', 'own', 0, ['2']]
    ]);
    expect(own[0]?.hid).toBe(head.hid as string);
    const pools = catalogPools([...entries, ...own], ALL);
    const ownUnits = pools.byType.weapon.filter((u) =>
      u.ids.some((id) => id.startsWith('hb_'))
    );
    expect(ownUnits.map((u) => [...u.ids])).toEqual([
      ['hb_ownheadaaaaaaaaa', 'hb_ownnextaaaaaaaaa'],
      ['hb_owncatalogaaaaaa']
    ]);
    const line = pools.byType.weapon.find((u) => u.key === 'line:' + catalogLine);
    expect(line?.ids).not.toContain('hb_owncatalogaaaaaa');
    expect(line?.ids.length).toBeGreaterThan(1);
  });

  it('puts an own plain item with no tier in a tier-2 pool and keeps it out of cursed', () => {
    const plain = ownEntries([
      ownOf('hb_ownplainaaaaaaaa', { kind: 'item', en: 'Own', ru: 'Своё' })
    ]);
    const at = (tier: (typeof DRAW_TIERS)[number]) =>
      catalogPools(plain, { tiers: [tier], books: [], frames: [] }).byType.item.length;
    expect(at('2')).toBe(1);
    expect(at('C')).toBe(0);
  });

  it('counts three hundred own items into the pools and still stops a counter at ten', () => {
    const letters = (i: number): string =>
      String(i)
        .padStart(12, '0')
        .replace(/[0-9]/g, (d) => 'abcdefghij'.charAt(Number(d)));
    const many = Array.from({ length: 300 }, (_, i) =>
      ownOf('hb_many' + letters(i), { kind: 'item', en: 'Own', ru: 'Своё' })
    );
    const pools = catalogPools([...entries, ...ownEntries(many)], {
      tiers: ['2'],
      books: [],
      frames: []
    });
    expect(sizes(pools).item).toBe(434 + 300);
    expect(clampCount(50, pools.byType.item.length)).toBe(10);
  });
});
