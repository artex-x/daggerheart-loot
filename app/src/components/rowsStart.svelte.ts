import { untrack } from 'svelte';
import type { AppState } from '../state/app.svelte.js';

/**
 * Brings the rows' start under the header, and under the sticky search row of a table, after
 * the reader asked for other rows: the redraw is shorter for a moment, so a reader deep in the
 * rows would land at a random place. A navigation places its own page. Call it while the page
 * component initializes.
 *
 * @param app the page's state
 * @param fresh what the reader asked for, the same key as the rows' `DrawShare`
 */
export function keepRowsStart(app: () => AppState, fresh: () => string): void {
  let seen = untrack(fresh);
  let nav = untrack(() => app().navigations);
  $effect(() => {
    const now = fresh();
    /* Read outside `untrack`: a navigation alone moves the stamp too. */
    const navigations = app().navigations;
    untrack(() => {
      const { env } = app();
      const moved = navigations !== nav;
      const asked = now !== seen;
      nav = navigations;
      seen = now;
      const rows = asked && !moved ? document.querySelector('[data-primary]') : null;
      if (!rows) return;
      const place = (): void => {
        const edge = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
        if (rows.getBoundingClientRect().top < edge)
          env.scroll.into(rows, { block: 'start', behavior: 'instant' });
      };
      place();
      /* A pick in a sheet: its close goes Back, and the browser restores the offset. */
      if (!document.querySelector('dialog[open]')) return;
      const again = (): void => {
        requestAnimationFrame(() => {
          if (app().navigations === navigations) place();
        });
      };
      window.addEventListener('popstate', again, { once: true });
    });
  });
}
