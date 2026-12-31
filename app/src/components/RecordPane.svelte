<script lang="ts">
  /* The detail pane of a table and of the search from 1440 px (DESIGN.md, "The Detail Pane
     Rule"): the picked record beside the rows, in place of the dialog. It is a part of the
     page: no history entry, no focus trap, and the page's own toast. */
  import Button from './Button.svelte';
  import PickRow from './PickRow.svelte';
  import RecordCard from './RecordCard.svelte';
  import StatusRegion from './StatusRegion.svelte';
  import WalkNav from './WalkNav.svelte';
  import { watchStickyTop } from './stickyTop.js';
  import type { Walk } from './walk.js';
  import type { Index } from '../lib/data.js';
  import { recordHref } from '../lib/hash.js';
  import { nameOf } from '../lib/i18n.js';
  import type { Record_ } from '../lib/types.js';
  import type { AppState } from '../state/app.svelte.js';

  interface Props {
    app: AppState;
    index: Index;
    /** The picked record; null before the first press. */
    it: Record_ | null;
    walk: Walk;
    onopen: (r: Record_) => void;
    /** Escape: the focus goes back to the row. */
    onleave: () => void;
    el?: HTMLElement | undefined;
  }

  let { app, index, it, walk, onopen, onleave, el = $bindable() }: Props = $props();

  const t = $derived(app.t);
  const count = $derived(
    t.walkAt.replace('%n', String(walk.at)).replace('%m', String(walk.total))
  );

  $effect(() => (el ? watchStickyTop(el) : undefined));

  /* Another record starts at its top. */
  $effect(() => {
    void it?.id;
    if (el) el.scrollTop = 0;
  });

  /* Prevented, because the selection bar listens on the window and would drop the ticks. An
     open menu takes the press first. */
  $effect(() => {
    const box = el;
    if (!box) return;
    const leave = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing) return;
      if (document.querySelector('[role="menu"], .dropmenu, dialog[open]')) return;
      e.preventDefault();
      onleave();
    };
    box.addEventListener('keydown', leave);
    return () => {
      box.removeEventListener('keydown', leave);
    };
  });
</script>

<aside class="rpane" aria-label={t.recordPane} data-record={it?.id} bind:this={el}>
  {#if it}
    <div class="phead">
      {#if walk.at && walk.total > 1}<span class="pat">{count}</span>{/if}
      <WalkNav {t} {walk} />
      <Button size="sm" href={app.href(recordHref(it))} sameTab>{t.openPage}</Button>
    </div>
    <RecordCard
      dossier
      slim
      {it}
      {index}
      lang={app.lang}
      artBroken={app.artBroken(it.id)}
      {onopen}
      onartfail={(bad: string) => {
        app.markArtBroken(bad);
      }}
      manage={app.isOwnItem(it)}
    >
      {#snippet pick()}
        {#key it.id}<PickRow {app} {it} {index} inModal />{/key}
      {/snippet}
    </RecordCard>
  {:else}
    <p class="phint">{t.paneHint}</p>
  {/if}
  <StatusRegion text={it ? nameOf(it, app.lang) : ''} key={it?.id} />
</aside>

<style>
  /* Before the rows in the source, so a Tab from the filters meets the card first; `order`
     draws it at the right. */
  .rpane {
    position: sticky;
    top: var(--anchor-top);
    order: 1;
    flex: none;
    align-self: flex-start;
    width: 420px;
    max-height: calc(
      100dvh - max(var(--anchor-top), var(--real-top, var(--anchor-top))) -
        var(--selbar-h, 0px) - 16px
    );
    overflow: auto;
    /* A focus stops above the sticky action row (WCAG 2.4.11). */
    scroll-padding-bottom: 80px;
    padding: 14px 16px 16px;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: var(--r);
  }

  .phead {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
    margin-bottom: 12px;
  }

  .pat {
    margin-right: auto;
    font-size: var(--t-data);
    font-variant-numeric: tabular-nums;
    color: var(--muted);
  }

  .phint {
    margin: 0;
    font-size: var(--t-small);
    color: var(--muted);
  }

  @media print {
    .rpane {
      display: none;
    }
  }
</style>
