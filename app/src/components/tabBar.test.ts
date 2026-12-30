/* The jobs of the navigation: their links, icons and the lit job
 * (docs/specs/FEATURES.md, "Chrome"). */
import { cleanup, render, within } from '@testing-library/svelte';
import { tick } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeCloud } from '../ports/fake-cloud.js';
import { SEED } from '../ports/fake-cloud-seed.js';
import { fakeEnv, memoryRouter, memoryStorage } from '../ports/index.js';
import { AppState } from '../state/app.svelte.js';
import { OwnerRequests } from '../state/ownerRequests.svelte.js';
import { expectNoA11yViolations } from '../test/a11y.js';
import TabBar from './TabBar.svelte';

afterEach(cleanup);

const HOME_KEY = 'dhloot.home.v1';

function bar(
  hash: string,
  lang: 'ru' | 'en' = 'ru',
  stored: Record<string, string> = {},
  cloud = true,
  user: AppState['user'] = {
    userId: 'u1',
    email: 'gm@example.com',
    provider: 'google'
  }
) {
  const app = new AppState(
    fakeEnv({
      ...(cloud ? { cloud: fakeCloud(SEED) } : {}),
      router: memoryRouter(hash),
      storage: memoryStorage({ 'dhloot.lang.v1': lang, ...stored })
    })
  );
  if (cloud) app.user = user;
  const view = render(TabBar, { app });
  const nav = view.container.querySelector('nav.tabs') as HTMLElement;
  return { app, view, nav, links: [...nav.querySelectorAll('a')] };
}

describe('the job row', () => {
  it.each([
    [
      'ru',
      ['Бросок', 'Таблицы', 'Поиск', 'Списки', 'Хоумбрю'],
      'Разделы',
      ['/roll/std', '/tables', '/search', '/lists', '/homebrew']
    ],
    [
      'en',
      ['Roll', 'Tables', 'Search', 'Lists', 'Homebrew'],
      'Sections',
      ['/en/roll/std', '/en/tables', '/en/search', '/en/lists', '/en/homebrew']
    ]
  ] as const)(
    'draws five labeled links with their icons signed in, in %s',
    async (lang, names, label, hrefs) => {
      const { view, nav, links } = bar('#/roll/std', lang);
      expect(nav).toHaveAttribute('aria-label', label);
      expect(links.map((a) => a.textContent)).toEqual(names);
      expect(links.map((a) => a.getAttribute('href'))).toEqual(hrefs);
      expect(links.map((a) => a.dataset['job'])).toEqual([
        'roll',
        'tables',
        'search',
        'lists',
        'homebrew'
      ]);
      expect(nav).toHaveClass('five');
      for (const a of links) expect(a.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
      await expectNoA11yViolations(view.container);
    }
  );

  it.each([
    ['#/roll/std', 'roll'],
    ['#/roll/vault_of_ages', 'roll'],
    ['#/roll/hnf', 'roll'],
    ['#/tables/eq_weapon', 'tables'],
    ['#/tables', 'tables'],
    ['#/search', 'search'],
    ['#/lists', 'lists'],
    ['#/lists/abc', 'lists'],
    ['#/homebrew', 'homebrew'],
    ['#/homebrew/sets', 'homebrew'],
    ['#/homebrew/new', 'homebrew'],
    ['#/tables/homebrew', 'tables']
  ])('lights one job with aria-current on %s', (hash, job) => {
    const { links } = bar(hash);
    const lit = links.filter((a) => a.getAttribute('aria-current') === 'page');
    expect(lit.map((a) => a.dataset['job'])).toEqual([job]);
    expect(lit[0]).toHaveClass('on');
  });

  it.each(['#/i/ci1', '#/p/set-emberaxe', '#/account', '#/s/player-token-1'])(
    'lights no job on %s',
    (hash) => {
      const { nav } = bar(hash);
      expect(within(nav).queryAllByRole('link', { current: 'page' })).toHaveLength(0);
      expect(nav.querySelector('a.on')).toBeNull();
    }
  );

  it('draws four jobs signed out, none lit on the own items', () => {
    const { nav, links } = bar('#/homebrew', 'ru', {}, true, null);
    expect(links.map((a) => a.dataset['job'])).toEqual(['roll', 'tables', 'search', 'lists']);
    expect(nav).not.toHaveClass('five');
    expect(nav.querySelector('[aria-current]')).toBeNull();
  });

  it('draws five jobs while a stored session is read, and four when none answers', async () => {
    const { app, nav } = bar('#/roll/std', 'ru', {}, true, null);
    app.user = undefined;
    await tick();
    expect(nav.querySelectorAll('a')).toHaveLength(5);
    app.user = null;
    await tick();
    expect(nav.querySelectorAll('a')).toHaveLength(4);
  });

  it('draws three jobs in a build with no sign-in', () => {
    const { links } = bar('#/lists', 'ru', {}, false);
    expect(links.map((a) => a.dataset['job'])).toEqual(['roll', 'tables', 'search']);
  });

  it.each([
    [0, 'Списки', null],
    [1, 'Списки, новых запросов: 1', '1'],
    [99, 'Списки, новых запросов: 99', '99'],
    [120, 'Списки, новых запросов: 120', '99+']
  ])('says %i new requests on «Списки»', async (n, name, badge) => {
    const { app } = bar('#/roll/std');
    cleanup();
    const count = vi.spyOn(OwnerRequests.prototype, 'unreadCount').mockReturnValue(n);
    try {
      const { container } = render(TabBar, { app, bar: true });
      const link = within(container).getByRole('link', { name });
      expect(link.querySelector('[aria-hidden="true"].n')?.textContent ?? null).toBe(badge);
      await expectNoA11yViolations(container);
    } finally {
      count.mockRestore();
    }
  });

  it('links «Бросок» to the last roll section of this tab', () => {
    const { links } = bar('#/roll/dread_gm_toolbox');
    expect(links[0]).toHaveAttribute('href', '/roll/dread_gm_toolbox');
  });

  it('links «Бросок» to a pinned roll section when this tab showed no roll', () => {
    const { links } = bar('#/tables', 'ru', { [HOME_KEY]: '#/roll/vault_of_ages' });
    expect(links[0]).toHaveAttribute('href', '/roll/vault_of_ages');
  });
});
