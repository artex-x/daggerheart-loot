/* The record page, driven through fake ports.
 *
 * A small catalog rather than the real one: five records shaped to cover what
 * the card branches on - a plain item, a consumable, equipment with a stat line,
 * both ends of an upgrade chain, a referenced rulebook card, and a record with
 * no picture. The format the copy buttons produce is held to the live app in
 * lib/share.test.ts; what is checked here is that the buttons reach it, that a
 * refusal is reported rather than swallowed, and that the markup is one a
 * screen reader can follow. */

import { cleanup, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { createRawSnippet, tick } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App.svelte';
import '../test/pages.js';
import RecordCard from './RecordCard.svelte';
import RecordModal from './RecordModal.svelte';
import { fakeCloud } from '../ports/fake-cloud.js';
import { SEED, uuid } from '../ports/fake-cloud-seed.js';
import { AppState } from '../state/app.svelte.js';
import {
  fakeClipboard,
  fakeData,
  fakeEnv,
  fakeImage,
  fakePage,
  fakeShare,
  memoryRouter,
  memoryStorage,
  noData
} from '../ports/index.js';
import type { CloudPort, Env } from '../ports/index.js';
import type { Lang } from '../lib/types.js';
import { expectNoA11yViolations } from '../test/a11y.js';
import { readList } from '../test/accountList.js';
import { listOf, seedWith } from '../test/seed.js';
import { ART_BASE } from '../lib/art.js';
import { buildIndex, type Index, type Loot } from '../lib/data.js';
import { recordOf, withRecords } from '../lib/homebrew.js';
import { ICONS } from '../lib/icons.js';
import { readLoot } from '../test/loot.js';

afterEach(cleanup);

/* jsdom does not implement scrollIntoView - the add-to-list menu's placement
   effect calls it unconditionally once open, which the tier-ladder modal's own
   AddToList control reaches too. */
Element.prototype.scrollIntoView = vi.fn();

const LOOT: Loot = {
  items: {
    core_item: [
      {
        id: 'ci1',
        src: 'core',
        kind: 'item',
        roll: 1,
        en: 'Premium Bedroll',
        ende: 'Clear a Stress.',
        ru: 'Спальный мешок',
        rud: 'Очистите Стресс.',
        img: 'ci1.webp',
        craft: ['cc1']
      },
      {
        id: 'odd',
        src: 'somethingnew',
        kind: 'item',
        en: 'Orphan',
        ende: 'From nowhere.',
        ru: 'Сирота',
        rud: 'Ниоткуда.'
      },
      {
        id: 'ci2',
        src: 'core',
        kind: 'item',
        roll: 2,
        en: 'Chalk',
        ende: 'Draws on stone.',
        ru: 'Мел',
        rud: 'Пишет по камню.',
        refs: ['vicious-entangle']
      }
    ],
    core_consumable: [
      {
        id: 'cc1',
        src: 'core',
        kind: 'consumable',
        roll: 1,
        en: 'Stamina Potion',
        ende: 'Clear 1d4 Stress.',
        ru: 'Зелье выносливости',
        rud: 'Очистите 1d4 Стресса.'
      }
    ],
    /* One community record: the one table sectioned by a value the record
       itself carries besides `other_frames`, so its path completes with the
       community and its badge names the community alone. */
    community: [
      {
        id: 'cm1',
        src: 'community',
        kind: 'item',
        community: 'Highborne',
        community_ru: 'Великородное',
        en: 'Signet',
        ende: 'A mark of blood.',
        ru: 'Перстень',
        rud: 'Знак крови.'
      }
    ],
    /* A campaign-frame equipment record, shaped like the real f33: it used
       to hide its tier and show a full path instead of a
       tag, the same special-casing an otherwise identical `eq` record never
       got. */
    frames: [
      {
        id: 'f1',
        src: 'frame',
        frame: 'beast_feast',
        kind: 'equip',
        en: 'Quilted Clothing',
        ende: 'Flexible: +1 to Evasion',
        ru: 'Стеганая Одежда',
        rud: 'Гибкое: +1 к Уклонению',
        eq: { t: 'armor', tier: 1, as: 3, th: [5, 11], line: '' }
      },
      /* f2/f3: a two-rung upgrade line on frame records, both sharing
         `eq.line`. Dropping RecordCard's `!isFrameRecord(it)` guard turned the
         tier ladder on for every frame record that has one (56 of them in the
         real data) - f1 stands alone (`eq.line: ''`) and cannot prove that;
         these two can. */
      {
        id: 'f2',
        src: 'frame',
        frame: 'beast_feast',
        kind: 'equip',
        en: 'Sharpened Cooking Knife',
        ende: '*Reliable:* +1 to attack rolls',
        ru: 'Наточенный Кухонный Нож',
        rud: '*Надёжное:* +1 к Броскам Атаки',
        eq: {
          t: 'weapon',
          tier: 1,
          cls: 'phy',
          tr: 'finesse',
          rg: 'melee',
          dmg: 'd8+1',
          bu: 1,
          line: 'cookknife'
        }
      },
      {
        id: 'f3',
        src: 'frame',
        frame: 'beast_feast',
        kind: 'equip',
        en: 'Masterwork Cooking Knife',
        ende: 'Reliable: +2 to attack rolls',
        ru: 'Кухонный Нож Мастера',
        rud: 'Надёжное: +2 к Броскам Атаки',
        eq: {
          t: 'weapon',
          tier: 2,
          cls: 'phy',
          tr: 'finesse',
          rg: 'melee',
          dmg: 'd8+3',
          bu: 1,
          line: 'cookknife'
        }
      }
    ],
    /* The marks of Vault of Ages: an artifact and a cursed object. */
    voa: [
      /* An artifact with a stat block, which holds no tier. */
      {
        id: 'voa_a3',
        src: 'voa',
        kind: 'equip',
        voa_section: 'artifact',
        en: 'Oath Blade',
        ende: 'Keeps its word.',
        ru: 'Клинок Клятвы',
        rud: 'Держит слово.',
        eq: {
          t: 'weapon',
          cls: 'phy',
          tr: 'strength',
          rg: 'melee',
          dmg: 'd10+6',
          bu: 2
        }
      },
      {
        id: 'voa_a1',
        src: 'voa',
        kind: 'item',
        voa_section: 'artifact',
        en: 'Sunstone',
        ende: 'Warm to the touch.',
        ru: 'Солнечный камень',
        rud: 'Тёплый на ощупь.'
      },
      {
        id: 'voa_c1',
        src: 'voa',
        kind: 'item',
        voa_section: 'cursed',
        en: 'Blighted Coin',
        ende: 'Whispers at night.',
        ru: 'Проклятая монета',
        rud: 'Шепчет по ночам.'
      }
    ]
  },
  eq: [
    {
      id: 'q1',
      src: 'core',
      kind: 'equip',
      en: 'Broadsword',
      ende: '*Reliable:* +1 to attack rolls',
      ru: 'Палаш',
      rud: '*Надёжное:* +1 к Броскам Атаки',
      eq: {
        t: 'weapon',
        tier: 1,
        cls: 'phy',
        tr: 'agility',
        rg: 'melee',
        dmg: 'd8+3',
        bu: 1,
        line: 'broadsword'
      }
    },
    /* The rest of one upgrade line, which is what the tier ladder is made of.
       Out of tier order on purpose: the ladder sorts them. */
    {
      id: 'q3',
      src: 'core',
      kind: 'equip',
      en: 'Advanced Broadsword',
      ende: 'Reliable: +3 to attack rolls',
      ru: 'Продвинутый Палаш',
      rud: 'Надёжное: +3 к Броскам Атаки',
      eq: {
        t: 'weapon',
        tier: 3,
        cls: 'phy',
        tr: 'agility',
        rg: 'melee',
        dmg: 'd8+9',
        bu: 1,
        line: 'broadsword'
      }
    },
    {
      id: 'q2',
      src: 'core',
      kind: 'equip',
      en: 'Improved Broadsword',
      ende: 'Reliable: +2 to attack rolls',
      ru: 'Улучшенный Палаш',
      rud: 'Надёжное: +2 к Броскам Атаки',
      eq: {
        t: 'weapon',
        tier: 2,
        cls: 'phy',
        tr: 'agility',
        rg: 'melee',
        dmg: 'd8+6',
        bu: 1,
        line: 'broadsword'
      }
    },
    /* A two-member set, off the real Ember/Spark pair (`docs/DECISIONS.md`,
       "Set membership"): two records that name the same `set` key, with no
       craft link between them at all - the set line is its own mechanism. */
    {
      id: 's1',
      src: 'core',
      kind: 'equip',
      en: 'First Blade',
      ende: 'Half of a pair.',
      ru: 'Первый клинок',
      rud: 'Половина пары.',
      set: 'twin-blades',
      eq: { t: 'weapon', tier: 1, cls: 'phy', tr: 'agility', rg: 'melee', dmg: 'd6', bu: 1 }
    },
    {
      id: 's2',
      src: 'core',
      kind: 'equip',
      en: 'Second Blade',
      ende: 'The other half.',
      ru: 'Второй клинок',
      rud: 'Другая половина.',
      set: 'twin-blades',
      eq: { t: 'weapon', tier: 1, cls: 'phy', tr: 'agility', rg: 'melee', dmg: 'd6', bu: 1 }
    }
  ],
  refs: {
    /* Two lines, so the port's `\n` -> real text nodes (not {@html}) has
       something to split. */
    'vicious-entangle': {
      en: 'Vicious Entangle',
      ensub: 'Sage · Level 1 · Spell',
      ende: 'Roots reach out.\nThey grab at ankles.',
      ru: 'Неистовое опутывание',
      rusub: 'Мудрость · Уровень 1 · Заклинание',
      rud: 'Корни вырываются из-под земли.\nОни хватают за лодыжки.',
      url: 'https://ru.daggerheart.su/domain/vicious-entangle'
    }
  },
  sets: {
    'twin-blades': {
      en: 'Twin Edge',
      ru: 'Двойное лезвие',
      ende: 'Both blades strike as one.',
      rud: 'Оба клинка бьют как один.'
    }
  }
};

const at = (id: string, over: Partial<Env> = {}): Env =>
  fakeEnv({ router: memoryRouter(`#/i/${id}`), data: fakeData(LOOT), ...over });

/** The stat block's pairs, in order. */
const statsOf = (c: Element): (string | undefined)[][] =>
  [...c.querySelectorAll('.statb > div')].map((d) => [
    d.querySelector('dt')?.textContent,
    d.querySelector('dd')?.textContent
  ]);

const openMore = async (more = 'Ещё'): Promise<void> => {
  await userEvent.click(await screen.findByRole('button', { name: more }));
};

const pressMore = async (name: string, more = 'Ещё'): Promise<void> => {
  await openMore(more);
  await userEvent.click(await screen.findByRole('menuitem', { name }));
};

describe('the dossier', () => {
  it("draws the name once, as the page's `h1`, the path line under it, and no icon pair", () => {
    const { container } = render(App, { env: at('ci1') });
    const card = container.querySelector('.card.dossier') as HTMLElement;
    expect(card).toHaveClass('full');
    expect(card.querySelector('h1.card-name')).not.toBeNull();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(card.querySelector('h2')).toBeNull();
    expect(card.querySelector('.card-name + .card-sub .subline')).not.toBeNull();
    expect(card.querySelector('.card-acts')).toBeNull();
  });

  it('draws the name as an `h2` in the dialog, with no path line', () => {
    const app = new AppState(at('ci1'));
    app.start();
    const ci1 = app.index?.byId.get('ci1');
    if (!app.index || !ci1) throw new Error('The test data has no ci1.');
    render(RecordModal, { app, index: app.index, it: ci1, onclose: () => {} });
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('heading', { level: 2 })).toHaveClass('card-name');
    expect(within(dialog).queryByRole('heading', { level: 1 })).toBeNull();
    expect(dialog.querySelector('.card-sub')).toBeNull();
    app.stop();
  });

  it('draws the picture as no control on the record page, and a press opens nothing', async () => {
    const { container } = render(App, { env: at('ci1') });
    const media = container.querySelector('.card.dossier .card-media') as HTMLElement;
    expect(media.tagName).toBe('DIV');
    expect(media).not.toHaveAttribute('aria-label');
    expect(media.querySelector('img')).not.toBeNull();
    expect(screen.queryByRole('button', { name: /Страница|Открыть/ })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Открыть страницу' })).toBeNull();
    await userEvent.click(media);
    expect(screen.queryByRole('dialog')).toBeNull();
    await expectNoA11yViolations(container);
  });

  it("links the dialog's picture to the record's page", async () => {
    const app = new AppState(at('ci1'));
    app.start();
    const ci1 = app.index?.byId.get('ci1');
    if (!app.index || !ci1) throw new Error('The test data has no ci1.');
    const { container } = render(RecordModal, {
      app,
      index: app.index,
      it: ci1,
      onclose: () => {}
    });
    const link = within(screen.getByRole('dialog')).getByRole('link', {
      name: 'Открыть страницу'
    });
    expect(link).toHaveClass('card-media');
    expect(link).toHaveAttribute('href', '/i/ci1');
    expect(screen.queryByRole('button', { name: /Страница|Открыть/ })).toBeNull();
    await expectNoA11yViolations(container);
    app.stop();
  });

  it('keeps the labeled row on a face card', () => {
    const app = new AppState(at('ci1'));
    app.start();
    const slot = (html: string) => createRawSnippet(() => ({ render: () => html }));
    const { container } = render(RecordCard, {
      variant: 'face',
      it: app.recordFor('ci1') as NonNullable<ReturnType<AppState['recordFor']>>,
      index: app.index as Index,
      lang: 'ru',
      artBroken: false,
      onartfail: () => undefined,
      actions: slot('<button type="button">b</button>')
    });
    expect(container.querySelector('.card.dossier')).toBeNull();
    expect(container.querySelector('.card-acts')).not.toBeNull();
    app.stop();
  });
});

describe('the roll card face', () => {
  const draw = (variant: 'face') => {
    const app = new AppState(at('ci1'));
    app.start();
    const view = render(RecordCard, {
      variant,
      it: app.recordFor('ci1') as NonNullable<ReturnType<AppState['recordFor']>>,
      index: app.index as Index,
      lang: 'ru',
      artBroken: false,
      onartfail: () => undefined
    });
    const name = view.container.querySelector('.card-name a');
    const media = view.container.querySelector('.card-media');
    const row = view.container.querySelector('.card-acts');
    view.unmount();
    app.stop();
    return { name, media, row };
  };

  it('draws the name as a link to the page', () => {
    const face = draw('face');
    expect(face.name).toHaveAttribute('href', '/i/ci1');
    /* No `onopen`: nothing to open, so the picture is no control. */
    expect(face.media?.tagName).toBe('DIV');
  });

  it('draws no action row without the snippet', () => {
    expect(draw('face').row).toBeNull();
  });
});

describe('a record on its own page', () => {
  it('leads with the name', () => {
    render(App, { env: at('ci1') });
    expect(
      screen.getByRole('heading', { level: 1, name: 'Спальный мешок' })
    ).toBeInTheDocument();
  });

  it('follows the language switch', async () => {
    render(App, { env: at('ci1') });
    await userEvent.click(screen.getByRole('button', { name: 'EN' }));
    expect(
      screen.getByRole('heading', { level: 1, name: 'Premium Bedroll' })
    ).toBeInTheDocument();
  });

  it('puts the stats under the name as labeled pairs, the damage first', () => {
    const { container } = render(App, { env: at('q1') });
    expect(statsOf(container)).toEqual([
      ['Урон', 'd8+3'],
      ['Дистанция', 'Вплотную'],
      ['Характеристика', 'Проворность'],
      ['Хват', 'Одноручное'],
      ['Класс', 'Физическое']
    ]);
    expect(container.querySelector('.statb .main dt')).toHaveTextContent('Урон');
    /* The type word is a badge above the name, not a chip in the stat row -
       the row is values, and saying "primary weapon" twice on one card is one
       time too many. */
    expect(screen.getByText('Основное оружие')).toHaveClass('badge');
  });

  it('gives loot no stat chips at all', () => {
    render(App, { env: at('ci1') });
    expect(screen.queryByText(/Ранг/)).not.toBeInTheDocument();
  });

  it('says whether it is an item or a consumable', () => {
    render(App, { env: at('cc1') });
    expect(screen.getByText('Расходник')).toBeInTheDocument();
  });

  it('links both ways along an upgrade chain', () => {
    render(App, { env: at('ci1') });
    expect(screen.getByRole('link', { name: 'Зелье выносливости' })).toHaveAttribute(
      'href',
      '/i/cc1'
    );

    cleanup();
    render(App, { env: at('cc1') });
    /* The reverse direction is derived, not stored - see buildIndex. */
    expect(screen.getByRole('link', { name: 'Спальный мешок' })).toHaveAttribute(
      'href',
      '/i/ci1'
    );
  });

  it('brings the text of a referenced card, collapsed, one paragraph per source line', () => {
    /* A line of the card's text is its own paragraph (Markup.svelte), drawn as
       text nodes, never injected through {@html}. */
    render(App, { env: at('ci2') });
    const card = screen.getByText('Неистовое опутывание');
    expect(card).toBeInTheDocument();
    expect(card.closest('details')?.open).toBe(false);

    const text = card.closest('details')?.querySelector('.ref-text');
    expect([...(text?.querySelectorAll('p') ?? [])].map((p) => p.textContent)).toEqual([
      'Корни вырываются из-под земли.',
      'Они хватают за лодыжки.'
    ]);
    expect(text?.querySelector('br')).toBeNull();
  });

  it('links a referenced card out to daggerheart.su, subdomain matching the language on screen', async () => {
    render(App, { env: at('ci2') });
    const link = screen.getByRole('link', { name: 'daggerheart.su' });
    expect(link).toHaveAttribute('href', 'https://ru.daggerheart.su/domain/vicious-entangle');
    /* A third-party site: opened in its own tab, and without handing it
       window.opener (app.js's own refHTML markup). Invisible to a pixel diff
       or an accessibility snapshot either way - a golden never reads these
       two attributes - so this is the only place either is pinned. */
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener');
    /* <i class="ref-s">, not <span> - .ref-s sets font-style: normal, so the
       tag itself is invisible to every pixel instrument and, after R0c
       (23c00a6), has no record outside this file and the source. */
    expect(screen.getByText('Мудрость · Уровень 1 · Заклинание').tagName).toBe('I');

    await userEvent.click(screen.getByRole('button', { name: 'EN' }));
    expect(screen.getByRole('link', { name: 'daggerheart.su' })).toHaveAttribute(
      'href',
      'https://en.daggerheart.su/domain/vicious-entangle'
    );
  });

  it('gives a referenced card in the language on screen', async () => {
    render(App, { env: at('ci2') });
    expect(screen.getByText('Мудрость · Уровень 1 · Заклинание')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'EN' }));
    expect(screen.getByText('Sage · Level 1 · Spell')).toBeInTheDocument();
    const text = screen
      .getByText('Sage · Level 1 · Spell')
      .closest('details')
      ?.querySelector('.ref-text');
    expect(text?.textContent).toBe('Roots reach out.They grab at ankles.');
  });

  it('offers no way into a table for a record that is in none', () => {
    /* A source the app does not know has no table to point at, and a link to
       nowhere is worse than no link. */
    render(App, { env: at('odd') });
    expect(screen.queryByRole('link', { name: /показать в таблице/ })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Сирота' })).toBeInTheDocument();
  });

  it('links into the table a record is printed in', () => {
    render(App, { env: at('ci1') });
    expect(screen.getByRole('link', { name: /показать в таблице/ })).toHaveAttribute(
      'href',
      '/tables/core_item/ci1'
    );
  });

  it('shows the kind glyph and no picture for a record with no art', () => {
    const { container } = render(App, { env: at('ci2') });
    expect(container.querySelector('.card-media img')).toBeNull();
    expect(container.querySelector('.card-media svg path')).toHaveAttribute(
      'd',
      ICONS.kindItem.d
    );
  });

  it('falls back to the kind glyph when the file fails to load', async () => {
    /* A picture can go missing between a deploy and a cache. The layout must
       not shift, so the failure lands on the same well with the kind glyph. */
    const { container } = render(App, { env: at('ci1') });
    const img = container.querySelector('img');
    expect(img).toHaveAttribute('src', '/img/ci1.webp');

    img?.dispatchEvent(new Event('error'));
    await Promise.resolve();
    expect(container.querySelector('.card-media img')).toBeNull();
    expect(container.querySelector('.card-media svg path')).toHaveAttribute(
      'd',
      ICONS.kindItem.d
    );
  });

  it('offers no copy-image item for a record with no art at all', async () => {
    /* Ported from tests/noart.js:39. `odd` carries no `img` field at all -
       distinct from ci1's real-load-failure case below, which is a
       different record shape. */
    render(App, { env: at('odd') });
    await openMore();
    expect(
      screen.queryByRole('menuitem', { name: 'Скопировать изображение' })
    ).not.toBeInTheDocument();
  });

  it('drops the copy-image item once the picture fails to load, restoring the live gate', async () => {
    /* RecordActions.svelte used to gate the copy-image item on `it.img`
       alone; the live app gates on hasImage(it) = !!it.img &&
       !brokenArt[it.id]. `ci1` carries an `img` field, so the item starts
       present and only the load failure should take it away. */
    const { container } = render(App, { env: at('ci1') });
    await openMore();
    expect(
      screen.getByRole('menuitem', { name: 'Скопировать изображение' })
    ).toBeInTheDocument();

    container.querySelector('img')?.dispatchEvent(new Event('error'));
    await Promise.resolve();
    expect(
      screen.queryByRole('menuitem', { name: 'Скопировать изображение' })
    ).not.toBeInTheDocument();
  });

  it('remembers a broken image across a navigation away and back', async () => {
    /* Ported from tests/noart.js:80-85. app.artBroken lives on the shared
       AppState, not on RecordCard's own props, so it must outlive the
       record page it was set on. */
    const env = at('ci1');
    const { container } = render(App, { env });
    container.querySelector('img')?.dispatchEvent(new Event('error'));
    await Promise.resolve();
    expect(container.querySelector('.card-media img')).toBeNull();

    env.router.navigate('#/i/cc1', 'ru');
    await tick();
    env.router.navigate('#/i/ci1', 'ru');
    await tick();
    expect(container.querySelector('.card-media img')).toBeNull();
    expect(container.querySelector('.card-media svg')).not.toBeNull();
  });
});

describe('the path at the top of the page, and the tag on the badge', () => {
  it('completes the path with the community, the leaf the table is sectioned by', () => {
    const { container } = render(App, { env: at('cm1') });
    const sub = container.querySelector('p.subline');
    // childNodes[0] is positional on purpose: it isolates the path's own
    // text node from the badges that follow it in the same element.
    expect(sub?.childNodes[0]?.textContent?.trim()).toBe('Предметы сообществ · Великородное');
  });

  it('names the community alone on the badge, with no path in it', () => {
    const app = new AppState(at('cm1'));
    app.start();
    const index = app.index as Index;
    const cm1 = app.recordFor('cm1') as NonNullable<ReturnType<AppState['recordFor']>>;
    render(RecordModal, { app, index, it: cm1, onclose: () => {} });
    expect(screen.getByText('Великородное').closest('.badge')).toHaveClass('src');
    app.stop();
  });

  it('gives the source and the number once on the page: in the path line, not as badges', () => {
    const { container } = render(App, { env: at('ci1') });
    expect(container.querySelector('.card-sub .subline')).toHaveTextContent('Core');
    expect(container.querySelector('.card-meta .badge.src')).toBeNull();
    expect(container.querySelector('.card-meta .badge.num')).toBeNull();
    expect(container.querySelectorAll('.card-meta .badge').length).toBeGreaterThan(0);
  });

  it('keeps the source and the number as badges in the dialog, which has no path line', () => {
    const app = new AppState(at('ci1'));
    app.start();
    const index = app.index as Index;
    const ci1 = app.recordFor('ci1') as NonNullable<ReturnType<AppState['recordFor']>>;
    render(RecordModal, { app, index, it: ci1, onclose: () => {} });
    const meta = document.querySelector('.card-meta') as HTMLElement;
    expect(meta.querySelector('.badge.src')).toHaveTextContent('Core');
    expect(meta.querySelector('.badge.num')).toHaveTextContent('1');
    expect(document.querySelector('.card-sub')).toBeNull();
    app.stop();
  });

  it('carries the artifact word in the path line, not only on a badge', () => {
    const { container } = render(App, { env: at('voa_a1') });
    const sub = container.querySelector('p.subline');
    // childNodes[0] is positional on purpose: it isolates the path's own
    // text node from the badges that follow it in the same element.
    expect(sub?.childNodes[0]?.textContent?.trim()).toBe('Vault of Ages · Артефакт');
  });

  it('carries the cursed-object word in the path line', () => {
    const { container } = render(App, { env: at('voa_c1') });
    const sub = container.querySelector('p.subline');
    // childNodes[0] is positional on purpose: it isolates the path's own
    // text node from the badges that follow it in the same element.
    expect(sub?.childNodes[0]?.textContent?.trim()).toBe('Vault of Ages · Проклятый предмет');
  });

  it('names an artifact weapon an artifact on the badge and the path, not in the stats', async () => {
    const { container } = render(App, { env: at('voa_a3') });
    const sub = container.querySelector('p.subline');
    expect(sub?.childNodes[0]?.textContent?.trim()).toBe('Vault of Ages · Артефакт');
    expect(statsOf(container)[0]).toEqual(['Урон', 'd10+6']);
    expect(container.textContent).not.toContain('Ранг');
    expect(container.querySelector('.badge.tier')).toHaveTextContent('Артефакт');
    await expectNoA11yViolations(container);
  });

  it('prints the tier for campaign-frame equipment, and the frame as a tag', () => {
    const { container } = render(App, { env: at('f1') });
    const sub = container.querySelector('p.subline');
    expect(sub?.childNodes[0]?.textContent?.trim()).toBe(
      'Прочее · Сеттинги · Пир зверей · Ранг 1'
    );
  });

  it('has no axe violations on a community record or a Vault of Ages artifact', async () => {
    const { container, unmount } = render(App, { env: at('cm1') });
    await expectNoA11yViolations(container);
    unmount();

    const voa = render(App, { env: at('voa_a1') });
    await expectNoA11yViolations(voa.container);
  });
});

describe('a link that no longer resolves', () => {
  it('draws the not-found page for an id the data does not know', async () => {
    const { container } = render(App, { env: at('nope') });
    expect(
      screen.getByRole('heading', { level: 1, name: 'Предмета по этому адресу нет' })
    ).toBeInTheDocument();
    expect(container.querySelector('.errtext')?.textContent).toBe(
      'Адрес /i/nope не ведёт ни к одному предмету. Ссылка могла устареть или быть набрана с ошибкой.'
    );
    expect(container.querySelector('.errtext code')).toHaveTextContent('/i/nope');
    expect(container.querySelector('.miss')).toBeNull();
    const find = screen.getByRole('link', { name: 'Найти предмет' });
    expect(find).toHaveAttribute('href', '/search');
    expect(find.className).toContain('primary');
    expect(screen.getByRole('link', { name: 'Открыть таблицы' })).toHaveAttribute(
      'href',
      '/tables'
    );
    await waitFor(() => {
      expect(container.querySelector('.errpage + .said')).toHaveTextContent(
        'Предмета по этому адресу нет'
      );
    });
    await expectNoA11yViolations(container);
  });

  it('says so when the dataset itself did not load', () => {
    /* data.js served as HTML by a broken deploy, or missing from one. */
    render(App, { env: fakeEnv({ router: memoryRouter('#/i/ci1'), data: noData() }) });
    expect(screen.getByText('Данные не загрузились. Обновите страницу.')).toBeInTheDocument();
  });
});

describe('taking a record somewhere else', () => {
  const withClip = (): { env: Env; clip: ReturnType<typeof fakeClipboard> } => {
    const clip = fakeClipboard();
    return { env: at('cc1', { clipboard: clip }), clip };
  };

  it('copies the name with the consumable spelled out', async () => {
    const { env, clip } = withClip();
    render(App, { env });
    await pressMore('Скопировать название');
    expect(clip.last.text).toBe('Зелье выносливости (расходник)');
  });

  it('copies the text in both flavors', async () => {
    const { env, clip } = withClip();
    render(App, { env });
    await pressMore('Скопировать текст');
    expect(clip.last.rich?.plain).toContain('Очистите 1d4 Стресса.');
    expect(clip.last.rich?.html).toContain('<b>Зелье выносливости (расходник)</b>');
  });

  it('copies a link to the stub page, not to the app', async () => {
    const { env, clip } = withClip();
    render(App, { env });
    await pressMore('Скопировать ссылку');
    expect(clip.last.text).toBe('https://example.test/i/cc1');
  });

  it("copies the stub link with the record's card version when the build's map holds it", async () => {
    const clip = fakeClipboard();
    render(App, {
      env: at('cc1', { clipboard: clip, data: fakeData(LOOT, { cc1: 'k3x9a1' }) })
    });
    await pressMore('Скопировать ссылку');
    expect(clip.last.text).toBe('https://example.test/i/cc1?v=k3x9a1');
  });

  it('copies the English stub in English', async () => {
    const clip = fakeClipboard();
    const env = at('cc1', {
      clipboard: clip,
      storage: memoryStorage({ 'dhloot.lang.v1': 'en' }),
      data: fakeData(LOOT, { cc1: 'k3x9a1' })
    });
    const { container } = render(App, { env });
    await pressMore('Copy link', 'More');
    expect(clip.last.text).toBe('https://example.test/i/en/cc1?v=k3x9a1');
    await expectNoA11yViolations(container);
  });

  it('says what happened, in a region a screen reader is told about', async () => {
    const { env } = withClip();
    render(App, { env });
    await pressMore('Скопировать название');
    expect(screen.getByText('Название скопировано')).toBeInTheDocument();
  });

  it('reports a refusal instead of pretending it worked', async () => {
    /* Copying is refused outside a secure context, and a button that lies about
       it leaves somebody pasting nothing into a chat. */
    render(App, { env: at('cc1', { clipboard: fakeClipboard({ fail: true }) }) });
    await pressMore('Скопировать название');
    expect(screen.getByText('Не получилось скопировать')).toBeInTheDocument();
  });

  it('offers the share sheet whether or not the browser has one', async () => {
    /* As the live app did. Where there is no share sheet the link goes to the
       clipboard, which is what the person was reaching for; hiding the
       control would just lose the action. */
    const clip = fakeClipboard();
    render(App, {
      env: at('cc1', { share: fakeShare({ available: false }), clipboard: clip })
    });
    await userEvent.click(screen.getByRole('button', { name: 'Поделиться' }));
    expect(clip.last.text).toBe('https://example.test/i/cc1');
  });

  it('shares the full text, not just the name', async () => {
    const share = fakeShare();
    render(App, { env: at('cc1', { share }) });
    await userEvent.click(screen.getByRole('button', { name: 'Поделиться' }));
    expect(share.last.title).toBe('Зелье выносливости (расходник)');
    expect(share.last.text).toContain('Очистите 1d4 Стресса.');
    expect(share.last.text).not.toBe('Зелье выносливости (расходник)');
  });

  it('ends the shared text with the record link, with a picture or without', async () => {
    const plain = fakeShare();
    render(App, { env: at('cc1', { share: plain }) });
    await userEvent.click(screen.getByRole('button', { name: 'Поделиться' }));
    expect(plain.last.sent?.text?.endsWith('\nhttps://example.test/i/cc1')).toBe(true);
    expect(plain.last.sent?.url).toBe('https://example.test/i/cc1');
    cleanup();
    const art = fakeShare();
    render(App, { env: at('ci1', { share: art }) });
    await userEvent.click(screen.getByRole('button', { name: 'Поделиться' }));
    expect(art.last.sent?.files).toHaveLength(1);
    expect(art.last.sent?.text?.endsWith('\nhttps://example.test/i/ci1')).toBe(true);
    expect(art.last.sent?.url).toBeUndefined();
  });

  it('shares the text and the link without the picture on a desktop', async () => {
    const share = fakeShare({ desktop: true });
    render(App, { env: at('ci1', { share }) });
    await userEvent.click(screen.getByRole('button', { name: 'Поделиться' }));
    expect(share.last.sent?.files).toBeUndefined();
    expect(share.last.sent?.url).toBe('https://example.test/i/ci1');
    await pressMore('Скопировать изображение');
    expect(screen.getByText('Картинка скопирована')).toBeInTheDocument();
  });

  it('attaches no file for a record with no art', async () => {
    const share = fakeShare();
    render(App, { env: at('cc1', { share }) });
    await userEvent.click(screen.getByRole('button', { name: 'Поделиться' }));
    expect(share.last.hasFile).toBe(false);
  });

  it('attaches the picture where there is art', async () => {
    const share = fakeShare();
    render(App, { env: at('ci1', { share }) });
    await userEvent.click(screen.getByRole('button', { name: 'Поделиться' }));
    expect(share.last.hasFile).toBe(true);
    const file = await share.last.file?.();
    expect(file?.name).toBe('Спальный мешок.png');
    expect(file?.type).toBe('image/png');
  });

  it('copies the picture, which the clipboard will only take as a PNG', async () => {
    const clip = fakeClipboard();
    render(App, { env: at('ci1', { clipboard: clip }) });
    await pressMore('Скопировать изображение');
    expect(clip.last.image).toBe(true);
    expect(screen.getByText('Картинка скопирована')).toBeInTheDocument();
  });

  it('falls back to the text when the canvas cannot be read back at all', async () => {
    /* A canvas tainted by a cross-origin picture - `pngOf` itself rejects,
       so there is never a blob to offer the clipboard at all. */
    const clip = fakeClipboard();
    const image = {
      pngOf: () => Promise.reject(new Error('tainted')),
      download: () => Promise.resolve()
    };
    render(App, { env: at('ci1', { clipboard: clip, image }) });
    await pressMore('Скопировать изображение');
    expect(clip.last.image).toBeUndefined();
    expect(clip.last.rich?.plain).toContain('Спальный мешок');
    expect(
      screen.getByText('Успех со Страхом: картинка не прочиталась, скопирован текст')
    ).toBeInTheDocument();
  });

  it('offers a download when the picture exists but the clipboard refuses it', async () => {
    const clip = fakeClipboard({ fail: true });
    const image = fakeImage();
    render(App, { env: at('ci1', { clipboard: clip, image }) });
    await pressMore('Скопировать изображение');
    expect(image.downloaded).toHaveLength(1);
    expect(image.downloaded[0]?.filename).toBe('Спальный мешок.png');
    expect(
      screen.getByText(
        'Успех со Страхом: браузер не дал скопировать картинку, она сохранена файлом'
      )
    ).toBeInTheDocument();
  });

  it('says the picture could not be saved either, distinct from the generic failure', async () => {
    const clip = fakeClipboard({ fail: true });
    const image = fakeImage({ failDownload: true });
    render(App, { env: at('ci1', { clipboard: clip, image }) });
    await pressMore('Скопировать изображение');
    expect(screen.getByText('Не получилось сохранить картинку')).toBeInTheDocument();
    expect(screen.queryByText('Не получилось скопировать')).not.toBeInTheDocument();
  });

  it('says nothing when somebody dismisses their own share sheet', async () => {
    /* Changing your mind is not an error, and reporting it would be nagging. */
    render(App, { env: at('cc1', { share: fakeShare({ result: 'dismissed' }) }) });
    await userEvent.click(screen.getByRole('button', { name: 'Поделиться' }));
    expect(screen.queryByText('Не получилось скопировать')).not.toBeInTheDocument();
    expect(screen.queryByText('Ссылка скопирована')).not.toBeInTheDocument();
  });

  it('falls back to the clipboard when the share sheet fails', async () => {
    const clip = fakeClipboard();
    render(App, {
      env: at('cc1', { share: fakeShare({ result: 'failed' }), clipboard: clip })
    });
    await userEvent.click(screen.getByRole('button', { name: 'Поделиться' }));
    expect(clip.last.text).toBe('https://example.test/i/cc1');
  });

  it('keeps the stub link of a catalog record in a build with a preview host', async () => {
    const clip = fakeClipboard();
    const share = fakeShare();
    render(App, {
      env: at('cc1', { clipboard: clip, share, preview: 'https://daggerheart-loot.pages.dev' })
    });
    await pressMore('Скопировать ссылку');
    expect(clip.last.text).toBe('https://example.test/i/cc1');
    await userEvent.click(screen.getByRole('button', { name: 'Поделиться' }));
    expect(share.last.url).toBe('https://example.test/i/cc1');
  });
});

describe('the tier ladder', () => {
  it('offers every rung of the upgrade line, in tier order', () => {
    /* Improved, Advanced and Legendary are the same weapon at four tiers, and
       the card is where a person moves between them. The fixture stores them
       out of order to prove the ladder does the sorting. */
    render(App, { env: at('q1') });
    const steps = screen.getByText('Ранг').parentElement;
    expect(steps?.textContent.replace('Ранг', '').trim()).toBe('123');
  });

  it('marks the rung you are on rather than offering it', () => {
    render(App, { env: at('q1') });
    expect(screen.getByText('1', { selector: '.step' })).toHaveAttribute(
      'aria-current',
      'true'
    );
    expect(screen.queryByRole('button', { name: 'Палаш' })).not.toBeInTheDocument();
  });

  it('names each rung by the weapon it leads to, not by its number', () => {
    /* The digit alone tells a screen reader nothing about where it goes. */
    render(App, { env: at('q1') });
    expect(screen.getByRole('button', { name: 'Улучшенный Палаш' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Продвинутый Палаш' })).toBeInTheDocument();
  });

  it('opens the rung over the page rather than navigating to it', async () => {
    /* The live app answers with the modal, which keeps the page you came from
       underneath - and the ladder inside the modal keeps working. */
    render(App, { env: at('q1') });
    await userEvent.click(screen.getByRole('button', { name: 'Улучшенный Палаш' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Улучшенный Палаш')).toBeInTheDocument();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Продвинутый Палаш' }));
    expect(
      within(screen.getByRole('dialog')).getByText('Продвинутый Палаш')
    ).toBeInTheDocument();
    /* The pressed rung left the card: the focus stays in the dialog. */
    await waitFor(() => {
      expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true);
    });
  });

  it('draws no ladder for a piece that stands alone', () => {
    /* A line of one is not a ladder, and neither is a loot record. */
    render(App, { env: at('ci1') });
    expect(screen.queryByText('Ранг')).not.toBeInTheDocument();
  });

  it('draws the ladder on a frame record now that the guard is dropped, tier words and all', async () => {
    /* RecordCard once suppressed the ladder for every frame
       record (`!isFrameRecord(it)`, once at `RecordCard.svelte:177`). f1
       stands alone (`eq.line: ''`) and cannot prove the guard's removal; f2
       and f3 share one, so this is a frame record's own page showing both a
       ladder and the tier word in its path line, which real frame records with a
       line (`f37`-`f44` and 54 others) now get too. */
    const { container } = render(App, { env: at('f2') });
    const steps = screen.getByText('Ранг').parentElement;
    expect(steps?.textContent.replace('Ранг', '').trim()).toBe('12');
    expect(container.querySelector('p.subline')).toHaveTextContent('Ранг 1');
    expect(screen.getByRole('button', { name: 'Кухонный Нож Мастера' })).toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it('folds a menu left open when the modal closes by its own button', async () => {
    /* Without `app.menuFor = ''` on every close path, the card's add-to-list
       menu, left open when a modal closes, is still `open` the next time the
       same record's modal is shown - `aria-expanded="true"`, menu drawn. */
    render(App, { env: at('q1', { cloud: fakeCloud(SEED) }) });
    await userEvent.click(screen.getByRole('button', { name: 'Улучшенный Палаш' }));
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'В список' })
    );
    expect(screen.getByRole('button', { name: 'Новый список' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Закрыть' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Улучшенный Палаш' }));
    const reopened = screen.getByRole('dialog');
    expect(within(reopened).getByRole('button', { name: 'В список' })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
    expect(screen.queryByRole('button', { name: 'Новый список' })).not.toBeInTheDocument();
  });

  it('folds the same menu when the modal closes through the backdrop', async () => {
    render(App, { env: at('q1', { cloud: fakeCloud(SEED) }) });
    await userEvent.click(screen.getByRole('button', { name: 'Улучшенный Палаш' }));
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'В список' })
    );
    expect(screen.getByRole('button', { name: 'Новый список' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('dialog'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Улучшенный Палаш' }));
    const reopened = screen.getByRole('dialog');
    expect(within(reopened).getByRole('button', { name: 'В список' })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
  });

  it('closes on a real navigation, but a filter pick or a list mutation would not (RecordHost)', async () => {
    /* RecordHost's close-on-navigation effect is shared
       by all eight pages now, pinned here on the one it came from.
       app.navigations bumps on go() and on an external hash change only
       (app.svelte.ts:312,460) - replace() never touches it, so a filter
       pick or a list mutation (both replace()-shaped address rewrites) must
       leave the modal open; only a real navigation like this one closes it. */
    const router = memoryRouter('#/i/q1');
    render(App, { env: at('q1', { router }) });
    await userEvent.click(screen.getByRole('button', { name: 'Улучшенный Палаш' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    router.navigate('#/i/ci1');
    await tick();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('returns the focus to «Новый список» after «Отмена» of the sign-in prompt in the menu', async () => {
    render(App, { env: at('q1', { cloud: fakeCloud(SEED) }) });
    await userEvent.click(screen.getByRole('button', { name: 'В список' }));
    await userEvent.click(screen.getByRole('button', { name: 'Новый список' }));
    await userEvent.click(screen.getByRole('button', { name: 'Отмена' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Новый список' })).toHaveFocus();
    });
  });

  it('closes the add-to-list menu on Escape and returns focus to its toggle, leaving the modal open', async () => {
    render(App, { env: at('q1', { cloud: fakeCloud(SEED) }) });
    await userEvent.click(screen.getByRole('button', { name: 'Улучшенный Палаш' }));
    const toggle = within(screen.getByRole('dialog')).getByRole('button', {
      name: 'В список'
    });
    await userEvent.click(toggle);
    expect(screen.getByRole('button', { name: 'Новый список' })).toBeInTheDocument();

    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('button', { name: 'Новый список' })).not.toBeInTheDocument();
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveFocus();
    /* Only the menu closed - a second, unclaimed Escape is what closes the
       modal, the native <dialog> behavior this must not fight. */
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});

describe('the undo toast while the record dialog is open', () => {
  /* A modal dialog makes everything outside it inert, so the toast an action
     inside it raises is drawn inside it (docs/DECISIONS.md, 2026-09-24). */
  const inList = () => {
    const cloud = fakeCloud(seedWith({ gm4: [listOf(851, 'Клад', [{ key: 'q2' }])] }), 'gm4');
    const page = fakePage();
    return { env: at('q1', { cloud, page }), cloud, page };
  };
  const removeFromList = async (): Promise<HTMLElement> => {
    await screen.findByRole('button', { name: 'Аккаунт: gm4@example.test' });
    await userEvent.click(screen.getByRole('button', { name: 'Улучшенный Палаш' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: /^В список/ }));
    await userEvent.click(await within(dialog).findByRole('button', { name: 'Клад' }));
    return dialog;
  };
  const stored = async (x: {
    cloud: CloudPort;
    page: { fireHidden(): void };
  }): Promise<string[]> => (await readList(x.cloud, x.page, uuid(851)))?.ids ?? [];

  it('draws the undo toast inside the open dialog, focused, and runs the undo', async () => {
    const held = inList();
    render(App, { env: held.env });
    const dialog = await removeFromList();
    expect(await stored(held)).toEqual([]);

    const status = within(dialog).getByRole('status');
    const undo = within(status).getByRole('button', { name: 'Вернуть' });
    expect(undo).toHaveFocus();
    /* Both regions carry a role before any text (the live region exists first); one holds text. */
    const shown = [...document.querySelectorAll('.toast[role]')].filter(
      (el) => el.textContent.trim() !== ''
    );
    expect(shown).toHaveLength(1);
    await expectNoA11yViolations(dialog);

    await userEvent.click(undo);
    expect(await stored(held)).toEqual(['q2']);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it("returns focus to the dialog's close button when the element it came from is gone", async () => {
    render(App, { env: inList().env });
    const dialog = await removeFromList();
    const undo = within(dialog).getByRole('button', { name: 'Вернуть' });
    await vi.waitFor(() => {
      expect(undo).toHaveFocus();
    });
    within(dialog).getByRole('button', { name: 'Клад' }).remove();

    await userEvent.click(undo);
    await vi.waitFor(() => {
      expect(within(dialog).getByRole('button', { name: 'Закрыть' })).toHaveFocus();
    });
    await expectNoA11yViolations(document.body);
  });

  it("hands the toast to the page's own copy when the dialog closes", async () => {
    render(App, { env: inList().env });
    const dialog = await removeFromList();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Закрыть' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    const undo = screen.getByRole('button', { name: 'Вернуть' });
    expect(undo.closest('dialog')).toBeNull();
    await vi.waitFor(() => {
      expect(undo).toHaveFocus();
    });
    expect(document.querySelectorAll('.toast[role]')).toHaveLength(1);
    await expectNoA11yViolations(document.body);
  });
});

describe('a craft chain that runs through the record', () => {
  /* Frostwyrd (Awakened) from the real data: made from Dormant, upgrades to
     Exalted, and a named weapon rather than a rung of a tier ladder. */
  const REAL = readLoot();
  const awakened = (): Env =>
    fakeEnv({ router: memoryRouter('#/i/dve25'), data: fakeData(REAL) });

  it('draws where it came from before where it goes, each with its own arrow, the unique badge, and no ladder', async () => {
    const { container } = render(App, { env: awakened() });
    const into = screen.getByText('Улучшается до').parentElement;
    const from = screen.getByText('Получается из').parentElement;
    expect(into).not.toBeNull();
    expect(from).not.toBeNull();
    if (!into || !from) return;
    expect(from.compareDocumentPosition(into) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const fromPath = from.querySelector('svg path')?.getAttribute('d');
    const intoPath = into.querySelector('svg path')?.getAttribute('d');
    expect(fromPath).toBeTruthy();
    expect(intoPath).toBeTruthy();
    expect(fromPath).not.toBe(intoPath);
    expect(within(into).getByRole('link', { name: 'Фроствирд (Возвышенный)' })).toHaveAttribute(
      'href',
      '/i/dve26'
    );
    expect(within(from).getByRole('link', { name: 'Фроствирд (Дремлющий)' })).toHaveAttribute(
      'href',
      '/i/dve24'
    );
    expect(screen.getByText('Уникальное')).toBeInTheDocument();
    expect(container.querySelector('.step')).toBeNull();
    await expectNoA11yViolations(container);
  });

  it('draws two targets comma-joined in one line, in the order craft lists them', async () => {
    const two: Loot = {
      ...LOOT,
      items: {
        ...LOOT.items,
        core_item: (LOOT.items['core_item'] ?? []).map((r) =>
          r.id === 'ci1' ? { ...r, craft: ['ci2', 'cc1'] } : r
        )
      }
    };
    const { container } = render(App, {
      env: fakeEnv({ router: memoryRouter('#/i/ci1'), data: fakeData(two) })
    });
    const into = screen.getByText('Улучшается до').parentElement;
    expect(into).not.toBeNull();
    if (!into) return;
    expect(
      within(into)
        .getAllByRole('link')
        .map((a) => a.getAttribute('href'))
    ).toEqual(['/i/ci2', '/i/cc1']);
    expect(into).toHaveTextContent('Улучшается до Мел, Зелье выносливости');
    await expectNoA11yViolations(container);
  });
});

describe('a feature an item grants an adversary', () => {
  /* Nightshroud from the real data: its text stops where the book's does, and
     Slow travels as a folded referenced card (I18N.md, "Rules"). */
  const REAL = readLoot();
  const nightshroud = (): Env =>
    fakeEnv({ router: memoryRouter('#/i/dve66'), data: fakeData(REAL) });

  it('draws Slow as a folded referenced card that links to the page that prints it', async () => {
    const { container } = render(App, { env: nightshroud() });
    expect(container.querySelector('.card-desc')?.textContent).not.toContain(
      'Медленный - Пассивный'
    );
    const summary = screen.getByText('Медленный', { selector: '.ref-n' }).closest('summary');
    expect(summary).not.toBeNull();
    if (!summary) return;
    expect(summary).toHaveTextContent(
      'Огромная Зелёная Слизь · Свойство противника · Пассивное'
    );
    const details = summary.closest('details');
    expect(details).not.toBeNull();
    if (!details) return;
    expect(details.open).toBe(false);
    expect(details.querySelector('a')).toHaveAttribute(
      'href',
      'https://ru.daggerheart.su/adversary/huge-green-ooze'
    );
    await expectNoA11yViolations(container);
    await userEvent.click(summary);
    expect(details.open).toBe(true);
    await expectNoA11yViolations(container);
  });
});

describe("a supplement's rule card", () => {
  /* The Deed from the real data: its rule card lives on the product page, not on
     daggerheart.su, so the link keeps its address in both languages and reads the host. */
  const REAL = readLoot();

  it('links to the product page by its host, in both languages', async () => {
    const { container } = render(App, {
      env: fakeEnv({ router: memoryRouter('#/i/lr6'), data: fakeData(REAL) })
    });
    expect(container.textContent).toContain('The Last Round Table');
    const summary = screen
      .getByText('Купчая на Последний Круглый Стол: Настроение таверны', { selector: '.ref-n' })
      .closest('summary');
    if (!summary) throw new Error('no rule card summary');
    await userEvent.click(summary);
    const details = summary.closest('details') as HTMLElement;
    const link = within(details).getByRole('link', { name: 'heartofdaggers.com' });
    expect(link).toHaveAttribute(
      'href',
      'https://heartofdaggers.com/products/the-last-round-table/'
    );
    expect(link).toHaveAttribute('rel', 'noopener');
    expect(within(details).queryByRole('link', { name: 'daggerheart.su' })).toBeNull();
    await expectNoA11yViolations(container);
    await userEvent.click(screen.getByRole('button', { name: 'EN' }));
    expect(screen.getByRole('link', { name: 'heartofdaggers.com' })).toHaveAttribute(
      'href',
      'https://heartofdaggers.com/products/the-last-round-table/'
    );
  });

  it('names the volume and the tier of a Pistolheart rung, which has no roll, in the path line', () => {
    const { container } = render(App, {
      env: fakeEnv({ router: memoryRouter('#/i/ph38'), data: fakeData(REAL) })
    });
    expect(container.textContent).toContain('Pistolheart · Том 2 · Ранг 2');
    expect(container.textContent).not.toContain('· номер');
  });

  it('names the volume and the roll of a Pistolheart line head in the path line', () => {
    const { container } = render(App, {
      env: fakeEnv({ router: memoryRouter('#/i/ph37'), data: fakeData(REAL) })
    });
    expect(container.textContent).toContain('Pistolheart · Том 2 · № 10');
  });
});

describe('a consumable artifact', () => {
  /* Narvik Contract from the real data: the book prints it among the
     artifacts, so its section names it, with its roll inside that section. */
  it('names the Artifacts section and its roll in the path line', async () => {
    const REAL = readLoot();
    const { container } = render(App, {
      env: fakeEnv({ router: memoryRouter('#/i/voa4_a2'), data: fakeData(REAL) })
    });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Контракт Нарвиков');
    expect(container.textContent).toContain('Vault of Ages · Артефакт · № 8');
    expect(container.textContent).not.toContain('Ранг');
    await expectNoA11yViolations(container);
  });
});

describe('the set line', () => {
  it('lists every member, the one you are on inert and the rest linked', () => {
    render(App, { env: at('s1') });
    const line = screen.getByText('Комплект').parentElement;
    expect(line).not.toBeNull();
    if (!line) return;
    const own = within(line).getByText('Первый клинок');
    expect(own.tagName).toBe('SPAN');
    expect(own).toHaveAttribute('aria-current', 'true');
    expect(within(line).getByRole('link', { name: 'Второй клинок' })).toHaveAttribute(
      'href',
      '/i/s2'
    );
    /* Svelte's whitespace collapsing at a tag boundary can eat the space
       after the comma, so the test reads the whole line's text. */
    expect(line.textContent.replace(/\s+/g, ' ').trim()).toBe(
      'Комплект Первый клинок, Второй клинок'
    );
  });

  it('reads the same set from the other half, itself inert this time', () => {
    /* Membership is symmetric: opening Spark's own page marks Spark inert and
       links back to Ember, the same pair read from its other end. */
    render(App, { env: at('s2') });
    const line = screen.getByText('Комплект').parentElement;
    expect(line).not.toBeNull();
    if (!line) return;
    expect(within(line).getByText('Второй клинок')).toHaveAttribute('aria-current', 'true');
    expect(within(line).getByRole('link', { name: 'Первый клинок' })).toHaveAttribute(
      'href',
      '/i/s1'
    );
  });

  it("draws the set's shared bonus under the set line on both members", () => {
    for (const id of ['s1', 's2']) {
      render(App, { env: at(id) });
      const label = screen.getByText('Двойное лезвие:');
      /* The set name leads the bonus as a feature name: bold italic. */
      expect(label.tagName).toBe('I');
      expect(label.parentElement?.tagName).toBe('B');
      const line = label.closest('.set-bonus');
      expect(line?.previousElementSibling?.textContent).toContain('Комплект');
      expect(line?.textContent.replace(/\s+/g, ' ').trim()).toBe(
        'Двойное лезвие: Оба клинка бьют как один.'
      );
      cleanup();
    }
  });

  it('draws the set name in bold italic in English too', async () => {
    const { container } = render(App, {
      env: at('s1', { storage: memoryStorage({ 'dhloot.lang.v1': 'en' }) })
    });
    const label = screen.getByText('Twin Edge:');
    expect(label.tagName).toBe('I');
    expect(label.parentElement?.tagName).toBe('B');
    await expectNoA11yViolations(container);
  });

  it('draws no set line for a record outside any set', () => {
    render(App, { env: at('q1') });
    expect(screen.queryByText('Комплект')).not.toBeInTheDocument();
  });

  it('draws the real Ember and Spark bonus on Ember', async () => {
    const REAL = readLoot();
    const { container } = render(App, {
      env: fakeEnv({ router: memoryRouter('#/i/dve19'), data: fakeData(REAL) })
    });
    expect(screen.getByText('Пылающие близнецы:')).toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it('has no axe violations with the set line on the page', async () => {
    const { container } = render(App, { env: at('s1') });
    await expectNoA11yViolations(container);
  });
});

describe('accessibility', () => {
  it('has no axe violations on a record with everything on it', async () => {
    const { container } = render(App, { env: at('ci1') });
    await expectNoA11yViolations(container);
  });

  it('has no axe violations on a referenced card', async () => {
    const { container } = render(App, { env: at('ci2') });
    await expectNoA11yViolations(container);
  });

  it('has no axe violations with the tier ladder and the card it opens', async () => {
    const { container } = render(App, { env: at('q1') });
    await expectNoA11yViolations(container);
    await userEvent.click(screen.getByRole('button', { name: 'Улучшенный Палаш' }));
    await expectNoA11yViolations(container);
  });

  it('has no axe violations when the link does not resolve', async () => {
    const { container } = render(App, { env: at('no-such-id') });
    await expectNoA11yViolations(container);
  });
});

describe('an own homebrew item', () => {
  const AXE = 'hb_emberaxeaaaaaaaa';
  const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
  const own = (over: Partial<Env> = {}, as: 'gm1' | 'gm2' | null = 'gm1'): Env =>
    at(AXE, {
      cloud: as === null ? fakeCloud(SEED) : fakeCloud(SEED, as),
      storage: memoryStorage(),
      ...over
    });

  it('draws the path, the link to its table row, «Изменить» and a link to its item address', async () => {
    const { container } = render(App, { env: own() });
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Топор Тлеющих Углей' })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Хоумбрю · Мастерская Ольхи · Холодное оружие · Ранг 2/)
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'показать в таблице' })).toHaveAttribute(
      'href',
      '/tables/homebrew/' + AXE
    );
    expect(screen.getByRole('link', { name: 'Изменить' })).toHaveAttribute(
      'href',
      '/homebrew/' + AXE
    );
    await openMore();
    expect(screen.getByRole('menuitem', { name: 'Скопировать ссылку' })).toBeInTheDocument();
    /* The seeded axe carries the catalog picture ci1.webp. */
    expect(
      screen.getByRole('menuitem', { name: 'Скопировать изображение' })
    ).toBeInTheDocument();
    expect(container.querySelector('.subline')).toHaveTextContent('Мастерская Ольхи');
    await expectNoA11yViolations(container);
  });

  it("draws an own picture's 640 px file, reports a failed load, then draws the placeholder", () => {
    const img = `p/${'c'.repeat(32)}.jpg`;
    const it = recordOf(
      'hb_lanternaaaaaaaaa',
      { kind: 'item', ru: 'Фонарь' },
      null,
      [],
      'id',
      img
    );
    const failed = vi.fn();
    const props = {
      it,
      index: buildIndex({ items: {} }),
      lang: 'ru' as const,
      onopen: () => {}
    };
    const drawn = render(RecordCard, {
      props: { ...props, artBroken: false, onartfail: failed }
    });
    const pic = drawn.container.querySelector('.card-media img');
    expect(pic?.getAttribute('src')).toBe(ART_BASE + img);
    pic?.dispatchEvent(new Event('error'));
    expect(failed).toHaveBeenCalledWith('hb_lanternaaaaaaaaa');
    drawn.unmount();
    const broken = render(RecordCard, {
      props: { ...props, artBroken: true, onartfail: failed }
    });
    expect(broken.container.querySelector('.card-media img')).toBeNull();
  });

  it('marks a text written in the other language only, on both card variants', async () => {
    const index = buildIndex({ items: {} });
    const cap = recordOf(
      'hb_capaaaaaaaaaaaaa',
      { kind: 'item', en: 'Cap', ende: 'Hear.' },
      null
    );
    for (const variant of ['full', 'face'] as const) {
      const view = render(RecordCard, {
        props: { it: cap, index, lang: 'ru', variant, artBroken: false, onartfail: () => {} }
      });
      const line = screen.getByText('Текст только на английском');
      expect(line.nextElementSibling).toHaveClass('card-desc');
      expect(line.nextElementSibling).toHaveAttribute('lang', 'en');
      await expectNoA11yViolations(view.container);
      view.unmount();
    }
    const ru = recordOf(
      'hb_potionaaaaaaaaaa',
      { kind: 'item', ru: 'Зелье', rud: 'Лечит.' },
      null
    );
    render(RecordCard, {
      props: { it: ru, index, lang: 'en', artBroken: false, onartfail: () => {} }
    });
    expect(screen.getByText('Text in Russian only')).toBeInTheDocument();
    cleanup();
    /* The language on screen, both languages, and a catalog record draw no line. */
    const both = recordOf(
      'hb_bothaaaaaaaaaaaa',
      { kind: 'item', ru: 'Р', en: 'E', rud: 'Лечит.', ende: 'Heals.' },
      null
    );
    for (const [it, lang] of [
      [cap, 'en'],
      [both, 'ru'],
      [{ ...cap, src: 'core' }, 'ru']
    ] as const) {
      const view = render(RecordCard, {
        props: { it, index, lang, artBroken: false, onartfail: () => {} }
      });
      expect(view.container.querySelector('.text-lang')).toBeNull();
      expect(view.container.querySelector('.card-desc')).not.toHaveAttribute('lang');
      view.unmount();
    }
  });

  it('links its own set and rule card to their tabs on its page and in the modal of a set member', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const held = await cloud.homebrew.load();
    const row = (id: string) => (held.ok ? held.items.find((i) => i.id === id) : undefined);
    const axe = row(uuid(511));
    const ring = row(uuid(514));
    if (!axe || !ring) throw new Error('The seed has no axe or ring.');
    const SET = 'hb_aldersetaaaaaaaa';
    await cloud.homebrew.updateItem(
      axe.id,
      {
        content: { ...axe.content, set: SET, refs: ['hb_alderrulecardaaa'] },
        book_id: axe.book_id
      },
      null
    );
    await cloud.homebrew.updateItem(
      ring.id,
      { content: { ...ring.content, set: SET }, book_id: null },
      null
    );
    const { container } = render(App, { env: own({ cloud }) });
    expect(await screen.findByRole('link', { name: 'Комплект Ольхи' })).toHaveAttribute(
      'href',
      '/homebrew/sets/' + SET
    );
    expect(screen.getByRole('link', { name: 'Открыть в «Хоумбрю»' })).toHaveAttribute(
      'href',
      '/homebrew/rules/hb_alderrulecardaaa'
    );
    await expectNoA11yViolations(container);
  });

  it('links the own set in the record modal only for an own item read as own', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const held = await cloud.homebrew.load();
    const SET = 'hb_aldersetaaaaaaaa';
    for (const id of [uuid(511), uuid(514)]) {
      const r = held.ok ? held.items.find((i) => i.id === id) : undefined;
      if (!r) throw new Error('The seed has no axe or ring.');
      await cloud.homebrew.updateItem(
        r.id,
        { content: { ...r.content, set: SET }, book_id: r.book_id },
        null
      );
    }
    const app = new AppState(own({ cloud }));
    app.start();
    await waitFor(() => {
      expect(app.homebrew?.status).toBe('ready');
      expect(app.index?.byId.has('hb_engravedringaaaa')).toBe(true);
    });
    const index = app.index!;
    const ring = index.byId.get('hb_engravedringaaaa')!;
    const view = render(RecordModal, { app, index, it: ring, onclose: () => {} });
    expect(screen.getByRole('link', { name: 'Комплект Ольхи' })).toHaveAttribute(
      'href',
      '/homebrew/sets/' + SET
    );
    view.unmount();
    render(RecordModal, {
      app,
      index,
      it: { ...ring, hid: uuid(9999) } as typeof ring,
      onclose: () => {}
    });
    expect(screen.queryByRole('link', { name: 'Комплект Ольхи' })).toBeNull();
    app.stop();
  });

  it('sends its item address, and with no share sheet copies that address', async () => {
    /* The item's path on the app's own origin, versioned by its card. */
    const ITEM_URL =
      /^https:\/\/example\.test\/h\/00000000-0000-4000-8000-000000000511\?v=[0-9a-z]+$/;
    const share = fakeShare();
    render(App, { env: own({ share }) });
    await userEvent.click(await screen.findByRole('button', { name: 'Поделиться' }));
    expect(share.last.url).toMatch(ITEM_URL);
    expect(share.last.text).toContain('Топор Тлеющих Углей');
    cleanup();
    const clip = fakeClipboard();
    render(App, { env: own({ share: fakeShare({ available: false }), clipboard: clip }) });
    await userEvent.click(await screen.findByRole('button', { name: 'Поделиться' }));
    expect(clip.last.text).toMatch(ITEM_URL);
  });

  it('sends the site address for an item with no address of its own', async () => {
    const share = fakeShare();
    const app = new AppState(own({ share }));
    app.start();
    await waitFor(() => {
      expect(app.index?.byId.has('hb_engravedringaaaa')).toBe(true);
    });
    const index = app.index!;
    const ring = index.byId.get('hb_engravedringaaaa')!;
    const unlinked = { ...ring, hid: undefined } as typeof ring;
    render(RecordModal, { app, index, it: unlinked, onclose: () => {} });
    await userEvent.click(screen.getByRole('button', { name: 'Поделиться' }));
    expect(share.last.url).toBe('https://example.test/');
    expect(share.last.sent?.text?.endsWith('\nhttps://example.test/')).toBe(true);
    app.stop();
  });

  it("hands out the preview link with the record's version from «Поделиться» and the link item", async () => {
    const ORIGIN = 'https://daggerheart-loot.pages.dev';
    const LINK = new RegExp(
      '^' +
        ORIGIN.replace(/\./g, '\\.') +
        '/h/00000000-0000-4000-8000-000000000511\\?v=[0-9a-z]+$'
    );
    const share = fakeShare();
    const clip = fakeClipboard();
    render(App, { env: own({ share, clipboard: clip, preview: ORIGIN }) });
    await userEvent.click(await screen.findByRole('button', { name: 'Поделиться' }));
    expect(share.last.url).toMatch(LINK);
    await pressMore('Скопировать ссылку');
    expect(clip.last.text).toBe(share.last.url);
    expect(screen.getByText('Ссылка скопирована')).toBeInTheDocument();
  });

  it('draws «Загружаем...» until the session and the items are known', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    let answer: (() => void) | null = null;
    const session = cloud.auth.session.bind(cloud.auth);
    cloud.auth.session = () =>
      new Promise((resolve) => {
        answer = () => {
          void session().then(resolve);
        };
      });
    cloud.auth.onChange = () => () => {};
    render(App, { env: at(AXE, { cloud, storage: memoryStorage() }) });
    expect(screen.getByText('Загружаем...')).toBeInTheDocument();
    expect(screen.queryByText('Предмета по этому адресу нет')).toBeNull();
    (answer as unknown as () => void)();
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Топор Тлеющих Углей' })
    ).toBeInTheDocument();
  });

  it('draws a failed read of the own items under a heading, no not-found page, and reads again', async () => {
    const cloud = fakeCloud(SEED, 'gm1', { offline: true });
    render(App, { env: at(AXE, { cloud, storage: memoryStorage() }) });
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Не получилось загрузить ваши предметы'
      })
    ).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Не получилось загрузить ваши предметы.'
    );
    expect(screen.getByRole('button', { name: 'Повторить' }).className).toContain('primary');
    expect(screen.queryByText('Предмета по этому адресу нет')).toBeNull();
    cloud.setOffline(false);
    await userEvent.click(screen.getByRole('button', { name: 'Повторить' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Топор Тлеющих Углей' })
    ).toBeInTheDocument();
  });

  it('draws the not-found page for another account and signed out', async () => {
    render(App, { env: own({}, 'gm2') });
    await flush();
    expect(await screen.findByText('Предмета по этому адресу нет')).toBeInTheDocument();
    cleanup();
    render(App, { env: own({}, null) });
    expect(await screen.findByText('Предмета по этому адресу нет')).toBeInTheDocument();
    cleanup();
    render(App, { env: at(AXE) });
    expect(screen.getByText('Предмета по этому адресу нет')).toBeInTheDocument();
  });

  it('puts the item into a list as a link from «В список»', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const page = fakePage();
    const { container } = render(App, { env: own({ cloud, page }) });
    await userEvent.click(await screen.findByRole('button', { name: 'В список' }));
    await expectNoA11yViolations(container);
    await userEvent.click(await screen.findByRole('button', { name: 'Пустой список' }));
    expect(await screen.findByText('Добавлено в «Пустой список»')).toBeInTheDocument();
    page.fireHidden();
    await waitFor(async () => {
      const read = await cloud.lists.list();
      const empty = read.ok ? read.lists.find((l) => l.id === uuid(102)) : undefined;
      expect(empty?.list_entries).toEqual([
        expect.objectContaining({ item_key: AXE, source: 'homebrew', hb_item: uuid(511) })
      ]);
    });
  });

  it('offers «Изменить» in the record modal, and not on a catalog record', async () => {
    const app = new AppState(own());
    app.start();
    await flush();
    const index = app.index;
    const axe = index?.byId.get(AXE);
    if (!index || !axe) throw new Error('The seed has no axe. Restore the seed.');
    render(RecordModal, { app, index, it: axe, onclose: () => {} });
    expect(screen.getByRole('link', { name: 'Изменить' })).toHaveAttribute(
      'href',
      '/homebrew/' + AXE
    );
    cleanup();
    const ci1 = index.byId.get('ci1');
    if (!ci1) throw new Error('The test data has no ci1.');
    render(RecordModal, { app, index, it: ci1, onclose: () => {} });
    expect(screen.queryByRole('link', { name: 'Изменить' })).toBeNull();
    app.stop();
  });

  it('gives the focus to the close button when the record modal opens', async () => {
    const app = new AppState(own());
    app.start();
    await flush();
    const index = app.index;
    const ci1 = index?.byId.get('ci1');
    if (!index || !ci1) throw new Error('The test data has no ci1.');
    const { container } = render(RecordModal, { app, index, it: ci1, onclose: () => {} });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Закрыть' }));
    await expectNoA11yViolations(container);
    app.stop();
  });

  it('links an own rule card to its address as written, with the host as the text, and draws no link for an empty one', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const bare = 'hb_nourlcardaaaaaaa';
    await cloud.homebrew.createCard({
      id: uuid(7040),
      key: bare,
      kind: 'ref',
      book_id: null,
      content: { ru: 'Без ссылки', rud: 'Текст без адреса.' }
    });
    const held = await cloud.homebrew.load();
    const axe = held.ok ? held.items.find((i) => i.key === AXE) : undefined;
    if (!axe) throw new Error('The seed has no axe. Restore the seed.');
    const content = { ...axe.content, refs: ['hb_alderrulecardaaa', bare] };
    await cloud.homebrew.updateItem(axe.id, { content, book_id: axe.book_id }, null);
    const { container } = render(App, { env: own({ cloud }) });
    const linked = (await screen.findByText('Клеймо Ольхи')).closest('details') as HTMLElement;
    expect(within(linked).getByRole('link', { name: 'example.test' })).toHaveAttribute(
      'href',
      'https://example.test/alder-brand'
    );
    expect(within(linked).queryByRole('link', { name: 'daggerheart.su' })).toBeNull();
    const plain = screen.getByText('Без ссылки').closest('details') as HTMLElement;
    expect(within(plain).getByText('Текст без адреса.')).toBeInTheDocument();
    /* No address link; only the author's link to the card's tab. */
    expect(
      within(plain)
        .getAllByRole('link')
        .map((a) => a.getAttribute('href'))
    ).toEqual(['/homebrew/rules/' + bare]);
    await expectNoA11yViolations(container);
  });
});

describe("the author's own relations on a catalog card", () => {
  /* The real catalog with gm3's 34 seeded items: 15 made from ci1, 15 in q1's line and
     4 in saints-ensemble (docs/specs/FEATURES.md, "Records"). */
  const REAL = readLoot();
  const catalog = buildIndex(REAL);
  const gm3 = SEED.homebrew.gm3.items.map((i) => recordOf(i.key, i.content, null));
  const index = withRecords(catalog, gm3, []);
  const LONG =
    'Спальный мешок долгой дороги через перевал, болота, пустоши и старый лес, где ночуют лишь те, кто не боится шорохов ночи';

  const card = (id: string, ix: Index = index, lang: 'ru' | 'en' = 'ru') => {
    const it = ix.byId.get(id);
    if (!it) throw new Error(`The index lacks ${id}. Seed or name a record it holds`);
    return render(RecordCard, {
      props: { it, index: ix, lang, artBroken: false, onartfail: () => {}, onopen: () => {} }
    });
  };
  const lineOf = (container: HTMLElement, label: string): HTMLElement => {
    const p = [...container.querySelectorAll('.craft p')].find(
      (e) => e.querySelector('.craft-l')?.textContent === label
    );
    if (!(p instanceof HTMLElement)) throw new Error(`The card draws no «${label}» line`);
    return p;
  };
  const linkNames = (el: HTMLElement): string[] =>
    within(el)
      .queryAllByRole('link')
      .map((a) => a.textContent);
  const rungs = (container: HTMLElement): string[] =>
    [...container.querySelectorAll('.steps .step')].map((e) => e.textContent);

  it('marks each homebrew upgrade with the badge and folds those past the third behind «и ещё 12»', async () => {
    const { container } = card('ci1');
    const into = lineOf(container, 'Улучшается до');
    expect(linkNames(into)).toEqual(['Мешок спокойных снов', 'Спальный мешок дозорного', LONG]);
    expect(into.querySelectorAll('.badge.hb')).toHaveLength(3);
    expect(into.querySelector('.badge.hb')).toHaveTextContent('Хоумбрю');
    expect(into).not.toHaveTextContent('(HB)');
    const more = within(into).getByRole('button', { name: 'и ещё 12' });
    expect(more).toHaveAttribute('aria-expanded', 'false');
    await expectNoA11yViolations(container);
  });

  it('opens the fold to every name and «свернуть», keeps the focus on the button, and closes it again', async () => {
    const { container } = card('ci1');
    const into = lineOf(container, 'Улучшается до');
    await userEvent.click(within(into).getByRole('button', { name: 'и ещё 12' }));
    const less = within(into).getByRole('button', { name: 'свернуть' });
    expect(less).toHaveAttribute('aria-expanded', 'true');
    expect(document.activeElement).toBe(less);
    const names = linkNames(into);
    expect(names).toHaveLength(15);
    expect(into.querySelectorAll('.badge.hb')).toHaveLength(15);
    await expectNoA11yViolations(container);
    await userEvent.click(less);
    expect(linkNames(into)).toHaveLength(3);
    expect(within(into).getByRole('button', { name: 'и ещё 12' })).toBe(document.activeElement);
  });

  it('draws a homebrew rung as «2 HB», titled and named «<name> (HB)», with the ordinary rung class', async () => {
    const { container } = card('q1');
    await userEvent.click(screen.getByRole('button', { name: 'и ещё 12' }));
    const rung = screen.getByRole('button', { name: 'Учебный палаш 4 (HB)' });
    expect(rung).toHaveTextContent(/^2 HB$/);
    expect(rung).toHaveAttribute('title', 'Учебный палаш 4 (HB)');
    expect([...rung.classList].filter((c) => !c.startsWith('svelte-'))).toEqual(['step']);
    expect(rung.getAttribute('style')).toBeNull();
    await expectNoA11yViolations(container);
  });

  it('folds a ladder of nineteen rungs to the catalog rungs, the current one and three homebrew rungs', async () => {
    const { container } = card('q1');
    expect(rungs(container)).toEqual(['1', '1 HB', '1 HB', '1 HB', '2', '3', '4']);
    await userEvent.click(screen.getByRole('button', { name: 'и ещё 12' }));
    expect(rungs(container)).toHaveLength(19);
    cleanup();
    /* An own rung's card keeps itself among the first three own rungs. */
    const own = card('hb_broadswordiaaaaa').container;
    expect(rungs(own)).toEqual(['1', '1 HB', '1 HB', '1 HB', '2', '3', '3 HB', '4']);
    expect(own.querySelector('.step.on')).toHaveTextContent(/^3 HB$/);
    await expectNoA11yViolations(own);
  });

  it('draws an own rung with no tier last, as «-», reached by its name', async () => {
    const line = 'hb_ownlineaaaaaaaaa';
    const rung = (key: string, ru: string, tier?: 2) =>
      recordOf(
        key,
        {
          kind: 'equip',
          ru,
          eq: { t: 'armor', ...(tier ? { tier } : {}), as: 1, th: [1, 2], line }
        },
        null
      );
    const ix = withRecords(
      catalog,
      [rung('hb_ownnotieraaaaaaa', 'Кираса без ранга'), rung(line, 'Кираса', 2)],
      []
    );
    const { container } = card(line, ix);
    expect(rungs(container)).toEqual(['2 HB', '- HB']);
    expect(screen.getByRole('button', { name: 'Кираса без ранга (HB)' })).toBeInTheDocument();
    await expectNoA11yViolations(container);
    cleanup();
    expect(rungs(card('hb_ownnotieraaaaaaa', ix).container)).toEqual(['2 HB', '- HB']);
  });

  it('folds the set line after three homebrew members and keeps the bonus', async () => {
    const { container } = card('voa4_t3d');
    const set = lineOf(container, 'Комплект');
    expect(set.textContent.replace(/\s+/g, ' ').trim()).toBe(
      'Комплект Святой Щит, Святой Клинок, Святое Облачение, Святой Венец Хоумбрю, Святой Пояс Хоумбрю, Святые Перчатки Хоумбрю и ещё 1'
    );
    /* A catalog member draws no badge. */
    expect(set.querySelectorAll('.badge.hb')).toHaveLength(3);
    expect(within(set).getByText('Святой Щит')).toHaveAttribute('aria-current', 'true');
    expect(screen.getByText('Убранство Святого:')).toBeInTheDocument();
    await expectNoA11yViolations(container);
    cleanup();
    const own = lineOf(card('hb_saintpiececaaaaa').container, 'Комплект');
    expect(own.querySelector('[aria-current="true"]')).toHaveTextContent(/^Святой Венец$/);
  });

  it('starts closed for another record drawn in the same card', async () => {
    const q38 = index.byId.get('q38');
    if (!q38) throw new Error('The catalog lacks q38');
    const { container, rerender } = card('q1');
    await userEvent.click(screen.getByRole('button', { name: 'и ещё 12' }));
    expect(rungs(container)).toHaveLength(19);
    await rerender({ it: q38 });
    expect(rungs(container)).toHaveLength(7);
    expect(screen.getByRole('button', { name: 'и ещё 12' })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
    await expectNoA11yViolations(container);
  });

  it("draws a frozen copy's own rung and the bonus of the set card it carries, with no set line", async () => {
    const copy = recordOf(
      'hb_frozencopyaaaaa',
      {
        kind: 'equip',
        ru: 'Чужой палаш',
        en: 'Borrowed Broadsword',
        set: 'hb_ownsetaaaaaaaaaa',
        eq: {
          t: 'weapon',
          tier: 2,
          cls: 'phy',
          tr: 'agility',
          rg: 'melee',
          dmg: 'd8',
          dt: 'phy',
          bu: 1,
          line: 'q1'
        }
      },
      null,
      [
        {
          key: 'hb_ownsetaaaaaaaaaa',
          kind: 'set',
          ru: 'Чужой комплект',
          en: 'Borrowed Set',
          rud: 'Бонус.',
          ende: 'A bonus.'
        }
      ]
    );
    const ix = withRecords(catalog, [], [copy]);
    const { container } = card(copy.id, ix);
    expect(rungs(container)).toEqual(['1', '2', '2 HB', '3', '4']);
    expect(container.querySelector('.step.on')).toHaveTextContent(/^2 HB$/);
    expect(screen.getByText('Чужой комплект:')).toBeInTheDocument();
    expect(container.querySelector('.craft-l')).toBeNull();
    await expectNoA11yViolations(container);
  });

  it("links the author's own set and rule card to their tabs, and nothing for a reader or a catalog card", async () => {
    const own = recordOf(
      'hb_managedaxeaaaaaa',
      {
        kind: 'item',
        ru: 'Свой топор',
        set: 'hb_ownsetaaaaaaaaaa',
        refs: ['hb_ownrulecardaaaaa', 'slow']
      },
      null,
      [
        { key: 'hb_ownsetaaaaaaaaaa', kind: 'set', ru: 'Свой комплект', rud: 'Бонус.' },
        { key: 'hb_ownrulecardaaaaa', kind: 'ref', ru: 'Своё правило', rud: 'Текст.' }
      ]
    );
    /* An own item alone in its set draws no bonus: a second member. */
    const mate = recordOf(
      'hb_managedmateaaaaa',
      { kind: 'item', ru: 'Свой щит', set: 'hb_ownsetaaaaaaaaaa' },
      null
    );
    const ix = withRecords(catalog, [own, mate], []);
    const draw = (manage: boolean) =>
      render(RecordCard, {
        props: {
          it: own,
          index: ix,
          lang: 'ru',
          artBroken: false,
          onartfail: () => {},
          onopen: () => {},
          manage
        }
      });
    const { container } = draw(true);
    expect(screen.getByRole('link', { name: 'Свой комплект' })).toHaveAttribute(
      'href',
      '/homebrew/sets/hb_ownsetaaaaaaaaaa'
    );
    /* The own set's link stays inside the bold-italic lead. */
    expect(
      screen.getByRole('link', { name: 'Свой комплект' }).closest('.set-bonus b > i')
    ).not.toBeNull();
    const manageLinks = screen.getAllByRole('link', { name: 'Открыть в «Хоумбрю»' });
    expect(manageLinks.map((a) => a.getAttribute('href'))).toEqual([
      '/homebrew/rules/hb_ownrulecardaaaaa'
    ]);
    await expectNoA11yViolations(container);
    cleanup();
    draw(false);
    expect(screen.queryByRole('link', { name: 'Свой комплект' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Открыть в «Хоумбрю»' })).toBeNull();
    cleanup();
    const catalogSet = [...ix.byId.values()].find((r) => r.set && !r.id.startsWith('hb_'));
    if (!catalogSet) throw new Error('The catalog has no set member.');
    render(RecordCard, {
      props: {
        it: catalogSet,
        index: ix,
        lang: 'ru',
        artBroken: false,
        onartfail: () => {},
        onopen: () => {},
        manage: true
      }
    });
    expect(screen.queryByRole('link', { name: 'Открыть в «Хоумбрю»' })).toBeNull();
    expect(document.querySelector('a[href^="/homebrew/sets/"]')).toBeNull();
  });

  it('draws no mark and no fold for a reader with no own items', async () => {
    const { container } = card('q1', catalog);
    expect(rungs(container)).toEqual(['1', '2', '3', '4']);
    expect(container.textContent).not.toContain('HB');
    expect(container.querySelector('.btn.bare')).toBeNull();
    cleanup();
    const bedroll = card('ci1', catalog).container;
    expect(bedroll.textContent).not.toContain('(HB)');
    expect(bedroll.textContent).not.toContain('и ещё');
    await expectNoA11yViolations(bedroll);
  });
});

describe("the account's own card on a book item", () => {
  /* The real catalog; gm1's seeded set card and rule card hold book items in `items`
     (docs/specs/FEATURES.md, "Homebrew", "Cards"). */
  const REAL = readLoot();
  const catalog = buildIndex(REAL);
  const SET = 'hb_aldersetaaaaaaaa';
  const RULE = 'hb_alderrulecardaaa';
  const draw = (id: string, ix: Index) => {
    const it = ix.byId.get(id);
    if (!it) throw new Error(`The index lacks ${id}. Name a record it holds`);
    return render(RecordCard, {
      props: {
        it,
        index: ix,
        lang: 'ru',
        artBroken: false,
        onartfail: () => {},
        onopen: () => {}
      }
    });
  };
  const setLine = (container: HTMLElement): HTMLElement | undefined =>
    [...container.querySelectorAll<HTMLElement>('.craft p')].find(
      (e) => e.querySelector('.craft-l')?.textContent === 'Комплект'
    );

  it('draws the own set line and bonus on #/i/q1 linked to the Sets tab, and the own rule card after the book one', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const held = await cloud.homebrew.load();
    if (!held.ok) throw new Error('The seed did not load.');
    for (const c of held.cards) {
      await cloud.homebrew.updateCard(
        c.id,
        {
          content: { ...c.content, items: c.kind === 'set' ? ['q1', 'q2'] : ['q1', 'w1'] },
          book_id: c.book_id
        },
        null
      );
    }
    const { container } = render(App, {
      env: fakeEnv({
        router: memoryRouter('#/i/q1'),
        data: fakeData(REAL),
        cloud,
        storage: memoryStorage()
      })
    });
    expect(await screen.findByRole('link', { name: 'Комплект Ольхи' })).toHaveAttribute(
      'href',
      '/homebrew/sets/' + SET
    );
    const line = setLine(container);
    expect(line?.textContent.replace(/\s+/g, ' ').trim()).toBe('Комплект Палаш, Длинный Меч');
    expect(screen.getByText('Клеймо Ольхи')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Открыть в «Хоумбрю»' })).toHaveAttribute(
      'href',
      '/homebrew/rules/' + RULE
    );
    await expectNoA11yViolations(container);
    cleanup();
    render(App, {
      env: fakeEnv({
        router: memoryRouter('#/i/w1'),
        data: fakeData(REAL),
        cloud,
        storage: memoryStorage()
      })
    });
    await screen.findByText('Клеймо Ольхи');
    const names = [...document.querySelectorAll('.refs .ref-n')].map((e) => e.textContent);
    expect(names).toHaveLength(2);
    expect(names.at(-1)).toBe('Клеймо Ольхи');
  });

  it('draws neither for an index without the account cards, and none for a book item alone in an own set', async () => {
    const plain = draw('q1', catalog);
    expect(setLine(plain.container)).toBeUndefined();
    expect(plain.container.querySelector('.refs')).toBeNull();
    cleanup();
    const alone = withRecords(
      catalog,
      [],
      [],
      [{ key: SET, kind: 'set', ru: 'Комплект Ольхи', rud: 'Бонус.', items: ['q1'] }]
    );
    const { container } = draw('q1', alone);
    expect(setLine(container)).toBeUndefined();
    expect(screen.queryByRole('link', { name: 'Комплект Ольхи' })).toBeNull();
    expect(container.textContent).not.toContain('Комплект Ольхи');
    await expectNoA11yViolations(container);
  });

  it('marks a set bonus and a rule card text written in English only on a Russian screen', async () => {
    const ix = withRecords(
      catalog,
      [],
      [],
      [
        {
          key: SET,
          kind: 'set',
          ru: 'Комплект Ольхи',
          ende: 'Spend a Hope.',
          items: ['q1', 'q2']
        },
        { key: RULE, kind: 'ref', ru: 'Клеймо Ольхи', ende: 'The mark burns.', items: ['q1'] }
      ]
    );
    const { container } = draw('q1', ix);
    const bonus = container.querySelector('.set-bonus');
    expect(bonus).toHaveAttribute('lang', 'en');
    expect(bonus?.previousElementSibling).toHaveTextContent('Текст только на английском');
    const text = [...container.querySelectorAll('.ref-text')].find((e) =>
      e.textContent.includes('The mark burns.')
    );
    expect(text).toHaveAttribute('lang', 'en');
    expect(text?.previousElementSibling).toHaveTextContent('Текст только на английском');
    /* A book card's text has both languages: no mark. */
    const book = [...container.querySelectorAll('.ref-text')].filter((e) => e !== text);
    for (const e of book) expect(e).not.toHaveAttribute('lang');
    await userEvent.click(screen.getByText('Клеймо Ольхи'));
    await expectNoA11yViolations(container);
  });

  it('draws no mark on a two-language bonus or on the screen of its own language', () => {
    const ix = withRecords(
      catalog,
      [],
      [],
      [{ key: SET, kind: 'set', ru: 'Комплект Ольхи', rud: 'Бонус.', items: ['q1', 'q2'] }]
    );
    const { container } = draw('q1', ix);
    expect(container.querySelector('.set-bonus')).not.toHaveAttribute('lang');
    expect(container.querySelector('.craft .text-lang')).toBeNull();
  });

  it('folds an own set of 100 book items past the third member, the catalog members in catalog order', async () => {
    const order = [...catalog.allEquip, ...catalog.all]
      .filter((r, i, a) => !r.set && a.indexOf(r) === i)
      .slice(0, 100);
    const ids = order.map((r) => r.id);
    const ix = withRecords(
      catalog,
      [],
      [],
      [
        {
          key: SET,
          kind: 'set',
          ru: 'Комплект Ольхи',
          rud: 'Бонус.',
          items: [...ids].reverse()
        }
      ]
    );
    const first = ids[0]!;
    const { container } = draw(first, ix);
    const line = setLine(container);
    if (!line) throw new Error('The card draws no set line.');
    const shown = [...line.querySelectorAll('a, [aria-current]')].map((e) => e.textContent);
    expect(shown).toEqual(order.slice(0, 4).map((r) => r.ru));
    const more = within(line).getByRole('button', { name: 'и ещё 96' });
    expect(screen.getByRole('link', { name: 'Комплект Ольхи' })).toHaveAttribute(
      'href',
      '/homebrew/sets/' + SET
    );
    await userEvent.click(more);
    expect(line.querySelectorAll('a')).toHaveLength(99);
    await expectNoA11yViolations(container);
  });
});

describe('the relation lines and the Core tag by card variant', () => {
  /* The real catalog with gm3's own items: ci1 upgrades to 15 of them, q1 holds a ladder,
     voa4_t3d is a set piece with a bonus (docs/specs/FEATURES.md, "Records"). */
  const index = withRecords(
    buildIndex(readLoot()),
    SEED.homebrew.gm3.items.map((i) => recordOf(i.key, i.content, null)),
    []
  );
  const card = (id: string, variant: 'full' | 'face', dossier = false, lang: Lang = 'ru') => {
    const it = index.byId.get(id);
    if (!it) throw new Error(`The index lacks ${id}. Seed or name a record it holds`);
    return render(RecordCard, {
      props: {
        variant,
        dossier,
        it,
        index,
        lang,
        artBroken: false,
        onartfail: () => {},
        onopen: () => {}
      }
    }).container;
  };
  const chips = (c: HTMLElement): string[] =>
    [...c.querySelectorAll('.eqstats span')].map((s) => s.textContent);
  const srcTags = (c: HTMLElement): string[] =>
    [...c.querySelectorAll('.card-meta .badge.src')].map((b) => b.textContent.trim());

  it.each(['face'] as const)(
    'draws no relation line, set, ladder or Core badge on a %s card',
    async (variant) => {
      for (const id of ['ci1', 'q1', 'voa4_t3d']) {
        const c = card(id, variant);
        expect(c.querySelector('.craft'), id).toBeNull();
        expect(c.querySelector('.steps'), id).toBeNull();
        cleanup();
      }
      const c = card('ci1', variant);
      expect(srcTags(c)).toEqual([]);
      await expectNoA11yViolations(c);
    }
  );

  it.each(['face'] as const)('keeps another book on a %s card', (variant) => {
    expect(srcTags(card('hi61', variant))).toEqual(['Hope & Fear']);
  });

  it.each([false, true])(
    'draws the relation lines, the set, the ladder and the Core badge on the full card (dossier %s)',
    async (dossier) => {
      const c = card('ci1', 'full', dossier);
      expect(c.querySelector('.craft')).toHaveTextContent('Улучшается до');
      expect(srcTags(c)).toEqual(['Core']);
      await expectNoA11yViolations(c);
      cleanup();
      expect(card('q1', 'full', dossier).querySelector('.steps')).not.toBeNull();
      cleanup();
      const set = card('voa4_t3d', 'full', dossier);
      expect(set.querySelector('.craft')).toHaveTextContent('Комплект');
      expect(set.querySelector('.set-bonus')).not.toBeNull();
    }
  );

  it.each([
    ['mt13', 'Ранг 4', 'Tier 4'],
    ['voa1_t1b', 'Ранг 1', 'Tier 1']
  ])('draws the numeric tier of %s as a chip on the full card only', async (id, ru, en) => {
    const c = card(id, 'full');
    expect(chips(c)).toEqual([ru]);
    await expectNoA11yViolations(c);
    cleanup();
    expect(chips(card(id, 'full', false, 'en'))).toEqual([en]);
    cleanup();
    expect(card(id, 'face').querySelector('.eqstats')).toBeNull();
  });

  it.each(['voa2_a1', 'ci1'])('draws no chip on the full card of %s', (id) => {
    expect(card(id, 'full').querySelector('.eqstats')).toBeNull();
  });

  it('says the tier of equipment once: in the ladder, or as a pair with no path line', () => {
    expect(statsOf(card('q1', 'full', true)).map((p) => p[0])).not.toContain('Ранг');
    cleanup();
    expect(statsOf(card('f1', 'full', true)).at(-1)).toEqual(['Ранг', '1']);
    cleanup();
    expect(statsOf(card('voa4_a3', 'full', true)).map((p) => p[0])).not.toContain('Ранг');
  });

  it('draws the chip after the path line on the record page', async () => {
    const { container } = render(App, {
      env: fakeEnv({ router: memoryRouter('#/i/mt13'), data: fakeData(readLoot()) })
    });
    const row = container.querySelector('.eqstats') as HTMLElement;
    expect(chips(container)).toEqual(['Ранг 4']);
    const sub = container.querySelector('.card-sub') as HTMLElement;
    expect(sub.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await expectNoA11yViolations(container);
  });

  it("keeps a homebrew badge on its name's line with a no-break space before it", () => {
    const badge = card('ci1', 'full').querySelector('.craft .badge.hb');
    let before = badge?.previousSibling;
    while (before && before.nodeType === Node.COMMENT_NODE) before = before.previousSibling;
    expect(before?.nodeType).toBe(Node.TEXT_NODE);
    expect(before?.textContent).toBe(' ');
  });
});

describe('a second stat set', () => {
  it('draws one line under the stat block of the card', async () => {
    const all = buildIndex(readLoot());
    const { container } = render(RecordCard, {
      props: {
        it: all.byId.get('q73') as NonNullable<ReturnType<typeof all.byId.get>>,
        index: all,
        lang: 'ru',
        artBroken: false,
        onartfail: () => {}
      }
    });
    expect(container.querySelector('.altline')).toHaveTextContent(/^Второй набор: .+/);
    await expectNoA11yViolations(container);
  });
});
