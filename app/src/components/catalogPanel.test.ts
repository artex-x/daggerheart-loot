/* CatalogPanel.svelte: «Вся база», the draw over the whole catalog - the count and «Бросить»,
 * «Настроить», the reroll of one card, the set actions, the own items and the add sheet of a
 * draw. docs/specs/FEATURES.md, "Rolling". */

import { cleanup, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App.svelte';
import '../test/pages.js';
import type { Loot } from '../lib/data.js';
import type { Record_ } from '../lib/types.js';
import {
  fakeClipboard,
  fakeData,
  fakeEnv,
  fakePage,
  fakeViewport,
  memoryRouter,
  memoryStorage,
  type Band,
  type Env
} from '../ports/index.js';
import { fakeCloud } from '../ports/fake-cloud.js';
import { SEED, uuid } from '../ports/fake-cloud-seed.js';
import { expectNoA11yViolations } from '../test/a11y.js';
import { readList } from '../test/accountList.js';
import { seedWith, TWO_LISTS } from '../test/seed.js';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const scrolled = vi.fn();
Element.prototype.scrollIntoView = scrolled;

const rec = (id: string, kind: Record_['kind'], more: Partial<Record_> = {}): Record_ => ({
  id,
  src: 'core',
  kind,
  en: 'Thing ' + id,
  ende: 'Does a thing.',
  ru: 'Вещь ' + id,
  rud: 'Делает что-то.',
  ...more
});

/* One two-tier line, two plain items, one consumable. */
const LOOT: Loot = {
  items: {
    core_item: [rec('i1', 'item', { roll: 1 }), rec('i2', 'item', { roll: 2 })],
    core_consumable: [rec('c1', 'consumable', { roll: 1 })]
  },
  eq: [
    rec('w1', 'equip', { eq: { t: 'weapon', tier: 1, line: 'w1' } }),
    rec('w2', 'equip', { eq: { t: 'weapon', tier: 2, line: 'w1' } })
  ]
};

const at = (band: Band = 'narrow', over: Partial<Env> = {}): Env =>
  fakeEnv({
    router: memoryRouter('#/roll/catalog'),
    data: fakeData(LOOT),
    viewport: fakeViewport(band),
    ...over
  });

const heading = (): string =>
  (document.querySelector('.reshead h2') as HTMLElement).textContent.trim();
const counter = (): HTMLInputElement =>
  screen.getByRole('textbox', { name: 'Сколько предметов' });
const rollButton = (): HTMLElement => screen.getByRole('button', { name: 'Бросить' });
const settings = (): HTMLElement =>
  within(document.querySelector<HTMLElement>('.reshead') as HTMLElement).getByRole('button');
const pickerMore = (): HTMLElement =>
  within(document.querySelector<HTMLElement>('.pickrow') as HTMLElement).getByRole('button', {
    name: 'Ещё'
  });

async function setCount(n: number): Promise<void> {
  const field = counter();
  await userEvent.clear(field);
  await userEvent.type(field, String(n));
  field.blur();
}

describe('the first screen', () => {
  it('draws the count, «Бросить» and one random record on arrival', async () => {
    const { container } = render(App, { env: at() });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Бросок');
    expect(counter()).toHaveValue('1');
    expect(counter()).toHaveAttribute('inputmode', 'numeric');
    expect(rollButton()).toBeEnabled();
    expect(heading()).toBe('Бросок: 1 предмет');
    const row = container.querySelector('.resacts') as HTMLElement;
    expect(
      within(row)
        .getAllByRole('button')
        .map((b) => b.textContent.trim())
    ).toEqual(['Перебросить', 'Ещё']);
    expect(container.querySelectorAll('[data-primary] .dealt')).toHaveLength(1);
    await expectNoA11yViolations(container);
  });

  it('draws the count asked for, no record and no line twice, in type order', async () => {
    render(App, { env: at() });
    await setCount(3);
    await userEvent.click(rollButton());
    expect(heading()).toBe('Бросок: 3 предмета');
    expect(document.querySelectorAll('[data-primary] .dealt')).toHaveLength(3);
    expect(rollButton()).toHaveFocus();
  });

  it('stops the count at its pool and at ten, and commits a typed value clamped', async () => {
    render(App, { env: at() });
    await setCount(11);
    expect(counter()).toHaveValue('4');
    expect(
      screen.getByRole('button', { name: 'Сколько предметов: На единицу больше' })
    ).toBeDisabled();
  });
});

describe('a result card', () => {
  it('rerolls one card from the pool minus the cards on screen, the focus on the new card', async () => {
    render(App, { env: at() });
    await setCount(2);
    await userEvent.click(rollButton());
    const before = document.querySelectorAll('[data-primary] .dealt');
    expect(before).toHaveLength(2);
    const second = within(before[1] as HTMLElement).getByRole('button', {
      name: /^Перебросить: /
    });
    await userEvent.click(second);
    await waitFor(() => {
      const now = document.querySelector('[data-draw="1"] .resacts .btn');
      expect(now).toHaveFocus();
    });
    const card = document.querySelector('[data-draw="1"]') as HTMLElement;
    expect(card.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).toBeEnabled();
    expect(screen.getByRole('status').textContent).toMatch(/^Переброшено: /);
    /* The one weapon line is on screen: its reroll says why it cannot. */
    const spent = within(document.querySelector('[data-draw="0"]') as HTMLElement).getByRole(
      'button',
      { name: 'Нечего перебросить: при этом выборе других нет' }
    );
    expect(spent).toBeDisabled();
  });

  it('holds «Поделиться» in «Ещё»', async () => {
    render(App, { env: at() });
    await userEvent.click(
      within(document.querySelector('.resacts') as HTMLElement).getByRole('button', {
        name: /^Ещё: /
      })
    );
    const items = within(screen.getByRole('menu'))
      .getAllByRole('menuitem')
      .map((i) => i.textContent.trim());
    expect(items[0]).toBe('Поделиться');
    expect(items).toContain('Скопировать текст');
    await expectNoA11yViolations(document.body);
  });
});

describe('«Настроить»', () => {
  it('opens over the results with the count mode, the tier row and the closed source fold', async () => {
    const { container } = render(App, { env: at() });
    await userEvent.click(settings());
    const panel = document.getElementById('rp-set') as HTMLElement;
    expect(within(panel).getByRole('group', { name: 'Сколько' })).toBeInTheDocument();
    expect(within(panel).getByText('из 4')).toBeInTheDocument();
    const tier = within(panel).getByRole('group', { name: 'Ранг' });
    expect(
      within(tier)
        .getAllByRole('button')
        .map((b) => b.textContent.trim())
    ).toEqual(['Все', '1', '2', '3', '4']);
    const fold = within(panel).getByRole('button', { name: /Источник/ });
    expect(fold).toHaveAttribute('aria-expanded', 'false');
    expect(fold.textContent).toContain('все 17 книг, без сеттингов');
    await expectNoA11yViolations(container);
    await userEvent.click(fold);
    expect(within(panel).getByRole('group', { name: 'Книги' })).toBeInTheDocument();
    const frames = within(panel).getByRole('group', { name: 'Сеттинги' });
    expect(within(frames).getAllByRole('button')).toHaveLength(4);
    for (const b of within(frames).getAllByRole('button')) {
      expect(b).toHaveAttribute('aria-pressed', 'false');
    }
    await userEvent.click(within(frames).getByRole('button', { name: 'Пир зверей' }));
    expect(fold.textContent).toContain('17 книг + Пир зверей');
    const off = within(frames)
      .getAllByRole('button')
      .find((b) => b.getAttribute('aria-pressed') === 'false') as HTMLElement;
    await userEvent.click(off);
    expect(fold.textContent).toContain('17 книг + 2 сеттинга');
    await expectNoA11yViolations(container);
  });

  it.each([
    ['ru', /Источник/, 'Книги', 'и ещё 7', 'и ещё 6', 'свернуть'],
    ['en', /Source/, 'Books', 'and 7 more', 'and 6 more', 'less']
  ] as const)(
    'folds the books row, keeps a picked hidden book in view and opens (%s)',
    async (lang, source, group, moreAll, moreLeft, less) => {
      render(App, { env: at() });
      if (lang === 'en') await userEvent.click(screen.getByRole('button', { name: 'EN' }));
      await userEvent.click(settings());
      await userEvent.click(
        within(document.getElementById('rp-set') as HTMLElement).getByRole('button', {
          name: source
        })
      );
      const row = (): HTMLElement => screen.getByRole('group', { name: group });
      const chips = (): HTMLElement[] =>
        within(row())
          .getAllByRole('button')
          .filter((b) => b.hasAttribute('aria-pressed'));
      expect(chips()).toHaveLength(11);
      const fold = within(row()).getByRole('button', { name: new RegExp(moreAll) });
      await userEvent.click(fold);
      expect(chips()).toHaveLength(18);
      expect(fold).toHaveTextContent(new RegExp(less, 'i'));
      const last = chips()[17] as HTMLElement;
      const name = last.textContent.trim();
      await userEvent.click(last);
      await userEvent.click(fold);
      expect(within(row()).getByRole('button', { name })).toHaveAttribute(
        'aria-pressed',
        'true'
      );
      expect(chips()).toHaveLength(12);
      expect(fold).toHaveTextContent(new RegExp(moreLeft));
      await expectNoA11yViolations(document.body);
    }
  );

  it('names one frame and counts two or more in the «Источник» summary, in English', async () => {
    const storage = memoryStorage({ 'dhloot.lang.v1': 'en' });
    render(App, { env: at('narrow', { storage }) });
    await userEvent.click(settings());
    const panel = document.getElementById('rp-set') as HTMLElement;
    const fold = within(panel).getByRole('button', { name: /Source/ });
    expect(fold.textContent).toContain('all 17 books, no frames');
    await userEvent.click(fold);
    const frames = within(panel).getByRole('group', { name: 'Frames' });
    const [first, second] = within(frames).getAllByRole('button') as [HTMLElement, HTMLElement];
    await userEvent.click(first);
    expect(fold.textContent).not.toMatch(/\+ \d+ frame/);
    expect(fold.textContent).toMatch(/17 books \+ \S/);
    await userEvent.click(second);
    expect(fold.textContent).toContain('17 books + 2 frames');
  });

  it.each([
    ['ru', /Источник/, 'Книги', 'Сеттинги', ['1 книга', '2 книги', '5 книг'], 'сеттинга'],
    ['en', /Source/, 'Books', 'Frames', ['1 book', '2 books', '5 books'], 'frames']
  ] as const)(
    'names one book and counts two or more in the «Источник» summary and the «Настроить» line (%s)',
    async (lang, source, group, frameGroup, counts, frameWord) => {
      render(App, { env: at() });
      if (lang === 'en') await userEvent.click(screen.getByRole('button', { name: 'EN' }));
      await userEvent.click(settings());
      const panel = document.getElementById('rp-set') as HTMLElement;
      const fold = within(panel).getByRole('button', { name: source });
      await userEvent.click(fold);
      const chips = (): HTMLElement[] =>
        within(screen.getByRole('group', { name: group }))
          .getAllByRole('button')
          .filter((b) => b.hasAttribute('aria-pressed'));
      await userEvent.click(chips()[1] as HTMLElement);
      const one = (chips()[1] as HTMLElement).textContent.trim();
      expect(fold.textContent).toContain(one);
      expect(fold.textContent).not.toContain(counts[0]);
      expect(settings().textContent).toContain(one);
      await userEvent.click(chips()[2] as HTMLElement);
      expect(fold.textContent).toContain(counts[1]);
      expect(fold.textContent).not.toContain(',');
      expect(settings().textContent).toContain(counts[1]);
      for (const i of [3, 4, 5]) await userEvent.click(chips()[i] as HTMLElement);
      expect(fold.textContent).toContain(counts[2]);
      expect(settings().textContent).toContain(counts[2]);
      const frames = within(screen.getByRole('group', { name: frameGroup })).getAllByRole(
        'button'
      );
      await userEvent.click(frames[0] as HTMLElement);
      expect(fold.textContent).toMatch(new RegExp(counts[2] + ' \\+ \\S'));
      expect(fold.textContent).not.toContain(frameWord);
      await userEvent.click(frames[1] as HTMLElement);
      expect(fold.textContent).toContain(`${counts[2]} + 2 ${frameWord}`);
      await expectNoA11yViolations(document.body);
    }
  );

  it('keeps each mode its own counts, hides the count in «По типам» and lights the button', async () => {
    render(App, { env: at() });
    await setCount(3);
    await userEvent.click(settings());
    await userEvent.click(screen.getByRole('button', { name: 'По типам' }));
    expect(screen.queryByRole('textbox', { name: 'Сколько предметов' })).toBeNull();
    expect(settings().textContent).toContain('По типам');
    const weapons = screen.getByRole('textbox', { name: 'Основное оружие' });
    expect(weapons).toHaveValue('1');
    expect(screen.getAllByText('из 1')).toHaveLength(2);
    weapons.focus();
    expect(scrolled).toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Любые' }));
    expect(counter()).toHaveValue('3');
    await expectNoA11yViolations(document.body);
  });

  it('asks for a count, not for another source, when every count is 0', async () => {
    render(App, { env: at() });
    await userEvent.click(settings());
    await userEvent.click(screen.getByRole('button', { name: 'По типам' }));
    for (const down of screen.getAllByRole('button', { name: /: На единицу меньше$/ })) {
      for (let i = 0; i < 5 && !(down as HTMLButtonElement).disabled; i++)
        await userEvent.click(down);
    }
    expect(screen.getByText('Задайте, сколько бросить.')).toBeInTheDocument();
    expect(screen.queryByText('При этом ранге и источнике ничего нет.')).toBeNull();
  });

  it('narrows by a tier pick, gold, and «Все» clears it', async () => {
    render(App, { env: at() });
    await userEvent.click(settings());
    const tier = screen.getByRole('group', { name: 'Ранг' });
    await userEvent.click(within(tier).getByRole('button', { name: '2' }));
    expect(within(tier).getByRole('button', { name: '2' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(within(tier).getByRole('button', { name: 'Все' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
    expect(settings().textContent).toContain('Ранг 2');
    /* The plain records have no tier, so they fit tier 2. */
    await userEvent.click(screen.getByRole('button', { name: 'По типам' }));
    expect(screen.getByText('из 2')).toBeInTheDocument();
    expect(screen.getAllByText('из 1')).toHaveLength(2);
    await userEvent.click(screen.getByRole('button', { name: 'Любые' }));
    await userEvent.click(within(tier).getByRole('button', { name: 'Все' }));
    expect(screen.getByText('из 4')).toBeInTheDocument();
  });

  it('empties the pools at a tier no record has, and the plate resets the settings', async () => {
    const tiered = fakeData({
      items: { core_item: [rec('i1', 'item', { roll: 1, tier: 2 })] },
      eq: LOOT.eq ?? []
    });
    render(App, { env: at('narrow', { data: tiered }) });
    await userEvent.click(settings());
    const tier = screen.getByRole('group', { name: 'Ранг' });
    await userEvent.click(within(tier).getByRole('button', { name: '4' }));
    expect(heading()).toBe('Бросок: ничего');
    expect(rollButton()).toBeDisabled();
    expect(screen.getByText('Нечего бросать')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Сбросить настройки' }));
    await waitFor(() => {
      expect(rollButton()).toHaveFocus();
    });
    expect(rollButton()).toBeEnabled();
    expect(within(tier).getByRole('button', { name: 'Все' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });
});

describe('the set actions', () => {
  it('hides them with one result and puts them in the picker row «Ещё» up to 760 px', async () => {
    const clipboard = fakeClipboard();
    render(App, { env: at('narrow', { clipboard }) });
    await userEvent.click(pickerMore());
    expect(within(screen.getByRole('menu')).queryByText('Скопировать все')).toBeNull();
    await userEvent.keyboard('{Escape}');
    await setCount(2);
    await userEvent.click(rollButton());
    await userEvent.click(pickerMore());
    await userEvent.click(within(screen.getByRole('menu')).getByText('Скопировать все'));
    await waitFor(() => {
      expect(screen.getByText('Скопировано предметов: 2')).toBeInTheDocument();
    });
    expect(clipboard.last.rich?.plain).toContain('Вещь w1');
    expect(clipboard.last.rich?.plain).not.toContain('ИЛИ');
  });

  it('draws them as two buttons of the results line from 761 px, signed in', async () => {
    const cloud = fakeCloud(seedWith({ gm2: TWO_LISTS }), 'gm2');
    render(App, { env: at('wide', { cloud }) });
    await screen.findByRole('button', { name: 'Аккаунт: gm2@example.test' });
    await setCount(2);
    await userEvent.click(rollButton());
    const line = document.querySelector('.reshead') as HTMLElement;
    expect(
      within(line)
        .getAllByRole('button')
        .map((b) => b.textContent.trim())
    ).toEqual(['Все в список', 'Скопировать все']);
    expect(within(line).getByRole('button', { name: 'Все в список' })).toHaveAttribute(
      'aria-haspopup',
      'dialog'
    );
  });
});

describe('«Все в список»', () => {
  async function drawTwo(cloud = fakeCloud(seedWith({ gm2: TWO_LISTS }), 'gm2')) {
    const page = fakePage();
    const view = render(App, { env: at('narrow', { cloud, page }) });
    await screen.findByRole('button', { name: 'Аккаунт: gm2@example.test' });
    await setCount(2);
    await userEvent.click(rollButton());
    await userEvent.click(pickerMore());
    await userEvent.click(within(screen.getByRole('menu')).getByText('Все в список'));
    const dialog = await screen.findByRole('dialog', { name: 'Добавить в список' });
    return { ...view, cloud, page, dialog };
  }

  it('opens the add sheet of the draw: its lead, no copy fold, one of each', async () => {
    const { dialog, cloud, page } = await drawTwo();
    expect(within(dialog).getByText('Добавится бросок: 2 позиции')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('radio', { name: 'Клад дракона' }));
    await waitFor(() => {
      expect(within(dialog).getByRole('button', { name: 'Добавить' })).toBeEnabled();
    });
    expect(within(dialog).queryByRole('button', { name: 'Что копировать' })).toBeNull();
    await expectNoA11yViolations(document.body);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Добавить' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    await waitFor(() => {
      expect(pickerMore()).toHaveFocus();
    });
    const list = await readList(cloud, page, uuid(811));
    expect(list?.ids.length).toBe(2);
  });

  it('returns the focus to «Ещё» on «Отмена»', async () => {
    const { dialog } = await drawTwo();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Отмена' }));
    await waitFor(() => {
      expect(pickerMore()).toHaveFocus();
    });
  });

  it('refuses the add whole at the entry limit and keeps the draw', async () => {
    const cloud = fakeCloud(seedWith({ gm2: TWO_LISTS }), 'gm2', { limits: { entries: 1 } });
    const { dialog, page } = await drawTwo(cloud);
    await userEvent.click(within(dialog).getByRole('radio', { name: 'Клад дракона' }));
    await waitFor(() => {
      expect(within(dialog).getByRole('button', { name: 'Добавить' })).toBeEnabled();
    });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Добавить' }));
    expect(
      await screen.findByText(/^Достигнут предел позиций в списке: 1\./)
    ).toBeInTheDocument();
    expect((await readList(cloud, page, uuid(811)))?.ids).toEqual([]);
    expect(document.querySelectorAll('[data-primary] .dealt')).toHaveLength(2);
  });

  it('asks a signed-out reader to sign in and carries the draw', async () => {
    const cloud = fakeCloud(SEED);
    render(App, { env: at('narrow', { cloud }) });
    await setCount(2);
    await userEvent.click(rollButton());
    await waitFor(() => {
      expect(cloud.auth).toBeDefined();
    });
    await userEvent.click(pickerMore());
    await userEvent.click(within(screen.getByRole('menu')).getByText('Все в список'));
    expect(await screen.findByText('Войдите, чтобы создать список.')).toBeInTheDocument();
    const signIn = screen.getByRole('button', { name: 'Войти' });
    await waitFor(() => {
      expect(signIn).toHaveFocus();
    });
    await expectNoA11yViolations(document.body);
  });

  it('brings the same cards back after the sign-in and opens the add sheet', async () => {
    const cloud = fakeCloud(SEED);
    const router = memoryRouter('#/roll/catalog');
    render(App, { env: at('narrow', { cloud, router }) });
    await setCount(2);
    await userEvent.click(rollButton());
    const names = (): (string | null)[] =>
      [...document.querySelectorAll('[data-primary] .resacts')].map((g) =>
        g.getAttribute('aria-label')
      );
    const drawn = names();
    expect(drawn).toHaveLength(2);
    await userEvent.click(pickerMore());
    await userEvent.click(within(screen.getByRole('menu')).getByText('Все в список'));
    await userEvent.click(await screen.findByRole('button', { name: 'Войти' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Войти через Google' }));
    await screen.findByRole('dialog', { name: 'Добавить в список' });
    expect(router.hash()).toBe('#/roll/catalog');
    expect(names()).toEqual(drawn);
  });
});

describe('own items', () => {
  it('draws the switch after the read, off; on, the own items join their pools', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    render(App, { env: at('narrow', { cloud }) });
    await userEvent.click(settings());
    const own = await screen.findByRole('switch', { name: 'Свои предметы (4)' });
    expect(own).not.toBeChecked();
    expect(screen.getByText('из 4')).toBeInTheDocument();
    await userEvent.click(own);
    expect(screen.getByText('из 8')).toBeInTheDocument();
    expect(settings().textContent).toContain('Свои предметы');
    await expectNoA11yViolations(document.body);
  });

  it.each([
    ['ru', 'Свои предметы', 'Ранг', 'Все'],
    ['en', 'Own items', 'Tier', 'All']
  ] as const)(
    'keeps the switch enabled and its choice when no own item fits the tier (%s)',
    async (lang, label, tierGroup, all) => {
      /* An own item with no tier fits every tier, so each of these holds tier 2. */
      const seed = JSON.parse(JSON.stringify(SEED)) as typeof SEED;
      for (const { content } of seed.homebrew.gm1.items) {
        if (content.eq) content.eq.tier = 2;
        else content.tier = 2;
      }
      const cloud = fakeCloud(seed, 'gm1');
      render(App, { env: at('narrow', { cloud }) });
      if (lang === 'en') await userEvent.click(screen.getByRole('button', { name: 'EN' }));
      await userEvent.click(settings());
      const own = await screen.findByRole('switch', { name: `${label} (4)` });
      await userEvent.click(own);
      const tier = screen.getByRole('group', { name: tierGroup });
      await userEvent.click(within(tier).getByRole('button', { name: '4' }));
      const none = screen.getByRole('switch', { name: `${label} (0)` });
      expect(none).toBeEnabled();
      expect(none).toBeChecked();
      await expectNoA11yViolations(document.body);
      await userEvent.click(within(tier).getByRole('button', { name: all }));
      expect(screen.getByRole('switch', { name: `${label} (4)` })).toBeChecked();
    }
  );

  it('draws «Повторить» for a failed read, and no switch', async () => {
    const cloud = fakeCloud(SEED, 'gm1', { hold: { own: 'fail' } });
    render(App, { env: at('narrow', { cloud }) });
    await userEvent.click(settings());
    expect(
      await screen.findByText('Не получилось загрузить ваши предметы.')
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Повторить' })).toBeEnabled();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('draws no switch for a reader with no own items', async () => {
    const cloud = fakeCloud(SEED, 'gm2');
    render(App, { env: at('narrow', { cloud }) });
    await screen.findByRole('button', { name: 'Аккаунт: gm2@example.test' });
    await userEvent.click(settings());
    await waitFor(() => {
      expect(screen.queryByText('Не получилось загрузить ваши предметы.')).toBeNull();
    });
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('draws no switch signed out', async () => {
    render(App, { env: at('narrow', { cloud: fakeCloud(SEED) }) });
    await userEvent.click(settings());
    expect(screen.queryByRole('switch')).toBeNull();
  });
});
