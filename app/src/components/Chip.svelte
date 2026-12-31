<script lang="ts">
  /* One choice in a row of them, off `.chip` in style.css.

     Extracted on the second use, not before: the source, kind and rarity rows of
     the roll pages and the filter rows are all rows of these.

     The `href` form is navigation: a real link, so middle-click and open-in-new-tab work.
     It and the `place` chip of a picker sheet mark a place, so they draw as underlined text
     (DESIGN.md, "Chips"). */

  import Icon from './Icon.svelte';

  interface Base {
    label: string;
    /** Whether this is the one currently chosen. */
    on: boolean;
    /** Why pressing it will be refused, where it will be. */
    title?: string | undefined;
    /**
     * The live app's own `data-val` on this control - the live source row's
     * (`git show 23c00a6^:app.js`) chips carry `"core"`/`"hnf"`, and nothing else in this component's
     * three callers does. Optional because most chips are gripped by their
     * Russian label alone; `StdPanel`'s source row is the one place a test
     * needs to tell them apart without reading the language-dependent text.
     */
    value?: string | undefined;
    /** `sm` is the table nav's second row - a book's own sections, quieter
     *  than the row of books above them. */
    size?: 'md' | 'sm';
  }

  /* One or the other, never both: a chip that both navigates and handles a
     click is not what either the roll pickers or the table nav actually is. */
  type Props = Base &
    (
      | {
          href: string;
          /** A count after the label, as the homebrew pills draw it. */
          count?: number | undefined;
          onclick?: never;
          neutral?: never;
          filter?: never;
          place?: never;
        }
      | {
          href?: never;
          count?: never;
          onclick: () => void;
          /** The neutral pressed default (DESIGN.md, "Chips"): a check and a lit ground,
           *  never gold. A filter row's «Все» is its caller. */
          neutral?: boolean | undefined;
          /** A filter value, `<group>:<value>`, as `data-fval` for the browser suites. */
          filter?: string | undefined;
          /** A table chip of the picker sheet: the group is a place, shown by its underline
           *  with no check (DESIGN.md, "The Check Rule"). */
          place?: boolean | undefined;
        }
    );

  const {
    label,
    on,
    title,
    size = 'md',
    href,
    count,
    onclick,
    value,
    neutral,
    filter,
    place = false
  }: Props = $props();
  /* The space keeps the count apart in the accessible name («Предметы 44»). */
  const gap = $derived(count === undefined ? '' : ' ');
</script>

{#if href}
  <a
    class="chip place"
    class:on
    class:sm={size === 'sm'}
    aria-current={on ? 'page' : undefined}
    data-val={value}
    {title}
    {href}
    >{label}{gap}{#if count !== undefined}<span class="n">{count}</span>{/if}</a
  >
{:else}
  <button
    type="button"
    class="chip"
    class:on
    class:sm={size === 'sm'}
    class:neutral
    class:place
    aria-pressed={on}
    data-val={value}
    data-fval={filter}
    {title}
    {onclick}
    >{#if on && !place}<Icon name="check" />{/if}{#if place}{label}{:else}<span
        class="t"
        data-label={label}>{label}</span
      >{/if}</button
  >
{/if}

<style>
  /* off `.chip` in style.css. `inline-block` and the missing underline are
     there because the live rule is shared with the table navigation, where a
     chip is a link; the values are copied rather than trimmed to what a button
     needs, so the two rows measure the same. */
  .chip {
    display: inline-block;
    text-decoration: none;
    border: 1px solid var(--line2);
    background: var(--surface);
    color: var(--muted);
    padding: 7px 12px;
    border-radius: 999px;
    font-size: var(--t-data);
    font-weight: 540;
    transition: 0.15s;
    overflow-wrap: anywhere;
  }

  .chip:hover {
    border-color: var(--gold);
    color: var(--txt);
  }

  .chip.on {
    background: var(--gold);
    border-color: var(--gold);
    color: var(--ink-on-gold);
    font-weight: 650;
  }

  .chip .n {
    font-weight: 500;
    font-variant-numeric: tabular-nums;
    color: var(--muted2);
  }

  /* A pressed chip draws the check (DESIGN.md "Components", "The Check Rule"); the check
     and the label share one center. */
  button.chip.on {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }

  button.chip :global(svg) {
    flex: none;
    width: 13px;
    height: 13px;
  }

  /* `--chip-p` is a chip's side padding. A pressed one gives up half of the check and its
     gap on each side (8.5px), so a press moves no neighbor. */
  button.chip:not(.place) {
    --chip-p: 14px;

    padding-inline: var(--chip-p);
  }

  button.chip.sm:not(.place) {
    --chip-p: 13px;
  }

  button.chip.on:not(.place) {
    padding-inline: max(0px, calc(var(--chip-p) - 8.5px));
  }

  /* Holds the pressed weight's width. A column keeps the label's own baseline. */
  .t {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
  }

  .t::after {
    content: attr(data-label) / '';
    height: 0;
    visibility: hidden;
    font-weight: 650;
  }

  /* The neutral pressed default. */
  .chip.neutral.on {
    background: var(--surface2);
    border-color: var(--muted2);
    color: var(--txt);
    font-weight: 600;
  }

  /* Forced colors drop the fill, so a lit chip takes the system's selection colors. */
  @media (forced-colors: active) {
    .chip.on:not(.place),
    .chip.neutral.on {
      forced-color-adjust: none;
      background: Highlight;
      color: HighlightText;
      border-color: Highlight;
    }
  }

  /* off `.chip.sm` in style.css */
  .chip.sm {
    padding: 5px 11px;
    font-size: var(--t-data);
  }

  /* The thumb target (DESIGN.md, "The Phone-First Rule"); the label keeps its center. */
  @media screen and (max-width: 600px), screen and (pointer: coarse) {
    .chip {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: var(--thumb);
      min-width: var(--thumb);
    }
  }

  /* A place: text with a gold underline, no box and no fill (DESIGN.md, "The Seal Rule"). */
  .chip.place {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    min-width: var(--thumb);
    min-height: max(32px, var(--thumb));
    padding: 0 6px;
    border: 0;
    border-bottom: 2px solid transparent;
    border-radius: 0;
    background: none;
    font-size: var(--t-small);
    font-weight: 600;
  }

  .chip.place.on {
    border-bottom-color: var(--gold);
    background: none;
    color: var(--gold-soft);
  }

  .chip.place.on .n {
    color: inherit;
  }

  @media (forced-colors: active) {
    .chip.place {
      border-bottom-color: Canvas;
    }

    .chip.place.on {
      border-bottom-color: Highlight;
    }
  }
</style>
