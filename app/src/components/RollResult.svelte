<script lang="ts">
  /* One roll result: a plate that holds the card face and, in its foot, the actions
     (DESIGN.md, "Cards"). «Поделиться» is in «Ещё» up to 760 px, and at each width on a «Вся
     база» result, whose row leads with «Перебросить» (DESIGN.md, "The Dossier Rule"). */
  import AddToList from './AddToList.svelte';
  import Button from './Button.svelte';
  import Icon from './Icon.svelte';
  import MoreMenu from './MoreMenu.svelte';
  import RecordActions from './RecordActions.svelte';
  import RecordCard from './RecordCard.svelte';
  import type { Snippet } from 'svelte';
  import { nameOf } from '../lib/i18n.js';
  import type { AltCol, Index } from '../lib/data.js';
  import type { Record_ } from '../lib/types.js';
  import type { AppState } from '../state/app.svelte.js';

  interface Props {
    app: AppState;
    index: Index;
    it: Record_;
    /** Which duality column found it, on the alternate tables. */
    col?: AltCol | undefined;
    /** The die face that found it, where it is not the record's own row number. */
    rollLabel?: number | undefined;
    onopen: (r: Record_) => void;
    /** «Перебросить»: replaces this result; `off` names why it cannot, `id` marks the card
     *  for the focus after a reroll. */
    reroll?: { id: string; off: string | null; onclick: () => void } | undefined;
    /** The list's roll: the entry's facts for the card's text, and its own action at the
     *  end of the row. */
    facts?: Snippet | undefined;
    extra?: Snippet | undefined;
  }

  const { app, index, it, col, rollLabel, onopen, reroll, facts, extra }: Props = $props();

  /* Each control names its record: a page draws several results at once. */
  const name = $derived(nameOf(it, app.lang));
  const shareInMenu = $derived(!!reroll || app.band === 'narrow');
</script>

<div class="dealt" data-draw={reroll?.id}>
  <RecordCard
    variant="face"
    {it}
    {index}
    lang={app.lang}
    {col}
    {rollLabel}
    artBroken={app.artBroken(it.id)}
    onartfail={(bad: string) => {
      app.markArtBroken(bad);
    }}
    {onopen}
    {facts}
  />
  <div class="resacts" role="group" aria-label={name}>
    {#if reroll}
      <Button
        size="sm"
        disabled={reroll.off !== null}
        label={reroll.off ?? `${app.t.reroll}: ${name}`}
        onclick={reroll.onclick}><Icon name="die" />{app.t.reroll}</Button
      >
    {/if}
    <!-- A roll is page memory, and the dialog over this card holds the same record. -->
    <AddToList
      {app}
      key={it.id}
      menuScope="roll-{col ?? 0}"
      ids={[it.id]}
      size="sm"
      returnToRecord
      label={`${app.t.toList}: ${name}`}
    />
    {#if !shareInMenu}
      <RecordActions {app} {index} {it} row="share" size="sm" named bare />
    {/if}
    <!-- A column in the id: two results must never share a name, whatever the data holds. -->
    <MoreMenu
      {app}
      id="roll-more-{it.id}-{col ?? 0}"
      size="sm"
      variant="bare"
      label={app.t.moreOf.replace('%s', () => name)}
    >
      {#snippet children(close: () => void)}
        <RecordActions {app} {index} {it} row="menu" onpicked={close} withShare={shareInMenu} />
      {/snippet}
    </MoreMenu>
    {#if extra}<span class="extra">{@render extra()}</span>{/if}
  </div>
</div>

<style>
  .dealt {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-width: 0;
    background: linear-gradient(180deg, var(--surface2), var(--surface));
    border: 1px solid var(--line);
    border-radius: var(--r);
    box-shadow: var(--shadow);
    animation: pop 0.28s cubic-bezier(0.2, 0.8, 0.3, 1) both;
  }

  @keyframes pop {
    from {
      opacity: 0;
      transform: translateY(10px) scale(0.985);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .dealt {
      animation: none;
    }
  }

  .dealt > :global(.card) {
    flex: 1 1 auto;
  }

  /* A tall face is at most 380 px wide (docs/specs/FEATURES.md, "Rolling"), and each of two
     stands in the middle of its half. */
  @container faces (min-width: 641px) {
    .dealt {
      max-width: 380px;
      margin-inline: auto;
    }
  }

  .resacts {
    position: relative;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    padding: 0 10px 10px;
  }

  .resacts :global(.btn.bare) {
    padding-inline: 8px;
  }

  .resacts :global(.seldrop) {
    flex: 1 1 auto;
  }

  .resacts :global(.seldrop > .btn) {
    width: 100%;
    justify-content: center;
  }

  /* A lone result fills the column, so «В список» keeps its own width. */
  @container lone (min-width: 641px) {
    .resacts :global(.seldrop) {
      flex: 0 0 auto;
    }

    .resacts :global(.seldrop > .btn) {
      width: auto;
    }
  }

  .extra {
    display: flex;
  }

  /* In the narrow form the list's action takes a line of the plate. */
  @container lone (max-width: 640px) {
    .extra {
      flex-basis: 100%;
    }

    .extra :global(.btn) {
      width: 100%;
      justify-content: center;
      border-color: var(--line2);
    }
  }

  /* The labels stay whole on one line where a result's plate is narrow (a 359 px phone, or
     two columns of cards), so the icons go. The buttons are named: an open menu keeps its
     marks. */
  @media (max-width: 359px),
    (min-width: 601px) and (max-width: 760px),
    (min-width: 1000px) and (max-width: 1120px) {
    .resacts > :global(.btn > svg:first-child),
    .resacts > :global(.seldrop > .btn > svg:first-child) {
      display: none;
    }

    .resacts > :global(.btn),
    .resacts > :global(.seldrop > .btn) {
      padding-inline: 8px;
    }
  }
</style>
