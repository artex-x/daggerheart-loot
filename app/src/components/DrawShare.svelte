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
    /** The items to draw now, and whether more follow. */
    children: Snippet<[readonly T[], boolean]>;
  }

  const { items, whole = false, children }: Props = $props();

  /* Only the first draw is spread out: rows that arrive later (a filter cleared, a
     re-read) draw at once. */
  let drawn = $state(untrack(() => (whole ? Infinity : firstShare(items.length))));
  let done = $state(false);
  const shown = $derived(
    whole || done || drawn >= items.length ? items : items.slice(0, drawn)
  );
  const drawing = $derived(shown.length < items.length);
  $effect(() => {
    if (!drawing) {
      done = true;
      return;
    }
    const upTo = shown.length + STEP_ROWS;
    const next = setTimeout(() => {
      drawn = upTo;
    }, 0);
    return () => {
      clearTimeout(next);
    };
  });
</script>

{@render children(shown, drawing)}
