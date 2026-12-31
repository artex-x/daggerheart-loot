<script lang="ts">
  /* The one selection bar of a list page (DESIGN.md, "Selection bar"), pinned to the bottom
     of the screen. From 761 px: the tri-state «Все», the polite summary, the page's actions
     and «Снять выделение» last. Up to 760 px one row: the short count with the total under
     it, the page's main action and «Ещё» with the rest; the page draws «Все» above its rows
     (`SelAll`). `SelBar.svelte` gives it the catalog's, search's and the shared page's facts
     and actions.

     The caller's snippet markup keeps the caller's CSS scope. */
  import type { Snippet } from 'svelte';
  import Button from './Button.svelte';
  import MoreMenu from './MoreMenu.svelte';
  import SelAll from './SelAll.svelte';
  import { watchBarHeight } from './barHeight.js';
  import { restAfter } from './selFocus.js';
  import type { totalParts } from '../lib/money.js';
  import type { AppState } from '../state/app.svelte.js';

  interface Props {
    app: AppState;
    /** The rows the page draws. */
    total: number;
    /** How many of them are ticked. */
    picked: number;
    /** The ticks, where some can be on rows the page does not draw now. */
    n?: number | undefined;
    /** The whole count, where pieces differ from entries; «Выбрано: N» without it. */
    count?: string | undefined;
    /** The price of what is ticked. */
    sum?: ReturnType<typeof totalParts> | undefined;
    onall: (checked: boolean) => void;
    /** «Снять выделение»: drops the ticks and leaves the selection mode. */
    onclear: () => void;
    /** Escape with ticks: drops the ticks and keeps the mode. */
    onuntick: () => void;
    /** From 761 px, every action. */
    actions: Snippet;
    /** Up to 760 px, the one action in the row. */
    main: Snippet;
    /** Up to 760 px, the items of «Ещё» before «Снять выделение». */
    more: Snippet<[() => void]>;
    /** Takes the place of the actions: a question or a sign-in prompt. */
    instead?: Snippet | undefined;
    /** A full-width line under the actions (the shared page's sent line). */
    below?: Snippet | undefined;
    /** Visually hidden while nothing is ticked: the shared page keeps the region mounted. */
    idle?: boolean;
  }

  const {
    app,
    total,
    picked,
    n,
    count,
    sum,
    onall,
    onclear,
    onuntick,
    actions,
    main,
    more,
    instead,
    below,
    idle = false
  }: Props = $props();

  const t = $derived(app.t);
  const narrow = $derived(app.band === 'narrow');
  const short = $derived(t.selCount.replace('%n', String(n ?? picked)));

  let wrap = $state<HTMLElement | undefined>(undefined);

  /* A layer that has its own Escape: a menu, a popover, a sheet or a dialog. */
  const LAYER = '[role="menu"], dialog[open], .dropmenu';
  /* A text field holding text: Escape belongs to the field first. */
  const TEXT = 'input:not([type="checkbox"], [type="radio"], [type="button"]), textarea';

  /* Escape closes the open layer first (it prevents the default, or is still in the page
     while this runs); then it drops the ticks, and at 0 ticks it leaves the mode. An idle
     bar is no mode: the shared page keeps it mounted and hidden. */
  function onKeydown(e: KeyboardEvent): void {
    if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing || idle) return;
    if (document.querySelector(LAYER)) return;
    const at = document.activeElement;
    if (at instanceof HTMLInputElement || at instanceof HTMLTextAreaElement) {
      if (at.matches(TEXT) && at.value !== '') return;
    }
    e.preventDefault();
    if (picked > 0) {
      onuntick();
      void restAfter(at);
    } else onclear();
  }

  /* The page's scroll padding follows the bar's height, so a tab stop under it scrolls
     into view (WCAG 2.4.11). */
  $effect(() => (wrap ? watchBarHeight(wrap, '--selbar-h') : undefined));
</script>

<svelte:window onkeydown={onKeydown} />

<!-- eslint-disable @typescript-eslint/no-confusing-void-expression -- a `{@render}` tag of a
     local snippet reads as a void expression to this rule. -->
{#snippet price()}{#if sum}{sum.label} <b>{sum.value}</b>&#32;{#if sum.unpriced}<span class="np"
        >{sum.unpriced}</span
      >{/if}{/if}{/snippet}

<!-- A labeled region: the bar sits after the footer, outside every other landmark. -->
<section
  class="selbarwrap"
  class:idle
  class:vh={idle}
  aria-label={t.selRegion}
  bind:this={wrap}
>
  <div class="selbar" class:one={narrow}>
    <!-- An idle bar is only clipped, so a control in it would be a tab stop nobody sees. -->
    {#if !idle && !narrow}<SelAll {app} {total} {picked} {onall} />{/if}
    <!-- Mounted while idle and empty, so the first tick is announced. -->
    <span class="selsumm" class:vh={narrow} aria-live="polite"
      >{#if !idle}<span class="selcount">{count ?? short}</span>&#32;{#if sum}<span
            class="seltotal">{@render price()}</span
          >{/if}{/if}</span
    >
    {#if !idle}
      {#if !narrow}
        <div class="selacts">{@render (instead ?? actions)()}</div>
        <span class="selclear"
          ><Button size="sm" variant="ghost" onclick={onclear}>{t.clearSel}</Button></span
        >
      {:else if instead}
        <div class="selacts">{@render instead()}</div>
      {:else}
        <!-- The region above says the same in full. -->
        <div class="selcell" aria-hidden="true">
          <b>{short}</b>{#if sum}<span>{@render price()}</span>{/if}
        </div>
        <div class="selmain">{@render main()}</div>
        {#if (n ?? picked) === 0}
          <!-- Every item of «Ещё» is off with nothing ticked: the way out stands alone. -->
          <span class="selcancel"
            ><Button size="sm" variant="ghost" onclick={onclear}>{t.cancel}</Button></span
          >
        {:else}
          <MoreMenu {app} id="sel-more" size="sm">
            {#snippet children(close: () => void)}
              {#if sum}<div class="selsum">{@render price()}</div>{/if}
              {@render more(close)}
              <div role="separator" class="msep"></div>
              <button
                type="button"
                role="menuitem"
                tabindex="-1"
                onclick={() => {
                  close();
                  onclear();
                }}>{t.clearSel}</button
              >
            {/snippet}
          </MoreMenu>
        {/if}
      {/if}
      {@render below?.()}
    {/if}
  </div>
</section>

<!-- eslint-enable @typescript-eslint/no-confusing-void-expression -->

<style>
  /* Fixed to the window's bottom on a page of any length; the footer keeps `--selbar-h`
     clear under the page, and the toast floats over the bar. The safe-area padding and the
     blur of the bar before it; the ground and the top border are neutral (no gold). */
  .selbarwrap {
    padding-bottom: env(safe-area-inset-bottom);
    position: fixed;
    inset: auto 0 0;
    z-index: 45;
    background: var(--sticky-bg);
    border-top: 1px solid var(--muted2);
    backdrop-filter: blur(12px);
  }

  .selbar {
    display: grid;
    /* The count is never under the actions: they wrap to a second line first. */
    grid-template-columns: auto minmax(min-content, 1fr) auto auto;
    grid-template-areas: 'all summ acts clear' 'below below below below';
    align-items: center;
    column-gap: 12px;
    row-gap: 8px;
    padding: 10px 0;
    width: var(--wrap);
    margin-inline: auto;
  }

  .selbar > :global(.selall) {
    grid-area: all;
  }

  .selsumm {
    grid-area: summ;
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    column-gap: 12px;
    row-gap: 6px;
    min-width: 0;
    font-size: var(--t-small);
    line-height: 1.3;
    color: var(--txt);
  }

  .selcount {
    font-weight: 650;
    white-space: nowrap;
  }

  .selbar b {
    font-weight: 650;
  }

  .np {
    color: var(--muted);
  }

  .selacts {
    grid-area: acts;
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    justify-content: flex-end;
  }

  .selclear {
    grid-area: clear;
    display: flex;
  }

  .selbar
    > :global(
      :not(.selall, .selsumm, .selacts, .selclear, .selcell, .selmain, .selcancel, .morewrap)
    ) {
    grid-area: below;
  }

  /* Up to 760 px one row of at most 72 px: a long price takes three lines at 360 px. */
  .selbar.one {
    grid-template-columns: minmax(0, 1fr) auto auto;
    grid-template-areas: 'cell main more' 'below below below';
    column-gap: 8px;
    row-gap: 0;
    padding-block: 3px;
  }

  .one .selacts {
    grid-area: 1 / 1 / 2 / -1;
    justify-content: stretch;
    padding-block: 6px;
  }

  .selcell {
    grid-area: cell;
    display: flex;
    flex-direction: column;
    justify-content: center;
    min-width: 0;
    min-height: 56px;
    font-size: var(--t-data);
    line-height: 1.2;
    color: var(--txt);
    overflow-wrap: anywhere;
  }

  .selcell > b {
    font-size: var(--t-small);
  }

  .selmain {
    grid-area: main;
    display: flex;
  }

  .selcancel {
    display: flex;
  }

  .one > :global(.morewrap),
  .selcancel {
    grid-area: more;
  }

  .one > :global(:not(.selsumm, .selacts, .selcell, .selmain, .selcancel, .morewrap)) {
    padding-bottom: 6px;
  }

  /* Under 360 px the longest total takes four lines and more in the cell (86 px of bar,
     measured 2026-12-30), so «Ещё» starts with it as text. */
  .selsum {
    display: none;
    padding: 9px 12px;
    font-size: var(--t-data);
    color: var(--txt);
  }

  @media (max-width: 359px) {
    /* The count stays on one line beside the longest main action (measured 2026-12-31 at
       320 px: the cell was 46 px, «Выбрано: 0» takes 72). */
    .one > * > :global(.btn.sm) {
      padding-inline: 4px;
    }

    .selcell > span {
      display: none;
    }

    .selsum {
      display: block;
    }
  }

  @media print {
    .selbarwrap {
      display: none;
    }
  }
</style>
