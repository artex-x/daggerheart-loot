/* Accessibility, on states rather than on first paints.
 *
 * The other component tests each end with an axe assertion, and every one of
 * them ran on a screen nobody had pressed anything on - the same blind spot
 * the parity harness (deleted at 23c00a6, R0c, issue 47) had before it compared
 * states. The modal is the sharpest example: a focus trap, `aria-modal`, and
 * a close button, none of which any axe run had ever seen, because opening
 * it takes two presses.
 *
 * This file holds the states reached by pressing, and the guard below, which
 * is what keeps the coverage from quietly lapsing when a component is added. */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App.svelte';
import '../test/pages.js';
import { fakeCloud } from '../ports/fake-cloud.js';
import { SEED, uuid } from '../ports/fake-cloud-seed.js';
import { fakeData, fakeEnv, memoryRouter } from '../ports/index.js';
import type { CloudPort, Env } from '../ports/index.js';
import { expectNoA11yViolations } from '../test/a11y.js';
import { pinItem } from '../test/pageHead.js';
import { listOf, seedWith, TWO_LISTS } from '../test/seed.js';
import type { Loot } from '../lib/data.js';
import type { Record_ } from '../lib/types.js';

/** A list from another player, both notes and a noted entry, behind gm4's GM link
 *  `gm-token-91`. `ci1` and `cc1` are both in this file's own `LOOT` below. */
const NOTED_SHARED = seedWith(
  {
    gm4: [
      {
        id: uuid(901),
        name: 'Тайник',
        note: 'Лавка закрыта до утра',
        hnote: 'Хозяин - контрабандист',
        entries: [
          {
            id: uuid(9011),
            itemKey: 'ci1',
            position: 0,
            note: 'Видно игрокам',
            hnote: 'Подделка'
          },
          { id: uuid(9012), itemKey: 'cc1', position: 1 }
        ],
        createdAgoMs: 4 * 86_400_000,
        editedAgoMs: 2 * 86_400_000
      }
    ]
  },
  [
    {
      id: uuid(913),
      listId: uuid(901),
      audience: 'gm',
      token: 'gm-token-91',
      topicKey: uuid(914)
    }
  ]
);

afterEach(cleanup);

/* jsdom does not implement scrollIntoView - the add-to-list menu's placement
   effect calls it unconditionally once open. */
Element.prototype.scrollIntoView = vi.fn();

const row = (over: Partial<Record_>): Record_ => ({
  id: 'x',
  src: 'wondrous',
  kind: 'item',
  en: 'Thing',
  ende: 'Does a thing.',
  ru: 'Вещь',
  rud: 'Делает что-то.',
  ...over
});

const LOOT: Loot = {
  items: {
    wondrous: [
      row({ id: 'w1', roll: 1, ru: 'Первая вещь' }),
      row({ id: 'w2', kind: 'consumable', roll: 2, ru: 'Вторая вещь' })
    ],
    core_item: [row({ id: 'ci1', src: 'core', roll: 1, ru: 'Предмет корника' })],
    core_consumable: [
      row({ id: 'cc1', src: 'core', kind: 'consumable', roll: 1, ru: 'Расходник корника' })
    ],
    hnf_item: [row({ id: 'hi1', src: 'hnf', roll: 1, ru: 'Предмет H&F' })],
    hnf_consumable: [
      row({ id: 'hc1', src: 'hnf', kind: 'consumable', roll: 1, ru: 'Расходник H&F' })
    ],
    voa: [
      row({ id: 'v1', src: 'voa', tier: 1, ru: 'Реликвия' }),
      row({ id: 'v2', src: 'voa', tier: 1, kind: 'consumable', ru: 'Эликсир' })
    ],
    community: [
      row({ id: 'c1', src: 'community', community: 'Loreborne', community_ru: 'Научное' })
    ]
  },
  /* Two weapons of different tiers, enough for the equipment tables' own
     tier sections and the widest facet panel to both draw. */
  eq: [
    row({
      id: 'q1',
      src: 'core',
      ru: 'Меч',
      eq: { t: 'weapon', tier: 1, cls: 'phy', bu: 1 }
    }),
    row({
      id: 'q2',
      src: 'hnf',
      ru: 'Посох',
      eq: { t: 'weapon', tier: 2, cls: 'mag', bu: 2 }
    })
  ],
  refs: {},
  /* One row per column, which is all the alternate tables need to draw a card
     and a critical-success box. */
  alt: {
    item: { common: { hope: ['ci1'], fear: ['hi1'] } },
    consumable: { common: { hope: ['cc1'], fear: ['hc1'] } }
  }
};

const at = (hash: string, over: Partial<Env> = {}): Env =>
  fakeEnv({ router: memoryRouter(hash), data: fakeData(LOOT), ...over });

/* A RegExp is for a table row: its accessible name is the whole row - name,
   stat line, description and badges - so an exact match would have to spell
   all of that out rather than the one word that identifies it. */
const press = (name: string | RegExp): Promise<void> =>
  userEvent.click(screen.getByRole('button', { name }));

/* Opens «Импорт из файла» and gives the hidden input a file of
   docs/fixtures/import/, as the browser's picker would. */
async function chooseImport(name: string): Promise<void> {
  await userEvent.click(await screen.findByRole('button', { name: 'Импорт из файла' }));
  const input = document.querySelector<HTMLInputElement>('input[type="file"]');
  if (!input) throw new Error('no file input');
  const bytes = readFileSync(
    join(import.meta.dirname, '..', '..', '..', 'docs', 'fixtures', 'import', name)
  );
  Object.defineProperty(input, 'files', {
    value: [new File([new Uint8Array(bytes)], name)],
    configurable: true
  });
  await fireEvent.change(input);
}

/**
 * The states axe is run on, beyond the first paints the other files cover.
 *
 * Each is reached the way a person reaches it. A state that is not here is not
 * checked, so adding a way into a screen means adding it - the same rule
 * `STATES` follows in tests/app/inventory.js.
 */
const STATES: {
  what: string;
  route: string;
  cloud?: () => CloudPort;
  enter?: (() => Promise<void>) | undefined;
}[] = [
  {
    what: 'the record over the page, which has the focus trap',
    route: '#/roll/wondrous',
    enter: () => press(/^Открыть карточку/)
  },
  {
    what: 'the add-to-list menu, with two lists to choose from',
    route: '#/i/ci1',
    cloud: () => fakeCloud(seedWith({ gm4: TWO_LISTS }), 'gm4'),
    enter: async () => {
      await screen.findByRole('button', { name: 'Аккаунт: gm4@example.test' });
      await press('В список');
      await screen.findByRole('button', { name: 'Клад дракона' });
    }
  },
  {
    what: 'the help panel, unfolded',
    route: '#/roll/wondrous',
    enter: () => press('Об этой таблице')
  },
  {
    what: 'the section pinned as the one to open on',
    route: '#/roll/wondrous',
    enter: async () => {
      await userEvent.click(await pinItem());
    }
  },
  {
    what: 'a roll page in English',
    route: '#/roll/wondrous',
    enter: () => press('EN')
  },
  {
    what: 'Core rules with one source switched off, which halves the grid',
    route: '#/roll/std',
    enter: () => press('Hope & Fear')
  },
  {
    what: 'Core rules with the help panel unfolded',
    route: '#/roll/std',
    enter: () => press('Где какая редкость')
  },
  {
    what: 'the alternate tables on a critical success, which raises the box',
    route: '#/roll/alt',
    /* Hope opens on 1 and Fear on 2, so one press puts them level. */
    enter: () => press('Кость Страха: На единицу меньше')
  },
  {
    what: 'the alternate tables with the help panel unfolded',
    route: '#/roll/alt',
    enter: () => press('Об этих таблицах')
  },
  {
    what: 'a division of Vault of Ages that is not a tier',
    route: '#/roll/voa',
    enter: () => userEvent.selectOptions(screen.getByRole('combobox'), 'Артефакты')
  },
  {
    what: 'Vault of Ages in English',
    route: '#/roll/voa',
    enter: () => press('EN')
  },
  {
    what: 'communities in English',
    route: '#/roll/community',
    enter: () => press('EN')
  },
  {
    what: 'the record modal over a table',
    route: '#/tables',
    enter: () => press(/Предмет корника/)
  },
  {
    what: 'the grid view of a table',
    route: '#/tables',
    enter: () => press('Сетка')
  },
  {
    what: 'the table filter column with a value picked',
    route: '#/tables/wondrous',
    enter: () => press('Предметы')
  },
  {
    what: 'the equipment table with its widest column and a bare-number value pressed',
    route: '#/tables/eq_weapon',
    enter: () => press('1')
  },
  {
    what: 'the selection bar with its menu open',
    route: '#/tables',
    cloud: () => fakeCloud(seedWith({ gm4: TWO_LISTS }), 'gm4'),
    /* `press` grips buttons; the row checkbox is reached by role instead -
       it is named after its own record rather than the generic "Выбрано",
       so the first one is found by excluding select-all's own (named
       "Выбрать все (N)" by its wrapping `<label>`). */
    enter: async () => {
      await screen.findByRole('button', { name: 'Аккаунт: gm4@example.test' });
      await press('Выбрать');
      await userEvent.click(
        screen.getAllByRole('checkbox').filter((cb) => !cb.closest('.selall'))[0] as HTMLElement
      );
      await press('В список');
      await screen.findByRole('button', { name: 'Клад дракона' });
    }
  },
  {
    what: 'a list page with a priced, noted entry and the roll panel open',
    route: '#/lists/' + uuid(861),
    cloud: () =>
      fakeCloud(
        seedWith({
          gm4: [
            listOf(861, 'Тайник', [
              {
                key: 'ci1',
                qty: 2,
                gold: 100,
                note: 'Заметка для игроков',
                hnote: 'Только для мастера'
              },
              { key: 'cc1' }
            ])
          ]
        }),
        'gm4'
      ),
    enter: async () => {
      await screen.findByRole('textbox', { name: 'Название списка' });
      await press('Бросить по списку');
    }
  },
  {
    what: "a list page with a row's note box open",
    route: '#/lists/' + uuid(862),
    cloud: () => fakeCloud(seedWith({ gm4: [listOf(862, 'Тайник', [{ key: 'ci1' }])] }), 'gm4'),
    enter: async () => {
      await screen.findByRole('textbox', { name: 'Название списка' });
      await press('Заметка');
    }
  },
  {
    what: 'a list from another player, with both notes and a noted entry',
    route: '#/s/gm-token-91',
    cloud: () => fakeCloud(NOTED_SHARED),
    enter: async () => {
      await screen.findByRole('heading', { level: 1, name: 'Тайник' });
    }
  },
  {
    /* "вещь" is the word this file's own LOOT gives w1 ("Первая вещь") and
       w2 ("Вторая вещь"), so this state carries the rows of one picked kind and the
       count line. */
    what: 'the search page with a query typed and a kind picked',
    route: '#/search',
    enter: async () => {
      await userEvent.type(
        screen.getByRole('searchbox', { name: 'Поиск по названию или описанию...' }),
        'вещь'
      );
      await press('Предметы');
    }
  },
  /* The sheet's layouts are printPage.test.ts's axe cases. */
  {
    what: 'the retired print page',
    route: '#/print/w1-w2'
  },
  {
    what: 'a GM share link with both notes, signed out',
    route: '#/s/gm-token-1',
    cloud: () => fakeCloud(SEED),
    enter: async () => {
      await userEvent.click(await screen.findByRole('button', { name: 'Заметка' }));
      await userEvent.click(screen.getByRole('button', { name: 'Только для мастера' }));
      await screen.findByText('Кузнец торгуется, если назвать имя его брата.');
    }
  },
  {
    what: 'a share link that opens nothing',
    route: '#/s/unknown',
    cloud: () => fakeCloud(SEED),
    enter: async () => {
      await screen.findByRole('heading', { level: 1, name: 'Список больше не доступен' });
    }
  },
  {
    what: 'the account page with the delete confirmation open',
    route: '#/account',
    cloud: () => fakeCloud(SEED, 'gm1'),
    enter: async () => {
      await userEvent.click(await screen.findByRole('button', { name: 'Удалить аккаунт...' }));
      await userEvent.type(screen.getByRole('textbox'), 'удалить');
    }
  },
  {
    what: 'the lists index with two account lists ticked',
    route: '#/lists',
    cloud: () => fakeCloud(SEED, 'gm1'),
    enter: async () => {
      await screen.findByText('Пустой список');
      await userEvent.click(screen.getByRole('button', { name: 'Выбрать' }));
      await userEvent.click(screen.getByRole('checkbox', { name: 'Выбрать: Пустой список' }));
      await userEvent.click(screen.getByRole('checkbox', { name: 'Выбрать: Трофеи' }));
      await screen.findByRole('button', { name: 'Удалить (2)' });
    }
  },
  {
    what: 'the import field with a preview and its report',
    route: '#/lists',
    cloud: () => fakeCloud(SEED, 'gm1'),
    enter: async () => {
      await chooseImport('unknown-id.json');
      await screen.findByText(/Пропущено позиций/);
    }
  },
  {
    what: 'the import field with an error report',
    route: '#/lists',
    cloud: () => fakeCloud(SEED, 'gm1'),
    enter: async () => {
      await chooseImport('errors.json');
      await screen.findByText(
        'В файле ошибки - ничего не импортировано. Исправьте их и выберите файл снова.'
      );
    }
  },
  {
    what: '«Ваши данные» on the account page, ready to download',
    route: '#/account',
    cloud: () => fakeCloud(SEED, 'gm1'),
    enter: async () => {
      await screen.findByRole('heading', { level: 2, name: 'Ваши данные' });
      await vi.waitFor(() => {
        expect(screen.getByRole('button', { name: 'Скачать мои данные (ZIP)' })).toBeEnabled();
      });
    }
  },
  {
    what: '#/homebrew/sources with a source sections open and a new source field',
    route: '#/homebrew/sources',
    cloud: () => fakeCloud(SEED, 'gm1'),
    enter: async () => {
      await userEvent.click(await screen.findByRole('button', { name: 'Разделы' }));
      await userEvent.click(screen.getByRole('button', { name: 'Новый источник' }));
      await screen.findByLabelText('Новый источник');
    }
  },
  {
    what: 'the homebrew editor after a failed save',
    route: '#/homebrew/hb_emberaxeaaaaaaaa',
    cloud: () => fakeCloud(SEED, 'gm1'),
    enter: async () => {
      const bonus = await screen.findByRole('textbox', { name: 'Бонус к урону' });
      await userEvent.clear(bonus);
      await userEvent.type(bonus, 'x');
      await userEvent.click(screen.getByRole('button', { name: 'Сохранить' }));
      await screen.findByText('Не сохранено: исправьте 1 поле.');
    }
  },
  {
    what: 'an account list with its own item and a refused own-item panel open',
    route: '#/lists/00000000-0000-4000-8000-000000000101',
    cloud: () => fakeCloud(SEED, 'gm1'),
    enter: async () => {
      await userEvent.click(
        await screen.findByRole('button', { name: 'Добавить свой предмет' })
      );
      await userEvent.click(screen.getByRole('button', { name: 'Добавить в список' }));
      await screen.findByText('Введите название.');
    }
  },
  {
    what: 'an account list with the own-item row folded after its entries',
    route: '#/lists/00000000-0000-4000-8000-000000000101',
    cloud: () => fakeCloud(SEED, 'gm1'),
    enter: async () => {
      await screen.findByRole('button', { name: 'Добавить свой предмет', expanded: false });
    }
  },
  {
    what: 'an empty account list with the own-item row',
    route: '#/lists/00000000-0000-4000-8000-000000000102',
    cloud: () => fakeCloud(SEED, 'gm1'),
    enter: async () => {
      await screen.findByRole('button', { name: 'Добавить свой предмет', expanded: false });
    }
  },
  {
    what: 'the own-item toast with its «Изменить» link',
    route: '#/lists/00000000-0000-4000-8000-000000000101',
    cloud: () => fakeCloud(SEED, 'gm1'),
    enter: async () => {
      await userEvent.click(
        await screen.findByRole('button', { name: 'Добавить свой предмет' })
      );
      await userEvent.type(screen.getByRole('textbox', { name: 'Название' }), 'Фляга{Enter}');
      await screen.findByRole('link', { name: 'Изменить' });
    }
  },
  {
    what: 'the lists index while the account read is loading',
    route: '#/lists',
    cloud: () => {
      const cloud = fakeCloud(SEED, 'gm1');
      cloud.lists.list = () => new Promise(() => undefined);
      return cloud;
    },
    enter: async () => {
      await screen.findByText('Загружаем...');
    }
  },
  {
    what: 'the lists index after a failed account read, with «Повторить»',
    route: '#/lists',
    cloud: () => {
      const cloud = fakeCloud(SEED, 'gm1');
      cloud.lists.list = () => Promise.resolve({ ok: false });
      return cloud;
    },
    enter: async () => {
      await screen.findByText('Не получилось загрузить списки аккаунта.');
    }
  },
  {
    what: 'an account list page after a failed account read',
    route: '#/lists/00000000-0000-4000-8000-000000000101',
    cloud: () => {
      const cloud = fakeCloud(SEED, 'gm1');
      cloud.lists.list = () => Promise.resolve({ ok: false });
      return cloud;
    },
    enter: async () => {
      await screen.findByRole('heading', { level: 1, name: 'Список не загрузился' });
    }
  },
  {
    what: '#/homebrew after a failed read of the own items',
    route: '#/homebrew',
    cloud: () => {
      const cloud = fakeCloud(SEED, 'gm1');
      cloud.homebrew.load = () => Promise.resolve({ ok: false });
      return cloud;
    },
    enter: async () => {
      await screen.findByText('Не получилось загрузить ваши предметы.');
    }
  },
  {
    what: 'the account menu open over a section, signed in',
    route: '#/roll/std',
    cloud: () => fakeCloud(SEED, 'gm1'),
    enter: async () => {
      await userEvent.click(
        await screen.findByRole('button', { name: 'Аккаунт: gm1@example.test' })
      );
      await screen.findByRole('menu');
    }
  }
];

describe('states reached by pressing something', () => {
  it.each(STATES)('has no axe violations on $what', async ({ route, cloud, enter }) => {
    const { container } = render(App, {
      env: at(route, cloud ? { cloud: cloud() } : {})
    });
    await enter?.();
    await expectNoA11yViolations(container);
  });
});

/**
 * Where each component is rendered under axe.
 *
 * A guard, not documentation: the test below compares this against the files
 * on disk, so a new component fails until somebody says which state exercises
 * it. Coverage already forces a component to be *rendered* by some test; this
 * is what forces it to be rendered while axe is watching, which is a different
 * question and the one that was going unasked. A state of this file is named
 * `a11y.test.ts`.
 */
const COVERED: Record<string, string> = {
  'AccountMenu.svelte': 'the account menu open, in the state above, and accountMenu.test.ts',
  'AccountPage.svelte':
    'accountPage.test.ts in every state, the delete confirmation open and «Ваши данные» above',
  'LazyPage.svelte':
    'lazyPage.test.ts: a page loading, failed and stale, and a list loading and failed',
  'ChunkState.svelte':
    'lazyPage.test.ts, homebrewImportChunk.test.ts and artField.test.ts: a failed and a stale chunk',
  'ConnectPage.svelte':
    'connectPage.test.ts in every state: the card, approving, a failed answer, loading, failed, expired, framed, signed out',
  'ProviderLogo.svelte':
    'accountPage.test.ts and connectPage.test.ts, beside each provider name',
  'SessionLine.svelte':
    "connectPage.test.ts, the consent card's «Аккаунт», and accountPage.test.ts, the unread identities",
  'SignInPanel.svelte': 'accountPage.test.ts and connectPage.test.ts, signed out',
  'Actions.svelte': 'the card actions on every record state above, and record.test.ts',
  'AddToList.svelte': 'a11y.test.ts: the add-to-list menu state above',
  'AddSheet.svelte':
    'addSheet.test.ts with no list chosen, and with a chosen list, both folds open and a held row',
  'ListRows.svelte':
    'listRows.test.ts in each mode, and the add-to-list menu above and the add sheet in addSheet.test.ts',
  'DialogClose.svelte': 'sheet.test.ts and recordHost.test.ts, both dialogs open',
  'ErrorPage.svelte':
    'itemPage.test.ts and record.test.ts, every error state; printPage.test.ts and shell.test.ts, the print, not-found and boundary pages',
  'NoItem.svelte': 'itemPage.test.ts and record.test.ts, the not-found page',
  'NoPage.svelte': 'shell.test.ts, the not-found page of an address with no page',
  'Toast.svelte':
    'the toast the add-to-list press raises, in the state above, and shell.test.ts',
  'DiceBar.svelte': 'the Core rules panel - std.test.ts and the state below',
  'FoldButton.svelte':
    'the source chip fold closed and open in homebrewCatalog.test.ts, and the filter panel state below',
  'CompactRow.svelte':
    'compactRow.test.ts folded and unfolded, listPage.test.ts and sharedListPage.test.ts at the narrow band',
  'ListFind.svelte': 'listFind.test.ts with the sheet closed and open, and both list pages',
  'SelAll.svelte':
    'selectionBar.test.ts in the bar, and above the rows up to 760 px in sharedListPage.test.ts and listPage.test.ts',
  'SelMode.svelte':
    'tables.test.ts, searchPage.test.ts, homebrewPage.test.ts and both list pages',
  'HelpBox.svelte': "a11y.test.ts: PageHead's help panel states above",
  'HomebrewEditor.svelte':
    'homebrewEditor.test.ts in every kind, the problems and the banners; the failed save above',
  'HomebrewBulk.svelte':
    "homebrewBulk.test.ts: the bar's menu and the move sheet up to 760 px; homebrewPage.test.ts: the buttons from 761 px",
  'HomebrewTabs.svelte':
    'homebrewTabs.test.ts: the pills with counts, the picker and its sheet',
  'HomebrewImport.svelte':
    'homebrewImport.test.ts: the panel empty, a preview with every row note, a refused file, the update chosen',
  'HomebrewPage.svelte':
    'homebrewPage.test.ts on each tab, filled, empty and signed out; the Sources tab above',
  'HomebrewSources.svelte':
    'homebrewPage.test.ts, and the Sources tab with the sections and the new source open above',
  'HomebrewCards.svelte':
    'homebrewPage.test.ts on the Sets and Rules tabs: a card closed and open, each card form open, every refusal',
  'CardForm.svelte':
    'homebrewPage.test.ts on the Sets and Rules tabs, and homebrewEditor.test.ts with its inline set and rule card forms',
  'HomebrewRelations.svelte':
    'homebrewEditor.test.ts with the fold «Связи» open for each kind, its problems and its forms',
  'ItemPage.svelte': 'itemPage.test.ts: each state, a reader and the author',
  'ItemPicker.svelte': 'itemPicker.test.ts closed, open and full, and homebrewEditor.test.ts',
  'ArtField.svelte':
    'artField.test.ts with no picture, a saved one, a crop unsaved, the picker open, each refusal and the failed chunk',
  'CropDialog.svelte': 'cropDialog.test.ts decoding, ready and busy',
  'NameField.svelte':
    'the new source field above, and homebrewEditor.test.ts with its inline source',
  'MoreMenu.svelte': 'rollPage.test.ts and rollResult.test.ts with the menu open, and PickRow',
  'PinItem.svelte': 'rollPage.test.ts with «Ещё» open, and tables.test.ts',
  'HelpItem.svelte': 'rollPage.test.ts with «Ещё» open, and tables.test.ts',
  'RollPage.svelte': 'rollPage.test.ts in both bands, with «Настроить» and «Ещё» open',
  'RollResult.svelte': 'rollResult.test.ts closed and with «Ещё» open',
  'RollSelect.svelte': 'rollSelect.test.ts, and the pickers in sections.test.ts',
  'PickRow.svelte': 'record.test.ts on a catalog and an own record, and inside the modal above',
  'QuickItem.svelte': 'quickItem.test.ts, and the refused own-item panel above',
  'FormField.svelte': 'the own-item panel above, and every field of homebrewEditor.test.ts',
  'TextArea.svelte': 'the own-item panel above, and the description in homebrewEditor.test.ts',
  'HelpButton.svelte': "a11y.test.ts: PageHead's help panel states above, closed and open",
  'HitNote.svelte':
    "the list page's priced, noted entry with the roll panel open above, the shared list below, and a formatted note in sharedListPage.test.ts, and the folded and the open long note in hitNote.test.ts",
  'ListPage.svelte': 'listPage.test.ts, and both list-page states below',
  'ListCard.svelte':
    'listsPage.test.ts, its cards with «Ещё», ticked and with the waiting chip',
  'OrGrid.svelte':
    'a11y.test.ts and std.test.ts: the Core rules panel, the only screen with a choice',
  'StdPanel.svelte': 'std.test.ts, and both pressed states below',
  'Button.svelte':
    'the roll button and the card actions, on every roll page; the second set disclosure in homebrewEditor.test.ts',
  'Chip.svelte':
    'the source and kind rows of std.test.ts, the rarity row of alt.test.ts, and chip.test.ts with a count',
  'AltPanel.svelte': 'alt.test.ts, and the critical-success state below',
  'CatalogPanel.svelte':
    'catalogPanel.test.ts: the open «Настроить», the open «Источник» fold, the open «Ещё» and the own-items switch',
  'ImportPanel.svelte':
    'importPanel.test.ts empty, previewed, refused and with errors; the preview and error reports above',
  'ArtWell.svelte':
    'artWell.test.ts with the glyph alone and under a picture, and its callers in record.test.ts, tables.test.ts, listsPage.test.ts and artField.test.ts',
  'Badge.svelte': 'badge.test.ts, record.test.ts, tables.test.ts, and the lists index above',
  'ChipRow.svelte': 'std.test.ts and alt.test.ts: the source, kind and rarity rows',
  'Die.svelte': 'std.test.ts and alt.test.ts: the roll button',
  'Empty.svelte':
    "tables.test.ts's nothing-found plates with the glyph, and the lists index above",
  'FilterPanel.svelte':
    'filterPanel.test.ts as the column and as the sheet, and the filter column states above',
  'SelectionBar.svelte':
    'selectionBar.test.ts with none, some and all ticked, and the selection bar state above',
  'Sheet.svelte':
    'sheet.test.ts open with its head and foot, and the filter and picker sheets in tables.test.ts',
  'TableNav.svelte':
    'tableNav.test.ts: the picker sheet open, the groups and the tabs parts at mid and wide; tables.test.ts',
  'Field.svelte': 'std.test.ts and alt.test.ts: the roll result field and the rows above it',
  'Icon.svelte': 'record.test.ts: the card actions',
  'Crumb.svelte': 'crumb.test.ts, and the editor and print page heads in their own tests',
  'ListsPage.svelte': 'listsPage.test.ts, and the state above',
  'LoadState.svelte':
    'the loading and failed account reads above; homebrewCatalog.test.ts failed, with axe; homebrewPage.test.ts, homebrewEditor.test.ts and record.test.ts loading and failed',
  'NoticeBox.svelte': 'homebrewEditor.test.ts and printPage.test.ts: the clip warnings',
  'StatusRegion.svelte':
    'itemPage.test.ts, sharedListPage.test.ts, listPage.test.ts, requestsPanel.test.ts, homebrewEditor.test.ts, printPage.test.ts and homebrewPage.test.ts, each with axe',
  'CardVector.svelte':
    "printPage.test.ts's axe cases of both layouts and sizes, the 180-weapon sheet, and homebrewPrintPreview.test.ts",
  'NoData.svelte': "record.test.ts's no-data case, and every page test's own",
  'NumberField.svelte': 'std.test.ts and alt.test.ts: the number row',
  'NumRow.svelte': 'std.test.ts and alt.test.ts: the number row; a11y.test.ts, the lists index',
  'PageHead.svelte':
    'pageHead.test.ts with the pills in the row and below it; the heading of every roll page, with both help states above; homebrewPage.test.ts pinned and open',
  'PickerRollPanel.svelte':
    'sections.test.ts: Vault of Ages, communities and the realms, and in English above',
  'PageTitle.svelte':
    "record.test.ts's record and not-found pages, listPage/printPage/sharedListPage.test.ts",
  'Panel.svelte': 'a11y.test.ts: every roll page state above, the lists index and search',
  'PickQty.svelte':
    "the taken-count fields in listPage.test.ts's and sharedListPage.test.ts's own a11y cases",
  'DrawShare.svelte':
    "draws no element: tables.test.ts's and both list pages' states hold the rows it cuts",
  'RecordActions.svelte': 'record.test.ts, and inside the modal above',
  'RecordCard.svelte': 'record.test.ts, and inside the modal above',
  'RecordHost.svelte':
    'a11y.test.ts: the first state above (through RollPanel), and every page test that opens the modal',
  'RecordPane.svelte': 'recordPane.test.ts empty, filled and with «Ещё» open',
  'WalkNav.svelte': 'recordPane.test.ts, in the pane and in the dialog',
  'RecordModal.svelte': 'the first state above, and the tier ladder in record.test.ts',
  'RecordPage.svelte': 'record.test.ts',
  'RequestsPanel.svelte':
    'requestsPanel.test.ts pending, short with and without «Принять доступное», and the fold open',
  'ImportFile.svelte':
    'importPanel.test.ts and homebrewImport.test.ts, the field open with and without a file',
  'ImportFileRow.svelte': 'importFileRow.test.ts, the row with both links',
  'ImportLines.svelte':
    "importPanel.test.ts's grouped report and refusals, and homebrewImport.test.ts's refused file",
  'ResultSaid.svelte': 'resultSaid.test.ts, and every page test with a search box',
  'RollPanel.svelte': 'roll.test.ts, and the pressed states above',
  'PrintCard.svelte': "printPage.test.ts's axe cases of both layouts and sizes",
  'PrintPage.svelte': "printPage.test.ts's axe cases of the sheet and its states",
  'PrintPreview.svelte':
    "homebrewPrintPreview.test.ts's axe cases of the print view and of its clip warning",
  'PrintSwitches.svelte':
    "printPage.test.ts's axe cases of the bar and homebrewPrintPreview.test.ts's print view",
  'Seg.svelte':
    'the frame, on every state here and in shell.test.ts; the tables view switch in tables.test.ts; the print sheet in printPage.test.ts',
  'RowMain.svelte':
    "tables.test.ts's sectioned-body axe check, both list-page states below, and a GM-only row in listPage.test.ts",
  'SearchBox.svelte':
    "the tables toolbar in tables.test.ts, and the search page's own box below",
  'SearchPage.svelte': 'searchPage.test.ts, and the searched state with a kind picked below',
  'SectionHead.svelte':
    "tables.test.ts's sectioned-body axe check; homebrewCatalog.test.ts with no copy button",
  'SelBar.svelte': 'the state above, and tables.test.ts',
  'PickSelect.svelte': 'pickSelect.test.ts as a select and as a button, and the panel open',
  'SourcePicker.svelte':
    "homebrewImport.test.ts's «Куда» rows, and the move panel open in homebrewPage.test.ts",
  'SharedListPage.svelte':
    'sharedListPage.test.ts in both modes, and the shared list and both share links above',
  'SharePanel.svelte': 'sharePanel.test.ts open, with a deleted link, and with a failed read',
  'Marked.svelte': 'searchPage.test.ts and tables.test.ts, the marked rows and tiles',
  'Markup.svelte': 'markup.test.ts: every block, a lead, and markup characters as text',
  'Menu.svelte': 'accountMenu.test.ts with the menu open',
  'MetaToggle.svelte':
    "metaToggle.test.ts closed and open, the owner's list page at the mid band (listPage.test.ts) and the /s/ note toggles (sharedListPage.test.ts)",
  'ModeRow.svelte': 'modeRow.test.ts: the picker and the pills, the sheet closed and open',
  'PickerButton.svelte':
    'modeRow.test.ts, tableNav.test.ts and homebrewTabs.test.ts, the picker closed and its sheet open',
  'PickerRow.svelte':
    'rollPage.test.ts, tables.test.ts and homebrewPage.test.ts, the row with its menu closed and open',
  'SheetLinks.svelte': 'modeRow.test.ts and homebrewTabs.test.ts with the sheet open',
  'MarkupInline.svelte': 'markup.test.ts inside every block, and the record card above',
  'MarkupField.svelte':
    'markupField.test.ts with the toolbar, with «Просмотр» pressed and read-only; homebrewEditor.test.ts and listPage.test.ts with the hint open',
  'SignInPrompt.svelte':
    'signInPrompt.test.ts in its three forms (the page plate, compact, boxed), and inside the add-to-list menu (lists.test.ts)',
  'Shell.svelte': 'shell.test.ts',
  'Switch.svelte':
    'switch.test.ts on and off, and «Свои предметы» on search and the equipment tables (homebrewCatalog.test.ts)',
  'SyncSaid.svelte':
    "listPage.test.ts's save status cases and listsPage.test.ts's «Не сохранено» on the index, each with axe",
  'SyncStatus.svelte':
    "listPage.test.ts's account list sub line and listsPage.test.ts's failed count line, each with axe",
  'TabBar.svelte': 'a11y.test.ts and shell.test.ts: the frame, on every state',
  'TextInput.svelte':
    'the lists index above, and the delete confirmation open above (accountPage.test.ts)',
  'TableLink.svelte': "record.test.ts and itemPage.test.ts: the author's table link",
  'TableRows.svelte':
    "tables.test.ts's sectioned-body axe check, the plain table above, and tableRows.test.ts's long table",
  'TablesPage.svelte': 'tables.test.ts, and the pressed states below',
  'UpdatedLine.svelte':
    'itemPage.test.ts just now, minutes and days, and the share links in sharedListPage.test.ts'
};

/* The sibling tests that never run axe. A new test file runs it, or is named here. */
const NO_AXE = [
  'button.test.ts',
  'homebrewEditor.index.test.ts',
  'homebrewPage.timed.test.ts',
  'importPanel.timed.test.ts',
  'keepRowFocus.test.ts',
  'listPage.timed.test.ts',
  'orGrid.test.ts',
  'overlay.test.ts',
  'stickyTop.test.ts'
];

const TESTS = Object.fromEntries(
  Object.entries(
    import.meta.glob('./*.test.ts', { query: '?raw', import: 'default', eager: true })
  ).map(([path, text]) => [path.replace('./', ''), text])
);

describe('the guard', () => {
  it('has an axe-covered state named for every component', () => {
    /* Vite resolves this at build time, so it needs no filesystem and no guess
       about the working directory - `import.meta.url` is rewritten by the
       transform, and cwd differs between `npm test` and a single-file run. */
    const onDisk = Object.keys(import.meta.glob('./*.svelte'))
      .map((p) => p.replace('./', ''))
      .sort();
    /* Compared as a whole rather than one-way: a component that is deleted has
       to lose its entry too, or the list drifts into fiction. */
    expect(onDisk).toEqual(Object.keys(COVERED).sort());
  });

  it('knows every test file that runs no axe check', () => {
    const without = Object.keys(TESTS)
      .filter((name) => !TESTS[name]?.includes('expectNoA11yViolations('))
      .sort();
    expect(without).toEqual(NO_AXE);
  });

  it('names an existing axe test for each component', () => {
    /* Vite leaves this file out of its own glob. */
    const known = [...Object.keys(TESTS), 'a11y.test.ts'];
    for (const [file, where] of Object.entries(COVERED)) {
      const names = where.match(/[\w.]+\.test\.ts/g) ?? [];
      expect(names.length, file).toBeGreaterThan(0);
      for (const name of names) {
        expect(known, file).toContain(name);
        expect(NO_AXE, file).not.toContain(name);
      }
    }
  });
});
