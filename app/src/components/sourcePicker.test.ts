/* The source select of the import's «Куда» rows and of the bulk move, rendered alone: the
   default source, the named sources by creation in the language on screen (the other one
   when it has none), the caller's options, the section select for a named source only, and
   each change (docs/specs/FEATURES.md, "Homebrew"). */
import { cleanup, render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { createRawSnippet } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import SourcePicker from './SourcePicker.svelte';
import type { BookRow } from '../lib/homebrew.js';
import type { Lang } from '../lib/types.js';
import { fakeEnv } from '../ports/index.js';
import { AppState } from '../state/app.svelte.js';
import { expectNoA11yViolations } from '../test/a11y.js';

afterEach(cleanup);

const appIn = (lang: Lang): AppState => {
  const app = new AppState(fakeEnv());
  app.setLang(lang);
  return app;
};

const book = (id: string, created: string, content: BookRow['content']): BookRow => ({
  id,
  key: 'hb_' + id.padEnd(16, 'a'),
  content,
  revision: 1,
  created_at: created,
  updated_at: created
});
const BOOKS = [
  book('b', '2026-09-02', { en: 'Forge' }),
  book('a', '2026-09-01', {
    ru: 'Мастерская',
    en: 'Workshop',
    sections: [{ key: 'hb_sectaaaaaaaaaaaa', ru: 'Пистоли' }]
  })
];
const label = (text: string) =>
  createRawSnippet(() => ({ render: () => '<span>' + text + '</span>' }));
const options = (el: HTMLElement): string[] =>
  [...el.querySelectorAll('option')].map((o) => o.textContent);

describe('SourcePicker', () => {
  it('lists the default source, then the named ones by creation, then the extra options', async () => {
    const onchange = vi.fn();
    const { container } = render(SourcePicker, {
      id: 'p',
      label: label('Куда'),
      app: appIn('ru'),
      books: BOOKS,
      value: '',
      home: 'Без источника',
      held: (name: string) => 'В «' + name + '»',
      extra: [{ value: 'custom', label: '+ Новый источник...' }],
      inline: true,
      describedby: 'note',
      onchange
    });
    const select = screen.getByLabelText('Куда');
    expect(options(select)).toEqual([
      'Без источника',
      'В «Мастерская»',
      'В «Forge»',
      '+ Новый источник...'
    ]);
    expect(select).toHaveAttribute('aria-describedby', 'note');
    expect(container.querySelector('.pick')).toHaveClass('inline');
    expect(screen.queryAllByRole('combobox')).toHaveLength(1);
    await userEvent.selectOptions(select, 'В «Forge»');
    expect(onchange).toHaveBeenCalledWith('b');
    await expectNoA11yViolations(container);
  });

  it('draws the section select for a named source only, in English when asked', async () => {
    const onsection = vi.fn();
    const props = {
      id: 'm',
      label: label('Source'),
      app: appIn('en'),
      books: BOOKS,
      home: 'Homebrew',
      onchange: vi.fn(),
      section: { label: 'Section', value: '', none: 'No section', onchange: onsection }
    };
    const view = render(SourcePicker, { ...props, value: '' });
    expect(options(screen.getByLabelText('Source'))).toEqual(['Homebrew', 'Workshop', 'Forge']);
    expect(screen.queryByLabelText('Section')).toBeNull();
    await view.rerender({ ...props, value: 'a' });
    const section = screen.getByLabelText('Section');
    expect(options(section)).toEqual(['No section', 'Пистоли']);
    await userEvent.selectOptions(section, 'Пистоли');
    expect(onsection).toHaveBeenCalledWith('hb_sectaaaaaaaaaaaa');
    await expectNoA11yViolations(view.container);
  });

  it('turns the source into a panel from eight sources, and the section from eight sections', () => {
    const many = Array.from({ length: 8 }, (_, i) =>
      book('n' + String(i), '2026-09-1' + String(i), {
        en: 'Source ' + String(i),
        sections: Array.from({ length: 8 }, (_, j) => ({
          key: 'hb_sect' + String(j).padEnd(12, 'a'),
          en: 'Part ' + String(j)
        }))
      })
    );
    render(SourcePicker, {
      app: appIn('en'),
      id: 'l',
      label: label('Source'),
      books: many,
      value: 'n0',
      home: 'Homebrew',
      onchange: vi.fn(),
      section: { label: 'Section', value: '', none: 'No section', onchange: vi.fn() }
    });
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.getByRole('button', { name: 'Source' })).toHaveTextContent('Source 0');
    expect(screen.getByRole('button', { name: 'Section' })).toHaveTextContent('No section');
  });

  it('follows every prop it is given again: books, value, language, options and section', async () => {
    const app = appIn('ru');
    const base = {
      app,
      id: 'r',
      label: label('Источник'),
      books: BOOKS,
      value: 'a',
      home: 'Без источника',
      onchange: vi.fn(),
      section: { label: 'Раздел', value: '', none: 'Без раздела', onchange: vi.fn() }
    };
    const view = render(SourcePicker, base);
    const ruOnly = book('c', '2026-09-03', { ru: 'Только по-русски' });
    /* A row the validators never let in: no name in either language draws nothing. */
    const nameless = book('d', '2026-09-04', {});
    app.setLang('en');
    await view.rerender({
      ...base,
      books: [...BOOKS, ruOnly, nameless],
      value: 'c',
      held: (name: string) => '> ' + name,
      extra: [{ value: 'new', label: 'New' }],
      describedby: 'line',
      inline: true,
      section: { ...base.section, value: '' }
    });
    expect(options(screen.getByLabelText('Источник'))).toEqual([
      'Без источника',
      '> Workshop',
      '> Forge',
      '> Только по-русски',
      '> ',
      'New'
    ]);
    expect(options(screen.getByLabelText('Раздел'))).toEqual(['Без раздела']);
    await view.rerender({
      ...base,
      value: 'a',
      section: { ...base.section, value: 'hb_sectaaaaaaaaaaaa' }
    });
    expect(screen.getByLabelText<HTMLSelectElement>('Раздел').value).toBe(
      'hb_sectaaaaaaaaaaaa'
    );
    await view.rerender({ ...base, value: '', section: undefined });
    expect(screen.queryByLabelText('Раздел')).toBeNull();
  });
});
