/* `#/h/<uuid>` over the fake cloud: not found with no read, loading, failed with «Повторить»,
 * gone, a reader signed out and signed in, the author, the relation links, a rung that
 * opens its own page, and the sign-in's copy forgotten where no button makes it.
 * docs/specs/FEATURES.md, "Records". */
import { cleanup, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App.svelte';
import '../test/pages.js';
import ItemPage from './ItemPage.svelte';
import type { Loot } from '../lib/data.js';
import { agoText } from '../lib/ago.js';
import { dict } from '../lib/dict.js';
import type { Record_ } from '../lib/types.js';
import { fakeCloud, type FakeCloud } from '../ports/fake-cloud.js';
import { SEED, uuid } from '../ports/fake-cloud-seed.js';
import { fakeData, fakeEnv, memoryRouter, memoryStorage } from '../ports/index.js';
import { AppState } from '../state/app.svelte.js';
import { expectNoA11yViolations } from '../test/a11y.js';

afterEach(cleanup);

/* jsdom does not implement scrollIntoView: the record's menu calls it once open. */
Element.prototype.scrollIntoView = vi.fn();

const t = dict('ru');
const ROLL_B = uuid(662);
const SWORD_1 = uuid(621);

const row = (over: Partial<Record_>): Record_ => ({
  id: 'x',
  src: 'core',
  kind: 'item',
  en: 'Thing',
  ende: '',
  ru: 'Вещь',
  rud: '',
  ...over
});

const LOOT: Loot = {
  items: { core_item: [row({ id: 'ci1', roll: 1, ru: 'Спальник', en: 'Bedroll' })] },
  eq: [
    row({
      id: 'q1',
      ru: 'Палаш',
      en: 'Broadsword',
      eq: { t: 'weapon', tier: 1, cls: 'phy', bu: 1, line: 'q1' }
    })
  ]
};

function page(hash: string, as: 'gm1' | 'gm2' | 'gm3' | null, cloud?: FakeCloud) {
  const c = cloud ?? (as === null ? fakeCloud(SEED) : fakeCloud(SEED, as));
  const router = memoryRouter(hash);
  const view = render(App, {
    env: fakeEnv({ cloud: c, router, storage: memoryStorage(), data: fakeData(LOOT) })
  });
  return { ...view, cloud: c, router };
}

const sub = (): string => document.querySelector('.subline')?.textContent ?? '';

describe('the item page', () => {
  it('draws not found for a malformed id, with no read', async () => {
    const cloud = fakeCloud(SEED);
    const read = vi.spyOn(cloud.lists, 'item');
    const { container } = page('#/h/not-a-uuid', null, cloud);
    expect(
      await screen.findByRole('heading', { level: 1, name: t.noItem })
    ).toBeInTheDocument();
    expect(container.querySelector('.errtext code')).toHaveTextContent('/h/not-a-uuid');
    expect(screen.getByRole('link', { name: t.findItem })).toHaveAttribute('href', '/search');
    expect(screen.getByRole('link', { name: t.openTables })).toHaveAttribute('href', '/tables');
    expect(read).not.toHaveBeenCalled();
    await expectNoA11yViolations(container);
  });

  it('draws «Загружаем...» while the item reads, then the item', async () => {
    const cloud = fakeCloud(SEED);
    let answer: (() => void) | null = null;
    const real = cloud.lists.item.bind(cloud.lists);
    cloud.lists.item = (id) =>
      new Promise((resolve) => {
        answer = () => {
          void real(id).then(resolve);
        };
      });
    const { container } = page('#/h/' + ROLL_B, null, cloud);
    expect(await screen.findByText(t.cloudLoading)).toBeInTheDocument();
    await expectNoA11yViolations(container);
    await waitFor(() => {
      expect(answer).not.toBeNull();
    });
    (answer as unknown as () => void)();
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Скатка следопыта' })
    ).toBeInTheDocument();
  });

  it('names no tier of a weapon that has none, in the path or in the stats', async () => {
    const seed = JSON.parse(JSON.stringify(SEED)) as typeof SEED;
    const held = seed.homebrew.gm3.items.find((i) => i.id === SWORD_1);
    if (!held?.content.eq) throw new Error('The seed has no practice sword.');
    delete held.content.eq.tier;
    delete held.content.eq.line;
    const { container } = page('#/h/' + SWORD_1, null, fakeCloud(seed));
    await screen.findByRole('heading', { level: 1, name: 'Учебный палаш 1' });
    expect(sub()).toContain(t.srcHomebrew);
    expect(container.querySelector('.statb')).toBeInTheDocument();
    expect(container.querySelector('main')?.textContent).not.toMatch(/Ранг|undefined/);
    await expectNoA11yViolations(container);
  });

  it('sends the focus to the main region when «Повторить» leaves the page', async () => {
    const cloud = fakeCloud(SEED, undefined, { offline: true });
    page('#/h/' + ROLL_B, null, cloud);
    await screen.findByRole('heading', { level: 1, name: t.itemFailed });
    cloud.setOffline(false);
    await userEvent.click(screen.getByRole('button', { name: t.retry }));
    await screen.findByRole('heading', { level: 1, name: 'Скатка следопыта' });
    expect(document.activeElement).toBe(document.getElementById('main'));
  });

  it('draws a failed read with «Повторить», which reads again', async () => {
    const cloud = fakeCloud(SEED, undefined, { offline: true });
    const { container } = page('#/h/' + ROLL_B, null, cloud);
    expect(
      await screen.findByRole('heading', { level: 1, name: t.itemFailed })
    ).toBeInTheDocument();
    expect(container.querySelector('.errtext')).toHaveTextContent(t.sharedFailedSub);
    expect(screen.getByRole('button', { name: t.retry }).className).toContain('primary');
    await waitFor(() => {
      expect(container.querySelector('.errpage + .said')).toHaveTextContent(t.itemFailed);
    });
    await expectNoA11yViolations(container);
    cloud.setOffline(false);
    await userEvent.click(screen.getByRole('button', { name: t.retry }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Скатка следопыта' })
    ).toBeInTheDocument();
  });

  it('draws not found for an id no item has, the address kept', async () => {
    const { router } = page('#/h/' + uuid(9999), null);
    expect(
      await screen.findByRole('heading', { level: 1, name: t.noItem })
    ).toBeInTheDocument();
    expect(router.hash()).toBe('#/h/' + uuid(9999));
  });

  it('cuts an address past 80 characters and wraps it', async () => {
    const long = 'x'.repeat(500);
    const { container } = page('#/h/' + long, null);
    await screen.findByRole('heading', { level: 1, name: t.noItem });
    expect(container.querySelector('.errtext code')).toHaveTextContent(
      new RegExp('^/h/x{77}\\.\\.\\.$')
    );
    await expectNoA11yViolations(container);
  });

  it("draws a reader's page signed out: «Предмет другого игрока», «Сохранить себе», print, no edit, no table link", async () => {
    const { container } = page('#/h/' + ROLL_B, null);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Скатка следопыта' })
    ).toBeInTheDocument();
    expect(sub().startsWith(t.itemFrom + ' · ')).toBe(true);
    expect(document.title).toBe('Скатка следопыта - ' + t.docTitle);
    const pick = container.querySelector('.cardpick') as HTMLElement;
    expect(within(pick).getByRole('button', { name: t.toList })).toBeInTheDocument();
    expect(within(pick).getByRole('button', { name: t.print })).toBeEnabled();
    expect(within(pick).queryByRole('link', { name: t.edit })).toBeNull();
    expect(screen.queryByRole('link', { name: t.showInTable })).toBeNull();
    await userEvent.click(await screen.findByRole('button', { name: t.moreMenu }));
    expect(await screen.findByRole('menuitem', { name: t.saveItem })).toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it('draws the name once, as the `h1`, with the path and the updated line under it', async () => {
    const { container } = page('#/h/' + ROLL_B, null);
    await screen.findByRole('heading', { level: 1, name: 'Скатка следопыта' });
    expect(
      screen.getAllByText('Скатка следопыта', { selector: 'h1 span, h2 span' })
    ).toHaveLength(1);
    expect(container.querySelector('.card-sub .subline')).toHaveTextContent(t.itemFrom);
    expect(container.querySelector('.card.dossier')).not.toBeNull();
  });

  it("writes the item's card version into the bar once read", async () => {
    const { router } = page('#/h/' + ROLL_B, 'gm2');
    expect(router.bar()).toBe('/h/' + ROLL_B);
    await screen.findByRole('heading', { level: 1, name: 'Скатка следопыта' });
    await waitFor(() => {
      expect(router.bar()).toMatch(new RegExp('^/h/' + ROLL_B + '\\?v=[0-9a-z]+$'));
    });
  });

  it('draws the three relation lines and the set bonus, every link an item address', async () => {
    const { container } = page('#/h/' + ROLL_B, 'gm2');
    await screen.findByRole('heading', { level: 1, name: 'Скатка следопыта' });
    const craft = container.querySelector('.craft') as HTMLElement;
    expect(craft.textContent).toContain(t.craftFrom);
    expect(craft.textContent).toContain(t.craftInto);
    expect(craft.textContent).toContain(t.setLabel);
    expect(craft.textContent).toContain('Два предмета комплекта');
    const hrefs = [...craft.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(hrefs.sort()).toEqual([661, 663, 664, 665].map((n) => '/h/' + uuid(n)).sort());
    await expectNoA11yViolations(container);
  });

  it("draws the author's page: print, edit and the table link, no «Предмет другого игрока»", async () => {
    const { container } = page('#/h/' + ROLL_B, 'gm3');
    await screen.findByRole('heading', { level: 1, name: 'Скатка следопыта' });
    await waitFor(() => {
      expect(screen.getByRole('link', { name: t.edit })).toHaveAttribute(
        'href',
        '/homebrew/hb_rangerrollaaaaaa'
      );
    });
    expect(sub().includes(t.itemFrom)).toBe(false);
    /* The author's row keeps «Печать» in «Ещё» at every width. */
    expect(screen.queryByRole('button', { name: t.print })).toBeNull();
    expect(screen.getByRole('link', { name: t.showInTable })).toHaveAttribute(
      'href',
      '/tables/homebrew/hb_rangerrollaaaaaa'
    );
    await userEvent.click(screen.getByRole('button', { name: t.moreMenu }));
    expect(screen.getByRole('menuitem', { name: t.print })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: t.saveItem })).toBeNull();
    await expectNoA11yViolations(container);
  });

  it("opens a rung of the author's line on its own page", async () => {
    const { router } = page('#/h/' + SWORD_1, null);
    await screen.findByRole('heading', { level: 1, name: 'Учебный палаш 1' });
    const rung = (await screen.findAllByRole('button', { name: /^Учебный палаш 2/ }))[0];
    await userEvent.click(rung as HTMLElement);
    await waitFor(() => {
      expect(router.hash()).toBe('#/h/' + uuid(622));
    });
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Учебный палаш 2' })
    ).toBeInTheDocument();
  });
});

describe('the copy a sign-in left on the item page', () => {
  const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

  async function mounted(hash: string, as: 'gm3' | 'gm2') {
    const app = new AppState(
      fakeEnv({
        cloud: fakeCloud(SEED, as),
        router: memoryRouter(hash),
        storage: memoryStorage(),
        data: fakeData(LOOT)
      })
    );
    app.start();
    await flush();
    app.saveItemFor = hash.slice(4);
    const id = app.route.kind === 'item' ? app.route.id : '';
    const view = render(ItemPage, { app, id });
    return { app, view };
  }

  it('is forgotten when the sign-in came back as the author', async () => {
    const { app } = await mounted('#/h/' + ROLL_B, 'gm3');
    await screen.findByRole('heading', { level: 1, name: 'Скатка следопыта' });
    await waitFor(() => {
      expect(app.saveItemFor).toBeNull();
    });
    expect(app.homebrew?.items).toHaveLength(39);
    app.stop();
  });

  it('is forgotten when the item is gone', async () => {
    const { app } = await mounted('#/h/' + uuid(9999), 'gm2');
    await screen.findByRole('heading', { level: 1, name: t.noItem });
    await waitFor(() => {
      expect(app.saveItemFor).toBeNull();
    });
    app.stop();
  });
});

describe('the item page re-read', () => {
  const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
  const said = (): string => document.querySelector('.said')?.textContent.trim() ?? '';
  /* The texts of every status region that holds one. */
  const saying = (): string[] =>
    [...document.querySelectorAll('.said')].map((e) => e.textContent.trim()).filter(Boolean);

  async function mounted(id: string, cloud: FakeCloud) {
    const app = new AppState(
      fakeEnv({
        cloud,
        router: memoryRouter('#/h/' + id),
        storage: memoryStorage(),
        data: fakeData(LOOT)
      })
    );
    app.start();
    await flush();
    const view = render(ItemPage, { app, id });
    return { app, view };
  }

  /* The fake's answer with `updated_at` set by `at`, or left out when `at` answers null. */
  function stamped(cloud: FakeCloud, at: (now: number) => string | null): void {
    const real = cloud.lists.item.bind(cloud.lists);
    cloud.lists.item = async (id) => {
      const r = await real(id);
      if (!r.ok || !r.item) return r;
      const item = { ...(r.item as Record<string, unknown>) };
      const when = at(Date.now());
      if (when === null) delete item['updated_at'];
      else item['updated_at'] = when;
      return { ...r, item };
    };
  }

  it.each([
    ['just now', 10_000],
    ['minutes', 5 * 60_000],
    ['days', 3 * 86_400_000]
  ])('draws «Обновлено N назад» under the heading: %s', async (_, ago) => {
    const cloud = fakeCloud(SEED);
    stamped(cloud, (now) => new Date(now - ago).toISOString());
    const { app, view } = await mounted(ROLL_B, cloud);
    await screen.findByRole('heading', { level: 1, name: 'Скатка следопыта' });
    const at = app.itemView?.updatedAt ?? '';
    const line = view.container.querySelector('.updated');
    expect(line?.textContent.trim()).toBe(agoText(Date.parse(at), app.now, 'ru', t, 'updated'));
    expect(line?.previousElementSibling?.classList.contains('subline')).toBe(true);
    await expectNoA11yViolations(view.container);
    app.stop();
  });

  it('draws no line for an answer with no updated_at', async () => {
    const cloud = fakeCloud(SEED);
    stamped(cloud, () => null);
    const { app, view } = await mounted(ROLL_B, cloud);
    await screen.findByRole('heading', { level: 1, name: 'Скатка следопыта' });
    expect(view.container.querySelector('.updated')).toBeNull();
    app.stop();
  });

  it('says «Предмет обновлён» once per changed re-read, and the not-found title once the drawn item goes', async () => {
    const cloud = fakeCloud(SEED, 'gm3');
    const { app, view } = await mounted(ROLL_B, cloud);
    await screen.findByRole('heading', { level: 1, name: 'Скатка следопыта' });
    const item = app.itemView as NonNullable<typeof app.itemView>;
    expect(said()).toBe('');
    await item.refresh();
    expect(said()).toBe('');
    const c = SEED.homebrew.gm3.items.find((i) => i.id === ROLL_B)!;
    for (const en of ['Ranger Roll', 'Ranger Roll II']) {
      await cloud.homebrew.updateItem(
        ROLL_B,
        { content: { ...c.content, en }, book_id: null },
        null
      );
      await item.refresh();
      await flush();
      expect(said()).toBe(t.itemUpdated);
      expect(view.container.querySelectorAll('.said span')).toHaveLength(1);
    }
    expect(item.changes).toBe(2);
    await expectNoA11yViolations(view.container);
    await cloud.homebrew.removeItem(ROLL_B);
    await item.refresh();
    expect(
      await screen.findByRole('heading', { level: 1, name: t.noItem })
    ).toBeInTheDocument();
    expect(said()).toBe(t.noItem);
    expect(saying()).toEqual([t.noItem]);
    await expectNoA11yViolations(view.container);
    app.stop();
  });

  it('says the not-found title once on a first read that finds nothing', async () => {
    const { app, view } = await mounted(uuid(9999), fakeCloud(SEED));
    await screen.findByRole('heading', { level: 1, name: t.noItem });
    await waitFor(() => {
      expect(saying()).toEqual([t.noItem]);
    });
    await expectNoA11yViolations(view.container);
    app.stop();
  });
});
