/* «Импорт из файла» while its lazy chunk loads and after the load failed: «Загружаем...»,
   then «Не получилось загрузить импорт.» with «Повторить», which loads it again
   (docs/specs/FEATURES.md, "Homebrew"). Its own file: the chunk is mocked for the whole
   file. */
import { cleanup, render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App.svelte';
import '../test/pages.js';
import { fakeCloud } from '../ports/fake-cloud.js';
import { SEED } from '../ports/fake-cloud-seed.js';
import { fakeEnv, memoryRouter, memoryStorage } from '../ports/index.js';
import { fakePage } from '../ports/page.js';
import { expectNoA11yViolations } from '../test/a11y.js';

afterEach(() => {
  cleanup();
  chunk.always = false;
});

const chunk = vi.hoisted(() => ({ fail: true, always: false, gate: Promise.resolve() }));

vi.mock('./HomebrewImport.svelte', async (importOriginal) => {
  await chunk.gate;
  if (chunk.always) throw new Error('the chunk is gone');
  if (chunk.fail) {
    chunk.fail = false;
    throw new Error('the chunk did not load');
  }
  return importOriginal();
});

describe('the import chunk', () => {
  /* First: vitest keeps the module once a later case loads it. */
  it('says a new version after the second failed load, and reloads on the press', async () => {
    chunk.always = true;
    const page = fakePage();
    const { container } = render(App, {
      env: fakeEnv({
        router: memoryRouter('#/homebrew'),
        storage: memoryStorage(),
        cloud: fakeCloud(SEED, 'gm1'),
        page
      })
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Импорт из файла' }));
    expect(await screen.findByText('Не получилось загрузить импорт.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Повторить' }));
    expect(await screen.findByText('Вышла новая версия - обновите страницу.')).toHaveAttribute(
      'role',
      'alert'
    );
    await expectNoA11yViolations(container);
    await userEvent.click(screen.getByRole('button', { name: 'EN' }));
    expect(
      await screen.findByText('A new version is out - reload the page.')
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Reload the page' }));
    expect(page.reloads()).toBe(1);
    expect(document.querySelector('.toast')?.textContent.trim() ?? '').toBe('');
  });

  it('says the failed load with «Повторить», then loads it on the press', async () => {
    let open: () => void = () => undefined;
    chunk.gate = new Promise<void>((r) => {
      open = r;
    });
    const { container } = render(App, {
      env: fakeEnv({
        router: memoryRouter('#/homebrew'),
        storage: memoryStorage(),
        cloud: fakeCloud(SEED, 'gm1')
      })
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Импорт из файла' }));
    expect(await screen.findByText('Загружаем...')).toHaveAttribute('role', 'status');
    open();
    expect(await screen.findByText('Не получилось загрузить импорт.')).toHaveAttribute(
      'role',
      'alert'
    );
    await expectNoA11yViolations(container);
    await userEvent.click(screen.getByRole('button', { name: 'Повторить' }));
    /* The retry compiles the real chunk cold, which passed the default 1 s on a
       4-core laptop (measured 2026-10-07). */
    expect(
      await screen.findByText('Импорт предметов из файла JSON', undefined, { timeout: 10_000 })
    ).toBeInTheDocument();
  });
});
