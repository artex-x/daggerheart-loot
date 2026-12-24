<script lang="ts" generics="C">
  /* One page of `pages.ts`: the page when its chunk is here, else its fixed heading over
     the load line (docs/specs/FEATURES.md, "Consistency rules", rules 6 and 7). */
  import { onMount, untrack, type Snippet } from 'svelte';
  import ChunkState from './ChunkState.svelte';
  import PageTitle from './PageTitle.svelte';
  import { loadedPage, loadPage, type Loader } from './pages.js';
  import type { AppState } from '../state/app.svelte.js';

  interface Props {
    app: AppState;
    load: Loader<C>;
    /** The page's fixed heading; none where the heading is content. */
    title?: string;
    /** The heading of a failure on a page with no `title`. */
    failedTitle?: string;
    children: Snippet<[C]>;
  }

  const { app, load, title, failedTitle, children }: Props = $props();

  let view = $state.raw(untrack(() => loadedPage(load)));
  let failed = $state(false);

  async function open(): Promise<void> {
    failed = false;
    const page = await app.chunk(() => loadPage(load), true);
    if (page === null) failed = true;
    else view = page;
  }

  onMount(() => {
    if (view === undefined) void open();
  });

  const heading = $derived(title ?? (failed ? failedTitle : undefined));
</script>

<!-- eslint-disable @typescript-eslint/no-confusing-void-expression -- a `{@render}` tag of a
     snippet prop reads as a void expression to this rule. -->
{#if view !== undefined}
  {@render children(view)}
{:else}
  {#if heading !== undefined}<PageTitle title={heading} />{/if}
  <!-- `data-drawing` tells the browser suites to wait. -->
  <div data-drawing={failed ? undefined : ''}>
    <ChunkState
      {app}
      {failed}
      page={title === undefined}
      text={app.t.pageChunkFailed}
      onretry={() => void open()}
    />
  </div>
{/if}
