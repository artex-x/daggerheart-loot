/* The layout band and the large step. DESIGN.md, "The Two Breakpoints Rule", gives the
 * three widths. A port because jsdom has no `matchMedia`. */

import type { Band, ViewportPort } from './types.js';

const NARROW = '(max-width: 760px)';
const WIDE = '(min-width: 1000px)';
const LARGE = '(min-width: 1440px)';

export function browserViewport(): ViewportPort {
  if (typeof matchMedia !== 'function') return fakeViewport('wide');
  const narrow = matchMedia(NARROW);
  const wide = matchMedia(WIDE);
  const large = matchMedia(LARGE);
  const band = (): Band => (narrow.matches ? 'narrow' : wide.matches ? 'wide' : 'mid');
  return {
    band,
    large: () => large.matches,
    onchange(cb) {
      const fire = (): void => {
        cb(band());
      };
      narrow.addEventListener('change', fire);
      wide.addEventListener('change', fire);
      large.addEventListener('change', fire);
      return () => {
        narrow.removeEventListener('change', fire);
        wide.removeEventListener('change', fire);
        large.removeEventListener('change', fire);
      };
    }
  };
}

export interface FakeViewport extends ViewportPort {
  /** Moves the fake to `band` and tells every listener; `large` keeps its value when
   *  absent. */
  set(band: Band, large?: boolean): void;
}

export function fakeViewport(start: Band = 'wide', large = false): FakeViewport {
  let now = start;
  let big = large;
  const subs = new Set<(band: Band) => void>();
  return {
    band: () => now,
    large: () => big,
    onchange(cb) {
      subs.add(cb);
      return () => {
        subs.delete(cb);
      };
    },
    set(band, large = big) {
      now = band;
      big = large;
      for (const cb of subs) cb(band);
    }
  };
}
