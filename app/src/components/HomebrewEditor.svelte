<script lang="ts">
  /* `#/homebrew/new` and `#/homebrew/<key>`: the editor of one own item (m04, m05,
     m18-m20 and m13's last line in the homebrew mocks), the form in three groups beside a
     live preview; up to 760 px the buttons are a sticky bar and the preview is a sheet.

     The form checks on «Сохранить» only, with the database's own rules; a failed save
     keeps the form, the draft and the guard. «Язык текста» shows the name and the
     description in either language, and the card beside them follows it; a save writes
     both, a language the author did not change as the row holds it. A dirty form
     asks before any navigation and before the tab closes. The editor keeps its own key:
     a save that creates replaces the address and keeps this form mounted. The fold
     «Связи» holds the relations; the preview reads its own index, with the draft in place
     of the stored row, so it draws the draft's ladder, set and reverse links. Its view
     switch shows the screen card or the print card, which warns when it cuts off text.
     The screen card's foot holds the link state and the stored item's actions
     (docs/specs/FEATURES.md, "Homebrew";
     docs/decisions/2026-09-30-the-homebrew-editor-keeps-its-save-button-with-a-guard.md). */
  import { tick, untrack } from 'svelte';
  import AddToList from './AddToList.svelte';
  import ArtField from './ArtField.svelte';
  import Button from './Button.svelte';
  import ErrorPage from './ErrorPage.svelte';
  import FormField from './FormField.svelte';
  import HomebrewRelations from './HomebrewRelations.svelte';
  import Crumb from './Crumb.svelte';
  import LoadState from './LoadState.svelte';
  import MarkupField from './MarkupField.svelte';
  import MoreMenu from './MoreMenu.svelte';
  import NameField from './NameField.svelte';
  import NoticeBox from './NoticeBox.svelte';
  import PickSelect from './PickSelect.svelte';
  import PageTitle from './PageTitle.svelte';
  import Panel from './Panel.svelte';
  import PrintPreview from './PrintPreview.svelte';
  import PrintSwitches from './PrintSwitches.svelte';
  import RecordActions from './RecordActions.svelte';
  import RecordCard from './RecordCard.svelte';
  import Seg from './Seg.svelte';
  import Sheet from './Sheet.svelte';
  import SignInPrompt from './SignInPrompt.svelte';
  import StatusRegion from './StatusRegion.svelte';
  import TextInput from './TextInput.svelte';
  import { watchBarHeight } from './barHeight.js';
  import { watchStickyTop } from './stickyTop.js';
  import { newArtName, shownArt, type ArtValue } from '../lib/art.js';
  import { limitText } from '../lib/cloudLists.js';
  import { lineMembers } from '../lib/data.js';
  import { dict, type Dict, type Msg } from '../lib/dict.js';
  import { HOMEBREW_HASH, homebrewItemHash } from '../lib/hash.js';
  import {
    BOOK_NAME_MAX,
    counterFrom,
    DESC_MAX,
    editLang,
    HOME_NAMES,
    itemUses,
    NAME_MAX,
    nameTaken,
    SECTIONS_MAX,
    withRecords,
    type BookRef,
    type CardKind,
    type HomebrewContent,
    type ItemRow,
    type Problem
  } from '../lib/homebrew.js';
  import {
    contentOf,
    deleteItemAsk,
    DICE,
    dmgOf,
    draftOf,
    fieldOf,
    formProblems,
    langOptions,
    previewOf,
    problemLang,
    problemText,
    type FieldId,
    type ItemDraft
  } from '../lib/homebrewForm.js';
  import { EQ_BURDEN, EQ_CLS, EQ_RANGE, EQ_TRAIT, EQ_TYPE, nameOf } from '../lib/i18n.js';
  import { kindGlyph, whereFrom } from '../lib/label.js';
  import type { MarkupTool } from '../lib/markupEdit.js';
  import { plural } from '../lib/plural.js';
  import type { Lang } from '../lib/types.js';
  import type { HomebrewSaved, ListWrite } from '../ports/index.js';
  import type { AppState } from '../state/app.svelte.js';
  import type { Homebrew, NewIds } from '../state/homebrew.svelte.js';

  interface Props {
    app: AppState;
    store: Homebrew;
    /** The item's key; null is a new item. Read once: the editor keeps its own. */
    key: string | null;
  }

  const { app, store, key }: Props = $props();

  const t = $derived(app.t);
  /* The lead of the sign-in and read-failure heads, drawn from 761 px. */
  const headSub = $derived(app.band === 'narrow' ? undefined : t.subHomebrew);
  const lang = $derived(app.lang);

  /* The item this form edits: `key`, or the key of the item it created. */
  let rowKey = $state<string | null>(untrack(() => key));
  /* The id pair a new item is created with, kept until an `ok`. */
  let ids = $state<NewIds>(untrack(() => store.newIds()));
  let draft = $state<ItemDraft>(draftOf(null));
  /* The draft as loaded, the stored part it came from, its revision, its row. */
  let loaded = $state('');
  let base = $state.raw<HomebrewContent | null>(null);
  let revision = $state<number | null>(null);
  let loadedId = $state<string | null>(null);
  /* The language the name and description boxes show: the item's own on load, then the
     switch's. */
  let editIn = $state<Lang>('ru');
  let formLoaded = $state(false);
  let missing = $state(false);
  let problems = $state.raw<Problem[]>([]);
  let banner = $state<'conflict' | 'gone' | null>(null);
  /* Kept as a `Msg`, so a language switch redraws the line in the new language. */
  let refused = $state<Msg | null>(null);
  let busy = $state(false);
  let leaving = $state(false);
  /* A delete in this tab: the row leaves the store before the lists are read again, and
     the form must not read that as another tab's delete. */
  let deleting = $state(false);
  /* The inline name field under «Источник» or «Раздел». */
  let adding = $state<'book' | 'section' | null>(null);
  /* The inline set or rule card form inside «Связи». */
  let cardForm = $state<CardKind | null>(null);
  /* The fold «Связи»: open for an item with relations, a save problem inside it, or the
     author's press; it never closes by itself. */
  let relOpen = $state(false);
  let addIds = $state<NewIds | null>(null);
  /* The picture: the field's choice, the row's picture when the form loaded or last saved,
     the save's refusal for it, the upload in flight, and a preview that failed to draw. */
  let art = $state<ArtValue>({ kind: 'keep' });
  let loadedArt = $state<string | null>(null);
  let artLine = $state<Msg | null>(null);
  let uploadingArt = $state(false);
  let previewBroken = $state(false);
  /* The preview column's view: the screen card, or the print card with its clip report.
     It starts on the screen card at each mount. */
  let view = $state<'screen' | 'print'>('screen');
  let clipped = $state(false);
  /* The preview sheet up to 760 px, its opener and the bar whose height the page's scroll
     padding follows (WCAG 2.4.11). */
  let previewing = $state(false);
  let previewButton = $state<HTMLButtonElement | undefined>(undefined);
  let previewColumn = $state<HTMLDivElement | undefined>(undefined);
  $effect(() => (previewColumn ? watchStickyTop(previewColumn) : undefined));
  let ebar = $state<HTMLDivElement | undefined>(undefined);
  let summary = $state<HTMLDivElement | undefined>(undefined);
  let formEl = $state<HTMLFormElement | undefined>(undefined);

  const dirty = $derived(
    formLoaded && (JSON.stringify(draft) !== loaded || art.kind !== 'keep')
  );
  const row = $derived(rowKey === null ? undefined : store.item(rowKey));

  function load(r: ItemRow | null): void {
    editIn = editLang(r?.content ?? null, app.lang);
    base = r?.content ?? null;
    revision = r?.revision ?? null;
    loadedId = r?.id ?? null;
    loadedArt = r?.art ?? null;
    art = { kind: 'keep' };
    draft = draftOf(r);
    const c = r?.content;
    relOpen = !!(c && (c.eq?.line || c.craft || c.craft_from || c.set || c.refs));
    loaded = JSON.stringify(draft);
    problems = [];
    banner = null;
    formLoaded = true;
  }

  /* Decided once the store is first ready, and again only while the form is clean: a
     read that removes the row under a dirty form keeps the typed text and draws the
     `gone` banner. A draft a session end held for this item goes in place after the load,
     with the revision it was loaded at, so a row changed meanwhile meets the conflict
     banner and a row deleted meanwhile the `gone` banner. */
  $effect(() => {
    const ready = store.status === 'ready';
    const r = rowKey === null ? null : (store.item(rowKey) ?? null);
    const carried = app.held?.draft !== undefined;
    untrack(() => {
      if (!ready || deleting) return;
      if (formLoaded && dirty) {
        if (rowKey !== null && r === null) banner = 'gone';
        return;
      }
      const held = carried ? app.takeHeldDraft(rowKey) : null;
      if (rowKey !== null && r === null) {
        if (!held) {
          missing = true;
          return;
        }
        load(null);
      } else if (r === null) {
        if (!formLoaded) load(null);
      } else if (!formLoaded || r.id !== loadedId || r.revision !== revision) load(r);
      missing = false;
      if (!held) return;
      draft = held.draft;
      editIn = editLang(draft, app.lang);
      revision = held.revision;
      if (rowKey !== null && r === null) banner = 'gone';
    });
  });

  /* A session end holds the dirty draft for the same user's sign-in; the chosen picture
     file stays behind (docs/specs/FEATURES.md, "Homebrew"). */
  $effect(() =>
    app.carryDraft(() =>
      dirty ? { key: rowKey, revision, draft: $state.snapshot(draft) } : null
    )
  );

  /* Every navigation and a closing tab ask while the form is dirty. */
  $effect(() => {
    const check = (): boolean => dirty && !leaving;
    const offLeave = app.guardLeave(check);
    const offUnload = app.env.page.guardUnload(check);
    return () => {
      offLeave();
      offUnload();
    };
  });

  const books = $derived(
    [...store.books].sort((a, b) => a.created_at.localeCompare(b.created_at))
  );
  const book = $derived(draft.bookId === null ? undefined : store.book(draft.bookId));
  const bookRef = $derived<BookRef | null>(book ? { ...book.content, key: book.key } : null);
  const named = (v: { en?: string; ru?: string }): string =>
    (lang === 'ru' ? v.ru || v.en : v.en || v.ru) ?? '';
  const selfKey = $derived(rowKey ?? ids.key);
  const preview = $derived(previewOf(selfKey, draft, bookRef, store.cardRefs));
  /* The other rungs of the line «В линии» joins: `formProblems` refuses another type. */
  const rungs = $derived(
    draft.line && app.index
      ? lineMembers(app.index, draft.line).filter((r) => r.id !== selfKey)
      : []
  );
  /* The draft less its description: typing the description rebuilds no index, since no
     relation line draws it and the card reads `card`, not the index (FEATURES.md, "The
     editor"). */
  const relDraft = $derived(JSON.stringify({ ...preview, ende: '', rud: '' }));
  /* The catalog, the own records with the draft in place of the stored row, and the own
     cards. */
  const previewIndex = $derived.by(() => {
    void relDraft;
    const catalog = app.catalog;
    const records = store.records;
    const cards = store.cardRefs;
    const self = selfKey;
    if (!catalog) return app.index;
    const draft = untrack(() => preview);
    return withRecords(catalog, [...records.filter((r) => r.id !== self), draft], [], cards);
  });
  const relCount = $derived(
    (draft.kind === 'equip' &&
    (draft.lineMode === 'new' || (draft.lineMode === 'in' && draft.line !== ''))
      ? 1
      : 0) +
      draft.craft.length +
      draft.craftFrom.length +
      (draft.set ? 1 : 0) +
      draft.refs.length
  );
  const title = $derived(nameOf(preview, lang) || t.hbNewItem);
  const shownImg = $derived(shownArt(art, loadedArt));
  /* The card draws the shown language, as its reader sees it. Its name is a heading: an item
     with no name yet draws «Новый предмет». */
  const card = $derived.by(() => {
    const unnamed = dict(editIn).hbNewItem;
    const c = nameOf(preview, editIn)
      ? { ...preview }
      : { ...preview, en: unnamed, ru: unnamed };
    if (shownImg) c.img = shownImg;
    else delete c.img;
    return c;
  });
  $effect(() => {
    void shownImg;
    previewBroken = false;
  });
  /* A new choice clears the save's refusal for the picture. */
  $effect(() => {
    void art;
    artLine = null;
  });
  const sub = $derived(
    whereFrom(preview, lang) +
      (draft.kind === 'equip' && draft.eqTier !== '' && draft.eqTier !== 'none'
        ? ` · ${t.tier} ${draft.eqTier}`
        : '')
  );
  const inLists = $derived(rowKey === null ? 0 : app.listsHolding([rowKey]));

  /* One problem per field and language, the first; the order is the validators'. */
  const shown = $derived.by(() => {
    const seen: string[] = [];
    const out: { field: FieldId; lang: Lang | null; p: Problem }[] = [];
    for (const p of problems) {
      const field = fieldOf(p);
      const of = problemLang(p);
      const id = field + ':' + (of ?? '');
      if (seen.includes(id)) continue;
      seen.push(id);
      out.push({ field, lang: of, p });
    }
    return out;
  });
  /* A field's line draws the problem of the shown language, or of no language. */
  const inView = (of: Lang | null): boolean => of === null || of === editIn;
  const problemOf = (field: FieldId): Problem | undefined =>
    shown.find((s) => s.field === field && inView(s.lang))?.p;
  const errId = (field: FieldId): string | undefined =>
    problemOf(field) ? field + '-err' : undefined;
  const errText = (field: FieldId): string | undefined => {
    const p = problemOf(field);
    return p && problemText(p, t);
  };

  function clear(field: FieldId): void {
    if (problemOf(field)) {
      problems = problems.filter((p) => fieldOf(p) !== field || !inView(problemLang(p)));
    }
  }

  function set<K extends keyof ItemDraft>(k: K, v: ItemDraft[K], field: FieldId): void {
    draft[k] = v;
    clear(field);
  }

  const LABELS = $derived<Record<FieldId, string>>({
    'hb-kind': t.hbKind,
    'hb-type': t.hbType,
    'hb-book': t.hbSource,
    'hb-section': t.hbSection,
    'hb-name': t.hbName,
    'hb-desc': t.hbDesc,
    'hb-tier': t.tier,
    'hb-eqtier': t.tier,
    'hb-cls': t.hbCls,
    'hb-tr': t.hbTrait,
    'hb-rg': t.hbRange,
    'hb-dmg': t.hbDmg,
    'hb-dt': t.hbDt,
    'hb-bu': t.hbBurden,
    'hb-as': t.hbAs,
    'hb-th': t.hbTh,
    'hb-alt-tr': t.hbAlt + ': ' + t.hbTrait,
    'hb-alt-rg': t.hbAlt + ': ' + t.hbRange,
    'hb-alt-dmg': t.hbAlt + ': ' + t.hbDmg,
    'hb-alt-dt': t.hbAlt + ': ' + t.hbDt,
    'hb-line': t.hbLine,
    'hb-craft': t.craftInto,
    'hb-craft-from': t.craftFrom,
    'hb-set': t.setLabel,
    'hb-refs': t.hbRefs
  });

  const REL_FIELDS: readonly FieldId[] = [
    'hb-line',
    'hb-craft',
    'hb-craft-from',
    'hb-set',
    'hb-refs'
  ];

  const lowerFirst = (s: string): string => s.charAt(0).toLocaleLowerCase() + s.slice(1);

  /* A problem of the hidden language switches to it first. */
  function focusField(field: FieldId, of: Lang | null = null): void {
    if (of !== null) editIn = of;
    const id =
      field === 'hb-th'
        ? 'hb-th0'
        : field === 'hb-set' && cardForm === 'set'
          ? 'hb-set-new-name'
          : field === 'hb-refs' && cardForm === 'ref'
            ? 'hb-ref-new-name'
            : field;
    if (field.startsWith('hb-alt')) altOpen = true;
    if (REL_FIELDS.includes(field)) relOpen = true;
    void tick().then(() => {
      document.getElementById(id)?.focus();
    });
  }

  let altOpen = $state(false);
  let altSummary = $state<HTMLButtonElement | undefined>(undefined);
  /* The second set is written when any of its four fields holds a value. */
  const altFilled = $derived(
    !!(draft.altTr || draft.altRg || dmgOf(draft.altDmgDie, draft.altDmgBonus) || draft.altDt)
  );
  const dropAltProblems = (): void => {
    if (problems.some((p) => fieldOf(p).startsWith('hb-alt'))) {
      problems = problems.filter((p) => !fieldOf(p).startsWith('hb-alt'));
    }
  };
  /* An emptied set by any path takes its lines along: they would name a button that has
     left the tree. */
  $effect(() => {
    const filled = altFilled;
    untrack(() => {
      if (filled) altOpen = true;
      else dropAltProblems();
    });
  });

  async function clearAlt(): Promise<void> {
    draft.altTr = '';
    draft.altRg = '';
    draft.altDmgDie = '';
    draft.altDmgBonus = '';
    draft.altDt = '';
    dropAltProblems();
    await tick();
    altSummary?.focus();
  }

  function refusedLine(r: ListWrite | HomebrewSaved): Msg {
    if (!r.ok && r.error === 'limit') {
      const { key, value } = r;
      return (t) => t.hbNotSaved + ' ' + limitText(key, value, t);
    }
    return (t) => t.hbSaveNetwork;
  }

  /* What the save in flight sends. The form stays editable meanwhile, so the baseline
     after the answer is this, not the form. */
  let sent: { draft: string; art: ArtValue; name: string };
  const sentDraft = (): ItemDraft => JSON.parse(sent.draft) as ItemDraft;

  /* After a write that created or wrote over the row: the sent draft is what is stored, and
     the picture written (`undefined`: the row's own, unchanged). */
  function settled(
    id: string,
    rev: number,
    content: HomebrewContent,
    written: string | null | undefined,
    made = false
  ): void {
    loadedId = id;
    if (written !== undefined) loadedArt = written;
    else {
      /* A text-only write keeps the row's picture, which another tab may have changed
         since the form loaded. */
      const held = rowKey === null ? undefined : store.item(rowKey);
      if (held) loadedArt = held.art ?? null;
    }
    /* A picture chosen during the save stays for the next one. */
    if (art === sent.art) art = { kind: 'keep' };
    revision = rev;
    base = content;
    loaded = sent.draft;
    banner = null;
    const { name } = sent;
    app.say((t) => (made ? t.hbCreated : t.hbSaved).replace('%s', name));
  }

  /* A create names the loaded picture when the form kept it, so «Сохранить как новый»
     after another device's delete is refused for a deleted own file and keeps a catalog
     picture. */
  async function create(
    pair: NewIds,
    content: HomebrewContent,
    a: string | null | undefined,
    retried = false
  ): Promise<void> {
    const written = a === undefined ? loadedArt : a;
    const r = await store.createItem(pair, sentDraft().bookId, content, written);
    if (!r.ok) {
      if (artGone(r)) await renamed(retried, (n) => create(pair, content, n, true));
      else refused = refusedLine(r);
      return;
    }
    rowKey = pair.key;
    ids = store.newIds();
    app.newItemMade();
    settled(pair.id, 1, content, written, true);
    app.replace(homebrewItemHash(pair.key));
  }

  /* A text-only update sends no `art`, so the row keeps a picture another tab gave it. */
  async function write(
    content: HomebrewContent,
    a: string | null | undefined,
    forced: boolean,
    retried = false
  ): Promise<void> {
    const r0 = row;
    if (!r0) {
      banner = 'gone';
      return;
    }
    const { bookId } = sentDraft();
    const patch =
      a === undefined ? { content, book_id: bookId } : { content, book_id: bookId, art: a };
    const r = await store.updateItem(r0, patch, forced ? null : revision);
    if (r.ok) settled(r0.id, r.revision, content, a);
    else if (r.error === 'conflict' || r.error === 'gone') banner = r.error;
    else if (artGone(r)) await renamed(retried, (n) => write(content, n, forced, true));
    else refused = refusedLine(r);
  }

  const artGone = (r: ListWrite | HomebrewSaved): boolean =>
    !r.ok && r.error === 'refused' && r.reason === 'artGone';

  /* The database refused the picture's name (another tab removed the picture from its last
     item meanwhile): with the cropped file still here, the save takes a new name and
     uploads again, once; else the author chooses the picture again. */
  async function renamed(
    retried: boolean,
    again: (name: string) => Promise<void>
  ): Promise<void> {
    const v = art;
    if (v.kind !== 'file' || retried) {
      artLine = (t) => t.hbArtGone;
      return;
    }
    const next = {
      ...v,
      id: store.newIds().id.replace(/-/g, ''),
      preview: app.env.media.preview(v.full)
    };
    art = next;
    sent.art = art;
    const name = await upload(next);
    if (name !== null) await again(name);
  }

  /* Uploads the cropped file's pair; null after a refusal, which the line under the buttons
     names. */
  async function upload(v: ArtValue & { kind: 'file' }): Promise<string | null> {
    const name = newArtName(v.ext, v.id);
    uploadingArt = true;
    const r = await store.uploadArt(name, v.full, v.thumb);
    uploadingArt = false;
    if (r.ok) return name;
    if (r.error === 'limit') {
      const { key, value } = r;
      refused = (t) => t.hbNotSaved + ' ' + limitText(key, value, t);
    } else refused = (t) => t.hbArtUploadFailed;
    return null;
  }

  /* The picture a save writes: `undefined` leaves the row's own; a file uploads first. */
  async function artToSend(): Promise<{ art: string | null | undefined } | null> {
    const v = art;
    switch (v.kind) {
      case 'keep':
        return { art: undefined };
      case 'remove':
        return { art: null };
      case 'item':
        return { art: v.img };
      default: {
        const name = await upload(v);
        return name === null ? null : { art: name };
      }
    }
  }

  /* Checks first: nothing is sent while a problem remains. `key` is the key the write
     uses: «Новая линия» stores it as the line. `from` is the row a language the author did
     not change is copied from. */
  async function run(
    key: string,
    send: (content: HomebrewContent, art: string | null | undefined) => Promise<void>,
    from: HomebrewContent | null = base
  ): Promise<void> {
    if (busy) return;
    refused = null;
    const origin = from ? { base: from, draft: JSON.parse(loaded) as ItemDraft } : null;
    const found = formProblems(draft, origin, store.books, {
      key,
      rungs,
      open: cardForm
    });
    if (found.length) {
      problems = found;
      if (found.some((p) => REL_FIELDS.includes(fieldOf(p)))) relOpen = true;
      if (found.some((p) => fieldOf(p).startsWith('hb-alt'))) altOpen = true;
      await tick();
      summary?.focus();
      return;
    }
    problems = [];
    busy = true;
    try {
      const content = contentOf(draft, origin, key) as HomebrewContent;
      sent = { draft: JSON.stringify(draft), art, name: title };
      const picture = await artToSend();
      if (picture) await send(content, picture.art);
    } finally {
      busy = false;
    }
  }

  /* «Сохранить мою версию»: the row is read again first, so a language the author did not
     change keeps what the other device wrote there. */
  async function saveMine(): Promise<void> {
    if (rowKey === null || busy) return;
    refused = null;
    if (!(await store.read())) {
      refused = (t) => t.hbWriteFailed;
      return;
    }
    const now = store.item(rowKey)?.content ?? base;
    await run(rowKey, (c, a) => write(c, a, true), now);
  }

  function save(): Promise<void> {
    return rowKey === null
      ? run(ids.key, (c, a) => create(ids, c, a))
      : run(rowKey, (c, a) => write(c, a, false));
  }

  /* Reads the row again and puts it in the form; the draft stays when that fails. */
  async function reload(): Promise<boolean> {
    refused = null;
    if (!(await store.read())) {
      refused = (t) => t.hbWriteFailed;
      return false;
    }
    const r = rowKey === null ? undefined : store.item(rowKey);
    if (r) load(r);
    else banner = 'gone';
    return !!r;
  }

  async function showNew(): Promise<void> {
    if (dirty && !app.env.dialog.confirm(t.hbDropEdits)) return;
    await reload();
  }

  async function revert(): Promise<void> {
    if (busy || !app.env.dialog.confirm(t.hbRevertAsk)) return;
    busy = true;
    const done = await reload();
    busy = false;
    if (!done) return;
    adding = null;
    addIds = null;
    cardForm = null;
    app.say((t) => t.hbReverted);
    await tick();
    /* The button left with the changes: the heading takes the focus. */
    document.querySelector<HTMLElement>('h1.ttl')?.focus();
  }

  async function remove(): Promise<void> {
    const r0 = row;
    if (!r0) return;
    const name = nameOf(preview, lang);
    const uses = itemUses(store.items, r0.key);
    const lists = plural(inLists, t.hbListsIn, lang);
    const items = plural(uses, t.hbItemsIn, lang);
    const lead =
      inLists && uses
        ? t.hbDeleteItemInListsRel.replace('%s', name).replace('%l', lists).replace('%r', items)
        : inLists
          ? t.hbDeleteItemInLists.replace('%s', name).replace('%l', lists)
          : uses
            ? t.hbDeleteItemRel.replace('%s', name).replace('%r', items)
            : t.hbDeleteItem.replace('%s', name);
    /* The lists are not read: the count is unknown, so the question says the lists
       clause (rule 3). */
    const unread = app.cloudLists?.status !== 'ready';
    const ask = deleteItemAsk(unread ? lead + ' ' + t.hbDeleteListsUnread : lead, false, t);
    if (!app.env.dialog.confirm(ask)) return;
    refused = null;
    deleting = true;
    busy = true;
    const r = await store.removeItem(r0);
    busy = false;
    if (!r.ok) {
      deleting = false;
      refused = (t) => t.hbDeleteFailed;
      return;
    }
    leaving = true;
    app.say((t) => t.hbDeleted.replace('%s', name));
    app.go(HOMEBREW_HASH);
  }

  /* Enter in a one-line field saves, whatever the kind: the form has several text fields,
     so the browser's own implicit submission would save only a loot form. A name field
     inside the form sends itself and stops the event first. */
  function enterSaves(e: KeyboardEvent): boolean {
    if (e.key !== 'Enter' || e.defaultPrevented) return false;
    const el = e.target;
    return el instanceof HTMLInputElement && !!formEl?.contains(el);
  }

  /* Ctrl+S or Cmd+S saves while the form is on screen. */
  function onkeydown(e: KeyboardEvent): void {
    if (!formLoaded || missing || !app.user) return;
    if (enterSaves(e) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's')) {
      e.preventDefault();
      void save();
    }
  }

  function pickBook(value: string): void {
    if (value === '__new') {
      adding = 'book';
      addIds = store.newIds();
      return;
    }
    draft.bookId = value || null;
    draft.section = null;
    clear('hb-book');
    clear('hb-section');
  }

  function pickSection(value: string): void {
    if (value === '__new') {
      adding = 'section';
      addIds = store.newIds();
      return;
    }
    draft.section = value || null;
    clear('hb-section');
  }

  /* The name field leaves the page: the focus goes to the select that takes its place. */
  function closeAdd(): void {
    const id = adding === 'book' ? 'hb-book' : 'hb-section';
    adding = null;
    addIds = null;
    void tick().then(() => {
      document.getElementById(id)?.focus();
    });
  }

  async function createSource(name: string): Promise<string | null> {
    if (!name.trim()) return t.hbErrSourceName;
    if (nameTaken([...store.books.map((b) => b.content), ...HOME_NAMES], name)) {
      return t.hbSourceTaken.replace('%s', name.trim());
    }
    if (!addIds) return t.hbCreateFailed;
    const pair = addIds;
    const r = await store.createBook(pair, name, lang);
    if (!r.ok) return r.error === 'limit' ? limitText(r.key, r.value, t) : t.hbCreateFailed;
    draft.bookId = pair.id;
    draft.section = null;
    clear('hb-book');
    const made = name.trim();
    app.say((t) => t.hbSourceCreated.replace('%s', made));
    closeAdd();
    return null;
  }

  async function createSection(name: string): Promise<string | null> {
    const b = book;
    if (!b) return t.hbErrBookGone;
    const sections = b.content.sections ?? [];
    if (!name.trim()) return t.hbErrSectionName;
    if (nameTaken(sections, name)) return t.hbSectionTaken.replace('%s', name.trim());
    if (sections.length >= SECTIONS_MAX) {
      return t.hbSectionsFull.replace('%n', String(SECTIONS_MAX));
    }
    if (!addIds) return t.hbWriteFailed;
    const sectionKey = addIds.key;
    const r = await store.addSection(b, sectionKey, name, lang);
    if (!r.ok) {
      return r.error === 'conflict' || r.error === 'gone' ? t.hbBookChanged : t.hbWriteFailed;
    }
    draft.section = sectionKey;
    clear('hb-section');
    const made = name.trim();
    app.say((t) => t.hbSectionCreated.replace('%s', made));
    closeAdd();
    return null;
  }

  const pair = (map: Record<string, readonly [string, string]>) =>
    Object.entries(map).map(([value, words]) => ({
      value,
      label: lang === 'ru' ? words[0] : words[1]
    }));
  const KINDS = $derived([
    { value: 'item' as const, label: t.item },
    { value: 'consumable' as const, label: t.cons },
    { value: 'equip' as const, label: t.fEquip }
  ]);
  const TYPES = $derived(pair(EQ_TYPE) as { value: ItemDraft['t']; label: string }[]);
  const RANKS = (['1', '2', '3', '4'] as const).map((value) => ({ value, label: value }));
  const TIERS = $derived<{ value: ItemDraft['tier']; label: string }[]>([
    { value: '', label: t.hbNoTier },
    ...RANKS
  ]);
  /* «Без ранга» is a choice of its own here: a new item's stat block starts with none
     pressed (docs/specs/FEATURES.md, "Homebrew"). */
  const EQ_TIERS = $derived<{ value: ItemDraft['eqTier']; label: string }[]>([
    { value: 'none', label: t.hbNoTier },
    ...RANKS
  ]);
  const CLASSES = $derived(pair(EQ_CLS) as { value: ItemDraft['cls']; label: string }[]);
  const TRAITS = $derived(pair(EQ_TRAIT) as { value: ItemDraft['tr']; label: string }[]);
  const RANGES = $derived(pair(EQ_RANGE) as { value: ItemDraft['rg']; label: string }[]);
  const DAMAGE = $derived<{ value: ItemDraft['dt']; label: string }[]>([
    { value: 'phy', label: t.hbDtPhy },
    { value: 'mag', label: t.hbDtMag },
    { value: 'any', label: t.hbDtAny }
  ]);
  const BURDEN = $derived(pair(EQ_BURDEN) as { value: ItemDraft['bu']; label: string }[]);
  const descKey = $derived(editIn === 'ru' ? 'rud' : 'ende');
  const descLength = $derived(Array.from(draft[descKey]).length);
  const DESC_TOOLS: readonly MarkupTool[] = ['bold', 'italic', 'ul', 'ol', 'table'];
  const weapon = $derived(draft.kind === 'equip' && draft.t !== 'armor');
  const VIEWS = $derived([
    { value: 'screen' as const, label: t.hbPreviewScreen },
    { value: 'print' as const, label: t.hbPreviewPrint }
  ]);
  const narrow = $derived(app.band === 'narrow');
  const stored = $derived(rowKey !== null && !!row);
  /* The stored record, never the draft: a link and a share text show what a reader gets. */
  const storedRecord = $derived(
    rowKey === null ? undefined : store.records.find((r) => r.id === rowKey)
  );
  /* A key with no record has no line: this tab's delete removes the row first. */
  const linkState = $derived<'new' | 'saved' | 'unsaved' | null>(
    rowKey === null
      ? 'new'
      : !storedRecord || banner === 'gone'
        ? null
        : dirty
          ? 'unsaved'
          : 'saved'
  );
  const linkText = $derived(
    linkState === 'new'
      ? t.hbLinkNew
      : linkState === 'unsaved'
        ? t.hbLinkUnsaved
        : t.hbLinkSaved
  );
  /* Taken at the press, so a later save does not reword a shown toast. */
  const linkMsg: Msg = $derived(
    dirty ? (d: Dict) => d.hbLinkCopiedSaved : (d: Dict) => d.linkCopied
  );
  const footSize = $derived(app.large ? 'md' : 'sm');

  /* A band change takes the sheet away with no `close` event. */
  $effect.pre(() => {
    if (!narrow) untrack(closePreview);
  });

  /* The print card is the only one that reports a cut, and the sheet takes it away. */
  function closePreview(): void {
    if (!previewing) return;
    previewing = false;
    clipped = false;
    /* A band change takes the button away too, and the focus must not drop to `body`. */
    void tick().then(() => {
      (previewButton?.isConnected ? previewButton : document.getElementById('main'))?.focus();
    });
  }

  $effect(() => (ebar ? watchBarHeight(ebar, '--ebar-h') : undefined));

  /* From 761 to 799 px the preview stands under the form (docs/specs/FEATURES.md, "Saving"). */
  function toPreview(): void {
    if (!previewColumn) return;
    previewColumn.focus({ preventScroll: true });
    app.env.scroll.into(previewColumn, { block: 'start' });
  }
</script>

<!-- eslint-disable @typescript-eslint/no-confusing-void-expression -- a `{@render}` tag
     reads as a void expression to this rule; every field below renders one. -->
{#snippet choice<T extends string>(
  field: FieldId,
  label: string,
  options: readonly { value: T; label: string }[],
  value: T,
  onchange: (v: T) => void,
  none: T | undefined
)}
  <FormField {label} error={errText(field)} errorId={errId(field)}>
    <Seg
      id={field}
      label={LABELS[field]}
      {options}
      {value}
      describedby={errId(field)}
      {none}
      {onchange}
      neutral
      grid={options.length > 4 || field === 'hb-type' || field === 'hb-bu'}
    />
  </FormField>
{/snippet}

<!-- «Урон»: a die select and a flat bonus field, one problem for the pair. -->
{#snippet damage(
  field: 'hb-dmg' | 'hb-alt-dmg',
  dieKey: 'dmgDie' | 'altDmgDie',
  bonusKey: 'dmgBonus' | 'altDmgBonus',
  main: boolean
)}
  <div class="dmg">
    <div class="col">
      <label class="sub" for={field}>{t.hbDmgDie}</label>
      <select
        id={field}
        value={draft[dieKey]}
        aria-label={main ? undefined : t.hbAlt + ': ' + t.hbDmgDie}
        aria-required={main ? true : undefined}
        aria-invalid={problemOf(field) ? true : undefined}
        aria-describedby={errId(field)}
        onchange={(e) => {
          set(dieKey, e.currentTarget.value as ItemDraft['dmgDie'], field);
        }}
      >
        <option value="">{t.hbDie}</option>
        {#each DICE as d (d)}
          <option value={d}>{d}</option>
        {/each}
      </select>
    </div>
    <span class="plus" aria-hidden="true">+</span>
    <div class="col">
      <label class="sub" for={field + '-bonus'}>{t.hbDmgBonus}</label>
      <TextInput
        id={field + '-bonus'}
        label={main ? undefined : t.hbAlt + ': ' + t.hbDmgBonus}
        bind:value={draft[bonusKey]}
        inputmode="numeric"
        invalid={!!problemOf(field)}
        describedby={errId(field)}
        autocomplete="off"
        oninput={() => {
          clear(field);
        }}
      />
    </div>
  </div>
{/snippet}

<!-- Whether the stored item's link shows the form. No live region: it follows the typing. -->
{#snippet linkLine(id: string)}
  <p class="lstate" class:unsaved={linkState === 'unsaved'} class:unmade={linkState === 'new'}>
    <span class="dot" aria-hidden="true"></span><span {id}>{linkText}</span>
  </p>
{/snippet}

<!-- A saved item goes into a list as a reference: unsaved edits reach it with «Сохранить». -->
{#snippet cardFoot()}
  <!-- The foot speaks the interface language, whatever the card's. -->
  <div style="display: contents" lang={app.lang}>
    {@render linkLine('hb-link-card')}
    {#if storedRecord && app.index}
      <AddToList {app} key={storedRecord.id} ids={[storedRecord.id]} primary size={footSize} />
      <RecordActions
        {app}
        index={app.index}
        it={storedRecord}
        row="link"
        size={footSize}
        {linkMsg}
        describedby="hb-link-card"
      />
    {/if}
  </div>
{/snippet}

<!-- The preview's body: the card draws in one place per band, the column or the sheet. -->
{#snippet previewBody()}
  {#if app.index}
    <!-- The switches speak the interface language, whatever the card's. -->
    <div class="pviews" lang={app.lang}>
      <Seg
        small
        neutral
        options={VIEWS}
        value={view}
        label={t.hbPreviewShow}
        onchange={(v: 'screen' | 'print') => {
          view = v;
          if (v === 'screen') clipped = false;
        }}
      />
      {#if view === 'print'}<PrintSwitches {app} />{/if}
    </div>
    {#if view === 'print'}
      <PrintPreview
        it={card}
        index={previewIndex ?? app.index}
        lang={editIn}
        bw={app.shownPrintBW}
        compact={app.shownPrintCompact}
        fonts={app.env.fonts}
        artBroken={previewBroken}
        onartfail={() => {
          previewBroken = true;
        }}
        onclipped={(c: boolean) => {
          clipped = c;
        }}
      />
    {:else}
      <RecordCard
        it={card}
        index={previewIndex ?? app.index}
        lang={editIn}
        linkLang={app.lang}
        artBroken={previewBroken}
        onartfail={() => {
          previewBroken = true;
        }}
        dossier={app.large}
        pick={linkState ? cardFoot : undefined}
      />
    {/if}
  {/if}
{/snippet}

<svelte:window {onkeydown} />

<!-- Up to 760 px the lead is not drawn, as on `#/homebrew`. -->
{#if app.user === null}
  <PageTitle title={t.srcHomebrew} sub={headSub} />
  <SignInPrompt
    {app}
    lead={app.held ? t.sessionEnded : t.hbSignIn}
    after={{ hash: app.hash }}
  />
{:else if app.user === undefined}
  <!-- The session is not known yet. -->
{:else if store.status === 'error' && !formLoaded}
  <PageTitle title={t.srcHomebrew} sub={headSub} />
  <LoadState {t} failed text={t.hbLoadFailed} onretry={() => void store.load()} />
{:else if !formLoaded && !missing}
  <PageTitle title={t.srcHomebrew} sub={headSub} />
  <LoadState {t} failed={false} text={t.hbLoadFailed} onretry={() => void store.load()} />
{:else if missing}
  <ErrorPage title={t.notFound} said heard={`${t.notFound}. ${t.notFoundSub}`}>
    {t.notFoundSub}
    {#snippet actions()}
      <Button variant="primary" href={app.href(HOMEBREW_HASH)} sameTab>{t.srcHomebrew}</Button>
    {/snippet}
  </ErrorPage>
{:else}
  <Crumb href={app.href(HOMEBREW_HASH)} label={t.srcHomebrew} {title} />
  <!-- Always drawn: a chosen source must not push the form down. -->
  <p class="esub">{sub}</p>
  <div class="hbedit">
    <Panel>
      <form
        class="hbform"
        data-primary
        novalidate
        bind:this={formEl}
        onsubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        {#if shown.length}
          <div class="errs" role="alert" tabindex="-1" bind:this={summary}>
            <b>{plural(shown.length, t.hbFixN, lang)}</b>
            <ul>
              {#each shown as s (s.field + ':' + (s.lang ?? ''))}
                <li>
                  <button
                    type="button"
                    class="errlink"
                    onclick={() => {
                      focusField(s.field, s.lang);
                    }}
                    >{LABELS[s.field]}{s.lang && s.lang !== editIn
                      ? ` (${s.lang.toUpperCase()})`
                      : ''} - {lowerFirst(problemText(s.p, t))}</button
                  >
                </li>
              {/each}
            </ul>
          </div>
        {/if}
        <StatusRegion
          text={banner === 'conflict'
            ? t.hbConflict
            : banner === 'gone'
              ? t.hbGone
              : view === 'print' && clipped
                ? t.hbPrintClipped
                : ''}
        />
        {#if banner === 'conflict'}
          <NoticeBox>
            {t.hbConflict}
            {#snippet actions()}
              <Button
                size="sm"
                variant="danger"
                onclick={() => {
                  void saveMine();
                }}>{t.hbSaveMine}</Button
              >
              <Button size="sm" variant="primary" onclick={() => void showNew()}
                >{t.hbShowNew}</Button
              >
            {/snippet}
          </NoticeBox>
        {:else if banner === 'gone'}
          <NoticeBox>
            {t.hbGone}
            {#snippet actions()}
              <Button
                size="sm"
                variant="primary"
                onclick={() => void run(ids.key, (c, a) => create(ids, c, a))}
                >{t.hbSaveAsNew}</Button
              >
              <Button size="sm" href={app.href(HOMEBREW_HASH)} sameTab>{t.srcHomebrew}</Button>
            {/snippet}
          </NoticeBox>
        {/if}
        <section class="grp" aria-labelledby="g-item">
          <h2 id="g-item">{t.hbGroupItem}</h2>
          {@render choice(
            'hb-kind',
            t.hbKind,
            KINDS,
            draft.kind,
            (v) => {
              set('kind', v, 'hb-kind');
            },
            undefined
          )}
          {#if draft.kind === 'equip'}
            {@render choice(
              'hb-type',
              t.hbType,
              TYPES,
              draft.t,
              (v) => {
                set('t', v, 'hb-type');
              },
              undefined
            )}
          {/if}

          <FormField label={t.hbTextLang}>
            <Seg
              label={t.hbTextLang}
              options={langOptions('item', draft, t)}
              value={editIn}
              onchange={(v: Lang) => {
                editIn = v;
              }}
              neutral
              oneLine
            />
          </FormField>
          <FormField
            label={t.hbName}
            for="hb-name"
            error={errText('hb-name')}
            errorId={errId('hb-name')}
          >
            <TextInput
              id="hb-name"
              bind:value={draft[editIn]}
              lang={editIn}
              maxlength={NAME_MAX}
              required
              invalid={!!problemOf('hb-name')}
              describedby={errId('hb-name')}
              autocomplete="off"
              oninput={() => {
                clear('hb-name');
              }}
            />
          </FormField>
          <FormField
            label={t.hbDesc}
            for="hb-desc"
            optional={t.hbOptional}
            error={errText('hb-desc')}
            errorId={errId('hb-desc')}
          >
            <MarkupField
              id="hb-desc"
              rows={5}
              bind:value={draft[descKey]}
              maxlength={DESC_MAX}
              invalid={!!problemOf('hb-desc')}
              describedby={errId('hb-desc')}
              oninput={() => {
                clear('hb-desc');
              }}
              label={t.hbDesc}
              tools={DESC_TOOLS}
              {t}
              textLang={editIn}
            />
            {#if descLength > counterFrom(DESC_MAX)}
              <span class="counter">{descLength} / {DESC_MAX}</span>
            {/if}
            {#if view === 'print' && clipped}
              <NoticeBox>{t.hbPrintClipped}</NoticeBox>
            {/if}
          </FormField>
          <ArtField
            {app}
            {store}
            {selfKey}
            saved={loadedArt}
            bind:value={art}
            line={artLine?.(t, lang) ?? null}
            glyph={kindGlyph(preview.kind, preview.eq?.t ?? preview.eqType)}
          />

          {#if draft.kind !== 'equip'}
            <FormField
              label={t.tier}
              optional={t.hbOptional}
              error={errText('hb-tier')}
              errorId={errId('hb-tier')}
            >
              <Seg
                id="hb-tier"
                label={t.tier}
                options={TIERS}
                value={draft.tier}
                describedby={errId('hb-tier')}
                neutral
                oneLine
                onchange={(v: ItemDraft['tier']) => {
                  set('tier', v, 'hb-tier');
                }}
              />
            </FormField>
          {/if}
        </section>

        {#if draft.kind === 'equip'}
          <section class="grp pairs" aria-labelledby="g-stats">
            <h2 id="g-stats">{t.hbGroupStats}</h2>
            <FormField label={t.tier} error={errText('hb-eqtier')} errorId={errId('hb-eqtier')}>
              <Seg
                id="hb-eqtier"
                label={t.tier}
                options={EQ_TIERS}
                value={draft.eqTier}
                describedby={errId('hb-eqtier')}
                neutral
                oneLine
                onchange={(v: ItemDraft['eqTier']) => {
                  set('eqTier', v, 'hb-eqtier');
                }}
              />
            </FormField>
            {#if weapon}
              {@render choice(
                'hb-cls',
                t.hbCls,
                CLASSES,
                draft.cls,
                (v) => {
                  set('cls', v, 'hb-cls');
                },
                undefined
              )}
              <div class="full">
                {@render choice(
                  'hb-tr',
                  t.hbTrait,
                  TRAITS,
                  draft.tr,
                  (v) => {
                    set('tr', v, 'hb-tr');
                  },
                  undefined
                )}
              </div>
              <div class="full">
                {@render choice(
                  'hb-rg',
                  t.hbRange,
                  RANGES,
                  draft.rg,
                  (v) => {
                    set('rg', v, 'hb-rg');
                  },
                  undefined
                )}
              </div>
              <FormField label={t.hbDmg} error={errText('hb-dmg')} errorId={errId('hb-dmg')}>
                {@render damage('hb-dmg', 'dmgDie', 'dmgBonus', true)}
              </FormField>
              {@render choice(
                'hb-dt',
                t.hbDt,
                DAMAGE,
                draft.dt,
                (v) => {
                  set('dt', v, 'hb-dt');
                },
                undefined
              )}
              <div class="full">
                {@render choice(
                  'hb-bu',
                  t.hbBurden,
                  BURDEN,
                  draft.bu,
                  (v) => {
                    set('bu', v, 'hb-bu');
                  },
                  undefined
                )}
              </div>
              <div class="alt full">
                <div class="althead">
                  <Button
                    variant="bare"
                    size="sm"
                    caret
                    expanded={altOpen}
                    controls="hb-alt-body"
                    bind:el={altSummary}
                    onclick={() => {
                      altOpen = !altOpen;
                    }}>{t.hbAlt}</Button
                  >
                </div>
                <div class="altbody" id="hb-alt-body" hidden={!altOpen}>
                  {@render choice(
                    'hb-alt-tr',
                    t.hbTrait,
                    TRAITS,
                    draft.altTr,
                    (v) => {
                      set('altTr', v, 'hb-alt-tr');
                    },
                    ''
                  )}
                  {@render choice(
                    'hb-alt-rg',
                    t.hbRange,
                    RANGES,
                    draft.altRg,
                    (v) => {
                      set('altRg', v, 'hb-alt-rg');
                    },
                    ''
                  )}
                  <FormField
                    label={t.hbDmg}
                    error={errText('hb-alt-dmg')}
                    errorId={errId('hb-alt-dmg')}
                  >
                    {@render damage('hb-alt-dmg', 'altDmgDie', 'altDmgBonus', false)}
                  </FormField>
                  {@render choice(
                    'hb-alt-dt',
                    t.hbDt,
                    DAMAGE,
                    draft.altDt,
                    (v) => {
                      set('altDt', v, 'hb-alt-dt');
                    },
                    ''
                  )}
                  {#if altFilled}
                    <Button size="sm" onclick={() => void clearAlt()}>{t.hbAltClear}</Button>
                  {/if}
                </div>
              </div>
            {:else}
              <FormField
                label={t.hbAs}
                for="hb-as"
                error={errText('hb-as')}
                errorId={errId('hb-as')}
              >
                <TextInput
                  id="hb-as"
                  bind:value={draft.as}
                  inputmode="numeric"
                  required
                  invalid={!!problemOf('hb-as')}
                  describedby={errId('hb-as')}
                  autocomplete="off"
                  oninput={() => {
                    clear('hb-as');
                  }}
                />
              </FormField>
              <FormField label={t.hbTh} error={errText('hb-th')} errorId={errId('hb-th')}>
                <div class="pair" role="group" aria-label={t.hbTh}>
                  <div class="col">
                    <label class="sub" for="hb-th0">{t.hbThMajor}</label>
                    <TextInput
                      id="hb-th0"
                      bind:value={draft.th0}
                      inputmode="numeric"
                      required
                      invalid={!!problemOf('hb-th')}
                      describedby={errId('hb-th')}
                      autocomplete="off"
                      oninput={() => {
                        clear('hb-th');
                      }}
                    />
                  </div>
                  <div class="col">
                    <label class="sub" for="hb-th1">{t.hbThSevere}</label>
                    <TextInput
                      id="hb-th1"
                      bind:value={draft.th1}
                      inputmode="numeric"
                      required
                      invalid={!!problemOf('hb-th')}
                      describedby={errId('hb-th')}
                      autocomplete="off"
                      oninput={() => {
                        clear('hb-th');
                      }}
                    />
                  </div>
                </div>
              </FormField>
            {/if}
          </section>
        {/if}

        <section class="grp pairs" aria-labelledby="g-where">
          <h2 id="g-where">{t.hbGroupWhere}</h2>
          <FormField
            label={adding === 'book' ? undefined : t.hbSource}
            for="hb-book"
            error={adding === 'book' ? undefined : errText('hb-book')}
            errorId={errId('hb-book')}
          >
            {#if adding === 'book'}
              <NameField
                id="hb-book-new"
                label={t.hbNewSource}
                submit={t.create}
                cancel={t.cancel}
                onsubmit={createSource}
                oncancel={closeAdd}
                maxlength={BOOK_NAME_MAX}
              />
            {:else}
              <PickSelect
                {app}
                id="hb-book"
                value={draft.bookId ?? ''}
                options={[
                  { id: '', name: t.noSource },
                  ...books.map((b) => ({ id: b.id, name: named(b.content) })),
                  ...(draft.bookId !== null && !book ? [{ id: draft.bookId, name: '?' }] : [])
                ]}
                count={books.length}
                create={{ value: '__new', option: t.hbSourceNew, row: t.hbNewSource }}
                find={t.hbFindSources}
                invalid={!!problemOf('hb-book')}
                describedby={errId('hb-book')}
                onchange={pickBook}
              />
            {/if}
          </FormField>
          {#if book}
            <FormField
              label={adding === 'section' ? undefined : t.hbSection}
              for="hb-section"
              optional={t.hbOptional}
              error={adding === 'section' ? undefined : errText('hb-section')}
              errorId={errId('hb-section')}
            >
              {#if adding === 'section'}
                <NameField
                  id="hb-section-new"
                  label={t.hbNewSection}
                  submit={t.create}
                  cancel={t.cancel}
                  onsubmit={createSection}
                  oncancel={closeAdd}
                  maxlength={BOOK_NAME_MAX}
                />
              {:else}
                <PickSelect
                  {app}
                  id="hb-section"
                  value={draft.section ?? ''}
                  options={[
                    { id: '', name: t.hbNoSection },
                    ...(book.content.sections ?? []).map((s) => ({
                      id: s.key,
                      name: named(s)
                    }))
                  ]}
                  count={(book.content.sections ?? []).length}
                  create={{ value: '__new', option: t.hbSectionNew, row: t.hbNewSection }}
                  find={t.hbFindSections}
                  describedby={errId('hb-section')}
                  onchange={pickSection}
                />
              {/if}
            </FormField>
          {/if}
        </section>

        <details class="rel" bind:open={relOpen}>
          <summary
            >{t.hbRelations}{#if relCount > 0}<span class="n">{' · ' + String(relCount)}</span
              >{/if}</summary
          >
          <HomebrewRelations
            {app}
            {store}
            {draft}
            {selfKey}
            textLang={editIn}
            {errText}
            {errId}
            {set}
            bind:adding={cardForm}
          />
        </details>

        {#if inLists > 0}
          <p class="hint">{plural(inLists, t.hbInListsN, lang)}</p>
        {/if}

        <!-- The form's last child: its bottom edge is the panel's. -->
        <div class="ebar" bind:this={ebar}>
          <!-- In the bar, which stays in the window: a line under it would not. -->
          {#if uploadingArt}
            <p class="hint" role="status">{t.hbArtUploading}</p>
          {/if}
          {#if refused}
            <p class="refused" role="alert">{refused(t, lang)}</p>
          {/if}
          {#if narrow && storedRecord && linkState && app.index}
            <div class="linkline">
              {@render linkLine('hb-link-bar')}
              <RecordActions
                {app}
                index={app.index}
                it={storedRecord}
                row="copy"
                size="sm"
                {linkMsg}
                describedby="hb-link-bar"
              />
            </div>
          {/if}
          <Button
            variant="primary"
            size={narrow ? 'sm' : 'md'}
            disabled={busy || banner === 'conflict'}
            onclick={() => void save()}>{t.save}</Button
          >
          {#if dirty && stored}
            <Button size={narrow ? 'sm' : 'md'} disabled={busy} onclick={() => void revert()}
              >{t.hbRevert}</Button
            >
          {/if}
          {#if narrow}
            <Button
              size="sm"
              bind:el={previewButton}
              onclick={() => {
                previewing = true;
              }}>{t.hbPreview}</Button
            >
            {#if stored}
              <span class="barmore">
                <MoreMenu {app} id="hb-bar-more" size="sm">
                  {#snippet children(close: () => void)}
                    <button
                      type="button"
                      role="menuitem"
                      class="danger"
                      tabindex="-1"
                      onclick={() => {
                        close();
                        void remove();
                      }}>{t.del}</button
                    >
                  {/snippet}
                </MoreMenu>
              </span>
            {/if}
          {:else}
            {#if app.band === 'mid'}
              <span class="topreview"><Button onclick={toPreview}>{t.hbPreview}</Button></span>
            {/if}
            {#if stored}
              <Button variant="danger" onclick={() => void remove()}>{t.del}</Button>
            {/if}
          {/if}
        </div>
      </form>
    </Panel>
    {#if !narrow}
      <div
        class="preview"
        tabindex="-1"
        bind:this={previewColumn}
        lang={editIn === app.lang ? undefined : editIn}
      >
        {@render previewBody()}
      </div>
    {/if}
  </div>
  {#if previewing && narrow}
    <Sheet {app} label={t.hbPreview} title={t.hbPreview} onclose={closePreview}>
      <div lang={editIn === app.lang ? undefined : editIn}>{@render previewBody()}</div>
    </Sheet>
  {/if}
{/if}

<style>
  .esub {
    margin: 0 0 12px;
    color: var(--muted);
    font-size: var(--t-small);
    max-width: var(--measure-line);
    overflow-wrap: anywhere;
  }

  .hbedit {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 18px;
    align-items: start;
  }

  /* 340px from 800px, 420px from 1100px: the print card is drawn at the column's width
     (`PrintPreview.svelte`). */
  @media (min-width: 800px) {
    .hbedit {
      grid-template-columns: minmax(0, 1fr) 340px;
    }

    /* A full card with its relations is taller than the viewport: the sticky preview
       scrolls inside, or its bottom stays out of reach. */
    .preview {
      position: sticky;
      top: var(--anchor-top);
      max-height: calc(
        100dvh - max(var(--anchor-top), var(--real-top, var(--anchor-top))) - 16px
      );
      overflow-y: auto;
    }
  }

  /* The form keeps its measure past 1180px: a wider form only moves the preview away
     (964px at 1920, measured 2026-11-04). */
  @media (min-width: 1100px) {
    .hbedit {
      grid-template-columns: minmax(0, 720px) 420px;
    }
  }

  /* From 1440 px the preview takes the free width and draws as the dossier. */
  @media (min-width: 1440px) {
    .hbedit {
      grid-template-columns: minmax(0, 720px) minmax(0, 1fr);
    }

    /* The dossier card has no padding, so the scroll box would cut a focus ring at its
       right and bottom edges. */
    .preview {
      padding-inline-end: 4px;
      padding-bottom: 4px;
    }
  }

  /* A shorter picture keeps the actions in view at 1280x800. */
  @media (min-width: 800px) and (max-width: 1439px) {
    .preview :global(.card.full .card-media) {
      max-height: clamp(140px, 100dvh - 662px, 420px);
    }

    .preview :global(.card.full .statb) {
      margin-block: 0;
      padding-block: 6px;
    }
  }

  /* The dossier preview is narrower than a record page: its buttons take the card's width,
     under the picture, so they keep one row. */
  @media (min-width: 761px) {
    .preview :global(.card.dossier:not(.slim) .card-media) {
      grid-row: 1;
    }

    .preview :global(.card.dossier:not(.slim) .cardpick) {
      grid-column: 1 / -1;
    }
  }

  /* A column, not a grid: a sticky grid item cannot leave its own row, and `.ebar` must. */
  .hbform {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  /* «Без ранга» and four digits of 44px keep one line at 320px. */
  @media (max-width: 340px) {
    .hbform {
      margin-inline: -10px;
    }
  }

  .grp {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
  }

  .grp + .grp {
    padding-top: 16px;
    border-top: 1px solid var(--line);
  }

  .grp h2 {
    margin: 0;
    font-size: var(--t-title);
    font-weight: 650;
  }

  /* From 1000 px the short choices pair up. */
  @media (min-width: 1000px) {
    .pairs {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px 20px;
      align-items: start;
    }

    .pairs h2,
    .full {
      grid-column: 1 / -1;
    }
  }

  .pviews {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 12px;
  }

  /* A long choice row wraps instead of running off a narrow screen. */
  .hbform :global(.seg:not(.grid)) {
    flex-wrap: wrap;
  }

  .hint,
  .counter {
    margin: 0;
    font-size: var(--t-data);
    color: var(--muted2);
  }

  .counter {
    justify-self: end;
  }

  .refused {
    margin: 0;
    font-size: var(--t-data);
    color: var(--danger-text);
  }

  /* Each input of a pair carries its own label over it; at 360 px a label wraps inside
     its column (docs/specs/FEATURES.md, "Consistency rules", rule 15). */
  .pair {
    display: flex;
    flex-wrap: wrap;
    gap: var(--gap-sm);
    max-width: 360px;
  }

  .pair .col {
    flex: 1 1 140px;
  }

  .col {
    display: grid;
    gap: 4px;
    min-width: 0;
  }

  .sub {
    font-size: var(--t-data);
    color: var(--muted);
  }

  .dmg {
    display: flex;
    align-items: flex-end;
    gap: var(--gap-sm);
    max-width: 360px;
  }

  /* The die keeps its width at 320 px; the bonus field takes the rest. */
  .dmg .col:first-child {
    flex: none;
  }

  /* The die's field is as tall as the bonus field beside it. */
  .dmg select {
    height: 46px;
    min-width: 5.5em;
  }

  .plus {
    padding-bottom: 12px;
    color: var(--muted);
  }

  .alt,
  .altbody,
  .rel {
    display: grid;
    gap: 16px;
  }

  .altbody[hidden] {
    display: none;
  }

  .althead {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .althead :global(.btn.bare) {
    color: var(--muted);
  }

  .altbody > :global(.btn) {
    justify-self: start;
  }

  .rel summary {
    cursor: pointer;
    font-size: var(--t-title);
    font-weight: 650;
    width: fit-content;
  }

  .rel summary .n {
    color: var(--muted2);
    font-size: var(--t-data);
    font-weight: 500;
  }

  .rel[open] summary {
    margin-bottom: 12px;
  }

  /* The fold's summary reaches the thumb target by its padded box. */
  .rel summary {
    padding-block: max(0px, calc((var(--thumb) - 1lh) / 2));
    margin-block: min(0px, calc((1lh - var(--thumb)) / 2));
  }

  .rel[open] summary {
    margin-bottom: calc(12px + min(0px, calc((1lh - var(--thumb)) / 2)));
  }

  /* The form's bar, on the ground of `Sheet.svelte`'s foot. */
  .ebar {
    display: flex;
    flex-wrap: wrap;
    gap: var(--gap-sm);
    margin: 0 -18px;
    padding: 10px 18px calc(10px + env(safe-area-inset-bottom));
    background: var(--surface);
    border-top: 1px solid var(--line);
  }

  /* Flush with the panel's bottom edge: the bar takes back the panel's padding. */
  .ebar:last-child {
    margin-bottom: -18px;
    border-radius: 0 0 calc(var(--r) - 1px) calc(var(--r) - 1px);
  }

  /* The form reaches 10px into the panel's padding here, so 8px are left to its border. */
  @media (max-width: 340px) {
    .ebar {
      margin-inline: -8px;
    }
  }

  .ebar > p {
    flex: 1 0 100%;
  }

  .topreview {
    display: contents;
  }

  @media (min-width: 800px) {
    .topreview {
      display: none;
    }
  }

  /* The link state line and its dot, in the preview card's foot and the phone bar. */
  .lstate {
    flex: 1 0 100%;
    display: flex;
    align-items: flex-start;
    gap: 8px;
    margin: 0;
    font-size: var(--t-data);
    line-height: 1.4;
    color: var(--muted);
  }

  .lstate.unsaved {
    color: var(--gold-soft);
  }

  .dot {
    flex: none;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    margin-top: calc((1lh - 8px) / 2);
    background: var(--cons);
  }

  .unsaved .dot {
    background: var(--gold);
  }

  .unmade .dot {
    background: var(--muted2);
  }

  .linkline {
    flex: 1 0 100%;
    display: flex;
    align-items: center;
    gap: var(--gap-sm);
  }

  .linkline .lstate {
    flex: 1 1 0;
    min-width: 0;
  }

  @media (max-width: 760px) {
    .ebar :global(.btn.sm) {
      height: 44px;
    }

    .ebar > :global(.btn) {
      flex: 1 1 auto;
      justify-content: center;
    }

    .ebar .linkline :global(.btn.sm) {
      flex: none;
    }

    /* The bar's button sits at the window's edge: this box anchors the menu. */
    .barmore {
      position: relative;
      display: flex;
      flex: none;
    }
  }

  /* The three buttons of a stored item need 279 px at the usual insets, and the bar holds
     235 px at 320 (measured 2026-11-04, RU): no button breaks its word. */
  @media (max-width: 380px) {
    .ebar {
      gap: 8px;
      padding-inline: 10px;
    }

    .ebar :global(.btn.sm) {
      padding: 0 6px;
    }
  }

  /* A keyboard leaves no room for the bar on a short window. */
  @media (min-height: 481px) {
    .ebar {
      position: sticky;
      bottom: 0;
      z-index: 3;
    }

    /* The bar's controls sit inside the `scroll-padding-bottom` band of `tokens.css`: the negative
       margin cancels it, so a focus does not scroll the page. */
    .ebar :global(:is(a, button, input, select)) {
      scroll-margin-bottom: calc(-1 * var(--ebar-h, 0px));
    }
  }

  /* A refusal: the error look of docs/specs/FEATURES.md, rule 19 - the danger border and
     text, no fill. */
  .errs {
    padding: 10px 12px;
    border-radius: var(--r-sm);
    background: none;
    border: 1px solid var(--danger);
    color: var(--danger-text);
    font-size: var(--t-data);
    line-height: 1.5;
  }

  .errs b {
    color: var(--danger-text);
    font-weight: 650;
    display: block;
  }

  .errs ul {
    margin: 4px 0 0;
    padding-left: 18px;
  }

  /* A button draws as an inline block, whose baseline is its last line: `top` keeps the
     list's bullet on the first line of a wrapped entry. */
  /* The 24 px target (DESIGN.md, "The Phone-First Rule"). */
  .errlink {
    display: inline;
    vertical-align: top;
    border: 0;
    padding: 0;
    background: none;
    color: inherit;
    font: inherit;
    line-height: 24px;
    text-align: left;
    text-decoration: underline;
    cursor: pointer;
  }
</style>
