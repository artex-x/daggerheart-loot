/* The layout band, the large step and the short window. DESIGN.md, "The Two Breakpoints Rule", gives the
 * three widths. A port because jsdom has no `matchMedia`. */

import type { Band, ViewportPort } from './types.js';

const NARROW = '(max-width: 760px)';
const WIDE = '(min-width: 1000px)';
const LARGE = '(min-width: 1440px)';
const SHORT = '(max-height: 480px)';

export function browserViewport(): ViewportPort {
  if (typeof matchMedia !== 'function') return fakeViewport('wide');
  const narrow = matchMedia(NARROW);
  const wide = matchMedia(WIDE);
  const large = matchMedia(LARGE);
  const short = matchMedia(SHORT);
  const band = (): Band => (narrow.matches ? 'narrow' : wide.matches ? 'wide' : 'mid');
  return {
    band,
    large: () => large.matches,
    short: () => short.matches,
    onchange(cb) {
      const fire = (): void => {
        cb(band());
      };
      const all = [narrow, wide, large, short];
      for (const q of all) q.addEventListener('change', fire);
      return () => {
        for (const q of all) q.removeEventListener('change', fire);
      };
    }
  };
}

export interface FakeViewport extends ViewportPort {
  /** Moves the fake to `band` and tells every listener; `large` and `short` keep their
   *  values when absent. */
  set(band: Band, large?: boolean, short?: boolean): void;
}

export function fakeViewport(start: Band = 'wide', large = false): FakeViewport {
  let now = start;
  let big = large;
  let low = false;
  const subs = new Set<(band: Band) => void>();
  return {
    band: () => now,
    large: () => big,
    short: () => low,
    onchange(cb) {
      subs.add(cb);
      return () => {
        subs.delete(cb);
      };
    },
    set(band, large = big, short = low) {
      now = band;
      big = large;
      low = short;
      for (const cb of subs) cb(band);
    }
  };
}
