/* The shared state, on its own.
 *
 * `shell.test.ts` reaches this class through what the frame draws, which covers
 * the language and the lit tab and nothing else. The rest of it - which address
 * may be pinned, what a refused write does, what an old section name sets - was
 * read off the live app rather than invented, and no component asks for it yet.
 * It is tested here directly rather than left dark until a screen needs it,
 * because those are the rules that would be re-derived, differently, by whoever
 * writes that screen. */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  bundleText,
  ENTRIES_MAX,
  FILE_MAX_BYTES,
  LISTS_MAX,
  parseBundle,
  toBundle,
  type ImportList
} from '../lib/bundle.js';
import { linkedOf } from '../lib/cloudLists.js';
import { nameOf } from '../lib/i18n.js';
import { derivedKey, HOMEBREW_KEY } from '../lib/homebrew.js';
import {
  defaultTarget,
  deriveFile,
  homebrewText,
  parseHomebrew,
  rowsOf,
  subsetOf,
  toHomebrewFile,
  toHomebrewRows
} from '../lib/homebrewFile.js';
import { draftOf } from '../lib/homebrewForm.js';
import type { HeldDraft, HeldEdits } from '../lib/pending.js';
import type { Loot } from '../lib/data.js';
import { dict } from '../lib/dict.js';
import { cardVersion } from '../lib/hash.js';
import { COALESCE_MS } from '../lib/live.js';
import { LOOT_KINDS } from '../lib/std.js';
import { readDataZip } from '../lib/zip.js';
import type { Prefs } from '../lib/prefs.js';
import { KINDS, type Record_ } from '../lib/types.js';
import {
  brokenStorage,
  fakeData,
  fakeDialog,
  fakeEnv,
  fakePage,
  fakeImage,
  fakePwa,
  fakeViewport,
  fixedClock,
  memoryRouter,
  memoryStorage
} from '../ports/index.js';
import type {
  AuthRedirect,
  CloudPort,
  Env,
  FakeStoragePort,
  RouterPort,
  Session
} from '../ports/index.js';
import { fakeCloud, type FakeCloud, type FakeCloudOptions } from '../ports/fake-cloud.js';
import { lazyCloud } from '../ports/lazy-cloud.js';
import { SEED, uuid, type Seed } from '../ports/fake-cloud-seed.js';
import { seedWith } from '../test/seed.js';
import type { CloudList } from '../lib/cloudLists.js';
import {
  AppState,
  LIST_POLL_MS,
  SIGN_OUT_WAIT_MS,
  TOAST_LONG_CHARS,
  TOAST_MS
} from './app.svelte.js';

const LANG_KEY = 'dhloot.lang.v1';
const HOME_KEY = 'dhloot.home.v1';

const at = (hash: string, over: Partial<Env> = {}): Env =>
  fakeEnv({ router: memoryRouter(hash), ...over });

/** A store already holding something, the way a returning visitor's would. */
const stored = memoryStorage;

/** `memoryRouter`'s own `navigate()` announces unconditionally (its doc
 *  comment says why: it exists to catch `AppState.navigations` gaps, not to
 *  model this quirk). A real browser fires no `hashchange` at all for
 *  `location.hash = <the value it already holds>` - the one behavior this
 *  double exists for, so `navigate()` here only announces on an actual
 *  change, and `fire()` stands in for a hashchange the browser dispatches on
 *  its own (a Back/Forward landing on an address, whether or not it happens
 *  to match the current one). */
function quirkyRouter(start: string): RouterPort & { fire: (h: string) => void } {
  let hash = start;
  const listeners = new Set<(h: string) => void>();
  return {
    hash: () => hash,
    lang: () => null,
    relang() {
      /* The bar's language is not this double's concern. */
    },
    onLink: () => () => undefined,
    navigate(h) {
      if (h === hash) return;
      hash = h;
      for (const fn of listeners) fn(hash);
    },
    replace(h) {
      hash = h;
    },
    onChange(fn) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    base: () => 'https://example.test/',
    canGoBack: () => true,
    layer: () => () => undefined,
    back() {
      /* Unused by this suite's one test. */
    },
    fire(h) {
      hash = h;
      for (const fn of listeners) fn(hash);
    }
  };
}

describe('settings are read as untrusted data', () => {
  it('takes a remembered language', () => {
    const app = new AppState(at('#/roll/std', { storage: stored({ [LANG_KEY]: 'en' }) }));
    expect(app.lang).toBe('en');
  });

  it('falls back when the stored language is not one of ours', () => {
    /* The value is whatever the last version of the app wrote, or whatever
       somebody typed into a console. It must not be able to break a render. */
    const app = new AppState(at('#/roll/std', { storage: stored({ [LANG_KEY]: 'fr' }) }));
    expect(app.lang).toBe('ru');
  });

  it('refuses a pinned address that is not a section', () => {
    /* A record or a list is a snapshot: the id drifts out of the data and the
       visitor opens the app on an error. Only a section survives that. */
    for (const bad of [
      '#/i/w12',
      '#/lists/abc',
      '#/print/w1-w2',
      '#/tables/weapons',
      '#/homebrew/sets',
      '#/homebrew/new',
      'nonsense'
    ]) {
      const app = new AppState(at('', { storage: stored({ [HOME_KEY]: bad }) }));
      expect(app.home, bad).toBe('#/roll/std');
    }
  });

  it('accepts a section or a named table as the pinned address', () => {
    for (const good of ['#/roll/wondrous_environments', '#/tables/eq_weapon']) {
      const app = new AppState(at('', { storage: stored({ [HOME_KEY]: good }) }));
      expect(app.home, good).toBe(good);
    }
  });

  it('accepts #/homebrew, the one pin of every tab of «Хоумбрю»', () => {
    const app = new AppState(at('', { storage: stored({ [HOME_KEY]: '#/homebrew' }) }));
    expect(app.home).toBe('#/homebrew');
    expect(app.setHome('#/homebrew')).toBe(true);
    expect(app.setHome('#/homebrew/rules')).toBe(false);
    expect(app.home).toBe('#/homebrew');
  });

  it('accepts a bare #/tables too, the one shape the app itself no longer writes', () => {
    /* Live's own homeAllows (`git show 23c00a6^:app.js`) keeps this - `tables` is one
       of the section tabs its own list checks, not only a specific table
       name (that list was `TAB_LIST`, an identifier that lived in app.js
       alone and has no equivalent anywhere in this rewrite, so it is named
       here in prose rather than cited as something a reader could go find in
       this tree). A pin written before this fix, or by hand, still opens
       rather than silently falling back (the rewrite used to refuse it and
       lose the pin at the next boot). The writer below never produces this
       shape any more - see 'pinning'. */
    const app = new AppState(at('', { storage: stored({ [HOME_KEY]: '#/tables' }) }));
    expect(app.home).toBe('#/tables');
  });
});

describe('the address on the way in', () => {
  it('opens the pinned section when there is no address', () => {
    for (const empty of ['', '#', '#/']) {
      const env = at(empty, {
        storage: stored({ [HOME_KEY]: '#/roll/wondrous_environments' })
      });
      const app = new AppState(env);
      expect(app.hash, empty).toBe('#/roll/wondrous_environments');
    }
  });

  it('opens the default at boot and leaves the bare bar untouched when nothing is pinned', () => {
    /* Live's own boot check (`git show 23c00a6^:app.js`) never assigns `location.hash`
       when the pinned home is already the default - there is nothing to add
       - so a bare address stays bare while the default section draws. */
    const router = memoryRouter('#/');
    const app = new AppState(fakeEnv({ router }));
    expect(app.hash).toBe('#/roll/std');
    expect(router.stack).toEqual(['#/']);
  });

  it('pushes a pinned section at boot, so Back leaves the bare address behind', () => {
    /* Live's boot check is a plain assignment, not a replaceState
       (`git show 23c00a6^:app.js`), so a non-default pin is a real history entry -
       unlike the unreadable-address case below, which replaces. */
    const router = memoryRouter('');
    const app = new AppState(fakeEnv({ router, storage: stored({ [HOME_KEY]: '#/search' }) }));
    expect(app.hash).toBe('#/search');
    expect(router.stack, 'the bare address is written as the root').toEqual(['#/', '#/search']);
    expect(router.canGoBack()).toBe(true);
  });

  it('replaces an unreadable address at boot with the pinned section', () => {
    /* The live `currentRoute` fallback (`git show 23c00a6^:app.js`) answers an
       unknown address the same way whether it is met at boot or on
       navigation; see 'navigation' below for the navigation half. */
    const router = memoryRouter('#/nonsense');
    const app = new AppState(
      fakeEnv({ router, storage: stored({ [HOME_KEY]: '#/roll/wondrous_environments' }) })
    );
    expect(app.hash).toBe('#/roll/wondrous_environments');
    expect(router.stack).toEqual(['#/roll/wondrous_environments']);
  });

  it('opens a #/homebrew pin at boot, signed in, signed out and with no sign-in configured', () => {
    for (const cloud of [fakeCloud(SEED, 'gm1'), fakeCloud(SEED), null]) {
      const app = new AppState(
        at('', { cloud, storage: stored({ [HOME_KEY]: '#/homebrew' }) })
      );
      expect(app.hash).toBe('#/homebrew');
      expect(app.route).toEqual({ kind: 'homebrew', tab: 'items', key: null, filter: {} });
      /* With no sign-in configured there is no homebrew store: `App.svelte` draws not found. */
      expect(app.homebrew === null).toBe(cloud === null);
      app.stop();
    }
  });

  it('takes a #/homebrew pin from the account row', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    await cloud.prefs.save({ lang: 'ru', view: 'grid', home: '#/homebrew' });
    const app = new AppState(at('#/roll/std', { cloud }));
    app.start();
    await vi.waitFor(() => {
      expect(app.home).toBe('#/homebrew');
    });
    app.stop();
  });

  it('offers no pin of a page that needs a sign-in to a reader known to be signed out', async () => {
    const pins = (app: AppState): boolean[] =>
      ['#/lists', '#/tables/homebrew', '#/search'].map((h) => app.pinOffered(h));
    const out = new AppState(at('#/roll/std', { cloud: fakeCloud(SEED) }));
    /* Not read yet: the pin is offered. */
    expect(pins(out)).toEqual([true, true, true]);
    out.start();
    await vi.waitFor(() => {
      expect(pins(out)).toEqual([false, false, true]);
    });
    out.stop();
    const signedIn = new AppState(at('#/roll/std', { cloud: fakeCloud(SEED, 'gm1') }));
    signedIn.start();
    await vi.waitFor(() => {
      expect(signedIn.user).not.toBeUndefined();
    });
    expect(pins(signedIn)).toEqual([true, true, true]);
    signedIn.stop();
  });

  it('never overrides a real address with a preference', () => {
    /* Someone opening a shared list must land on that list, whatever this
       browser happens to prefer. */
    const app = new AppState(
      at('#/i/w12', { storage: stored({ [HOME_KEY]: '#/roll/dread' }) })
    );
    expect(app.hash).toBe('#/i/w12');
  });
});

describe('pinning', () => {
  it('pins the current address', () => {
    const app = new AppState(at('#/roll/wondrous_environments'));
    expect(app.toggleHome()).toBe(true);
    expect(app.home).toBe('#/roll/wondrous_environments');
  });

  it('pins an old roll address as its slug', () => {
    const app = new AppState(at('#/roll/wondrous'));
    expect(app.toggleHome()).toBe(true);
    expect(app.home).toBe('#/roll/wondrous_environments');
  });

  it('reads a stored old table pin as its slug', () => {
    const app = new AppState(at('', { storage: stored({ [HOME_KEY]: '#/tables/dread' }) }));
    expect(app.home).toBe('#/tables/dread_gm_toolbox');
  });

  it('keeps a stored legacy #/roll/hnf pin as written, with its source choice', () => {
    const app = new AppState(at('', { storage: stored({ [HOME_KEY]: '#/roll/hnf' }) }));
    expect(app.home).toBe('#/roll/hnf');
  });

  it('unpins the slug from its old roll address rather than storing the old id', () => {
    const storage = stored({ [HOME_KEY]: '#/roll/dread_gm_toolbox' });
    const app = new AppState(at('#/roll/dread', { storage }));
    expect(app.home).toBe('#/roll/dread_gm_toolbox');
    expect(app.toggleHome()).toBe(true);
    expect(app.home).toBe('#/roll/std');
    expect(storage.get(HOME_KEY)).toBeNull();
  });

  it('unpins back to the default, not to nothing', () => {
    const env = at('#/roll/wondrous', { storage: stored({ [HOME_KEY]: '#/roll/wondrous' }) });
    const app = new AppState(env);
    expect(app.toggleHome()).toBe(true);
    expect(app.home).toBe('#/roll/std');
    expect(env.storage.get(HOME_KEY)).toBe(null);
  });

  it('survives a browser that refuses to write, and says so', () => {
    /* The caller needs the false: it is what tells the visitor the setting did
       not stick, instead of showing a button that lies. */
    const app = new AppState(at('#/roll/wondrous', { storage: brokenStorage() }));
    expect(app.toggleHome()).toBe(false);
    expect(app.home).toBe('#/roll/std');
  });

  it('pins the address it is given, not just the one on the bar', () => {
    /* PageHead's own override, for TablesPage: a bare #/tables can be
       showing any table underneath (`lastTable`, which AppState cannot see -
       `App.svelte` does not remount the page between two `tables`
       addresses), so the caller hands over the address that is genuinely on
       screen rather than letting toggleHome fall back to `this.hash`. */
    const app = new AppState(at('#/tables'));
    expect(app.hash).toBe('#/tables');
    expect(app.toggleHome('#/tables/eq_weapon')).toBe(true);
    expect(app.home).toBe('#/tables/eq_weapon');
  });

  it('unpins the address it is given, the same way', () => {
    const env = at('#/tables', { storage: stored({ [HOME_KEY]: '#/tables/eq_weapon' }) });
    const app = new AppState(env);
    expect(app.toggleHome('#/tables/eq_weapon')).toBe(true);
    expect(app.home).toBe('#/roll/std');
    expect(env.storage.get(HOME_KEY)).toBe(null);
  });

  it('takes the address on screen when it is not given one, exactly as before', () => {
    const app = new AppState(at('#/tables/eq_weapon'));
    expect(app.toggleHome()).toBe(true);
    expect(app.home).toBe('#/tables/eq_weapon');
  });

  it('writes the language through to storage', () => {
    const env = at('#/roll/std');
    const app = new AppState(env);
    app.setLang('en');
    expect(env.storage.get(LANG_KEY)).toBe('en');
  });
});

describe('the default tables view', () => {
  const PREFS_KEY = 'dhloot.prefs.v1';

  it('defaults to list with nothing stored', () => {
    expect(new AppState(at('#/tables')).tablesView).toBe('list');
  });

  it('reads a stored grid preference', () => {
    const app = new AppState(
      at('#/tables', { storage: stored({ [PREFS_KEY]: '{"view":"grid"}' }) })
    );
    expect(app.tablesView).toBe('grid');
  });

  it('falls back to list for a value that is not a recognized view', () => {
    for (const bad of ['{not json', '{"view":"tiles"}', 'null', '[]']) {
      const app = new AppState(at('#/tables', { storage: stored({ [PREFS_KEY]: bad }) }));
      expect(app.tablesView, bad).toBe('list');
    }
  });

  it('writes the choice through to storage', () => {
    const env = at('#/tables');
    const app = new AppState(env);
    app.setTablesView('grid');
    expect(app.tablesView).toBe('grid');
    expect(env.storage.get(PREFS_KEY)).toBe(
      '{"view":"grid","printBw":false,"printCompact":false}'
    );
  });

  it('keeps the print layout in the key when the view changes', () => {
    const env = at('#/tables', {
      storage: stored({ [PREFS_KEY]: '{"view":"list","printBw":true,"printCompact":true}' })
    });
    new AppState(env).setTablesView('grid');
    expect(env.storage.get(PREFS_KEY)).toBe(
      '{"view":"grid","printBw":true,"printCompact":true}'
    );
  });
});

describe('the default print layout', () => {
  const PREFS_KEY = 'dhloot.prefs.v1';

  it('is read at boot', () => {
    const app = new AppState(
      at('#/roll/std', {
        storage: stored({ [PREFS_KEY]: '{"view":"grid","printBw":true,"printCompact":true}' })
      })
    );
    expect([app.tablesView, app.printBW, app.printCompact]).toEqual(['grid', true, true]);
  });

  it("reads live's old { view } shape as color on the standard sheet", () => {
    const app = new AppState(
      at('#/roll/std', { storage: stored({ [PREFS_KEY]: '{"view":"grid"}' }) })
    );
    expect([app.tablesView, app.printBW, app.printCompact]).toEqual(['grid', false, false]);
  });

  it('reads broken JSON as the defaults', () => {
    const app = new AppState(at('#/roll/std', { storage: stored({ [PREFS_KEY]: '{not' }) }));
    expect([app.tablesView, app.printBW, app.printCompact]).toEqual(['list', false, false]);
  });

  it('writes the whole key on a press', () => {
    const env = at('#/roll/std');
    const app = new AppState(env);
    app.setPrintBW(true);
    expect(env.storage.get(PREFS_KEY)).toBe(
      '{"view":"list","printBw":true,"printCompact":false}'
    );
    app.setPrintCompact(true);
    expect(app.printCompact).toBe(true);
    expect(env.storage.get(PREFS_KEY)).toBe(
      '{"view":"list","printBw":true,"printCompact":true}'
    );
  });
});

describe('a page switch lasts the visit', () => {
  /* A switch differs from its default for this visit. */
  const changed = (a: AppState): boolean =>
    a.shownPrintBW !== a.printBW || a.shownPrintCompact !== a.printCompact;
  const PREFS_KEY = 'dhloot.prefs.v1';
  const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

  it('changes what is shown and not the default, storing nothing', () => {
    const env = at('#/roll/std');
    const app = new AppState(env);
    expect(changed(app)).toBe(false);
    app.showPrintBW(true);
    app.showPrintCompact(true);
    app.showTablesView('grid');
    expect([app.shownPrintBW, app.shownPrintCompact, app.shownTablesView]).toEqual([
      true,
      true,
      'grid'
    ]);
    expect([app.printBW, app.printCompact, app.tablesView]).toEqual([false, false, 'list']);
    expect(changed(app)).toBe(true);
    expect(env.storage.get(PREFS_KEY)).toBeNull();
  });

  it('clears the change when the switch is back on the default', () => {
    const app = new AppState(at('#/roll/std'));
    app.showPrintBW(true);
    app.showPrintCompact(true);
    app.showPrintBW(false);
    expect(changed(app)).toBe(true);
    app.showPrintCompact(false);
    expect(changed(app)).toBe(false);
    app.showTablesView('grid');
    app.showTablesView('list');
    expect(app.shownTablesView).toBe(app.tablesView);
  });

  it("drops a page's pick when the Display section sets the default", () => {
    const app = new AppState(at('#/roll/std'));
    app.showPrintBW(true);
    app.showTablesView('grid');
    app.showPrintCompact(true);
    app.setPrintBW(false);
    app.setTablesView('list');
    app.setPrintCompact(false);
    expect([app.shownPrintBW, app.shownTablesView, app.shownPrintCompact]).toEqual([
      false,
      'list',
      false
    ]);
    expect(changed(app)).toBe(false);
  });

  it('starts a new visit from the default over the same storage', () => {
    const env = at('#/roll/std', {
      storage: stored({ [PREFS_KEY]: '{"view":"grid","printBw":true,"printCompact":false}' })
    });
    const first = new AppState(env);
    first.showPrintBW(false);
    first.showTablesView('list');
    const next = new AppState(env);
    expect([next.shownPrintBW, next.shownTablesView, changed(next)]).toEqual([
      true,
      'grid',
      false
    ]);
  });

  it('saves nothing to the account, signed in', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const save = vi.spyOn(cloud.prefs, 'save');
    const storage = memoryStorage();
    const app = new AppState(fakeEnv({ router: memoryRouter('#/roll/std'), storage, cloud }));
    app.start();
    await flush();
    const before = storage.get(PREFS_KEY);
    app.showTablesView('list');
    app.showPrintBW(false);
    app.showPrintCompact(false);
    await flush();
    expect(save).not.toHaveBeenCalled();
    expect(storage.get(PREFS_KEY)).toBe(before);
    expect([app.tablesView, app.printBW, app.printCompact]).toEqual(['grid', true, true]);
    app.stop();
  });

  it("moves the default on the account's answer and keeps a page's pick", async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const storage = memoryStorage();
    const app = new AppState(fakeEnv({ router: memoryRouter('#/roll/std'), storage, cloud }));
    app.start();
    await flush();
    app.showPrintCompact(false);
    await cloud.prefs.save({ view: 'list', printBw: false });
    storage.fireExternalChange(null);
    await flush();
    expect([app.tablesView, app.printBW, app.printCompact]).toEqual(['list', false, true]);
    expect([app.shownTablesView, app.shownPrintBW, app.shownPrintCompact]).toEqual([
      'list',
      false,
      false
    ]);
    expect(changed(app)).toBe(true);
    app.stop();
  });
});

describe('the install link', () => {
  it('is offered where the app is not installed', () => {
    expect(new AppState(at('#/roll/std')).showInstall).toBe(true);
  });

  it('is not offered inside the installed app', () => {
    expect(
      new AppState(at('#/roll/std', { pwa: fakePwa({ standalone: true }) })).showInstall
    ).toBe(false);
  });
});

const HID = '00000000-0000-4000-8000-000000000511';

describe('links to hand somebody else', () => {
  it('follow the language on screen', () => {
    const app = new AppState(at('#/roll/std'));
    expect(app.linkToRecord({ id: 'w1' } as Record_)).toBe('https://example.test/i/w1');
    expect(app.linkTo('#/lists')).toBe('https://example.test/lists');
    app.setLang('en');
    expect(app.linkToRecord({ id: 'w1' } as Record_)).toBe('https://example.test/i/en/w1');
    expect(app.linkTo('#/lists')).toBe('https://example.test/en/lists');
  });

  it("carry the record's card version when the build's map holds it", () => {
    const app = new AppState(
      at('#/roll/std', { data: fakeData({ items: {} }, { w1: 'k3x9a1' }) })
    );
    expect(app.linkToRecord({ id: 'w1' } as Record_)).toBe(
      'https://example.test/i/w1?v=k3x9a1'
    );
    expect(app.linkToRecord({ id: 'w2' } as Record_)).toBe('https://example.test/i/w2');
    app.setLang('en');
    expect(app.linkToRecord({ id: 'w1' } as Record_)).toBe(
      'https://example.test/i/en/w1?v=k3x9a1'
    );
  });

  it('keep the app address for every card family in a build with no preview host', () => {
    const app = new AppState(at('#/roll/std'));
    const hb = { id: 'hb_emberaxeaaaaaaaa', src: 'homebrew', hid: HID } as unknown as Record_;
    expect(app.linkToRecord(hb)).toBe(
      'https://example.test/h/' + HID + '?v=' + cardVersion(hb)
    );
    expect(app.linkTo('#/s/tok', 'v1')).toBe('https://example.test/s/tok?v=v1');
    expect(app.linkTo('#/p/AbCdEf123456')).toBe('https://example.test/p/AbCdEf123456');
    expect(app.linkTo('#/tables/core_item')).toBe('https://example.test/tables/core_item');
  });
});

describe('links through the preview host', () => {
  const ORIGIN = 'https://daggerheart-loot.pages.dev';
  const hb = (over: object = {}): Record_ =>
    ({
      id: 'hb_emberaxeaaaaaaaa',
      src: 'homebrew',
      kind: 'item',
      hid: HID,
      ru: 'Топор',
      en: 'Axe',
      ...over
    }) as unknown as Record_;

  it("hand out an item's preview link, versioned by the record, in the language on screen", () => {
    const app = new AppState(at('#/roll/std', { preview: ORIGIN }));
    const v = cardVersion(hb());
    expect(app.linkToRecord(hb())).toBe(`${ORIGIN}/h/${HID}?v=${v}`);
    expect(app.linkToRecord(hb({ ru: 'Другой топор' }))).not.toBe(`${ORIGIN}/h/${HID}?v=${v}`);
    expect(app.linkToRecord(hb({ img: 'q1.webp' }))).not.toBe(`${ORIGIN}/h/${HID}?v=${v}`);
    app.setLang('en');
    expect(app.linkToRecord(hb())).toBe(`${ORIGIN}/en/h/${HID}?v=${v}`);
  });

  it('keep a catalog record on the app root and hand out every other address on the host', () => {
    /* On the site's host the app and the card host are one origin: every path is the app. */
    const app = new AppState(at('#/roll/std', { preview: ORIGIN }));
    expect(app.linkToRecord({ id: 'w1' } as Record_)).toBe('https://example.test/i/w1');
    expect(app.linkTo('#/lists')).toBe(ORIGIN + '/lists');
    expect(app.linkTo('#/l/ABC')).toBe(ORIGIN + '/l/ABC');
    expect(app.linkTo('#/tables/homebrew/f_src-hb_alderworkshopaaa')).toBe(
      ORIGIN + '/tables/homebrew/f_src-hb_alderworkshopaaa'
    );
  });

  it('put v on a share link only, and none on a print set or a table', () => {
    const app = new AppState(at('#/roll/std', { preview: ORIGIN }));
    expect(app.linkTo('#/s/tok', 'v1')).toBe(ORIGIN + '/s/tok?v=v1');
    expect(app.linkTo('#/p/AbCdEf123456')).toBe(ORIGIN + '/p/AbCdEf123456');
    expect(app.linkTo('#/tables/core_item')).toBe(ORIGIN + '/tables/core_item');
  });
});

describe('which tab is lit', () => {
  it('lights the section a route belongs to', () => {
    /* A section id carries its prefix - see SECTIONS in lib/types.ts */
    expect(new AppState(at('#/roll/dread')).section).toBe('roll/dread');
    expect(new AppState(at('#/tables/eq_weapon')).section).toBe('tables');
  });

  it('lights nothing on a record, a list page or a print sheet', () => {
    /* The live `renderTabs` (`git show 23c00a6^:app.js`) compares against the raw route
       string, and a list route - `l/...` or `lists/...` - is never that string,
       so no tab is lit there either, Lists included. */
    expect(new AppState(at('#/i/w12')).section).toBe(null);
    expect(new AppState(at('#/p/set-twocards')).section).toBe(null);
    expect(new AppState(at('#/lists/abc')).section).toBe(null);
    expect(new AppState(at('#/l/eyJ')).section).toBe(null);
  });
});

describe('the roll job', () => {
  it('opens the pinned start section when it is a roll section and no roll was shown', () => {
    const app = new AppState(
      at('#/tables/eq_weapon', { storage: stored({ [HOME_KEY]: '#/roll/vault_of_ages' }) })
    );
    expect(app.rollHash).toBe('#/roll/vault_of_ages');
  });

  it('opens the last roll section of this tab', () => {
    const router = memoryRouter('#/roll/std');
    const app = new AppState(fakeEnv({ router }));
    app.start();
    router.navigate('#/roll/dread');
    router.navigate('#/tables');
    expect(app.rollHash).toBe('#/roll/dread_gm_toolbox');
    app.stop();
  });

  it('remembers the canonical section of a legacy name, not its address', () => {
    const router = memoryRouter('#/tables');
    const app = new AppState(fakeEnv({ router }));
    app.start();
    router.navigate('#/roll/hnf');
    router.navigate('#/search');
    expect(app.rollHash).toBe('#/roll/std');
    app.stop();
  });

  it('opens the Core rules when the pin is not a roll section and no roll was shown', () => {
    const app = new AppState(
      at('#/search', { storage: stored({ [HOME_KEY]: '#/tables/eq_weapon' }) })
    );
    expect(app.rollHash).toBe('#/roll/std');
  });
});

describe('navigation', () => {
  it('follows the address bar once started, and lets go on stop', () => {
    const router = memoryRouter('#/roll/std');
    const app = new AppState(fakeEnv({ router }));
    const stop = app.start();

    router.navigate('#/tables/eq_armor');
    expect(app.hash).toBe('#/tables/eq_armor');
    expect(app.section).toBe('tables');

    stop();
    router.navigate('#/lists');
    expect(app.hash, 'a stopped listener must not keep writing').toBe('#/tables/eq_armor');
  });

  it('is safe to stop twice', () => {
    const app = new AppState(at('#/roll/std'));
    app.start();
    app.stop();
    expect(() => {
      app.stop();
    }).not.toThrow();
  });

  it('stop() also hides a standing toast', () => {
    vi.useFakeTimers();
    const app = new AppState(at('#/roll/std'));
    app.start();
    app.say(() => 'one');
    expect(app.toast).not.toBeNull();
    app.stop();
    expect(app.toast).toBeNull();
    vi.useRealTimers();
  });

  it('does not double-count a navigation go() itself just wrote, once start() is listening', () => {
    /* Without the guard, a fake router's synchronous announce meant go()'s
       own bookkeeping and the router handler it triggered both counted the
       same navigation - reachable only once both start() and go() are used
       together, which no prior test did. */
    const router = memoryRouter('#/roll/std');
    const app = new AppState(fakeEnv({ router }));
    app.start();
    app.go('#/lists');
    expect(app.navigations).toBe(1);
    expect(app.hash).toBe('#/lists');
  });

  it('falls back home when go() itself is handed an unreadable hash', () => {
    const router = memoryRouter('#/tables');
    const app = new AppState(fakeEnv({ router, storage: stored({ [HOME_KEY]: '#/search' }) }));
    app.go('#/nonsense');
    expect(app.hash).toBe('#/search');
  });

  it('moving by hand pushes and updates in one step', () => {
    const router = memoryRouter('#/roll/std');
    const app = new AppState(fakeEnv({ router }));
    app.go('#/lists');
    expect(app.hash).toBe('#/lists');
    expect(router.hash()).toBe('#/lists');
    expect(router.canGoBack()).toBe(true);
  });

  it('an old section name still sets which books the roll draws from', () => {
    /* Links to the pre-merge sections are in other people's chat logs, and they
       carry the source in the name. See docs/specs/ROUTES.md. */
    const app = new AppState(at('#/roll/core'));
    expect(app.source).toEqual({ core: true, hnf: false });

    app.start();
    app.go('#/roll/hnf');
    expect(app.source).toEqual({ core: false, hnf: true });
  });

  it('keeps the last source when a route says nothing about it', () => {
    const app = new AppState(at('#/roll/core'));
    app.start();
    app.go('#/tables/eq_weapon');
    expect(app.source).toEqual({ core: true, hnf: false });
  });

  it('reaching a bare address by navigating draws the default, not the pinned section, and leaves the bar bare', () => {
    /* Unlike boot (above), a bare address met after the app is already
       running never consults the pinned home - live's own home check runs
       once at boot only (`git show 23c00a6^:app.js`) - so it always lands on
       `#/roll/std`. */
    const router = memoryRouter('#/tables');
    const app = new AppState(fakeEnv({ router, storage: stored({ [HOME_KEY]: '#/search' }) }));
    app.start();
    router.navigate('#/');
    expect(app.hash).toBe('#/roll/std');
    expect(router.stack).toEqual(['#/tables', '#/']);
  });

  it('reaching an unreadable address by navigating replaces it with the pinned section', () => {
    /* The same fallback rule the boot branch above uses for an unknown
       kind. */
    const router = memoryRouter('#/tables');
    const app = new AppState(fakeEnv({ router, storage: stored({ [HOME_KEY]: '#/search' }) }));
    app.start();
    router.navigate('#/nonsense');
    expect(app.hash).toBe('#/search');
    expect(router.stack).toEqual(['#/tables', '#/search']);
  });
});

describe('replace vs navigate', () => {
  it('rewrites the address and counts as a navigation when go() does it', () => {
    const router = memoryRouter('#/tables');
    const app = new AppState(fakeEnv({ router }));
    expect(app.navigations).toBe(0);
    app.go('#/lists');
    expect(app.hash).toBe('#/lists');
    expect(router.stack).toEqual(['#/tables', '#/lists']);
    expect(app.navigations).toBe(1);
  });

  it('rewrites the address in place and does not count as a navigation', () => {
    const router = memoryRouter('#/tables');
    const app = new AppState(fakeEnv({ router }));
    app.replace('#/tables/f_kind-item');
    expect(app.hash).toBe('#/tables/f_kind-item');
    expect(router.hash()).toBe('#/tables/f_kind-item');
    expect(router.stack).toHaveLength(1);
    expect(app.navigations).toBe(0);
  });

  it('counts an address that changed underneath it, from start()', () => {
    const router = memoryRouter('#/tables');
    const app = new AppState(fakeEnv({ router }));
    app.start();
    router.navigate('#/lists');
    expect(app.navigations).toBe(1);
  });

  it('tells a followed link from a Back or Forward in `arrival`', () => {
    const router = memoryRouter('#/tables');
    const app = new AppState(fakeEnv({ router }));
    app.start();
    app.go('#/lists');
    expect(app.arrival).toBe('go');
    router.navigate('#/search'); // the address moved under the app, as a Back does
    expect(app.arrival).toBe('history');
    app.go('#/tables');
    expect(app.arrival).toBe('go');
    app.stop();
  });

  it('drops the ticks and their taken counts in untick() and keeps the mode', () => {
    const app = new AppState(fakeEnv({ router: memoryRouter('#/tables') }));
    app.selecting = true;
    app.sel.add('ci1');
    app.picked.set('ci1', 2);
    app.untick();
    expect([app.sel.size, app.picked.size, app.selecting]).toEqual([0, 0, true]);
  });

  it("does not swallow a later Back/Forward landing on go()'s own unchanged target", () => {
    /* go(X) used to set #expectHash unconditionally, even when X is already
       the address showing - a real browser then fires no hashchange for that
       write, so nothing ever cleared it. A subsequent Back/Forward landing on
       exactly X arrived past that guard and was swallowed as if it were go()'s
       own echo, though it never was: go() itself changed nothing that time. */
    const router = quirkyRouter('#/roll/std');
    const app = new AppState(fakeEnv({ router }));
    app.start();

    app.go('#/lists');
    expect(app.navigations).toBe(1);

    app.go('#/lists'); // same target go() already wrote - real browser: silent
    expect(app.navigations).toBe(2);

    router.fire('#/lists'); // a genuine Back/Forward landing on that address
    expect(app.navigations).toBe(3);
  });
});

describe('the address bar in its path form', () => {
  const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
  const withMap = (router: ReturnType<typeof memoryRouter>, over: Partial<Env> = {}): Env =>
    fakeEnv({ router, data: fakeData({ items: {} }, { w1: 'k3x9a1' }), ...over });

  it('pushes the path form on go() and counts one navigation', () => {
    const router = memoryRouter('#/roll/std');
    const app = new AppState(fakeEnv({ router }));
    app.start();
    app.go('#/lists');
    expect(router.stack).toEqual(['#/roll/std', '#/lists']);
    expect(router.bar()).toBe('/lists');
    expect(app.navigations).toBe(1);
    app.stop();
  });

  it('adds no entry for the address already showing, and still counts one navigation', () => {
    const router = memoryRouter('#/roll/std');
    const app = new AppState(fakeEnv({ router }));
    app.start();
    app.go('#/roll/std');
    expect(router.stack).toEqual(['#/roll/std']);
    expect(app.navigations).toBe(1);
    app.stop();
  });

  it('takes a link click through go()', () => {
    const router = memoryRouter('#/roll/std');
    const app = new AppState(fakeEnv({ router }));
    app.start();
    expect(router.click('/lists')).toBe(true);
    expect(app.hash).toBe('#/lists');
    expect(router.bar()).toBe('/lists');
    app.stop();
    expect(router.click('/search'), 'stop() removes the link listener').toBe(false);
  });

  it('opens an English address in English with nothing stored, and stores it', () => {
    const router = memoryRouter('#/lists', 'en');
    const storage = memoryStorage();
    const app = new AppState(fakeEnv({ router, storage }));
    expect(app.lang).toBe('en');
    expect(storage.get(LANG_KEY)).toBe('en');
    expect(router.bar()).toBe('/en/lists');
  });

  it('opens an English address in English when the storage refuses the language', () => {
    const router = memoryRouter('#/lists', 'en');
    const app = new AppState(fakeEnv({ router, storage: brokenStorage() }));
    expect(app.lang).toBe('en');
    expect(router.bar()).toBe('/en/lists');
  });

  it('keeps a stored language over the address, and the bar follows the screen', () => {
    const router = memoryRouter('#/lists', 'en');
    const app = new AppState(fakeEnv({ router, storage: stored({ [LANG_KEY]: 'ru' }) }));
    expect(app.lang).toBe('ru');
    expect(router.bar()).toBe('/lists');
  });

  it('rewrites the bar in place on a language switch', () => {
    const router = memoryRouter('#/roll/std');
    const app = new AppState(fakeEnv({ router }));
    app.setLang('en');
    expect(router.bar()).toBe('/en/roll/std');
    expect(router.stack).toHaveLength(1);
  });

  it("rewrites the bar to the account's language after a sign-in", async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    await cloud.prefs.save({ lang: 'en' });
    const router = memoryRouter('#/lists');
    const app = new AppState(fakeEnv({ router, cloud }));
    app.start();
    await flush();
    expect(app.lang).toBe('en');
    expect(router.bar()).toBe('/en/lists');
    app.stop();
  });

  it("rewrites the bar to another tab's language", () => {
    const storage = memoryStorage();
    const router = memoryRouter('#/lists');
    const app = new AppState(fakeEnv({ router, storage }));
    app.start();
    storage.set(LANG_KEY, 'en');
    storage.fireExternalChange(LANG_KEY);
    expect(router.bar()).toBe('/en/lists');
    app.stop();
  });

  it("carries a catalog record's card version at once, and a navigation drops it", () => {
    const router = memoryRouter('#/i/w1');
    const app = new AppState(withMap(router));
    app.start();
    expect(router.bar()).toBe('/i/w1?v=k3x9a1');
    app.go('#/lists');
    expect(router.bar()).toBe('/lists');
    router.back();
    expect(app.hash).toBe('#/i/w1');
    expect(router.bar(), 'Back to a record').toBe('/i/w1?v=k3x9a1');
    app.go('#/i/hb_emberaxeaaaaaaaa');
    expect(router.bar(), 'an own item has no card version').toBe('/i/hb_emberaxeaaaaaaaa');
    app.stop();
  });

  it('writes a typed old address in its path form, in the same entry', () => {
    const router = memoryRouter('#/roll/std');
    const app = new AppState(withMap(router));
    app.start();
    router.navigate('#/i/w1');
    expect(app.hash).toBe('#/i/w1');
    expect(router.stack).toEqual(['#/roll/std', '#/i/w1']);
    expect(router.bar()).toBe('/i/w1?v=k3x9a1');
    app.stop();
  });

  it('writes a page version only for the address still showing', () => {
    const router = memoryRouter('#/s/tok');
    const app = new AppState(fakeEnv({ router }));
    app.setBarVersion('#/s/tok', 'v1');
    expect(router.bar()).toBe('/s/tok?v=v1');
    app.go('#/lists');
    app.setBarVersion('#/s/tok', 'v2');
    expect(router.bar()).toBe('/lists');
    app.setBarVersion('#/lists', undefined);
    expect(router.bar()).toBe('/lists');
  });

  it('hands out the bar as the link of every card family, with or without a preview host', () => {
    for (const preview of ['', 'https://example.test']) {
      for (const lang of ['ru', 'en'] as const) {
        const router = memoryRouter('#/roll/std');
        const app = new AppState(fakeEnv({ router, preview }));
        app.setLang(lang);
        for (const [hash, v] of [
          ['#/h/' + HID, 'v1'],
          ['#/s/tok', 'v2'],
          ['#/p/AbCdEf123456', undefined],
          ['#/tables/core_item', undefined]
        ] as const) {
          app.go(hash);
          app.setBarVersion(hash, v);
          expect(app.linkTo(hash, v), hash + ' ' + lang).toBe(
            'https://example.test' + router.bar()
          );
        }
      }
    }
  });
});

describe('the add-to-list menu', () => {
  it('clears on go(), and on a navigation the router announces', () => {
    const router = memoryRouter('#/i/ci1');
    const app = new AppState(fakeEnv({ router }));
    app.start();

    app.menuFor = 'ci1';
    app.go('#/i/q1');
    expect(app.menuFor).toBe('');

    app.menuFor = 'q1';
    router.navigate('#/lists');
    expect(app.menuFor).toBe('');
  });

  it('survives replace() - a filter pick must not fold an open menu', () => {
    const app = new AppState(fakeEnv({ router: memoryRouter('#/tables') }));
    app.menuFor = 'sel';
    app.replace('#/tables/f_kind-item');
    expect(app.menuFor).toBe('sel');
  });
});

describe('the layout band', () => {
  it('starts from the viewport port and follows it until stop', () => {
    const viewport = fakeViewport('narrow');
    const app = new AppState(fakeEnv({ viewport }));
    expect(app.band).toBe('narrow');
    app.start();
    viewport.set('mid');
    expect(app.band).toBe('mid');
    expect(app.large).toBe(false);
    viewport.set('wide', true);
    expect([app.large, app.short]).toEqual([true, false]);
    viewport.set('wide', true, true);
    expect(app.short).toBe(true);
    viewport.set('mid', false);
    app.stop();
    viewport.set('wide');
    expect(app.band).toBe('mid');
  });
});

describe('the selection', () => {
  it('holds a page bar in memory, empty by default', () => {
    const app = new AppState(fakeEnv({ router: memoryRouter('#/tables') }));
    expect(app.pageBar).toBeNull();
    const bar = (() => {}) as never;
    app.pageBar = bar;
    expect(app.pageBar).toBe(bar);
  });

  it('leaves the selection mode with the ticks, and keeps the drawn ids apart', () => {
    const router = memoryRouter('#/tables/core_item');
    const app = new AppState(fakeEnv({ router }));
    app.start();
    app.selecting = true;
    app.setSelectable(['ci1', 'ci2']);
    app.sel.add('ci1');
    app.clearSel();
    expect([app.selecting, app.sel.size, app.selectable]).toEqual([false, 0, ['ci1', 'ci2']]);
    app.selecting = true;
    app.go('#/tables/eq_weapon');
    expect(app.selecting).toBe(false);
    app.stop();
  });

  it('clears on go(), and on a navigation the router announces', () => {
    const router = memoryRouter('#/tables');
    const app = new AppState(fakeEnv({ router }));
    app.start();

    app.sel.add('ci1');
    app.go('#/tables/eq_weapon');
    expect(app.sel.size).toBe(0);

    app.sel.add('ci1');
    router.navigate('#/lists');
    expect(app.sel.size).toBe(0);
  });

  it('keeps the ticks and their counts between two «Хоумбрю» tabs, and clears them on any other navigation', () => {
    const router = memoryRouter('#/homebrew');
    const app = new AppState(fakeEnv({ router }));
    app.start();
    const tick = (): void => {
      app.sel.add('hb_engravedringaaaa');
      app.picked.set('hb_engravedringaaaa', 2);
    };
    tick();
    app.go('#/homebrew/sources');
    router.navigate('#/homebrew/sets/hb_aldersetaaaaaaaa');
    app.go('#/homebrew');
    expect([...app.sel]).toEqual(['hb_engravedringaaaa']);
    expect(app.picked.get('hb_engravedringaaaa')).toBe(2);

    app.go('#/homebrew/hb_engravedringaaaa');
    expect(app.sel.size).toBe(0);
    expect(app.picked.size).toBe(0);

    app.go('#/homebrew');
    tick();
    router.navigate('#/lists');
    expect(app.sel.size).toBe(0);

    tick();
    app.go('#/homebrew/rules');
    expect(app.sel.size).toBe(0);
    expect(app.picked.size).toBe(0);
    app.stop();
  });

  it('keeps the ticks between two #/tables/homebrew addresses, and clears them on leaving the table', () => {
    const router = memoryRouter('#/tables/homebrew');
    const app = new AppState(fakeEnv({ router }));
    app.start();
    app.sel.add('hb_emberaxeaaaaaaaa');
    app.go('#/tables/homebrew/f_src-hb');
    router.navigate('#/tables/homebrew/hb_sectbladesaaaaaa');
    app.go('#/tables/homebrew');
    expect([...app.sel]).toEqual(['hb_emberaxeaaaaaaaa']);

    app.go('#/tables/core_item');
    expect(app.sel.size).toBe(0);

    app.go('#/tables/homebrew');
    app.sel.add('hb_emberaxeaaaaaaaa');
    router.navigate('#/homebrew');
    expect(app.sel.size).toBe(0);
    app.sel.add('hb_emberaxeaaaaaaaa');
    app.go('#/tables/homebrew');
    expect(app.sel.size).toBe(0);
    app.stop();
  });

  it('survives replace() - a filter pick must not drop the ticks', () => {
    const app = new AppState(fakeEnv({ router: memoryRouter('#/tables') }));
    app.sel.add('ci1');
    app.replace('#/tables/f_kind-item');
    expect([...app.sel]).toEqual(['ci1']);
  });

  it('clearSel empties the selection and folds an open menu', () => {
    const app = new AppState(fakeEnv({ router: memoryRouter('#/tables') }));
    app.sel.add('ci1');
    app.sel.add('q1');
    app.menuFor = 'sel';
    app.clearSel();
    expect(app.sel.size).toBe(0);
    expect(app.menuFor).toBe('');
  });

  it('toggleSel adds an absent id and removes a present one', () => {
    const app = new AppState(fakeEnv({ router: memoryRouter('#/tables') }));
    app.toggleSel('ci1');
    expect([...app.sel]).toEqual(['ci1']);
    app.toggleSel('ci1');
    expect(app.sel.size).toBe(0);
  });

  it('drops every taken count on go() and on clearSel()', () => {
    const app = new AppState(fakeEnv({ router: memoryRouter('#/tables') }));
    app.sel.add('ci1');
    app.pick('ci1', 2);
    app.go('#/lists');
    expect(app.picked.size).toBe(0);

    app.sel.add('ci1');
    app.pick('ci1', 2);
    app.clearSel();
    expect(app.picked.size).toBe(0);
  });

  it('drops the taken count of an id unticked through toggleSel', () => {
    const app = new AppState(fakeEnv({ router: memoryRouter('#/tables') }));
    app.toggleSel('ci1');
    app.toggleSel('q1');
    app.pick('ci1', 2);
    app.pick('q1', 3);
    app.toggleSel('ci1');
    expect([...app.picked]).toEqual([['q1', 3]]);
  });

  it('keepTicksIn drops the ticks and counts of entries not in the list', () => {
    const app = new AppState(fakeEnv({ router: memoryRouter('#/tables') }));
    app.toggleSel('ci1');
    app.toggleSel('cc1');
    app.toggleSel('q1');
    app.pick('ci1', 2);
    app.pick('cc1', 3);
    app.keepTicksIn(['cc1', 'q1', 'q2']);
    expect([...app.sel]).toEqual(['cc1', 'q1']);
    expect([...app.picked]).toEqual([['cc1', 3]]);
  });

  it('shared starts null', () => {
    const app = new AppState(fakeEnv({ router: memoryRouter('#/tables') }));
    expect(app.shared).toBeNull();
  });
});

describe('the kind filter', () => {
  it('a fresh app has all three kinds on', () => {
    const app = new AppState(fakeEnv({ router: memoryRouter('#/tables') }));
    expect(app.kinds).toEqual({ item: true, consumable: true, equip: true });
  });

  it('toggleKind turns one off and raises no toast', () => {
    const app = new AppState(fakeEnv({ router: memoryRouter('#/tables') }));
    app.toggleKind('consumable', KINDS);
    expect(app.kinds.consumable).toBe(false);
    expect(app.toast).toBeNull();
  });

  it('refuses to turn the last one off, among the row the chip sits in', () => {
    const app = new AppState(fakeEnv({ router: memoryRouter('#/tables') }));
    app.toggleKind('item', KINDS);
    app.toggleKind('equip', KINDS);
    app.toggleKind('consumable', KINDS);
    expect(app.kinds.consumable).toBe(true);
    expect(app.toast).toEqual({
      msg: 'Нужен хотя бы один тип',
      mode: 'err',
      action: undefined
    });
  });

  it('over LOOT_KINDS the judgment ignores equip', () => {
    const app = new AppState(fakeEnv({ router: memoryRouter('#/tables') }));
    app.toggleKind('consumable', KINDS);
    /* `equip` is still on, but the roll pages never offer it as a chip - the
       judgment has to look only at the row it is asked about. */
    app.toggleKind('item', LOOT_KINDS);
    expect(app.kinds.item).toBe(true);
    expect(app.toast?.msg).toBe('Нужен хотя бы один тип');
  });

  it('pickKind picks one kind for search, and the last pick off returns to all three', () => {
    const app = new AppState(fakeEnv({ router: memoryRouter('#/search') }));
    app.pickKind('equip');
    expect(app.searchKinds).toEqual({ item: false, consumable: false, equip: true });
    app.pickKind('item');
    expect(app.searchKinds).toEqual({ item: true, consumable: false, equip: true });
    app.pickKind('item');
    app.pickKind('equip');
    expect(app.searchKinds).toEqual({ item: true, consumable: true, equip: true });
    expect(app.toast).toBeNull();
  });

  it('resetKinds returns search to all three', () => {
    const app = new AppState(fakeEnv({ router: memoryRouter('#/search') }));
    app.pickKind('consumable');
    app.resetKinds();
    expect(app.searchKinds).toEqual({ item: true, consumable: true, equip: true });
  });

  it("leaves the roll pages' kinds on when search picks equipment", () => {
    const app = new AppState(fakeEnv({ router: memoryRouter('#/search') }));
    app.pickKind('equip');
    expect(app.kinds).toEqual({ item: true, consumable: true, equip: true });
  });

  it('is left alone by go() and by a navigation the router announces', () => {
    const router = memoryRouter('#/roll/std');
    const app = new AppState(fakeEnv({ router }));
    app.start();
    app.toggleKind('consumable', KINDS);
    app.go('#/tables');
    expect(app.kinds.consumable).toBe(false);
    router.navigate('#/lists');
    expect(app.kinds.consumable).toBe(false);
  });
});

describe('an old list link', () => {
  it('keeps a plain and a packed #/l/ address at construction, read as retired', () => {
    for (const hash of ['#/l/abc', '#/l/~abc']) {
      const router = memoryRouter(hash);
      const app = new AppState(fakeEnv({ router }));
      expect(app.route).toEqual({ kind: 'listRetired' });
      expect(app.hash).toBe(hash);
      expect(router.hash()).toBe(hash);
    }
  });

  it('keeps the address the router announces after start(), and one go() writes', () => {
    const router = memoryRouter('#/tables');
    const app = new AppState(fakeEnv({ router }));
    app.start();
    router.navigate('#/l/~abc');
    expect(app.hash).toBe('#/l/~abc');
    app.go('#/l/abc');
    expect(app.hash).toBe('#/l/abc');
    expect(router.hash()).toBe('#/l/abc');
  });
});

describe('the toast', () => {
  it('stays until the next one replaces it on a clock that holds toasts', () => {
    vi.useFakeTimers();
    const clock = { now: () => 0, holdsToasts: () => true };
    const app = new AppState(fakeEnv({ router: memoryRouter('#/i/ci1'), clock }));
    app.say(() => 'Раз');
    vi.advanceTimersByTime(60_000);
    expect(app.toast?.msg).toBe('Раз');
    app.say(() => 'Два', { error: true });
    vi.advanceTimersByTime(60_000);
    expect(app.toast?.msg).toBe('Два');
    app.hideToast();
    expect(app.toast).toBeNull();
    vi.useRealTimers();
  });

  it('pins the four durations of the Reading Time Rule', () => {
    expect(TOAST_MS).toEqual({ plain: 4000, error: 7000, action: 7000, long: 10000 });
    expect(TOAST_LONG_CHARS).toBe(80);
  });

  it('shows a plain notice for its plain time', () => {
    vi.useFakeTimers();
    const app = new AppState(fakeEnv({ router: memoryRouter('#/i/ci1') }));
    app.say(() => 'Добавлено в «Клад дракона»');
    expect(app.toast).toEqual({
      msg: 'Добавлено в «Клад дракона»',
      mode: '',
      action: undefined
    });

    vi.advanceTimersByTime(TOAST_MS.plain - 1);
    expect(app.toast).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(app.toast).toBeNull();
    vi.useRealTimers();
  });

  it('shows an error for its error time', () => {
    vi.useFakeTimers();
    const app = new AppState(fakeEnv({ router: memoryRouter('#/i/ci1') }));
    app.say(() => 'Сначала назовите список', { error: true });
    expect(app.toast?.mode).toBe('err');

    vi.advanceTimersByTime(TOAST_MS.error - 1);
    expect(app.toast).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(app.toast).toBeNull();
    vi.useRealTimers();
  });

  it('gives a toast with an email address the long class', () => {
    vi.useFakeTimers();
    const app = new AppState(fakeEnv({ router: memoryRouter('#/i/ci1') }));
    app.say(() => 'Напишите на a@b.ru', { error: true });
    vi.advanceTimersByTime(TOAST_MS.long - 1);
    expect(app.toast).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(app.toast).toBeNull();
    vi.useRealTimers();
  });

  it('gives a toast of more than 80 characters in either language the long class', () => {
    vi.useFakeTimers();
    const app = new AppState(fakeEnv({ router: memoryRouter('#/i/ci1') }));
    app.say((_, lang) => (lang === 'en' ? 'x'.repeat(TOAST_LONG_CHARS + 1) : 'коротко'));
    vi.advanceTimersByTime(TOAST_MS.long - 1);
    expect(app.toast?.msg).toBe('коротко');
    vi.advanceTimersByTime(1);
    expect(app.toast).toBeNull();
    /* At the limit itself the class stays plain. */
    app.say(() => 'x'.repeat(TOAST_LONG_CHARS));
    vi.advanceTimersByTime(TOAST_MS.plain);
    expect(app.toast).toBeNull();
    vi.useRealTimers();
  });

  it('shows an action for its action time', () => {
    vi.useFakeTimers();
    const app = new AppState(fakeEnv({ router: memoryRouter('#/i/ci1') }));
    const run = vi.fn();
    app.say(() => 'Убрано из списка: «Клад»', { action: { label: () => 'Вернуть', run } });
    expect(app.toast?.mode).toBe('act');
    expect(app.toast?.action?.label).toBe('Вернуть');

    vi.advanceTimersByTime(TOAST_MS.action - 1);
    expect(app.toast).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(app.toast).toBeNull();
    expect(run).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('replaces the first toast and restarts the clock', () => {
    vi.useFakeTimers();
    const app = new AppState(fakeEnv({ router: memoryRouter('#/i/ci1') }));
    app.say(() => 'one');
    vi.advanceTimersByTime(TOAST_MS.plain - 1000);
    app.say(() => 'two');
    vi.advanceTimersByTime(1000);
    // the first timer would have fired by now had it not been cleared
    expect(app.toast?.msg).toBe('two');
    vi.advanceTimersByTime(TOAST_MS.plain - 1000);
    expect(app.toast).toBeNull();
    vi.useRealTimers();
  });

  it('hides immediately and clears the timer', () => {
    vi.useFakeTimers();
    const app = new AppState(fakeEnv({ router: memoryRouter('#/i/ci1') }));
    app.say(() => 'one');
    app.hideToast();
    expect(app.toast).toBeNull();
    vi.advanceTimersByTime(5000);
    expect(app.toast).toBeNull();
    vi.useRealTimers();
  });

  it('redraws a toast in the language switched to and keeps its deadline', () => {
    vi.useFakeTimers();
    const app = new AppState(fakeEnv({ router: memoryRouter('#/i/ci1') }));
    app.say((t) => t.homeSet);
    expect(app.toast?.msg).toBe(dict('ru').homeSet);
    vi.advanceTimersByTime(1000);
    app.setLang('en');
    expect(app.toast?.msg).toBe(dict('en').homeSet);
    vi.advanceTimersByTime(TOAST_MS.plain - 1001);
    expect(app.toast).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(app.toast).toBeNull();
    vi.useRealTimers();
  });

  it('holds an action toast while it is hovered or focused and runs on with the time it had left', () => {
    vi.useFakeTimers();
    const app = new AppState(fakeEnv({ router: memoryRouter('#/i/ci1') }));
    app.say(() => 'Убрано', { action: { label: () => 'Вернуть', run: vi.fn() } });
    vi.advanceTimersByTime(4000);
    app.holdToast(true);
    vi.advanceTimersByTime(60_000);
    expect(app.toast).not.toBeNull();
    /* A second hold while held keeps the time it had left. */
    app.holdToast(true);
    app.holdToast(false);
    vi.advanceTimersByTime(2999);
    expect(app.toast).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(app.toast).toBeNull();
    /* A release with no hold, and a hold with no toast, do nothing. */
    app.holdToast(false);
    app.holdToast(true);
    expect(app.toast).toBeNull();
    vi.useRealTimers();
  });

  it('holds a plain notice and an error while hovered and runs on with the time they had left', () => {
    vi.useFakeTimers();
    const app = new AppState(fakeEnv({ router: memoryRouter('#/i/ci1') }));
    app.say(() => 'Добавлено');
    vi.advanceTimersByTime(1000);
    app.holdToast(true);
    vi.advanceTimersByTime(60_000);
    expect(app.toast?.msg).toBe('Добавлено');
    app.holdToast(false);
    vi.advanceTimersByTime(TOAST_MS.plain - 1001);
    expect(app.toast).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(app.toast).toBeNull();
    app.say(() => 'Ошибка', { error: true });
    app.holdToast(true);
    vi.advanceTimersByTime(60_000);
    expect(app.toast?.msg).toBe('Ошибка');
    app.holdToast(false);
    vi.advanceTimersByTime(TOAST_MS.error);
    expect(app.toast).toBeNull();
    vi.useRealTimers();
  });

  it('never holds or runs a toast on a clock that holds toasts', () => {
    vi.useFakeTimers();
    const clock = { now: () => 0, holdsToasts: () => true };
    const app = new AppState(fakeEnv({ router: memoryRouter('#/i/ci1'), clock }));
    app.say(() => 'Убрано', { action: { label: () => 'Вернуть', run: vi.fn() } });
    app.holdToast(true);
    app.holdToast(false);
    vi.advanceTimersByTime(60_000);
    expect(app.toast?.msg).toBe('Убрано');
    vi.useRealTimers();
  });

  it("carries a link action's href", () => {
    vi.useFakeTimers();
    const app = new AppState(fakeEnv({ router: memoryRouter('#/i/ci1') }));
    app.say(() => 'Предмет добавлен', {
      action: { label: (t) => t.edit, href: '#/homebrew/hb_flask' }
    });
    expect(app.toast).toEqual({
      msg: 'Предмет добавлен',
      mode: 'act',
      action: { label: 'Изменить', href: '#/homebrew/hb_flask' }
    });
    vi.advanceTimersByTime(TOAST_MS.action);
    expect(app.toast).toBeNull();
    vi.useRealTimers();
  });

  it("redraws an action's label and keeps its run", () => {
    vi.useFakeTimers();
    const app = new AppState(fakeEnv({ router: memoryRouter('#/i/ci1') }));
    const run = vi.fn();
    app.say((t) => t.noteCleared, { action: { label: (t) => t.undo, run } });
    expect(app.toast?.action?.label).toBe('Вернуть');
    app.setLang('en');
    expect(app.toast?.msg).toBe(dict('en').noteCleared);
    expect(app.toast?.action?.label).toBe('Undo');
    expect(app.toast?.action?.run).toBe(run);
    vi.useRealTimers();
  });
});

describe('the toast slot, owner 2026-10-08', () => {
  const made = (clock?: { now: () => number; holdsToasts: () => boolean }) =>
    new AppState(fakeEnv({ router: memoryRouter('#/i/ci1'), ...(clock ? { clock } : {}) }));
  const act = { label: () => 'Вернуть', run: vi.fn() };

  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('replaces a plain toast at once with a plain one, an error or an action', () => {
    const app = made();
    app.say(() => 'один');
    app.say(() => 'два');
    expect(app.toast?.msg).toBe('два');
    app.say(() => 'ошибка', { error: true });
    expect(app.toast?.mode).toBe('err');
    app.hideToast();
    app.say(() => 'один');
    app.say(() => 'убрано', { action: act });
    expect(app.toast?.mode).toBe('act');
  });

  it('holds a plain toast said during an error until the error ends, then shows it for its own class', () => {
    const app = made();
    app.say(() => 'ошибка', { error: true });
    vi.advanceTimersByTime(1000);
    app.say(() => 'потом');
    expect(app.toast?.msg).toBe('ошибка');
    vi.advanceTimersByTime(TOAST_MS.error - 1001);
    expect(app.toast?.msg).toBe('ошибка');
    vi.advanceTimersByTime(1);
    expect(app.toast?.msg).toBe('потом');
    expect(app.toast?.mode).toBe('');
    vi.advanceTimersByTime(TOAST_MS.plain - 1);
    expect(app.toast?.msg).toBe('потом');
    vi.advanceTimersByTime(1);
    expect(app.toast).toBeNull();
  });

  it('shows a retry answer at once: the retry press closes the shown error and only an error', () => {
    const app = made();
    app.say(() => 'не получилось', { error: true });
    vi.advanceTimersByTime(1000);
    app.closeErrorToast();
    expect(app.toast).toBeNull();
    app.say(() => 'импортировано');
    expect(app.toast).toMatchObject({ msg: 'импортировано', mode: '' });
    app.closeErrorToast();
    expect(app.toast?.msg).toBe('импортировано');
    app.say(() => 'убрано', { action: act });
    app.closeErrorToast();
    expect(app.toast?.mode).toBe('act');
  });

  it('holds a plain toast said during an action toast until 7000ms, the undo press or the close', () => {
    const app = made();
    app.say(() => 'убрано', { action: act });
    app.say(() => 'потом');
    vi.advanceTimersByTime(TOAST_MS.action - 1);
    expect(app.toast?.msg).toBe('убрано');
    vi.advanceTimersByTime(1);
    expect(app.toast?.msg).toBe('потом');
    app.hideToast();
    app.say(() => 'убрано', { action: act });
    app.say(() => 'после отмены');
    /* The undo press and the close both end the toast through `hideToast`. */
    app.hideToast();
    expect(app.toast?.msg).toBe('после отмены');
  });

  it('replaces an error or an action at once with an error or an action, a waiting plain one kept', () => {
    const app = made();
    app.say(() => 'ошибка', { error: true });
    app.say(() => 'потом');
    app.say(() => 'убрано', { action: act });
    expect(app.toast?.msg).toBe('убрано');
    app.say(() => 'вторая ошибка', { error: true });
    expect(app.toast?.msg).toBe('вторая ошибка');
    vi.advanceTimersByTime(TOAST_MS.error);
    expect(app.toast?.msg).toBe('потом');
  });

  it('keeps one waiting plain toast: the newer one takes the place', () => {
    const app = made();
    app.say(() => 'ошибка', { error: true });
    app.say(() => 'первая');
    app.say(() => 'вторая');
    vi.advanceTimersByTime(TOAST_MS.error);
    expect(app.toast?.msg).toBe('вторая');
    vi.advanceTimersByTime(TOAST_MS.plain);
    expect(app.toast).toBeNull();
  });

  it('keeps a plain toast waiting while the action toast is held, and shows it when the hold ends', () => {
    const app = made();
    app.say(() => 'убрано', { action: act });
    app.holdToast(true);
    app.say(() => 'потом');
    vi.advanceTimersByTime(60_000);
    expect(app.toast?.msg).toBe('убрано');
    app.holdToast(false);
    vi.advanceTimersByTime(TOAST_MS.action);
    expect(app.toast?.msg).toBe('потом');
  });

  it('shows a waiting plain toast in the language switched to', () => {
    const app = made();
    app.say(() => 'ошибка', { error: true });
    app.say((t) => t.homeSet);
    app.setLang('en');
    vi.advanceTimersByTime(TOAST_MS.error);
    expect(app.toast?.msg).toBe(dict('en').homeSet);
  });

  it('drops a waiting plain toast on stop, leaving no timer', () => {
    const app = made();
    app.say(() => 'ошибка', { error: true });
    app.say(() => 'потом');
    app.stop();
    expect(app.toast).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(10_000);
    expect(app.toast).toBeNull();
  });

  it('keeps the rule on a clock that holds toasts: a plain toast after an error waits', () => {
    const app = made({ now: () => 0, holdsToasts: () => true });
    app.say(() => 'ошибка', { error: true });
    app.say(() => 'потом');
    vi.advanceTimersByTime(60_000);
    expect(app.toast?.msg).toBe('ошибка');
    app.hideToast();
    expect(app.toast?.msg).toBe('потом');
  });
});

describe('the account session', () => {
  const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

  it('is null from the start with no sign-in configured', () => {
    const app = new AppState(at('#/roll/std'));
    expect(app.user).toBeNull();
    app.start();
    expect(app.user).toBeNull();
    app.stop();
  });

  it('is unknown until the cloud answers, then the session', async () => {
    const app = new AppState(at('#/roll/std', { cloud: fakeCloud(SEED, 'gm1') }));
    expect(app.user).toBeUndefined();
    app.start();
    await flush();
    expect(app.user?.email).toBe('gm1@example.test');
    app.stop();
  });

  it('follows a sign-out', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const app = new AppState(at('#/roll/std', { cloud }));
    app.start();
    await flush();
    await cloud.auth.signOut();
    expect(app.user).toBeNull();
    app.stop();
  });

  it('lets a notification win over a first answer read before it', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    let answer: (s: Session | null) => void = () => undefined;
    cloud.auth.session = () =>
      new Promise((r) => {
        answer = r;
      });
    const app = new AppState(at('#/roll/std', { cloud }));
    app.start();
    await cloud.auth.signOut();
    answer({ userId: 'stale', email: 'stale@example.test', provider: 'google' });
    await flush();
    expect(app.user).toBeNull();
    app.stop();
  });

  it('reads a session that cannot be read as signed out', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    cloud.auth.session = () => Promise.reject(new Error('offline'));
    const app = new AppState(at('#/roll/std', { cloud }));
    app.start();
    await flush();
    expect(app.user).toBeNull();
    app.stop();
  });

  it('marks the provider of a link refused as already linked', async () => {
    const cloud = fakeCloud(SEED, 'gm2', {
      returned: {
        kind: 'link',
        provider: 'discord',
        result: { ok: false, error: 'alreadyLinked' },
        action: null,
        held: null
      }
    });
    const app = new AppState(at('#/account', { cloud }));
    app.start();
    await flush();
    expect(app.alreadyLinked).toBe('discord');
    expect(app.toast).toBeNull();
    app.stop();
  });

  it('toasts any other refused redirect, and nothing for one that worked', async () => {
    const refused = new AppState(
      at('#/account', {
        cloud: fakeCloud(SEED, undefined, {
          returned: {
            kind: 'signIn',
            provider: null,
            result: { ok: false, error: 'failed' },
            action: null,
            held: null
          }
        })
      })
    );
    refused.start();
    await flush();
    expect(refused.toast).toEqual({
      msg: 'Не получилось. Проверьте соединение и попробуйте ещё раз.',
      mode: 'err',
      action: undefined
    });
    expect(refused.alreadyLinked).toBeNull();
    refused.stop();

    const worked = new AppState(
      at('#/account', {
        cloud: fakeCloud(SEED, 'gm1', {
          returned: {
            kind: 'link',
            provider: 'discord',
            result: { ok: true },
            action: null,
            held: null
          }
        })
      })
    );
    worked.start();
    await flush();
    expect(worked.toast).toBeNull();
    worked.stop();
  });

  it('stops listening, and ignores answers that arrive after stop()', async () => {
    const cloud = fakeCloud(SEED, 'gm1', {
      returned: {
        kind: 'link',
        provider: 'discord',
        result: { ok: false, error: 'alreadyLinked' },
        action: null,
        held: null
      }
    });
    const app = new AppState(at('#/roll/std', { cloud }));
    app.start();
    app.stop();
    await flush();
    expect(app.user).toBeUndefined();
    expect(app.alreadyLinked).toBeNull();
    await cloud.auth.signOut();
    expect(app.user).toBeUndefined();
  });

  it('names the static pages of the language on screen', () => {
    const app = new AppState(at('#/roll/std'));
    expect(app.pagesDir).toBe('/pages/');
    app.setLang('en');
    expect(app.pagesDir).toBe('/pages/en/');
  });
});

describe('account preferences', () => {
  const PREFS_KEY = 'dhloot.prefs.v1';
  const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

  /** A signed-in app over its own storage, started and settled. */
  async function signedIn(
    cloud: CloudPort,
    initial: Record<string, string> = {},
    hash = '#/roll/std'
  ): Promise<{ app: AppState; storage: FakeStoragePort; router: RouterPort }> {
    const storage = memoryStorage(initial);
    const router = memoryRouter(hash);
    const app = new AppState(fakeEnv({ router, storage, cloud }));
    app.start();
    await flush();
    return { app, storage, router };
  }

  it("applies the account's row over this browser's values, saving nothing back", async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const save = vi.spyOn(cloud.prefs, 'save');
    const { app, storage } = await signedIn(cloud, { [LANG_KEY]: 'en' });
    expect(app.lang).toBe('ru');
    expect(storage.get(LANG_KEY)).toBe('ru');
    expect([app.tablesView, app.printBW, app.printCompact]).toEqual(['grid', true, true]);
    expect(storage.get(PREFS_KEY)).toBe('{"view":"grid","printBw":true,"printCompact":true}');
    expect(save).not.toHaveBeenCalled();
    app.stop();
  });

  it("pins the account's starting section without navigating", async () => {
    const cloud = fakeCloud(SEED, 'gm2');
    await cloud.prefs.save({ home: '#/tables/dread' });
    const { app, storage, router } = await signedIn(cloud);
    expect(app.home).toBe('#/tables/dread_gm_toolbox');
    expect(storage.get(HOME_KEY)).toBe('#/tables/dread_gm_toolbox');
    expect(router.hash()).toBe('#/roll/std');
    app.stop();
  });

  it('removes the pin key for the default section', async () => {
    const cloud = fakeCloud(SEED, 'gm2');
    await cloud.prefs.save({ home: '#/roll/std' });
    const { app, storage } = await signedIn(cloud, { [HOME_KEY]: '#/tables/dread_gm_toolbox' });
    expect(app.home).toBe('#/roll/std');
    expect(storage.get(HOME_KEY)).toBeNull();
    app.stop();
  });

  it('ignores a starting section the pin check refuses', async () => {
    const cloud = fakeCloud(SEED, 'gm2');
    await cloud.prefs.save({ home: '#/i/w1' });
    const { app, storage, router } = await signedIn(cloud, {
      [HOME_KEY]: '#/tables/dread_gm_toolbox'
    });
    expect(app.home).toBe('#/tables/dread_gm_toolbox');
    expect(storage.get(HOME_KEY)).toBe('#/tables/dread_gm_toolbox');
    expect(router.hash()).toBe('#/roll/std');
    app.stop();
  });

  it("seeds an account with no row from this browser's five values, once", async () => {
    const cloud = fakeCloud(SEED, 'gm2');
    const save = vi.spyOn(cloud.prefs, 'save');
    const { app } = await signedIn(cloud, {
      [LANG_KEY]: 'en',
      [HOME_KEY]: '#/tables/dread_gm_toolbox',
      [PREFS_KEY]: '{"view":"grid","printBw":false,"printCompact":true}'
    });
    expect(save).toHaveBeenCalledOnce();
    expect(save).toHaveBeenCalledWith({
      lang: 'en',
      home: '#/tables/dread_gm_toolbox',
      view: 'grid',
      printBw: false,
      printCompact: true,
      notifyGm: 'ask'
    });
    app.stop();
  });

  it('applies and saves nothing when the read fails', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    cloud.prefs.load = () => Promise.resolve({ ok: false });
    const save = vi.spyOn(cloud.prefs, 'save');
    const { app, storage } = await signedIn(cloud, { [LANG_KEY]: 'en' });
    expect(app.lang).toBe('en');
    expect(app.tablesView).toBe('list');
    expect(storage.get(PREFS_KEY)).toBeNull();
    expect(save).not.toHaveBeenCalled();
    app.stop();
  });

  it('saves the whole object once from each of the five setters, signed in', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const save = vi.spyOn(cloud.prefs, 'save');
    const { app } = await signedIn(cloud);
    const presses: [string, () => void][] = [
      [
        'setLang',
        () => {
          app.setLang('en');
        }
      ],
      [
        'setTablesView',
        () => {
          app.setTablesView('list');
        }
      ],
      ['toggleHome', () => app.toggleHome('#/tables/dread_gm_toolbox')],
      [
        'setPrintBW',
        () => {
          app.setPrintBW(false);
        }
      ],
      [
        'setPrintCompact',
        () => {
          app.setPrintCompact(false);
        }
      ]
    ];
    for (const [name, press] of presses) {
      save.mockClear();
      press();
      await flush();
      expect(save, name).toHaveBeenCalledOnce();
    }
    expect(save).toHaveBeenLastCalledWith({
      lang: 'en',
      home: '#/tables/dread_gm_toolbox',
      view: 'list',
      printBw: false,
      printCompact: false,
      notifyGm: 'ask'
    });
    await flush();
    expect(await cloud.prefs.load()).toEqual({
      ok: true,
      prefs: {
        lang: 'en',
        home: '#/tables/dread_gm_toolbox',
        view: 'list',
        printBw: false,
        printCompact: false,
        notifyGm: 'ask'
      }
    });
    app.stop();
  });

  it('runs one save at a time, then the newest once, and takes stale from it', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const { app, storage } = await signedIn(cloud);
    const answers: ((ok: boolean) => void)[] = [];
    const sent: Prefs[] = [];
    cloud.prefs.save = (p) => {
      sent.push(p);
      return new Promise((r) => answers.push(r));
    };
    const load = vi.spyOn(cloud.prefs, 'load');
    app.setTablesView('list');
    app.setPrintBW(false);
    app.setPrintCompact(false);
    expect(sent).toHaveLength(1);
    storage.fireExternalChange(null);
    await flush();
    expect(load).not.toHaveBeenCalled();
    answers[0]?.(false);
    await flush();
    expect(sent).toHaveLength(2);
    expect(sent[1]).toMatchObject({ view: 'list', printBw: false, printCompact: false });
    expect(load).not.toHaveBeenCalled();
    answers[1]?.(true);
    await flush();
    expect(load).toHaveBeenCalledOnce();
    storage.fireExternalChange(null);
    await flush();
    expect(sent).toHaveLength(2);
    expect(load).toHaveBeenCalledTimes(2);
    app.stop();
  });

  it('saves nothing signed out, nor from a pin storage refused', async () => {
    const out = fakeCloud(SEED);
    const outSave = vi.spyOn(out.prefs, 'save');
    const { app } = await signedIn(out);
    app.setLang('en');
    app.setTablesView('grid');
    app.toggleHome('#/tables/dread_gm_toolbox');
    app.setPrintBW(true);
    app.setPrintCompact(true);
    expect(outSave).not.toHaveBeenCalled();
    app.stop();

    const cloud = fakeCloud(SEED, 'gm1');
    const save = vi.spyOn(cloud.prefs, 'save');
    const broken = new AppState(
      fakeEnv({ router: memoryRouter('#/roll/std'), storage: brokenStorage(), cloud })
    );
    broken.start();
    await flush();
    expect(broken.toggleHome('#/tables/dread_gm_toolbox')).toBe(false);
    expect(save).not.toHaveBeenCalled();
    broken.stop();
  });

  it('lets a local change made while the read is pending win over the row', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const real = cloud.prefs.load.bind(cloud.prefs);
    let release: () => void = () => undefined;
    cloud.prefs.load = () =>
      new Promise((r) => {
        release = () => {
          void real().then(r);
        };
      });
    const save = vi.spyOn(cloud.prefs, 'save');
    const { app } = await signedIn(cloud);
    app.setTablesView('list');
    release();
    await flush();
    expect(app.tablesView).toBe('list');
    expect(app.printBW).toBe(false);
    expect(save).toHaveBeenCalledOnce();
    app.stop();
  });

  it('keeps every local value on sign-out', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const { app, storage } = await signedIn(cloud, { [LANG_KEY]: 'en' });
    await cloud.auth.signOut();
    expect(app.user).toBeNull();
    expect([app.lang, app.tablesView, app.printBW]).toEqual(['ru', 'grid', true]);
    expect(storage.get(PREFS_KEY)).toBe('{"view":"grid","printBw":true,"printCompact":true}');
    app.stop();
  });

  it('pulls again for another user, and not for the same user notified twice', async () => {
    const cloud = fakeCloud(SEED, 'gm2');
    const load = vi.spyOn(cloud.prefs, 'load');
    const { app } = await signedIn(cloud);
    expect(load).toHaveBeenCalledOnce();
    await cloud.auth.link('discord');
    await flush();
    expect(load).toHaveBeenCalledOnce();
    await cloud.auth.signOut();
    await cloud.auth.signIn('google');
    await flush();
    expect(load).toHaveBeenCalledTimes(2);
    expect(app.tablesView).toBe('grid');
    app.stop();
  });

  it('pulls again when the tab is shown again, signed in', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const { app, storage } = await signedIn(cloud);
    await cloud.prefs.save({ view: 'list', lang: 'en' });
    storage.fireExternalChange(null);
    await flush();
    expect([app.tablesView, app.lang]).toEqual(['list', 'en']);
    app.stop();
  });

  it('saves instead of pulling when the last save was refused', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const { app, storage } = await signedIn(cloud);
    const load = vi.spyOn(cloud.prefs, 'load');
    const save = vi.spyOn(cloud.prefs, 'save').mockResolvedValueOnce(false);
    app.setTablesView('list');
    await flush();
    storage.fireExternalChange(null);
    await flush();
    expect(load).not.toHaveBeenCalled();
    expect(save).toHaveBeenCalledTimes(2);
    expect(await cloud.prefs.load()).toMatchObject({ ok: true, prefs: { view: 'list' } });
    storage.fireExternalChange(null);
    await flush();
    expect(load).toHaveBeenCalledTimes(2);
    app.stop();
  });

  it('does nothing for a named key, signed out, or after stop()', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const { app, storage } = await signedIn(cloud);
    const load = vi.spyOn(cloud.prefs, 'load');
    storage.fireExternalChange(LANG_KEY);
    app.stop();
    storage.fireExternalChange(null);
    await flush();
    expect(load).not.toHaveBeenCalled();

    const out = fakeCloud(SEED);
    const outLoad = vi.spyOn(out.prefs, 'load');
    const signedOut = await signedIn(out);
    signedOut.storage.fireExternalChange(null);
    await flush();
    expect(outLoad).not.toHaveBeenCalled();
    signedOut.app.stop();
  });

  it('sets the starting section from a section or a table, and saves it to the row', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const { app, storage } = await signedIn(cloud);
    for (const [hash, pin] of [
      ['#/search', '#/search'],
      ['#/tables/dread', '#/tables/dread_gm_toolbox'],
      ['#/tables/frames', '#/tables/other_frames']
    ] as const) {
      expect(app.setHome(hash), hash).toBe(true);
      expect(app.home).toBe(pin);
      expect(storage.get(HOME_KEY)).toBe(pin);
      await flush();
      expect(await cloud.prefs.load()).toMatchObject({ ok: true, prefs: { home: pin } });
    }
    app.stop();
  });

  it('removes the pin key for the default section, and saves it to the row', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const { app, storage } = await signedIn(cloud, { [HOME_KEY]: '#/tables/dread_gm_toolbox' });
    expect(app.setHome('#/roll/std')).toBe(true);
    expect(app.home).toBe('#/roll/std');
    expect(storage.get(HOME_KEY)).toBeNull();
    await flush();
    expect(await cloud.prefs.load()).toMatchObject({ ok: true, prefs: { home: '#/roll/std' } });
    app.stop();
  });

  it('refuses a record as the starting section, and a pin storage refused', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const save = vi.spyOn(cloud.prefs, 'save');
    const { app, storage } = await signedIn(cloud, { [HOME_KEY]: '#/search' });
    expect(app.setHome('#/i/ci1')).toBe(false);
    expect(app.home).toBe('#/search');
    expect(storage.get(HOME_KEY)).toBe('#/search');
    expect(save).not.toHaveBeenCalled();
    app.stop();

    const broken = new AppState(
      fakeEnv({ router: memoryRouter('#/roll/std'), storage: brokenStorage(), cloud })
    );
    broken.start();
    await flush();
    expect(broken.setHome('#/tables/dread_gm_toolbox')).toBe(false);
    expect(broken.home).toBe('#/roll/std');
    expect(save).not.toHaveBeenCalled();
    broken.stop();
  });

  it('asks by default and keeps the notify answer in the row, in no storage key', async () => {
    expect(new AppState(at('#/roll/std')).notifyGm).toBe('ask');
    const cloud = fakeCloud(SEED, 'gm1');
    const { app, storage } = await signedIn(cloud);
    expect(app.notifyGm).toBe('ask');
    const set = vi.spyOn(storage, 'set');
    app.setNotifyGm('always');
    expect(app.notifyGm).toBe('always');
    expect(set).not.toHaveBeenCalled();
    await flush();
    expect(await cloud.prefs.load()).toMatchObject({ ok: true, prefs: { notifyGm: 'always' } });
    app.stop();
  });

  it("applies the row's notify answer, and reads a row without one as ask", async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    await cloud.prefs.save({ notifyGm: 'never' });
    const { app, storage } = await signedIn(cloud);
    expect(app.notifyGm).toBe('never');
    await cloud.prefs.save({ view: 'list' });
    storage.fireExternalChange(null);
    await flush();
    expect(app.notifyGm).toBe('ask');
    app.stop();
  });

  it("seeds a new user's row with ask after the previous user chose always", async () => {
    const cloud = fakeCloud({ ...SEED, defaultUser: 'gm2' }, 'gm1');
    const save = vi.spyOn(cloud.prefs, 'save');
    const { app } = await signedIn(cloud);
    app.setNotifyGm('always');
    await flush();
    await cloud.auth.signOut();
    expect(app.notifyGm).toBe('ask');
    save.mockClear();
    await cloud.auth.signIn('google');
    await flush();
    expect(save).toHaveBeenCalledOnce();
    expect(save.mock.calls[0]?.[0]).toMatchObject({ notifyGm: 'ask' });
    app.stop();
  });

  it('saves no notify answer signed out', async () => {
    const out = fakeCloud(SEED);
    const save = vi.spyOn(out.prefs, 'save');
    const { app } = await signedIn(out);
    app.setNotifyGm('never');
    await flush();
    expect(save).not.toHaveBeenCalled();
    app.stop();
  });
});

describe('account lists', () => {
  const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
  const loot: Loot = {
    items: {
      core_item: [
        { id: 'ci1', src: 'core', kind: 'item', en: 'A', ende: '', ru: 'А', rud: '', roll: 1 },
        { id: 'q1', src: 'core', kind: 'item', en: 'B', ende: '', ru: 'Б', rud: '', roll: 2 }
      ]
    }
  };
  const SHOP = '00000000-0000-4000-8000-000000000101';

  function started(cloud: CloudPort | null, hash: string, over: Partial<Env> = {}) {
    const router = memoryRouter(hash);
    const storage = memoryStorage();
    const app = new AppState(
      fakeEnv({ router, storage, cloud, data: fakeData(loot), ...over })
    );
    app.start();
    return { app, router, storage };
  }

  it('creates where the reader can: nowhere with no sign-in, waits, prompts, or the account', async () => {
    expect(started(null, '#/lists').app.newListTarget).toBe('none');
    const cloud = fakeCloud(SEED);
    const { app } = started(cloud, '#/lists');
    expect(app.newListTarget).toBe('wait');
    await flush();
    expect(app.newListTarget).toBe('prompt');
    await cloud.auth.signIn('google');
    expect(app.newListTarget).toBe('cloud');
    app.stop();
  });

  it("loads the account's lists on sign-in", async () => {
    const { app } = started(fakeCloud(SEED, 'gm1'), '#/lists');
    await flush();
    expect(app.cloudLists?.status).toBe('ready');
    expect(app.cloudLists?.lists.map((l) => l.name)).toEqual([
      'Пустой список',
      'Лавка кузнеца',
      'Трофеи'
    ]);
    app.stop();
  });

  it('remembers a prompt until the reader leaves the account page', async () => {
    const { app, router } = started(fakeCloud(SEED), '#/tables/eq_weapon');
    await flush();
    const after = { hash: '#/tables/eq_weapon' };
    app.askSignIn(after);
    expect(app.hash).toBe('#/account');
    expect(app.signInFor).toBe(after);
    router.navigate('#/account');
    expect(app.signInFor).toBe(after);
    router.navigate('#/roll/std');
    expect(app.signInFor).toBeNull();
    app.askSignIn(after);
    app.go('#/lists');
    expect(app.signInFor).toBeNull();
    app.stop();
  });

  it('returns after sign-in with the same rows ticked and the menu open', async () => {
    const cloud = fakeCloud(SEED);
    const signIn = vi.spyOn(cloud.auth, 'signIn');
    const { app } = started(cloud, '#/tables/eq_weapon');
    await flush();
    const after = {
      hash: '#/tables/eq_weapon',
      action: { do: 'addToList' as const, key: 'sel', ids: ['ci1', 'q1'], picked: { q1: 2 } }
    };
    app.askSignIn(after);
    expect(await app.signIn('google')).toEqual({ ok: true });
    expect(signIn).toHaveBeenCalledWith('google', after);
    expect(app.hash).toBe('#/tables/eq_weapon');
    expect(app.signInFor).toBeNull();
    await flush();
    expect([...app.sel]).toEqual(['ci1', 'q1']);
    expect([...app.picked]).toEqual([['q1', 2]]);
    expect(app.menuFor).toBe('sel');
    app.stop();
  });

  it("opens a card's menu without ticking its record", async () => {
    const { app } = started(fakeCloud(SEED), '#/i/ci1');
    await flush();
    app.askSignIn({ hash: '#/i/ci1', action: { do: 'addToList', key: 'ci1', ids: ['ci1'] } });
    await app.signIn('discord');
    await flush();
    expect(app.hash).toBe('#/i/ci1');
    expect(app.menuFor).toBe('ci1');
    expect(app.sel.size).toBe(0);
    app.stop();
  });

  it('brings a draw back after sign-in, unknown records dropped, and opens its add sheet', async () => {
    const { app } = started(fakeCloud(SEED), '#/roll/catalog');
    await flush();
    app.askSignIn({
      hash: '#/roll/catalog',
      action: { do: 'addDraw', ids: ['ci1', 'gone1', 'q1'] }
    });
    await app.signIn('google');
    await flush();
    expect(app.hash).toBe('#/roll/catalog');
    expect(app.drawReturn).toEqual(['ci1', 'q1']);
    expect(app.addSheet).toEqual({ kind: 'draw', ids: ['ci1', 'q1'] });
    app.stop();
  });

  it('drops a draw that a provider redirect brings back to another page', async () => {
    const action = { do: 'addDraw' as const, ids: ['ci1'] };
    const cloud = fakeCloud(SEED, 'gm1', {
      returned: { kind: 'signIn', provider: 'google', result: { ok: true }, action, held: null }
    });
    const { app } = started(cloud, '#/tables/eq_weapon');
    await flush();
    await flush();
    expect(app.drawReturn).toBeNull();
    expect(app.addSheet).toBeNull();
    app.stop();
  });

  it('stays on the account page after a sign-in no prompt started', async () => {
    const { app } = started(fakeCloud(SEED), '#/account');
    await flush();
    expect(await app.signIn('google')).toEqual({ ok: true });
    expect(app.hash).toBe('#/account');
    app.stop();
  });

  it('answers a refusal, and a build with no sign-in, without moving', async () => {
    const cloud = fakeCloud(SEED);
    cloud.auth.signIn = () => Promise.resolve({ ok: false, error: 'failed' });
    const { app } = started(cloud, '#/lists');
    await flush();
    app.askSignIn({ hash: '#/lists' });
    expect(await app.signIn('google')).toEqual({ ok: false, error: 'failed' });
    expect(app.hash).toBe('#/account');
    app.stop();
    expect(await new AppState(at('#/account')).signIn('google')).toEqual({
      ok: false,
      error: 'failed'
    });
  });

  it('finishes the action a provider redirect brought back, once the lists are read', async () => {
    const action = { do: 'addToList' as const, key: 'sel', ids: ['ci1'] };
    const cloud = fakeCloud(SEED, 'gm1', {
      returned: { kind: 'signIn', provider: 'google', result: { ok: true }, action, held: null }
    });
    const { app } = started(cloud, '#/tables/eq_weapon');
    await flush();
    await flush();
    expect(app.menuFor).toBe('sel');
    expect([...app.sel]).toEqual(['ci1']);
    app.stop();
  });

  it('drops a save an older build left for an old #/l/ address, and makes no list', async () => {
    const action = { do: 'saveList' as const };
    const cloud = fakeCloud(SEED, 'gm1', {
      returned: { kind: 'signIn', provider: 'google', result: { ok: true }, action, held: null }
    });
    const hash = '#/l/0JvQsNCy0LrQsAozLnZvY3h-Y2kxKjIsY2MyMSo1KjUwLHEzMzcqMSoxMg';
    const { app } = started(cloud, hash);
    await flush();
    await flush();
    expect(app.hash).toBe(hash);
    expect(app.route.kind).toBe('listRetired');
    expect(app.cloudLists?.lists).toHaveLength(3);
    expect(app.toast).toBeNull();
    app.stop();
  });

  it('forgets a waiting action on sign-out', async () => {
    const action = { do: 'addToList' as const, key: 'sel', ids: ['ci1'] };
    const cloud = fakeCloud(SEED, 'gm1', {
      returned: { kind: 'signIn', provider: 'google', result: { ok: true }, action, held: null }
    });
    const read = cloud.lists.list.bind(cloud.lists);
    let answer: () => void = () => undefined;
    cloud.lists.list = () =>
      new Promise((r) => {
        answer = () => {
          r(read());
        };
      });
    const { app } = started(cloud, '#/tables/eq_weapon');
    await flush();
    await cloud.auth.signOut();
    await cloud.auth.signIn('google');
    await flush();
    answer();
    await flush();
    expect(app.cloudLists?.status).toBe('ready');
    expect(app.menuFor).toBe('');
    expect(app.sel.size).toBe(0);
    app.stop();
  });

  it('drops a save that returns to a page that is not a shared list', async () => {
    const action = { do: 'saveList' as const };
    const cloud = fakeCloud(SEED, 'gm1', {
      returned: { kind: 'signIn', provider: 'google', result: { ok: true }, action, held: null }
    });
    const { app } = started(cloud, '#/lists');
    await flush();
    await flush();
    expect(app.hash).toBe('#/lists');
    expect(app.cloudLists?.lists).toHaveLength(3);
    app.stop();
  });

  it('leaves an account list page for the index on sign-out, with no account list kept', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const { app, router } = started(cloud, '#/lists/' + SHOP);
    await flush();
    expect(app.cloudLists?.get(SHOP)).toBeDefined();
    await cloud.auth.signOut();
    expect(app.hash).toBe('#/lists');
    expect(router.hash()).toBe('#/lists');
    expect(app.cloudLists?.lists).toEqual([]);
    expect(app.cloudLists?.status).toBe('idle');
    app.stop();
  });

  it('keeps a signed-out reader on an account address, and a local list page on sign-out', async () => {
    const out = started(fakeCloud(SEED), '#/lists/' + SHOP);
    await flush();
    expect(out.app.hash).toBe('#/lists/' + SHOP);
    out.app.stop();
    const cloud = fakeCloud(SEED, 'gm1');
    const local = started(cloud, '#/lists/l1');
    await flush();
    await cloud.auth.signOut();
    expect(local.app.hash).toBe('#/lists/l1');
    local.app.stop();
  });

  it('re-reads the lists when the tab is shown again', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const { app, storage } = started(cloud, '#/lists');
    await flush();
    const list = vi.spyOn(cloud.lists, 'list');
    storage.fireExternalChange(null);
    await flush();
    expect(list).toHaveBeenCalledOnce();
    app.stop();
  });

  it('re-reads every 45 s on the index and an account list page while Realtime is down, not elsewhere', async () => {
    vi.useFakeTimers();
    try {
      const cloud = fakeCloud(SEED, 'gm1', { live: false });
      const { app } = started(cloud, '#/lists');
      await vi.advanceTimersByTimeAsync(0);
      const list = vi.spyOn(cloud.lists, 'list');
      await vi.advanceTimersByTimeAsync(LIST_POLL_MS);
      expect(list).toHaveBeenCalledTimes(1);
      app.go('#/lists/' + SHOP);
      await vi.advanceTimersByTimeAsync(LIST_POLL_MS);
      expect(list).toHaveBeenCalledTimes(2);
      app.go('#/tables/eq_weapon');
      await vi.advanceTimersByTimeAsync(LIST_POLL_MS);
      expect(list).toHaveBeenCalledTimes(2);
      app.stop();
      app.go('#/lists');
      await vi.advanceTimersByTimeAsync(LIST_POLL_MS);
      expect(list).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('re-reads nothing signed out', async () => {
    vi.useFakeTimers();
    try {
      const cloud = fakeCloud(SEED);
      const list = vi.spyOn(cloud.lists, 'list');
      const { app } = started(cloud, '#/lists');
      await vi.advanceTimersByTimeAsync(LIST_POLL_MS);
      expect(list).not.toHaveBeenCalled();
      app.stop();
    } finally {
      vi.useRealTimers();
    }
  });

  it('re-reads an open share link every 45 s signed out while Realtime is down, not elsewhere, and moves the clock', async () => {
    vi.useFakeTimers({ now: new Date('2026-09-25T12:00:00Z') });
    try {
      const cloud = fakeCloud(SEED, undefined, { live: false });
      const { app } = started(cloud, '#/s/player-token-1');
      await app.sharedView?.open('player-token-1', null);
      const read = vi.spyOn(cloud.shares, 'read');
      const before = app.now;
      await vi.advanceTimersByTimeAsync(LIST_POLL_MS);
      expect(read).toHaveBeenCalledOnce();
      expect(app.now).toBe(before + LIST_POLL_MS);
      app.go('#/tables/eq_weapon');
      await vi.advanceTimersByTimeAsync(LIST_POLL_MS);
      expect(read).toHaveBeenCalledOnce();
      expect(app.now).toBe(before + 2 * LIST_POLL_MS);
      app.stop();
    } finally {
      vi.useRealTimers();
    }
  });

  it('re-reads an open share link and moves the clock when the tab is shown again, signed out', async () => {
    const cloud = fakeCloud(SEED);
    const { app, storage } = started(cloud, '#/s/player-token-1');
    await flush();
    await app.sharedView?.open('player-token-1', null);
    const read = vi.spyOn(cloud.shares, 'read');
    app.now = 0;
    storage.fireExternalChange(null);
    await flush();
    expect(read).toHaveBeenCalledOnce();
    expect(app.now).toBeGreaterThan(0);
    storage.fireExternalChange('other.key');
    await flush();
    expect(read).toHaveBeenCalledOnce();
    app.stop();
  });

  it('reads an open share link on no 45 s tick while Realtime is live, and still when shown again', async () => {
    vi.useFakeTimers({ now: new Date('2026-09-25T12:00:00Z') });
    try {
      const cloud = fakeCloud(SEED);
      const { app, storage } = started(cloud, '#/s/player-token-1');
      await app.sharedView?.open('player-token-1', null);
      await vi.advanceTimersByTimeAsync(1000);
      expect(app.sharedView?.live).toBe(true);
      const read = vi.spyOn(cloud.shares, 'read');
      const before = app.now;
      await vi.advanceTimersByTimeAsync(LIST_POLL_MS);
      expect(read).not.toHaveBeenCalled();
      expect(app.now).toBe(before + LIST_POLL_MS);
      storage.fireExternalChange(null);
      await vi.advanceTimersByTimeAsync(0);
      expect(read).toHaveBeenCalledOnce();
      cloud.setLive(false);
      await vi.advanceTimersByTimeAsync(LIST_POLL_MS);
      expect(app.sharedView?.live).toBe(false);
      expect(read.mock.calls.length).toBeGreaterThanOrEqual(3);
      app.stop();
    } finally {
      vi.useRealTimers();
    }
  });

  it('reads the account on no 45 s tick while Realtime is live, and retries a failed first read', async () => {
    vi.useFakeTimers();
    try {
      const cloud = fakeCloud(SEED, 'gm1');
      const list = vi.spyOn(cloud.lists, 'list').mockResolvedValueOnce({ ok: false });
      const { app } = started(cloud, '#/lists');
      await vi.advanceTimersByTimeAsync(1000);
      expect(app.cloudLists?.status).toBe('error');
      expect(app.cloudLists?.live).toBe(true);
      await vi.advanceTimersByTimeAsync(LIST_POLL_MS);
      expect(app.cloudLists?.status).toBe('ready');
      const reads = list.mock.calls.length;
      await vi.advanceTimersByTimeAsync(LIST_POLL_MS);
      expect(list).toHaveBeenCalledTimes(reads);
      cloud.setLive(false);
      await vi.advanceTimersByTimeAsync(LIST_POLL_MS);
      expect(app.cloudLists?.live).toBe(false);
      expect(list.mock.calls.length).toBeGreaterThan(reads);
      app.stop();
    } finally {
      vi.useRealTimers();
    }
  });

  it('leaves the owner topic on sign-out', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const { app } = started(cloud, '#/lists');
    await flush();
    await flush();
    expect(app.cloudLists?.live).toBe(true);
    await cloud.auth.signOut();
    expect(app.cloudLists?.live).toBe(false);
    app.stop();
  });

  it('reads a share link whose first read failed again on the next tick and when shown again', async () => {
    vi.useFakeTimers({ now: new Date('2026-09-25T12:00:00Z') });
    try {
      const cloud = fakeCloud(SEED);
      const read = vi
        .spyOn(cloud.shares, 'read')
        .mockResolvedValueOnce({ ok: false })
        .mockResolvedValueOnce({ ok: false });
      const { app, storage } = started(cloud, '#/s/player-token-1');
      await app.sharedView?.open('player-token-1', null);
      expect(app.sharedView?.status).toBe('error');
      await vi.advanceTimersByTimeAsync(LIST_POLL_MS);
      expect(read).toHaveBeenCalledTimes(2);
      expect(app.sharedView?.status).toBe('error');
      storage.fireExternalChange(null);
      await vi.advanceTimersByTimeAsync(0);
      /* The third read draws the list; the join's own re-read may follow it. */
      expect(read.mock.calls.length).toBeGreaterThanOrEqual(3);
      expect(app.sharedView?.status).toBe('ready');
      app.stop();
    } finally {
      vi.useRealTimers();
    }
  });

  it('saves a share link into the account and opens the copy', async () => {
    const { app } = started(fakeCloud(SEED, 'gm2'), '#/s/player-token-1');
    await flush();
    await app.sharedView?.open('player-token-1', app.user?.userId ?? null);
    await app.saveShareCopy('player-token-1');
    expect(app.hash).toBe('#/lists/00000000-0000-4000-8000-000000005000');
    expect(app.cloudLists?.get('00000000-0000-4000-8000-000000005000')).toMatchObject({
      name: 'Лавка кузнеца',
      note: 'Открыта с рассвета до заката.'
    });
    expect(app.cloudLists?.get('00000000-0000-4000-8000-000000005000')?.hnote).toBeUndefined();
    expect(app.toast?.msg).toBe('Копия списка «Лавка кузнеца» сохранена в «Списки»');
    expect(app.cloning).toBe(false);
    app.stop();
  });

  it('stays where the reader went while the copy was made', async () => {
    const { app } = started(fakeCloud(SEED, 'gm2'), '#/s/player-token-1');
    await flush();
    const saving = app.saveShareCopy('player-token-1');
    expect(app.cloning).toBe(true);
    await app.saveShareCopy('player-token-1');
    app.go('#/tables/eq_weapon');
    await saving;
    expect(app.hash).toBe('#/tables/eq_weapon');
    expect(app.cloudLists?.lists).toHaveLength(2);
    app.stop();
  });

  it('makes one copy when Save a copy is pressed again while the account is read back', async () => {
    const { app } = started(fakeCloud(SEED, 'gm2'), '#/s/player-token-1');
    await flush();
    const lists = app.cloudLists;
    if (!lists) throw new Error('The account lists are missing. Start the app signed in');
    const load = lists.load.bind(lists);
    let release = (): void => {};
    const held = new Promise<void>((r) => {
      release = r;
    });
    const readBack = vi.spyOn(lists, 'load').mockImplementationOnce(async () => {
      await held;
      await load();
    });
    const saving = app.saveShareCopy('player-token-1');
    await vi.waitFor(() => {
      expect(readBack).toHaveBeenCalledOnce();
    });
    expect(app.cloning).toBe(true);
    await app.saveShareCopy('player-token-1');
    release();
    await saving;
    expect(app.cloning).toBe(false);
    expect(lists.lists).toHaveLength(2);
    app.stop();
  });

  it('says the limit, or the failure, when the copy is refused', async () => {
    const { app } = started(
      fakeCloud(SEED, 'gm2', { limits: { lists: 1 } }),
      '#/s/player-token-1'
    );
    await flush();
    await app.saveShareCopy('player-token-1');
    expect(app.hash).toBe('#/s/player-token-1');
    expect(app.toast).toMatchObject({ mode: 'err' });
    expect(app.toast?.msg).toContain('Достигнут предел списков в аккаунте: 1.');
    await app.saveShareCopy('unknown-token');
    expect(app.toast?.msg).toBe(
      'Не получилось сохранить список себе. Проверьте соединение и попробуйте ещё раз.'
    );
    app.stop();
  });

  it('copies a share link once a sign-in that a prompt started comes back', async () => {
    const action = { do: 'saveList' as const };
    const cloud = fakeCloud(SEED, 'gm2', {
      returned: { kind: 'signIn', provider: 'google', result: { ok: true }, action, held: null }
    });
    const { app } = started(cloud, '#/s/gm-token-1');
    await flush();
    await flush();
    await flush();
    expect(app.hash).toBe('#/lists/00000000-0000-4000-8000-000000005000');
    expect(app.cloudLists?.get('00000000-0000-4000-8000-000000005000')?.hnote).toBe(
      'Кузнец торгуется, если назвать имя его брата.'
    );
    app.stop();
  });
});

describe("the account's write buffer", () => {
  const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
  const SHOP = '00000000-0000-4000-8000-000000000101';
  const nameOf = async (cloud: CloudPort, id: string): Promise<string | undefined> => {
    const read = await cloud.lists.list();
    return read.ok ? read.lists.find((l) => l.id === id)?.name : undefined;
  };

  function started(cloud: CloudPort, hash = '#/lists/' + SHOP, over: Partial<Env> = {}) {
    const page = fakePage();
    const app = new AppState(fakeEnv({ router: memoryRouter(hash), cloud, page, ...over }));
    app.start();
    return { app, page };
  }

  it('sends a buffered edit at once when the tab is hidden, and listens no more once stopped', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const apply = vi.spyOn(cloud.lists, 'apply');
    const { app, page } = started(cloud);
    await flush();
    app.cloudLists?.rename(SHOP, 'Лавка у моста');
    page.fireHidden();
    await flush();
    expect(apply).toHaveBeenCalledOnce();
    expect(await nameOf(cloud, SHOP)).toBe('Лавка у моста');
    app.stop();
    app.cloudLists?.rename(SHOP, 'Лавка');
    page.fireHidden();
    await flush();
    expect(apply).toHaveBeenCalledOnce();
    app.cloudLists?.clear();
  });

  it('sends the buffer before it signs out', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const order: string[] = [];
    const apply = cloud.lists.apply.bind(cloud.lists);
    cloud.lists.apply = (ops) => {
      order.push('apply');
      return apply(ops);
    };
    const signOut = cloud.auth.signOut.bind(cloud.auth);
    cloud.auth.signOut = (scope) => {
      order.push('signOut ' + String(scope));
      return signOut(scope);
    };
    const { app } = started(cloud);
    await flush();
    app.cloudLists?.rename(SHOP, 'Лавка у моста');
    expect(await app.signOut('global')).toEqual({ ok: true });
    expect(order).toEqual(['apply', 'signOut global']);
    await cloud.auth.signIn('google');
    expect(await nameOf(cloud, SHOP)).toBe('Лавка у моста');
    app.stop();
  });

  it('signs out after 5 s when the buffered write never answers', async () => {
    vi.useFakeTimers();
    try {
      const cloud = fakeCloud(SEED, 'gm1');
      cloud.lists.apply = () => new Promise(() => undefined);
      const signOut = vi.spyOn(cloud.auth, 'signOut');
      const { app } = started(cloud);
      await vi.advanceTimersByTimeAsync(0);
      app.cloudLists?.rename(SHOP, 'Не дойдёт');
      let done = false;
      void app.signOut().then(() => {
        done = true;
      });
      await vi.advanceTimersByTimeAsync(SIGN_OUT_WAIT_MS - 1);
      expect(signOut).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
      expect(signOut).toHaveBeenCalledWith('local');
      expect(done).toBe(true);
      expect(app.user).toBeNull();
      app.stop();
    } finally {
      vi.useRealTimers();
    }
  });

  it('answers failed to a sign-out in a build with no sign-in', async () => {
    expect(await new AppState(at('#/account')).signOut()).toEqual({
      ok: false,
      error: 'failed'
    });
  });

  it('sends the buffer before a share link is copied, and copies nothing offline', async () => {
    const cloud = fakeCloud(SEED, 'gm2');
    const order: string[] = [];
    const apply = cloud.lists.apply.bind(cloud.lists);
    cloud.lists.apply = (ops) => {
      order.push('apply');
      return apply(ops);
    };
    const clone = vi.spyOn(cloud.shares, 'clone');
    const { app } = started(cloud, '#/s/player-token-1');
    await flush();
    const own = '00000000-0000-4000-8000-000000000201';
    app.cloudLists?.rename(own, 'Своё');
    await app.saveShareCopy('player-token-1');
    expect(order).toEqual(['apply']);
    expect(clone).toHaveBeenCalledOnce();
    expect(await nameOf(cloud, own)).toBe('Своё');

    app.go('#/s/player-token-1');
    cloud.setOffline(true);
    app.cloudLists?.rename(own, 'Не дойдёт');
    await app.saveShareCopy('player-token-1');
    expect(clone).toHaveBeenCalledOnce();
    expect(app.toast?.msg).toBe(
      'Не получилось сохранить список себе. Проверьте соединение и попробуйте ещё раз.'
    );
    expect(app.cloning).toBe(false);
    app.stop();
    app.cloudLists?.clear();
  });
});

describe('purchase requests', () => {
  const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
  const SHOP = '00000000-0000-4000-8000-000000000101';
  const ONE = [{ item: 'ci1', qty: 1 }];

  function started(cloud: CloudPort | null, hash: string) {
    const storage = memoryStorage();
    const app = new AppState(fakeEnv({ router: memoryRouter(hash), storage, cloud }));
    app.start();
    return { app, storage };
  }

  it('has neither store in a build with no sign-in', () => {
    const { app } = started(null, '#/lists');
    expect(app.ownerRequests).toBeNull();
    expect(app.requestSender).toBeNull();
    expect(app.requestToken).toBeNull();
    app.stop();
  });

  it("reads the owner's requests once the lists are read, and clears them on sign-out and sign-in", async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    cloud.request('player-token-1', ONE);
    const { app } = started(cloud, '#/lists');
    await flush();
    await flush();
    expect(app.ownerRequests?.pendingCount(SHOP, Date.now())).toBe(1);
    const clear = vi.spyOn(app.ownerRequests!, 'clear');
    await cloud.auth.signOut();
    expect(clear).toHaveBeenCalledOnce();
    expect(app.ownerRequests?.requests).toEqual([]);
    await cloud.auth.signIn('google');
    expect(clear).toHaveBeenCalledTimes(2);
    await flush();
    await flush();
    expect(app.ownerRequests?.pendingCount(SHOP, Date.now())).toBe(1);
    app.stop();
    expect(clear).toHaveBeenCalledTimes(3);
  });

  it('reads them on the 45 s poll while the owner topic is down, on the lists pages only', async () => {
    vi.useFakeTimers();
    try {
      const cloud = fakeCloud(SEED, 'gm1', { live: false });
      const { app } = started(cloud, '#/lists');
      await vi.advanceTimersByTimeAsync(0);
      const list = vi.spyOn(cloud.requests, 'list');
      await vi.advanceTimersByTimeAsync(LIST_POLL_MS);
      expect(list).toHaveBeenCalledTimes(1);
      app.go('#/lists/' + SHOP);
      await vi.advanceTimersByTimeAsync(LIST_POLL_MS);
      expect(list).toHaveBeenCalledTimes(2);
      app.go('#/tables/eq_weapon');
      await vi.advanceTimersByTimeAsync(LIST_POLL_MS);
      expect(list).toHaveBeenCalledTimes(2);
      app.stop();
    } finally {
      vi.useRealTimers();
    }
  });

  it('reads them on no poll tick while the owner topic is live, and when the tab is shown again', async () => {
    vi.useFakeTimers();
    try {
      const cloud = fakeCloud(SEED, 'gm1');
      const { app, storage } = started(cloud, '#/lists');
      await vi.advanceTimersByTimeAsync(1000);
      const list = vi.spyOn(cloud.requests, 'list');
      await vi.advanceTimersByTimeAsync(LIST_POLL_MS);
      expect(list).not.toHaveBeenCalled();
      storage.fireExternalChange(null);
      await vi.advanceTimersByTimeAsync(0);
      expect(list).toHaveBeenCalledOnce();
      app.stop();
    } finally {
      vi.useRealTimers();
    }
  });

  it("names the open link's token for a reader who is not its owner, and none elsewhere", async () => {
    const out = started(fakeCloud(SEED), '#/s/player-token-1');
    await out.app.sharedView?.open('player-token-1', null);
    expect(out.app.requestToken).toBe('player-token-1');
    out.app.go('#/lists');
    expect(out.app.requestToken).toBeNull();
    out.app.stop();
    const owner = started(fakeCloud(SEED, 'gm1'), '#/s/player-token-1');
    await flush();
    await owner.app.sharedView?.open('player-token-1', owner.app.user?.userId);
    expect(owner.app.sharedView?.mine).toBe(SHOP);
    expect(owner.app.requestToken).toBeNull();
    owner.app.stop();
    const gone = started(fakeCloud(SEED), '#/s/unknown');
    await gone.app.sharedView?.open('unknown', null);
    expect(gone.app.requestToken).toBeNull();
    gone.app.stop();
  });

  it('drops an unanswered question on a navigation and on a cleared selection', async () => {
    const { app } = started(fakeCloud(SEED, 'gm2'), '#/s/player-token-1');
    await flush();
    const sender = app.requestSender!;
    sender.afterAdd('player-token-1', ONE, () => 'Добавлено');
    expect(sender.asking).not.toBeNull();
    app.clearSel();
    expect(sender.asking).toBeNull();
    sender.afterAdd('player-token-1', ONE, () => 'Добавлено');
    app.go('#/lists');
    expect(sender.asking).toBeNull();
    app.stop();
  });

  it("sends through the account's answer, and saves the remembered one to the account", async () => {
    const cloud = fakeCloud(SEED, 'gm2');
    const send = vi.spyOn(cloud.requests, 'send');
    const { app } = started(cloud, '#/s/player-token-1');
    await flush();
    const sender = app.requestSender!;
    sender.afterAdd('player-token-1', ONE, () => 'Добавлено');
    sender.answer(true, true);
    await flush();
    expect(send).toHaveBeenCalledWith(expect.any(String), 'player-token-1', ONE);
    expect(app.notifyGm).toBe('always');
    expect(app.toast?.msg).toBe('Добавлено. Владелец получил запрос.');
    await flush();
    const read = await cloud.prefs.load();
    expect(read.ok && read.prefs?.notifyGm).toBe('always');
    app.stop();
  });
});

describe('the add sheet', () => {
  const ONE = [{ item: 'ci1', qty: 1 }];
  const TOKEN = 'player-token-1';

  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  /* gm2 on the share page, the account's lists read; a request of ONE sent by hand. */
  async function sent(hash = '#/s/' + TOKEN) {
    const cloud = fakeCloud(SEED, 'gm2');
    const send = vi.spyOn(cloud.requests, 'send');
    const app = new AppState(fakeEnv({ router: memoryRouter(hash), cloud }));
    app.start();
    await vi.advanceTimersByTimeAsync(1000);
    expect(app.cloudLists?.status).toBe('ready');
    await app.sharedView?.open(TOKEN, app.user?.userId);
    const sender = app.requestSender!;
    await sender.send(TOKEN, ONE, undefined, { ci1: { qty: 1, gold: 30 } });
    const id = send.mock.calls[0]?.[0] as string;
    return { app, cloud, sender, id };
  }

  const FULL = { status: 'applied', partial: false } as const;

  it('offers the add on a full accept, and a press parks the toast and opens the sheet', async () => {
    const { app, sender, id } = await sent();
    app.hideToast();
    sender.decided({ id, ...FULL });
    expect(app.toast).toMatchObject({
      msg: 'Владелец принял ваш запрос.',
      mode: 'act',
      action: { label: 'В список' }
    });
    expect(app.addSheet).toBeNull();
    app.pressOpen();
    expect(app.toast).toBeNull();
    expect(app.addSheet).toMatchObject({ kind: 'taken', lines: ONE });
    app.stop();
  });

  it('brings the parked toast back with the time it had left when the sheet closes with no add', async () => {
    const { app, sender, id } = await sent();
    app.hideToast();
    sender.decided({ id, ...FULL });
    await vi.advanceTimersByTimeAsync(2000);
    app.pressOpen();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(app.toast).toBeNull();
    app.closeAddSheet('cancel');
    expect(app.addSheet).toBeNull();
    expect(app.toast?.msg).toBe('Владелец принял ваш запрос.');
    await vi.advanceTimersByTimeAsync(TOAST_MS.action - 2000 - 1);
    expect(app.toast).not.toBeNull();
    await vi.advanceTimersByTimeAsync(1);
    expect(app.toast).toBeNull();
    app.stop();
  });

  it('drops the parked toast after an add, on a route change and on a toast with an action', async () => {
    const added = await sent();
    added.app.hideToast();
    added.sender.decided({ id: added.id, ...FULL });
    added.app.pressOpen();
    added.app.closeAddSheet('added');
    expect(added.app.toast).toBeNull();
    added.app.stop();

    const left = await sent();
    left.app.hideToast();
    left.sender.decided({ id: left.id, ...FULL });
    left.app.pressOpen();
    left.app.go('#/lists');
    expect(left.app.addSheet).toBeNull();
    expect(left.app.toast).toBeNull();
    left.app.stop();

    const replaced = await sent();
    replaced.app.hideToast();
    replaced.sender.decided({ id: replaced.id, ...FULL });
    replaced.app.pressOpen();
    replaced.app.say(() => 'Отменить', { action: { label: () => 'Вернуть', run: vi.fn() } });
    replaced.app.closeAddSheet('cancel');
    expect(replaced.app.toast?.msg).toBe('Отменить');
    replaced.app.stop();
  });

  it('keeps any other toast said while the sheet is open from dropping the parked one', async () => {
    const { app, sender, id } = await sent();
    app.hideToast();
    sender.decided({ id, ...FULL });
    app.pressOpen();
    app.say(() => 'Сохранено');
    expect(app.toast?.msg).toBe('Сохранено');
    await vi.advanceTimersByTimeAsync(TOAST_MS.plain);
    app.closeAddSheet('cancel');
    expect(app.toast?.msg).toBe('Владелец принял ваш запрос.');
    app.stop();
  });

  it('gives the plain toast to a full accept that arrives while a sheet is open, and keeps its source', async () => {
    const { app, sender, id } = await sent();
    app.hideToast();
    app.openAddSheet({ kind: 'sel' });
    sender.decided({ id, ...FULL });
    expect(app.toast).toEqual({
      msg: 'Владелец принял ваш запрос.',
      mode: '',
      action: undefined
    });
    expect(app.addSheet).toEqual({ kind: 'sel' });
    app.openAddSheet({ kind: 'taken', lines: ONE, carry: {}, records: {} });
    expect(app.addSheet).toEqual({ kind: 'sel' });
    app.stop();
  });

  it('opens only one sheet: a press on an offer while the bar sheet is open does nothing', async () => {
    const { app, sender, id } = await sent();
    app.hideToast();
    sender.decided({ id, ...FULL });
    app.openAddSheet({ kind: 'sel' });
    expect(app.toast).toBeNull();
    app.pressOpen();
    expect(app.addSheet).toEqual({ kind: 'sel' });
    app.stop();
  });

  it('closes with no add when the reader signs out', async () => {
    const { app, cloud } = await sent();
    app.openAddSheet({ kind: 'sel' });
    await cloud.auth.signOut();
    await vi.advanceTimersByTimeAsync(0);
    expect(app.addSheet).toBeNull();
    app.stop();
  });

  it('finds the linked record of an offer after the share dropped its entry', async () => {
    const { app } = await sent();
    const axe = { id: 'hb_axeaaaaaaaaaaaaa', src: 'hb', kind: 'item' } as never;
    expect(app.linkedRecord('hb_axeaaaaaaaaaaaaa')).toBeUndefined();
    app.openAddSheet({
      kind: 'taken',
      lines: [{ item: 'hb_axeaaaaaaaaaaaaa', qty: 1 }],
      carry: {},
      records: { hb_axeaaaaaaaaaaaaa: axe }
    });
    expect(app.linkedRecord('hb_axeaaaaaaaaaaaaa')).toBe(axe);
    app.closeAddSheet('left');
    expect(app.linkedRecord('hb_axeaaaaaaaaaaaaa')).toBeUndefined();
    app.stop();
  });

  it('waits for the share page after a sign-in, then opens the sheet with the ticks back', async () => {
    const cloud = fakeCloud(SEED);
    const app = new AppState(fakeEnv({ router: memoryRouter('#/account'), cloud }));
    app.start();
    await vi.advanceTimersByTimeAsync(10);
    app.signInFor = {
      hash: '#/s/' + TOKEN,
      action: { do: 'addToList', key: 'sel', ids: ['ci1'] }
    };
    await app.signIn('google');
    await vi.advanceTimersByTimeAsync(1000);
    expect(app.route.kind).toBe('share');
    expect(app.addSheet).toBeNull();
    await app.sharedView?.open(TOKEN, app.user?.userId);
    app.shared = { name: 'Лавка', ids: ['ci1'], dropped: 0 };
    app.resumePending();
    expect(app.addSheet).toEqual({ kind: 'sel' });
    expect([...app.sel]).toEqual(['ci1']);
    expect(app.menuFor).toBe('');
    app.stop();
  });
});

describe('the new-request toast', () => {
  const SHOP = uuid(101);
  const TROPHIES = uuid(103);
  const ONE = [{ item: 'ci1', qty: 1 }];
  const undo = { label: () => 'Вернуть', run: vi.fn() };

  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  /* gm1 signed in, the lists and the first heads read done. */
  async function owner(hash = '#/roll/std', dialog = fakeDialog(true)) {
    const cloud = fakeCloud(SEED, 'gm1');
    const storage = memoryStorage();
    const page = fakePage();
    const app = new AppState(
      fakeEnv({ router: memoryRouter(hash), storage, cloud, page, dialog })
    );
    app.start();
    await vi.advanceTimersByTimeAsync(1000);
    expect(app.ownerRequests?.status).toBe('ready');
    return { app, cloud, storage, page, dialog };
  }

  /* A request sent now, heard on the owner topic and read. */
  async function arrive(cloud: FakeCloud, token = 'player-token-1'): Promise<string | null> {
    const id = cloud.request(token, ONE);
    await vi.advanceTimersByTimeAsync(COALESCE_MS + 50);
    return id;
  }

  async function trophiesToken(cloud: FakeCloud): Promise<string> {
    const made = await cloud.shares.create(TROPHIES, 'player');
    return made.ok ? made.token : '';
  }

  it('says one request on another page with «Открыть», for 7000 ms, and nothing on the first read', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    cloud.request('player-token-1', ONE);
    const app = new AppState(fakeEnv({ router: memoryRouter('#/roll/std'), cloud }));
    app.start();
    await vi.advanceTimersByTimeAsync(1000);
    expect(app.ownerRequests?.status).toBe('ready');
    expect(app.toast).toBeNull();
    await arrive(cloud);
    expect(app.toast).toMatchObject({
      msg: 'Новый запрос по списку «Лавка кузнеца»',
      mode: 'act',
      action: { label: 'Открыть' }
    });
    await vi.advanceTimersByTimeAsync(7000 - COALESCE_MS - 51);
    expect(app.toast).not.toBeNull();
    await vi.advanceTimersByTimeAsync(COALESCE_MS + 60);
    expect(app.toast).toBeNull();
    app.stop();
  });

  it("reads «Показать» on that list's page and in English", async () => {
    const { app, cloud } = await owner('#/lists/' + SHOP);
    await arrive(cloud);
    expect(app.toast?.action?.label).toBe('Показать');
    app.setLang('en');
    expect(app.toast?.msg).toBe('New request for the list "Лавка кузнеца"');
    expect(app.toast?.action?.label).toBe('Show');
    app.go('#/roll/std');
    expect(app.toast?.action?.label).toBe('Open');
    app.stop();
  });

  it('keeps a list name of 200 characters whole', async () => {
    const { app, cloud } = await owner();
    const long = 'Я'.repeat(200);
    app.cloudLists?.rename(SHOP, long);
    await arrive(cloud);
    expect(app.toast?.msg).toBe(`Новый запрос по списку «${long}»`);
    app.stop();
  });

  it('counts a second arrival while it shows and restarts its 7000 ms', async () => {
    const { app, cloud } = await owner();
    await arrive(cloud);
    await vi.advanceTimersByTimeAsync(5000);
    await arrive(cloud, 'gm-token-1');
    expect(app.toast?.msg).toBe('Новых запросов по списку «Лавка кузнеца»: 2');
    await vi.advanceTimersByTimeAsync(6000);
    expect(app.toast?.msg).toBe('Новых запросов по списку «Лавка кузнеца»: 2');
    await vi.advanceTimersByTimeAsync(1000);
    expect(app.toast).toBeNull();
    app.stop();
  });

  it('counts requests on two lists, and «Открыть» goes to the lists page with no focus flag', async () => {
    const { app, cloud } = await owner();
    const token = await trophiesToken(cloud);
    cloud.request(token, [{ item: 'q1', qty: 1 }]);
    cloud.request('player-token-1', ONE);
    await arrive(cloud, 'gm-token-1');
    expect(app.toast?.msg).toBe('Новых запросов: 3');
    expect(app.toast?.action?.label).toBe('Открыть');
    const go = app.toast?.action?.go;
    app.hideToast();
    go?.();
    expect(app.route).toEqual({ kind: 'section', section: 'lists' });
    expect(app.requestsFocus).toBeNull();
    app.stop();
  });

  it('«Открыть» opens the list and flags its panel; leaving the list drops the flag', async () => {
    const { app, cloud } = await owner();
    await arrive(cloud);
    const go = app.toast?.action?.go;
    app.hideToast();
    go?.();
    expect(app.route).toEqual({ kind: 'storedList', listId: SHOP });
    expect(app.requestsFocus).toBe(SHOP);
    app.go('#/tables/eq_weapon');
    expect(app.requestsFocus).toBeNull();
    app.stop();
  });

  it('sets no flag when unsaved edits refuse the navigation', async () => {
    const dialog = fakeDialog(false);
    const { app, cloud } = await owner('#/homebrew/new', dialog);
    const release = app.guardLeave(() => true);
    await arrive(cloud);
    const go = app.toast?.action?.go;
    app.hideToast();
    go?.();
    expect(dialog.asked).toHaveLength(1);
    expect(app.hash).toBe('#/homebrew/new');
    expect(app.requestsFocus).toBeNull();
    release();
    app.stop();
  });

  it('waits behind an undo toast and an error toast, and shows after them', async () => {
    const { app, cloud } = await owner();
    app.say(() => 'убрано', { action: undo });
    await arrive(cloud);
    expect(app.toast?.msg).toBe('убрано');
    app.say(() => 'ошибка', { error: true });
    expect(app.toast?.msg).toBe('ошибка');
    await vi.advanceTimersByTimeAsync(TOAST_MS.error);
    expect(app.toast?.msg).toBe('Новый запрос по списку «Лавка кузнеца»');
    app.stop();
  });

  it('a plain toast replaces a shown arrival and drops it; the title count keeps it', async () => {
    const { app, cloud } = await owner();
    await arrive(cloud);
    app.say(() => 'скопировано');
    expect(app.toast?.msg).toBe('скопировано');
    await vi.advanceTimersByTimeAsync(TOAST_MS.plain);
    expect(app.toast).toBeNull();
    expect(app.ownerRequests?.unreadCount(Date.now())).toBe(1);
    app.stop();
  });

  it('a plain toast said while an arrival waits takes the slot and drops the arrival', async () => {
    const { app, cloud } = await owner();
    app.say(() => 'убрано', { action: undo });
    await arrive(cloud);
    app.say(() => 'потом');
    await vi.advanceTimersByTimeAsync(TOAST_MS.action);
    expect(app.toast?.msg).toBe('потом');
    await vi.advanceTimersByTimeAsync(TOAST_MS.plain);
    expect(app.toast).toBeNull();
    app.stop();
  });

  it('an arrival never takes the slot from a waiting plain toast', async () => {
    const { app, cloud } = await owner();
    app.say(() => 'убрано', { action: undo });
    app.say(() => 'потом');
    await arrive(cloud);
    await vi.advanceTimersByTimeAsync(TOAST_MS.action);
    expect(app.toast?.msg).toBe('потом');
    await vi.advanceTimersByTimeAsync(TOAST_MS.plain);
    expect(app.toast).toBeNull();
    app.stop();
  });

  it("the owner's decline toast replaces a shown arrival", async () => {
    const { app, cloud } = await owner('#/lists/' + SHOP);
    const id = await arrive(cloud);
    expect(app.toast?.mode).toBe('act');
    await app.ownerRequests?.decline(id ?? '');
    expect(app.toast?.msg).toBe('Запрос отклонён');
    await vi.advanceTimersByTimeAsync(TOAST_MS.plain);
    expect(app.toast).toBeNull();
    app.stop();
  });

  it('holds the arrival in a hidden tab until it is shown again', async () => {
    const { app, cloud, page, storage } = await owner();
    page.fireHidden();
    await arrive(cloud);
    expect(app.toast).toBeNull();
    page.fireShown();
    storage.fireExternalChange(null);
    expect(app.toast?.msg).toBe('Новый запрос по списку «Лавка кузнеца»');
    app.stop();
  });

  it('an arrival waits behind a plain toast and shows after it', async () => {
    const { app, cloud } = await owner();
    app.say(() => 'Запрос принят');
    const id = cloud.request('player-token-1', ONE);
    expect(id).not.toBeNull();
    await vi.advanceTimersByTimeAsync(COALESCE_MS + 50);
    expect(app.toast?.msg).toBe('Запрос принят');
    await vi.advanceTimersByTimeAsync(TOAST_MS.plain);
    expect(app.toast?.msg).toBe('Новый запрос по списку «Лавка кузнеца»');
    app.stop();
  });

  it('keeps a list name with replacement patterns and «%n» as written', async () => {
    const { app, cloud } = await owner();
    app.cloudLists?.rename(SHOP, 'a$&b%n');
    await arrive(cloud);
    expect(app.toast?.msg).toBe('Новый запрос по списку «a$&b%n»');
    await arrive(cloud, 'gm-token-1');
    expect(app.toast?.msg).toBe('Новых запросов по списку «a$&b%n»: 2');
    app.stop();
  });

  it('keeps an arrival heard in a hidden tab after the shown arrival toast ran out unseen', async () => {
    const { app, cloud, page, storage } = await owner();
    await arrive(cloud);
    page.fireHidden();
    await arrive(cloud, 'gm-token-1');
    await vi.advanceTimersByTimeAsync(7000);
    expect(app.toast).toBeNull();
    page.fireShown();
    storage.fireExternalChange(null);
    expect(app.toast?.msg).toBe('Новых запросов по списку «Лавка кузнеца»: 2');
    app.stop();
  });

  it('holds a waiting arrival whose blocking toast ends while the tab is hidden', async () => {
    const { app, cloud, page, storage } = await owner();
    app.say(() => 'убрано', { action: undo });
    await arrive(cloud);
    page.fireHidden();
    await vi.advanceTimersByTimeAsync(7000);
    expect(app.toast).toBeNull();
    page.fireShown();
    storage.fireExternalChange(null);
    expect(app.toast?.msg).toBe('Новый запрос по списку «Лавка кузнеца»');
    app.stop();
  });

  it('a sign-out hides a shown arrival, clears the focus flag and the unread count', async () => {
    const { app, cloud } = await owner('#/lists/' + SHOP);
    await arrive(cloud);
    expect(app.toast?.mode).toBe('act');
    app.openRequests(SHOP);
    expect(app.requestsFocus).toBe(SHOP);
    expect(app.ownerRequests?.unreadCount(Date.now())).toBe(1);
    await cloud.auth.signOut();
    expect(app.toast).toBeNull();
    expect(app.requestsFocus).toBeNull();
    expect(app.ownerRequests?.unreadCount(Date.now())).toBe(0);
    app.stop();
  });

  it('drops a held arrival on sign-out', async () => {
    const { app, cloud, page, storage } = await owner();
    page.fireHidden();
    await arrive(cloud);
    await cloud.auth.signOut();
    page.fireShown();
    storage.fireExternalChange(null);
    expect(app.toast).toBeNull();
    app.stop();
  });
});

describe('the exports', () => {
  const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
  const loot: Loot = {
    items: {
      core_item: [
        { id: 'ci1', src: 'core', kind: 'item', en: 'A', ende: '', ru: 'А', rud: '', roll: 1 },
        { id: 'q1', src: 'core', kind: 'item', en: 'B', ende: '', ru: 'Б', rud: '', roll: 2 }
      ]
    }
  };
  const SHOP = '00000000-0000-4000-8000-000000000101';
  const EMPTY = '00000000-0000-4000-8000-000000000102';
  /* 2026-10-01 12:00 UTC, the test build's clock. */
  const NOW = Date.UTC(2026, 9, 1, 12);
  const DAY = [
    new Date(NOW).getFullYear(),
    String(new Date(NOW).getMonth() + 1).padStart(2, '0'),
    String(new Date(NOW).getDate()).padStart(2, '0')
  ].join('-');

  async function signedIn(
    image = fakeImage(),
    limits: FakeCloudOptions['limits'] = {},
    as: 'gm1' | 'gm2' | 'gm3' = 'gm1',
    seed: Seed = SEED
  ) {
    const app = new AppState(
      fakeEnv({
        router: memoryRouter('#/lists'),
        storage: memoryStorage(),
        cloud: fakeCloud(seed, as, { limits }),
        data: fakeData(loot),
        clock: fixedClock(NOW),
        image
      })
    );
    app.start();
    await flush();
    await vi.waitFor(() => {
      expect(app.homebrew?.status).toBe('ready');
    });
    return { app, image };
  }

  /* The seed with gm1's list `name` of one entry past the file's bound: the database refuses
     a create of that many entries, so the list comes from the seed, not from a write. */
  const LONG = uuid(9900);
  const withLong = (name: string): Seed => ({
    ...SEED,
    lists: {
      ...SEED.lists,
      gm1: [
        ...SEED.lists.gm1,
        {
          id: LONG,
          name,
          entries: Array.from({ length: ENTRIES_MAX + 1 }, (_, i) => ({
            id: uuid(20000 + i),
            itemKey: 'r' + String(i),
            position: i
          })),
          createdAgoMs: 1000,
          editedAgoMs: 1000
        }
      ]
    }
  });

  const AXE = 'hb_emberaxeaaaaaaaa';
  /* The lists file as the export writes it: the axe gm1's first list refers to carries the
     live item as its snapshot. */
  const expected = (app: AppState, ids?: string[]): string => {
    const store = app.cloudLists!;
    const lists = ids ? store.lists.filter((l) => ids.includes(l.id)) : store.lists;
    const names: Record<string, string> =
      app.lang === 'ru' ? { ci1: 'А', q1: 'Б' } : { ci1: 'A', q1: 'B' };
    return bundleText(
      toBundle(
        lists,
        (id) => {
          const own = app.homebrew?.records.find((r) => r.id === id);
          return names[id] ?? (own ? nameOf(own, app.lang) : undefined);
        },
        app.t.untitled,
        new Date(NOW),
        (id, list) =>
          app.homebrew?.records.find((r) => r.id === id) ?? linkedOf(list)[id] ?? null
      ).bundle
    );
  };

  it('downloads every list as the dated file, in the index order, version 2 with the axe', async () => {
    const { app, image } = await signedIn();
    await app.exportLists();
    const [file] = image.downloaded;
    expect(file?.filename).toBe(`daggerheart-loot-lists-${DAY}.json`);
    expect(file?.blob.type).toBe('application/json');
    const text = await file!.blob.text();
    expect(text).toBe(expected(app));
    const doc = JSON.parse(text) as {
      version: number;
      lists: { name: string; entries: { id: string; source?: string; snapshot?: unknown }[] }[];
    };
    expect(doc.version).toBe(2);
    expect(doc.lists.map((l) => l.name)).toEqual(['Пустой список', 'Лавка кузнеца', 'Трофеи']);
    const axe = doc.lists.flatMap((l) => l.entries).find((e) => e.id === AXE);
    expect(axe?.source).toBe('homebrew');
    /* The file's record has no row id and no picture: the files carry none. */
    const { hid, img, ...record } = app.homebrew!.records.find((r) => r.id === AXE)!;
    expect(hid).toBe('00000000-0000-4000-8000-000000000511');
    expect(img).toBe('ci1.webp');
    expect(axe?.snapshot).toEqual(record);
    expect(app.toast).toBeNull();
    app.stop();
  });

  it('counts an own item the account no longer holds, left out of the file', async () => {
    const { app, image } = await signedIn();
    const store = app.cloudLists!;
    await store.detail(store.lists.map((l) => l.id));
    /* Deleted on another device, after this tab read its lists and before it read them
       again. */
    app.homebrew!.items = app.homebrew!.items.filter((i) => i.key !== AXE);
    await app.exportLists();
    const text = await image.downloaded[0]!.blob.text();
    expect(text).not.toContain(AXE);
    expect(app.toast).toMatchObject({
      msg: '1 свой предмет не попал в файл: его больше нет в аккаунте.',
      mode: ''
    });
    app.stop();
  });

  /* gm1 with 50 more lists of one entry: 53 lists, so a download reads two chunks. */
  const MANY: Seed = {
    ...SEED,
    lists: {
      ...SEED.lists,
      gm1: [
        ...SEED.lists.gm1,
        ...Array.from({ length: 50 }, (_, i) => ({
          id: uuid(30000 + i),
          name: 'Добавка ' + String(i),
          entries: [{ id: uuid(31000 + i), itemKey: 'ci1', position: 0, qty: 2 }],
          createdAgoMs: 5000,
          editedAgoMs: 5000
        }))
      ]
    }
  };

  it('reads the entries of every list with heads only in one rows call before a download (the port chunks it)', async () => {
    const { app, image } = await signedIn(fakeImage(), {}, 'gm1', MANY);
    const store = app.cloudLists!;
    expect(store.lists.every((l) => store.detailOf(l.id) === 'absent')).toBe(true);
    const rows = vi.spyOn(app.env.cloud!.lists, 'rows');
    await app.exportLists();
    expect(rows.mock.calls.map(([ids]) => ids.length)).toEqual([53]);
    const doc = JSON.parse(await image.downloaded[0]!.blob.text()) as {
      lists: { name: string; entries: Record<string, unknown>[] }[];
    };
    const shop = doc.lists.find((l) => l.name === 'Лавка кузнеца');
    expect(shop?.entries[0]).toMatchObject({ id: 'ci1', quantity: 2, price_coins: 150 });
    expect(shop?.entries[1]).toMatchObject({ player_note: 'Последний в наличии.' });
    expect(doc.lists.find((l) => l.name === 'Добавка 0')?.entries[0]).toMatchObject({
      quantity: 2
    });
    app.stop();
  });

  it('downloads nothing and says so when the entries read fails, for both downloads', async () => {
    const { app, image } = await signedIn();
    const rows = vi.spyOn(app.env.cloud!.lists, 'rows');
    rows.mockResolvedValue({ ok: false });
    await app.exportLists([SHOP]);
    expect(image.downloaded).toHaveLength(0);
    expect(app.toast).toMatchObject({
      msg: 'Не получилось. Проверьте соединение и попробуйте ещё раз.',
      mode: 'err'
    });
    app.toast = null;
    await app.exportData();
    expect(image.downloaded).toHaveLength(0);
    expect(app.toast).toMatchObject({
      msg: 'Не получилось. Проверьте соединение и попробуйте ещё раз.'
    });
    app.stop();
  });

  it('writes the lists of the press only when a re-read brings a list during the entries read', async () => {
    for (const run of ['lists', 'data'] as const) {
      const { app, image } = await signedIn();
      const cloud = app.env.cloud!;
      const store = app.cloudLists!;
      const before = store.lists.map((l) => l.name).sort();
      const real = cloud.lists.rows.bind(cloud.lists);
      vi.spyOn(cloud.lists, 'rows').mockImplementationOnce(async (ids) => {
        /* Another device makes a list; this tab reads it as a head while the read runs. */
        await cloud.lists.apply([
          {
            op: 'create',
            list: {
              id: uuid(9700),
              name: 'Сделан в другом окне',
              money_mode: 'bag',
              player_note: '',
              gm_note: ''
            },
            entries: [
              {
                id: uuid(9701),
                item_key: 'ci1',
                source: 'official',
                hb_item: null,
                position: 0,
                quantity: 4,
                price_coins: null,
                player_note: '',
                gm_note: ''
              }
            ]
          }
        ]);
        void store.refresh();
        await flush();
        expect(store.get(uuid(9700))).toBeDefined();
        return real(ids);
      });
      if (run === 'lists') await app.exportLists();
      else await app.exportData();
      expect(image.downloaded).toHaveLength(1);
      const blob = image.downloaded[0]!.blob;
      let text: string;
      if (run === 'lists') text = await blob.text();
      else {
        /* A store-only zip holds `lists.json` as plain bytes. */
        const bytes = new Uint8Array(await blob.arrayBuffer());
        const raw = new TextDecoder().decode(bytes);
        /* The first file is `lists.json`; the next local header ends it. */
        const start = raw.indexOf('{');
        const next = raw.indexOf('PK\u0003\u0004', start);
        const part = raw.slice(start, next < 0 ? raw.length : next);
        text = part.slice(0, part.lastIndexOf('}') + 1);
      }
      const doc = JSON.parse(text) as {
        lists: { name: string; entries: Record<string, unknown>[] }[];
      };
      expect(doc.lists.map((l) => l.name).sort()).toEqual(before);
      expect(doc.lists.find((l) => l.name === 'Лавка кузнеца')?.entries[0]).toMatchObject({
        id: 'ci1',
        quantity: 2,
        price_coins: 150
      });
      app.stop();
    }
  });

  it('reads the entries before the data download too', async () => {
    const { app, image } = await signedIn();
    const rows = vi.spyOn(app.env.cloud!.lists, 'rows');
    await app.exportData();
    expect(rows).toHaveBeenCalledOnce();
    expect(image.downloaded).toHaveLength(1);
    app.stop();
  });

  it('downloads nothing while the own items load when a list holds one, and says so', async () => {
    const { app, image } = await signedIn();
    app.homebrew!.status = 'loading';
    await app.exportLists();
    expect(image.downloaded).toEqual([]);
    expect(app.toast).toMatchObject({ msg: app.t.hbNotReady, mode: 'err' });
    app.hideToast();
    await app.exportLists([EMPTY]);
    expect(image.downloaded.map((d) => d.filename)).toEqual(['Пустой список.json']);
    app.stop();
  });

  it('keeps the index order whatever the order of the ids, and names one list its file', async () => {
    const { app, image } = await signedIn();
    await app.exportLists([SHOP, EMPTY]);
    expect(await image.downloaded[0]?.blob.text()).toBe(expected(app, [SHOP, EMPTY]));
    await app.exportLists([SHOP]);
    expect(image.downloaded[1]?.filename).toBe('Лавка кузнеца.json');
    app.stop();
  });

  it('names the entries in the language on screen, with both notes', async () => {
    const { app, image } = await signedIn();
    app.setLang('en');
    await app.exportLists([SHOP]);
    const text = await image.downloaded[0]!.blob.text();
    expect(text).toBe(expected(app, [SHOP]));
    const [shop] = (
      JSON.parse(text) as {
        lists: {
          player_note?: string;
          entries: { id: string; name?: string; gm_note?: string }[];
        }[];
      }
    ).lists;
    expect(shop?.player_note).toBe('Открыта с рассвета до заката.');
    expect(shop?.entries.find((e) => e.id === 'ci1')?.name).toBe('A');
    expect(shop?.entries.find((e) => e.id === 'voa2_a3')?.gm_note).toBe('Проклят.');
    app.stop();
  });

  it('says a failed download, and nothing about the bounds', async () => {
    const { app } = await signedIn(
      fakeImage({ failDownload: true }),
      { entries: ENTRIES_MAX + 100 },
      'gm1',
      withLong('Длинный')
    );
    await app.exportLists();
    expect(app.toast).toMatchObject({ msg: app.t.accountFailed, mode: 'err' });
    await app.exportData();
    expect(app.toast).toMatchObject({ msg: app.t.accountFailed, mode: 'err' });
    app.stop();
  });

  it("downloads the account's data as a zip: the lists file, then the homebrew file", async () => {
    const { app, image } = await signedIn();
    await app.exportData();
    const [file] = image.downloaded;
    expect(file?.filename).toBe(`daggerheart-loot-data-${DAY}.zip`);
    expect(file?.blob.type).toBe('application/zip');
    const bytes = new Uint8Array(await file!.blob.arrayBuffer());
    expect(readDataZip(bytes, 'lists.json')).toEqual({
      ok: true,
      text: expected(app),
      sibling: true,
      other: [],
      more: 0
    });
    const own = app.homebrew!;
    expect(readDataZip(bytes, 'homebrew.json')).toEqual({
      ok: true,
      text: homebrewText(toHomebrewFile(own.books, own.items, own.cards, new Date(NOW))),
      sibling: true,
      other: [],
      more: 0
    });
    app.stop();
  });

  it('writes no homebrew.json for an account with no own source, card or item', async () => {
    const image = fakeImage();
    const app = new AppState(
      fakeEnv({
        router: memoryRouter('#/lists'),
        storage: memoryStorage(),
        cloud: fakeCloud(SEED, 'gm2'),
        data: fakeData(loot),
        clock: fixedClock(NOW),
        image
      })
    );
    app.start();
    await vi.waitFor(() => {
      expect(app.homebrew?.status).toBe('ready');
    });
    await vi.waitFor(() => {
      expect(app.cloudLists?.lists.length).toBeGreaterThan(0);
    });
    await app.exportData();
    const bytes = new Uint8Array(await image.downloaded[0]!.blob.arrayBuffer());
    expect(readDataZip(bytes, 'lists.json')).toMatchObject({ ok: true, sibling: false });
    expect(readDataZip(bytes, 'homebrew.json')).toEqual({ ok: false, reason: 'missing' });
    app.stop();
  });

  it('downloads no zip while the own items load or after their read failed, and says so', async () => {
    const { app, image } = await signedIn();
    app.homebrew!.status = 'loading';
    await app.exportData();
    app.homebrew!.status = 'error';
    await app.exportData();
    await app.exportHomebrew({ book: null }, 'Хоумбрю');
    expect(image.downloaded).toEqual([]);
    expect(app.toast).toMatchObject({ msg: app.t.hbNotReady, mode: 'err' });
    app.stop();
  });

  it('downloads one source, the default source and the ticked items as homebrew files', async () => {
    const { app, image } = await signedIn();
    const own = app.homebrew!;
    const alder = own.books[0]!;
    await app.exportHomebrew({ book: alder.id }, 'Мастерская Ольхи');
    await app.exportHomebrew({ book: null }, 'Хоумбрю');
    await app.exportHomebrew({ items: [AXE] }, null);
    expect(image.downloaded.map((d) => [d.filename, d.blob.type])).toEqual([
      ['Мастерская Ольхи.json', 'application/json'],
      ['Хоумбрю.json', 'application/json'],
      [`daggerheart-loot-homebrew-${DAY}.json`, 'application/json']
    ]);
    const fileOf = (pick: Parameters<typeof subsetOf>[1]): string => {
      const rows = subsetOf(own, pick);
      return homebrewText(toHomebrewFile(rows.books, rows.items, rows.cards, new Date(NOW)));
    };
    expect(await image.downloaded[0]!.blob.text()).toBe(fileOf({ book: alder.id }));
    expect(await image.downloaded[1]!.blob.text()).toBe(fileOf({ book: null }));
    expect(await image.downloaded[2]!.blob.text()).toBe(fileOf({ items: [AXE] }));
    expect(app.toast).toBeNull();
    app.stop();
  });

  it('says a failed homebrew download', async () => {
    const { app } = await signedIn(fakeImage({ failDownload: true }));
    await app.exportHomebrew({ items: [AXE] }, null);
    expect(app.toast).toMatchObject({ msg: app.t.accountFailed, mode: 'err' });
    app.stop();
  });

  it("downloads a list past the file's entry bound whole and names it in one toast", async () => {
    const { app, image } = await signedIn(
      fakeImage(),
      { entries: ENTRIES_MAX + 100 },
      'gm1',
      withLong('Склад')
    );
    await app.exportLists([LONG]);
    const text = await image.downloaded[0]!.blob.text();
    expect(
      (JSON.parse(text) as { lists: { entries: unknown[] }[] }).lists[0]?.entries
    ).toHaveLength(ENTRIES_MAX + 1);
    expect(app.toast).toMatchObject({
      msg: 'Этот файл нельзя импортировать целиком. В списках «Склад» позиций больше 5000: разделите такие списки.',
      mode: ''
    });
    app.stop();
  });

  it("says a file past the file's list bound, and both bounds in one toast", async () => {
    const { app } = await signedIn(
      fakeImage(),
      { lists: LISTS_MAX + 100, entries: ENTRIES_MAX + 100 },
      'gm1',
      withLong('Склад')
    );
    const store = app.cloudLists!;
    for (let i = 0; i < LISTS_MAX - 2; i++) store.create('Список ' + String(i));
    await app.exportLists(store.lists.filter((l) => l.id !== LONG).map((l) => l.id));
    expect(app.toast?.msg).toBe(
      'Этот файл нельзя импортировать целиком. В нём больше 1000 списков: экспортируйте их частями.'
    );
    await app.exportData();
    expect(app.toast?.msg).toBe(
      'Этот файл нельзя импортировать целиком. В нём больше 1000 списков: экспортируйте их частями. В списках «Склад» позиций больше 5000: разделите такие списки.'
    );
    app.stop();
  });

  it('says a lists file past 5 MB, downloaded alone and in the zip', async () => {
    const { app, image } = await signedIn(fakeImage(), { entries: 1000 });
    /* 700 entries with a GM note of 4000 two-byte characters: about 5.6 MB of UTF-8. */
    const ids = Array.from({ length: 700 }, (_, i) => 'r' + String(i));
    const note = 'я'.repeat(4000);
    const big = app.cloudLists!.create('Склад', {
      ids,
      meta: Object.fromEntries(ids.map((id) => [id, { hnote: note }]))
    });
    await app.exportLists([big.id]);
    expect(image.downloaded[0]!.blob.size).toBeGreaterThan(FILE_MAX_BYTES);
    const said =
      'Этот файл нельзя импортировать целиком. Он больше 5 МБ: экспортируйте списки частями.';
    expect(app.toast).toMatchObject({ msg: said, mode: '' });
    app.hideToast();
    await app.exportData();
    expect(app.toast).toMatchObject({ msg: said, mode: '' });
    app.stop();
  });

  it("says the zip's homebrew.json past 5 MB, and not the lists file under it", async () => {
    const { app } = await signedIn();
    const own = app.homebrew!;
    const [ring] = own.items.filter((i) => i.key === 'hb_engravedringaaaa');
    /* 700 copies with a description of 4000 two-byte characters: about 5.6 MB. */
    const copies = Array.from({ length: 700 }, (_, i) => ({
      ...ring!,
      id: 'copy' + String(i),
      key: 'hb_copy' + String(i).padStart(12, 'a'),
      content: { ...ring!.content, rud: 'я'.repeat(4000) }
    }));
    own.items = [...own.items, ...copies];
    await app.exportData();
    expect(app.toast).toMatchObject({
      msg: 'Файл homebrew.json больше 5 МБ: скачайте источники по одному на странице «Хоумбрю».',
      mode: ''
    });
    app.setLang('en');
    await app.exportData();
    expect(app.toast?.msg).toBe(
      'The homebrew.json file is larger than 5 MB: download the sources one by one on the Homebrew page.'
    );
    app.stop();
  });

  it("restores gm2's and gm1's data zips into an empty account: a fixed copy, then a link to it", async () => {
    const zipOf = async (as: 'gm1' | 'gm2'): Promise<Uint8Array> => {
      const { app, image } = await signedIn(fakeImage(), {}, as);
      await app.exportData();
      app.stop();
      return new Uint8Array(await image.downloaded[0]!.blob.arrayBuffer());
    };
    const [gm1, gm2] = [await zipOf('gm1'), await zipOf('gm2')];
    const empty: Seed = {
      ...SEED,
      lists: { ...SEED.lists, gm3: [] },
      homebrew: { ...SEED.homebrew, gm3: { books: [], items: [], cards: [] } }
    };
    const { app } = await signedIn(fakeImage(), {}, 'gm3', empty);
    const own = app.homebrew!;
    const lists = app.cloudLists!;
    expect([lists.lists, own.items]).toEqual([[], []]);
    const loadLists = async (zip: Uint8Array): Promise<void> => {
      const read = readDataZip(zip, 'lists.json');
      if (!read.ok) throw new Error('The zip holds no lists.json');
      const parsed = parseBundle(read.text, (id) => app.catalog?.byId.has(id) ?? false);
      if (!parsed.ok) throw new Error('The lists.json is refused: ' + parsed.reason);
      const plan = app.importPlan(parsed.lists);
      if (!plan) throw new Error('No plan with a cloud');
      expect(await app.importLists(plan)).toEqual({ ok: true });
    };
    /* gm2's lists first: the account lacks the axe, so the import makes it a fixed copy
       under gm3's derived key. */
    const AXE3 = derivedKey(uuid(3), AXE);
    expect(readDataZip(gm2, 'homebrew.json')).toEqual({ ok: false, reason: 'missing' });
    await loadLists(gm2);
    expect(own.has(AXE)).toBe(false);
    expect(own.item(AXE3)?.book_id).toBeNull();
    const hb = readDataZip(gm1, 'homebrew.json');
    if (!hb.ok) throw new Error('The zip holds no homebrew.json');
    const parsed = parseHomebrew(hb.text, {
      catalogHas: (id) => app.catalog?.byId.has(id) ?? false,
      catalogSet: () => false,
      catalogRef: () => false,
      ownItem: (key) => own.has(key),
      ownCard: () => null,
      lineMembers: () => []
    });
    if (!parsed.ok) throw new Error('The homebrew.json is refused: ' + parsed.reason);
    /* The panel's mapping: every key gm3 does not hold takes gm3's derived key. */
    const mapped = deriveFile(parsed.file, uuid(3), own).file;
    const rows = rowsOf(mapped);
    const ids = {
      id: () => own.newIds().id,
      key: (_slot: string, first?: string) => first ?? own.newIds().key
    };
    const call = toHomebrewRows(
      mapped,
      rows,
      rows.map((r) => defaultTarget(r, own)),
      own,
      false,
      ids
    );
    /* The copy holds the axe's derived key: the homebrew file skips it. */
    expect(await own.import(call)).toMatchObject({ ok: true, counts: { items_skipped: 1 } });
    await loadLists(gm1);
    const withAxe = lists.lists.filter((l) => l.ids.includes(AXE3));
    expect(withAxe).toHaveLength(2);
    expect(lists.lists.some((l) => l.ids.includes(AXE))).toBe(false);
    /* Both lists link the account's own axe: no record of another account. */
    expect(withAxe.map((l) => l.links?.[AXE3])).toEqual([
      own.item(AXE3)?.id,
      own.item(AXE3)?.id
    ]);
    expect(withAxe.map((l) => linkedOf(l)[AXE3])).toEqual([undefined, undefined]);
    app.stop();
  });

  it("moves gm1's data zip into gm2, homebrew first: the lists link the moved items and copy none, and gm2's own row still draws gm1's axe", async () => {
    const { app: from, image } = await signedIn(fakeImage(), {}, 'gm1');
    await from.exportData();
    from.stop();
    const zip = new Uint8Array(await image.downloaded[0]!.blob.arrayBuffer());
    const { app } = await signedIn(fakeImage(), {}, 'gm2');
    const own = app.homebrew!;
    const GM2 = SEED.users.gm2.id;
    const hb = readDataZip(zip, 'homebrew.json');
    if (!hb.ok) throw new Error('The zip holds no homebrew.json');
    const parsed = parseHomebrew(hb.text, {
      catalogHas: (id) => app.catalog?.byId.has(id) ?? false,
      catalogSet: () => false,
      catalogRef: () => false,
      ownItem: (key) => own.has(key),
      ownCard: () => null,
      lineMembers: () => []
    });
    if (!parsed.ok) throw new Error('The homebrew.json is refused: ' + parsed.reason);
    const mapped = deriveFile(parsed.file, GM2, own).file;
    const rows = rowsOf(mapped);
    const call = toHomebrewRows(
      mapped,
      rows,
      rows.map((r) => defaultTarget(r, own)),
      own,
      false,
      { id: () => own.newIds().id, key: (_slot, first) => first ?? own.newIds().key }
    );
    expect(await own.import(call)).toMatchObject({ ok: true });
    expect(own.items.map((i) => i.key).sort()).toEqual(
      parsed.file.items.map((i) => derivedKey(GM2, i.key)).sort()
    );
    /* gm2's seeded row links gm1's axe by its key: it still draws gm1's item. */
    const axe = app.recordFor(AXE) as Record_ & { hid?: string };
    expect(axe.hid).toBe('00000000-0000-4000-8000-000000000511');
    const read = readDataZip(zip, 'lists.json');
    if (!read.ok) throw new Error('The zip holds no lists.json');
    const lists = parseBundle(read.text, (id) => app.catalog?.byId.has(id) ?? false);
    if (!lists.ok) throw new Error('The lists.json is refused');
    const plan = app.importPlan(lists.lists);
    expect(plan?.copies).toBeNull();
    const linked = plan?.rows.flatMap((r) => r.entries.filter((e) => e.source === 'homebrew'));
    expect(linked?.length).toBeGreaterThan(0);
    for (const e of linked ?? []) expect(own.has(e.item_key)).toBe(true);
    expect(await app.importLists(plan!)).toEqual({ ok: true });
    app.stop();
  });

  it("keeps the preview's plan for a press while the own items are read again", async () => {
    const { app } = await signedIn(fakeImage(), {}, 'gm2');
    const own = app.homebrew!;
    const lists = lamps();
    const first = lists[0]!.entries[0]!.item_key;
    /* gm2 holds the first lamp under its derived key: the plan links it, copying two. */
    const made = await own.import({
      books: [],
      cards: [],
      items: [
        {
          id: own.newIds().id,
          key: derivedKey(SEED.users.gm2.id, first),
          book: null,
          content: { kind: 'item', ru: 'Лампа' }
        }
      ],
      update: false
    });
    expect(made.ok).toBe(true);
    const plan = app.importPlan(lists);
    if (!plan) throw new Error('No plan with a cloud');
    expect(plan.copies?.items).toHaveLength(2);
    /* The held lamp goes: a ready read re-plans with its copy; a read in flight keeps the plan. */
    own.items = [];
    expect(app.importPlan(lists, plan)?.copies?.items).toHaveLength(3);
    const port = app.env.cloud!.homebrew;
    port.load = () => new Promise(() => undefined);
    void own.load();
    expect(own.status).toBe('loading');
    expect(app.importPlan(lists, plan)).toBe(plan);
    app.stop();
  });

  /* A lists file of three own lamps the account does not hold. */
  const lamps = (): ImportList[] => {
    const key = (n: number) =>
      'hb_lamp' + 'abcdefghijklmnopqrstuvwxyz234567'.charAt(n) + 'aaaaaaaaaaa';
    return [
      {
        name: 'Лампы',
        money_mode: 'bag',
        player_note: '',
        gm_note: '',
        entries: [0, 1, 2].map((n) => ({
          item_key: key(n),
          source: 'homebrew' as const,
          snapshot: {
            id: key(n),
            src: 'homebrew',
            kind: 'item',
            en: 'Lamp ' + String(n),
            ru: 'Лампа ' + String(n),
            ende: '',
            rud: ''
          },
          quantity: 1,
          price_coins: null,
          player_note: '',
          gm_note: ''
        }))
      }
    ];
  };

  it('refuses a lists file whose copies pass the item limit whole, writing nothing', async () => {
    const { app } = await signedIn(fakeImage(), { items: 2 }, 'gm2');
    const plan = app.importPlan(lamps());
    expect(plan?.copies?.items).toHaveLength(3);
    const before = app.cloudLists!.lists.length;
    expect(await app.importLists(plan!)).toEqual({
      ok: false,
      error: 'limit',
      key: 'homebrew_items_per_owner',
      value: 2
    });
    expect(app.cloudLists!.lists).toHaveLength(before);
    expect(app.homebrew!.items).toEqual([]);
    app.stop();
  });

  it('keeps the copies of a lists call that failed, and links them on the retry', async () => {
    const { app } = await signedIn(fakeImage(), {}, 'gm2');
    const cloud = app.env.cloud!;
    const plan = app.importPlan(lamps())!;
    vi.spyOn(cloud.lists, 'import').mockResolvedValueOnce({ ok: false, error: 'refused' });
    expect(await app.importLists(plan)).toEqual({ ok: false, error: 'refused' });
    expect(app.homebrew!.items.map((i) => i.key)).toEqual(plan.copies?.items.map((i) => i.key));
    const again = app.importPlan(lamps(), plan);
    expect(again).toBe(plan);
    expect(await app.importLists(plan)).toEqual({ ok: true });
    const made = app.cloudLists!.get(plan.rows[0]!.list.id);
    expect(Object.values(made?.links ?? {})).toEqual(app.homebrew!.items.map((i) => i.id));
    app.stop();
  });

  it('answers network for an import with no cloud', async () => {
    const app = new AppState(fakeEnv({ router: memoryRouter('#/lists'), cloud: null }));
    expect(app.importPlan(lamps())).toBeNull();
    expect(await app.importLists({ rows: [], copies: null })).toEqual({
      ok: false,
      error: 'network'
    });
  });

  it('does nothing in a build with no sign-in', async () => {
    const image = fakeImage();
    const app = new AppState(fakeEnv({ router: memoryRouter('#/lists'), cloud: null, image }));
    await app.exportLists();
    await app.exportData();
    expect(image.downloaded).toEqual([]);
  });
});

describe('homebrew', () => {
  const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
  const loot: Loot = {
    items: {
      core_item: [
        { id: 'ci1', src: 'core', kind: 'item', en: 'A', ende: '', ru: 'А', rud: '', roll: 1 }
      ]
    }
  };
  const AXE = 'hb_emberaxeaaaaaaaa';

  function started(cloud: CloudPort | null, hash: string, over: Partial<Env> = {}) {
    const router = memoryRouter(hash);
    const storage = memoryStorage();
    const app = new AppState(
      fakeEnv({ router, storage, cloud, data: fakeData(loot), ...over })
    );
    app.start();
    return { app, router, storage };
  }

  it('keeps the catalog as the index signed out and with no own item', async () => {
    const { app } = started(fakeCloud(SEED), '#/roll/std');
    await flush();
    expect(app.index).toBe(app.catalog);
    const empty = started(fakeCloud(SEED, 'gm2'), '#/roll/std');
    await flush();
    expect(empty.app.homebrew?.status).toBe('ready');
    expect(empty.app.index).toBe(empty.app.catalog);
    expect(started(null, '#/roll/std').app.homebrew).toBeNull();
    app.stop();
    empty.app.stop();
  });

  it('adds own items to the index on sign-in and drops them on sign-out', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const { app } = started(cloud, '#/roll/std');
    await flush();
    expect(app.homebrew?.status).toBe('ready');
    expect(app.index?.byId.get(AXE)?.src).toBe('homebrew');
    expect(app.catalog?.byId.has(AXE)).toBe(false);
    expect(app.index?.byId.get('ci1')).toBe(app.catalog?.byId.get('ci1'));
    const before = app.index;
    await app.homebrew?.read();
    expect(app.index).toBe(before);
    await cloud.auth.signOut();
    await flush();
    expect(app.homebrew?.status).toBe('idle');
    expect(app.index).toBe(app.catalog);
    app.stop();
  });

  it('loads the next user homebrew after a sign-out, with nothing of the last one', async () => {
    const cloud = fakeCloud(SEED, 'gm2');
    const { app } = started(cloud, '#/homebrew');
    await flush();
    expect(app.homebrew?.items).toEqual([]);
    const clear = vi.spyOn(app.homebrew!, 'clear');
    await cloud.auth.signOut();
    await cloud.auth.signIn('google');
    await flush();
    expect(clear).toHaveBeenCalledTimes(2);
    expect(app.homebrew?.has(AXE)).toBe(true);
    app.stop();
  });

  it('re-reads every 45 s on a homebrew page while Realtime is down, and after a failed load', async () => {
    vi.useFakeTimers();
    try {
      const cloud = fakeCloud(SEED, 'gm1', { live: false });
      const { app } = started(cloud, '#/homebrew');
      await vi.advanceTimersByTimeAsync(0);
      const load = vi.spyOn(cloud.homebrew, 'load');
      await vi.advanceTimersByTimeAsync(LIST_POLL_MS);
      expect(load).toHaveBeenCalledTimes(1);
      app.go('#/i/' + AXE);
      await vi.advanceTimersByTimeAsync(LIST_POLL_MS);
      expect(load).toHaveBeenCalledTimes(2);
      app.go('#/homebrew/new');
      await vi.advanceTimersByTimeAsync(LIST_POLL_MS);
      expect(load).toHaveBeenCalledTimes(3);
      app.go('#/tables/homebrew');
      await vi.advanceTimersByTimeAsync(LIST_POLL_MS);
      expect(load).toHaveBeenCalledTimes(4);
      app.go('#/i/ci1');
      await vi.advanceTimersByTimeAsync(LIST_POLL_MS);
      expect(load).toHaveBeenCalledTimes(4);
      app.go('#/tables/eq_weapon');
      await vi.advanceTimersByTimeAsync(LIST_POLL_MS);
      expect(load).toHaveBeenCalledTimes(4);
      cloud.setOffline(true);
      app.homebrew?.clear();
      await app.homebrew?.load();
      expect(app.homebrew?.status).toBe('error');
      cloud.setOffline(false);
      await vi.advanceTimersByTimeAsync(LIST_POLL_MS);
      expect(app.homebrew?.status).toBe('ready');
      app.stop();
      expect(app.homebrew?.status).toBe('idle');
    } finally {
      vi.useRealTimers();
    }
  });

  it('starts with the own items shown, hides them from browse on a toggle, and keeps it across pages', async () => {
    const { app } = started(fakeCloud(SEED, 'gm1'), '#/search');
    await flush();
    expect(app.homebrewShown).toBe(true);
    expect(app.browse).toBe(app.index);
    expect(app.browse?.searchable.some((it) => it.id === AXE)).toBe(true);
    app.toggleHomebrew();
    expect(app.homebrewShown).toBe(false);
    expect(app.browse?.searchable).toBe(app.catalog?.searchable);
    expect(app.browse?.allEquip).toBe(app.catalog?.allEquip);
    expect(app.browse?.byId.get(AXE)).toBeDefined();
    app.go('#/tables/eq_weapon');
    expect(app.homebrewShown).toBe(false);
    app.toggleHomebrew();
    expect(app.browse).toBe(app.index);
    app.stop();
  });

  it('shows the own items again when another user signs in on the same tab', async () => {
    const cloud = fakeCloud({ ...SEED, defaultUser: 'gm2' }, 'gm1');
    const { app } = started(cloud, '#/search');
    await flush();
    app.toggleHomebrew();
    await cloud.auth.signOut();
    await cloud.auth.signIn('google');
    await flush();
    expect(app.homebrewShown).toBe(true);
    app.stop();
  });

  it('re-reads the homebrew when the tab is shown again', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const { app, storage } = started(cloud, '#/homebrew');
    await flush();
    const load = vi.spyOn(cloud.homebrew, 'load');
    storage.fireExternalChange(null);
    await flush();
    expect(load).toHaveBeenCalledOnce();
    app.stop();
  });

  it('counts the account lists that hold a key', async () => {
    const { app } = started(fakeCloud(SEED, 'gm1'), '#/lists');
    await flush();
    expect(app.listsHolding(['ci1'])).toBeGreaterThan(0);
    expect(app.listsHolding([AXE])).toBe(1);
    expect(app.listsHolding(['hb_smithpotionaaaaa'])).toBe(0);
    expect(started(null, '#/lists').app.listsHolding(['ci1'])).toBe(0);
    app.stop();
  });

  describe('in lists', () => {
    const GM2_LIST = '00000000-0000-4000-8000-000000000201';
    const EMPTY_LIST = '00000000-0000-4000-8000-000000000102';

    /* The entries of a list as the server holds them. */
    async function written(cloud: CloudPort, id: string) {
      const read = await cloud.lists.list();
      const l = read.ok ? read.lists.find((x) => x.id === id) : undefined;
      return l?.list_entries.map((e) => ({
        key: e.item_key,
        source: e.source,
        hb_item: e.hb_item
      }));
    }
    const AXE_ID = '00000000-0000-4000-8000-000000000511';

    it("finds another account's record in the open share first, then in a list, and knows it", async () => {
      const cloud = fakeCloud(SEED, 'gm2');
      const { app } = started(cloud, '#/lists');
      await flush();
      const kept = app.cloudLists?.get(GM2_LIST)?.linked?.[AXE];
      expect(kept).toMatchObject({ src: 'homebrew', hid: AXE_ID });
      expect(app.linkedRecord(AXE)).toBe(kept);
      expect(app.recordFor(AXE)).toBe(kept);
      expect(app.knows(AXE)).toBe(true);
      expect(app.knows('hb_smithpotionaaaaa')).toBe(false);
      expect(app.linkedRecord('ci1')).toBeUndefined();
      expect(app.recordFor('ci1')).toBe(app.catalog?.byId.get('ci1'));
      await app.sharedView?.open('player-token-1', '00000000-0000-4000-8000-000000000002');
      const shown = app.sharedView?.shared?.entries.find((e) => e.item_key === AXE);
      expect(shown?.hid).toBe(AXE_ID);
      expect(shown?.img).toBe('ci1.webp');
      expect(app.linkedRecord(AXE)).toEqual({
        ...(shown?.snapshot as object),
        hid: AXE_ID,
        img: 'ci1.webp'
      });
      app.sharedView?.close();
      expect(app.linkedRecord(AXE)).toBe(kept);
      app.stop();
    });

    it("links the open share's item on an add from #/s/, and the owner's own item by its id", async () => {
      const cloud = fakeCloud(SEED, 'gm2');
      const { app } = started(cloud, '#/s/player-token-1');
      await flush();
      await app.sharedView?.open('player-token-1', '00000000-0000-4000-8000-000000000002');
      const store = app.cloudLists!;
      const l = store.create('С полки');
      expect(store.add(l.id, [AXE, 'ci1'], (id) => app.knows(id))).toEqual([AXE, 'ci1']);
      await store.flushNow();
      expect(await written(cloud, l.id)).toEqual([
        { key: AXE, source: 'homebrew', hb_item: AXE_ID },
        { key: 'ci1', source: 'official', hb_item: null }
      ]);
      app.stop();

      const own = fakeCloud(SEED, 'gm1');
      const gm1 = started(own, '#/s/player-token-1');
      await flush();
      await gm1.app.sharedView?.open('player-token-1', '00000000-0000-4000-8000-000000000001');
      gm1.app.cloudLists?.add(EMPTY_LIST, [AXE], (id) => gm1.app.knows(id));
      await gm1.app.cloudLists?.flushNow();
      expect(await written(own, EMPTY_LIST)).toEqual([
        { key: AXE, source: 'homebrew', hb_item: AXE_ID }
      ]);
      gm1.app.stop();
    });

    it('writes no homebrew entry before the account items are read', async () => {
      const cloud = fakeCloud(SEED, 'gm1');
      vi.spyOn(cloud.homebrew, 'load').mockReturnValue(new Promise(() => undefined));
      const { app } = started(cloud, '#/lists');
      await flush();
      expect(app.cloudLists?.status).toBe('ready');
      expect(app.homebrew?.status).toBe('loading');
      const apply = vi.spyOn(cloud.lists, 'apply');
      expect(app.cloudLists?.add(EMPTY_LIST, [AXE], () => true)).toEqual([]);
      await app.cloudLists?.flushNow();
      expect(apply).not.toHaveBeenCalled();
      app.stop();
    });
  });

  describe('the leave guard', () => {
    it('asks on go() and keeps the page on a refusal', () => {
      const dialog = fakeDialog(false);
      const { app } = started(null, '#/homebrew/new', { dialog });
      let dirty = true;
      const release = app.guardLeave(() => dirty);
      app.go('#/lists');
      expect(dialog.asked).toEqual([dict('ru').leaveUnsaved]);
      expect(app.hash).toBe('#/homebrew/new');
      app.go('#/homebrew/new');
      expect(dialog.asked).toHaveLength(1);
      dirty = false;
      app.go('#/lists');
      expect(app.hash).toBe('#/lists');
      expect(dialog.asked).toHaveLength(1);
      release();
      app.stop();
    });

    it('puts the address back on a refused router change, and never asks on replace()', () => {
      const dialog = fakeDialog(false);
      const { app, router } = started(null, '#/homebrew/new', { dialog });
      const release = app.guardLeave(() => true);
      const navs = app.navigations;
      router.navigate('#/lists');
      expect(app.hash).toBe('#/homebrew/new');
      expect(router.hash()).toBe('#/homebrew/new');
      expect(app.navigations).toBe(navs);
      app.replace('#/homebrew/' + AXE);
      expect(app.hash).toBe('#/homebrew/' + AXE);
      expect(dialog.asked).toHaveLength(1);
      release();
      router.navigate('#/lists');
      expect(app.hash).toBe('#/lists');
      app.stop();
    });

    it('leaves on a yes, and a released check asks nothing', () => {
      const dialog = fakeDialog(true);
      const { app } = started(null, '#/homebrew/new', { dialog });
      const release = app.guardLeave(() => true);
      app.go('#/lists');
      expect(app.hash).toBe('#/lists');
      const other = app.guardLeave(() => true);
      release();
      app.go('#/search');
      expect(dialog.asked).toHaveLength(2);
      other();
      app.go('#/tables');
      expect(dialog.asked).toHaveLength(2);
      app.stop();
    });
  });
});

describe('the item page and «Сохранить себе»', () => {
  const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
  const loot: Loot = {
    items: {
      core_item: [
        { id: 'ci1', src: 'core', kind: 'item', en: 'A', ende: '', ru: 'А', rud: '', roll: 1 },
        {
          id: 'ci2',
          src: 'core',
          kind: 'item',
          en: 'Ember',
          ende: '',
          ru: 'Уголёк',
          rud: '',
          roll: 2,
          img: 'ci2.webp'
        }
      ]
    }
  };
  const AXE = 'hb_emberaxeaaaaaaaa';
  const AXE_ID = '00000000-0000-4000-8000-000000000511';
  const CAP = 'hb_whispercapaaaaaa';
  const CAP_ID = '00000000-0000-4000-8000-000000000513';
  const ROLL_B = '00000000-0000-4000-8000-000000000662';
  const GM2_LIST = '00000000-0000-4000-8000-000000000201';
  const SECOND = '00000000-0000-4000-8000-000000009201';
  const ru = dict('ru');

  function started(cloud: CloudPort, hash: string) {
    const router = memoryRouter(hash);
    const storage = memoryStorage();
    const app = new AppState(fakeEnv({ router, storage, cloud, data: fakeData(loot) }));
    app.start();
    return { app, router, storage };
  }

  /* The server's rows of a list: what a relink must keep, and what it moves. */
  async function rows(cloud: CloudPort, id: string) {
    const read = await cloud.lists.rows([id]);
    const l = read.ok ? read.lists.find((x) => x.id === id) : undefined;
    return l?.list_entries.map((e) => ({ ...e }));
  }

  it('reads the open item first for a key, and re-reads it signed out when the tab is shown again', async () => {
    const world = fakeCloud(SEED);
    const { app } = started(world.as('gm2'), '#/h/' + AXE_ID);
    await flush();
    await app.itemView?.open(AXE_ID, SEED.users.gm2.id);
    expect(app.linkedRecord(AXE)).toBe(app.itemView?.record);
    app.stop();

    const out = started(world.as(), '#/h/' + ROLL_B);
    await flush();
    await out.app.itemView?.open(ROLL_B, null);
    const read = vi.spyOn(out.app.itemView as NonNullable<typeof out.app.itemView>, 'refresh');
    out.storage.fireExternalChange(null);
    expect(read).toHaveBeenCalledOnce();
    out.app.stop();
  });

  it('re-reads the open item every 45 s, signed out and signed in, on no other route, and keeps an unchanged record', async () => {
    vi.useFakeTimers();
    try {
      for (const who of [undefined, 'gm2'] as const) {
        const port = fakeCloud(SEED).as(who);
        const { app } = started(port, '#/h/' + ROLL_B);
        await vi.advanceTimersByTimeAsync(0);
        const view = app.itemView as NonNullable<typeof app.itemView>;
        await view.open(ROLL_B, app.user?.userId ?? null);
        const record = view.record;
        const item = vi.spyOn(port.lists, 'item');
        await vi.advanceTimersByTimeAsync(LIST_POLL_MS);
        expect(item).toHaveBeenCalledTimes(1);
        await vi.advanceTimersByTimeAsync(LIST_POLL_MS);
        expect(item).toHaveBeenCalledTimes(2);
        expect(view.record).toBe(record);
        expect(view.changes).toBe(0);
        app.go('#/lists');
        await vi.advanceTimersByTimeAsync(LIST_POLL_MS);
        expect(item).toHaveBeenCalledTimes(2);
        app.stop();
      }
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps a «Сохранить себе» action across the sign-in, hands it to the page after the lists read, and forgets it on a navigation', async () => {
    const { app } = started(fakeCloud(SEED), '#/h/' + ROLL_B);
    await flush();
    app.askSignIn({ hash: '#/h/' + ROLL_B, action: { do: 'saveItem', hid: ROLL_B } });
    await app.signIn('google');
    await flush();
    expect(app.hash).toBe('#/h/' + ROLL_B);
    expect(app.saveItemFor).toBe(ROLL_B);
    app.go('#/lists');
    expect(app.saveItemFor).toBeNull();
    app.stop();
  });

  /* The keys of the reader's own items, as the server holds them. */
  async function ownKeys(cloud: CloudPort): Promise<string[]> {
    const read = await cloud.homebrew.load();
    return read.ok ? read.items.map((i) => i.key) : [];
  }

  /* The item keys each `import_homebrew` call sent. */
  function sentKeys(cloud: CloudPort): string[] {
    const sent: string[] = [];
    const real = cloud.homebrew.import.bind(cloud.homebrew);
    cloud.homebrew.import = (rows) => {
      sent.push(...rows.items.map((i) => i.key));
      return real(rows);
    };
    return sent;
  }

  it('saves a copy under a new key and relinks every list that links the item to it, each entry kept; a second press makes a second copy and relinks nothing', async () => {
    const cloud = fakeCloud(SEED, 'gm2');
    await cloud.lists.apply([
      {
        op: 'create',
        list: { id: SECOND, name: 'Второй', money_mode: 'bag', player_note: '', gm_note: '' },
        entries: [
          {
            id: '00000000-0000-4000-8000-000000009202',
            item_key: AXE,
            source: 'homebrew',
            hb_item: AXE_ID,
            position: 0,
            quantity: 3,
            price_coins: 40,
            player_note: 'Игрокам',
            gm_note: 'Мастеру'
          }
        ]
      }
    ]);
    const { app } = started(cloud, '#/lists/' + GM2_LIST);
    await flush();
    const before = [
      ...((await rows(cloud, GM2_LIST)) ?? []),
      ...((await rows(cloud, SECOND)) ?? [])
    ];
    const record = app.linkedRecord(AXE);
    expect(record?.hid).toBe(AXE_ID);
    expect(app.isForeignItem(record!)).toBe(true);
    expect(app.relinkTargets(record!).sort()).toEqual([GM2_LIST, SECOND].sort());
    /* The relink runs on heads: the server keeps each row's details. */
    expect([GM2_LIST, SECOND].map((id) => app.cloudLists?.detailOf(id))).toEqual([
      'absent',
      'absent'
    ]);
    const read = vi.spyOn(cloud.lists, 'rows');
    const relinked = vi.spyOn(cloud.lists, 'apply');
    await app.saveItem(record!);
    await app.cloudLists?.flushNow();
    expect(read).not.toHaveBeenCalled();
    expect(
      relinked.mock.calls.flatMap(([ops]) => ops.filter((o) => o.op === 'relink'))
    ).toHaveLength(2);
    read.mockRestore();
    relinked.mockRestore();
    const [COPY] = await ownKeys(cloud);
    if (!COPY) throw new Error('no copy');
    expect(COPY).toMatch(HOMEBREW_KEY);
    expect(COPY).not.toBe(derivedKey(SEED.users.gm2.id, AXE));
    expect(app.homebrew?.has(AXE)).toBe(false);
    const own = app.homebrew?.item(COPY);
    expect(own?.id).not.toBe(AXE_ID);
    expect(own?.book_id).toBeNull();
    const after = [
      ...((await rows(cloud, GM2_LIST)) ?? []),
      ...((await rows(cloud, SECOND)) ?? [])
    ];
    const rowsOfKey = (rs: typeof before, key: string) => rs.filter((e) => e.item_key === key);
    expect(rowsOfKey(after, AXE)).toEqual([]);
    expect(rowsOfKey(after, COPY)).toEqual(
      rowsOfKey(before, AXE).map((e) => ({ ...e, item_key: COPY, hb_item: own?.id }))
    );
    expect(app.toast?.msg).toBe(ru.saveItemRelinked.replace('%s', 'Топор Тлеющих Углей'));
    expect(app.toast?.action?.href).toBe('#/homebrew/' + COPY);
    expect(app.isForeignItem(record!)).toBe(true);
    expect(app.relinkTargets(record!)).toEqual([]);

    const apply = vi.spyOn(cloud.lists, 'apply');
    await app.saveItem(record!);
    await app.cloudLists?.flushNow();
    const keys = await ownKeys(cloud);
    expect(keys).toHaveLength(2);
    const SECOND_COPY = keys.find((k) => k !== COPY);
    expect(app.homebrew?.records.map((r) => r.ru).sort()).toEqual([
      'Топор Тлеющих Углей',
      'Топор Тлеющих Углей (2)'
    ]);
    expect(app.toast?.msg).toBe(ru.saveItemSaved.replace('%s', 'Топор Тлеющих Углей (2)'));
    expect(app.toast?.action?.href).toBe('#/homebrew/' + String(SECOND_COPY));
    expect(apply.mock.calls.flat(2).some((op) => op.op === 'relink')).toBe(false);
    app.stop();
  });

  it('writes each copy under a new key with no set and copies no set card', async () => {
    const cloud = fakeCloud(SEED, 'gm2');
    const { app } = started(cloud, '#/h/' + ROLL_B);
    await flush();
    await app.itemView?.open(ROLL_B, SEED.users.gm2.id);
    const record = app.itemView?.record;
    if (!record) throw new Error('no record');
    await app.saveItem(record);
    await app.saveItem(record);
    const GM2 = SEED.users.gm2.id;
    const read = await cloud.homebrew.load();
    if (!read.ok) throw new Error('no read');
    expect(record.set).toBe('hb_starsleepsetaaaa');
    expect(read.items).toHaveLength(2);
    for (const item of read.items) {
      expect(item.key).toMatch(HOMEBREW_KEY);
      expect(item.key).not.toBe(derivedKey(GM2, 'hb_rangerrollaaaaaa'));
      expect(item.content.set).toBeUndefined();
    }
    expect(read.items.map((i) => i.content.ru)).toEqual([
      'Скатка следопыта',
      'Скатка следопыта (2)'
    ]);
    expect(read.items.map((i) => i.content.en)).toEqual(["Ranger's Roll", "Ranger's Roll (2)"]);
    expect(read.cards.filter((c) => c.kind === 'set')).toEqual([]);
    app.stop();
  });

  /* gm2's lists past its seeded one, each with one row that links gm1's axe. */
  async function linking(cloud: CloudPort, n: number): Promise<void> {
    const ops = Array.from({ length: n }, (_, i) => ({
      op: 'create' as const,
      list: {
        id: uuid(9300 + i),
        name: 'Список ' + String(i),
        money_mode: 'bag' as const,
        player_note: '',
        gm_note: ''
      },
      entries: [
        {
          id: uuid(9500 + i),
          item_key: AXE,
          source: 'homebrew' as const,
          hb_item: AXE_ID,
          position: 0,
          quantity: i + 1,
          price_coins: i,
          player_note: 'Игрокам ' + String(i),
          gm_note: 'Мастеру ' + String(i),
          ...(i % 2 ? { gm_only: true } : {})
        }
      ]
    }));
    const r = await cloud.lists.apply(ops);
    expect(r.ok).toBe(true);
  }

  it.each([50, 150])(
    'moves the row of the axe in each of %i lists to the copy with its fields, one relink per list',
    async (n) => {
      const cloud = fakeCloud(SEED, 'gm2', { limits: { lists: n } });
      await linking(cloud, n - 1);
      const { app } = started(cloud, '#/lists/' + GM2_LIST);
      await flush();
      const record = app.linkedRecord(AXE);
      if (!record) throw new Error('no axe');
      const all = async () => {
        const read = await cloud.lists.list();
        return read.ok ? read.lists.flatMap((l) => l.list_entries.map((e) => ({ ...e }))) : [];
      };
      const before = (await all()).filter((e) => e.item_key === AXE);
      expect(before).toHaveLength(n);
      const apply = vi.spyOn(cloud.lists, 'apply');
      await app.saveItem(record);
      await app.cloudLists?.flushNow();
      const [COPY] = await ownKeys(cloud);
      const copyId = app.homebrew?.item(COPY ?? '')?.id;
      const after = await all();
      expect(after.filter((e) => e.item_key === AXE)).toEqual([]);
      const moved = after.filter((e) => e.item_key === COPY);
      const strip = (e: (typeof before)[number]) => ({ ...e, updated_at: '' });
      expect(moved.map(strip).sort((a, b) => a.id.localeCompare(b.id))).toEqual(
        before
          .map((e) => strip({ ...e, item_key: COPY!, hb_item: copyId! }))
          .sort((a, b) => a.id.localeCompare(b.id))
      );
      const relinks = apply.mock.calls.flatMap(([ops]) => ops.filter((o) => o.op === 'relink'));
      expect(relinks).toHaveLength(n);
      expect(app.toast?.msg).toBe(ru.saveItemRelinked.replace('%s', 'Топор Тлеющих Углей'));
      app.stop();
    }
  );

  it('takes a lost answer whose copy landed as a save', async () => {
    const cloud = fakeCloud(SEED, 'gm2');
    const real = cloud.homebrew.import.bind(cloud.homebrew);
    const imported = vi.fn(async (rows: Parameters<typeof real>[0]) => {
      await real(rows);
      return { ok: false as const, error: 'network' as const };
    });
    cloud.homebrew.import = imported;
    const { app } = started(cloud, '#/lists/' + GM2_LIST);
    await flush();
    const record = app.linkedRecord(AXE);
    if (!record) throw new Error('no axe');
    await app.saveItem(record);
    expect(app.toast?.msg).toBe(ru.saveItemRelinked.replace('%s', 'Топор Тлеющих Углей'));
    expect(await ownKeys(cloud)).toHaveLength(1);
    app.stop();
  });

  it('sends the same key at the next press after a lost answer whose copy did not land, and makes one copy', async () => {
    const cloud = fakeCloud(SEED, 'gm2');
    const sent = sentKeys(cloud);
    const write = cloud.homebrew.import.bind(cloud.homebrew);
    const { app } = started(cloud, '#/lists/' + GM2_LIST);
    await flush();
    const record = app.linkedRecord(AXE);
    if (!record) throw new Error('no axe');
    cloud.homebrew.import = (rows) => {
      sent.push(...rows.items.map((i) => i.key));
      return Promise.resolve({ ok: false, error: 'network' });
    };
    await app.saveItem(record);
    expect(app.toast?.msg).toBe(ru.saveItemFailed);
    expect(await ownKeys(cloud)).toEqual([]);
    cloud.homebrew.import = write;
    await app.saveItem(record);
    await app.cloudLists?.flushNow();
    expect(sent).toHaveLength(2);
    expect(sent[1]).toBe(sent[0]);
    expect(await ownKeys(cloud)).toEqual([sent[0]]);
    expect(app.toast?.msg).toBe(ru.saveItemRelinked.replace('%s', 'Топор Тлеющих Углей'));
    app.stop();
  });

  /* A first press whose import landed but whose answer and account read were lost: the
     copy is held without a picture, and the rows still link the author's item. */
  async function lostFirstPress(cloud: FakeCloud) {
    const real = cloud.homebrew.import.bind(cloud.homebrew);
    const load = cloud.homebrew.load.bind(cloud.homebrew);
    const { app } = started(cloud, '#/lists/' + GM2_LIST);
    await flush();
    const record = app.linkedRecord(AXE);
    if (!record) throw new Error('no axe');
    cloud.homebrew.import = async (r) => {
      await real(r);
      return { ok: false, error: 'network' };
    };
    cloud.homebrew.load = () => Promise.resolve({ ok: false });
    await app.saveItem(record);
    expect(app.toast?.msg).toBe(ru.saveItemFailed);
    cloud.homebrew.load = load;
    cloud.homebrew.import = real;
    const [COPY] = await ownKeys(cloud);
    if (!COPY) throw new Error('no copy');
    expect(await artOf(cloud, COPY)).toBeFalsy();
    return { app, record, COPY };
  }

  it("sends the same key at the next press after a lost answer whose copy landed: no second copy, the author's picture, the rows relinked", async () => {
    const cloud = fakeCloud(SEED, 'gm2');
    const name = await ownPicture(cloud);
    const { app, record, COPY } = await lostFirstPress(cloud);
    const sent = sentKeys(cloud);
    await app.saveItem(record);
    await app.cloudLists?.flushNow();
    expect(sent).toEqual([COPY]);
    expect(await ownKeys(cloud)).toEqual([COPY]);
    const copied = await artOf(cloud, COPY);
    expect(copied).toMatch(/^p\/[0-9a-f]{32}\.webp$/);
    expect(copied).not.toBe(name);
    expect((await rows(cloud, GM2_LIST))?.map((e) => e.item_key)).toContain(COPY);
    expect(app.toast?.msg).toBe(ru.saveItemRelinked.replace('%s', 'Топор Тлеющих Углей'));
    app.stop();
  });

  it('keeps the picture of a held copy that has one, and one another device set meanwhile', async () => {
    const cloud = fakeCloud(SEED, 'gm2');
    await ownPicture(cloud);
    const { app, record, COPY } = await lostFirstPress(cloud);
    const read = await cloud.homebrew.load();
    const held = read.ok ? read.items.find((i) => i.key === COPY) : undefined;
    if (!held) throw new Error('no held copy');
    /* Another device sets a picture after this tab's read. */
    expect((await cloud.homebrew.setArt(held.id, 'w1.webp', false)).ok).toBe(true);
    const copyArt = vi.spyOn(cloud.homebrew, 'copyArt');
    await app.saveItem(record);
    await app.cloudLists?.flushNow();
    expect(await artOf(cloud, COPY)).toBe('w1.webp');
    expect(app.homebrew?.item(COPY)?.art).toBe('w1.webp');
    expect(await ownKeys(cloud)).toEqual([COPY]);
    expect(copyArt).not.toHaveBeenCalled();
    app.stop();
  });

  it("makes no copy of the reader's own item", async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const imported = vi.spyOn(cloud.homebrew, 'import');
    const { app } = started(cloud, '#/lists/' + GM2_LIST);
    await flush();
    await vi.waitFor(() => {
      expect(app.homebrew?.status).toBe('ready');
    });
    const axe = app.homebrew?.records.find((r) => r.hid === AXE_ID);
    if (!axe) throw new Error('no own axe');
    await app.saveItem(axe);
    expect(imported).not.toHaveBeenCalled();
    expect(app.savingItem).toBeNull();
    app.stop();
  });

  it('makes a new copy in another tab after a relink that never ran, and relinks the rows to it', async () => {
    const cloud = fakeCloud(SEED, 'gm2');
    const { app: first, COPY } = await lostFirstPress(cloud);
    first.stop();
    const { app } = started(cloud, '#/lists/' + GM2_LIST);
    await flush();
    const record = app.linkedRecord(AXE);
    if (!record) throw new Error('no axe');
    expect(app.relinkTargets(record)).toEqual([GM2_LIST]);
    await app.saveItem(record);
    await app.cloudLists?.flushNow();
    const keys = await ownKeys(cloud);
    expect(keys).toHaveLength(2);
    const NEXT = keys.find((k) => k !== COPY);
    const listed = (await rows(cloud, GM2_LIST))?.map((e) => e.item_key);
    expect(listed).toContain(NEXT);
    expect(listed).not.toContain(COPY);
    expect(listed).not.toContain(AXE);
    expect(app.toast?.msg).toBe(ru.saveItemRelinked.replace('%s', 'Топор Тлеющих Углей (2)'));
    app.stop();
  });

  it.each(['limit', 'refused'] as const)(
    'drops the kept key at a %s, and the next press sends a new key',
    async (error) => {
      const cloud = fakeCloud(SEED, 'gm2');
      const sent: string[] = [];
      const answers = [
        { ok: false as const, error: 'network' as const },
        error === 'limit'
          ? {
              ok: false as const,
              error: 'limit' as const,
              key: 'homebrew_items_per_owner',
              value: 100
            }
          : { ok: false as const, error: 'refused' as const },
        { ok: false as const, error: 'network' as const }
      ];
      cloud.homebrew.import = (r) => {
        sent.push(...r.items.map((i) => i.key));
        return Promise.resolve(answers.shift() ?? { ok: false, error: 'network' });
      };
      const { app } = started(cloud, '#/lists/' + GM2_LIST);
      await flush();
      const record = app.linkedRecord(AXE);
      if (!record) throw new Error('no axe');
      await app.saveItem(record);
      await app.saveItem(record);
      expect(app.toast?.msg).toBe(
        error === 'limit' ? ru.limitHbItems.replace('%n', '100') : ru.saveItemRefused
      );
      await app.saveItem(record);
      expect(sent).toHaveLength(3);
      expect(sent[1]).toBe(sent[0]);
      expect(sent[2]).not.toBe(sent[0]);
      app.stop();
    }
  );

  it("never sends one account's kept key for another account in the same tab", async () => {
    const cloud = fakeCloud({ ...SEED, defaultUser: 'gm2' }, 'gm1');
    const sent: string[] = [];
    cloud.homebrew.import = (r) => {
      sent.push(...r.items.map((i) => i.key));
      return Promise.resolve({ ok: false, error: 'network' });
    };
    const { app } = started(cloud, '#/i/ci2');
    await flush();
    const ember = app.recordFor('ci2');
    if (!ember) throw new Error('no record');
    await app.saveItem(ember);
    expect(app.toast?.msg).toBe(ru.saveItemFailed);
    await app.signOut();
    await flush();
    await app.signIn('google');
    await flush();
    expect(app.user?.userId).toBe(SEED.users.gm2.id);
    await app.saveItem(ember);
    expect(sent).toHaveLength(2);
    expect(sent[1]).not.toBe(sent[0]);
    app.stop();
  });

  it('makes one copy for two calls in one tick', async () => {
    const cloud = fakeCloud(SEED, 'gm2');
    const imported = vi.spyOn(cloud.homebrew, 'import');
    const { app } = started(cloud, '#/lists/' + GM2_LIST);
    await flush();
    const record = app.linkedRecord(AXE);
    if (!record) throw new Error('no axe');
    await Promise.all([app.saveItem(record), app.saveItem(record)]);
    expect(imported).toHaveBeenCalledOnce();
    expect(await ownKeys(cloud)).toHaveLength(1);
    app.stop();
  });

  it("makes a copy under a new key for a reader who holds the author's key", async () => {
    const cloud = fakeCloud(SEED, 'gm2');
    const made = await cloud.homebrew.createItem({
      id: uuid(9200),
      key: 'hb_rangerrollaaaaaa',
      book_id: null,
      content: { kind: 'item', ru: 'Моя скатка' }
    });
    expect(made.ok).toBe(true);
    const { app } = started(cloud, '#/h/' + ROLL_B);
    await flush();
    await app.itemView?.open(ROLL_B, SEED.users.gm2.id);
    const record = app.itemView?.record;
    if (!record) throw new Error('no record');
    await app.saveItem(record);
    const keys = await ownKeys(cloud);
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBe('hb_rangerrollaaaaaa');
    expect(keys[1]).toMatch(HOMEBREW_KEY);
    expect(keys[1]).not.toBe('hb_rangerrollaaaaaa');
    expect(app.toast?.msg).toBe(ru.saveItemSaved.replace('%s', 'Скатка следопыта'));
    app.stop();
  });

  it('writes nothing at the item limit and says the limit', async () => {
    const cloud = fakeCloud(SEED, 'gm2', { limits: { items: 0 } });
    const { app } = started(cloud, '#/lists/' + GM2_LIST);
    await flush();
    const record = app.linkedRecord(AXE);
    if (!record) throw new Error('no axe');
    await app.saveItem(record);
    expect(app.toast?.msg).toBe(ru.limitHbItems.replace('%n', '0'));
    const read = await cloud.homebrew.load();
    expect(read.ok && read.items).toEqual([]);
    expect((await rows(cloud, GM2_LIST))?.some((e) => e.item_key === AXE)).toBe(true);
    app.stop();
  });

  it('says the plain save when the row was removed while the copy was made', async () => {
    const cloud = fakeCloud(SEED, 'gm2');
    const { app } = started(cloud, '#/lists/' + GM2_LIST);
    await flush();
    const record = app.linkedRecord(AXE)!;
    const real = cloud.homebrew.import.bind(cloud.homebrew);
    cloud.homebrew.import = async (rows) => {
      app.cloudLists?.removeEntry(GM2_LIST, AXE);
      return real(rows);
    };
    await app.saveItem(record);
    expect(app.toast?.msg).toBe(ru.saveItemSaved.replace('%s', 'Топор Тлеющих Углей'));
    app.stop();
  });

  it('makes a copy of a catalog record at each press, numbered, with the catalog picture, and changes no list row', async () => {
    const cloud = fakeCloud(SEED, 'gm2');
    const before = await rows(cloud, GM2_LIST);
    const setArt = vi.spyOn(cloud.homebrew, 'setArt');
    const { app } = started(cloud, '#/i/ci2');
    await flush();
    const ember = app.recordFor('ci2');
    if (!ember) throw new Error('no record');
    expect(app.catalogCopyOffered).toBe(true);
    expect(app.relinkTargets(ember)).toEqual([]);
    await app.saveItem(ember);
    const [FIRST] = await ownKeys(cloud);
    expect(app.toast?.msg).toBe(ru.saveItemSaved.replace('%s', 'Уголёк'));
    expect(app.toast?.action?.href).toBe('#/homebrew/' + String(FIRST));
    await app.saveItem(ember);
    const keys = await ownKeys(cloud);
    expect(keys).toHaveLength(2);
    const NEXT = keys[1];
    expect(NEXT).not.toBe(FIRST);
    for (const k of keys) expect(k).toMatch(HOMEBREW_KEY);
    expect(app.toast?.msg).toBe(ru.saveItemSaved.replace('%s', 'Уголёк (2)'));
    expect(app.toast?.action?.href).toBe('#/homebrew/' + String(NEXT));
    const read = await cloud.homebrew.load();
    if (!read.ok) throw new Error('no read');
    expect(read.items.map((i) => [i.content.ru, i.content.en, i.book_id, i.art])).toEqual([
      ['Уголёк', 'Ember', null, 'ci2.webp'],
      ['Уголёк (2)', 'Ember (2)', null, 'ci2.webp']
    ]);
    expect(setArt).toHaveBeenCalledTimes(2);
    expect(await rows(cloud, GM2_LIST)).toEqual(before);
    app.stop();
  });

  it('says the limit, a refusal, a lost connection and unread lists on a catalog record', async () => {
    const full = fakeCloud(SEED, 'gm2', { limits: { items: 100 } });
    const own = full.homebrew;
    for (let i = 0; i < 100; i++) {
      const r = await own.createItem({
        id: uuid(9600 + i),
        key: own.newKey(),
        book_id: null,
        content: { kind: 'item', ru: 'П' + String(i) }
      });
      expect(r.ok).toBe(true);
    }
    const a = started(full, '#/i/ci2').app;
    await flush();
    await a.saveItem(a.recordFor('ci2')!);
    expect(a.toast?.msg).toBe(ru.limitHbItems.replace('%n', '100'));
    expect(await ownKeys(full)).toHaveLength(100);
    a.stop();

    for (const [error, text] of [
      ['refused', ru.saveItemRefused],
      ['network', ru.saveItemFailed]
    ] as const) {
      const cloud = fakeCloud(SEED, 'gm2');
      cloud.homebrew.import = () => Promise.resolve({ ok: false, error });
      const { app } = started(cloud, '#/i/ci2');
      await flush();
      await app.saveItem(app.recordFor('ci2')!);
      expect(app.toast?.msg).toBe(text);
      app.stop();
    }

    const slow = fakeCloud(SEED, 'gm2');
    slow.lists.list = () => new Promise(() => undefined);
    const imported = vi.spyOn(slow.homebrew, 'import');
    const { app } = started(slow, '#/i/ci2');
    await flush();
    await app.saveItem(app.recordFor('ci2')!);
    expect(app.toast?.msg).toBe(ru.hbNotReady);
    expect(imported).not.toHaveBeenCalled();
    app.stop();
  });

  it('keeps the copy of a catalog record and says a failed picture write', async () => {
    const cloud = fakeCloud(SEED, 'gm2');
    cloud.homebrew.setArt = () => Promise.resolve({ ok: false, error: 'network' });
    const { app } = started(cloud, '#/i/ci2');
    await flush();
    await app.saveItem(app.recordFor('ci2')!);
    expect(await ownKeys(cloud)).toHaveLength(1);
    expect(app.toast?.msg).toBe(
      ru.copyArtFailed.replace('%s', ru.saveItemSaved.replace('%s', 'Уголёк'))
    );
    app.stop();
  });

  it("keeps a catalog record's «Сохранить себе» across the sign-in and hands it to its pick row", async () => {
    const { app } = started(fakeCloud(SEED), '#/i/ci2');
    await flush();
    app.askSignIn({ hash: '#/i/ci2', action: { do: 'saveItem', id: 'ci2' } });
    await app.signIn('google');
    await flush();
    expect(app.hash).toBe('#/i/ci2');
    expect(app.saveItemFor).toBe('ci2');
    app.stop();
  });

  /* gm1's axe with an own picture file of gm1's. */
  async function ownPicture(cloud: FakeCloud): Promise<string> {
    const author = cloud.as('gm1');
    const name = `p/${'a'.repeat(32)}.webp`;
    const blob = new Blob(['x'], { type: 'image/webp' });
    expect((await author.homebrew.uploadArt(name, blob)).ok).toBe(true);
    expect((await author.homebrew.uploadArt(`t/${'a'.repeat(32)}.webp`, blob)).ok).toBe(true);
    expect((await author.homebrew.setArt(AXE_ID, name, false)).ok).toBe(true);
    return name;
  }

  const artOf = async (cloud: FakeCloud, key: string): Promise<string | null | undefined> => {
    const read = await cloud.homebrew.load();
    return read.ok ? read.items.find((i) => i.key === key)?.art : undefined;
  };

  it("copies the author's own picture file to a name of the copy's, before the relink", async () => {
    const cloud = fakeCloud(SEED, 'gm2');
    const name = await ownPicture(cloud);
    const { app } = started(cloud, '#/lists/' + GM2_LIST);
    await flush();
    const record = app.linkedRecord(AXE);
    if (!record) throw new Error('no axe');
    expect(record.img).toBe(name);
    const order: string[] = [];
    const setArt = cloud.homebrew.setArt.bind(cloud.homebrew);
    cloud.homebrew.setArt = (...a) => {
      order.push('setArt');
      return setArt(...a);
    };
    const apply = cloud.lists.apply.bind(cloud.lists);
    cloud.lists.apply = (ops) => {
      if (ops.some((o) => o.op === 'relink')) order.push('relink');
      return apply(ops);
    };
    await app.saveItem(record);
    await app.cloudLists?.flushNow();
    const [COPY] = await ownKeys(cloud);
    const copied = await artOf(cloud, COPY!);
    expect(copied).toMatch(/^p\/[0-9a-f]{32}\.webp$/);
    expect(copied).not.toBe(name);
    expect(cloud.artStatus(copied!)).toBe(200);
    expect(order).toEqual(['setArt', 'relink']);
    expect(app.toast?.msg).toBe(ru.saveItemRelinked.replace('%s', 'Топор Тлеющих Углей'));
    app.stop();
  });

  it('names a catalog picture on the copy as it is', async () => {
    const cloud = fakeCloud(SEED, 'gm2');
    const copyArt = vi.spyOn(cloud.homebrew, 'copyArt');
    const { app } = started(cloud, '#/lists/' + GM2_LIST);
    await flush();
    const record = app.linkedRecord(AXE);
    if (!record) throw new Error('no axe');
    expect(record.img).toBe('ci1.webp');
    await app.saveItem(record);
    const [COPY] = await ownKeys(cloud);
    expect(await artOf(cloud, COPY!)).toBe('ci1.webp');
    expect(copyArt).not.toHaveBeenCalled();
    app.stop();
  });

  it('says a failed picture copy, and still saves the copy and relinks', async () => {
    const cloud = fakeCloud(SEED, 'gm2');
    await ownPicture(cloud);
    cloud.homebrew.copyArt = () => Promise.resolve({ ok: false });
    const { app } = started(cloud, '#/lists/' + GM2_LIST);
    await flush();
    const record = app.linkedRecord(AXE);
    if (!record) throw new Error('no axe');
    await app.saveItem(record);
    await app.cloudLists?.flushNow();
    const [COPY] = await ownKeys(cloud);
    expect((await artOf(cloud, COPY!)) ?? null).toBeNull();
    expect(app.toast?.msg).toBe(
      ru.copyArtFailed.replace('%s', ru.saveItemRelinked.replace('%s', 'Топор Тлеющих Углей'))
    );
    expect((await rows(cloud, GM2_LIST))?.map((e) => e.item_key)).toContain(COPY);
    app.stop();
  });

  it('writes nothing for an item with no picture', async () => {
    const cloud = fakeCloud(SEED, 'gm2');
    expect((await cloud.as('gm1').homebrew.setArt(AXE_ID, null, false)).ok).toBe(true);
    const setArt = vi.spyOn(cloud.homebrew, 'setArt');
    const { app } = started(cloud, '#/lists/' + GM2_LIST);
    await flush();
    const record = app.linkedRecord(AXE);
    if (!record) throw new Error('no axe');
    await app.saveItem(record);
    expect(setArt).not.toHaveBeenCalled();
    const [COPY] = await ownKeys(cloud);
    expect((await artOf(cloud, COPY!)) ?? null).toBeNull();
    app.stop();
  });

  it('copies the picture on the press that a sign-in handed over', async () => {
    const cloud = fakeCloud(SEED);
    const { app } = started(cloud, '#/h/' + ROLL_B);
    await flush();
    app.askSignIn({ hash: '#/h/' + ROLL_B, action: { do: 'saveItem', hid: ROLL_B } });
    await app.signIn('google');
    await flush();
    expect(app.saveItemFor).toBe(ROLL_B);
    const user = app.user;
    if (!user) throw new Error('no user');
    await app.itemView?.open(ROLL_B, user.userId);
    const record = app.itemView?.record;
    if (!record) throw new Error('no record');
    expect(record.img).toBe('w1.webp');
    await app.saveItem(record);
    const COPY = app.toast?.action?.href?.replace('#/homebrew/', '') ?? '';
    expect(await artOf(cloud, COPY)).toBe('w1.webp');
    app.stop();
  });

  it('refuses an add of an item its author deleted meanwhile, and the add leaves the buffer', async () => {
    const world = fakeCloud(SEED, 'gm1');
    const { app } = started(world.as('gm2'), '#/h/' + CAP_ID);
    await flush();
    await app.itemView?.open(CAP_ID, SEED.users.gm2.id);
    expect(app.cloudLists?.add(GM2_LIST, [CAP], (id) => app.knows(id))).toEqual([CAP]);
    await world.homebrew.removeItem(CAP_ID);
    expect(await app.cloudLists?.flushNow()).toBe(true);
    await flush();
    expect(app.toast?.msg).toBe(ru.writeRefused);
    expect(app.cloudLists?.get(GM2_LIST)?.ids).not.toContain(CAP);
    app.stop();
  });

  it('drops a buffered edit of a row the author deleted, and reads the list again', async () => {
    const world = fakeCloud(SEED, 'gm1');
    const gm2 = world.as('gm2');
    const { app } = started(gm2, '#/lists/' + GM2_LIST);
    await flush();
    app.cloudLists?.setMeta(GM2_LIST, AXE, 'qty', 4);
    await world.homebrew.removeItem(AXE_ID);
    expect(await app.cloudLists?.flushNow()).toBe(true);
    await flush();
    await flush();
    expect(app.cloudLists?.get(GM2_LIST)?.ids).toEqual(['q23']);
    const notices = await gm2.requests.notices(GM2_LIST);
    expect(notices.ok && notices.notices.find((n) => n.item_key === AXE)?.kind).toBe('deleted');
    app.stop();
  });
});

describe('printing', () => {
  const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
  const AXE = 'hb_emberaxeaaaaaaaa';
  const AXE_ID = uuid(511);
  const GM2 = '00000000-0000-4000-8000-000000000002';
  const ru = dict('ru');
  /* 300 catalog records, three times the entries a list holds. */
  const loot: Loot = {
    items: {
      core_item: Array.from({ length: 300 }, (_, i) => ({
        id: 'ci' + String(i + 1),
        src: 'core',
        kind: 'item' as const,
        en: 'A',
        ende: '',
        ru: 'А',
        rud: '',
        roll: i + 1
      })),
      core_consumable: [
        {
          id: 'q1',
          src: 'core',
          kind: 'consumable',
          en: 'B',
          ende: '',
          ru: 'Б',
          rud: '',
          roll: 1
        }
      ]
    }
  };
  const many = (n: number): string[] =>
    Array.from({ length: n }, (_, i) => 'ci' + String(i + 1));
  const tooMany = (cut: number): string =>
    ru.printTooMany.replace('%n', '180').replace('%d', String(cut));

  function started(cloud: CloudPort | null, hash: string, over: Partial<Env> = {}) {
    const router = memoryRouter(hash);
    const app = new AppState(
      fakeEnv({ router, storage: memoryStorage(), cloud, data: fakeData(loot), ...over })
    );
    app.start();
    return { app, router };
  }

  async function entriesOf(cloud: CloudPort, hash: string) {
    const read = await cloud.prints.read(hash.slice('#/p/'.length));
    return read.ok ? (read.set as { entries: unknown[] } | null)?.entries : undefined;
  }

  it('names the target of a print control in each state', async () => {
    expect(started(null, '#/i/ci1').app.printTarget).toBe('none');
    const out = started(fakeCloud(SEED), '#/i/ci1');
    expect(out.app.printTarget).toBe('wait');
    await flush();
    expect(out.app.printTarget).toBe('prompt');
    const gm1 = started(fakeCloud(SEED, 'gm1'), '#/i/ci1');
    await flush();
    expect(gm1.app.printTarget).toBe('cloud');
    out.app.stop();
    gm1.app.stop();
  });

  it('makes a set with the counts, disabled while it runs, and opens its #/p/ address', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const { app } = started(cloud, '#/i/ci1');
    await flush();
    const run = app.print(['ci1', 'zzz', 'q1'], { ci1: 3, q1: 1 });
    expect(app.printing).toBe(true);
    await run;
    expect(app.printing).toBe(false);
    expect(app.hash).toMatch(/^#\/p\/[A-Za-z0-9_-]{12}$/);
    expect(await entriesOf(cloud, app.hash)).toEqual([{ k: 'ci1', q: 3 }, { k: 'q1' }]);
    expect(app.toast?.msg).toBe(ru.printSkipped.replace('%n', '1'));
    app.stop();
  });

  it('makes the set from the known entries and names how many it left out', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const { app } = started(cloud, '#/lists');
    await flush();
    expect(app.homebrew?.status).toBe('ready');
    await app.print(['ci1', 'hb_unknownitemaaaa']);
    expect(await entriesOf(cloud, app.hash)).toEqual([{ k: 'ci1' }]);
    expect(app.toast?.msg).toBe('Не напечатано предметов: 1 - они не загружены.');
    await app.print([...many(181), 'hb_unknownitemaaaa', 'zzz']);
    expect(app.toast?.msg).toBe(tooMany(1) + ' ' + ru.printSkipped.replace('%n', '2'));
    app.stop();
  });

  it.each([
    [181, 1],
    [300, 120]
  ])('stores the first 180 of %i records and says how many were cut', async (n, cut) => {
    const cloud = fakeCloud(SEED, 'gm1');
    const { app } = started(cloud, '#/lists');
    await flush();
    await app.print(many(n));
    expect(await entriesOf(cloud, app.hash)).toHaveLength(180);
    expect(app.toast?.msg).toBe(tooMany(cut));
    app.stop();
  });

  it('says the own items are loading for an unread key and makes nothing', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    vi.spyOn(cloud.homebrew, 'load').mockReturnValue(new Promise(() => undefined));
    const create = vi.spyOn(cloud.prints, 'create');
    const { app } = started(cloud, '#/i/ci1');
    await flush();
    await app.print(['hb_smithpotionaaaaa', 'ci1']);
    expect(app.toast).toMatchObject({ msg: ru.hbNotReady, mode: 'err' });
    expect(create).not.toHaveBeenCalled();
    expect(app.hash).toBe('#/i/ci1');
    app.stop();
  });

  it('says a failed make and the limit, and stays on the page', async () => {
    const cloud = fakeCloud(SEED, 'gm1', { limits: { printSets: 1 } });
    const { app } = started(cloud, '#/i/ci1');
    await flush();
    await app.print(['ci1']);
    app.go('#/i/q1');
    await app.print(['q1']);
    expect(app.hash).toBe('#/i/q1');
    expect(app.toast).toMatchObject({ msg: ru.printSetLimit.replace('%n', '1'), mode: 'err' });
    cloud.setOffline(true);
    await app.print(['ci1']);
    expect(app.hash).toBe('#/i/q1');
    expect(app.toast).toMatchObject({ msg: ru.printSetFailed, mode: 'err' });
    app.stop();
  });

  it('drops the answer of a make that a navigation overtook', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    let answer: (v: { ok: true; id: string }) => void = () => undefined;
    vi.spyOn(cloud.prints, 'create').mockReturnValue(
      new Promise((r) => {
        answer = r;
      })
    );
    const { app } = started(cloud, '#/i/ci1');
    await flush();
    const run = app.print(['ci1']);
    app.go('#/roll/std');
    answer({ ok: true, id: 'AbCdEf-_1234' });
    await run;
    expect(app.hash).toBe('#/roll/std');
    expect(app.toast).toBeNull();
    app.stop();
  });

  it("stores only what a players' link shows: a GM-only entry never reaches a set", async () => {
    const seed: Seed = {
      ...SEED,
      lists: {
        ...SEED.lists,
        gm1: SEED.lists.gm1.map((l) => ({
          ...l,
          entries: l.entries.map((e) =>
            e.itemKey === AXE ? { ...e, gmOnly: true as const } : e
          )
        })),
        gm2: []
      }
    };
    const cloud = fakeCloud(seed, 'gm2');
    const { app } = started(cloud, '#/s/player-token-1');
    await flush();
    await app.sharedView?.open('player-token-1', GM2);
    await app.print([AXE, 'q1']);
    expect(await entriesOf(cloud, app.hash)).toEqual([{ k: 'q1' }]);
    app.stop();
  });

  it("prints another account's item from a share link and reads it back after a reload", async () => {
    const world = fakeCloud(SEED);
    const { app } = started(world.as('gm2'), '#/s/player-token-1');
    await flush();
    await app.sharedView?.open('player-token-1', GM2);
    await app.print([AXE]);
    const hash = app.hash;
    expect(hash).toMatch(/^#\/p\//);
    app.stop();
    const reloaded = started(world.as('gm2'), hash);
    await flush();
    const read = await reloaded.app.loadPrintSet(hash.slice(4));
    const row = read.ok ? read.set?.rows[0] : undefined;
    expect(row && 'record' in row ? [row.record.id, row.record.hid] : null).toEqual([
      AXE,
      AXE_ID
    ]);
    reloaded.app.stop();
  });

  it("resolves a clashing key to the record the page draws: another account's on #/h/ and #/s/, the own one on #/tables", async () => {
    const cloud = fakeCloud(SEED, 'gm2');
    const { app } = started(cloud, '#/tables/homebrew');
    await flush();
    const store = app.homebrew;
    if (!store) throw new Error('no homebrew store');
    const ids = { id: store.newIds().id, key: AXE };
    expect(await store.createItem(ids, null, { kind: 'item', ru: 'Свой топор' })).toEqual({
      ok: true
    });
    expect(app.printEntriesOf([AXE]).entries).toEqual([{ h: ids.id }]);
    app.go('#/h/' + AXE_ID);
    /* ItemPage opens the view; this case has no page. */
    await app.itemView?.open(AXE_ID, app.user?.userId ?? null);
    expect(app.itemView?.record?.id).toBe(AXE);
    expect(app.printEntriesOf([AXE]).entries).toEqual([{ h: AXE_ID }]);
    await app.print([AXE]);
    expect(await entriesOf(cloud, app.hash)).toMatchObject([{ hid: AXE_ID }]);
    app.go('#/s/player-token-1');
    await app.sharedView?.open('player-token-1', GM2);
    expect(app.printEntriesOf([AXE]).entries).toEqual([{ h: AXE_ID }]);
    app.go('#/tables/homebrew');
    expect(app.printEntriesOf([AXE]).entries).toEqual([{ h: ids.id }]);
    app.stop();
  });

  it("resolves a key two of the reader's lists link from two accounts to the open list's record", async () => {
    /* gm2's seeded list links gm1's axe; a second list links gm3's item of the same key. */
    const OTHER_AXE = uuid(9701);
    const second = {
      id: uuid(9702),
      name: 'Второй топор',
      entries: [
        {
          id: uuid(9703),
          itemKey: AXE,
          position: 0,
          source: 'homebrew' as const,
          hbItem: OTHER_AXE
        }
      ],
      createdAgoMs: 3_600_000,
      editedAgoMs: 60_000
    };
    const cloud = fakeCloud(seedWith({ gm2: [second] }), 'gm2');
    const made = await cloud.as('gm3').homebrew.createItem({
      id: OTHER_AXE,
      key: AXE,
      book_id: null,
      content: { kind: 'item', ru: 'Другой топор' }
    });
    expect(made.ok).toBe(true);
    const { app } = started(cloud, '#/lists');
    await flush();
    await flush();
    const linking = (app.cloudLists?.lists ?? []).filter((l) => l.linked?.[AXE]);
    expect(linking).toHaveLength(2);
    const [before, open] = linking as [CloudList, CloudList];
    expect(before.linked?.[AXE]?.hid).not.toBe(open.linked?.[AXE]?.hid);
    app.go('#/lists/' + open.id);
    expect(app.pageRecordFor(AXE)).toBe(open.linked?.[AXE]);
    expect(app.printEntriesOf([AXE]).entries).toEqual([{ h: open.linked?.[AXE]?.hid }]);
    app.stop();
  });

  it('makes the set a signed-out press left once the sign-in has read the lists', async () => {
    const { app } = started(fakeCloud(SEED), '#/i/ci1');
    await flush();
    const { entries } = app.printEntriesOf(['ci1']);
    app.askSignIn({ hash: '#/i/ci1', action: { do: 'print', entries, cut: 1 } });
    await app.signIn('google');
    await flush();
    await flush();
    expect(app.hash).toMatch(/^#\/p\/[A-Za-z0-9_-]{12}$/);
    expect(app.toast?.msg).toBe(tooMany(1));
    app.stop();
  });

  it('says a failed pending make on the page the sign-in returned to', async () => {
    const cloud = fakeCloud(SEED);
    vi.spyOn(cloud.prints, 'create').mockResolvedValue({ ok: false, error: 'network' });
    const { app } = started(cloud, '#/i/ci1');
    await flush();
    app.askSignIn({ hash: '#/i/ci1', action: { do: 'print', entries: [{ k: 'ci1' }] } });
    await app.signIn('google');
    await flush();
    await flush();
    expect(app.hash).toBe('#/i/ci1');
    expect(app.toast).toMatchObject({ msg: ru.printSetFailed, mode: 'err' });
    app.stop();
  });

  it('reads a set for #/p/: none with no cloud, not ok offline, the rows of a seeded set', async () => {
    expect(await started(null, '#/p/set-twocards').app.loadPrintSet('set-twocards')).toEqual({
      ok: true,
      set: null
    });
    const cloud = fakeCloud(SEED, 'gm2');
    const { app } = started(cloud, '#/p/set-twocards');
    await flush();
    expect(await app.loadPrintSet('set-twocards')).toEqual({
      ok: true,
      set: { rows: [{ id: 'ci1' }, { id: 'q1' }], missing: 0 }
    });
    expect(await app.loadPrintSet('set-expired1')).toEqual({ ok: true, set: null });
    cloud.setOffline(true);
    expect(await app.loadPrintSet('set-twocards')).toEqual({ ok: false });
    app.stop();
  });
});

describe("another tab's settings", () => {
  const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
  const PREFS_KEY = 'dhloot.prefs.v1';

  const signedOut = (cloud: CloudPort | null) => {
    const storage = memoryStorage();
    const app = new AppState(at('#/roll/std', { storage, cloud }));
    app.start();
    return { app, storage };
  };

  it.each([
    ['with no cloud', null],
    ['with a cloud, signed out', 'cloud']
  ] as const)('follows the language, start and display defaults %s', async (_, c) => {
    const { app, storage } = signedOut(c === null ? null : fakeCloud(SEED));
    await flush();
    app.showPrintBW(true);
    storage.set(LANG_KEY, 'en');
    storage.fireExternalChange(LANG_KEY);
    expect(app.lang).toBe('en');
    storage.set(HOME_KEY, '#/tables/other_frames');
    storage.fireExternalChange(HOME_KEY);
    expect(app.home).toBe('#/tables/other_frames');
    storage.set(PREFS_KEY, '{"view":"grid","printBw":false,"printCompact":true}');
    storage.fireExternalChange(null);
    expect([app.tablesView, app.printBW, app.printCompact]).toEqual(['grid', false, true]);
    /* A page's own pick stays: only the default moved. */
    expect(app.shownPrintBW).toBe(true);
    app.stop();
  });

  it('falls back on a bad value and writes nothing back', () => {
    const { app, storage } = signedOut(null);
    const set = vi.spyOn(storage, 'set');
    /* A good value first, so the fallback is a change the case can see. */
    storage.set(LANG_KEY, 'en');
    storage.set(HOME_KEY, '#/tables/other_frames');
    storage.set(PREFS_KEY, '{"view":"grid"}');
    storage.fireExternalChange(null);
    expect([app.lang, app.home, app.tablesView]).toEqual([
      'en',
      '#/tables/other_frames',
      'grid'
    ]);
    storage.set(LANG_KEY, 'de');
    storage.set(HOME_KEY, '#/i/ci1');
    storage.set(PREFS_KEY, '{not');
    set.mockClear();
    storage.fireExternalChange(null);
    expect([app.lang, app.home, app.tablesView]).toEqual(['ru', '#/roll/std', 'list']);
    expect(set).not.toHaveBeenCalled();
    app.stop();
  });

  it('ignores another key, and follows nothing signed in', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const storage = memoryStorage();
    const app = new AppState(at('#/roll/std', { storage, cloud }));
    app.start();
    await flush();
    expect(app.user).not.toBeNull();
    const lang = app.lang;
    storage.set(LANG_KEY, lang === 'ru' ? 'en' : 'ru');
    storage.fireExternalChange(LANG_KEY);
    expect(app.lang).toBe(lang);
    app.stop();
    const out = signedOut(null);
    out.storage.set(LANG_KEY, 'en');
    out.storage.fireExternalChange('other.key');
    expect(out.app.lang).toBe('ru');
    out.app.stop();
  });

  it('stops following once stopped', () => {
    const { app, storage } = signedOut(null);
    app.stop();
    storage.set(LANG_KEY, 'en');
    storage.fireExternalChange(LANG_KEY);
    expect(app.lang).toBe('ru');
  });
});

describe('ownKeyFor', () => {
  const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
  const AXE = 'hb_emberaxeaaaaaaaa';
  const NONE = 'hb_nosuchitemaaaaaa';

  it('answers the same keys from its memo and follows an items change and a user switch', async () => {
    const cloud = fakeCloud(SEED, 'gm2');
    const app = new AppState(at('#/homebrew', { storage: memoryStorage(), cloud }));
    app.start();
    await flush();
    const gm2 = SEED.users.gm2.id;
    expect(app.ownKeyFor(AXE)).toBe(derivedKey(gm2, AXE));
    expect(app.ownKeyFor(AXE)).toBe(derivedKey(gm2, AXE));
    expect(app.ownKeyFor('ci1')).toBe('ci1');
    const store = app.homebrew;
    if (!store) throw new Error('no homebrew store');
    const ids = { id: store.newIds().id, key: AXE };
    expect(await store.createItem(ids, null, { kind: 'item', ru: 'Свой топор' })).toEqual({
      ok: true
    });
    expect(app.ownKeyFor(AXE)).toBe(AXE);
    expect(app.ownKeyFor(NONE)).toBe(derivedKey(gm2, NONE));
    await cloud.auth.signOut();
    await cloud.auth.signIn('google');
    await flush();
    const now = app.user?.userId;
    expect(now).not.toBe(gm2);
    expect(app.ownKeyFor(NONE)).toBe(derivedKey(now as string, NONE));
    app.stop();
  });
});

describe('a session end keeps the unsent list edits for the same user', () => {
  const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
  const SHOP = '00000000-0000-4000-8000-000000000101';
  const loot: Loot = {
    items: {
      core_item: [
        { id: 'ci1', src: 'core', kind: 'item', en: 'A', ende: '', ru: 'А', rud: '', roll: 1 }
      ]
    }
  };

  function started(cloud: FakeCloud, hash = '#/lists', over: Partial<Env> = {}) {
    const page = fakePage();
    const router = memoryRouter(hash);
    const app = new AppState(
      fakeEnv({ router, storage: memoryStorage(), cloud, page, data: fakeData(loot), ...over })
    );
    app.start();
    return { app, page, router };
  }

  /* The name of `list` as `user` reads it from the fake. */
  async function nameOn(
    cloud: FakeCloud,
    user: string,
    list: string
  ): Promise<string | undefined> {
    const read = await cloud.as(user).lists.list();
    return read.ok ? read.lists.find((l) => l.id === list)?.name : undefined;
  }

  /* gm1 renames the shop offline, so the write waits unsent. */
  async function renamedOffline(cloud: FakeCloud, hash?: string) {
    const s = started(cloud, hash);
    await flush();
    await flush();
    cloud.setOffline(true);
    s.app.cloudLists?.rename(SHOP, 'Новая лавка');
    await s.app.cloudLists?.flushNow();
    expect(s.app.cloudLists?.sync).toBe('failed');
    return s;
  }

  it('sends the held write after the same user signs in again', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const { app } = await renamedOffline(cloud);
    await cloud.auth.signOut();
    cloud.setOffline(false);
    await cloud.auth.signIn('google');
    await flush();
    await flush();
    await app.cloudLists?.flushNow();
    expect(await nameOn(cloud, 'gm1', SHOP)).toBe('Новая лавка');
    app.stop();
  });

  it("leaves the first user's write unsent when another user signs in", async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const { app } = await renamedOffline(cloud);
    await cloud.auth.signOut();
    cloud.setOffline(false);
    cloud.signInAs('gm2');
    await flush();
    await flush();
    await app.cloudLists?.flushNow();
    expect(await nameOn(cloud, 'gm1', SHOP)).toBe('Лавка кузнеца');
    expect(app.held).toBeNull();
    app.stop();
  });

  it('sends a failed buffer at once when the connection returns', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const { app, page } = await renamedOffline(cloud);
    cloud.setOffline(false);
    page.fireOnline();
    await flush();
    await flush();
    expect(await nameOn(cloud, 'gm1', SHOP)).toBe('Новая лавка');
    expect(app.cloudLists?.sync).toBe('saved');
    app.stop();
  });

  const GM1 = SEED.users.gm1.id;
  const renameOp = (name: string) => ({
    key: 'list:' + SHOP + ':name',
    list: SHOP,
    write: { op: 'update' as const, id: SHOP, patch: { name } }
  });
  const heldEdits = (name: string, user = GM1): HeldEdits => ({ user, ops: [renameOp(name)] });
  const returned = (held: HeldEdits, ok = true): AuthRedirect => ({
    kind: 'signIn',
    provider: 'google',
    result: ok ? { ok: true } : { ok: false, error: 'failed' },
    action: null,
    held
  });

  it('holds the write, toasts the session end and keeps the list page, then sends it after the first read', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const { app, router } = await renamedOffline(cloud, '#/lists/' + SHOP);
    await cloud.auth.signOut();
    expect(app.held?.user).toBe(GM1);
    expect(app.held?.ops.map((o) => o.write)).toEqual([renameOp('Новая лавка').write]);
    expect(app.toast).toMatchObject({ msg: dict('ru').sessionEnded, mode: 'err' });
    expect(router.hash()).toBe('#/lists/' + SHOP);
    expect(app.cloudLists?.status).toBe('idle');
    cloud.setOffline(false);
    const apply = vi.spyOn(cloud.lists, 'apply');
    await cloud.auth.signIn('google');
    expect(apply).not.toHaveBeenCalled();
    await flush();
    await flush();
    await app.cloudLists?.flushNow();
    await flush();
    expect(apply).toHaveBeenCalledOnce();
    expect(app.held).toBeNull();
    expect(app.cloudLists?.get(SHOP)?.name).toBe('Новая лавка');
    app.stop();
  });

  it('holds nothing on the reader own sign-out or account delete, and toasts nothing', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const { app } = await renamedOffline(cloud);
    vi.useFakeTimers();
    try {
      const out = app.signOut();
      await vi.advanceTimersByTimeAsync(SIGN_OUT_WAIT_MS);
      expect(await out).toEqual({ ok: true });
    } finally {
      vi.useRealTimers();
    }
    expect(app.held).toBeNull();
    expect(app.toast).toBeNull();
    app.stop();

    const doomed = fakeCloud(SEED, 'gm1');
    const second = await renamedOffline(doomed);
    expect(await second.app.deleteAccount()).toEqual({ ok: true });
    expect(second.app.held).toBeNull();
    expect(second.app.toast).toBeNull();
    second.app.stop();
    expect(await new AppState(at('#/account')).deleteAccount()).toEqual({
      ok: false,
      error: 'failed'
    });
  });

  it('resends the ops a redirect brings back for the same user, and drops them for another', async () => {
    const same = fakeCloud(SEED, 'gm1', { returned: returned(heldEdits('С возвратом')) });
    const a = started(same);
    await flush();
    await flush();
    await a.app.cloudLists?.flushNow();
    expect(await nameOn(same, 'gm1', SHOP)).toBe('С возвратом');
    expect(a.app.held).toBeNull();
    a.app.stop();

    const other = fakeCloud(SEED, 'gm2', { returned: returned(heldEdits('Чужая')) });
    const b = started(other);
    await flush();
    await flush();
    expect(b.app.held).toBeNull();
    expect(await nameOn(other, 'gm1', SHOP)).toBe('Лавка кузнеца');
    b.app.stop();
  });

  it('keeps the held ops of a refused consent, and sends them after the same user signs in', async () => {
    const cloud = fakeCloud(SEED, undefined, { returned: returned(heldEdits('Позже'), false) });
    const { app } = started(cloud);
    await flush();
    await flush();
    expect(app.user).toBeNull();
    expect(app.held?.ops).toHaveLength(1);
    await cloud.auth.signIn('google');
    await flush();
    await flush();
    await app.cloudLists?.flushNow();
    expect(await nameOn(cloud, 'gm1', SHOP)).toBe('Позже');
    app.stop();
  });

  it('keeps the held ops when the redirect answers before the session, and sends them once', async () => {
    const cloud = fakeCloud(SEED, 'gm1', { returned: returned(heldEdits('Один раз')) });
    let answer: () => void = () => undefined;
    const session = cloud.auth.session.bind(cloud.auth);
    cloud.auth.session = () =>
      new Promise((r) => {
        answer = () => {
          void session().then(r);
        };
      });
    const apply = vi.spyOn(cloud.lists, 'apply');
    const { app } = started(cloud);
    await flush();
    expect(app.user).toBeUndefined();
    expect(app.held?.ops).toHaveLength(1);
    answer();
    await flush();
    await flush();
    await app.cloudLists?.flushNow();
    /* A second caller of the resend sends nothing twice. */
    await app.retryLists();
    await app.cloudLists?.flushNow();
    expect(apply).toHaveBeenCalledOnce();
    expect(await nameOn(cloud, 'gm1', SHOP)).toBe('Один раз');
    app.stop();
  });

  it('sends the held ops after a failed first read once «Повторить» reads again', async () => {
    const cloud = fakeCloud(SEED, 'gm1', { returned: returned(heldEdits('После повтора')) });
    vi.spyOn(cloud.lists, 'list').mockResolvedValueOnce({ ok: false });
    const { app } = started(cloud);
    await flush();
    await flush();
    expect(app.cloudLists?.status).toBe('error');
    expect(app.held?.ops).toHaveLength(1);
    await app.retryLists();
    await app.cloudLists?.flushNow();
    expect(await nameOn(cloud, 'gm1', SHOP)).toBe('После повтора');
    app.stop();
  });

  it('asks before a reload or a closing tab drops a returned draft its editor has not taken', async () => {
    const draft: HeldDraft = {
      key: null,
      revision: null,
      draft: { ...draftOf(null), ru: 'Меч' }
    };
    const cloud = fakeCloud(SEED, 'gm1', {
      returned: returned({ user: GM1, ops: [], draft })
    });
    const dialog = fakeDialog(false);
    const { app, page } = started(cloud, '#/homebrew/new', { dialog });
    await flush();
    await flush();
    expect(app.held?.draft).toBe(draft);
    expect(page.unloadAsks()).toBe(true);
    app.reload();
    expect(dialog.asked).toEqual([dict('ru').leaveUnsaved]);
    expect(page.reloads()).toBe(0);
    /* A navigation keeps the draft, so it asks nothing. */
    app.go('#/homebrew');
    expect(app.hash).toBe('#/homebrew');
    expect(dialog.asked).toHaveLength(1);
    expect(app.takeHeldDraft(null)).toBe(draft);
    expect(page.unloadAsks()).toBe(false);
    app.reload();
    expect(dialog.asked).toHaveLength(1);
    expect(page.reloads()).toBe(1);
    app.stop();
  });

  it('gives the port the held edits on a sign-in no prompt started', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const { app } = await renamedOffline(cloud, '#/account');
    await cloud.auth.signOut();
    expect(app.signInFor).toBeNull();
    const signIn = vi
      .spyOn(cloud.auth, 'signIn')
      .mockResolvedValue({ ok: false, error: 'failed' });
    await app.signIn('google');
    expect(signIn).toHaveBeenCalledWith('google', { hash: '#/account', held: app.held });
    expect(app.held?.ops).toHaveLength(1);
    app.stop();
  });

  it('opens the account page with no leave check and carries the editor draft with the ops', async () => {
    const dialog = fakeDialog(false);
    const cloud = fakeCloud(SEED, 'gm1');
    const { app, page } = started(cloud, '#/homebrew/new', { dialog });
    await flush();
    await flush();
    const draft: HeldDraft = {
      key: null,
      revision: null,
      draft: { ...draftOf(null), ru: 'Меч' }
    };
    const releaseDraft = app.carryDraft(() => draft);
    const releaseLeave = app.guardLeave(() => true);
    await cloud.auth.signOut();
    expect(app.held).toEqual({ user: GM1, ops: [] });
    app.askSignIn({ hash: '#/homebrew/new' });
    expect(app.hash).toBe('#/account');
    expect(dialog.asked).toEqual([]);
    expect(app.held).toEqual({ user: GM1, ops: [], draft });
    expect(app.signInFor).toEqual({ hash: '#/homebrew/new', held: app.held });
    /* The provider's page takes the draft along, so leaving for it asks nothing. */
    expect(page.unloadAsks()).toBe(false);
    /* Every other navigation still asks. */
    app.go('#/roll/std');
    expect(dialog.asked).toHaveLength(1);
    expect(app.hash).toBe('#/account');
    releaseLeave();
    releaseDraft();
    expect(app.held?.draft).toBe(draft);
    await cloud.auth.signIn('google');
    expect(app.takeHeldDraft('hb_other')).toBeNull();
    expect(app.takeHeldDraft(null)).toBe(draft);
    expect(app.held).toBeNull();
    app.stop();
  });

  it('drops a draft-only hold when the reader leaves the editor', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const { app } = started(cloud, '#/homebrew/new');
    await flush();
    await flush();
    const release = app.carryDraft(() => ({
      key: null,
      revision: null,
      draft: { ...draftOf(null), ru: 'Меч' }
    }));
    await cloud.auth.signOut();
    expect(app.held).toEqual({ user: GM1, ops: [] });
    expect(app.toast?.msg).toBe(dict('ru').sessionEnded);
    release();
    expect(app.held).toBeNull();
    app.stop();
  });
});

describe('a chunk that fails to load', () => {
  const t = dict('ru');
  const gone = (): Promise<never> => Promise.reject(new Error('the chunk is gone'));

  function booted(over: Partial<Env> = {}) {
    const page = fakePage();
    const app = new AppState(at('#/', { page, ...over }));
    app.start();
    return { app, page };
  }

  it('says nothing at the first failure, and a new version at the second', async () => {
    const { app } = booted();
    expect(await app.chunk(gone)).toBeNull();
    expect(app.stale).toBe(false);
    expect(app.toast).toBeNull();
    expect(await app.chunk(gone)).toBeNull();
    expect(app.stale).toBe(true);
    expect(app.toast).toMatchObject({ msg: t.newVersion, mode: 'act' });
    expect(app.toast?.action?.label).toBe(t.reloadPage);
    expect(await app.chunk(() => Promise.resolve(7))).toBe(7);
    app.stop();
  });

  it('loads a lost stylesheet before the chunk, and counts its failure', async () => {
    const page = fakePage();
    let styles: Promise<unknown> | null = Promise.resolve();
    const app = new AppState(at('#/', { page: { ...page, lostStyles: () => styles } }));
    app.start();
    const load = vi.fn(() => Promise.resolve(7));
    expect(await app.chunk(load)).toBe(7);
    styles = Promise.reject(new Error('no stylesheet'));
    expect(await app.chunk(load)).toBeNull();
    expect(load).toHaveBeenCalledOnce();
    app.stop();
  });

  it('says no toast to a caller that draws the line in place', async () => {
    const { app } = booted();
    await app.chunk(gone, true);
    await app.chunk(gone, true);
    expect(app.stale).toBe(true);
    expect(app.toast).toBeNull();
    app.stop();
  });

  it('counts nothing while the page reports no connection', async () => {
    const { app, page } = booted();
    page.fireOffline();
    await app.chunk(gone);
    await app.chunk(gone);
    expect(app.stale).toBe(false);
    page.fireOnline();
    await app.chunk(gone);
    expect(app.stale).toBe(false);
    expect(app.toast).toBeNull();
    app.stop();
  });

  it('reloads on the press, after the leave question when an editor holds edits', () => {
    const free = booted();
    free.app.reload();
    expect(free.page.reloads()).toBe(1);
    free.app.stop();
    for (const answer of [false, true]) {
      const dialog = fakeDialog(answer);
      const { app, page } = booted({ dialog });
      const release = app.guardLeave(() => true);
      app.reload();
      expect(dialog.asked).toEqual([t.leaveUnsaved]);
      expect(page.reloads()).toBe(answer ? 1 : 0);
      release();
      app.stop();
    }
  });
});

describe('an account client that did not load', () => {
  const t = dict('ru');

  function booted(load: () => Promise<CloudPort>, hash = '#/lists', gated = false) {
    const page = fakePage();
    const storage = memoryStorage();
    const hint = { storage, key: 'sb-test-auth-token', redirect: false };
    const app = new AppState(
      fakeEnv({
        router: memoryRouter(hash),
        storage,
        page,
        cloud: lazyCloud(load, gated ? hint : undefined)
      })
    );
    app.start();
    return { app, page, storage };
  }

  it('signs nobody in and says nothing, then signs the reader in at the next visible tick', async () => {
    vi.useFakeTimers();
    try {
      const load = vi
        .fn<() => Promise<CloudPort>>()
        .mockRejectedValueOnce(new Error('offline'))
        .mockResolvedValue(fakeCloud(SEED, 'gm1'));
      const { app } = booted(load);
      await vi.advanceTimersByTimeAsync(0);
      expect(app.user).toBeNull();
      expect(app.toast).toBeNull();
      await vi.advanceTimersByTimeAsync(LIST_POLL_MS);
      expect(app.user?.email).toBe('gm1@example.test');
      expect(app.toast).toBeNull();
      app.stop();
    } finally {
      vi.useRealTimers();
    }
  });

  it('says a new version when the read fails again', async () => {
    vi.useFakeTimers();
    try {
      const { app, page } = booted(() => Promise.reject(new Error('gone')));
      await vi.advanceTimersByTimeAsync(0);
      expect(app.toast).toBeNull();
      await vi.advanceTimersByTimeAsync(LIST_POLL_MS);
      expect(app.user).toBeNull();
      expect(app.stale).toBe(true);
      expect(app.toast).toMatchObject({ msg: t.newVersion, mode: 'act' });
      /* The reload is the only cure: the next re-reads say it no more. */
      await vi.advanceTimersByTimeAsync(LIST_POLL_MS);
      expect(app.toast).toBeNull();
      page.fireOnline();
      await vi.advanceTimersByTimeAsync(0);
      expect(app.toast).toBeNull();
      app.stop();
    } finally {
      vi.useRealTimers();
    }
  });

  it('counts each failed sign-in press of a tab with no session, and says a new version at the second', async () => {
    const load = vi.fn(() => Promise.reject(new Error('gone')));
    const { app } = booted(load, '#/account', true);
    await vi.waitFor(() => {
      expect(app.user).toBeNull();
    });
    expect(load).not.toHaveBeenCalled();
    expect(app.user).toBeNull();
    expect(await app.signIn('google')).toEqual({ ok: false, error: 'failed' });
    expect(app.stale).toBe(false);
    expect(app.toast).toBeNull();
    expect(await app.signIn('google')).toEqual({ ok: false, error: 'failed' });
    expect(app.stale).toBe(true);
    expect(app.toast).toMatchObject({ msg: t.newVersion, mode: 'act' });
    app.hideToast();
    await app.signIn('google');
    expect(app.toast).toMatchObject({ msg: t.newVersion, mode: 'act' });
    app.stop();
  });

  it("counts a failed load that another tab's sign-in starts", async () => {
    const load = vi.fn(() => Promise.reject(new Error('gone')));
    const { app, storage } = booted(load, '#/', true);
    await vi.waitFor(() => {
      expect(app.user).toBeNull();
    });
    await app.signIn('google');
    storage.set('sb-test-auth-token', '{}');
    storage.fireExternalChange('sb-test-auth-token');
    await vi.waitFor(() => {
      expect(app.stale).toBe(true);
    });
    expect(load).toHaveBeenCalledTimes(2);
    expect(app.toast).toMatchObject({ msg: t.newVersion, mode: 'act' });
    app.stop();
  });

  it('reads nothing at a hidden tick, and reads again when shown', async () => {
    vi.useFakeTimers();
    try {
      const load = vi
        .fn<() => Promise<CloudPort>>()
        .mockRejectedValueOnce(new Error('offline'))
        .mockResolvedValue(fakeCloud(SEED, 'gm1'));
      const { app, page, storage } = booted(load);
      await vi.advanceTimersByTimeAsync(0);
      page.fireHidden();
      await vi.advanceTimersByTimeAsync(LIST_POLL_MS);
      expect(load).toHaveBeenCalledOnce();
      expect(app.user).toBeNull();
      page.fireShown();
      storage.fireExternalChange(null);
      await vi.advanceTimersByTimeAsync(0);
      expect(app.user?.email).toBe('gm1@example.test');
      app.stop();
    } finally {
      vi.useRealTimers();
    }
  });

  it('reads again when the connection returns', async () => {
    vi.useFakeTimers();
    try {
      const load = vi
        .fn<() => Promise<CloudPort>>()
        .mockRejectedValueOnce(new Error('offline'))
        .mockResolvedValue(fakeCloud(SEED, 'gm1'));
      const { app, page } = booted(load);
      await vi.advanceTimersByTimeAsync(0);
      page.fireOnline();
      await vi.advanceTimersByTimeAsync(0);
      expect(app.user?.email).toBe('gm1@example.test');
      app.stop();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('the 45 s re-read of a hidden tab', () => {
  it('reads nothing while the tab is hidden, and reads once shown', async () => {
    vi.useFakeTimers();
    try {
      const cloud = fakeCloud(SEED, 'gm1', { live: false });
      const page = fakePage();
      const app = new AppState(
        fakeEnv({ router: memoryRouter('#/lists'), storage: memoryStorage(), cloud, page })
      );
      app.start();
      await vi.advanceTimersByTimeAsync(0);
      const list = vi.spyOn(cloud.lists, 'list');
      page.fireHidden();
      await vi.advanceTimersByTimeAsync(LIST_POLL_MS);
      expect(list).not.toHaveBeenCalled();
      page.fireShown();
      await vi.advanceTimersByTimeAsync(LIST_POLL_MS);
      expect(list).toHaveBeenCalledOnce();
      app.stop();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('the text and the roll kept for the tab', () => {
  const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

  function kept(app: AppState): void {
    for (const key of [
      'search',
      'share/token',
      'tables/core_item',
      'list/1',
      'lists',
      'homebrew/items',
      'tables/homebrew'
    ]) {
      app.keepAsked(key, 'топор');
    }
    app.rolls.catalog = {
      mode: 'any',
      n: 2,
      counts: { weapon: 1, secondary: 1, armor: 1, item: 1, consumable: 1 },
      tiers: [],
      books: [],
      frames: [],
      own: true,
      results: ['ci1', 'hb_emberaxeaaaaaaaa']
    };
  }

  const LEFT = ['search', 'share/token', 'tables/core_item'];

  it('drops an empty text', () => {
    const app = new AppState(at('#/search'));
    app.keepAsked('search', 'топор');
    app.keepAsked('search', '');
    expect(app.asked.has('search')).toBe(false);
  });

  it("forgets the reader's own pages and items when the session ends", async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    const app = new AppState(at('#/roll/std', { cloud }));
    app.start();
    await flush();
    kept(app);
    await cloud.auth.signOut();
    expect([...app.asked.keys()]).toEqual(LEFT);
    expect(app.rolls.catalog).toMatchObject({ own: false, results: ['ci1'] });
    app.stop();
  });

  it('forgets them when another user signs in', async () => {
    const cloud = fakeCloud(SEED, 'gm1');
    let change: (s: Session | null) => void = () => undefined;
    cloud.auth.onChange = (fn) => {
      change = fn;
      return () => undefined;
    };
    const app = new AppState(at('#/roll/std', { cloud }));
    app.start();
    await flush();
    kept(app);
    change({ userId: 'other', email: 'other@example.test', provider: 'google' });
    expect([...app.asked.keys()]).toEqual(LEFT);
    app.stop();
  });

  it('drops the text that would hide the row an address names', () => {
    const app = new AppState(at('#/roll/std'));
    app.start();
    app.keepAsked('tables/core_item', 'топор');
    app.go('#/tables/core_item');
    expect(app.asked.get('tables/core_item'), 'a plain address keeps it').toBe('топор');
    app.go('#/tables/core_item/ci1');
    expect(app.asked.has('tables/core_item')).toBe(false);
    app.keepAsked('tables/eq_weapon', 'топор');
    app.replace('#/tables/eq_weapon/f_tier-1');
    expect(app.asked.get('tables/eq_weapon'), 'a rewrite keeps it').toBe('топор');
    app.go('#/roll/std');
    app.go('#/tables/eq_weapon/f_tier-1');
    expect(app.asked.has('tables/eq_weapon')).toBe(false);
    app.stop();
  });

  it('keeps the text across a source chip of the own items table', () => {
    const app = new AppState(at('#/roll/std'));
    app.start();
    app.go('#/tables/homebrew');
    app.keepAsked('tables/homebrew', 'топор');
    app.go('#/tables/homebrew/f_src-hb');
    expect(app.asked.get('tables/homebrew'), 'a chip is a filter change').toBe('топор');
    app.go('#/roll/std');
    app.go('#/tables/homebrew/f_src-hb');
    expect(app.asked.has('tables/homebrew'), 'a link from another page drops it').toBe(false);
    app.stop();
  });

  it('keeps the text on a Back to an address that names a row', () => {
    const router = memoryRouter('#/roll/std');
    const app = new AppState(fakeEnv({ router }));
    app.start();
    app.go('#/tables/core_item/ci1');
    app.keepAsked('tables/core_item', 'топор');
    app.go('#/roll/std');
    router.back();
    expect(app.route).toMatchObject({ kind: 'tables', table: 'core_item' });
    expect(app.asked.get('tables/core_item')).toBe('топор');
    app.stop();
  });
});
