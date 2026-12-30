/* The shell of the nine roll pages: the read-only heading, the results line and its two
 * controls up to 760 px, the head and the two panes from 761 px. docs/specs/FEATURES.md,
 * "Rolling". */

import { cleanup, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { flushSync, tick } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App.svelte';
import '../test/pages.js';
import HelpItem from './HelpItem.svelte';
import {
  fakeClipboard,
  fakeData,
  fakeEnv,
  fakeViewport,
  memoryRouter,
  memoryStorage,
  noData
} from '../ports/index.js';
import type { Env, FakeViewport } from '../ports/index.js';
import { expectNoA11yViolations } from '../test/a11y.js';
import { headMore } from '../test/pageHead.js';
import type { Loot } from '../lib/data.js';
import { SUPPLEMENTS } from '../lib/nav.js';
import type { Record_ } from '../lib/types.js';

afterEach(cleanup);

/* jsdom does not implement scrollIntoView: «Ещё» calls it once open. */
Element.prototype.scrollIntoView = vi.fn();

const row = (src: string, kind: 'item' | 'consumable'): Record_ => ({
  id: `${src}${kind}`,
  src,
  kind,
  roll: 1,
  en: `${src} ${kind}`,
  ende: 'Does a thing.',
  ru: `${src} ${kind}`,
  rud: 'Делает что-то.'
});

const LOOT: Loot = {
  items: {
    core_item: [row('core', 'item')],
    core_consumable: [row('core', 'consumable')],
    hnf_item: [row('hnf', 'item')],
    hnf_consumable: [row('hnf', 'consumable')],
    wondrous: [row('w', 'item')]
  }
};

const at = (hash: string, over: Partial<Env> = {}): Env =>
  fakeEnv({
    router: memoryRouter(hash),
    data: fakeData(LOOT),
    storage: memoryStorage(),
    viewport: fakeViewport('narrow'),
    ...over
  });

const button = (name: string | RegExp): HTMLElement => screen.getByRole('button', { name });
/** «Ещё» of the picker row, the last control of the row. */
const more = (): HTMLElement =>
  within(document.querySelector<HTMLElement>('.pickrow') as HTMLElement).getByRole('button', {
    name: 'Ещё'
  });
const menuNames = (): string[] =>
  within(screen.getByRole('menu'))
    .getAllByRole('menuitem')
    .map((i) => i.textContent.trim());

describe('the heading', () => {
  it.each(['#/roll/std', '#/roll/alt', ...SUPPLEMENTS.map((s) => `#/${s}`)])(
    'is read, not drawn, up to 760 px on %s',
    (hash) => {
      const { container } = render(App, { env: at(hash) });
      const h1 = screen.getByRole('heading', { level: 1 });
      expect(h1).toHaveClass('vh');
      expect(h1.textContent).toBe('Бросок');
      expect(container.querySelector('.page-head')).toBeNull();
      /* The picker names the page, first in the picker row of `main`. */
      const modes = screen.getByRole('navigation', { name: 'Режим броска' });
      const row = container.querySelector('main > .pickrow') as HTMLElement;
      expect(row.firstElementChild).toBe(modes);
      expect(within(row).getAllByRole('button').at(-1)).toHaveAccessibleName('Ещё');
    }
  );

  /* DESIGN.md, "The Head Order Rule": the heading, the links, the help, «Ещё». */
  it.each([
    ['wide', false],
    ['mid', true]
  ] as const)('is drawn in the head at %s, the pills in their place', async (band, below) => {
    const { container } = render(App, {
      env: at('#/roll/alt', { viewport: fakeViewport(band) })
    });
    const h1 = screen.getByRole('heading', { level: 1 });
    expect(h1).toHaveClass('page-h');
    expect(h1.textContent).toBe('Бросок');
    const head = container.querySelector('.page-head') as HTMLElement;
    const modes = within(head).getByRole('navigation', { name: 'Режим броска' });
    expect(screen.getAllByRole('navigation', { name: 'Режим броска' })).toHaveLength(1);
    const pin = headMore();
    const help = within(head).getByRole('button', { name: 'Об этих таблицах' });
    const order = [h1, ...(below ? [help, pin, modes] : [modes, help, pin])];
    for (let i = 1; i < order.length; i++) {
      expect(order[i - 1]?.compareDocumentPosition(order[i] as Node)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING
      );
    }
    expect(modes.closest('.headnav')?.classList.contains('below')).toBe(below);
    await expectNoA11yViolations(container);
  });

  /* Each mode draws its own panel, so the head is drawn again: the text holds still, and
     the browser case 112 holds the place. */
  it('keeps the heading text across a switch between modes and lights the new pill', async () => {
    const router = memoryRouter('#/roll/std');
    render(App, { env: at('#/roll/std', { router, viewport: fakeViewport('wide') }) });
    router.navigate('#/roll/alt');
    await waitFor(() => {
      expect(
        within(screen.getByRole('navigation', { name: 'Режим броска' })).getByRole('link', {
          name: 'Альтернативные таблицы'
        })
      ).toHaveAttribute('aria-current', 'page');
    });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Бросок');
  });

  describe.each(['wide', 'mid'] as const)('a mode switch at %s', (band) => {
    /* The real router takes a link press from the document; the fake takes `click`. */
    const noNavigation = (e: MouseEvent): void => {
      e.preventDefault();
    };
    afterEach(() => {
      document.removeEventListener('click', noNavigation);
    });

    const page = () => {
      document.addEventListener('click', noNavigation);
      const router = memoryRouter('#/roll/std');
      render(App, { env: at('#/roll/std', { router, viewport: fakeViewport(band) }) });
      const modes = (): HTMLElement => screen.getByRole('navigation', { name: 'Режим броска' });
      return { router, modes };
    };

    it('keeps the focus on the pressed pill, lit', async () => {
      const { router, modes } = page();
      const alt = within(modes()).getByRole('link', { name: 'Альтернативные таблицы' });
      alt.focus();
      await userEvent.keyboard('{Enter}');
      router.click(alt.getAttribute('href') ?? '');
      await waitFor(() => {
        const lit = within(modes()).getByRole('link', { name: 'Альтернативные таблицы' });
        expect(lit).toHaveAttribute('aria-current', 'page');
        expect(lit).toHaveFocus();
      });
    });

    it('puts the focus on the supplements button after a supplement is picked', async () => {
      const { router, modes } = page();
      await userEvent.click(within(modes()).getByRole('button', { name: 'Дополнения' }));
      const item = screen.getByRole('link', { name: 'Vault of Ages' });
      await userEvent.click(item);
      router.click(item.getAttribute('href') ?? '');
      await waitFor(() => {
        const sup = within(modes()).getByRole('button', { name: 'Vault of Ages' });
        expect(sup).toHaveAttribute('aria-current', 'page');
        expect(sup).toHaveFocus();
      });
    });
  });

  it('stays with nothing to roll, in both bands', () => {
    const { container } = render(App, { env: at('#/roll/wondrous', { data: noData() }) });
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(container.querySelector('.rp')).toBeNull();
    const row = container.querySelector('main > .pickrow') as HTMLElement;
    expect(
      within(row)
        .getAllByRole('button')
        .map((b) => b.getAttribute('aria-label') ?? b.textContent.trim())
    ).toEqual(['Режим броска: Wondrous Environments', 'Ещё']);
    cleanup();
    render(App, {
      env: at('#/roll/wondrous', { data: noData(), viewport: fakeViewport('wide') })
    });
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
  });
});

describe('the results line up to 760 px', () => {
  it('holds «Строка N», «Свой бросок» and «Настроить»', async () => {
    const { container } = render(App, { env: at('#/roll/std') });
    const line = container.querySelector('.reshead') as HTMLElement;
    expect(within(line).getByRole('heading', { level: 2 })).toHaveTextContent('Строка 1');
    expect(
      within(line)
        .getAllByRole('button')
        .map((b) => b.textContent.trim())
    ).toEqual(['Свой бросок', 'Настроить']);
    expect(button('Настроить').className).not.toContain('toggle');
    await userEvent.click(button(/1d12/));
    expect(within(line).getByRole('heading', { level: 2 })).toHaveTextContent(/^Бросок \d+$/);
  });

  it('opens the settings on the number field from «Свой бросок»', async () => {
    render(App, { env: at('#/roll/std') });
    await userEvent.click(button('Свой бросок'));
    const field = screen.getByRole('textbox', { name: 'Результат броска' });
    expect(field).toHaveFocus();
    expect(button('Настроить')).toHaveAttribute('aria-expanded', 'true');
    await userEvent.clear(field);
    await userEvent.type(field, '7');
    await userEvent.tab();
    expect(screen.getByRole('heading', { level: 2, name: 'Бросок 7' })).toBeInTheDocument();
    /* Pressed with the settings open: the field again, not a fold. */
    await userEvent.click(button('Свой бросок'));
    expect(field).toHaveFocus();
  });

  it('names the toggle «Свой бросок» where the settings hold the number alone', async () => {
    const { container } = render(App, { env: at('#/roll/wondrous') });
    const line = container.querySelector('.reshead') as HTMLElement;
    expect(within(line).getAllByRole('button')).toEqual([button('Свой бросок')]);
    await userEvent.click(button('Свой бросок'));
    expect(button('Свой бросок')).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('textbox', { name: 'Результат броска' })).toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it('draws no «Свой бросок» for the pair of dice', () => {
    render(App, { env: at('#/roll/alt') });
    expect(screen.queryByRole('button', { name: 'Свой бросок' })).toBeNull();
    expect(button('Настроить')).toBeInTheDocument();
  });

  it('opens the settings from «Настроить» and folds them again', async () => {
    render(App, { env: at('#/roll/std') });
    expect(button('Настроить')).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('textbox', { name: 'Результат броска' })).not.toBeInTheDocument();
    await userEvent.click(button('Настроить'));
    expect(button('Настроить')).toHaveAttribute('aria-expanded', 'true');
    expect(button('Настроить')).toHaveAttribute('aria-controls', 'rp-set');
    expect(screen.getByRole('textbox', { name: 'Результат броска' })).toBeInTheDocument();
    expect(button('Core')).toBeInTheDocument();
    await userEvent.click(button('Настроить'));
    expect(screen.queryByRole('textbox', { name: 'Результат броска' })).not.toBeInTheDocument();
  });

  it('folds the settings on Escape and keeps the focus on «Настроить»', async () => {
    render(App, { env: at('#/roll/std') });
    await userEvent.click(button('Настроить'));
    const field = screen.getByRole('textbox', { name: 'Результат броска' });
    field.focus();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('textbox', { name: 'Результат броска' })).not.toBeInTheDocument();
    expect(button('Настроить')).toHaveAttribute('aria-expanded', 'false');
    expect(button('Настроить')).toHaveFocus();
    /* Closed already: the key is nobody's. */
    await userEvent.keyboard('{Escape}');
    expect(button('Настроить')).toHaveFocus();
  });

  it('leaves Escape to the menu that is open over the settings', async () => {
    render(App, { env: at('#/roll/std') });
    await userEvent.click(button('Настроить'));
    await userEvent.click(more());
    expect(screen.getByRole('menu')).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(button('Настроить')).toHaveAttribute('aria-expanded', 'true');
  });

  it('holds the copy, the pin and the help in «Ещё», in this order', async () => {
    render(App, {
      env: at('#/roll/std', {
        storage: memoryStorage({ 'dhloot.home.v1': '#/roll/dread_gm_toolbox' })
      })
    });
    await userEvent.click(more());
    expect(menuNames()).toEqual([
      'Скопировать все варианты',
      'Открывать при запуске',
      'Где какая редкость'
    ]);
  });

  it('offers no pin on the default start page while nothing else is pinned', async () => {
    render(App, { env: at('#/roll/std') });
    await userEvent.click(more());
    expect(menuNames()).toEqual(['Скопировать все варианты', 'Где какая редкость']);
  });

  it('has no copy where the roll is not a choice', async () => {
    render(App, { env: at('#/roll/wondrous') });
    await userEvent.click(more());
    expect(menuNames()).toEqual(['Открывать при запуске', 'Об этой таблице']);
  });

  it('closes on a press and returns the focus to «Ещё»', async () => {
    const clipboard = fakeClipboard();
    render(App, { env: at('#/roll/std', { clipboard }) });
    await userEvent.click(more());
    await userEvent.click(screen.getByRole('menuitem', { name: 'Скопировать все варианты' }));
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(more()).toHaveFocus();
    expect(clipboard.last.rich?.plain).toContain('core item');
  });

  it('closes on Escape and returns the focus to «Ещё»', async () => {
    render(App, { env: at('#/roll/std') });
    await userEvent.click(more());
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(more()).toHaveFocus();
  });

  it('pins the page from the menu and says so on the next open', async () => {
    render(App, { env: at('#/roll/wondrous') });
    await userEvent.click(more());
    await userEvent.click(screen.getByRole('menuitem', { name: 'Открывать при запуске' }));
    await userEvent.click(more());
    expect(
      screen.getByRole('menuitem', { name: 'Открывается при запуске' })
    ).toBeInTheDocument();
  });

  it('opens the help box from the menu and folds it again', async () => {
    const { container } = render(App, { env: at('#/roll/std') });
    await userEvent.click(more());
    const item = screen.getByRole('menuitem', { name: 'Где какая редкость' });
    expect(item).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(item);
    expect(container.querySelector('.helpbox')).not.toBeNull();
    await userEvent.click(more());
    await userEvent.click(screen.getByRole('menuitem', { name: 'Где какая редкость' }));
    expect(container.querySelector('.helpbox')).toBeNull();
  });

  it('closes the help box with its «Закрыть», the focus back on «Ещё»', async () => {
    const { container } = render(App, { env: at('#/roll/std') });
    await userEvent.click(more());
    await userEvent.click(screen.getByRole('menuitem', { name: 'Где какая редкость' }));
    const box = container.querySelector('.helpbox') as HTMLElement;
    await expectNoA11yViolations(container);
    await userEvent.click(within(box).getByRole('button', { name: 'Закрыть' }));
    expect(container.querySelector('.helpbox')).toBeNull();
    expect(more()).toHaveFocus();
  });

  it('has no axe violations closed, with «Настроить» open and with «Ещё» open', async () => {
    const { container } = render(App, { env: at('#/roll/std') });
    await expectNoA11yViolations(container);
    await userEvent.click(button('Настроить'));
    await expectNoA11yViolations(container);
    await userEvent.click(more());
    await expectNoA11yViolations(container);
  });
});

describe('one column from 761 to 999 px', () => {
  const mid = (): Partial<Env> => ({ viewport: fakeViewport('mid') });

  it('folds the settings behind «Настроить» after the copy', async () => {
    const { container } = render(App, { env: at('#/roll/std', mid()) });
    expect(container.querySelector('.rp.two')).toBeNull();
    expect(screen.queryByRole('textbox', { name: 'Результат броска' })).toBeNull();
    const line = container.querySelector('.reshead') as HTMLElement;
    expect(
      within(line)
        .getAllByRole('button')
        .map((b) => b.textContent.trim())
    ).toEqual(['Скопировать все варианты', 'Свой бросок', 'Настроить']);
    await userEvent.click(button('Настроить'));
    expect(screen.getByRole('textbox', { name: 'Результат броска' })).toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it('draws the rarity of the alternate tables as a select', () => {
    render(App, { env: at('#/roll/alt', mid()) });
    expect(screen.getByRole('combobox', { name: 'Редкость' })).toBeInTheDocument();
  });
});

describe('the two panes from 1000 px', () => {
  const wide = (): Partial<Env> => ({ viewport: fakeViewport('wide') });

  it('holds the copy on the results line and no «Настроить» or results line «Ещё»', () => {
    const { container } = render(App, { env: at('#/roll/std', wide()) });
    const line = container.querySelector('.reshead') as HTMLElement;
    expect(
      within(line)
        .getAllByRole('button')
        .map((b) => b.textContent.trim())
    ).toEqual(['Скопировать все варианты']);
    expect(screen.queryByRole('button', { name: 'Настроить' })).not.toBeInTheDocument();
  });

  it('draws the settings in the control pane at once', () => {
    render(App, { env: at('#/roll/std', wide()) });
    expect(screen.getByRole('textbox', { name: 'Результат броска' })).toBeInTheDocument();
    expect(button('Core')).toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { container } = render(App, { env: at('#/roll/std', wide()) });
    await expectNoA11yViolations(container);
  });
});

describe('the help item', () => {
  it('reads the name of its panel', () => {
    render(HelpItem, {
      help: { button: 'Об этой книге', paragraphs: [] },
      open: false,
      ontoggle: vi.fn(),
      onpicked: vi.fn()
    });
    expect(screen.getByRole('menuitem', { name: 'Об этой книге' })).toBeInTheDocument();
  });
});

describe('a band change', () => {
  it('resets the open panels and keeps the roll', async () => {
    const viewport: FakeViewport = fakeViewport('narrow');
    render(App, { env: at('#/roll/std', { viewport }) });
    await userEvent.click(button('Настроить'));
    await userEvent.click(button('Расходники'));
    const up = button('На единицу больше');
    await userEvent.click(up);
    viewport.set('wide');
    flushSync();
    expect(screen.getByRole('heading', { level: 2, name: 'Бросок 2' })).toBeInTheDocument();
    viewport.set('narrow');
    flushSync();
    expect(screen.queryByRole('textbox', { name: 'Результат броска' })).not.toBeInTheDocument();
    expect(button('Предметы')).toHaveAttribute('aria-expanded', 'false');
  });

  it('puts a focus lost with the old layout on the results line', async () => {
    const viewport: FakeViewport = fakeViewport('wide');
    render(App, { env: at('#/roll/std', { viewport }) });
    button('Core').focus();
    viewport.set('narrow');
    await waitFor(() => {
      expect(button('Свой бросок')).toHaveFocus();
    });
  });

  it('keeps the open settings and their focus across 761 px', async () => {
    const viewport: FakeViewport = fakeViewport('narrow');
    render(App, { env: at('#/roll/std', { viewport }) });
    await userEvent.click(button('Настроить'));
    button('Core').focus();
    viewport.set('mid');
    flushSync();
    await tick();
    expect(button('Core')).toHaveFocus();
    expect(button('Настроить')).toHaveAttribute('aria-expanded', 'true');
  });

  it('keeps a focused mode picker on the first pill from narrow to mid', async () => {
    const viewport: FakeViewport = fakeViewport('narrow');
    render(App, { env: at('#/roll/std', { viewport }) });
    const modes = (): HTMLElement => screen.getByRole('navigation', { name: 'Режим броска' });
    within(modes()).getByRole('button').focus();
    viewport.set('mid');
    await waitFor(() => {
      expect(within(modes()).getByRole('link', { name: 'Обычные правила' })).toHaveFocus();
    });
  });

  it('keeps a focused mode pill on the picker from mid to narrow', async () => {
    const viewport: FakeViewport = fakeViewport('mid');
    render(App, { env: at('#/roll/std', { viewport }) });
    const modes = (): HTMLElement => screen.getByRole('navigation', { name: 'Режим броска' });
    within(modes()).getByRole('link', { name: 'Альтернативные таблицы' }).focus();
    viewport.set('narrow');
    await waitFor(() => {
      expect(within(modes()).getByRole('button')).toHaveFocus();
    });
  });
});
