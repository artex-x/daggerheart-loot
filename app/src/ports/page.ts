/* The page going out of sight. `pagehide` is listened to beside
 * `visibilitychange`: on a navigation or a close it fires before the
 * document turns hidden (the HTML unload steps), and a mobile browser may
 * discard a hidden tab with no further event. `beforeunload` asks before a
 * page with unsaved edits closes. */

import type { PagePort } from './types.js';

type PageWindow = Pick<Window, 'addEventListener' | 'removeEventListener'> & {
  top?: unknown;
  self?: unknown;
  document: Pick<Document, 'visibilityState' | 'addEventListener' | 'removeEventListener'>;
  location: Pick<Location, 'reload' | 'origin'>;
  navigator: Pick<Navigator, 'onLine'>;
};

export function browserPage(win: PageWindow = window): PagePort {
  /* The app's own stylesheets that failed. Only the `error` event tells one from a link that
     is in flight, disabled, or a browser extension's. */
  const failed = new Set<HTMLLinkElement>();
  win.document.addEventListener(
    'error',
    (e) => {
      const link = e.target;
      if (
        link instanceof HTMLLinkElement &&
        link.rel === 'stylesheet' &&
        link.href.startsWith(win.location.origin + '/assets/')
      ) {
        failed.add(link);
      }
    },
    true
  );
  return {
    onHidden(fn) {
      const onVisibility = (): void => {
        if (win.document.visibilityState === 'hidden') fn();
      };
      const onPageHide = (): void => {
        fn();
      };
      win.document.addEventListener('visibilitychange', onVisibility);
      win.addEventListener('pagehide', onPageHide);
      return () => {
        win.document.removeEventListener('visibilitychange', onVisibility);
        win.removeEventListener('pagehide', onPageHide);
      };
    },
    guardUnload(dirty) {
      const onBeforeUnload = (e: BeforeUnloadEvent): void => {
        if (!dirty()) return;
        e.preventDefault();
        /* Deprecated, yet what Safari before 17 and old Chromium read to show the prompt. */
        // eslint-disable-next-line @typescript-eslint/no-deprecated
        e.returnValue = '';
      };
      win.addEventListener('beforeunload', onBeforeUnload);
      return () => {
        win.removeEventListener('beforeunload', onBeforeUnload);
      };
    },
    onOnline(fn) {
      const onOnline = (): void => {
        fn();
      };
      win.addEventListener('online', onOnline);
      return () => {
        win.removeEventListener('online', onOnline);
      };
    },
    visible() {
      return win.document.visibilityState === 'visible';
    },
    framed() {
      /* A cross-origin parent throws on any read but the identity check. */
      try {
        return win.top !== win.self;
      } catch {
        return true;
      }
    },
    reload() {
      win.location.reload();
    },
    online() {
      return win.navigator.onLine;
    },
    lostStyles() {
      const lost = [...failed].filter((link) => link.isConnected);
      if (!lost.length) return null;
      return Promise.all(
        lost.map(
          (link) =>
            new Promise<void>((resolve, reject) => {
              const again = link.cloneNode() as HTMLLinkElement;
              again.onload = () => {
                /* Two calls at once make two copies: the first to load stays. */
                (failed.delete(link) ? link : again).remove();
                resolve();
              };
              again.onerror = () => {
                failed.delete(again);
                again.remove();
                reject(new Error('The stylesheet did not load: ' + link.href));
              };
              link.after(again);
            })
        )
      );
    }
  };
}

/** A page a test hides with `fireHidden()` and shows again with `fireShown()`, framed by
 *  another page with `framed`; `fireOffline()` drops the connection and `fireOnline()`
 *  reports it back; `reloads()` counts the reloads; `unloadAsks()` answers whether a
 *  close would ask now. The app's shown-again signal is the storage port's, so a test
 *  fires both. */
export function fakePage({ framed = false }: { framed?: boolean } = {}): PagePort & {
  fireHidden(): void;
  fireShown(): void;
  fireOffline(): void;
  fireOnline(): void;
  reloads(): number;
  unloadAsks(): boolean;
} {
  const listeners = new Set<() => void>();
  const onlineFns = new Set<() => void>();
  const guards = new Set<() => boolean>();
  let shown = true;
  let connected = true;
  let reloaded = 0;
  return {
    framed: () => framed,
    onOnline(fn) {
      onlineFns.add(fn);
      return () => {
        onlineFns.delete(fn);
      };
    },
    online: () => connected,
    lostStyles: () => null,
    fireOffline() {
      connected = false;
    },
    fireOnline() {
      connected = true;
      for (const fn of [...onlineFns]) fn();
    },
    reload() {
      reloaded++;
    },
    reloads: () => reloaded,
    onHidden(fn) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    fireHidden() {
      shown = false;
      for (const fn of [...listeners]) fn();
    },
    fireShown() {
      shown = true;
    },
    visible() {
      return shown;
    },
    guardUnload(dirty) {
      guards.add(dirty);
      return () => {
        guards.delete(dirty);
      };
    },
    unloadAsks() {
      return [...guards].some((g) => g());
    }
  };
}
