/* A `CloudPort` whose implementation arrives later.
 *
 * `main.ts` mounts the app at once and hands it this; the Supabase client
 * is loaded on the first call, after first paint (docs/DECISIONS.md, "The
 * account client loads after first paint"). With no stored session and no
 * provider return, nothing loads until a call needs the client or another
 * tab writes the session. A chunk that never arrives - offline, a deploy
 * that replaced it - answers like a signed-out port that refuses every
 * change, so the page says "failed" rather than hanging; `session()` alone
 * rejects, so the app reads it again. The next call loads again, and each
 * failed load is told once to `onLoadFailed`, so the app counts it toward
 * a stale page whichever call started it. */

import { keyFrom } from '../lib/homebrew.js';
import type {
  AppRepository,
  AuthPort,
  AuthResult,
  CloudPort,
  EventsPort,
  HomebrewRead,
  HomebrewRepository,
  ListRepository,
  ListRowsRead,
  ListsRead,
  ListWrite,
  PreferencesPort,
  PrefsRead,
  PrintSetRepository,
  RequestRepository,
  RequestsRead,
  Session,
  SharedRead,
  ShareRepository,
  SharesRead,
  StoragePort
} from './types.js';

const FAILED: AuthResult = { ok: false, error: 'failed' };
const UNREAD: PrefsRead = { ok: false };
const UNLISTED: ListsRead = { ok: false };
const UNROWED: ListRowsRead = { ok: false };
const NO_ITEMS = { ok: false } as const;
/* A chunk that never arrived sent nothing, so the write may be sent again. */
const UNSENT: Extract<ListWrite, { error: 'network' }> = { ok: false, error: 'network' };
const NO_SHARES: SharesRead = { ok: false };
const UNSHARED: SharedRead = { ok: false };
const UNREQUESTED: RequestsRead = { ok: false };
const NO_HOMEBREW: HomebrewRead = { ok: false };

/** Names the key supabase-js keeps the session under for the project at `url`
 *  (docs/specs/STATE.md, the `sb-<ref>-auth-token` row). */
export function authKeyOf(url: string): string {
  return 'sb-' + (new URL(url.trim()).hostname.split('.')[0] ?? '') + '-auth-token';
}

/** What the boot knows before the client loads: the storage the session lives in, its
 *  key, and whether a provider redirect opened this page. */
interface LazyHint {
  storage: StoragePort;
  key: string;
  redirect: boolean;
}

export function lazyCloud(load: () => Promise<CloudPort>, hint?: LazyHint): CloudPort {
  let loading: Promise<CloudPort | null> | null = null;
  let loaded: CloudPort | null = null;
  /* The subscriptions to attach once a load succeeds. */
  const ready = new Set<(p: CloudPort) => void>();
  const failed = new Set<() => void>();
  const port = (): Promise<CloudPort | null> =>
    (loading ??= load().then(
      (p) => {
        loaded = p;
        for (const attach of [...ready]) attach(p);
        ready.clear();
        return p;
      },
      () => {
        loading = null;
        for (const fn of [...failed]) fn();
        return null;
      }
    ));
  /* Presence only: the value is supabase-js's to read. */
  const signedOut = (): boolean =>
    !loaded && hint !== undefined && !hint.redirect && hint.storage.get(hint.key) === null;

  const auth: AuthPort = {
    session: async () => {
      if (signedOut()) return null;
      const p = await port();
      if (!p) throw new Error('The account client did not load. Read the session again later.');
      return p.auth.session();
    },
    /* A port that never loaded is signed out; a loaded port's null (it could
       not read) passes through. */
    identities: async () => {
      const p = await port();
      return p ? p.auth.identities() : [];
    },
    signIn: async (p, after) => (await port())?.auth.signIn(p, after) ?? FAILED,
    link: async (p) => (await port())?.auth.link(p) ?? FAILED,
    unlink: async (id) => (await port())?.auth.unlink(id) ?? FAILED,
    signOut: async (scope) => (await port())?.auth.signOut(scope) ?? FAILED,
    deleteAccount: async () => (await port())?.auth.deleteAccount() ?? FAILED,
    redirectResult: async () => {
      if (signedOut()) return null;
      return (await port())?.auth.redirectResult() ?? null;
    },
    onChange(fn: (s: Session | null) => void) {
      let off: (() => void) | null = null;
      let unwatch: (() => void) | null = null;
      const attach = (p: CloudPort): void => {
        unwatch?.();
        unwatch = null;
        off = p.auth.onChange(fn);
      };
      if (loaded) attach(loaded);
      else {
        ready.add(attach);
        if (hint && signedOut()) {
          /* Another tab's sign-in writes the key; the shown-again signal has no key. */
          const h = hint;
          unwatch = h.storage.onExternalChange((k) => {
            if ((k === h.key || k === null) && h.storage.get(h.key) !== null) void port();
          });
        } else void port();
      }
      return () => {
        ready.delete(attach);
        unwatch?.();
        unwatch = null;
        off?.();
      };
    }
  };
  const prefs: PreferencesPort = {
    load: async () => (await port())?.prefs.load() ?? UNREAD,
    save: async (p) => (await port())?.prefs.save(p) ?? false
  };
  /* `newId()` answers before the chunk loads: the store makes an id the
     moment a list is created. */
  const lists: ListRepository = {
    newId: () => crypto.randomUUID(),
    list: async (known) => {
      const p = await port();
      if (!p) return UNLISTED;
      return known === undefined ? p.lists.list() : p.lists.list(known);
    },
    rows: async (ids) => (await port())?.lists.rows(ids) ?? UNROWED,
    apply: async (ops) => (await port())?.lists.apply(ops) ?? UNSENT,
    import: async (rows) => (await port())?.lists.import(rows) ?? UNSENT,
    items: async (ids) => (await port())?.lists.items(ids) ?? NO_ITEMS,
    item: async (id) => (await port())?.lists.item(id) ?? NO_ITEMS
  };
  const shares: ShareRepository = {
    list: async (id) => (await port())?.shares.list(id) ?? NO_SHARES,
    create: async (id, audience) => (await port())?.shares.create(id, audience) ?? UNSENT,
    revoke: async (id) => (await port())?.shares.revoke(id) ?? UNSENT,
    read: async (token, since, held) => {
      const p = await port();
      if (!p) return UNSHARED;
      if (held !== undefined) return p.shares.read(token, since, held);
      return since === undefined ? p.shares.read(token) : p.shares.read(token, since);
    },
    ownerOf: async (token) => (await port())?.shares.ownerOf(token) ?? null,
    clone: async (token, id) => (await port())?.shares.clone(token, id) ?? UNSENT
  };
  /* A message arrives only through the loaded port, so its tab id is the one
     to compare with; before the load there is none. */
  const events: EventsPort = {
    get tab() {
      return loaded?.events.tab ?? '';
    },
    subscribe(topic, on) {
      let leave: (() => void) | null = null;
      let cancelled = false;
      void port().then((p) => {
        if (cancelled) return;
        if (p) leave = p.events.subscribe(topic, on);
        else on.status('down');
      });
      return () => {
        cancelled = true;
        leave?.();
      };
    }
  };
  const requests: RequestRepository = {
    list: async () => (await port())?.requests.list() ?? UNREQUESTED,
    lines: async (ids) => (await port())?.requests.lines(ids) ?? NO_ITEMS,
    send: async (id, token, lines) => (await port())?.requests.send(id, token, lines) ?? UNSENT,
    apply: async (id, clamp) => (await port())?.requests.apply(id, clamp) ?? UNSENT,
    decline: async (id) => (await port())?.requests.decline(id) ?? UNSENT,
    markRead: async (listId) => (await port())?.requests.markRead(listId) ?? UNSENT,
    notices: async (listId) => {
      const p = await port();
      if (!p) return NO_ITEMS;
      return listId === undefined ? p.requests.notices() : p.requests.notices(listId);
    },
    hideNotices: async (listId, ids) =>
      (await port())?.requests.hideNotices(listId, ids) ?? UNSENT
  };
  /* `newId()` and `newKey()` answer before the chunk loads, as `lists.newId()` does. */
  const homebrew: HomebrewRepository = {
    newId: () => crypto.randomUUID(),
    newKey: () => keyFrom(crypto.getRandomValues(new Uint8Array(10))),
    load: async (known) => {
      const p = await port();
      if (!p) return NO_HOMEBREW;
      return known === undefined ? p.homebrew.load() : p.homebrew.load(known);
    },
    createBook: async (row) => (await port())?.homebrew.createBook(row) ?? UNSENT,
    updateBook: async (id, content, revision) =>
      (await port())?.homebrew.updateBook(id, content, revision) ?? UNSENT,
    removeBook: async (id) => (await port())?.homebrew.removeBook(id) ?? UNSENT,
    createItem: async (row) => (await port())?.homebrew.createItem(row) ?? UNSENT,
    updateItem: async (id, patch, revision) =>
      (await port())?.homebrew.updateItem(id, patch, revision) ?? UNSENT,
    setArt: async (id, art, onlyIfNone) =>
      (await port())?.homebrew.setArt(id, art, onlyIfNone) ?? UNSENT,
    uploadArt: async (name, blob) => (await port())?.homebrew.uploadArt(name, blob) ?? UNSENT,
    copyArt: async (img) => (await port())?.homebrew.copyArt(img) ?? { ok: false },
    removeItem: async (id) => (await port())?.homebrew.removeItem(id) ?? UNSENT,
    removeItems: async (ids) => (await port())?.homebrew.removeItems(ids) ?? UNSENT,
    createCard: async (row) => (await port())?.homebrew.createCard(row) ?? UNSENT,
    updateCard: async (id, patch, revision) =>
      (await port())?.homebrew.updateCard(id, patch, revision) ?? UNSENT,
    removeCard: async (id) => (await port())?.homebrew.removeCard(id) ?? UNSENT,
    import: async (rows) => (await port())?.homebrew.import(rows) ?? UNSENT,
    moveItems: async (items, bookId, section) =>
      (await port())?.homebrew.moveItems(items, bookId, section) ?? UNSENT
  };
  const prints: PrintSetRepository = {
    create: async (entries) => (await port())?.prints.create(entries) ?? UNSENT,
    read: async (id) => (await port())?.prints.read(id) ?? NO_ITEMS
  };
  const apps: AppRepository = {
    details: async (id) => (await port())?.apps.details(id) ?? NO_ITEMS,
    approve: async (id) => (await port())?.apps.approve(id) ?? NO_ITEMS,
    deny: async (id) => (await port())?.apps.deny(id) ?? NO_ITEMS,
    list: async () => (await port())?.apps.list() ?? NO_ITEMS,
    revoke: async (id) => (await port())?.apps.revoke(id) ?? false
  };
  const onLoadFailed = (fn: () => void): (() => void) => {
    failed.add(fn);
    return () => {
      failed.delete(fn);
    };
  };
  return { auth, prefs, lists, shares, events, requests, homebrew, prints, apps, onLoadFailed };
}
