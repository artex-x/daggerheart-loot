/* «Импорт из файла» on `#/homebrew` over the fake cloud: the panel, the preview with its
   counts, held keys and repeated names, the «Куда» rows with their defaults and notes, skip
   or update, the custom source, the fold past 20 rows, every refusal of a file or a zip, and
   the press - every row or none, the same rows on a retry (docs/specs/FEATURES.md,
   "Homebrew"). The files are docs/fixtures/homebrew-file/. */
import { cleanup, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App.svelte';
import '../test/pages.js';
import { derivedKey } from '../lib/homebrew.js';
import { zipStored } from '../lib/zip.js';
import { fakeCloud, type FakeCloud, type FakeCloudOptions } from '../ports/fake-cloud.js';
import { SEED, uuid, type Seed } from '../ports/fake-cloud-seed.js';
import { fakeData, fakeDialog, fakeEnv, memoryRouter, memoryStorage } from '../ports/index.js';
import { expectNoA11yViolations } from '../test/a11y.js';
import {
  LOOT,
  choose,
  doc,
  fixture,
  importButton,
  keyN,
  opened,
  rowsOf,
  utf8
} from '../test/homebrewImport.js';

afterEach(cleanup);

const ALDER = uuid(501);
const ALDER_KEY = 'hb_alderworkshopaaa';

const alertText = async (): Promise<string> =>
  (await screen.findByRole('alert')).textContent.replace(/\s+/g, ' ').trim();
const previews = (c: HTMLElement): string[] =>
  [...c.querySelectorAll('.preview')].map((p) => p.textContent.replace(/\s+/g, ' ').trim());
const selected = (row: HTMLElement): string => {
  const select = row.querySelector('select');
  return select?.selectedOptions[0]?.textContent ?? '';
};
const lineTexts = (el: Element): string[] =>
  [...el.querySelectorAll('li')].map((li) => li.textContent.replace(/\s+/g, ' ').trim());

describe('the import panel', () => {
  it('opens after «Новый предмет» with the pick button, the hint and its three links', async () => {
    const { container } = await opened();
    const toggle = screen.getByRole('button', { name: 'Импорт из файла' });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: 'Выбрать файл...' })).toBeInTheDocument();
    const schema = screen.getByRole('link', { name: 'Формат файла' });
    expect(schema).toHaveAttribute('href', '/schema/homebrew-v2.json');
    expect(schema).toHaveAttribute('target', '_blank');
    expect(schema).toHaveAttribute('rel', 'noopener');
    expect(container.querySelector('a[href="/schema/homebrew-v1.json"]')).toBeNull();
    const ai = within(container.querySelector<HTMLElement>('.filerow')!).getByRole('link', {
      name: 'ИИ-ассистенты'
    });
    expect(ai).toHaveAttribute('href', '/pages/ai.html');
    expect(ai).toHaveAttribute('target', '_blank');
    expect(ai).toHaveAttribute('rel', 'noopener');
    expect(container.querySelector('a[href="/llms.txt"]')).toBeNull();
    /* Both links sit on the file row, and one line under it says what fits. */
    expect(schema.closest('.filerow')).toBe(ai.closest('.filerow'));
    expect(container.querySelector('.hint')?.textContent).toBe(
      'Подходит файл из «Скачать JSON», архив из «Скачать мои данные» или файл, собранный ИИ-ассистентом.'
    );
    await expectNoA11yViolations(container);
  });

  it('previews a first import: the counts, a new source with its sections and the default source', async () => {
    const { container } = await opened('gm2');
    choose(container, fixture('example.json'), 'example.json');
    await importButton(5);
    expect(previews(container)).toEqual(['Источников: 1, разделов: 2, карт: 2, предметов: 3.']);
    const [alder, none] = rowsOf(container);
    expect(within(alder!).getByText('Мастерская Ольхи').tagName).toBe('B');
    expect(alder?.querySelector('small')?.textContent).toBe('2 предмета');
    expect(selected(alder!)).toBe('Новый источник «Мастерская Ольхи»');
    expect([...alder!.querySelectorAll('option')].map((o) => o.textContent)).toEqual([
      'Без источника',
      'Новый источник «Мастерская Ольхи»',
      '+ Новый источник...'
    ]);
    expect(alder?.querySelector('.fhint')?.textContent).toBe(
      'Источник создастся вместе с разделами: 2.'
    );
    expect(selected(none!)).toBe('Без источника');
    expect([...none!.querySelectorAll('option')].map((o) => o.textContent)).toEqual([
      'Без источника',
      'В «Мастерская Ольхи» (новый)',
      '+ Новый источник...'
    ]);
    /* Each row's name is its select's label. */
    expect(screen.getByLabelText(/Без источника/)).toBe(none!.querySelector('select'));
    expect(screen.queryByRole('group', { name: 'Если уже есть:' })).toBeNull();
    await expectNoA11yViolations(container);
  });

  it('imports, toasts the counts, folds the panel and draws the new source', async () => {
    const { container, cloud } = await opened('gm2');
    const imp = vi.spyOn(cloud.homebrew, 'import');
    choose(container, fixture('example.json'));
    await userEvent.click(await importButton(5));
    expect(
      await screen.findByText('Импортировано предметов: 3, новых источников: 1, новых карт: 2')
    ).toBeInTheDocument();
    expect(imp).toHaveBeenCalledOnce();
    expect(screen.queryByText('Импорт предметов из файла JSON')).toBeNull();
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Мастерская Ольхи · Пистоли 2' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: 'Без источника 1' })
    ).toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it('skips a file imported again by default, and updates on «Обновить» after the confirm', async () => {
    const { container, cloud, dialog } = await opened('gm2');
    choose(container, fixture('example.json'));
    await userEvent.click(await importButton(5));
    await screen.findByText(/^Импортировано предметов: 3/);
    await userEvent.click(screen.getByRole('button', { name: 'Импорт из файла' }));
    choose(container, fixture('example.json'));
    await importButton(5);
    const keep = previews(container).filter((p) =>
      p.includes('Уже есть - останутся как есть:')
    );
    expect(keep.map((p) => p.split('.')[0])).toEqual(['Предметы', 'Карты', 'Источники']);
    expect(container.querySelectorAll('.held .names')).toHaveLength(3);
    expect(rowsOf(container)[0]?.querySelector('.fhint')?.textContent).toBe(
      'Ключ источника совпал с вашим: предметы попадут в него.'
    );
    expect(selected(rowsOf(container)[0]!)).toBe('В «Мастерская Ольхи»');
    expect(container.querySelector('.held .fhint')?.textContent.trim()).toBe(
      'Существующие предметы и карты (5) останутся как есть; новые добавятся.'
    );
    await userEvent.click(await importButton(5));
    expect(
      await screen.findByText('Импортировано предметов: 0, пропущено: 5')
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Импорт из файла' }));
    choose(container, fixture('example-edited.json'));
    await importButton(7);
    await userEvent.click(screen.getByRole('button', { name: 'Обновить' }));
    expect(
      previews(container).filter((p) => p.includes('Уже есть - заменятся из файла:'))
    ).toHaveLength(3);
    expect(container.querySelector('.held .fhint')?.textContent.trim()).toBe(
      'Текст и характеристики существующих предметов и карт (5) заменятся данными из файла, названия источников тоже. Списки, где есть эти предметы, - ваши и других игроков, - покажут новую версию.'
    );
    await expectNoA11yViolations(container);
    const imp = vi.spyOn(cloud.homebrew, 'import');
    const confirm = vi.spyOn(dialog, 'confirm').mockReturnValueOnce(false);
    await userEvent.click(await importButton(7));
    expect(confirm).toHaveBeenCalledWith(
      'Обновить существующие предметы и карты (5)? Их текст и характеристики заменятся данными из файла. Отменить нельзя.'
    );
    expect(imp).not.toHaveBeenCalled();
    await userEvent.click(await importButton(7));
    expect(
      await screen.findByText('Импортировано предметов: 2, обновлено: 5')
    ).toBeInTheDocument();
    expect(imp.mock.calls[0]?.[0].update).toBe(true);
  });

  it('previews the held source of gm1 by its key with the skip or update choice', async () => {
    const { container } = await opened('gm1');
    choose(container, fixture('example-edited.json'));
    await importButton(7);
    expect(selected(rowsOf(container)[0]!)).toBe('В «Мастерская Ольхи»');
    expect(screen.getByRole('group', { name: 'Если уже есть:' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Пропустить' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await expectNoA11yViolations(container);
  });

  it("draws only the row with no source, and names a new source of the GM's choosing", async () => {
    const { container, cloud } = await opened('gm2');
    choose(container, fixture('no-book.json'));
    await importButton(4);
    const [row, more] = rowsOf(container);
    expect(more).toBeUndefined();
    expect(row!.querySelector('b')).toHaveTextContent('Без источника');
    await userEvent.selectOptions(row!.querySelector('select')!, '+ Новый источник...');
    const name = screen.getByLabelText('Название нового источника');
    expect(name).toHaveAttribute('maxlength', '80');
    await userEvent.click(await importButton(4));
    expect(screen.getByText('Введите название источника.')).toBeInTheDocument();
    expect(name).toHaveAttribute('aria-invalid', 'true');
    await expectNoA11yViolations(container);
    await userEvent.type(name, 'Хоумбрю');
    await userEvent.click(await importButton(4));
    expect(screen.getByText('Источник «Хоумбрю» уже есть.')).toBeInTheDocument();
    await userEvent.clear(name);
    await userEvent.type(name, 'Без источника');
    await userEvent.click(await importButton(4));
    expect(screen.getByText('Источник «Без источника» уже есть.')).toBeInTheDocument();
    await userEvent.clear(name);
    await userEvent.type(name, 'Находки');
    await userEvent.click(await importButton(4));
    expect(await screen.findByText(/^Импортировано предметов: 3/)).toBeInTheDocument();
    const read = await cloud.homebrew.load();
    const made = read.ok ? read.books.find((b) => b.content.ru === 'Находки') : undefined;
    expect(made).toBeDefined();
    expect(read.ok && read.items.filter((i) => i.book_id === made?.id)).toHaveLength(3);
    expect(read.ok && read.cards.filter((c) => c.book_id === made?.id)).toHaveLength(1);
  });

  it('counts the new keys whose name the account holds, and holds none of them', async () => {
    const { container } = await opened('gm2');
    choose(container, fixture('example.json'));
    await userEvent.click(await importButton(5));
    await screen.findByText(/^Импортировано предметов: 3/);
    await userEvent.click(screen.getByRole('button', { name: 'Импорт из файла' }));
    choose(container, fixture('same-names.json'));
    await importButton(3);
    const same = previews(container).filter((p) =>
      p.startsWith('Новые с тем же названием, что у ваших:')
    );
    expect(same).toHaveLength(1);
    expect(
      same[0]!.slice('Новые с тем же названием, что у ваших:'.length).split(', ')
    ).toHaveLength(2);
    expect(previews(container).some((p) => p.includes('Уже есть'))).toBe(false);
    expect(container.querySelector('.held')).toBeNull();
    await userEvent.click(await importButton(3));
    expect(await screen.findByText('Импортировано предметов: 3')).toBeInTheDocument();
  });

  it('names the held items: 10 with no fold, 11 with «и ещё 1» and «свернуть», the verb by the choice', async () => {
    const items = (n: number) =>
      Array.from({ length: n }, (_, i) => ({
        key: keyN(500 + i),
        kind: 'item',
        ru: 'Вещь ' + String(i + 1).padStart(2, '0')
      }));
    const names = (n: number): string =>
      Array.from({ length: n }, (_, i) => 'Вещь ' + String(i + 1).padStart(2, '0')).join(', ');
    const { container } = await opened('gm2');
    choose(container, doc({ items: items(11) }));
    expect(container.querySelector('.held')).toBeNull();
    await userEvent.click(await importButton(11));
    await screen.findByText(/^Импортировано предметов: 11/);
    await userEvent.click(screen.getByRole('button', { name: 'Импорт из файла' }));
    const line = (): HTMLElement => container.querySelector<HTMLElement>('.held .names')!;
    const text = (): string => line().textContent.replace(/\s+/g, ' ').trim();
    choose(container, doc({ items: items(1) }));
    await importButton(1);
    expect(text()).toBe('Предметы. Уже есть - останутся как есть: Вещь 01.');
    choose(container, doc({ items: items(10) }));
    await importButton(10);
    await waitFor(() => {
      expect(text()).toBe('Предметы. Уже есть - останутся как есть: ' + names(10) + '.');
    });
    expect(within(line()).queryByRole('button')).toBeNull();
    choose(container, doc({ items: items(11) }));
    await importButton(11);
    await waitFor(() => {
      expect(text()).toBe(
        'Предметы. Уже есть - останутся как есть: ' + names(10) + ' и ещё 1.'
      );
    });
    const more = within(line()).getByRole('button', { name: 'и ещё 1' });
    expect(more).toHaveAttribute('aria-expanded', 'false');
    await expectNoA11yViolations(container);
    await userEvent.click(more);
    expect(text()).toBe('Предметы. Уже есть - останутся как есть: ' + names(11) + ' свернуть.');
    expect(more).toHaveTextContent('свернуть');
    expect(more).toHaveAttribute('aria-expanded', 'true');
    expect(more).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Обновить' }));
    expect(text().startsWith('Предметы. Уже есть - заменятся из файла: Вещь 01,')).toBe(true);
    await expectNoA11yViolations(container);
  });

  it('names the held cards and sources, and wraps a long name in its line', async () => {
    const long = 'Д'.repeat(120);
    const file = doc({
      books: [{ key: ALDER_KEY, ru: 'Мастерская Ольхи' }],
      cards: [{ key: 'hb_aldersetaaaaaaaa', kind: 'set', ru: 'Комплект Ольхи', rud: 'Бонус.' }],
      items: [{ key: 'hb_emberaxeaaaaaaaa', book: ALDER_KEY, kind: 'item', ru: long }]
    });
    const { container } = await opened('gm1');
    choose(container, file);
    await importButton(2);
    expect(previews(container).filter((p) => p.includes('Уже есть'))).toEqual([
      'Предметы. Уже есть - останутся как есть: ' + long + '.',
      'Карты. Уже есть - останутся как есть: Комплект Ольхи.',
      'Источники. Уже есть - останутся как есть: Мастерская Ольхи.'
    ]);
    expect(container.querySelector('.held .names')).toHaveClass('names');
    await expectNoA11yViolations(container);
  });

  it("reads a zip's homebrew.json and says its lists.json goes next on its page, not as a file it does not read", async () => {
    const { container } = await opened('gm2');
    const at = new Date('2026-10-01T12:00:00Z');
    choose(
      container,
      zipStored(
        [
          { name: 'lists.json', bytes: utf8('{}') },
          { name: 'homebrew.json', bytes: fixture('example.json') }
        ],
        at
      ),
      'data.zip'
    );
    await importButton(5);
    expect(previews(container)).toEqual([
      'Источников: 1, разделов: 2, карт: 2, предметов: 3.',
      'Затем импортируйте файл lists.json из архива на странице «Списки».'
    ]);
  });

  it('refuses a merge past 30 sections in its row and sends nothing', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const read = await cloud.homebrew.load();
    const alder = read.ok ? read.books.find((b) => b.id === ALDER) : undefined;
    const sections = [
      ...(alder?.content.sections ?? []),
      ...Array.from({ length: 28 }, (_, i) => ({
        key: keyN(2000 + i),
        ru: 'Раздел ' + String(i)
      }))
    ];
    await cloud.homebrew.updateBook(ALDER, { ...alder!.content, sections }, alder!.revision);
    const dialog = fakeDialog(true);
    const { container } = render(App, {
      env: fakeEnv({
        router: memoryRouter('#/homebrew'),
        data: fakeData(LOOT),
        dialog,
        storage: memoryStorage(),
        cloud
      })
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Импорт из файла' }));
    await screen.findByText('Импорт предметов из файла JSON');
    const imp = vi.spyOn(cloud.homebrew, 'import');
    choose(
      container,
      doc({
        books: [
          {
            key: ALDER_KEY,
            ru: 'Мастерская Ольхи',
            sections: [{ key: keyN(3000), ru: 'Новый раздел' }]
          }
        ],
        items: [
          { key: keyN(3001), book: ALDER_KEY, section: keyN(3000), kind: 'item', ru: 'Предмет' }
        ]
      })
    );
    await importButton(1);
    expect(rowsOf(container)[0]?.querySelector('.err')?.textContent).toBe(
      'В «Мастерская Ольхи» будет больше 30 разделов - выберите другой источник.'
    );
    await userEvent.click(await importButton(1));
    expect(imp).not.toHaveBeenCalled();
  });

  it('names only the sources on skip and update when the file holds only held source keys', async () => {
    const { container } = await opened('gm1');
    choose(
      container,
      doc({
        books: [{ key: ALDER_KEY, ru: 'Мастерская Ольхи' }],
        items: [{ key: keyN(4001), book: ALDER_KEY, kind: 'item', ru: 'Предмет' }]
      })
    );
    await importButton(1);
    const note = (): string =>
      container.querySelector('.held .fhint')?.textContent.replace(/\s+/g, ' ').trim() ?? '';
    expect(note()).toBe(
      'Названия существующих источников останутся как есть; новые разделы добавятся.'
    );
    await userEvent.click(screen.getByRole('button', { name: 'Обновить' }));
    expect(note()).toBe(
      'Названия существующих источников заменятся данными из файла; новые разделы добавятся.'
    );
    await expectNoA11yViolations(container);
  });

  it('draws the default target again for a row whose held source another tab deleted', async () => {
    const { container, cloud } = await opened('gm1');
    choose(container, fixture('example.json'));
    await importButton(5);
    expect(selected(rowsOf(container)[0]!)).toBe('В «Мастерская Ольхи»');
    await cloud.homebrew.removeBook(ALDER);
    /* The refusal reads the account again, which no longer holds the source. */
    vi.spyOn(cloud.homebrew, 'import').mockResolvedValueOnce({ ok: false, error: 'refused' });
    await userEvent.click(await importButton(5));
    await waitFor(() => {
      expect(selected(rowsOf(container)[0]!)).toBe('Новый источник «Мастерская Ольхи»');
    });
  });

  it('notes a relation that names nothing and a held card of another kind', async () => {
    const { container } = await opened('gm1');
    choose(
      container,
      doc({
        cards: [{ key: 'hb_aldersetaaaaaaaa', kind: 'ref', ru: 'Карта' }],
        items: [{ key: keyN(1), kind: 'item', ru: 'Мушкет', craft: [keyN(99)] }]
      })
    );
    await importButton(2);
    expect(lineTexts(container.querySelector('.rep')!)).toEqual([
      'Карта 1, «Карта»: в аккаунте под этим ключом карта другого вида - она пропущена',
      `Предмет 1, «Мушкет»: craft «${keyN(99)}» - нет ни в файле, ни в аккаунте, ни в каталоге; связь сохранится, но не покажется`
    ]);
  });
});

describe("a card's book items on «Обновить»", () => {
  const SET_ID = uuid(521);
  const SET = 'hb_aldersetaaaaaaaa';
  /* gm1 with its set card holding q1, then a file naming that card. */
  const seed: Seed = {
    ...SEED,
    homebrew: {
      ...SEED.homebrew,
      gm1: {
        ...SEED.homebrew.gm1,
        cards: SEED.homebrew.gm1.cards.map((c) =>
          c.id === SET_ID ? { ...c, content: { ...c.content, items: ['q1'] } } : c
        )
      }
    }
  };
  const heldWithItems = async (file: Uint8Array, update: boolean) => {
    const v = await opened('gm1', {}, true, seed);
    choose(v.container, file);
    await importButton(1);
    if (update) await userEvent.click(screen.getByRole('button', { name: 'Обновить' }));
    await userEvent.click(await importButton(1));
    await screen.findByText(/^Импортировано предметов: 0/);
    const read = await v.cloud.homebrew.load();
    return read.ok ? read.cards.find((c) => c.id === SET_ID)?.content : undefined;
  };
  const card = { key: SET, kind: 'set', ru: 'Комплект из файла', rud: 'Новый бонус.' };

  it('keeps the held book items for a version 1 file', async () => {
    expect(await heldWithItems(doc({ cards: [card] }), true)).toMatchObject({
      ru: 'Комплект из файла',
      items: ['q1']
    });
  });

  it("drops them for a version 2 file whose card has none, and writes a version 2 file's own", async () => {
    expect(await heldWithItems(doc({ version: 2, cards: [card] }), true)).not.toHaveProperty(
      'items'
    );
    cleanup();
    expect(
      await heldWithItems(doc({ version: 2, cards: [{ ...card, items: ['ci1', 'q2'] }] }), true)
    ).toMatchObject({ items: ['ci1', 'q2'] });
  });

  /* The confirm's text on «Обновить» with `file`; the confirm is declined. */
  const confirmText = async (file: Uint8Array, lang: 'ru' | 'en' = 'ru'): Promise<unknown> => {
    const { container, dialog } = await opened('gm1', {}, false, seed);
    const confirm = vi.spyOn(dialog, 'confirm');
    if (lang === 'en') {
      await userEvent.click(screen.getByRole('button', { name: 'EN' }));
      await screen.findByText('Import items from a JSON file');
      const schema = screen.getByRole('link', { name: 'File format' });
      expect(schema).toHaveAttribute('href', '/schema/homebrew-v2.json');
      expect(schema).toHaveAttribute('target', '_blank');
      expect(schema).toHaveAttribute('rel', 'noopener');
      expect(container.querySelector('a[href="/schema/homebrew-v1.json"]')).toBeNull();
      expect(
        within(container.querySelector<HTMLElement>('.filerow')!).getByRole('link', {
          name: 'AI assistants'
        })
      ).toHaveAttribute('href', '/pages/en/ai.html');
      expect(container.querySelector('.hint')?.textContent).toBe(
        'Takes a file from "Download JSON", the archive from "Download my data", or a file an AI assistant built.'
      );
    }
    const [update, go] =
      lang === 'en' ? ['Update', 'Import (1)'] : ['Обновить', 'Импортировать (1)'];
    choose(container, file);
    await userEvent.click(await screen.findByRole('button', { name: update }));
    await userEvent.click(screen.getByRole('button', { name: go }));
    expect(confirm).toHaveBeenCalledOnce();
    return confirm.mock.calls[0]?.[0];
  };

  it('names the cards that lose their book items in the confirm', async () => {
    expect(await confirmText(doc({ version: 2, cards: [card] }))).toBe(
      'Обновить существующие предметы и карты (1)? Их текст и характеристики заменятся данными из файла. Книжные предметы уберутся из карт: 1. Отменить нельзя.'
    );
  });

  it('names no book items in the confirm for a version 1 file', async () => {
    expect(await confirmText(doc({ cards: [card] }))).toBe(
      'Обновить существующие предметы и карты (1)? Их текст и характеристики заменятся данными из файла. Отменить нельзя.'
    );
  });

  it('links the one schema and names the lost book items in English', async () => {
    expect(await confirmText(doc({ version: 2, cards: [card] }), 'en')).toBe(
      'Update the items and cards you hold (1)? Their text and stats are replaced from the file. Book items are removed from cards: 1. This cannot be undone.'
    );
  });

  it('writes no card on «Пропустить»', async () => {
    expect(await heldWithItems(doc({ version: 2, cards: [card] }), false)).toMatchObject({
      ru: 'Комплект Ольхи',
      items: ['q1']
    });
  });
});

describe('the refusals', () => {
  it('refuses a file with errors, each line with its object, its text and its path', async () => {
    const { container } = await opened();
    choose(container, fixture('errors.json'));
    expect(await alertText()).toMatch(/^В файле ошибки - ничего не импортировано\./);
    expect(lineTexts(container.querySelector('.errs')!)).toEqual([
      'Предмет 3, «Мушкет»: eq.dmg «2d8» - урон записывается как d8 или d10+2 items[2].eq.dmg',
      'Предмет 7: нет названия - нужен en или ru items[6]',
      'Предмет 12, «Безделушка 12»: refs - больше 3 элементов items[11].refs'
    ]);
    expect(screen.queryByRole('button', { name: /Импортировать/ })).toBeNull();
    await expectNoA11yViolations(container);
  });

  it.each([
    [
      'line-mixed.json',
      'Предмет 2, «Кираса-револьвер»: eq.line - в этой линии снаряжение другого типа items[1].eq.line'
    ],
    ['nbsp-name.json', 'Предмет 1: нет названия - нужен en или ru items[0]'],
    [
      'bad-section.json',
      /^Предмет 1, «.+»: раздела «hb_[a-z2-7]{16}» нет в источнике предмета items\[0\]\.section$/
    ]
  ])('names the error of %s', async (name, line) => {
    const { container } = await opened();
    choose(container, fixture(name));
    await alertText();
    const [first] = lineTexts(container.querySelector('.errs')!);
    if (typeof line === 'string') expect(first).toBe(line);
    else expect(first).toMatch(line);
  });

  it('names a key, a repeated key, a source the file lacks and the other rules in words', async () => {
    const { container } = await opened();
    choose(
      container,
      doc({
        books: [{ key: 'hb_bad', ru: 'И' }],
        cards: [
          { key: keyN(1), kind: 'ref', ru: 'К', url: 'http://x', book: keyN(9) },
          { key: keyN(1), kind: 'set', ru: 'К2', rud: 'a'.repeat(1501) }
        ],
        items: [
          { key: keyN(2), kind: 'thing', ru: 'А' },
          { key: keyN(3), kind: 'item', ru: 'Б', craft: [keyN(3)], extra: 1 },
          { key: keyN(4), kind: 'item', ru: 'В', tier: 9 },
          {
            key: keyN(5),
            kind: 'equip',
            ru: 'Г',
            eq: { t: 'armor', tier: 1, as: 13, th: [9, 3] }
          },
          { key: keyN(6), kind: 'item', ru: 'Д', craft: [keyN(7), keyN(7)], refs: 'x' }
        ]
      })
    );
    await alertText();
    expect(lineTexts(container.querySelector('.errs')!)).toEqual([
      'Источник 1, «И»: ключ «hb_bad» - hb_ и 16 знаков a-z, 2-7 books[0].key',
      'Карта 1, «К»: url «http://x»: неверный формат - сверьте с описанием в llms.txt cards[0].url',
      `Карта 1, «К»: источника «${keyN(9)}» нет в файле cards[0].book`,
      `Карта 2, «К2»: ключ «${keyN(1)}» уже есть в файле cards[1].key`,
      'Карта 2, «К2»: rud: длиннее 1500 символов cards[1].rud',
      'Предмет 1, «А»: kind «thing»: недопустимое значение - допустимые: "item", "consumable", "equip" items[0].kind',
      'Предмет 2, «Б»: craft[0] - предмет ссылается сам на себя items[1].craft[0]',
      'Предмет 2, «Б»: неизвестное поле extra items[1].extra',
      'Предмет 3, «В»: tier «9»: недопустимое значение - допустимые: 1, 2, 3, 4, "A", "C" items[2].tier',
      'Предмет 4, «Г»: eq.as 13 - значение вне диапазона items[3].eq.as',
      'Предмет 4, «Г»: eq.th - второй порог больше первого items[3].eq.th',
      'Предмет 5, «Д»: craft[1] - значение повторяется items[4].craft[1]',
      'Предмет 5, «Д»: refs: неверный тип значения items[4].refs'
    ]);
  });

  it('counts the errors past 50', async () => {
    const { container } = await opened();
    const items = Array.from({ length: 60 }, (_, i) => ({ key: keyN(i), kind: 'item' }));
    choose(container, doc({ items }));
    await alertText();
    expect(lineTexts(container.querySelector('.errs')!)).toHaveLength(50);
    expect(container.querySelector('.errs .more')?.textContent).toBe('...и ещё 10 ошибок');
  });

  it('refuses more than 100 sources and more than 1000 items', async () => {
    const { container } = await opened();
    const books = Array.from({ length: 101 }, (_, i) => ({
      key: keyN(i),
      ru: 'И' + String(i)
    }));
    choose(container, doc({ books }));
    await alertText();
    expect(lineTexts(container.querySelector('.errs')!)).toContain(
      'Источников больше 100 books'
    );
    const items = Array.from({ length: 1001 }, (_, i) => ({
      key: keyN(i),
      kind: 'item',
      ru: 'П'
    }));
    choose(container, doc({ items }));
    await waitFor(() => {
      expect(lineTexts(container.querySelector('.errs')!)).toContain(
        'Предметов больше 1000 items'
      );
    });
  });

  it.each([
    [
      'another version',
      fixture('wrong-version.json'),
      'Файл предметов версии 3: сайт читает версии 1 и 2.'
    ],
    [
      'no version',
      utf8(JSON.stringify({ format: 'daggerheart-loot/homebrew', items: [] })),
      'В файле нет поля version. Сайт читает версии 1 и 2.'
    ],
    [
      'a lists file',
      utf8(JSON.stringify({ format: 'daggerheart-loot/lists', version: 1, lists: [] })),
      'Это не файл предметов: нет поля format со значением daggerheart-loot/homebrew.'
    ],
    [
      'an empty file',
      doc({ books: [], items: [] }),
      'В файле нет ни источников, ни карт, ни предметов.'
    ],
    ['text that is not JSON', utf8('not json'), 'Это не файл JSON.'],
    [
      'a zip with no homebrew.json',
      zipStored([{ name: 'lists.json', bytes: utf8('{}') }], new Date(0)),
      'В архиве нет файла homebrew.json.'
    ],
    [
      'a zip with two homebrew.json at one depth',
      zipStored(
        [
          { name: 'a/homebrew.json', bytes: utf8('{}') },
          { name: 'b/homebrew.json', bytes: utf8('{}') }
        ],
        new Date(0)
      ),
      'В архиве несколько файлов homebrew.json: распакуйте его и выберите нужный.'
    ]
  ])('refuses %s in one line', async (_what, bytes, line) => {
    const { container } = await opened();
    choose(container, bytes);
    expect(await alertText()).toBe(line);
    expect(screen.getByRole('button', { name: 'Отмена' })).toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it('refuses a homebrew.json another program compressed', async () => {
    const { container } = await opened();
    const packed = zipStored(
      [{ name: 'homebrew.json', bytes: fixture('example.json') }],
      new Date(0)
    );
    const v = new DataView(packed.buffer);
    v.setUint16(8, 8, true);
    v.setUint16(packed.length - 22 - 46 - 'homebrew.json'.length + 10, 8, true);
    choose(container, packed);
    expect(await alertText()).toBe(
      'Архив сжат другой программой: распакуйте его и выберите homebrew.json.'
    );
  });
});

describe('the press', () => {
  it('says the item limit and keeps the preview, the account unchanged', async () => {
    const { cloud } = await openedWith('gm2', {}, (c) => {
      /* No limit is read: the preview draws no limit line and the server refuses. */
      const load = c.homebrew.load.bind(c.homebrew);
      vi.spyOn(c.homebrew, 'load').mockImplementation(async () => {
        const r = await load();
        return r.ok ? { ...r, itemLimit: undefined } : r;
      });
    });
    const container = document.body;
    choose(container, fixture('over-limit.json'));
    await importButton(101);
    expect(container.querySelector('#hb-import-over')).toBeNull();
    await userEvent.click(await importButton(101));
    expect(await alertText()).toBe(
      'Достигнут предел своих предметов: 100. Нужно больше - напишите на daggerheart.loot@gmail.com.'
    );
    /* The refusal read the limit: the preview now says it before the next press. */
    expect(await importButton(101)).toBeDisabled();
    expect(container.querySelector('#hb-import-over')).not.toBeNull();
    const read = await cloud.homebrew.load();
    expect(read.ok ? read.items : null).toHaveLength(0);
  });

  it('keeps the preview after a lost answer and sends the same rows again', async () => {
    const { container, cloud } = await opened('gm2');
    const imp = vi.spyOn(cloud.homebrew, 'import');
    choose(container, fixture('example.json'));
    const button = await importButton(5);
    cloud.setOffline(true);
    await userEvent.click(button);
    expect(await alertText()).toBe(
      'Не получилось импортировать. Проверьте соединение и попробуйте ещё раз.'
    );
    cloud.setOffline(false);
    await userEvent.click(await importButton(5));
    expect(await screen.findByText(/^Импортировано предметов: 3/)).toBeInTheDocument();
    expect(imp).toHaveBeenCalledTimes(2);
    expect(imp.mock.calls[1]?.[0]).toEqual(imp.mock.calls[0]?.[0]);
  });

  it('says a refused file and a file too large for one call', async () => {
    const { container, cloud } = await opened('gm2');
    vi.spyOn(cloud.homebrew, 'import')
      .mockResolvedValueOnce({ ok: false, error: 'refused' })
      .mockResolvedValueOnce({ ok: false, error: 'refused', reason: 'tooSlow' });
    choose(container, fixture('example.json'));
    await userEvent.click(await importButton(5));
    expect(await alertText()).toBe(
      'Сервер не принял файл. Обновите страницу и выберите файл снова.'
    );
    await userEvent.click(await importButton(5));
    await waitFor(() => {
      expect(
        screen.getByText('Файл слишком большой для одного импорта: разделите его на несколько.')
      ).toBeInTheDocument();
    });
  });

  it('disables both buttons and the toggle while the call runs', async () => {
    const { container, cloud } = await opened('gm2');
    let open: () => void = () => undefined;
    const gate = new Promise<void>((r) => {
      open = r;
    });
    const real = cloud.homebrew.import.bind(cloud.homebrew);
    vi.spyOn(cloud.homebrew, 'import').mockImplementationOnce(async (rows) => {
      await gate;
      return real(rows);
    });
    choose(container, fixture('example.json'));
    await userEvent.click(await importButton(5));
    expect(await importButton(5)).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Отмена' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Импорт из файла' })).toBeDisabled();
    open();
    expect(await screen.findByText(/^Импортировано предметов: 3/)).toBeInTheDocument();
  });

  it('folds on «Отмена», forgets the file and focuses «Импорт из файла»', async () => {
    const { container } = await opened('gm2');
    choose(container, fixture('example.json'), 'example.json');
    await importButton(5);
    await userEvent.click(screen.getByRole('button', { name: 'Отмена' }));
    expect(screen.queryByText('Импорт предметов из файла JSON')).toBeNull();
    const toggle = screen.getByRole('button', { name: 'Импорт из файла' });
    await waitFor(() => {
      expect(toggle).toHaveFocus();
    });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(toggle);
    expect(screen.queryByText('example.json')).toBeNull();
  });
});

/* `opened` with a hook on the fake cloud before the app reads it. */
async function openedWith(
  as: 'gm1' | 'gm2',
  opts: FakeCloudOptions,
  hook: (cloud: FakeCloud) => void = () => undefined
): Promise<{ cloud: FakeCloud }> {
  const cloud = fakeCloud(SEED, as, opts);
  hook(cloud);
  render(App, {
    env: fakeEnv({
      router: memoryRouter('#/homebrew'),
      data: fakeData(LOOT),
      dialog: fakeDialog(true),
      storage: memoryStorage(),
      cloud
    })
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Импорт из файла' }));
  await screen.findByText('Импорт предметов из файла JSON', {}, { timeout: 10_000 });
  return { cloud };
}

describe('the item limit before the press', () => {
  const OVER =
    'Импорт не поместится: в аккаунте 4 предмета из 4, файл добавит 3 предмета. Удалите свои предметы или разделите файл.';

  it('says the import does not fit, disables the press and sends nothing', async () => {
    const { cloud } = await openedWith('gm1', { fillItems: 4 });
    const imp = vi.spyOn(cloud.homebrew, 'import');
    choose(document.body, fixture('example.json'));
    const press = await importButton(5);
    const line = document.getElementById('hb-import-over');
    expect(line?.textContent.replace(/\s+/g, ' ').trim()).toBe(OVER);
    expect(press).toBeDisabled();
    expect(press).toHaveAttribute('aria-describedby', 'hb-import-over');
    await userEvent.click(press);
    expect(imp).not.toHaveBeenCalled();
    await expectNoA11yViolations(document.body);
  });

  it('draws no line for a file of held keys only', async () => {
    const { cloud } = await openedWith('gm1', { fillItems: 4 });
    const read = await cloud.homebrew.load();
    const held = read.ok ? read.items.slice(0, 2) : [];
    choose(
      document.body,
      doc({ items: held.map((i) => ({ key: i.key, kind: 'item', ru: 'Предмет' })) })
    );
    expect(await importButton(2)).toBeEnabled();
    expect(document.getElementById('hb-import-over')).toBeNull();
  });

  it('says it in English', async () => {
    await opened('gm1', { fillItems: 4 });
    await userEvent.click(screen.getByRole('button', { name: 'EN' }));
    await screen.findByText('Import items from a JSON file');
    choose(document.body, fixture('example.json'));
    await screen.findByRole('button', { name: 'Import (5)' });
    expect(
      document.getElementById('hb-import-over')?.textContent.replace(/\s+/g, ' ').trim()
    ).toBe(
      'The import does not fit: your account holds 4 items of 4 and the file adds 3 items. Delete some of your items or split the file.'
    );
  });
});

describe('a press with a row that blocks it', () => {
  it('opens the fold and focuses the select of the first row that would pass 30 sections', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const read = await cloud.homebrew.load();
    const alder = read.ok ? read.books.find((b) => b.id === ALDER) : undefined;
    const sections = [
      ...(alder?.content.sections ?? []),
      ...Array.from({ length: 28 }, (_, i) => ({
        key: keyN(2000 + i),
        ru: 'Раздел ' + String(i)
      }))
    ];
    await cloud.homebrew.updateBook(ALDER, { ...alder!.content, sections }, alder!.revision);
    render(App, {
      env: fakeEnv({
        router: memoryRouter('#/homebrew'),
        data: fakeData(LOOT),
        dialog: fakeDialog(true),
        storage: memoryStorage(),
        cloud
      })
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Импорт из файла' }));
    await screen.findByText('Импорт предметов из файла JSON', {}, { timeout: 10_000 });
    const imp = vi.spyOn(cloud.homebrew, 'import');
    const books = Array.from({ length: 25 }, (_, i) =>
      i === 21
        ? {
            key: ALDER_KEY,
            ru: 'Мастерская Ольхи',
            sections: [{ key: keyN(3000), ru: 'Новый' }]
          }
        : { key: keyN(5000 + i), ru: 'Книга ' + String(i + 1) }
    );
    choose(
      document.body,
      doc({
        books,
        items: books.map((b, i) => ({
          key: keyN(6000 + i),
          book: b.key,
          ...(i === 21 ? { section: keyN(3000) } : {}),
          kind: 'item',
          ru: 'Предмет ' + String(i + 1)
        }))
      })
    );
    await userEvent.click(await importButton(25));
    expect(imp).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'свернуть' })).toHaveAttribute(
      'aria-expanded',
      'true'
    );
    const select = document.getElementById('hb-import-21');
    expect(select).toHaveFocus();
    expect(select).toHaveAccessibleDescription(
      expect.stringContaining('будет больше 30 разделов')
    );
  });

  it('focuses the empty name field of a custom source', async () => {
    const { container } = await opened('gm2');
    choose(
      container,
      doc({
        books: [1, 2, 3].map((n) => ({ key: keyN(7000 + n), ru: 'Книга ' + String(n) })),
        items: [1, 2, 3].map((n) => ({
          key: keyN(7100 + n),
          book: keyN(7000 + n),
          kind: 'item',
          ru: 'Предмет ' + String(n)
        }))
      })
    );
    await importButton(3);
    await userEvent.selectOptions(
      rowsOf(container)[2]!.querySelector('select')!,
      '+ Новый источник...'
    );
    await userEvent.click(await importButton(3));
    expect(document.getElementById('hb-import-2-name')).toHaveFocus();
  });
});

describe('the keys of another account', () => {
  const GM2 = SEED.users.gm2.id;
  const d = (key: string): string => derivedKey(GM2, key);
  const EXPORT_ITEMS = [
    'hb_emberaxeaaaaaaaa',
    'hb_smithpotionaaaaa',
    'hb_whispercapaaaaaa',
    'hb_engravedringaaaa'
  ];

  it("sends gm1's export.json as gm2 under the derived keys, and «Обновить» rewrites them the second time", async () => {
    const { container, cloud } = await opened('gm2');
    const imp = vi.spyOn(cloud.homebrew, 'import');
    choose(container, fixture('export.json'));
    const first = await importButton(6);
    expect(screen.queryByRole('group', { name: 'Если уже есть:' })).toBeNull();
    await expectNoA11yViolations(container);
    await userEvent.click(first);
    await screen.findByText(/^Импортировано предметов: 4/);
    const sent = imp.mock.calls[0]?.[0];
    expect(sent?.items.map((i) => i.key)).toEqual(EXPORT_ITEMS.map(d));
    expect(sent?.books.map((b) => b.key)).toEqual([d(ALDER_KEY)]);
    expect(sent?.cards.map((c) => c.key)).toEqual(
      ['hb_aldersetaaaaaaaa', 'hb_alderrulecardaaa'].map(d)
    );
    expect(sent?.items.every((i) => i.book === d(ALDER_KEY) || i.book === null)).toBe(true);

    await userEvent.click(screen.getByRole('button', { name: 'Импорт из файла' }));
    choose(container, fixture('export.json'));
    await importButton(6);
    expect(
      previews(container).filter((p) => p.includes('Уже есть - останутся как есть:'))
    ).toHaveLength(3);
    await expectNoA11yViolations(container);
    await userEvent.click(screen.getByRole('button', { name: 'Обновить' }));
    await userEvent.click(await importButton(6));
    await screen.findByText(/^Импортировано предметов: 0/);
    const again = imp.mock.calls[1]?.[0];
    expect(again?.update).toBe(true);
    expect(again?.items.map((i) => i.key)).toEqual(EXPORT_ITEMS.map(d));
  });

  it('sends an own file of held keys unchanged', async () => {
    const { container, cloud } = await opened('gm1');
    const imp = vi.spyOn(cloud.homebrew, 'import');
    choose(container, fixture('export.json'));
    await userEvent.click(await importButton(6));
    await screen.findByText(/^Импортировано предметов: 0/);
    expect(imp.mock.calls[0]?.[0].items.map((i) => i.key)).toEqual(EXPORT_ITEMS);
  });

  it('names the file key in a relation note of a key the account does not hold', async () => {
    const { container } = await opened('gm2');
    choose(
      container,
      doc({ items: [{ key: keyN(1), kind: 'item', ru: 'Мушкет', craft: [keyN(99)] }] })
    );
    await importButton(1);
    expect(lineTexts(container.querySelector('.rep')!)).toEqual([
      `Предмет 1, «Мушкет»: craft «${keyN(99)}» - нет ни в файле, ни в аккаунте, ни в каталоге; связь сохранится, но не покажется`
    ]);
    await expectNoA11yViolations(container);
  });

  it('refuses a file whose derived key is a key it also holds for the account', async () => {
    const seed: Seed = {
      ...SEED,
      homebrew: {
        ...SEED.homebrew,
        gm2: {
          books: [],
          cards: [],
          items: [
            {
              id: uuid(8400),
              key: d(keyN(1)),
              content: { kind: 'item', ru: 'Своё' },
              createdAgoMs: 0,
              editedAgoMs: 0
            }
          ]
        }
      }
    };
    const { container } = await opened('gm2', {}, true, seed);
    choose(
      container,
      doc({
        items: [
          { key: keyN(1), kind: 'item', ru: 'Первый' },
          { key: d(keyN(1)), kind: 'item', ru: 'Второй' }
        ]
      })
    );
    expect(await alertText()).toMatch(/^В файле ошибки - ничего не импортировано\./);
    expect(lineTexts(container.querySelector('.errs')!)).toEqual([
      `Предмет 2, «Второй»: ключ «${d(keyN(1))}» уже есть в файле items[1].key`
    ]);
    expect(screen.queryByRole('button', { name: /Импортировать/ })).toBeNull();
    await expectNoA11yViolations(container);
  });
});
