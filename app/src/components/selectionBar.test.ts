/* SelectionBar.svelte on its own: the tri-state «Все», the summary, the actions and
   «Снять выделение» last (DESIGN.md, "Components"). */
import { cleanup, render, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { createRawSnippet, type ComponentProps } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import SelectionBar from './SelectionBar.svelte';
import { barAdd, barRest } from './selFocus.js';
import { fakeEnv, fakeViewport } from '../ports/index.js';
import { AppState } from '../state/app.svelte.js';
import { expectNoA11yViolations } from '../test/a11y.js';

afterEach(cleanup);

const html = (s: string) => createRawSnippet(() => ({ render: () => s }));

type Over = Partial<ComponentProps<typeof SelectionBar>>;

function bar(picked: number, total = 3, idle = false, over: Over = {}) {
  const onall = vi.fn();
  const onclear = vi.fn();
  const onuntick = vi.fn();
  const view = render(SelectionBar, {
    app: new AppState(fakeEnv()),
    total,
    picked,
    onall,
    onclear,
    onuntick,
    idle,
    actions: html('<button type="button">Печать</button>'),
    main: html('<button type="button">Сообщить</button>'),
    more: html('<button type="button" role="menuitem">Печать</button>'),
    ...over
  });
  const all = screen.queryByRole('checkbox', { name: 'Выбрать все' }) as HTMLInputElement;
  return { ...view, onall, onclear, onuntick, all };
}

describe('the selection bar', () => {
  it('reads zero ticks with «Все» empty, its label visible and «Снять выделение» last', async () => {
    const { container, all } = bar(0);
    expect(all.checked).toBe(false);
    expect(all.indeterminate).toBe(false);
    expect(container.querySelector('.selall')).toHaveTextContent('Все');
    expect(container.querySelector('.selsumm')).toHaveAttribute('aria-live', 'polite');
    expect(container.querySelector('.selcount')).toHaveTextContent('Выбрано: 0');
    const buttons = screen.getAllByRole('button').map((b) => b.textContent);
    expect(buttons.at(-1)).toBe('Снять выделение');
    await expectNoA11yViolations(container);
  });

  it('reads some ticks as mixed, and all of them as checked', async () => {
    const some = bar(1);
    expect(some.all.indeterminate).toBe(true);
    await expectNoA11yViolations(some.container);
    cleanup();
    const full = bar(3);
    expect(full.all.checked).toBe(true);
    expect(full.all.indeterminate).toBe(false);
    await expectNoA11yViolations(full.container);
  });

  it('calls back on «Все» with the new state and on «Снять выделение»', async () => {
    const { all, onall, onclear } = bar(0);
    await userEvent.click(all);
    expect(onall).toHaveBeenCalledWith(true);
    await userEvent.click(screen.getByRole('button', { name: 'Снять выделение' }));
    expect(onclear).toHaveBeenCalledOnce();
  });

  it('draws no «Все» where the page registers no row', () => {
    bar(0, 0);
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('holds no tab stop while idle, and keeps its live region for the first tick', () => {
    const { container } = bar(0, 3, true);
    expect(container.querySelector('input, button, a')).toBeNull();
    expect(container.querySelector('.selsumm')).toHaveAttribute('aria-live', 'polite');
  });

  describe('Escape', () => {
    it('drops the ticks first and leaves the mode on the next press', async () => {
      const first = bar(2);
      await userEvent.keyboard('{Escape}');
      expect(first.onuntick).toHaveBeenCalledOnce();
      expect(first.onclear).not.toHaveBeenCalled();
      cleanup();
      const second = bar(0);
      await userEvent.keyboard('{Escape}');
      expect(second.onclear).toHaveBeenCalledOnce();
      expect(second.onuntick).not.toHaveBeenCalled();
    });

    it('does nothing while idle, with a layer open, once prevented or in a field holding text', async () => {
      const idle = bar(0, 3, true);
      await userEvent.keyboard('{Escape}');
      expect(idle.onclear).not.toHaveBeenCalled();
      cleanup();

      const layered = bar(2);
      const menu = document.body.appendChild(document.createElement('div'));
      menu.setAttribute('role', 'menu');
      await userEvent.keyboard('{Escape}');
      menu.remove();
      expect(layered.onuntick).not.toHaveBeenCalled();

      const claimed = (e: KeyboardEvent): void => {
        e.preventDefault();
      };
      window.addEventListener('keydown', claimed, true);
      await userEvent.keyboard('{Escape}');
      window.removeEventListener('keydown', claimed, true);
      expect(layered.onuntick).not.toHaveBeenCalled();

      const field = document.body.appendChild(document.createElement('input'));
      field.type = 'search';
      field.value = 'меч';
      field.focus();
      await userEvent.keyboard('{Escape}');
      expect(layered.onuntick).not.toHaveBeenCalled();
      field.value = '';
      await userEvent.keyboard('{Escape}');
      expect(layered.onuntick).toHaveBeenCalledOnce();
      field.remove();
    });
  });

  it('reads the largest table: every one of 458 ids ticked, the box checked', () => {
    const { all, container } = bar(458, 458);
    expect(all.checked).toBe(true);
    expect(all.indeterminate).toBe(false);
    expect(container.querySelector('.selcount')).toHaveTextContent('Выбрано: 458');
  });

  describe('up to 760 px', () => {
    const SUM = { label: 'Итого:', value: '12 мешков 3 горсти', unpriced: '(без цены: 2)' };
    const narrow = (over: Over = {}) =>
      bar(2, 3, false, {
        app: new AppState(fakeEnv({ viewport: fakeViewport('narrow') })),
        count: 'Выбрано 2 позиции · 7 шт.',
        sum: SUM,
        ...over
      });

    it('draws the short count, the total, the main action and «Ещё», and no «Все»', async () => {
      const { container } = narrow();
      expect(screen.queryByRole('checkbox')).toBeNull();
      expect(screen.getAllByRole('button').map((b) => b.textContent.trim())).toEqual([
        'Сообщить',
        'Ещё'
      ]);
      const cell = container.querySelector('.selcell');
      expect(cell).toHaveAttribute('aria-hidden', 'true');
      expect(cell).toHaveTextContent('Выбрано: 2Итого: 12 мешков 3 горсти (без цены: 2)');
      /* The region says the pieces too, out of sight. */
      const region = container.querySelector('.selsumm');
      expect(region).toHaveClass('vh');
      expect(region).toHaveTextContent(
        'Выбрано 2 позиции · 7 шт. Итого: 12 мешков 3 горсти (без цены: 2)'
      );
      await expectNoA11yViolations(container);
    });

    it('starts «Ещё» with the total as text and ends it with «Снять выделение»', async () => {
      const { container, onclear } = narrow();
      await userEvent.click(screen.getByRole('button', { name: 'Ещё' }));
      const menu = screen.getByRole('menu');
      expect(menu.firstElementChild).toHaveTextContent('Итого: 12 мешков 3 горсти');
      expect(menu.firstElementChild).not.toHaveAttribute('role');
      const items = screen.getAllByRole('menuitem');
      expect(items.map((i) => i.textContent)).toEqual(['Печать', 'Снять выделение']);
      expect(items[0]).toHaveFocus();
      await expectNoA11yViolations(container);
      await userEvent.click(items[1] as HTMLElement);
      expect(onclear).toHaveBeenCalledOnce();
    });

    it('draws «Отмена» in the place of «Ещё» with nothing ticked, and it leaves the mode', async () => {
      const { container, onclear } = narrow({ n: 0 });
      expect(screen.queryByRole('button', { name: 'Ещё' })).toBeNull();
      await expectNoA11yViolations(container);
      await userEvent.click(screen.getByRole('button', { name: 'Отмена' }));
      expect(onclear).toHaveBeenCalledOnce();
    });

    it('gives the focus to «Отмена» when the last tick goes by Escape', async () => {
      const view = narrow({ onuntick: () => void view.rerender({ picked: 0 }) });
      screen.getByRole('button', { name: 'Ещё' }).focus();
      await userEvent.keyboard('{Escape}');
      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Отмена' })).toHaveFocus();
      });
    });

    it('gives the row to a question, and the focus targets fall back to «Ещё»', () => {
      narrow();
      const more = screen.getByRole('button', { name: 'Ещё' });
      expect(barAdd()).toBe(more);
      expect(barRest()).toBe(more);
      cleanup();
      narrow({ instead: html('<p>Сообщить владельцу?</p>') });
      expect(screen.getByText('Сообщить владельцу?')).toBeInTheDocument();
      expect(screen.queryByRole('button')).toBeNull();
    });
  });

  it('sets the page scroll padding to its height while mounted', () => {
    let fire = (): void => undefined;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: () => void) {
          fire = cb;
        }
        observe(): void {
          fire();
        }
        disconnect(): void {}
      }
    );
    try {
      const { unmount } = bar(1);
      expect(document.documentElement.style.getPropertyValue('--selbar-h')).toBe('0px');
      unmount();
      expect(document.documentElement.style.getPropertyValue('--selbar-h')).toBe('');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
