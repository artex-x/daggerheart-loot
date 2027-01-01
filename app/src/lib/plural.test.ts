import { describe, expect, it } from 'vitest';
import { dict } from './dict.js';
import { countOf, plural } from './plural.js';

const COUNTS = [0, 1, 2, 5, 11, 12, 21, 22, 25, 101, 111];

describe('plural', () => {
  it('picksRussianOneFewManyByTheLastDigits', () => {
    const forms = '%n позиция|%n позиции|%n позиций';
    expect(COUNTS.map((n) => plural(n, forms, 'ru'))).toEqual([
      '0 позиций',
      '1 позиция',
      '2 позиции',
      '5 позиций',
      '11 позиций',
      '12 позиций',
      '21 позиция',
      '22 позиции',
      '25 позиций',
      '101 позиция',
      '111 позиций'
    ]);
  });

  it('picksEnglishOneForOneAndOtherForEveryOtherCount', () => {
    const forms = '%n item|%n items';
    for (const n of COUNTS) {
      expect(plural(n, forms, 'en')).toBe(n === 1 ? '1 item' : `${String(n)} items`);
    }
  });

  it('returnsAWordWhenTheFormHasNoNumber', () => {
    expect(plural(2, 'мешок|мешка|мешков', 'ru')).toBe('мешка');
  });

  it('fallsBackToTheLastFormWhenAFormIsMissing', () => {
    expect(plural(5, 'шт.', 'ru')).toBe('шт.');
    expect(plural(2, '%n x', 'en')).toBe('2 x');
  });

  it('givesEveryFormSetThreeRussianAndTwoEnglishForms', () => {
    const ru = dict('ru');
    const en = dict('en');
    const keys = (Object.keys(ru) as (keyof typeof ru)[]).filter((k) => ru[k].includes('|'));
    expect(keys).toContain('selectedN');
    for (const k of keys) {
      expect(ru[k].split('|'), k).toHaveLength(3);
      expect(en[k].split('|'), k).toHaveLength(2);
    }
  });

  it('agreesTheSelectionVerbWithTheCount', () => {
    const ru = dict('ru').selectedN;
    const en = dict('en').selectedN;
    expect([1, 4, 5, 21].map((n) => plural(n, ru, 'ru'))).toEqual([
      'Выбрана 1 позиция',
      'Выбрано 4 позиции',
      'Выбрано 5 позиций',
      'Выбрана 21 позиция'
    ]);
    expect([1, 21].map((n) => plural(n, en, 'en'))).toEqual([
      'Selected 1 item',
      'Selected 21 items'
    ]);
  });

  it('agreesTheRussianDroppedItemsToastAndAppendsTheEnglishCount', () => {
    const ru = dict('ru').droppedItems;
    const en = dict('en').droppedItems;
    expect([1, 2, 5, 21].map((n) => plural(n, ru, 'ru'))).toEqual([
      'Успех со Страхом: пропущено позиций, которых больше нет в данных: 1',
      'Успех со Страхом: пропущено позиций, которых больше нет в данных: 2',
      'Успех со Страхом: пропущено позиций, которых больше нет в данных: 5',
      'Успех со Страхом: пропущено позиций, которых больше нет в данных: 21'
    ]);
    expect([1, 2].map((n) => plural(n, en, 'en'))).toEqual([
      'Success with Fear: skipped, no longer in the data: 1',
      'Success with Fear: skipped, no longer in the data: 2'
    ]);
  });

  it('namesTheLimitAfterTheCountOnlyWhenTheLimitIsKnown', () => {
    const ru = dict('ru');
    const en = dict('en');
    expect(countOf(3, 50, ru.listsN, 'ru', ru.ofLimit)).toBe('3 списка из 50');
    expect(countOf(0, 20, ru.hbSourcesN, 'ru', ru.ofLimit)).toBe('0 источников из 20');
    expect(countOf(3, null, ru.listsN, 'ru', ru.ofLimit)).toBe('3 списка');
    expect(countOf(1, 100, en.hbCardsN, 'en', en.ofLimit)).toBe('1 card of 100');
    expect(countOf(5, null, en.hbCardsN, 'en', en.ofLimit)).toBe('5 cards');
  });
});
