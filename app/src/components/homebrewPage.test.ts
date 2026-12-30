/* «Хоумбрю» over the fake cloud: the tab row and «Импорт из файла» on every tab; the
   Items tab with its count, groups, search, ticks, batch delete and bulk move; the Sources
   tab with the sources and sections; the Sets and Rules tabs with their search, folds,
   members and card forms, every refusal and confirm; the empty, signed-out, unconfigured
   and failed states, the downloads, a rename in the language that names it, the ticks kept
   across the tabs and a row opening the editor. docs/specs/FEATURES.md, "Homebrew". */
import { cleanup, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import CardForm from './CardForm.svelte';
import HomebrewPage from './HomebrewPage.svelte';
import { limitText } from '../lib/cloudLists.js';
import type { Loot } from '../lib/data.js';
import { dict } from '../lib/dict.js';
import type { CardContent } from '../lib/homebrew.js';
import type { Record_ } from '../lib/types.js';
import { COALESCE_MS } from '../lib/live.js';
import { fakeCloud } from '../ports/fake-cloud.js';
import { SEED, uuid } from '../ports/fake-cloud-seed.js';
import {
  fakeData,
  fakeDialog,
  fakeEnv,
  fakeImage,
  fakePage,
  fakeViewport,
  fixedClock,
  memoryRouter,
  memoryStorage,
  type CloudPort
} from '../ports/index.js';
import { AppState } from '../state/app.svelte.js';
import { DELETE_CHUNK } from '../state/homebrew.svelte.js';
import { expectNoA11yViolations } from '../test/a11y.js';
import { headMore, pinItem } from '../test/pageHead.js';
import { page, t, tab } from '../test/homebrewPage.js';

afterEach(cleanup);

/* jsdom does not implement scrollIntoView - the selection bar's add-to-list menu places
   itself with it once open. */
Element.prototype.scrollIntoView = vi.fn();

const ALDER = uuid(501);
const SET = 'hb_aldersetaaaaaaaa';
const RULE = 'hb_alderrulecardaaa';

const items = (): Promise<HTMLElement> => tab(t.hbItems);
const sources = (): Promise<HTMLElement> => tab(t.hbSources);
const sets = (): Promise<HTMLElement> => tab(t.hbSets);
const rules = (): Promise<HTMLElement> => tab(t.hbRefs);

/* «Выбрать» opens the mode when it is off; a row's box and «Все» draw in it. */
async function tickRow(name: string): Promise<void> {
  const mode = screen.queryByRole('button', { name: t.selectMode });
  if (mode) await userEvent.click(mode);
  await userEvent.click(screen.getByRole('checkbox', { name }));
}

/* A press on an item of a source's «Ещё». */
async function sourceMenu(row: HTMLElement, item: string): Promise<void> {
  await userEvent.click(within(row).getByRole('button', { name: t.moreMenu }));
  await userEvent.click(screen.getByRole('menuitem', { name: item }));
}

async function typeInto(label: string, text: string): Promise<void> {
  const box = screen.getByLabelText(label);
  await userEvent.clear(box);
  if (text) await userEvent.type(box, text);
}

describe('#/homebrew', () => {
  it('draws the head, the tab links with counts, the count and the items under their source and section', async () => {
    const { container } = page();
    expect(await screen.findByText('4 предмета из 100')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: t.srcHomebrew })).toBeInTheDocument();
    expect(
      screen.getByText(
        'Предметы, которых нет в книгах: они ищутся вместе с каталогом, попадают в таблицы и добавляются в списки.'
      )
    ).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: t.srcHomebrew });
    const links = within(nav).getAllByRole('link');
    expect(links.map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['Предметы 4', '/homebrew'],
      ['Источники 1', '/homebrew/sources'],
      ['Комплекты 1', '/homebrew/sets'],
      ['Карты правил 1', '/homebrew/rules']
    ]);
    expect(links.map((a) => a.getAttribute('aria-current'))).toEqual([
      'page',
      null,
      null,
      null
    ]);
    /* The primary is in the head; the tool row ends with the import and «Выбрать». */
    expect(container.querySelector('.headnew a')).toHaveTextContent(t.hbNewItem);
    expect(
      [...container.querySelectorAll('.tools button')].map((e) => e.textContent.trim())
    ).toEqual([t.importOpen, t.selectMode]);
    const heads = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(heads).toEqual(['Мастерская Ольхи · Холодное оружие 1', 'Без источника 3']);
    expect(container.querySelector('.stack details')).toBeNull();
    expect(screen.queryByRole('searchbox')).toBeNull();
    expect(screen.getByRole('link', { name: /Новый предмет/ })).toHaveAttribute(
      'href',
      '/homebrew/new'
    );
    await expectNoA11yViolations(container);
    const panel = await sources();
    expect(screen.getByRole('link', { name: 'Источники 1' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(within(panel).getByText('1 источник из 20')).toBeInTheDocument();
    expect(within(panel).getByText('Мастерская Ольхи')).toBeInTheDocument();
    expect(within(panel).getByText('1 предмет · 2 раздела из 30')).toBeInTheDocument();
    expect(within(panel).getByText('3 предмета')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: t.importOpen })).toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it('draws the Sources tab: «Новый источник» first, the count, «Без источника» last, the names as filter links', async () => {
    const { container } = page();
    const panel = await sources();
    const order = [...panel.querySelectorAll('button, a, .note')].map((e) =>
      e.textContent.trim()
    );
    expect(order.slice(0, 4)).toEqual([
      t.hbNewSource,
      '1 источник из 20',
      t.importOpen,
      'Мастерская Ольхи'
    ]);
    const names = [...panel.querySelectorAll('.books > li > .head > .name')];
    expect(names.map((a) => [a.textContent.trim(), a.getAttribute('href')])).toEqual([
      ['Мастерская Ольхи', '/tables/homebrew/f_src-hb_alderworkshopaaa'],
      ['Без источника', '/tables/homebrew/f_src-hb']
    ]);
    await expectNoA11yViolations(container);
  });

  it('draws the name of an empty source and of an empty «Без источника» as text, not a link', async () => {
    const cloud = fakeCloud(SEED, 'gm2');
    await cloud.homebrew.createBook({
      id: uuid(7700),
      key: 'hb_emptybookaaaaaaa',
      content: { ru: 'Пустой источник' }
    });
    const { container } = page('gm2', { cloud });
    const panel = await sources();
    const names = [...panel.querySelectorAll('.books > li > .head > .name')];
    expect(names.map((e) => [e.tagName, e.textContent.trim()])).toEqual([
      ['SPAN', 'Пустой источник'],
      ['SPAN', 'Без источника']
    ]);
    expect(within(panel).queryByRole('link')).toBeNull();
    /* No item, so no file to download. */
    expect(within(panel).queryByRole('button', { name: t.exportJson })).toBeNull();
    await expectNoA11yViolations(container);
  });

  it('makes nothing on Enter while the focus is on «Отмена», and closes the field', async () => {
    page('gm2');
    const panel = await sources();
    await userEvent.click(within(panel).getByRole('button', { name: t.hbNewSource }));
    await typeInto(t.hbNewSource, 'Абв');
    within(panel).getByRole('button', { name: t.cancel }).focus();
    await userEvent.keyboard('{Enter}');
    expect(screen.queryByLabelText(t.hbNewSource)).not.toBeInTheDocument();
    expect(within(panel).queryByText('Абв')).not.toBeInTheDocument();
  });

  it('counts twenty sources against the limit', async () => {
    const cloud = fakeCloud(SEED, 'gm2');
    for (let i = 0; i < 20; i++) {
      await cloud.homebrew.createBook({
        id: uuid(7600 + i),
        key: 'hb_book' + 'abcdefghijklmnopqrstuvwxyz234567'.charAt(i) + 'aaaaaaaaaaa',
        content: { ru: 'Источник ' + String(i) }
      });
    }
    page('gm2', { cloud });
    const panel = await sources();
    expect(within(panel).getByText('20 источников из 20')).toBeInTheDocument();
    expect(panel.querySelectorAll('.books > li')).toHaveLength(21);
  });

  it('opens a source sections with their counts', async () => {
    const { container } = page();
    const panel = await sources();
    const toggle = within(panel).getByRole('button', { name: t.hbSectionsBtn });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(within(panel).getByText('Пистоли')).toBeInTheDocument();
    expect(within(panel).getByText('Холодное оружие')).toBeInTheDocument();
    expect(within(panel).getByText(t.hbNoSection)).toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it('makes a source, and refuses an empty, a taken and the default name', async () => {
    page('gm2');
    const panel = await sources();
    await userEvent.click(within(panel).getByRole('button', { name: t.hbNewSource }));
    const box = screen.getByLabelText(t.hbNewSource);
    await waitFor(() => {
      expect(box).toHaveFocus();
    });
    await userEvent.click(within(panel).getByRole('button', { name: t.create }));
    expect(await screen.findByRole('alert')).toHaveTextContent(t.hbErrSourceName);
    await typeInto(t.hbNewSource, 'хоумбрю');
    await userEvent.keyboard('{Enter}');
    expect(await screen.findByText('Источник «хоумбрю» уже есть.')).toBeInTheDocument();
    expect(box).toHaveValue('хоумбрю');
    expect(box).toHaveAttribute('aria-invalid', 'true');
    await typeInto(t.hbNewSource, 'Кузня');
    await userEvent.keyboard('{Enter}');
    expect(await screen.findByText('Источник «Кузня» создан')).toBeInTheDocument();
    expect(within(panel).getByText('Кузня')).toBeInTheDocument();
    await userEvent.click(within(panel).getByRole('button', { name: t.hbNewSource }));
    await typeInto(t.hbNewSource, 'КУЗНЯ');
    await userEvent.keyboard('{Enter}');
    expect(await screen.findByText('Источник «КУЗНЯ» уже есть.')).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByLabelText(t.hbNewSource)).not.toBeInTheDocument();
  });

  it('says the limit and the lost network, and keeps the typed name', async () => {
    const { cloud } = page('gm2', { fake: { limits: { books: 0 } } });
    const panel = await sources();
    await userEvent.click(within(panel).getByRole('button', { name: t.hbNewSource }));
    await typeInto(t.hbNewSource, 'Кузня');
    await userEvent.keyboard('{Enter}');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Достигнут предел источников: 0.'
    );
    (cloud as ReturnType<typeof fakeCloud>).setOffline(true);
    await userEvent.keyboard('{Enter}');
    expect(await screen.findByText(t.hbCreateFailed)).toBeInTheDocument();
    expect(screen.getByLabelText(t.hbNewSource)).toHaveValue('Кузня');
  });

  it('renames a source and refuses a name another source holds', async () => {
    page();
    const panel = await sources();
    await sourceMenu(panel, t.hbRename);
    const box = screen.getByLabelText(t.hbRename);
    expect(box).toHaveValue('Мастерская Ольхи');
    await typeInto(t.hbRename, 'Homebrew');
    await userEvent.click(within(panel).getByRole('button', { name: t.save }));
    expect(await screen.findByText('Источник «Homebrew» уже есть.')).toBeInTheDocument();
    await typeInto(t.hbRename, '');
    await userEvent.keyboard('{Enter}');
    expect(await screen.findByText(t.hbErrSourceName)).toBeInTheDocument();
    await typeInto(t.hbRename, 'Мастерская Ивы');
    await userEvent.keyboard('{Enter}');
    expect(await within(panel).findByText('Мастерская Ивы')).toBeInTheDocument();
    await items();
    expect(
      screen.getByRole('heading', { name: 'Мастерская Ивы · Холодное оружие 1' })
    ).toBeInTheDocument();
  });

  it('says a source changed elsewhere, and reads it again', async () => {
    const { cloud } = page();
    const panel = await sources();
    /* The owner feed's join asks for one coalesced read; it lands before the change. */
    await new Promise((r) => setTimeout(r, COALESCE_MS + 50));
    await cloud?.homebrew.updateBook(ALDER, { ru: 'Ольха', en: 'Alder' }, null);
    await sourceMenu(panel, t.hbRename);
    await typeInto(t.hbRename, 'Ольха 2');
    await userEvent.keyboard('{Enter}');
    expect(await screen.findByText(t.hbBookChanged)).toBeInTheDocument();
    expect(within(panel).queryByText('Мастерская Ольхи')).not.toBeInTheDocument();
  });

  it('adds, renames and deletes a section with each refusal', async () => {
    const { cloud, dialog } = page();
    const panel = await sources();
    await userEvent.click(within(panel).getByRole('button', { name: t.hbSectionsBtn }));
    await userEvent.click(within(panel).getByRole('button', { name: t.hbNewSection }));
    await userEvent.keyboard('{Enter}');
    expect(await screen.findByText(t.hbErrSectionName)).toBeInTheDocument();
    await typeInto(t.hbNewSection, 'пистоли');
    await userEvent.keyboard('{Enter}');
    expect(
      await screen.findByText('Раздел «пистоли» уже есть в этом источнике.')
    ).toBeInTheDocument();
    await typeInto(t.hbNewSection, 'Луки');
    await userEvent.keyboard('{Enter}');
    expect(await screen.findByText('Раздел «Луки» создан')).toBeInTheDocument();
    const read = await cloud?.homebrew.load();
    expect(read?.ok && read.books[0]?.content.sections?.map((s) => s.ru)).toEqual([
      'Пистоли',
      'Холодное оружие',
      'Луки'
    ]);
    const renames = within(panel).getAllByRole('button', { name: t.hbRename });
    await userEvent.click(renames[renames.length - 1] as HTMLElement);
    await typeInto(t.hbRename, 'Холодное оружие');
    await userEvent.keyboard('{Enter}');
    expect(
      await screen.findByText('Раздел «Холодное оружие» уже есть в этом источнике.')
    ).toBeInTheDocument();
    await typeInto(t.hbRename, 'Арбалеты');
    await userEvent.keyboard('{Enter}');
    expect(await within(panel).findByText('Арбалеты')).toBeInTheDocument();
    const dels = within(panel).getAllByRole('button', { name: t.del });
    await userEvent.click(dels[1] as HTMLElement);
    expect(dialog.asked.at(-1)).toBe(
      'Удалить раздел «Холодное оружие»? Его 1 предмет останется в источнике без раздела. Отменить удаление нельзя.'
    );
    await waitFor(() => {
      expect(within(panel).queryByText('Холодное оружие')).not.toBeInTheDocument();
    });
    await userEvent.click(
      within(panel).getAllByRole('button', { name: t.del })[0] as HTMLElement
    );
    expect(dialog.asked.at(-1)).toBe('Удалить раздел «Пистоли»? Отменить удаление нельзя.');
  });

  it('refuses a thirty-first section', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const sections = Array.from({ length: 30 }, (_, i) => ({
      key: 'hb_sect' + 'abcdefghijklmnopqrstuvwxyz234567'.charAt(i) + 'aaaaaaaaaaa',
      ru: 'Раздел ' + String(i)
    }));
    await cloud.homebrew.updateBook(ALDER, { ru: 'Мастерская Ольхи', sections }, null);
    page('gm1', { cloud });
    const panel = await sources();
    await userEvent.click(within(panel).getByRole('button', { name: t.hbSectionsBtn }));
    await userEvent.click(within(panel).getByRole('button', { name: t.hbNewSection }));
    await typeInto(t.hbNewSection, 'Ещё один');
    await userEvent.keyboard('{Enter}');
    expect(
      await screen.findByText('В источнике уже 30 разделов - это предел.')
    ).toBeInTheDocument();
  });

  it('deletes a source after its confirm, and keeps it on a no', async () => {
    const { dialog } = page('gm1', { answer: false });
    const panel = await sources();
    await sourceMenu(panel, t.del);
    expect(dialog.asked).toEqual([
      'Удалить источник «Мастерская Ольхи»? Его 1 предмет останется без источника. Отменить удаление нельзя.'
    ]);
    expect(within(panel).getByText('Мастерская Ольхи')).toBeInTheDocument();
    cleanup();
    const yes = page('gm1');
    const again = await sources();
    await sourceMenu(again, t.del);
    await waitFor(() => {
      expect(within(again).queryByText('Мастерская Ольхи')).not.toBeInTheDocument();
    });
    expect(await within(again).findByText('4 предмета')).toBeInTheDocument();
    expect(yes.dialog.asked).toHaveLength(1);
  });

  it('asks the short form for a source with no items', async () => {
    const { dialog } = page('gm2');
    const panel = await sources();
    await userEvent.click(within(panel).getByRole('button', { name: t.hbNewSource }));
    await typeInto(t.hbNewSource, 'Пустой');
    await userEvent.keyboard('{Enter}');
    await within(panel).findByRole('button', { name: t.moreMenu });
    await sourceMenu(panel, t.del);
    expect(dialog.asked).toEqual(['Удалить источник «Пустой»? Отменить удаление нельзя.']);
  });

  it('says a failed delete', async () => {
    const { cloud } = page();
    const panel = await sources();
    (cloud as ReturnType<typeof fakeCloud>).setOffline(true);
    await sourceMenu(panel, t.del);
    expect(await screen.findByText(t.hbDeleteFailed)).toBeInTheDocument();
  });

  it('counts the sources and cards against their limits at zero, and the sections of a source', async () => {
    page('gm2');
    await screen.findByText(t.hbEmpty);
    expect(within(await sources()).getByText('0 источников из 20')).toBeInTheDocument();
    expect(within(await sets()).getByText('0 комплектов · 0 карт из 100')).toBeInTheDocument();
    expect(
      within(await rules()).getByText('0 карт правил · 0 карт из 100')
    ).toBeInTheDocument();
    cleanup();
    page('gm1');
    const panel = await sources();
    expect(within(panel).getByText('1 предмет · 2 раздела из 30')).toBeInTheDocument();
  });

  it('counts at an override of three times the limits', async () => {
    page('gm1', { fake: { limits: { items: 300, books: 60, cards: 300 } } });
    expect(await screen.findByText('4 предмета из 300')).toBeInTheDocument();
    expect(within(await sources()).getByText('1 источник из 60')).toBeInTheDocument();
    expect(within(await sets()).getByText('1 комплект · 2 карты из 300')).toBeInTheDocument();
    expect(
      within(await rules()).getByText('1 карта правил · 2 карты из 300')
    ).toBeInTheDocument();
  });

  it('toasts a deleted source and a deleted section', async () => {
    page('gm1');
    const panel = await sources();
    await userEvent.click(within(panel).getByRole('button', { name: t.hbSectionsBtn }));
    const dels = within(panel).getAllByRole('button', { name: t.del });
    await userEvent.click(dels[0] as HTMLElement);
    expect(await screen.findByText('Раздел «Пистоли» удалён')).toBeInTheDocument();
    await sourceMenu(panel, t.del);
    expect(await screen.findByText('Источник «Мастерская Ольхи» удалён')).toBeInTheDocument();
  });

  it('sends one request for a bulk delete, shows one line, holds the button and ignores a second press', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const removeMany = cloud.homebrew.removeItems.bind(cloud.homebrew);
    const gates: (() => void)[] = [];
    const sent: (readonly string[])[] = [];
    let single = 0;
    cloud.homebrew.removeItem = () => {
      single++;
      return Promise.resolve({ ok: true });
    };
    cloud.homebrew.removeItems = async (ids) => {
      sent.push(ids);
      await new Promise<void>((go) => gates.push(go));
      return removeMany(ids);
    };
    const { dialog, container } = page('gm1', { cloud });
    await screen.findByText('4 предмета из 100');
    await tickRow('Кольцо с гравировкой');
    await tickRow('Настой кузнеца');
    const del = screen.getByRole('button', { name: 'Удалить (2)' });
    await userEvent.click(del);
    /* The status region says it once. */
    const line = (): Element | null =>
      [...container.ownerDocument.querySelectorAll('.said')].find((r) =>
        r.textContent.includes('Удаляем')
      ) ?? null;
    await waitFor(() => {
      expect(line()).toHaveTextContent('Удаляем предметы (2)...');
    });
    expect(del).toBeDisabled();
    await expectNoA11yViolations(container);
    del.click();
    expect(dialog.asked).toHaveLength(1);
    gates.shift()?.();
    expect(await screen.findByText('Удалено предметов: 2')).toBeInTheDocument();
    expect(sent).toHaveLength(1);
    expect(sent[0]).toHaveLength(2);
    expect(single).toBe(0);
    expect(line()).toBeNull();
    expect(screen.getByText('2 предмета из 100')).toBeInTheDocument();
  });

  it('keeps every row and every tick after a failed bulk delete and frees the button', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const removeMany = cloud.homebrew.removeItems.bind(cloud.homebrew);
    let sent = 0;
    cloud.homebrew.removeItems = (ids) => {
      sent++;
      if (sent === 1) cloud.setOffline(true);
      return removeMany(ids);
    };
    page('gm1', { cloud });
    await screen.findByText('4 предмета из 100');
    const names = ['Кольцо с гравировкой', 'Настой кузнеца', 'Топор Тлеющих Углей'];
    for (const name of names) {
      await tickRow(name);
    }
    await userEvent.click(screen.getByRole('button', { name: 'Удалить (3)' }));
    expect(await screen.findByText(t.hbDeleteFailed)).toBeInTheDocument();
    expect(sent).toBe(1);
    expect(screen.queryByText(/^Удаляем предметы/)).toBeNull();
    expect(screen.getByText('4 предмета из 100')).toBeInTheDocument();
    for (const name of names) {
      expect(screen.getByRole('checkbox', { name })).toBeChecked();
    }
    cloud.setOffline(false);
    await userEvent.click(screen.getByRole('button', { name: 'Удалить (3)' }));
    expect(await screen.findByText('Удалено предметов: 3')).toBeInTheDocument();
    expect(sent).toBe(2);
    expect(screen.getByText('1 предмет из 100')).toBeInTheDocument();
  });

  it('deletes 120 rows in ceil(120 / 50) requests, and after a failed request keeps the rest ticked for a second press', async () => {
    const cloud = fakeCloud(SEED, 'gm1', { fillItems: 120 });
    const removeMany = cloud.homebrew.removeItems.bind(cloud.homebrew);
    const sent: number[] = [];
    cloud.homebrew.removeItems = (ids) => {
      sent.push(ids.length);
      return sent.length === 2
        ? Promise.resolve({ ok: false, error: 'network' })
        : removeMany(ids);
    };
    page('gm1', { cloud });
    await screen.findByText('120 предметов из 120');
    await tickRow(t.pickAll);
    await userEvent.click(screen.getByRole('button', { name: 'Удалить (120)' }));
    expect(
      await screen.findByText(`Удалено предметов: ${String(DELETE_CHUNK)}. ${t.hbDeleteFailed}`)
    ).toBeInTheDocument();
    expect(sent).toEqual([DELETE_CHUNK, DELETE_CHUNK]);
    expect(screen.getByText('70 предметов из 120')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Удалить (70)' }));
    expect(await screen.findByText('Удалено предметов: 70')).toBeInTheDocument();
    expect(sent).toEqual([DELETE_CHUNK, DELETE_CHUNK, DELETE_CHUNK, 20]);
  });

  it('draws the empty page', async () => {
    const { container } = page('gm2');
    expect(await screen.findByText(t.hbEmpty)).toBeInTheDocument();
    expect(screen.getByText(t.hbEmptyTitle)).toBeInTheDocument();
    expect(document.querySelector('.empty .btn')).toBeNull();
    expect(screen.queryByRole('button', { name: t.selectMode })).toBeNull();
    expect(
      [...document.querySelectorAll('.tools button')].map((b) => b.textContent.trim())
    ).toEqual([t.importOpen]);
    const setTab = await sets();
    expect(within(setTab).getByText(t.hbNoSets)).toBeInTheDocument();
    expect(within(setTab).getByText(t.hbNoSetsSub)).toBeInTheDocument();
    await expectNoA11yViolations(container);
    const ruleTab = await rules();
    expect(within(ruleTab).getByText(t.hbNoRefs)).toBeInTheDocument();
    expect(within(ruleTab).getByText(t.hbNoRefsSub)).toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it('asks a signed-out reader to sign in, and draws not found with no sign-in configured', async () => {
    const { container, router } = page(null);
    expect(await screen.findByText(t.hbSignIn)).toBeInTheDocument();
    expect(container.querySelector('.empty .glyph')).not.toBeNull();
    expect(container.querySelector('.empty .signin-lead')).toHaveTextContent(t.hbSignIn);
    await expectNoA11yViolations(container);
    cleanup();
    const none = page(null, { cloud: null });
    expect(screen.getByRole('heading', { name: t.nowhereTitle })).toBeInTheDocument();
    expect(none.router.hash()).toBe('#/homebrew');
    expect(router.hash()).toBe('#/homebrew');
  });

  it('returns a sign-in from a tab to that tab', async () => {
    const app = new AppState(
      fakeEnv({
        cloud: fakeCloud(SEED),
        router: memoryRouter('#/homebrew/sets'),
        storage: memoryStorage()
      })
    );
    app.start();
    await waitFor(() => {
      expect(app.user).toBeNull();
    });
    if (!app.homebrew) throw new Error('The configured build has no homebrew store.');
    const { container } = render(HomebrewPage, {
      app,
      store: app.homebrew,
      tab: 'sets',
      openKey: null
    });
    expect(screen.queryByRole('navigation', { name: t.srcHomebrew })).toBeNull();
    await expectNoA11yViolations(container);
    await userEvent.click(screen.getByRole('button', { name: t.signIn }));
    expect(app.signInFor).toEqual({ hash: '#/homebrew/sets' });
    app.stop();
  });

  it('draws a failed load with «Повторить», which reads again', async () => {
    const cloud = fakeCloud(SEED, 'gm1', { offline: true });
    page('gm1', { cloud });
    expect(await screen.findByText(t.hbLoadFailed)).toBeInTheDocument();
    cloud.setOffline(false);
    await userEvent.click(screen.getByRole('button', { name: t.retry }));
    expect(await screen.findByText('4 предмета из 100')).toBeInTheDocument();
  });

  it('deletes the ticked items after one confirm', async () => {
    const { dialog } = page();
    await screen.findByText('4 предмета из 100');
    await tickRow('Кольцо с гравировкой');
    await tickRow('Настой кузнеца');
    await userEvent.click(screen.getByRole('button', { name: 'Удалить (2)' }));
    expect(dialog.asked).toEqual([
      'Удалить предметы (2)? Они пропадут и из ваших списков. Если эти предметы есть в списках других игроков, строки пропадут и там - с количеством, ценой и заметками; владельцы списков увидят, что предметы удалены. Отменить удаление нельзя.'
    ]);
    expect(await screen.findByText('Удалено предметов: 2')).toBeInTheDocument();
    expect(screen.getByText('2 предмета из 100')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'Кольцо с гравировкой' })).toBeNull();
  });

  it('puts a ticked item into a list as a link from the selection bar', async () => {
    const { cloud, pagePort, container } = page();
    await screen.findByText('4 предмета из 100');
    await tickRow('Топор Тлеющих Углей');
    await userEvent.click(screen.getByRole('button', { name: /^В список/ }));
    await expectNoA11yViolations(container);
    await userEvent.click(await screen.findByRole('button', { name: 'Пустой список' }));
    expect(
      await screen.findByText(t.addedTo.replace('%s', 'Пустой список'))
    ).toBeInTheDocument();
    pagePort.fireHidden();
    await waitFor(async () => {
      const read = await cloud?.lists.list();
      const empty = read?.ok ? read.lists.find((l) => l.id === uuid(102)) : undefined;
      expect(empty?.list_entries).toEqual([
        expect.objectContaining({
          item_key: 'hb_emberaxeaaaaaaaa',
          source: 'homebrew',
          hb_item: uuid(511)
        })
      ]);
    });
  });

  it('ticks every item from the bar', async () => {
    page();
    await screen.findByText('4 предмета из 100');
    await tickRow(t.pickAll);
    expect(screen.getByRole('button', { name: 'Удалить (4)' })).toBeInTheDocument();
  });

  it('opens the editor from a row', async () => {
    const { router } = page();
    await screen.findByText('4 предмета из 100');
    await userEvent.click(screen.getByText('Кольцо с гравировкой'));
    expect(router.hash()).toBe('#/homebrew/hb_engravedringaaaa');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Кольцо с гравировкой' })
    ).toBeInTheDocument();
  });

  it('counts with no limit when the limit read failed', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const load = cloud.homebrew.load.bind(cloud.homebrew);
    cloud.homebrew.load = async () => {
      const r = await load();
      return r.ok ? { ...r, itemLimit: null } : r;
    };
    page('gm1', { cloud });
    expect(await screen.findByText('4 предмета')).toBeInTheDocument();
  });
});

async function fill(label: RegExp, text: string): Promise<void> {
  const box = screen.getByLabelText(label);
  await userEvent.clear(box);
  if (text) await userEvent.type(box, text);
}

/** The «Ещё» of each card of a tab: it holds «Удалить». */
const cardMores = (panel: HTMLElement): HTMLElement[] =>
  within(panel).getAllByRole('button', { name: /^Ещё: / });

/** Deletes the card at `at` from its «Ещё». */
async function delCard(panel: HTMLElement, at = 0): Promise<void> {
  await userEvent.click(cardMores(panel)[at] as HTMLElement);
  await userEvent.click(screen.getByRole('menuitem', { name: t.del }));
}

describe('the Sets and Rules tabs', () => {
  it('draws the create button first, the count, then the cards as closed folds', async () => {
    const { container } = page();
    const panel = await sets();
    const order = [...panel.querySelectorAll('button, .note')].map((e) => e.textContent.trim());
    expect(order).toEqual([
      t.hbNewSet,
      '1 комплект · 2 карты из 100',
      t.importOpen,
      'Комплект Ольхи',
      t.edit,
      t.moreMenu
    ]);
    const fold = within(panel).getByRole('button', { name: 'Комплект Ольхи' });
    expect(fold).toHaveAttribute('aria-expanded', 'false');
    expect(within(panel).getByText('0 предметов · Мастерская Ольхи')).toBeInTheDocument();
    expect(within(panel).queryByRole('searchbox')).toBeNull();
    await expectNoA11yViolations(container);
    const ref = await rules();
    expect([...ref.querySelectorAll('button, .note')].map((e) => e.textContent.trim())).toEqual(
      [
        t.hbNewCard,
        '1 карта правил · 2 карты из 100',
        t.importOpen,
        'Клеймо Ольхи',
        t.edit,
        t.moreMenu
      ]
    );
    expect(within(ref).getByText('0 предметов')).toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it('counts with no limit when the limit read failed', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const load = cloud.homebrew.load.bind(cloud.homebrew);
    cloud.homebrew.load = async () => {
      const r = await load();
      return r.ok ? { ...r, cardLimit: null } : r;
    };
    page('gm1', { cloud });
    expect(within(await sets()).getByText('1 комплект · 2 карты')).toBeInTheDocument();
  });

  it('opens and closes a card fold: the text, then the add field, then the members', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const held = await cloud.homebrew.load();
    const ring = held.ok ? held.items.find((i) => i.id === uuid(514)) : undefined;
    if (!ring) throw new Error('The seed has no ring. Restore it in fake-cloud-seed.ts.');
    await cloud.homebrew.updateItem(
      ring.id,
      { content: { ...ring.content, set: SET }, book_id: null },
      null
    );
    const { container } = page('gm1', { cloud });
    const panel = await sets();
    const fold = within(panel).getByRole('button', { name: 'Комплект Ольхи' });
    await userEvent.click(fold);
    expect(fold).toHaveAttribute('aria-expanded', 'true');
    const body = document.getElementById('hb-card-body-' + uuid(521));
    expect(fold).toHaveAttribute('aria-controls', body?.id);
    expect(body).toHaveTextContent('Два предмета комплекта: +1 к Уклонению.');
    const field = within(body!).getByRole('combobox', { name: t.hbAddMember });
    const link = within(body!).getByRole('link', { name: 'Кольцо с гравировкой' });
    expect(link).toHaveAttribute('href', '/h/' + uuid(514));
    expect(field.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(
      within(body!).getByRole('button', { name: 'Убрать: Кольцо с гравировкой' })
    ).toHaveTextContent(t.hbRemoveMember);
    await expectNoA11yViolations(container);
    await userEvent.click(fold);
    expect(fold).toHaveAttribute('aria-expanded', 'false');
    expect(document.getElementById('hb-card-body-' + uuid(521))).toBeNull();
  });

  it('marks a card text written in English only on a Russian screen', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const held = await cloud.homebrew.load();
    const set = held.ok ? held.cards.find((c) => c.key === SET) : undefined;
    if (!set) throw new Error('The seed has no set card. Restore it in fake-cloud-seed.ts.');
    const content = { ...set.content, ende: 'Two pieces: +1 to Evasion.' };
    delete content.rud;
    await cloud.homebrew.updateCard(set.id, { content, book_id: set.book_id }, null);
    const { container } = page('gm1', { cloud });
    const panel = await sets();
    await userEvent.click(within(panel).getByRole('button', { name: 'Комплект Ольхи' }));
    const body = document.getElementById('hb-card-body-' + set.id);
    const text = body?.querySelector('.text');
    expect(text).toHaveAttribute('lang', 'en');
    expect(text).toHaveTextContent('Two pieces: +1 to Evasion.');
    expect(text?.previousElementSibling).toHaveTextContent(t.textEnOnly);
    await expectNoA11yViolations(container);
  });

  it('opens and scrolls to the card the address names, and nothing for another key', async () => {
    const scroll = vi.spyOn(Element.prototype, 'scrollIntoView');
    const { container, router } = page('gm1', { route: '#/homebrew/sets/' + SET });
    const fold = await screen.findByRole('button', { name: 'Комплект Ольхи' });
    await waitFor(() => {
      expect(fold).toHaveAttribute('aria-expanded', 'true');
    });
    await waitFor(() => {
      expect(scroll.mock.contexts).toContain(document.getElementById('hb-card-' + uuid(521)));
    });
    expect(router.hash()).toBe('#/homebrew/sets/' + SET);
    await expectNoA11yViolations(container);
    cleanup();
    const other = page('gm1', { route: '#/homebrew/rules/hb_aaaaaaaaaaaaaaaa' });
    const card = await screen.findByRole('button', { name: 'Клеймо Ольхи' });
    expect(card).toHaveAttribute('aria-expanded', 'false');
    expect(other.router.hash()).toBe('#/homebrew/rules/hb_aaaaaaaaaaaaaaaa');
    cleanup();
    page('gm1', { route: '#/homebrew/rules/' + SET });
    expect(await screen.findByRole('button', { name: 'Клеймо Ольхи' })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
  });

  it('adds a member and removes it, each a write of the item with its toast', async () => {
    const { cloud, container } = page();
    const panel = await sets();
    await userEvent.click(within(panel).getByRole('button', { name: 'Комплект Ольхи' }));
    await userEvent.type(screen.getByRole('combobox', { name: t.hbAddMember }), 'Кольцо');
    await expectNoA11yViolations(container);
    await userEvent.click(screen.getByRole('option', { name: /Кольцо с гравировкой/ }));
    expect(await screen.findByText('Сохранено: «Кольцо с гравировкой»')).toBeInTheDocument();
    let read = await cloud?.homebrew.load();
    expect(read?.ok && read.items.find((i) => i.id === uuid(514))?.content.set).toBe(SET);
    expect(
      await within(panel).findByRole('link', { name: 'Кольцо с гравировкой' })
    ).toBeInTheDocument();
    expect(within(panel).getByText('1 предмет · Мастерская Ольхи')).toBeInTheDocument();
    await userEvent.click(
      within(panel).getByRole('button', { name: 'Убрать: Кольцо с гравировкой' })
    );
    await waitFor(() => {
      expect(within(panel).queryByRole('link', { name: 'Кольцо с гравировкой' })).toBeNull();
    });
    read = await cloud?.homebrew.load();
    expect(read?.ok && read.items.find((i) => i.id === uuid(514))?.content).not.toHaveProperty(
      'set'
    );
  });

  it('asks before it moves an item from another set, and writes nothing on a no', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    await cloud.homebrew.createCard({
      id: uuid(7031),
      key: 'hb_cardaaaaaaaaaaaa',
      kind: 'set',
      book_id: null,
      content: { ru: 'Альфа', rud: 'Бонус.' }
    });
    const held = await cloud.homebrew.load();
    const ring = held.ok ? held.items.find((i) => i.id === uuid(514)) : undefined;
    if (!ring) throw new Error('The seed has no ring. Restore it in fake-cloud-seed.ts.');
    await cloud.homebrew.updateItem(
      ring.id,
      { content: { ...ring.content, set: 'hb_cardaaaaaaaaaaaa' }, book_id: null },
      null
    );
    const write = vi.spyOn(cloud.homebrew, 'updateItem');
    const { dialog } = page('gm1', { cloud, answer: false });
    const panel = await sets();
    await userEvent.click(within(panel).getByRole('button', { name: 'Комплект Ольхи' }));
    await userEvent.type(screen.getByRole('combobox', { name: t.hbAddMember }), 'Кольцо');
    await userEvent.click(screen.getByRole('option', { name: /Кольцо с гравировкой/ }));
    expect(dialog.asked).toEqual([
      'Предмет «Кольцо с гравировкой» уйдёт из комплекта «Альфа». Перенести его?'
    ]);
    expect(write).not.toHaveBeenCalled();
  });

  it('adds a rule card to an item with two and refuses a fourth', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const more = ['hb_rulebbbbbbbbbbbb', 'hb_rulecccccccccccc', 'hb_ruledddddddddddd'];
    for (const [i, key] of more.entries()) {
      await cloud.homebrew.createCard({
        id: uuid(7040 + i),
        key,
        kind: 'ref',
        book_id: null,
        content: { ru: 'Правило ' + String(i), rud: 'Текст.' }
      });
    }
    const held = await cloud.homebrew.load();
    const row = (id: string) => (held.ok ? held.items.find((i) => i.id === id) : undefined);
    const ring = row(uuid(514));
    const potion = row(uuid(512));
    if (!ring || !potion) throw new Error('The seed has no ring or potion.');
    await cloud.homebrew.updateItem(
      ring.id,
      { content: { ...ring.content, refs: more.slice(0, 2) }, book_id: null },
      null
    );
    await cloud.homebrew.updateItem(
      potion.id,
      { content: { ...potion.content, refs: more }, book_id: potion.book_id },
      null
    );
    const write = vi.spyOn(cloud.homebrew, 'updateItem');
    page('gm1', { cloud });
    const panel = await rules();
    await userEvent.click(within(panel).getByRole('button', { name: 'Клеймо Ольхи' }));
    const field = within(panel).getAllByRole('combobox', { name: t.hbAddMember })[0]!;
    await userEvent.type(field, 'Настой');
    await userEvent.click(screen.getByRole('option', { name: /Настой кузнеца/ }));
    expect(
      await screen.findByText('У предмета «Настой кузнеца» уже три карты правил.')
    ).toBeInTheDocument();
    expect(write).not.toHaveBeenCalled();
    await userEvent.type(field, 'Кольцо');
    await userEvent.click(screen.getByRole('option', { name: /Кольцо с гравировкой/ }));
    expect(await screen.findByText('Сохранено: «Кольцо с гравировкой»')).toBeInTheDocument();
    const read = await cloud.homebrew.load();
    expect(read.ok && read.items.find((i) => i.id === uuid(514))?.content.refs).toEqual([
      ...more.slice(0, 2),
      RULE
    ]);
  });

  it.each([
    ['conflict', { ok: false, error: 'conflict' } as const, t.hbItemChanged],
    ['gone', { ok: false, error: 'gone' } as const, t.hbGone],
    [
      'limit',
      { ok: false, error: 'limit', key: 'homebrew_items_per_owner', value: 100 } as const,
      limitText('homebrew_items_per_owner', 100, t)
    ],
    ['network', { ok: false, error: 'network' } as const, t.hbWriteFailed]
  ])('says a member write answered %s', async (kind, answer, text) => {
    const cloud = fakeCloud(SEED, 'gm1');
    vi.spyOn(cloud.homebrew, 'updateItem').mockResolvedValueOnce(answer);
    const load = vi.spyOn(cloud.homebrew, 'load');
    page('gm1', { cloud });
    const panel = await sets();
    await userEvent.click(within(panel).getByRole('button', { name: 'Комплект Ольхи' }));
    await userEvent.type(screen.getByRole('combobox', { name: t.hbAddMember }), 'Кольцо');
    load.mockClear();
    await userEvent.click(screen.getByRole('option', { name: /Кольцо с гравировкой/ }));
    expect(await screen.findByText(text)).toBeInTheDocument();
    if (kind === 'conflict' || kind === 'gone') expect(load).toHaveBeenCalled();
    expect(within(panel).queryByRole('link', { name: 'Кольцо с гравировкой' })).toBeNull();
  });

  it('offers no item whose write is in flight', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const real = cloud.homebrew.updateItem.bind(cloud.homebrew);
    let open: () => void = () => undefined;
    const gate = new Promise<void>((r) => {
      open = r;
    });
    vi.spyOn(cloud.homebrew, 'updateItem').mockImplementationOnce(async (...a) => {
      await gate;
      return real(...a);
    });
    page('gm1', { cloud });
    const panel = await sets();
    await userEvent.click(within(panel).getByRole('button', { name: 'Комплект Ольхи' }));
    const field = screen.getByRole('combobox', { name: t.hbAddMember });
    await userEvent.type(field, 'Кольцо');
    await userEvent.click(screen.getByRole('option', { name: /Кольцо с гравировкой/ }));
    await userEvent.type(field, 'Кольцо');
    expect(screen.queryByRole('option', { name: /Кольцо с гравировкой/ })).toBeNull();
    expect(screen.getByText(t.hbPickNone)).toBeInTheDocument();
    open();
    expect(await screen.findByText('Сохранено: «Кольцо с гравировкой»')).toBeInTheDocument();
  });

  it('draws the search from the eighth card, «Ничего не найдено», and keeps an open form', async () => {
    const cloud = fakeCloud(SEED, 'gm2');
    for (let i = 0; i < 7; i++) {
      await cloud.homebrew.createCard({
        id: uuid(7060 + i),
        key: 'hb_set' + 'abcdefg'.charAt(i) + 'aaaaaaaaaaaaaaa'.slice(0, 12),
        kind: 'set',
        book_id: null,
        content: { ru: 'Комплект ' + 'АБВГДЕЖ'.charAt(i), rud: 'Бонус.' }
      });
    }
    page('gm2', { cloud });
    let panel = await sets();
    expect(within(panel).getByText('7 комплектов · 7 карт из 100')).toBeInTheDocument();
    expect(within(panel).queryByRole('searchbox')).toBeNull();
    cleanup();
    await cloud.homebrew.createCard({
      id: uuid(7067),
      key: 'hb_sethaaaaaaaaaaaa',
      kind: 'set',
      book_id: null,
      content: { ru: 'Особый', rud: 'Бонус.' }
    });
    const { container } = page('gm2', { cloud });
    panel = await sets();
    const box = within(panel).getByRole('searchbox');
    expect(box).toHaveAttribute('placeholder', t.hbFindSets);
    await userEvent.type(box, 'особ');
    expect(
      within(panel)
        .getAllByRole('button', { name: /^Комплект|^Особый/ })
        .map((b) => b.textContent)
    ).toEqual(['Особый']);
    expect(within(panel).getByText('8 комплектов · 8 карт из 100')).toBeInTheDocument();
    await userEvent.clear(box);
    await userEvent.type(box, 'яяя');
    expect(within(panel).getByText(t.nothing)).toBeInTheDocument();
    await expectNoA11yViolations(container);
    await userEvent.clear(box);
    const edits = within(panel).getAllByRole('button', { name: t.edit });
    await userEvent.click(edits[0] as HTMLElement);
    await userEvent.type(box, 'особ');
    expect(screen.getByRole('group', { name: 'Комплект А' })).toBeInTheDocument();
  });

  it('makes, edits and deletes a set', async () => {
    const { cloud, container, dialog } = page();
    const panel = await sets();
    await userEvent.click(within(panel).getByRole('button', { name: t.hbNewSet }));
    const form = screen.getByRole('group', { name: t.hbNewSet });
    await waitFor(() => {
      expect(within(form).getByLabelText(/^Название комплекта/)).toHaveFocus();
    });
    await expectNoA11yViolations(container);
    expect(within(form).getByLabelText(/^Название комплекта/)).toHaveAttribute(
      'maxlength',
      '80'
    );
    const bonus = within(form).getByLabelText(/^Бонус комплекта/);
    expect(bonus).toHaveAttribute('maxlength', '1500');
    await userEvent.click(bonus);
    await userEvent.paste('я'.repeat(1251));
    expect(form.querySelector('.counter')?.textContent).toBe('1251 / 1500');
    await fill(/^Название комплекта/, 'Кузнечный');
    await fill(/^Бонус комплекта/, 'Два предмета: +1 к Броне.');
    await userEvent.selectOptions(within(form).getByLabelText(t.hbSource), ALDER);
    await userEvent.click(within(form).getByRole('button', { name: t.hbCreateSet }));
    expect(await screen.findByText('Комплект «Кузнечный» создан')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: t.hbNewSet })).not.toBeInTheDocument();
    let read = await cloud?.homebrew.load();
    const made = read?.ok ? read.cards.find((c) => c.content.ru === 'Кузнечный') : undefined;
    expect(made).toMatchObject({
      kind: 'set',
      book_id: ALDER,
      content: { ru: 'Кузнечный', rud: 'Два предмета: +1 к Броне.' }
    });

    const edits = within(panel).getAllByRole('button', { name: t.edit });
    await userEvent.click(edits[0] as HTMLElement);
    const edit = screen.getByRole('group', { name: 'Комплект Ольхи' });
    expect(within(edit).getByLabelText(/^Название комплекта/)).toHaveValue('Комплект Ольхи');
    await fill(/^Название комплекта/, 'Комплект Ивы');
    await userEvent.keyboard('{Enter}');
    expect(await within(panel).findByText('Комплект Ивы')).toBeInTheDocument();
    expect(await screen.findByText('Сохранено: «Комплект Ивы»')).toBeInTheDocument();
    read = await cloud?.homebrew.load();
    expect(read?.ok && read.cards.find((c) => c.id === uuid(521))).toMatchObject({
      revision: 2,
      content: {
        ru: 'Комплект Ивы',
        en: 'Alder Set',
        rud: 'Два предмета комплекта: +1 к Уклонению.',
        ende: 'Two pieces of the set: +1 to Evasion.'
      }
    });

    await delCard(panel);
    expect(dialog.asked.at(-1)).toBe(
      'Удалить комплект «Комплект Ивы»? Отменить удаление нельзя.'
    );
    expect(await screen.findByText('Комплект «Комплект Ивы» удалён')).toBeInTheDocument();
    expect(within(panel).queryByText('Комплект Ивы')).not.toBeInTheDocument();
  });

  it('sorts the cards of a tab by name', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    await cloud.homebrew.createCard({
      id: uuid(7031),
      key: 'hb_cardaaaaaaaaaaaa',
      kind: 'set',
      book_id: null,
      content: { ru: 'Альфа' }
    });
    page('gm1', { cloud });
    const panel = await sets();
    const names = [...panel.querySelectorAll('.name')].map((e) => e.textContent.trim());
    expect(names).toEqual(['Альфа', 'Комплект Ольхи']);
    expect(within(panel).getByText('2 комплекта · 3 карты из 100')).toBeInTheDocument();
  });

  it('refuses an empty name and bonus, a taken name, the card limit and an http link', async () => {
    const { container } = page('gm1', { fake: { limits: { cards: 2 } } });
    const panel = await sets();
    await userEvent.click(within(panel).getByRole('button', { name: t.hbNewSet }));
    await userEvent.click(screen.getByRole('button', { name: t.hbCreateSet }));
    expect(await screen.findByText(t.hbErrName)).toBeInTheDocument();
    expect(screen.getByText(t.hbErrSetBonus)).toBeInTheDocument();
    const name = screen.getByLabelText(/^Название комплекта/);
    expect(name).toHaveFocus();
    expect(name).toHaveAttribute('aria-invalid', 'true');
    await expectNoA11yViolations(container);
    await fill(/^Название комплекта/, 'комплект ольхи');
    expect(screen.queryByText(t.hbErrName)).not.toBeInTheDocument();
    await fill(/^Бонус комплекта/, 'Бонус');
    await userEvent.click(screen.getByRole('button', { name: t.hbCreateSet }));
    expect(await screen.findByText('Комплект «комплект ольхи» уже есть.')).toBeInTheDocument();
    await fill(/^Название комплекта/, 'Кузнечный');
    await userEvent.click(screen.getByRole('button', { name: t.hbCreateSet }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Достигнут предел карт (комплектов и карт правил): 2.'
    );
    expect(screen.getByLabelText(/^Название комплекта/)).toHaveValue('Кузнечный');

    /* The changed form asks before the tab press; the yes leaves it. */
    await rules();
    expect(screen.queryByRole('group', { name: t.hbNewSet })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: t.hbNewCard }));
    const form = screen.getByRole('group', { name: t.hbNewCard });
    await fill(/^Название карты/, 'Огненный след');
    await fill(/^Текст карты/, 'Цель горит.');
    await fill(/^Ссылка/, 'http://example.test');
    await userEvent.click(within(form).getByRole('button', { name: t.hbCreateCard }));
    expect(await screen.findByText(t.hbErrUrl)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Ссылка/)).toHaveFocus();
    await fill(/^Текст карты/, '');
    await userEvent.click(within(form).getByRole('button', { name: t.hbCreateCard }));
    expect(await screen.findByText(t.hbErrCardText)).toBeInTheDocument();
    await expectNoA11yViolations(container);
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('group', { name: t.hbNewCard })).not.toBeInTheDocument();
  });

  it('says a card changed on another device and a lost network', async () => {
    const { cloud } = page();
    const panel = await rules();
    await userEvent.click(within(panel).getByRole('button', { name: t.edit }));
    const form = screen.getByRole('group', { name: 'Клеймо Ольхи' });
    expect(within(form).getByLabelText(/^Ссылка/)).toHaveValue(
      'https://example.test/alder-brand'
    );
    /* The owner feed's join asks for one coalesced read; it lands before the change. */
    await new Promise((r) => setTimeout(r, COALESCE_MS + 50));
    const held = await cloud?.homebrew.load();
    const row = held?.ok ? held.cards.find((c) => c.id === uuid(522)) : undefined;
    if (!row) throw new Error('The seed has no rule card. Restore it in fake-cloud-seed.ts.');
    const ende = 'Twice per rest: reroll one damage die.';
    await cloud?.homebrew.updateCard(
      uuid(522),
      { content: { ...row.content, ende }, book_id: row.book_id },
      null
    );
    await fill(/^Подзаголовок/, 'Черта');
    await userEvent.click(within(form).getByRole('button', { name: t.save }));
    expect(await within(form).findByText(t.hbCardChanged)).toBeInTheDocument();
    const fake = cloud as ReturnType<typeof fakeCloud>;
    fake.setOffline(true);
    await userEvent.click(within(form).getByRole('button', { name: t.save }));
    expect(await within(form).findByText(t.hbWriteFailed)).toBeInTheDocument();
    expect(within(form).getByLabelText(/^Подзаголовок/)).toHaveValue('Черта');
    fake.setOffline(false);
    await userEvent.click(within(form).getByRole('button', { name: t.save }));
    await waitFor(() => {
      expect(screen.queryByRole('group', { name: 'Клеймо Ольхи' })).not.toBeInTheDocument();
    });
    const read = await cloud?.homebrew.load();
    expect(read?.ok && read.cards.find((c) => c.id === uuid(522))).toMatchObject({
      revision: row.revision + 2,
      content: { rusub: 'Черта', en: 'Alder Brand', ende }
    });
  });

  it('toasts a card another device deleted while its edit form is open', async () => {
    const { cloud } = page();
    const panel = await rules();
    await userEvent.click(within(panel).getByRole('button', { name: t.edit }));
    const form = screen.getByRole('group', { name: 'Клеймо Ольхи' });
    await new Promise((r) => setTimeout(r, COALESCE_MS + 50));
    await cloud?.homebrew.removeCard(uuid(522));
    await userEvent.click(within(form).getByRole('button', { name: t.save }));
    expect(await screen.findByText(t.hbCardGone)).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Клеймо Ольхи' })).not.toBeInTheDocument();
  });

  it('says a lost network on a new card', async () => {
    const { cloud } = page();
    const panel = await rules();
    await userEvent.click(within(panel).getByRole('button', { name: t.hbNewCard }));
    await fill(/^Название карты/, 'Огненный след');
    await fill(/^Текст карты/, 'Цель горит.');
    (cloud as ReturnType<typeof fakeCloud>).setOffline(true);
    await userEvent.click(screen.getByRole('button', { name: t.hbCreateCard }));
    expect(await screen.findByText(t.hbCreateFailed)).toBeInTheDocument();
  });

  it("redraws a card form's refusal in English after «EN»", async () => {
    const { cloud } = page();
    const panel = await rules();
    await userEvent.click(within(panel).getByRole('button', { name: t.hbNewCard }));
    await fill(/^Название карты/, 'Огненный след');
    await fill(/^Текст карты/, 'Цель горит.');
    (cloud as ReturnType<typeof fakeCloud>).setOffline(true);
    await userEvent.click(screen.getByRole('button', { name: t.hbCreateCard }));
    expect(await screen.findByText(t.hbCreateFailed)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'EN' }));
    expect(await screen.findByText(dict('en').hbCreateFailed)).toBeInTheDocument();
    expect(screen.queryByText(t.hbCreateFailed)).toBeNull();
  });

  it('asks the used form for a card an item names, and toasts a failed delete', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const held = await cloud.homebrew.load();
    const axe = held.ok ? held.items.find((i) => i.key === 'hb_emberaxeaaaaaaaa') : undefined;
    if (!axe) throw new Error('The seed has no axe. Restore it in fake-cloud-seed.ts.');
    const content = { ...axe.content, set: SET, refs: [RULE] };
    await cloud.homebrew.updateItem(axe.id, { content, book_id: axe.book_id }, null);
    const { dialog } = page('gm1', { cloud, answer: false });
    const setTab = await sets();
    expect(within(setTab).getByText('1 предмет · Мастерская Ольхи')).toBeInTheDocument();
    await delCard(setTab);
    const ruleTab = await rules();
    await delCard(ruleTab);
    expect(dialog.asked).toEqual([
      'Удалить комплект «Комплект Ольхи»? Он указан в 1 предмете - там пропадут его название и бонус. Отменить удаление нельзя.',
      'Удалить карту правил «Клеймо Ольхи»? Она указана в 1 предмете - там она пропадёт. Отменить удаление нельзя.'
    ]);
    await userEvent.click(within(ruleTab).getByRole('button', { name: t.edit }));
    expect(
      screen.getByText('Изменения появятся на 1 предмете и в списках, где он лежит.')
    ).toBeInTheDocument();
    cleanup();
    const off = page('gm1');
    const again = await rules();
    (off.cloud as ReturnType<typeof fakeCloud>).setOffline(true);
    await delCard(again);
    expect(off.dialog.asked).toEqual([
      'Удалить карту правил «Клеймо Ольхи»? Отменить удаление нельзя.'
    ]);
    expect(await screen.findByText(t.hbDeleteFailed)).toBeInTheDocument();
    expect(within(again).getByText('Клеймо Ольхи')).toBeInTheDocument();
  });

  it('deletes a rule card with its toast, the items keeping its key', async () => {
    const { cloud } = page();
    const panel = await rules();
    await delCard(panel);
    expect(await screen.findByText('Карта правил «Клеймо Ольхи» удалена')).toBeInTheDocument();
    const read = await cloud?.homebrew.load();
    expect(read?.ok && read.cards.map((c) => c.key)).toEqual([SET]);
  });
});

describe('book items in a set or rule card', () => {
  const rec = (id: string, ru: string, extra: Partial<Record_> = {}): Record_ => ({
    id,
    src: 'core',
    kind: 'item',
    en: id,
    ru,
    ende: '',
    rud: '',
    ...extra
  });
  const refCard = { en: 'R', ru: 'Р', ensub: '', rusub: '', ende: '', rud: '', url: '' };
  const LOOT: Loot = {
    items: {
      core_item: [
        rec('q1', 'Палаш'),
        rec('q2', 'Длинный палаш'),
        rec('s1', 'Палаш святого', { set: 'saints' }),
        rec('r1', 'Палаш с рунами', { refs: ['slow', 'fast'] })
      ]
    },
    refs: { slow: refCard, fast: refCard },
    sets: { saints: { en: 'Saints', ru: 'Святые', ende: '', rud: '' } }
  };
  const env = { data: fakeData(LOOT) };
  const withCard = async (
    cloud: ReturnType<typeof fakeCloud>,
    id: string,
    patch: Partial<CardContent>
  ): Promise<void> => {
    const held = await cloud.homebrew.load();
    const row = held.ok ? held.cards.find((c) => c.id === id) : undefined;
    if (!row)
      throw new Error('The seed has no card ' + id + '. Restore it in fake-cloud-seed.ts.');
    await cloud.homebrew.updateCard(
      id,
      { content: { ...row.content, ...patch }, book_id: row.book_id },
      null
    );
  };
  const cardOf = async (cloud: CloudPort | null, id: string) => {
    const read = await cloud?.homebrew.load();
    return read?.ok ? read.cards.find((c) => c.id === id) : undefined;
  };
  const openSet = async (): Promise<HTMLElement> => {
    const panel = await sets();
    await userEvent.click(within(panel).getByRole('button', { name: 'Комплект Ольхи' }));
    return panel;
  };

  it('offers book and own items but not the members or, on the Sets tab, a book-set item', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    await withCard(cloud, uuid(521), { items: ['q2'] });
    const { container } = page('gm1', { cloud, env });
    await openSet();
    await userEvent.type(screen.getByRole('combobox', { name: t.hbAddMember }), 'палаш');
    const options = screen.getAllByRole('option').map((o) => o.textContent);
    expect(options.some((o) => o.startsWith('Палаш с рунами'))).toBe(true);
    expect(options.some((o) => o.startsWith('Палаш святого'))).toBe(false);
    expect(options.some((o) => o.startsWith('Длинный палаш'))).toBe(false);
    await expectNoA11yViolations(container);
    cleanup();
    page('gm1', { cloud, env });
    const panel = await rules();
    await userEvent.click(within(panel).getByRole('button', { name: 'Клеймо Ольхи' }));
    await userEvent.type(
      screen.getByRole('combobox', { name: t.hbAddMember }),
      'палаш святого'
    );
    expect(screen.getByRole('option', { name: /Палаш святого/ })).toBeInTheDocument();
  });

  it('adds a book item and removes it, each a write of the card with its toast', async () => {
    const { cloud, container } = page('gm1', { env });
    const panel = await openSet();
    await userEvent.type(screen.getByRole('combobox', { name: t.hbAddMember }), 'Длинный');
    await userEvent.click(screen.getByRole('option', { name: /Длинный палаш/ }));
    expect(await screen.findByText('Сохранено: «Длинный палаш»')).toBeInTheDocument();
    expect((await cardOf(cloud, uuid(521)))?.content.items).toEqual(['q2']);
    const link = await within(panel).findByRole('link', { name: 'Длинный палаш' });
    expect(link).toHaveAttribute('href', '/i/q2');
    expect(link.nextElementSibling).toHaveTextContent('Core');
    expect(within(panel).getByText('1 предмет · Мастерская Ольхи')).toBeInTheDocument();
    await expectNoA11yViolations(container);
    await userEvent.click(within(panel).getByRole('button', { name: 'Убрать: Длинный палаш' }));
    expect(await screen.findAllByText('Сохранено: «Длинный палаш»')).not.toHaveLength(0);
    await waitFor(() => {
      expect(within(panel).queryByRole('link', { name: 'Длинный палаш' })).toBeNull();
    });
    expect((await cardOf(cloud, uuid(521)))?.content).not.toHaveProperty('items');
  });

  it('puts a book member back on the card with «Вернуть» after its «Убрать»', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    await withCard(cloud, uuid(521), { items: ['q2'] });
    page('gm1', { cloud, env });
    const panel = await openSet();
    await userEvent.click(within(panel).getByRole('button', { name: 'Убрать: Длинный палаш' }));
    expect(await screen.findByText('Сохранено: «Длинный палаш»')).toBeInTheDocument();
    await waitFor(() => {
      expect(within(panel).queryByRole('link', { name: 'Длинный палаш' })).toBeNull();
    });
    expect((await cardOf(cloud, uuid(521)))?.content).not.toHaveProperty('items');
    await userEvent.click(screen.getByRole('button', { name: t.undo }));
    expect(await within(panel).findByRole('link', { name: 'Длинный палаш' })).toHaveAttribute(
      'href',
      '/i/q2'
    );
    expect((await cardOf(cloud, uuid(521)))?.content.items).toEqual(['q2']);
  });

  it('lists own and book members by name, a gone id by its own words, and counts both', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    await withCard(cloud, uuid(521), { items: ['q2', 'gone1'] });
    const held = await cloud.homebrew.load();
    const ring = held.ok ? held.items.find((i) => i.id === uuid(514)) : undefined;
    if (!ring) throw new Error('The seed has no ring. Restore it in fake-cloud-seed.ts.');
    await cloud.homebrew.updateItem(
      ring.id,
      { content: { ...ring.content, set: SET }, book_id: null },
      null
    );
    const { dialog, container } = page('gm1', { cloud, env, answer: false });
    const panel = await openSet();
    expect(within(panel).getByText('3 предмета · Мастерская Ольхи')).toBeInTheDocument();
    const rows = [...panel.querySelectorAll('.members li')].map(
      (li) => li.firstElementChild?.textContent
    );
    expect(rows).toEqual(['Длинный палаш', 'Кольцо с гравировкой', t.hbGoneItem]);
    expect(
      within(panel).getByRole('button', { name: 'Убрать: ' + t.hbGoneItem })
    ).toBeEnabled();
    await expectNoA11yViolations(container);
    await delCard(panel);
    expect(dialog.asked).toEqual([
      'Удалить комплект «Комплект Ольхи»? Он указан в 3 предметах - там пропадут его название и бонус. Отменить удаление нельзя.'
    ]);
    await userEvent.click(within(panel).getByRole('button', { name: t.edit }));
    expect(
      screen.getByText('Изменения появятся на 3 предметах и в списках, где они лежат.')
    ).toBeInTheDocument();
  });

  it('keeps the book items when the card form saves a new text', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    await withCard(cloud, uuid(521), { items: ['q2'] });
    page('gm1', { cloud, env });
    const panel = await sets();
    await userEvent.click(within(panel).getByRole('button', { name: t.edit }));
    const form = screen.getByRole('group', { name: 'Комплект Ольхи' });
    await fill(/^Бонус комплекта/, 'Новый бонус.');
    await userEvent.click(within(form).getByRole('button', { name: t.save }));
    await waitFor(() => {
      expect(screen.queryByRole('group', { name: 'Комплект Ольхи' })).not.toBeInTheDocument();
    });
    expect((await cardOf(cloud, uuid(521)))?.content).toMatchObject({
      rud: 'Новый бонус.',
      items: ['q2']
    });
  });

  it('asks before it moves a book item from another own set, then writes both cards', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    await cloud.homebrew.createCard({
      id: uuid(7031),
      key: 'hb_cardaaaaaaaaaaaa',
      kind: 'set',
      book_id: null,
      content: { ru: 'Альфа', rud: 'Бонус.', items: ['q2'] }
    });
    const { dialog } = page('gm1', { cloud, env });
    await openSet();
    await userEvent.type(screen.getByRole('combobox', { name: t.hbAddMember }), 'Длинный');
    await userEvent.click(screen.getByRole('option', { name: /Длинный палаш/ }));
    expect(dialog.asked).toEqual([
      'Предмет «Длинный палаш» уйдёт из комплекта «Альфа». Перенести его?'
    ]);
    await waitFor(async () => {
      expect((await cardOf(cloud, uuid(521)))?.content.items).toEqual(['q2']);
    });
    expect((await cardOf(cloud, uuid(7031)))?.content).not.toHaveProperty('items');
  });

  it('leaves the book item in no own set when the move fails at its second write, and adds it again with no question', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    await cloud.homebrew.createCard({
      id: uuid(7032),
      key: 'hb_cardaaaaaaaaaaaa',
      kind: 'set',
      book_id: null,
      content: { ru: 'Альфа', rud: 'Бонус.', items: ['q2'] }
    });
    const real = cloud.homebrew.updateCard.bind(cloud.homebrew);
    const write = vi
      .spyOn(cloud.homebrew, 'updateCard')
      .mockImplementationOnce((...a) => real(...a))
      .mockResolvedValueOnce({ ok: false, error: 'network' });
    const { dialog } = page('gm1', { cloud, env });
    await openSet();
    const field = screen.getByRole('combobox', { name: t.hbAddMember });
    await userEvent.type(field, 'Длинный');
    await userEvent.click(screen.getByRole('option', { name: /Длинный палаш/ }));
    expect(await screen.findByText(t.hbWriteFailed)).toBeInTheDocument();
    expect(write).toHaveBeenCalledTimes(2);
    expect((await cardOf(cloud, uuid(7032)))?.content).not.toHaveProperty('items');
    expect((await cardOf(cloud, uuid(521)))?.content).not.toHaveProperty('items');
    expect(dialog.asked).toHaveLength(1);
    await userEvent.type(field, 'Длинный');
    await userEvent.click(screen.getByRole('option', { name: /Длинный палаш/ }));
    await waitFor(async () => {
      expect((await cardOf(cloud, uuid(521)))?.content.items).toEqual(['q2']);
    });
    expect(dialog.asked).toHaveLength(1);
    expect(write).toHaveBeenCalledTimes(3);
  });

  it('refuses the 101st book item and a fourth rule card, writing nothing', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const hundred = Array.from({ length: 100 }, (_, i) => 'x' + String(i));
    await withCard(cloud, uuid(521), { items: hundred });
    await cloud.homebrew.createCard({
      id: uuid(7041),
      key: 'hb_rulebbbbbbbbbbbb',
      kind: 'ref',
      book_id: null,
      content: { ru: 'Правило', rud: 'Текст.', items: ['r1'] }
    });
    const write = vi.spyOn(cloud.homebrew, 'updateCard');
    page('gm1', { cloud, env });
    await openSet();
    await userEvent.type(screen.getByRole('combobox', { name: t.hbAddMember }), 'Длинный');
    await userEvent.click(screen.getByRole('option', { name: /Длинный палаш/ }));
    expect(
      await screen.findByText('В карте уже 100 предметов из книг - это предел.')
    ).toBeInTheDocument();
    const panel = await rules();
    await userEvent.click(within(panel).getByRole('button', { name: 'Клеймо Ольхи' }));
    await userEvent.type(screen.getByRole('combobox', { name: t.hbAddMember }), 'рунами');
    await userEvent.click(screen.getByRole('option', { name: /Палаш с рунами/ }));
    expect(
      await screen.findByText('У предмета «Палаш с рунами» уже три карты правил.')
    ).toBeInTheDocument();
    expect(write).not.toHaveBeenCalled();
  });

  it.each([
    ['conflict', { ok: false, error: 'conflict' } as const, t.hbCardChanged],
    ['gone', { ok: false, error: 'gone' } as const, t.hbCardGone],
    ['network', { ok: false, error: 'network' } as const, t.hbWriteFailed]
  ])('says a book item write answered %s', async (_kind, answer, text) => {
    const cloud = fakeCloud(SEED, 'gm1');
    vi.spyOn(cloud.homebrew, 'updateCard').mockResolvedValueOnce(answer);
    page('gm1', { cloud, env });
    const panel = await openSet();
    await userEvent.type(screen.getByRole('combobox', { name: t.hbAddMember }), 'Длинный');
    await userEvent.click(screen.getByRole('option', { name: /Длинный палаш/ }));
    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(within(panel).queryByRole('link', { name: 'Длинный палаш' })).toBeNull();
  });

  it('offers nothing and waits its «Убрать» buttons while a write to the card is in flight', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    await withCard(cloud, uuid(521), { items: ['q1'] });
    const real = cloud.homebrew.updateCard.bind(cloud.homebrew);
    let open: () => void = () => undefined;
    const gate = new Promise<void>((r) => {
      open = r;
    });
    vi.spyOn(cloud.homebrew, 'updateCard').mockImplementationOnce(async (...a) => {
      await gate;
      return real(...a);
    });
    page('gm1', { cloud, env });
    const panel = await openSet();
    const field = screen.getByRole('combobox', { name: t.hbAddMember });
    await userEvent.type(field, 'Длинный');
    await userEvent.click(screen.getByRole('option', { name: /Длинный палаш/ }));
    expect(within(panel).getByRole('button', { name: 'Убрать: Палаш' })).toBeDisabled();
    await userEvent.type(field, 'Палаш');
    expect(screen.queryByRole('option')).toBeNull();
    expect(screen.getByText(t.hbPickNone)).toBeInTheDocument();
    open();
    expect(await screen.findByText('Сохранено: «Длинный палаш»')).toBeInTheDocument();
    expect(within(panel).getByRole('button', { name: 'Убрать: Палаш' })).toBeEnabled();
  });
});

describe('the card form on a tab', () => {
  it('asks before a tab press and on unload while the draft differs, and a no keeps it', async () => {
    const { dialog, pagePort, router } = page('gm1', { answer: false });
    const panel = await sets();
    await userEvent.click(within(panel).getByRole('button', { name: t.hbNewSet }));
    expect(pagePort.unloadAsks()).toBe(false);
    await fill(/^Название комплекта/, 'Кузнечный');
    expect(pagePort.unloadAsks()).toBe(true);
    router.navigate('#/homebrew/rules');
    expect(dialog.asked).toEqual([t.leaveUnsaved]);
    expect(router.hash()).toBe('#/homebrew/sets');
    expect(screen.getByRole('group', { name: t.hbNewSet })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: t.cancel }));
    expect(pagePort.unloadAsks()).toBe(false);
    router.navigate('#/homebrew/rules');
    expect(dialog.asked).toHaveLength(1);
    expect(await screen.findByRole('button', { name: t.hbNewCard })).toBeInTheDocument();
  });

  it('leaves a clean form with no question', async () => {
    const { dialog, pagePort, router } = page('gm1');
    const panel = await sets();
    await userEvent.click(within(panel).getByRole('button', { name: t.edit }));
    expect(pagePort.unloadAsks()).toBe(false);
    router.navigate('#/homebrew/rules');
    expect(dialog.asked).toEqual([]);
    expect(await screen.findByRole('button', { name: t.hbNewCard })).toBeInTheDocument();
  });

  it('edits both languages behind «Язык текста» and writes them in one write', async () => {
    const { cloud, container } = page();
    const panel = await rules();
    await userEvent.click(within(panel).getByRole('button', { name: t.edit }));
    const form = screen.getByRole('group', { name: 'Клеймо Ольхи' });
    const switcher = within(form).getByRole('group', { name: t.hbTextLang });
    /* The switch is the form's first field. */
    expect(form.querySelector('.fld')?.contains(switcher)).toBe(true);
    const name = within(form).getByLabelText(/^Название карты/);
    expect(name).toHaveValue('Клеймо Ольхи');
    await userEvent.click(within(switcher).getByRole('button', { name: 'EN' }));
    expect(name).toHaveValue('Alder Brand');
    expect(name).toHaveAttribute('lang', 'en');
    expect(within(form).getByLabelText(/^Текст карты/)).toHaveAttribute('lang', 'en');
    await fill(/^Подзаголовок/, 'Trait');
    await userEvent.click(within(switcher).getByRole('button', { name: 'RU' }));
    await fill(/^Подзаголовок/, 'Черта');
    await expectNoA11yViolations(container);
    const update = vi.spyOn(cloud!.homebrew, 'updateCard');
    await userEvent.click(within(form).getByRole('button', { name: t.save }));
    expect(await screen.findByText('Сохранено: «Клеймо Ольхи»')).toBeInTheDocument();
    expect(update).toHaveBeenCalledOnce();
    const read = await cloud?.homebrew.load();
    expect(read?.ok && read.cards.find((c) => c.id === uuid(522))?.content).toMatchObject({
      ru: 'Клеймо Ольхи',
      en: 'Alder Brand',
      rusub: 'Черта',
      ensub: 'Trait'
    });
  });

  it('draws «Просмотр» on the card text, with the set bonus toolbar shorter', async () => {
    const { container } = page();
    const panel = await rules();
    await userEvent.click(within(panel).getByRole('button', { name: t.hbNewCard }));
    await fill(/^Текст карты/, '**Доставка:** письмо');
    const bar = screen.getByRole('toolbar', { name: 'Оформление: Текст карты' });
    expect(within(bar).getAllByRole('button')).toHaveLength(6);
    await userEvent.click(within(bar).getByRole('button', { name: t.mdPreview }));
    const pane = screen.getByRole('region', { name: 'Просмотр: Текст карты' });
    expect(pane.querySelector('b')?.textContent).toBe('Доставка:');
    await expectNoA11yViolations(container);
    /* A failed press on a problem of the text leaves the pane for the box. */
    await fill(/^Название карты/, 'Огненный след');
    await userEvent.click(within(bar).getByRole('button', { name: t.mdPreview }));
    await fill(/^Текст карты/, ' ');
    await userEvent.click(within(bar).getByRole('button', { name: t.mdPreview }));
    await userEvent.click(screen.getByRole('button', { name: t.hbCreateCard }));
    await waitFor(() => {
      expect(screen.getByLabelText(/^Текст карты/)).toHaveFocus();
    });
    expect(screen.queryByRole('region', { name: 'Просмотр: Текст карты' })).toBeNull();
    cleanup();
    page();
    const setTab = await sets();
    await userEvent.click(within(setTab).getByRole('button', { name: t.hbNewSet }));
    const setBar = screen.getByRole('toolbar', { name: 'Оформление: Бонус комплекта' });
    expect(within(setBar).getAllByRole('button')).toHaveLength(4);
    expect(within(setBar).queryByRole('button', { name: 'Таблица' })).toBeNull();
  });

  it('switches to the language of a duplicate name that the shown language hides', async () => {
    const { cloud } = page();
    const create = vi.spyOn(cloud!.homebrew, 'createCard');
    const panel = await rules();
    await userEvent.click(within(panel).getByRole('button', { name: t.hbNewCard }));
    const form = screen.getByRole('group', { name: t.hbNewCard });
    const switcher = within(form).getByRole('group', { name: t.hbTextLang });
    await userEvent.click(within(switcher).getByRole('button', { name: 'EN (не заполнен)' }));
    await fill(/^Название карты/, 'Alder Brand');
    await userEvent.click(within(switcher).getByRole('button', { name: 'RU (не заполнен)' }));
    await fill(/^Текст карты/, 'Цель горит.');
    await userEvent.click(within(form).getByRole('button', { name: t.hbCreateCard }));
    expect(await screen.findByText('Карта правил «Alder Brand» уже есть.')).toBeInTheDocument();
    expect(within(switcher).getByRole('button', { name: 'EN' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.getByLabelText(/^Название карты/)).toHaveFocus();
    expect(create).not.toHaveBeenCalled();
  });

  it('registers no check from the editor`s inline form', async () => {
    const pagePort = fakePage();
    const dialog = fakeDialog(false);
    const app = new AppState(
      fakeEnv({
        cloud: fakeCloud(SEED, 'gm1'),
        router: memoryRouter('#/homebrew/sets'),
        storage: memoryStorage(),
        page: pagePort,
        dialog
      })
    );
    app.start();
    await waitFor(() => {
      expect(app.user).toBeTruthy();
    });
    if (!app.homebrew) throw new Error('The configured build has no homebrew store.');
    render(CardForm, {
      app,
      store: app.homebrew,
      id: 'inline',
      kind: 'set',
      card: null,
      bookId: null,
      onsaved: () => undefined,
      oncancel: () => undefined
    });
    await fill(/^Название комплекта/, 'Кузнечный');
    expect(pagePort.unloadAsks()).toBe(false);
    app.go('#/lists');
    expect(dialog.asked).toEqual([]);
    app.stop();
  });
});

/* DESIGN.md, "The Head Order Rule": the heading, the links, «Ещё» with the pin, the primary
   last; from 761 to 999 px the links after the primary. */
describe('the head from 761 px', () => {
  it.each([
    ['wide', false],
    ['mid', true]
  ] as const)('draws the pills with counts in their place at %s', async (band, below) => {
    const { container } = page('gm1', { env: { viewport: fakeViewport(band) } });
    const nav = await screen.findByRole('navigation', { name: t.srcHomebrew });
    const h1 = screen.getByRole('heading', { level: 1, name: t.srcHomebrew });
    const pin = headMore();
    const primary = screen.getByRole('link', { name: new RegExp(t.hbNewItem) });
    const pills = within(nav).getAllByRole('link');
    expect(pills.every((a) => a.classList.contains('chip'))).toBe(true);
    expect(pills[0]).toHaveClass('on');
    const order = below ? [h1, pin, primary, nav] : [h1, nav, pin, primary];
    for (let i = 1; i < order.length; i++) {
      expect(order[i - 1]?.compareDocumentPosition(order[i] as Node)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING
      );
    }
    expect(nav.closest('.headnav')?.classList.contains('below')).toBe(below);
    expect(container.querySelector('.page-head')).toContainElement(primary);
    await expectNoA11yViolations(container);
  });

  it('draws no primary on another tab; from 1000 px it keeps its place hidden and unreachable', async () => {
    const { container } = page('gm1', { route: '#/homebrew/sets' });
    await screen.findByRole('navigation', { name: t.srcHomebrew });
    expect(screen.queryByRole('link', { name: new RegExp(t.hbNewItem) })).toBeNull();
    const reserve = container.querySelector<HTMLElement>('.page-head .headnew');
    expect(reserve).toHaveClass('reserve');
    expect(reserve).toHaveAttribute('aria-hidden', 'true');
    expect(reserve).toHaveAttribute('inert');
    await expectNoA11yViolations(container);
  });

  it('keeps no reserve on another tab at the mid band, where the pills have their own row', async () => {
    page('gm1', { route: '#/homebrew/sets', env: { viewport: fakeViewport('mid') } });
    await screen.findByRole('navigation', { name: t.srcHomebrew });
    expect(document.querySelector('.page-head .headnew')).toBeNull();
  });
});

describe('the head up to 760 px', () => {
  const narrow = { env: { viewport: fakeViewport('narrow') } };

  it('reads the heading, and draws the picker, the primary with its plus and «Ещё»', async () => {
    const { container } = page('gm1', narrow);
    const picker = await screen.findByRole('button', { name: 'Хоумбрю: Предметы' });
    const h1 = screen.getByRole('heading', { level: 1, name: t.srcHomebrew });
    expect(h1).toHaveClass('vh');
    expect(screen.queryByRole('button', { name: t.homeHint })).toBeNull();
    const row = container.querySelector('.pickrow') as HTMLElement;
    expect(row).toContainElement(picker);
    const primary = within(row).getByRole('link', { name: t.hbNewItem });
    expect(primary.querySelector('svg')).not.toBeNull();
    await expectNoA11yViolations(container);
  });

  it('holds the import and the pin in «Ещё»; the closed panel returns the focus to it', async () => {
    const { container } = page('gm1', narrow);
    await screen.findByRole('button', { name: 'Хоумбрю: Предметы' });
    const more = within(container.querySelector('.pickrow') as HTMLElement).getByRole(
      'button',
      { name: t.moreMenu }
    );
    await userEvent.click(more);
    const menu = within(screen.getByRole('menu', { name: t.moreMenu }));
    expect(menu.getAllByRole('menuitem').map((i) => i.textContent.trim())).toEqual([
      t.importOpen,
      t.homeHint
    ]);
    await expectNoA11yViolations(container);
    await userEvent.click(menu.getByRole('menuitem', { name: t.importOpen }));
    expect(await screen.findByText(t.hbImportHead)).toBeInTheDocument();
    await userEvent.click(more);
    await userEvent.click(screen.getByRole('menuitem', { name: t.importOpen }));
    await waitFor(() => {
      expect(screen.queryByText(t.hbImportHead)).toBeNull();
    });
    expect(more).toHaveFocus();
  });

  it('draws the heading and no tabs on a failed read', async () => {
    page('gm1', { ...narrow, cloud: fakeCloud(SEED, 'gm1', { offline: true }) });
    await screen.findByText(t.hbLoadFailed);
    expect(screen.getByRole('heading', { level: 1, name: t.srcHomebrew })).not.toHaveClass(
      'vh'
    );
    expect(screen.queryByRole('navigation', { name: t.srcHomebrew })).toBeNull();
  });

  it('draws the count line while narrowed and the filter sheet behind «Фильтры · N»', async () => {
    const { container } = page('gm1', {
      ...narrow,
      fake: { fillItems: 12 },
      route: '#/homebrew/f_src-hb_alderworkshopaaa'
    });
    await screen.findByRole('button', { name: 'Хоумбрю: Предметы' });
    /* The address opened the sheet. */
    const sheet = await screen.findByRole('dialog', { name: t.filters });
    await userEvent.click(within(sheet).getByRole('button', { name: t.close }));
    const toggle = await screen.findByRole('button', { name: 'Фильтры · 1' });
    await waitFor(() => {
      expect(toggle).toHaveFocus();
    });
    expect(container.querySelector('.countline')).toHaveTextContent('Показано 7 из 12');
    expect(container.querySelector('.countline')).toHaveTextContent('Мастерская Ольхи');
  });

  it('draws the limit line at the limit', async () => {
    const { container } = page('gm1', { ...narrow, fake: { fillItems: 12 } });
    await screen.findByRole('button', { name: 'Хоумбрю: Предметы' });
    expect(container.querySelector('.countline.over')).toHaveTextContent('12 предметов из 12');
  });
});

describe('the selection mode', () => {
  it('draws no tick outside the mode; «Выбрать» opens it and «Снять выделение» leaves it', async () => {
    page();
    const mode = await screen.findByRole('button', { name: t.selectMode });
    expect(screen.queryByRole('checkbox', { name: 'Настой кузнеца' })).toBeNull();
    await userEvent.click(mode);
    expect(screen.getByRole('checkbox', { name: 'Настой кузнеца' })).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByRole('checkbox', { name: t.selectAll })).toHaveFocus();
    });
    await userEvent.click(screen.getByRole('button', { name: t.clearSel }));
    expect(screen.queryByRole('checkbox', { name: 'Настой кузнеца' })).toBeNull();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: t.selectMode })).toHaveFocus();
    });
  });

  it('draws one bar, and a tab with no ticks leaves an empty mode', async () => {
    const { container } = page();
    await screen.findByText('4 предмета из 100');
    await tickRow('Настой кузнеца');
    expect(document.querySelectorAll('.selbarwrap')).toHaveLength(1);
    expect(container.querySelector('main .batch')).toBeNull();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Настой кузнеца' }));
    await sources();
    expect(document.querySelector('.selbarwrap')).toBeNull();
  });

  it('tags an own item written in the other language, and no item in this one', async () => {
    page();
    const cap = await screen.findByRole('button', { name: /Whispering Cap/ });
    expect(cap.querySelector('.lt')).toHaveTextContent('EN');
    expect(cap.querySelector('.lt')).toHaveAttribute('lang', 'en');
    const potion = screen.getByRole('button', { name: /Настой кузнеца/ });
    expect(potion.querySelector('.lt')).toBeNull();
  });

  it("opens a source's «Ещё» with its three items, and a canceled rename returns to it", async () => {
    const { container } = page();
    const panel = await sources();
    const more = within(panel).getByRole('button', { name: t.moreMenu });
    await userEvent.click(more);
    expect(
      within(screen.getByRole('menu'))
        .getAllByRole('menuitem')
        .map((i) => i.textContent)
    ).toEqual([t.hbRename, t.exportJson, t.del]);
    await expectNoA11yViolations(container);
    await userEvent.click(screen.getByRole('menuitem', { name: t.hbRename }));
    await userEvent.click(within(panel).getByRole('button', { name: t.cancel }));
    await waitFor(() => {
      expect(within(panel).getByRole('button', { name: t.moreMenu })).toHaveFocus();
    });
  });
});

describe('the Items tab search', () => {
  it('draws no box at seven items and the box at eight', async () => {
    page('gm1', { fake: { fillItems: 7 } });
    expect(await screen.findByText('7 предметов из 7')).toBeInTheDocument();
    expect(screen.queryByRole('searchbox')).toBeNull();
    cleanup();
    const { container } = page('gm1', { fake: { fillItems: 8 } });
    expect(await screen.findByText('8 предметов из 8')).toBeInTheDocument();
    const box = screen.getByRole('searchbox');
    expect(box).toHaveAccessibleName(t.hbFindOwn);
    /* The box, then the count. */
    const count = screen.getByText('8 предметов из 8');
    expect(box.compareDocumentPosition(count) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await expectNoA11yViolations(container);
  });

  it('hides the headings with no match and draws «Ничего не найдено» with the count kept', async () => {
    const { container } = page('gm1', { fake: { fillItems: 8 } });
    const box = await screen.findByRole('searchbox');
    expect(screen.getAllByRole('heading', { level: 2 }).length).toBeGreaterThan(1);
    await userEvent.type(box, 'кольцо');
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Без источника 1'
    ]);
    await userEvent.clear(box);
    await userEvent.type(box, 'яяя');
    expect(screen.getByText(t.nothing)).toBeInTheDocument();
    expect(screen.getByText('8 предметов из 8')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: t.pickAll })).toBeNull();
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
    await expectNoA11yViolations(container);
  });

  it('ticks the drawn rows only, and drops a tick the query hides', async () => {
    const { dialog } = page('gm1', { fake: { fillItems: 8 } });
    const box = await screen.findByRole('searchbox');
    await tickRow('Настой кузнеца');
    expect(screen.getByRole('button', { name: 'Удалить (1)' })).toBeInTheDocument();
    await userEvent.type(box, 'кольцо');
    expect(screen.getByRole('button', { name: 'Удалить (0)' })).toBeDisabled();
    await tickRow(t.pickAll);
    expect(screen.getByRole('button', { name: 'Скачать JSON (1)' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Удалить (1)' }));
    expect(dialog.asked).toHaveLength(1);
    expect(await screen.findByText('Удалено предметов: 1')).toBeInTheDocument();
    /* Seven items left: the box stays with its query until the tab is left (it has been in
       use); cleared, every row is drawn again, the hidden tick dropped. */
    expect(screen.getByRole('searchbox')).toHaveValue('кольцо');
    await userEvent.clear(screen.getByRole('searchbox'));
    await userEvent.click(screen.getByRole('button', { name: t.selectMode }));
    expect(screen.getByRole('checkbox', { name: 'Настой кузнеца' })).not.toBeChecked();
    expect(screen.getByText('7 предметов из 8')).toBeInTheDocument();
    await sources();
    await items();
    expect(screen.queryByRole('searchbox')).toBeNull();
  });

  it('finds an own item by a word of its description, as the tables and `/search` do', async () => {
    page('gm1', { fake: { fillItems: 8 } });
    const box = await screen.findByRole('searchbox');
    expect(box).toHaveAttribute('placeholder', t.hbFindOwn);
    await userEvent.type(box, 'тлеет');
    expect(screen.getByText('Топор Тлеющих Углей')).toBeInTheDocument();
    await userEvent.clear(box);
    await userEvent.type(box, 'zzz');
    expect(screen.getByText(t.emptySearch.replace('%q', 'zzz'))).toBeInTheDocument();
  });

  it('keeps the query across a tab press', async () => {
    page('gm1', { fake: { fillItems: 8 } });
    await userEvent.type(await screen.findByRole('searchbox'), 'кольцо');
    await sources();
    await items();
    expect(screen.getByRole('searchbox')).toHaveValue('кольцо');
  });
});

describe('the ticks across the tabs', () => {
  it('keeps the ticks across a tab press and moves them into a source made on the Sources tab', async () => {
    page('gm1');
    await screen.findByText('4 предмета из 100');
    for (const name of ['Кольцо с гравировкой', 'Настой кузнеца']) {
      await tickRow(name);
    }
    const panel = await sources();
    await userEvent.click(within(panel).getByRole('button', { name: t.hbNewSource }));
    await typeInto(t.hbNewSource, 'Кузня');
    await userEvent.keyboard('{Enter}');
    expect(await screen.findByText('Источник «Кузня» создан')).toBeInTheDocument();
    await items();
    expect(screen.getByRole('checkbox', { name: 'Кольцо с гравировкой' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Настой кузнеца' })).toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: 'Переместить (2)' }));
    await userEvent.selectOptions(screen.getByLabelText('Источник'), 'Кузня');
    await userEvent.click(screen.getByRole('button', { name: 'Переместить' }));
    expect(await screen.findByText('Перемещено предметов: 2')).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Кузня 2' })
    ).toBeInTheDocument();
  });
});

const BASE32 = 'abcdefghijklmnopqrstuvwxyz234567';

describe('the bulk move', () => {
  const HOME = ['Кольцо с гравировкой', 'Настой кузнеца', 'Whispering Cap'];
  /* gm1's three items of the default source, ticked, and the move panel open. */
  async function moving(cloud = fakeCloud(SEED, 'gm1')) {
    const view = page('gm1', { cloud });
    await screen.findByText('4 предмета из 100');
    for (const name of HOME) await tickRow(name);
    await userEvent.click(screen.getByRole('button', { name: 'Переместить (3)' }));
    return view;
  }
  const go = (): HTMLElement => screen.getByRole('button', { name: 'Переместить' });

  it('opens a sheet with the source and section selects, nothing to move at first', async () => {
    const { container } = await moving();
    expect(screen.getByRole('button', { name: 'Переместить (3)' })).toHaveAttribute(
      'aria-expanded',
      'true'
    );
    expect(
      [...document.querySelectorAll('.selbarwrap .selacts .btn:not(dialog *)')].map((b) =>
        b.textContent.trim()
      )
    ).toEqual([
      t.toList,
      t.print,
      t.copyText,
      'Переместить (3)',
      'Скачать JSON (3)',
      'Удалить (3)'
    ]);
    expect(container.querySelector('.batch')).toBeNull();
    const source = screen.getByLabelText('Источник');
    expect([...source.querySelectorAll('option')].map((o) => o.textContent)).toEqual([
      'Без источника',
      'Мастерская Ольхи'
    ]);
    expect(screen.queryByLabelText('Раздел')).toBeNull();
    expect(go()).toBeDisabled();
    expect(screen.getByText('Отмеченные предметы уже здесь.')).toBeInTheDocument();
    await expectNoA11yViolations(container);
    await userEvent.selectOptions(source, 'Мастерская Ольхи');
    const section = screen.getByLabelText('Раздел');
    expect([...section.querySelectorAll('option')].map((o) => o.textContent)).toEqual([
      'Без раздела',
      'Пистоли',
      'Холодное оружие'
    ]);
    expect(go()).toBeEnabled();
    await expectNoA11yViolations(container);
    await userEvent.click(screen.getByRole('button', { name: t.cancel }));
    await waitFor(() => {
      expect(screen.queryByLabelText('Источник')).toBeNull();
    });
    expect(screen.getByRole('button', { name: 'Переместить (3)' })).toHaveFocus();
  });

  it('moves the ticked items in one call, toasts, clears the selection and closes the panel', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const move = vi.spyOn(cloud.homebrew, 'moveItems');
    await moving(cloud);
    await userEvent.selectOptions(screen.getByLabelText('Источник'), 'Мастерская Ольхи');
    await userEvent.selectOptions(screen.getByLabelText('Раздел'), 'Пистоли');
    await userEvent.click(go());
    expect(await screen.findByText('Перемещено предметов: 3')).toBeInTheDocument();
    expect(move).toHaveBeenCalledOnce();
    expect(move.mock.calls[0]?.[0]).toHaveLength(3);
    expect(move.mock.calls[0]?.[0].every((r) => r.revision === 1)).toBe(true);
    expect(move.mock.calls[0]?.slice(1)).toEqual([ALDER, 'hb_sectpistolsaaaaa']);
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Мастерская Ольхи · Пистоли 3' })
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Переместить/ })).toBeNull();
    expect(screen.queryByLabelText('Источник')).toBeNull();
  });

  it('sends only the items whose place differs, and reads «Перемещаем...» while it runs', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const real = cloud.homebrew.moveItems.bind(cloud.homebrew);
    let open: () => void = () => undefined;
    const gate = new Promise<void>((r) => {
      open = r;
    });
    const move = vi.spyOn(cloud.homebrew, 'moveItems').mockImplementationOnce(async (...a) => {
      await gate;
      return real(...a);
    });
    page('gm1', { cloud });
    await screen.findByText('4 предмета из 100');
    for (const name of ['Топор Тлеющих Углей', 'Настой кузнеца']) {
      await tickRow(name);
    }
    await userEvent.click(screen.getByRole('button', { name: 'Переместить (2)' }));
    await userEvent.selectOptions(screen.getByLabelText('Источник'), 'Мастерская Ольхи');
    await userEvent.selectOptions(screen.getByLabelText('Раздел'), 'Холодное оружие');
    await userEvent.click(go());
    expect(screen.getByRole('button', { name: 'Перемещаем...' })).toBeDisabled();
    open();
    expect(await screen.findByText('Перемещено предметов: 1')).toBeInTheDocument();
    expect(move.mock.calls[0]?.[0].map((r) => r.id)).toEqual([uuid(512)]);
  });

  it('names a section and a source deleted on another device under the selects', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const { container } = await moving(cloud);
    vi.spyOn(cloud.homebrew, 'moveItems').mockResolvedValue({ ok: false, error: 'gone' });
    await userEvent.selectOptions(screen.getByLabelText('Источник'), 'Мастерская Ольхи');
    await userEvent.selectOptions(screen.getByLabelText('Раздел'), 'Пистоли');
    await userEvent.click(go());
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Этого раздела больше нет - его удалили на другом устройстве. Выберите другой раздел.'
    );
    expect(screen.getByLabelText('Источник')).toBeInTheDocument();
    await expectNoA11yViolations(container);
    await cloud.homebrew.removeBook(ALDER);
    await userEvent.click(go());
    expect(
      await screen.findByText(
        'Этого источника больше нет - его удалили на другом устройстве. Выберите другой источник.'
      )
    ).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Настой кузнеца' })).toBeChecked();
  });

  it.each([
    [{ ok: false, error: 'conflict' } as const, t.hbMoveChanged],
    [{ ok: false, error: 'network' } as const, t.hbMoveFailed],
    [{ ok: false, error: 'refused' } as const, t.hbMoveRefused]
  ])('says a move answered %o, keeps the selection and reads again', async (answer, text) => {
    const cloud = fakeCloud(SEED, 'gm1');
    await moving(cloud);
    vi.spyOn(cloud.homebrew, 'moveItems').mockResolvedValueOnce(answer);
    const read = vi.spyOn(cloud.homebrew, 'load');
    await userEvent.selectOptions(screen.getByLabelText('Источник'), 'Мастерская Ольхи');
    await userEvent.click(go());
    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(read).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Переместить (3)' })).toHaveAttribute(
      'aria-expanded',
      'true'
    );
  });
});

describe('the downloads', () => {
  it('downloads a source, the default source and the ticked items as homebrew files', async () => {
    const image = fakeImage();
    page('gm1', { env: { clock: fixedClock(Date.UTC(2026, 9, 2, 12)), image } });
    await screen.findByText('4 предмета из 100');
    const panel = await sources();
    await userEvent.click(within(panel).getByRole('button', { name: 'Скачать JSON' }));
    await sourceMenu(panel, 'Скачать JSON');
    await items();
    await tickRow('Настой кузнеца');
    await userEvent.click(screen.getByRole('button', { name: 'Скачать JSON (1)' }));
    await waitFor(() => {
      expect(image.downloaded.map((d) => d.filename)).toEqual([
        'Без источника.json',
        'Мастерская Ольхи.json',
        'daggerheart-loot-homebrew-2026-10-02.json'
      ]);
    });
    const one = JSON.parse(await image.downloaded[2]!.blob.text()) as {
      items: { key: string }[];
    };
    expect(one.items.map((i) => i.key)).toEqual(['hb_smithpotionaaaaa']);
  });
});

describe('a rename in the language that names it', () => {
  it('writes an English-only source and section in English in the Russian interface', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    await cloud.homebrew.createBook({
      id: uuid(7500),
      key: 'hb_englishonlyaaaaa',
      content: { en: 'Old Forge', sections: [{ key: 'hb_englishsectaaaaa', en: 'Tongs' }] }
    });
    page('gm1', { cloud });
    const panel = await sources();
    const row = within(panel).getByText('Old Forge').closest('li')!;
    await sourceMenu(row, 'Переименовать');
    const box = within(row).getByRole('textbox');
    await userEvent.clear(box);
    await userEvent.type(box, 'New Forge');
    await userEvent.click(within(row).getByRole('button', { name: 'Сохранить' }));
    await waitFor(async () => {
      const read = await cloud.homebrew.load();
      const b = read.ok ? read.books.find((x) => x.key === 'hb_englishonlyaaaaa') : undefined;
      expect(b?.content).toMatchObject({ en: 'New Forge' });
      expect(b?.content.ru).toBeUndefined();
    });
    const fresh = within(panel).getByText('New Forge').closest('li')!;
    await userEvent.click(within(fresh).getByRole('button', { name: 'Разделы' }));
    const sect = within(fresh).getByText('Tongs').closest('li')!;
    await userEvent.click(within(sect).getByRole('button', { name: 'Переименовать' }));
    const sbox = within(sect).getByRole('textbox');
    await userEvent.clear(sbox);
    await userEvent.type(sbox, 'Pliers');
    await userEvent.click(within(sect).getByRole('button', { name: 'Сохранить' }));
    await waitFor(async () => {
      const read = await cloud.homebrew.load();
      const b = read.ok ? read.books.find((x) => x.key === 'hb_englishonlyaaaaa') : undefined;
      expect(b?.content.sections).toEqual([{ key: 'hb_englishsectaaaaa', en: 'Pliers' }]);
    });
  });
});

/* One field of the Items tab's open filter panel, by the label it starts with. */
function facet(label: string): HTMLElement {
  const found = [...document.querySelectorAll<HTMLElement>('.fcol .frow')].find((f) =>
    f.querySelector('.lbl')?.textContent.startsWith(label)
  );
  if (!found) throw new Error(`No filter row «${label}». The tab draws no filter column.`);
  return found;
}
const facetValues = (label: string): string[] =>
  within(facet(label))
    .getAllByRole('button')
    .map((b) => b.textContent.trim())
    .filter((v) => v !== t.allShort);
const pickIn = (label: string, value: string): Promise<void> =>
  userEvent.click(within(facet(label)).getByRole('button', { name: value }));
const rowNames = (): string[] =>
  [...document.querySelectorAll<HTMLElement>('[data-row]')].map(
    (r) => r.querySelector('.rt')?.textContent.trim() ?? ''
  );
/* The column's «Сбросить». */
const resetColumn = (): Promise<void> =>
  userEvent.click(
    within(document.querySelector('.fcol') as HTMLElement).getByRole('button', {
      name: t.reset
    })
  );
/* The values picked in the column. */
const picks = (): string[] =>
  [...document.querySelectorAll('.fcol .frow [aria-pressed="true"]')]
    .map((p) => p.textContent.trim())
    .filter((v) => v !== t.allShort);
const shownCount = (): string =>
  [...document.querySelectorAll('.tools .count')].map((c) => c.textContent.trim()).join(' ');

describe('the Items tab filter', () => {
  /* gm1 filled to twelve: the axe in «Мастерская Ольхи · Холодное оружие», generated items
     in the source, in its «Пистоли» and in «Без источника», and the seeded three in «Без источника». */
  const twelve = () => page('gm1', { fake: { fillItems: 12 } });

  it('draws no filter at seven items, and the column at eight, with no link', async () => {
    page('gm1', { fake: { fillItems: 7 } });
    await screen.findByText('7 предметов из 7');
    expect(document.querySelector('.fcol')).toBeNull();
    cleanup();
    const { container } = page('gm1', { fake: { fillItems: 8 } });
    await screen.findByText('8 предметов из 8');
    expect(document.querySelector('.fcol')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: t.filterLink })).toBeNull();
    await expectNoA11yViolations(container);
  });

  it('filters by kind, source and the picked source sections, with the offer rule', async () => {
    const { container } = twelve();
    await screen.findByText('12 предметов из 12');
    expect(facetValues(t.kindF)).toEqual([t.fItems, t.fCons, t.fEquip]);
    expect(facetValues(t.source)).toEqual([t.noSource, 'Мастерская Ольхи']);
    expect(facetValues(t.hbSection)).toEqual(['Пистоли', 'Холодное оружие']);
    await expectNoA11yViolations(container);
    await pickIn(t.source, 'Мастерская Ольхи');
    expect(rowNames()).toHaveLength(7);
    expect(shownCount()).toContain('Показано 7 из 12');
    await pickIn(t.hbSection, 'Холодное оружие');
    expect(rowNames()).toHaveLength(1);
    expect(document.querySelector('[data-row]')).toHaveAttribute(
      'data-row',
      'hb_emberaxeaaaaaaaa'
    );
    expect(picks()).toEqual(['Мастерская Ольхи', 'Холодное оружие']);
    /* «Без источника» holds no section: picked, the section leaves force with its row. */
    await pickIn(t.source, 'Мастерская Ольхи');
    await pickIn(t.source, t.noSource);
    expect(picks()).toEqual([t.noSource]);
    expect(() => facet(t.hbSection)).toThrow();
    expect(rowNames()).toHaveLength(5);
    await expectNoA11yViolations(container);
  });

  it('draws «Ничего не найдено» with «Сбросить фильтры» for a pick that draws no row, the count kept', async () => {
    const { container, router } = twelve();
    await screen.findByText('12 предметов из 12');
    await pickIn(t.kindF, t.fEquip);
    await pickIn(t.source, t.noSource);
    const empty = screen.getByText(t.nothing).closest('.empty') as HTMLElement;
    expect(screen.getByText('12 предметов из 12')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: t.pickAll })).toBeNull();
    await expectNoA11yViolations(container);
    await userEvent.click(within(empty).getByRole('button', { name: t.resetFilters }));
    expect(router.hash()).toBe('#/homebrew');
    expect(rowNames()).toHaveLength(12);
    await waitFor(() => {
      expect(document.querySelector('.fcol .frow .chip')).toHaveFocus();
    });
  });

  it('draws «Очистить поиск» for a text that draws no row, and it empties the box and keeps the focus there', async () => {
    const { container } = twelve();
    await screen.findByText('12 предметов из 12');
    const box = screen.getByRole('searchbox', { name: t.hbFindOwn });
    await userEvent.type(box, 'ничего такого');
    const empty = (await screen.findByText(t.nothing)).closest('.empty') as HTMLElement;
    expect(within(empty).queryByRole('button', { name: t.resetFilters })).toBeNull();
    await userEvent.click(within(empty).getByRole('button', { name: t.clearSearch }));
    expect(box).toHaveValue('');
    expect(rowNames()).toHaveLength(12);
    await waitFor(() => {
      expect(box).toHaveFocus();
    });
    await expectNoA11yViolations(container);
  });

  it('drops a tick that a pick hides, and deletes and moves the drawn ticked rows only', async () => {
    const { dialog } = twelve();
    await screen.findByText('12 предметов из 12');
    await tickRow('Кольцо с гравировкой');
    await tickRow('Топор Тлеющих Углей');
    await pickIn(t.source, 'Мастерская Ольхи');
    expect(screen.getByRole('button', { name: 'Удалить (1)' })).toBeInTheDocument();
    await pickIn(t.source, 'Мастерская Ольхи');
    expect(screen.getByRole('checkbox', { name: 'Кольцо с гравировкой' })).not.toBeChecked();
    await pickIn(t.source, 'Мастерская Ольхи');
    await userEvent.click(screen.getByRole('button', { name: 'Переместить (1)' }));
    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: 'Источник' }),
      t.noSource
    );
    await userEvent.click(screen.getByRole('button', { name: 'Переместить' }));
    expect(await screen.findByText('Перемещено предметов: 1')).toBeInTheDocument();
    await resetColumn();
    await tickRow('Кольцо с гравировкой');
    await tickRow('Настой кузнеца');
    await pickIn(t.kindF, t.fCons);
    await userEvent.click(screen.getByRole('button', { name: 'Удалить (1)' }));
    expect(dialog.asked.at(-1)).toMatch(/^Удалить предмет/);
    expect(await screen.findByText('Удалено предметов: 1')).toBeInTheDocument();
    await resetColumn();
    await userEvent.click(screen.getByRole('button', { name: t.selectMode }));
    expect(screen.getByRole('checkbox', { name: 'Кольцо с гравировкой' })).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'Настой кузнеца' })).toBeNull();
  });

  it('starts empty each time the tab opens', async () => {
    const { router } = twelve();
    await screen.findByText('12 предметов из 12');
    await pickIn(t.kindF, t.fEquip);
    expect(picks()).toEqual([t.fEquip]);
    await sources();
    expect(router.hash()).toBe('#/homebrew/sources');
    await items();
    expect(router.hash()).toBe('#/homebrew');
    expect(picks()).toEqual([]);
    expect(rowNames()).toHaveLength(12);
  });

  it('writes a pick into the address in place, the ticks kept', async () => {
    const { container, router } = twelve();
    await screen.findByText('12 предметов из 12');
    await tickRow('Настой кузнеца');
    await pickIn(t.kindF, t.fCons);
    expect(router.hash()).toBe('#/homebrew/f_kind-consumable');
    expect(router.stack).toHaveLength(1);
    expect(screen.getByRole('checkbox', { name: 'Настой кузнеца' })).toBeChecked();
    await pickIn(t.source, t.noSource);
    expect(router.hash()).toBe('#/homebrew/f_kind-consumable.src-hb');
    expect(router.stack).toHaveLength(1);
    await expectNoA11yViolations(container);
  });

  it('draws the picks of a filter address, and «Сбросить» writes the bare address', async () => {
    const { container, router } = page('gm1', {
      fake: { fillItems: 12 },
      route: '#/homebrew/f_src-hb_alderworkshopaaa'
    });
    await screen.findByText('12 предметов из 12');
    expect(picks()).toEqual(['Мастерская Ольхи']);
    expect(rowNames()).toHaveLength(7);
    expect(shownCount()).toContain('Показано 7 из 12');
    /* The filter says the source: a head names the section alone. */
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toContain(
      'Холодное оружие 1'
    );
    await expectNoA11yViolations(container);
    await resetColumn();
    expect(router.hash()).toBe('#/homebrew');
    expect(picks()).toEqual([]);
    expect(rowNames()).toHaveLength(12);
  });

  it('draws no pill and narrows nothing for an address value no row offers; the next pick writes the values in force', async () => {
    const { router } = page('gm1', {
      fake: { fillItems: 12 },
      route: '#/homebrew/f_kind-item.src-hb_otheraccountaaaa'
    });
    await screen.findByText('12 предметов из 12');
    expect(picks()).toEqual([t.fItems]);
    expect(router.hash()).toBe('#/homebrew/f_kind-item.src-hb_otheraccountaaaa');
    expect(rowNames().length).toBeLessThan(12);
    await pickIn(t.source, t.noSource);
    expect(router.hash()).toBe('#/homebrew/f_kind-item.src-hb');
  });

  it('draws the filter and narrows on a filter address with four items, and none without one', async () => {
    const { container } = page('gm1', { route: '#/homebrew/f_src-hb' });
    await screen.findByText('4 предмета из 100');
    expect(picks()).toEqual([t.noSource]);
    expect(rowNames()).toHaveLength(3);
    await expectNoA11yViolations(container);
    /* The column stays after its last pick goes: it holds the focus. */
    await resetColumn();
    expect(rowNames()).toHaveLength(4);
    expect(document.querySelector('.fcol')).toBeInTheDocument();
    cleanup();
    page('gm1');
    await screen.findByText('4 предмета из 100');
    expect(document.querySelector('.fcol')).toBeNull();
    expect(screen.queryByRole('searchbox')).toBeNull();
  });

  it('steps to the bare #/homebrew on «Предметы» with a filter in force', async () => {
    const { router } = page('gm1', {
      fake: { fillItems: 12 },
      route: '#/homebrew/f_kind-equip'
    });
    await screen.findByText('12 предметов из 12');
    await items();
    expect(router.hash()).toBe('#/homebrew');
    expect(picks()).toEqual([]);
    expect(rowNames()).toHaveLength(12);
  });

  it('pins #/homebrew from a filter address and reads it pressed', async () => {
    const storage = memoryStorage();
    const { container } = page('gm1', { route: '#/homebrew/f_kind-item', env: { storage } });
    await screen.findByText('4 предмета из 100');
    await userEvent.click(await pinItem());
    expect(storage.get('dhloot.home.v1')).toBe('#/homebrew');
    expect(await pinItem(t.homeOn)).toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it('writes nothing while the items load or after a failed read, the address kept', async () => {
    /* The boot writes the address it read once (its path form); after the first render the
       page writes nothing: a write here would drop the value no row offers yet. */
    const route = '#/homebrew/f_kind-item';
    const HOMEBREW = '#/homebrew';
    const settle = (): Promise<void> => new Promise((done) => setTimeout(done, 50));
    const loading = fakeCloud(SEED, 'gm1');
    loading.homebrew.load = () => new Promise(() => undefined);
    const slow = memoryRouter(route);
    const slowReplace = vi.spyOn(slow, 'replace');
    page('gm1', { cloud: loading, env: { router: slow } });
    await screen.findByRole('heading', { level: 1, name: t.srcHomebrew });
    const slowCalls = slowReplace.mock.calls.length;
    await settle();
    expect(slowReplace).toHaveBeenCalledTimes(slowCalls);
    expect(slowReplace.mock.calls.map((c) => c[0])).not.toContain(HOMEBREW);
    expect(slow.hash()).toBe(route);
    cleanup();
    const failed = memoryRouter(route);
    const failedReplace = vi.spyOn(failed, 'replace');
    const { container } = page('gm1', {
      cloud: fakeCloud(SEED, 'gm1', { offline: true }),
      env: { router: failed }
    });
    await screen.findByRole('heading', { level: 1, name: t.srcHomebrew });
    const failedCalls = failedReplace.mock.calls.length;
    expect(await screen.findByText(t.hbLoadFailed)).toBeInTheDocument();
    await settle();
    expect(failedReplace).toHaveBeenCalledTimes(failedCalls);
    expect(failedReplace.mock.calls.map((c) => c[0])).not.toContain(HOMEBREW);
    expect(failed.hash()).toBe(route);
    await expectNoA11yViolations(container);
  });

  it('returns a sign-in from a filter address to that address', async () => {
    const app = new AppState(
      fakeEnv({
        cloud: fakeCloud(SEED),
        router: memoryRouter('#/homebrew/f_kind-item.src-hb'),
        storage: memoryStorage()
      })
    );
    app.start();
    await waitFor(() => {
      expect(app.user).toBeNull();
    });
    if (!app.homebrew) throw new Error('The configured build has no homebrew store.');
    const { container } = render(HomebrewPage, {
      app,
      store: app.homebrew,
      tab: 'items',
      openKey: null
    });
    await expectNoA11yViolations(container);
    await userEvent.click(screen.getByRole('button', { name: t.signIn }));
    expect(app.signInFor).toEqual({ hash: '#/homebrew/f_kind-item.src-hb' });
    app.stop();
  });

  it('folds a section row of 22 values after 10', async () => {
    const { container } = page('gm1', { fake: { fillItems: 66, fillSections: 20 } });
    await screen.findByText('66 предметов из 66');
    const fold = within(facet(t.hbSection)).getByRole('button', { name: 'и ещё 12' });
    await userEvent.click(fold);
    expect(fold).toHaveAccessibleName(t.relLess);
    expect(facetValues(t.hbSection)).toHaveLength(23);
    await expectNoA11yViolations(container);
  });
});

describe('the bulk delete status and the focus after a press removes itself', () => {
  it('says the start once, shows the count on screen, and ends with the toast', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const removeMany = cloud.homebrew.removeItems.bind(cloud.homebrew);
    const gates: (() => void)[] = [];
    cloud.homebrew.removeItems = async (ids) => {
      await new Promise<void>((go) => gates.push(go));
      return removeMany(ids);
    };
    page('gm1', { cloud });
    await screen.findByText('4 предмета из 100');
    for (const name of ['Кольцо с гравировкой', 'Настой кузнеца', 'Whispering Cap']) {
      await tickRow(name);
    }
    const region = (): string =>
      [...document.querySelectorAll('.selbarwrap ~ .said[role="status"]')]
        .map((r) => r.textContent.trim())
        .join('|');
    expect(region()).toBe('');
    await userEvent.click(screen.getByRole('button', { name: 'Удалить (3)' }));
    await waitFor(() => {
      expect(region()).toBe('Удаляем предметы (3)...');
    });
    expect(screen.getByRole('checkbox', { name: t.pickAll })).toHaveFocus();
    await vi.waitFor(() => {
      expect(gates).toHaveLength(1);
    });
    gates.shift()?.();
    expect(await screen.findByText('Удалено предметов: 3')).toBeInTheDocument();
    /* A row is left and the bar went with the ticks: focus is on «Выбрать». */
    await waitFor(() => {
      expect(screen.getByRole('button', { name: t.selectMode })).toHaveFocus();
    });
  });

  it('hands focus to #main when the delete leaves no row (rule 20)', async () => {
    const { container } = page();
    await screen.findByText('4 предмета из 100');
    await tickRow(t.pickAll);
    await userEvent.click(screen.getByRole('button', { name: 'Удалить (4)' }));
    expect(await screen.findByText(t.hbEmpty)).toBeInTheDocument();
    await waitFor(() => {
      expect(document.getElementById('main')).toHaveFocus();
    });
    await expectNoA11yViolations(container);
  });

  it('hands focus to «Выбрать» after a move, the mode left', async () => {
    page();
    await screen.findByText('4 предмета из 100');
    await tickRow('Настой кузнеца');
    await userEvent.click(screen.getByRole('button', { name: 'Переместить (1)' }));
    await userEvent.selectOptions(screen.getByLabelText('Источник'), 'Мастерская Ольхи');
    await userEvent.click(screen.getByRole('button', { name: 'Переместить' }));
    expect(await screen.findByText('Перемещено предметов: 1')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: t.selectMode })).toHaveFocus();
    });
  });
});

describe('the page head', () => {
  it('draws the pin and no help on every tab once the page is ready', async () => {
    page();
    await screen.findByText('4 предмета из 100');
    expect(await pinItem()).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(document.querySelector('.helpbtn')).toBeNull();
    for (const open of [sources, sets, rules]) {
      await open();
      expect(headMore()).toBeInTheDocument();
      expect(document.querySelector('.helpbtn')).toBeNull();
    }
  });

  /* A launch page that the visitor cannot use yet would end at a wall at every launch. */
  it.each([
    ['wide', undefined],
    ['narrow', fakeViewport('narrow')]
  ] as const)(
    'draws no pin signed out, loading or on a failed read (%s)',
    async (_, viewport) => {
      const env = viewport ? { viewport } : {};
      const pinNone = (): void => {
        expect(document.querySelector('.page-head .morewrap, .pickrow .morewrap')).toBeNull();
      };
      const out = page(null, { env });
      /* Up to 760 px the plate also says what the page is for. */
      await screen.findByText(viewport ? `${t.hbEmpty} ${t.hbSignIn}` : t.hbSignIn);
      pinNone();
      await expectNoA11yViolations(out.container);
      cleanup();
      const loading = page('gm1', { env, fake: { hold: { own: 'stall' } } });
      await screen.findByRole('heading', { level: 1, name: t.srcHomebrew });
      pinNone();
      await expectNoA11yViolations(loading.container);
      cleanup();
      const failed = page('gm1', { env, cloud: fakeCloud(SEED, 'gm1', { offline: true }) });
      await screen.findByText(t.hbLoadFailed);
      pinNone();
      expect(screen.queryByRole('navigation', { name: t.srcHomebrew })).toBeNull();
      await expectNoA11yViolations(failed.container);
    }
  );

  it('pins #/homebrew from any tab, and a second press unpins it', async () => {
    const { container } = page('gm1', { route: '#/homebrew/sets' });
    await screen.findByRole('navigation', { name: t.srcHomebrew });
    await userEvent.click(await pinItem());
    expect(await screen.findByText(t.homeSet)).toBeInTheDocument();
    await expectNoA11yViolations(container);
    await items();
    await userEvent.click(await pinItem(t.homeOn));
    expect(await pinItem(t.homeHint)).toBeInTheDocument();
  });
});

describe('the focus, the undo, the search and the folds on the homebrew tabs', () => {
  /* gm2's cloud with `n` named sources «Источник 01» ... in creation order. */
  async function withSources(n: number): Promise<ReturnType<typeof fakeCloud>> {
    const cloud = fakeCloud(SEED, 'gm2');
    for (let i = 0; i < n; i++) {
      await cloud.homebrew.createBook({
        id: uuid(7800 + i),
        key: 'hb_src' + BASE32.charAt(i) + 'aaaaaaaaaaaa',
        content: { ru: 'Источник ' + String(i + 1).padStart(2, '0') }
      });
    }
    return cloud;
  }
  const moresOf = (panel: HTMLElement): HTMLElement[] =>
    within(panel).getAllByRole('button', { name: t.moreMenu });

  it("hands focus after a source's delete to the next row's «Ещё», then to «Новый источник»", async () => {
    page('gm2', { cloud: await withSources(2) });
    const panel = await sources();
    await userEvent.click(moresOf(panel)[0] as HTMLElement);
    await userEvent.click(screen.getByRole('menuitem', { name: t.del }));
    await waitFor(() => {
      expect(within(panel).queryByText('Источник 01')).toBeNull();
    });
    await waitFor(() => {
      expect(moresOf(panel)[0]).toHaveFocus();
    });
    await userEvent.click(moresOf(panel)[0] as HTMLElement);
    await userEvent.click(screen.getByRole('menuitem', { name: t.del }));
    await waitFor(() => {
      expect(within(panel).getByRole('button', { name: t.hbNewSource })).toHaveFocus();
    });
  });

  it("hands focus after a section's delete to the next section's «Удалить», then to «Новый раздел»", async () => {
    page();
    const panel = await sources();
    await userEvent.click(within(panel).getByRole('button', { name: t.hbSectionsBtn }));
    const list = (): HTMLElement => document.getElementById('hb-sections-' + ALDER)!;
    await userEvent.click(within(list()).getAllByRole('button', { name: t.del })[0]!);
    await waitFor(() => {
      expect(within(panel).queryByText('Пистоли')).toBeNull();
    });
    await waitFor(() => {
      expect(within(list()).getAllByRole('button', { name: t.del })[0]).toHaveFocus();
    });
    await userEvent.click(within(list()).getAllByRole('button', { name: t.del })[0]!);
    await waitFor(() => {
      expect(within(list()).getByRole('button', { name: t.hbNewSection })).toHaveFocus();
    });
  });

  it('returns the focus to the button that opened a name field, sent or cancelled', async () => {
    page();
    const panel = await sources();
    await userEvent.click(within(panel).getByRole('button', { name: t.hbNewSource }));
    await userEvent.click(within(panel).getByRole('button', { name: t.cancel }));
    await waitFor(() => {
      expect(within(panel).getByRole('button', { name: t.hbNewSource })).toHaveFocus();
    });
    const book = (): HTMLElement => document.getElementById('hb-book-' + ALDER)!;
    const moreOf = (): HTMLElement =>
      within(book().querySelector<HTMLElement>(':scope > .head')!).getByRole('button', {
        name: t.moreMenu
      });
    await userEvent.click(moreOf());
    await userEvent.click(screen.getByRole('menuitem', { name: t.hbRename }));
    await typeInto(t.hbRename, 'Мастерская Ивы');
    await userEvent.keyboard('{Enter}');
    await waitFor(() => {
      expect(moreOf()).toHaveFocus();
    });
    await userEvent.click(within(panel).getByRole('button', { name: t.hbSectionsBtn }));
    await userEvent.click(within(panel).getByRole('button', { name: t.hbNewSection }));
    await userEvent.click(within(panel).getByRole('button', { name: t.cancel }));
    await waitFor(() => {
      expect(within(panel).getByRole('button', { name: t.hbNewSection })).toHaveFocus();
    });
    const sect = document.querySelector<HTMLElement>('[id^="hb-sect-' + ALDER + '-"]')!;
    await userEvent.click(within(sect).getByRole('button', { name: t.hbRename }));
    await userEvent.click(within(panel).getByRole('button', { name: t.cancel }));
    await waitFor(() => {
      expect(
        within(document.getElementById(sect.id)!).getByRole('button', { name: t.hbRename })
      ).toHaveFocus();
    });
  });

  it("hands focus after a card's delete to the next card's «Ещё», then to the create button", async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    await cloud.homebrew.createCard({
      id: uuid(7900),
      key: 'hb_zzzsetaaaaaaaaaa',
      kind: 'set',
      book_id: null,
      content: { ru: 'Яблочный', rud: 'Бонус.' }
    });
    page('gm1', { cloud });
    const panel = await sets();
    await delCard(panel, 0);
    await waitFor(() => {
      expect(within(panel).queryByText('Комплект Ольхи')).toBeNull();
    });
    await waitFor(() => {
      expect(cardMores(panel)[0]).toHaveFocus();
    });
    await delCard(panel, 0);
    await waitFor(() => {
      expect(within(panel).getByRole('button', { name: t.hbNewSet })).toHaveFocus();
    });
  });

  it("hands focus after a card's delete to the next drawn «Ещё» while another card's form is open", async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    for (const [i, ru] of ['Бузинный', 'Вишнёвый', 'Грушевый'].entries()) {
      await cloud.homebrew.createCard({
        id: uuid(7910 + i),
        key: 'hb_set' + BASE32.charAt(i) + 'aaaaaaaaaaaa',
        kind: 'set',
        book_id: null,
        content: { ru, rud: 'Бонус.' }
      });
    }
    page('gm1', { cloud });
    const panel = await sets();
    const rows = [...panel.querySelectorAll<HTMLElement>('.cards > li')].map((li) => li.id);
    expect(rows).toHaveLength(4);
    const row = (n: number): HTMLElement => document.getElementById(rows[n]!)!;
    await userEvent.click(within(row(0)).getByRole('button', { name: t.edit }));
    await delCard(row(1));
    await waitFor(() => {
      expect(document.getElementById(rows[1]!)).toBeNull();
    });
    await waitFor(() => {
      expect(cardMores(row(2))[0]).toHaveFocus();
    });
  });

  it("hands focus after a source's delete to the next drawn «Удалить» while another rename field is open", async () => {
    page('gm2', { cloud: await withSources(4) });
    const panel = await sources();
    const books = [...panel.querySelectorAll<HTMLElement>('ul.books > li.book')].map(
      (li) => li.id
    );
    const book = (n: number): HTMLElement => document.getElementById(books[n]!)!;
    const headOf = (li: HTMLElement): HTMLElement => li.querySelector<HTMLElement>('.head')!;
    await sourceMenu(headOf(book(0)), t.hbRename);
    await sourceMenu(headOf(book(1)), t.del);
    await waitFor(() => {
      expect(document.getElementById(books[1]!)).toBeNull();
    });
    await waitFor(() => {
      expect(within(headOf(book(2))).getByRole('button', { name: t.moreMenu })).toHaveFocus();
    });
  });

  it("hands focus after a section's delete to the next drawn «Удалить» while another rename field is open", async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const sections = ['Альфа', 'Бета', 'Гамма', 'Дельта'].map((ru, i) => ({
      key: 'hb_sect' + BASE32.charAt(i) + 'aaaaaaaaaaa',
      ru
    }));
    await cloud.homebrew.updateBook(ALDER, { ru: 'Мастерская Ольхи', sections }, null);
    page('gm1', { cloud });
    const panel = await sources();
    await userEvent.click(within(panel).getByRole('button', { name: t.hbSectionsBtn }));
    const sect = (n: number): HTMLElement =>
      document.getElementById('hb-sect-' + ALDER + '-' + sections[n]!.key)!;
    await userEvent.click(within(sect(0)).getByRole('button', { name: t.hbRename }));
    await userEvent.click(within(sect(1)).getByRole('button', { name: t.del }));
    await waitFor(() => {
      expect(within(panel).queryByText('Бета')).toBeNull();
    });
    await waitFor(() => {
      expect(within(sect(2)).getByRole('button', { name: t.del })).toHaveFocus();
    });
  });

  it('returns the focus to «Изменить» or the create button when a card form closes', async () => {
    page();
    const panel = await sets();
    await userEvent.click(within(panel).getByRole('button', { name: t.edit }));
    await userEvent.click(within(panel).getByRole('button', { name: t.cancel }));
    await waitFor(() => {
      expect(within(panel).getByRole('button', { name: t.edit })).toHaveFocus();
    });
    await userEvent.click(within(panel).getByRole('button', { name: t.hbNewSet }));
    await userEvent.click(within(panel).getByRole('button', { name: t.cancel }));
    await waitFor(() => {
      expect(within(panel).getByRole('button', { name: t.hbNewSet })).toHaveFocus();
    });
  });

  it('draws no «?» on the card forms, and names the empty choice of «Источник»', async () => {
    const { container } = page();
    const panel = await sets();
    await userEvent.click(within(panel).getByRole('button', { name: t.hbNewSet }));
    expect(panel.querySelector('.helpbtn')).toBeNull();
    expect(within(panel).getByLabelText(t.hbSource)).toHaveDisplayValue(t.noSource);
    expect(panel.textContent).not.toContain('*');
    await expectNoA11yViolations(container);
    const ref = await rules();
    await userEvent.click(within(ref).getByRole('button', { name: t.edit }));
    expect(ref.querySelector('.helpbtn')).toBeNull();
    expect(within(ref).getAllByText(t.hbOptional)).toHaveLength(2);
    expect(within(ref).getByText(t.hbCardSubHint)).toBeInTheDocument();
    expect(t.hbCardSubHint).not.toContain('Необязательно');
  });

  it("toasts «Вернуть» after a member's «Убрать», adds it back, and moves the focus on", async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const held = await cloud.homebrew.load();
    for (const id of [uuid(514), uuid(511)]) {
      const row = held.ok ? held.items.find((i) => i.id === id) : undefined;
      if (!row) throw new Error('The seed has no item ' + id + '. Restore the seed.');
      await cloud.homebrew.updateItem(
        id,
        { content: { ...row.content, set: SET }, book_id: row.book_id },
        null
      );
    }
    const { container } = page('gm1', { cloud });
    const panel = await sets();
    await userEvent.click(within(panel).getByRole('button', { name: 'Комплект Ольхи' }));
    const body = (): HTMLElement => document.getElementById('hb-card-body-' + uuid(521))!;
    const removes = (): HTMLElement[] =>
      within(body()).queryAllByRole('button', { name: /^Убрать: / });
    expect(removes()).toHaveLength(2);
    const first = (removes()[0]!.getAttribute('aria-label') ?? '').replace('Убрать: ', '');
    await userEvent.click(removes()[0]!);
    expect(await screen.findByText('Сохранено: «' + first + '»')).toBeInTheDocument();
    await waitFor(() => {
      expect(removes()).toHaveLength(1);
    });
    await waitFor(() => {
      expect(removes()[0]).toHaveFocus();
    });
    await expectNoA11yViolations(container);
    await userEvent.click(screen.getByRole('button', { name: t.undo }));
    await waitFor(() => {
      expect(removes()).toHaveLength(2);
    });
    await userEvent.click(removes()[1]!);
    await waitFor(() => {
      expect(removes()).toHaveLength(1);
    });
    await waitFor(() => {
      expect(removes()[0]).toHaveFocus();
    });
    await userEvent.click(removes()[0]!);
    await waitFor(() => {
      expect(within(body()).getByRole('combobox', { name: t.hbAddMember })).toHaveFocus();
    });
  });

  it('draws no source search at seven named sources and the box at eight', async () => {
    page('gm2', { cloud: await withSources(7) });
    expect(within(await sources()).queryByRole('searchbox')).toBeNull();
    cleanup();
    page('gm2', { cloud: await withSources(8) });
    const panel = await sources();
    expect(within(panel).getByRole('searchbox')).toHaveAttribute(
      'placeholder',
      'Найти источник'
    );
  });

  it('filters the sources by either language, keeps «Без источника» by its name and an open field, and says «Ничего не найдено»', async () => {
    const cloud = await withSources(15);
    await cloud.homebrew.updateBook(uuid(7800), { ru: 'Источник 01', en: 'Alder Shop' }, null);
    const { container } = page('gm2', { cloud });
    const panel = await sources();
    const box = within(panel).getByRole('searchbox');
    const names = (): string[] =>
      [...panel.querySelectorAll('ul.books > li.book > .head .name')].map((e) => e.textContent);
    await userEvent.type(box, '07');
    expect(names()).toEqual(['Источник 07']);
    expect(within(panel).getByText('15 источников из 20')).toBeInTheDocument();
    await expectNoA11yViolations(container);
    await userEvent.clear(box);
    await userEvent.type(box, 'alder');
    expect(names()).toEqual(['Источник 01']);
    await userEvent.clear(box);
    for (const typed of ['хоум', 'без ист', 'no sou']) {
      await userEvent.type(box, typed);
      expect(names()).toEqual(['Без источника']);
      await userEvent.clear(box);
    }
    await userEvent.clear(box);
    await userEvent.type(box, 'кузня');
    expect(within(panel).getByText(t.nothing)).toBeInTheDocument();
    expect(within(panel).getByText('15 источников из 20')).toBeInTheDocument();
    await userEvent.clear(box);
    const book = document.getElementById('hb-book-' + uuid(7802))!;
    await sourceMenu(book, t.hbRename);
    await userEvent.type(box, 'кузня');
    expect(document.getElementById('hb-book-' + uuid(7802))).not.toBeNull();
    expect(within(panel).queryByText(t.nothing)).toBeNull();
  });

  it('folds the sections past 20 with «и ещё N» and «свернуть»', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const sections = Array.from({ length: 21 }, (_, i) => ({
      key: 'hb_sect' + BASE32.charAt(i) + 'aaaaaaaaaaa',
      ru: 'Раздел ' + String(i + 1).padStart(2, '0')
    }));
    await cloud.homebrew.updateBook(ALDER, { ru: 'Мастерская Ольхи', sections }, null);
    const { container } = page('gm1', { cloud });
    const panel = await sources();
    await userEvent.click(within(panel).getByRole('button', { name: t.hbSectionsBtn }));
    const list = (): HTMLElement => document.getElementById('hb-sections-' + ALDER)!;
    const drawn = (): number => list().querySelectorAll('[id^="hb-sect-"]').length;
    expect(drawn()).toBe(20);
    const fold = within(list()).getByRole('button', { name: 'и ещё 1' });
    expect(within(list()).getByText(t.hbNoSection)).toBeInTheDocument();
    await expectNoA11yViolations(container);
    await userEvent.click(fold);
    expect(drawn()).toBe(21);
    expect(fold).toHaveTextContent('свернуть');
    expect(fold).toHaveFocus();
  });

  it('folds the members past 20 with «и ещё N»', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const held = await cloud.homebrew.load();
    const card = held.ok ? held.cards.find((c) => c.id === uuid(521)) : undefined;
    if (!card) throw new Error('The seed has no set card. Restore the seed.');
    const ids = Array.from({ length: 21 }, (_, i) => 'gone' + String(i + 1).padStart(2, '0'));
    await cloud.homebrew.updateCard(
      card.id,
      { content: { ...card.content, items: ids }, book_id: card.book_id },
      null
    );
    const { container } = page('gm1', { cloud });
    const panel = await sets();
    await userEvent.click(within(panel).getByRole('button', { name: 'Комплект Ольхи' }));
    const body = (): HTMLElement => document.getElementById('hb-card-body-' + uuid(521))!;
    const drawn = (): number => body().querySelectorAll('.members > li').length;
    expect(drawn()).toBe(20);
    const fold = within(body()).getByRole('button', { name: 'и ещё 1' });
    await expectNoA11yViolations(container);
    await userEvent.click(fold);
    expect(drawn()).toBe(21);
    expect(fold).toHaveTextContent('свернуть');
  });
});
