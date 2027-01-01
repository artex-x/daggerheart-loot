/* The state the whole app shares, and nothing else.
 *
 * docs/specs/STATE.md draws the line: how a page looks is remembered, what was
 * asked on it is not stored. So the language and the starting section live here and go
 * to storage; a search text and a roll live here too, so they outlast a page, but in
 * memory only: they start over on reload on purpose. The kind
 * filter is the one piece of asked-for state the live app shares across
 * pages - Core rules, the alternate tables and search all narrow by the same
 * `S.kind` - so it lives here instead, memory-only and untouched by
 * navigation. A ticked row is shared the same way: the selection bar it
 * raises is drawn by the frame, not by the page, so it lives here for the
 * same reason `menuFor` does, and it still starts over on reload. A filter
 * carried in from yesterday is a state nobody remembers, and the page just
 * looks broken.
 *
 * Everything outside arrives as an `Env`. That is what makes this testable and
 * what stops a component reaching past it. */

import type { Snippet } from 'svelte';
import { SvelteMap, SvelteSet } from 'svelte/reactivity';
import {
  bundleFileName,
  bundleText,
  dataFileName,
  FILE_MAX_BYTES,
  importPlan,
  overBounds,
  toBundle,
  withCopies,
  type Bundle,
  type ImportList,
  type ImportPlan,
  type PlanAccount
} from '../lib/bundle.js';
import {
  entrySource,
  type EntrySource,
  isCloudId,
  limitText,
  linkedOf,
  snapshotRecords,
  type CloudList,
  type SharedList
} from '../lib/cloudLists.js';
import { isArtName, isOwnArt } from '../lib/art.js';
import { buildIndex, type Index } from '../lib/data.js';
import { pathOf } from '../lib/address.js';
import { dict, type Dict, type Msg } from '../lib/dict.js';
import {
  appUrl,
  canonicalHash,
  cardVersion,
  HOMEBREW_HASH,
  homebrewItemHash,
  itemHash,
  keepsTicks,
  legacySource,
  parseHash,
  printSetHash,
  PRINT_MAX,
  recordUrl,
  sectionHash,
  storedListHash,
  stripHash,
  type Route,
  type Site
} from '../lib/hash.js';
import {
  browseIndex,
  copyRows,
  isHomebrewKey,
  isHomebrewRecord,
  ownKeyFor,
  withRecords,
  type HomebrewRecord
} from '../lib/homebrew.js';
import { fewNames, nameOf } from '../lib/i18n.js';
import { plural } from '../lib/plural.js';
import { LIST_PAGE } from '../lib/lists.js';
import type { DrawTier, DrawType } from '../lib/catalogRoll.js';
import type { FrameId } from '../lib/frames.js';
import type { Rarity } from '../lib/money.js';
import { isRoll } from '../lib/nav.js';
import type { Subset } from '../lib/homebrewFile.js';
import type { HeldDraft, HeldEdits, PendingAction, SignInAfter } from '../lib/pending.js';
import { readPrefs, type NotifyGm, type Prefs } from '../lib/prefs.js';
import {
  printSetEntries,
  readPrintSet,
  type PrintSetEntry,
  type PrintSetRow
} from '../lib/printSet.js';
import { isLastOn, pickKinds, type Chosen } from '../lib/std.js';
import { KINDS, type Kind, type Lang, type Record_, type Section } from '../lib/types.js';
import type {
  AuthRedirect,
  AuthResult,
  Band,
  Env,
  ListWrite,
  PrintSetMade,
  Provider,
  Session
} from '../ports/index.js';
import { CloudLists } from './cloudLists.svelte.js';
import { Homebrew } from './homebrew.svelte.js';
import { ItemView } from './itemView.svelte.js';
import { OwnerRequests } from './ownerRequests.svelte.js';
import { RequestSender, type TakenSource } from './requestSender.svelte.js';
import { SharedView } from './sharedView.svelte.js';

const LANG_KEY = 'dhloot.lang.v1';
const HOME_KEY = 'dhloot.home.v1';
const PREFS_KEY = 'dhloot.prefs.v1';
/* The settings a signed-out tab follows when another tab writes them (docs/specs/STATE.md). */
const SETTINGS_KEYS: readonly string[] = [LANG_KEY, HOME_KEY, PREFS_KEY];

const DEFAULT_HOME = '#/roll/std';

/** How often the index, an account list page and a share page re-read the account's
 *  lists, and the relative times move. */
export const LIST_POLL_MS = 45_000;

/* One failed chunk load can be a dropped connection; a second one while online is most
   likely a deploy that removed the file (docs/decisions/
   2026-12-17-a-second-failed-chunk-load-says-a-new-version-is-out.md). */
const STALE_AFTER = 2;

/** The longest a sign-out waits for the account's buffered writes: a write that
 *  hangs must never keep a reader signed in. */
export const SIGN_OUT_WAIT_MS = 5_000;

/** What `dhloot.prefs.v1` holds, whole: the tables view and the print
 *  layout (docs/specs/STATE.md). */
interface LocalPrefs {
  view: 'list' | 'grid';
  printBw: boolean;
  printCompact: boolean;
}

/** Read as untrusted data, the same as every other stored setting: a bad or
 *  missing field falls back to its default rather than breaking the page, and
 *  live's old `{ view }` shape still reads. */
function readLocalPrefs(env: Env): LocalPrefs {
  let p: Prefs = {};
  const raw = env.storage.get(PREFS_KEY);
  try {
    if (raw) p = readPrefs(JSON.parse(raw));
  } catch {
    /* broken JSON: the defaults */
  }
  return {
    view: p.view ?? 'list',
    printBw: p.printBw ?? false,
    printCompact: p.printCompact ?? false
  };
}

/** What a toast offers for the 7000ms it lasts (10000ms for a long one): an undo (`run`), a link to
 *  a page opened in a new tab (`href`), a move to a page of the app (`go`), or the open of a
 *  sheet that parks the toast (`open`). Only `run` takes the focus. The label is built in
 *  the language on screen each time it is drawn. */
export type ToastAction =
  | { label: Msg; run: () => void }
  | { label: Msg; href: string }
  | { label: Msg; go: () => void }
  | { label: Msg; open: () => void };

/** What the add sheet adds: the share bar's ticked entries, the lines of an accepted
 *  request (docs/specs/FEATURES.md, "Purchase requests: the send"), or the records of a
 *  «Вся база» draw, one of each. Memory only. */
export type AddSheetSource =
  | { kind: 'sel' }
  | ({ kind: 'taken' } & TakenSource)
  | { kind: 'draw'; ids: readonly string[] };

/** Off `showToast` in app.js: a plain notice, an error (`role=alert`), or one
 *  with an action - each its own duration, decided by `toastMs` below. */
export interface Toast {
  msg: string;
  mode: '' | 'err' | 'act';
  action?:
    | { label: string; run?: () => void; href?: string; go?: () => void; open?: () => void }
    | undefined;
}

/* What `say` was given: the toast before it is drawn in a language. `arrival` marks the
   new-request toast, the lowest-priority one (docs/specs/FEATURES.md, "Chrome"). */
interface Said {
  msg: Msg;
  mode: Toast['mode'];
  action?: ToastAction | undefined;
  arrival?: true | undefined;
}

/** The Reading Time Rule (DESIGN.md, "Components"): how long each class of toast shows. */
export const TOAST_MS = { plain: 4000, error: 7000, action: 7000, long: 10000 } as const;

/** A toast longer than this in either language takes the long class: a third line in the
 *  360 px toast. */
export const TOAST_LONG_CHARS = 80;

const ARRIVAL_MS = TOAST_MS.action;

/** Returns how long a toast of `mode` shows `msg`: the long class when its text holds an
 *  email address or runs past `TOAST_LONG_CHARS` in either language, so the class is the
 *  same in Russian and English. */
function toastMs(mode: Toast['mode'], msg: Msg): number {
  const long = (['ru', 'en'] as const).some((lang) => {
    const text = msg(dict(lang), lang);
    return text.includes('@') || text.length > TOAST_LONG_CHARS;
  });
  if (long) return TOAST_MS.long;
  return mode === 'act' ? TOAST_MS.action : mode === 'err' ? TOAST_MS.error : TOAST_MS.plain;
}

/* The one list that every id names, or null for none or several. */
function oneList(ids: readonly string[]): string | null {
  const first = ids[0];
  return first !== undefined && ids.every((id) => id === first) ? first : null;
}

/** Settings are read as untrusted data: a bad value falls back, quietly. */
function readLang(env: Env): Lang {
  const v = env.storage.get(LANG_KEY);
  return v === 'ru' || v === 'en' ? v : 'ru';
}

/** The pin an address makes, or null when a pin may not hold it. */
function pinOf(v: string): string | null {
  /* A pinned section has to still be a section. A record or a list is refused
     because it is a snapshot that drifts away from the data. A named table
     survives the same way; a bare `#/tables` is accepted too - live's own
     `homeAllows` (`git show 23c00a6^:app.js`) keeps that shape, for a pin written
     before this fix as much as one typed by hand - but a name outside
     TABLE_IDS is not, because there is nothing specific behind it to reopen.
     `parseHash` cannot tell "no name" from "a name it did not recognize"
     (both come back `table: null`), so the bare case is read off the string
     itself rather than off the route. «Хоумбрю» is pinned by `#/homebrew` alone, one
     pin for every tab; like `#/tables/homebrew`, a build with no sign-in draws it as not
     found, address kept (docs/specs/FEATURES.md, "Homebrew"). */
  if (v === '#/tables/frames') return '#/tables/other_frames';
  if (v === HOMEBREW_HASH) return v;
  /* A pin of a renamed id reads as its slug; `#applyPrefs` then stores the slug
     (docs/specs/STATE.md). */
  const c = canonicalHash(v);
  const r = parseHash(c);
  if (r.kind === 'section') return c;
  if (r.kind === 'tables' && (r.table || stripHash(c) === 'tables')) return c;
  return null;
}

/** The starting section a stored value names, the default for nothing or a
 *  refused value. */
function homeOf(v: string | null): string {
  return (v && pinOf(v)) || DEFAULT_HOME;
}

/** «Вся база»: what the reader chose and drew. */
export interface CatalogRoll {
  mode: 'any' | 'type';
  n: number;
  counts: Record<DrawType, number>;
  tiers: DrawTier[];
  books: string[];
  frames: FrameId[];
  own: boolean;
  results: string[];
}

/** The input and result of each roll mode (docs/specs/STATE.md, "The rule"). */
export interface Rolls {
  std: number;
  alt: { rarity: Rarity; hope: number; fear: number };
  /** One list of records per section: the picked number, and the part a picker chose. */
  one: Partial<Record<string, { n: number; part: string }>>;
  /** Null before the first visit. */
  catalog: CatalogRoll | null;
  /** Where a roll or a typed number set the result: `std`, `alt` or a section of `one`. Any
   *  other page still shows the row it opens on. */
  done: Partial<Record<string, boolean>>;
}

export class AppState {
  readonly env: Env;

  /** The search text of each page for this tab, by page key; no entry is an empty box. */
  readonly asked = new SvelteMap<string, string>();

  /* The alternate pair is not a crit, so the box for one is something a person arrives at. */
  rolls = $state<Rolls>({
    std: 1,
    alt: { rarity: 'common', hope: 1, fear: 2 },
    one: {},
    catalog: null,
    done: {}
  });

  /**
   * The catalog, or null if `data.js` did not load.
   *
   * Built once: it is a few thousand records and nothing about it changes while
   * the page is open. Null is a state the interface has to render, not a crash -
   * see docs/specs/FEATURES.md, "Records". A lists file reads it alone: it holds
   * catalog ids only.
   */
  readonly catalog: Index | null;

  /** The signed-in author's homebrew; null with no sign-in configured. */
  readonly homebrew: Homebrew | null;

  /** The catalog with the signed-in author's own items and own cards, which also apply
   *  to the catalog records they name in `items`: what every page that draws records
   *  reads. The catalog object itself while the account holds neither. */
  index: Index | null = $derived.by(() => {
    const own = this.homebrew?.records ?? [];
    const cards = this.homebrew?.cardRefs ?? [];
    return this.catalog && (own.length || cards.length)
      ? withRecords(this.catalog, own, [], cards)
      : this.catalog;
  });

  /**
   * The «Свои предметы» switch on search and the equipment tables: whether their row pools hold
   * the own items. Memory only, kept across pages like `kinds`, on again at each sign-in
   * (docs/specs/STATE.md).
   */
  homebrewShown = $state(true);

  /** The index search and the equipment tables read their rows and facets from: `index`
   *  without the own items in `searchable` and `allEquip` while the switch is off. */
  browse: Index | null = $derived.by(() =>
    this.index && this.catalog
      ? browseIndex(this.index, this.catalog, this.homebrewShown)
      : this.index
  );

  lang = $state<Lang>('ru');
  /**
   * The address as the app reads it - not always what is in the bar. Live
   * keeps the two independent the same way: `currentRoute` (app.js
   * 3638-3647) returns a route that need not equal `location.hash`. A bare
   * or unreadable address can draw a section while the bar is left as it
   * was, rewritten, or a step behind - see `#fallback`, the constructor, and
   * `docs/specs/ROUTES.md`, "Fallback".
   */
  get hash(): string {
    return this.#hash;
  }
  set hash(h: string) {
    /* The canonical section, never the raw address: a legacy `#/roll/hnf` reads as
       `roll/std`, so the roll job never replays a source switch. */
    const r = parseHash(h);
    if (r.kind === 'section' && isRoll(r.section)) this.#lastRoll = r.section;
    this.#hash = h;
  }
  #hash = $state('');
  /** The last roll section this tab showed; memory only (`STATE.md`). */
  #lastRoll = $state<Section | null>(null);

  /** The address of the roll job: the last roll section of this tab, else the pinned
   *  start section when it is a roll section, else the Core rules (owner, R7). */
  get rollHash(): string {
    if (this.#lastRoll) return sectionHash(this.#lastRoll);
    const pin = parseHash(this.#home);
    if (pin.kind === 'section' && isRoll(pin.section)) return sectionHash(pin.section);
    return DEFAULT_HOME;
  }
  /** Which sources the Core roll draws from. An old section name sets it. */
  source = $state<{ core: boolean; hnf: boolean }>({ core: true, hnf: true });

  /**
   * Which kinds a roll draws - the live `S.kind` (app.js 60): one object shared by
   * Core rules and the alternate tables, never written to storage and left alone by
   * `go()`, `onChange` and `replace()` the way the live `hashchange` listener leaves
   * it - a person who switches consumables off on one screen expects them still off
   * on the next.
   */
  kinds = $state<Chosen<Kind>>({ item: true, consumable: true, equip: true });

  /**
   * The kinds search is narrowed to; every kind on is «Все». Its own object, not
   * `kinds`: a pick of «Снаряжение» turns both loot kinds off, and a roll page would
   * then draw nothing. Memory only, kept across pages like `kinds`.
   */
  searchKinds = $state<Chosen<Kind>>({ item: true, consumable: true, equip: true });

  /**
   * How many times somebody has actually gone somewhere, as opposed to the
   * address being rewritten under them.
   *
   * `go()` counts; `replace()` does not, the same way the live app's
   * `hashchange` listener does not fire on a `replaceState`. A component that
   * has to forget something on navigation - the tables selection, an open
   * modal - watches this rather than `hash`, because a filter pick rewrites
   * the hash without being a navigation.
   */
  navigations = $state(0);

  /**
   * How the last navigation came: `go` for a link or a job the app followed, `history`
   * for Back, Forward and a typed address. A `go` opens its page at the top; a
   * `history` arrival keeps the browser's own scroll restore (docs/specs/FEATURES.md,
   * "Chrome").
   */
  arrival: 'go' | 'history' = 'go';

  /** The signed-in owner's account lists; null in a build with no sign-in configured. */
  readonly cloudLists: CloudLists | null;
  /** The list behind the open share link; null in a build with no sign-in configured. */
  readonly sharedView: SharedView | null;
  /** The homebrew item behind the open `#/h/`; null in a build with no sign-in configured. */
  readonly itemView: ItemView | null;
  /** The signed-in owner's purchase requests; null with no sign-in configured. */
  readonly ownerRequests: OwnerRequests | null;
  /** A share page reader's purchase request; null with no sign-in configured. */
  readonly requestSender: RequestSender | null;
  /** The clock the relative times read: moved every 45 s and when the tab is shown again. */
  now = $state(Date.now());
  /** True while «Сохранить себе» copies a share link's list. */
  cloning = $state(false);
  /** The id of the homebrew item or catalog record «Сохранить себе» copies now, or null. */
  savingItem = $state<string | null>(null);
  /** The id of the homebrew item or catalog record a sign-in left to copy, until its pick
   *  row makes the copy once the account's items are read; forgotten with the pending action
   *  (docs/specs/STATE.md, "Session"). */
  saveItemFor = $state<string | null>(null);
  /** True while a print control makes a print set. */
  printing = $state(false);
  /**
   * Where a sign-in prompt's «Войти» came from and what it started - kept
   * while the reader is on `#/account`, handed to the provider redirect by
   * `signIn`, and forgotten on any navigation to another page
   * (docs/specs/STATE.md, "Session"). Raw: it crosses into sessionStorage.
   */
  signInFor = $state.raw<SignInAfter | null>(null);
  /**
   * The edits a session this tab did not end left unsent: the account's list writes and,
   * once a sign-in prompt is pressed, the editor's draft. Sent after the same user signs in
   * again, here or in another tab; dropped for another user and by the reader's own
   * sign-out (docs/specs/FEATURES.md, "Account and browser lists"). Raw: it crosses into
   * sessionStorage.
   */
  get held(): HeldEdits | null {
    return this.#held;
  }
  set held(v: HeldEdits | null) {
    this.#held = v;
    this.#heldNow = v;
    /* A draft that waits for its editor has no other copy: a closing tab asks, as the open
       editor does. Signed out it does not ask, since the sign-in itself leaves the page. */
    if (!v?.draft) {
      this.#stopHeldGuard?.();
      this.#stopHeldGuard = null;
    } else {
      this.#stopHeldGuard ??= this.env.page.guardUnload(() => !!this.user);
    }
  }
  #held = $state.raw<HeldEdits | null>(null);
  /* `held` outside the reactive graph: an effect's teardown reads a state's value from
     before the change that destroys it, so `carryDraft`'s release reads this one. */
  #heldNow: HeldEdits | null = null;
  #stopHeldGuard: (() => void) | null = null;
  /** The last user signed in on this tab, kept through a sign-out: the editor remounts for
   *  another user only. */
  lastUserId = $state<string | null>(null);
  /* True while this tab's own sign-out or account delete runs: that session end holds
     nothing. */
  #ending = false;
  /* The open editor's draft, or null when it is clean (`carryDraft`). */
  #draftFor: (() => HeldDraft | null) | null = null;
  /* True for the one navigation `askSignIn` makes with held edits: it skips the leave
     check, since the draft goes with the sign-in. */
  #leaveFree = false;
  #stopOnline: (() => void) | null = null;
  /* The action a sign-in finishes once the account's lists are read. A
     navigation or a sign-out forgets it, so it never runs on another page
     or for the next user. */
  #pending: PendingAction | null = null;
  #listPoll: ReturnType<typeof setInterval> | null = null;
  /* The one page with unsaved edits asks before any navigation leaves it. */
  #leaveCheck: (() => boolean) | null = null;
  /* `ownKeyFor`'s answers, for the user and the own items array they were made for. */
  // eslint-disable-next-line svelte/prefer-svelte-reactivity -- a memo, never drawn
  #keyMemo = new Map<string, string>();
  #keyMemoUser: string | null = null;
  #keyMemoItems: readonly unknown[] | null = null;
  /* `<userId>\n<ref>` to the key of that user's last «Сохранить себе» of that source whose
     answer was lost; memory only, so a key never reaches another account. */
  // eslint-disable-next-line svelte/prefer-svelte-reactivity -- never drawn
  #copyRetry = new Map<string, string>();

  /**
   * Which opener's add-to-list menu is open, app-wide - a record id on a
   * card, or an id the bar and the shared page will use once they exist.
   * One at a time, the way `S.menuFor` is: opening one closes any other.
   */
  menuFor = $state('');

  /**
   * The ids ticked on the current page, app-wide - a table's rows, and
   * search's rows. It lives here rather than on the
   * page component because the selection bar is drawn by the frame, not by
   * the page: `Shell.svelte` renders it for whichever screen is current.
   *
   * Memory only, cleared on a real navigation and left alone by `replace()` -
   * the same rule `menuFor` follows and the live app's own `hashchange`
   * listener (`S.sel = {}`). A filter pick or a search keystroke does not
   * touch it; a route change does, because a selection belongs to the page it
   * was made on, not to whatever page loads next.
   */
  readonly sel = new SvelteSet<string>();

  /**
   * The count a person narrowed a ticked shared-list entry to - a taken
   * count (docs/specs/FEATURES.md, "Lists"). An id with no count here takes
   * its whole stock. Memory only, and cleared with `sel`: a count never
   * outlives the tick it belongs to.
   */
  readonly picked = new SvelteMap<string, number>();

  /** Sets the taken count of one ticked entry. */
  pick(id: string, n: number): void {
    this.picked.set(id, n);
  }

  /* An unanswered "notify the owner?" question belongs to the ticks it asks about. */
  #clearTicks(): void {
    this.sel.clear();
    this.picked.clear();
    this.selecting = false;
    this.requestSender?.dismiss();
  }

  /**
   * The selection mode of the catalog: the ticks show after «Выбрать» and
   * leave with «Снять выделение». Memory only (docs/specs/STATE.md).
   */
  selecting = $state(false);

  /** The ids the open list page draws: the selection bar's «Все» ticks these. */
  selectable = $state.raw<readonly string[]>([]);

  /** Sets the ids the open list page draws; the page clears them when it leaves. */
  setSelectable(ids: readonly string[]): void {
    this.selectable = ids;
  }

  /** «Все»: ticks every drawn row, or unticks them with their taken counts. */
  tickDrawn(on: boolean): void {
    for (const id of this.selectable) {
      if (on) this.sel.add(id);
      else {
        this.sel.delete(id);
        this.picked.delete(id);
      }
    }
  }

  /** The layout band: DESIGN.md, "The Two Breakpoints Rule". */
  band = $state<Band>('wide');
  /** From 1440 px: the editor's preview draws as the dossier. */
  large = $state(false);
  /** A window of 480 px of height or less (`ViewportPort.short`). */
  short = $state(false);

  /**
   * A page's own selection bar, drawn by `SelBar` in the bar's one place in place of its
   * own: the owner's list page sets it while its selection mode is on, so its ticks stay
   * page state (docs/specs/STATE.md, "Lists"). Memory only.
   */
  pageBar = $state.raw<Snippet | null>(null);

  /* The «Хоумбрю» tabs and the source chips keep the ticks (`keepsTicks`). */
  #clearTicksOnLeave(from: Route): void {
    if (!keepsTicks(from, this.route)) this.#clearTicks();
  }

  /**
   * What the open shared page shows - the live `S.shared` (`git show 23c00a6^:app.js`,
   * 3140-3141). Set by `SharedListPage` while mounted, null on every other
   * page: the route gate is done here by mount. Every add-to-list menu on the shared page - the bar's, a
   * card's - reads this to copy the entry's qty, price and players' note along.
   */
  shared = $state<SharedList | null>(null);

  #said = $state.raw<Said | null>(null);
  /** What the toast is showing, or nothing, in the language on screen: a
   *  language switch redraws it and leaves its clock alone. `Shell.svelte`
   *  renders it. */
  toast: Toast | null = $derived.by(() => {
    const s = this.#said;
    if (!s) return null;
    const t = this.t;
    const lang = this.lang;
    return {
      msg: s.msg(t, lang),
      mode: s.mode,
      action:
        s.action &&
        ('run' in s.action
          ? { label: s.action.label(t, lang), run: s.action.run }
          : 'go' in s.action
            ? { label: s.action.label(t, lang), go: s.action.go }
            : 'open' in s.action
              ? { label: s.action.label(t, lang), open: s.action.open }
              : { label: s.action.label(t, lang), href: s.action.href })
    };
  });
  /** The add sheet that is open, or null: the share bar's «В список» and the accepted
   *  request's toast open it. One at a time; memory only (docs/specs/STATE.md). */
  addSheet = $state.raw<AddSheetSource | null>(null);
  /** The records of a «Вся база» draw that a sign-in return brings back, until the page
   *  shows them (docs/specs/STATE.md, `dhloot.auth.return`). */
  drawReturn = $state.raw<readonly string[] | null>(null);
  /* The accepted request's toast while its add sheet is open: the toast and the time it had
     left. It returns when the sheet closes with no add, and is dropped by an add. */
  #parked: { said: Said; left: number } | null = null;
  /** True while `RecordModal`'s modal dialog is open, set after its
   *  `showModal()`; the toast is drawn inside the dialog then
   *  (`Toast.svelte`). `RecordModal` is the only writer. */
  dialogOpen = $state(false);
  #toastTimer: ReturnType<typeof setTimeout> | null = null;
  /* An action toast's deadline while it runs, and its time left while held. */
  #toastDue = 0;
  #toastLeft: number | null = null;
  /* A plain message or the arrival toast said while an error or an action toast shows: it
     waits for that toast's end (owner, 2026-10-08). One waits; a newer plain message takes
     its place. */
  #waiting: Said | null = null;
  /* The list id of each new purchase request the arrival toast tells of, while it shows,
     waits or is held for a hidden tab; null otherwise. */
  #arrival = $state.raw<string[] | null>(null);
  #arrivalHeld = false;
  #arrivalLast: string[] = [];
  /** The list whose Requests panel takes the focus once drawn (`RequestsPanel.svelte`), set
   *  by the arrival toast's action and cleared by the panel or by leaving that list. */
  requestsFocus = $state<string | null>(null);

  #home = $state(DEFAULT_HOME);
  /** The default tables view, list or grid, set by the Display section and
   *  the account and stored in `dhloot.prefs.v1` (`STATE.md`, "Account
   *  preferences"). */
  #tablesView = $state<'list' | 'grid'>('list');
  /** The default print layout, color or black-and-white and standard or
   *  compact, set by the Display section and the account and stored beside
   *  the tables view (docs/specs/FEATURES.md, "Print"). */
  #printBW = $state(false);
  #printCompact = $state(false);
  /** The value a page switch picked for this visit, `null` to follow the
   *  default; memory only, so a reload drops it (`STATE.md`, "The rule"). */
  #tablesViewNow = $state<'list' | 'grid' | null>(null);
  #printBWNow = $state<boolean | null>(null);
  #printCompactNow = $state<boolean | null>(null);
  /** The remembered answer to "notify the list owner?": in the account row
   *  only, so it starts at `ask` for every user and signed out. */
  #notifyGm = $state<NotifyGm>('ask');
  /** How many lists the index draws - kept for the session so a return from
   *  a list page shows the same cards; a reload starts at `LIST_PAGE`
   *  (`STATE.md`'s "Lists" group). */
  listsShown = $state(LIST_PAGE);
  /** Whether the footer offers the install guide: inside the installed app it
   *  is done (`FEATURES.md`, "Chrome"). */
  readonly showInstall: boolean;
  /**
   * Who is signed in: `undefined` until the cloud has answered, `null`
   * signed out, and `null` from the start in a build with no sign-in
   * configured (`env.cloud` null). The header draws its account control
   * only once this is known, so a signed-in reader never sees «Войти» flash.
   */
  user = $state<Session | null | undefined>(undefined);
  /** The provider a link was refused for because its identity belongs to
   *  another account - drawn in that provider's row on `#/account` until
   *  the next account action there. */
  alreadyLinked = $state<Provider | null>(null);
  /** Whether this page load's code is most likely older than the deploy: a second chunk
   *  load failed while online. A reload clears it (docs/specs/STATE.md). */
  stale = $state(false);
  #chunkFails = 0;
  #staleSaid = false;
  /* Whether the session read failed because the account client did not load, and the
     read to try again; `#watchAccount` sets the closure. */
  #accountUnread = false;
  #rereadAccount: (() => void) | null = null;
  #stopRouter: (() => void) | null = null;
  #stopLinks: (() => void) | null = null;
  #stopAuth: (() => void) | null = null;
  #stopHidden: (() => void) | null = null;
  #stopSettings: (() => void) | null = null;
  #stopBand: (() => void) | null = null;
  /* The account sync (docs/specs/STATE.md, "Account preferences"): whether
     `#watchAccount` is listening, the user whose row was last pulled, how
     many local edits there have been (a pull that sees it move drops its
     answer), whether the newest save was refused, the save in flight, and
     whether another was asked for meanwhile. */
  #watching = false;
  #prefsFor: string | null = null;
  #edits = 0;
  #prefsUnsaved = false;
  #saving: Promise<void> | null = null;
  #savePending = false;
  /** The hash `go()` itself just wrote, so the router's own change handler
   *  can tell "the app just navigated" apart from "the address changed
   *  underneath it" and not process the same navigation twice. Real
   *  browsers fire `hashchange` asynchronously, after `go()` has already
   *  returned, so this has to survive until then rather than being read and
   *  cleared inline. */
  #expectHash: string | null = null;

  constructor(env: Env) {
    this.env = env;
    const loot = env.data.load();
    this.catalog = loot ? buildIndex(loot) : null;
    /* A stored choice wins; an English address stores English only when nothing is
       stored (docs/specs/I18N.md). */
    const stored = env.storage.get(LANG_KEY);
    if (stored !== 'ru' && stored !== 'en' && env.router.lang() === 'en') {
      this.lang = 'en';
      env.storage.set(LANG_KEY, 'en');
    } else this.lang = readLang(env);
    this.#home = homeOf(env.storage.get(HOME_KEY));
    this.band = env.viewport.band();
    this.large = env.viewport.large();
    this.short = env.viewport.short();
    const local = readLocalPrefs(env);
    this.#tablesView = local.view;
    this.#printBW = local.printBw;
    this.#printCompact = local.printCompact;
    if (!env.cloud) this.user = null;
    this.showInstall = !env.pwa.standalone();
    const say = (msg: Msg, error?: boolean): void => {
      this.say(msg, { error });
    };
    const cloud = env.cloud;
    this.homebrew = cloud
      ? new Homebrew(cloud.homebrew, {
          tab: () => cloud.events.tab,
          refreshLists: () => this.cloudLists?.refresh() ?? Promise.resolve()
        })
      : null;
    this.ownerRequests = cloud
      ? new OwnerRequests(cloud.requests, {
          flush: () => this.cloudLists?.flushNow() ?? Promise.resolve(true),
          refreshLists: () => this.cloudLists?.refresh() ?? Promise.resolve(),
          say,
          tab: () => cloud.events.tab,
          arrived: (ids) => {
            this.#arrive(ids);
          }
        })
      : null;
    this.cloudLists = cloud
      ? new CloudLists(
          cloud.lists,
          say,
          () => this.t,
          {
            events: cloud.events,
            random: env.random,
            requests: this.ownerRequests ?? undefined,
            homebrew: this.homebrew ?? undefined
          },
          (key) => this.sourceOf(key)
        )
      : null;
    this.requestSender = cloud
      ? new RequestSender(cloud.requests, {
          newId: () => cloud.lists.newId(),
          say,
          canAdd: () =>
            this.newListTarget === 'cloud' &&
            this.cloudLists?.status === 'ready' &&
            this.addSheet === null,
          offer: (source) => {
            this.#offerAdd(source);
          },
          recordOf: (key) => this.linkedRecord(key),
          reread: () => {
            void this.sharedView?.refresh();
          },
          notifyGm: () => this.notifyGm,
          setNotifyGm: (v) => {
            this.setNotifyGm(v);
          }
        })
      : null;
    this.sharedView = env.cloud
      ? new SharedView(env.cloud.shares, {
          events: env.cloud.events,
          random: env.random,
          request: (m) => {
            this.requestSender?.decided(m);
          }
        })
      : null;
    this.itemView = env.cloud ? new ItemView(env.cloud.lists, () => this.catalog) : null;

    /* A bare address opens the pinned section - but only at boot, and only a
       bare one: a link to a record or a shared list must not be overridden by
       a preference. Live's own boot check (`git show 23c00a6^:app.js`): an assignment,
       not a replaceState, so a non-default pin still pushes a history entry
       (Back leaves the bare address rather than returning to it); a default
       pin - nothing to add - leaves the bar at the bare root. An
       unreadable address at boot is rule 2, below, same as on navigation. Either
       way the bar is rewritten in the path form of the language on screen, which
       also turns an old `#/` address into its path in the same entry. */
    const first = env.router.hash();
    if (first === '' || first === '#' || first === '#/') {
      this.hash = this.#home;
      env.router.replace('#/', this.lang, null);
      if (this.#home !== DEFAULT_HOME) env.router.navigate(this.hash, this.lang);
    } else {
      this.hash = this.#fallback(first);
      if (this.hash === first)
        env.router.replace(first, this.lang, this.#barVersion(first) ?? null);
    }
    this.#applySource();
  }

  /**
   * What a non-boot address resolves to, and what it does to the bar -
   * live's `currentRoute` fallback (`git show 23c00a6^:app.js`), reused by the
   * constructor for its own non-bare branch since an unreadable address is
   * answered the same way at boot or on navigation. A bare address here is
   * navigation's own rule, distinct from boot's above: it draws the default
   * section, never the pinned one, and touches nothing.
   */
  #fallback(h: string): string {
    if (h === '' || h === '#' || h === '#/') return DEFAULT_HOME;
    if (parseHash(h).kind !== 'unknown') return h;
    this.env.router.replace(this.#home, this.lang, null);
    return this.#home;
  }

  /** The `?v` the bar carries for `hash`: a catalog record's card version, at once
   *  (docs/specs/CONTRACTS.md section 5). An item and a share link set theirs through
   *  `setBarVersion` once read; every other address carries none. */
  #barVersion(hash: string): string | undefined {
    const r = parseHash(hash);
    if (r.kind !== 'record' || isHomebrewKey(r.id)) return undefined;
    return this.env.data.cardVersion(r.id);
  }

  /** Writes `v` into the bar of `hash` once its page has read it; nothing when the
   *  reader has left `hash` meanwhile. */
  setBarVersion(hash: string, v: string | undefined): void {
    if (hash !== this.hash) return;
    this.env.router.replace(hash, this.lang, v ?? null);
  }

  /** The path form of `hash` in the language on screen: every rendered in-app link. */
  href(hash: string): string {
    return pathOf(hash, this.lang);
  }

  /** Starts listening. Returns a stop, so a test does not leak a listener. */
  start(): () => void {
    this.#stopRouter = this.env.router.onChange((h) => {
      /* `go()` already did all of this synchronously for the hash it
         just wrote - a real browser's `hashchange` for that same write still
         fires, only asynchronously, and without this guard it was processed
         a second time, double-counting `navigations` for anyone who had
         called `start()`. */
      if (h === this.#expectHash) {
        this.#expectHash = null;
        return;
      }
      /* A refused leave puts the address back: the page with the edits stays. */
      if (h !== this.hash && !this.#mayLeave()) {
        this.env.router.replace(this.hash, this.lang, this.#barVersion(this.hash) ?? null);
        return;
      }
      const from = this.route;
      this.hash = this.#fallback(h);
      /* A typed old `#/` address leaves the bar in its path form, in the same entry. */
      if (this.hash === h) {
        this.env.router.replace(h, this.lang, this.#barVersion(h) ?? null);
      }
      this.#forgetSignIn();
      this.#forgetPending();
      this.#forgetRequestsFocus();
      this.arrival = 'history';
      this.navigations++;
      this.menuFor = '';
      this.closeAddSheet('left');
      this.#clearTicksOnLeave(from);
      this.#applySource();
    });
    this.#stopLinks = this.env.router.onLink((h) => {
      this.go(h);
    });
    this.#stopBand = this.env.viewport.onchange((b) => {
      this.band = b;
      this.large = this.env.viewport.large();
      this.short = this.env.viewport.short();
    });
    this.#stopSettings = this.env.storage.onExternalChange((key) => {
      if (key === null || SETTINGS_KEYS.includes(key)) this.#followSettings();
    });
    this.#watchAccount();
    if (this.cloudLists) {
      this.#listPoll = setInterval(() => {
        this.#pollLists();
      }, LIST_POLL_MS);
      /* A hidden or closing tab sends the account's buffered writes at once. */
      this.#stopHidden = this.env.page.onHidden(() => {
        void this.cloudLists?.flushNow();
      });
      /* A write that waits for the network goes when the connection returns, not at the
         next 15 s retry. */
      this.#stopOnline = this.env.page.onOnline(() => {
        if (this.#accountUnread) this.#rereadAccount?.();
        if (this.cloudLists?.sync === 'failed') this.cloudLists.retry();
      });
    }
    return () => {
      this.stop();
    };
  }

  /* The session, and how a provider redirect that opened this page ended.
     A change notification always wins over the first `session()` answer,
     which may have been read before it. The storage port's `null` signal
     (shown again, a back-forward-cache restore) refetches the account's
     preferences, or saves them when the last save was refused. */
  #watchAccount(): void {
    const cloud = this.env.cloud;
    if (!cloud) return;
    let live = true;
    let notified = false;
    this.#watching = true;
    /* Every failed load of the account client counts, whichever call started it: the
       session read, «Войти», a share or item page, another tab's sign-in. */
    const offFailed = cloud.onLoadFailed?.(() => {
      this.#chunkFailed(false, true);
    });
    const off = cloud.auth.onChange((s) => {
      notified = true;
      this.#setUser(s);
    });
    const offShown = this.env.storage.onExternalChange((key) => {
      if (key !== null) return;
      this.now = Date.now();
      if (this.#arrivalHeld) {
        this.#arrivalHeld = false;
        this.#sayArrival();
      }
      this.#refreshShared(true);
      if (this.route.kind === 'item') void this.itemView?.refresh();
      if (this.#accountUnread) this.#rereadAccount?.();
      if (!this.user) return;
      if (this.#prefsUnsaved) this.#saveAccount();
      else void this.#pull();
      void this.cloudLists?.refresh().then(() => {
        this.#runPending();
      });
      void this.ownerRequests?.read();
      void this.homebrew?.read();
    });
    this.#stopAuth = () => {
      live = false;
      this.#watching = false;
      this.#accountUnread = false;
      this.#rereadAccount = null;
      offFailed?.();
      off();
      offShown();
    };
    const read = (): void => {
      this.#accountUnread = false;
      void cloud.auth.session().then(
        (s) => {
          if (live && !notified) this.#setUser(s);
        },
        () => {
          if (!live) return;
          /* The account client did not load (`onLoadFailed` counted it): read again on the
             next visible tick, when shown again and when the connection returns. */
          this.#accountUnread = true;
          if (!notified) this.#setUser(null);
        }
      );
      void cloud.auth.redirectResult().then(onRedirect);
    };
    const onRedirect = (r: AuthRedirect | null): void => {
      if (!live || !r) return;
      /* A refused or cancelled consent keeps the held edits too: the plate offers the
         sign-in again. The answer can come before the session is known. */
      if (r.held) this.held = r.held;
      this.#resendHeld();
      if (r.result.ok) {
        /* The real port has already put the address back to the prompt's page. */
        if (r.action) {
          this.#pending = r.action;
          this.#runPending();
        }
        return;
      }
      if (r.kind === 'link' && r.result.error === 'alreadyLinked' && r.provider) {
        this.alreadyLinked = r.provider;
      } else {
        this.say((t) => t.accountFailed, { error: true });
      }
    };
    this.#rereadAccount = read;
    read();
  }

  /* A new user pulls the account's preferences and lists; the same user
     again (a token refresh) pulls nothing. Signing out clears nothing local,
     but no account list stays on screen. A session end this tab did not start
     holds the unsent edits for the same user; another user drops them. */
  #setUser(s: Session | null): void {
    const was = this.#prefsFor;
    this.user = s;
    if (!s) {
      this.#prefsFor = null;
      this.#notifyGm = 'ask';
      if (was !== null) {
        this.#forgetPending();
        this.#forgetAsked();
        this.#listsSignedOut(!this.#ending, was);
      }
      return;
    }
    this.lastUserId = s.userId;
    if (this.held && this.held.user !== s.userId) this.held = null;
    if (s.userId === this.#prefsFor) return;
    if (was !== null) this.#forgetAsked();
    this.#prefsFor = s.userId;
    this.#prefsUnsaved = false;
    /* One user's answer never seeds another's row. */
    this.#notifyGm = 'ask';
    /* One user's choice never hides another user's items. */
    this.homebrewShown = true;
    void this.#pull();
    const lists = this.cloudLists;
    if (lists) {
      this.closeAddSheet('left');
      lists.clear();
      this.ownerRequests?.clear();
      this.#dropArrival();
      this.homebrew?.clear();
      void this.homebrew?.load();
      void lists.load().then(() => {
        /* The owner's topic from the first read until sign-out, on every route. */
        if (this.#prefsFor === s.userId) {
          lists.watch(s.userId);
          void this.ownerRequests?.read();
        }
        this.#runPending();
      });
    }
  }

  /** «Повторить» after a failed read of the account: reads again, then runs the action a
   *  sign-in left. */
  async retryLists(): Promise<void> {
    await this.cloudLists?.load();
    this.#runPending();
  }

  /** Downloads the account's lists as one lists file: every list, or the lists `ids` names,
   *  in the index's order. A file past the schema's bounds or the import's 5 MiB still
   *  downloads whole, and a toast says why it cannot be imported whole
   *  (docs/specs/FEATURES.md, "Account and browser lists"). The entries of the lists this
   *  tab has not read are read first; a failed read downloads nothing. */
  async exportLists(ids?: readonly string[]): Promise<void> {
    const store = this.cloudLists;
    if (!store) return;
    /* The ids are taken at the press: a list a re-read brings during the entries read has
       heads only, and the file is the account at the press. */
    const taken = ids ? [...ids] : store.lists.map((l) => l.id);
    const named = (): CloudList[] => store.lists.filter((l) => taken.includes(l.id));
    if (!this.#homebrewReady(named())) return;
    if (!(await store.detail(taken))) {
      this.say((t) => t.accountFailed, { error: true });
      return;
    }
    /* The read replaced the list objects. */
    const lists = named();
    const now = this.#exportedAt();
    const { b, skipped } = this.#bundle(lists, now);
    const bytes = new TextEncoder().encode(bundleText(b));
    try {
      await this.env.image.download(
        new Blob([bytes], { type: 'application/json' }),
        bundleFileName(lists, now)
      );
    } catch {
      this.say((t) => t.accountFailed, { error: true });
      return;
    }
    this.#warnBounds(b, skipped, bytes.length, 0);
  }

  /** Downloads «Скачать мои данные»: a store-only zip holding `lists.json`, the lists file
   *  of every account list, then `homebrew.json`, the account's whole homebrew file, when it
   *  holds a source, a card or an item (docs/specs/CONTRACTS.md section 4). */
  async exportData(): Promise<void> {
    const store = this.cloudLists;
    if (!store) return;
    if (!this.#homebrewReady(null)) return;
    /* As `exportLists`: the lists of the press, so none in the file has heads only. */
    const taken = store.lists.map((l) => l.id);
    if (!(await store.detail(taken))) {
      this.say((t) => t.accountFailed, { error: true });
      return;
    }
    const now = this.#exportedAt();
    const { b, skipped } = this.#bundle(
      store.lists.filter((l) => taken.includes(l.id)),
      now
    );
    const own = this.homebrew;
    const encode = (text: string): Uint8Array => new TextEncoder().encode(text);
    const listsBytes = encode(bundleText(b));
    let homebrewSize = 0;
    const zip = await this.chunk(() => import('../lib/zip.js'));
    const withHomebrew =
      !!own && (own.books.length > 0 || own.cards.length > 0 || own.items.length > 0);
    const f =
      zip && withHomebrew ? await this.chunk(() => import('../lib/homebrewFile.js')) : null;
    if (!zip || (withHomebrew && !f)) {
      if (!this.stale) this.say((t) => t.accountFailed, { error: true });
      return;
    }
    try {
      const { zipStored } = zip;
      const files = [{ name: 'lists.json', bytes: listsBytes }];
      if (own && f) {
        const text = f.homebrewText(f.toHomebrewFile(own.books, own.items, own.cards, now));
        const homebrewBytes = encode(text);
        homebrewSize = homebrewBytes.length;
        files.push({ name: 'homebrew.json', bytes: homebrewBytes });
      }
      const bytes = zipStored(files, now);
      await this.env.image.download(
        new Blob([bytes], { type: 'application/zip' }),
        dataFileName(now)
      );
    } catch {
      this.say((t) => t.accountFailed, { error: true });
      return;
    }
    this.#warnBounds(b, skipped, listsBytes.length, homebrewSize);
  }

  /** Downloads a homebrew file: one source with its items and cards, or the ticked items
   *  (`subsetOf`). `name` is the source's name on screen, null for ticked items, which take
   *  a dated name (docs/specs/FEATURES.md, "Homebrew"). */
  async exportHomebrew(pick: Subset, name: string | null): Promise<void> {
    const own = this.homebrew;
    if (!own || !this.#homebrewReady(null)) return;
    const now = this.#exportedAt();
    const f = await this.chunk(() => import('../lib/homebrewFile.js'));
    if (!f) {
      if (!this.stale) this.say((t) => t.accountFailed, { error: true });
      return;
    }
    try {
      const rows = f.subsetOf(own, pick);
      const text = f.homebrewText(f.toHomebrewFile(rows.books, rows.items, rows.cards, now));
      await this.env.image.download(
        new Blob([text], { type: 'application/json' }),
        f.homebrewFileName(name, now)
      );
    } catch {
      this.say((t) => t.accountFailed, { error: true });
    }
  }

  /* A download that writes own items waits for the account's homebrew, so a file never
     silently lacks them: the zip and a homebrew file always, a lists file when one of its
     lists holds an own key. False after the toast. */
  #homebrewReady(lists: readonly CloudList[] | null): boolean {
    const own = this.homebrew;
    if (!own || own.status === 'ready') return true;
    if (lists && !lists.some((l) => l.ids.some(isHomebrewKey))) return true;
    this.say((t) => t.hbNotReady, { error: true });
    return false;
  }

  /* The export's moment: the test build's fixed clock names a known file. */
  #exportedAt(): Date {
    // eslint-disable-next-line svelte/prefer-svelte-reactivity -- a moment read once, never state
    return new Date(this.env.clock.now());
  }

  /* The lists file. A homebrew entry carries the snapshot of its live item: the own record
     of its key, else the linked record of another account's item; one with neither is left
     out and counted (docs/specs/CONTRACTS.md section 4). */
  #bundle(lists: readonly CloudList[], now: Date): { b: Bundle; skipped: number } {
    const byId = this.index?.byId;
    const own = this.homebrew;
    const { bundle: b, skipped } = toBundle(
      lists,
      (id) => {
        const it = byId?.get(id);
        return it ? nameOf(it, this.lang) : undefined;
      },
      this.t.untitled,
      now,
      (id, list) => own?.records.find((r) => r.id === id) ?? linkedOf(list)[id] ?? null
    );
    return { b, skipped };
  }

  /* Not an error: the file downloaded. `listsSize` and `homebrewSize` are the UTF-8 bytes of
     the lists file and of the zip's `homebrew.json` (0 when none), each read against the
     import's 5 MiB. */
  #warnBounds(b: Bundle, skipped: number, listsSize: number, homebrewSize: number): void {
    const { many, long } = overBounds(b);
    const big = listsSize > FILE_MAX_BYTES;
    const over = many || long.length > 0 || big;
    const homebrewBig = homebrewSize > FILE_MAX_BYTES;
    if (!over && !skipped && !homebrewBig) return;
    this.say((t, lang) =>
      [
        over ? t.exportOverBounds : '',
        big ? t.exportBig : '',
        many ? t.exportManyLists : '',
        long.length
          ? t.exportLongLists.replace(
              '%s',
              fewNames(
                long.map((n) => t.quoted.replace('%s', n)),
                t
              )
            )
          : '',
        homebrewBig ? t.exportHomebrewBig : '',
        skipped ? plural(skipped, t.exportHomebrewSkippedN, lang) : ''
      ]
        .filter(Boolean)
        .join(' ')
    );
  }

  /* `hold`: the session ended without this tab's own sign-out, so the unsent writes and
     a dirty editor are held for `user` before the stores clear, and a held list's page
     stays where it is. */
  #listsSignedOut(hold: boolean, user: string): void {
    if (hold) {
      const ops = this.cloudLists?.unsent() ?? [];
      const draft = this.#draftFor?.() ?? null;
      if (ops.length || draft) {
        const kept = this.held?.user === user ? this.held.draft : undefined;
        this.held = { user, ops, ...(kept ? { draft: kept } : {}) };
        this.say((t) => t.sessionEnded, { error: true });
      }
    } else {
      this.held = null;
    }
    this.closeAddSheet('left');
    this.cloudLists?.clear();
    this.ownerRequests?.clear();
    this.#dropArrival();
    this.homebrew?.clear();
    const r = this.route;
    if (!this.held && r.kind === 'storedList' && isCloudId(r.listId)) {
      this.replace(sectionHash('lists'));
    }
  }

  /* Sends the held writes once the same user is signed in and the account is read; another
     user drops them. The ops leave `held` before the send, so a second call sends nothing
     twice; a draft stays for the editor (`takeHeldDraft`). */
  #resendHeld(): void {
    const held = this.held;
    const lists = this.cloudLists;
    if (!held || !this.user || lists?.status !== 'ready') return;
    if (held.user !== this.user.userId) {
      this.held = null;
      return;
    }
    this.held = held.draft ? { user: held.user, ops: [], draft: held.draft } : null;
    if (held.ops.length) lists.resend(held.ops);
  }

  /* A share page re-reads its list, signed in or not; the poll only while its
     Realtime topic is not joined (`always` is the shown-again signal). */
  #refreshShared(always = false): void {
    const view = this.sharedView;
    if (this.route.kind === 'share' && (always || !view?.live)) void view?.refresh();
  }

  /* The index and an account list page re-read while they are on screen and the
     owner's topic is not joined; a failed first read is retried on every route.
     `#/h/` has no topic and re-reads on every tick, signed out too. */
  #pollLists(): void {
    /* A hidden tab reads nothing: the shown-again signal reads everything again. */
    if (!this.env.page.visible()) return;
    if (this.#accountUnread) this.#rereadAccount?.();
    this.now = Date.now();
    this.#refreshShared(false);
    if (this.route.kind === 'item') void this.itemView?.refresh();
    const lists = this.cloudLists;
    if (!lists || !this.user) return;
    const r = this.route;
    const shown =
      (r.kind === 'section' && r.section === 'lists') ||
      (r.kind === 'storedList' && lists.get(r.listId) !== undefined);
    const retry = lists.status === 'error';
    if ((shown && !lists.live) || retry) {
      void lists.refresh().then(() => {
        this.#runPending();
      });
    }
    if (shown && !lists.live) void this.ownerRequests?.read();
    const homebrew = this.homebrew;
    if (
      homebrew &&
      ((this.#ownItemsOnScreen() && !lists.live) || homebrew.status === 'error')
    ) {
      void homebrew.read();
    }
  }

  /* A page that draws own items: the homebrew pages, an own record and their table. */
  #ownItemsOnScreen(): boolean {
    const r = this.route;
    return (
      r.kind === 'homebrew' ||
      r.kind === 'homebrewItem' ||
      (r.kind === 'record' && isHomebrewKey(r.id)) ||
      (r.kind === 'tables' && r.table === 'homebrew')
    );
  }

  /**
   * Returns the record of another account's item that `key` names, with its `hid`: the open
   * share's first (the view holds a projection only while `#/s/` is on screen), then the
   * first one an account list links. Such a record is drawn only where a list carries it:
   * never in search, tables or `#/i/` (docs/specs/FEATURES.md, "Lists"). Reads no route:
   * `route` asks it.
   */
  linkedRecord(key: string): HomebrewRecord | undefined {
    if (!isHomebrewKey(key)) return undefined;
    const open = this.itemView?.record;
    if (open?.id === key) return open;
    const shown = snapshotRecords(this.sharedView?.shared).find((r) => r.id === key);
    if (shown) return shown;
    /* An accepted request's add: the share no longer holds the taken entry. */
    const sheet = this.addSheet;
    const kept = sheet?.kind === 'taken' ? sheet.records[key] : undefined;
    if (kept) return kept;
    for (const l of this.cloudLists?.lists ?? []) {
      const linked = l.linked?.[key];
      if (linked) return linked;
    }
    return undefined;
  }

  /** Returns the record `id` names: the catalog's or an own item, else another account's
   *  linked one. */
  recordFor(id: string): Record_ | undefined {
    return this.index?.byId.get(id) ?? this.linkedRecord(id);
  }

  /** Returns the record the page on screen draws for `id`: on `#/h/` the open item, on `#/s/`
   *  the share's, on an account list's page that list's linked record, else `recordFor`. A
   *  print press resolves by it, so an own item of a clashing key wins only where the page
   *  draws it (docs/specs/FEATURES.md, "Print"). Only a homebrew key can clash, so a
   *  catalog id skips the share's snapshot. */
  pageRecordFor(id: string): Record_ | undefined {
    if (isHomebrewKey(id)) {
      const r = this.route;
      if (r.kind === 'item') {
        const open = this.itemView?.record;
        if (open?.id === id) return open;
      } else if (r.kind === 'share') {
        const shown = snapshotRecords(this.sharedView?.shared).find((x) => x.id === id);
        if (shown) return shown;
      } else if (r.kind === 'storedList') {
        const linked = this.cloudLists?.get(r.listId)?.linked?.[id];
        if (linked) return linked;
      }
    }
    return this.recordFor(id);
  }

  /** Returns whether `it` is one of the reader's own items as read. Not the opposite of
   *  `isForeignItem`: that answers false while they load, which would draw the author's links
   *  on another account's item for that moment. */
  isOwnItem(it: Record_): boolean {
    return (
      isHomebrewRecord(it) &&
      typeof it.hid === 'string' &&
      !!this.homebrew?.items.some((r) => r.id === it.hid)
    );
  }

  /** Returns whether `it` is another account's homebrew item: a record with an id that is not
   *  one of the reader's own items. Signed in, only once the own items are read. */
  isForeignItem(it: Record_): boolean {
    if (!isHomebrewRecord(it) || typeof it.hid !== 'string' || !this.homebrew) return false;
    if (this.user === null) return true;
    if (!this.user || this.homebrew.status !== 'ready') return false;
    return !this.homebrew.items.some((r) => r.id === it.hid);
  }

  /** Returns the account lists whose entry of `it`'s key links `it`, another account's item:
   *  the rows «Сохранить себе» relinks to the copy. Empty for an own item and a catalog
   *  record. */
  relinkTargets(it: Record_): string[] {
    const hid = isHomebrewRecord(it) ? it.hid : undefined;
    if (typeof hid !== 'string' || this.homebrew?.items.some((r) => r.id === hid)) return [];
    return (this.cloudLists?.lists ?? [])
      .filter((l) => l.links?.[it.id] === hid)
      .map((l) => l.id);
  }

  /** Returns whether «Сохранить себе» is offered on a catalog record: signed out, or signed
   *  in once the own items are read - the terms `isForeignItem` sets for another account's
   *  item. */
  get catalogCopyOffered(): boolean {
    if (!this.homebrew) return false;
    if (this.user === null) return true;
    return !!this.user && this.homebrew.status === 'ready';
  }

  /** Returns the key an item of `key` takes in the reader's account: itself when held, or
   *  with no user or no own items, else the derived key
   *  (docs/decisions/2026-10-10-a-key-the-account-does-not-hold-becomes-a-derived-key.md). */
  ownKeyFor(key: string): string {
    const own = this.homebrew;
    const user = this.user;
    if (!own || !user) return key;
    /* A derived key is a 128-bit hash: one per key until the user or the own items change
       (both replace on change). */
    if (this.#keyMemoUser !== user.userId || this.#keyMemoItems !== own.items) {
      this.#keyMemo.clear();
      this.#keyMemoUser = user.userId;
      this.#keyMemoItems = own.items;
    }
    let out = this.#keyMemo.get(key);
    if (out === undefined) {
      out = ownKeyFor(user.userId, (k) => own.has(k), key);
      this.#keyMemo.set(key, out);
    }
    return out;
  }

  /* The key a card of `key` takes in the reader's account, as `ownKeyFor` for an item. */
  #cardKeyFor(key: string): string {
    const own = this.homebrew;
    const user = this.user;
    if (!own || !user) return key;
    return ownKeyFor(user.userId, (k) => own.cardKeys.has(k), key);
  }

  /**
   * «Сохранить себе»: copies another account's item or a catalog record into the reader's
   * own items, in the default source under a new key at each press, named by `copyRows`;
   * then relinks in place every row of the reader's lists that links another account's item
   * to the copy, each keeping its position, quantity, price, notes and mark
   * (docs/decisions/2026-10-21-each-save-to-my-items-press-makes-a-new-copy.md). The
   * account's read after the import decides: a lost answer whose copy landed is a save; one
   * whose copy did not land keeps its key for the next press of the same source.
   */
  async saveItem(it: Record_): Promise<void> {
    const own = this.homebrew;
    const user = this.user;
    const ref = isHomebrewRecord(it) ? it.hid : it.id;
    if (!own || !this.cloudLists || typeof ref !== 'string' || !user) return;
    if (this.savingItem !== null) return;
    if (own.status === 'idle' || own.status === 'loading') {
      this.say((t) => t.hbNotReady, { error: true });
      return;
    }
    if (own.status === 'error') {
      this.say((t) => t.hbLoadFailed, { error: true });
      return;
    }
    /* Unread lists relink nothing: their rows would keep the author's link. */
    if (this.cloudLists.status === 'idle' || this.cloudLists.status === 'loading') {
      this.say((t) => t.hbNotReady, { error: true });
      return;
    }
    if (this.cloudLists.status === 'error') {
      this.say((t) => t.cloudLoadFailed, { error: true });
      return;
    }
    /* Another account's item the reader authored, by row id: a reader who holds the author's
       key still gets a copy. */
    if (isHomebrewRecord(it) && own.items.some((r) => r.id === it.hid)) return;
    /* Set before the first await: a second call in the same tick returns above. */
    this.savingItem = ref;
    try {
      const lists = this.relinkTargets(it);
      const retry = `${user.userId}\n${ref}`;
      /* A retry's copy may have landed and been given a picture meanwhile; a new key holds
         none. */
      const retried = this.#copyRetry.has(retry);
      const key = this.#copyRetry.get(retry) ?? own.newIds().key;
      const store = this.cloudLists;
      const relink = (ownId: string): boolean => {
        let relinked = false;
        for (const list of lists) {
          if (store.relinkAs(list, it.id, key, ownId)) relinked = true;
        }
        return relinked;
      };
      /* The own names as drawn, each language filled from the other. */
      // eslint-disable-next-line svelte/prefer-svelte-reactivity -- a lookup within one call
      const enNames = new Set(own.records.map((r) => r.en));
      // eslint-disable-next-line svelte/prefer-svelte-reactivity -- a lookup within one call
      const ruNames = new Set(own.records.map((r) => r.ru));
      /* A list's linked record is reactive state, which a port may clone. */
      const rows = copyRows(
        $state.snapshot(it),
        key,
        {
          newId: () => own.newIds().id,
          cardKeyFor: (k) => this.#cardKeyFor(k),
          hasCard: (k) => own.cards.some((c) => c.key === k),
          names: { en: enNames, ru: ruNames }
        },
        isHomebrewRecord(it)
          ? []
          : (this.catalog?.craftedFrom.get(it.id) ?? []).map((r) => r.id)
      );
      const sent = rows.items[0]?.content;
      const r = await own.import(rows);
      const made = rows.items[0]?.id ?? null;
      const ownId = own.item(key)?.id ?? (r.ok && r.counts.items_created === 1 ? made : null);
      if (ownId === null) {
        if (!r.ok && r.error === 'limit') {
          this.#copyRetry.delete(retry);
          const { key: limit, value } = r;
          this.say((t) => limitText(limit, value, t), { error: true });
        } else if (!r.ok && r.error === 'refused') {
          this.#copyRetry.delete(retry);
          this.say((t) => t.saveItemRefused, { error: true });
        } else {
          this.#copyRetry.set(retry, key);
          this.say((t) => t.saveItemFailed, { error: true });
        }
        return;
      }
      this.#copyRetry.delete(retry);
      /* The copy's own picture, by its row id: an own file of the author is copied to a new
         name, a catalog picture is named as it is. It runs before the relink, so a tab
         closed in the middle leaves the rows on the author's item. */
      let artFailed = false;
      const img = isArtName(it.img) ? it.img : null;
      if (img !== null && !(retried && own.item(key)?.art)) {
        let name: string | null = img;
        if (isOwnArt(img)) {
          const copied = await own.copyArt(img);
          name = copied.ok ? copied.name : null;
        }
        artFailed = name === null || !(await own.setArt(ownId, name, retried)).ok;
      }
      const relinked = relink(ownId);
      const drawn = own.records.find((x) => x.id === key);
      const nameIn = (lang: Lang): string =>
        drawn
          ? nameOf(drawn, lang)
          : ((lang === 'ru' ? sent?.ru || sent?.en : sent?.en || sent?.ru) ?? '');
      this.say(
        (t, lang) => {
          const saved = (relinked ? t.saveItemRelinked : t.saveItemSaved).replace('%s', () =>
            nameIn(lang)
          );
          return artFailed ? t.copyArtFailed.replace('%s', () => saved) : saved;
        },
        { action: { label: (t) => t.edit, href: homebrewItemHash(key) } }
      );
    } finally {
      this.savingItem = null;
    }
  }

  /* What a lists file import reads of the account; null signed out or with no cloud. */
  #planAccount(): PlanAccount | null {
    const cloud = this.env.cloud;
    const own = this.homebrew;
    if (!cloud || !own) return null;
    return {
      newId: () => cloud.lists.newId(),
      newKey: () => own.newIds().key,
      hasItem: (k) => own.has(k),
      hasCard: (k) => own.cards.some((c) => c.key === k),
      keyFor: (k) => this.ownKeyFor(k),
      cardKeyFor: (k) => this.#cardKeyFor(k)
    };
  }

  /** Returns a lists file's import plan (docs/specs/CONTRACTS.md section 4): built once per
   *  chosen file, then, with `plan`, again for a press: a key the account no longer holds
   *  gains its fixed copy, every id kept, `plan` itself when nothing changed or while the
   *  own items are not read (a derived key read from no items would copy a held one). Null
   *  with no cloud. */
  importPlan(lists: readonly ImportList[], plan?: ImportPlan): ImportPlan | null {
    const account = this.#planAccount();
    if (!account) return null;
    if (!plan) return importPlan(lists, account);
    return this.homebrew?.status === 'ready' ? withCopies(plan, lists, account) : plan;
  }

  /** Imports a plan: its fixed copies first (one `import_homebrew` call, every row or none),
   *  then its lists (one `import_lists` call). A refused copies call writes nothing; a
   *  failed lists call keeps the copies, and a retry skips their held keys and links them. */
  async importLists(plan: ImportPlan): Promise<ListWrite> {
    const store = this.cloudLists;
    if (!store) return { ok: false, error: 'network' };
    if (plan.copies) {
      const copied = await this.homebrew?.import(plan.copies);
      if (!copied) return { ok: false, error: 'network' };
      if (!copied.ok) return copied;
    }
    return store.import(plan.rows);
  }

  /** Whether `recordFor` finds a record for `id`. */
  knows(id: string): boolean {
    return this.recordFor(id) !== undefined;
  }

  /** Returns what the account's store writes for an entry of `key`, or null when it cannot
   *  write it yet: a homebrew key while the account's items are not read. */
  sourceOf(key: string): EntrySource | null {
    return entrySource(
      key,
      {
        ready: this.homebrew?.status === 'ready',
        has: (k) => this.homebrew?.has(k) ?? false,
        hidOf: (k) => this.homebrew?.item(k)?.id ?? null
      },
      this.linkedRecord(key)
    );
  }

  /** Returns why an add wrote nothing for a homebrew key: the list waits for the account's
   *  items, or they failed to load, or the key is not the reader's to add. */
  hbRefusal(): Msg {
    const status = this.homebrew?.status;
    if (status === 'error') return (t) => t.hbLoadFailed;
    if (status !== 'ready') return (t) => t.hbNotReady;
    return (t) => t.hbNotAdded;
  }

  /** How many account lists hold any of `keys`. */
  listsHolding(keys: readonly string[]): number {
    // eslint-disable-next-line svelte/prefer-svelte-reactivity -- a lookup within one call
    const wanted = new Set(keys);
    return (this.cloudLists?.lists ?? []).filter((l) => l.ids.some((id) => wanted.has(id)))
      .length;
  }

  /**
   * Makes every navigation ask `leaveUnsaved` while `dirty()` answers true: a link, `go()`,
   * Back and Forward. `replace()` never asks. One check at a time; returns its release.
   */
  guardLeave(dirty: () => boolean): () => void {
    this.#leaveCheck = dirty;
    return () => {
      if (this.#leaveCheck === dirty) this.#leaveCheck = null;
    };
  }

  /**
   * Registers the open editor's draft, so a session end and a sign-in prompt can hold it.
   * One at a time; returns its release, which also drops a hold left with nothing in it
   * (the reader left the editor).
   */
  carryDraft(get: () => HeldDraft | null): () => void {
    this.#draftFor = get;
    return () => {
      if (this.#draftFor !== get) return;
      this.#draftFor = null;
      const held = this.#heldNow;
      if (held && !held.ops.length && !held.draft) this.held = null;
    };
  }

  /** Answers and forgets the held draft of the item `key` (null: a new item) for the user
   *  signed in now; null when there is none. */
  takeHeldDraft(key: string | null): HeldDraft | null {
    const held = this.held;
    const draft = held?.draft;
    if (!held || !draft || draft.key !== key || this.user?.userId !== held.user) return null;
    this.held = held.ops.length ? { user: held.user, ops: held.ops } : null;
    return draft;
  }

  /** Loads a lazy chunk; null after a failure. `inline` callers draw the failure in place,
   *  so the stale toast never says the same cause twice. */
  async chunk<T>(load: () => Promise<T>, inline = false): Promise<T | null> {
    try {
      const styles = this.env.page.lostStyles();
      if (styles) await styles;
      return await load();
    } catch {
      this.#chunkFailed(inline);
      return null;
    }
  }

  /* Counts a failed chunk load while online, marks the page stale at the second, and says
     the stale toast for a caller with no line of its own. A failed account client load
     (`once`) says it once per page load: most are 45 s re-reads that no press started. */
  #chunkFailed(inline: boolean, once = false): void {
    if (!this.env.page.online()) return;
    this.#chunkFails++;
    if (this.#chunkFails >= STALE_AFTER) this.stale = true;
    if (!this.stale || inline || (once && this.#staleSaid)) return;
    this.#sayStale();
  }

  #sayStale(): void {
    this.#staleSaid = true;
    this.say((t) => t.newVersion, {
      action: {
        label: (t) => t.reloadPage,
        go: () => {
          this.reload();
        }
      }
    });
  }

  /** Reloads the page after the editor's leave question. A held draft asks it too: a
   *  navigation keeps that draft, a reload drops it. */
  reload(): void {
    const may = this.held?.draft
      ? this.env.dialog.confirm(this.t.leaveUnsaved)
      : this.#mayLeave();
    if (may) this.env.page.reload();
  }

  #mayLeave(): boolean {
    if (this.#leaveFree) return true;
    const check = this.#leaveCheck;
    if (!check?.()) return true;
    return this.env.dialog.confirm(this.t.leaveUnsaved);
  }

  /**
   * The open share link's token while a reader other than its owner can send a purchase
   * request through it: on `#/s/`, the list read, and not the reader's own list.
   */
  get requestToken(): string | null {
    const view = this.sharedView;
    if (this.route.kind !== 'share' || view?.status !== 'ready' || view.mine !== null) {
      return null;
    }
    return view.token;
  }

  /**
   * Whether the open page leads with the request to the list's owner: a players' link that
   * is not the reader's own list. A GM link sends one too, from «Ещё».
   */
  get takeOffer(): boolean {
    return this.requestToken !== null && this.sharedView?.shared?.audience === 'player';
  }

  /**
   * Where a list made now goes: `none` in a build with no sign-in (it has no lists and
   * draws no add-to-list control), `wait` while the session is unknown (nothing is drawn,
   * so a signed-in reader never sees the prompt flash), `prompt` signed out, `cloud`
   * signed in.
   */
  get newListTarget(): 'none' | 'wait' | 'prompt' | 'cloud' {
    if (!this.cloudLists) return 'none';
    if (this.user === undefined) return 'wait';
    return this.user ? 'cloud' : 'prompt';
  }

  /**
   * What a print control does: `none` in a build with no sign-in (no control is drawn),
   * `wait` while the session is unknown, `prompt` signed out, `cloud` signed in
   * (docs/specs/FEATURES.md, "Print").
   */
  get printTarget(): 'none' | 'wait' | 'prompt' | 'cloud' {
    if (!this.env.cloud) return 'none';
    if (this.user === undefined) return 'wait';
    return this.user ? 'cloud' : 'prompt';
  }

  /** Returns the entries a print of `ids` stores, unknown ids dropped, and how many records
   *  the 180-card cap cut; a signed-out prompt carries the same in its pending action. */
  printEntriesOf(
    ids: readonly string[],
    qty: Readonly<Record<string, number>> = {}
  ): { entries: PrintSetEntry[]; cut: number } {
    const items = ids.flatMap((id) => {
      const it = this.pageRecordFor(id);
      return it ? [it] : [];
    });
    return printSetEntries(items, qty);
  }

  /** A print control's press, signed in: stores the cards and their counts as a print set
   *  and opens its `#/p/<id>`. */
  async print(
    ids: readonly string[],
    qty: Readonly<Record<string, number>> = {}
  ): Promise<void> {
    if (!this.env.cloud || !this.user || this.printing) return;
    const unread = this.homebrew?.status !== 'ready' || this.cloudLists?.status !== 'ready';
    if (unread && ids.some((id) => isHomebrewKey(id) && !this.pageRecordFor(id))) {
      this.say((t) => t.hbNotReady, { error: true });
      return;
    }
    const skipped = ids.filter((id) => !this.pageRecordFor(id)).length;
    const { entries, cut } = this.printEntriesOf(ids, qty);
    if (!entries.length) return;
    await this.#makePrint(entries, cut, skipped);
  }

  /* The make of a press and of a pending print. An answer that arrives after a navigation
     is dropped: the set may exist, and the same sheet pressed again returns it. `skipped`
     counts the ids of the press with no record, which the set leaves out. */
  async #makePrint(entries: readonly PrintSetEntry[], cut: number, skipped = 0): Promise<void> {
    const cloud = this.env.cloud;
    if (!cloud || this.printing) return;
    const at = this.navigations;
    this.printing = true;
    let made: PrintSetMade;
    try {
      made = await cloud.prints.create(entries);
    } finally {
      this.printing = false;
    }
    if (this.navigations !== at) return;
    if (made.ok) {
      this.go(printSetHash(made.id));
      if (cut > 0 || skipped > 0) {
        this.say((t) =>
          [
            cut > 0
              ? t.printTooMany.replace('%n', String(PRINT_MAX)).replace('%d', String(cut))
              : '',
            skipped > 0 ? t.printSkipped.replace('%n', String(skipped)) : ''
          ]
            .filter(Boolean)
            .join(' ')
        );
      }
      return;
    }
    if (made.error === 'limit') {
      const { key, value } = made;
      this.say((t) => limitText(key, value, t), { error: true });
      return;
    }
    this.say((t) => t.printSetFailed, { error: true });
  }

  /** Reads the print set `id` for `#/p/`: its rows in order and the count of deleted items;
   *  `set` null for a set that opens nothing, and with no sign-in configured. */
  async loadPrintSet(
    id: string
  ): Promise<
    { ok: false } | { ok: true; set: { rows: PrintSetRow[]; missing: number } | null }
  > {
    const cloud = this.env.cloud;
    if (!cloud) return { ok: true, set: null };
    const r = await cloud.prints.read(id);
    if (!r.ok) return { ok: false };
    if (r.set === null) return { ok: true, set: null };
    return { ok: true, set: readPrintSet(r.set, (k) => this.index?.byId.has(k) ?? false) };
  }

  /** A prompt's «Войти»: remembers the page and the action, then opens `#/account`. With
   *  held edits it takes the editor's draft into them and leaves with no leave check. */
  askSignIn(after: SignInAfter): void {
    const held = this.held;
    if (!held) {
      this.signInFor = after;
      this.go('#/account');
      return;
    }
    const draft = this.#draftFor?.() ?? held.draft;
    const next: HeldEdits = { user: held.user, ops: held.ops, ...(draft ? { draft } : {}) };
    this.held = next;
    this.signInFor = { ...after, held: next };
    this.#leaveFree = true;
    try {
      this.go('#/account');
    } finally {
      this.#leaveFree = false;
    }
  }

  #forgetSignIn(): void {
    if (this.route.kind !== 'account') this.signInFor = null;
  }

  #forgetPending(): void {
    this.#pending = null;
    this.saveItemFor = null;
  }

  /**
   * The account page's sign-in. The remembered prompt rides the provider
   * redirect; a port that signs in at once (the fake) is taken back to the
   * prompt's page here, and its action runs once the lists are read. A
   * refusal on a stale page says the stale toast here.
   */
  async signIn(provider: Provider): Promise<AuthResult> {
    const cloud = this.env.cloud;
    if (!cloud) return { ok: false, error: 'failed' };
    const after = this.signInFor;
    /* Held edits ride the redirect also from a sign-in no prompt started. */
    const held = this.held;
    const sent = held ? { ...(after ?? { hash: '#/account' }), held } : after;
    const r = await cloud.auth.signIn(provider, sent ?? undefined);
    /* Each failed press on a stale page says the new version; the caller then says nothing. */
    if (!r.ok && this.stale) this.#sayStale();
    if (r.ok && after && this.user && this.signInFor === after) {
      this.go(after.hash);
      if (after.action) {
        this.#pending = after.action;
        this.#runPending();
      }
    }
    return r;
  }

  /**
   * Signs out, for the account page and the account menu: the account's
   * buffered writes are sent first, for at most `SIGN_OUT_WAIT_MS`; a write
   * that did not land is lost, as a sign-out loses it, and nothing is held.
   */
  async signOut(scope: 'local' | 'global' = 'local'): Promise<AuthResult> {
    const cloud = this.env.cloud;
    if (!cloud) return { ok: false, error: 'failed' };
    this.held = null;
    this.#ending = true;
    try {
      const lists = this.cloudLists;
      if (lists) {
        let timer: ReturnType<typeof setTimeout> | undefined;
        const waited = new Promise<void>((done) => {
          timer = setTimeout(done, SIGN_OUT_WAIT_MS);
        });
        await Promise.race([lists.flushNow(), waited]);
        clearTimeout(timer);
      }
      return await cloud.auth.signOut(scope);
    } finally {
      this.#ending = false;
    }
  }

  /** Deletes the account, for the account page; the session end it makes holds nothing. */
  async deleteAccount(): Promise<AuthResult> {
    const cloud = this.env.cloud;
    if (!cloud) return { ok: false, error: 'failed' };
    this.held = null;
    this.#ending = true;
    try {
      return await cloud.auth.deleteAccount();
    } finally {
      this.#ending = false;
    }
  }

  /** Runs the action a sign-in left, once the share page it waits for has read its list. */
  resumePending(): void {
    this.#runPending();
  }

  /* Waits for a user and the account's lists. Every caller - the first read, «Повторить»,
     the poll and the shown-again read - also sends the held edits. */
  #runPending(): void {
    this.#resendHeld();
    const action = this.#pending;
    const lists = this.cloudLists;
    if (!action || !this.user || lists?.status !== 'ready') return;
    if (action.do === 'addToList') {
      const sheet = action.key === 'sel' && this.route.kind === 'share';
      /* The add sheet reads the share's counts: it waits for the page (`resumePending`). */
      if (sheet && !this.shared) return;
      this.#pending = null;
      /* Only the bar's menu acts on the ticks; a card's acts on its record. */
      if (action.key === 'sel') {
        this.#clearTicks();
        for (const id of action.ids) this.sel.add(id);
        for (const [id, n] of Object.entries(action.picked ?? {})) this.picked.set(id, n);
      }
      if (sheet) this.openAddSheet({ kind: 'sel' });
      else this.menuFor = action.key;
      return;
    }
    if (action.do === 'saveItem') {
      /* The item's pick row makes the copy once the account's items are read. */
      this.#pending = null;
      this.saveItemFor = 'hid' in action ? action.hid : action.id;
      return;
    }
    if (action.do === 'print') {
      this.#pending = null;
      void this.#makePrint(action.entries, action.cut ?? 0);
      return;
    }
    if (action.do === 'addDraw') {
      this.#pending = null;
      /* A record the catalog no longer holds is dropped; the page shows the rest. */
      const ids = action.ids.filter((id) => this.index?.byId.has(id));
      if (this.route.kind !== 'section' || this.route.section !== 'roll/catalog') return;
      if (!ids.length) return;
      this.drawReturn = ids;
      this.openAddSheet({ kind: 'draw', ids });
      return;
    }
    /* `saveList` saves the open share link's list; on any other page, an old `#/l/` one
       among them, nothing is saved. */
    const r = this.route;
    this.#pending = null;
    if (r.kind === 'share') void this.saveShareCopy(r.token);
  }

  /** Keeps a page's search text for the tab; an empty one drops the entry. */
  keepAsked(key: string, text: string): void {
    if (text) this.asked.set(key, text);
    else this.asked.delete(key);
  }

  /** Empties the texts that could hide an own item made just now. */
  newItemMade(): void {
    this.asked.delete('homebrew/items');
    this.asked.delete('tables/homebrew');
  }

  /* What a link names must show, so a followed link with a row or a filter drops the table's
     kept text. Back and Forward do not: the reader returns to what they typed. A source chip
     moves between two `#/tables/homebrew` addresses and is a filter change, not an arrival. */
  #showNamed(from: Route): void {
    const r = this.route;
    if (r.kind !== 'tables' || !r.table) return;
    if (!r.anchor && (Object.keys(r.filter).length === 0 || keepsTicks(from, r))) return;
    this.asked.delete(`tables/${r.table}`);
  }

  /* One user's own lists and items never reach the next user of the tab. */
  #forgetAsked(): void {
    for (const key of [...this.asked.keys()]) {
      if (key === 'lists' || key === 'tables/homebrew' || /^(list|homebrew)\//.test(key)) {
        this.asked.delete(key);
      }
    }
    const c = this.rolls.catalog;
    if (c) {
      c.own = false;
      c.results = c.results.filter((id) => !isHomebrewKey(id));
    }
  }

  /** Says the list limit and answers true when the account is at it: an optimistic create
   *  would be refused about 2 s later and dropped. */
  listsFull(): boolean {
    const lists = this.cloudLists;
    if (!lists?.full()) return false;
    const limit = lists.listLimit;
    this.say((t) => limitText('lists_per_owner', limit, t), { error: true });
    return true;
  }

  /** Saves the share link's list into the account and opens the copy, while the reader
   *  is still on that link. */
  async saveShareCopy(token: string): Promise<void> {
    const cloud = this.env.cloud;
    const lists = this.cloudLists;
    if (!cloud || !lists || this.cloning) return;
    this.cloning = true;
    const id = cloud.lists.newId();
    try {
      /* The account must hold every buffered write first: the read-back
         below waits while a write is buffered. */
      if (!(await lists.flushNow())) {
        this.say((t) => t.cloneFailed, { error: true });
        return;
      }
      const r = await cloud.shares.clone(token, id);
      if (!r.ok) {
        if (r.error === 'limit') {
          const { key, value } = r;
          this.say((t) => limitText(key, value, t), { error: true });
        } else this.say((t) => t.cloneFailed, { error: true });
        if (r.error === 'refused') void this.sharedView?.refresh();
        return;
      }
      await lists.load();
    } finally {
      this.cloning = false;
    }
    const name = lists.get(id)?.name ?? this.sharedView?.shared?.list.name ?? '';
    this.say((t) => t.copySaved.replace('%s', name || t.untitled));
    const here = this.route;
    if (here.kind === 'share' && here.token === token) this.go(storedListHash(id));
  }

  /* The account wins over this browser; an account with no row is seeded
     from it. An answer is dropped when the page stopped, the user changed,
     or a local edit came first (that edit has already been saved). */
  async #pull(): Promise<void> {
    const cloud = this.env.cloud;
    const id = this.#prefsFor;
    const edits = this.#edits;
    if (!cloud || id === null) return;
    /* A read that overtook a save would read the row before it. */
    while (this.#saving) await this.#saving;
    const read = await cloud.prefs.load();
    if (!this.#watching || this.#prefsFor !== id || this.#edits !== edits || !read.ok) return;
    if (read.prefs === null) this.#saveAccount();
    else this.#applyPrefs(read.prefs);
  }

  /* Never navigates: first paint already chose the page. A `home` the pin
     check refuses is ignored, not reset. */
  #applyPrefs(p: Prefs): void {
    if (p.lang) {
      this.lang = p.lang;
      this.env.router.relang(this.lang);
      this.env.storage.set(LANG_KEY, p.lang);
    }
    const pin = p.home === undefined ? null : pinOf(p.home);
    if (pin) {
      this.#home = pin;
      if (pin === DEFAULT_HOME) this.env.storage.remove(HOME_KEY);
      else this.env.storage.set(HOME_KEY, pin);
    }
    if (p.view) this.#tablesView = p.view;
    if (p.printBw !== undefined) this.#printBW = p.printBw;
    if (p.printCompact !== undefined) this.#printCompact = p.printCompact;
    this.#notifyGm = p.notifyGm ?? 'ask';
    this.#writeLocalPrefs();
  }

  /* Signed in, the whole current object replaces the account's row. One
     save at a time: two in flight could land out of order and leave the row
     older than this tab. One asked for meanwhile runs once, afterwards, with
     the newest values, and only the newest save sets `#prefsUnsaved`. */
  #saveAccount(): void {
    const cloud = this.env.cloud;
    if (!cloud || !this.user) return;
    if (this.#saving) {
      this.#savePending = true;
      return;
    }
    this.#saving = cloud.prefs
      .save({
        lang: this.lang,
        home: this.#home,
        view: this.#tablesView,
        printBw: this.#printBW,
        printCompact: this.#printCompact,
        notifyGm: this.#notifyGm
      })
      .catch(() => false)
      .then((ok) => {
        this.#saving = null;
        if (!this.#watching) {
          this.#savePending = false;
          return;
        }
        if (this.#savePending) {
          this.#savePending = false;
          this.#saveAccount();
        } else {
          this.#prefsUnsaved = !ok;
        }
      });
  }

  /* Signed out, another tab's settings apply here as the start read them; a bad value
     reads as the start's fallback. A page's own value stays: only the defaults move, as
     the account's answer moves them. Signed in, the account's row decides. Nothing is
     written back. */
  #followSettings(): void {
    if (this.user) return;
    const lang = readLang(this.env);
    const home = homeOf(this.env.storage.get(HOME_KEY));
    const local = readLocalPrefs(this.env);
    const moved =
      lang !== this.lang ||
      home !== this.#home ||
      local.view !== this.#tablesView ||
      local.printBw !== this.#printBW ||
      local.printCompact !== this.#printCompact;
    if (!moved) return;
    this.lang = lang;
    this.env.router.relang(this.lang);
    this.#home = home;
    this.#tablesView = local.view;
    this.#printBW = local.printBw;
    this.#printCompact = local.printCompact;
    this.#changed();
  }

  /* Every setter writes this browser first, then the account. */
  #changed(): void {
    this.#edits++;
    this.#saveAccount();
  }

  #writeLocalPrefs(): void {
    const local: LocalPrefs = {
      view: this.#tablesView,
      printBw: this.#printBW,
      printCompact: this.#printCompact
    };
    this.env.storage.set(PREFS_KEY, JSON.stringify(local));
  }

  stop(): void {
    this.#stopRouter?.();
    this.#stopRouter = null;
    this.#stopLinks?.();
    this.#stopLinks = null;
    this.#stopBand?.();
    this.#stopBand = null;
    if (this.#listPoll !== null) clearInterval(this.#listPoll);
    this.#listPoll = null;
    this.#stopAuth?.();
    this.#stopAuth = null;
    this.#stopHidden?.();
    this.#stopHidden = null;
    this.#stopOnline?.();
    this.#stopOnline = null;
    this.#stopSettings?.();
    this.#stopSettings = null;
    this.#stopHeldGuard?.();
    this.#stopHeldGuard = null;
    this.cloudLists?.unwatch();
    this.ownerRequests?.clear();
    this.homebrew?.clear();
    /* A timer left running past the listeners it would otherwise update is a
       leak of the same kind `#stopRouter`/`#stopSettings` already guard
       against. */
    this.#waiting = null;
    this.#parked = null;
    this.#arrival = null;
    this.#arrivalHeld = false;
    this.hideToast();
  }

  /**
   * Says something with no place on screen - a toast, off `showToast` in
   * app.js. A plain notice lasts 4000ms, an error 7000ms and `role="alert"`, one
   * with an action 7000ms, and one with an email address or more than 80
   * characters in either language 10000ms (`toastMs`). A second call replaces the first and
   * restarts the clock, except a plain notice said while an error or an action
   * toast shows: it waits and shows when that toast ends. The arrival toast
   * (`arrival`) is the lowest: it waits behind any other toast, a plain one too,
   * displaces nothing, and any later toast replaces it or takes its waiting slot
   * (docs/specs/FEATURES.md, "Chrome").
   */
  say(
    msg: Msg,
    opts: {
      error?: boolean | undefined;
      action?: ToastAction | undefined;
      arrival?: true | undefined;
    } = {}
  ): void {
    const mode: Toast['mode'] = opts.action ? 'act' : opts.error ? 'err' : '';
    const said: Said = { msg, mode, action: opts.action, arrival: opts.arrival };
    /* A toast with an action said while the add sheet is open replaces the parked one. */
    if (opts.action) this.#parked = null;
    const shown = this.#said;
    /* The arrival waits behind any other toast, a plain one too; a plain toast waits
       behind an error or an action toast but never behind the arrival. */
    const blocks = !!shown && !shown.arrival && (!!opts.arrival || shown.mode !== '');
    if (opts.arrival) {
      if (blocks) {
        if (!this.#waiting || this.#waiting.arrival) this.#waiting = said;
        else this.#arrival = null;
        return;
      }
    } else {
      if (mode === '' && blocks) {
        if (this.#waiting?.arrival) this.#arrival = null;
        this.#waiting = said;
        return;
      }
      if (shown?.arrival) this.#arrival = null;
    }
    const ms = toastMs(mode, msg);
    this.#said = said;
    if (this.#toastTimer) clearTimeout(this.#toastTimer);
    this.#toastTimer = null;
    this.#toastLeft = null;
    /* The golden harness's test build: a capture reads the toast however late it arrives. */
    if (this.env.clock.holdsToasts?.()) return;
    this.#runToast(ms);
  }

  #runToast(ms: number): void {
    /* `Date.now`, not the clock port: the test build's clock is a fixed day. */
    this.#toastDue = Date.now() + ms;
    this.#toastTimer = setTimeout(() => {
      this.hideToast();
    }, ms);
  }

  /**
   * Holds the toast's clock while a pointer or a finger is over it or focus is
   * inside it (`on`), and runs it on with the time it had left when both end.
   * Every toast holds (DESIGN.md, "The Reading Time Rule").
   */
  holdToast(on: boolean): void {
    if (!this.#said || this.env.clock.holdsToasts?.()) return;
    if (on) {
      if (this.#toastLeft !== null || !this.#toastTimer) return;
      clearTimeout(this.#toastTimer);
      this.#toastTimer = null;
      this.#toastLeft = Math.max(0, this.#toastDue - Date.now());
    } else if (this.#toastLeft !== null) {
      const left = this.#toastLeft;
      this.#toastLeft = null;
      this.#runToast(left);
    }
  }

  /**
   * Runs a clipboard/share action and toasts the result - the pattern every
   * copy button on the page repeats: run the port call, then say `ok` on
   * success or the shared `copyFailed` word on failure, `role="alert"` only
   * on failure. One method instead of fourteen call sites each writing the
   * same three lines.
   */
  async copied(run: () => Promise<boolean>, ok: Msg): Promise<void> {
    const success = await run();
    this.say(success ? ok : (t) => t.copyFailed, { error: !success });
  }

  /* The accepted request's toast: «Владелец принял ваш запрос.» and the button that opens the
     add sheet over its lines. */
  #offerAdd(source: TakenSource): void {
    this.say((t) => t.requestAppliedToast, {
      action: {
        label: (t) => t.toList,
        open: () => {
          this.openAddSheet({ kind: 'taken', ...source });
        }
      }
    });
  }

  /**
   * Runs the `open` action of the shown toast. The toast leaves the slot and is parked with
   * the time it had left: it returns when the sheet closes with no add. A press while an add
   * sheet is open does nothing, so two never stack.
   */
  pressOpen(): void {
    const said = this.#said;
    if (!said?.action || !('open' in said.action) || this.addSheet) return;
    const left = this.#toastLeft ?? Math.max(0, this.#toastDue - Date.now());
    const open = said.action.open;
    this.hideToast();
    this.#parked = { said, left };
    open();
  }

  /** Opens the add sheet. The bar's sheet ends an offer toast that still shows: the player
   *  is adding already. One sheet at a time. */
  openAddSheet(source: AddSheetSource): void {
    if (this.addSheet) return;
    const action = this.#said?.action;
    if (source.kind === 'sel' && action && 'open' in action) this.hideToast();
    this.addSheet = source;
  }

  /**
   * Closes the add sheet. `cancel` brings the parked toast back with the time it had left;
   * `added` and `left` (a route change, a sign-out, a stopped link) drop it.
   */
  closeAddSheet(how: 'cancel' | 'added' | 'left'): void {
    if (!this.addSheet) return;
    this.addSheet = null;
    const parked = this.#parked;
    this.#parked = null;
    if (!parked || how !== 'cancel') return;
    const { said, left } = parked;
    this.say(said.msg, { action: said.action });
    if (this.#said?.action !== said.action || this.env.clock.holdsToasts?.()) return;
    if (this.#toastTimer) clearTimeout(this.#toastTimer);
    this.#toastTimer = null;
    this.#runToast(left);
  }

  /** Ends a shown error toast and leaves any other one. A press that retries a failed
   *  write calls it, so the retry's answer shows at once (docs/specs/FEATURES.md, "Chrome"). */
  closeErrorToast(): void {
    if (this.#said?.mode === 'err') this.hideToast();
  }

  /** Ends the shown toast - its timer, its close or its action - and shows a waiting
   *  toast with its own clock. */
  hideToast(): void {
    /* An arrival held for a hidden tab outlives the toast that ran unseen. */
    if (this.#said?.arrival && !this.#arrivalHeld) this.#arrival = null;
    this.#said = null;
    this.#toastLeft = null;
    if (this.#toastTimer) {
      clearTimeout(this.#toastTimer);
      this.#toastTimer = null;
    }
    const next = this.#waiting;
    this.#waiting = null;
    if (next?.arrival && !this.env.page.visible()) {
      this.#arrivalHeld = true;
      return;
    }
    if (next) {
      this.say(next.msg, {
        error: next.mode === 'err',
        action: next.action,
        arrival: next.arrival
      });
    }
  }

  /* New purchase requests, one list id each, after the first heads read of the page. */
  #arrive(ids: string[]): void {
    this.#arrival = [...(this.#arrival ?? []), ...ids];
    this.#arrivalLast = this.#arrival;
    if (!this.env.page.visible()) {
      this.#arrivalHeld = true;
      return;
    }
    this.#sayArrival();
  }

  /* Shows the arrival toast, or restarts its clock when it shows; a waiting one only
     redraws its text. A held clock (pointer or focus inside) stays held with the full time. */
  #sayArrival(): void {
    const ids = this.#arrival;
    if (!ids?.length || this.#waiting?.arrival) return;
    if (this.#said?.arrival && this.#toastLeft !== null) {
      this.#toastLeft = ARRIVAL_MS;
      return;
    }
    /* Read at draw time: an arrival while the toast shows or waits changes the text. The
       action runs after `hideToast()` has dropped the ids, so it reads the last ones. */
    const held = (): string[] => this.#arrival ?? this.#arrivalLast;
    this.say(
      (t) => {
        const n = held().length;
        const one = oneList(held());
        if (one === null) return t.requestsNewN.replace('%n', String(n));
        const name = this.cloudLists?.get(one)?.name || t.untitled;
        return n === 1
          ? t.requestArrived.replace('%s', () => name)
          : t.requestsArrivedList.replace('%n', String(n)).replace('%s', () => name);
      },
      {
        arrival: true,
        action: {
          label: (t) => {
            const r = this.route;
            return r.kind === 'storedList' && r.listId === oneList(held())
              ? t.arrivalShow
              : t.arrivalOpen;
          },
          go: () => {
            this.openRequests(oneList(held()));
          }
        }
      }
    );
  }

  /* Signed out or another user: the arrival toast and what it holds go. */
  #dropArrival(): void {
    if (this.#waiting?.arrival) this.#waiting = null;
    if (this.#said?.arrival) this.hideToast();
    this.#arrival = null;
    this.#arrivalHeld = false;
    this.requestsFocus = null;
  }

  /**
   * The arrival toast's action: opens the list's page, or `#/lists` for several lists,
   * unless the route is already there. With a list, the panel takes the focus
   * (`requestsFocus`) once the route is that list; a navigation refused by unsaved edits
   * sets nothing. The toast moves a focus left on `body` to `#main` (`Toast.svelte`).
   */
  openRequests(listId: string | null): void {
    const there = (): boolean => {
      const r = this.route;
      return listId
        ? r.kind === 'storedList' && r.listId === listId
        : r.kind === 'section' && r.section === 'lists';
    };
    if (!there()) this.go(listId ? storedListHash(listId) : sectionHash('lists'));
    if (listId && there()) this.requestsFocus = listId;
  }

  /* A route away from the flagged list drops the panel's focus flag. */
  #forgetRequestsFocus(): void {
    const r = this.route;
    if (r.kind !== 'storedList' || r.listId !== this.requestsFocus) this.requestsFocus = null;
  }

  #applySource(): void {
    const legacy = legacySource(this.hash);
    if (legacy) this.source = legacy;
  }

  /** The app root, as the link builders in lib/hash.ts want it. */
  get site(): Site {
    return { base: this.env.router.base() };
  }

  /** An address to hand somebody else, in the language on screen, so a messenger
   *  builds its preview in that language: the path form the bar shows, on the preview
   *  host's origin when the build names one (`||`: an unset one is empty); `v` is the
   *  card's version. */
  linkTo(hash: string, v?: string): string {
    return appUrl({ base: this.env.preview || this.site.base }, hash, this.lang, v);
  }

  /** A record's address to hand somebody else, in the language on screen: a homebrew item's
   *  preview link, versioned by the record (its `#/h/` address in a build with no preview
   *  host), else the record's stub page, versioned by the build's card map when it holds
   *  the record. Every record with a `hid` is saved. */
  linkToRecord(it: Record_): string {
    const hid = isHomebrewRecord(it) ? it.hid : undefined;
    return typeof hid === 'string'
      ? this.linkTo(itemHash(hid), cardVersion(it))
      : recordUrl(this.site, it.id, this.lang, this.env.data.cardVersion(it.id));
  }

  /* Art that failed to load, remembered for the session only: a missing file
     stays missing while the page is open, and is worth retrying on the next
     visit in case it was a bad connection rather than a bad deploy. */
  readonly #brokenArt = new SvelteSet<string>();

  artBroken(id: string): boolean {
    return this.#brokenArt.has(id);
  }

  markArtBroken(id: string): void {
    this.#brokenArt.add(id);
  }

  get t(): Dict {
    return dict(this.lang);
  }

  /** A static page has one copy per language (docs/specs/META.md section 9):
   *  the footer and the account page's consent line link the copy of the
   *  language on screen. */
  get pagesDir(): string {
    return this.lang === 'en' ? '/pages/en/' : '/pages/';
  }

  /** `$derived` rather than a getter: `Shell`, `App` and every page
   *  read this several times per render, and a getter re-parses the hash on
   *  each one. */
  route: Route = $derived.by(() => parseHash(this.hash));

  /** Which tab is lit. Nothing is lit on a record, a list page or a print
   *  sheet - the live `renderTabs` (`git show 23c00a6^:app.js`) compares against the
   *  raw route string, and a list route is never that string. */
  section: Section | null = $derived.by(() => {
    const r = this.route;
    if (r.kind === 'section') return r.section;
    if (r.kind === 'tables') return 'tables';
    return null;
  });

  setLang(lang: Lang): void {
    this.lang = lang;
    this.env.router.relang(this.lang);
    this.env.storage.set(LANG_KEY, lang);
    this.#changed();
  }

  /** Returns the default tables view, stored in `dhloot.prefs.v1`. */
  get tablesView(): 'list' | 'grid' {
    return this.#tablesView;
  }

  /** Sets the default from the Display section and drops a page's pick. */
  setTablesView(view: 'list' | 'grid'): void {
    this.#tablesView = view;
    this.#tablesViewNow = null;
    this.#writeLocalPrefs();
    this.#changed();
  }

  get printBW(): boolean {
    return this.#printBW;
  }

  /** Sets the default from the Display section and drops a page's pick. */
  setPrintBW(bw: boolean): void {
    this.#printBW = bw;
    this.#printBWNow = null;
    this.#writeLocalPrefs();
    this.#changed();
  }

  get printCompact(): boolean {
    return this.#printCompact;
  }

  /** Sets the default from the Display section and drops a page's pick. */
  setPrintCompact(compact: boolean): void {
    this.#printCompact = compact;
    this.#printCompactNow = null;
    this.#writeLocalPrefs();
    this.#changed();
  }

  /** Returns the tables view the page draws: its pick for this visit, else the default. */
  get shownTablesView(): 'list' | 'grid' {
    return this.#tablesViewNow ?? this.#tablesView;
  }

  get shownPrintBW(): boolean {
    return this.#printBWNow ?? this.#printBW;
  }

  get shownPrintCompact(): boolean {
    return this.#printCompactNow ?? this.#printCompact;
  }

  /** Changes the tables view for this visit: no storage write, no account save. */
  showTablesView(view: 'list' | 'grid'): void {
    this.#tablesViewNow = view === this.#tablesView ? null : view;
  }

  showPrintBW(bw: boolean): void {
    this.#printBWNow = bw === this.#printBW ? null : bw;
  }

  showPrintCompact(compact: boolean): void {
    this.#printCompactNow = compact === this.#printCompact ? null : compact;
  }

  get notifyGm(): NotifyGm {
    return this.#notifyGm;
  }

  /** Remembers the answer in the account row alone: no key in this browser. */
  setNotifyGm(v: NotifyGm): void {
    this.#notifyGm = v;
    this.#changed();
  }

  go(hash: string): void {
    if (hash !== this.hash && !this.#mayLeave()) return;
    /* Set before `navigate()`, which for a fake/in-memory router fires
       the change handler synchronously, inline in this same call - the
       handler reads it back before this method's own processing below runs,
       so the two do not double-count one navigation.
       Only set when the hash actually changes: a real
       browser fires no `hashchange` at all for a same-value assignment, so
       an unconditional set here used to leave a stale `#expectHash` behind
       whenever a caller navigated to the address already showing; a later
       Back/Forward landing on exactly that hash was then swallowed by the
       `h === this.#expectHash` guard above, instead of being processed. */
    if (hash !== this.env.router.hash()) this.#expectHash = hash;
    this.env.router.navigate(hash, this.lang, this.#barVersion(hash));
    /* `go()`'s callers all build a hash from this file's own writers,
       so this is defense rather than a reachable bug - but the router's own
       `onChange` handler already resolves a bad hash through `#fallback`
       (below), and this method deserved the same guarantee for the same
       reason: a route kind `App.svelte` cannot yet draw must not be the
       result of a call this class itself made. */
    const from = this.route;
    this.hash = this.#fallback(hash);
    this.#forgetSignIn();
    this.#forgetPending();
    this.#forgetRequestsFocus();
    this.arrival = 'go';
    this.#showNamed(from);
    this.navigations++;
    this.menuFor = '';
    this.closeAddSheet('left');
    this.#clearTicksOnLeave(from);
    this.#applySource();
  }

  /** Drops the ticks and their taken counts and keeps the selection mode - Escape in a selection. */
  untick(): void {
    this.sel.clear();
    this.picked.clear();
    this.requestSender?.dismiss();
  }

  /** Clears the selection and folds its menu - the live `clearSel` action. */
  clearSel(): void {
    this.#clearTicks();
    this.menuFor = '';
  }

  /** Ticks or unticks one row - `TablesPage.svelte`'s own copy moved here on
   *  its second use (the shared page). */
  toggleSel(id: string): void {
    if (this.sel.has(id)) {
      this.sel.delete(id);
      this.picked.delete(id);
    } else this.sel.add(id);
  }

  /** Drops the ticks, and their taken counts, of entries not in ids - the shared page after its list changed. */
  keepTicksIn(ids: readonly string[]): void {
    for (const id of [...this.sel]) {
      if (ids.includes(id)) continue;
      this.sel.delete(id);
      this.picked.delete(id);
    }
  }

  /**
   * Switches one kind chip - refusing to turn off the last one on, and
   * saying why rather than doing nothing (the live app's `keepOneKind`
   * toast). `among` is the row the chip sits in - `LOOT_KINDS` on a roll
   * page - because "the last one on" is judged among the chips a person can
   * actually see, the way the live `kindChips(list)` judges it.
   */
  toggleKind(kind: Kind, among: readonly Kind[]): void {
    if (isLastOn(this.kinds, among, kind)) {
      this.say((t) => t.keepOneKind, { error: true });
      return;
    }
    this.kinds = { ...this.kinds, [kind]: !this.kinds[kind] };
  }

  /** Presses one kind chip of search: from «Все» it picks that kind alone, and the last
   *  pick off returns to «Все» (`pickKinds`). The roll pages' `kinds` stay as they are. */
  pickKind(kind: Kind): void {
    this.searchKinds = pickKinds(this.searchKinds, KINDS, kind);
  }

  /** Returns search to «Все». */
  resetKinds(): void {
    this.searchKinds = { item: true, consumable: true, equip: true };
  }

  /** Switches «Свои предметы»: the own items in search and the equipment tables. */
  toggleHomebrew(): void {
    this.homebrewShown = !this.homebrewShown;
  }

  /**
   * Rewrites the address in place - a filter pick, not a step. Keeps `hash` in
   * step with what `replaceState` just wrote, the way `go()` does for
   * `navigate`, but adds no history entry and does not count as a navigation:
   * see `navigations` above.
   */
  replace(hash: string): void {
    this.env.router.replace(hash, this.lang, this.#barVersion(hash) ?? null);
    this.hash = hash;
    this.#applySource();
  }

  get home(): string {
    return this.#home;
  }

  /**
   * Sets the starting section from the Display section of `#/account`; the
   * pin button stays `toggleHome`'s. Returns false, and changes nothing, for
   * an address a pin may not hold or a refused write.
   */
  setHome(hash: string): boolean {
    const pin = pinOf(hash);
    if (pin === null) return false;
    if (pin === DEFAULT_HOME) this.env.storage.remove(HOME_KEY);
    else if (!this.env.storage.set(HOME_KEY, pin)) return false;
    this.#home = pin;
    this.#changed();
    return true;
  }

  /** Returns whether the pin of an address is offered: the default start page offers none
   *  while nothing else is pinned, and a reader who is signed out gets none for the pages
   *  that need a sign-in. A session not yet read offers it. */
  pinOffered(hash?: string): boolean {
    const at = canonicalHash(hash ?? this.hash);
    if (this.env.cloud && this.user === null) {
      if (at === '#/lists' || at.startsWith('#/tables/homebrew')) return false;
    }
    return !(this.#home === DEFAULT_HOME && at === DEFAULT_HOME);
  }

  /** Toggles the pin and says what happened: the pin item of «Ещё». */
  pinHome(hash?: string): void {
    const wasHome = this.home === canonicalHash(hash ?? this.hash);
    if (!this.toggleHome(hash)) this.say((t) => t.saveFailed, { error: true });
    else this.say(wasHome ? (t) => t.homeReset : (t) => t.homeSet);
  }

  /**
   * Pins the given address, or unpins it if it is already pinned; pins the
   * address on screen where none is given.
   *
   * The override is `TablesPage`'s: a bare `#/tables` still shows a real
   * table underneath (`lastTable`, kept by that component alone - `App.svelte`
   * does not remount it between two `tables` addresses, so `AppState` cannot
   * see which one is genuinely on screen the way live's own `S.tables.t`
   * can). `PageHead` passes it through from there, and from `HomebrewPage`, whose
   * tabs share the pin `#/homebrew`; every other caller pins `this.hash`.
   */
  toggleHome(hash?: string): boolean {
    const current = canonicalHash(hash ?? this.hash);
    const next = this.#home === current ? '' : current;
    if (next) {
      if (!this.env.storage.set(HOME_KEY, next)) return false;
      this.#home = next;
    } else {
      this.env.storage.remove(HOME_KEY);
      this.#home = DEFAULT_HOME;
    }
    this.#changed();
    return true;
  }
}
