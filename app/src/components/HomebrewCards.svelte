<script lang="ts">
  /* The Sets tab and the Rules tab of «Хоумбрю», `#/homebrew/sets` and
     `#/homebrew/rules` (m21 and m02 in the homebrew mocks): the create button, the search
     from the eighth card of the kind, the count, then the cards by name, each a fold named
     by the card with «Изменить» and «Ещё», which holds «Удалить». Open, a card shows its text, the field
     «Добавить предмет» and its members by name: the own items that name it and the book
     items the card holds in `items`, each a link (a book item with its book's name) with
     «Убрать». An own member's change writes that item's `set` or `refs`; a book item's
     writes the card, whose picker offers nothing and whose «Убрать» buttons wait while it is
     in flight. One card form is open at a time; «Изменить» opens it in place of the row. A
     delete asks with the count of members; the own items keep its key. Past 20 members the
     card draws the first 20 and a fold; a member's «Убрать» toasts «Вернуть»; a removal
     or a closed form hands the focus on (docs/specs/FEATURES.md, "Homebrew", "Cards",
     rules 10, 12 and 20). */
  import { tick, untrack, type Snippet } from 'svelte';
  import { SvelteSet } from 'svelte/reactivity';
  import Button from './Button.svelte';
  import CardForm from './CardForm.svelte';
  import Empty from './Empty.svelte';
  import FoldButton from './FoldButton.svelte';
  import Icon from './Icon.svelte';
  import ItemPicker from './ItemPicker.svelte';
  import Markup from './Markup.svelte';
  import MoreMenu from './MoreMenu.svelte';
  import ResultSaid from './ResultSaid.svelte';
  import SearchBox from './SearchBox.svelte';
  import { limitText } from '../lib/cloudLists.js';
  import { refsOf } from '../lib/data.js';
  import { ROW_FOLD_AT, foldRows } from '../lib/folds.js';
  import { recordHref } from '../lib/hash.js';
  import {
    CARD_ITEMS_MAX,
    cardItemIds,
    cardMembers,
    isHomebrewKey,
    isHomebrewRecord,
    oneLangOf,
    REFS_MAX,
    type CardContent,
    type CardKind,
    type CardRow,
    type HomebrewContent,
    type ItemRow
  } from '../lib/homebrew.js';
  import { cardMatches, recordOption, type PickOption } from '../lib/homebrewForm.js';
  import { nameOf } from '../lib/i18n.js';
  import { parseMarkup } from '../lib/markup.js';
  import { srcLabel } from '../lib/label.js';
  import { LIST_SEARCH_AT } from '../lib/lists.js';
  import { countOf, plural } from '../lib/plural.js';
  import { foldQuery, hayFor, parseQuery, rankHits, statLineFor } from '../lib/search.js';
  import type { Lang, Record_ } from '../lib/types.js';
  import type { AppState } from '../state/app.svelte.js';
  import type { Homebrew } from '../state/homebrew.svelte.js';

  interface Props {
    app: AppState;
    store: Homebrew;
    kind: CardKind;
    /** The card the address opens and scrolls to; another key opens nothing. */
    openKey: string | null;
    /** The right end of the counter's row (the import button from 761 px). */
    tools?: Snippet | undefined;
  }

  const { app, store, kind, openKey, tools }: Props = $props();

  const t = $derived(app.t);
  const lang = $derived(app.lang);

  /* The open form: `new`, a card's id, or none. */
  let editing = $state<string | null>(null);
  /* The open folds, the items and the cards whose member write is in flight: page memory. */
  const open = new SvelteSet<string>();
  const pending = new SvelteSet<string>();
  const pendingCards = new SvelteSet<string>();
  /* The cards whose member fold is open: page memory. */
  const membersOpen = new SvelteSet<string>();
  const askedKey = $derived(`homebrew/${kind}`);
  const findQ = $derived(app.asked.get(askedKey) ?? '');
  /* A card the address names must show, so its arrival drops the kept text. */
  $effect(() => {
    if (!openKey) return;
    untrack(() => {
      app.keepAsked(askedKey, '');
    });
  });
  let root = $state<HTMLDivElement | undefined>(undefined);
  let newButton = $state<HTMLButtonElement | undefined>(undefined);
  const statLine = $derived(statLineFor(lang, t));
  const hay = $derived(hayFor(statLine));

  const named = (v: { en?: string | undefined; ru?: string | undefined }): string =>
    (lang === 'ru' ? v.ru || v.en : v.en || v.ru) ?? '';
  /* A card text written in one language only, shown on a screen of the other; the stored
     card keeps an empty language empty, so both are filled first, as the index does. */
  const cardTextLang = (c: CardContent): Lang | undefined => {
    const l = oneLangOf(c.rud || c.ende, c.ende || c.rud);
    return l && l !== lang ? l : undefined;
  };
  const cards = $derived(
    store.cards
      .filter((c) => c.kind === kind)
      .sort((a, b) => named(a.content).localeCompare(named(b.content), lang))
  );
  const filtering = $derived(cards.length >= LIST_SEARCH_AT);
  /* An open card form stays drawn while the query hides its card. */
  const shown = $derived.by(() => {
    const q = filtering ? foldQuery(findQ.trim()) : '';
    return q ? cards.filter((c) => editing === c.id || cardMatches(c.content, q)) : cards;
  });
  const count = $derived(
    plural(cards.length, kind === 'set' ? t.hbSetsN : t.hbRefsN, lang) +
      ' · ' +
      countOf(store.cards.length, store.cardLimit, t.hbCardsN, lang, t.ofLimit)
  );
  const records = $derived(new Map(store.records.map((r) => [r.id, r])));
  /** A member row: an own item, or a book item (`book`) whose record may be gone. */
  interface Member {
    id: string;
    name: string;
    record: Record_ | null;
    book: boolean;
  }
  /* The own items that name the card and the book items it holds, one list by name. */
  const membersOf = (c: CardRow): Member[] =>
    [
      ...cardMembers(store.items, kind, c.key).flatMap((row): Member[] => {
        const r = records.get(row.key);
        return r ? [{ id: r.id, name: nameOf(r, lang), record: r, book: false }] : [];
      }),
      ...cardItemIds(c).map((id): Member => {
        const r = app.catalog?.byId.get(id);
        return r
          ? { id, name: nameOf(r, lang), record: r, book: true }
          : { id, name: t.hbGoneItem, record: null, book: true };
      })
    ].sort((a, b) => a.name.localeCompare(b.name, lang));
  /* The picker's options: the catalog's and the own records ranked as search ranks them,
     not the members, an own item in flight, or on the Sets tab a book item of a book set. */
  const findFor =
    (c: CardRow, members: ReadonlySet<string>) =>
    (q: string): PickOption[] =>
      pendingCards.has(c.id)
        ? []
        : rankHits(
            (app.index?.searchable ?? []).filter(
              (r) =>
                !members.has(r.id) &&
                (isHomebrewRecord(r) ? !pending.has(r.id) : !(kind === 'set' && r.set))
            ),
            parseQuery(q),
            statLine,
            hay
          ).map((r) => recordOption(r, lang, t));
  const sourceOf = (c: CardRow): string => {
    const b = c.book_id === null ? undefined : store.book(c.book_id);
    return b ? named(b.content) : '';
  };

  /* The address opens its card once; a press on a fold never writes the address. */
  let handled: string | null = null;
  $effect(() => {
    const key = openKey;
    if (store.status !== 'ready' || !key || key === handled) return;
    const c = cards.find((x) => x.key === key);
    if (!c) return;
    handled = key;
    untrack(() => {
      open.add(c.id);
    });
    void tick().then(() => {
      const card = document.getElementById('hb-card-' + c.id);
      if (card) app.env.scroll.into(card, { block: 'start' });
    });
  });

  function toggle(id: string): void {
    if (open.has(id)) open.delete(id);
    else open.add(id);
  }

  /* Rule 20: the first of the given controls still in the page, else `#main`. */
  function focusOr(...els: (HTMLElement | null | undefined)[]): void {
    const next = els.find((e) => e?.isConnected) ?? document.getElementById('main');
    next?.focus();
  }

  async function remove(c: CardRow): Promise<void> {
    const name = named(c.content);
    const uses = cardMembers(store.items, c.kind, c.key).length + cardItemIds(c).length;
    const set = c.kind === 'set';
    const ask = uses
      ? (set ? t.hbDeleteSetUsed : t.hbDeleteRefUsed)
          .replace('%s', name)
          .replace('%r', plural(uses, t.hbItemsIn, lang))
      : (set ? t.hbDeleteSet : t.hbDeleteRef).replace('%s', name);
    if (!app.env.dialog.confirm(ask)) return;
    const mores = (): HTMLElement[] => [
      ...(root?.querySelectorAll<HTMLElement>('.cards > li .head .morewrap > .btn') ?? [])
    ];
    /* Counted among the drawn buttons: a row with its form open draws none. */
    const at = mores().findIndex((b) => b.closest('li')?.id === 'hb-card-' + c.id);
    app.closeErrorToast();
    const r = await store.removeCard(c);
    if (!r.ok) {
      app.say((t) => t.hbDeleteFailed, { error: true });
      return;
    }
    app.say((t) => (set ? t.hbSetDeleted : t.hbCardDeleted).replace('%s', name));
    await tick();
    const after = mores();
    focusOr(after[at], after[at - 1], newButton);
  }

  /* One item write from the row the store holds at the press; a conflict or a gone row
     reads the account again, and the next press writes from that read. `undo` puts
     «Вернуть» on the saved toast. Answers whether it saved. */
  async function write(
    row: ItemRow,
    content: HomebrewContent,
    undo?: () => void
  ): Promise<boolean> {
    const r0 = records.get(row.key);
    const name = r0 ? nameOf(r0, lang) : row.key;
    app.closeErrorToast();
    pending.add(row.key);
    try {
      const r = await store.updateItem(row, { content, book_id: row.book_id }, row.revision);
      if (r.ok) {
        app.say((t) => t.hbSaved.replace('%s', name), undoAction(undo));
      } else if (r.error === 'conflict') {
        await store.read();
        app.say((t) => t.hbItemChanged, { error: true });
      } else if (r.error === 'gone') {
        await store.read();
        app.say((t) => t.hbGone, { error: true });
      } else if (r.error === 'limit') {
        app.say((t) => limitText(r.key, r.value, t), { error: true });
      } else {
        app.say((t) => t.hbWriteFailed, { error: true });
      }
      return r.ok;
    } finally {
      pending.delete(row.key);
    }
  }

  /* The toast options of a saved member write: «Вернуть» when it can be undone (rule 10). */
  const undoAction = (
    undo: (() => void) | undefined
  ): { action?: { label: (t: typeof app.t) => string; run: () => void } } =>
    undo ? { action: { label: (t) => t.undo, run: undo } } : {};

  /* One card write from the row the store holds at the press; the store reads the account
     again on a conflict or a gone row. Answers whether it saved. */
  async function writeCard(
    cardId: string,
    change: (content: CardContent) => CardContent,
    itemName: string,
    undo?: () => void
  ): Promise<boolean> {
    const row = store.cards.find((x) => x.id === cardId);
    if (!row) return false;
    app.closeErrorToast();
    pendingCards.add(cardId);
    try {
      const r = await store.updateCard(
        row,
        { content: change(row.content), book_id: row.book_id },
        row.revision
      );
      if (r.ok) app.say((t) => t.hbSaved.replace('%s', () => itemName), undoAction(undo));
      else if (r.error === 'conflict') app.say((t) => t.hbCardChanged, { error: true });
      else if (r.error === 'gone') app.say((t) => t.hbCardGone, { error: true });
      else if (r.error === 'limit')
        app.say((t) => limitText(r.key, r.value, t), { error: true });
      else app.say((t) => t.hbWriteFailed, { error: true });
      return r.ok;
    } finally {
      pendingCards.delete(cardId);
    }
  }

  /* The card's content with the book item `id` added, or left out (`items` dropped when
     empty). */
  const withItem =
    (id: string) =>
    (content: CardContent): CardContent => ({
      ...content,
      items: [...(content.items ?? []).filter((x) => x !== id), id]
    });
  const withoutItem =
    (id: string) =>
    (content: CardContent): CardContent => {
      const out: CardContent = { ...content };
      const items = (content.items ?? []).filter((x) => x !== id);
      if (items.length) out.items = items;
      else delete out.items;
      return out;
    };

  /* A book item joins the card. A full card refuses it; a rule card also refuses an item
     that draws REFS_MAX rule cards already. A set card asks before it takes the item from
     another own set, and writes that card first, then this one; a failed second write
     leaves the item in no own set, and the next add needs no question. */
  async function addBook(c: CardRow, id: string): Promise<void> {
    const r0 = app.index?.byId.get(id);
    const name = r0 ? nameOf(r0, lang) : id;
    if (cardItemIds(c).length >= CARD_ITEMS_MAX) {
      app.say((t) => t.hbCardItemsFull.replace('%n', String(CARD_ITEMS_MAX)), { error: true });
      return;
    }
    if (kind === 'ref') {
      if (r0 && app.index && refsOf(app.index, r0).length >= REFS_MAX) {
        app.say((t) => t.hbRefsFull.replace('%s', () => name), { error: true });
        return;
      }
      await writeCard(c.id, withItem(id), name);
      return;
    }
    const was = app.index?.ownSetOf.get(id);
    const old =
      was !== undefined && was !== c.key
        ? store.cards.find((x) => x.kind === 'set' && x.key === was)
        : undefined;
    if (old) {
      const oldName = named(old.content);
      if (
        !app.env.dialog.confirm(
          t.hbMemberMoves.replace('%i', () => name).replace('%s', () => oldName)
        )
      ) {
        return;
      }
    }
    /* This card waits through both writes, so no press on it lands between them. */
    pendingCards.add(c.id);
    try {
      if (old && !(await writeCard(old.id, withoutItem(id), name))) return;
      await writeCard(c.id, withItem(id), name);
    } finally {
      pendingCards.delete(c.id);
    }
  }

  function add(c: CardRow, key: string): void {
    if (!isHomebrewKey(key)) {
      void addBook(c, key);
      return;
    }
    const row = store.item(key);
    if (!row) return;
    const r0 = records.get(key);
    const name = r0 ? nameOf(r0, lang) : key;
    if (kind === 'set') {
      const was = row.content.set;
      if (was && was !== c.key) {
        const own = store.cards.find((x) => x.kind === 'set' && x.key === was);
        const catalog = app.index?.sets[was];
        const old = own ? named(own.content) : catalog ? named(catalog) : '';
        if (
          old &&
          !app.env.dialog.confirm(
            t.hbMemberMoves.replace('%i', () => name).replace('%s', () => old)
          )
        ) {
          return;
        }
      }
      void write(row, { ...row.content, set: c.key });
      return;
    }
    const refs = row.content.refs ?? [];
    if (refs.length >= REFS_MAX) {
      app.say((t) => t.hbRefsFull.replace('%s', () => name), { error: true });
      return;
    }
    void write(row, { ...row.content, refs: [...refs, c.key] });
  }

  /* A member leaves the card. «Вернуть» adds it back from the card as the store holds it at
     that press, so an item another device moved meanwhile asks the move question; then the
     focus goes to the member «Убрать» now at `at`, the one before, or the card's picker. */
  async function drop(c: CardRow, key: string, at: number): Promise<void> {
    const undo = (): void => {
      const now = store.cards.find((x) => x.id === c.id);
      if (now) add(now, key);
    };
    let ok: boolean;
    if (!isHomebrewKey(key)) {
      const r0 = app.catalog?.byId.get(key);
      ok = await writeCard(c.id, withoutItem(key), r0 ? nameOf(r0, lang) : t.hbGoneItem, undo);
    } else {
      const row = store.item(key);
      if (!row) return;
      ok = await write(row, dropped(c, row), undo);
    }
    if (!ok) return;
    await tick();
    const card = document.getElementById('hb-card-' + c.id);
    const xs = [...(card?.querySelectorAll<HTMLElement>('.members li .btn') ?? [])];
    focusOr(xs[at], xs[at - 1], document.getElementById('hb-add-' + c.id));
  }

  /* An own member's content without this card. */
  function dropped(c: CardRow, row: ItemRow): HomebrewContent {
    const content: HomebrewContent = { ...row.content };
    if (kind === 'set') {
      delete content.set;
    } else {
      const refs = (row.content.refs ?? []).filter((k) => k !== c.key);
      if (refs.length) content.refs = refs;
      else delete content.refs;
    }
    return content;
  }

  /* A card form closes, sent or cancelled: the focus goes back to what opened it. */
  const close = (): void => {
    const was = editing;
    editing = null;
    void tick().then(() => {
      focusOr(
        was === 'new'
          ? newButton
          : document.querySelector<HTMLElement>('#hb-card-' + String(was) + ' .acts .btn')
      );
    });
  };
</script>

<div class="hbtab" bind:this={root}>
  <div class="headrow">
    <div class="add">
      {#if editing === 'new'}
        <CardForm
          {app}
          {store}
          id={'hb-card-new-' + kind}
          {kind}
          card={null}
          bookId={null}
          withBook
          guard
          onsaved={close}
          oncancel={close}
        />
      {:else}
        <Button
          variant="primary"
          size={app.band === 'narrow' ? 'sm' : 'md'}
          bind:el={newButton}
          onclick={() => {
            editing = 'new';
          }}><Icon name="plus" />{kind === 'set' ? t.hbNewSet : t.hbNewCard}</Button
        >
      {/if}
    </div>
    {#if store.cardLimit !== null || store.cards.length || tools}
      <div class="cline">
        {#if store.cardLimit !== null || store.cards.length}<p class="note">{count}</p>{/if}
        {#if tools}<span class="end">{@render tools()}</span>{/if}
      </div>
    {/if}
  </div>
  {#if filtering}
    <div class="find">
      <SearchBox
        value={findQ}
        placeholder={kind === 'set' ? t.hbFindSets : t.hbFindRules}
        oninput={(v: string) => {
          app.keepAsked(askedKey, v);
        }}
      />
    </div>
  {/if}
  {#key askedKey}
    <ResultSaid
      text={!filtering || !findQ.trim()
        ? ''
        : shown.length
          ? t.shownOf.replace('%n', String(shown.length)).replace('%m', String(cards.length))
          : t.nothing}
    />
  {/key}
  {#if !cards.length}
    <Empty title={kind === 'set' ? t.hbNoSets : t.hbNoRefs} glyph="kindItem"
      >{kind === 'set' ? t.hbNoSetsSub : t.hbNoRefsSub}</Empty
    >
  {:else if !shown.length}
    <Empty title={t.nothing} />
  {:else}
    <ul class="cards" data-primary>
      {#each shown as c (c.id)}
        {@const members = membersOf(c)}
        {@const source = sourceOf(c)}
        {@const isOpen = open.has(c.id)}
        <li id={'hb-card-' + c.id}>
          {#if editing === c.id}
            <CardForm
              {app}
              {store}
              id={'hb-card-' + c.id}
              kind={c.kind}
              card={c}
              bookId={c.book_id}
              withBook
              guard
              hint={members.length > 0
                ? plural(members.length, t.hbCardEditN, lang)
                : undefined}
              onsaved={close}
              oncancel={close}
            />
          {:else}
            <div class="head">
              <span class="name"
                ><Button
                  variant="bare"
                  caret
                  expanded={isOpen}
                  controls={'hb-card-body-' + c.id}
                  onclick={() => {
                    toggle(c.id);
                  }}>{named(c.content)}</Button
                ></span
              >
              <span class="count"
                >{plural(members.length, t.hbItemsN, lang)}{#if source}{' · ' +
                    source}{/if}</span
              >
              <span class="acts">
                <Button
                  size="sm"
                  onclick={() => {
                    editing = c.id;
                  }}>{t.edit}</Button
                >
                <MoreMenu
                  {app}
                  id={'hb-card-more-' + c.id}
                  size="sm"
                  label={t.moreOf.replace('%s', () => named(c.content))}
                >
                  {#snippet children(shut: () => void)}
                    <button
                      type="button"
                      role="menuitem"
                      tabindex="-1"
                      class="danger"
                      onclick={() => {
                        shut();
                        void remove(c);
                      }}>{t.del}</button
                    >
                  {/snippet}
                </MoreMenu>
              </span>
            </div>
            {#if isOpen}
              {@const memberKeys = new Set(members.map((m) => m.id))}
              {@const onlyIn = cardTextLang(c.content)}
              <div class="body" id={'hb-card-body-' + c.id}>
                {#if kind === 'ref' && named({ en: c.content.ensub, ru: c.content.rusub })}
                  <p class="sub">
                    <i>{named({ en: c.content.ensub, ru: c.content.rusub })}</i>
                  </p>
                {/if}
                {#if onlyIn}
                  <p class="sub">{onlyIn === 'en' ? t.textEnOnly : t.textRuOnly}</p>
                {/if}
                <div class="text mdtext" lang={onlyIn}>
                  <Markup
                    blocks={parseMarkup(named({ en: c.content.ende, ru: c.content.rud }))}
                  />
                </div>
                {#if kind === 'ref' && c.content.url}
                  <a class="url" href={c.content.url} target="_blank" rel="noopener"
                    >{c.content.url}</a
                  >
                {/if}
                <ItemPicker
                  id={'hb-add-' + c.id}
                  label={t.hbAddMember}
                  placeholder={t.hbFindOwn}
                  {t}
                  chosen={[]}
                  max={Number.MAX_SAFE_INTEGER}
                  find={findFor(c, memberKeys)}
                  onpick={(key: string) => {
                    add(c, key);
                  }}
                  onremove={() => {}}
                />
                {#if members.length}
                  {@const memberFold = foldRows(
                    members,
                    membersOpen.has(c.id),
                    ROW_FOLD_AT,
                    ROW_FOLD_AT
                  )}
                  <ul class="members">
                    {#each memberFold.rows as m, mi (m.id)}
                      <li>
                        {#if m.record}<a href={app.href(recordHref(m.record))}>{m.name}</a
                          >{#if m.book}<span class="src">{srcLabel(m.record, lang)}</span
                            >{/if}{:else}<span>{m.name}</span>{/if}
                        <Button
                          size="sm"
                          variant="ghost"
                          label={t.hbRemove.replace('%s', () => m.name)}
                          disabled={pending.has(m.id) || pendingCards.has(c.id)}
                          onclick={() => void drop(c, m.id, mi)}>{t.hbRemoveMember}</Button
                        >
                      </li>
                    {/each}
                  </ul>
                  {#if members.length > ROW_FOLD_AT}
                    <div>
                      <FoldButton
                        open={membersOpen.has(c.id)}
                        more={t.andMore.replace('%n', String(memberFold.more))}
                        {t}
                        ontoggle={() => {
                          if (membersOpen.has(c.id)) membersOpen.delete(c.id);
                          else membersOpen.add(c.id);
                        }}
                      />
                    </div>
                  {/if}
                {/if}
              </div>
            {/if}
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
</div>

<style>
  /* The create button and the counter share a row: the first card row stays inside the
     first screen at 360 px (DESIGN.md, "The First-Screen Rule"). An open form takes the row. */
  .headrow {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
    margin-bottom: 10px;
  }

  .add {
    max-width: 100%;
  }

  .add:has(:global(input)) {
    flex: 1 1 100%;
  }

  .add :global(.btn.sm) {
    height: max(40px, var(--thumb));
  }

  .find {
    margin-bottom: 12px;
  }

  .cline {
    display: flex;
    flex: 1 1 120px;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 10px;
    min-width: 0;
  }

  .note {
    margin: 0;
    font-size: var(--t-data);
    color: var(--muted);
  }

  .end {
    display: flex;
    margin-left: auto;
  }

  .end :global(.btn.sm) {
    height: max(40px, var(--thumb));
  }

  .cards,
  .members {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
  }

  /* The address key scrolls its card under the sticky top bar: `--anchor-gap` on top of
     the page's scroll padding. */
  .cards > li {
    padding: 8px 0;
    border-top: 1px solid var(--line);
    scroll-margin-top: var(--anchor-gap);
  }

  .cards > li:first-child {
    border-top: 0;
  }

  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 12px;
  }

  .name {
    font-weight: 600;
    overflow-wrap: anywhere;
    min-width: 0;
  }

  /* The fold button reads as the card's name, on a 24 px target (WCAG 2.5.8). */
  .head .name :global(.btn.bare) {
    min-height: max(24px, var(--thumb));
    color: var(--txt);
    font-size: inherit;
    font-weight: 600;
    text-align: left;
    overflow-wrap: anywhere;
  }

  .count,
  .src {
    min-width: 0;
    font-size: var(--t-data);
    color: var(--muted2);
    overflow-wrap: anywhere;
  }

  .acts {
    display: flex;
    flex-wrap: wrap;
    gap: var(--gap-sm);
    margin-left: auto;
  }

  .body {
    display: grid;
    gap: 10px;
    margin: 10px 0 4px 16px;
    padding-left: 12px;
    border-left: 1px solid var(--line);
  }

  .sub,
  .text {
    margin: 0;
    font-size: var(--t-small);
    line-height: 1.5;
    color: var(--muted);
    overflow-wrap: anywhere;
  }

  .url {
    font-size: var(--t-data);
    color: var(--gold-soft);
    overflow-wrap: anywhere;
  }

  /* A 44 px press area on touch with no line that moves. */
  @media (max-width: 600px), (pointer: coarse) {
    .url {
      padding-block: 12px;
      margin-block: -12px;
    }
  }

  .members {
    gap: 8px;
  }

  .members li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
  }

  .members a {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  /* A member's link reaches the thumb target by its padded box (DESIGN.md, "The
     Phone-First Rule"). */
  .members a {
    padding-block: max(0px, calc((var(--thumb) - 1lh) / 2));
    margin-block: min(0px, calc((1lh - var(--thumb)) / 2));
  }
</style>
