<script lang="ts">
  /* One roll result: the card face and its row. The row sits under the plate, because the
     plate is `overflow: clip` and a popover inside it would be cut (DESIGN.md, "Cards"). A
     «Вся база» result leads its row with «Перебросить» and moves «Поделиться» into «Ещё»
     (DESIGN.md, "The Dossier Rule"). */
  import AddToList from './AddToList.svelte';
  import Button from './Button.svelte';
  import Icon from './Icon.svelte';
  import MoreMenu from './MoreMenu.svelte';
  import RecordActions from './RecordActions.svelte';
  import RecordCard from './RecordCard.svelte';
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
  }

  const { app, index, it, col, rollLabel, onopen, reroll }: Props = $props();

  /* Each control names its record: a page draws several results at once. */
  const name = $derived(nameOf(it, app.lang));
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
    {#if !reroll}
      <RecordActions {app} {index} {it} row="share" size="sm" named />
    {/if}
    <!-- A column in the id: two results must never share a name, whatever the data holds. -->
    <MoreMenu
      {app}
      id="roll-more-{it.id}-{col ?? 0}"
      size="sm"
      label={app.t.moreOf.replace('%s', () => name)}
    >
      {#snippet children(close: () => void)}
        <RecordActions {app} {index} {it} row="menu" onpicked={close} withShare={!!reroll} />
      {/snippet}
    </MoreMenu>
  </div>
</div>

<style>
  .dealt {
    display: flex;
    flex-direction: column;
    gap: 8px;
    height: 100%;
    min-width: 0;
  }

  .dealt > :global(.card) {
    flex: 1 1 auto;
  }

  /* A tall face is at most 380 px wide (docs/specs/FEATURES.md, "Rolling"). */
  @container faces (min-width: 641px) {
    .dealt {
      max-width: 380px;
    }
  }

  .resacts {
    position: relative;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .resacts :global(.seldrop) {
    flex: 1 1 auto;
  }

  .resacts :global(.seldrop > .btn) {
    width: 100%;
    justify-content: center;
  }
</style>
