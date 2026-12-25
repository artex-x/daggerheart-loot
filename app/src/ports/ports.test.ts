/* Ports exist so these cases can be tested at all. Each one here is a way the
   browser says no, and every one of them is a thing that actually happens to
   somebody: a private window, a page outside a secure context, an older browser, a
   share sheet dismissed on purpose. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { browserClipboard, fakeClipboard } from './clipboard.js';
import { browserClock, fixedClock, queryClock, TEST_NOW } from './clock.js';
import { browserDialog, fakeDialog } from './dialog.js';
import { edgeSpeed, fakeDrag, nativeDrag, noDrag } from './drag.js';
import { browserMotion, fakeMotion } from './motion.js';
import { browserFonts, fakeFonts } from './fonts.js';
import { browserScroll, fakeScroll } from './scroll.js';
import { browserViewport, fakeViewport } from './viewport.js';
import { browserPage, fakePage } from './page.js';
import { memoryRouter, pathRouter } from './router.js';
import { browserShare, desktopNow, fakeShare } from './share.js';
import { brokenStorage, browserStorage, memoryStorage } from './storage.js';
import { browserData, fakeData, noData } from './data.js';
import { browserImage } from './image.js';
import { browserEnv, fakeEnv } from './index.js';
import { browserPwa, fakePwa, persistWith, registerWith } from './pwa.js';
import type { DragHandlers } from './types.js';

describe('storage that works', () => {
  it('round-trips a value', () => {
    const s = memoryStorage();
    expect(s.set('k', 'v')).toBe(true);
    expect(s.get('k')).toBe('v');
    s.remove('k');
    expect(s.get('k')).toBeNull();
  });

  it('answers null for a key nobody wrote', () => {
    expect(memoryStorage().get('nope')).toBeNull();
  });
});

describe('storage that does not', () => {
  it('says so instead of throwing', () => {
    /* A private window throws on read as well as on write. The app keeps going on
       its defaults; it must not pretend a value was saved. */
    const s = brokenStorage();
    expect(s.set('k', 'v')).toBe(false);
    expect(s.get('k')).toBeNull();
    expect(() => {
      s.remove('k');
    }).not.toThrow();
  });

  it('survives a localStorage that throws on every call', () => {
    const boom = (): never => {
      throw new Error('denied');
    };
    const win = {
      get localStorage(): Storage {
        return boom();
      },
      addEventListener: () => undefined,
      removeEventListener: () => undefined
    } as unknown as Window;
    const s = browserStorage(win);
    expect(s.get('k')).toBeNull();
    expect(s.set('k', 'v')).toBe(false);
  });

  it('reports a full quota as a failed write, not a crash', () => {
    const win = {
      localStorage: {
        getItem: () => null,
        setItem: () => {
          throw new Error('QuotaExceededError');
        },
        removeItem: () => undefined
      },
      addEventListener: () => undefined,
      removeEventListener: () => undefined
    } as unknown as Window;
    expect(browserStorage(win).set('k', 'v')).toBe(false);
  });
});

describe('another tab writing, or this tab catching up on one it might have missed', () => {
  /** A `win` with just enough of `window` and `window.document` for
   *  `browserStorage`'s three listeners - the `storage` event plus
   *  `visibilitychange` and `pageshow`, neither of which exists in jsdom
   *  driving a fake this thin. */
  const fakeWin = (visibilityState: 'visible' | 'hidden' = 'visible') => {
    const storageListeners = new Set<(e: StorageEvent) => void>();
    const winListeners = new Map<string, Set<() => void>>();
    const docListeners = new Map<string, Set<() => void>>();
    const win = {
      localStorage: {
        getItem: () => null,
        setItem: () => undefined,
        removeItem: () => undefined
      },
      document: {
        visibilityState,
        addEventListener: (t: string, fn: () => void) => {
          (docListeners.get(t) ?? docListeners.set(t, new Set()).get(t)!).add(fn);
        },
        removeEventListener: (t: string, fn: () => void) => {
          docListeners.get(t)?.delete(fn);
        }
      },
      addEventListener: (t: string, fn: (e?: StorageEvent) => void) => {
        if (t === 'storage') storageListeners.add(fn);
        else (winListeners.get(t) ?? winListeners.set(t, new Set()).get(t)!).add(fn);
      },
      removeEventListener: (t: string, fn: (e?: StorageEvent) => void) => {
        if (t === 'storage') storageListeners.delete(fn);
        else winListeners.get(t)?.delete(fn);
      }
    } as unknown as Window;
    return { win, storageListeners, winListeners, docListeners };
  };

  it("passes on another tab's write, a cleared key (null) included", () => {
    const { win, storageListeners } = fakeWin();
    const seen: (string | null)[] = [];
    browserStorage(win).onExternalChange((k) => seen.push(k));
    for (const fn of storageListeners) fn({ key: 'dhloot.prefs.v1' } as StorageEvent);
    /* A cleared storage fires with a null key, and the listener re-reads on it too. */
    for (const fn of storageListeners) fn({ key: null } as StorageEvent);
    expect(seen).toEqual(['dhloot.prefs.v1', null]);
  });

  it('also fires null on becoming visible again, and on pageshow (a bfcache restore)', () => {
    const { win, docListeners, winListeners } = fakeWin('visible');
    const seen: (string | null)[] = [];
    browserStorage(win).onExternalChange((k) => seen.push(k));
    for (const fn of docListeners.get('visibilitychange') ?? []) fn();
    for (const fn of winListeners.get('pageshow') ?? []) fn();
    expect(seen).toEqual([null, null]);
  });

  it('ignores becoming hidden', () => {
    const { win, docListeners } = fakeWin('hidden');
    const seen: (string | null)[] = [];
    browserStorage(win).onExternalChange((k) => seen.push(k));
    for (const fn of docListeners.get('visibilitychange') ?? []) fn();
    expect(seen).toEqual([]);
  });

  it('stops listening to all three once unsubscribed', () => {
    const { win, storageListeners, docListeners, winListeners } = fakeWin();
    const seen: (string | null)[] = [];
    const off = browserStorage(win).onExternalChange((k) => seen.push(k));
    off();
    for (const fn of storageListeners) fn({ key: 'x' } as StorageEvent);
    expect(docListeners.get('visibilitychange')?.size ?? 0).toBe(0);
    expect(winListeners.get('pageshow')?.size ?? 0).toBe(0);
    expect(seen).toEqual([]);
  });

  it('can be unsubscribed', () => {
    const s = memoryStorage();
    const fn = vi.fn();
    s.onExternalChange(fn)();
    expect(fn).not.toHaveBeenCalled();
  });

  it("memoryStorage's own test hook fires whatever is registered, standing in for all three", () => {
    const s = memoryStorage();
    const seen: (string | null)[] = [];
    s.onExternalChange((k) => seen.push(k));
    s.fireExternalChange('dhloot.prefs.v1');
    s.fireExternalChange(null);
    expect(seen).toEqual(['dhloot.prefs.v1', null]);
  });
});

describe('the address', () => {
  it('separates a step from a rewrite', () => {
    /* The filter segment is rewritten on every click. Through navigate it would
       bury the page the person came from under a hundred entries. */
    const r = memoryRouter('#/tables/eq_weapon');
    r.replace('#/tables/eq_weapon/f_tier-2');
    r.replace('#/tables/eq_weapon/f_tier-2.cls-mag');
    expect(r.stack).toHaveLength(1);
    expect(r.canGoBack()).toBe(false);

    r.navigate('#/lists');
    expect(r.stack).toHaveLength(2);
    expect(r.canGoBack()).toBe(true);
    r.back();
    expect(r.hash()).toBe('#/tables/eq_weapon/f_tier-2.cls-mag');
  });

  it('tells subscribers, and stops when unsubscribed', () => {
    const r = memoryRouter();
    const seen: string[] = [];
    const off = r.onChange((h) => seen.push(h));
    r.navigate('#/lists');
    off();
    r.navigate('#/search');
    expect(seen).toEqual(['#/lists']);
  });

  it('announces nothing on a replace, matching the real router', () => {
    /* hashRouter's replace uses replaceState, which fires no hashchange. A fake
       that disagreed would make AppState.navigations pass here and fail in a
       browser. */
    const r = memoryRouter('#/tables');
    const seen: string[] = [];
    r.onChange((h) => seen.push(h));
    r.replace('#/tables/f_kind-item');
    expect(seen).toEqual([]);
    expect(r.hash()).toBe('#/tables/f_kind-item');
  });

  it('keeps the language and the v of each entry, and reads a link click', () => {
    const r = memoryRouter('#/i/ci1', 'en');
    expect(r.lang()).toBe('en');
    r.replace('#/i/ci1', undefined, 'k3');
    expect(r.bar()).toBe('/i/en/ci1?v=k3');
    r.relang('ru');
    expect(r.bar()).toBe('/i/ci1?v=k3');
    r.replace('#/i/ci1', 'ru', null);
    expect(r.bar()).toBe('/i/ci1');
    r.navigate('#/i/ci1');
    expect(r.stack, 'the address already showing is no step').toHaveLength(1);

    expect(r.click('/lists'), 'nobody listens yet').toBe(false);
    const seen: string[] = [];
    const off = r.onLink((h) => seen.push(h));
    expect(r.click('/en/lists')).toBe(true);
    expect(r.click('/pages/install.html')).toBe(false);
    off();
    expect(seen).toEqual(['#/lists']);
  });
});

describe('sharing', () => {
  const what = { title: 'T', text: 'X', url: 'https://example.test/#/i/ci1' };

  it('says so when there is no sheet', async () => {
    expect(await browserShare({}).share(what)).toBe('unsupported');
  });

  it('tells a dismissal apart from a failure', async () => {
    /* Someone closing their own share sheet must not be shown an error */
    const abort = Object.assign(new Error('x'), { name: 'AbortError' });
    const nav = { share: () => Promise.reject(abort) };
    expect(await browserShare(nav).share(what)).toBe('dismissed');

    const broken = { share: () => Promise.reject(new Error('nope')) };
    expect(await browserShare(broken).share(what)).toBe('failed');
  });

  it('falls back to text when the picture will not go', async () => {
    const calls: ShareData[] = [];
    const nav = {
      share: (d: ShareData) => {
        calls.push(d);
        return Promise.resolve();
      },
      canShare: () => false
    };
    const file = (): Promise<File> => Promise.resolve(new File([''], 'x.png'));
    expect(await browserShare(nav).share({ ...what, file })).toBe('shared');
    expect(calls[0]?.files).toBeUndefined();
    expect(calls[0]?.url).toBe(what.url);
  });

  describe('the payload of each environment', () => {
    const file = (): Promise<File> => Promise.resolve(new File([''], 'x.png'));
    const withArt = { ...what, text: 'Name\nBody', file };
    const link = what.url;

    it('puts the link last in the text and passes url on a text-only sheet', async () => {
      const s = fakeShare({ canShareFiles: false });
      await s.share({ ...withArt });
      expect(s.last.sent).toEqual({ title: 'T', text: 'Name\nBody\n' + link, url: link });
    });

    it('puts the link last in the text once and passes no url with a file (phone)', async () => {
      const s = fakeShare();
      await s.share(withArt);
      expect(s.last.sent?.files).toHaveLength(1);
      expect(s.last.sent?.text).toBe('Name\nBody\n' + link);
      expect(s.last.sent?.url).toBeUndefined();
    });

    it('does not repeat a link the text already ends with', async () => {
      const s = fakeShare();
      await s.share({ ...withArt, text: 'Name\n' + link });
      expect(s.last.sent?.text).toBe('Name\n' + link);
    });

    it('shares without the file on a desktop and keeps title, text and url', async () => {
      const s = fakeShare({ desktop: true });
      await s.share(withArt);
      expect(s.last.sent?.files).toBeUndefined();
      expect(s.last.sent).toEqual({ title: 'T', text: 'Name\nBody\n' + link, url: link });
    });

    it('detects a desktop by a fine pointer, no coarse pointer or the Windows platform', () => {
      const media = (match: Record<string, boolean>) =>
        vi.fn((q: string) => ({ matches: match[q] ?? false }) as MediaQueryList);
      vi.stubGlobal('matchMedia', media({ '(pointer: fine)': true }));
      expect(desktopNow()).toBe(true);
      vi.stubGlobal(
        'matchMedia',
        media({ '(pointer: fine)': true, '(any-pointer: coarse)': true })
      );
      expect(desktopNow(), 'a laptop with a touch screen is not a desktop').toBe(false);
      vi.stubGlobal('matchMedia', media({ '(pointer: coarse)': true }));
      expect(desktopNow(), 'a phone').toBe(false);
      vi.stubGlobal('navigator', { userAgentData: { platform: 'Windows' } });
      expect(desktopNow(), 'Windows').toBe(true);
      vi.unstubAllGlobals();
      expect(desktopNow(), 'no matchMedia at all').toBe(false);
    });
  });

  it('sends the text when the picture itself fails to load', async () => {
    /* The picture failed, not the intent */
    const calls: ShareData[] = [];
    const nav = {
      share: (d: ShareData) => {
        calls.push(d);
        return Promise.resolve();
      },
      canShare: () => true
    };
    const file = (): Promise<File> => Promise.reject(new Error('404'));
    expect(await browserShare(nav).share({ ...what, file })).toBe('shared');
    expect(calls[0]?.url).toBe(what.url);
  });
});

describe('the picture download fallback', () => {
  /* `pngOf` cannot run in jsdom at all (no Image, no canvas, no
     toBlob) and stays excluded from coverage (vite.config.mts) for exactly
     that reason - but `download` needs only the two DOM globals it actually
     touches stubbed, `URL.createObjectURL`/`revokeObjectURL`, so it can be
     covered here directly instead of only through a real Chrome (which
     `tests/app/states.js`'s case 10 never reaches either - that suite runs
     against a build that taints the canvas, so `writeImage` refuses before
     `download` is ever called). */
  it('clicks a hidden <a download> named for the file, then removes it', async () => {
    const url = 'blob:test/1';
    const createSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue(url);
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    const blob = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])]);
    await browserImage().download(blob, 'Спальный мешок.png');

    expect(createSpy).toHaveBeenCalledWith(blob);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    const a = clickSpy.mock.instances[0] as HTMLAnchorElement;
    expect(a.download).toBe('Спальный мешок.png');
    expect(a.getAttribute('href')).toBe(url);
    expect(document.body.contains(a)).toBe(false);

    /* Revoked on a delay, not immediately - a slow disk still needs the blob
       readable after click() returns (image.ts's own comment). */
    expect(revokeSpy).not.toHaveBeenCalled();

    createSpy.mockRestore();
    revokeSpy.mockRestore();
    clickSpy.mockRestore();
  });
});

describe('the clipboard falls back rather than failing', () => {
  type ClipWin = NonNullable<Parameters<typeof browserClipboard>[0]>;
  const win = (over: Partial<ClipWin>): ClipWin => ({ navigator: {}, document, ...over });

  it('reaches for the old copy outside a secure context', async () => {
    /* A plain http page on a LAN address, for one. jsdom has no
       execCommand either, so this asserts the shape of the fallback: it is
       tried, and it answers instead of throwing. */
    const c = browserClipboard(win({ isSecureContext: false }));
    await expect(c.writeText('x')).resolves.toBe(false);
  });

  it('copies plain text when rich copy is unavailable', async () => {
    const written: string[] = [];
    const c = browserClipboard(
      win({
        isSecureContext: true,
        navigator: {
          clipboard: {
            writeText: (t: string) => {
              written.push(t);
              return Promise.resolve();
            }
          }
        }
      })
    );
    /* No ClipboardItem, so the HTML half is dropped and the text still lands */
    await expect(c.writeRich({ html: '<b>N</b>', plain: 'N' })).resolves.toBe(true);
    expect(written).toEqual(['N']);
  });

  it('refuses an image rather than pretending, when it cannot write one', async () => {
    const c = browserClipboard(win({ isSecureContext: true }));
    const png = (): Promise<Blob> => Promise.resolve(new Blob());
    await expect(c.writeImage(png)).resolves.toBe(false);
  });
});

describe('the clipboard fake', () => {
  it('records what a caller put on it', async () => {
    const c = fakeClipboard();
    await c.writeRich({ html: '<b>N</b>', plain: 'N' });
    expect(c.last.rich?.html).toBe('<b>N</b>');
    expect(c.last.text).toBe('N');
  });

  it("can be told to fail, so the caller's fallback is reachable", async () => {
    expect(await fakeClipboard({ fail: true }).writeText('x')).toBe(false);
  });
});

describe('confirming', () => {
  it("hands the message to the window's confirm and returns its answer", () => {
    const calls: string[] = [];
    const win = { confirm: (m: string) => (calls.push(m), false) } as unknown as Window;
    expect(browserDialog(win).confirm('Удалить список «Клад»?')).toBe(false);
    expect(calls).toEqual(['Удалить список «Клад»?']);
  });

  it('refuses and records what it was asked', () => {
    const d = fakeDialog(false);
    expect(d.confirm('sure?')).toBe(false);
    expect(d.asked).toEqual(['sure?']);
  });

  it('answers yes by default', () => {
    expect(fakeDialog().confirm('sure?')).toBe(true);
  });

  it("hands the print button's press to the window's own print dialog", () => {
    let calls = 0;
    const win = { print: () => calls++ } as unknown as Window;
    browserDialog(win).print();
    expect(calls).toBe(1);
  });

  it('counts a print press rather than asking anything', () => {
    const d = fakeDialog();
    d.print();
    d.print();
    expect(d.printed).toBe(2);
  });
});

describe('dragging', () => {
  /* Each row is 48px apart and 40px tall, so there is a real 8px gap between
     any two of them - `top: i * 48, height: 40`, matching `.rows { gap: 8px
     }` - and the container's own rect is stubbed to the rows' full extent,
     `n * 48 - 8`. Each row also carries a real `[data-drag]` grip plus a
     plain body child - the live row's thumbnail/note/number-input content,
     none of it a grip - so a fixture that starts a drag on the wrong child is
     caught the same way a real row would catch it. */
  const rows = (n: number): HTMLElement => {
    const box = document.createElement('div');
    for (let i = 0; i < n; i++) {
      const row = document.createElement('div');
      row.dataset['index'] = String(i);
      row.getBoundingClientRect = () => new DOMRect(0, i * 48, 0, 40);
      const grip = document.createElement('span');
      grip.dataset['drag'] = String(i);
      row.appendChild(grip);
      const body = document.createElement('div');
      body.className = 'row-body';
      row.appendChild(body);
      box.appendChild(row);
    }
    box.getBoundingClientRect = () => new DOMRect(0, 0, 0, n * 48 - 8);
    document.body.appendChild(box);
    return box;
  };

  /** The grip inside row `i` - what a real drag actually starts from. */
  const gripOf = (box: HTMLElement, i: number): Element =>
    box.children[i]?.querySelector('[data-drag]') as Element;

  /** The non-grip body inside row `i` - dragstart here must be ignored. */
  const bodyOf = (box: HTMLElement, i: number): Element =>
    box.children[i]?.querySelector('.row-body') as Element;

  /** A `DragEvent` jsdom does not construct, with just what the port reads. */
  const fire = (
    el: Element | Document,
    type: string,
    opts: { clientY?: number; dataTransfer?: unknown } = {}
  ): Event => {
    const e = new Event(type, { bubbles: true, cancelable: true });
    Object.defineProperty(e, 'dataTransfer', {
      value: opts.dataTransfer ?? {
        effectAllowed: '',
        dropEffect: '',
        setData: () => undefined,
        getData: () => '',
        setDragImage: () => undefined
      }
    });
    if ('clientY' in opts) Object.defineProperty(e, 'clientY', { value: opts.clientY });
    el.dispatchEvent(e);
    return e;
  };

  /** A `dragover` on the container itself, at document `clientY` - the
   *  capturing document listener sees it either way, and a gap is not any
   *  one row's own element to target. */
  const hover = (box: HTMLElement, clientY: number): Event =>
    fire(box, 'dragover', { clientY });

  /** A `drop` on the container itself, at the `clientY` a `hover` used. */
  const release = (box: HTMLElement, clientY: number): Event => fire(box, 'drop', { clientY });

  /** A `dragenter` on the container itself, at the given `clientY` - what the
   *  pointer fires crossing into a row's own element, not only the `dragover`
   *  a `hover` sends. */
  const enter = (box: HTMLElement, clientY: number): Event =>
    fire(box, 'dragenter', { clientY });

  /** The three-event shape most cases below drive: start from row `from`,
   *  one `dragover` at `clientY`, then the `drop` at the same `clientY`. */
  const dragAt = (box: HTMLElement, from: number, clientY: number): void => {
    fire(gripOf(box, from), 'dragstart');
    hover(box, clientY);
    release(box, clientY);
  };

  /** Before the target row's own midpoint, aimed at row `to`'s own top - the
   *  shape these three cases were written against, before the midpoint rule
   *  was added. */
  const drag = (box: HTMLElement, from: number, to: number): void => {
    dragAt(box, from, to * 48);
  };

  /* The resolver lives on the shared `document`, not a per-test container,
     so a bind() nothing ever unbinds would still be listening for a later
     test's own events - the leak an explicit `dragend` call works around in
     several cases below. Routing every `bind()` through here makes the
     unbind structural rather than a rule each new case has to remember. */
  const unbinds: Array<() => void> = [];
  afterEach(() => {
    while (unbinds.length) unbinds.pop()?.();
  });
  const bindDrag = (box: HTMLElement, handlers: DragHandlers): (() => void) => {
    const unbind = nativeDrag().bind(box, handlers);
    unbinds.push(unbind);
    return unbind;
  };

  it('reports where an entry was dropped', () => {
    const box = rows(5);
    const onDrop = vi.fn();
    bindDrag(box, { onDrop });
    drag(box, 4, 1);
    expect(onDrop).toHaveBeenCalledWith(4, 1);
  });

  it('reads as active only from a grip dragstart to its dragend', () => {
    const box = rows(3);
    const port = nativeDrag();
    unbinds.push(port.bind(box, { onDrop: vi.fn() }));
    expect(port.active()).toBe(false);
    fire(bodyOf(box, 0), 'dragstart');
    expect(port.active()).toBe(false);
    fire(gripOf(box, 0), 'dragstart');
    expect(port.active()).toBe(true);
    fire(gripOf(box, 0), 'dragend');
    expect(port.active()).toBe(false);
  });

  it('reads as inactive after a drop, and after an unbind in the middle of a drag', () => {
    const box = rows(3);
    const port = nativeDrag();
    const unbind = port.bind(box, { onDrop: vi.fn() });
    unbinds.push(unbind);
    dragAt(box, 0, 96);
    expect(port.active()).toBe(false);
    fire(gripOf(box, 0), 'dragstart');
    expect(port.active()).toBe(true);
    unbind();
    expect(port.active()).toBe(false);
  });

  it('never reads as active with no drag port, and follows the fake', () => {
    expect(noDrag().active()).toBe(false);
    const port = fakeDrag();
    expect(port.active()).toBe(false);
    port.live = true;
    expect(port.active()).toBe(true);
  });

  it('says nothing when an entry is dropped where it started', () => {
    const box = rows(3);
    const onDrop = vi.fn();
    bindDrag(box, { onDrop });
    drag(box, 1, 1);
    expect(onDrop).not.toHaveBeenCalled();
  });

  it('stops listening once unbound', () => {
    const box = rows(3);
    const onDrop = vi.fn();
    bindDrag(box, { onDrop })();
    drag(box, 0, 2);
    expect(onDrop).not.toHaveBeenCalled();
  });

  it('reports which row started dragging', () => {
    const box = rows(3);
    const onDrag = vi.fn();
    bindDrag(box, { onDrop: vi.fn(), onDrag });
    fire(gripOf(box, 2), 'dragstart');
    expect(onDrag).toHaveBeenCalledWith(2);
    /* Ends the drag: the resolver now lives on `document`, shared by every
       test in this file, so a dragstart left dangling here would still be
       bound for a later test's own stray dragover. */
    fire(box, 'dragend');
  });

  it('does not start a drag from anything but the grip', () => {
    /* As live (`git show 23c00a6^:app.js`): a row's thumbnail, note textarea and number inputs
       are all natively draggable content, but only the grip may start a
       reorder - see drag.ts, onStart. */
    const box = rows(3);
    const onDrag = vi.fn();
    bindDrag(box, { onDrop: vi.fn(), onDrag });
    fire(bodyOf(box, 1), 'dragstart');
    expect(onDrag).not.toHaveBeenCalled();
  });

  it('leaves a stray dragover alone when none of our rows is being dragged', () => {
    /* As live (`git show 23c00a6^:app.js`): a file from the desktop, or an image from another tab,
       must not paint a drop mark or suppress the browser's own drop. */
    const box = rows(3);
    const onOver = vi.fn();
    bindDrag(box, { onDrop: vi.fn(), onOver });
    const e = fire(box.children[0] as Element, 'dragover', { clientY: 5 });
    expect(onOver).not.toHaveBeenCalled();
    expect(e.defaultPrevented).toBe(false);
  });

  it("ends a drag at the grip's own dragend once its row has left the list", () => {
    const box = rows(3);
    const onEnd = vi.fn();
    bindDrag(box, { onDrop: vi.fn(), onEnd });
    const grip = gripOf(box, 1);
    fire(grip, 'dragstart');
    box.children[1]?.remove();
    fire(grip, 'dragend');
    expect(onEnd).toHaveBeenCalled();
    expect(enter(box, 92).defaultPrevented).toBe(false);
  });

  it('voids a drag whose row leaves mid-drag: marks clear, the release moves nothing and is refused', () => {
    const box = rows(3);
    const onDrop = vi.fn();
    const onOver = vi.fn();
    const onEnd = vi.fn();
    bindDrag(box, { onDrop, onOver, onEnd });
    fire(gripOf(box, 0), 'dragstart');
    hover(box, 140);
    expect(onOver).toHaveBeenLastCalledWith(2, 'after');

    box.children[0]?.remove();
    const over = hover(box, 140);
    expect(onOver).toHaveBeenLastCalledWith(-1, null);
    expect(onEnd).toHaveBeenCalled();
    expect(over.defaultPrevented).toBe(true);

    const drop = release(box, 140);
    expect(onDrop).not.toHaveBeenCalled();
    expect(drop.defaultPrevented).toBe(true);
  });

  it('a later dragstart outside any grip ends a stale drag', () => {
    const box = rows(3);
    bindDrag(box, { onDrop: vi.fn() });
    fire(gripOf(box, 0), 'dragstart');
    box.children[0]?.remove();
    fire(document.body, 'dragstart');
    expect(enter(document.body, 5).defaultPrevented).toBe(false);
  });

  it('leaves a stray drop alone when none of our rows is being dragged', () => {
    /* As live (`git show 23c00a6^:app.js`): the same guard as above, for the same reason. */
    const box = rows(3);
    const onDrop = vi.fn();
    bindDrag(box, { onDrop });
    const e = fire(box.children[0] as Element, 'drop', { clientY: 5 });
    expect(onDrop).not.toHaveBeenCalled();
    expect(e.defaultPrevented).toBe(false);
  });

  it('drops in the empty gap between two rows, where the browser used to refuse it', () => {
    /* The reported dead zone: `.rows { gap: 8px }` sits between every pair of
       rows, and clientY 92 lands inside it for this fixture - row 1 ends at
       88, row 2 starts at 96. */
    const box = rows(3);
    const onDrop = vi.fn();
    const onOver = vi.fn();
    bindDrag(box, { onDrop, onOver });
    fire(gripOf(box, 0), 'dragstart');
    const e = hover(box, 92);
    expect(e.defaultPrevented).toBe(true);
    expect(onOver).toHaveBeenLastCalledWith(1, 'after');
    release(box, 92);
    expect(onDrop).toHaveBeenCalledWith(0, 1);
  });

  it('a release above the first row moves the entry to position 0', () => {
    const box = rows(3);
    const onDrop = vi.fn();
    bindDrag(box, { onDrop });
    dragAt(box, 2, -4);
    expect(onDrop).toHaveBeenCalledWith(2, 0);
  });

  it('a release below the last row moves the entry to the end', () => {
    const box = rows(3);
    const onDrop = vi.fn();
    bindDrag(box, { onDrop });
    dragAt(box, 0, 140);
    expect(onDrop).toHaveBeenCalledWith(0, 2);
  });

  it('the drop zone reaches exactly one measured row gap past each end, and reports leaving it', () => {
    const box = rows(3);
    const onOver = vi.fn();
    bindDrag(box, { onDrop: vi.fn(), onOver });
    fire(gripOf(box, 1), 'dragstart');
    /* Every live `dragover` is cancelled; the effect says which side of the
       zone edge it fell on. */
    const effectAt = (clientY: number): string => {
      const dt = { dropEffect: '' };
      expect(fire(box, 'dragover', { clientY, dataTransfer: dt }).defaultPrevented).toBe(true);
      return dt.dropEffect;
    };

    expect(effectAt(-8)).toBe('move'); // one measured row gap above the first row
    expect(onOver).toHaveBeenLastCalledWith(0, 'before');

    expect(effectAt(-9)).toBe('none');
    expect(onOver).toHaveBeenLastCalledWith(-1, null);

    expect(effectAt(144)).toBe('move'); // one measured row gap below the last row
    expect(onOver).toHaveBeenLastCalledWith(2, 'after');

    expect(effectAt(145)).toBe('none');
    expect(onOver).toHaveBeenLastCalledWith(-1, null);

    fire(box, 'dragend'); // ends the drag; see the note on the same cleanup above
  });

  it('reports nothing for the gap directly above the dragged row, and a release there moves nothing', () => {
    const box = rows(4);
    const onDrop = vi.fn();
    const onOver = vi.fn();
    bindDrag(box, { onDrop, onOver });
    fire(gripOf(box, 1), 'dragstart');
    hover(box, 179); // a real gap first, so the no-op below is a reported change
    hover(box, 53); // the gap directly above the dragged row - already there
    expect(onOver).toHaveBeenLastCalledWith(-1, null);
    release(box, 53);
    expect(onDrop).not.toHaveBeenCalled();
  });

  it('reports nothing for the gap directly below the dragged row, and a release there moves nothing', () => {
    const box = rows(4);
    const onDrop = vi.fn();
    const onOver = vi.fn();
    bindDrag(box, { onDrop, onOver });
    fire(gripOf(box, 1), 'dragstart');
    hover(box, -4); // a real gap first, so the no-op below is a reported change
    hover(box, 83); // the gap directly below the dragged row - already there
    expect(onOver).toHaveBeenLastCalledWith(-1, null);
    release(box, 83);
    expect(onDrop).not.toHaveBeenCalled();
  });

  it('a dragend with no drop calls onEnd and never onDrop', () => {
    const box = rows(3);
    const onDrop = vi.fn();
    const onEnd = vi.fn();
    bindDrag(box, { onDrop, onEnd });
    fire(gripOf(box, 0), 'dragstart');
    hover(box, 92);
    fire(box, 'dragend');
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(onDrop).not.toHaveBeenCalled();
  });

  it('reports onOver once for two dragovers that resolve to the same gap', () => {
    const box = rows(3);
    const onOver = vi.fn();
    bindDrag(box, { onDrop: vi.fn(), onOver });
    fire(gripOf(box, 0), 'dragstart');
    hover(box, 92);
    hover(box, 95); // still the gap between row 1 and row 2
    expect(onOver).toHaveBeenCalledTimes(1);
    fire(box, 'dragend'); // ends the drag; see the note on the same cleanup above
  });

  it("adjusts the target index for the entry's own removal, both directions", () => {
    const box = rows(5);
    const onDrop = vi.fn();
    bindDrag(box, { onDrop });

    /* after, to < from: the entry leaving index 4 shifts everything below it
       up by one, so landing after row 1 is really index 2. */
    dragAt(box, 4, 1 * 48 + 35);
    expect(onDrop).toHaveBeenLastCalledWith(4, 2);

    /* after, to > from: nothing between `from` and the target moves. */
    dragAt(box, 1, 3 * 48 + 35);
    expect(onDrop).toHaveBeenLastCalledWith(1, 3);

    /* before, to > from: the entry leaving index 1 shifts the target up by
       one before it lands ahead of it. */
    dragAt(box, 1, 3 * 48 + 5);
    expect(onDrop).toHaveBeenLastCalledWith(1, 2);

    /* before, to < from: landing ahead of an earlier row needs no shift. */
    dragAt(box, 4, 1 * 48 + 5);
    expect(onDrop).toHaveBeenLastCalledWith(4, 1);
  });

  it('reports the drag ending, from a drop and from a plain dragend', () => {
    const box = rows(3);
    const onEnd = vi.fn();
    bindDrag(box, { onDrop: vi.fn(), onEnd });

    dragAt(box, 0, 1 * 48 + 35);
    expect(onEnd).toHaveBeenCalledTimes(1);

    fire(gripOf(box, 2), 'dragstart');
    fire(box, 'dragend');
    expect(onEnd).toHaveBeenCalledTimes(2);
  });

  it('stops driving the edge scroll once unbound', () => {
    const box = rows(3);
    const raf = vi.spyOn(window, 'requestAnimationFrame');
    const unbind = bindDrag(box, { onDrop: vi.fn() });
    fire(gripOf(box, 0), 'dragstart');
    unbind();
    raf.mockClear();
    fire(document, 'dragover', { clientY: 0 });
    expect(raf).not.toHaveBeenCalled();
    raf.mockRestore();
  });

  it('scrolls the page from the frame loop while the pointer sits in the edge band, and stops once it leaves', () => {
    /* The only test above this line that reaches the document `dragover`
       listener fires it after `unbind()`, which proves nothing about the loop
       itself - `step()`, `window.scrollBy` and the `speed && !frame` re-arm
       guard never ran in any test. This one drives a real frame by hand: the
       spy hands back the callback `requestAnimationFrame` was given, and
       invoking it is exactly what the browser would do a frame later. */
    const box = rows(3);
    let frameCb: FrameRequestCallback | undefined;
    const raf = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation((cb: FrameRequestCallback) => {
        frameCb = cb;
        return 1;
      });
    const scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation(() => undefined);
    const unbind = bindDrag(box, { onDrop: vi.fn() });

    fire(gripOf(box, 0), 'dragstart');
    fire(document, 'dragover', { clientY: 0 }); // the top edge, full speed
    expect(raf).toHaveBeenCalledTimes(1);

    frameCb?.(0);
    expect(scrollBy).toHaveBeenCalledWith(0, -22);
    expect(raf).toHaveBeenCalledTimes(2); // step() re-armed itself for the next frame

    /* A second dragover still in the band does not stack a second loop -
       `speed && !frame` only schedules once. */
    fire(document, 'dragover', { clientY: 0 });
    expect(raf).toHaveBeenCalledTimes(2);

    /* The pointer leaves the band; the frame already in flight still runs
       once more, finds `speed` zero, and stops re-arming itself. */
    fire(document, 'dragover', { clientY: window.innerHeight / 2 });
    frameCb?.(0);
    expect(scrollBy).toHaveBeenCalledTimes(1);
    expect(raf).toHaveBeenCalledTimes(2);

    unbind();
    raf.mockRestore();
    scrollBy.mockRestore();
  });

  it("prevents a dragenter inside the drop zone, on the document and on a row's own child", () => {
    /* This is defect 2 itself: an unprevented `dragenter` refuses the drop
       until the next `dragover` restores it (docs/specs/FEATURES.md,
       "Lists"). Fails today - only `dragover` is bound. */
    const box = rows(3);
    bindDrag(box, { onDrop: vi.fn() });
    fire(gripOf(box, 0), 'dragstart');
    expect(enter(box, 92).defaultPrevented).toBe(true);
    expect(fire(bodyOf(box, 1), 'dragenter', { clientY: 92 }).defaultPrevented).toBe(true);
    fire(box, 'dragend'); // ends the drag; see the note on the same cleanup above
  });

  it('refuses a dragenter and a dragover outside the drop zone', () => {
    const box = rows(3);
    bindDrag(box, { onDrop: vi.fn() });
    fire(gripOf(box, 1), 'dragstart');
    for (const type of ['dragenter', 'dragover']) {
      const dt = { dropEffect: '' };
      const e = fire(box, type, { clientY: -9, dataTransfer: dt }); // one past the measured zone
      expect(e.defaultPrevented).toBe(true);
      expect(dt.dropEffect).toBe('none');
    }
    fire(box, 'dragend'); // ends the drag; see the note on the same cleanup above
  });

  it('swallows a drop outside the drop zone without moving anything', () => {
    const box = rows(3);
    const onDrop = vi.fn();
    bindDrag(box, { onDrop });
    fire(gripOf(box, 1), 'dragstart');
    hover(box, -9);
    expect(fire(box, 'drop', { clientY: -9 }).defaultPrevented).toBe(true);
    expect(onDrop).not.toHaveBeenCalled();
  });

  it('leaves a stray dragenter alone when none of our rows is being dragged', () => {
    const box = rows(3);
    const onOver = vi.fn();
    bindDrag(box, { onDrop: vi.fn(), onOver });
    const e = enter(box, 5);
    expect(onOver).not.toHaveBeenCalled();
    expect(e.defaultPrevented).toBe(false);
  });

  it('stops preventing dragenter once the drag ends, and again once unbound', () => {
    const box = rows(3);
    const unbind = bindDrag(box, { onDrop: vi.fn() });

    fire(gripOf(box, 0), 'dragstart');
    expect(enter(box, 92).defaultPrevented).toBe(true);
    fire(box, 'dragend');
    expect(enter(box, 92).defaultPrevented).toBe(false);

    fire(gripOf(box, 0), 'dragstart');
    expect(enter(box, 92).defaultPrevented).toBe(true);
    unbind();
    expect(enter(box, 92).defaultPrevented).toBe(false);
  });

  describe('the edge-scroll speed, off a pointer position alone', () => {
    it("tops out at each edge's own band and stands still in the middle", () => {
      expect(edgeSpeed(0, 900)).toBe(-22);
      expect(edgeSpeed(60, 900)).toBe(-11);
      expect(edgeSpeed(899, 900)).toBe(22);
      expect(edgeSpeed(450, 900)).toBe(0);
    });
  });
});

describe('the whole outside world', () => {
  it('can be replaced in one line', () => {
    const env = fakeEnv();
    expect(env.storage.set('k', 'v')).toBe(true);
    expect(env.share.available()).toBe(true);
  });

  it('lets one port be swapped without the rest', () => {
    const env = fakeEnv({ storage: brokenStorage() });
    expect(env.storage.set('k', 'v')).toBe(false);
    expect(env.router.hash()).toBe('#/roll/std');
  });
});

describe('the address bar', () => {
  /* `pathRouter` takes its window rather than reaching for the global, which is
     the whole reason it can be checked here. */
  interface FakeHistory {
    length: number;
    pushState?: (s: unknown, t: string, u: string) => void;
    replaceState?: (s: unknown, t: string, u: string) => void;
    back?: () => void;
  }

  /** A window with only the parts pathRouter touches; `calls` records each history
      write as `push <url>` or `replace <url>`. */
  function fakeWin(at = '/roll/std', missing: { replaceState?: true; back?: true } = {}) {
    const calls: string[] = [];
    const listeners = new Map<string, Set<() => void>>();
    const history: FakeHistory = { length: 1 };
    const location = {
      hash: '',
      pathname: '/',
      search: '',
      href: '',
      origin: 'https://e.test'
    };
    const go = (url: string): void => {
      const u = new URL(url, location.origin + location.pathname);
      location.pathname = u.pathname;
      location.search = u.search;
      location.hash = u.hash;
      location.href = u.href;
    };
    go(at);
    const win = {
      location,
      history,
      addEventListener: (t: string, fn: () => void) => {
        const set = listeners.get(t) ?? new Set<() => void>();
        set.add(fn);
        listeners.set(t, set);
      },
      removeEventListener: (t: string, fn: () => void) => {
        listeners.get(t)?.delete(fn);
      },
      document
    };
    history.pushState = (_s, _t, u) => {
      calls.push('push ' + u);
      go(u);
    };
    if (!missing.replaceState) {
      history.replaceState = (_s, _t, u) => {
        calls.push('replace ' + u);
        go(u);
      };
    }
    if (!missing.back) {
      history.back = () => {
        calls.push('back');
      };
    }
    const fire = (t: string): void => {
      for (const fn of listeners.get(t) ?? []) fn();
    };
    return { win, history, calls, fire, listeners, go };
  }

  it('reads the route and the language from the path', () => {
    expect(pathRouter(fakeWin('/roll/std').win).hash()).toBe('#/roll/std');
    expect(pathRouter(fakeWin('/en/tables/eq_weapon').win).lang()).toBe('en');
    expect(pathRouter(fakeWin('/i/en/ci1').win).hash()).toBe('#/i/ci1');
    expect(pathRouter(fakeWin('/roll/std/').win).hash(), 'a trailing slash').toBe('#/roll/std');
  });

  it('lets an old fragment win, and ignores one that is not an address', () => {
    expect(pathRouter(fakeWin('/#/i/ci1').win).hash()).toBe('#/i/ci1');
    expect(pathRouter(fakeWin('/en/#/lists').win).lang()).toBe('en');
    expect(pathRouter(fakeWin('/roll/std#main').win).hash()).toBe('#/roll/std');
  });

  it('pushes the path form and tells the listeners at once', () => {
    const { win, calls } = fakeWin('/roll/std?as=gm1');
    const r = pathRouter(win);
    const seen: string[] = [];
    r.onChange((h) => seen.push(h));
    r.navigate('#/lists', 'en');
    expect(calls).toEqual(['push /en/lists?as=gm1']);
    expect(seen).toEqual(['#/lists']);
  });

  it('makes one history call for a step with a v, and drops the old v', () => {
    const { win, calls } = fakeWin('/i/cc1?v=old');
    pathRouter(win).navigate('#/i/ci1', 'ru', 'k3');
    expect(calls).toEqual(['push /i/ci1?v=k3']);
    pathRouter(win).navigate('#/lists', 'ru');
    expect(calls[1]).toBe('push /lists');
  });

  it('makes no step and tells nobody for the address already showing', () => {
    const { win, calls } = fakeWin('/roll/std?v=1');
    const r = pathRouter(win);
    const seen: string[] = [];
    r.onChange((h) => seen.push(h));
    r.navigate('#/roll/std', 'ru');
    expect(calls).toEqual([]);
    expect(seen).toEqual([]);
  });

  it('still tells the listeners when pushState throws', () => {
    /* WebKit throws past 100 history calls in a 30 s window. */
    const { win, history } = fakeWin();
    history.pushState = () => {
      throw new DOMException('rate limited', 'SecurityError');
    };
    const r = pathRouter(win);
    const seen: string[] = [];
    r.onChange((h) => seen.push(h));
    r.navigate('#/lists', 'ru');
    expect(seen).toEqual(['#/lists']);
    expect(win.location.pathname).toBe('/roll/std');
  });

  it('replaces in place, keeping, setting and dropping v, and the other parameters', () => {
    const { win, calls } = fakeWin('/i/ci1?as=gm1&v=k3');
    const r = pathRouter(win);
    r.replace('#/i/ci1', 'ru');
    r.replace('#/i/ci1', 'ru', 'z9');
    r.replace('#/tables/eq_weapon/f_tier-1', 'ru', null);
    expect(calls).toEqual([
      'replace /i/ci1?as=gm1&v=k3',
      'replace /i/ci1?as=gm1&v=z9',
      'replace /tables/eq_weapon/f_tier-1?as=gm1'
    ]);
  });

  it('drops an old fragment on the first replace', () => {
    const { win, calls } = fakeWin('/#/s/player-token-1');
    const r = pathRouter(win);
    r.replace(r.hash(), 'ru');
    expect(calls).toEqual(['replace /s/player-token-1']);
    expect(win.location.hash).toBe('');
  });

  it('keeps the address where replaceState is missing or throws', () => {
    const bare = fakeWin('/roll/std', { replaceState: true });
    pathRouter(bare.win).replace('#/lists', 'ru');
    expect(bare.win.location.pathname).toBe('/roll/std');

    const { win, history } = fakeWin();
    history.replaceState = () => {
      throw new DOMException('rate limited', 'SecurityError');
    };
    expect(() => {
      pathRouter(win).replace('#/lists', 'ru');
    }).not.toThrow();
    expect(win.location.pathname).toBe('/roll/std');
  });

  it('rewrites the address in place in another language, v kept', () => {
    const { win, calls } = fakeWin('/i/ci1?v=k3');
    pathRouter(win).relang('en');
    expect(calls).toEqual(['replace /i/en/ci1?v=k3']);
  });

  it('reports Back and a typed old address, once per step, and stops when told', () => {
    const { win, fire, listeners, go } = fakeWin();
    const seen: string[] = [];
    const off = pathRouter(win).onChange((h) => seen.push(h));

    go('/lists');
    fire('popstate');
    expect(seen).toEqual(['#/lists']);

    go('/lists#/i/ci1');
    fire('popstate');
    fire('hashchange');
    expect(seen, 'the hashchange after the popstate of one step').toEqual([
      '#/lists',
      '#/i/ci1'
    ]);

    go('/i/ci1#main');
    fire('hashchange');
    expect(seen, 'a fragment that is not an address').toHaveLength(2);

    off();
    go('/search');
    fire('popstate');
    expect(seen, 'a removed listener must not keep reporting').toHaveLength(2);
    expect(listeners.get('popstate')?.size).toBe(0);
    expect(listeners.get('hashchange')?.size).toBe(0);
  });

  it.each([
    ['/roll/std?v=1', 'replace /roll/std?v=1'],
    ['/en/roll/std?v=1', 'replace /en/roll/std?v=1']
  ])(
    'rewrites a typed old fragment of the route on screen at %s to its path, and tells nobody',
    (at, want) => {
      const { win, calls, fire, go } = fakeWin(at);
      const seen: string[] = [];
      pathRouter(win).onChange((h) => seen.push(h));
      go(at + '#/roll/std');
      fire('hashchange');
      expect(calls).toEqual([want]);
      expect(win.location.hash).toBe('');
      expect(seen).toEqual([]);

      go(win.location.pathname + '#main');
      fire('hashchange');
      expect(calls, 'a fragment that is not an address stays').toHaveLength(1);
      expect(win.location.hash).toBe('#main');
    }
  );

  describe('a link click', () => {
    function click(
      r: ReturnType<typeof pathRouter>,
      attrs: Readonly<Record<string, string>>,
      init: MouseEventInit = {},
      prevent = false
    ): { seen: string[]; prevented: boolean } {
      const seen: string[] = [];
      const off = r.onLink((h) => seen.push(h));
      const a = document.createElement('a');
      for (const [k, v] of Object.entries(attrs)) a.setAttribute(k, v);
      const span = document.createElement('span');
      a.append(span);
      document.body.append(a);
      if (prevent) {
        a.addEventListener('click', (e) => {
          e.preventDefault();
        });
      }
      const e = new MouseEvent('click', { bubbles: true, cancelable: true, ...init });
      span.dispatchEvent(e);
      off();
      a.remove();
      return { seen, prevented: e.defaultPrevented };
    }
    /* jsdom resolves a link against its own document URL, so the router is told
       that origin and path. */
    const here = (): ReturnType<typeof pathRouter> => {
      const { win } = fakeWin();
      win.location.origin = window.location.origin;
      win.location.pathname = window.location.pathname;
      return pathRouter(win);
    };

    it('takes a plain click on a route link', () => {
      expect(click(here(), { href: '/en/tables/eq_weapon' })).toEqual({
        seen: ['#/tables/eq_weapon'],
        prevented: true
      });
      expect(click(here(), { href: '/' }).seen).toEqual(['#/']);
    });

    it('passes everything else', () => {
      const r = here();
      const cases: [string, Record<string, string>, MouseEventInit, boolean][] = [
        ['already prevented, the skip link', { href: '/roll/std' }, {}, true],
        ['a fragment-only link', { href: '#main' }, {}, false],
        ['a modifier', { href: '/lists' }, { ctrlKey: true }, false],
        ['a middle click', { href: '/lists' }, { button: 1 }, false],
        ['a target', { href: '/lists', target: '_blank' }, {}, false],
        ['a download', { href: '/lists', download: '' }, {}, false],
        ['a static page', { href: '/pages/install.html' }, {}, false],
        ['another origin', { href: 'https://other.test/lists' }, {}, false]
      ];
      for (const [why, attrs, init, prevent] of cases) {
        const got = click(r, attrs, init, prevent);
        expect(got.seen, why).toEqual([]);
        if (!prevent) expect(got.prevented, why).toBe(false);
      }
    });

    it('listens to nothing without a document', () => {
      const { win } = fakeWin();
      const off = pathRouter({ ...win, document: undefined }).onLink(() => undefined);
      expect(() => {
        off();
      }).not.toThrow();
    });
  });

  it('knows whether there is anywhere to go back to', () => {
    const { win, history } = fakeWin();
    expect(pathRouter(win).canGoBack()).toBe(false);
    history.length = 3;
    expect(pathRouter(win).canGoBack()).toBe(true);
  });

  it('goes back, and does not throw where it cannot', () => {
    const { win, calls } = fakeWin();
    pathRouter(win).back();
    expect(calls).toEqual(['back']);

    const bare = fakeWin('/roll/std', { back: true });
    expect(() => {
      pathRouter(bare.win).back();
    }).not.toThrow();
  });

  it('names the app root as the base, whatever the page', () => {
    expect(pathRouter(fakeWin('/en/i/ci1?v=k3#x').win).base()).toBe('https://e.test/');
  });

  describe('a dialog layer', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    /* `fakeWin`'s `back` only records the call: the test fires the `popstate` itself. */
    function open(at = '/tables', missing: { back?: true } = {}) {
      const f = fakeWin(at, missing);
      const r = pathRouter(f.win);
      const seen: string[] = [];
      r.onChange((h) => seen.push(h));
      const pop = (url: string): void => {
        f.go(url);
        f.fire('popstate');
      };
      return { ...f, r, seen, pop };
    }

    it('holds one entry for all open dialogs', () => {
      const { r, calls } = open();
      r.layer(vi.fn());
      r.layer(vi.fn());
      expect(calls).toEqual(['push /tables']);
    });

    it('closes the last dialog on Back, keeps an entry for the rest and tells nobody', () => {
      const { r, calls, seen, pop } = open();
      const first = vi.fn();
      const second = vi.fn();
      r.layer(first);
      r.layer(second);
      pop('/tables');
      expect(second).toHaveBeenCalledOnce();
      expect(first).not.toHaveBeenCalled();
      vi.runAllTimers();
      expect(calls).toEqual(['push /tables', 'replace /tables', 'push /tables']);
      expect(seen).toEqual([]);
    });

    it('takes its own entry back when a dialog closes by itself', () => {
      const { r, calls, seen, pop } = open();
      r.layer(vi.fn())();
      vi.runAllTimers();
      expect(calls).toEqual(['push /tables', 'back']);
      pop('/tables');
      expect(calls).toEqual(['push /tables', 'back', 'replace /tables']);
      expect(seen).toEqual([]);
      /* The entry is gone, so the next dialog pushes again. */
      r.layer(vi.fn());
      expect(calls[3]).toBe('push /tables');
    });

    it('waits for its own back before it pushes for a new dialog', () => {
      const { r, calls, pop } = open();
      r.layer(vi.fn())();
      vi.runAllTimers();
      r.layer(vi.fn());
      expect(calls).toEqual(['push /tables', 'back']);
      pop('/tables');
      expect(calls.slice(2)).toEqual(['replace /tables', 'push /tables']);
    });

    it('keeps the entry when one dialog closes and another opens in one task', () => {
      const { r, calls } = open();
      const release = r.layer(vi.fn());
      release();
      r.layer(vi.fn());
      vi.runAllTimers();
      expect(calls).toEqual(['push /tables']);
    });

    it('keeps a filter written while the dialog was open', () => {
      const { r, calls, pop } = open();
      r.layer(vi.fn());
      r.replace('#/tables/eq_weapon/f_tier-1', 'ru');
      pop('/tables');
      expect(calls.at(-1)).toBe('replace /tables/eq_weapon/f_tier-1');
    });

    it('turns the dialog entry into the next page on a navigation', () => {
      const { r, calls } = open();
      const release = r.layer(vi.fn());
      r.navigate('#/lists', 'ru');
      release();
      vi.runAllTimers();
      expect(calls).toEqual(['push /tables', 'replace /lists']);
    });

    it('takes a Back to another address as a navigation', () => {
      const { r, seen, pop } = open();
      const close = vi.fn();
      r.layer(close);
      pop('/search');
      expect(close).not.toHaveBeenCalled();
      expect(seen).toEqual(['#/search']);
    });

    it('takes no entry back where the history cannot', () => {
      const { r, calls } = open('/tables', { back: true });
      r.layer(vi.fn())();
      vi.runAllTimers();
      r.layer(vi.fn());
      expect(calls).toEqual(['push /tables', 'push /tables']);
    });

    it('makes no back over a refused push', () => {
      const { r, calls, history } = open();
      history.pushState = () => {
        throw new DOMException('rate limited', 'SecurityError');
      };
      r.layer(vi.fn())();
      vi.runAllTimers();
      expect(calls).toEqual([]);
    });

    it('closes the last dialog first in the memory router and pops no entry', () => {
      const r = memoryRouter('#/tables');
      r.navigate('#/search');
      const first = vi.fn();
      const second = vi.fn();
      r.layer(first);
      r.layer(second)();
      r.back();
      expect(first).toHaveBeenCalledOnce();
      expect(second).not.toHaveBeenCalled();
      expect(r.stack).toEqual(['#/tables', '#/search']);
    });
  });
});

describe('the environment', () => {
  it('assembles a real one with every port present', () => {
    /* Seven ports, and a missing one is a crash on a page rather than here. */
    const env = browserEnv();
    for (const k of [
      'storage',
      'clipboard',
      'share',
      'router',
      'drag',
      'dialog',
      'pwa'
    ] as const) {
      expect(env[k], k).toBeDefined();
    }
  });

  it('rolls the same way every time unless a test says otherwise', () => {
    /* A roll that is a surprise in a test is a test that cannot assert what
       came up, so the default lands on the first row. */
    const env = fakeEnv();
    expect(env.random()).toBe(0);
  });

  it('lets a fake replace one port and keep the rest', () => {
    const env = fakeEnv({ storage: brokenStorage() });
    expect(env.storage.set('k', 'v')).toBe(false);
    expect(env.router.hash()).toBe('#/roll/std');
  });
});

describe('the dataset', () => {
  const loot = { items: { core_item: [] } };

  it('takes what data.js assigned', () => {
    expect(browserData(() => loot).load()).toBe(loot);
  });

  it('reports nothing rather than a broken catalog', () => {
    /* A deploy that serves data.js as HTML, or a folder missing the file: the
       app has to be able to say so, and a half-parsed object would instead show
       an empty catalog as though that were the truth. */
    const junk: unknown[] = [
      undefined,
      null,
      '',
      0,
      [],
      {},
      { items: null },
      '<!doctype html>'
    ];
    for (const [i, v] of junk.entries()) {
      expect(browserData(() => v).load(), `case ${String(i)}`).toBe(null);
    }
  });

  it('refuses a container whose tables are not tables', () => {
    expect(browserData(() => ({ items: { core_item: 'nope' } })).load()).toBe(null);
  });

  it('hands a test its own catalog', () => {
    expect(fakeData(loot).load()).toBe(loot);
  });

  it('tells an empty catalog apart from one that did not load', () => {
    /* An empty book is a book. A missing data.js is a page that has to say so. */
    expect(fakeData({ items: {} }).load()).toEqual({ items: {} });
    expect(noData().load()).toBe(null);
  });

  it('defaults to reading the real global, and finds nothing in a bare page', () => {
    /* jsdom has no data.js, so this is the missing case rather than a stub. */
    expect(browserData().load()).toBe(null);
    expect(browserData().cardVersion('w1')).toBeUndefined();
  });
});

describe("the record links' card versions", () => {
  const data = (map: unknown) =>
    browserData(
      () => null,
      () => map
    );

  it('answers the version the build wrote for a record', () => {
    expect(data({ w1: 'k3x9a1', w2: '0' }).cardVersion('w1')).toBe('k3x9a1');
    expect(data({ w1: 'k3x9a1', w2: '0' }).cardVersion('w2')).toBe('0');
  });

  it('answers nothing for a record the map lacks, an inherited key or a missing map', () => {
    expect(data({ w1: 'k3x9a1' }).cardVersion('w2')).toBeUndefined();
    expect(data({ w1: 'k3x9a1' }).cardVersion('toString')).toBeUndefined();
    expect(data(undefined).cardVersion('w1')).toBeUndefined();
  });

  it('answers nothing when the global is not a plain object', () => {
    for (const map of [null, 'w1', 7, ['k3x9a1']]) {
      expect(data(map).cardVersion('0'), String(map)).toBeUndefined();
    }
  });

  it('answers nothing for a value outside the shape the build writes', () => {
    for (const v of ['', 'K3X9A1', 'k3x9a1k3x', 'a?b', 7, null]) {
      expect(data({ w1: v }).cardVersion('w1'), String(v)).toBeUndefined();
    }
  });

  it('hands a test its own versions, and none without a catalog', () => {
    expect(fakeData({ items: {} }, { w1: 'k3x9a1' }).cardVersion('w1')).toBe('k3x9a1');
    expect(fakeData({ items: {} }).cardVersion('w1')).toBeUndefined();
    expect(noData().cardVersion('w1')).toBeUndefined();
  });
});

describe('the installable app', () => {
  const container = (register: (url: string) => Promise<unknown>) => ({
    register: vi.fn(register)
  });

  it('answers unsupported where the browser has no service worker container', async () => {
    expect(await registerWith(undefined)).toBe('unsupported');
  });

  it('registers the root worker with the scope /', async () => {
    const sw = container(() => Promise.resolve({}));
    expect(await registerWith(sw)).toBe('registered');
    expect(sw.register).toHaveBeenCalledWith('/sw.js', { scope: '/' });
  });

  it('answers failed when the browser refuses the worker', async () => {
    const sw = container(() => Promise.reject(new Error('refused')));
    expect(await registerWith(sw)).toBe('failed');
  });

  it('registers nothing under jsdom and is not the installed app there', async () => {
    const pwa = browserPwa();
    expect(await pwa.register()).toBe('unsupported');
    expect(pwa.standalone()).toBe(false);
  });

  it('reports the standalone display mode and the iOS flag', () => {
    /* jsdom has no matchMedia at all; the port guards for that too. */
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: q === '(display-mode: standalone)'
    }));
    expect(browserPwa().standalone()).toBe(true);
    vi.stubGlobal('matchMedia', undefined);
    Object.defineProperty(navigator, 'standalone', { value: true, configurable: true });
    try {
      expect(browserPwa().standalone()).toBe(true);
    } finally {
      Reflect.deleteProperty(navigator, 'standalone');
      vi.unstubAllGlobals();
    }
  });

  it('has a fake that answers what it is told and counts registrations', async () => {
    const pwa = fakePwa({ standalone: true, result: 'failed' });
    expect(pwa.standalone()).toBe(true);
    expect(await pwa.register()).toBe('failed');
    expect(await pwa.register()).toBe('failed');
    expect(pwa.registrations).toBe(2);
    expect(fakePwa().standalone()).toBe(false);
    expect(await fakePwa().register()).toBe('registered');
  });

  const storage = (persisted: () => Promise<boolean>, persist: () => Promise<boolean>) => ({
    persisted: vi.fn(persisted),
    persist: vi.fn(persist)
  });

  it('skips the storage request where the browser has no storage manager', async () => {
    expect(await persistWith(undefined, true)).toBe('skipped');
  });

  it('never asks for persistent storage outside the installed app', async () => {
    const sm = storage(
      () => Promise.resolve(false),
      () => Promise.resolve(true)
    );
    expect(await persistWith(sm, false)).toBe('skipped');
    expect(sm.persisted).not.toHaveBeenCalled();
    expect(sm.persist).not.toHaveBeenCalled();
  });

  it('does not ask again when the storage is already persisted', async () => {
    const sm = storage(
      () => Promise.resolve(true),
      () => Promise.resolve(false)
    );
    expect(await persistWith(sm, true)).toBe('persisted');
    expect(sm.persist).not.toHaveBeenCalled();
  });

  it('asks once in the installed app and reports the answer', async () => {
    const granted = storage(
      () => Promise.resolve(false),
      () => Promise.resolve(true)
    );
    expect(await persistWith(granted, true)).toBe('persisted');
    expect(granted.persist).toHaveBeenCalledTimes(1);
    const refused = storage(
      () => Promise.resolve(false),
      () => Promise.resolve(false)
    );
    expect(await persistWith(refused, true)).toBe('denied');
  });

  it('answers denied when the storage manager rejects', async () => {
    const sm = storage(
      () => Promise.reject(new Error('refused')),
      () => Promise.resolve(true)
    );
    expect(await persistWith(sm, true)).toBe('denied');
    expect(sm.persist).not.toHaveBeenCalled();
  });

  it('skips the storage request under jsdom, which is not the installed app', async () => {
    expect(await browserPwa().persist()).toBe('skipped');
  });

  it('asks the browser storage manager when the page runs as the installed app', async () => {
    /* jsdom has neither matchMedia nor navigator.storage; both are stubbed. */
    const sm = storage(
      () => Promise.resolve(false),
      () => Promise.resolve(true)
    );
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: q === '(display-mode: standalone)'
    }));
    Object.defineProperty(navigator, 'storage', { value: sm, configurable: true });
    try {
      expect(await browserPwa().persist()).toBe('persisted');
      expect(sm.persist).toHaveBeenCalledTimes(1);
    } finally {
      Reflect.deleteProperty(navigator, 'storage');
      vi.unstubAllGlobals();
    }
  });

  it('has a fake storage request that answers what it is told', async () => {
    expect(await fakePwa({ persistence: 'denied' }).persist()).toBe('denied');
    expect(await fakePwa().persist()).toBe('skipped');
  });
});

describe('the motion port', () => {
  it('reads the reduced-motion preference, and answers no without matchMedia', () => {
    try {
      vi.stubGlobal('matchMedia', (q: string) => ({
        matches: q === '(prefers-reduced-motion: reduce)'
      }));
      expect(browserMotion().reduced()).toBe(true);
      vi.stubGlobal('matchMedia', () => ({ matches: false }));
      expect(browserMotion().reduced()).toBe(false);
      vi.stubGlobal('matchMedia', undefined);
      expect(browserMotion().reduced()).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('has a fake that answers what it is told', () => {
    expect(fakeMotion(true).reduced()).toBe(true);
    expect(fakeMotion().reduced()).toBe(false);
  });
});

describe('the fonts port', () => {
  const stubFonts = (fonts: unknown): void => {
    Object.defineProperty(document, 'fonts', { configurable: true, value: fonts });
  };
  afterEach(() => {
    Reflect.deleteProperty(document, 'fonts');
  });

  it('answers true after a face that was loading, and false when none was', async () => {
    let settle: () => void = () => {};
    const ready = new Promise<void>((r) => {
      settle = r;
    });
    stubFonts({ status: 'loading', ready });
    let answer: boolean | undefined;
    void browserFonts()
      .settled()
      .then((a) => {
        answer = a;
      });
    await Promise.resolve();
    expect(answer).toBeUndefined();
    settle();
    await ready;
    await Promise.resolve();
    expect(answer).toBe(true);

    stubFonts({ status: 'loaded', ready: Promise.resolve() });
    expect(await browserFonts().settled()).toBe(false);
  });

  it('answers false at once where the document has no font set (jsdom)', async () => {
    expect('fonts' in document).toBe(false);
    expect(await browserFonts().settled()).toBe(false);
  });

  it('has a fake that answers at once, or holds until released', async () => {
    expect(await fakeFonts().settled()).toBe(false);
    const held = fakeFonts(true);
    const first = held.settled();
    const second = held.settled();
    held.release(true);
    expect(await Promise.all([first, second])).toEqual([true, true]);
    expect(fakeEnv().fonts).toBeDefined();
    expect(await fakeEnv().fonts.settled()).toBe(false);
  });
});

describe('the page going out of sight', () => {
  const pageWin = (state: 'visible' | 'hidden' = 'visible') => {
    const doc = new EventTarget() as EventTarget & { visibilityState: string };
    doc.visibilityState = state;
    const win = new EventTarget() as EventTarget & { document: typeof doc };
    win.document = doc;
    return { win, doc };
  };

  it('fires on visibilitychange to hidden and on pagehide, not on visibilitychange to visible', () => {
    const { win, doc } = pageWin();
    const fn = vi.fn();
    browserPage(win as unknown as Parameters<typeof browserPage>[0]).onHidden(fn);
    doc.dispatchEvent(new Event('visibilitychange'));
    expect(fn).not.toHaveBeenCalled();
    doc.visibilityState = 'hidden';
    doc.dispatchEvent(new Event('visibilitychange'));
    expect(fn).toHaveBeenCalledOnce();
    win.dispatchEvent(new Event('pagehide'));
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('removes both listeners on unsubscribe', () => {
    const { win, doc } = pageWin('hidden');
    const fn = vi.fn();
    const off = browserPage(win as unknown as Parameters<typeof browserPage>[0]).onHidden(fn);
    off();
    doc.dispatchEvent(new Event('visibilitychange'));
    win.dispatchEvent(new Event('pagehide'));
    expect(fn).not.toHaveBeenCalled();
  });

  it('listens to the real window by default', () => {
    const fn = vi.fn();
    const off = browserPage().onHidden(fn);
    window.dispatchEvent(new Event('pagehide'));
    off();
    window.dispatchEvent(new Event('pagehide'));
    expect(fn).toHaveBeenCalledOnce();
  });

  it('has a fake that a test hides', () => {
    const page = fakePage();
    const fn = vi.fn();
    const off = page.onHidden(fn);
    page.fireHidden();
    off();
    page.fireHidden();
    expect(fn).toHaveBeenCalledOnce();
  });

  it('answers whether the page is in sight from the document', () => {
    const { win, doc } = pageWin();
    const page = browserPage(win as unknown as Parameters<typeof browserPage>[0]);
    expect(page.visible()).toBe(true);
    doc.visibilityState = 'hidden';
    expect(page.visible()).toBe(false);
  });

  it('has a fake that is in sight until hidden and again once shown', () => {
    const page = fakePage();
    expect(page.visible()).toBe(true);
    page.fireHidden();
    expect(page.visible()).toBe(false);
    page.fireShown();
    expect(page.visible()).toBe(true);
  });

  it('asks before an unload only while the check answers true, and stops on removal', () => {
    /* A window that keeps its listeners: jsdom's own `returnValue` is the legacy boolean. */
    const handlers: ((e: unknown) => void)[] = [];
    const win = {
      document: pageWin().doc,
      addEventListener: (_type: string, h: (e: unknown) => void) => handlers.push(h),
      removeEventListener: (_type: string, h: (e: unknown) => void) => {
        handlers.splice(handlers.indexOf(h), 1);
      }
    };
    let dirty = false;
    const off = browserPage(win as unknown as Parameters<typeof browserPage>[0]).guardUnload(
      () => dirty
    );
    const send = () => {
      const e = { preventDefault: vi.fn(), returnValue: 'untouched' };
      for (const h of handlers) h(e);
      return e;
    };
    const clean = send();
    expect(clean.preventDefault).not.toHaveBeenCalled();
    expect(clean.returnValue).toBe('untouched');
    dirty = true;
    const asked = send();
    expect(asked.preventDefault).toHaveBeenCalledOnce();
    expect(asked.returnValue).toBe('');
    off();
    expect(handlers).toEqual([]);
  });

  it('calls back when the connection returns, until the unsubscribe', () => {
    const fn = vi.fn();
    const off = browserPage().onOnline(fn);
    window.dispatchEvent(new Event('online'));
    off();
    window.dispatchEvent(new Event('online'));
    expect(fn).toHaveBeenCalledOnce();

    const page = fakePage();
    const fake = vi.fn();
    const offFake = page.onOnline(fake);
    page.fireOnline();
    offFake();
    page.fireOnline();
    expect(fake).toHaveBeenCalledOnce();
  });

  it('has a fake that answers whether an unload would ask', () => {
    const page = fakePage();
    expect(page.unloadAsks()).toBe(false);
    let dirty = true;
    const off = page.guardUnload(() => dirty);
    expect(page.unloadAsks()).toBe(true);
    dirty = false;
    expect(page.unloadAsks()).toBe(false);
    dirty = true;
    off();
    expect(page.unloadAsks()).toBe(false);
  });

  it('says whether another page frames this one, a cross-origin parent included', () => {
    /* framed() reads only `top` and `self`. */
    const at = (w: object) =>
      browserPage(
        Object.assign(w, { document: pageWin().doc }) as unknown as Parameters<
          typeof browserPage
        >[0]
      );
    const self = {};
    expect(at({ top: self, self }).framed()).toBe(false);
    expect(at({ top: {}, self }).framed()).toBe(true);
    expect(
      at({
        get top(): never {
          throw new Error('SecurityError');
        },
        self
      }).framed()
    ).toBe(true);
    expect(browserPage().framed()).toBe(false);
    expect(fakePage().framed()).toBe(false);
    expect(fakePage({ framed: true }).framed()).toBe(true);
  });

  it('reloads through the window and reads the connection from the navigator', () => {
    const reload = vi.fn();
    const navigator = { onLine: true };
    const page = browserPage({
      document: pageWin().doc,
      location: { reload },
      navigator
    } as unknown as Parameters<typeof browserPage>[0]);
    page.reload();
    expect(reload).toHaveBeenCalledOnce();
    expect(page.online()).toBe(true);
    navigator.onLine = false;
    expect(page.online()).toBe(false);
  });

  /* jsdom loads no stylesheet, so the tests fire the events. */
  const styleLink = (href: string): HTMLLinkElement => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    document.head.append(link);
    return link;
  };
  const styleLinks = () => [...document.head.querySelectorAll('link[rel="stylesheet"]')];

  it('loads a failed stylesheet again, and rejects when it fails again', async () => {
    const page = browserPage();
    expect(page.lostStyles()).toBeNull();
    expect(fakePage().lostStyles()).toBeNull();
    const lost = styleLink('/assets/ListsPage-1.css');
    lost.dispatchEvent(new Event('error'));
    const failed = page.lostStyles();
    styleLinks()[1]!.dispatchEvent(new Event('error'));
    await expect(failed).rejects.toThrow('ListsPage-1.css');
    expect(styleLinks()).toEqual([lost]);
    const again = page.lostStyles();
    const spare = styleLinks()[1]!;
    spare.dispatchEvent(new Event('load'));
    await again;
    expect(styleLinks()).toEqual([spare]);
    expect(page.lostStyles()).toBeNull();
    spare.remove();
  });

  it('keeps one copy when two calls load a failed stylesheet at once', async () => {
    const page = browserPage();
    styleLink('/assets/ListsPage-1.css').dispatchEvent(new Event('error'));
    const both = [page.lostStyles(), page.lostStyles()];
    const copies = styleLinks().slice(1);
    expect(copies).toHaveLength(2);
    for (const copy of copies) copy.dispatchEvent(new Event('load'));
    for (const one of both) await one;
    expect(styleLinks()).toEqual([copies[0]]);
    copies[0]!.remove();
  });

  it('reloads no stylesheet that is foreign, disabled, in flight or gone', () => {
    const page = browserPage();
    const foreign = styleLink('https://extension.invalid/assets/page.css');
    foreign.dispatchEvent(new Event('error'));
    const own = styleLink('/extension/page.css');
    own.dispatchEvent(new Event('error'));
    const disabled = styleLink('/assets/ListsPage-1.css');
    disabled.setAttribute('disabled', '');
    const flying = styleLink('/assets/PrintPage-1.css');
    const gone = styleLink('/assets/ListPage-1.css');
    gone.dispatchEvent(new Event('error'));
    gone.remove();
    expect(page.lostStyles()).toBeNull();
    const links = [foreign, own, disabled, flying];
    expect(styleLinks()).toEqual(links);
    for (const link of links) link.remove();
  });

  it('has a fake that counts reloads and drops and returns the connection', () => {
    const page = fakePage();
    expect(page.reloads()).toBe(0);
    page.reload();
    expect(page.reloads()).toBe(1);
    expect(page.online()).toBe(true);
    page.fireOffline();
    expect(page.online()).toBe(false);
    const fn = vi.fn(() => {
      expect(page.online()).toBe(true);
    });
    page.onOnline(fn);
    page.fireOnline();
    expect(fn).toHaveBeenCalledOnce();
  });
});

describe('the clock', () => {
  it('reads the browser time, or a fixed one', () => {
    vi.useFakeTimers({ now: Date.UTC(2026, 9, 3) });
    try {
      expect(browserClock().now()).toBe(Date.UTC(2026, 9, 3));
    } finally {
      vi.useRealTimers();
    }
    expect(fixedClock(5).now()).toBe(5);
    expect(fakeEnv().clock.now()).toBe(TEST_NOW);
    expect(new Date(TEST_NOW).toISOString()).toBe('2026-10-01T12:00:00.000Z');
  });

  it('reads the fixed moment', () => {
    expect(queryClock('?as=gm1', 1).now()).toBe(1);
    expect(queryClock('', 2).now()).toBe(2);
  });

  it('holds the toasts only with ?toasts=held', () => {
    expect(queryClock('?toasts=held', 2).holdsToasts?.()).toBe(true);
    expect(queryClock('?as=gm1&toasts=held', 2).now()).toBe(2);
    expect(queryClock('?toasts=yes', 2).holdsToasts?.()).toBeUndefined();
    expect('holdsToasts' in browserClock()).toBe(false);
  });
});

describe('the scroll port', () => {
  /* jsdom scrolls nothing: the offset and the page's height are stubbed. */
  const page = (y: number, scrollHeight: number): void => {
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(y);
    vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(scrollHeight);
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(640);
  };

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('clamps an overscroll bounce to the edges', () => {
    page(-40, 2640);
    expect(browserScroll().y()).toBe(0);
    page(2060, 2640);
    expect(browserScroll().y()).toBe(2000);
    page(700, 2640);
    expect(browserScroll().y()).toBe(700);
  });

  it('reads no negative furthest offset on a page shorter than the window', () => {
    page(0, 300);
    expect(browserScroll().max()).toBe(0);
  });

  it('calls a listener once per frame and stops at the unsubscribe', () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb));
    vi.stubGlobal('cancelAnimationFrame', () => undefined);
    const fn = vi.fn();
    const stop = browserScroll().onscroll(fn);
    window.dispatchEvent(new Event('scroll'));
    window.dispatchEvent(new Event('scroll'));
    expect(frames).toHaveLength(1);
    frames[0]?.(0);
    expect(fn).toHaveBeenCalledTimes(1);
    stop();
    window.dispatchEvent(new Event('scroll'));
    expect(frames).toHaveLength(1);
  });

  it('scrolls an element with its options and stays busy until the page goes quiet', () => {
    vi.useFakeTimers();
    const port = browserScroll();
    const el = document.createElement('div');
    const moved = vi.fn();
    el.scrollIntoView = moved;
    expect(port.busy()).toBe(false);
    port.into(el, { block: 'start' });
    expect(moved).toHaveBeenCalledWith({ block: 'start' });
    expect(port.busy()).toBe(true);
    vi.advanceTimersByTime(100);
    window.dispatchEvent(new Event('scroll'));
    vi.advanceTimersByTime(149);
    expect(port.busy()).toBe(true);
    vi.advanceTimersByTime(1);
    expect(port.busy()).toBe(false);
  });

  it('ends a settling that never goes quiet at the cap', () => {
    vi.useFakeTimers();
    const port = browserScroll();
    port.settle();
    for (let t = 0; t < 1900; t += 100) {
      vi.advanceTimersByTime(100);
      window.dispatchEvent(new Event('scroll'));
    }
    expect(port.busy()).toBe(true);
    vi.advanceTimersByTime(100);
    expect(port.busy()).toBe(false);
  });

  it('restarts the cap on a second settling', () => {
    vi.useFakeTimers();
    const port = browserScroll();
    port.settle();
    vi.advanceTimersByTime(100);
    port.settle();
    vi.advanceTimersByTime(149);
    expect(port.busy()).toBe(true);
    vi.advanceTimersByTime(1);
    expect(port.busy()).toBe(false);
  });

  it('scrolls to the top at once and settles', () => {
    vi.useFakeTimers();
    const to = vi.fn();
    vi.stubGlobal('scrollTo', to);
    try {
      const port = browserScroll();
      port.top();
      expect(to).toHaveBeenCalledWith({ top: 0, behavior: 'instant' });
      expect(port.busy()).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('has a fake that moves when told, holds until quiet and lets a listener go', () => {
    const port = fakeScroll();
    const fn = vi.fn();
    const stop = port.onscroll(fn);
    port.to(300, 900);
    expect([port.y(), port.max()]).toEqual([300, 900]);
    port.to(310);
    expect(port.max()).toBe(900);
    expect(fn).toHaveBeenCalledTimes(2);
    stop();
    port.to(0);
    expect(fn).toHaveBeenCalledTimes(2);
    port.settle();
    expect(port.busy()).toBe(true);
    port.quiet();
    expect(port.busy()).toBe(false);
    const el = document.createElement('div');
    const moved = vi.fn();
    el.scrollIntoView = moved;
    port.into(el, { block: 'start' });
    expect(moved).toHaveBeenCalledWith({ block: 'start' });
    expect(port.busy()).toBe(true);
    port.to(500);
    port.quiet();
    port.top();
    expect([port.y(), port.busy()]).toEqual([0, true]);
  });
});

describe('the viewport port', () => {
  it('reads the band, the large step and the short window from four queries and follows them', () => {
    const state = { narrow: true, wide: false, large: false, short: false };
    const listeners: (() => void)[] = [];
    try {
      vi.stubGlobal('matchMedia', (q: string) => ({
        get matches() {
          if (q === '(min-width: 1440px)') return state.large;
          if (q === '(max-height: 480px)') return state.short;
          return q === '(max-width: 760px)' ? state.narrow : state.wide;
        },
        addEventListener: (_: string, cb: () => void) => listeners.push(cb),
        removeEventListener: (_: string, cb: () => void) =>
          listeners.splice(listeners.indexOf(cb), 1)
      }));
      const port = browserViewport();
      expect(port.band()).toBe('narrow');
      const seen: string[] = [];
      const stop = port.onchange((b) => seen.push(b));
      state.narrow = false;
      listeners[0]?.();
      state.wide = true;
      listeners[1]?.();
      expect(seen).toEqual(['mid', 'wide']);
      expect(port.large()).toBe(false);
      state.large = true;
      listeners[2]?.();
      expect(port.large()).toBe(true);
      expect(port.short()).toBe(false);
      state.short = true;
      listeners[3]?.();
      expect(port.short()).toBe(true);
      expect(seen).toEqual(['mid', 'wide', 'wide', 'wide']);
      stop();
      expect(listeners).toHaveLength(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('answers wide without matchMedia', () => {
    try {
      vi.stubGlobal('matchMedia', undefined);
      expect(browserViewport().band()).toBe('wide');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('has a fake that moves when told and tells its listeners', () => {
    const port = fakeViewport('narrow');
    const seen: string[] = [];
    const stop = port.onchange((b) => seen.push(b));
    port.set('mid', true, true);
    expect([port.large(), port.short()]).toEqual([true, true]);
    stop();
    port.set('wide');
    expect([port.large(), port.short()]).toEqual([true, true]);
    expect(port.band()).toBe('wide');
    expect(seen).toEqual(['mid']);
  });
});
