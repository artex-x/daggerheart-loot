/* PickSelect.svelte: a native select, and from eight of the reader's entries a button that
 * opens the «В список» panel (docs/specs/FEATURES.md, "Consistency rules", rule 21). */

import { cleanup, render, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import PickSelect from './PickSelect.svelte';
import { fakeEnv } from '../ports/index.js';
import { AppState } from '../state/app.svelte.js';
import { expectNoA11yViolations } from '../test/a11y.js';

afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
});

const entries = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: 's' + String(i), name: 'Источник ' + String(i) }));
const NONE = { id: '', name: 'Без источника' };
const CREATE = { value: '__new', option: '+ Новый источник...', row: 'Новый источник' };

function draw(n: number, over: Record<string, unknown> = {}) {
  const label = document.createElement('label');
  label.htmlFor = 'p';
  label.textContent = 'Источник';
  document.body.append(label);
  const onchange = vi.fn();
  const view = render(PickSelect, {
    app: new AppState(fakeEnv()),
    id: 'p',
    value: 's2',
    options: [NONE, ...entries(n)],
    count: n,
    create: CREATE,
    find: 'Найти источник',
    onchange,
    ...over
  });
  return { ...view, onchange };
}

const button = () => screen.getByRole('button', { name: 'Источник' });
const row = (name: string) => screen.getByRole('button', { name });
const search = () => screen.queryByRole('searchbox', { name: 'Найти источник' });
async function open(): Promise<void> {
  await userEvent.click(button());
  await waitFor(() => {
    expect(row('Источник 2')).toHaveFocus();
  });
}

describe('below eight entries', () => {
  it('draws a select of the options with the create option last, and reports a change', async () => {
    const { onchange, container } = draw(7, { invalid: true, describedby: 'err' });
    const select = screen.getByRole('combobox', { name: 'Источник' });
    expect([...select.querySelectorAll('option')].map((o) => o.textContent)).toEqual([
      'Без источника',
      ...entries(7).map((e) => e.name),
      '+ Новый источник...'
    ]);
    expect(select).toHaveAttribute('aria-invalid', 'true');
    expect(select).toHaveAttribute('aria-describedby', 'err');
    await userEvent.selectOptions(select, '__new');
    expect(onchange).toHaveBeenCalledWith('__new');
    await expectNoA11yViolations(container);
  });
});

describe('from eight entries', () => {
  it('draws a button named by its label and described by the chosen name', async () => {
    const { container } = draw(8, { invalid: true, describedby: 'err' });
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(button()).toHaveTextContent('Источник 2');
    expect(button()).toHaveAttribute('aria-expanded', 'false');
    expect(button()).toHaveAttribute('aria-describedby', 'p-val err');
    await expectNoA11yViolations(container);
  });

  it('opens a panel with a search box, the chosen row current and focused', async () => {
    const { container } = draw(8);
    await open();
    expect(button()).toHaveAttribute('aria-expanded', 'true');
    expect(search()).toBeInTheDocument();
    expect(row('Источник 2')).toHaveAttribute('aria-current', 'true');
    expect(row('Источник 1')).not.toHaveAttribute('aria-current');
    expect(row('Новый источник')).toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it('focuses the first row when no option is the value', async () => {
    draw(8, { value: 'gone' });
    await userEvent.click(button());
    await waitFor(() => {
      expect(row('Без источника')).toHaveFocus();
    });
  });

  it('narrows the rows by the query, and a pick reports once and closes', async () => {
    const { onchange } = draw(8);
    await open();
    await userEvent.type(search() as HTMLElement, '5');
    expect(screen.queryByRole('button', { name: 'Источник 2' })).toBeNull();
    await userEvent.click(row('Источник 5'));
    expect(onchange.mock.calls).toEqual([['s5']]);
    expect(search()).toBeNull();
    expect(button()).toHaveFocus();
  });

  it('closes on a pick of the current value and reports nothing', async () => {
    const { onchange } = draw(8);
    await open();
    await userEvent.click(row('Источник 2'));
    expect(search()).toBeNull();
    expect(onchange).not.toHaveBeenCalled();
  });

  it('reports the create value from the create row', async () => {
    const { onchange } = draw(8);
    await open();
    await userEvent.click(row('Новый источник'));
    expect(onchange.mock.calls).toEqual([['__new']]);
  });

  it('draws no create row where nothing can be created', async () => {
    draw(8, { create: undefined });
    await open();
    expect(screen.queryByRole('button', { name: 'Новый источник' })).toBeNull();
  });

  it('closes on the button, on Escape and on an outside click', async () => {
    draw(8);
    await open();
    await userEvent.click(button());
    expect(search()).toBeNull();
    await open();
    await userEvent.keyboard('{Escape}');
    expect(search()).toBeNull();
    expect(button()).toHaveFocus();
    await open();
    await userEvent.click(search() as HTMLElement);
    expect(search()).toBeInTheDocument();
    await userEvent.click(document.body);
    expect(search()).toBeNull();
  });

  it('closes when the focus leaves it', async () => {
    const outside = document.createElement('input');
    draw(8);
    document.body.append(outside);
    await open();
    outside.focus();
    await waitFor(() => {
      expect(search()).toBeNull();
    });
  });

  it('moves over the rows with the arrows, Home and End, and picks from the search box', async () => {
    const { onchange } = draw(8);
    await open();
    await userEvent.keyboard('{ArrowDown}');
    expect(row('Источник 3')).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}{ArrowUp}');
    expect(row('Источник 1')).toHaveFocus();
    await userEvent.keyboard('{End}');
    expect(row('Новый источник')).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}{Home}');
    expect(row('Без источника')).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}');
    expect(search()).toHaveFocus();
    await userEvent.keyboard('6{ArrowUp}{Home}');
    expect(search()).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    expect(row('Источник 6')).toHaveFocus();
    (search() as HTMLElement).focus();
    await userEvent.keyboard('{Enter}');
    expect(onchange.mock.calls).toEqual([['s6']]);
  });

  it('picks nothing on Enter in an empty search box and stays open', async () => {
    const { onchange } = draw(8);
    await open();
    (search() as HTMLElement).focus();
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard('  {Enter}');
    expect(onchange).not.toHaveBeenCalled();
    expect(button()).toHaveAttribute('aria-expanded', 'true');
  });

  it('closes once on a press of the field label and opens on the next', async () => {
    draw(8);
    const label = screen.getByText('Источник');
    await open();
    await userEvent.click(label);
    expect(search()).toBeNull();
    expect(button()).toHaveFocus();
    await userEvent.click(label);
    await waitFor(() => {
      expect(row('Источник 2')).toHaveFocus();
    });
  });

  it('keeps Enter and Escape from the form around it, and only while open', async () => {
    const heard = vi.fn();
    const { onchange, container } = draw(8);
    document.addEventListener('keydown', heard);
    try {
      await open();
      (search() as HTMLElement).focus();
      await userEvent.keyboard('яяя{Enter}');
      expect(heard.mock.calls.map(([e]) => (e as KeyboardEvent).key)).not.toContain('Enter');
      expect(onchange).not.toHaveBeenCalled();
      heard.mockClear();
      await userEvent.keyboard('{Escape}');
      expect(heard).not.toHaveBeenCalled();
      await userEvent.keyboard('{ArrowDown}');
      expect(heard).toHaveBeenCalledOnce();
      expect(container.querySelector('.dropmenu')).toBeNull();
    } finally {
      document.removeEventListener('keydown', heard);
    }
  });

  it('stays a panel while open when the entries drop below eight', async () => {
    const view = draw(8);
    await open();
    await view.rerender({ count: 3, options: [NONE, ...entries(3)] });
    expect(button()).toHaveAttribute('aria-expanded', 'true');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.getByRole('combobox', { name: 'Источник' })).toBeInTheDocument();
    });
    /* The select takes the focus from the button it replaces. */
    await waitFor(() => {
      expect(screen.getByRole('combobox', { name: 'Источник' })).toHaveFocus();
    });
  });
});
