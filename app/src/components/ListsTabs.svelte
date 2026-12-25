<script lang="ts">
  /* «Списки» and «Мои предметы»: the two pages of the lists job, the first row of both. The
     app frame draws it over the page, so it stays while a page loads or fails and a switch
     moves nothing (docs/specs/FEATURES.md, "Lists"). */
  import { HOMEBREW_HASH, sectionHash } from '../lib/hash.js';
  import type { AppState } from '../state/app.svelte.js';

  interface Props {
    app: AppState;
    current: 'lists' | 'homebrew';
  }

  const { app, current }: Props = $props();
</script>

<nav class="liststabs" aria-label={app.t.menuLists}>
  <a
    href={app.href(sectionHash('lists'))}
    aria-current={current === 'lists' ? 'page' : undefined}>{app.t.menuLists}</a
  >
  <a href={app.href(HOMEBREW_HASH)} aria-current={current === 'homebrew' ? 'page' : undefined}
    >{app.t.myItems}</a
  >
</nav>

<style>
  /* `TableNav`'s underlined tabs. */
  .liststabs {
    display: flex;
    gap: 4px 18px;
    margin-bottom: 8px;
    border-bottom: 1px solid var(--line);
  }

  /* `PickerRow`'s place under the header. */
  :global(#main:has(> .liststabs)) {
    padding-top: 8px;
  }

  a {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: var(--thumb);
    min-height: max(40px, var(--thumb));
    padding: 0 2px;
    border-bottom: 2px solid transparent;
    margin-bottom: -1px;
    color: var(--muted);
    font-size: var(--t-small);
    font-weight: 600;
    text-decoration: none;
  }

  a:hover {
    color: var(--txt);
  }

  a[aria-current='page'] {
    color: var(--gold);
    border-bottom-color: var(--gold);
  }

  @media (forced-colors: active) {
    a {
      border-bottom-color: Canvas;
    }

    a[aria-current='page'] {
      border-bottom-color: Highlight;
    }
  }

  @media print {
    .liststabs {
      display: none;
    }
  }
</style>
