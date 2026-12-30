/* What a roll page explains about itself. */

import { describe, expect, it } from 'vitest';
import { helpFor, isBold, isLink } from './help.js';
import type { Help, HelpLink, HelpPart } from './help.js';
import type { Lang } from './types.js';

const LANGS: Lang[] = ['ru', 'en'];
const SECTIONS = [
  'std',
  'alt',
  'wondrous',
  'dread',
  'voa',
  'dv',
  'arazo',
  'community',
  'mwt',
  'ph',
  'lr',
  'vh',
  'fa',
  'ff',
  'mt',
  'gb',
  'bw'
];

/** What one part reads as, so a paragraph can be compared as plain text. */
const partText = (part: HelpPart): string => {
  if (isLink(part)) return part.label;
  if (isBold(part)) return part.b;
  return part;
};

/** Everything a paragraph says, with the link labels in place. */
const textOf = (help: Help | null, i: number): string =>
  (help?.paragraphs[i]?.lead ?? '') + (help?.paragraphs[i]?.parts ?? []).map(partText).join('');

const linksOf = (help: Help | null): HelpLink[] =>
  (help?.paragraphs ?? []).flatMap((para) => para.parts.filter(isLink));

describe('the help for a section', () => {
  it('is written for every section that has one, in both languages', () => {
    for (const section of SECTIONS) {
      for (const lang of LANGS) {
        const help = helpFor(section, lang);
        expect(help, `${section}/${lang}`).not.toBe(null);
        expect(help?.paragraphs.length, `${section}/${lang}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('names every book as a link rather than as prose', () => {
    /* A source somebody cannot follow is a citation, not a source. Core rules
       is not in this list: it explains the core book's own tables and cites no
       supplement, so it has no link to check. */
    for (const section of SECTIONS.filter((s) => s !== 'std')) {
      for (const lang of LANGS) {
        const links = linksOf(helpFor(section, lang));
        expect(links.length, `${section}/${lang}`).toBeGreaterThan(0);
        for (const l of links) expect(l.href, `${section}/${lang}`).toMatch(/^https:\/\//);
      }
    }
  });

  it('carries all four volumes of Vault of Ages, not just the first', () => {
    /* One link where the live text has four would quietly drop three books. */
    const links = linksOf(helpFor('voa', 'ru'));
    expect(links.map((l) => l.label)).toEqual([
      'Vault of Ages Volume 1',
      'Volume 2',
      'Volume 3',
      'Volume 4'
    ]);
  });

  it('keeps the bold opening the live text gives a named rule', () => {
    const voa = helpFor('voa', 'ru');
    expect(voa?.paragraphs[1]?.lead).toBe('Стоимость Призыва.');
    /* And does not put one where the live text has none. */
    expect(voa?.paragraphs[0]?.lead).toBeUndefined();
  });

  it('answers the question the page raises: why not a die', () => {
    expect(textOf(helpFor('wondrous', 'ru'), 0)).toContain('Кости на такой диапазон не бывает');
    expect(textOf(helpFor('dread', 'ru'), 0)).toContain('Кости на такой диапазон не бывает');
    expect(textOf(helpFor('voa', 'ru'), 0)).toContain('Своей таблицы броска у книги нет');
  });

  it('holds the four placement lines of the book and nothing else on the Core rules page', () => {
    const leads = {
      ru: ['Обычная', 'Необычная', 'Редкая', 'Легендарная'],
      en: ['Common', 'Uncommon', 'Rare', 'Legendary']
    };
    for (const lang of LANGS) {
      const paragraphs = helpFor('std', lang)?.paragraphs ?? [];
      expect(paragraphs.map((p) => p.lead)).toEqual(leads[lang]);
      for (const para of paragraphs) {
        for (const part of para.parts) {
          if (typeof part === 'string') expect(part, lang).not.toMatch(/[<>]/);
        }
      }
    }
  });

  it('names each roll help button after its panel, in both languages', () => {
    const names: Record<string, [string, string]> = {
      std: ['Где какая редкость', 'Where each rarity is'],
      alt: ['Об этих таблицах', 'About these tables'],
      wondrous: ['Об этой таблице', 'About this table'],
      dread: ['Об этой книге', 'About this book'],
      voa: ['Об этой книге', 'About this book'],
      dv: ['Об этой книге', 'About this book'],
      arazo: ['Об этой книге', 'About this book'],
      mwt: ['Об этой книге', 'About this book'],
      ph: ['Об этой книге', 'About this book'],
      lr: ['Об этой книге', 'About this book'],
      vh: ['Об этой книге', 'About this book'],
      fa: ['Об этой книге', 'About this book'],
      ff: ['Об этой книге', 'About this book'],
      mt: ['Об этой книге', 'About this book'],
      gb: ['Об этой книге', 'About this book'],
      bw: ['Об этой книге', 'About this book'],
      community: ['Об этих предметах', 'About these items']
    };
    for (const section of SECTIONS) {
      expect(helpFor(section, 'ru')?.button, section).toBe(names[section]?.[0]);
      expect(helpFor(section, 'en')?.button, section).toBe(names[section]?.[1]);
    }
  });

  it('credits the alternate tables to the person who wrote them', () => {
    /* Not a book but a Reddit post, and the two links say different things -
       one names the author, the other the tables. Dropping either turns a
       credit into a claim. */
    for (const lang of LANGS) {
      const links = linksOf(helpFor('alt', lang));
      expect(links.map((l) => l.href)).toEqual([
        'https://www.reddit.com/user/PrinceOfNowhereee/',
        'https://www.reddit.com/r/daggerheart/comments/1v3z3gm/alternate_loot_tables_combining_hope_fear_with/'
      ]);
    }
    expect(linksOf(helpFor('alt', 'ru'))[1]?.label).toBe('пост на Reddit');
  });

  it('links Pistolheart, The Last Round Table and Escape the Veiled Halls to their product pages', () => {
    for (const lang of LANGS) {
      expect(linksOf(helpFor('ph', lang)).map((l) => l.href)).toEqual([
        'https://www.drivethrurpg.com/en/product/547537/pistolheart-volume-1',
        'https://www.drivethrurpg.com/en/product/564429/pistolheart-volume-2',
        'https://www.drivethrurpg.com/en/product/578612/pistolheart-volume-3'
      ]);
      expect(linksOf(helpFor('lr', lang)).map((l) => l.href)).toEqual([
        'https://heartofdaggers.com/products/the-last-round-table/'
      ]);
      expect(linksOf(helpFor('vh', lang)).map((l) => l.href)).toEqual([
        'https://heartofdaggers.com/products/escape-the-veiled-halls/'
      ]);
    }
    expect(textOf(helpFor('vh', 'ru'), 0)).toContain('В разделе 15 позиций');
    expect(textOf(helpFor('vh', 'en'), 0)).toContain("the adventure's 15 entries");
  });

  it("links each volume of Fitzgibbon's Antiques & Oddities and counts its 36 entries", () => {
    for (const lang of LANGS) {
      expect(linksOf(helpFor('fa', lang)).map((l) => l.href)).toEqual([
        'https://heartofdaggers.com/products/fitzgibbons-antiques-oddities-vol-1/',
        'https://heartofdaggers.com/products/fitzgibbons-antiques-oddities-vol-2/'
      ]);
    }
    expect(textOf(helpFor('fa', 'ru'), 0)).toContain('Бросок выбирает из 36 позиций');
    expect(textOf(helpFor('fa', 'en'), 0)).toContain('A roll picks from 36 entries');
    expect(textOf(helpFor('fa', 'ru'), 1)).toContain('Трансформацию');
    expect(textOf(helpFor('fa', 'en'), 1)).toContain('Transformation');
  });

  it('links both Formidable Flasks products and explains the 2d6 of family and flask', () => {
    for (const lang of LANGS) {
      expect(linksOf(helpFor('ff', lang)).map((l) => l.href)).toEqual([
        'https://heartofdaggers.com/products/formidable-flasks/',
        'https://heartofdaggers.com/products/formidable-flasks-and-how-to-brew-them/'
      ]);
    }
    expect(textOf(helpFor('ff', 'ru'), 0)).toContain('выберите семейство, потом бросьте d6');
    expect(textOf(helpFor('ff', 'en'), 0)).toContain('pick a family, then roll a d6');
    expect(textOf(helpFor('ff', 'ru'), 2)).toContain('варево, сваренное со Страхом');
    expect(textOf(helpFor('ff', 'en'), 2)).toContain('Fearbrewed');
  });

  it('links each volume of Mighty Treasures and counts its 28 entries', () => {
    for (const lang of LANGS) {
      expect(linksOf(helpFor('mt', lang)).map((l) => l.href)).toEqual([
        'https://heartofdaggers.com/products/mighty-treasures-volume-1/',
        'https://heartofdaggers.com/products/mighty-treasures-volume-2/'
      ]);
    }
    expect(textOf(helpFor('mt', 'ru'), 0)).toContain('Бросок выбирает из 28 позиций');
    expect(textOf(helpFor('mt', 'en'), 0)).toContain('A roll picks from 28 entries');
    expect(textOf(helpFor('mt', 'ru'), 1)).not.toContain('по томам');
    expect(textOf(helpFor('mt', 'en'), 1)).not.toContain('split by volume');
    expect(textOf(helpFor('mt', 'ru'), 2)).toContain('карточек правил у книги нет');
    expect(textOf(helpFor('mt', 'en'), 2)).toContain('the book has no rule cards');
  });

  it("links the product page of Grandam's Bags and counts its 24 entries", () => {
    for (const lang of LANGS) {
      expect(linksOf(helpFor('gb', lang))).toEqual([
        {
          href: 'https://heartofdaggers.com/products/grandams-bags-of-magic-mischief-and-merriment/',
          label: "Grandam's Bags of Magic, Mischief and Merriment"
        }
      ]);
    }
    expect(textOf(helpFor('gb', 'ru'), 0)).toContain(
      '24 позиций книги - 18 предметов, 4 расходника и 2 единицы оружия'
    );
    expect(textOf(helpFor('gb', 'en'), 0)).toContain(
      '24 entries - 18 items, 4 consumables and 2 weapons'
    );
    expect(textOf(helpFor('gb', 'ru'), 2)).toContain('карточек правил у книги нет');
    expect(textOf(helpFor('gb', 'en'), 2)).toContain('the book has no rule cards');
  });

  it('links the product page of Bog Witch, counts its 25 entries and names both parts', () => {
    for (const lang of LANGS) {
      expect(linksOf(helpFor('bw', lang))).toEqual([
        { href: 'https://heartofdaggers.com/products/bog-witch/', label: 'Bog Witch' }
      ]);
    }
    const ru = textOf(helpFor('bw', 'ru'), 0);
    const en = textOf(helpFor('bw', 'en'), 0);
    expect(ru).toContain('25 позиций книги - 23 расходника и 2 единицы оружия');
    expect(en).toContain('25 entries - 23 consumables and 2 weapons');
    expect(ru).toContain('21-25 - ещё пять находок из книги');
    expect(en).toContain('21-25 are five more finds from the book');
    expect(textOf(helpFor('bw', 'ru'), 2)).toContain('вынесены в карточки правил');
    expect(textOf(helpFor('bw', 'en'), 2)).toContain('the two adversaries are on rule cards');
  });

  it('counts the roll pool of Arazo and Pistolheart and sends the other tiers to the card', () => {
    expect(textOf(helpFor('arazo', 'ru'), 0)).toContain('Бросок выбирает из 27 позиций');
    expect(textOf(helpFor('arazo', 'en'), 0)).toContain('A roll picks from 27 entries');
    expect(textOf(helpFor('ph', 'ru'), 0)).toContain('Бросок выбирает из 45 позиций');
    expect(textOf(helpFor('ph', 'en'), 0)).toContain('A roll picks from 45 entries');
    expect(textOf(helpFor('arazo', 'ru'), 2)).toContain('в ряду «Ранг»');
    expect(textOf(helpFor('arazo', 'en'), 2)).toContain('in its "Tier" row');
    expect(textOf(helpFor('ph', 'ru'), 1)).toContain('в ряду «Ранг»');
    expect(textOf(helpFor('ph', 'en'), 1)).toContain('in its "Tier" row');
    for (const lang of LANGS)
      for (const key of ['arazo', 'ph']) {
        const help = helpFor(key, lang);
        const all = (help?.paragraphs ?? []).map((_, i) => textOf(help, i)).join(' ');
        expect(all, `${key}/${lang}`).not.toMatch(/свой номер|its own number/);
      }
  });

  it('links each Many Worlds Tavern realm to its own product page', () => {
    for (const lang of LANGS) {
      expect(linksOf(helpFor('mwt', lang)).map((l) => l.label)).toEqual([
        'Sporopolis',
        'Wagerwood',
        "Warrin' Warrens",
        'Godsvale',
        'Hornet Hold',
        'The Drome'
      ]);
    }
    expect(textOf(helpFor('mwt', 'ru'), 0)).toContain('Воюющие Норы - 21');
    expect(textOf(helpFor('mwt', 'en'), 0)).toContain("Warrin' Warrens 21");
    expect(textOf(helpFor('mwt', 'ru'), 0)).toContain('Оплот Шершней - 11, Дром - 17');
    expect(textOf(helpFor('mwt', 'en'), 0)).toContain('Hornet Hold 11 and The Drome 17');
  });

  it('writes no help for «Хоумбрю» and «Списки»', () => {
    for (const lang of LANGS) {
      expect(helpFor('homebrew', lang)).toBeNull();
      expect(helpFor('lists', lang)).toBeNull();
    }
  });

  it('has nothing to say about a section nobody wrote one for', () => {
    expect(helpFor('nonsense', 'ru')).toBe(null);
  });

  it('tells a bold word, a link and a plain run apart', () => {
    expect(isBold({ b: 'word' })).toBe(true);
    expect(isBold({ href: '/x', label: 'x' })).toBe(false);
    expect(isBold('plain')).toBe(false);
    expect(isLink({ href: '/x', label: 'x' })).toBe(true);
    expect(isLink({ b: 'word' })).toBe(false);
    expect(isLink('plain')).toBe(false);
  });
});

describe('the tables help, «Об этих данных»', () => {
  it.each(LANGS)('holds three data notes, each with a bold lead, in %s', (lang) => {
    const help = helpFor('tables', lang);
    expect(help?.paragraphs).toHaveLength(3);
    expect(help?.paragraphs.every((para) => !!para.lead)).toBe(true);
    expect(help?.button).toBe(lang === 'ru' ? 'Об этих данных' : 'About this data');
    expect(linksOf(help).map((l) => l.label)).toEqual(['daggerheart.su']);
    expect(textOf(help, 0)).toContain(
      lang === 'ru'
        ? 'Русский текст Core - перевод daggerheart.su; остальные переводы названы там же, в подвале.'
        : 'The Russian text of Core is the daggerheart.su translation; the footer credits the others.'
    );
  });
});
