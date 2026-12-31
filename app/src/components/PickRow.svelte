<script lang="ts">
  /* The action row on the record page, in the record dialog and on `#/h/`: «В список»,
     «Поделиться», «Печать», «Изменить» on an own item, and «Ещё»; up to 999 px «Печать» and
     «Изменить» lead «Ещё», and up to 760 px the row is the dock. «Ещё» also holds the copies and
     «Сохранить себе» on another account's item and on a catalog record; its second line
     names what changes, tied to the item by `aria-describedby`; each press makes one more
     copy (docs/specs/FEATURES.md, "Records").
     Signed out the press opens the sign-in prompt under the row, and the copy is made once
     the sign-in comes back and the account's items are read. «Печать» makes a print set
     and opens `#/p/<id>`; signed out it opens its own sign-in prompt under the row, and the
     set is made once the sign-in comes back (docs/specs/FEATURES.md, "Print"). */
  import AddToList from './AddToList.svelte';
  import Button from './Button.svelte';
  import Icon from './Icon.svelte';
  import MoreMenu from './MoreMenu.svelte';
  import RecordActions from './RecordActions.svelte';
  import SignInPrompt from './SignInPrompt.svelte';
  import { homebrewItemHash, itemHash, recordHref } from '../lib/hash.js';
  import { isHomebrewRecord } from '../lib/homebrew.js';
  import { printAction } from '../lib/pending.js';
  import type { Index } from '../lib/data.js';
  import type { ShareBlock } from '../lib/share.js';
  import type { Record_ } from '../lib/types.js';
  import type { AppState } from '../state/app.svelte.js';

  interface Props {
    app: AppState;
    it: Record_;
    index: Index;
    /** The list entry's note, carried into a copy made in the record modal. */
    extra?: readonly ShareBlock[] | undefined;
    /** The add-to-list menu opens inside the record modal. */
    inModal?: boolean;
    /** On `#/h/`, whether the reader is the item's author; undefined elsewhere. */
    owner?: boolean | undefined;
  }

  const { app, it, index, extra, inModal = false, owner }: Props = $props();

  const t = $derived(app.t);
  const hid = $derived(isHomebrewRecord(it) ? it.hid : undefined);
  /* What «Сохранить себе» copies: another account's item by its row id, a catalog record by
     its id. */
  const ref = $derived(hid ?? it.id);
  const foreign = $derived(owner === undefined ? app.isForeignItem(it) : !owner);
  const offered = $derived(
    !!app.env.cloud &&
      (isHomebrewRecord(it) ? foreign && typeof hid === 'string' : app.catalogCopyOffered)
  );
  const toLists = $derived(offered && app.relinkTargets(it).length > 0);
  /* The page can draw the row twice (the page and the record modal over it). */
  const noteId = $derived(`savenote-${inModal ? 'm' : 'p'}-${ref}`);
  const menuId = $derived(`rec-more-${inModal ? 'm' : 'p'}-${ref}`);
  const second = $derived(toLists ? t.saveItemNoteList : '');
  let asking = $state(false);
  let printAsking = $state(false);
  const narrow = $derived(app.band !== 'wide');
  const printable = $derived(app.printTarget !== 'none');
  const printOff = $derived(app.printing || app.printTarget === 'wait');
  const editHref = $derived(
    app.homebrew?.has(it.id) && !foreign ? app.href(homebrewItemHash(it.id)) : null
  );
  /* The author's row holds «Изменить» already: with «Печать» beside it «Ещё» wraps. */
  const printInMenu = $derived(narrow || !!editHref);

  function pressPrint(): void {
    const target = app.printTarget;
    /* One sign-in prompt at a time: two do not fit in the fixed dock of a phone. */
    if (target === 'prompt') [printAsking, asking] = [!printAsking, false];
    else if (target === 'cloud') void app.print([it.id]);
  }

  function press(): void {
    const target = app.newListTarget;
    if (target === 'prompt') [asking, printAsking] = [!asking, false];
    else if (target === 'cloud') void app.saveItem(it);
  }

  /* The copy a sign-in left for this record, once the account's items are read. Not gated
     on `offered`, which waits for that read: a failed read must still say so. */
  $effect(() => {
    if (!app.env.cloud || !app.user || app.saveItemFor !== ref) return;
    const status = app.homebrew?.status;
    if (status === 'ready') {
      app.saveItemFor = null;
      if (offered) void app.saveItem(it);
    } else if (status === 'error') {
      app.saveItemFor = null;
      app.say((t) => t.hbLoadFailed, { error: true });
    }
  });
</script>

<AddToList {app} key={it.id} ids={[it.id]} primary size="md" returnToRecord={inModal} />
<RecordActions {app} {index} {it} row="share" {extra} />
{#if printable && !printInMenu}
  <Button
    title={t.printHint}
    disabled={printOff}
    expanded={app.printTarget === 'prompt' ? printAsking : undefined}
    onclick={pressPrint}><Icon name="print" />{t.print}</Button
  >
{/if}
{#if editHref && !narrow}
  <Button href={editHref} sameTab><Icon name="edit" />{t.edit}</Button>
{/if}
<MoreMenu {app} id={menuId}>
  {#snippet children(close: () => void)}
    {#if printable && printInMenu}
      <button
        type="button"
        role="menuitem"
        tabindex="-1"
        title={t.printHint}
        disabled={printOff}
        onclick={() => {
          close();
          pressPrint();
        }}><Icon name="print" />{t.print}</button
      >
    {/if}
    {#if editHref && narrow}
      <a role="menuitem" tabindex="-1" href={editHref}><Icon name="edit" />{t.edit}</a>
    {/if}
    <RecordActions {app} {index} {it} row="menu" {extra} onpicked={close} />
    {#if offered}
      <div role="separator" class="msep"></div>
      <button
        type="button"
        role="menuitem"
        tabindex="-1"
        disabled={app.savingItem === ref || app.newListTarget === 'wait'}
        aria-labelledby="{noteId}-l"
        aria-describedby={second ? noteId : undefined}
        onclick={() => {
          close();
          press();
        }}
      >
        <Icon name="plus" />
        <span class="mit">
          <span id="{noteId}-l">{t.saveItem}</span>
          {#if second}<small id={noteId}>{second}</small>{/if}
        </span>
      </button>
    {/if}
  {/snippet}
</MoreMenu>
{#if offered && asking && app.newListTarget === 'prompt'}
  <div class="saveprompt">
    <SignInPrompt
      {app}
      lead={t.signInToSaveItem}
      after={{
        hash: inModal ? (hid ? itemHash(hid) : recordHref(it)) : app.hash,
        action: hid ? { do: 'saveItem', hid } : { do: 'saveItem', id: it.id }
      }}
      boxed
      oncancel={() => {
        asking = false;
      }}
    />
  </div>
{/if}
{#if printAsking && app.printTarget === 'prompt'}
  <div class="saveprompt">
    <SignInPrompt
      {app}
      lead={t.signInToPrint}
      after={{
        hash: inModal ? recordHref(it) : app.hash,
        action: printAction(app.printEntriesOf([it.id]))
      }}
      boxed
      oncancel={() => {
        printAsking = false;
      }}
    />
  </div>
{/if}

<style>
  /* A caption in a 320 px menu: The Measure Rule's menu exception (DESIGN.md). */
  .mit small {
    display: block;
    max-width: 28ch;
    font-size: var(--t-data);
    font-weight: 400;
    color: var(--muted2);
  }

  .saveprompt {
    flex-basis: 100%;
  }

  .saveprompt :global(.signin.boxed) {
    margin-bottom: 0;
  }

  /* «Войти» and «Отмена» side by side in the dock, as in the selection bar. */
  .saveprompt :global(.signin-acts) {
    flex-wrap: nowrap;
  }
</style>
