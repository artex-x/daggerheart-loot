/* The pages only a signed-in reader uses, out of the first load: the account pages in one
   chunk, the print page in its own (docs/specs/FEATURES.md, "A tab older than the
   deploy"). */

import type * as Account from './accountPages.js';
import type PrintPage from './PrintPage.svelte';

export type Loader<C> = () => Promise<{ default: C }>;

const account =
  <K extends keyof typeof Account>(name: K): Loader<(typeof Account)[K]> =>
  () =>
    import('./accountPages.js').then((m) => ({ default: m[name] }));
const print: Loader<typeof PrintPage> = () => import('./PrintPage.svelte');

export const PAGES = {
  account: account('AccountPage'),
  connect: account('ConnectPage'),
  homebrew: account('HomebrewPage'),
  homebrewItem: account('HomebrewEditor'),
  list: account('ListPage'),
  lists: account('ListsPage'),
  print
};

const loaded = new WeakMap<Loader<unknown>, unknown>();

/** Returns the page of `load` when its chunk is already here, so it draws at once. */
export function loadedPage<C>(load: Loader<C>): C | undefined {
  return loaded.get(load) as C | undefined;
}

/** Loads and remembers one page. */
export async function loadPage<C>(load: Loader<C>): Promise<C> {
  const page = (await load()).default;
  loaded.set(load, page);
  return page;
}

/** Loads every page not here yet, one after another, for a signed-in reader. Stops at the
 *  first failure and says nothing: the page loads again when it opens. */
export async function loadPages(): Promise<void> {
  const loaders: Loader<unknown>[] = Object.values(PAGES);
  for (const load of loaders) {
    if (loadedPage(load)) continue;
    try {
      await loadPage(load);
    } catch {
      return;
    }
  }
}
