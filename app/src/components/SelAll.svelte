<script lang="ts">
  /* The tri-state «Все» of the selection mode (DESIGN.md, "Selection bar"): from 761 px the
     bar draws it, up to 760 px each list page draws it in the place of «Выбрать». It reads
     `app`'s drawn rows and ticks, unless the page holds its own. */
  import type { AppState } from '../state/app.svelte.js';

  interface Props {
    app: AppState;
    /** The rows the page draws; none draws nothing. */
    total?: number | undefined;
    /** How many of them are ticked. */
    picked?: number | undefined;
    onall?: ((checked: boolean) => void) | undefined;
  }

  const { app, total, picked, onall }: Props = $props();

  const all = $derived(total ?? app.selectable.length);
  const on = $derived(picked ?? app.selectable.filter((id) => app.sel.has(id)).length);
</script>

{#if all > 0}
  <label class="selall"
    ><input
      type="checkbox"
      aria-label={app.t.selectAll}
      checked={on >= all}
      indeterminate={on > 0 && on < all}
      onchange={(e) => {
        const checked = e.currentTarget.checked;
        if (onall) onall(checked);
        else app.tickDrawn(checked);
      }}
    /><span aria-hidden="true">{app.t.allShort}</span></label
  >
{/if}

<style>
  .selall {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: max(40px, var(--thumb));
    padding-right: 4px;
    font-size: var(--t-small);
    font-weight: 600;
    color: var(--txt);
    cursor: pointer;
  }

  .selall input {
    accent-color: var(--txt);
    width: 18px;
    height: 18px;
    margin: 0;
    cursor: pointer;
  }
</style>
