<script lang="ts">
  /* One table's rows or tiles - off `renderList()`/`rowHTML()`/`tileHTML()` in app.js.

     A genuine component rather than a snippet local to `TablesPage.svelte`:
     every sectioned body (tier, frame, community, and each alternate-table
     column) draws this exact markup, so it is past "extracted on the second
     use" several times over by the time they are all added in one commit. A
     child component also sidesteps calling a locally-declared snippet through
     its own `{@render}`, which eslint-plugin-svelte's void-expression rule
     currently flags even for a snippet with no return value of its own -
     confirmed with a two-line reproduction outside this file - while a real
     component, called the way every other one in this codebase already is,
     does not trip it.

     `ticks` false (the catalog outside its selection mode) draws no tick column and no
     tile box. */
  import type { Snippet } from 'svelte';
  import ArtWell from './ArtWell.svelte';
  import Badge from './Badge.svelte';
  import DrawShare from './DrawShare.svelte';
  import Marked from './Marked.svelte';
  import { keepRowFocus } from './keepRowFocus.js';
  import RowMain from './RowMain.svelte';
  import { artSrc } from '../lib/desc.js';
  import { dict } from '../lib/dict.js';
  import { eqParts, nameOf } from '../lib/i18n.js';
  import { cardBadges, kindGlyph } from '../lib/label.js';
  import type { HiddenTags } from '../lib/rowTags.js';
  import { voaMark } from '../lib/sections.js';
  import type { Term } from '../lib/search.js';
  import type { Lang, Record_ } from '../lib/types.js';

  export interface TableEntry {
    it: Record_;
    /** Overrides `it.roll` - only the alternate tables' own die-face number
     *  does this; every other body shows the record's real roll. */
    n?: number;
    /** The shared page's `×qty · price` after the name - `RowMain`'s `rtail`. */
    tail?: string;
    /** The shared page's GM-only entry on a GM's link: the row's GM look
     *  and `RowMain`'s `gmOnly`. */
    gmOnly?: true;
  }

  interface Props {
    entries: TableEntry[];
    view: 'list' | 'grid';
    lang: Lang;
    selected: (id: string) => boolean;
    artBroken: (id: string) => boolean;
    ontoggle: (id: string) => void;
    onartfail: (id: string) => void;
    onopen: (it: Record_, e: MouseEvent) => void;
    /** Drawn under `RowMain` in a list-view row's second column, at most two
     *  lines (`.row`'s grid) - the shared page's entry notes and take line.
     *  The tile view draws nothing. */
    inside?: Snippet<[Record_]>;
    /** Draws a list-view row's body in place of `RowMain`: the shared page's compact row. */
    row?: Snippet<[TableEntry]> | undefined;
    /** The id of the row the anchor effect is outlining right now - state
     *  rather than a DOM write, so a keyed re-render (a view switch, a
     *  language switch) keeps the outline on the right element instead of
     *  losing it to a replaced node. `TablesPage`'s `flashKey`; `undefined`
     *  for `SearchPage` and `SharedListPage`, which pass nothing. */
    flash?: string;
    /** Marks the rows as the page's primary content (DESIGN.md, "The First-Screen Rule"). */
    primary?: boolean;
    /** The tick column and the tile box; the catalog draws them in its selection mode
     *  only. */
    ticks?: boolean;
    /** The tags the page already says (`rowTags.ts`). */
    hide?: HiddenTags | undefined;
    /** The search terms the names mark. */
    terms?: readonly Term[] | undefined;
    /** A row's number reads «№ 89» (`RowMain`); a tile keeps its bare badge. */
    numLabeled?: boolean | undefined;
    /** Draws every row in the first task: an anchor scrolls to its row once, and rows
     *  drawn above it later would move it. */
    whole?: boolean;
    /** What the reader asked for: a new value draws the rows in steps again (`DrawShare`). */
    fresh?: string;
    /** The id of the record in the detail pane: its row is lit and marked as the current one. */
    current?: string | null;
    /** A list row's button is named by the name and tags, not the text (`RowMain`'s `named`). */
    named?: boolean | undefined;
    /** With `ticks` a press on a list row ticks it in place of opening the card: the shared
     *  page's request. */
    pressTicks?: boolean;
  }

  const {
    entries,
    view,
    lang,
    selected,
    artBroken,
    ontoggle,
    onartfail,
    onopen,
    inside,
    row,
    flash,
    primary = false,
    ticks = true,
    hide,
    terms,
    numLabeled,
    whole = false,
    fresh = '',
    current = null,
    named,
    pressTicks = false
  }: Props = $props();

  const t = $derived(dict(lang));

  const pressing = $derived(ticks && pressTicks);

  /** The rank shown on a tile with no roll number - equipment's own tier, or
   *  nothing at all. Off `tileTier()` in app.js. */
  function tileTier(it: Record_): string {
    return it.eq?.tier ? `${t.tier} ${String(it.eq.tier)}` : '';
  }

  /** The tile's second line: the stat line for equipment, else the other-language name. */
  function tileSub(it: Record_): string {
    if (it.eq) {
      return eqParts(
        it,
        lang,
        { tier: t.tier, thresholds: t.eqTh, armorScore: t.eqScore },
        { noType: true, noTier: true }
      ).join('\u00a0· ');
    }
    const other = (lang === 'ru' ? it.en : it.ru) || '';
    /* An own item with one language has one name. */
    return other === nameOf(it, lang) ? '' : other;
  }
</script>

<DrawShare items={entries} {whole} {fresh}>
  {#snippet children(shown: readonly TableEntry[], drawing: boolean)}
    <div
      class={view === 'list' ? 'rows' : 'tgrid'}
      data-primary={primary ? '' : undefined}
      data-drawing={drawing ? '' : undefined}
      aria-busy={drawing || undefined}
      use:keepRowFocus={{ row: '.row, .tilewrap', tick: '.selbox input' }}
    >
      {#each shown as entry (entry.it.id)}
        {@const it = entry.it}
        {@const rollNum = entry.n ?? it.roll}
        {#if view === 'list'}
          <div
            class="row"
            class:sel={ticks && selected(it.id)}
            class:current={current === it.id}
            class:noticks={!ticks}
            class:flash={flash === it.id}
            class:gm-only={entry.gmOnly === true}
            data-row={it.id}
          >
            {#if ticks}
              <label class="selbox" data-on={selected(it.id) ? '1' : undefined}>
                <input
                  type="checkbox"
                  checked={selected(it.id)}
                  aria-label={nameOf(it, lang)}
                  onchange={() => {
                    ontoggle(it.id);
                  }}
                />
              </label>
            {/if}
            {#if row}{@render row(entry)}{:else}<RowMain
                {it}
                {lang}
                {artBroken}
                {onartfail}
                onopen={pressing
                  ? () => {
                      ontoggle(it.id);
                    }
                  : onopen}
                picked={pressing ? selected(it.id) : undefined}
                num={rollNum}
                tail={entry.tail}
                gmOnly={entry.gmOnly}
                {hide}
                {terms}
                {numLabeled}
                {named}
                current={current === it.id}
              />{/if}
            {#if inside}{@render inside(it)}{/if}
          </div>
        {:else}
          {@const sub = tileSub(it)}
          {@const n = rollNum ? String(rollNum) : hide?.tier ? '' : tileTier(it)}
          {@const kind = hide?.kind ? undefined : cardBadges(it, lang, t)[0]}
          {@const mark = hide?.section ? '' : voaMark(it, t)}
          <div
            class="tilewrap"
            class:ticks
            class:sel={ticks && selected(it.id)}
            class:current={current === it.id}
            class:flash={flash === it.id}
            data-row={it.id}
          >
            {#if ticks}
              <label class="selbox" data-on={selected(it.id) ? '1' : undefined}>
                <input
                  type="checkbox"
                  checked={selected(it.id)}
                  aria-label={nameOf(it, lang)}
                  onchange={() => {
                    ontoggle(it.id);
                  }}
                />
              </label>
            {/if}
            <!-- No aria-label, matching the row above: its name is its content. -->
            <!-- Whitespace below is content, covering the whole button - see
                 docs/specs/COVERAGE.md, "Whitespace text nodes are content". -->
            <!-- prettier-ignore -->
            <button type="button" class="tile" aria-current={current === it.id ? 'true' : undefined} onclick={(e) => { onopen(it, e); }}
              ><div class="tile-img"
                >{#if n}<span class="tile-n">{n}</span>{/if}{#if kind || mark}<span class="tile-k"
                    >{#if kind}<Badge cls={kind.cls}>{kind.text}</Badge>{/if}{#if mark}<Badge cls="tier">{mark}</Badge>{/if}</span
                  >{/if}<ArtWell glyph={kindGlyph(it.kind, it.eq?.t)}
                  >{#if it.img && !artBroken(it.id)}<img
                    src={artSrc(it.img)}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    onerror={() => { onartfail(it.id); }}
                  />{/if}</ArtWell
                ></div
              ><div class="tile-b"
                ><b><Marked text={nameOf(it, lang)} {terms} /></b>{#if sub}<span>{sub}</span>{/if}</div
              ></button
            >
          </div>
        {/if}
      {/each}
    </div>
  {/snippet}
</DrawShare>

<style>
  /* off `.selbox` */
  .selbox {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: none;
    width: 42px;
    border-right: 1px solid var(--line);
    cursor: pointer;
    transition: 0.15s;
  }

  .selbox input {
    accent-color: var(--txt);
    width: 17px;
    height: 17px;
    margin: 0;
    cursor: pointer;
  }

  /* off the row rule of `git show 23c00a6^:style.css`. The row clips everything past its edge, so an
     outside ring would only ever show one sliver of itself - a gold streak
     along the checkbox. It also fired from the mouse: `:focus-within` does
     not know how a control was reached. This rule keeps the ring inside and
     keyboard-only. */
  .selbox:has(:focus-visible) {
    outline: var(--focus-ring);
    outline-offset: -3px;
    border-radius: 8px;
  }

  /* off `[data-row]{scroll-margin-top:...}` and `.row.flash,.tilewrap.flash`
     in style.css - the row anchor's own target, unused until now, wired up
     here for the first time. */
  :global([data-row]) {
    scroll-margin-top: var(--anchor-gap);
  }

  @media screen and (max-width: 600px), screen and (pointer: coarse) {
    .selbox {
      width: max(38px, var(--thumb));
    }
  }

  .row.flash,
  .tilewrap.flash {
    outline: var(--focus-ring);
    outline-offset: 2px;
    border-radius: var(--r-sm);
  }

  /* The flat list (DESIGN.md, "Cards"): one divider per row and no box; `ListPage` draws the
     same rows. */
  .rows {
    display: flex;
    flex-direction: column;
    border-top: 1px solid var(--line);
  }

  /* Two columns: the select box, then `RowMain` with each `inside` line
     under it. The box spans three lines - the main line, the shared page's
     notes and its take line; a row without them keeps two empty, zero-tall lines. */
  .row {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    width: 100%;
    border-bottom: 1px solid var(--line);
    transition: 0.15s;
    overflow: hidden;
  }

  /* The divider and the tick target run the row's full height; the subgrid
     keeps the checkbox centered on the main line, not on the whole row. */
  .row > .selbox {
    grid-row: 1 / span 3;
    display: grid;
    grid-template-rows: subgrid;
    place-items: center;
  }

  /* Before hover and `.sel`, so they still win (docs/specs/FEATURES.md, "Account and browser
     lists"). A GM-only entry keeps its box on the darker ground. */
  .row.gm-only {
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

  /* A row outside the selection mode: `RowMain` alone. */
  .row.noticks {
    grid-template-columns: minmax(0, 1fr);
  }

  /* A ticked row and the pane's row are lit and neutral (DESIGN.md, "The Seal Rule"): never
     gold, no stripe. */
  .row:is(.sel, .current) {
    background: var(--surface2);
    box-shadow: inset 0 0 0 1px var(--muted2);
  }

  /* off `.tgrid` and the `.tile*` family: two columns up to 600 px. */
  .tgrid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(168px, 1fr));
    gap: 12px;
  }

  @media (max-width: 600px) {
    .tgrid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }
  }

  .tilewrap {
    position: relative;
  }

  .tilewrap .selbox {
    position: absolute;
    top: 6px;
    left: 6px;
    z-index: 2;
    width: max(30px, var(--thumb));
    height: max(30px, var(--thumb));
    border: 1px solid var(--line2);
    border-radius: 8px;
    background: var(--over-art);
  }

  .tilewrap.sel .selbox {
    border-color: var(--muted2);
  }

  .tilewrap:is(.sel, .current) .tile {
    border-color: var(--muted2);
    background: var(--surface2);
  }

  .tile {
    width: 100%;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: var(--r);
    overflow: hidden;
    text-align: left;
    padding: 0;
    transition: 0.16s;
    display: flex;
    flex-direction: column;
  }

  @media (hover: hover) {
    .tile:hover {
      border-color: var(--gold);
      transform: translateY(-2px);
    }
  }

  .tile-img {
    flex: none;
    position: relative;
    aspect-ratio: 1;
    background: var(--art-well);
  }

  /* The roll number: Chalk on a seam border, as the row's `.rnum`; never gold. */
  .tile-n {
    position: absolute;
    left: 7px;
    bottom: 7px;
    z-index: 1;
    font: 650 var(--t-badge)/1 var(--ui);
    font-variant-numeric: tabular-nums;
    color: var(--txt);
    background: var(--over-art);
    border-radius: 6px;
    padding: 3px 5px;
    border: 1px solid var(--line2);
  }

  /* The kind on a table of more than one kind: a labeled badge, not a dot. It keeps the
     full term on one line where it fits; a longer label wraps inside its one pill. The mark
     of an artifact or a cursed object follows it, on its own line where they do not fit. */
  .tile-k {
    position: absolute;
    right: 7px;
    top: 7px;
    z-index: 1;
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 4px;
    max-width: calc(100% - 14px);
    text-align: right;
  }

  /* The tick box sits at the top left in the selection mode: the pill keeps clear of it. */
  .tilewrap.ticks .tile-k {
    max-width: calc(100% - 44px);
  }

  .tile-k :global(.badge) {
    /* Tighter than a row badge: at 13 px «Вторичное оружие» fits a 390 px tile only so. */
    letter-spacing: 0.03em;
    text-wrap: balance;
    line-height: 1.2;
  }

  .tile-b {
    padding: 9px 10px 11px;
  }

  /* A long word breaks at a large text size, or the tile cuts it. */
  .tile-b {
    overflow-wrap: anywhere;
  }

  .tile-b b {
    display: block;
    font-family: var(--display);
    font-size: var(--t-small);
    font-weight: var(--display-weight);
    line-height: 1.32;
  }

  .tile-b span {
    display: block;
    font-size: var(--t-data);
    color: var(--muted2);
    margin-top: 3px;
    line-height: 1.3;
  }
</style>
