/* The alternate tables: two dice with names instead of a sum.
 *
 * What is worth asserting is which four rows a pair of faces produces, that
 * each card says which die found it, and that the box a critical success
 * raises offers both tables and the step up - none of which a first paint
 * shows, because the page does not open on a crit. */

import { cleanup, render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App.svelte';
import '../test/pages.js';
import {
  fakeClipboard,
  fakeData,
  fakeEnv,
  fakeViewport,
  memoryRouter,
  noData
} from '../ports/index.js';
import type { Env } from '../ports/index.js';
import { expectNoA11yViolations } from '../test/a11y.js';
import type { Loot } from '../lib/data.js';
import type { Record_ } from '../lib/types.js';

afterEach(cleanup);

/* jsdom does not implement scrollIntoView: «Ещё» calls it once open. */
Element.prototype.scrollIntoView = vi.fn();

const row = (kind: 'item' | 'consumable', i: number): Record_ => ({
  id: `${kind[0] ?? ''}${String(i)}`,
  src: 'core',
  kind,
  roll: i,
  en: `${kind} ${String(i)}`,
  ende: 'Does a thing.',
  ru: `${kind === 'item' ? 'предмет' : 'расходник'} ${String(i)}`,
  rud: 'Делает что-то.'
});

const table = (kind: 'item' | 'consumable'): Record_[] =>
  Array.from({ length: 24 }, (_, i) => row(kind, i + 1));

/** A column of twelve ids, as the data stores one: the first half or the second. */
const col = (kind: 'item' | 'consumable', from: number): string[] =>
  Array.from({ length: 12 }, (_, i) => `${kind[0] ?? ''}${String(from + i)}`);

/* Three rarities are filled in: two to prove the chips change the columns, and
   legendary because a critical success there has no rarity to step up to.
   `rare` is left out on purpose - a table the data does not carry has to draw
   nothing rather than an empty grid. */
const LOOT: Loot = {
  items: { core_item: table('item'), core_consumable: table('consumable') },
  eq: [],
  refs: {},
  alt: {
    item: {
      common: { hope: col('item', 1), fear: col('item', 13) },
      uncommon: { hope: col('item', 13), fear: col('item', 1) },
      legendary: { hope: col('item', 1), fear: col('item', 1) }
    },
    consumable: {
      common: { hope: col('consumable', 1), fear: col('consumable', 13) },
      uncommon: { hope: col('consumable', 13), fear: col('consumable', 1) },
      legendary: { hope: col('consumable', 1), fear: col('consumable', 1) }
    }
  }
};

const at = (over: Partial<Env> = {}): Env =>
  fakeEnv({ router: memoryRouter('#/roll/alt'), data: fakeData(LOOT), ...over });

const options = (): string[] =>
  screen.queryAllByRole('article').map((a) => a.querySelector('h2')?.textContent.trim() ?? '');

const press = (name: string | RegExp): Promise<void> =>
  userEvent.click(screen.getByRole('button', { name }));

describe('a roll of two dice', () => {
  it('offers a row per column and kind, item before consumable', () => {
    /* The page opens on Hope 1 and Fear 2, which is not a crit. */
    render(App, { env: at() });
    expect(options()).toEqual(['предмет 1', 'предмет 14', 'расходник 1', 'расходник 14']);
  });

  it('badges each card with the die that found it and the face it showed', () => {
    render(App, { env: at() });
    const cards = screen.getAllByRole('article');
    expect(cards[0]).toHaveTextContent('Надежда');
    expect(cards[1]).toHaveTextContent('Страх');
    /* The face, not the record's own row number: card two is row 14 of the
       book and came up on a Fear die showing 2. */
    expect(cards[1]?.querySelector('.badge.num')?.textContent).toBe('2');
  });

  it('changes the columns when a rarity is chosen', async () => {
    render(App, { env: at() });
    await press(/Необычная/);
    expect(options()).toEqual(['предмет 13', 'предмет 2', 'расходник 13', 'расходник 2']);
  });

  it('rolls both dice at once', async () => {
    /* Both faces come off the same source of randomness, so a fixed one puts
       the pair on the same number - which is a crit, and is the only way to
       reach that box without typing. */
    render(App, { env: at({ random: () => 5 / 12 }) });
    await press('Бросить Кости Дуальности');
    expect(options()).toEqual(['предмет 6', 'предмет 18', 'расходник 6', 'расходник 18']);
  });

  it('drops a kind that is switched off', async () => {
    render(App, { env: at() });
    await press('Расходники');
    expect(options()).toEqual(['предмет 1', 'предмет 14']);
  });

  it('refuses to turn the last kind off, and says why', async () => {
    /* A roll with no kind on is a page that shows nothing and explains
       nothing. The live app refuses instead. */
    render(App, { env: at() });
    await press('Расходники');
    await press('Предметы');
    expect(options()).toEqual(['предмет 1', 'предмет 14']);
    expect(screen.getByText('Нужен хотя бы один тип')).toBeInTheDocument();
  });

  it('steps one die without touching the other', async () => {
    /* The two fields are separate numbers, and stepping Hope onto Fear is the
       one press that reaches a critical success from the opening pair. */
    render(App, { env: at() });
    await press('Кость Надежды: На единицу больше');
    expect(options()).toEqual(['предмет 2', 'предмет 14', 'расходник 2', 'расходник 14']);
    expect(screen.getByText('Критический успех!')).toBeInTheDocument();
  });

  it('opens a card over the page, and closes it again', async () => {
    /* The picture is the way in, and the card arrives in a dialog rather than
       replacing the roll behind it. */
    render(App, { env: at() });
    /* Four cards, four pictures: the first one is as good as any. */
    const first = screen.getAllByRole('button', { name: /^Открыть карточку: / })[0];
    if (first) await userEvent.click(first);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await press('Закрыть');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('the rarity and the two dice', () => {
  it('draws the rarity as neutral chips with no tier line from 761 px', () => {
    const { container } = render(App, { env: at() });
    const chip = screen.getByRole('button', { name: 'Обычная' });
    expect(chip).toHaveAttribute('aria-pressed', 'true');
    expect(chip.className).toContain('neutral');
    expect(container.querySelector('.chip small')).toBeNull();
    expect(screen.queryByRole('combobox', { name: 'Редкость' })).not.toBeInTheDocument();
  });

  it('draws the rarity as a select beside the roll button up to 760 px', async () => {
    render(App, { env: at({ viewport: fakeViewport('narrow') }) });
    /* The short label leaves the picker its room on a phone. */
    expect(screen.getByRole('button', { name: 'Бросить кости' })).toBeInTheDocument();
    const select = screen.getByRole('combobox', { name: 'Редкость' });
    await userEvent.selectOptions(select, 'uncommon');
    expect(options()).toEqual(['предмет 13', 'предмет 2', 'расходник 13', 'расходник 2']);
    expect(screen.queryByRole('button', { name: 'Необычная' })).not.toBeInTheDocument();
  });

  it('marks each die field with its d12 beside its word, not a hue alone', () => {
    const { container } = render(App, { env: at() });
    expect([...container.querySelectorAll('.dielbl')].map((l) => l.textContent)).toEqual([
      'Кость Надежды',
      'Кость Страха'
    ]);
    for (const box of container.querySelectorAll('.dv')) {
      expect(box).toHaveAttribute('aria-hidden', 'true');
      expect(box.querySelectorAll('svg.dieicon')).toHaveLength(1);
      expect(box.textContent).toBe('');
    }
    expect(container.querySelector('.dv.h')).not.toBeNull();
    expect(container.querySelector('.dv.f')).not.toBeNull();
    expect(screen.getByLabelText('Кость Надежды: Результат броска')).toBeInTheDocument();
  });

  it('reads both rows in the heading, and both faces after a typed number', async () => {
    render(App, { env: at() });
    expect(screen.getByRole('heading', { level: 2, name: 'Строки 1 и 2' })).toBeInTheDocument();
    await press('Кость Страха: На единицу больше');
    expect(screen.getByRole('heading', { level: 2, name: 'Бросок 1 и 3' })).toBeInTheDocument();
  });
});

describe('a critical success', () => {
  /** Steps Fear down onto Hope, which is one press from the opening pair. */
  const toCrit = (): Promise<void> => press('Кость Страха: На единицу меньше');

  it('is not on screen until the two dice agree', async () => {
    render(App, { env: at() });
    expect(screen.queryByText('Критический успех!')).not.toBeInTheDocument();
    await toCrit();
    expect(screen.getByText('Критический успех!')).toBeInTheDocument();
  });

  it('offers both tables, named apart, because either may be taken from', async () => {
    render(App, { env: at() });
    await toCrit();
    const itemLink = screen.getByRole('link', { name: /Таблица предметов/ });
    expect(itemLink).toHaveAttribute('href', '/tables/alt_item/common');
    expect(screen.getByRole('link', { name: /Таблица расходников/ })).toBeInTheDocument();
    /* `external` is the one icon carrying `opacity` (lib/icons.ts) - pins the
       inline style `Icon.svelte`'s `'opacity' in icon` branch produces, as a
       real assertion rather than an incidental render. */
    expect(itemLink.querySelector('svg')).toHaveStyle({ opacity: '0.7' });
  });

  it('leaves the label general when only one table is open', async () => {
    render(App, { env: at() });
    await press('Расходники');
    await toCrit();
    expect(screen.getByRole('link', { name: /Открыть таблицу/ })).toHaveAttribute(
      'href',
      '/tables/alt_item/common'
    );
  });

  it('steps the rarity up when the offer is taken', async () => {
    render(App, { env: at() });
    await toCrit();
    await press('Поднять до Необычной');
    /* The two columns are swapped between the rarities in this fixture, so a
       crit on 1 lands on row 13 by Hope and row 1 by Fear - which is the point:
       the chip changed the table, not the dice. */
    expect(options()).toEqual(['предмет 13', 'предмет 1', 'расходник 13', 'расходник 1']);
  });

  it('offers no step up from the top rarity', async () => {
    render(App, { env: at() });
    await press(/Легендарная/);
    await toCrit();
    /* The box is there - a crit still hands over the whole rarity - and only
       the step up is missing, because there is nothing above legendary. */
    expect(screen.getByText('Критический успех!')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Поднять/ })).not.toBeInTheDocument();
  });
});

describe('handing the roll over', () => {
  it('copies every option with the OR spelled out', async () => {
    const clip = fakeClipboard();
    render(App, { env: at({ clipboard: clip }) });
    await press('Скопировать все варианты');
    const text = clip.last.rich?.plain ?? '';
    expect(text).toContain('предмет 1');
    expect(text.match(/- ИЛИ -/g)).toHaveLength(3);
  });

  it('toasts its own wording, not the generic text-copied message', async () => {
    render(App, { env: at({ clipboard: fakeClipboard() }) });
    await press('Скопировать все варианты');
    expect(screen.getByText('Варианты скопированы')).toBeInTheDocument();
    expect(screen.queryByText('Текст скопирован')).not.toBeInTheDocument();
  });

  it('reports a copied name from a card, which the panel announces', async () => {
    const clip = fakeClipboard();
    render(App, { env: at({ clipboard: clip }) });
    const more = screen.getAllByRole('button', { name: /^Ещё: / })[0];
    if (more) await userEvent.click(more);
    await userEvent.click(screen.getByRole('menuitem', { name: 'Скопировать название' }));
    expect(clip.last.text).toBe('предмет 1');
    expect(screen.getByText('Название скопировано')).toBeInTheDocument();
  });

  it('says so when the clipboard refuses', async () => {
    render(App, { env: at({ clipboard: fakeClipboard({ fail: true }) }) });
    await press('Скопировать все варианты');
    expect(screen.getByText('Не получилось скопировать')).toBeInTheDocument();
  });
});

describe('the other language', () => {
  it('names both dice and the tables the crit opens', async () => {
    render(App, { env: at() });
    await press('EN');
    /* The heading names the job; the lit pill names the page. */
    expect(screen.getByRole('heading', { level: 1, name: 'Roll' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Alternate tables' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(screen.getByText('Hope Die')).toBeInTheDocument();
    expect(screen.getByText('Fear Die')).toBeInTheDocument();
    await press('Fear Die: One lower');
    expect(screen.getByRole('button', { name: 'Bump to Uncommon' })).toBeInTheDocument();
  });

  it('opens the tables at their English path in English', async () => {
    const { container } = render(App, { env: at() });
    await press('EN');
    await press('Fear Die: One lower');
    const links = [...container.querySelectorAll('a[href*="/tables/alt_"]')].map(
      (a) => a.getAttribute('href') ?? ''
    );
    expect(links.length).toBeGreaterThan(0);
    for (const href of links) expect(href.startsWith('/en/tables/alt_'), href).toBe(true);
    await expectNoA11yViolations(container);
  });
});

describe('a rarity the data has no columns for', () => {
  it('draws no cards rather than an empty grid', async () => {
    /* Only two rarities are filled in here. The live app drops a row it cannot
       find; nothing may invent one. */
    render(App, { env: at() });
    await press(/Редкая/);
    expect(options()).toHaveLength(0);
  });
});

describe('a dataset that did not load', () => {
  it('says so rather than drawing an empty roll', () => {
    render(App, { env: fakeEnv({ router: memoryRouter('#/roll/alt'), data: noData() }) });
    expect(screen.getByRole('heading', { level: 1, name: 'Бросок' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Альтернативные таблицы' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(options()).toHaveLength(0);
  });
});

describe('the help', () => {
  it('explains what the two columns mean', async () => {
    render(App, { env: at() });
    await press('Об этих таблицах');
    expect(screen.getByText(/по смыслу/)).toBeInTheDocument();
  });
});

describe('accessibility', () => {
  it('names the roll in a hidden status, and the results are no live region', () => {
    /* A menu opens inside the results: a live region there would read the card again. */
    const { container } = render(App, { env: at() });
    const results = container.querySelector('.results');
    expect(results).not.toHaveAttribute('role');
    expect(results).not.toHaveAttribute('aria-live');
    const said = container.querySelector('.said[role="status"]');
    expect(said?.textContent).not.toBe('');
  });

  it('has no axe violations on the page', async () => {
    const { container } = render(App, { env: at() });
    await expectNoA11yViolations(container);
  });
});
