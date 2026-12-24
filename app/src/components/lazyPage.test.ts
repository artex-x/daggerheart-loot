/* A page of its own chunk while it loads and after the load failed (docs/specs/FEATURES.md,
   "A tab older than the deploy"): the fixed heading over «Загружаем...», then «Не получилось
   загрузить страницу.» with «Повторить», then the stale line. Its own file:
   `test/pages.ts` is not loaded, and each loader has a gate. */
import { cleanup, render, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import App from '../App.svelte';
import { fakeCloud } from '../ports/fake-cloud.js';
import { SEED } from '../ports/fake-cloud-seed.js';
import { fakeEnv, memoryRouter, memoryStorage } from '../ports/index.js';
import { fakePage } from '../ports/page.js';
import { expectNoA11yViolations } from '../test/a11y.js';
import { PAGES } from './pages.js';

const chunk = { fails: 0, gate: Promise.resolve(), asked: [] as string[] };
const real = { ...PAGES };

/* A fresh loader for each case, so no page is remembered from the case before. */
beforeEach(() => {
  const gated = Object.entries(real).map(([name, load]) => [
    name,
    async () => {
      chunk.asked.push(name);
      await chunk.gate;
      if (chunk.fails > 0) {
        chunk.fails--;
        throw new Error('the chunk did not load');
      }
      return load();
    }
  ]);
  Object.assign(PAGES, Object.fromEntries(gated));
});

afterEach(() => {
  cleanup();
  chunk.fails = 0;
  chunk.gate = Promise.resolve();
  chunk.asked = [];
});

function open(hash: string, as?: string) {
  const page = fakePage();
  const router = memoryRouter(hash);
  const { container } = render(App, {
    env: fakeEnv({
      router,
      storage: memoryStorage(),
      cloud: as ? fakeCloud(SEED, as) : fakeCloud(SEED),
      page
    })
  });
  return { container, page, router };
}

const LIST = '#/lists/00000000-0000-4000-8000-000000000101';
const FAILED = 'Не получилось загрузить страницу.';
const slow = { timeout: 10_000 };

describe('a page of its own chunk', () => {
  it('draws its heading over the load line, then the page', async () => {
    let release: () => void = () => undefined;
    chunk.gate = new Promise<void>((r) => {
      release = r;
    });
    const { container } = open('#/lists');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Мои списки');
    expect(screen.getByText('Загружаем...')).toHaveAttribute('role', 'status');
    expect(container.querySelector('[data-drawing]')).not.toBeNull();
    await expectNoA11yViolations(container);
    release();
    await waitFor(() => {
      expect(container.querySelector('[data-drawing]')).toBeNull();
    }, slow);
    expect(screen.queryByText('Загружаем...')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Мои списки');
  });

  it('says the failed load, and «Повторить» loads the page', async () => {
    chunk.fails = 1;
    const { container } = open('#/lists');
    expect(await screen.findByText(FAILED)).toHaveAttribute('role', 'alert');
    expect(container.querySelector('[data-drawing]')).toBeNull();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Мои списки');
    await expectNoA11yViolations(container);
    await userEvent.click(screen.getByRole('button', { name: 'EN' }));
    expect(screen.getByText('Could not load the page.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => {
      expect(screen.queryByText('Could not load the page.')).not.toBeInTheDocument();
      expect(container.querySelector('[data-drawing]')).toBeNull();
    }, slow);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('My lists');
  });

  it('says a new version after the second failure, and its button reloads', async () => {
    chunk.fails = 2;
    const { container, page } = open('#/lists');
    await userEvent.click(await screen.findByRole('button', { name: 'Повторить' }));
    expect(await screen.findByText('Вышла новая версия - обновите страницу.')).toHaveAttribute(
      'role',
      'alert'
    );
    await expectNoA11yViolations(container);
    await userEvent.click(screen.getByRole('button', { name: 'EN' }));
    expect(screen.getByText('A new version is out - reload the page.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Reload the page' }));
    expect(page.reloads()).toBe(1);
    expect(document.querySelector('.toast')?.textContent.trim() ?? '').toBe('');
  });

  it("draws no heading while a list's page loads, and one on its failure", async () => {
    let release: () => void = () => undefined;
    chunk.gate = new Promise<void>((r) => {
      release = r;
    });
    chunk.fails = 1;
    const { container } = open(LIST);
    expect(screen.getByText('Загружаем...')).toBeInTheDocument();
    expect(screen.queryAllByRole('heading', { level: 1 })).toHaveLength(0);
    await expectNoA11yViolations(container);
    await userEvent.click(screen.getByRole('button', { name: 'EN' }));
    expect(screen.getByText('Loading...')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'RU' }));
    release();
    expect(await screen.findByText(FAILED)).toBeInTheDocument();
    const heads = screen.getAllByRole('heading', { level: 1 });
    expect(heads).toHaveLength(1);
    expect(heads[0]).toHaveTextContent('Список не загрузился');
    expect(screen.getByRole('button', { name: 'Повторить' })).toHaveClass('primary');
    await expectNoA11yViolations(container);
    await userEvent.click(screen.getByRole('button', { name: 'EN' }));
    const english = screen.getAllByRole('heading', { level: 1 });
    expect(english).toHaveLength(1);
    expect(english[0]).toHaveTextContent('The list did not load');
    expect(screen.getByText('Could not load the page.')).toBeInTheDocument();
  });

  it('loads no page for a signed-out reader until one opens', async () => {
    const { router } = open('#/roll/std');
    await new Promise((r) => setTimeout(r, 50));
    expect(chunk.asked).toEqual([]);
    router.navigate('#/account');
    await waitFor(() => {
      expect(chunk.asked).toEqual(['account']);
    });
  });

  it('loads every page in the background for a signed-in reader', async () => {
    open('#/roll/std', 'gm1');
    await waitFor(() => {
      expect(chunk.asked).toEqual([
        'account',
        'connect',
        'homebrew',
        'homebrewItem',
        'list',
        'lists',
        'print'
      ]);
    }, slow);
  });

  it('keeps silent on failed background loads and does not count them', async () => {
    chunk.fails = 1;
    const { router } = open('#/roll/std', 'gm1');
    await waitFor(() => {
      expect(chunk.fails).toBe(0);
    });
    await new Promise((r) => setTimeout(r, 50));
    expect(chunk.asked).toEqual(['account']);
    expect(document.querySelector('.toast')?.textContent.trim() ?? '').toBe('');
    expect(screen.queryByText(FAILED)).not.toBeInTheDocument();
    /* The page's own failure is then the first one counted, so it is not the stale line. */
    chunk.fails = 1;
    router.navigate('#/account');
    expect(await screen.findByText(FAILED)).toBeInTheDocument();
  });
});
