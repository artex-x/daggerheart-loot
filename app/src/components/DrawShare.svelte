<script module lang="ts">
  /* Rows past the first ones draw in later tasks, so a long table paints before all of
     it is built: `/tables/eq_weapon` drew 458 rows in one 8-9 s task at a 4x CPU throttle
     (measured 2026-11-04 on this host). Every `DrawShare` that mounts in one task shares
     the first budget, so a sectioned table paints its first rows, not each section's. */
  const FIRST_ROWS = 60;
  const STEP_ROWS = 60;
  let budget = FIRST_ROWS;
  let refill: ReturnType<typeof setTimeout> | undefined;

  function firstShare(want: number): number {
    refill ??= setTimeout(() => {
      budget = FIRST_ROWS;
      refill = undefined;
    }, 0);
    const got = Math.min(want, budget);
    budget -= got;
    return got;
  }
</script>

<script lang="ts" generics="T">
  /* Draws `items` in chunks: the first share in the mounting task, the rest in later ones. */
  import { untrack, type Snippet } from 'svelte';

  interface Props {
    items: readonly T[];
    /** Draws every item in the first task. */
    whole?: boolean;
    /** Names what the reader asked for (the table, the view, the filter, the query). A new
     *  value draws in chunks again; a new array under the same value, an edit or a live
     *  re-read, draws at once, so it takes no row and no focus away. */
    fresh?: string;
    /** The items to draw now, and whether more follow. */
    children: Snippet<[readonly T[], boolean]>;
  }

  const { items, whole = false, fresh = '', children }: Props = $props();

  class Share {
    upTo = $state(0);
    done = $state(false);

    constructor(first: number) {
      this.upTo = first;
    }
  }

  /* Its own derived, so a parent's redraw with the same value starts nothing. */
  const asked = $derived(fresh);
  const share = $derived.by(() => {
    void asked;
    return untrack(() => new Share(whole ? Infinity : firstShare(items.length)));
  });
  const shown = $derived(
    whole || share.done || share.upTo >= items.length ? items : items.slice(0, share.upTo)
  );
  const drawing = $derived(shown.length < items.length);
  $effect(() => {
    const now = share;
    if (!drawing) {
      now.done = true;
      return;
    }
    const upTo = shown.length + STEP_ROWS;
    const next = setTimeout(() => {
      now.upTo = upTo;
    }, 0);
    return () => {
      clearTimeout(next);
    };
  });
</script>

{@render children(shown, drawing)}
