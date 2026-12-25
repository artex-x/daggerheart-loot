import { cleanup, render, screen } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ResultSaid from './ResultSaid.svelte';
import { expectNoA11yViolations } from '../test/a11y.js';

describe('the announced count', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  const region = (): HTMLElement => screen.getByRole('status');

  it('says nothing for the value it mounts with', async () => {
    render(ResultSaid, { text: 'Показано 3 из 9' });
    await vi.advanceTimersByTimeAsync(2000);
    expect(region()).toHaveTextContent('');
  });

  it('says a changed count once, 800 ms after the last change', async () => {
    const { rerender } = render(ResultSaid, { text: '' });
    for (const text of ['Показано 5 из 9', 'Показано 4 из 9', 'Показано 3 из 9']) {
      await rerender({ text });
      await vi.advanceTimersByTimeAsync(200);
    }
    expect(region()).toHaveTextContent('');
    await vi.advanceTimersByTimeAsync(600);
    expect(region()).toHaveTextContent('Показано 3 из 9');
  });

  it('empties the region at once for an empty text', async () => {
    const { rerender, container } = render(ResultSaid, { text: '' });
    await rerender({ text: 'Ничего не найдено' });
    await vi.advanceTimersByTimeAsync(800);
    expect(region()).toHaveTextContent('Ничего не найдено');
    await rerender({ text: '' });
    await vi.advanceTimersByTimeAsync(0);
    expect(region()).toHaveTextContent('');
    vi.useRealTimers();
    await expectNoA11yViolations(container);
  });
});
