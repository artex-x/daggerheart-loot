/* An in-memory `CloudPort` for the test build and for unit tests.
 *
 * Only `vite build --mode test` reaches this module (main.ts, a dynamic
 * import behind a build-time constant); `tools/no-fake-in-prod.mjs` proves
 * `dist/` never holds it by the marker below. docs/specs/COVERAGE.md,
 * "Test layers". */

import {
  entryOrder,
  type EntryPatch,
  type EntryRow,
  type LinkedRow,
  type ListOp,
  type ListPatch,
  type ListRow,
  type NewListRow,
  type ShareAudience,
  type SharedHeld,
  type SharedRow,
  type ShareRow,
  withSnapshots
} from '../lib/cloudLists.js';
import {
  bookProblems,
  canonJson,
  cardProblems,
  contentProblems,
  fnv1a128,
  isHomebrewKey,
  recordOf,
  type BookRow,
  type CardRow,
  type HomebrewRecord,
  type ItemRow
} from '../lib/homebrew.js';
import { appHost, newestFirst } from '../lib/apps.js';
import { isArtName, isOwnArt, newArtName, thumbOf } from '../lib/art.js';
import type { Prefs } from '../lib/prefs.js';
import type { Lang } from '../lib/types.js';
import { PRINT_SET_DAYS, PRINT_SET_ID, printEntriesValid } from '../lib/printSet.js';
import type { NoticeRow, RequestHead, RequestLine, ShortLine } from '../lib/requests.js';
import {
  SEED,
  uuid,
  type Seed,
  type SeedBook,
  type SeedCard,
  type SeedGrant,
  type SeedItem,
  type SeedList,
  type SeedUser
} from './fake-cloud-seed.js';
import type {
  AppRepository,
  AuthError,
  AuthPort,
  AuthRedirect,
  CloudPort,
  EventsPort,
  HomebrewImport,
  HomebrewMoved,
  HomebrewRepository,
  HomebrewSaved,
  Identity,
  ListOpResult,
  ListRepository,
  ListWrite,
  ListWrites,
  LiveStatus,
  PreferencesPort,
  PrintSetEntry,
  PrintSetMade,
  PrintSetRepository,
  RequestApplied,
  RequestRepository,
  RequestSent,
  Session,
  ShareMade,
  ShareRepository
} from './types.js';

/** What a unit test can make the fake answer; the browser build sets none. */
export interface FakeCloudOptions {
  /** `link()` refuses with this and changes nothing. */
  linkError?: AuthError;
  /** What `redirectResult()` answers, as though a redirect had come back. */
  returned?: AuthRedirect;
  /** Starts with no network: every read fails and every write answers `network`. */
  offline?: boolean;
  /** The count limits in place of the database defaults (50 lists, 100 entries, 20
   *  homebrew sources, 100 homebrew items, 100 homebrew cards, 10 pending requests per
   *  list, 100 lines per request, 1000 live print sets). */
  limits?: {
    lists?: number;
    entries?: number;
    books?: number;
    items?: number;
    cards?: number;
    pending?: number;
    lines?: number;
    printSets?: number;
  };
  /** Whether a subscribe joins (default `true`); `false` keeps every feed on the poll. */
  live?: boolean;
  /** Fills the signed-in user's homebrew to this many items with generated ones and sets
   *  the item limit to it: the test build's `?items=<n>`, the 300-item measure. */
  fillItems?: number;
  /** With `fillItems`: the first source gains this many generated sections (1-30), and the
   *  generated items of its first section take its sections round robin - the test
   *  build's `?sections=<n>`, a long section row. */
  fillSections?: number;
  /** With `fillItems`: this many generated named sources (1-20) made after the user's own,
   *  and the generated items with no source take them round robin - the test build's
   *  `?sources=<n>`, a long source row. */
  fillSources?: number;
  /** Fills the signed-in user's first list with catalog equipment (`q1`, `q2`, ...) it does
   *  not hold, up to this many entries, and raises the entry limit to it: the test build's
   *  `?entries=<n>`, a long list. */
  fillEntries?: number;
  /** The signed-in user's stored preferences take this language, so a language run of
   *  the browser suites draws that language (the test build's `?lang=`). A user with no
   *  stored preferences keeps none. */
  lang?: Lang;
  /** A read of this repository never answers (`stall`), or answers `{ ok: false }`
   *  (`fail`): the requests' lines, the linked homebrew items, the lists read whole
   *  (`rows`), one item by its id (`item`), the account's own items (`own`) and a print set
   *  (`print`). The test
   *  build's `?hold=lines:fail`, a loading or failed state that a golden can capture. */
  hold?: {
    lines?: HoldMode;
    items?: HoldMode;
    rows?: HoldMode;
    item?: HoldMode;
    own?: HoldMode;
    print?: HoldMode;
    /** The connected apps of the account page. */
    apps?: HoldMode;
    /** The consent page's read of a connection request. */
    connect?: HoldMode;
  };
  /** `off`: the project's OAuth server is off, so the account page draws no section and a
   *  connection request opens nothing (the test build's `?apps=off`); `refuse`: every
   *  answer to a request and every disconnect fails. */
  apps?: 'off' | 'refuse';
}

/** How `FakeCloudOptions.hold` holds a read. */
type HoldMode = 'stall' | 'fail';

/* The answer of a held read, or null for a read that is not held. */
function heldAnswer(mode: HoldMode | undefined): Promise<{ ok: false }> | null {
  if (mode === 'stall') return new Promise(() => undefined);
  if (mode === 'fail') return Promise.resolve({ ok: false });
  return null;
}

/** The fake, plus the test build's switches and counters, which are not part of
 *  `CloudPort`. */
export type FakeCloud = CloudPort & {
  setOffline(on: boolean): void;
  /** `true`: every `apply` call answers `fault`; a function: a call answers `fault` while
   *  any of its writes matches, as a write that alone fails the call; `false`: off. With
   *  `timeout`, the fault is a statement timeout (`timeout: true`). */
  setFault(match: boolean | ((op: ListOp) => boolean), how?: { timeout?: boolean }): void;
  /** The `apply` calls answered since the port was made, faulted ones included. */
  writeCount(): number;
  /** The writes inside the `apply` calls that were applied. */
  opCount(): number;
  /** Off: every joined topic reports `down` and no subscribe joins; on: the next one joins. */
  setLive(on: boolean): void;
  /** Edits any user's list as another device would, with its messages; false for an
   *  unknown list. */
  play(listId: string, patch: ListPatch): boolean;
  /** Edits one entry of any user's list as another device would, with its messages;
   *  false for an unknown list or key. */
  playEntry(listId: string, itemKey: string, patch: EntryPatch): boolean;
  /** Removes one entry of any user's list as another device would, with its messages;
   *  false for an unknown list or key. */
  playRemove(listId: string, itemKey: string): boolean;
  /** Sends a purchase request as another reader of the link would, with its message;
   *  answers the new request's id, or null when the send rules refuse it. */
  request(token: string, lines: { item: string; qty: number }[]): string | null;
  /** Applies (taking what is there) or declines any user's pending request as the owner's
   *  other device would, with its messages; false for an unknown or decided request. */
  decide(id: string, verdict: 'applied' | 'declined'): boolean;
  /** `decide` on the newest pending request sent through the link `token`; false when it
   *  has none. */
  decideNewest(token: string, verdict: 'applied' | 'declined'): boolean;
  /** A port of the same world signed in as `user`, or signed out without one: what one
   *  account writes another reads, as on the real project. */
  as(user?: string): CloudPort;
  /** Signs `user` in on this port, as `auth.signIn` signs the seed's default user in; throws
   *  for an unknown user, as `as` does. */
  signInAs(user: string): void;
  /** The HTTP status of a picture file's public address: 200 while the bucket holds it,
   *  else 400, as Storage answers a missing object. */
  artStatus(name: string): number;
};

/** The string the production-bundle guard looks for; renaming it without the
 *  guard makes the guard fail, not pass. */
const MARKER = 'dhloot-fake-cloud';

declare global {
  interface Window {
    __dhlootFake?: FakeCloud & { marker: string };
  }
}

function copyUser(u: SeedUser): SeedUser {
  return { ...u, identities: u.identities.map((i) => ({ ...i })) };
}

const copyPrefs = (p: Prefs): Prefs => ({ ...p });

/** A list as the fake holds it: the row without its entries, and the entries. */
interface Held {
  row: Omit<ListRow, 'list_entries'>;
  entries: EntryRow[];
}

const iso = (ms: number): string => new Date(ms).toISOString();

function seedLists(lists: readonly SeedList[], boot: number): Held[] {
  return lists.map((l) => ({
    row: {
      id: l.id,
      name: l.name,
      money_mode: l.money ?? 'bag',
      player_note: l.note ?? '',
      gm_note: l.hnote ?? '',
      created_at: iso(boot - l.createdAgoMs),
      updated_at: iso(boot - l.editedAgoMs),
      revision: 1
    },
    entries: l.entries.map((e) => ({
      id: e.id,
      item_key: e.itemKey,
      source: e.source ?? 'official',
      hb_item: e.hbItem ?? null,
      position: e.position,
      quantity: e.qty ?? 1,
      price_coins: e.gold ?? null,
      player_note: e.note ?? '',
      gm_note: e.hnote ?? '',
      ...(e.gmOnly ? { gm_only: true } : {})
    }))
  }));
}

/* The catalog holds this many `q<n>` records; `fillList` stops there. */
const CATALOG_EQ = 381;

function fillList(list: Held, count: number): void {
  const has = new Set(list.entries.map((e) => e.item_key));
  let position = Math.max(-1, ...list.entries.map((e) => e.position));
  for (let n = 1; n <= CATALOG_EQ && list.entries.length < count; n++) {
    const key = `q${String(n)}`;
    if (has.has(key)) continue;
    list.entries.push({
      id: uuid(20000 + n),
      item_key: key,
      source: 'official',
      hb_item: null,
      position: ++position,
      quantity: 1,
      price_coins: null,
      player_note: '',
      gm_note: ''
    });
  }
}

/** An account's homebrew as the fake holds it. */
interface HeldHomebrew {
  books: BookRow[];
  items: ItemRow[];
  cards: CardRow[];
}

function seedHomebrew(
  h: { books: readonly SeedBook[]; items: readonly SeedItem[]; cards: readonly SeedCard[] },
  boot: number
): HeldHomebrew {
  return {
    books: h.books.map((b) => ({
      id: b.id,
      key: b.key,
      content: structuredClone(b.content),
      revision: 1,
      created_at: iso(boot - b.createdAgoMs),
      updated_at: iso(boot - b.editedAgoMs)
    })),
    items: h.items.map((i) => ({
      id: i.id,
      key: i.key,
      book_id: i.bookId ?? null,
      content: structuredClone(i.content),
      art: i.art ?? null,
      revision: 1,
      created_at: iso(boot - i.createdAgoMs),
      updated_at: iso(boot - i.editedAgoMs)
    })),
    cards: h.cards.map((c) => ({
      id: c.id,
      key: c.key,
      kind: c.kind,
      book_id: c.bookId ?? null,
      content: structuredClone(c.content),
      revision: 1,
      created_at: iso(boot - c.createdAgoMs),
      updated_at: iso(boot - c.editedAgoMs)
    }))
  };
}

const BASE32 = 'abcdefghijklmnopqrstuvwxyz234567';

/* Catalog pictures for the generated items: the 300-item measure draws a picture per row. */
const FILL_ART = ['ci1.webp', 'ci2.webp', 'w1.webp'];

/* Generated items «Предмет 001» ... after the seeded ones: when the user holds a source,
   every third in its first source with no section, every third in that source's first
   section, the rest with no source. With `sections`, the first source gains «Раздел NN»
   after its own, and the items of its first section take the first section and the new
   ones round robin. With `sources`, «Источник NN» are made after the user's own, and the
   items that would have no source take them round robin. The texts hold no digit, so a
   digit query matches names only. */
function fillHomebrew(
  h: HeldHomebrew,
  to: number,
  boot: number,
  sections = 0,
  sources = 0
): void {
  const first = [...h.books].sort((a, b) => a.created_at.localeCompare(b.created_at))[0];
  const madeSources = sources >= 1 && sources <= 20 ? sources : 0;
  const newBooks = Array.from({ length: madeSources }, (_, i) => {
    let tail = '';
    for (let v = i, k = 0; k < 12; k++, v = Math.floor(v / 32))
      tail = BASE32.charAt(v % 32) + tail;
    const num = String(i + 1).padStart(2, '0');
    const at = iso(boot - (madeSources - i) * 60_000);
    return {
      id: uuid(25000 + i),
      key: 'hb_srcs' + tail,
      content: { ru: 'Источник ' + num, en: 'Source ' + num },
      revision: 1,
      created_at: at,
      updated_at: at
    };
  });
  h.books.push(...newBooks);
  let sourceTurn = 0;
  const made = first && sections >= 1 && sections <= 30 ? sections : 0;
  const added = Array.from({ length: made }, (_, i) => {
    let tail = '';
    for (let v = i, k = 0; k < 12; k++, v = Math.floor(v / 32))
      tail = BASE32.charAt(v % 32) + tail;
    const num = String(i + 1).padStart(2, '0');
    return { key: 'hb_sect' + tail, ru: 'Раздел ' + num, en: 'Section ' + num };
  });
  if (first && added.length) {
    first.content = {
      ...first.content,
      sections: [...(first.content.sections ?? []), ...added]
    };
  }
  const own = first?.content.sections?.[0]?.key;
  const ring = own ? [own, ...added.map((a) => a.key)] : [];
  let turn = 0;
  const n = to - h.items.length;
  for (let i = 0; i < n; i++) {
    let tail = '';
    for (let v = i, k = 0; k < 12; k++, v = Math.floor(v / 32))
      tail = BASE32.charAt(v % 32) + tail;
    const num = String(i + 1).padStart(3, '0');
    const place = first ? i % 3 : 2;
    const at = iso(boot - (n - i) * 3_600_000);
    h.items.push({
      id: uuid(20000 + i),
      key: 'hb_fill' + tail,
      book_id:
        place < 2 && first
          ? first.id
          : newBooks.length
            ? (newBooks[sourceTurn++ % newBooks.length]?.id ?? null)
            : null,
      content: {
        kind: 'item',
        ru: 'Предмет ' + num,
        en: 'Item ' + num,
        rud: 'Сгенерированный предмет для замера.',
        ende: 'A generated item for the measure.',
        ...(place === 1 && ring.length ? { section: ring[turn++ % ring.length] } : {})
      },
      art: FILL_ART[i % FILL_ART.length] ?? null,
      revision: 1,
      created_at: at,
      updated_at: at
    });
  }
}

const ID = /^[A-Za-z0-9_-]{1,64}$/;
const whole = (v: unknown, lo: number, hi: number): boolean =>
  typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;

/** A share as the fake holds it: the row, its list and its live topic's key. */
interface HeldShare extends ShareRow {
  listId: string;
  topic_key: string;
}

/** The tab id the fake's writes carry; another device's are `other-device`. */
const TAB = 'fake-tab';
const SHARE_TOPIC = /^share:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

interface Subscriber {
  topic: string;
  on: { message(event: string, payload: unknown): void; status(s: LiveStatus): void };
  joined: boolean;
}

/** A print set as `print_sets` holds it; `text` is the entries as jsonb prints them, the
 *  digest and the byte bound in one. */
interface HeldPrintSet {
  owner: string;
  entries: PrintSetEntry[];
  text: string;
  openedAt: number;
}

const DAY_MS = 86_400_000;

/* The entries as jsonb prints them: each entry's keys in the order h, k, q. */
function printText(entries: readonly PrintSetEntry[]): string {
  const one = (e: PrintSetEntry): string => {
    const o = e as { h?: string; k?: string; q?: number };
    const parts: string[] = [];
    if (o.h !== undefined) parts.push('"h": ' + JSON.stringify(o.h));
    if (o.k !== undefined) parts.push('"k": ' + JSON.stringify(o.k));
    if (o.q !== undefined) parts.push('"q": ' + String(o.q));
    return '{' + parts.join(', ') + '}';
  };
  return '[' + entries.map(one).join(', ') + ']';
}

const OK: Extract<ListWrite, { ok: true }> = { ok: true };
const NETWORK: Extract<ListWrite, { error: 'network' }> = { ok: false, error: 'network' };
const REFUSED: Extract<ListWrite, { error: 'refused' }> = { ok: false, error: 'refused' };
const ART_GONE: Extract<ListWrite, { error: 'refused' }> = {
  ok: false,
  error: 'refused',
  reason: 'artGone'
};
const ART_FILE = /^[pt]\/[0-9a-f]{32}\.(webp|jpg)$/;
/* `P0002` in `apply_list_writes`: the row is deleted or not the caller's. */
const GONE: ListOpResult = { ok: false, error: 'gone' };
const FAULT: ListWrites = { ok: false, error: 'fault' };
const TIMED_OUT: ListWrites = { ok: false, error: 'fault', timeout: true };
/* `apply_list_writes` refuses one `create` or `add` of more than this many entries
   (`22023`) inside the write's own subtransaction: the other writes apply. */
const OP_ENTRIES_MAX = 5000;
const limited = (key: string, value: number): Extract<ListWrite, { error: 'limit' }> => ({
  ok: false,
  error: 'limit',
  key,
  value
});

/* `import_lists` refuses a call of more lists (22023), whatever the account's limit. */
const IMPORT_LISTS_MAX = 1000;
/* `import_homebrew`'s and `move_homebrew_items`' bounds per call (22023). */
const IMPORT_BOOKS_MAX = 100;
const IMPORT_CARDS_MAX = 1000;
const IMPORT_ITEMS_MAX = 1000;
const MOVE_ITEMS_MAX = 1000;
const SECTIONS_MAX = 30;

/* `create_purchase_request`'s bounds: its constants and the `limit_defaults` rows. A
   request expires 30 days after it is sent, or an hour after its first read. */
const HOUR_MS = 3_600_000;
const SEND_TTL_MS = 30 * 24 * HOUR_MS;
const RATE_MS = 60_000;
const RATE_MAX = 5;

/** A change-log row as the fake holds it; times in ms. */
interface HeldNotice {
  id: string;
  listId: string;
  itemKey: string;
  hid: string | null;
  kind: 'changed' | 'deleted';
  name: { en: string; ru: string };
  createdAt: number;
  readAt: number | null;
}

/* PostgREST's row cap (`max_rows`): a read of every list's notices answers this many. */
const READ_PAGE = 1000;
/* The real port's `CHANGED_ROWS_MAX`: a re-read with more changed rows reads them all. */
const CHANGED_ROWS_MAX = 50;

/** A purchase request as the fake holds it. */
interface HeldRequest {
  id: string;
  listId: string;
  shareId: string;
  audience: ShareAudience;
  status: 'pending' | 'applied' | 'declined';
  createdAt: number;
  expiresAt: number;
  readAt: number | null;
  lines: RequestLine[];
}

/* The lines `create_purchase_request` takes: an array of `{ item, qty }` with no item
   twice; other keys are ignored. */
function linesOk(lines: unknown): lines is { item: string; qty: number }[] {
  if (!Array.isArray(lines) || !lines.length) return false;
  const seen = new Set<string>();
  for (const l of lines as unknown[]) {
    if (!l || typeof l !== 'object' || Array.isArray(l)) return false;
    const { item, qty } = l as Record<string, unknown>;
    if (typeof item !== 'string' || !ID.test(item) || !whole(qty, 1, 99)) return false;
    if (seen.has(item)) return false;
    seen.add(item);
  }
  return true;
}

export function fakeCloud(seed: Seed, as?: string, options: FakeCloudOptions = {}): FakeCloud {
  const users = new Map<string, SeedUser>(
    Object.entries(seed.users).map(([k, u]) => [k, copyUser(u)])
  );
  /* Each port keeps its own rows, so a save never reaches the seed or
     another port. */
  const rows = new Map<string, Prefs>(
    Object.entries(seed.users).flatMap(([k, u]): [string, Prefs][] =>
      u.prefs ? [[k, copyPrefs(u.prefs)]] : []
    )
  );
  const stored = as === undefined ? undefined : rows.get(as);
  if (as !== undefined && stored && options.lang) {
    rows.set(as, { ...stored, lang: options.lang });
  }
  if (as !== undefined && !users.has(as)) {
    throw new Error('fake cloud: unknown user "' + as + '"');
  }
  let current: string | null = as ?? null;
  /* Ids a link hands out, clear of the seed's own. */
  let next = 100;
  /* The seed's times are offsets back from here, so "edited N ago" reads
     the same on every run. */
  const boot = Date.now();
  const lists = new Map<string, Held[]>(
    Object.entries(seed.lists).map(([k, l]): [string, Held[]] => [k, seedLists(l, boot)])
  );
  const homebrewHeld = new Map<string, HeldHomebrew>(
    Object.entries(seed.homebrew).map(([k, h]): [string, HeldHomebrew] => [
      k,
      seedHomebrew(h, boot)
    ])
  );
  const filled = as === undefined ? undefined : homebrewHeld.get(as);
  if (options.fillItems !== undefined && filled) {
    fillHomebrew(filled, options.fillItems, boot, options.fillSections, options.fillSources);
  }
  const long = as === undefined ? undefined : lists.get(as)?.[0];
  if (options.fillEntries !== undefined && long) fillList(long, options.fillEntries);
  /* A seeded homebrew entry with no item id links its owner's item of the key. */
  for (const [k, all] of lists) {
    for (const h of all) {
      for (const e of h.entries) {
        if (e.source !== 'homebrew' || e.hb_item !== null) continue;
        e.hb_item = homebrewHeld.get(k)?.items.find((i) => i.key === e.item_key)?.id ?? null;
      }
    }
  }
  let offline = options.offline ?? false;
  /* The purchase requests of every user's lists. */
  let purchases: HeldRequest[] = [];
  /* The change log of every user's lists. */
  let notices: HeldNotice[] = seed.notices.map((n) => ({
    id: n.id,
    listId: n.listId,
    itemKey: n.itemKey,
    hid: n.hid,
    kind: n.kind,
    name: { ...n.name },
    createdAt: boot - n.createdAgoMs,
    readAt: null
  }));
  let noticed = 0;
  /* `newId()` answers `uuid(5000)` first, so a golden's address is the same
     on every run. */
  let made = 5000;
  let lastStamp = 0;
  const maxLists = options.limits?.lists ?? 50;
  const maxEntries = Math.max(options.limits?.entries ?? 100, options.fillEntries ?? 0);
  const maxBooks = options.limits?.books ?? 20;
  const maxItems = options.fillItems ?? options.limits?.items ?? 100;
  const maxCards = options.limits?.cards ?? 100;
  const maxPending = options.limits?.pending ?? 10;
  const maxLines = options.limits?.lines ?? 100;
  const maxPrintSets = options.limits?.printSets ?? 1000;
  /* Every account's print sets by id, as `print_sets` holds them. */
  const printSets = new Map<string, HeldPrintSet>(
    seed.printSets.map((p): [string, HeldPrintSet] => [
      p.id,
      {
        owner: p.owner,
        entries: p.entries.map((e) => ({ ...e })),
        text: printText(p.entries),
        openedAt: boot - p.openedAgoMs
      }
    ])
  );
  let printed = 0;
  const listeners = new Set<(s: Session | null) => void>();

  const user = (): SeedUser | null => (current === null ? null : (users.get(current) ?? null));
  const sessionOf = (u: SeedUser | null): Session | null => {
    const first = u?.identities[0];
    return u && first ? { userId: u.id, email: u.email, provider: first.provider } : null;
  };
  const notify = (): void => {
    const s = sessionOf(user());
    for (const fn of listeners) fn(s);
  };

  const auth: AuthPort = {
    session: () => Promise.resolve(sessionOf(user())),
    identities: () =>
      Promise.resolve((user()?.identities ?? []).map((i): Identity => ({ ...i }))),
    signIn() {
      current = seed.defaultUser;
      notify();
      return Promise.resolve({ ok: true });
    },
    link(provider) {
      const u = user();
      if (!u) return Promise.resolve({ ok: false, error: 'failed' });
      if (options.linkError) return Promise.resolve({ ok: false, error: options.linkError });
      u.identities.push({ id: uuid(next++), provider, email: u.email });
      notify();
      return Promise.resolve({ ok: true });
    },
    unlink(identityId) {
      const u = user();
      const at = u ? u.identities.findIndex((i) => i.id === identityId) : -1;
      if (!u || at < 0) return Promise.resolve({ ok: false, error: 'failed' });
      if (u.identities.length === 1)
        return Promise.resolve({ ok: false, error: 'lastIdentity' });
      u.identities.splice(at, 1);
      notify();
      return Promise.resolve({ ok: true });
    },
    signOut() {
      current = null;
      notify();
      return Promise.resolve({ ok: true });
    },
    deleteAccount() {
      if (current === null) return Promise.resolve({ ok: false, error: 'failed' });
      const gone = new Set((lists.get(current) ?? []).map((h) => h.row.id));
      purchases = purchases.filter((r) => !gone.has(r.listId));
      notices = notices.filter((n) => !gone.has(n.listId));
      const held = homebrewHeld.get(current)?.items ?? [];
      const items = held.map((i) => i.id);
      noticeLinks(items, 'deleted');
      users.delete(current);
      rows.delete(current);
      lists.delete(current);
      homebrewHeld.delete(current);
      for (const [id, p] of printSets) if (p.owner === current) printSets.delete(id);
      grants.delete(current);
      unlink(items);
      releaseArt(held.map((i) => i.art));
      current = null;
      notify();
      return Promise.resolve({ ok: true });
    },
    onChange(fn) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    redirectResult: () => Promise.resolve(options.returned ?? null)
  };

  const prefs: PreferencesPort = {
    load() {
      if (current === null) return Promise.resolve({ ok: false });
      const row = rows.get(current);
      return Promise.resolve({ ok: true, prefs: row ? copyPrefs(row) : null });
    },
    save(p) {
      if (current === null) return Promise.resolve(false);
      rows.set(current, copyPrefs(p));
      return Promise.resolve(true);
    }
  };
  /* The owner's lists; row level security keeps a signed-out call away
     from every list. */
  const own = (): Held[] | null => {
    if (current === null) return null;
    let mine = lists.get(current);
    if (!mine) lists.set(current, (mine = []));
    return mine;
  };
  /* Strictly later than the last write, so two writes in one millisecond
     still read as two edits. */
  const stamp = (): string => {
    lastStamp = Math.max(Date.now(), lastStamp + 1);
    return iso(lastStamp);
  };
  /* A change of the list or an entry, as `lists_before_update` sees it. */
  const touch = (h: Held): void => {
    h.row.updated_at = stamp();
    h.row.revision++;
  };
  /* Any account's item by its id, with its owner (a seed user). */
  const itemById = (hid: string): { owner: string; item: ItemRow } | undefined => {
    for (const [owner, held] of homebrewHeld) {
      const item = held.items.find((i) => i.id === hid);
      if (item) return { owner, item };
    }
    return undefined;
  };
  /* The trigger and the checks of `list_entries` (`list_entries_hb_key`): a homebrew entry
     sent by key links the item of that key its list's owner (`owner`, a seed user) holds;
     a linked entry takes its item's key; an unknown key or item, or a previous bundle's
     snapshot, is refused (null). */
  const linkOf = (e: EntryRow, owner: string | null): EntryRow | null => {
    const stale = (e as { snapshot?: unknown }).snapshot;
    if (stale !== undefined && stale !== null) return null;
    if (e.source === 'official' && e.hb_item === null) return e;
    if (e.hb_item === null) {
      const held = owner === null ? undefined : homebrewHeld.get(owner);
      const item = held?.items.find((i) => i.key === e.item_key);
      return item ? { ...e, hb_item: item.id } : null;
    }
    const found = itemById(e.hb_item);
    return found ? { ...e, item_key: found.item.key, source: 'homebrew' } : null;
  };
  /* One list's new entries: an id already there is skipped; a record already
     in the list, an entry the checks refuse or the entry limit refuses the whole
     call. Every caller writes the current user's own lists. */
  const insertEntries = (h: Held, entries: EntryRow[]): ListOpResult => {
    const fresh = entries.filter((e) => !h.entries.some((x) => x.id === e.id));
    if (!fresh.length) return OK;
    const keys = new Set(h.entries.map((e) => e.item_key));
    const linked: EntryRow[] = [];
    for (const e of fresh) {
      const l = linkOf(e, current);
      if (!l || keys.has(l.item_key)) return REFUSED;
      keys.add(l.item_key);
      linked.push(l);
    }
    if (h.entries.length + fresh.length > maxEntries) {
      return limited('entries_per_list', maxEntries);
    }
    h.entries.push(...linked.map((e) => ({ ...e })));
    touch(h);
    return OK;
  };
  /* Every share write goes through here: offline and signed out answer
     `network`, as the real port reads a lapsed session. */
  const write = (run: (mine: Held[]) => ListWrite): Promise<ListWrite> => {
    const mine = offline ? null : own();
    return Promise.resolve(mine ? run(mine) : NETWORK);
  };
  const find = (mine: Held[], id: string): Held | undefined =>
    mine.find((h) => h.row.id === id);
  /* Any user's list: a share link opens every user's list. */
  const anyList = (id: string): Held | undefined => {
    for (const all of lists.values()) {
      const h = find(all, id);
      if (h) return h;
    }
    return undefined;
  };

  /* The seed's shares, made at boot; a new one is `uuid(3000 + n)` with the
     token `share-token-<n>`, so a golden reads the same on every run. A new
     share's topic key is `uuid(4100 + n)`, clear of every other range. */
  let shareRows: HeldShare[] = seed.shares.map((sh) => ({
    id: sh.id,
    listId: sh.listId,
    audience: sh.audience,
    token: sh.token,
    created_at: iso(boot),
    revoked_at: null,
    topic_key: sh.topicKey
  }));

  /* Realtime: the joined topics, and what the broadcast triggers send. */
  let live = options.live ?? true;
  const subscribers = new Set<Subscriber>();
  let messages = 0;
  const send = (topic: string, event: string, payload: Record<string, unknown>): void => {
    const id = String(++messages);
    queueMicrotask(() => {
      for (const sub of [...subscribers]) {
        if (sub.joined && sub.topic === topic) sub.on.message(event, { ...payload, id });
      }
    });
  };
  const userIdOf = (h: Held): string | null => {
    for (const [k, all] of lists) if (all.includes(h)) return users.get(k)?.id ?? null;
    return null;
  };
  /* The bucket homebrew-art by name, with each file's owner (a seed user); an item names
     only its owner's files (`homebrew_items_art_owned`). */
  const artFiles = new Map<string, { owner: string; blob: Blob }>();
  const artOk = (owner: string, art: string | null | undefined): boolean => {
    if (art === null || art === undefined) return true;
    if (!isArtName(art)) return false;
    if (!isOwnArt(art)) return true;
    return [art, thumbOf(art)].every((n) => artFiles.get(n)?.owner === owner);
  };
  /* `homebrew_items_art_release`: a file no item names any more goes at once. */
  const releaseArt = (names: readonly (string | null | undefined)[]): void => {
    for (const name of names) {
      if (!name || !isOwnArt(name)) continue;
      const named = [...homebrewHeld.values()].some((h) => h.items.some((i) => i.art === name));
      if (named) continue;
      artFiles.delete(name);
      artFiles.delete(thumbOf(name));
    }
  };
  /* An answer row's picture beside the item, absent for none. */
  const imgOf = (hid: string): { img?: string } => {
    const art = itemById(hid)?.item.art;
    return art ? { img: art } : {};
  };
  /* Any account's item as `homebrew_item_record` writes it, with its owner's source and
     cards; null for an id no item has. */
  const recordById = (hid: string): HomebrewRecord | null => {
    const found = itemById(hid);
    const held = found ? homebrewHeld.get(found.owner) : undefined;
    if (!found || !held) return null;
    const book = held.books.find((b) => b.id === found.item.book_id);
    return recordOf(
      found.item.key,
      found.item.content,
      book ? { ...book.content, key: book.key } : null,
      held.cards.map((c) => ({ ...c.content, key: c.key, kind: c.kind }))
    );
  };
  /* `get_homebrew_item`: the record, `mine`, a revision that moves with the record or a
     related item, the owner's related items (the six rules, by lowercased name then key, at
     most 1000) and the latest edit of the item, its source and its named cards; null for an
     id no item has. */
  const itemAnswer = (hid: string): Record<string, unknown> | null => {
    const found = itemById(hid);
    const held = found ? homebrewHeld.get(found.owner) : undefined;
    const item = recordById(hid);
    if (!found || !held || !item) return null;
    const v = found.item;
    const named = (c: { en?: string; ru?: string }): { en: string; ru: string } => ({
      en: c.en || c.ru || '',
      ru: c.ru || c.en || ''
    });
    const related = held.items
      .filter((i) => {
        if (i.id === v.id) return false;
        const a = v.content;
        const b = i.content;
        return (
          !!a.craft?.includes(i.key) ||
          !!a.craft_from?.includes(i.key) ||
          !!b.craft?.includes(v.key) ||
          !!b.craft_from?.includes(v.key) ||
          (a.set !== undefined && a.set === b.set) ||
          (a.eq?.line !== undefined && a.eq.line === b.eq?.line)
        );
      })
      .map((i) => {
        const c = i.content;
        const o: Record<string, unknown> = { hid: i.id, key: i.key, kind: c.kind, ...named(c) };
        if (c.tier !== undefined) o['tier'] = c.tier;
        if (c.eq) {
          o['eq'] = {
            t: c.eq.t,
            ...(c.eq.tier === undefined ? {} : { tier: c.eq.tier }),
            ...(c.eq.line === undefined ? {} : { line: c.eq.line })
          };
        }
        if (c.set !== undefined) o['set'] = c.set;
        if (c.craft) o['craft'] = [...c.craft];
        if (c.craft_from) o['craft_from'] = [...c.craft_from];
        return { o, name: named(c).en.toLowerCase(), key: i.key };
      })
      .sort((a, b) =>
        a.name < b.name ? -1 : a.name > b.name ? 1 : a.key < b.key ? -1 : a.key > b.key ? 1 : 0
      )
      .slice(0, 1000)
      .map((r) => r.o);
    const book = held.books.find((b) => b.id === v.book_id);
    const cards = held.cards.filter((c) =>
      c.kind === 'set' ? c.key === v.content.set : !!v.content.refs?.includes(c.key)
    );
    const updated = [v.updated_at, book?.updated_at, ...cards.map((c) => c.updated_at)]
      .filter((x): x is string => x !== undefined)
      .sort()
      .at(-1);
    return {
      hid,
      mine: current !== null && found.owner === current,
      revision: canonJson({ item, related, ...imgOf(hid) }),
      item,
      related,
      updated_at: updated,
      ...imgOf(hid)
    };
  };
  const activeShares = (listId: string): HeldShare[] =>
    shareRows.filter((sh) => sh.listId === listId && sh.revoked_at === null);
  /* Every list's revision, owner and active shares before a write. */
  interface Before {
    revision: number;
    owner: string | null;
    shares: HeldShare[];
  }
  const before = (): Map<string, Before> => {
    const all = new Map<string, Before>();
    for (const mine of lists.values()) {
      for (const h of mine) {
        all.set(h.row.id, {
          revision: h.row.revision,
          owner: userIdOf(h),
          shares: activeShares(h.row.id)
        });
      }
    }
    return all;
  };
  /* One owner message per changed list and one per active share, as the
     deferred trigger sends at commit; a list gone sends `null`. */
  const announce = (was: Map<string, Before>, by: string): void => {
    const seen = new Set<string>();
    for (const mine of lists.values()) {
      for (const h of mine) {
        seen.add(h.row.id);
        if (was.get(h.row.id)?.revision === h.row.revision) continue;
        const owner = userIdOf(h);
        if (owner)
          send('owner:' + owner, 'list', { list: h.row.id, revision: h.row.revision, by });
        for (const sh of activeShares(h.row.id)) {
          send('share:' + sh.topic_key, 'revision', { revision: h.row.revision });
        }
      }
    }
    for (const [id, b] of was) {
      if (seen.has(id)) continue;
      if (b.owner) send('owner:' + b.owner, 'list', { list: id, revision: null, by });
      for (const sh of b.shares) send('share:' + sh.topic_key, 'revision', { revision: null });
    }
  };
  const events: EventsPort = {
    tab: TAB,
    subscribe(topic, on) {
      const sub: Subscriber = { topic, on, joined: false };
      subscribers.add(sub);
      const mine = sessionOf(user());
      const allowed =
        SHARE_TOPIC.test(topic) || (mine !== null && topic === 'owner:' + mine.userId);
      queueMicrotask(() => {
        if (!subscribers.has(sub)) return;
        if (live && allowed && !offline) {
          sub.joined = true;
          on.status('live');
        } else {
          subscribers.delete(sub);
          on.status('down');
        }
      });
      return () => {
        subscribers.delete(sub);
      };
    }
  };
  /* The `apply` calls answered and the writes applied, and the fault switch. */
  let requests = 0;
  let applied = 0;
  let fault: boolean | ((op: ListOp) => boolean) = false;
  let faultTimeout = false;

  /* One write of `apply_list_writes`, as the function applies it: a refused
     write changes nothing, a refused create leaves no list. */
  const createList = (mine: Held[], list: NewListRow, entries: EntryRow[]): ListOpResult => {
    const h = find(mine, list.id);
    if (h) return insertEntries(h, entries);
    if ([...lists.values()].some((all) => find(all, list.id))) return REFUSED;
    if (mine.length >= maxLists) return limited('lists_per_owner', maxLists);
    const at = stamp();
    const made: Held = {
      row: { ...list, created_at: at, updated_at: at, revision: 1 },
      entries: []
    };
    const r = insertEntries(made, entries);
    if (r.ok) mine.push(made);
    return r;
  };
  const updateList = (mine: Held[], id: string, patch: ListPatch): ListOpResult => {
    if (!Object.keys(patch).length) return OK;
    const h = find(mine, id);
    if (!h) return GONE;
    h.row = { ...h.row, ...patch };
    touch(h);
    return OK;
  };
  const updateEntry = (mine: Held[], entryId: string, patch: EntryPatch): ListOpResult => {
    if (!Object.keys(patch).length) return OK;
    for (const h of mine) {
      const at = h.entries.findIndex((e) => e.id === entryId);
      if (at < 0) continue;
      h.entries[at] = { ...(h.entries[at] as EntryRow), ...patch };
      touch(h);
      return OK;
    }
    return GONE;
  };
  const removeEntries = (mine: Held[], entryIds: readonly string[]): ListOpResult => {
    for (const h of mine) {
      const kept = h.entries.filter((e) => !entryIds.includes(e.id));
      if (kept.length === h.entries.length) continue;
      h.entries = kept;
      touch(h);
    }
    return OK;
  };
  const reorder = (mine: Held[], listId: string, entryIds: readonly string[]): ListOpResult => {
    const h = find(mine, listId);
    if (!h) return GONE;
    // reorder_list's rule: the given entries first, a repeated id once;
    // the entries not given follow in their (position, id) order.
    const have = new Set(h.entries.map((e) => e.id));
    const given = [...new Set(entryIds)].filter((id) => have.has(id));
    const rest = h.entries
      .filter((e) => !given.includes(e.id))
      .sort((x, y) => x.position - y.position || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0))
      .map((e) => e.id);
    const order = [...given, ...rest];
    h.entries = h.entries.map((e) => ({ ...e, position: order.indexOf(e.id) }));
    touch(h);
    return OK;
  };
  const relink = (mine: Held[], entryId: string, hid: string): ListOpResult => {
    for (const h of mine) {
      const at = h.entries.findIndex((e) => e.id === entryId);
      const e = h.entries[at];
      if (!e) continue;
      const found = itemById(hid);
      if (!found) return REFUSED;
      if (h.entries.some((x, i) => i !== at && x.item_key === found.item.key)) return REFUSED;
      h.entries[at] = { ...e, item_key: found.item.key, source: 'homebrew', hb_item: hid };
      touch(h);
      return OK;
    }
    return GONE;
  };
  const removeList = (mine: Held[], id: string): ListOpResult => {
    const at = mine.findIndex((h) => h.row.id === id);
    if (at >= 0) {
      mine.splice(at, 1);
      shareRows = shareRows.filter((sh) => sh.listId !== id);
      purchases = purchases.filter((r) => r.listId !== id);
      notices = notices.filter((n) => n.listId !== id);
    }
    return OK;
  };
  const applyOne = (mine: Held[], op: ListOp): ListOpResult => {
    if ((op.op === 'create' || op.op === 'add') && op.entries.length > OP_ENTRIES_MAX) {
      return REFUSED;
    }
    switch (op.op) {
      case 'create':
        return createList(mine, op.list, op.entries);
      case 'update':
        return updateList(mine, op.id, op.patch);
      case 'remove':
        return removeList(mine, op.id);
      case 'add': {
        const h = find(mine, op.list_id);
        return h ? insertEntries(h, op.entries) : GONE;
      }
      case 'update_entry':
        return updateEntry(mine, op.id, op.patch);
      case 'remove_entries':
        return removeEntries(mine, op.ids);
      case 'reorder':
        return reorder(mine, op.list_id, op.ids);
      case 'relink':
        return relink(mine, op.id, op.hb_item);
    }
  };

  const listRepo: ListRepository = {
    newId: () => uuid(made++),
    /* With `known`, a list at the revision held answers in `kept`; an id the owner does not
       hold is ignored, so it reads as gone. */
    list(known) {
      const mine = own();
      if (offline || !mine) return Promise.resolve({ ok: false });
      const held = known && Object.keys(known).length ? known : null;
      const kept = held ? mine.filter((h) => held[h.row.id] === h.row.revision) : [];
      return Promise.resolve({
        ok: true,
        lists: mine
          .filter((h) => !kept.includes(h))
          .map((h) => ({
            ...h.row,
            list_entries: h.entries
              .map(({ id, item_key, source, hb_item, position }) => ({
                id,
                item_key,
                source,
                hb_item,
                position
              }))
              .sort(entryOrder)
          })),
        ...(held ? { kept: kept.map((h) => h.row.id) } : {}),
        listLimit: maxLists,
        entryLimit: maxEntries
      });
    },
    /* The owner's named lists whole, in the fake's own order; another user's id answers
       nothing. */
    rows(ids) {
      const held = heldAnswer(options.hold?.rows);
      if (held) return held;
      const mine = offline ? null : own();
      if (!mine) return Promise.resolve({ ok: false });
      return Promise.resolve({
        ok: true,
        lists: mine
          .filter((h) => ids.includes(h.row.id))
          .map((h) => ({
            ...h.row,
            list_entries: h.entries.map((e) => ({ ...e })).sort(entryOrder)
          }))
      });
    },
    apply(ops) {
      /* The real port makes no call for no writes, offline or signed out too. */
      if (!ops.length) return Promise.resolve({ ok: true, results: [] });
      const mine = offline ? null : own();
      if (!mine) return Promise.resolve(NETWORK);
      requests++;
      if (fault === true || (fault && ops.some(fault))) {
        return Promise.resolve(faultTimeout ? TIMED_OUT : FAULT);
      }
      applied += ops.length;
      const was = before();
      const results = ops.map((op) => applyOne(mine, op));
      announce(was, TAB);
      return Promise.resolve({ ok: true, results });
    },
    /* `import_lists`: each row as a create, on a copy of the owner's lists that replaces
       them only when every row landed - one transaction, every list or none. */
    import(rows) {
      const mine = offline ? null : own();
      if (!mine) return Promise.resolve(NETWORK);
      if (rows.length > IMPORT_LISTS_MAX || rows.some((r) => r.entries.length > 5000)) {
        return Promise.resolve(REFUSED);
      }
      const copy = mine.map((h) => ({
        row: { ...h.row },
        entries: h.entries.map((e) => ({ ...e }))
      }));
      for (const r of rows) {
        const made = createList(copy, r.list, r.entries);
        if (!made.ok) return Promise.resolve(made.error === 'gone' ? REFUSED : made);
      }
      const was = before();
      mine.splice(0, mine.length, ...copy);
      announce(was, TAB);
      return Promise.resolve(OK);
    },
    /* `get_homebrew_items`, in as many calls as the real port makes: signed in only; each
       id that has an item once, in order. */
    items(ids) {
      if (offline || current === null) return Promise.resolve({ ok: false });
      const held = heldAnswer(options.hold?.items);
      if (held) return held;
      const items: LinkedRow[] = [];
      for (const hid of new Set(ids)) {
        const item = recordById(hid);
        if (item) items.push({ hid, item, ...imgOf(hid) });
      }
      return Promise.resolve({ ok: true, items });
    },
    /* `get_homebrew_item`, signed out too. */
    item(id) {
      if (offline) return Promise.resolve({ ok: false });
      const held = heldAnswer(options.hold?.item);
      if (held) return held;
      return Promise.resolve({ ok: true, item: itemAnswer(id) });
    }
  };

  let shared = 0;
  const shareWrite = (run: (mine: Held[]) => ShareMade): Promise<ShareMade> => {
    const mine = offline ? null : own();
    return Promise.resolve(mine ? run(mine) : NETWORK);
  };
  const newShare = (listId: string, audience: ShareAudience): ShareMade => {
    shared++;
    const sh: HeldShare = {
      id: uuid(3000 + shared),
      listId,
      audience,
      token: 'share-token-' + String(shared),
      created_at: stamp(),
      revoked_at: null,
      topic_key: uuid(4100 + shared)
    };
    shareRows = [...shareRows, sh];
    return { ok: true, id: sh.id, token: sh.token };
  };
  /* The share of one of the current user's lists, stopped or not. */
  const ownShare = (mine: Held[], shareId: string): HeldShare | undefined => {
    const sh = shareRows.find((x) => x.id === shareId);
    return sh && find(mine, sh.listId) ? sh : undefined;
  };
  /* `get_shared_list`: the audience's projection, or null for a stopped or
     unknown link or a deleted list. A players' link leaves the GM-only entries out
     before it reads their items, and numbers the rest from 0; a GM's link writes
     `gm_only` on each entry. */
  const projection = (token: string): SharedRow | null => {
    const sh = shareRows.find((x) => x.token === token && x.revoked_at === null);
    const h = sh ? anyList(sh.listId) : undefined;
    if (!sh || !h) return null;
    const gm = sh.audience === 'gm';
    return {
      audience: sh.audience,
      updated_at: h.row.updated_at,
      revision: h.row.revision,
      topic_key: sh.topic_key,
      list: {
        name: h.row.name,
        money_mode: h.row.money_mode,
        player_note: h.row.player_note,
        ...(gm ? { gm_note: h.row.gm_note } : {})
      },
      entries: [...h.entries]
        .filter((e) => gm || !e.gm_only)
        .sort(entryOrder)
        .map((e, position) => {
          const { gm_note, hb_item, gm_only, ...rest } = e;
          const snapshot = hb_item === null ? null : recordById(hb_item);
          const out = {
            ...rest,
            position,
            snapshot,
            ...(hb_item === null ? {} : { hid: hb_item, ...imgOf(hb_item) }),
            /* Opaque, as the database's md5 is to the client. */
            ...(hb_item !== null && snapshot !== null && typeof snapshot === 'object'
              ? { rev: fnv1a128(JSON.stringify(snapshot)).toString(16) }
              : {})
          };
          return gm ? { ...out, gm_note, gm_only: gm_only ?? false } : out;
        })
    };
  };

  const shareRepo: ShareRepository = {
    list(listId) {
      const mine = own();
      if (offline || !mine) return Promise.resolve({ ok: false });
      const rowsOf = find(mine, listId) ? shareRows.filter((x) => x.listId === listId) : [];
      return Promise.resolve({
        ok: true,
        shares: rowsOf.map((x): ShareRow => ({
          id: x.id,
          audience: x.audience,
          token: x.token,
          created_at: x.created_at,
          revoked_at: x.revoked_at
        }))
      });
    },
    create: (listId, audience) =>
      shareWrite((mine) => {
        if (!find(mine, listId)) return { ok: false, error: 'refused' };
        const active = shareRows.find(
          (x) => x.listId === listId && x.audience === audience && x.revoked_at === null
        );
        return active
          ? { ok: true, id: active.id, token: active.token }
          : newShare(listId, audience);
      }),
    revoke: (shareId) =>
      write((mine) => {
        const sh = ownShare(mine, shareId);
        if (!sh) return REFUSED;
        if (sh.revoked_at === null) {
          const at = stamp();
          shareRows = shareRows.map((x) => (x === sh ? { ...x, revoked_at: at } : x));
          send('share:' + sh.topic_key, 'revision', { revision: null });
        }
        return OK;
      }),
    /* As the database does: a held record of the same `rev` leaves the answer, and the
       fill takes it from `held`, as the hosted port fills. */
    read(token, since, held) {
      if (offline) return Promise.resolve({ ok: false });
      const shared = projection(token);
      if (shared && since !== undefined && shared.revision <= since) {
        return Promise.resolve({ ok: true, unchanged: true });
      }
      if (!shared) return Promise.resolve({ ok: true, shared });
      const have: SharedHeld = new Map(held ?? []);
      const sent: SharedRow = {
        ...shared,
        entries: shared.entries.map((e) => {
          if (e.hid === undefined || e.rev === undefined || have.get(e.hid)?.rev !== e.rev) {
            return e;
          }
          return Object.fromEntries(
            Object.entries(e).filter(([k]) => k !== 'snapshot')
          ) as SharedRow['entries'][number];
        })
      };
      const filled = withSnapshots(sent, have);
      return Promise.resolve(filled ? { ok: true, shared: filled } : { ok: false });
    },
    ownerOf(token) {
      const mine = own();
      if (offline || !mine) return Promise.resolve(null);
      const sh = shareRows.find((x) => x.token === token);
      return Promise.resolve(sh && find(mine, sh.listId) ? sh.listId : null);
    },
    clone: (token, id) =>
      write((mine) => {
        const p = projection(token);
        if (!p) return REFUSED;
        if (find(mine, id)) return OK;
        if (anyList(id)) return REFUSED;
        if (mine.length >= maxLists) return limited('lists_per_owner', maxLists);
        if (p.entries.length > maxEntries) return limited('entries_per_list', maxEntries);
        /* Every homebrew entry links the item its source entry links, for anyone. */
        const copied: EntryRow[] = [];
        for (const e of p.entries) {
          const l = linkOf(
            {
              id: uuid(made++),
              item_key: e.item_key,
              source: e.source,
              hb_item: e.hid ?? null,
              position: e.position,
              quantity: e.quantity,
              price_coins: e.price_coins,
              player_note: e.player_note,
              gm_note: e.gm_note ?? '',
              ...(e.gm_only ? { gm_only: true } : {})
            },
            current
          );
          if (!l) return REFUSED;
          copied.push(l);
        }
        const was = before();
        const at = stamp();
        mine.push({
          row: {
            id,
            name: p.list.name,
            money_mode: p.list.money_mode,
            player_note: p.list.player_note,
            gm_note: p.list.gm_note ?? '',
            created_at: at,
            updated_at: at,
            revision: 1
          },
          entries: copied
        });
        announce(was, TAB);
        return OK;
      })
  };

  /* Purchase requests, with the database's rules (docs/specs/FEATURES.md, "Account and
     browser lists"); times from `Date.now()`, so a unit test moves them with its clock.
     A request the driver makes is `uuid(6000 + n)`, a range no other fake id uses. */
  let asked = 0;
  const pendingOf = (listId: string, now: number): HeldRequest[] =>
    purchases.filter((r) => r.listId === listId && r.status === 'pending' && r.expiresAt > now);
  const requestSend = (id: string, token: string, lines: unknown): RequestSent => {
    const sh = shareRows.find((x) => x.token === token && x.revoked_at === null);
    const h = sh ? anyList(sh.listId) : undefined;
    if (!sh || !h) return { ok: false, error: 'gone' };
    const had = purchases.find((r) => r.id === id);
    if (had) return had.shareId === sh.id ? OK : { ok: false, error: 'gone' };
    if (!linesOk(lines)) return REFUSED;
    if (lines.length > maxLines) return limited('request_lines', maxLines);
    /* A players' link holds no GM-only entry: a request for one is stale. */
    const shown = h.entries.filter((e) => sh.audience === 'gm' || !e.gm_only);
    const stock = new Map(shown.map((e) => [e.item_key, e]));
    if (lines.some((l) => !stock.has(l.item))) return { ok: false, error: 'stale' };
    const now = Date.now();
    const recent = purchases.filter((r) => r.shareId === sh.id && r.createdAt > now - RATE_MS);
    if (recent.length >= RATE_MAX) return limited('request_rate', RATE_MAX);
    if (pendingOf(h.row.id, now).length >= maxPending) {
      return limited('pending_requests_per_list', maxPending);
    }
    purchases.push({
      id,
      listId: h.row.id,
      shareId: sh.id,
      audience: sh.audience,
      status: 'pending',
      createdAt: now,
      expiresAt: now + SEND_TTL_MS,
      readAt: null,
      lines: lines.map((l) => ({
        item: l.item,
        qty: l.qty,
        price: stock.get(l.item)?.price_coins ?? null,
        applied: null
      }))
    });
    const owner = userIdOf(h);
    if (owner) send('owner:' + owner, 'request', { list: h.row.id, by: null });
    return OK;
  };
  /* The decision on the request's own active share topic (`purchase_requests_broadcast`):
     its row trigger runs at the status update, before an apply's deferred revision. */
  const tellShare = (r: HeldRequest): void => {
    const sh = shareRows.find((x) => x.id === r.shareId && x.revoked_at === null);
    if (!sh || (r.status !== 'applied' && r.status !== 'declined')) return;
    send('share:' + sh.topic_key, 'request', {
      request: r.id,
      status: r.status,
      partial: r.lines.some((l) => l.applied !== null && l.applied < l.qty)
    });
  };
  /* `apply_purchase_request` after its checks: stock by item, short, clamp, an entry
     taken to zero deleted and the list renumbered. */
  const applyHeld = (r: HeldRequest, h: Held, clamp: boolean, by: string): RequestApplied => {
    const qtyOf = (item: string): number =>
      h.entries.find((e) => e.item_key === item)?.quantity ?? 0;
    const short: ShortLine[] = r.lines
      .filter((l) => l.qty > qtyOf(l.item))
      .map((l) => ({ item: l.item, want: l.qty, have: qtyOf(l.item) }))
      .sort((a, b) => (a.item < b.item ? -1 : 1));
    if (short.length && (!clamp || r.lines.every((l) => qtyOf(l.item) === 0))) {
      return { ok: false, error: 'short', short };
    }
    const was = before();
    const lines = r.lines.map((l) => ({ ...l, applied: Math.min(l.qty, qtyOf(l.item)) }));
    const taken = lines.reduce((sum, l) => sum + l.applied, 0);
    const emptied = new Set(
      lines.filter((l) => l.applied > 0 && l.applied === qtyOf(l.item)).map((l) => l.item)
    );
    h.entries = h.entries
      .filter((e) => !emptied.has(e.item_key))
      .map((e) => {
        const l = lines.find((x) => x.item === e.item_key);
        return l ? { ...e, quantity: e.quantity - l.applied } : e;
      });
    r.lines = lines;
    if (emptied.size) reorder([h], h.row.id, []);
    else touch(h);
    r.status = 'applied';
    tellShare(r);
    announce(was, by);
    const owner = userIdOf(h);
    if (owner) send('owner:' + owner, 'request', { list: h.row.id, by });
    return { ok: true, taken };
  };
  const declineHeld = (r: HeldRequest, h: Held, by: string): void => {
    r.status = 'declined';
    const owner = userIdOf(h);
    if (owner) send('owner:' + owner, 'request', { list: h.row.id, by });
    tellShare(r);
  };
  /* A request's first read, by a draw or a decision: an hour left at most from now. */
  const markHeld = (r: HeldRequest, now: number): void => {
    if (r.readAt !== null) return;
    r.readAt = now;
    r.expiresAt = Math.min(r.expiresAt, now + HOUR_MS);
  };
  /* The checks apply and decline share: the caller's own list, pending, then the first read,
     then not expired. */
  type Undecidable = { ok: false; error: 'network' | 'gone' | 'decided' | 'expired' };
  const decidable = (id: string): { r: HeldRequest; h: Held } | Undecidable => {
    const mine = offline ? null : own();
    if (!mine) return NETWORK;
    const r = purchases.find((x) => x.id === id);
    const h = r ? find(mine, r.listId) : undefined;
    if (!r || !h) return { ok: false, error: 'gone' };
    if (r.status !== 'pending') return { ok: false, error: 'decided' };
    const now = Date.now();
    markHeld(r, now);
    if (now >= r.expiresAt) return { ok: false, error: 'expired' };
    return { r, h };
  };
  const pendingMine = (): HeldRequest[] | null => {
    const mine = offline ? null : own();
    if (!mine) return null;
    const ids = new Set(mine.map((h) => h.row.id));
    return purchases.filter((r) => r.status === 'pending' && ids.has(r.listId));
  };
  const headOfHeld = (r: HeldRequest): RequestHead => ({
    id: r.id,
    listId: r.listId,
    audience: r.audience,
    createdAt: iso(r.createdAt),
    expiresAt: iso(r.expiresAt),
    readAt: r.readAt === null ? null : iso(r.readAt)
  });
  const requestRepo: RequestRepository = {
    /* Every pending head of the caller's lists, with no lines, as the real port reads. */
    list() {
      const pending = pendingMine();
      if (!pending) return Promise.resolve({ ok: false });
      return Promise.resolve({ ok: true, requests: pending.map(headOfHeld) });
    },
    /* The named pending requests of the caller's lists with copies of their lines, in id
       order, as the real read orders them. */
    lines(ids) {
      const pending = pendingMine();
      if (!pending) return Promise.resolve({ ok: false });
      const held = heldAnswer(options.hold?.lines);
      if (held) return held;
      const named = new Set(ids);
      return Promise.resolve({
        ok: true,
        requests: pending
          .filter((r) => named.has(r.id))
          .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
          .map((r) => ({ ...headOfHeld(r), lines: r.lines.map((l) => ({ ...l })) }))
      });
    },
    send(id, token, lines) {
      return Promise.resolve(offline ? NETWORK : requestSend(id, token, lines));
    },
    apply(id, clamp) {
      const d = decidable(id);
      return Promise.resolve('r' in d ? applyHeld(d.r, d.h, clamp, TAB) : d);
    },
    decline(id) {
      const d = decidable(id);
      if (!('r' in d)) return Promise.resolve(d);
      declineHeld(d.r, d.h, TAB);
      return Promise.resolve(OK);
    },
    /* `mark_list_read`: the caller's own list; only unread rows change, and no message. */
    markRead(listId) {
      const mine = offline ? null : own();
      if (!mine) return Promise.resolve(NETWORK);
      if (!find(mine, listId)) return Promise.resolve(REFUSED);
      const now = Date.now();
      for (const r of purchases) if (r.listId === listId) markHeld(r, now);
      for (const n of notices) if (n.listId === listId && n.readAt === null) n.readAt = now;
      return Promise.resolve(OK);
    },
    /* Row level security: the owner's lists only, newest first; every list is cut at the
       row cap, one list is read whole. */
    notices(listId) {
      const mine = offline ? null : own();
      if (!mine) return Promise.resolve({ ok: false });
      const ids = new Set(mine.map((h) => h.row.id));
      const rows = notices
        .filter((n) => ids.has(n.listId) && (listId === undefined || n.listId === listId))
        .sort((a, b) => b.createdAt - a.createdAt || (a.id < b.id ? -1 : 1))
        .slice(0, listId === undefined ? READ_PAGE : undefined)
        .map((n): NoticeRow => ({
          id: n.id,
          list_id: n.listId,
          item_key: n.itemKey,
          hid: n.hid,
          kind: n.kind,
          name: { ...n.name },
          created_at: iso(n.createdAt),
          read_at: n.readAt === null ? null : iso(n.readAt)
        }));
      return Promise.resolve({ ok: true, notices: rows });
    },
    /* A delete under row level security: another user's list deletes nothing. */
    hideNotices(listId, ids) {
      const mine = offline ? null : own();
      if (!mine) return Promise.resolve(NETWORK);
      if (find(mine, listId)) {
        notices = notices.filter((n) => n.listId !== listId || !ids.includes(n.id));
      }
      return Promise.resolve(OK);
    }
  };

  /* The author's homebrew, with the database's rules
     (supabase/migrations/20260930130000_homebrew.sql and
     20261001130000_homebrew_relations.sql). `newKey()` counts from
     `hb_newaaaaaaaaaaaaa`, so a golden's key is the same on every run. */
  let keys = 0;
  const ownHomebrew = (): HeldHomebrew | null => {
    if (offline || current === null) return null;
    let mine = homebrewHeld.get(current);
    if (!mine) homebrewHeld.set(current, (mine = { books: [], items: [], cards: [] }));
    return mine;
  };
  const homebrewSaid = (): void => {
    const id = user()?.id;
    if (id) send('owner:' + id, 'homebrew', { by: TAB });
  };
  /* `homebrew_links_touch`'s notices: one row per list of another user than the item's
     owner that links one of `itemIds`, made or refreshed (unread, now), with one `notice`
     message per list owner. A delete's row names no item. */
  const noticeLinks = (itemIds: readonly string[], kind: 'changed' | 'deleted'): void => {
    const told = new Set<string>();
    for (const all of lists.values()) {
      for (const h of all) {
        const owner = userIdOf(h);
        for (const e of h.entries) {
          if (e.hb_item === null || !itemIds.includes(e.hb_item)) continue;
          const found = itemById(e.hb_item);
          if (!found || users.get(found.owner)?.id === owner) continue;
          const c = found.item.content;
          const name = { en: c.en || c.ru || '', ru: c.ru || c.en || '' };
          const now = Date.now();
          const hid = kind === 'deleted' ? null : found.item.id;
          const had = notices.find(
            (n) => n.listId === h.row.id && n.itemKey === found.item.key
          );
          if (had) Object.assign(had, { kind, name, hid, createdAt: now, readAt: null });
          else {
            notices.push({
              id: uuid(8000 + noticed++),
              listId: h.row.id,
              itemKey: found.item.key,
              hid,
              kind,
              name,
              createdAt: now,
              readAt: null
            });
          }
          if (owner && !told.has(owner)) {
            told.add(owner);
            send('owner:' + owner, 'notice', { list: h.row.id });
          }
        }
      }
    }
  };
  /* Every list of any user that links one of `itemIds`, touched once, with its list
     messages and notices (`homebrew_links_touch`). */
  const touchLinks = (itemIds: readonly string[]): void => {
    noticeLinks(itemIds, 'changed');
    const was = before();
    for (const all of lists.values()) {
      for (const h of all) {
        if (h.entries.some((e) => e.hb_item !== null && itemIds.includes(e.hb_item))) touch(h);
      }
    }
    announce(was, TAB);
  };
  /* The ids of the current user's items that name the card `key` in `set` or `refs`. */
  const naming = (mine: HeldHomebrew, key: string): string[] =>
    mine.items
      .filter((i) => i.content.set === key || (i.content.refs ?? []).includes(key))
      .map((i) => i.id);
  /* The foreign key's cascade: every entry of any user that links one of `itemIds` goes. */
  const unlink = (itemIds: readonly string[]): void => {
    for (const all of lists.values()) {
      for (const h of all) {
        const kept = h.entries.filter(
          (e) => e.hb_item === null || !itemIds.includes(e.hb_item)
        );
        if (kept.length === h.entries.length) continue;
        h.entries = kept;
        touch(h);
      }
    }
  };
  /* `delete_homebrew_items` and the table delete: the current user's items of `ids` go at
     once, with the cascade and its notices; another account's id or an unknown id is left. */
  const removeOwnItems = (ids: readonly string[]): Promise<ListWrite> => {
    const mine = ownHomebrew();
    if (!mine) return Promise.resolve(NETWORK);
    const gone = mine.items.filter((x) => ids.includes(x.id));
    if (!gone.length) return Promise.resolve(OK);
    const goneIds = gone.map((i) => i.id);
    noticeLinks(goneIds, 'deleted');
    const was = before();
    unlink(goneIds);
    announce(was, TAB);
    for (const i of gone) mine.items.splice(mine.items.indexOf(i), 1);
    releaseArt(gone.map((i) => i.art));
    homebrewSaid();
    return Promise.resolve(OK);
  };
  const anyHolds = (pick: (h: HeldHomebrew) => { id: string }[], id: string): boolean =>
    [...homebrewHeld.values()].some((h) => pick(h).some((r) => r.id === id));
  const homebrewRepo: HomebrewRepository = {
    newId: () => uuid(made++),
    newKey() {
      let n = keys++;
      let tail = '';
      do {
        tail = (BASE32[n % 32] as string) + tail;
        n = Math.floor(n / 32);
      } while (n > 0);
      return 'hb_new' + tail.padStart(13, 'a');
    },
    /* With `known`, a row at the revision held answers in `kept`, as `list(known)` does;
       past 50 changed rows of a table, that table answers whole. */
    load(known) {
      const held = heldAnswer(options.hold?.own);
      if (held) return held;
      const mine = ownHomebrew();
      if (!mine) return Promise.resolve({ ok: false });
      const whole =
        !known ||
        (!Object.keys(known.books).length &&
          !Object.keys(known.items).length &&
          !Object.keys(known.cards).length);
      const split = <R extends { id: string; revision: number }>(
        rows: R[],
        held: Readonly<Record<string, number>> | undefined
      ): { rows: R[]; kept: string[] } => {
        const kept = whole ? [] : rows.filter((r) => held?.[r.id] === r.revision);
        const changed = rows.filter((r) => !kept.includes(r));
        if (changed.length > CHANGED_ROWS_MAX) return { rows: structuredClone(rows), kept: [] };
        return { rows: structuredClone(changed), kept: kept.map((r) => r.id) };
      };
      const books = split(mine.books, known?.books);
      const items = split(mine.items, known?.items);
      const cards = split(mine.cards, known?.cards);
      return Promise.resolve({
        ok: true,
        books: books.rows,
        items: items.rows,
        cards: cards.rows,
        ...(whole ? {} : { kept: { books: books.kept, items: items.kept, cards: cards.kept } }),
        itemLimit: maxItems,
        bookLimit: maxBooks,
        cardLimit: maxCards
      });
    },
    createBook(row) {
      const mine = ownHomebrew();
      if (!mine) return Promise.resolve(NETWORK);
      /* An id any account holds inserts nothing and answers ok, as the adapter's
         upsert with ignoreDuplicates does. */
      if (anyHolds((h) => h.books, row.id)) return Promise.resolve(OK);
      if (!isHomebrewKey(row.key) || mine.books.some((b) => b.key === row.key)) {
        return Promise.resolve(REFUSED);
      }
      if (bookProblems(row.content).length) return Promise.resolve(REFUSED);
      if (mine.books.length >= maxBooks) {
        return Promise.resolve(limited('homebrew_books_per_owner', maxBooks));
      }
      const at = stamp();
      mine.books.push({ ...structuredClone(row), revision: 1, created_at: at, updated_at: at });
      homebrewSaid();
      return Promise.resolve(OK);
    },
    updateBook(id, content, revision): Promise<HomebrewSaved> {
      const mine = ownHomebrew();
      if (!mine) return Promise.resolve(NETWORK);
      const b = mine.books.find((x) => x.id === id);
      if (!b) return Promise.resolve({ ok: false, error: 'gone' });
      if (revision !== null && revision !== b.revision) {
        return Promise.resolve(
          canonJson(b.content) === canonJson(content)
            ? { ok: true, revision: b.revision }
            : { ok: false, error: 'conflict' }
        );
      }
      if (bookProblems(content).length) return Promise.resolve(REFUSED);
      b.content = structuredClone(content);
      b.revision++;
      b.updated_at = stamp();
      touchLinks(mine.items.filter((i) => i.book_id === id).map((i) => i.id));
      homebrewSaid();
      return Promise.resolve({ ok: true, revision: b.revision });
    },
    removeBook(id) {
      const mine = ownHomebrew();
      if (!mine) return Promise.resolve(NETWORK);
      const at = mine.books.findIndex((x) => x.id === id);
      if (at < 0) return Promise.resolve(OK);
      const moved = mine.items.filter((i) => i.book_id === id);
      for (const i of moved) {
        i.book_id = null;
        i.revision++;
        i.updated_at = stamp();
      }
      const movedCards = mine.cards.filter((c) => c.book_id === id);
      for (const c of movedCards) {
        c.book_id = null;
        c.revision++;
        c.updated_at = stamp();
      }
      touchLinks([
        ...moved.map((i) => i.id),
        ...movedCards.flatMap((c) => naming(mine, c.key))
      ]);
      mine.books.splice(at, 1);
      homebrewSaid();
      return Promise.resolve(OK);
    },
    createItem(row) {
      const mine = ownHomebrew();
      if (!mine) return Promise.resolve(NETWORK);
      if (anyHolds((h) => h.items, row.id)) return Promise.resolve(OK);
      if (!isHomebrewKey(row.key) || mine.items.some((i) => i.key === row.key)) {
        return Promise.resolve(REFUSED);
      }
      if (contentProblems(row.content, row.key).length) return Promise.resolve(REFUSED);
      if (row.book_id !== null && !mine.books.some((b) => b.id === row.book_id)) {
        return Promise.resolve(REFUSED);
      }
      if (mine.items.length >= maxItems) {
        return Promise.resolve(limited('homebrew_items_per_owner', maxItems));
      }
      if (!artOk(current as string, row.art)) return Promise.resolve(ART_GONE);
      const at = stamp();
      mine.items.push({
        ...structuredClone(row),
        art: row.art ?? null,
        revision: 1,
        created_at: at,
        updated_at: at
      });
      homebrewSaid();
      return Promise.resolve(OK);
    },
    updateItem(id, patch, revision): Promise<HomebrewSaved> {
      const mine = ownHomebrew();
      if (!mine) return Promise.resolve(NETWORK);
      const i = mine.items.find((x) => x.id === id);
      if (!i) return Promise.resolve({ ok: false, error: 'gone' });
      if (revision !== null && revision !== i.revision) {
        const same =
          canonJson({ content: i.content, book_id: i.book_id }) ===
          canonJson({ content: patch.content, book_id: patch.book_id });
        return Promise.resolve(
          same ? { ok: true, revision: i.revision } : { ok: false, error: 'conflict' }
        );
      }
      if (contentProblems(patch.content, i.key).length) return Promise.resolve(REFUSED);
      if (patch.book_id !== null && !mine.books.some((b) => b.id === patch.book_id)) {
        return Promise.resolve(REFUSED);
      }
      const was = i.art;
      const art = patch.art === undefined ? was : patch.art;
      if (art !== was && !artOk(current as string, art)) return Promise.resolve(ART_GONE);
      i.content = structuredClone(patch.content);
      i.book_id = patch.book_id;
      i.art = art ?? null;
      releaseArt([was]);
      i.revision++;
      i.updated_at = stamp();
      touchLinks([i.id]);
      homebrewSaid();
      return Promise.resolve({ ok: true, revision: i.revision });
    },
    removeItem: (id) => removeOwnItems([id]),
    removeItems: (ids) => (ids.length > 1000 ? Promise.resolve(REFUSED) : removeOwnItems(ids)),
    setArt(id, art, onlyIfNone): Promise<HomebrewSaved> {
      const mine = ownHomebrew();
      if (!mine) return Promise.resolve(NETWORK);
      const i = mine.items.find((x) => x.id === id);
      if (!i) return Promise.resolve({ ok: false, error: 'gone' });
      if (onlyIfNone && i.art) return Promise.resolve({ ok: true, revision: i.revision });
      const was = i.art;
      if (art === was) return Promise.resolve({ ok: true, revision: i.revision });
      if (!artOk(current as string, art)) return Promise.resolve(ART_GONE);
      i.art = art;
      releaseArt([was]);
      i.revision++;
      i.updated_at = stamp();
      touchLinks([i.id]);
      homebrewSaid();
      return Promise.resolve({ ok: true, revision: i.revision });
    },
    /* The insert policy: a file name of the bucket's shape, and room for twice the item
       limit plus 5 pictures (`homebrew_art_room`); the same name again is ok. */
    uploadArt(name, blob) {
      if (offline || current === null) return Promise.resolve(NETWORK);
      const owner = current;
      const room = [...artFiles.values()].filter((f) => f.owner === owner).length;
      if (artFiles.has(name)) return Promise.resolve(OK);
      if (!ART_FILE.test(name) || room >= 2 * (maxItems + 5)) {
        return Promise.resolve({ ok: false, error: 'limit', key: 'homebrew_art', value: null });
      }
      artFiles.set(name, { owner, blob });
      return Promise.resolve(OK);
    },
    copyArt(img) {
      if (offline || current === null || !isOwnArt(img)) return Promise.resolve({ ok: false });
      const full = artFiles.get(img);
      const thumb = artFiles.get(thumbOf(img));
      if (!full || !thumb) return Promise.resolve({ ok: false });
      const name = newArtName(img.endsWith('.jpg') ? 'jpg' : 'webp', uuid(made++));
      artFiles.set(name, { owner: current, blob: full.blob });
      artFiles.set(thumbOf(name), { owner: current, blob: thumb.blob });
      return Promise.resolve({ ok: true, name });
    },
    createCard(row) {
      const mine = ownHomebrew();
      if (!mine) return Promise.resolve(NETWORK);
      if (anyHolds((h) => h.cards, row.id)) return Promise.resolve(OK);
      if (!isHomebrewKey(row.key) || mine.cards.some((c) => c.key === row.key)) {
        return Promise.resolve(REFUSED);
      }
      if (cardProblems(row.kind, row.content).length) return Promise.resolve(REFUSED);
      if (row.book_id !== null && !mine.books.some((b) => b.id === row.book_id)) {
        return Promise.resolve(REFUSED);
      }
      if (mine.cards.length >= maxCards) {
        return Promise.resolve(limited('homebrew_cards_per_owner', maxCards));
      }
      const at = stamp();
      mine.cards.push({ ...structuredClone(row), revision: 1, created_at: at, updated_at: at });
      touchLinks(naming(mine, row.key));
      homebrewSaid();
      return Promise.resolve(OK);
    },
    updateCard(id, patch, revision): Promise<HomebrewSaved> {
      const mine = ownHomebrew();
      if (!mine) return Promise.resolve(NETWORK);
      const c = mine.cards.find((x) => x.id === id);
      if (!c) return Promise.resolve({ ok: false, error: 'gone' });
      if (revision !== null && revision !== c.revision) {
        const same =
          canonJson({ content: c.content, book_id: c.book_id }) ===
          canonJson({ content: patch.content, book_id: patch.book_id });
        return Promise.resolve(
          same ? { ok: true, revision: c.revision } : { ok: false, error: 'conflict' }
        );
      }
      if (cardProblems(c.kind, patch.content).length) return Promise.resolve(REFUSED);
      if (patch.book_id !== null && !mine.books.some((b) => b.id === patch.book_id)) {
        return Promise.resolve(REFUSED);
      }
      c.content = structuredClone(patch.content);
      c.book_id = patch.book_id;
      c.revision++;
      c.updated_at = stamp();
      touchLinks(naming(mine, c.key));
      homebrewSaid();
      return Promise.resolve({ ok: true, revision: c.revision });
    },
    removeCard(id) {
      const mine = ownHomebrew();
      if (!mine) return Promise.resolve(NETWORK);
      const at = mine.cards.findIndex((x) => x.id === id);
      const c = mine.cards[at];
      if (!c) return Promise.resolve(OK);
      mine.cards.splice(at, 1);
      touchLinks(naming(mine, c.key));
      homebrewSaid();
      return Promise.resolve(OK);
    },
    /* import_homebrew(): every row or none, on a copy of the account's rows. */
    import(rows): Promise<HomebrewImport> {
      const mine = ownHomebrew();
      if (!mine) return Promise.resolve(NETWORK);
      const unique = (list: readonly { key: string }[]): boolean =>
        new Set(list.map((r) => r.key)).size === list.length;
      if (
        typeof rows.update !== 'boolean' ||
        rows.books.length > IMPORT_BOOKS_MAX ||
        rows.cards.length > IMPORT_CARDS_MAX ||
        rows.items.length > IMPORT_ITEMS_MAX ||
        !unique(rows.books) ||
        !unique(rows.cards) ||
        !unique(rows.items)
      ) {
        return Promise.resolve(REFUSED);
      }
      const next = structuredClone(mine);
      const at = stamp();
      const counts = {
        books_created: 0,
        cards_created: 0,
        cards_updated: 0,
        cards_skipped: 0,
        items_created: 0,
        items_updated: 0,
        items_skipped: 0
      };
      const touched: string[] = [];
      const bump = (r: { revision: number; updated_at: string }): void => {
        r.revision++;
        r.updated_at = at;
      };
      const taken = (pick: (h: HeldHomebrew) => { id: string }[], id: string): boolean =>
        [...homebrewHeld.values()].some((h) => h !== mine && pick(h).some((r) => r.id === id));
      for (const row of rows.books) {
        const held = next.books.find((b) => b.key === row.key);
        if (!held) {
          if (!isHomebrewKey(row.key) || bookProblems(row.content).length)
            return Promise.resolve(REFUSED);
          if (taken((h) => h.books, row.id) || next.books.some((b) => b.id === row.id)) {
            return Promise.resolve(REFUSED);
          }
          next.books.push({
            ...structuredClone(row),
            revision: 1,
            created_at: at,
            updated_at: at
          });
          counts.books_created++;
          continue;
        }
        const content = structuredClone(held.content);
        const sections = [...(content.sections ?? [])];
        for (const s of row.content.sections ?? []) {
          if (!sections.some((x) => x.key === s.key)) sections.push(structuredClone(s));
        }
        if (sections.length !== (content.sections ?? []).length) content.sections = sections;
        if (rows.update && row.names) {
          if (row.content.en !== undefined) content.en = row.content.en;
          if (row.content.ru !== undefined) content.ru = row.content.ru;
        }
        if (canonJson(content) === canonJson(held.content)) continue;
        if (bookProblems(content).length || sections.length > SECTIONS_MAX) {
          return Promise.resolve(REFUSED);
        }
        held.content = content;
        bump(held);
        touched.push(...next.items.filter((i) => i.book_id === held.id).map((i) => i.id));
      }
      const bookOf = (key: string | null) =>
        key === null ? null : (next.books.find((b) => b.key === key) ?? undefined);
      for (const row of rows.cards) {
        const book = bookOf(row.book);
        if (book === undefined) return Promise.resolve(REFUSED);
        const bookId = book?.id ?? null;
        const held = next.cards.find((c) => c.key === row.key);
        if (!held) {
          if (!isHomebrewKey(row.key) || cardProblems(row.kind, row.content).length) {
            return Promise.resolve(REFUSED);
          }
          if (taken((h) => h.cards, row.id) || next.cards.some((c) => c.id === row.id)) {
            return Promise.resolve(REFUSED);
          }
          next.cards.push({
            id: row.id,
            key: row.key,
            kind: row.kind,
            book_id: bookId,
            content: structuredClone(row.content),
            revision: 1,
            created_at: at,
            updated_at: at
          });
          counts.cards_created++;
          touched.push(...naming(next, row.key));
          continue;
        }
        const same =
          canonJson({ c: held.content, b: held.book_id }) ===
          canonJson({ c: row.content, b: bookId });
        if (!rows.update || held.kind !== row.kind || same) {
          counts.cards_skipped++;
          continue;
        }
        if (cardProblems(held.kind, row.content).length) return Promise.resolve(REFUSED);
        held.content = structuredClone(row.content);
        held.book_id = bookId;
        bump(held);
        counts.cards_updated++;
        touched.push(...naming(next, held.key));
      }
      for (const row of rows.items) {
        const book = bookOf(row.book);
        if (book === undefined) return Promise.resolve(REFUSED);
        const section = row.content.section;
        if (section !== undefined && !book?.content.sections?.some((s) => s.key === section)) {
          return Promise.resolve(REFUSED);
        }
        const bookId = book?.id ?? null;
        const held = next.items.find((i) => i.key === row.key);
        if (!held) {
          if (!isHomebrewKey(row.key) || contentProblems(row.content, row.key).length) {
            return Promise.resolve(REFUSED);
          }
          if (taken((h) => h.items, row.id) || next.items.some((i) => i.id === row.id)) {
            return Promise.resolve(REFUSED);
          }
          next.items.push({
            id: row.id,
            key: row.key,
            book_id: bookId,
            content: structuredClone(row.content),
            revision: 1,
            created_at: at,
            updated_at: at
          });
          counts.items_created++;
          continue;
        }
        const same =
          canonJson({ c: held.content, b: held.book_id }) ===
          canonJson({ c: row.content, b: bookId });
        if (!rows.update || same) {
          counts.items_skipped++;
          continue;
        }
        if (contentProblems(row.content, held.key).length) return Promise.resolve(REFUSED);
        held.content = structuredClone(row.content);
        held.book_id = bookId;
        bump(held);
        counts.items_updated++;
        touched.push(held.id);
      }
      if (counts.books_created && next.books.length > maxBooks) {
        return Promise.resolve(limited('homebrew_books_per_owner', maxBooks));
      }
      if (counts.cards_created && next.cards.length > maxCards) {
        return Promise.resolve(limited('homebrew_cards_per_owner', maxCards));
      }
      if (counts.items_created && next.items.length > maxItems) {
        return Promise.resolve(limited('homebrew_items_per_owner', maxItems));
      }
      mine.books = next.books;
      mine.cards = next.cards;
      mine.items = next.items;
      touchLinks(touched);
      homebrewSaid();
      return Promise.resolve({ ok: true, counts });
    },
    /* move_homebrew_items(): every item or none. */
    moveItems(items, bookId, section): Promise<HomebrewMoved> {
      const mine = ownHomebrew();
      if (!mine) return Promise.resolve(NETWORK);
      if (
        !items.length ||
        items.length > MOVE_ITEMS_MAX ||
        new Set(items.map((i) => i.id)).size !== items.length ||
        (section !== null && bookId === null)
      ) {
        return Promise.resolve(REFUSED);
      }
      if (bookId !== null) {
        const book = mine.books.find((b) => b.id === bookId);
        if (!book) return Promise.resolve({ ok: false, error: 'gone' });
        if (section !== null && !book.content.sections?.some((s) => s.key === section)) {
          return Promise.resolve({ ok: false, error: 'gone' });
        }
      }
      const rows = items.map((x) =>
        mine.items.find((i) => i.id === x.id && i.revision === x.revision)
      );
      if (rows.some((r) => !r)) return Promise.resolve({ ok: false, error: 'conflict' });
      const at = stamp();
      for (const i of rows as ItemRow[]) {
        i.book_id = bookId;
        const content = { ...i.content };
        if (section === null) delete content.section;
        else content.section = section;
        i.content = content;
        i.revision++;
        i.updated_at = at;
      }
      touchLinks((rows as ItemRow[]).map((i) => i.id));
      homebrewSaid();
      return Promise.resolve(OK);
    }
  };

  /* `create_print_set` and `get_print_set` on `Date.now()`: a set lives 90 days after its
     last open, which a read moves at most once a day; the same sheet of one account is
     one set, an expired one revived. */
  const printRepo: PrintSetRepository = {
    create(entries): Promise<PrintSetMade> {
      if (offline || current === null) return Promise.resolve(NETWORK);
      if (!printEntriesValid(entries)) return Promise.resolve(REFUSED);
      const text = printText(entries);
      if (text.length > 16384) return Promise.resolve(REFUSED);
      const now = Date.now();
      for (const [id, p] of printSets) {
        if (p.owner === current && p.text === text) {
          p.openedAt = now;
          return Promise.resolve({ ok: true, id });
        }
      }
      let live = 0;
      for (const p of printSets.values()) {
        if (p.owner === current && p.openedAt >= now - PRINT_SET_DAYS * DAY_MS) live++;
      }
      if (live >= maxPrintSets) {
        return Promise.resolve({
          ok: false,
          error: 'limit',
          key: 'print_sets_per_owner',
          value: maxPrintSets
        });
      }
      const id = 'fp' + String(++printed).padStart(10, '0');
      printSets.set(id, {
        owner: current,
        entries: entries.map((e) => ({ ...e })),
        text,
        openedAt: now
      });
      return Promise.resolve({ ok: true, id });
    },
    read(id) {
      /* Signed out the real port answers before any call, so offline does not matter. */
      if (current === null) return Promise.resolve({ ok: true, set: null });
      if (offline) return Promise.resolve({ ok: false });
      const held = heldAnswer(options.hold?.print);
      if (held) return held;
      const now = Date.now();
      const p = PRINT_SET_ID.test(id) ? printSets.get(id) : undefined;
      if (!p || p.openedAt < now - PRINT_SET_DAYS * DAY_MS) {
        return Promise.resolve({ ok: true, set: null });
      }
      if (p.openedAt < now - DAY_MS) p.openedAt = now;
      let missing = 0;
      const out: object[] = [];
      for (const e of p.entries) {
        const q = e.q === undefined ? {} : { q: e.q };
        if ('k' in e) {
          out.push({ k: e.k, ...q });
          continue;
        }
        const item = recordById(e.h);
        if (item) out.push({ hid: e.h, item, ...imgOf(e.h), ...q });
        else missing++;
      }
      return Promise.resolve({ ok: true, set: { entries: out, missing } });
    }
  };

  /* Each user's connected apps, and the requests still to answer; an approve adds a grant
     of the request's client, as Auth does. */
  const grants = new Map<string, SeedGrant[]>(
    Object.entries(seed.grants).map(([k, g]): [string, SeedGrant[]] => [
      k,
      g.map((x) => ({ ...x }))
    ])
  );
  const pending = new Map(seed.authorizations.map((a) => [a.id, { ...a }]));
  const appRepo: AppRepository = {
    details(id) {
      if (current === null || offline) return Promise.resolve({ ok: false });
      const held = heldAnswer(options.hold?.connect);
      if (held) return held;
      const a = pending.get(id);
      if (!a || options.apps === 'off') return Promise.resolve({ ok: true, gone: true });
      if (a.done) return Promise.resolve({ ok: true, done: a.redirect + '?code=fake' });
      return Promise.resolve({
        ok: true,
        request: { name: a.name, host: appHost(a.redirect) }
      });
    },
    approve(id) {
      const a = pending.get(id);
      if (current === null || offline || options.apps === 'refuse') {
        return Promise.resolve({ ok: false });
      }
      if (!a) return Promise.resolve({ ok: true, gone: true });
      pending.delete(id);
      const mine = grants.get(current) ?? [];
      grants.set(current, [
        ...mine.filter((g) => g.clientId !== a.clientId),
        { clientId: a.clientId, name: a.name, uri: a.uri, grantedAt: iso(Date.now()) }
      ]);
      return Promise.resolve({ ok: true, url: a.redirect + '?code=fake' });
    },
    deny(id) {
      const a = pending.get(id);
      if (current === null || offline || options.apps === 'refuse') {
        return Promise.resolve({ ok: false });
      }
      if (!a) return Promise.resolve({ ok: true, gone: true });
      pending.delete(id);
      return Promise.resolve({ ok: true, url: a.redirect + '?error=access_denied' });
    },
    list() {
      if (current === null || offline) return Promise.resolve({ ok: false });
      const held = heldAnswer(options.hold?.apps);
      if (held) return held;
      if (options.apps === 'off') return Promise.resolve({ ok: true, off: true });
      return Promise.resolve({
        ok: true,
        apps: newestFirst(
          (grants.get(current) ?? []).map((g) => ({
            clientId: g.clientId,
            name: g.name,
            host: appHost(g.uri),
            grantedAt: g.grantedAt
          }))
        )
      });
    },
    revoke(clientId) {
      if (current === null || offline || options.apps === 'refuse') {
        return Promise.resolve(false);
      }
      const mine = grants.get(current) ?? [];
      grants.set(
        current,
        mine.filter((g) => g.clientId !== clientId)
      );
      return Promise.resolve(true);
    }
  };

  return {
    auth,
    prefs,
    lists: listRepo,
    shares: shareRepo,
    events,
    requests: requestRepo,
    homebrew: homebrewRepo,
    prints: printRepo,
    apps: appRepo,
    setLive(on) {
      live = on;
      if (on) return;
      for (const sub of [...subscribers]) {
        subscribers.delete(sub);
        if (sub.joined) sub.on.status('down');
      }
    },
    play(listId, patch) {
      const h = anyList(listId);
      if (!h) return false;
      const was = before();
      h.row = { ...h.row, ...patch };
      touch(h);
      announce(was, 'other-device');
      return true;
    },
    playEntry(listId, itemKey, patch) {
      const h = anyList(listId);
      const at = h ? h.entries.findIndex((e) => e.item_key === itemKey) : -1;
      if (!h || at < 0) return false;
      const was = before();
      h.entries[at] = { ...(h.entries[at] as EntryRow), ...patch };
      touch(h);
      announce(was, 'other-device');
      return true;
    },
    playRemove(listId, itemKey) {
      const h = anyList(listId);
      const entry = h ? h.entries.find((e) => e.item_key === itemKey) : undefined;
      if (!h || !entry) return false;
      const was = before();
      removeEntries([h], [entry.id]);
      announce(was, 'other-device');
      return true;
    },
    request(token, lines) {
      const id = uuid(6000 + asked);
      if (!requestSend(id, token, lines).ok) return null;
      asked++;
      return id;
    },
    decide(id, verdict) {
      const r = purchases.find((x) => x.id === id);
      const h = r ? anyList(r.listId) : undefined;
      if (!r || !h || r.status !== 'pending') return false;
      markHeld(r, Date.now());
      if (Date.now() >= r.expiresAt) return false;
      if (verdict === 'declined') {
        declineHeld(r, h, 'other-device');
        return true;
      }
      return applyHeld(r, h, true, 'other-device').ok;
    },
    decideNewest(token, verdict) {
      const sh = shareRows.find((x) => x.token === token);
      let newest: HeldRequest | null = null;
      for (const x of purchases) {
        if (!sh || x.shareId !== sh.id || x.status !== 'pending') continue;
        if (!newest || x.createdAt >= newest.createdAt) newest = x;
      }
      return newest ? this.decide(newest.id, verdict) : false;
    },
    setOffline(on) {
      offline = on;
    },
    setFault(match, how) {
      fault = match;
      faultTimeout = how?.timeout === true;
    },
    writeCount: () => requests,
    opCount: () => applied,
    artStatus: (name) => (artFiles.has(name) ? 200 : 400),
    signInAs(who) {
      if (!users.has(who)) throw new Error('fake cloud: unknown user "' + who + '"');
      current = who;
      notify();
    },
    as(who) {
      if (who !== undefined && !users.has(who)) {
        throw new Error('fake cloud: unknown user "' + who + '"');
      }
      let session: string | null = who ?? null;
      /* Each call runs as this port's user: every member answers before it returns, so
         the swap of `current` covers its whole write. */
      const view = <T extends object>(o: T): T =>
        new Proxy(o, {
          get(target, p) {
            const v: unknown = Reflect.get(target, p);
            if (typeof v !== 'function') return v;
            return (...args: unknown[]) => {
              const was = current;
              current = session;
              try {
                return (v as (...a: unknown[]) => unknown).apply(target, args);
              } finally {
                session = current;
                current = was;
              }
            };
          }
        });
      return {
        auth: view(auth),
        prefs: view(prefs),
        lists: view(listRepo),
        shares: view(shareRepo),
        events: view(events),
        requests: view(requestRepo),
        homebrew: view(homebrewRepo),
        prints: view(printRepo),
        apps: view(appRepo)
      };
    }
  };
}

/** Builds the port from `?as=<user>` (signed out without it), `?items=<n>` (1-1000,
 *  `fillItems`), `?sections=<n>` (1-30, `fillSections`, with `items` only),
 *  `?sources=<n>` (1-20, `fillSources`, with `items` only), `?entries=<n>` (1-1000,
 *  `fillEntries`),
 *  `?lang=<ru|en>` (`lang`), `?apps=off` (`apps`) and `?hold=<name>:<mode>,...` (`hold`:
 *  `lines`, `items`, `rows`, `item`, `own`, `print`, `apps` or `connect`, `stall` or
 *  `fail`) and exposes it
 *  as `window.__dhlootFake` for the browser suites. The query stays in the
 *  address, so a reload keeps the session. */
export function installFakeCloud(search: string = window.location.search): FakeCloud {
  const query = new URLSearchParams(search);
  const as = query.get('as') ?? undefined;
  const items = Number(query.get('items'));
  const sections = Number(query.get('sections'));
  const sources = Number(query.get('sources'));
  const entries = Number(query.get('entries'));
  const lang = query.get('lang');
  const hold: NonNullable<FakeCloudOptions['hold']> = {};
  for (const pair of (query.get('hold') ?? '').split(',')) {
    const [name, mode] = pair.split(':');
    if (
      (name === 'lines' ||
        name === 'items' ||
        name === 'rows' ||
        name === 'item' ||
        name === 'own' ||
        name === 'print' ||
        name === 'apps' ||
        name === 'connect') &&
      (mode === 'stall' || mode === 'fail')
    ) {
      hold[name] = mode;
    }
  }
  const filling = Number.isInteger(items) && items >= 1 && items <= 1000;
  const port = fakeCloud(SEED, as, {
    ...(filling ? { fillItems: items } : {}),
    ...(filling && Number.isInteger(sections) && sections >= 1 && sections <= 30
      ? { fillSections: sections }
      : {}),
    ...(filling && Number.isInteger(sources) && sources >= 1 && sources <= 20
      ? { fillSources: sources }
      : {}),
    ...(Number.isInteger(entries) && entries >= 1 && entries <= 1000
      ? { fillEntries: entries }
      : {}),
    ...(lang === 'ru' || lang === 'en' ? { lang } : {}),
    ...(Object.keys(hold).length ? { hold } : {}),
    ...(query.get('apps') === 'off' ? { apps: 'off' as const } : {})
  });
  window.__dhlootFake = { marker: MARKER, ...port };
  return port;
}
