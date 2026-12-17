/* The provider redirect's way back: what `takeRedirect` reads, keeps and
   cleans, over a stub window. */
import { describe, expect, it, vi } from 'vitest';
import { draftOf } from '../lib/homebrewForm.js';
import { HELD_OPS_MAX, type HeldEdits } from '../lib/pending.js';
import {
  callbackUrl,
  RETURN_KEY,
  RETURN_MS,
  saveReturn,
  takeConnect,
  takeRedirect,
  type RedirectWindow
} from './redirect.js';

const NOW = 1_800_000_000_000;
const PAGE = 'https://example.test/';

function stubWin(href: string, stored: Record<string, string> = {}) {
  const store = new Map(Object.entries(stored));
  const replaceState =
    vi.fn<(data: unknown, unused: string, url?: string | URL | null) => void>();
  const win: RedirectWindow = {
    location: { href, hash: new URL(href).hash },
    sessionStorage: {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => {
        store.set(k, v);
      },
      removeItem: (k) => {
        store.delete(k);
      }
    },
    history: { replaceState }
  };
  return { win, store, replaceState, landed: () => String(replaceState.mock.calls[0]?.[2]) };
}

function throwingWin(href: string): RedirectWindow {
  const boom = (): never => {
    throw new Error('SecurityError');
  };
  return {
    location: { href, hash: '' },
    sessionStorage: { getItem: boom, setItem: boom, removeItem: boom },
    history: { replaceState: vi.fn() }
  };
}

const record = (over: Record<string, unknown> = {}): string =>
  JSON.stringify({
    hash: '#/lists',
    kind: 'link',
    provider: 'discord',
    at: NOW - 1000,
    ...over
  });

describe('callbackUrl', () => {
  it('is the app root plus the flag, whatever the page', () => {
    /* The only form supabase/config.toml allows: the return record brings the reader
       back to the page itself. */
    const ROOT = 'https://example.test/?auth-callback=1';
    expect(callbackUrl('https://example.test/account')).toBe(ROOT);
    expect(callbackUrl('https://example.test/en/lists/x?as=gm1')).toBe(ROOT);
    expect(callbackUrl('https://example.test/')).toBe(ROOT);
    expect(callbackUrl(PAGE + 'index.html?as=x#/account')).toBe(ROOT);
  });
});

describe('saveReturn', () => {
  it('stores the record with the time it was made', () => {
    const { win, store } = stubWin(PAGE);
    saveReturn(win, { hash: '#/lists', kind: 'signIn', provider: 'google' }, NOW);
    expect(JSON.parse(store.get(RETURN_KEY) ?? '')).toEqual({
      hash: '#/lists',
      kind: 'signIn',
      provider: 'google',
      lang: 'ru',
      at: NOW
    });
  });

  it('stores the language of an English page', () => {
    const { win, store } = stubWin('https://example.test/en/lists');
    saveReturn(win, { hash: '#/lists', kind: 'signIn', provider: 'google' }, NOW);
    expect(JSON.parse(store.get(RETURN_KEY) ?? '')).toMatchObject({ lang: 'en' });
  });

  it('stores no language for an old fragment under a Russian root', () => {
    const { win, store } = stubWin('https://example.test/#/lists');
    saveReturn(win, { hash: '#/lists', kind: 'signIn', provider: 'google' }, NOW);
    expect(JSON.parse(store.get(RETURN_KEY) ?? '')).not.toHaveProperty('lang');
  });

  it('ignores a storage that throws', () => {
    expect(() => {
      saveReturn(throwingWin(PAGE), { hash: '#/a', kind: 'signIn', provider: 'google' });
    }).not.toThrow();
  });
});

describe('takeRedirect', () => {
  it('answers null and touches nothing without the callback flag', () => {
    const { win, store, replaceState } = stubWin(PAGE + '?code=abc#/lists', {
      [RETURN_KEY]: record()
    });
    expect(takeRedirect(win, NOW)).toBeNull();
    expect(replaceState).not.toHaveBeenCalled();
    expect(store.has(RETURN_KEY)).toBe(true);
  });

  it('reads the code, takes the record and returns to its page', () => {
    const { win, store, landed } = stubWin(PAGE + '?auth-callback=1&code=abc', {
      [RETURN_KEY]: record()
    });
    expect(takeRedirect(win, NOW)).toEqual({
      code: 'abc',
      error: null,
      kind: 'link',
      provider: 'discord',
      action: null,
      held: null
    });
    expect(store.has(RETURN_KEY)).toBe(false);
    expect(landed()).toBe(PAGE + '#/lists');
  });

  it('prefers error_code to error, drops every callback parameter and keeps the rest', () => {
    const { win, landed } = stubWin(
      PAGE +
        '?as=gm1&auth-callback=1&error=server_error&error_code=identity_already_exists' +
        '&error_description=x',
      { [RETURN_KEY]: record() }
    );
    const r = takeRedirect(win, NOW);
    expect(r?.error).toBe('identity_already_exists');
    expect(r?.code).toBeNull();
    expect(landed()).toBe(PAGE + '?as=gm1#/lists');
  });

  it('reads an error from the hash without routing it', () => {
    const { win, landed } = stubWin(
      PAGE + '?auth-callback=1#error=access_denied&error_description=cancelled'
    );
    expect(takeRedirect(win, NOW)).toEqual({
      code: null,
      error: 'access_denied',
      kind: 'signIn',
      provider: null,
      action: null,
      held: null
    });
    expect(landed()).toBe(PAGE + '#/account');
  });

  it('reads a hash of tokens as parameters and drops it', () => {
    const { win, landed } = stubWin(PAGE + '?auth-callback=1#access_token=t&code=c');
    expect(takeRedirect(win, NOW)?.code).toBe('c');
    expect(landed()).toBe(PAGE + '#/account');
  });

  it('opens the account page with no record', () => {
    const { win, landed } = stubWin(PAGE + '?auth-callback=1&code=abc#/roll/std');
    expect(takeRedirect(win, NOW)?.kind).toBe('signIn');
    expect(landed()).toBe(PAGE + '#/account');
  });

  it.each([
    ['a stale record', { at: NOW - RETURN_MS - 1 }],
    ['a record from the future', { at: NOW + 1 }],
    ['a record with no time', { at: 'soon' }],
    ['a foreign hash', { hash: 'https://evil.test/' }],
    ['a hash that is not text', { hash: 42 }],
    ['an overlong hash', { hash: '#/' + 'x'.repeat(16382) }],
    ['a bad kind', { kind: 'steal' }],
    ['a bad provider', { provider: 'github' }]
  ])('refuses %s, removes it and opens the account page', (_label, over) => {
    const { win, store, landed } = stubWin(PAGE + '?auth-callback=1&code=abc', {
      [RETURN_KEY]: record(over)
    });
    expect(takeRedirect(win, NOW)).toEqual({
      code: 'abc',
      error: null,
      kind: 'signIn',
      provider: null,
      action: null,
      held: null
    });
    expect(store.has(RETURN_KEY)).toBe(false);
    expect(landed()).toBe(PAGE + '#/account');
  });

  it('returns a long page address and the action the prompt left', () => {
    const hash = '#/l/' + 'x'.repeat(3000);
    const action = { do: 'addToList', key: 'sel', ids: ['ci1'], picked: { ci1: 2 } };
    const { win, landed } = stubWin(PAGE + '?auth-callback=1&code=abc', {
      [RETURN_KEY]: record({ hash, kind: 'signIn', action })
    });
    expect(takeRedirect(win, NOW)).toEqual({
      code: 'abc',
      error: null,
      kind: 'signIn',
      provider: 'discord',
      action,
      held: null
    });
    expect(landed()).toBe(PAGE + hash);
  });

  it('returns an English page under /en/', () => {
    const plain = stubWin('https://example.test/?auth-callback=1&code=abc', {
      [RETURN_KEY]: record({ lang: 'en' })
    });
    takeRedirect(plain.win, NOW);
    expect(plain.landed()).toBe('https://example.test/en/#/lists');
    const kept = stubWin('https://example.test/?as=gm1&auth-callback=1&code=abc', {
      [RETURN_KEY]: record({ lang: 'en' })
    });
    takeRedirect(kept.win, NOW);
    expect(kept.landed()).toBe('https://example.test/en/?as=gm1#/lists');
  });

  it('returns a Russian page at the root', () => {
    const { win, landed } = stubWin(PAGE + '?auth-callback=1&code=abc', {
      [RETURN_KEY]: record({ lang: 'ru' })
    });
    takeRedirect(win, NOW);
    expect(landed()).toBe(PAGE + '#/lists');
  });

  it('keeps the way back and drops a language it cannot read', () => {
    const { win, landed } = stubWin(PAGE + '?auth-callback=1&code=abc', {
      [RETURN_KEY]: record({ lang: 'de' })
    });
    expect(takeRedirect(win, NOW)?.provider).toBe('discord');
    expect(landed()).toBe(PAGE + '#/lists');
  });

  it('keeps the way back and drops an action it cannot read', () => {
    const { win, landed } = stubWin(PAGE + '?auth-callback=1&code=abc', {
      [RETURN_KEY]: record({ action: { do: 'deleteEverything' } })
    });
    expect(takeRedirect(win, NOW)?.action).toBeNull();
    expect(landed()).toBe(PAGE + '#/lists');
  });

  it('writes an action into the record and reads it back', () => {
    const { win, store } = stubWin(PAGE + '?auth-callback=1&code=abc');
    saveReturn(
      win,
      { hash: '#/l/abc', kind: 'signIn', provider: 'google', action: { do: 'saveList' } },
      NOW
    );
    expect(JSON.parse(store.get(RETURN_KEY) ?? '')).toMatchObject({
      action: { do: 'saveList' }
    });
    expect(takeRedirect(win, NOW)?.action).toEqual({ do: 'saveList' });
  });

  describe('the held edits', () => {
    const USER = '00000000-0000-4000-8000-000000000001';
    const LIST = '00000000-0000-4000-8000-000000000101';
    const op = { list: LIST, write: { op: 'update' as const, id: LIST, patch: { name: 'Б' } } };
    const draft = { key: null, revision: null, draft: draftOf(null) };
    const held: HeldEdits = { user: USER, ops: [op], draft };
    const back = { hash: '#/lists', kind: 'signIn' as const, provider: 'google' as const };

    it('writes the held edits into the record and reads them back', () => {
      const { win } = stubWin(PAGE + '?auth-callback=1&code=abc');
      saveReturn(win, { ...back, held }, NOW);
      expect(takeRedirect(win, NOW)?.held).toEqual(held);
    });

    it('keeps the way back and drops held edits it cannot read', () => {
      const { win, landed } = stubWin(PAGE + '?auth-callback=1&code=abc', {
        [RETURN_KEY]: record({ held: { ...held, user: 'gm1' } })
      });
      expect(takeRedirect(win, NOW)?.held).toBeNull();
      expect(landed()).toBe(PAGE + '#/lists');
    });

    it('writes the record without the held edits when the storage refuses the long value', () => {
      const { win, store } = stubWin(PAGE + '?auth-callback=1&code=abc');
      const setItem = win.sessionStorage.setItem;
      win.sessionStorage.setItem = (k, v) => {
        if (v.includes('"held"')) throw new Error('QuotaExceededError');
        setItem(k, v);
      };
      saveReturn(win, { ...back, held }, NOW);
      expect(JSON.parse(store.get(RETURN_KEY) ?? '')).not.toHaveProperty('held');
      const r = takeRedirect(win, NOW);
      expect(r?.held).toBeNull();
      expect(r?.provider).toBe('google');
    });

    it('carries the draft with no ops past the most held writes', () => {
      const { win } = stubWin(PAGE + '?auth-callback=1&code=abc');
      const ops = Array.from({ length: HELD_OPS_MAX + 1 }, () => op);
      saveReturn(win, { ...back, held: { ...held, ops } }, NOW);
      expect(takeRedirect(win, NOW)?.held).toEqual({ user: USER, ops: [], draft });

      const bare = stubWin(PAGE + '?auth-callback=1&code=abc');
      saveReturn(bare.win, { ...back, held: { user: USER, ops } }, NOW);
      expect(JSON.parse(bare.store.get(RETURN_KEY) ?? '')).not.toHaveProperty('held');
    });
  });

  it.each([
    ['not JSON', '{'],
    ['not an object', '7'],
    ['null', 'null']
  ])('refuses a record that is %s', (_label, raw) => {
    const { win, landed } = stubWin(PAGE + '?auth-callback=1&code=abc', { [RETURN_KEY]: raw });
    expect(takeRedirect(win, NOW)?.provider).toBeNull();
    expect(landed()).toBe(PAGE + '#/account');
  });

  it('reads a storage that throws as no record', () => {
    const win = throwingWin(PAGE + '?auth-callback=1&code=abc');
    expect(takeRedirect(win, NOW)).toEqual({
      code: 'abc',
      error: null,
      kind: 'signIn',
      provider: null,
      action: null,
      held: null
    });
    expect(win.history.replaceState).toHaveBeenCalledWith(null, '', PAGE + '#/account');
  });

  it('defaults to the real window and clock', () => {
    expect(takeRedirect()).toBeNull();
  });
});

describe('takeConnect', () => {
  const ID = 'a'.repeat(32);

  it.each([
    ['https://example.test/connect?authorization_id=' + ID, '/connect/' + ID],
    ['https://example.test//connect?authorization_id=' + ID, '/connect/' + ID],
    ['https://example.test/connect/?authorization_id=' + ID, '/connect/' + ID],
    ['https://example.test/en/connect?authorization_id=' + ID, '/en/connect/' + ID],
    [
      'https://example.test/connect?authorization_id=' + ID + '&as=gm1',
      '/connect/' + ID + '?as=gm1'
    ]
  ])('writes %s as the path form of #/connect/<id>: %s', (href, path) => {
    const { win, replaceState } = stubWin(href);
    takeConnect(win);
    expect(replaceState).toHaveBeenCalledWith(null, '', path);
  });

  it('writes a built path, never one that starts with //', () => {
    const { win, landed } = stubWin('https://example.test//connect?authorization_id=' + ID);
    takeConnect(win);
    expect(landed().startsWith('//')).toBe(false);
  });

  it('encodes an id of another shape, which the page then reads as expired', () => {
    const { win, landed } = stubWin('https://example.test/connect?authorization_id=a/b%20c');
    takeConnect(win);
    expect(landed()).toBe('/connect/a%2Fb%20c');
  });

  it.each([
    'https://example.test/connect',
    'https://example.test/connect/' + ID,
    'https://example.test/account?authorization_id=' + ID,
    'https://example.test/lists/connect?authorization_id=' + ID
  ])('touches nothing on %s', (href) => {
    const { win, replaceState } = stubWin(href);
    takeConnect(win);
    expect(replaceState).not.toHaveBeenCalled();
  });

  it('keeps the id through a sign-in: the return record holds the route key', () => {
    const { win, store } = stubWin('https://example.test/en/connect/' + ID);
    saveReturn(win, { hash: '#/connect/' + ID, kind: 'signIn', provider: 'google' }, NOW);
    const back = stubWin('https://example.test/?auth-callback=1&code=c', {
      [RETURN_KEY]: store.get(RETURN_KEY) ?? ''
    });
    takeRedirect(back.win, NOW + 1000);
    expect(back.landed()).toBe('https://example.test/en/#/connect/' + ID);
  });
});
