/* «Списки» and «Мои предметы», the first row of both pages of the lists job
 * (docs/specs/FEATURES.md, "Homebrew"). */
import { cleanup, render, screen, waitFor, within } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import App from '../App.svelte';
import '../test/pages.js';
import { fakeCloud } from '../ports/fake-cloud.js';
import { SEED } from '../ports/fake-cloud-seed.js';
import { fakeEnv, memoryRouter, memoryStorage } from '../ports/index.js';
import { expectNoA11yViolations } from '../test/a11y.js';

afterEach(cleanup);

function open(hash: string) {
  return render(App, {
    env: fakeEnv({ cloud: fakeCloud(SEED), router: memoryRouter(hash) })
  });
}

const tabs = (container: HTMLElement): HTMLElement | null =>
  container.querySelector('#main > nav.liststabs');

describe('the tabs of the lists job', () => {
  it.each([
    ['#/lists', 'Списки'],
    ['#/homebrew', 'Мои предметы'],
    ['#/homebrew/sets', 'Мои предметы']
  ])(
    'are the first row of %s, signed out, with its own page current',
    async (hash, current) => {
      const { container } = open(hash);
      const nav = tabs(container) as HTMLElement;
      expect(nav).toBe(container.querySelector('#main')?.firstElementChild);
      expect(nav).toHaveAccessibleName('Списки');
      expect(
        within(nav)
          .getAllByRole('link')
          .map((a) => [a.textContent, a.getAttribute('href')])
      ).toEqual([
        ['Списки', '/lists'],
        ['Мои предметы', '/homebrew']
      ]);
      expect(within(nav).getByRole('link', { current: 'page' })).toHaveTextContent(current);
      await screen.findByRole('heading', { level: 1 });
      await expectNoA11yViolations(container);
    }
  );

  it('keep one element, and the focus, across a switch', async () => {
    const router = memoryRouter('#/lists');
    const { container } = render(App, {
      env: fakeEnv({
        cloud: fakeCloud(SEED),
        router,
        storage: memoryStorage({ 'dhloot.lang.v1': 'en' })
      })
    });
    const nav = tabs(container) as HTMLElement;
    const link = within(nav).getByRole('link', { name: 'My items' });
    link.focus();
    router.click(link.getAttribute('href') ?? '');
    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('My items');
    });
    expect(tabs(container)).toBe(nav);
    expect(link).toHaveAttribute('aria-current', 'page');
    expect(link).toHaveFocus();
  });

  it('are not on one list, in the editor, or in a build with no sign-in', () => {
    for (const hash of ['#/lists/00000000-0000-4000-8000-000000000301', '#/homebrew/new']) {
      const { container, unmount } = open(hash);
      expect(tabs(container), hash).toBeNull();
      unmount();
    }
    const { container } = render(App, { env: fakeEnv({ router: memoryRouter('#/lists') }) });
    expect(tabs(container)).toBeNull();
  });
});
