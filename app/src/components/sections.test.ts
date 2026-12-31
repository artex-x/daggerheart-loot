/* The four roll pages that choose a part of their book first.
 *
 * Driven through App, which is what covers the picker components with them:
 * a select with a name and a value, and a test that asserts that in isolation
 * would assert nothing the parent does not already need. */

import { cleanup, render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import App from '../App.svelte';
import '../test/pages.js';
import { fakeData, fakeEnv, memoryRouter, noData } from '../ports/index.js';
import type { Env } from '../ports/index.js';
import { expectNoA11yViolations } from '../test/a11y.js';
import type { Loot } from '../lib/data.js';
import type { Record_ } from '../lib/types.js';

afterEach(cleanup);

/** The roll page's heading names the job; the lit control of the mode row names the page. */
function expectPage(name: string): void {
  expect(
    screen.getByRole('heading', { level: 1, name: /^(Бросок|Roll)$/ })
  ).toBeInTheDocument();
  const modes = screen.getByRole('navigation', { name: /^(Режим броска|Roll mode)$/ });
  expect(modes.querySelector('[aria-current="page"]')).toHaveTextContent(name);
}

const rec = (over: Partial<Record_>): Record_ => ({
  id: 'x',
  src: 'voa',
  kind: 'item',
  en: 'X',
  ende: 'x',
  ru: 'Икс',
  rud: 'икс',
  ...over
});

const LOOT: Loot = {
  items: {
    voa: [
      rec({ id: 'v1', tier: 1, ru: 'Камень первого ранга', rud: 'Тихий.' }),
      rec({ id: 'v1b', tier: 1, ru: 'Второй первого ранга', rud: 'Тоже тихий.' }),
      rec({ id: 'va', voa_section: 'artifact', ru: 'Узы Души', rud: 'Легендарная вещь.' }),
      rec({ id: 'vc', voa_section: 'cursed', ru: 'Проклятый венец', rud: 'Дорого стоит.' })
    ],
    community: [
      rec({
        id: 'c1',
        src: 'community',
        community: 'Loreborne',
        community_ru: 'Научное',
        ru: 'Первое научное'
      }),
      rec({
        id: 'c2',
        src: 'community',
        community: 'Loreborne',
        community_ru: 'Научное',
        ru: 'Второе научное'
      }),
      rec({
        id: 'c3',
        src: 'community',
        community: 'Ridgeborne',
        community_ru: 'Горное',
        ru: 'Первое горное'
      })
    ],
    mwt: [
      rec({ id: 'm1', src: 'mwt', realm: 'sporopolis', roll: 1, ru: 'Первый спорополисский' }),
      rec({ id: 'm2', src: 'mwt', realm: 'sporopolis', roll: 2, ru: 'Второй спорополисский' }),
      /* Twenty-one cards, one past a d20, as the Warrin' Warrens deck prints. */
      ...Array.from({ length: 21 }, (_, i) =>
        rec({
          id: `w${String(i + 1)}`,
          src: 'mwt',
          realm: 'warrens' as const,
          roll: i + 1,
          ru: `Норный ${String(i + 1)}`
        })
      ),
      rec({ id: 'h1', src: 'mwt', realm: 'hornet', roll: 1, ru: 'Первый шершневый' }),
      rec({ id: 'h2', src: 'mwt', realm: 'hornet', roll: 2, ru: 'Второй шершневый' }),
      rec({ id: 'd1', src: 'mwt', realm: 'drome', roll: 1, ru: 'Первый дромовый' }),
      rec({ id: 'd2', src: 'mwt', realm: 'drome', roll: 2, ru: 'Второй дромовый' })
    ],
    ff: [
      rec({ id: 'f1', src: 'ff', family: 'types', roll: 1, ru: 'Фляга Бодрости' }),
      rec({ id: 'f2', src: 'ff', family: 'types', roll: 2, ru: 'Фляга Мощи' }),
      rec({ id: 'f3', src: 'ff', family: 'wild', roll: 1, ru: 'Первое дикое' }),
      rec({ id: 'f4', src: 'ff', family: 'wild', roll: 2, ru: 'Второе дикое' }),
      rec({ id: 'f5', src: 'ff', family: 'wild', roll: 3, ru: 'Третье дикое' })
    ]
  },
  eq: [],
  refs: {}
};

/** The same catalog with no Many Worlds Tavern rows: a data.js from before the source. */
const NO_MWT: Loot = { ...LOOT, items: { voa: LOOT.items['voa'] ?? [] } };

const at = (route: string, over: Partial<Env> = {}): Env =>
  fakeEnv({ router: memoryRouter(route), data: fakeData(LOOT), ...over });

const field = (): HTMLInputElement =>
  screen.getByRole<HTMLInputElement>('textbox', { name: 'Результат броска' });

const pick = (part: string): Promise<void> =>
  userEvent.selectOptions(screen.getByRole('combobox'), part);

const chosen = (name: string): HTMLElement =>
  screen.getByRole('option', { name, selected: true });

describe('Vault of Ages', () => {
  it('opens on the first tier and shows what is in it', () => {
    render(App, { env: at('#/roll/voa') });
    expectPage('Vault of Ages');
    expect(chosen('Ранг 1')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Камень первого ранга' })).toBeInTheDocument();
  });

  it('rolls only inside the chosen division', async () => {
    /* Two records at tier 1, one artifact - so the range says which is chosen
       even before the card underneath does. */
    render(App, { env: at('#/roll/voa') });
    expect(screen.getByText('Результат броска (1-2)')).toBeInTheDocument();

    await pick('Артефакты');
    expect(screen.getByText('Результат броска (1-1)')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Узы Души' })).toBeInTheDocument();
  });

  it('puts the roll back to one when the division changes', async () => {
    /* The divisions are different lengths, so a number kept from the last one
       would point somewhere nobody asked for. */
    render(App, { env: at('#/roll/voa') });
    await userEvent.click(screen.getByRole('button', { name: 'На единицу больше' }));
    expect(field().value).toBe('2');

    await pick('Проклятые предметы');
    expect(field().value).toBe('1');
    expect(screen.getByRole('link', { name: 'Проклятый венец' })).toBeInTheDocument();
  });

  it('marks an artifact as one on the card', async () => {
    /* A category that exists nowhere else in the data, so it is worth a badge. */
    render(App, { env: at('#/roll/voa') });
    await pick('Артефакты');
    expect(screen.getByText('Артефакт')).toHaveClass('badge');
  });

  it('explains why the book has sections rather than one die', async () => {
    render(App, { env: at('#/roll/voa') });
    await userEvent.click(screen.getByRole('button', { name: 'Об этой книге' }));
    expect(screen.getByText(/Своей таблицы броска у книги нет/)).toBeInTheDocument();
    /* All four volumes, not just the first. */
    expect(screen.getByRole('link', { name: 'Volume 4' })).toBeInTheDocument();
  });
});

describe('community items', () => {
  it('opens on the first community the records mention', () => {
    render(App, { env: at('#/roll/community') });
    expectPage('Предметы сообществ');
    expect(chosen('Научное')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Первое научное' })).toBeInTheDocument();
  });

  it('rolls inside the community that was picked', async () => {
    render(App, { env: at('#/roll/community') });
    await pick('Горное');
    expect(screen.getByRole('link', { name: 'Первое горное' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Первое научное' })).not.toBeInTheDocument();
  });

  it('names the communities in the language on screen', async () => {
    render(App, { env: at('#/roll/community') });
    await userEvent.click(screen.getByRole('button', { name: 'EN' }));
    expect(screen.getByRole('option', { name: 'Loreborne' })).toBeInTheDocument();
    expectPage('Community items');
  });

  it('labels the picker with the singular, not the book’s name', () => {
    /* The mode chip names the book, «Предметы сообществ»; the name over the
       value asks for one community. */
    render(App, { env: at('#/roll/community') });
    const main = screen.getByRole('main');
    expect(within(main).getByText('Сообщество')).toBeInTheDocument();
  });
});

describe('Many Worlds Tavern', () => {
  it('opens on the first realm and offers the six realms', () => {
    render(App, { env: at('#/roll/mwt') });
    expectPage('Many Worlds Tavern');
    for (const name of [
      'Спорополис',
      'Лес Пари',
      'Воюющие Норы',
      'Долина Богов',
      'Оплот Шершней',
      'Дром'
    ])
      expect(screen.getByRole('option', { name })).toBeInTheDocument();
    expect(chosen('Спорополис')).toBeInTheDocument();
    expect(within(screen.getByRole('main')).getByText('Мир')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Первый спорополисский' })).toBeInTheDocument();
  });

  it('names its own section on the lit supplements button', () => {
    render(App, { env: at('#/roll/mwt') });
    const modes = screen.getByRole('navigation', { name: 'Режим броска' });
    expect(within(modes).getByRole('button', { name: 'Many Worlds Tavern' })).toHaveAttribute(
      'aria-current',
      'page'
    );
  });

  it("picks 1-21 at random in Warrin' Warrens, where no die covers the deck", async () => {
    /* random() just under 1 is the top face: the last card of the deck. */
    render(App, { env: at('#/roll/mwt', { random: () => 0.999 }) });
    await pick('Воюющие Норы');
    expect(screen.getByText('Результат броска (1-21)')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Бросить 1-21/ }));
    expect(field().value).toBe('21');
    expect(screen.getByRole('link', { name: 'Норный 21' })).toBeInTheDocument();
  });

  it('puts a held 21 back to one in a shorter realm', async () => {
    render(App, { env: at('#/roll/mwt', { random: () => 0.999 }) });
    await pick('Воюющие Норы');
    await userEvent.click(screen.getByRole('button', { name: /Бросить 1-21/ }));
    expect(field().value).toBe('21');

    await pick('Спорополис');
    expect(field().value).toBe('1');
    expect(screen.getByText('Результат броска (1-2)')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Первый спорополисский' })).toBeInTheDocument();
  });

  it('puts a held roll back to one when The Drome gives way to Hornet Hold', async () => {
    render(App, { env: at('#/roll/mwt') });
    await pick('Дром');
    await userEvent.click(screen.getByRole('button', { name: 'На единицу больше' }));
    expect(field().value).toBe('2');
    expect(screen.getByRole('link', { name: 'Второй дромовый' })).toBeInTheDocument();

    await pick('Оплот Шершней');
    expect(field().value).toBe('1');
    expect(screen.getByText('Результат броска (1-2)')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Первый шершневый' })).toBeInTheDocument();
  });

  it('names the realms in the language on screen, with no lead', async () => {
    render(App, { env: at('#/roll/mwt') });
    await userEvent.click(screen.getByRole('button', { name: 'EN' }));
    expect(screen.getByRole('option', { name: "Warrin' Warrens" })).toBeInTheDocument();
    expect(within(screen.getByRole('main')).getByText('Realm')).toBeInTheDocument();
    /* The realm picker and the roll button say it: the page draws no lead. */
    expect(document.querySelector('main .page-sub')).toBeNull();
  });

  it('says the data is missing when the catalog has no realm rows', () => {
    render(App, {
      env: fakeEnv({ router: memoryRouter('#/roll/mwt'), data: fakeData(NO_MWT) })
    });
    expectPage('Many Worlds Tavern');
    expect(screen.getByText('Данные не загрузились. Обновите страницу.')).toBeInTheDocument();
  });
});

describe('Formidable Flasks', () => {
  it('opens on the basic flasks and offers the seven families in book order', () => {
    render(App, { env: at('#/roll/ff') });
    expectPage('Formidable Flasks');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
      'Базовые Фляги',
      'Очажные Варева',
      'Дикие Варева',
      'Теневые Варева',
      'Грозовые Варева',
      'Варева Сновидений',
      'Азартные Варева'
    ]);
    expect(chosen('Базовые Фляги')).toBeInTheDocument();
    expect(within(screen.getByRole('main')).getByText('Семейство')).toBeInTheDocument();
    expect(screen.getByText('Результат броска (1-2)')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Фляга Бодрости' })).toBeInTheDocument();
  });

  it('rolls inside the picked family and puts a held roll back to one', async () => {
    render(App, { env: at('#/roll/ff') });
    await userEvent.click(screen.getByRole('button', { name: 'На единицу больше' }));
    expect(field().value).toBe('2');
    expect(screen.getByRole('link', { name: 'Фляга Мощи' })).toBeInTheDocument();

    await pick('Дикие Варева');
    expect(field().value).toBe('1');
    expect(screen.getByText('Результат броска (1-3)')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Первое дикое' })).toBeInTheDocument();
  });

  it('names the families in the language on screen', async () => {
    render(App, { env: at('#/roll/ff') });
    await userEvent.click(screen.getByRole('button', { name: 'EN' }));
    expect(screen.getByRole('option', { name: 'Basic Flasks' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: "Gambler's Brews" })).toBeInTheDocument();
    expect(within(screen.getByRole('main')).getByText('Family')).toBeInTheDocument();
  });
});

describe('a dataset that did not load', () => {
  /* data.js served as HTML by a broken deploy, or missing from one. Both
     pages read the catalog twice - once to build the picker, once to roll -
     and both have to say so rather than draw an empty panel. */
  it.each([
    ['#/roll/voa', 'Vault of Ages'],
    ['#/roll/community', 'Предметы сообществ'],
    ['#/roll/mwt', 'Many Worlds Tavern'],
    ['#/roll/ff', 'Formidable Flasks']
  ])('says so on %s rather than rendering an empty picker', (route, heading) => {
    render(App, { env: fakeEnv({ router: memoryRouter(route), data: noData() }) });
    expectPage(heading);
    expect(screen.getByText('Данные не загрузились. Обновите страницу.')).toBeInTheDocument();
  });

  it.each([
    ['#/roll/dv', "The Dragon's Vault"],
    ['#/roll/vh', 'Escape the Veiled Halls']
  ])('says so on %s, a whole-table roll with no picker', (route, heading) => {
    render(App, { env: fakeEnv({ router: memoryRouter(route), data: noData() }) });
    expectPage(heading);
    expect(screen.getByText('Данные не загрузились. Обновите страницу.')).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });
});

describe('accessibility', () => {
  it('has no axe violations on Vault of Ages', async () => {
    const { container } = render(App, { env: at('#/roll/voa') });
    await expectNoA11yViolations(container);
  });

  it('has no axe violations on communities', async () => {
    const { container } = render(App, { env: at('#/roll/community') });
    await expectNoA11yViolations(container);
  });

  it('has no axe violations on Many Worlds Tavern with a realm pressed', async () => {
    const { container } = render(App, { env: at('#/roll/mwt') });
    await pick('Воюющие Норы');
    await expectNoA11yViolations(container);
  });

  it('has no axe violations on Formidable Flasks with a family picked', async () => {
    const { container } = render(App, { env: at('#/roll/ff') });
    await pick('Дикие Варева');
    await expectNoA11yViolations(container);
  });
});
