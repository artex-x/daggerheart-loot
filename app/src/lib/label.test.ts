/* The words a badge and the line under a heading carry.
 *
 * Held against the real data rather than invented records where it can be:
 * every source in the catalog has to produce a label, and every record has to
 * land in a table, because a record that lands nowhere loses its "show in the
 * table" link and nobody notices until somebody looks for it. */

import { describe, expect, it } from 'vitest';
import { buildIndex } from './data.js';
import { dict } from './dict.js';
import { recordOf, type BookRef } from './homebrew.js';
import {
  FOLD_OWN,
  badgeKind,
  cardBadges,
  foldOwn,
  isCoreBook,
  kindGlyph,
  printSrc,
  relName,
  relOrder,
  relText,
  rowLine,
  setFolds,
  srcLabel,
  srcName,
  tableOf,
  whereFrom
} from './label.js';
import type { Record_ } from './types.js';
import { readLoot } from '../test/loot.js';

const LOOT = readLoot();
const index = buildIndex(LOOT);

const rec = (over: Partial<Record_>): Record_ => ({
  id: 'x1',
  src: 'core',
  kind: 'item',
  en: 'T',
  ende: '',
  ru: 'Т',
  rud: '',
  ...over
});

describe('which color the chip takes', () => {
  it('is one of two, and equipment counts as a thing you have', () => {
    expect(badgeKind(rec({ kind: 'item' }))).toBe('item');
    expect(badgeKind(rec({ kind: 'consumable' }))).toBe('cons');
    expect(badgeKind(rec({ kind: 'equip' }))).toBe('item');
  });
});

describe('the book a record comes from', () => {
  it('names each book', () => {
    expect(srcLabel(rec({ src: 'core' }), 'ru')).toBe('Core');
    expect(srcLabel(rec({ src: 'hnf' }), 'ru')).toBe('Hope & Fear');
    expect(srcLabel(rec({ src: 'wondrous' }), 'ru')).toBe('Wondrous Environments');
    expect(srcLabel(rec({ src: 'dread' }), 'ru')).toBe('Dread GM Toolbox');
    expect(srcLabel(rec({ src: 'voa' }), 'ru')).toBe('Vault of Ages');
    expect(srcLabel(rec({ src: 'dv' }), 'ru')).toBe("The Dragon's Vault");
    expect(srcLabel(rec({ src: 'arazo' }), 'ru')).toBe("Arazo's Artifacts");
  });

  it('names the frame, not its raw id', () => {
    expect(srcLabel(rec({ src: 'frame', frame: 'beast_feast' }), 'ru')).toBe('Пир зверей');
    expect(srcLabel(rec({ src: 'frame', frame: 'beast_feast' }), 'en')).toBe('Beast Feast');
    expect(srcLabel(rec({ src: 'frame' }), 'ru')).toBe('Сеттинг');
  });

  it('names the community, in the language on screen', () => {
    /* Beside other communities the book is obvious; the community is the thing
       that tells them apart. */
    const c = rec({ src: 'community', community: 'Highborne', community_ru: 'Великородное' });
    expect(srcLabel(c, 'ru')).toBe('Великородное');
    expect(srcLabel(c, 'en')).toBe('Highborne');
    expect(srcLabel(rec({ src: 'community' }), 'ru')).toBe('Предметы сообществ');
  });

  it('marks only the Core book as the default book', () => {
    expect(isCoreBook(rec({ src: 'core' }))).toBe(true);
    expect(isCoreBook(rec({ src: 'core', frame: 'beast_feast' }))).toBe(false);
    expect(isCoreBook(rec({ src: 'hnf' }))).toBe(false);
    expect(isCoreBook(rec({ src: 'homebrew' }))).toBe(false);
  });

  it('falls back to the raw source rather than to nothing', () => {
    expect(srcLabel(rec({ src: 'somethingnew' }), 'ru')).toBe('somethingnew');
  });

  it('has something to say about every record in the data', () => {
    for (const it of index.searchable) {
      expect(srcLabel(it, 'ru'), it.id).not.toBe('');
      expect(srcLabel(it, 'en'), it.id).not.toBe('');
    }
  });
});

describe("the print card's source line", () => {
  it('names only the book for a shelved record', () => {
    expect(printSrc(rec({ src: 'core' }), 'ru')).toBe('Core');
  });

  it('names the community and then the book, because the card leaves the table', () => {
    const c = rec({ src: 'community', community: 'Highborne', community_ru: 'Великородное' });
    expect(printSrc(c, 'ru')).toBe('Предметы сообществ · Великородное');
    expect(printSrc(c, 'en')).toBe('Community items · Highborne');
  });

  it('names Many Worlds Tavern and then the realm', () => {
    const m = rec({ src: 'mwt', realm: 'sporopolis' });
    expect(printSrc(m, 'ru')).toBe('Many Worlds Tavern · Спорополис');
    expect(printSrc(m, 'en')).toBe('Many Worlds Tavern · Sporopolis');
  });

  it('names only the frame for a campaign-frame record', () => {
    /* Used to print the full path (`Снаряжение · Сеттинги · <frame>`), the
       same special case the stat line's tier word got - both dropped
       together once the owner settled on treating frame equipment like any
       other equipment. */
    const f = rec({ src: 'frame', frame: 'beast_feast' });
    expect(printSrc(f, 'ru')).toBe('Пир зверей');
    expect(printSrc(f, 'en')).toBe('Beast Feast');
  });
});

describe('naming a source key with no record behind it', () => {
  it('names each book', () => {
    expect(srcName('core', 'ru')).toBe('Core');
    expect(srcName('hnf', 'ru')).toBe('Hope & Fear');
    expect(srcName('wondrous', 'ru')).toBe('Wondrous Environments');
    expect(srcName('dread', 'ru')).toBe('Dread GM Toolbox');
    expect(srcName('voa', 'ru')).toBe('Vault of Ages');
    expect(srcName('dv', 'ru')).toBe("The Dragon's Vault");
    expect(srcName('arazo', 'en')).toBe("Arazo's Artifacts");
    expect(srcName('ph', 'ru')).toBe('Pistolheart');
    expect(srcName('lr', 'en')).toBe('The Last Round Table');
    expect(srcName('vh', 'ru')).toBe('Escape the Veiled Halls');
    expect(srcName('fa', 'en')).toBe("Fitzgibbon's Antiques & Oddities");
    expect(srcName('ff', 'ru')).toBe('Formidable Flasks');
    expect(srcName('mt', 'en')).toBe('Mighty Treasures');
    expect(srcName('gb', 'ru')).toBe("Grandam's Bags");
    expect(srcName('bw', 'ru')).toBe('Bog Witch');
  });

  it('names the community loot, which a share link offers as a source', () => {
    expect(srcName('community', 'ru')).toBe('Предметы сообществ');
    expect(srcName('community', 'en')).toBe('Community items');
  });

  it('falls through to a frame name', () => {
    expect(srcName('beast_feast', 'ru')).toBe('Пир зверей');
    expect(srcName('beast_feast', 'en')).toBe('Beast Feast');
  });

  it('falls back to the key itself for anything else', () => {
    expect(srcName('somethingnew', 'ru')).toBe('somethingnew');
  });
});

describe('which table a record is printed in', () => {
  it('sends Vault of Ages to its own table, stat block or not', () => {
    /* Two dozen of its pieces carry stats but live in the Vault's table, and
       the "show in the table" link must not land in the weapons section. */
    expect(tableOf(rec({ src: 'voa', eq: { t: 'weapon', tier: 1 } }))).toBe('voa');
  });

  it('sends roll-less campaign-frame equipment to its own table', () => {
    expect(tableOf(rec({ src: 'frame', eq: { t: 'weapon', tier: 1 } }))).toBe('other_frames');
  });

  it('sends equipment to the table for its kind', () => {
    expect(tableOf(rec({ src: 'core', eq: { t: 'weapon', tier: 1 } }))).toBe('eq_weapon');
    expect(tableOf(rec({ src: 'core', eq: { t: 'secondary', tier: 1 } }))).toBe('eq_secondary');
    expect(tableOf(rec({ src: 'core', eq: { t: 'armor', tier: 1 } }))).toBe('eq_armor');
  });

  it('leaves a piece with a roll number in its roll table', () => {
    /* Eleven Wondrous records carry a stat block and a place in the roll
       table; the roll number is what says which one they belong to. */
    expect(tableOf(rec({ src: 'wondrous', roll: 4, eq: { t: 'weapon', tier: 1 } }))).toBe(
      'wondrous'
    );
  });

  it('splits the two books by kind', () => {
    expect(tableOf(rec({ src: 'core', kind: 'item' }))).toBe('core_item');
    expect(tableOf(rec({ src: 'core', kind: 'consumable' }))).toBe('core_consumable');
    expect(tableOf(rec({ src: 'hnf', kind: 'item' }))).toBe('hnf_item');
    expect(tableOf(rec({ src: 'hnf', kind: 'consumable' }))).toBe('hnf_consumable');
  });

  it("sends Dragon's Vault loot and equipment to its own table", () => {
    expect(tableOf(rec({ src: 'dv', kind: 'item' }))).toBe('dv');
    /* The equipment rolls on the book's table, so the roll number wins. */
    expect(tableOf(index.byId.get('dve1') as Record_)).toBe('dv');
  });

  it("sends Arazo's Artifacts items, line heads and rungs to its own table", () => {
    expect(tableOf(index.byId.get('aa9') as Record_)).toBe('arazo');
    expect(tableOf(index.byId.get('aa20') as Record_)).toBe('arazo');
    expect(tableOf(index.byId.get('aa1') as Record_)).toBe('arazo');
  });

  it('sends Pistolheart, The Last Round Table and Escape the Veiled Halls to their own tables', () => {
    expect(tableOf(index.byId.get('ph2') as Record_)).toBe('ph');
    expect(tableOf(index.byId.get('ph72') as Record_)).toBe('ph');
    expect(tableOf(index.byId.get('lr3') as Record_)).toBe('lr');
    expect(tableOf(index.byId.get('vh9') as Record_)).toBe('vh');
  });

  it("keeps a Fitzgibbon's Antiques & Oddities weapon in its book's table, as its roll says", () => {
    expect(tableOf(index.byId.get('fa1') as Record_)).toBe('fa');
    expect(tableOf(index.byId.get('fa21') as Record_)).toBe('fa');
  });

  it('sends a basic flask and a named flask of Formidable Flasks to its one table', () => {
    expect(tableOf(index.byId.get('ff1') as Record_)).toBe('ff');
    expect(tableOf(index.byId.get('ff42') as Record_)).toBe('ff');
  });

  it("keeps a Mighty Treasures weapon and item in its book's table, as their roll says", () => {
    expect(tableOf(index.byId.get('mt1') as Record_)).toBe('mt');
    expect(tableOf(index.byId.get('mt28') as Record_)).toBe('mt');
  });

  it("keeps a Grandam's Bags weapon and item in its book's table, as their roll says", () => {
    expect(tableOf(index.byId.get('gb1') as Record_)).toBe('gb');
    expect(tableOf(index.byId.get('gb24') as Record_)).toBe('gb');
    expect(whereFrom(rec({ src: 'gb' }), 'ru')).toBe("Grandam's Bags");
    expect(srcLabel(rec({ src: 'gb' }), 'en')).toBe("Grandam's Bags");
  });

  it("keeps a Bog Witch weapon and potion in its book's table, as their roll says", () => {
    expect(tableOf(index.byId.get('bw1') as Record_)).toBe('bw');
    expect(tableOf(index.byId.get('bw22') as Record_)).toBe('bw');
    expect(whereFrom(rec({ src: 'bw' }), 'ru')).toBe('Bog Witch');
    expect(srcLabel(rec({ src: 'bw' }), 'en')).toBe('Bog Witch');
  });

  it('places every record in the data somewhere', () => {
    for (const it of index.searchable) {
      expect(tableOf(it), it.id).not.toBe(null);
    }
  });

  it('has nowhere to send a source it does not know', () => {
    expect(tableOf(rec({ src: 'somethingnew' }))).toBe(null);
  });
});

describe('the line under the heading', () => {
  it('names the book and then the section inside it', () => {
    /* "Core - предметы" under a heading that already says Core would print the
       book twice, so the group and the sub are the two halves. */
    expect(whereFrom(rec({ src: 'core', kind: 'item' }), 'ru')).toBe('Core · Предметы');
    expect(whereFrom(rec({ src: 'hnf', kind: 'consumable' }), 'en')).toBe(
      'Hope & Fear · Consumables'
    );
  });

  it('gives a one-table book no second half', () => {
    expect(whereFrom(rec({ src: 'wondrous' }), 'ru')).toBe('Wondrous Environments');
    expect(whereFrom(rec({ src: 'dread' }), 'en')).toBe('Dread GM Toolbox');
  });

  it("names a supplement by its book, not by the tables page's supplements chip", () => {
    /* The stubs under i/ print this path; the supplements group is navigation only. */
    expect(whereFrom(rec({ src: 'arazo' }), 'en')).toBe("Arazo's Artifacts");
    expect(whereFrom(rec({ src: 'dv' }), 'ru')).toBe("The Dragon's Vault");
  });

  it('names the volume of a Pistolheart record and no section for an Escape the Veiled Halls record', () => {
    expect(whereFrom(rec({ src: 'ph', vol: 2 }), 'ru')).toBe('Pistolheart · Том 2');
    expect(whereFrom(rec({ src: 'vh' }), 'en')).toBe('Escape the Veiled Halls');
    expect(whereFrom(rec({ src: 'lr' }), 'en')).toBe('The Last Round Table');
    expect(srcLabel(rec({ src: 'ph', vol: 2 }), 'ru')).toBe('Pistolheart');
    expect(printSrc(rec({ src: 'vh' }), 'en')).toBe('Escape the Veiled Halls');
  });

  it("names a Fitzgibbon's Antiques & Oddities record by its book alone, with no volume", () => {
    expect(whereFrom(rec({ src: 'fa' }), 'en')).toBe("Fitzgibbon's Antiques & Oddities");
    expect(srcLabel(rec({ src: 'fa' }), 'ru')).toBe("Fitzgibbon's Antiques & Oddities");
    expect(printSrc(rec({ src: 'fa' }), 'ru')).toBe("Fitzgibbon's Antiques & Oddities");
  });

  it('names the family of a Formidable Flasks record after the book, and prints the book alone', () => {
    expect(whereFrom(rec({ src: 'ff', family: 'wild' }), 'ru')).toBe(
      'Formidable Flasks · Дикие Варева'
    );
    expect(whereFrom(rec({ src: 'ff', family: 'types' }), 'en')).toBe(
      'Formidable Flasks · Basic Flasks'
    );
    expect(srcLabel(rec({ src: 'ff', family: 'wild' }), 'en')).toBe('Formidable Flasks');
    expect(printSrc(rec({ src: 'ff', family: 'wild' }), 'ru')).toBe('Formidable Flasks');
  });

  it('names a Mighty Treasures record by its book alone, with no volume', () => {
    expect(whereFrom(rec({ src: 'mt' }), 'ru')).toBe('Mighty Treasures');
    expect(whereFrom(rec({ src: 'mt' }), 'en')).toBe('Mighty Treasures');
    expect(srcLabel(rec({ src: 'mt' }), 'ru')).toBe('Mighty Treasures');
    expect(printSrc(rec({ src: 'mt' }), 'en')).toBe('Mighty Treasures');
  });

  it('names the equipment slice, whichever piece (the last un-pinned group)', () => {
    expect(whereFrom(rec({ src: 'core', eq: { t: 'weapon', tier: 1 } }), 'ru')).toBe(
      'Снаряжение · Оружие'
    );
    expect(whereFrom(rec({ src: 'hnf', eq: { t: 'armor', tier: 1 } }), 'en')).toBe(
      'Equipment · Armor'
    );
  });

  it('uses the concise Other breadcrumb for starters and settings', () => {
    expect(whereFrom(rec({ starting: true }), 'ru')).toBe('Прочее · Стартовые');
    expect(whereFrom(rec({ starting: true }), 'en')).toBe('Other · Starting');
    const frame = rec({ src: 'frame', frame: 'beast_feast' });
    expect(whereFrom(frame, 'ru')).toBe('Прочее · Сеттинги · Пир зверей');
    expect(whereFrom(frame, 'en')).toBe('Other · Frames · Beast Feast');
  });

  it('completes the path with the community, the leaf it is sectioned by', () => {
    const c = rec({ src: 'community', community: 'Highborne', community_ru: 'Великородное' });
    expect(whereFrom(c, 'ru')).toBe('Предметы сообществ · Великородное');
    expect(whereFrom(c, 'en')).toBe('Community items · Highborne');
  });

  it('falls back to the source where there is no table', () => {
    expect(whereFrom(rec({ src: 'somethingnew' }), 'ru')).toBe('somethingnew');
  });

  it('says something for every record in the data', () => {
    for (const it of index.searchable) expect(whereFrom(it, 'ru'), it.id).not.toBe('');
  });
});

describe('a tag and a path, pinned apart', () => {
  /* One record of each shape the rule names, real data rather than invented
     records: `srcLabel` (the badge tag) and `whereFrom` (the record-page path)
     asserted side by side, so the two abstractions are pinned apart rather
     than one being derived from the other. */
  const shapes = ['ci61', 'hi61', 'f1', 'f95', 'cm1', 'voa2_a1', 'mw9', 'mw36', 'mw47', 'mw65'];

  it('never puts a path in a tag', () => {
    for (const id of shapes) {
      const it = index.byId.get(id);
      expect(it, id).toBeDefined();
      if (!it) continue;
      expect(srcLabel(it, 'ru')).not.toContain(' · ');
      expect(srcLabel(it, 'en')).not.toContain(' · ');
    }
  });

  it('pins the exact tag for each shape', () => {
    const byId = (id: string) => index.byId.get(id)!;
    expect(srcLabel(byId('ci61'), 'en')).toBe('Core');
    expect(srcLabel(byId('hi61'), 'en')).toBe('Hope & Fear');
    expect(srcLabel(byId('f1'), 'ru')).toBe('Пир зверей');
    expect(srcLabel(byId('f1'), 'en')).toBe('Beast Feast');
    expect(srcLabel(byId('f95'), 'ru')).toBe('Материнская Плата');
    expect(srcLabel(byId('f95'), 'en')).toBe('Motherboard');
    expect(srcLabel(byId('cm1'), 'ru')).toBe('Великородное');
    expect(srcLabel(byId('cm1'), 'en')).toBe('Highborne');
    expect(srcLabel(byId('voa2_a1'), 'en')).toBe('Vault of Ages');
    expect(srcLabel(byId('mw9'), 'ru')).toBe('Спорополис');
    expect(srcLabel(byId('mw47'), 'en')).toBe("Warrin' Warrens");
  });

  it('pins the exact path for each shape', () => {
    const byId = (id: string) => index.byId.get(id)!;
    expect(whereFrom(byId('ci61'), 'ru')).toBe('Прочее · Стартовые');
    expect(whereFrom(byId('hi61'), 'en')).toBe('Other · Starting');
    expect(whereFrom(byId('f1'), 'ru')).toBe('Прочее · Сеттинги · Пир зверей');
    expect(whereFrom(byId('f95'), 'ru')).toBe('Прочее · Сеттинги · Материнская Плата');
    expect(whereFrom(byId('cm1'), 'ru')).toBe('Предметы сообществ · Великородное');
    expect(whereFrom(byId('cm1'), 'en')).toBe('Community items · Highborne');
    expect(whereFrom(byId('voa2_a1'), 'en')).toBe('Vault of Ages · Artifact');
    expect(whereFrom(byId('voa2_c1'), 'ru')).toBe('Vault of Ages · Проклятый предмет');
    expect(whereFrom(byId('voa1_t1a'), 'en')).toBe('Vault of Ages');
    /* Many Worlds Tavern: an item, a consumable, a weapon and an armor, each in its realm. */
    expect(whereFrom(byId('mw9'), 'ru')).toBe('Many Worlds Tavern · Спорополис');
    expect(whereFrom(byId('mw36'), 'en')).toBe('Many Worlds Tavern · Wagerwood');
    expect(whereFrom(byId('mw47'), 'en')).toBe("Many Worlds Tavern · Warrin' Warrens");
    expect(whereFrom(byId('mw65'), 'ru')).toBe('Many Worlds Tavern · Долина Богов');
    expect(whereFrom(byId('mw85'), 'ru')).toBe('Many Worlds Tavern · Оплот Шершней');
    expect(whereFrom(byId('mw100'), 'en')).toBe('Many Worlds Tavern · The Drome');
    expect(tableOf(byId('mw47'))).toBe('mwt');
  });
});

describe('a homebrew item', () => {
  const alder: BookRef = {
    key: 'hb_alderworkshopaaa',
    ru: 'Мастерская Ольхи',
    en: 'Alder Workshop',
    sections: [{ key: 'hb_sectbladesaaaaaa', ru: 'Холодное оружие', en: 'Blades' }]
  };
  const plain = recordOf('hb_engravedringaaaa', { kind: 'item', ru: 'Кольцо' }, null);
  const inSource = recordOf('hb_capaaaaaaaaaaaaa', { kind: 'item', en: 'Cap' }, alder);
  const inSection = recordOf(
    'hb_emberaxeaaaaaaaa',
    { kind: 'item', ru: 'Топор', section: 'hb_sectbladesaaaaaa' },
    alder
  );
  const englishSource = recordOf(
    'hb_whispercapaaaaaa',
    { kind: 'item', en: 'Cap' },
    { key: 'hb_englishbookaaaaa', en: 'Tinker Guild' }
  );

  it('tags the default source by its word and a named one with the Latin mark', () => {
    expect(srcLabel(plain, 'ru')).toBe('Хоумбрю');
    expect(srcLabel(plain, 'en')).toBe('Homebrew');
    expect(srcLabel(inSource, 'ru')).toBe('Мастерская Ольхи (HB)');
    expect(srcLabel(inSource, 'en')).toBe('Alder Workshop (HB)');
    expect(srcLabel(englishSource, 'ru')).toBe('Tinker Guild (HB)');
  });

  it('walks the path from the group through the source to the section', () => {
    expect(whereFrom(plain, 'ru')).toBe('Хоумбрю');
    expect(whereFrom(inSource, 'en')).toBe('Homebrew · Alder Workshop');
    expect(whereFrom(inSection, 'ru')).toBe('Хоумбрю · Мастерская Ольхи · Холодное оружие');
    expect(whereFrom(englishSource, 'ru')).toBe('Хоумбрю · Tinker Guild');
  });

  it('prints the path on a card and has the homebrew table', () => {
    expect(printSrc(inSection, 'en')).toBe('Homebrew · Alder Workshop · Blades');
    expect(tableOf(inSection)).toBe('homebrew');
    expect(
      tableOf(
        recordOf(
          'hb_aaaaaaaaaaaaaaaa',
          { kind: 'equip', ru: 'Щит', eq: { t: 'armor', tier: 1, as: 1, th: [1, 2] } },
          null
        )
      )
    ).toBe('homebrew');
  });
});

describe('a relation of a catalog record to homebrew records', () => {
  const own = (id: string, ru: string, en: string): Record_ =>
    rec({ id, src: 'homebrew', ru, en });
  const ownN = (n: number): Record_[] =>
    Array.from({ length: n }, (_, i) =>
      own(`hb_${String(i)}`, `Свой ${String(i)}`, `Own ${String(i)}`)
    );
  const cat = (id: string): Record_ => {
    const r = index.byId.get(id);
    if (!r) throw new Error(`The catalog lacks ${id}. Pick an id that data.json holds`);
    return r;
  };

  it('marks a homebrew name with (HB) in both languages and leaves a catalog name as it is', () => {
    const hb = own('hb_a', 'Мешок', 'Sack');
    expect(relName(hb, 'ru')).toBe('Мешок (HB)');
    expect(relName(hb, 'en')).toBe('Sack (HB)');
    expect(relName(cat('ci1'), 'ru')).toBe(cat('ci1').ru);
    expect(relName(cat('ci1'), 'en')).toBe(cat('ci1').en);
  });

  it('keeps a name that holds a replacement pattern', () => {
    expect(relName(own('hb_a', 'Мешок $& и $1', 'Sack $&'), 'ru')).toBe('Мешок $& и $1 (HB)');
    expect(relName(own('hb_a', 'Мешок', "Sack $'"), 'en')).toBe("Sack $' (HB)");
  });

  it('puts the catalog records first in their order, then the homebrew ones by name in the language on screen', () => {
    const b = own('hb_b', 'Альфа', 'Zulu');
    const a = own('hb_a', 'Яшма', 'Alpha');
    const list = [b, cat('q2'), a, cat('q1')];
    expect(relOrder(list, 'ru').map((r) => r.id)).toEqual(['q2', 'q1', 'hb_b', 'hb_a']);
    expect(relOrder(list, 'en').map((r) => r.id)).toEqual(['q2', 'q1', 'hb_a', 'hb_b']);
  });

  it('keeps every catalog record, the record itself and three homebrew records, and counts the rest', () => {
    for (const n of [0, 3, 15, 100, 1000]) {
      const list = [cat('q1'), ...ownN(n), cat('q2')];
      const { shown, more } = foldOwn(list, FOLD_OWN);
      expect(shown.map((r) => r.id)).toEqual([
        'q1',
        ...ownN(Math.min(n, 3)).map((r) => r.id),
        'q2'
      ]);
      expect(more).toBe(Math.max(0, n - 3));
    }
    const list = [cat('q1'), ...ownN(15)];
    const { shown, more } = foldOwn(list, FOLD_OWN, 'hb_4');
    expect(shown.map((r) => r.id)).toEqual(['q1', 'hb_0', 'hb_1', 'hb_2', 'hb_4']);
    expect(more).toBe(11);
  });

  it('writes a folded relation as text with «и ещё N» and "and N more"', () => {
    const list = [
      own('hb_b', 'Б', 'B'),
      cat('ci1'),
      own('hb_a', 'А', 'A'),
      own('hb_c', 'В', 'C')
    ];
    expect(relText(list, 'ru', 1)).toBe(`${cat('ci1').ru}, А (HB) и ещё 2`);
    expect(relText(list, 'en', 1)).toBe(`${cat('ci1').en}, A (HB) and 2 more`);
    expect(relText(list, 'en', FOLD_OWN)).toBe(`${cat('ci1').en}, A (HB), B (HB), C (HB)`);
    expect(relText([cat('ci1')], 'ru', 1)).toBe(cat('ci1').ru);
  });

  it('folds every member past the third under an own set, and only the homebrew ones under a book set', () => {
    const list = [cat('q1'), cat('q2'), cat('ci1'), cat('q23'), own('hb_a', 'А', 'A')];
    const own3 = foldOwn(list, FOLD_OWN, 'q2', setFolds('hb_aldersetaaaaaaaa'));
    expect(own3.shown.map((r) => r.id)).toEqual(['q1', 'q2', 'ci1', 'q23']);
    expect(own3.more).toBe(1);
    expect(foldOwn(list, FOLD_OWN, undefined, setFolds('saints-ensemble')).more).toBe(0);
    expect(foldOwn(list, FOLD_OWN, undefined, setFolds(undefined)).more).toBe(0);
    expect(relText(list, 'ru', 1, undefined, () => true)).toBe(`${cat('q1').ru} и ещё 4`);
  });
});

describe('cardBadges on a draft with no tier', () => {
  it('draws the type badge and no «Уникальное» from `eqType`', () => {
    const it0 = {
      id: 'x',
      src: 'hb',
      kind: 'equip',
      en: '',
      ende: '',
      ru: '',
      rud: ''
    } as const;
    const badges = cardBadges({ ...it0, eqType: 'armor' }, 'ru', dict('ru'));
    expect(badges.map((b) => b.cls)).toEqual(['eq-armor']);
  });
});

describe('kindGlyph', () => {
  it('draws the shield for armor, whatever the kind', () => {
    expect(kindGlyph('equip', 'armor')).toBe('kindArmor');
  });

  it('draws the swords for a primary and a secondary weapon', () => {
    expect(kindGlyph('equip', 'weapon')).toBe('kindWeapon');
    expect(kindGlyph('equip', 'secondary')).toBe('kindWeapon');
  });

  it('draws the flask for a consumable with no stat block', () => {
    expect(kindGlyph('consumable', undefined)).toBe('kindConsumable');
  });

  it('draws the gem for any other item', () => {
    expect(kindGlyph('item', undefined)).toBe('kindItem');
    expect(kindGlyph('equip', undefined)).toBe('kindItem');
  });
});

describe('rowLine, the one line of a compact list row', () => {
  const rec = (over: Partial<Record_>): Record_ => ({
    id: 'x',
    src: 'core',
    kind: 'item',
    en: 'X',
    ru: 'Х',
    ende: '',
    rud: '',
    ...over
  });
  const sword = rec({
    eq: {
      t: 'weapon',
      tier: 1,
      cls: 'phy',
      bu: 2,
      dmg: 'd8+1',
      dt: 'phy',
      tr: 'agility',
      rg: 'melee'
    }
  });

  it('gives a weapon its damage, range, burden and trait in that order', () => {
    expect(rowLine(sword, 'en', dict('en'))).toBe('d8+1 phy · Melee · Two-Handed · Agility');
    expect(rowLine(sword, 'ru', dict('ru'))).toMatch(/^d8\+1 физ · Вплотную · Двуручное · Про/);
  });

  it('drops a blank piece and keeps the rest in order', () => {
    const bare = rec({ eq: { t: 'secondary', tier: 1, dmg: 'd6', rg: 'close' } as never });
    expect(rowLine(bare, 'en', dict('en'))).toBe('d6 · Close');
  });

  it('gives armor its thresholds, then its score', () => {
    const armor = rec({ eq: { t: 'armor', tier: 2, th: [7, 15], as: 4 } as never });
    expect(rowLine(armor, 'en', dict('en'))).toBe('Thresholds 7/15 · Armor 4');
  });

  it('gives an item the first line of its text with no markup', () => {
    const potion = rec({
      kind: 'consumable',
      ende: '**Drink** to heal.\nSecond line.',
      rud: 'Выпейте, чтобы *лечиться*.'
    });
    expect(rowLine(potion, 'en', dict('en'))).toBe('Drink to heal.');
    expect(rowLine(potion, 'ru', dict('ru'))).toBe('Выпейте, чтобы лечиться.');
  });

  it('reads a list or a table that opens the text', () => {
    expect(rowLine(rec({ ende: '- one\n- two' }), 'en', dict('en'))).toBe('- one');
    expect(rowLine(rec({ ende: '| a | b |\n|---|---|\n| 1 | 2 |' }), 'en', dict('en'))).toBe(
      'a | b'
    );
  });

  it('falls to the text for an own equipment record with no stats', () => {
    const own = rec({ id: 'hb_x', src: 'homebrew', kind: 'equip', ende: 'Shiny.' });
    expect(rowLine(own, 'en', dict('en'))).toBe('Shiny.');
  });

  it('gives a record with no text and no stats no line', () => {
    expect(rowLine(rec({}), 'en', dict('en'))).toBe('');
    expect(rowLine(rec({ ende: '\n  \n' }), 'ru', dict('ru'))).toBe('');
  });
});
