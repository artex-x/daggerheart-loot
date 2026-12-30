<script lang="ts">
  /* «Новое в списке»: the owner's purchase requests and the list's change log on an account
     list page. The requests come first: each pending,
     unexpired request with its lines against the stock now, «Принять» and
     «Отклонить», the refused apply's short lines and «Принять доступное», and
     the requests decided on this page load, folded, each with the items it
     asked for, and «Скрыть», which forgets them until the next page load. Drawn
     only while there is one of either. A request shows its first lines and the first
     requests show, each rest behind one fold button, so the panel stays about one screen
     at three times the limits. Then the notices, newest first, three and a fold: an author
     changed an item («Открыть» its page) or deleted it; each has «Скрыть», and from two
     notices «Скрыть изменения» hides the notices drawn (docs/specs/FEATURES.md, "Account and
     browser lists"). While the first read, or the lines of the opened list, run, the panel's
     place holds «Загружаем...», and a failed one «Не получилось загрузить запросы.» with
     «Повторить». An answer that removes the pressed button hands focus on by rule 20. */
  import { onDestroy, tick } from 'svelte';
  import { SvelteSet } from 'svelte/reactivity';
  import Actions from './Actions.svelte';
  import Button from './Button.svelte';
  import FoldButton from './FoldButton.svelte';
  import LoadState from './LoadState.svelte';
  import StatusRegion from './StatusRegion.svelte';
  import { linkedOf } from '../lib/cloudLists.js';
  import { itemHash } from '../lib/hash.js';
  import { nameOf } from '../lib/i18n.js';
  import type { StoredList } from '../lib/lists.js';
  import { moneyMode, priceText } from '../lib/money.js';
  import { plural } from '../lib/plural.js';
  import { ageText, noticeName, requestTotal, shortText, whoText } from '../lib/requests.js';
  import type { AppState } from '../state/app.svelte.js';

  interface Props {
    app: AppState;
    list: StoredList;
  }

  const { app, list }: Props = $props();

  const t = $derived(app.t);
  const owner = $derived(app.ownerRequests);
  const pending = $derived(owner?.forList(list.id, app.now) ?? []);
  const decided = $derived(owner?.decidedFor(list.id) ?? []);
  const notices = $derived(owner?.noticesFor(list.id) ?? []);
  const mode = $derived(moneyMode(list));

  const LINES_SHOWN = 5;
  const REQUESTS_SHOWN = 3;
  const NOTICES_SHOWN = 3;

  let open = $state(false);
  /* The panel folds to its head on every page visit (docs/specs/FEATURES.md, "Lists");
     memory only. */
  let folded = $state(true);
  let head = $state<HTMLHeadingElement | undefined>(undefined);
  let panel = $state<HTMLElement | undefined>(undefined);
  /* The requests whose every line is drawn, and whether every request is. */
  const linesOpen = new SvelteSet<string>();
  let allOpen = $state(false);
  const shown = $derived(allOpen ? pending : pending.slice(0, REQUESTS_SHOWN));
  let noticesOpen = $state(false);
  const shownNotices = $derived(noticesOpen ? notices : notices.slice(0, NOTICES_SHOWN));

  /* «новое» stays on each notice that was unread when this page load first held it, until the
     page is left: the read mark lands a second after the draw. Keyed by the notice and its
     time, so a notice the author changed again is new again. */
  const fresh = new SvelteSet<string>();
  /* Plain: nothing draws it. */
  const firstHeld: Record<string, true> = {};
  const stamp = (n: { id: string; createdAt: string }): string => n.id + '@' + n.createdAt;
  $effect(() => {
    for (const n of notices) {
      const k = stamp(n);
      if (firstHeld[k]) continue;
      firstHeld[k] = true;
      if (n.readAt === null) fresh.add(k);
    }
  });

  /* The panel's list reads its notices whole: a read of every list is cut at the row cap. */
  $effect(() => {
    owner?.focus(list.id);
  });
  onDestroy(() => {
    owner?.focus(null);
  });

  /* The new-request toast's «Открыть» / «Показать» (`app.requestsFocus`): the head takes the
     focus once drawn; a settled read with no panel for this list hands it to `#main`. */
  $effect(() => {
    if (!owner || app.requestsFocus !== list.id) return;
    if (head) {
      folded = false;
      head.focus();
      app.requestsFocus = null;
    } else if (owner.status === 'ready' || owner.status === 'error') {
      document.getElementById('main')?.focus();
      app.requestsFocus = null;
    }
  });

  /* The focus stays in the panel while it stays, and goes to the page's main when it goes. */
  async function refocus(): Promise<void> {
    await tick();
    if (head?.isConnected) head.focus();
    else document.getElementById('main')?.focus({ preventScroll: true });
  }

  /* Rule 20 (docs/specs/FEATURES.md): an answer removed the pressed button, so focus goes to
     the control that now holds its place, else the one before it, else the panel head, else
     `#main`. Focus that moved elsewhere stays. */
  async function answered(at: number): Promise<void> {
    await tick();
    const now = document.activeElement;
    if (now && now !== document.body && now.isConnected) return;
    const reqs = panel?.isConnected ? [...panel.querySelectorAll<HTMLElement>('.req')] : [];
    const first = (el: HTMLElement | undefined): HTMLElement | null | undefined =>
      el?.querySelector<HTMLElement>('button:not(:disabled)');
    (
      first(reqs[at]) ??
      first(reqs[at - 1]) ??
      (head?.isConnected ? head : null) ??
      document.getElementById('main')
    )?.focus();
  }

  async function answer(id: string, run: () => Promise<void>): Promise<void> {
    const at = shown.findIndex((x) => x.id === id);
    await run();
    await answered(at);
  }

  async function hide(): Promise<void> {
    owner?.forget(list.id);
    open = false;
    await refocus();
  }

  /* Only the notices the panel holds: one that arrived after the last read stays. */
  async function hideNotices(ids: readonly string[]): Promise<void> {
    const done = owner?.hideNotices(list.id, ids);
    await refocus();
    await done;
  }

  const count = $derived(pending.length + notices.length);

  const itemName = (item: string): string => {
    const it = app.index?.byId.get(item) ?? linkedOf(list)[item];
    return it ? nameOf(it, app.lang) : item;
  };
  const held = $derived(new Set(list.ids));
  /* The stock now; null when the list no longer holds the item. */
  const stockOf = (item: string): number | null =>
    held.has(item) ? (list.meta?.[item]?.qty ?? 1) : null;

  /* The list is read only when the panel draws every pending request and every notice, from
     the list's own notices read, in a visible tab: a folded or background row never starts
     its last hour unseen (docs/specs/FEATURES.md, "Account and browser lists"). */
  const unread = $derived(
    !folded &&
      !!owner?.noticesRead &&
      shown.length === pending.length &&
      shownNotices.length === notices.length &&
      (pending.some((r) => r.readAt === null) || notices.some((n) => n.readAt === null))
  );
  $effect(() => {
    const o = owner;
    // The 45 s clock re-runs the mark, so a failed one is tried again.
    void app.now;
    if (!unread || !o) return;
    const listId = list.id;
    const mark = (): void => {
      if (document.visibilityState === 'visible') void o.markRead(listId);
    };
    mark();
    document.addEventListener('visibilitychange', mark);
    return () => {
      document.removeEventListener('visibilitychange', mark);
    };
  });
</script>

{#if owner && (owner.status === 'loading' || owner.status === 'error')}
  <div class="reqstate">
    <LoadState
      {t}
      failed={owner.status === 'error'}
      text={t.requestsLoadFailed}
      onretry={() => void owner.read()}
      after={() => head}
    />
  </div>
{/if}
{#if owner && (pending.length || decided.length || notices.length)}
  <section class="reqpanel" class:folded aria-labelledby="reqpanel-h" bind:this={panel}>
    <div class="reqhead">
      <h2 id="reqpanel-h" tabindex="-1" bind:this={head}>
        {count ? t.inboxHead.replace('%n', String(count)) : t.inboxHeadNone}
      </h2>
      <Button
        size="sm"
        variant="bare"
        expanded={!folded}
        controls="reqpanel-body"
        onclick={() => {
          folded = !folded;
        }}>{folded ? t.requestsOpen : t.requestsFold}</Button
      >
    </div>
    {#if !folded}
      <div id="reqpanel-body">
        {#if pending.length}
          <p class="expiry">{t.requestExpiryNote}</p>
        {/if}
        {#each shown as r, i (r.id)}
          {@const short = owner.short[r.id]}
          <!-- Short when the server said so, or a line asks more than the stock now: the
               plain accept could only be refused. -->
          {@const lacking = !!short || r.lines.some((l) => (stockOf(l.item) ?? -1) < l.qty)}
          {@const total = requestTotal(
            r.lines.map((l) => ({ ...l, qty: Math.min(l.qty, stockOf(l.item) ?? 0) }))
          )}
          {@const all = linesOpen.has(r.id)}
          {@const rest = r.lines.length - LINES_SHOWN}
          <div class="req">
            <div class="who">{whoText(r, app.now, app.lang, t)}</div>
            <table>
              <thead>
                <tr>
                  <th scope="col">{t.reqItem}</th>
                  <th scope="col" class="n">{t.reqWas}</th>
                  <th scope="col" class="n">{t.reqTaken}</th>
                  <th scope="col" class="n">{t.reqBecomes}</th>
                  <th scope="col" class="n">{t.reqPrice}</th>
                </tr>
              </thead>
              <tbody>
                {#each all ? r.lines : r.lines.slice(0, LINES_SHOWN) as l (l.item)}
                  {@const stock = stockOf(l.item)}
                  {@const took = stock === null ? 0 : Math.min(l.qty, stock)}
                  <tr>
                    <td
                      >{itemName(l.item)}{#if stock !== null && l.qty > stock}<span
                          class="shortline"
                          >{t.reqShortLine
                            .replace('%w', String(l.qty))
                            .replace('%h', String(stock))
                            .replace('%t', String(took))}</span
                        >{/if}</td
                    >
                    {#if stock === null}
                      <td class="n short" colspan="3">{t.requestNotInList}</td>
                    {:else}
                      <td class="n" data-h={t.reqWas}>{stock}</td>
                      <td class="n" data-h={t.reqTaken}>{took}</td>
                      <td class="n" data-h={t.reqBecomes}>{stock - took}</td>
                    {/if}
                    <td class="n" data-h={t.reqPrice}
                      >{took === 0
                        ? '-'
                        : l.price === null
                          ? t.reqNoPrice
                          : priceText(l.price * took, mode, app.lang)}</td
                    >
                  </tr>
                {/each}
              </tbody>
            </table>
            {#if rest > 0}
              <div class="more">
                <FoldButton
                  open={all}
                  more={plural(rest, t.requestLinesMoreN, app.lang)}
                  {t}
                  ontoggle={() => {
                    if (all) linesOpen.delete(r.id);
                    else linesOpen.add(r.id);
                  }}
                />
              </div>
            {/if}
            {#if total.coins > 0}
              <div class="total">
                {t.total}: <b>{priceText(total.coins, mode, app.lang)}</b>{total.unpriced
                  ? ' · ' + plural(total.unpriced, t.reqUnpricedN, app.lang)
                  : ''}
              </div>
            {/if}
            {#if short}
              <p class="shortmsg" role="alert">{shortText(short, itemName, t)}</p>
            {/if}
            <Actions>
              <!-- One gold action in the panel: the first request's (DESIGN.md, "The Seal Rule"). -->
              {#if !lacking}
                <Button
                  size="sm"
                  variant={i === 0 ? 'primary' : 'plain'}
                  disabled={owner.busy !== null}
                  onclick={() => void answer(r.id, () => owner.apply(r.id, false))}
                  >{t.requestApply}</Button
                >
              {:else if r.lines.some((l) => (stockOf(l.item) ?? 0) > 0)}
                <Button
                  size="sm"
                  variant={i === 0 ? 'primary' : 'plain'}
                  disabled={owner.busy !== null}
                  onclick={() => void answer(r.id, () => owner.apply(r.id, true))}
                  >{t.requestApplyAvailable}</Button
                >
              {/if}
              <Button
                size="sm"
                disabled={owner.busy !== null}
                onclick={() => void answer(r.id, () => owner.decline(r.id))}
                >{t.requestDecline}</Button
              >
            </Actions>
          </div>
        {/each}
        {#if pending.length > REQUESTS_SHOWN}
          <div class="more">
            <FoldButton
              open={allOpen}
              more={plural(pending.length - REQUESTS_SHOWN, t.requestsMoreN, app.lang)}
              {t}
              ontoggle={() => {
                allOpen = !allOpen;
              }}
            />
          </div>
        {/if}
        {#if notices.length}
          <ul class="notices">
            {#each shownNotices as n (n.id)}
              {@const name = noticeName(n, app.lang)}
              <li class="notice">
                <span class="ntext">
                  {#if fresh.has(stamp(n))}
                    <span class="nnew">{t.noticeNew}</span>
                  {/if}
                  {#if n.kind === 'changed'}
                    {t.noticeChanged.replace('%s', name)}
                    {#if n.hid}
                      <a href={app.href(itemHash(n.hid))}>{t.noticeOpen}</a>
                    {/if}
                  {:else}
                    {t.noticeDeleted.replace('%s', name)}
                  {/if}
                </span>
                <Button
                  size="sm"
                  variant="bare"
                  label={t.noticeHideName.replace('%s', name)}
                  onclick={() => void hideNotices([n.id])}>{t.requestsHide}</Button
                >
              </li>
            {/each}
          </ul>
          {#if notices.length > 1}
            <div class="more nfold">
              {#if notices.length > NOTICES_SHOWN}
                <FoldButton
                  open={noticesOpen}
                  more={plural(notices.length - NOTICES_SHOWN, t.noticesMoreN, app.lang)}
                  {t}
                  ontoggle={() => {
                    noticesOpen = !noticesOpen;
                  }}
                />
              {/if}
              <span class="hide"
                ><Button
                  size="sm"
                  variant="bare"
                  onclick={() => void hideNotices(notices.map((n) => n.id))}
                  >{t.noticesHide}</Button
                ></span
              >
            </div>
          {/if}
        {/if}
        {#if decided.length}
          <div class="decided">
            <div class="dhead">
              <Button
                size="sm"
                variant="bare"
                caret
                expanded={open}
                onclick={() => {
                  open = !open;
                }}>{t.requestsDecided.replace('%n', String(decided.length))}</Button
              >
              <span class="hide"
                ><Button
                  size="sm"
                  variant="bare"
                  label={t.requestsHideName}
                  onclick={() => void hide()}>{t.requestsHide}</Button
                ></span
              >
            </div>
            {#if open}
              <ul>
                {#each decided as d (d.id)}
                  <li>
                    {ageText(d, app.now, app.lang, t)} ·
                    {#if d.verdict === 'declined'}<span class="st-no"
                        >{t.requestDeclinedLine}</span
                      >{:else if d.verdict === 'taken'}<span class="st-ok"
                        >{t.requestTakenLine.replace('%n', String(d.taken))}</span
                      >{:else}<span class="st-ok">{t.requestAppliedLine}</span>{/if}
                    <table class="dlines">
                      <tbody>
                        {#each d.lines as l (l.item)}
                          <tr><td>{itemName(l.item)}</td><td class="n">×{l.qty}</td></tr>
                        {/each}
                      </tbody>
                    </table>
                  </li>
                {/each}
              </ul>
            {/if}
          </div>
        {/if}
      </div>
    {/if}
  </section>
{/if}
{#if owner}
  <!-- Mounted before any notice, outside the panel, so the first arrival is a
       change to a live region that already exists; keyed, so a second arrival is
       announced again. A new request is said by its toast. -->
  <StatusRegion
    text={owner.arrived && owner.arrivedList === list.id && owner.arrivedKind === 'notice'
      ? t.noticeArrived
      : ''}
    key={owner.arrived}
  />
{/if}

<style>
  /* The panel's own bottom margin; LoadState's line keeps its 14px inside it. */
  .reqstate {
    margin: 0 0 18px;
  }

  /* The `Panel` ground: a waiting request is nobody's choice, so no gold frame. */
  .reqpanel {
    margin: 0 0 18px;
    border: 1px solid var(--line);
    border-radius: var(--r);
    background: linear-gradient(180deg, var(--surface2), var(--surface));
    box-shadow: var(--shadow);
    padding: 12px 14px;
  }

  .expiry {
    margin: 0 0 8px;
    font-size: var(--t-data);
    color: var(--muted2);
  }

  /* The head stays drawn while the panel is folded: the arrival toast focuses its `h2`. */
  .reqhead {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .reqhead h2 {
    flex: 1 1 auto;
    min-width: 0;
    margin: 0;
    font-size: var(--t-body);
    font-weight: 650;
  }

  .reqhead + div {
    margin-top: 8px;
  }

  th {
    padding: 3px 0;
    text-align: left;
    font-size: var(--t-badge);
    font-weight: 650;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--muted2);
  }

  th.n {
    text-align: right;
    padding-left: 12px;
  }

  .shortline {
    display: block;
    font-size: var(--t-data);
    color: var(--danger-text);
  }

  .req {
    border-top: 1px solid var(--line);
    padding: 10px 0;
  }

  .req:first-of-type {
    border-top: 0;
    padding-top: 0;
  }

  .who {
    font-size: var(--t-data);
    color: var(--muted2);
  }

  table {
    width: 100%;
    border-collapse: collapse;
    margin: 6px 0;
    font-size: var(--t-small);
  }

  td {
    padding: 3px 0;
    vertical-align: top;
  }

  td.n {
    text-align: right;
    white-space: nowrap;
    padding-left: 12px;
  }

  td.short {
    color: var(--danger-text);
  }

  .total {
    font-size: var(--t-small);
    color: var(--txt);
    margin-bottom: 8px;
  }

  .total b {
    font-weight: 650;
  }

  .more {
    margin: 0 0 8px;
  }

  .shortmsg {
    font-size: var(--t-small);
    color: var(--danger-text);
    margin: 0 0 8px;
  }

  .decided {
    border-top: 1px solid var(--line);
    padding-top: 8px;
  }

  ul.notices {
    border-top: 1px solid var(--line);
    margin: 0;
    padding: 8px 0 0;
  }

  .notice {
    display: flex;
    align-items: baseline;
    gap: 12px;
  }

  .notice + .notice {
    margin-top: 6px;
  }

  .ntext {
    flex: 1 1 auto;
    min-width: 0;
    max-width: var(--measure-text);
    overflow-wrap: anywhere;
  }

  /* «Открыть» after the notice: the thumb target on touch, else 24 px, by a
     padded box, the growth given back (DESIGN.md, "The Phone-First Rule"). */
  .ntext a {
    position: relative;
    display: inline-block;
    min-width: var(--thumb);
    text-align: center;
    padding-block: max(0px, calc((max(24px, var(--thumb)) - 1lh) / 2));
    margin-block: min(0px, calc((1lh - max(24px, var(--thumb))) / 2));
  }

  .nnew {
    font-size: var(--t-label);
    font-weight: 650;
    color: var(--muted2);
  }

  .nfold {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-top: 6px;
  }

  .nfold .hide {
    margin-left: auto;
  }

  ul {
    margin: 6px 0 0;
    padding: 0;
    list-style: none;
    font-size: var(--t-small);
  }

  li + li {
    margin-top: 10px;
  }

  .dhead {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .dhead .hide {
    margin-left: auto;
  }

  table.dlines {
    margin: 4px 0 0;
    font-size: var(--t-data);
    color: var(--muted);
  }

  table.dlines td:first-child {
    color: var(--txt);
  }

  .st-ok {
    color: var(--muted2);
  }

  .st-no {
    color: var(--danger-text);
  }

  /* Up to 760 px the folded strip is one short line above the rows (DESIGN.md, "The
     First-Screen Rule"). */
  @media (max-width: 760px) {
    .reqpanel.folded {
      padding: 6px 12px;
      margin-bottom: 10px;
    }
  }

  /* Up to 600 px each line is its own block: the name, then the four values, each under
     its own caption; the head row stays for a screen reader only, and a price stays whole. */
  @media (max-width: 600px) {
    thead {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }

    tbody tr {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr)) minmax(max-content, 1.3fr);
      gap: 1px 8px;
      padding: 4px 0;
    }

    td {
      padding: 0;
    }

    tbody td:first-child {
      grid-column: 1 / -1;
      font-weight: 600;
      overflow-wrap: break-word;
      /* A long name or short line would widen the price track it spans. */
      contain: inline-size;
    }

    td.n {
      padding-left: 0;
      text-align: left;
    }

    td.n[colspan] {
      grid-column: span 3;
      white-space: normal;
    }

    td.n::before {
      content: attr(data-h) / '';
      display: block;
      font-size: var(--t-badge);
      line-height: 1.3;
      font-weight: 650;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--muted2);
    }

    td.n[colspan]::before {
      content: none;
    }

    .req :global(.btn) {
      flex: 1 1 0;
      justify-content: center;
    }
  }
</style>
