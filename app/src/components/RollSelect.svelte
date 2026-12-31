<script lang="ts">
  /* A choice among parts on a roll page: the name over the value, a native select laid over
     them, so the keyboard and a screen reader come with it. Its popup is the engine's own or
     the styled one (docs/specs/FEATURES.md, "Consistency rules", rule 21). The box is as wide
     as its longest option, so a button beside it holds still when the value changes; in the
     two-column pane the button stands under it. */
  import Icon from './Icon.svelte';

  interface Props {
    label: string;
    value: string;
    options: readonly { id: string; label: string }[];
    onchange: (id: string) => void;
  }

  const { label, value, options, onchange }: Props = $props();

  const current = $derived(options.find((o) => o.id === value));
</script>

<label class="pick">
  <span class="pk" aria-hidden="true">{label}</span>
  <span class="pv" aria-hidden="true">{current?.label}</span>
  <span class="sizer" aria-hidden="true">
    {#each options as o (o.id)}<span>{o.label}</span>{/each}
  </span>
  <Icon name="chevron" />
  <select
    aria-label={label}
    {value}
    onchange={(e) => {
      onchange(e.currentTarget.value);
    }}
  >
    {#each options as o (o.id)}
      <option value={o.id}>{o.label}</option>
    {/each}
  </select>
</label>

<style>
  .pick {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    column-gap: 6px;
    flex: 1 1 auto;
    min-width: 0;
    min-height: max(40px, var(--thumb));
    padding: 1px 8px 1px 12px;
    border: 1px solid var(--line2);
    border-radius: var(--r-sm);
    background: var(--surface);
    color: var(--muted);
    line-height: 1.15;
    transition: 0.15s;
  }

  .pick:hover {
    border-color: var(--gold);
    background: var(--surface2);
  }

  .pick:has(select:focus-visible) {
    outline: var(--focus-ring);
    outline-offset: 2px;
  }

  .pk {
    grid-area: 1 / 1;
    font-size: var(--t-label);
    font-weight: 600;
    color: var(--muted2);
  }

  /* The chosen part shows on up to two lines: «Проклятые предметы» was cut by 31 px at 360 px
     (measured 2026-11-10 on this host). */
  .pv {
    grid-area: 2 / 1;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow: hidden;
    overflow-wrap: break-word;
    /* Keeps the glyphs' 2 px overhang inside the box, so a whole name is not read as cut. */
    padding-bottom: 2px;
    line-height: 1.1;
    font-size: var(--t-control);
    font-weight: 600;
    color: var(--txt);
  }

  /* No height and not seen: it only sets the width the box asks for. */
  .sizer {
    grid-area: 2 / 1;
    height: 0;
    overflow: hidden;
    visibility: hidden;
    white-space: nowrap;
    font-size: var(--t-control);
    font-weight: 600;
  }

  .sizer span {
    display: block;
  }

  .pick :global(svg) {
    grid-area: 1 / 2 / 3 / 3;
  }

  /* A value takes one line or two: the box keeps the height of two, and gives the words
     10px more, so «Спорополис» stays whole at 320 px. */
  @media (max-width: 360px) {
    .pick {
      padding-inline: 8px 4px;
      column-gap: 4px;
    }

    .pv {
      min-height: calc(2.2em + 2px);
    }
  }

  /* 16 px: a smaller field makes iOS zoom the page on focus. */
  /* Over the border too: the whole box is the target. */
  select {
    position: absolute;
    inset: -1px;
    width: 100%;
    height: auto;
    min-width: 0;
    opacity: 0;
    font: inherit;
    font-size: var(--t-body);
    cursor: pointer;
  }
</style>
