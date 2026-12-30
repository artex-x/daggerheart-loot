<script lang="ts">
  /* The record modal, owned once instead of once per page. Eight pages
     each carried their own `let open = $state<Record_ |
     null>(null)`, the same `{#if open && index}<RecordModal .../>{/if}`
     block, and - on `SearchPage`/`TablesPage` only - an effect closing it on
     a real navigation. This component is that state and that block: a page
     wraps its own markup in the `children` snippet and hands a card's
     `onopen` the `openRecord` this snippet parameter gives it, instead of
     writing its own local `open`.

     A real navigation closes the record on every page, because the host owns
     `open` for all of them.

     The effect below watches `app.navigations`, not
     `app.hash` - a rejected alternative worth keeping, since this is now
     the one copy of what was `TablesPage`'s own reasoning before
     extraction. Route strings cannot tell one table from another on their
     own - they all read "tables" (`route.kind`) - which is what would make
     a hash-only move look tempting, to catch a filter pick that stays on
     the same table's own address. It is rejected anyway: `app.hash` also
     changes on a table-to-table move made through a filter pick
     (`replace()`), which must not close the modal, so the address alone
     cannot tell the two kinds of move apart. `app.navigations` (`AppState`) is what already makes exactly that distinction - `go()`
     counts, `replace()` does not - which is why the effect watches it
     instead of the address.

     From 1440 px, in a window over 480 px of height, a page that passes `pane` draws the
     record beside its rows in place of the dialog (DESIGN.md, "The Detail Pane Rule"); a
     window that crosses the width keeps the record open in the other form. */
  import { tick, untrack } from 'svelte';
  import type { Snippet } from 'svelte';
  import RecordModal from './RecordModal.svelte';
  import RecordPane from './RecordPane.svelte';
  import { rowControl } from './rowControl.js';
  import type { Walk } from './walk.js';
  import type { Index } from '../lib/data.js';
  import type { ShareBlock } from '../lib/share.js';
  import type { AppState } from '../state/app.svelte.js';
  import type { Record_ } from '../lib/types.js';

  interface Props {
    app: AppState;
    /* Not `| undefined` - seven callers pass
       `const index = $derived(app.index)`, typed `Index | null`
       (`app.svelte.ts`); the eighth (`SharedListPage`) passes a
       non-nullable `Index`. Nothing can pass `undefined`, and the prop is
       not optional either. */
    index: Index | null;
    /**
     * The live `contextNote` block, forwarded to the open record's "Copy
     * text" - only `ListPage` has one, and only as a function: which entry's
     * note applies depends on which record is open, which is this
     * component's own state and not the caller's to read.
     *
     * The function's own return type carries no
     * `| undefined` - `entryNoteBlock` (`lib/share.ts`) always returns
     * `ShareBlock[]`, never `undefined` (`share.test.ts` pins `[]` for an
     * entry with no visible note). The optional *call* below, `extra?.(open)`,
     * already yields `| undefined` on its own when `extra` itself is unset -
     * that is where the `undefined` `RecordModal`'s own `extra` prop wants
     * comes from, not from this function's return type.
     */
    extra?: ((it: Record_) => readonly ShareBlock[]) | undefined;
    /** The ids the page draws, in order: the dialog and the pane then step through them. */
    walk?: readonly string[] | undefined;
    /** The page has a place for the detail pane. */
    pane?: boolean;
    /** The page draws the pane only while it has rows, so no row closes the pane's record. */
    emptyCloses?: boolean;
    /** Draws the page; receives `openRecord` for a row's `onopen` (the event tells a keyboard
     *  press), the pane or null, and the id of the record in the pane or null. */
    children: Snippet<[(r: Record_, e?: MouseEvent) => void, Snippet | null, string | null]>;
  }

  const {
    app,
    index,
    extra,
    walk,
    pane = false,
    emptyCloses = false,
    children
  }: Props = $props();

  let open = $state<Record_ | null>(null);
  /* Whether the page's index held the open record when it opened. */
  let indexed = false;
  /* The last shown record that the rows hold: a rung of the tier ladder can be outside them,
     and the walk goes on from here. */
  let last = $state('');
  /* The row whose press opened the dialog: the browser gives the focus back to it. */
  let opener = '';
  let paneEl = $state<HTMLElement | undefined>(undefined);
  const paneOn = $derived(pane && app.large && !app.short);

  $effect(() => {
    void app.navigations;
    untrack(() => {
      open = null;
    });
  });

  /* The record left the page: a save moved its row's key, or a GM removed its row on
     `#/s/<token>`. A page with no index keeps the modal (docs/specs/FEATURES.md, "Records"). */
  $effect(() => {
    if (open && index && indexed && !index.byId.has(open.id)) {
      const held = paneEl?.contains(document.activeElement);
      open = null;
      if (held) void tick().then(() => document.getElementById('main')?.focus());
    }
  });

  /* A record kept out of sight would open as a dialog when the window narrows. */
  $effect(() => {
    if (emptyCloses && paneOn && walk && !walk.length) open = null;
  });

  function show(r: Record_): void {
    indexed = !!index?.byId.has(r.id);
    if (walk?.includes(r.id)) last = r.id;
    open = r;
  }

  const firstControl = (): HTMLElement | null | undefined =>
    (paneOn ? paneEl : document.querySelector('dialog[open]'))?.querySelector<HTMLElement>(
      'button:not(:disabled), a'
    );

  /* A mouse press leaves the focus on the row, so the next rows are one press away. */
  function openRecord(r: Record_, e?: MouseEvent): void {
    opener = r.id;
    show(r);
    if (paneOn && e?.detail === 0) void tick().then(() => firstControl()?.focus());
  }

  /* A rung of the ladder leaves the page once it is the shown one, and its focus with it. */
  function swap(r: Record_): void {
    show(r);
    void tick().then(() => {
      if (document.activeElement === document.body) firstControl()?.focus();
    });
  }

  function lastRow(focus: boolean): void {
    const row = rowControl(last);
    if (!row) return;
    if (focus) row.focus({ preventScroll: true });
    app.env.scroll.into(row.closest('[data-row], [data-entry]') ?? row, { block: 'nearest' });
  }

  const at = $derived(walk ? walk.indexOf(last) : -1);
  const steps = $derived<Walk | undefined>(
    walk && {
      at: open ? walk.indexOf(open.id) + 1 : 0,
      total: walk.length,
      prev: at > 0,
      next: at >= 0 && at < walk.length - 1,
      go: (by: 1 | -1) => {
        const r = index?.byId.get(walk[at + by] ?? '');
        if (!r) return;
        show(r);
        if (paneOn)
          void tick().then(() => {
            lastRow(false);
          });
      }
    }
  );

  /* After a walk the focus goes to the last record's row, not to the one that opened. */
  function close(): void {
    open = null;
    if (walk && last !== opener)
      void tick().then(() => {
        lastRow(true);
      });
  }
</script>

{#snippet drawn()}
  {#if index && steps}
    <RecordPane
      {app}
      {index}
      it={open}
      walk={steps}
      onopen={swap}
      onleave={() => {
        lastRow(true);
      }}
      bind:el={paneEl}
    />
  {/if}
{/snippet}

{@render children(openRecord, paneOn ? drawn : null, paneOn ? (open?.id ?? null) : null)}

{#if open && index && !paneOn}
  <RecordModal
    {app}
    {index}
    it={open}
    extra={extra?.(open)}
    walk={steps}
    onclose={close}
    onopen={swap}
  />
{/if}
