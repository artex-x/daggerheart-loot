<script lang="ts">
  /* The selection bar's logic for the catalog, search, the own items and the shared page: add
     to a list, print, copy, the shared page's total and its send line. `SelectionBar.svelte`
     draws it (one bar shape on every list page). `Shell.svelte` keeps it after the
     footer, before the modal, as `#selBar` in the live index.html.

     A page that holds its own ticks (the owner's list page) sets `app.pageBar`, and this
     place draws that bar instead. It mounts while a row is ticked or the catalog's selection mode is on. The shared
     page keeps it mounted, visually hidden while empty, so its live region exists
     before the first tick and announces it. */
  import { tick, type Snippet } from 'svelte';
  import AddToList from './AddToList.svelte';
  import Button from './Button.svelte';
  import HomebrewBulk from './HomebrewBulk.svelte';
  import Icon from './Icon.svelte';
  import SelectionBar from './SelectionBar.svelte';
  import SignInPrompt from './SignInPrompt.svelte';
  import { barAdd, barRest, restAfter, selStart } from './selFocus.js';
  import type { IconName } from '../lib/icons.js';
  import type { ListEntryMeta } from '../lib/lists.js';
  import { selCountText } from '../lib/i18n.js';
  import { takenQty, takenTotal } from '../lib/lists.js';
  import { moneyMode, totalParts } from '../lib/money.js';
  import { addToListAction, printAction } from '../lib/pending.js';
  import { shareSelection } from '../lib/share.js';
  import type { AppState } from '../state/app.svelte.js';
  import type { Record_ } from '../lib/types.js';

  interface Props {
    app: AppState;
  }

  const { app }: Props = $props();

  const t = $derived(app.t);
  const n = $derived(app.sel.size);
  /* Tick order, not insertion into a Set by value - `Object.keys(S.sel)` in
     app.js keeps an existing key's position on select-all, which `SvelteSet`
     already matches. */
  const ids = $derived<string[]>([...app.sel]);

  /* Non-null only on the shared page - the same route gate `AddToList`
     reads. There, a ticked entry carries its taken count and price into the
     total, the copy and the add-to-list; a table or search selection
     carries none of them. */
  const shared = $derived(app.shared);
  /* The Items tab of «Хоумбрю» adds its move, download and delete. */
  const hb = $derived(
    app.route.kind === 'homebrew' && app.route.tab === 'items' ? app.homebrew : null
  );
  const metaOf = (id: string): ListEntryMeta => shared?.meta?.[id] ?? {};
  const takenOf = (id: string): number => takenQty(metaOf(id), app.picked.get(id));
  const taken = $derived(shared ? takenTotal(ids, metaOf, takenOf) : null);
  const total = $derived(
    shared && taken ? totalParts(taken, moneyMode(shared), app.lang, t) : null
  );
  /* A list page names entries and pieces apart; a table or search selection
     has no stock, so it keeps the bare count. */
  const countText = $derived(taken ? selCountText(n, taken.pieces, app.lang, t) : undefined);
  /* «Все» ticks the rows the page draws (`app.selectable`), every section. */
  const drawn = $derived(app.selectable);
  const drawnPicked = $derived(drawn.filter((id) => app.sel.has(id)).length);

  /* Rule 20: «Снять выделение» leaves the mode; the focus returns to the control that opens
     it, else `#main` (the bar has left). */
  async function clear(): Promise<void> {
    app.clearSel();
    await tick();
    (selStart() ?? document.getElementById('main'))?.focus();
  }
  /* On a list page the taken counts print; a table or search selection prints one each. */
  const printCounts = $derived(
    shared ? Object.fromEntries(ids.map((id) => [id, takenOf(id)])) : undefined
  );
  const takenMeta = $derived(
    shared
      ? Object.fromEntries(ids.map((id) => [id, { ...metaOf(id), qty: takenOf(id) }]))
      : undefined
  );

  /* A share link's reader other than its owner can send the ticked entries to the
     owner, and after an add from this bar is asked whether to (flow b). */
  const token = $derived(app.requestToken);
  const sender = $derived(app.requestSender);
  const lines = $derived(ids.map((id) => ({ item: id, qty: takenOf(id) })));
  const sent = $derived(token !== null && !!sender && sender.isSent(token, lines));
  /* What was sent and how long it waits, or the owner's decision, while the sent mark
     holds; plain text, not a live region: the toasts say the send and the decision. */
  const sentLine = $derived(token !== null && sender ? sender.lineFor(token, lines) : null);
  const asking = $derived(
    sender?.asking && token !== null && sender.asking.token === token ? sender.asking : null
  );
  const offer = $derived(app.takeOffer);
  const sendText = $derived(
    sent ? t.requestSentDone : sender?.sending ? t.requestSending : t.requestSend
  );
  const sendOff = $derived(!n || !sender || sender.sending || sent);
  const printOff = $derived(!n || app.printing || app.printTarget === 'wait');

  function send(): void {
    if (token === null) return;
    const at = document.activeElement;
    void sender?.send(token, lines, undefined, takenMeta);
    void restAfter(at);
  }

  let remember = $state(false);
  let question = $state<HTMLParagraphElement | undefined>(undefined);
  /* Signed out, «Печать», and «В список» in «Ещё», replace the actions with the sign-in
     prompt, as the notify question replaces them; an empty bar forgets it. */
  let asked = $state<'print' | 'list' | null>(null);
  let printButton = $state<HTMLButtonElement | undefined>(undefined);
  let promptBox = $state<HTMLDivElement | undefined>(undefined);
  /* The two targets agree: a sign-in or a sign-out changes both. */
  const prompting = $derived(asked !== null && app.newListTarget === 'prompt' ? asked : null);

  $effect(() => {
    if (!n) asked = null;
  });

  $effect(() => {
    if (prompting) promptBox?.querySelector<HTMLElement>('.btn')?.focus();
  });

  function pressPrint(): void {
    const target = app.printTarget;
    if (target === 'prompt') asked = 'print';
    else if (target === 'cloud') void app.print(ids, printCounts);
  }

  function pressAdd(): void {
    if (app.newListTarget === 'prompt') asked = 'list';
    else app.openAddSheet({ kind: 'sel' });
  }

  function cancelPrompt(): void {
    asked = null;
    void tick().then(() => {
      (printButton?.isConnected ? printButton : barRest())?.focus();
    });
  }

  /* The question replaces the row that held the focused menu, so the focus
     moves to it, and back to «В список», or the «Ещё» that holds it, after the answer. */
  $effect(() => {
    if (asking) question?.focus();
  });

  function answer(send: boolean): void {
    sender?.answer(send, remember);
    remember = false;
    void tick().then(() => {
      barAdd()?.focus();
    });
  }

  async function copySel(): Promise<void> {
    const index = app.index;
    if (!index) return;
    const items = ids.map((id) => app.recordFor(id)).filter((it): it is Record_ => !!it);
    if (!items.length) return;
    const priced = shared ? { metaOf, takenOf, mode: moneyMode(shared), t } : undefined;
    const { text, html } = shareSelection(items, index, app.lang, priced);
    await app.copied(
      () => app.env.clipboard.writeRich({ html, plain: text }),
      (t) => t.selCopied
    );
  }
</script>

<!-- eslint-disable @typescript-eslint/no-confusing-void-expression -- a `{@render}` tag of a
     local snippet reads as a void expression to this rule. -->
{#snippet notifyAsk()}
  <div class="notifyq" role="group" aria-labelledby="notifyq-text">
    <p id="notifyq-text" tabindex="-1" bind:this={question}>{t.notifyQuestion}</p>
    <Button
      size="sm"
      variant="primary"
      onclick={() => {
        answer(true);
      }}>{t.notifyYes}</Button
    >
    <Button
      size="sm"
      onclick={() => {
        answer(false);
      }}>{t.notifyNo}</Button
    >
    <label><input type="checkbox" bind:checked={remember} />{t.notifyRemember}</label>
  </div>
{/snippet}

{#snippet signIn()}
  <div class="printq" bind:this={promptBox}>
    <SignInPrompt
      {app}
      compact
      lead={prompting === 'list' ? t.signInToCreateShort : t.signInToPrint}
      after={{
        hash: app.hash,
        action:
          prompting === 'list'
            ? addToListAction('sel', ids, app.picked)
            : printAction(app.printEntriesOf(ids, printCounts))
      }}
      oncancel={cancelPrompt}
    />
  </div>
{/snippet}

{#snippet add(gold: boolean)}
  {#if shared && app.newListTarget === 'cloud'}
    <!-- The share page's add is a sheet: the list is chosen each time and the add
         shows what it does first. Signed out the bar keeps its menu, whose create slot
         is the sign-in prompt. -->
    <div class="seldrop">
      <Button
        size="sm"
        variant={gold ? 'primary' : 'plain'}
        caret
        haspopup="dialog"
        disabled={!n}
        onclick={pressAdd}><Icon name="plus" />{t.toList}</Button
      >
    </div>
  {:else}
    <AddToList {app} key="sel" {ids} meta={takenMeta} primary={gold} disabled={!n} />
  {/if}
{/snippet}

{#snippet sendButton(gold: boolean)}
  <Button size="sm" variant={gold ? 'primary' : 'plain'} disabled={sendOff} onclick={send}
    >{sendText}</Button
  >
{/snippet}

{#snippet item(
  close: () => void,
  icon: IconName | null,
  text: string,
  off: boolean,
  run: () => void
)}
  <button
    type="button"
    role="menuitem"
    tabindex="-1"
    disabled={off}
    onclick={() => {
      close();
      run();
    }}
    >{#if icon}<Icon name={icon} />{/if}{text}</button
  >
{/snippet}

{#snippet bar(own?: { buttons: Snippet; items: Snippet<[() => void]> })}
  <SelectionBar
    {app}
    total={drawn.length}
    picked={drawnPicked}
    {n}
    count={countText}
    sum={n ? total : null}
    onall={(on: boolean) => {
      app.tickDrawn(on);
    }}
    onclear={() => void clear()}
    onuntick={() => {
      app.untick();
    }}
    idle={!n && !app.selecting}
    instead={asking ? notifyAsk : prompting ? signIn : undefined}
  >
    {#snippet actions()}
      {#if offer}{@render sendButton(true)}{/if}
      {@render add(!offer)}
      {#if app.printTarget !== 'none'}
        <Button
          size="sm"
          title={t.printHint}
          disabled={printOff}
          bind:el={printButton}
          onclick={pressPrint}><Icon name="print" />{t.print}</Button
        >
      {/if}
      <Button size="sm" disabled={!n} onclick={() => void copySel()}
        ><Icon name="copy" />{t.copyText}</Button
      >
      {@render own?.buttons()}
      {#if token !== null && !offer}{@render sendButton(false)}{/if}
    {/snippet}
    {#snippet main()}
      {#if offer}{@render sendButton(true)}{:else}{@render add(true)}{/if}
    {/snippet}
    {#snippet more(close: () => void)}
      {#if offer}
        {@render item(close, 'plus', t.toList, !n || app.newListTarget === 'wait', pressAdd)}
      {/if}
      {#if app.printTarget !== 'none'}
        {@render item(close, 'print', t.print, printOff, pressPrint)}
      {/if}
      {@render item(close, 'copy', t.copyText, !n, () => void copySel())}
      {@render own?.items(close)}
      {#if token !== null && !offer}{@render item(close, null, sendText, sendOff, send)}{/if}
    {/snippet}
    {#snippet below()}
      {#if n && sentLine && !asking && !prompting}
        <p class="sentline">{sentLine(t, app.lang)}</p>
      {/if}
    {/snippet}
  </SelectionBar>
{/snippet}

{#if app.pageBar}
  <!-- The owner's list page draws its own bar here, with its own ticks and actions. -->
  {@render app.pageBar()}
{:else if n || shared || app.selecting}
  {#if hb}
    <HomebrewBulk {app} store={hb} {ids}>
      {#snippet children(buttons: Snippet, items: Snippet<[() => void]>)}
        {@render bar({ buttons, items })}
      {/snippet}
    </HomebrewBulk>
  {:else}
    {@render bar()}
  {/if}
{/if}

<!-- eslint-enable @typescript-eslint/no-confusing-void-expression -->

<style>
  /* Information under the action row, not a warning (rule 19). */
  .sentline {
    margin: 0;
    font-size: var(--t-data);
    color: var(--muted);
    overflow-wrap: anywhere;
  }

  /* The print sign-in prompt takes the action row's place, as the question does. */
  .printq {
    flex: 1 1 100%;
  }

  /* Flow b's question takes the action row's place. */
  .notifyq {
    flex: 1 1 100%;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
    font-size: var(--t-small);
    color: var(--txt);
  }

  .notifyq p {
    margin: 0;
    flex: 1 1 260px;
  }

  .notifyq label {
    display: inline-flex;
    gap: 6px;
    align-items: center;
    color: var(--muted);
  }

  .notifyq input {
    accent-color: var(--txt);
    width: 17px;
    height: 17px;
    margin: 0;
    cursor: pointer;
  }

  @media (max-width: 760px) {
    /* The text and the checkbox each take a row, so the two buttons hold one. */
    .notifyq p,
    .notifyq label {
      flex-basis: 100%;
    }

    .notifyq :global(.btn) {
      flex: 1 1 0;
      justify-content: center;
    }
  }
</style>
