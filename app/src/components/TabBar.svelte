<script lang="ts">
  /* The jobs (docs/specs/ROUTES.md, "Sections"): in the header from 761 px, the bar at
   * the window's bottom up to 760 px. «Бросок» opens the last roll section of this tab
   * (`AppState.rollHash`); the roll sections' own row is `ModeRow.svelte`. The class stays
   * `tabs`: the browser suites read `nav.tabs`.
   *
   * Real links, not buttons: middle-click, copy-link and open-in-new-tab all
   * work for free, and the address is the state. */
  import Icon from './Icon.svelte';
  import { watchBarHeight } from './barHeight.js';
  import { HOMEBREW_HASH } from '../lib/hash.js';
  import { jobOf, type Job } from '../lib/nav.js';
  import type { Dict } from '../lib/dict.js';
  import type { IconName } from '../lib/icons.js';
  import type { AppState } from '../state/app.svelte.js';

  interface Props {
    app: AppState;
    /** The bar at the window's bottom. */
    bar?: boolean;
    /** The bar left with the header in a short window. */
    away?: boolean;
  }

  const { app, bar = false, away = false }: Props = $props();

  let nav = $state<HTMLElement | undefined>(undefined);
  $effect(() => (bar && nav ? watchBarHeight(nav, '--nav-h') : undefined));

  const lit = $derived(jobOf(app.route));
  /* The owner's new purchase requests, on «Списки». */
  const unread = $derived(app.ownerRequests?.unreadCount(app.now) ?? 0);

  /* A build with no sign-in has no lists (docs/specs/ROUTES.md). «Хоумбрю» needs a session;
     `undefined` counts as one, because only a stored session is waited for, so the row does
     not change its columns when that session arrives. */
  const jobs = $derived.by(() => {
    const all: [Job, IconName, keyof Dict, string][] = [
      ['roll', 'die', 'jobRoll', app.rollHash],
      ['tables', 'table', 'tables', '#/tables'],
      ['search', 'search', 'search', '#/search'],
      ['lists', 'listBullet', 'menuLists', '#/lists'],
      ['homebrew', 'build', 'srcHomebrew', HOMEBREW_HASH]
    ];
    return all.slice(0, !app.env.cloud ? 3 : app.user === null ? 4 : 5);
  });
</script>

<nav
  class="tabs"
  class:bar
  class:away
  class:five={jobs.length === 5}
  aria-label={app.t.sectionsLabel}
  bind:this={nav}
>
  {#each jobs as [job, icon, key, hash] (job)}
    <a
      href={app.href(hash)}
      data-job={job}
      class:on={job === lit}
      aria-current={job === lit ? 'page' : undefined}
      ><Icon name={icon} />{app.t[key]}{#if job === 'lists' && unread > 0}<span
          class="n"
          aria-hidden="true">{unread > 99 ? '99+' : unread}</span
        ><span class="vh">, {app.t.jobListsNew.replace('%n', String(unread))}</span>{/if}</a
    >
  {/each}
</nav>

<style>
  /* off `.tabs` in style.css: one row in the header. */
  .tabs {
    display: flex;
    gap: 4px;
  }

  a {
    position: relative;
    flex: none;
    text-decoration: none;
    color: var(--muted);
    padding: 9px 13px 10px;
    border-bottom: 2px solid transparent;
    font-size: var(--t-small);
    font-weight: 560;
    white-space: nowrap;
    transition: 0.15s;
    display: flex;
    align-items: center;
    gap: 7px;
  }

  /* Four jobs beside the brand and «Войти» in RU need 32 px less at 761 px. */
  @media (min-width: 761px) and (max-width: 899px) {
    .tabs {
      gap: 0;
    }

    a {
      padding-inline: 8px;
      gap: 5px;
    }
  }

  /* Five jobs need more: the tight insets hold up to 999 px, and the icons go first. */
  @media (min-width: 761px) and (max-width: 999px) {
    .five {
      gap: 0;
    }

    .five a {
      padding-inline: 8px;
      gap: 5px;
    }
  }

  @media (min-width: 761px) and (max-width: 899px) {
    .five :global(svg) {
      display: none;
    }
  }

  a:hover {
    color: var(--txt);
  }

  a.on {
    color: var(--gold-soft);
    border-bottom-color: var(--gold);
  }

  .n {
    min-width: 18px;
    padding: 0 5px;
    border-radius: 999px;
    background: var(--gold);
    color: var(--ink-on-gold);
    font-size: var(--t-data);
    font-weight: 700;
    line-height: 1.4;
    text-align: center;
  }

  /* The bar (DESIGN.md, "Navigation"): it gives its place to a page's own bar, so a phone
     never draws two. */
  .bar {
    position: fixed;
    inset: auto 0 0;
    z-index: 40;
    flex-wrap: wrap;
    gap: 0;
    padding-bottom: env(safe-area-inset-bottom);
    background: var(--sticky-bg);
    border-top: 1px solid var(--line);
    backdrop-filter: blur(14px);
    transition: transform 0.2s ease-out;
  }

  :global(body:has(.selbarwrap:not(.idle), .itempage .cardpick, .pdock, .ebar)) .bar {
    display: none;
  }

  /* With the header, and like it back for a keyboard focus (WCAG 2.4.11). */
  .bar.away:not(:has(:focus-visible)) {
    transform: translateY(100%);
  }

  .bar a {
    flex: 1 1 0;
    /* A label that does not fit (a large text size, 200% zoom) takes a second row whole. */
    min-width: max-content;
    flex-direction: column;
    justify-content: center;
    gap: 2px;
    min-height: 56px;
    padding: 0 2px;
    border-top: 2px solid transparent;
    border-bottom: 0;
    font-size: var(--t-data);
    line-height: 1.3;
    /* The bar sits inside the `scroll-padding-bottom` band of `tokens.css`. */
    scroll-margin-bottom: calc(-1 * var(--nav-h, 0px));
  }

  .bar a.on {
    border-top-color: var(--gold);
  }

  .bar :global(svg) {
    width: 20px;
    height: 20px;
  }

  .bar .n {
    position: absolute;
    top: 3px;
    left: calc(50% + 6px);
  }

  /* The line is the only mark of the current job, so forced colors name it. */
  @media (forced-colors: active) {
    a {
      border-block-color: Canvas;
    }

    a.on {
      border-block-color: Highlight;
    }
  }

  /* This component's share of the `@media print` block of `git show 23c00a6^:style.css`, which
     names `.tabs` alongside `.topbar`. */
  @media print {
    .tabs {
      display: none !important;
    }
  }
</style>
