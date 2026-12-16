/* The way back from a provider's consent screen.
 *
 * Sign-in and linking leave the page for Google or Discord and come back to
 * `?auth-callback=1` with a `code` - or with the error parameters, which is
 * the only place a refused link or a cancelled consent is ever reported.
 * `takeRedirect` runs before the app mounts: it reads those parameters,
 * takes the record `saveReturn` left in this tab, and puts the address back
 * to the page the reader left, so the router never sees the callback. The
 * record keeps the language of the address left, so an English page comes back
 * under `/en/` even where the language could not be stored.
 * docs/specs/FEATURES.md, "Account"; docs/specs/STATE.md. */

import { addressOf, pathOf } from '../lib/address.js';
import { connectHash } from '../lib/hash.js';
import {
  HELD_OPS_MAX,
  readHeld,
  readPending,
  type HeldEdits,
  type PendingAction
} from '../lib/pending.js';
import type { Lang } from '../lib/types.js';
import type { Provider } from './types.js';

export const RETURN_KEY = 'dhloot.auth.return';
/** A record older than this is someone else's abandoned attempt. */
export const RETURN_MS = 10 * 60 * 1000;
/** The longest page address the record keeps: `#/l/` links with notes passed 2048 before R10. */
const HASH_MAX = 16384;

const CALLBACK = 'auth-callback';
const DROP = [CALLBACK, 'code', 'error', 'error_code', 'error_description'];
const PROVIDERS: readonly string[] = ['google', 'discord'];
const KINDS: readonly string[] = ['signIn', 'link'];
const LANGS: readonly string[] = ['ru', 'en'];

type Kind = 'signIn' | 'link';

/** The part of `window` this module touches, so a test can hand in a stub. */
export interface RedirectWindow {
  location: { href: string; hash: string };
  sessionStorage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  history: Pick<History, 'replaceState'>;
}

export interface ReturnRecord {
  hash: string;
  kind: Kind;
  provider: Provider;
  /** What a sign-in prompt asked to finish on `hash` (lib/pending.ts). */
  action?: PendingAction;
  /** The language of the address the reader left, read from the bar at the write. */
  lang?: Lang;
  /** The edits a session end held for the user signing in again (lib/pending.ts). */
  held?: HeldEdits;
}

export interface Redirect {
  code: string | null;
  error: string | null;
  kind: Kind;
  provider: Provider | null;
  action: PendingAction | null;
  held: HeldEdits | null;
}

/** The address a provider sends the reader back to: the app root plus the callback
 *  flag, whatever the page - the only form `supabase/config.toml` allows. The return
 *  record brings the reader back to the page itself. */
export function callbackUrl(href: string): string {
  return new URL(href).origin + '/?' + CALLBACK + '=1';
}

/** Remembers where to come back to, for this tab only. A storage that refuses
 *  loses the way back, not the sign-in: the page then opens `#/account`. A storage
 *  that refuses the record with the held edits gets it without them; past
 *  `HELD_OPS_MAX` writes the held edits keep only the draft. */
export function saveReturn(
  win: RedirectWindow,
  record: Omit<ReturnRecord, 'lang'>,
  now = Date.now()
): void {
  const { held, ...rest } = record;
  let lang: ReturnType<typeof addressOf>['lang'];
  try {
    lang = addressOf(new URL(win.location.href).pathname, win.location.hash).lang;
  } catch {
    return;
  }
  const write = (r: Omit<ReturnRecord, 'lang'>): boolean => {
    try {
      win.sessionStorage.setItem(
        RETURN_KEY,
        JSON.stringify({ ...r, ...(lang ? { lang } : {}), at: now })
      );
      return true;
    } catch {
      return false;
    }
  };
  const kept = held && held.ops.length > HELD_OPS_MAX ? { ...held, ops: [] } : held;
  if (kept && (kept.ops.length || kept.draft) && write({ ...rest, held: kept })) return;
  write(rest);
}

/** Takes the record out of storage and answers it only when every field is
 *  one this module could have written, recently. */
function takeRecord(win: RedirectWindow, now: number): ReturnRecord | null {
  let raw: string | null;
  try {
    raw = win.sessionStorage.getItem(RETURN_KEY);
    win.sessionStorage.removeItem(RETURN_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!v || typeof v !== 'object') return null;
  const r = v as Record<string, unknown>;
  const { hash, at, kind, provider, action, lang, held } = r;
  if (typeof hash !== 'string' || !hash.startsWith('#/') || hash.length >= HASH_MAX)
    return null;
  if (typeof at !== 'number' || now - at < 0 || now - at > RETURN_MS) return null;
  if (typeof kind !== 'string' || !KINDS.includes(kind)) return null;
  if (typeof provider !== 'string' || !PROVIDERS.includes(provider)) return null;
  /* A bad action or bad held edits cost themselves, not the way back. */
  const pending = readPending(action);
  const edits = readHeld(held);
  return {
    hash,
    kind: kind as Kind,
    provider: provider as Provider,
    ...(pending ? { action: pending } : {}),
    ...(typeof lang === 'string' && LANGS.includes(lang) ? { lang: lang as Lang } : {}),
    ...(edits ? { held: edits } : {})
  };
}

/* The address Supabase Auth sends a reader to: `<site_url>connect?authorization_id=<id>`.
   Production's `site_url` ends in `/`, so the path can come as `//connect`. */
const CONNECT_ENTRY = /^\/\/?(en\/)?connect\/?$/;

/** Turns the consent entry `/connect?authorization_id=<id>` into the path form of the
 *  route key `#/connect/<id>`, the other parameters kept, before the router reads the bar;
 *  touches nothing on any other address. The written path is built, never the bar's own:
 *  `replaceState` reads a path that starts with `//` as a host. */
export function takeConnect(win: Pick<RedirectWindow, 'location' | 'history'> = window): void {
  const url = new URL(win.location.href);
  const id = url.searchParams.get('authorization_id');
  const m = CONNECT_ENTRY.exec(url.pathname);
  if (id === null || !m) return;
  url.searchParams.delete('authorization_id');
  const query = url.searchParams.toString();
  win.history.replaceState(
    null,
    '',
    pathOf(connectHash(encodeURIComponent(id)), m[1] ? 'en' : 'ru') + (query ? '?' + query : '')
  );
}

/** Reads a returning redirect and cleans the address, or answers null and
 *  touches nothing when the page did not come back from one. An error in the
 *  hash (`#error=...`) is read as parameters, never routed. */
export function takeRedirect(win: RedirectWindow = window, now = Date.now()): Redirect | null {
  const url = new URL(win.location.href);
  if (!url.searchParams.has(CALLBACK)) return null;
  const params = [url.searchParams];
  if (/^#(error|access_token)/.test(url.hash)) {
    params.push(new URLSearchParams(url.hash.slice(1)));
  }
  const read = (name: string): string | null => {
    for (const p of params) {
      const v = p.get(name);
      if (v) return v;
    }
    return null;
  };
  const code = read('code');
  const error = read('error_code') ?? read('error');
  const record = takeRecord(win, now);

  for (const name of DROP) url.searchParams.delete(name);
  const query = url.searchParams.toString();
  win.history.replaceState(
    null,
    '',
    url.origin +
      (record?.lang === 'en' ? '/en/' : url.pathname) +
      (query ? '?' + query : '') +
      (record?.hash ?? '#/account')
  );
  return {
    code,
    error,
    kind: record?.kind ?? 'signIn',
    provider: record?.provider ?? null,
    action: record?.action ?? null,
    held: record?.held ?? null
  };
}
