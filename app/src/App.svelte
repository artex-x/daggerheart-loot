<script lang="ts">
  /* The application. Routes are matched here and nowhere else. */
  import { tick, untrack } from 'svelte';
  import AltPanel from './components/AltPanel.svelte';
  import Button from './components/Button.svelte';
  import CatalogPanel from './components/CatalogPanel.svelte';
  import ErrorPage from './components/ErrorPage.svelte';
  import ItemPage from './components/ItemPage.svelte';
  import LazyPage from './components/LazyPage.svelte';
  import ListsTabs from './components/ListsTabs.svelte';
  import NoData from './components/NoData.svelte';
  import NoPage from './components/NoPage.svelte';
  import PickerRollPanel from './components/PickerRollPanel.svelte';
  import RecordPage from './components/RecordPage.svelte';
  import RollPanel from './components/RollPanel.svelte';
  import SearchPage from './components/SearchPage.svelte';
  import SharedListPage from './components/SharedListPage.svelte';
  import Shell from './components/Shell.svelte';
  import StdPanel from './components/StdPanel.svelte';
  import TablesPage from './components/TablesPage.svelte';
  import { loadPages, PAGES } from './components/pages.js';
  import { sectionHash } from './lib/hash.js';
  import { PICKER_ROLL, ROLL_TABLE, rowsOf } from './lib/rollTables.js';
  import { AppState } from './state/app.svelte.js';
  import type { Env } from './ports/index.js';

  interface Props {
    env: Env;
  }

  const { env }: Props = $props();
  /* Read once, on purpose: the outside world does not change under a running
     app, and rebuilding the state if it did would throw away everything the
     person had done. `untrack` says that rather than leaving a warning. */
  const app = new AppState(untrack(() => env));

  $effect(() => app.start());

  /* The two pages of the lists job share their first row. */
  const hub = $derived(
    !app.env.cloud
      ? null
      : app.section === 'lists'
        ? 'lists'
        : app.route.kind === 'homebrew'
          ? 'homebrew'
          : null
  );

  /* A signed-in reader opens the account pages, so they load behind the first one. */
  $effect(() => {
    if (app.user) void loadPages();
  });

  /* The press takes «Обновить страницу» out of the DOM, so the focus goes to `#main`
     (rule 20). */
  function resetPage(reset: () => void): void {
    reset();
    void tick().then(() => document.getElementById('main')?.focus());
  }
</script>

<Shell {app}>
  <!-- A page that throws mid-render draws a named error and a way to try again, not a
       blank middle under the tab bar. -->
  <svelte:boundary>
    {#if hub}<ListsTabs {app} current={hub} />{/if}
    {#if app.route.kind === 'section'}
      {@const cfg = ROLL_TABLE[app.route.section]}
      {@const pr = PICKER_ROLL[app.route.section]}
      {@const section = app.route.section}
      {#if cfg}
        <!-- The whole-table rolls share this branch; a number kept from one table
             points past the end of a shorter one (docs/specs/FEATURES.md, "Rolling"). -->
        {#key app.route.section}
          <RollPanel
            {app}
            section={cfg.table}
            rows={app.index ? rowsOf(app.route.section, app.index) : []}
          />
        {/key}
      {:else if app.route.section === 'roll/std'}
        <StdPanel {app} />
      {:else if app.route.section === 'roll/alt'}
        <AltPanel {app} />
      {:else if app.route.section === 'roll/catalog'}
        <CatalogPanel {app} />
      {:else if pr}
        <!-- One panel serves four sections; the key gives each its own pick. -->
        {#key app.route.section}
          <PickerRollPanel
            {app}
            section={pr.section}
            label={app.t[pr.label]}
            parts={pr.parts(app.t, app.lang, app.index)}
            rowsOf={(id: string) => (app.index ? rowsOf(section, app.index, id) : [])}
          />
        {/key}
      {:else if app.route.section === 'lists' && app.cloudLists}
        <LazyPage {app} load={PAGES.lists} title={app.t.menuLists}>
          {#snippet children(Page)}<Page {app} />{/snippet}
        </LazyPage>
      {:else if app.route.section === 'lists'}
        <!-- A build with no sign-in has no lists (docs/specs/ROUTES.md). -->
        <NoPage {app} />
      {:else if app.route.section === 'search'}
        <SearchPage {app} />
      {/if}
    {:else if app.route.kind === 'record'}
      <RecordPage {app} id={app.route.id} />
    {:else if app.route.kind === 'item'}
      <!-- A new id remounts the page, so its view opens the item it names. -->
      {#key app.route.id}
        <ItemPage {app} id={app.route.id} />
      {/key}
    {:else if app.route.kind === 'tables' && (app.route.table !== 'homebrew' || app.homebrew)}
      <!-- With no sign-in configured `#/tables/homebrew` is not found, address kept. -->
      <TablesPage {app} />
    {:else if app.route.kind === 'storedList' && app.cloudLists}
      {@const id = app.route.listId}
      <LazyPage {app} load={PAGES.list} failedTitle={app.t.sharedFailed}>
        {#snippet children(Page)}
          <!-- A new id remounts the page: its search, ticks, roll and panels are its own. -->
          {#key id}
            <Page {app} />
          {/key}
        {/snippet}
      </LazyPage>
    {:else if app.route.kind === 'share'}
      {#if app.index}
        <SharedListPage {app} index={app.index} token={app.route.token} />
      {:else}
        <NoData>{app.t.noData}</NoData>
      {/if}
    {:else if app.route.kind === 'printSet' && app.env.cloud}
      {@const id = app.route.id}
      <LazyPage {app} load={PAGES.print} title={app.t.printTitle}>
        {#snippet children(Page)}
          <!-- A new id remounts the page, so an answer for the old id has no page to land on. -->
          {#key id}
            <Page {app} {id} />
          {/key}
        {/snippet}
      </LazyPage>
    {:else if app.route.kind === 'printRetired'}
      <!-- Every `#/print/...` address since 2026-10-08: nothing is read from it
           (docs/specs/ROUTES.md). -->
      <ErrorPage title={app.t.printLinkRetired} said>
        {app.t.printLinkRetiredSub}
        {#snippet actions()}
          <Button variant="primary" href={app.href(sectionHash('roll/std'))} sameTab
            >{app.t.toStart}</Button
          >
        {/snippet}
      </ErrorPage>
    {:else if app.route.kind === 'account' && app.env.cloud}
      <LazyPage {app} load={PAGES.account} title={app.t.account}>
        {#snippet children(Page)}<Page {app} />{/snippet}
      </LazyPage>
    {:else if app.route.kind === 'connect' && app.env.cloud}
      {@const id = app.route.id}
      {@const cloud = app.env.cloud}
      <LazyPage {app} load={PAGES.connect} title={app.t.connectTitle}>
        {#snippet children(Page)}
          <!-- A new id remounts the page, so an answer for the old id has no page to land on. -->
          {#key id}
            <Page {app} {cloud} {id} />
          {/key}
        {/snippet}
      </LazyPage>
    {:else if app.route.kind === 'homebrew' && app.homebrew}
      {@const store = app.homebrew}
      {@const { tab, key } = app.route}
      <LazyPage {app} load={PAGES.homebrew} title={app.t.myItems}>
        {#snippet children(Page)}<Page {app} {store} {tab} openKey={key} />{/snippet}
      </LazyPage>
    {:else if app.route.kind === 'homebrewItem' && app.homebrew}
      {@const store = app.homebrew}
      {@const key = app.route.key}
      <LazyPage {app} load={PAGES.homebrewItem} title={app.t.myItems}>
        {#snippet children(Page)}
          <!-- A real navigation remounts the editor; `replace()` after a save keeps it
               mounted, and the focus where it was. Another user's sign-in remounts it, so
               a draft never reaches the next account; a sign-out and the same user keep it. -->
          {#key `${String(app.navigations)}|${app.lastUserId ?? ''}`}
            <Page {app} {store} {key} />
          {/key}
        {/snippet}
      </LazyPage>
    {:else}
      <!-- An old list link, and a route that needs sign-in in a build without it
           (docs/specs/ROUTES.md). The address is kept. -->
      <NoPage {app} />
    {/if}
    {#snippet failed(error: unknown, reset: () => void)}
      <ErrorPage title={app.t.pageError} said>
        {error instanceof Error ? error.message : String(error)}
        {#snippet actions()}
          <Button
            variant="primary"
            onclick={() => {
              resetPage(reset);
            }}>{app.t.reloadPage}</Button
          >
        {/snippet}
      </ErrorPage>
    {/snippet}
  </svelte:boundary>
</Shell>
