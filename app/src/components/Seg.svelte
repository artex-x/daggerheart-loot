<script lang="ts" generics="T extends string">
  /* The segmented control - `.seg` in style.css - on its third real use.
   * `LangSwitch.svelte` and `TablesPage.svelte`'s view switch each carried
   * the whole rule set; this is that pair collapsed into one component, with
   * an honest `aria-pressed` on every use - the live language segment writes
   * it (`git show 23c00a6^:app.js`), the live view and print segments do not, and the fix
   * is to add it everywhere rather than lose it from the pair that had it. */
  import Icon from './Icon.svelte';

  interface Option<T> {
    value: T;
    label: string;
    /** A dot after the label and this hidden text: the option holds something (the list
     *  page's filled note). */
    filled?: string | undefined;
  }

  interface Props<T> {
    options: readonly Option<T>[];
    value: T;
    /** The group's `aria-label`. */
    label: string;
    /** `.seg.small` - the print bar's and the tables view switch's own size. */
    small?: boolean;
    /** A mode toggle: the pressed option takes a check and a lit border, not the
     *  gold of a choice that narrows the view (DESIGN.md, "Segmented control"). */
    neutral?: boolean;
    /** A form field's id: a problem's link focuses the group. */
    id?: string;
    /** The id of the error line under the group. `aria-invalid` is not allowed on a
     *  group, so a choice with a problem draws its line only. */
    describedby?: string | undefined;
    /** The value a press on the pressed option sends; absent, a pressed option stays
     *  pressed. */
    none?: T | undefined;
    /** Many options: below some widths a grid of bordered boxes replaces the track. */
    grid?: boolean;
    /** A field's track whose long label takes its own width up to 600px and never wraps. */
    oneLine?: boolean;
    onchange: (value: T) => void;
  }

  const {
    options,
    value,
    label,
    small = false,
    neutral = false,
    id,
    describedby,
    none,
    grid = false,
    oneLine = false,
    onchange
  }: Props<T> = $props();
</script>

<!-- The value is -1 or absent: a problem's link focuses the group, Tab never stops on
     it. The check cannot read the expression. -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
  class="seg"
  class:small
  class:neutral
  class:grid
  class:oneline={oneLine}
  role="group"
  aria-label={label}
  {id}
  tabindex={id === undefined ? undefined : -1}
  aria-describedby={describedby}
>
  {#each options as o (o.value)}
    <button
      type="button"
      class:on={o.value === value}
      aria-pressed={o.value === value}
      aria-label={o.filled ? o.label + o.filled : undefined}
      onclick={() => {
        onchange(o.value === value && none !== undefined ? none : o.value);
      }}
      >{#if o.value === value}<Icon name="check" />{/if}{o.label}{#if o.filled}<span
          class="dot"
          aria-hidden="true"
        ></span><span class="vh">{o.filled}</span>{/if}</button
    >
  {/each}
</div>

<style>
  /* off `.seg` in `git show 23c00a6^:style.css` */
  .seg {
    display: flex;
    width: fit-content;
    max-width: 100%;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: 999px;
    padding: 3px;
  }

  /* `--seg-p` is a segment's side padding. A pressed one gives up half of the check and its
     gap on each side (8.5px), so a press moves no neighbor. */
  .seg button {
    --seg-p: 15px;

    border: 0;
    background: transparent;
    color: var(--muted);
    padding: 5px var(--seg-p);
    border-radius: 999px;
    font-size: var(--t-data);
    font-weight: 650;
    letter-spacing: 0.05em;
    transition: 0.16s;
    cursor: pointer;
  }

  .seg.small {
    align-self: stretch;
  }

  .seg.small button {
    --seg-p: 14px;

    padding-block: 4px;
    font-size: var(--t-label);
  }

  .seg button.on {
    background: var(--gold);
    color: var(--ink-on-gold);
  }

  /* Every pressed option draws the check (DESIGN.md "Components", "The Check Rule"); the
     icon and the label share one center (DESIGN.md, "Buttons"). */
  .seg button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
  }

  .seg button :global(svg) {
    flex: none;
    width: 13px;
    height: 13px;
  }

  .seg button.on {
    padding-inline: max(0px, calc(var(--seg-p) - 8.5px));
  }

  .dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: currentcolor;
  }

  .seg.neutral button.on {
    background: var(--surface2);
    color: var(--txt);
    box-shadow: inset 0 0 0 1px var(--muted2);
  }

  .seg button:not(.on):hover {
    color: var(--txt);
  }

  /* D18, paid off: this component's own 8px-radius override deleted - the
     global `:focus-visible` rule (tokens.css) already reaches every
     control, at the one radius the owner chose. */

  /* The thumb target; the track gives up its inset so the header keeps its height
     (DESIGN.md, "The Phone-First Rule"), and the pressed option fills it. */
  @media screen and (max-width: 600px), screen and (pointer: coarse) {
    .seg {
      padding: 0 1px;
    }

    .seg button,
    .seg.small button {
      --seg-p: 16px;

      padding-block: 8px;
      min-height: var(--thumb);
      min-width: var(--thumb);
    }
  }

  /* A form's choice of up to five stays on one row; six or more wraps (DESIGN.md,
     "Segmented control"). */
  :global(:is(form, .cardform, .narea)) .seg:not(.grid, :has(> button:nth-child(6))) {
    flex-wrap: nowrap;
  }

  /* Up to 600px a field's track fills the field in equal parts, a long word widening its
     own part; from 601px it ends after its last option. */
  @media (max-width: 600px) {
    :global(:is(form, .cardform, .narea, .held, .set, .rp-open))
      .seg:not(.grid, :has(> button:nth-child(6))) {
      display: grid;
      grid-auto-flow: column;
      grid-auto-columns: minmax(min-content, 1fr);
      width: 100%;
    }

    :global(:is(form, .cardform, .narea, .held, .set, .rp-open)) .seg:not(.grid) button {
      --seg-p: 12.5px;

      gap: 2px;
      letter-spacing: 0;
      line-height: 1.2;
    }

    /* 5px beside a pressed label: 12.5 is that plus half of the check and its gap, so a
       press still moves no neighbor. */
    :global(:is(form, .cardform, .narea, .held, .set, .rp-open)) .seg:not(.grid) button.on {
      padding-inline: 5px;
    }

    /* The note switch of a list row, and a `oneLine` track, keep each label on one line. */
    :global(.narea) .seg:not(.grid, :has(> button:nth-child(6))),
    :global(form) .seg.oneline:not(.grid, :has(> button:nth-child(6))) {
      grid-auto-columns: minmax(max-content, 1fr);
    }
  }

  /* A 320px field, less a scrollbar, has no room for 5px a side: a smaller check, and 3.5px
     that the unpressed option still pays for. */
  @media (max-width: 340px) {
    :global(:is(form, .cardform, .narea, .held, .set, .rp-open)) .seg:not(.grid) button {
      --seg-p: 9px;

      gap: 1px;
    }

    :global(:is(form, .cardform, .narea, .held, .set, .rp-open))
      .seg:not(.grid)
      button
      :global(svg) {
      width: 10px;
      height: 10px;
    }

    :global(:is(form, .cardform, .narea, .held, .set, .rp-open)) .seg:not(.grid) button.on {
      padding-inline: 3.5px;
    }
  }

  /* Three words of a form keep 5px beside a pressed label. The check's gap is 2px here, so
     12.5 is 5 plus half of the check and its gap: the three fit a 360px form and the
     column of 1000px, and a press still moves no neighbor. */
  @media (min-width: 341px) {
    :global(form) .seg:not(.grid):has(> button:nth-child(3):last-child) button {
      --seg-p: 12.5px;

      gap: 2px;
    }

    :global(form) .seg:not(.grid):has(> button:nth-child(3):last-child) button.on {
      padding-inline: 5px;
    }
  }

  /* Under 360px the note switch's labels do not fit one line each. */
  @media (max-width: 359px) {
    :global(.narea) .seg:not(.grid, :has(> button:nth-child(6))) {
      grid-auto-columns: minmax(min-content, 1fr);
    }
  }

  /* The grid forms of a long choice (DESIGN.md, "Segmented control"): two columns where the
     form is narrow, four for the trait where it is wide. The range keeps its track there. */
  @media (max-width: 600px), (min-width: 800px) and (max-width: 999px) {
    .seg.grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
      width: 100%;
      padding: 0;
      border: 0;
      border-radius: 0;
      background: none;
    }

    .seg.grid button {
      min-height: max(40px, var(--thumb));
      padding: 4px 2px;
      gap: 3px;
      border: 1px solid var(--line);
      border-radius: var(--r-sm);
      letter-spacing: 0;
      line-height: 1.2;
    }

    .seg.grid button:last-child:nth-child(odd) {
      grid-column: 1 / -1;
    }
  }

  /* «Основное оружие» with its check does not fit half a 320px form. */
  @media (max-width: 340px) {
    .seg.grid:has(> button:nth-child(3):last-child) {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  @media (min-width: 601px) and (max-width: 799px), (min-width: 1000px) {
    .seg.grid:has(> button:nth-child(7)) {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 8px;
      width: 100%;
      max-width: 720px;
      padding: 0;
      border: 0;
      border-radius: 0;
      background: none;
    }

    .seg.grid:has(> button:nth-child(7)) button {
      min-height: max(40px, var(--thumb));
      padding: 4px 2px;
      gap: 3px;
      border: 1px solid var(--line);
      border-radius: var(--r-sm);
      letter-spacing: 0;
      line-height: 1.2;
    }
  }
</style>
