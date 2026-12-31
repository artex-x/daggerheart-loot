/* The detail pane from 1440 px and the walk between records, in the pane and in the dialog
 * (docs/specs/FEATURES.md, "Records"), on a table with a tick, a filter and a tier ladder. */
import { cleanup, render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { flushSync } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App.svelte';
import '../test/pages.js';
import type { Loot } from '../lib/data.js';
import type { Record_ } from '../lib/types.js';
import { fakeData, fakeEnv, fakeViewport, memoryRouter } from '../ports/index.js';
import { expectNoA11yViolations } from '../test/a11y.js';

afterEach(cleanup);

/* jsdom does not implement scrollIntoView: an open menu calls it. */
Element.prototype.scrollIntoView = vi.fn();

const item = (id: string, ru: string, roll: number): Record_ => ({
  id,
  src: 'core',
  kind: 'item',
  en: `${id} name`,
  ende: '',
  ru,
  rud: 'Текст.',
  roll
});
const LOOT: Loot = {
  items: {
    core_item: [item('ci1', 'Верёвка', 1), item('ci2', 'Лампа', 2), item('ci3', 'Плащ', 3)]
  }
};

function table(large = true, hash = '#/tables/core_item') {
  const viewport = fakeViewport('wide', large);
  const router = memoryRouter(hash);
  const { container } = render(App, {
    env: fakeEnv({ router, viewport, data: fakeData(LOOT) })
  });
  return { container, viewport, router };
}
const rowOf = (c: HTMLElement, id: string): HTMLElement =>
  c.querySelector<HTMLElement>(`[data-row="${id}"] .row-main`) as HTMLElement;
const pane = (): HTMLElement => screen.getByRole('complementary', { name: 'Карточка' });
const inPane = (name: string): HTMLElement => within(pane()).getByRole('button', { name });

describe('the detail pane', () => {
  it('opens no record on arrival, and a press fills it and marks the row', async () => {
    const { container, router } = table();
    expect(pane()).toHaveTextContent('Выберите строку - карточка откроется здесь.');
    expect(pane().querySelector('img, .card')).toBeNull();
    await expectNoA11yViolations(container);
    await userEvent.click(rowOf(container, 'ci1'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(within(pane()).getByRole('heading', { name: 'Верёвка' })).toBeInTheDocument();
    expect(pane()).toHaveTextContent('1 из 3');
    expect(rowOf(container, 'ci1')).toHaveAttribute('aria-current', 'true');
    expect(within(pane()).getByRole('status')).toHaveTextContent('Верёвка');
    expect(within(pane()).getByRole('link', { name: 'Открыть страницу' })).toHaveAttribute(
      'href',
      expect.stringContaining('ci1')
    );
    expect(router.hash()).toBe('#/tables/core_item');
    expect(document.activeElement).toBe(rowOf(container, 'ci1'));
    await expectNoA11yViolations(container);
  });

  it('draws no arrows and no count over a walk of one row', async () => {
    const { container } = table();
    await userEvent.type(screen.getByRole('searchbox'), 'Лампа');
    await userEvent.click(rowOf(container, 'ci2'));
    expect(within(pane()).getByRole('heading', { name: 'Лампа' })).toBeInTheDocument();
    expect(within(pane()).queryByRole('button', { name: 'Следующий предмет' })).toBeNull();
    expect(within(pane()).queryByRole('button', { name: 'Предыдущий предмет' })).toBeNull();
    expect(pane()).not.toHaveTextContent('1 из 1');
    await expectNoA11yViolations(container);
  });

  it('steps through the rows, and the end moves the focus to the other control', async () => {
    const { container } = table();
    await userEvent.click(rowOf(container, 'ci2'));
    await userEvent.click(inPane('Следующий предмет'));
    expect(within(pane()).getByRole('heading', { name: 'Плащ' })).toBeInTheDocument();
    expect(inPane('Следующий предмет')).toBeDisabled();
    expect(document.activeElement).toBe(inPane('Предыдущий предмет'));
    await userEvent.click(inPane('Предыдущий предмет'));
    await userEvent.click(inPane('Предыдущий предмет'));
    expect(inPane('Предыдущий предмет')).toBeDisabled();
    expect(document.activeElement).toBe(inPane('Следующий предмет'));
    expect(rowOf(container, 'ci1')).toHaveAttribute('aria-current', 'true');
  });

  it('takes the focus of a keyboard press, and Escape gives it back and keeps the ticks', async () => {
    const { container } = table();
    await userEvent.click(screen.getByRole('button', { name: 'Выбрать' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Лампа' }));
    rowOf(container, 'ci1').focus();
    await userEvent.keyboard('{Enter}');
    expect(document.activeElement).toBe(inPane('Следующий предмет'));
    await userEvent.click(inPane('Ещё'));
    await expectNoA11yViolations(container);
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(pane().contains(document.activeElement)).toBe(true);
    await userEvent.keyboard('{Escape}');
    expect(document.activeElement).toBe(rowOf(container, 'ci1'));
    expect(screen.getByRole('checkbox', { name: 'Лампа' })).toBeChecked();
  });

  it('keeps the record under a query that leaves it out, with no place in the count', async () => {
    const { container } = table();
    await userEvent.click(rowOf(container, 'ci1'));
    /* «л» keeps the two other rows. */
    await userEvent.type(screen.getByRole('searchbox'), 'л');
    expect(within(pane()).getByRole('heading', { name: 'Верёвка' })).toBeInTheDocument();
    expect(pane()).not.toHaveTextContent('1 из');
    expect(inPane('Следующий предмет')).toBeDisabled();
    expect(inPane('Предыдущий предмет')).toBeDisabled();
  });

  it('closes the record of the search when its rows leave with the pane', async () => {
    const { viewport } = table(true, '#/search');
    await userEvent.type(await screen.findByRole('searchbox'), 'Лампа');
    await userEvent.click(await screen.findByRole('button', { name: /Лампа/ }));
    expect(within(pane()).getByRole('heading', { name: 'Лампа' })).toBeInTheDocument();
    await userEvent.clear(screen.getByRole('searchbox'));
    flushSync(() => {
      viewport.set('wide', false);
    });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('keeps the record open in the other form when the window crosses the width', async () => {
    const { container, viewport } = table();
    await userEvent.click(rowOf(container, 'ci2'));
    flushSync(() => {
      viewport.set('wide', false);
    });
    expect(screen.queryByRole('complementary', { name: 'Карточка' })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Лампа' })).toBeInTheDocument();
    flushSync(() => {
      viewport.set('wide', true);
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(within(pane()).getByRole('heading', { name: 'Лампа' })).toBeInTheDocument();
    /* A short window has no room for it. */
    flushSync(() => {
      viewport.set('wide', true, true);
    });
    expect(screen.getByRole('dialog', { name: 'Лампа' })).toBeInTheDocument();
  });
});

describe('previous and next in the dialog', () => {
  it('walks, and the close puts the focus on the last record row', async () => {
    const { container } = table(false);
    await userEvent.click(rowOf(container, 'ci1'));
    const dialog = screen.getByRole<HTMLDialogElement>('dialog', { name: 'Верёвка' });
    expect(within(dialog).getByRole('button', { name: 'Предыдущий предмет' })).toBeDisabled();
    const said = dialog.querySelector('.said');
    expect(said).toHaveTextContent('');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Следующий предмет' }));
    expect(screen.getByRole('dialog', { name: 'Лампа' })).toBe(dialog);
    expect(dialog.querySelector('.said')).toBe(said);
    expect(said).toHaveTextContent('Лампа');
    await expectNoA11yViolations(container);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Закрыть' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(rowOf(container, 'ci2'));
  });
});
