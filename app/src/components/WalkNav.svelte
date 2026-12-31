<script lang="ts">
  /* Previous and next over the rows a page draws, in the detail pane and in the record dialog
     (docs/specs/FEATURES.md, "Records"). The end of the walk turns one control off, and the
     focus moves to the other. */
  import { tick } from 'svelte';
  import Icon from './Icon.svelte';
  import type { Walk } from './walk.js';
  import type { Dict } from '../lib/dict.js';

  interface Props {
    t: Dict;
    walk: Walk;
  }

  const { t, walk }: Props = $props();

  let root = $state<HTMLElement | undefined>(undefined);

  async function press(by: 1 | -1): Promise<void> {
    walk.go(by);
    await tick();
    const [prev, next] = root?.querySelectorAll('button') ?? [];
    const [pressed, other] = by < 0 ? [prev, next] : [next, prev];
    if (pressed?.disabled) other?.focus();
  }
</script>

<!-- A walk of one row or none has nowhere to go. -->
{#if walk.total > 1}
  <span class="walk" bind:this={root}>
    <button
      type="button"
      title={t.walkPrev}
      disabled={!walk.prev}
      onclick={() => void press(-1)}><Icon name="before" /></button
    >
    <button type="button" title={t.walkNext} disabled={!walk.next} onclick={() => void press(1)}
      ><Icon name="after" /></button
    >
  </span>
{/if}

<style>
  .walk {
    display: inline-flex;
    gap: 8px;
  }

  button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: max(32px, var(--thumb));
    height: max(32px, var(--thumb));
    padding: 0;
    border: 1px solid var(--line2);
    border-radius: var(--r-sm);
    background: var(--surface);
    color: var(--txt);
  }

  button:hover {
    border-color: var(--muted2);
  }

  button:disabled {
    opacity: var(--disabled-opacity);
    cursor: default;
  }

  button :global(svg) {
    fill: currentcolor;
  }
</style>
