<script lang="ts">
  /* The first row of a page up to 760 px: the picker that names the page, the page's own
     tools, «Ещё» last (docs/specs/FEATURES.md, "Tables and search"). The roll pages, the
     tables and «Хоумбрю» share it. */
  import type { Snippet } from 'svelte';

  const { children }: { children: Snippet } = $props();
</script>

<div class="pickrow">{@render children()}</div>

<style>
  /* Positioned: the row anchors the menu of «Ещё» (`MoreMenu`). */
  .pickrow {
    position: relative;
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;
  }

  /* The row sits 8 px under the header on every page that draws it, 18 px above the tables'
     old place, so the roll pages keep their first result on the first screen (DESIGN.md,
     "The Head Order Rule"). */
  :global(#main:has(> .pickrow)) {
    padding-top: 8px;
  }

  .pickrow :global(.btn.sm) {
    flex: none;
    height: max(40px, var(--thumb));
  }

  .pickrow :global(.morewrap) {
    flex: none;
  }

  .pickrow :global(.morewrap .btn.sm) {
    height: max(40px, var(--thumb));
    padding-inline: 4px;
  }

  /* The page's name stays whole at 320 px, so the primary's icon goes, not a label (DESIGN.md,
     "The Same Label Rule"). */
  @media (max-width: 340px) {
    .pickrow :global(.btn.primary svg) {
      display: none;
    }
  }

  /* Up to 600 px the 42 px switch track of the tables takes its 2 px from this margin
     (DESIGN.md, "The First-Screen Rule"). */
  @media (max-width: 600px) {
    .pickrow {
      margin-bottom: 8px;
    }
  }
</style>
