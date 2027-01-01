/* App.svelte's error boundary: a component that throws leaves a named error, not a
 * blank middle under the tab bar. No live route throws, so the test forces a real
 * component throw.
 *
 * `groupsFor` is mocked file-locally (`vi.mock` is hoisted and scoped to
 * this file alone) rather than in `shell.test.ts`, which renders several
 * `#/tables/...` routes that must keep working normally. */
import { cleanup, render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './App.svelte';
import './test/pages.js';
import type * as Filters from './lib/filters.js';
import { fakeEnv, memoryRouter } from './ports/index.js';

vi.mock('./lib/filters.js', async (importOriginal) => {
  const actual = await importOriginal<typeof Filters>();
  return { ...actual, groupsFor: vi.fn(actual.groupsFor) };
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('a page that throws mid-render', () => {
  it('is caught by the boundary, names the error, and recovers on reset', async () => {
    const { groupsFor } = await import('./lib/filters.js');
    vi.mocked(groupsFor).mockImplementationOnce(() => {
      throw new Error('boom');
    });

    render(App, { env: fakeEnv({ router: memoryRouter('#/tables/eq_weapon') }) });
    expect(
      screen.getByText('Провал со Страхом: на этой странице что-то пошло не так.')
    ).toBeInTheDocument();
    expect(screen.getByText('boom')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Обновить страницу' }));
    expect(
      screen.queryByText('Провал со Страхом: на этой странице что-то пошло не так.')
    ).not.toBeInTheDocument();
  });
});
