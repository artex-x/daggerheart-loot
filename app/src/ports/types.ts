/* Ports: the seams where the app meets the browser.
 *
 * Everything with a plausible second implementation is named here as an
 * interface, and nothing else in the app is allowed to reach for the browser
 * global behind it. Two reasons, both practical rather than architectural
 * taste:
 *
 * - every one of these can fail in a way that is not a bug. Storage throws in a
 *   private window, the clipboard is refused outside a secure context, the
 *   share sheet is dismissed by the person using it. Each port says so in its
 *   type, so a caller cannot forget the case;
 * - none of them can be exercised in a unit test as a global. As an argument
 *   they can, which is the difference between testing the behavior and testing
 *   that a browser exists.
 *
 * `app/src/lib` may not import this file: pure logic stays pure, and a port is
 * already an admission that something outside is involved. ESLint enforces both
 * directions. */

/* ---------- storage ---------- */

/**
 * Key-value storage, which may simply not work.
 *
 * A private window, a browser with site data disabled, or a full quota all
 * throw rather than returning nothing, so every method here is total: reads
 * answer `null`, writes answer whether they succeeded. The app shows a warning
 * and keeps running; it does not pretend the lists are saved.
 */
import type {
  ImportRow,
  LinkedRow,
  ListOp,
  ListHead,
  ListRow,
  ShareAudience,
  SharedHeld,
  SharedRow,
  ShareRow
} from '../lib/cloudLists.js';
import type { AppGrant } from '../lib/apps.js';
import type { ArtRect, ArtType, PictureSource } from '../lib/art.js';
import type { Loot } from '../lib/data.js';
import type {
  BookContent,
  BookRow,
  CardContent,
  CardRow,
  HomebrewContent,
  ItemRow,
  NewBookRow,
  NewCardRow,
  NewItemRow
} from '../lib/homebrew.js';
import type { HomebrewImported, HomebrewImportRows } from '../lib/homebrewFile.js';
import type { HeldEdits, PendingAction, SignInAfter } from '../lib/pending.js';
import type { Prefs } from '../lib/prefs.js';
import type { PrintSetEntry } from '../lib/printSet.js';
import type { NoticeRow, OwnerRequest, RequestHead, ShortLine } from '../lib/requests.js';
import type { Random } from '../lib/roll.js';
import type { Lang } from '../lib/types.js';

export interface StoragePort {
  get(key: string): string | null;
  set(key: string, value: string): boolean;
  remove(key: string): void;
  /**
   * Another tab wrote to a key, or - `null` - this tab has reason to believe
   * it might have missed one. `AppState` listens: signed out it follows
   * another tab's settings keys, and the `null` signal re-reads the account and
   * the open share link (`STATE.md`, "Two tabs"). `null` covers
   * `localStorage.clear()`, which fires a `storage` event with no key at all,
   * and the two moments a backgrounded tab is given no `storage` event for
   * anyway - becoming visible again, and a back-forward-cache restore.
   */
  onExternalChange(fn: (key: string | null) => void): () => void;
}

/* ---------- clipboard ---------- */

export interface RichText {
  html: string;
  plain: string;
}

/**
 * Copying, which is allowed to fail and must then fall back rather than throw.
 *
 * Rich copy puts both `text/html` and `text/plain` on the clipboard so that
 * Telegram, Word and Notion take the formatted one and everything else takes
 * clean text. Markdown asterisks are deliberately not used: where they are not
 * parsed they are litter.
 */
export interface ClipboardPort {
  /** Resolves to whether the text actually made it. */
  writeText(text: string): Promise<boolean>;
  /** Falls back to plain text where rich copy is unavailable. */
  writeRich(text: RichText): Promise<boolean>;
  /** Browsers refuse WebP, so an image is converted before it is offered. */
  writeImage(png: () => Promise<Blob>): Promise<boolean>;
}

/* ---------- sharing ---------- */

export interface Shareable {
  title: string;
  text: string;
  /** Absent for a record that has no address another person can open (an own item). */
  url?: string;
  /** Optional picture. Sharing must still work when it fails to load. */
  file?: () => Promise<File>;
}

export type ShareResult =
  | 'shared'
  /** The person dismissed the sheet. Not a failure, and must not be reported as one. */
  | 'dismissed'
  /** No share sheet here; the caller falls back to copying the link. */
  | 'unsupported'
  | 'failed';

export interface SharePort {
  available(): boolean;
  share(what: Shareable): Promise<ShareResult>;
}

/* ---------- the address ---------- */

/**
 * Reading and writing the address.
 *
 * The app speaks the `#/...` route key; the bar shows its path form
 * (docs/specs/ROUTES.md, "Path form"). `replace` exists separately from
 * `navigate` because the difference is load-bearing: the filter segment is
 * rewritten on every click and must not fill the back button, while opening a
 * list is a step a person expects to be able to undo. The router holds no
 * language: every write takes the one on screen.
 */
export interface RouterPort {
  /** The route key the address names; an old `#/` fragment wins over the path. */
  hash(): string;
  /** The language the address names, or null when it names none. */
  lang(): Lang | null;
  /** One history step to `hash`, with `?v=<v>` when given, and the change listeners
   *  told at once; the address already showing is no step and tells nobody. */
  navigate(hash: string, lang: Lang, v?: string): void;
  /** Rewrites the address in place and tells nobody. `v` undefined keeps the current
   *  `v`, null drops it. */
  replace(hash: string, lang: Lang, v?: string | null): void;
  /** Rewrites the current address in place in `lang`'s form, `v` kept. */
  relang(lang: Lang): void;
  /** Back, Forward, or a typed old `#/` address. */
  onChange(fn: (hash: string) => void): () => void;
  /** A plain click on a link to an address the app answers; the click is prevented. */
  onLink(fn: (hash: string) => void): () => void;
  /** The app root: the origin with a trailing `/`. */
  base(): string;
  /** How many entries back there are, so a print page knows whether to offer one. */
  canGoBack(): boolean;
  back(): void;
  /** Registers an open dialog: Back calls `close`. The answer removes it. All open
   *  dialogs share one history entry (docs/specs/FEATURES.md, "Chrome"). */
  layer(close: () => void): () => void;
}

/* ---------- confirming ---------- */

/**
 * The browser's own dialogs: a confirm, and the print dialog.
 *
 * Deleting a list is `confirm`'s only caller: `confirm()` blocks the calling
 * script until it is answered, which a headless driver cannot do without
 * help, and a test cannot exercise as a global at all. `print` is the same
 * kind of seam - `window.print()` opens UI this app does not control - so it
 * lives on this port rather than opening a new `Env` key for one method.
 */
export interface DialogPort {
  confirm(message: string): boolean;
  print(): void;
}

/* ---------- dragging ---------- */

export interface DragHandlers {
  /** Where the entry ended up, both indices zero-based. */
  onDrop(from: number, to: number): void;
  /** dragstart: which row is being dragged. */
  onDrag?(from: number): void;
  /** dragover: where the entry would land; `null` when it would not move, or
   *  when the pointer has left the list. `over` is always `-1` when `where`
   *  is `null`, not only for the "left the list" case. */
  onOver?(over: number, where: 'before' | 'after' | null): void;
  /** dragend, and after a drop: no row is dragged, no row is marked. */
  onEnd?(): void;
}

/**
 * Reordering by dragging.
 *
 * Native HTML5 drag first, as the plan asks: it costs nothing, it is
 * keyboard-reachable through the position field beside every row, and a
 * library would have to earn its way in past that.
 */
export interface DragPort {
  /** Binds a container whose children carry `data-index`. Returns an unbind. */
  bind(container: HTMLElement, handlers: DragHandlers): () => void;
  /** Whether a drag is live now: its edge scroll is not the reader's. */
  active(): boolean;
}

/* ---------- everything at once ---------- */

/**
 * What the app is handed instead of the browser.
 *
 * One object rather than six imports, so a test can swap the whole outside
 * world in a line and a component never has to know which of these is real.
 */
/**
 * The dataset.
 *
 * `data.js` is a classic script that assigns `window.LOOT`: it is cached apart
 * from the bundle and needs no async bootstrap - CONTRACTS.md section 4. That
 * makes reading it a browser fact rather than an import, and `null` a real
 * answer: if the script failed to load the app has to say so rather than render
 * an empty catalog as though it were the truth.
 */
export interface DataPort {
  load(): Loot | null;
  /** The record link's card version from `window.LOOT_V`, which the build appends to
   *  `data.js`; `undefined` when the map is absent, malformed or lacks the id. */
  cardVersion(id: string): string | undefined;
}

/**
 * The installable app.
 *
 * `register` answers `'unsupported'` where the browser has no service worker
 * container; the worker it registers caches the pictures and the hashed
 * build files (docs/specs/META.md section 9).
 */
export type Registration = 'registered' | 'unsupported' | 'failed';

export type Persistence = 'persisted' | 'denied' | 'skipped';

export interface PwaPort {
  /** Registers `/sw.js` with the scope `/`. */
  register(): Promise<Registration>;
  /** Whether the page runs as an installed app (standalone display mode). */
  standalone(): boolean;
  /** Asks the browser to keep this origin's storage under storage pressure;
   *  only in the installed app. */
  persist(): Promise<Persistence>;
}

export interface MotionPort {
  /** Whether the reader asked for less motion; read per call, the setting
   *  can change while the page is open. */
  reduced(): boolean;
}

export interface FontsPort {
  /** Resolves once the document has finished loading and its fonts have settled, in both
   *  cases: true when a face was loading at the call (a layout fitted before it may be
   *  wrong), false when none was. A failed load settles too. */
  settled(): Promise<boolean>;
}

/** The layout band: `narrow` up to 760 px, `mid` 761-999 px, `wide` from 1000 px. */
export type Band = 'narrow' | 'mid' | 'wide';

export interface ViewportPort {
  /** Returns the band the window is in now. */
  band(): Band;
  /** Returns true from 1440 px, a component step above the bands. */
  large(): boolean;
  /** Returns true in a window of 480 px of height or less (DESIGN.md, "The Two
   *  Breakpoints Rule"). */
  short(): boolean;
  /** Calls `cb` with the new band on each change, a `large` or `short` change too; returns
   *  the unsubscribe. */
  onchange(cb: (band: Band) => void): () => void;
}

/** The page's vertical scroll. */
export interface ScrollPort {
  /** Returns the offset, clamped to 0..max: an overscroll bounce reads as the edge. */
  y(): number;
  /** Returns the furthest offset the page reaches now. */
  max(): number;
  /** Calls `fn` at most once per frame while the page scrolls. Returns an unsubscribe. */
  onscroll(fn: () => void): () => void;
  /** Scrolls `el` into view; `busy()` answers true until the scroll settles. */
  into(el: Element, options: ScrollIntoViewOptions): void;
  /** Moves the page to its top at once, then marks it as moved until the scroll settles. */
  top(): void;
  /** Marks the page as moved by the app or the browser, until the scroll settles. */
  settle(): void;
  /** Whether a scroll that no reader asked for is still running. */
  busy(): boolean;
}

/**
 * The page going out of sight: the tab hidden, or the page closed or left.
 * The account's write buffer is sent at once then (docs/specs/FEATURES.md,
 * "Account and browser lists").
 */
export interface PagePort {
  /** Calls `fn` on `visibilitychange` to hidden and on `pagehide`. Returns an unsubscribe. */
  onHidden(fn: () => void): () => void;
  /** Asks the browser's own prompt before the page closes while `dirty()` answers true.
   *  Returns the removal. */
  guardUnload(dirty: () => boolean): () => void;
  /** Calls `fn` when the browser reports the connection back (`online`). Returns an
   *  unsubscribe. */
  onOnline(fn: () => void): () => void;
  /** Whether the page is in sight now. */
  visible(): boolean;
  /** Whether another page frames this one: the consent page then draws no button. */
  framed(): boolean;
  /** Reloads the page; the `beforeunload` guards still ask. */
  reload(): void;
  /** Whether the browser reports a connection. */
  online(): boolean;
  /** Loads again each stylesheet of a lazy chunk that did not load, null for none. Vite asks
   *  for a chunk's stylesheet once a page load, so a retry alone draws the page unstyled. */
  lostStyles(): Promise<unknown> | null;
}

/**
 * The time the app reads for export names and relative times. A test build pins it, so
 * its states read the same moment whatever day they run.
 */
export interface ClockPort {
  now(): number;
  /** True only in a test build opened with `?toasts=held`: a toast then stays until the
   *  next one replaces it, so a capture that arrives late still reads it. */
  holdsToasts?(): boolean;
}

/* ---------- cloud ---------- */

export type Provider = 'google' | 'discord';

export interface Identity {
  id: string;
  provider: Provider;
  email: string;
}

export interface Session {
  userId: string;
  email: string;
  /** The account's first provider; null when it is neither Google nor
   *  Discord (an email identity). */
  provider: Provider | null;
}

export type AuthError = 'alreadyLinked' | 'lastIdentity' | 'failed';

/** A refusal is an answer, not a throw - the way `ClipboardPort` and
 *  `SharePort` report failure. */
export type AuthResult = { ok: true } | { ok: false; error: AuthError };

/** How a provider redirect this page load came back from ended. */
export interface AuthRedirect {
  kind: 'signIn' | 'link';
  provider: Provider | null;
  result: AuthResult;
  /** What the sign-in prompt that led here asked to finish; null when none did. */
  action: PendingAction | null;
  /** The edits a session end held, carried across the redirect; null when none were. */
  held: HeldEdits | null;
}

export interface AuthPort {
  /** A lazy port rejects when its client did not load, so a caller can read again. */
  session(): Promise<Session | null>;
  /** `[]` signed out; `null` when a signed-in read failed, so a caller never
   *  mistakes "could not read" for "none connected". The fake never answers
   *  null. */
  identities(): Promise<Identity[] | null>;
  /** Starts the provider redirect; the fake signs the seed's default user in.
   *  A redirect that cannot start is a refusal, answered at once; a started
   *  one leaves the page, so the real port answers only if this page comes
   *  back from the back-forward cache. `after` names the page the redirect
   *  returns to and the action it finishes there; the fake ignores it. */
  signIn(provider: Provider, after?: SignInAfter): Promise<AuthResult>;
  /** Like `signIn`; the fake links in place and answers at once. */
  link(provider: Provider): Promise<AuthResult>;
  unlink(identityId: string): Promise<AuthResult>;
  signOut(scope?: 'local' | 'global'): Promise<AuthResult>;
  deleteAccount(): Promise<AuthResult>;
  onChange(fn: (session: Session | null) => void): () => void;
  /** The outcome of the provider redirect that opened this page, or null
   *  when none did - one answer per page load. A link refused on the
   *  provider's side reaches the page only here. */
  redirectResult(): Promise<AuthRedirect | null>;
}

/** A read of the account's preferences: `prefs: null` is an account with
 *  no row yet; `{ ok: false }` is signed out or a read that failed, never
 *  null, so a failed read cannot pass as an empty account and be seeded
 *  over. */
export type PrefsRead = { ok: true; prefs: Prefs | null } | { ok: false };

/** The signed-in reader's preferences, one row per account
 *  (docs/specs/STATE.md, "Account preferences"). */
export interface PreferencesPort {
  load(): Promise<PrefsRead>;
  /** Replaces the whole row with `p` - a field `p` lacks is gone. Answers
   *  false signed out or refused. */
  save(p: Prefs): Promise<boolean>;
}

/** A write's answer; a refusal is an answer, never a throw. */
export type ListWrite =
  | { ok: true }
  /** No answer: offline, a 5xx, a thrown fetch. The write may be sent again. */
  | { ok: false; error: 'network' }
  /** A count limit (`limit: <key>`); `value` is the limit the database applied. */
  | { ok: false; error: 'limit'; key: string; value: number | null }
  /** Any other refusal by the database; `tooSlow` (only `import` sets it) is a call the
   *  database stopped at its statement timeout, which the same call would reach again;
   *  `artGone` is an item write that names a picture file which is gone, not the owner's,
   *  or queued for deletion (`homebrew: art missing`). */
  | { ok: false; error: 'refused'; reason?: 'tooSlow' | 'artGone' };

/** `{ ok: false }` is signed out or a read that failed, never an empty account. `kept`
 *  names the lists whose revision equals the one the caller holds; their rows are not
 *  sent, and an id in neither `lists` nor `kept` is gone. A limit is null for no limit and
 *  undefined when its read failed, so the caller keeps the limit it knows. */
export type ListsRead =
  | {
      ok: true;
      lists: ListHead[];
      kept?: readonly string[];
      listLimit: number | null | undefined;
      entryLimit: number | null | undefined;
    }
  | { ok: false };

/** The named lists whole; `{ ok: false }` is signed out or a read that failed. */
export type ListRowsRead = { ok: true; lists: ListRow[] } | { ok: false };

/** One write's answer inside an `apply` call: never `network`; `gone` when the row it
 *  edits was deleted or is not the caller's (`P0002`). */
export type ListOpResult =
  Exclude<ListWrite, { error: 'network' }> | { ok: false; error: 'gone' };

/** An `apply` call's answer: a result per write, or the call's own failure. */
export type ListWrites =
  | { ok: true; results: ListOpResult[] }
  /** No answer, a lapsed session or a passing server fault: the call may be sent again. */
  | { ok: false; error: 'network' }
  /** The database failed the call itself (a statement timeout, a defect): the caller
   *  counts it and splits a request that keeps failing; `timeout` is a statement timeout
   *  (`57014`), whose cancelled statement rolled back, so the caller halves it at once. */
  | { ok: false; error: 'fault'; timeout?: true }
  /** The call was refused whole: every write in it is dropped. */
  | { ok: false; error: 'refused' };

/** The signed-in owner's lists (docs/specs/FEATURES.md, "Lists"). Every write is
 *  idempotent on the client-made ids, so a retry cannot duplicate a row. */
export interface ListRepository {
  /** A fresh list or entry id. */
  newId(): string;
  /** The owner's lists, each with its entries' identities in list order (no note,
   *  quantity, price or GM-only flag); the real port orders them newest first, the fake in
   *  its own order. `known` maps a list id to the revision the caller holds: a list still
   *  at that revision answers in `kept`, not in `lists`. */
  list(known?: Readonly<Record<string, number>>): Promise<ListsRead>;
  /** The named lists whole, each with its entries in list order; an id the owner does not
   *  hold answers nothing, and no ids make no request. `{ ok: false }` is signed out or a
   *  read that failed. */
  rows(ids: readonly string[]): Promise<ListRowsRead>;
  /** Applies the writes in order in one request (`apply_list_writes`), each on its own:
   *  a refused write rolls back alone. */
  apply(ops: ListOp[]): Promise<ListWrites>;
  /** Inserts every list and entry in one transaction (`import_lists`), or nothing; a list
   *  id already the caller's is a retry and adds only its missing entries. */
  import(lists: ImportRow[]): Promise<ListWrite>;
  /** The records of the homebrew items `ids` name, of any account (`get_homebrew_items`, at
   *  most 1000 ids a call: more go in several calls); an id with no item answers nothing.
   *  `{ ok: false }` is signed out or a read that failed. */
  items(ids: readonly string[]): Promise<{ ok: true; items: LinkedRow[] } | { ok: false }>;
  /** One homebrew item by its id, for anyone, signed out too (`get_homebrew_item`): the raw
   *  answer, which `itemOf` reads; `item` null for an id no item has. `{ ok: false }` is a
   *  read that failed. */
  item(id: string): Promise<{ ok: true; item: unknown } | { ok: false }>;
}

/** The owner's shares of one list, stopped ones included; `{ ok: false }` is signed out
 *  or a read that failed. */
export type SharesRead = { ok: true; shares: ShareRow[] } | { ok: false };
/** A share made, or why not. */
export type ShareMade =
  { ok: true; id: string; token: string } | Exclude<ListWrite, { ok: true }>;
/** `shared: null` is a link that opens nothing: stopped, deleted, unknown or malformed.
 *  `unchanged` answers a read that named a revision the list has not passed. */
export type SharedRead =
  | { ok: true; shared: SharedRow | null; unchanged?: never }
  | { ok: true; unchanged: true; shared?: never }
  | { ok: false };

/** An account list's share links (docs/specs/FEATURES.md, "Account and browser lists"). The owner
 *  makes and deletes them; anyone holding a token reads the list through it. */
export interface ShareRepository {
  /** The list's shares, stopped ones included; another user's list reads none. */
  list(listId: string): Promise<SharesRead>;
  /** The audience's active share, or a new one (`create_list_share`). */
  create(listId: string, audience: ShareAudience): Promise<ShareMade>;
  /** Stops the share; a stopped one stays as it is (`revoke_list_share`). */
  revoke(shareId: string): Promise<ListWrite>;
  /** The list as the link's audience sees it (`get_shared_list`), signed out too. With
   *  `since`, a list whose revision is at most `since` answers `unchanged`. `held` names
   *  the linked records the page shows by their `rev`: the database leaves an unchanged one
   *  out, and the answer takes it from `held`, so it equals a whole read. */
  read(token: string, since?: number, held?: SharedHeld): Promise<SharedRead>;
  /** The reader's own list id behind the token; null signed out, for another user's
   *  list, or when the read failed. */
  ownerOf(token: string): Promise<string | null>;
  /** Saves a copy of the link's list as the reader's list `id` (`clone_shared_list`);
   *  a second call with the same id copies nothing. */
  clone(token: string, id: string): Promise<ListWrite>;
}

/** A feed's channel joined (`live`) or lost (`down`). */
export type LiveStatus = 'live' | 'down';

/** Private Realtime topics (docs/specs/FEATURES.md, "Account and browser lists"). */
export interface EventsPort {
  /** Joins `topic` on a private channel; `status` reports the join and each loss.
   *  Returns the leave. A message is untyped here; `lib/live.ts` reads it. */
  subscribe(
    topic: string,
    on: { message(event: string, payload: unknown): void; status(s: LiveStatus): void }
  ): () => void;
  /** This page load's id, sent as `x-dhloot-tab` on every PostgREST request. */
  readonly tab: string;
}

/** A request's send: `gone` is a link that opens nothing, `stale` an item the list no
 *  longer holds, `limit` a bound of the function (`limit: <key>`). */
export type RequestSent =
  | { ok: true }
  | { ok: false; error: 'gone' | 'stale' | 'network' | 'refused' }
  | { ok: false; error: 'limit'; key: string; value: number | null };
/** An apply: the count taken, the lines the stock cannot fill, or why not. `gone` is a
 *  request that no longer exists or is not the caller's. */
export type RequestApplied =
  | { ok: true; taken: number }
  | { ok: false; error: 'short'; short: ShortLine[] }
  | { ok: false; error: 'decided' | 'expired' | 'gone' | 'network' | 'refused' };
/** A decline, or why not; the errors read as an apply's. */
export type RequestDeclined =
  { ok: true } | { ok: false; error: 'decided' | 'expired' | 'gone' | 'network' | 'refused' };
/** `{ ok: false }` is signed out or a read that failed, never an empty account. */
export type RequestsRead = { ok: true; requests: RequestHead[] } | { ok: false };
/** `{ ok: false }` is signed out or a read that failed. */
export type RequestLinesRead = { ok: true; requests: OwnerRequest[] } | { ok: false };

/** Purchase requests from a share link to its list's owner (docs/specs/FEATURES.md,
 *  "Account and browser lists"). Any link holder sends; the owner reads and decides. */
export interface RequestRepository {
  /** The signed-in owner's pending requests over all lists, heads only (no lines); expired
   *  rows too (the caller hides them by `expiresAt`). All or nothing. */
  list(): Promise<RequestsRead>;
  /** The pending requests among `ids`, each with its lines; an id that is not pending or
   *  not the caller's is absent. All or nothing. */
  lines(ids: readonly string[]): Promise<RequestLinesRead>;
  /** `id` is made by the caller; the same id again is a replay that inserts nothing and
   *  answers ok. */
  send(id: string, token: string, lines: { item: string; qty: number }[]): Promise<RequestSent>;
  /** Takes the request's counts from its list; `clamp` takes what is there. */
  apply(id: string, clamp: boolean): Promise<RequestApplied>;
  decline(id: string): Promise<RequestDeclined>;
  /** Marks the list's unread requests (and notices) read now (`mark_list_read`): each such
   *  request expires an hour later at most. Only unread rows change. */
  markRead(listId: string): Promise<ListWrite>;
  /** The signed-in owner's change-log rows, newest first: of one list with `listId`, else of
   *  every list, which PostgREST cuts at its row cap (`max_rows`), so only a count reads it.
   *  `{ ok: false }` is signed out or a read that failed. */
  notices(listId?: string): Promise<{ ok: true; notices: NoticeRow[] } | { ok: false }>;
  /** Deletes the list's notices `ids` (the owner's «Скрыть»); a row already gone is ok. */
  hideNotices(listId: string, ids: readonly string[]): Promise<ListWrite>;
}

/** The revision the caller holds of each row, by row id, per table. */
export interface HomebrewKnown {
  books: Readonly<Record<string, number>>;
  items: Readonly<Record<string, number>>;
  cards: Readonly<Record<string, number>>;
}
/** `{ ok: false }` is signed out or a read that failed; a limit is null for no limit and
 *  undefined when its read failed, so the caller keeps the limit it knows. With `kept`
 *  (a read given `HomebrewKnown`), each table's rows are only those whose revision the
 *  caller does not hold, and `kept` names the rest; an id in neither is gone. */
export type HomebrewRead =
  | {
      ok: true;
      books: BookRow[];
      items: ItemRow[];
      cards: CardRow[];
      kept?: { books: string[]; items: string[]; cards: string[] };
      itemLimit: number | null | undefined;
      bookLimit: number | null | undefined;
      cardLimit: number | null | undefined;
    }
  | { ok: false };
/** An update's answer: the row's new revision, or why not. */
export type HomebrewSaved =
  | { ok: true; revision: number }
  | { ok: false; error: 'conflict' | 'gone' }
  | Exclude<ListWrite, { ok: true }>;

/** An import's answer: the counts, or why not; `refused` with `tooSlow` is a call the
 *  database stopped at its statement timeout, as for a lists import. */
export type HomebrewImport =
  { ok: true; counts: HomebrewImported } | Exclude<ListWrite, { ok: true }>;
/** A move's answer: `conflict` - an item's revision is no longer the one sent; `gone` - the
 *  target source or section no longer exists; `refused` - any other refusal, a timeout
 *  included. Nothing moved unless ok. */
export type HomebrewMoved =
  { ok: true } | { ok: false; error: 'conflict' | 'gone' } | Exclude<ListWrite, { ok: true }>;

/** The signed-in author's homebrew
 *  (docs/decisions/2026-09-30-a-homebrew-item-carries-the-whole-catalog-shape.md). Row level
 *  security keeps every row the author's; a create is idempotent on the client-made id. */
export interface HomebrewRepository {
  newId(): string;
  /** A fresh `hb_` key for a source, a section or an item. */
  newKey(): string;
  /** The author's rows; with `known`, only the rows whose revision differs from the one
   *  held (more than 50 changed rows of a table read that table whole). */
  load(known?: HomebrewKnown): Promise<HomebrewRead>;
  createBook(row: NewBookRow): Promise<ListWrite>;
  /** `revision` null writes whatever the row's revision is. */
  updateBook(id: string, content: BookContent, revision: number | null): Promise<HomebrewSaved>;
  removeBook(id: string): Promise<ListWrite>;
  createItem(row: NewItemRow): Promise<ListWrite>;
  /** `art` is sent only when the patch holds it: a text-only save keeps the row's picture. */
  updateItem(
    id: string,
    patch: { content: HomebrewContent; book_id: string | null; art?: string | null },
    revision: number | null
  ): Promise<HomebrewSaved>;
  /** Writes the item's picture alone, over whatever revision the row holds, so it never
   *  overwrites another device's content. With `onlyIfNone` a row that holds a picture
   *  keeps it and answers ok with no change. */
  setArt(id: string, art: string | null, onlyIfNone: boolean): Promise<HomebrewSaved>;
  /** Uploads one file of an own picture (`lib/art.ts` names it) to the public bucket. The
   *  same name again is ok: names are random, so it is this caller's retry. The picture
   *  room refused (`homebrew_art_room`) is `limit` with the key `homebrew_art`. */
  uploadArt(name: string, blob: Blob): Promise<ListWrite>;
  /** Copies another account's own picture `img` (both files) under a new name of the
   *  caller's, for «Сохранить себе»; any failure is `ok: false`. */
  copyArt(img: string): Promise<{ ok: true; name: string } | { ok: false }>;
  removeItem(id: string): Promise<ListWrite>;
  /** Deletes the caller's own items of `ids` (at most 1000) in one request, all or none
   *  (`delete_homebrew_items`); an id of another account or an unknown id is left. */
  removeItems(ids: readonly string[]): Promise<ListWrite>;
  /** A set card or a rule card; its kind never changes after the create. */
  createCard(row: NewCardRow): Promise<ListWrite>;
  updateCard(
    id: string,
    patch: { content: CardContent; book_id: string | null },
    revision: number | null
  ): Promise<HomebrewSaved>;
  removeCard(id: string): Promise<ListWrite>;
  /** Writes a homebrew file's sources, cards and items in one call (`import_homebrew`),
   *  every row or none; a held key is skipped, or rewritten with `update`. */
  import(rows: HomebrewImportRows): Promise<HomebrewImport>;
  /** Moves items to a source (null: the default one) and one of its sections (null: none)
   *  in one call (`move_homebrew_items`), every item or none; each item names the revision
   *  the caller read. */
  moveItems(
    items: readonly { id: string; revision: number }[],
    bookId: string | null,
    section: string | null
  ): Promise<HomebrewMoved>;
}

export type { PrintSetEntry };
/** A print set made, or why not. */
export type PrintSetMade = { ok: true; id: string } | Exclude<ListWrite, { ok: true }>;
/** `set: null` is an id that opens nothing: malformed, unknown, expired, or signed out.
 *  `set` is the raw answer of `get_print_set`, which the print page reads. */
export type PrintSetRead = { ok: true; set: unknown } | { ok: false };

/** Stored print sheets by a short id (docs/specs/META.md, section 3), signed in only. */
export interface PrintSetRepository {
  /** Stores the sheet for the signed-in reader (`create_print_set`); the same sheet again
   *  answers the same id. */
  create(entries: readonly PrintSetEntry[]): Promise<PrintSetMade>;
  /** The set by its id (`get_print_set`); signed out it answers `set: null` with no call. */
  read(id: string): Promise<PrintSetRead>;
}

export type { AppGrant };

/** A connection request on the consent page, read by its authorization id. */
export interface AppRequest {
  /** The client's own name, whatever it registered. */
  name: string;
  /** `appHost` of the address the answer goes back to. */
  host: string;
}

/** `request` is a request to answer; `done` an authorization already answered, whose
 *  address the page goes to with no draw; `gone` an id that opens nothing: unknown,
 *  expired, or the server off. */
export type AppRequestRead =
  | { ok: true; request: AppRequest }
  | { ok: true; done: string }
  | { ok: true; gone: true }
  | { ok: false };

/** The address an answer goes back to; `gone` a request that no retry can answer (expired,
 *  answered elsewhere, or an address the page refuses to open); or a failure that keeps
 *  the page. */
export type AppAnswer = { ok: true; url: string } | { ok: true; gone: true } | { ok: false };

/** `off`: the project's OAuth server is off, so the account page draws no section. */
export type AppsRead = { ok: true; apps: AppGrant[] } | { ok: true; off: true } | { ok: false };

/** The reader's connected apps through the Supabase OAuth 2.1 server, signed in only
 *  (docs/specs/FEATURES.md, "Connect an app"). */
export interface AppRepository {
  details(id: string): Promise<AppRequestRead>;
  /** Approves the request; the caller leaves for the answered address. */
  approve(id: string): Promise<AppAnswer>;
  deny(id: string): Promise<AppAnswer>;
  list(): Promise<AppsRead>;
  /** Ends the grant, its sessions and its refresh tokens; rows stay. */
  revoke(clientId: string): Promise<boolean>;
}

/** Grows one member per release (R1 auth, R1 prefs, R2 lists and shares, R3 events, R4
 *  requests, R7 homebrew, print sets, connected apps, ...). */
export interface CloudPort {
  auth: AuthPort;
  prefs: PreferencesPort;
  lists: ListRepository;
  shares: ShareRepository;
  events: EventsPort;
  requests: RequestRepository;
  homebrew: HomebrewRepository;
  prints: PrintSetRepository;
  apps: AppRepository;
  /** Calls `fn` once for each failed load of a lazy port's client; a port with no lazy
   *  client has none. Returns an unsubscribe. */
  onLoadFailed?(fn: () => void): () => void;
}

/**
 * Redrawing a picture as something the clipboard will accept.
 *
 * The art is WebP and no browser will put WebP on a clipboard, so it goes
 * through a canvas first. Canvas, Image and toBlob do not exist in jsdom, which
 * is why this is a port rather than a helper.
 */
export interface ImagePort {
  /** A PNG of whatever is at `src`. Rejects if it cannot be drawn - a tainted
   *  canvas (D10) among the reasons, indistinguishable here from any other
   *  failure: the caller falls back the same way regardless of why. */
  pngOf(src: string): Promise<Blob>;
  /** D14: saves a blob as a file, the fallback for a clipboard that will not
   *  take the picture. Resolves once the download was triggered - there is
   *  no way to know whether the browser's own save dialog then completed. */
  download(blob: Blob, filename: string): Promise<void>;
}

/** The picture field's decoding and encoding (`ports/media.ts`). */
export interface MediaPort {
  /** Decodes a chosen file in its own orientation; `bad` when the browser cannot. */
  decode(file: Blob): Promise<{ ok: true; image: PictureSource } | { ok: false; error: 'bad' }>;
  /** Draws the source square `rect` into a `side` px square and encodes it; rejects when
   *  the browser encoded another type (Safari answers PNG for WebP). */
  render(
    image: PictureSource,
    rect: ArtRect,
    side: number,
    type: ArtType,
    quality: number
  ): Promise<Blob>;
  /** Whether this browser encodes WebP from a canvas; probed once. */
  webp(): Promise<boolean>;
  /** An object address that draws the blob; `release` frees it. */
  preview(blob: Blob): string;
  release(url: string): void;
}

export interface Env {
  data: DataPort;
  image: ImagePort;
  media: MediaPort;
  /**
   * Where a roll comes from.
   *
   * `Math.random` in a browser, a fixed sequence in a test. Without this a test
   * of a roll can only assert that something came up, which is the assertion
   * that lets a wrong table through.
   */
  random: Random;
  storage: StoragePort;
  clipboard: ClipboardPort;
  share: SharePort;
  router: RouterPort;
  drag: DragPort;
  dialog: DialogPort;
  pwa: PwaPort;
  motion: MotionPort;
  fonts: FontsPort;
  viewport: ViewportPort;
  scroll: ScrollPort;
  page: PagePort;
  clock: ClockPort;
  /** null in an unconfigured build: no cloud control is drawn. */
  cloud: CloudPort | null;
  /** The preview host's origin, no trailing slash (`VITE_PREVIEW_BASE`): a copied item,
   *  list, print or table link goes through it. Empty: every link stays in the app. */
  preview: string;
}
