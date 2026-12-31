<script lang="ts">
  /* The list page - `#/lists/<id>` - off `renderOneList`, `moneyPickerHTML`, `listRollPanel`,
   * `rolledNoteHTML`, `listRowHTML`, `listNoteHTML`, `notePairHTML`, the list handlers, the
   * copy, `contextNote`/`onListPage`, the live drag event model, the bar's actions
   * (`batchBarHTML`) and the money panel (`moneyPanelHTML`, `guessWhy`), all in
   * `git show 23c00a6^:app.js`. */
  import { onDestroy, tick, untrack } from 'svelte';
  import { SvelteMap, SvelteSet } from 'svelte/reactivity';
  import Button from './Button.svelte';
  import CompactRow from './CompactRow.svelte';
  import Die from './Die.svelte';
  import DrawShare from './DrawShare.svelte';
  import Empty from './Empty.svelte';
  import ErrorPage from './ErrorPage.svelte';
  import Field from './Field.svelte';
  import HitNote from './HitNote.svelte';
  import Icon from './Icon.svelte';
  import ListFind from './ListFind.svelte';
  import MoreMenu from './MoreMenu.svelte';
  import NoData from './NoData.svelte';
  import NumberField from './NumberField.svelte';
  import NumRow from './NumRow.svelte';
  import LoadState from './LoadState.svelte';
  import MarkupField from './MarkupField.svelte';
  import MetaToggle from './MetaToggle.svelte';
  import PageTitle from './PageTitle.svelte';
  import Panel from './Panel.svelte';
  import PickQty from './PickQty.svelte';
  import { keepRowFocus } from './keepRowFocus.js';
  import RecordHost from './RecordHost.svelte';
  import RollResult from './RollResult.svelte';
  import RowMain from './RowMain.svelte';
  import RequestsPanel from './RequestsPanel.svelte';
  import Seg from './Seg.svelte';
  import SelAll from './SelAll.svelte';
  import SelectionBar from './SelectionBar.svelte';
  import SelMode from './SelMode.svelte';
  import SharePanel from './SharePanel.svelte';
  import SignInPrompt from './SignInPrompt.svelte';
  import Sheet from './Sheet.svelte';
  import StatusRegion from './StatusRegion.svelte';
  import SyncSaid from './SyncSaid.svelte';
  import SyncStatus from './SyncStatus.svelte';
  import QuickItem from './QuickItem.svelte';
  import { keepRowsStart } from './rowsStart.svelte.js';
  import { focusSelAll, selStart } from './selFocus.js';
  import { linkedOf, isCloudId, NAME_MAX, NOTE_MAX } from '../lib/cloudLists.js';
  import { withRecords } from '../lib/homebrew.js';
  import { sectionLabel, type Dict } from '../lib/dict.js';
  import { listFacetRows } from '../lib/facets.js';
  import {
    chosenCount,
    inForceOf,
    encodeFilter,
    LIST_GROUPS,
    toggledFilter,
    type FilterState
  } from '../lib/filters.js';
  import type { MarkupTool } from '../lib/markupEdit.js';
  import { sectionHash } from '../lib/hash.js';
  import { nameOf, selCountText } from '../lib/i18n.js';
  import { countOf } from '../lib/plural.js';
  import {
    gmOnlyCount,
    itemMeta,
    LIST_SEARCH_AT,
    narrowEntries,
    QTY_MAX,
    stockLeft,
    takenQty,
    takenTotal,
    type ListEntryMeta,
    type StoredList
  } from '../lib/lists.js';
  import {
    guessPrice,
    guessWhy,
    MONEY_MODES,
    moneyMode,
    priceText,
    reprice,
    totalParts,
    type MoneyMode
  } from '../lib/money.js';
  import { pick, rollLabel as rollLabelFor } from '../lib/roll.js';
  import { hayFor, parseQuery, statLineFor } from '../lib/search.js';
  import { entryNoteBlock, shareList, shareSelection } from '../lib/share.js';
  import type { Record_ } from '../lib/types.js';
  import type { AppState } from '../state/app.svelte.js';

  interface Props {
    app: AppState;
  }

  const { app }: Props = $props();

  /** The list's «Ещё». */
  const LIST_MORE = '.lhead-acts .morewrap > [aria-haspopup="menu"]';

  const t = $derived(app.t);

  const route = $derived(app.route);
  const cloud = $derived(app.cloudLists);

  /** The route's list as the store holds it, its entries read or not. */
  const held = $derived.by((): StoredList | null => {
    const r = route;
    if (r.kind !== 'storedList') return null;
    return cloud?.get(r.listId) ?? null;
  });
  /** Whether the store holds the list's entries' details. */
  const detail = $derived(held && cloud ? cloud.detailOf(held.id) : 'absent');
  /** The list this address shows once its entries are read, or `null`. */
  const own = $derived(held && detail === 'ready' ? held : null);
  /* The page reads the list's entries once; after a failure only «Повторить» reads again. */
  $effect(() => {
    if (held && cloud && detail === 'absent') void cloud.detail([held.id]);
  });

  /* A close asks while a write waits for the network, or while a session end holds writes
     (most phone browsers ignore it). */
  $effect(() =>
    app.env.page.guardUnload(
      () => cloud?.sync === 'failed' || (app.held !== null && app.held.ops.length > 0)
    )
  );

  /* The records of the items the list links from other accounts join this page's index:
     the store's edits keep the object, so a note or a quantity typed keeps the index too. */
  const linkedMap = $derived(own ? linkedOf(own) : null);
  const index = $derived(
    app.index && linkedMap ? withRecords(app.index, [], Object.values(linkedMap)) : app.index
  );
  /* A `#/lists/<uuid>` the account store does not hold (yet). */
  const cloudAddress = $derived(
    route.kind === 'storedList' && isCloudId(route.listId) && cloud !== null
  );
  const byId = (id: string): Record_ | undefined => index?.byId.get(id);
  const items = $derived(
    own ? own.ids.map(byId).filter((it): it is Record_ => it != null) : []
  );
  /** The rows the page draws. A row with no record draws as the key and «Предмет не
   *  загружен»; the count, the roll and the position box count every stored entry
   *  (docs/specs/FEATURES.md, "Own items in lists"). */
  const rows = $derived.by((): { id: string; it: Record_ | null }[] =>
    own ? own.ids.map((id) => ({ id, it: byId(id) ?? null })) : []
  );
  const qtyById = $derived(
    Object.fromEntries((own?.ids ?? []).map((id) => [id, metaOf(id).qty ?? 0]))
  );
  /* Up to 760 px a row folds; up to 999 px the head keeps the notes behind a toggle and
     the price switch in «Ещё» (docs/specs/FEATURES.md, "Lists"). */
  const narrow = $derived(app.band === 'narrow');
  const compactHead = $derived(app.band !== 'wide');

  /* Rule 20: the head changes at 761 and 1000 px. A focus on a control that leaves goes to
     the name field in its new form, else to «Ещё». Read before the head redraws. */
  let wasBand: string | null = null;
  $effect.pre(() => {
    const now = app.band;
    untrack(() => {
      const moved = wasBand !== null && wasBand !== now;
      wasBand = now;
      const at = document.activeElement;
      if (!moved || !at?.closest('.lhead')) return;
      const name = at.classList.contains('titleinput');
      void tick().then(() => {
        if (document.activeElement !== document.body) return;
        document.querySelector<HTMLElement>(name ? '.titleinput' : LIST_MORE)?.focus();
      });
    });
  });

  /* The search text is kept for the tab, per list; the filter is page memory. Neither is
     in the address (docs/specs/STATE.md, "Filters"). */
  const askedKey = $derived(route.kind === 'storedList' ? `list/${route.listId}` : 'list/');
  const q = $derived(app.asked.get(askedKey) ?? '');
  let facets = $state<FilterState>({});
  let filterOpen = $state(false);
  /* Latched per list, as on `#/s/`: the control that has the focus never leaves. */
  let finding = $state(false);
  let filterToggle = $state<HTMLButtonElement | undefined>(undefined);
  /* The compact rows a press unfolded, by entry id; memory only. */
  const openRows = new SvelteSet<string>();
  /* The roll panel opens from the action row, or from «Ещё» up to 760 px. */
  let rollOpen = $state(false);
  /* The note areas open for editing, by entry id or `list`, and the note each shows;
     page memory only (docs/specs/FEATURES.md, "Lists"). */
  const editing = new SvelteSet<string>();
  const noteKinds = new SvelteMap<string, 'note' | 'hnote'>();
  /* The entry whose row «Показать в списке» lit, for 1.5 s. */
  let flashId = $state<string | null>(null);
  const facRows = $derived(listFacetRows(items, t, app.lang));
  const inForce = $derived(inForceOf(facRows, facets));
  const terms = $derived(parseQuery(q));
  const statLine = $derived(statLineFor(app.lang, t));
  const hay = $derived(hayFor(statLine));
  const narrowed = $derived(terms.length > 0 || chosenCount(inForce, LIST_GROUPS) > 0);
  /* What the reader asked for: a new answer draws in steps again (`DrawShare`). */
  const fresh = $derived(`${askedKey}|${encodeFilter(inForce, LIST_GROUPS)}|${q}`);
  keepRowsStart(
    () => app,
    () => fresh
  );
  /** The rows drawn, each with `at`, its true place in the list. */
  const shownRows = $derived(narrowEntries(rows, inForce, terms, statLine, hay));
  $effect(() => {
    if (
      !finding &&
      own &&
      (own.ids.length >= LIST_SEARCH_AT || q !== '' || chosenCount(inForce, LIST_GROUPS) > 0)
    )
      finding = true;
  });
  /* An entry that leaves the list takes its unfolded mark with it. */
  $effect(() => {
    const ids = new Set(own?.ids ?? []);
    untrack(() => {
      for (const id of [...openRows]) if (!ids.has(id)) openRows.delete(id);
    });
  });

  function flipRow(id: string): void {
    if (openRows.has(id)) openRows.delete(id);
    else openRows.add(id);
  }

  function pickFacet(group: string, value: string): void {
    facets = toggledFilter(facRows, inForce, group, value);
  }

  /* Rule 20: «Сбросить всё» leaves with the empty state; the focus goes to «Фильтры», else
     the search box, else `#main`. */
  async function resetFromEmpty(): Promise<void> {
    app.keepAsked(askedKey, '');
    facets = {};
    await tick();
    (
      (filterToggle?.isConnected ? filterToggle : null) ??
      document.querySelector<HTMLElement>('.lfind input[type="search"]') ??
      document.getElementById('main')
    )?.focus();
  }

  /* The page draws only signed in (an account list), so «Печать» always stores a set: of the
     whole list, or of the ticked entries with their taken counts. */
  async function pressPrint(
    ids: readonly string[] = own?.ids ?? [],
    qty: Readonly<Record<string, number>> = qtyById
  ): Promise<void> {
    if (!own) return;
    await app.print([...ids], qty);
    /* Rule 20: the move to `/p/<id>` removed the pressed control. */
    await tick();
    if (document.activeElement === document.body) document.getElementById('main')?.focus();
  }

  /* Local state. `roll` is the live `S.listRoll.n` for this list, but kept in
     the component rather than in app memory - a recorded difference (a roll
     made, then a navigation away and back, shows an empty field here and the
     result there); `noteOpen` is the live `S.keepOpen['rnote:...']`, a
     person's own fold/unfold per entry. `guess` and `rp` are the live
     `S.guess`/`S.rp` (default `false`/`-20`) the same way: the panel's own
     open state and a typed percentage forget themselves on a navigation away
     and back here, where the live app's app-wide memory keeps them.
     `dragId`/`dragMark` have no live counterpart at all - they exist only
     to drive the three drag classes off the port's callbacks, since Svelte
     drops a scoped rule no template element can match and `npm run check`
     fails it as dead CSS if the port toggled them itself. */
  const lsel = new SvelteSet<string>();
  /* A ticked row's taken count, when the person narrowed it below the stock
     - the twin of `app.picked` for this page's own selection, cleared with
     it. */
  const picked = new SvelteMap<string, number>();

  let roll = $state(0);
  let guess = $state(false);
  let rp = $state(-20);
  let rowsEl = $state<HTMLDivElement | undefined>(undefined);
  /* The id of the entry being dragged, captured when the drag starts. */
  let dragId = $state<string | null>(null);
  let dragMark = $state<{ over: number; where: 'before' | 'after' } | null>(null);
  let said = $state('');
  /* The move is said once, then the region empties, so a reader does not meet it later. */
  $effect(() => {
    if (!said) return;
    const off = setTimeout(() => {
      said = '';
    }, 1000);
    return () => {
      clearTimeout(off);
    };
  });

  /* "after 3" and "before 4" are one insertion point, so both sides of the
     gap light. `dropGap` is the number of rows above that place. */
  const dropGap = $derived(
    dragMark === null ? -1 : dragMark.where === 'before' ? dragMark.over : dragMark.over + 1
  );

  const hitRow = $derived(roll >= 1 && roll <= rows.length ? (rows[roll - 1] ?? null) : null);
  const hit = $derived(hitRow?.it ?? null);
  const rollLabel = $derived(rollLabelFor(rows.length, t));

  const mode = $derived(moneyMode(own));
  const priced = $derived.by((): boolean => {
    const l = own;
    return l ? l.ids.some((id) => (itemMeta(l, id).gold ?? 0) > 0) : false;
  });

  /** The ticked ids, in list order - the live `batchBarHTML`'s own `ids`. */
  const ticked = $derived(own ? own.ids.filter((id) => lsel.has(id)) : []);
  const pricedCount = $derived(ticked.filter((id) => (metaOf(id).gold ?? 0) > 0).length);
  const takenOf = (id: string): number => takenQty(metaOf(id), picked.get(id));
  const taken = $derived(takenTotal(ticked, metaOf, takenOf));
  const printTicked = (): Promise<void> =>
    pressPrint(ticked, Object.fromEntries(ticked.map((id) => [id, takenOf(id)])));
  const total = $derived(totalParts(taken, mode, app.lang, t));
  const gmN = $derived(gmOnlyCount(own?.ids ?? [], metaOf));
  const tickedShown = $derived(ticked.length - gmOnlyCount(ticked, metaOf));
  const gmOnlyText = $derived(
    (tickedShown > 0 || !ticked.length ? t.gmOnlyHide : t.gmOnlyShow).replace(
      '%n',
      String(ticked.length)
    )
  );

  /* The first priced entry in the chosen mode: the price switch's «Например». */
  const priceSample = $derived.by((): string => {
    const l = own;
    const id = l?.ids.find((x) => (itemMeta(l, x).gold ?? 0) > 0);
    return l && id ? priceText(itemMeta(l, id).gold ?? 0, mode, app.lang) : '';
  });

  function metaOf(id: string): ListEntryMeta {
    return own ? itemMeta(own, id) : {};
  }

  /** The note an area shows: the one the person switched to while it is open, else the
   *  players' note unless only the GM note is filled. */
  function kindOf(key: string, o: { note?: string | undefined; hnote?: string | undefined }) {
    return noteKinds.get(key) ?? (!o.note && o.hnote ? 'hnote' : 'note');
  }

  /** Opens or closes a note area; open, its field takes the focus once mounted. */
  function toggleArea(
    key: string,
    o: { note?: string | undefined; hnote?: string | undefined }
  ) {
    if (editing.has(key)) {
      editing.delete(key);
      noteKinds.delete(key);
      return;
    }
    noteKinds.set(key, kindOf(key, o));
    editing.add(key);
    void tick().then(() => {
      document.getElementById(`note-${key}-${kindOf(key, o)}`)?.focus();
    });
  }

  /** Shows the other note of an area. The shown note is already in the store: every
   *  keystroke writes through `noteInput`, so the switch drops no edit. The focus stays on
   *  the pressed option (docs/specs/FEATURES.md, "Lists"). */
  function switchKind(key: string, kind: 'note' | 'hnote'): void {
    noteKinds.set(key, kind);
  }

  /** «Готово»: the area closes and the focus returns to the control that opened it. */
  function closeArea(key: string): void {
    editing.delete(key);
    noteKinds.delete(key);
    void tick().then(() => {
      const at = document.querySelector(`[data-note-open="${key}"]`);
      (at instanceof HTMLButtonElement ? at : at?.querySelector('button'))?.focus();
    });
  }

  /** «Показать в списке»: the rolled entry's row scrolls into view, lights for 1.5 s and
   *  takes the focus; a search or a filter that hides it is cleared first. */
  async function showInList(id: string): Promise<void> {
    if (!own?.ids.includes(id)) return;
    if (!rowAt(id)) {
      app.keepAsked(askedKey, '');
      facets = {};
      await tick();
    }
    const row = rowAt(id);
    if (!row) return;
    row.scrollIntoView({ block: 'center' });
    row
      .querySelector<HTMLElement>('button.row-main, button.cbody')
      ?.focus({ preventScroll: true });
    flashId = id;
    setTimeout(() => {
      if (flashId === id) flashId = null;
    }, 1500);
  }

  /** The drawn row of an entry; none when the list, a search or a filter does not hold it. */
  function rowAt(id: string): HTMLElement | null {
    const at = own?.ids.indexOf(id) ?? -1;
    return rowsEl?.querySelector<HTMLElement>(`.lrow[data-index="${String(at)}"]`) ?? null;
  }

  /* Rule 20: «Вернуть» leaves with its toast. After the toast's own focus move (a `tick`),
     the focus goes to the restored row; a row not drawn leaves it where the toast put it. */
  function focusRestored(id: string): void {
    setTimeout(() => {
      rowAt(id)
        ?.querySelector<HTMLElement>('button.row-main, button.cbody, .morewrap > button')
        ?.focus();
    }, 0);
  }

  /* ---------- handlers, each the live one by line ---------- */

  /* A pasted line break becomes one space: a stored name holds none. */
  function rename(e: Event): void {
    const el = e.currentTarget as HTMLInputElement | HTMLTextAreaElement;
    if (own) cloud?.rename(own.id, el.value.replace(/\s*\n\s*/g, ' '));
  }

  /** From 1000 px the name field takes the height of its whole text: on mount, on each
   *  typed or stored value and when its width changes. */
  function fitName(
    ta: HTMLTextAreaElement,
    value: string
  ): { update(v: string): void; destroy(): void } {
    let last = value;
    const fit = (): void => {
      ta.style.height = 'auto';
      ta.style.height = `${String(ta.scrollHeight + ta.offsetHeight - ta.clientHeight)}px`;
    };
    fit();
    ta.addEventListener('input', fit);
    let width = ta.clientWidth;
    const watch =
      typeof ResizeObserver === 'function'
        ? new ResizeObserver(() => {
            if (ta.clientWidth === width) return;
            width = ta.clientWidth;
            fit();
          })
        : null;
    watch?.observe(ta);
    return {
      update(v: string) {
        if (v === last) return;
        last = v;
        void tick().then(fit);
      },
      destroy() {
        ta.removeEventListener('input', fit);
        watch?.disconnect();
      }
    };
  }

  async function copyList(): Promise<void> {
    const l = own;
    if (!l || !index) return;
    const { text, html } = shareList(l, index, app.lang, t);
    await app.copied(
      () => app.env.clipboard.writeRich({ html, plain: text }),
      (t) => t.listCopied
    );
  }

  function del(): void {
    const l = own;
    if (!l) return;
    const name = l.name;
    /* For good: the confirm names the share links, and there is no undo. */
    if (!app.env.dialog.confirm(t.deleteCloudConfirm.replace('%s', l.name))) return;
    cloud?.remove(l.id);
    app.go('#/lists');
    app.say((t) => t.listDeleted.replace('%s', name));
  }

  function pickMoney(mode2: MoneyMode): void {
    if (own) cloud?.setMoney(own.id, mode2);
  }

  /* Auto-size: the module-level rule (`git show 23c00a6^:app.js`) - skip a hand-resized
     or hidden box, otherwise grow to content up to the ceiling. */
  function autoSize(ta: HTMLTextAreaElement | null | undefined): void {
    if (!ta || ta.dataset['manual']) return;
    if (!ta.offsetParent) return;
    ta.style.height = 'auto';
    const frame = ta.offsetHeight - ta.clientHeight;
    ta.style.height = `${String(Math.min(ta.scrollHeight + frame, 320))}px`;
  }

  /** The list note (`key === 'list'`) writes through `setNote`; an entry
   *  note (`key` is the entry's id) writes through `setMeta`, trimmed - the
   *  live app trims the entry note on input but not the list note (`setNote`
   *  trims it itself, on write). */
  function noteInput(key: string, kind: 'note' | 'hnote', e: Event): void {
    const el = e.currentTarget as HTMLTextAreaElement;
    autoSize(el);
    const l = own;
    if (!l) return;
    if (key === 'list') cloud?.setNote(l.id, kind, el.value);
    else cloud?.setMeta(l.id, key, kind, el.value.trim());
  }

  /** «Очистить», the live `data-note-clear` handler (`git show 23c00a6^:app.js`): empty the
   *  area's textarea through a synthetic `input` event, so the same handler above
   *  updates the model, the storage and the address - no second copy of that
   *  logic here. The undo writes through the store instead: an event on a detached
   *  textarea reaches no handler (Svelte delegates `input` to the root). */
  function clearNote(key: string, kind: 'note' | 'hnote'): void {
    const ta = document.getElementById(`note-${key}-${kind}`);
    const l = own;
    if (!(ta instanceof HTMLTextAreaElement) || !l) return;
    const was = ta.value;
    if (!was) return;
    const at = cloud;
    if (!at) return;
    const listId = l.id;
    ta.value = '';
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    app.say((t) => t.noteCleared, {
      action: {
        label: (t) => t.undo,
        run: () => {
          if (key === 'list') {
            at.setNote(listId, kind, was);
            return;
          }
          /* An entry another tab removed meanwhile gets no meta back. */
          if (at.get(listId)?.ids.includes(key)) at.setMeta(listId, key, kind, was.trim());
        }
      }
    });
  }

  /** The live `data-remove` handler (`git show 23c00a6^:app.js`): remember everything
   *  needed to put the entry back exactly where it was, then offer to. */
  function removeEntry(id: string, it: Record_ | null, i: number): void {
    const l = own;
    if (!l) return;
    const meta = { ...itemMeta(l, id) };
    const listId = l.id;
    const into = cloud;
    if (!into) return;
    into.removeEntry(listId, id);
    app.say((t, lang) => t.removedItem.replace('%s', it ? nameOf(it, lang) : id), {
      action: {
        label: (t) => t.undo,
        run: () => {
          into.restoreEntry(listId, id, i, meta);
          focusRestored(id);
        }
      }
    });
  }

  /** The live `change` handler on the position field (`git show 23c00a6^:app.js`): an
   *  out-of-range or non-numeric value is rejected by putting the field's own
   *  position back - there is nothing to re-render to, since the value is
   *  already right. */
  function setPos(id: string, i: number, e: Event): void {
    const el = e.currentTarget as HTMLInputElement;
    const l = own;
    if (!l) return;
    const n = parseInt(el.value, 10);
    if (!(n >= 1) || n > l.ids.length) {
      el.value = String(i + 1);
      return;
    }
    /* `change` also fires on blur: then the reader chose where the focus goes. */
    const inField = document.activeElement === el;
    if (!cloud?.move(l.id, id, n - 1)) return;
    announceMove(id, n - 1);
    /* Rule 20: the moved row's node leaves and returns, which drops the focus. */
    void tick().then(() => {
      if (inField && document.activeElement === document.body)
        rowAt(id)?.querySelector<HTMLElement>('.lrow-n')?.focus();
    });
  }

  /** Fills the live region with the record's new position, after a move that
   *  actually happened. Both facts are plain nominals - a name and two
   *  numbers - so no Russian word has to agree with the record's gender
   *  (docs/specs/I18N.md, "Rules"). */
  function announceMove(id: string, to: number): void {
    const l = own;
    const it = byId(id);
    if (!l) return;
    said = t.movedItem
      .replace('%s', it ? nameOf(it, app.lang) : id)
      .replace('%n', String(to + 1))
      .replace('%m', String(l.ids.length));
  }

  /* Held to 0..QTY_MAX, the most an entry stores, so the stored stock and the field
     never disagree. The field is written back because a clamp
     that stores an unchanged value draws nothing new ("99" then "0"). */
  function setQty(id: string, e: Event): void {
    const el = e.currentTarget as HTMLInputElement;
    const typed = parseInt(el.value, 10) || 0;
    const qty = Math.max(0, Math.min(typed, QTY_MAX));
    if (qty !== typed) el.value = qty ? String(qty) : '';
    if (own) cloud?.setMeta(own.id, id, 'qty', qty);
  }
  function setGold(id: string, e: Event): void {
    const el = e.currentTarget as HTMLInputElement;
    if (own) cloud?.setMeta(own.id, id, 'gold', parseInt(el.value, 10) || 0);
  }

  function rollNow(): void {
    roll = pick(rows.length, app.env.random);
  }
  function setRoll(n: number): void {
    roll = n;
  }
  function clearRoll(): void {
    roll = 0;
  }

  function pickRow(id: string, on: boolean): void {
    if (on) lsel.add(id);
    else {
      lsel.delete(id);
      picked.delete(id);
    }
  }
  /* «Все» ticks the drawn rows only. */
  function pickAll(on: boolean): void {
    lsel.clear();
    picked.clear();
    if (on) for (const row of shownRows) lsel.add(row.id);
  }

  /** The page's own ticks for «Все». */
  const ownTicks = $derived({
    total: shownRows.length,
    picked: ticked.length,
    onall: pickAll
  });

  /* A tick the search or the filter hides leaves the selection, so the bar never deletes a
     row out of sight (docs/specs/FEATURES.md, "Account and browser lists"). */
  $effect(() => {
    const shown = new Set(shownRows.map((r) => r.id));
    untrack(() => {
      for (const id of [...lsel]) {
        if (!shown.has(id)) {
          lsel.delete(id);
          picked.delete(id);
        }
      }
    });
  });

  /* The selection mode: the ticks draw only in it, and its bar is this page's own, drawn
     in the bar's one place through `app.pageBar`. Leaving it drops the ticks. */
  $effect(() => {
    if (app.selecting) return;
    untrack(() => {
      lsel.clear();
      picked.clear();
      guess = false;
    });
  });
  $effect(() => {
    const on = !!own && app.selecting;
    untrack(() => {
      app.pageBar = on ? listBar : null;
    });
  });
  onDestroy(() => {
    app.pageBar = null;
  });

  /* «Выбрать» opens the mode and closes the share panel; the focus moves to «Все». */
  async function startSelecting(): Promise<void> {
    app.pageBar = listBar;
    app.selecting = true;
    sharing = false;
    await tick();
    focusSelAll();
  }

  /* «Снять выделение» leaves it; the focus returns to «Выбрать», else `#main`. */
  async function leaveSelecting(): Promise<void> {
    app.clearSel();
    await tick();
    (selStart() ?? document.getElementById('main'))?.focus();
  }

  /** Copies the ticked rows, in list order, with each taken count and unit
   *  price and the total line - the shared page's bar copy, on this page. */
  async function copyTicked(): Promise<void> {
    if (!index) return;
    const recs = ticked.map(byId).filter((it): it is Record_ => it != null);
    if (!recs.length) return;
    const { text, html } = shareSelection(recs, index, app.lang, { metaOf, takenOf, mode, t });
    await app.copied(
      () => app.env.clipboard.writeRich({ html, plain: text }),
      (t) => t.selCopied
    );
  }

  /* ---------- the actions under a ticked selection (`git show 23c00a6^:app.js`) ---------- */

  let guessBtn = $state<HTMLButtonElement | undefined>(undefined);
  function toggleGuess(): void {
    guess = !guess;
  }
  /* The price sheet closes with the last tick. */
  $effect(() => {
    if (!ticked.length) guess = false;
  });
  /* Rule 20: the sheet's close returns the focus to «Цены». */
  function closeGuess(): void {
    guess = false;
    void tick().then(() => {
      guessBtn?.focus();
    });
  }

  /**
   * The shape all three batch price actions below repeated: for every
   * ticked row, ask `next(id)` for a new gold value - `undefined` skips the
   * row (no eligible price, or nothing to change) - remember what it was,
   * write it, and if anything actually changed, toast `msg(n, t)` with an undo
   * that puts every touched row's old value back. Returns how many rows
   * changed, since `applyGuess` alone has a further thing to do only on
   * success (fold its own panel).
   */
  function goldEdit(
    next: (id: string) => number | undefined,
    msg: (n: number, t: Dict) => string
  ): number {
    const l = own;
    if (!l) return 0;
    const into = cloud;
    if (!into) return 0;
    const before: Record<string, number> = {};
    let n = 0;
    for (const id of ticked) {
      const v = next(id);
      if (v === undefined) continue;
      before[id] = metaOf(id).gold ?? 0;
      into.setMeta(l.id, id, 'gold', v);
      n++;
    }
    if (n) {
      app.say((t) => msg(n, t), {
        action: {
          label: (t) => t.repriceUndo,
          run: () => {
            for (const [id, gold] of Object.entries(before))
              into.setMeta(l.id, id, 'gold', gold);
          }
        }
      });
    }
    return n;
  }

  /** The live `data-guess-apply` handler: every ticked row a band
   *  can be guessed for gets its gold set to the guessed price. */
  function applyGuess(): void {
    if (!index) return;
    const idx = index;
    const n = goldEdit(
      (id) => {
        const it = byId(id);
        const v = it ? guessPrice(it, idx.rarityOf) : 0;
        return v || undefined;
      },
      (count, t) => `${t.guessDone} (${String(count)})`
    );
    if (n) closeGuess();
  }

  /** The live `data-reprice` handler: every ticked, priced row
   *  shifts by `rp` percent. */
  function repriceTicked(): void {
    if (!rp) return;
    const pct = rp;
    goldEdit(
      (id) => {
        const gold = metaOf(id).gold ?? 0;
        return gold > 0 ? reprice(gold, pct) : undefined;
      },
      (n, t) => `${t.repriceDone} (${pct > 0 ? '+' : ''}${String(pct)}%, ${String(n)})`
    );
  }

  /** The live `data-batch-clearprice` handler: every ticked,
   *  priced row loses its price. */
  function clearPrices(): void {
    goldEdit(
      (id) => {
        const gold = metaOf(id).gold ?? 0;
        return gold > 0 ? 0 : undefined;
      },
      (_, t) => t.batchNoPrice
    );
  }

  /** The live `data-batch-del` handler, by the taken count: a
   *  row taken whole leaves the list, a row taken in part keeps the rest of
   *  its stock. Remembers every ticked row's own position and meta, so the
   *  one undo puts a removed row back exactly where it was and gives a
   *  lowered row its stock back. */
  function batchDelete(): void {
    const l = own;
    if (!l) return;
    const gone: { id: string; at: number; meta: ListEntryMeta; left: number }[] = [];
    l.ids.forEach((id, i) => {
      if (!lsel.has(id)) return;
      const meta = { ...itemMeta(l, id) };
      gone.push({ id, at: i, meta, left: stockLeft(meta, takenOf(id)) });
    });
    if (!gone.length) return;
    const into = cloud;
    if (!into) return;
    for (const g of gone) {
      if (g.left > 0) into.setMeta(l.id, g.id, 'qty', g.left > 1 ? g.left : 0);
      else into.removeEntry(l.id, g.id);
    }
    lsel.clear();
    picked.clear();
    const n = gone.length;
    app.say((t) => `${t.batchDeleted} (${String(n)})`, {
      action: {
        label: (t) => t.undo,
        run: () => {
          for (const g of gone) {
            if (g.left > 0) into.setMeta(l.id, g.id, 'qty', g.meta.qty ?? 0);
            else into.restoreEntry(l.id, g.id, g.at, g.meta);
          }
          const first = gone[0];
          if (first) focusRestored(first.id);
        }
      }
    });
  }

  /** The bar's «Скрыть от игроков» / «Показать игрокам»: hides every ticked
   *  entry while any of them is shown to players, else shows them all. Keeps
   *  the ticks; the undo puts back only the entries the press changed. */
  function gmOnlyTicked(): void {
    const l = own;
    if (!l || !cloud) return;
    const into = cloud;
    const listId = l.id;
    const on = tickedShown > 0;
    const changed = ticked.filter((id) => (metaOf(id).gmOnly === true) !== on);
    for (const id of changed) into.setGmOnly(listId, id, on);
    const n = changed.length;
    if (!n) return;
    app.say((t) => (on ? t.gmOnlyHidden : t.gmOnlyShown).replace('%n', String(n)), {
      action: {
        label: (t) => t.undo,
        run: () => {
          for (const id of changed) into.setGmOnly(listId, id, !on);
        }
      }
    });
  }

  /* Drag through the `nativeDrag` port's live event model (`git show 23c00a6^:app.js`):
     the port owns every listener and the edge-scroll loop, and reports back
     which row is being dragged and where it would land so the template can
     drive the three classes below off state rather than off a class the port
     would have to toggle itself. Keyed on the list's id, not the list, so a
     storage merge mid-drag does not unbind a live drag; the drop moves the
     id captured at `dragstart`, not whatever row now sits at its index. */
  const ownId = $derived(own?.id);
  /* A hand-resized note box's height by its id (`note-<key>-<kind>`), so a
     row's box that unmounts on a fold keeps the height when it comes back. */
  // eslint-disable-next-line svelte/prefer-svelte-reactivity -- read at a box's mount, never drawn
  const handHeight = new Map<string, string>();
  const NOTE_TOOLS: readonly MarkupTool[] = ['bold', 'italic', 'ul', 'ol'];
  /* A note box's text while the person edits it, by box id; memory only. */
  const drafts = new SvelteMap<string, string>();
  /* The page is keyed on the list id (`App.svelte`), so its memory, the hand heights
     keyed by record id included, starts empty on another list. */
  let sharing = $state(false);
  let quick = $state(false);
  let quickBtn = $state<HTMLElement | undefined>(undefined);
  $effect(() => {
    const el = rowsEl;
    const listId = ownId;
    if (!el || !listId) return;
    return app.env.drag.bind(el, {
      onDrop: (_from, to) => {
        const id = dragId;
        if (id !== null && cloud?.move(listId, id, to)) announceMove(id, to);
      },
      onDrag: (from) => {
        dragId = rows[from]?.id ?? null;
      },
      onOver: (over, where) => {
        dragMark = where ? { over, where } : null;
      },
      onEnd: () => {
        dragId = null;
        dragMark = null;
      }
    });
  });

  /* The live `pointerdown`/`pointerup` pair (`git show 23c00a6^:app.js`): a box whose
     height actually changed between the two is the person's own resize, and
     auto-sizing must not undo it on the next keystroke. */
  $effect(() => {
    let dragging: { ta: HTMLTextAreaElement; h: number } | null = null;
    const sel = '.narea textarea';
    const onDown = (e: PointerEvent): void => {
      const ta = (e.target as HTMLElement).closest<HTMLTextAreaElement>(sel);
      dragging = ta ? { ta, h: ta.offsetHeight } : null;
    };
    const onUp = (): void => {
      const d = dragging;
      dragging = null;
      if (!d || !d.ta.isConnected || d.ta.offsetHeight === d.h) return;
      d.ta.dataset['manual'] = '1';
      if (d.ta.id) handHeight.set(d.ta.id, d.ta.style.height);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('pointerup', onUp);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('pointerup', onUp);
    };
  });

  /* The store trims a note on write, so a box keeps the person's text as a draft while
     it has focus; a stored change from elsewhere replaces it only in a box without focus. */
  function noteBox(
    node: HTMLElement,
    text: string
  ): { update(v: string): void; destroy(): void } {
    let last = text;
    const ta = node.querySelector('textarea');
    const id = ta?.id ?? '';
    /* A focused box holds a draft from its first focus, so a stored change cannot reach it. */
    const hold = (): void => {
      if (ta && !drafts.has(id)) drafts.set(id, ta.value);
    };
    /* Leaving the box shows the stored note when another write landed during the focus. */
    const settle = (e: FocusEvent): void => {
      if (node.contains(e.relatedTarget as Node | null)) return;
      const draft = drafts.get(id);
      if (!ta || draft === undefined || draft.trim() === last) return;
      drafts.delete(id);
      void tick().then(() => {
        autoSize(ta);
      });
    };
    node.addEventListener('focusin', hold);
    node.addEventListener('focusout', settle);
    /* Each box sizes itself at mount and on a write: a walk over every box on
       each edit of the list cost every keystroke a layout read per box. */
    void tick().then(() => {
      if (!ta) return;
      const h = handHeight.get(id);
      if (h) {
        ta.style.height = h;
        ta.dataset['manual'] = '1';
      } else autoSize(ta);
    });
    return {
      update(v: string) {
        if (v === last) return;
        last = v;
        if (!ta || node.contains(document.activeElement)) return;
        const draft = drafts.get(id);
        if (draft !== undefined && draft.trim() !== v) drafts.delete(id);
        void tick().then(() => {
          autoSize(ta);
        });
      },
      destroy() {
        node.removeEventListener('focusin', hold);
        node.removeEventListener('focusout', settle);
        drafts.delete(id);
      }
    };
  }
</script>

{#snippet noteArea(o: { note?: string | undefined; hnote?: string | undefined }, key: string)}
  {@const kind = kindOf(key, o)}
  {@const id = `note-${key}-${kind}`}
  {@const caption = kind === 'note' ? t.notePub : t.noteHid}
  {@const stored = (kind === 'note' ? o.note : o.hnote) ?? ''}
  <!-- One area per entry and one for the list: the switch picks the note it shows
       (docs/specs/FEATURES.md, "Lists"). -->
  <div class="narea" class:gm={kind === 'hnote'}>
    <div class="nswitch">
      <Seg
        neutral
        small
        label={t.noteKind}
        options={[
          { value: 'note', label: t.notePub, filled: o.note ? t.noteFilled : undefined },
          { value: 'hnote', label: t.noteHid, filled: o.hnote ? t.noteFilled : undefined }
        ]}
        value={kind}
        onchange={(k: 'note' | 'hnote') => {
          switchKind(key, k);
        }}
      />
      <span class="ncap" id="{id}-hint"
        >{kind === 'note' ? t.noteSeenByPlayers : t.noteNotSeen}</span
      >
    </div>
    {#key id}
      <!-- The pressed option shows the caption; the field is named by it. -->
      <div class="nfield" use:noteBox={stored}>
        <label class="vh" for={id}>{caption}</label>
        <MarkupField
          bind:value={
            () => drafts.get(id) ?? stored,
            (v: string) => {
              drafts.set(id, v);
            }
          }
          {id}
          rows={3}
          maxlength={NOTE_MAX}
          placeholder={kind === 'note'
            ? key === 'list'
              ? t.listNotePhPub
              : t.notePhPub
            : key === 'list'
              ? t.listNotePhHid
              : t.notePhHid}
          describedby="{id}-hint"
          label={caption}
          tools={NOTE_TOOLS}
          preview
          {t}
          oninput={(e: Event) => {
            noteInput(key, kind, e);
          }}
        />
      </div>
    {/key}
    <div class="nacts">
      <Button
        size="sm"
        onclick={() => {
          closeArea(key);
        }}>{t.noteDone}</Button
      >
      <Button
        size="sm"
        variant="bare"
        onclick={() => {
          clearNote(key, kind);
        }}>{t.noteClear}</Button
      >
    </div>
  </div>
{/snippet}

<!-- A closed note area: each filled note read-only, the GM note in its GM box. -->
{#snippet readNotes(
  o: { note?: string | undefined; hnote?: string | undefined },
  fold: boolean = narrow
)}
  <HitNote icon="eye" label={t.notePub} text={o.note} {t} {fold} />
  <HitNote icon="eyeOff" label={t.noteHid} text={o.hnote} gm {t} {fold} />
{/snippet}

{#snippet prices()}
  <Button
    size="sm"
    on={guess}
    caret
    expanded={guess}
    disabled={!ticked.length}
    bind:el={guessBtn}
    onclick={toggleGuess}>{t.batchMoney}</Button
  >
{/snippet}

<!-- The owner's selection bar, drawn by `SelBar` through `app.pageBar` (a top-level snippet,
     so the script can hand it over): the ticks are this page's own. -->
{#snippet listBar()}
  {#if own}
    <SelectionBar
      {app}
      total={shownRows.length}
      picked={ticked.length}
      count={selCountText(ticked.length, taken.pieces, app.lang, t)}
      sum={total}
      onall={pickAll}
      onclear={() => void leaveSelecting()}
      onuntick={() => {
        pickAll(false);
      }}
    >
      {#snippet actions()}
        {@render prices()}
        <Button
          size="sm"
          title={t.printHint}
          disabled={!ticked.length || app.printing}
          onclick={() => void printTicked()}><Icon name="print" />{t.print}</Button
        >
        <Button size="sm" disabled={!ticked.length} onclick={() => void copyTicked()}
          ><Icon name="copy" />{t.copyText}</Button
        >
        <Button size="sm" disabled={!ticked.length} onclick={gmOnlyTicked}>{gmOnlyText}</Button>
        <Button size="sm" variant="danger" disabled={!ticked.length} onclick={batchDelete}
          >{t.hbRemoveMember} ({String(ticked.length)})</Button
        >
      {/snippet}
      {#snippet main()}{@render prices()}{/snippet}
      {#snippet more(close: () => void)}
        <button
          type="button"
          role="menuitem"
          tabindex="-1"
          title={t.printHint}
          disabled={!ticked.length || app.printing}
          onclick={() => {
            close();
            void printTicked();
          }}><Icon name="print" />{t.print}</button
        >
        <button
          type="button"
          role="menuitem"
          tabindex="-1"
          disabled={!ticked.length}
          onclick={() => {
            close();
            void copyTicked();
          }}><Icon name="copy" />{t.copyText}</button
        >
        <button
          type="button"
          role="menuitem"
          tabindex="-1"
          disabled={!ticked.length}
          onclick={() => {
            close();
            gmOnlyTicked();
          }}>{gmOnlyText}</button
        >
        <div role="separator" class="msep"></div>
        <button
          type="button"
          role="menuitem"
          tabindex="-1"
          class="danger"
          disabled={!ticked.length}
          onclick={() => {
            close();
            batchDelete();
          }}>{t.hbRemoveMember} ({String(ticked.length)})</button
        >
      {/snippet}
    </SelectionBar>
  {/if}
{/snippet}

<!-- A list this account does not hold (A18): signed out, the sign-in; signed in, the
     account it was looked for in (docs/specs/FEATURES.md, "Lists"). -->
{#snippet gone()}
  {#if app.user}
    {@const email = app.user.email}
    <ErrorPage title={t.listGoneAccount} said>
      {email
        ? `${t.listGoneAccountSub} ${t.listGoneAs.replace('%s', () => email)}`
        : t.listGoneAccountSub}
      {#snippet actions()}
        <Button variant="primary" href={app.href(sectionHash('lists'))} sameTab
          >{sectionLabel('lists', t)}</Button
        >
        <Button href={app.href(sectionHash('tables'))} sameTab>{t.openTables}</Button>
      {/snippet}
    </ErrorPage>
  {:else}
    <PageTitle title={sectionLabel('lists', t)} />
    <SignInPrompt
      {app}
      lead={app.held ? t.sessionEnded : t.listSignInLead}
      after={{ hash: app.hash }}
    />
  {/if}
{/snippet}

<RecordHost {app} {index} extra={(it: Record_) => entryNoteBlock(metaOf(it.id), t)}>
  {#snippet children(openRecord: (it: Record_) => void)}
    {#if !index}
      <NoData>{t.noData}</NoData>
    {:else if !own}
      {#if cloudAddress && app.user === null}
        <!-- eslint-disable-next-line @typescript-eslint/no-confusing-void-expression -->
        {@render gone()}
      {:else if cloudAddress && cloud?.status === 'error'}
        <PageTitle title={t.sharedFailed} />
        <LoadState {t} failed page text={t.checkRetry} onretry={() => void app.retryLists()} />
      {:else if held && detail === 'error'}
        <PageTitle title={t.sharedFailed} />
        <LoadState
          {t}
          failed
          page
          text={t.checkRetry}
          onretry={() => void cloud?.detail([held.id])}
        />
      {:else if held}
        <!-- The page waits for the list's entries; the name is the heading, so none is drawn. -->
        <LoadState
          {t}
          failed={false}
          text={t.checkRetry}
          onretry={() => void cloud?.detail([held.id])}
        />
      {:else if cloudAddress && app.user === undefined}
        <!-- The session is not known yet: nothing, so neither the sign-in line
             nor "not found" flashes. -->
      {:else if cloudAddress && cloud?.status !== 'ready'}
        <!-- The account is still answering. The list's name is the heading, so none is
             drawn, as on `#/s/`. -->
        <LoadState
          {t}
          failed={false}
          text={t.checkRetry}
          onretry={() => void app.retryLists()}
        />
      {:else}
        <!-- eslint-disable-next-line @typescript-eslint/no-confusing-void-expression -->
        {@render gone()}
      {/if}
    {:else}
      <!-- The heading shows only the rename input; an account list's heading holds
       the name as visually hidden text too, so the outline names it (rule 16). -->
      {#snippet renameTitle()}
        <span class="vh" id="list-name">{own.name}</span><input
          type="text"
          class="titleinput"
          value={own.name}
          maxlength={NAME_MAX}
          aria-label={t.rename}
          oninput={rename}
        />
      {/snippet}
      <!-- From 1000 px the field wraps the whole name; Enter adds no line break and the
           focus stays (DESIGN.md, "The Whole Message Rule"). -->
      {#snippet renameArea()}
        <span class="vh" id="list-name">{own.name}</span><textarea
          class="titleinput"
          rows="1"
          value={own.name}
          maxlength={NAME_MAX}
          aria-label={t.rename}
          oninput={rename}
          onkeydown={(e: KeyboardEvent) => {
            if (e.key !== 'Enter' || e.isComposing) return;
            e.preventDefault();
          }}
          use:fitName={own.name}></textarea>
      {/snippet}
      {#snippet cloudSub()}
        {narrowed
          ? t.shownOf.replace('%n', String(shownRows.length)).replace('%m', String(rows.length))
          : countOf(own.ids.length, cloud?.entryLimit ?? null, t.itemsN, app.lang, t.ofLimit)} ·
        {#if gmN > 0}{`${t.gmOnlyN.replace('%n', String(gmN))} · `}{/if}<SyncStatus
          {app}
          after={() => document.querySelector<HTMLElement>(LIST_MORE)}
        />{#if compactHead}&#32;·&#32;<span data-note-open="list"
            ><MetaToggle
              label={t.listNote}
              expanded={editing.has('list')}
              onclick={() => {
                toggleArea('list', own);
              }}
            /></span
          >{/if}
      {/snippet}
      {#snippet listMore()}
        <MoreMenu {app} id="list-more" size="sm">
          {#snippet children(close: () => void)}
            {#if narrow}
              {#if items.length}
                <button
                  type="button"
                  role="menuitem"
                  tabindex="-1"
                  disabled={app.printing}
                  onclick={() => {
                    close();
                    void pressPrint();
                  }}><Icon name="print" />{t.print}</button
                >
              {/if}
              {#if rows.length > 1}
                <button
                  type="button"
                  role="menuitem"
                  tabindex="-1"
                  onclick={() => {
                    close();
                    rollOpen = !rollOpen;
                  }}><Icon name="die" />{t.rollFromList}</button
                >
              {/if}
              {#if items.length || rows.length > 1}
                <div role="separator" class="msep"></div>
              {/if}
            {/if}
            {#if compactHead && priced}
              {@const to = mode === 'coin' ? 'bag' : 'coin'}
              <button
                type="button"
                role="menuitem"
                tabindex="-1"
                onclick={() => {
                  close();
                  pickMoney(to);
                }}>{t[`moneyTo_${to}`]}</button
              >
            {/if}
            <button
              type="button"
              role="menuitem"
              tabindex="-1"
              onclick={() => {
                close();
                void copyList();
              }}><Icon name="copy" />{t.copyText}</button
            >
            <button
              type="button"
              role="menuitem"
              tabindex="-1"
              onclick={() => {
                close();
                void app.exportLists([own.id]);
              }}>{t.exportJson}</button
            >
            <div role="separator" class="msep"></div>
            <button
              type="button"
              role="menuitem"
              tabindex="-1"
              class="danger"
              onclick={() => {
                close();
                del();
              }}>{t.listDeleteItem}</button
            >
          {/snippet}
        </MoreMenu>
      {/snippet}
      <!-- eslint-disable @typescript-eslint/no-confusing-void-expression -- a `{@render}` tag
           of a local snippet reads as a void expression to this rule. -->
      <!-- The name, the count line and the actions; from 1000 px also the list notes and the
           price switch (docs/specs/FEATURES.md, "Lists"). -->
      <div class="lhead" class:wide={!compactHead}>
        <!-- The input's value would name the heading a second time. -->
        <PageTitle
          title={compactHead ? renameTitle : renameArea}
          sub={cloudSub}
          labelledby="list-name"
        />
        <div class="lhead-acts">
          <!-- The empty list's plate has the page's gold button. -->
          <span class="lshare"
            ><Button
              size="sm"
              variant={rows.length ? 'primary' : 'plain'}
              caret
              on={sharing}
              expanded={sharing}
              onclick={() => {
                sharing = !sharing;
              }}><Icon name="share" />{t.share}</Button
            ></span
          >
          {#if !narrow && items.length}
            <Button
              size="sm"
              title={t.printHint}
              disabled={app.printing}
              onclick={() => void pressPrint()}><Icon name="print" />{t.print}</Button
            >
          {/if}
          {#if !narrow && rows.length > 1}
            <Button
              size="sm"
              on={rollOpen}
              expanded={rollOpen}
              onclick={() => {
                rollOpen = !rollOpen;
              }}><Icon name="die" />{t.rollFromList}</Button
            >
          {/if}
          {@render listMore()}
          {#if !finding && rows.length}
            {#if !app.selecting}
              <SelMode label={t.selectMode} onclick={() => void startSelecting()} />
            {:else if narrow}
              <SelAll {app} {...ownTicks} />
            {/if}
          {/if}
        </div>
        {#if !compactHead}
          <div class="lfoot">
            <div class="lnotes">
              {#if editing.has('list')}
                {@render noteArea(own, 'list')}
              {:else}
                {#if own.note || own.hnote}
                  <!-- Folded at four lines, so a long note leaves the rows in sight. -->
                  <div class="headnotes">{@render readNotes(own, true)}</div>
                {/if}
                <span class="nopen" data-note-open="list"
                  ><Button
                    size="sm"
                    variant="bare"
                    expanded={false}
                    onclick={() => {
                      toggleArea('list', own);
                    }}><Icon name="note" />{own.note || own.hnote ? t.edit : t.listNote}</Button
                  ></span
                >
              {/if}
            </div>
            {#if priced}
              <div class="lprices">
                <span class="plbl">{t.pricesLabel}</span>
                <Seg
                  neutral
                  small
                  label={t.batchMoney}
                  options={MONEY_MODES.map((m) => ({ value: m, label: t[`money_${m}`] }))}
                  value={mode}
                  onchange={pickMoney}
                />
                {#if priceSample}<p class="pex">
                    {t.priceExample.replace('%s', priceSample)}
                  </p>{/if}
              </div>
            {/if}
          </div>
        {/if}
      </div>
      {#if sharing}
        <SharePanel {app} listId={own.id} />
      {/if}
      {#if compactHead && editing.has('list')}
        <div class="lnotes">{@render noteArea(own, 'list')}</div>
      {/if}
      {#if rollOpen && rows.length > 1}
        <Panel style="margin-bottom:16px">
          <h2 class="lroll-h">{t.rollBy}</h2>
          <Field label="{t.rollResult} (1-{rows.length})" after={hit ? 14 : 0}>
            <NumRow>
              <NumberField
                value={roll}
                min={1}
                max={rows.length}
                empty
                label={t.rollResult}
                stepDownLabel={t.stepDown}
                stepUpLabel={t.stepUp}
                onchange={setRoll}
              />
              <Button variant="primary" onclick={rollNow}
                ><Die faces={rows.length} />{rollLabel}</Button
              >
              {#if hit}<Button variant="ghost" onclick={clearRoll}>{t.clear}</Button>{/if}
            </NumRow>
          </Field>
          {#if hit && hitRow && index}
            {@const h = hit}
            {@const hm = metaOf(hitRow.id)}
            {@const hid = hitRow.id}
            <div class="lroll-wrap">
              <div class="lroll-res">
                <div class="faces">
                  {#key h}
                    <RollResult {app} {index} it={h} rollLabel={roll} onopen={openRecord} />
                  {/key}
                </div>
                <div class="lroll-side hitnotes">
                  {#if (hm.gold ?? 0) > 0 || (hm.qty ?? 0) > 1}
                    <p class="lroll-line">
                      {[
                        (hm.qty ?? 0) > 1 ? t.pcsN.replace('%n', String(hm.qty)) : '',
                        (hm.gold ?? 0) > 0
                          ? t.eachPrice.replace('%s', priceText(hm.gold ?? 0, mode, app.lang))
                          : ''
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  {/if}
                  {@render readNotes(hm)}
                  <div class="lroll-show">
                    <Button size="sm" onclick={() => void showInList(hid)}
                      >{t.showInList}</Button
                    >
                  </div>
                </div>
              </div>
            </div>
          {/if}
        </Panel>
      {/if}
      <RequestsPanel {app} list={own} />

      {#if finding}
        <ListFind
          {app}
          rows={facRows}
          picked={inForce}
          shown={shownRows.length}
          query={q}
          said={!narrowed
            ? ''
            : shownRows.length
              ? t.shownOf
                  .replace('%n', String(shownRows.length))
                  .replace('%m', String(rows.length))
              : t.nothing}
          onquery={(v: string) => {
            app.keepAsked(askedKey, v);
          }}
          open={filterOpen}
          onopen={() => {
            filterOpen = true;
          }}
          onclose={() => {
            filterOpen = false;
          }}
          onpick={pickFacet}
          onclear={(group: string) => {
            facets = { ...inForce, [group]: [] };
          }}
          onreset={() => {
            facets = {};
          }}
          selectable={!app.selecting && shownRows.length > 0}
          onselect={() => void startSelecting()}
          ticks={ownTicks}
          bind:toggle={filterToggle}
        />
      {/if}

      {#if guess && ticked.length && index}
        {@const idx = index}
        <Sheet {app} label={t.priceSelTitle} title={t.priceSelTitle} onclose={closeGuess}>
          <div class="guess">
            {#if pricedCount}
              <div class="money-act">
                <span class="batch-lbl">{t.repricePct}</span>
                <NumberField
                  value={rp}
                  min={-90}
                  max={500}
                  empty
                  label={t.repricePct}
                  stepDownLabel={t.stepDown}
                  stepUpLabel={t.stepUp}
                  onchange={(n: number) => {
                    rp = n;
                  }}
                />
                <Button size="sm" onclick={repriceTicked}
                  >{rp < 0 ? t.repriceDown : t.repriceUp}</Button
                >
                <span class="money-hint">{t.repriceHint}</span>
              </div>
            {/if}
            <p class="guess-note">{t.guessWhy}</p>
            <div class="guess-rows">
              {#each ticked as id (id)}
                {@const it = byId(id)}
                {#if it}
                  {@const v = guessPrice(it, idx.rarityOf)}
                  <div class="guess-row">
                    <span>{nameOf(it, app.lang)}</span>
                    <span class="guess-band"
                      >{guessWhy(it, idx.rarityOf, t, mode, app.lang)}</span
                    >
                    <b>{v ? priceText(v, mode, app.lang) : '-'}</b>
                  </div>
                {/if}
              {/each}
            </div>
          </div>
          {#snippet foot()}
            {#if pricedCount}
              <Button size="sm" onclick={clearPrices}
                >{t.batchNoPrice} ({String(pricedCount)})</Button
              >
            {/if}
            <Button size="sm" variant="primary" onclick={applyGuess}>{t.guessApply}</Button>
          {/snippet}
        </Sheet>
      {/if}

      <!-- Around the empty state too, so an empty result does not start the chunks
           again. Only the drawn rows are cut: «Все», the roll and the counts read every
           row. -->
      <DrawShare items={shownRows} {fresh}>
        {#snippet children(drawn: readonly (typeof shownRows)[number][], drawing: boolean)}
          {#if rows.length && !shownRows.length}
            <Empty title={t.nothing} glyph="kindItem">
              <Button variant="primary" onclick={() => void resetFromEmpty()}
                >{t.resetAll}</Button
              >
            </Empty>
          {:else if !rows.length}
            <div class="emptylist" data-primary>
              <Empty title={t.listEmpty} glyph="kindItem">
                <Button variant="primary" href={app.href(sectionHash('tables'))} sameTab
                  >{t.openTables}</Button
                >
                <div class="eacts">
                  <Button href={app.href(sectionHash('search'))} sameTab>{t.search}</Button>
                  <Button href={app.href(app.rollHash)} sameTab>{t.jobRoll}</Button>
                </div>
              </Empty>
            </div>
          {:else}
            <div data-primary>
              {#if !compactHead}
                <!-- Each field names itself, so the captions are for the eye. -->
                <div class="lcap" aria-hidden="true">
                  {#if !narrowed}<span class="cg"></span>{/if}
                  {#if app.selecting}<span class="cs"></span>{/if}
                  <span class="cn">№</span>
                  <span class="ci">{t.item}</span>
                  <span class="cq">{t.qty}</span>
                  <span class="cp">{t.price}</span>
                </div>
              {/if}
              <div
                class="rows lrows"
                class:quiet={!compactHead}
                data-drawing={drawing ? '' : undefined}
                aria-busy={drawing || undefined}
                bind:this={rowsEl}
                use:keepRowFocus={{ row: '.lrow', tick: '.lrow-pick input' }}
              >
                {#each drawn as row (row.id)}
                  {@const it = row.it}
                  {@const id = row.id}
                  {@const at = row.at}
                  {@const label = it ? nameOf(it, app.lang) : id}
                  {@const m = metaOf(id)}
                  {@const hasNote = !!(m.note || m.hnote)}
                  {#snippet pick()}
                    <label class="lrow-pick"
                      ><input
                        type="checkbox"
                        checked={lsel.has(id)}
                        aria-label={label}
                        onchange={(e) => {
                          pickRow(id, e.currentTarget.checked);
                        }}
                      /></label
                    >
                  {/snippet}
                  {#snippet grip()}
                    <span
                      class="lrow-grip"
                      draggable="true"
                      data-drag="{own.id}:{id}"
                      title={t.dragHint}
                      aria-hidden="true"><Icon name="grip" /></span
                    >
                  {/snippet}
                  {#snippet posField()}
                    <input
                      type="number"
                      class="lrow-n"
                      min="1"
                      max={own.ids.length}
                      inputmode="numeric"
                      value={at + 1}
                      aria-label={`${t.position}: ${label}`}
                      onchange={(e) => {
                        setPos(id, at, e);
                      }}
                    />
                  {/snippet}
                  <!-- No `<label>`: a button inside one would be a second control of the label
                 (FEATURES.md, rule 15), and 300 `label[for]` lookups stalled jsdom's role
                 queries past the timed suite's 30 s (2026-10-16), so `aria-label` names the
                 field and the record; the caption stays visible. -->
                  {#snippet priceField()}
                    <div class="gfield">
                      {#if compactHead}<span>{t.price}</span>{/if}<input
                        aria-label={`${t.price}: ${label}`}
                        type="number"
                        min="0"
                        max="99999"
                        inputmode="numeric"
                        data-gold
                        value={m.gold || ''}
                        placeholder="-"
                        oninput={(e) => {
                          setGold(id, e);
                        }}
                      />
                    </div>
                  {/snippet}
                  {#snippet notes()}
                    {#if editing.has(id)}
                      <div class="rnote">{@render noteArea(m, id)}</div>
                    {:else if hasNote}
                      <div class="rnote ro hitnotes">{@render readNotes(m)}</div>
                    {/if}
                  {/snippet}
                  <!-- One menu for the compact and the full row. -->
                  {#snippet rowMore()}
                    <MoreMenu
                      {app}
                      id="row-more-{id}"
                      size="sm"
                      icon={!compactHead}
                      label={t.moreOf.replace('%s', () => label)}
                    >
                      {#snippet children(close: () => void)}
                        <button
                          type="button"
                          role="menuitem"
                          tabindex="-1"
                          onclick={() => {
                            close();
                            cloud?.setGmOnly(own.id, id, !m.gmOnly);
                          }}
                          ><Icon name={m.gmOnly ? 'eye' : 'eyeOff'} />{m.gmOnly
                            ? t.rowShow
                            : t.rowHide}</button
                        >
                        {#if it}
                          <button
                            type="button"
                            role="menuitem"
                            tabindex="-1"
                            onclick={() => {
                              close();
                              openRecord(it);
                            }}>{t.openCard}</button
                          >
                        {/if}
                        <div role="separator" class="msep"></div>
                        <button
                          type="button"
                          role="menuitem"
                          tabindex="-1"
                          class="danger"
                          onclick={() => {
                            close();
                            removeEntry(id, it, at);
                          }}>{t.removeItem}</button
                        >
                      {/snippet}
                    </MoreMenu>
                  {/snippet}
                  <!-- «Заметка»: opens the row's note area; a dot and the hidden text say a note is
                 filled. From 1000 px it is the icon alone, with a tooltip. -->
                  {#snippet noteBtn()}
                    <button
                      type="button"
                      class="cnote"
                      class:on={hasNote}
                      class:icon={!compactHead}
                      title={compactHead ? undefined : t.note}
                      data-note-open={id}
                      aria-label={hasNote ? t.note + t.noteFilled : undefined}
                      aria-expanded={editing.has(id)}
                      onclick={() => {
                        toggleArea(id, m);
                      }}
                      ><Icon name="note" />{#if compactHead}{t.note}{/if}{#if hasNote}<span
                          class="ndot"
                          aria-hidden="true"
                        ></span><span class="vh">{t.noteFilled}</span>{/if}</button
                    >
                  {/snippet}
                  {#snippet qtyField()}
                    <input
                      type="number"
                      class="cqf"
                      min="1"
                      max={QTY_MAX}
                      inputmode="numeric"
                      data-qty
                      placeholder="1"
                      value={m.qty || ''}
                      aria-label={t.qtyOf.replace('%s', () => label)}
                      oninput={(e) => {
                        setQty(id, e);
                      }}
                    />
                  {/snippet}
                  <div
                    class="row lrow"
                    class:compact={narrow}
                    class:sel={lsel.has(id)}
                    class:has-note={hasNote}
                    class:gm-only={!!m.gmOnly}
                    class:dragging={dragId === id}
                    class:drop-before={dropGap === at}
                    class:drop-after={dropGap === at + 1}
                    class:flash={flashId === id}
                    data-index={at}
                    data-entry={id}
                  >
                    {#if narrow}
                      {#if app.selecting}{@render pick()}{/if}
                      <CompactRow
                        {it}
                        {id}
                        no={at + 1}
                        lang={app.lang}
                        artBroken={(id: string) => app.artBroken(id)}
                        onartfail={(bad: string) => {
                          app.markArtBroken(bad);
                        }}
                        open={openRows.has(id)}
                        ontoggle={() => {
                          flipRow(id);
                        }}
                        price={(m.gold ?? 0) > 0
                          ? priceText(m.gold ?? 0, mode, app.lang)
                          : undefined}
                        note={hasNote}
                        gmOnly={!!m.gmOnly}
                        qtyText={app.selecting && (m.qty ?? 0) > 1
                          ? '×' + String(m.qty)
                          : undefined}
                        field={app.selecting ? undefined : qtyField}
                      >
                        {#if it}
                          <RowMain
                            full
                            {it}
                            lang={app.lang}
                            artBroken={(id: string) => app.artBroken(id)}
                            onartfail={(bad: string) => {
                              app.markArtBroken(bad);
                            }}
                            onopen={openRecord}
                            hide={{ kind: true, tier: false, src: !((m.gold ?? 0) > 0) }}
                          />
                        {/if}
                        <div class="cfields">
                          <label class="cf"><span>{t.posShort}</span>{@render posField()}</label
                          >
                          {@render priceField()}
                          {#if !narrowed}{@render grip()}{/if}
                          {@render noteBtn()}
                          {@render rowMore()}
                        </div>
                        {@render notes()}
                      </CompactRow>
                    {:else}
                      {#if !narrowed}{@render grip()}{/if}
                      {#if app.selecting}{@render pick()}{/if}
                      <span class="lrow-ncell">{@render posField()}</span>
                      {#if it}
                        <RowMain
                          {it}
                          lang={app.lang}
                          artBroken={(id: string) => app.artBroken(id)}
                          onartfail={(bad: string) => {
                            app.markArtBroken(bad);
                          }}
                          onopen={openRecord}
                          gmOnly={m.gmOnly}
                          named
                        />
                      {:else}
                        <div class="unk"><b>{id}</b><span>{t.itemNotLoaded}</span></div>
                      {/if}
                      <div class="lrow-ctl">
                        <div class="lrow-meta">
                          <label
                            >{#if compactHead}<span>{t.qty}</span>{/if}<input
                              type="number"
                              min="1"
                              max={QTY_MAX}
                              inputmode="numeric"
                              data-qty
                              value={m.qty || ''}
                              placeholder="1"
                              aria-label={t.qtyOf.replace('%s', () => label)}
                              oninput={(e) => {
                                setQty(id, e);
                              }}
                            /></label
                          >
                          {@render priceField()}
                        </div>
                        <div class="lrow-acts">
                          {@render noteBtn()}
                          {@render rowMore()}
                        </div>
                      </div>
                    {/if}
                    {#if lsel.has(id) && (m.qty ?? 0) > 1}
                      {@const n = takenOf(id)}
                      <div class="lrow-take">
                        <PickQty
                          value={n}
                          max={m.qty ?? 1}
                          label={t.pickQty}
                          ofText={t.pickOf.replace('%n', String(m.qty ?? 1))}
                          sum={priceText((m.gold ?? 0) * n, mode, app.lang)}
                          name={t.pickQtyOf.replace('%s', label)}
                          minText={t.pickMin}
                          maxText={t.pickMax}
                          minName={t.pickMinOf.replace('%s', label)}
                          maxName={t.pickMaxOf.replace('%s', label)}
                          downName={t.pickDownOf.replace('%s', label)}
                          upName={t.pickUpOf.replace('%s', label)}
                          onchange={(n: number) => {
                            picked.set(id, n);
                          }}
                        />
                      </div>
                    {/if}
                    {#if !narrow}{@render notes()}{/if}
                  </div>
                {/each}
              </div>
            </div>
          {/if}
        {/snippet}
      </DrawShare>
      <!-- eslint-enable @typescript-eslint/no-confusing-void-expression -->
      {#if app.homebrew}
        <!-- After the last entry, so a new item's entry lands right above it. -->
        <div class="addwrap">
          <button
            type="button"
            class="addrow"
            class:on={quick}
            aria-expanded={quick}
            bind:this={quickBtn}
            onclick={() => {
              quick = !quick;
            }}
            ><span class="plus"><Icon name="plus" /></span><span>{t.quickOwn}</span><i
              class="caret"
              class:up={quick}
            ></i></button
          >
          {#if quick}
            <QuickItem
              {app}
              listId={own.id}
              onclose={() => {
                quick = false;
                void tick().then(() => {
                  quickBtn?.focus();
                });
              }}
              oncreated={() => {
                app.keepAsked(askedKey, '');
                facets = {};
              }}
            />
          {/if}
        </div>
      {/if}
      <StatusRegion text={said} />
      <SyncSaid {app} live={app.cloudLists?.live} />
    {/if}
  {/snippet}
</RecordHost>

<style>
  /* `.page-h`/`.page-sub` moved to `PageTitle.svelte`, `.miss` to
     `NoData.svelte` (though this component's own copy read `--muted2`
     where `NoData`'s reads `--muted` - never photographed either way).

     off the global `input[type=text]` rule (`git show 23c00a6^:style.css`), scoped as
     `ListsPage.svelte` already does, then `.titleinput` - the
     cascade, not the intent: the attribute selector's higher specificity
     beats the class on every property but `max-width` and `letter-spacing`
     (never part of the `font` shorthand this rule resets), and the numbers
     that "survive" from the class are the ones `.page-h` already set on the
     input's own parent, inherited right back through `font: inherit`. */
  input[type='text'],
  textarea.titleinput {
    width: 100%;
    height: 46px;
    padding: 0 14px;
    border-radius: var(--r-sm);
    background: var(--bg2);
    border: 1px solid var(--field-line);
    color: var(--txt);
    font: inherit;
  }

  input[type='text']:focus,
  textarea.titleinput:focus {
    border-color: var(--gold);
    outline-offset: 0;
  }

  .titleinput {
    width: 100%;
    max-width: 560px;
    background: transparent;
    border: 0;
    border-bottom: 1px solid var(--field-line);
    color: var(--txt);
    font: inherit;
    font-size: var(--t-page);
    font-family: var(--display);
    font-weight: var(--display-weight);
    letter-spacing: var(--h-page-spacing);
    padding: 0 0 4px;
  }

  /* Up to 999 px the field is one line, cut with an ellipsis while it has no focus. */
  input.titleinput {
    text-overflow: ellipsis;
  }

  /* From 1000 px the field is as tall as its whole text (`fitName`). */
  textarea.titleinput {
    display: block;
    min-height: 46px;
    padding-block: 7px;
    resize: none;
    overflow: hidden;
    overflow-wrap: anywhere;
  }

  .titleinput:hover {
    border-bottom-color: var(--muted2);
  }

  /* The «Добавить свой предмет» row after the entries: a list row's box on no ground: it
     adds, it is not an entry. */
  .addwrap {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-top: 8px;
  }

  .addrow {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    min-height: 52px;
    padding: 0 14px 0 13px;
    border: 1px solid var(--line2);
    border-radius: var(--r);
    background: transparent;
    color: var(--gold-soft);
    font: inherit;
    font-size: var(--t-control);
    font-weight: 620;
    text-align: left;
    cursor: pointer;
    transition: border-color 0.15s;
  }

  @media (hover: hover) {
    .addrow:hover {
      border-color: var(--gold);
    }
  }

  .addrow.on {
    border-style: solid;
    border-color: var(--gold);
  }

  .addrow .plus {
    flex: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    border: 1px solid rgb(216 171 94 / 40%);
    border-radius: 8px;
  }

  .eacts {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
  }

  /* off `.caret` in `Button.svelte`, whose rule is scoped there */
  .caret {
    width: 0;
    height: 0;
    margin-left: auto;
    border: 4px solid transparent;
    border-top-color: currentcolor;
    transform: translateY(2px);
    display: inline-block;
    flex: none;
  }

  .caret.up {
    border-top-color: transparent;
    border-bottom-color: currentcolor;
    transform: translateY(-2px);
  }

  /* The triangle is a border, so forced colors would paint its hidden sides too. */
  @media (forced-colors: active) {
    .caret {
      forced-color-adjust: none;
      border-top-color: ButtonText;
    }

    .caret.up {
      border-top-color: transparent;
      border-bottom-color: ButtonText;
    }
  }

  /* `.card-acts` moved to `Actions.svelte` - `margin-bottom:16px` is
     the live inline style on this specific block, now passed as `style`. */

  .lprices {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 6px 10px;
  }

  .plbl {
    font-size: var(--t-data);
    color: var(--muted);
  }

  .pex {
    flex: 0 0 100%;
    margin: 0;
    text-align: right;
    font-size: var(--t-data);
    color: var(--muted2);
  }

  .lnotes {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    min-width: 0;
  }

  /* Side by side, each as wide as its text; two long ones share the width. */
  .headnotes {
    display: flex;
    gap: 8px;
    min-width: 0;
  }

  .headnotes > :global(.hitnote) {
    min-width: 0;
    margin-top: 0;
  }

  .nopen {
    flex: none;
  }

  .lnotes > .narea {
    flex: 1;
  }

  /* Up to 999 px the open list notes sit under the head. */
  .lhead ~ .lnotes {
    margin-bottom: 14px;
  }

  /* The note area: the switch and its caption, one field, «Готово» and «Очистить». */
  .narea {
    display: flex;
    flex-direction: column;
    gap: 8px;
    align-self: stretch;
    min-width: 0;
  }

  .nswitch {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 10px;
  }

  .ncap {
    font-size: var(--t-data);
    color: var(--muted2);
  }

  .nfield {
    min-width: 0;
  }

  .nacts {
    display: flex;
    gap: 8px;
  }

  .narea :global(textarea) {
    display: block;
    width: 100%;
    box-sizing: border-box;
    resize: vertical;
    background: var(--bg2);
    border: 1px solid var(--field-line);
    border-radius: 8px;
    color: var(--txt);
    font: var(--t-small)/1.5 var(--ui);
    padding: 9px 11px;
    max-height: 320px;
    overflow-y: auto;
  }

  .narea :global(textarea:focus) {
    border-color: var(--gold);
    outline-offset: 0;
  }

  .lroll-h {
    margin: 0 0 12px;
    font-size: var(--t-body);
    font-weight: 650;
  }

  /* The result: the face, then the price line, both notes and «Показать в списке». The
     `faces` container is the whole result: from 641 px of it the face takes its 260 px
     column and draws the tall card face (`RollResult`); under it one column and the row
     face. */
  .lroll-wrap {
    container: faces / inline-size;
  }

  .lroll-res {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
  }

  .faces {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
  }

  @container faces (min-width: 641px) {
    .lroll-res {
      grid-template-columns: minmax(0, 260px) minmax(0, 1fr);
      align-items: start;
    }
  }

  .lroll-side > :global(.hitnote:first-child) {
    margin-top: 0;
  }

  /* The entry's price line and button take a line of the note group. */
  @media (min-width: 761px) {
    .lroll-side > :not(:global(.hitnote)) {
      flex: 0 0 100%;
    }

    /* The group's flex gap adds to the margin: 4px + 8px keeps the old 12px. */
    .lroll-show:not(:first-child) {
      margin-top: 4px;
    }
  }

  .lroll-line {
    margin: 0;
    font: 600 var(--t-data) / 1.4 var(--ui);
    font-variant-numeric: tabular-nums;
    color: var(--txt);
  }

  .lroll-show {
    margin-top: 12px;
  }

  /* off `.guess`, `.guess-note`, `.guess-rows`, `.guess-row` and its three
     (`git show 23c00a6^:style.css`) */
  .guess {
    padding: 2px 0 4px;
  }

  .guess-note {
    margin: 0 0 9px;
    max-width: var(--measure-text);
    font-size: var(--t-label);
    line-height: 1.55;
    color: var(--muted);
  }

  .guess-rows {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin-bottom: 11px;
    max-height: 210px;
    overflow: auto;
  }

  .guess-row {
    display: flex;
    align-items: baseline;
    gap: 9px;
    font-size: var(--t-data);
    color: var(--txt);
  }

  .guess-row > span:first-child {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .guess-band {
    color: var(--muted2);
    font-size: var(--t-data);
    white-space: nowrap;
  }

  .guess-row b {
    color: var(--gold-soft);
    font-weight: 650;
    white-space: nowrap;
  }

  /* off `.money-act`, `:last-child`, `.numbox`, `.numbox button`,
     `.numbox input[type=text]` (`git show 23c00a6^:style.css`) - reaching into
     `NumberField`'s own root, hence `:global()` on the inner selector only,
     the way `.money > :global(.money-help)` above already does. */
  .money-act {
    display: flex;
    align-items: center;
    gap: 9px;
    flex-wrap: wrap;
    margin-bottom: 11px;
  }

  .money-act:last-child {
    margin-bottom: 0;
  }

  /* The thumb target (DESIGN.md, "The Phone-First Rule"). */
  .money-act :global(.numbox) {
    margin: 0;
    height: max(32px, var(--thumb) + 2px);
  }

  .money-act :global(.numbox button) {
    width: max(28px, var(--thumb));
    height: max(30px, var(--thumb));
    font-size: var(--t-control);
  }

  .money-act :global(.numbox input[type='text']) {
    width: 52px;
    height: max(30px, var(--thumb));
    font-size: var(--t-small);
    padding: 0;
  }

  /* off `.money-hint` (`git show 23c00a6^:style.css`) */
  .money-hint {
    font-size: var(--t-data);
    line-height: 1.45;
    color: var(--muted2);
    flex: 1 1 200px;
    min-width: 0;
  }

  /* off `.money-act .btn` (`git show 23c00a6^:style.css`) */
  .money-act :global(.btn) {
    font-weight: 650;
  }

  /* off `.batch-lbl` (`git show 23c00a6^:style.css`) */
  .batch-lbl {
    font: 650 var(--t-label) / 1 var(--ui);
    color: var(--muted2);
  }

  /* The flat rows of `TableRows.svelte`. */
  .rows {
    display: flex;
    flex-direction: column;
    border-top: 1px solid var(--line);
  }

  .row {
    display: flex;
    align-items: stretch;
    width: 100%;
    border-bottom: 1px solid var(--line);
    transition:
      background-color 0.15s,
      opacity 0.15s;
  }

  /* Before hover and `.sel`, so they still win (docs/specs/FEATURES.md, "Account and browser
     lists"). A GM-only entry keeps its box on the darker ground. */
  .lrow.gm-only {
    margin: 2px 0;
    border: 1px solid var(--line2);
    border-radius: 8px;
    background: var(--bg2);
  }

  @media (hover: hover) {
    .row:hover {
      background: var(--surface);
    }
  }

  /* A size container: the rows column, not the window, decides whether a row's controls
     sit inline (DESIGN.md, "The Two Breakpoints Rule"). */
  .lrows {
    container: lrows / inline-size;
  }

  /* A stored entry whose record the page has not read: the key and «Предмет не загружен»
     in `RowMain`'s box. */
  .unk {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-width: 0;
    padding: 8px;
    overflow-wrap: anywhere;
    color: var(--muted);
    font-size: var(--t-small);
  }

  .unk b {
    color: var(--txt);
    font-weight: 600;
  }

  /* the `.lrow` family: `.lrow`, `.rnote`, `.lrow.has-note`,
     `.lrow-acts .lrow-note`, `.on`, `svg` (`git show 23c00a6^:style.css`) */
  /* Not clipped, so the drop mark draws on the divider. */
  .lrow {
    position: relative;
    align-items: stretch;
    flex-wrap: wrap;
  }

  /* The full row is a grid, as `TableRows.svelte`'s `.row`. The rail (the grip, the tick and
     the position cell) spans the row's four lines - main, controls under 760 px of the
     column, take, notes - so its dividers run the full height; the subgrid keeps the icon,
     the tick and the input on the main line. */
  .lrow:not(.compact) {
    display: grid;
    grid-template-columns: auto auto auto minmax(0, 1fr) auto;
  }

  .lrow:not(.compact) > :is(.lrow-grip, .lrow-pick, .lrow-ncell) {
    grid-row: 1 / span 4;
    display: grid;
    grid-template-rows: subgrid;
  }

  .lrow:not(.compact) > :is(.lrow-grip, .lrow-pick) {
    place-items: center;
  }

  .lrow:not(.compact) > .lrow-grip {
    grid-column: 1;
  }

  .lrow:not(.compact) > .lrow-pick {
    grid-column: 2;
  }

  .lrow:not(.compact) > .lrow-ncell {
    grid-column: 3;
  }

  .lrow:not(.compact) > :global(.row-main),
  .lrow:not(.compact) > .unk {
    grid-column: 4;
    grid-row: 1;
  }

  .lrow:not(.compact) > .lrow-ctl {
    grid-column: 5;
    grid-row: 1;
  }

  .lrow:not(.compact) > .lrow-take {
    grid-column: 4 / -1;
    grid-row: 3;
  }

  .lrow:not(.compact) > .rnote {
    grid-column: 4 / -1;
    grid-row: 4;
  }

  /* The input is no subgrid, so its cell holds the right border and spans the row. */
  .lrow-ncell {
    width: 40px;
    border-right: 1px solid var(--line);
  }

  .lrow-ncell > .lrow-n {
    width: 100%;
    border-right: 0;
  }

  /* On touch 8 px part the fields of two rows (DESIGN.md, "The 8px Gap Rule"). */
  @media (pointer: coarse) {
    /* The position field is a 44 px target. */
    .lrow-ncell {
      width: 45px;
    }

    .lrow-ncell > .lrow-n {
      margin-block: 4px;
    }
  }

  /* The text's left edge inside the row's main column: `RowMain`'s 8px padding, its 80px
     art and its 12px gap. The grid column moves with the grip and the tick column, so the
     notes and the controls follow the text. */
  .lrows {
    --lrow-text: 100px;
  }

  /* A row's notes under its text: read-only boxes, or the open area. */
  .rnote {
    flex: 0 0 100%;
    padding: 0 11px 11px var(--lrow-text);
  }

  .rnote.ro > :global(.hitnote:first-child) {
    margin-top: 0;
  }

  /* The compact row has no text column to indent under: the notes take its full width. */
  .lrow.compact .rnote {
    padding: 0;
    margin: 4px 0 0;
  }

  /* A ticked row is lit and neutral, as `TableRows.svelte`'s (DESIGN.md, "The Seal Rule"). */
  .lrow.sel {
    background: var(--surface2);
    box-shadow: inset 0 0 0 1px var(--muted2);
  }

  /* The take line inside a ticked row (docs/specs/FEATURES.md, "Lists"),
     starting under the art, at `RowMain`'s own 8px padding. */
  .lrow-take {
    flex: 0 0 100%;
    display: flex;
    justify-content: flex-start;
    border-top: 1px solid rgb(216 171 94 / 22%);
    padding: 8px 11px 8px 8px;
  }

  /* off `.lrow-grip`, `:hover`, `:active`, `.lrow-n` and its three
     (`git show 23c00a6^:style.css`) */
  .lrow-grip {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 26px;
    color: var(--muted2);
    cursor: grab;
    border-right: 1px solid var(--line);
    touch-action: none;
  }

  .lrow-grip:hover {
    color: var(--gold-soft);
  }

  .lrow-grip:active {
    cursor: grabbing;
  }

  /* HTML5 drag never starts from a touch, so the grip is inert on a device
     whose every input device is coarse and cannot hover. `any-*`, not
     `hover`/`pointer`: those two describe only the primary input, and would
     also hide the grip on a touchscreen laptop where a mouse drags it fine.
     The position field beside it reorders on every device
     (docs/specs/FEATURES.md, "Lists"). */
  @media (any-hover: none) and (any-pointer: coarse) {
    .lrow-grip,
    .lrow:not(.compact) > .lrow-grip {
      display: none;
    }

    .lcap .cg {
      display: none;
    }
  }

  .lrow-n {
    flex: none;
    align-self: stretch;
    width: 40px;
    box-sizing: border-box;
    padding: 0 2px;
    border: 0;
    border-right: 1px solid var(--line);
    font: 650 var(--t-label)/1 var(--mono);
    color: var(--txt);
    text-align: center;
    background: transparent;
    appearance: textfield;
    -moz-appearance: textfield;
  }

  .lrow-n::-webkit-outer-spin-button,
  .lrow-n::-webkit-inner-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }

  .lrow-n:focus {
    outline-offset: -2px;
    background: var(--surface2);
  }

  /* The drop mark is a 2 px gold line on the divider over the row it lands above, or under
     the last row (docs/specs/FEATURES.md, "Lists"). */
  .lrow.dragging {
    opacity: 0.45;
  }

  .lrow.drop-before::before,
  .lrow.drop-after:last-child::after {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    height: 2px;
    background: var(--gold);
    pointer-events: none;
  }

  .lrow.drop-before::before {
    top: -1px;
  }

  .lrow.drop-after:last-child::after {
    bottom: -1px;
  }

  /* «Показать в списке» lights the row for 1.5 s. */
  .lrow.flash {
    box-shadow: inset 0 0 0 1px var(--gold);
  }

  /* The row's controls: the quantity and the price, «Заметка» and «Ещё», inline at the
     row's end; in a rows column under 760 px they take a line under the text (A1). */
  .lrow-ctl {
    flex: none;
    display: flex;
    align-items: flex-start;
    gap: 8px;
    padding: 8px 10px 8px 0;
  }

  .lrow-meta {
    display: flex;
    gap: 8px;
    align-items: flex-end;
  }

  .lrow-acts {
    display: flex;
    gap: 8px;
    padding-top: 16px;
  }

  /* From 1000 px one caption row names the columns: the cells of a row, by the same widths. */
  .lcap {
    display: flex;
    align-items: center;
    gap: 0;
    padding: 0 calc(10px + 2 * (max(32px, var(--thumb)) + 8px)) 6px 1px;
    font-size: var(--t-label);
    color: var(--muted2);
  }

  .lcap > * {
    flex: none;
    text-align: center;
  }

  .lcap .cg {
    width: 26px;
  }

  .lcap .cs {
    width: max(32px, var(--thumb));
  }

  .lcap .cn {
    width: 40px;
  }

  @media (pointer: coarse) {
    .lcap .cn {
      width: 45px;
    }
  }

  .lcap .ci {
    flex: 1;
    padding-left: 8px;
    text-align: left;
  }

  .lcap .cq {
    width: 70px;
  }

  .lcap .cp {
    width: 64px;
    margin-left: 8px;
  }

  .quiet .lrow-acts {
    padding-top: 0;
  }

  /* With a mouse the numbers read as text until the row is hovered or a field is edited. */
  @media (min-width: 1000px) and (hover: hover) and (pointer: fine) {
    .quiet .lrow:not(:hover) .lrow-meta input:not(:focus) {
      border-color: transparent;
      background: transparent;
    }
  }

  @container lrows (max-width: 759px) {
    .lrow-ctl {
      flex-wrap: wrap;
      align-items: flex-end;
      padding: 0 10px 10px var(--lrow-text);
    }

    .lrow:not(.compact) > .lrow-ctl {
      grid-column: 4 / -1;
      grid-row: 2;
    }

    .lrow-acts {
      padding-top: 0;
    }
  }

  .ndot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: currentcolor;
  }

  .lrow-meta > label,
  .lrow-meta > .gfield {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }

  .lrow-meta span {
    font-size: var(--t-badge);
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--muted2);
    display: flex;
    align-items: center;
    gap: 4px;
  }

  .lrow-meta input {
    position: relative;
    width: 64px;
    height: max(30px, var(--thumb));
    padding: 0 8px;
    border-radius: 8px;
    background: var(--bg2);
    border: 1px solid var(--field-line);
    color: var(--txt);
    font: 600 var(--t-data)/1 var(--mono);
    text-align: center;
  }

  .lrow-meta input[data-qty] {
    width: 70px;
    padding-right: 2px;
  }

  .lrow-meta input[data-gold] {
    appearance: textfield;
    -moz-appearance: textfield;
  }

  .lrow-meta input[data-gold]::-webkit-outer-spin-button,
  .lrow-meta input[data-gold]::-webkit-inner-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }

  .lrow-meta input:focus {
    border-color: var(--gold);
    outline-offset: 0;
  }

  /* off `.lrow-pick` (`git show 23c00a6^:style.css`); the thumb target on touch. */
  .lrow-pick {
    display: flex;
    align-items: center;
    justify-content: center;
    min-width: max(32px, var(--thumb));
    padding: 0 2px 0 10px;
    flex: none;
  }

  /* The catalog row's tick (`TableRows`): a 13 px box failed axe `target-size` beside the
     position field from 601 px (measured 2026-11-06). */
  .lrow-pick input {
    accent-color: var(--txt);
    width: 17px;
    height: 17px;
    margin: 0;
    cursor: pointer;
  }

  /* Up to 999 px the name, the count line and the actions each take a line; from 1000 px the
     actions stand at the right of the first two, the price switch at the right of the notes. */
  .lhead {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
  }

  .lhead > :global(h1.page-h) {
    margin-bottom: 2px;
  }

  /* The name's own line height, not the 46 px of a form field: the first entry must start
     in the first screen at 360x640 (DESIGN.md, "The First-Screen Rule"). */
  .lhead:not(.wide) .titleinput {
    height: auto;
    min-height: var(--thumb);
  }

  .lhead > :global(.page-sub) {
    margin-bottom: 8px;
  }

  .lhead-acts {
    display: flex;
    gap: 8px;
    align-items: center;
    margin-bottom: 8px;
  }

  .lshare {
    display: flex;
  }

  /* As tall as the buttons beside it. */
  .lhead-acts :global(.selmode) {
    height: max(32px, var(--thumb));
    margin-left: auto;
  }

  @media (max-width: 760px) {
    .lshare {
      flex: 1;
    }

    .lshare :global(.btn) {
      flex: 1;
      justify-content: center;
    }
  }

  .lhead.wide {
    grid-template-columns: minmax(0, 1fr) auto;
    column-gap: 24px;
    margin-bottom: 6px;
  }

  .wide .titleinput {
    max-width: none;
    min-height: max(42px, var(--thumb));
    padding-block: 2px;
  }

  .wide > .lhead-acts {
    grid-area: 1 / 2 / 3 / 3;
    align-self: start;
    justify-self: end;
    margin-bottom: 8px;
  }

  .lfoot {
    display: flex;
    align-items: flex-start;
    grid-column: 1 / -1;
    grid-row: 3;
    gap: 24px;
  }

  .lfoot > .lnotes {
    flex: 1;
  }

  .lfoot > .lprices {
    flex: none;
  }

  /* The unfolded compact row's fields: the position, the price, the grip, «Заметка», «Ещё». */
  .cfields {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 8px;
    margin: 8px 0 6px;
  }

  .cf,
  .cfields .gfield {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }

  .cf > span,
  .cfields .gfield > span {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: var(--t-badge);
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--muted2);
  }

  .cfields .lrow-n,
  .cfields input[data-gold] {
    position: relative;
    width: 64px;
    height: max(32px, var(--thumb));
    padding: 0 8px;
    border-radius: var(--r-sm);
    background: var(--bg2);
    border: 1px solid var(--field-line);
    color: var(--txt);
    font: 600 var(--t-data) / 1 var(--mono);
    text-align: center;
  }

  .cfields input[data-gold]:focus {
    border-color: var(--gold);
    outline-offset: 0;
  }

  .cfields .lrow-n {
    width: 48px;
  }

  .cfields .lrow-grip {
    align-self: stretch;
    border: 1px solid var(--line);
    border-radius: var(--r-sm);
    width: 32px;
  }

  /* The fields of a row stand in two equal columns, «Заметка» and «Ещё» under them, so
     one control ends where the next begins; a hover device's grip stands beside them. */
  @media (max-width: 440px) {
    .cfields {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px 16px;
    }

    .cfields .lrow-grip {
      grid-column: 3;
      grid-row: 1 / span 2;
    }

    .cfields .cf .lrow-n,
    .cfields .gfield input[data-gold],
    .cfields :global(.morewrap > .btn) {
      width: 100%;
    }

    .cfields .cnote,
    .cfields :global(.morewrap > .btn) {
      justify-content: center;
    }

    .cf > span,
    .cfields .gfield > span {
      letter-spacing: 0.04em;
    }
  }

  .cnote {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: max(32px, var(--thumb));
    padding: 0 10px;
    border: 1px solid var(--line2);
    border-radius: var(--r-sm);
    background: var(--surface);
    color: var(--txt);
    font: 600 var(--t-data) / 1 var(--ui);
    cursor: pointer;
  }

  .cnote.on {
    border-color: var(--muted2);
  }

  /* From 1000 px «Заметка» is its icon; the dot of a filled note sits on its corner. */
  .cnote.icon {
    position: relative;
    justify-content: center;
    width: max(32px, var(--thumb));
    padding: 0;
  }

  .cnote.icon .ndot {
    position: absolute;
    top: 5px;
    right: 5px;
  }

  /* This component's own 8px-radius override deleted - the
     global `:focus-visible` rule (tokens.css) already reaches every
     control, at the one radius the owner chose. */

  /* The take line under a compact row starts at the row's inset. */
  @media (max-width: 760px) {
    .lrow-take {
      padding-left: 11px;
    }
  }

  /* 16 px: a smaller field makes iOS zoom the page on focus (as `RollSelect.svelte`). The
     price grows to keep its five digits. */
  @media (max-width: 600px) {
    .cfields .lrow-n,
    .cfields input[data-gold] {
      font-size: var(--t-body);
    }

    .cfields input[data-gold] {
      width: 74px;
      padding: 0 4px;
    }

    .narea :global(textarea) {
      font-size: var(--t-body);
    }

    /* The band goes under the name; the small row gap ties it to its own row, not the next. */
    .guess-row {
      flex-wrap: wrap;
      gap: 2px 9px;
    }

    .guess-band {
      order: 1;
      flex-basis: 100%;
      white-space: normal;
    }
  }
</style>
