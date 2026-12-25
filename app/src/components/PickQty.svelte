<script lang="ts">
  /* The take line inside a ticked list entry whose stock is over 1 - on the
     shared page and on the own list (docs/specs/FEATURES.md, "Lists"):
     "Взять [Мин|-|2|+|Макс] из 5 = 1 мешок", the sum only for a priced entry. The
     two ends set the count to one and to the whole stock, the two steps change it
     by one (docs/DECISIONS.md, 2026-11-19, "The take count steps by one between
     Min and Max; a tick takes the stock"). */
  import { clamp } from '../lib/numField.js';

  interface Props {
    /** The count on screen: the picked count, or the whole stock. */
    value: number;
    /** The entry's stock. */
    max: number;
    /** The visible label. */
    label: string;
    /** "из N" after the field, which ties the count to the stock. */
    ofText: string;
    /** The line sum, price x count; empty for an unpriced entry. */
    sum?: string;
    /** The input's accessible name, which names the record. */
    name: string;
    /** The visible text of the end that sets the count to one. */
    minText: string;
    /** The visible text of the end that sets the count to the stock. */
    maxText: string;
    /** The accessible names of the two ends, which name the record. */
    minName: string;
    maxName: string;
    /** The accessible names of the two steps, which name the record. */
    downName: string;
    upName: string;
    onchange: (n: number) => void;
  }

  const {
    value,
    max,
    label,
    ofText,
    sum,
    name,
    minText,
    maxText,
    minName,
    maxName,
    downName,
    upName,
    onchange
  }: Props = $props();

  let field = $state<HTMLInputElement | undefined>(undefined);

  /* A disabled button cannot hold the focus, so a keyboard press that lands on an
     end gives it to the count; a pointer press keeps it, so no phone keyboard opens. */
  function set(n: number, e: MouseEvent): void {
    onchange(n);
    if (e.detail === 0 && (n <= 1 || n >= max)) field?.focus();
  }

  /* An emptied field mid-edit is left alone until it is committed; a count
     over the stock is written back at once, because the prop does not change
     when the stock was already the count. */
  function onInput(e: Event & { currentTarget: HTMLInputElement }): void {
    const el = e.currentTarget;
    const n = parseInt(el.value, 10);
    if (!(n >= 1)) return;
    const held = clamp(n, 1, max);
    if (held !== n) el.value = String(held);
    onchange(held);
  }

  function onCommit(e: Event & { currentTarget: HTMLInputElement }): void {
    const el = e.currentTarget;
    if (!(parseInt(el.value, 10) >= 1)) el.value = String(value);
  }
</script>

<!-- A span, not a label: a label may not hold the two buttons; the input keeps its name
     through aria-label. -->
<span class="take"
  ><span class="pickqty"
    ><span class="lbl">{label}</span><span class="qgroup"
      ><button
        type="button"
        aria-label={minName}
        disabled={value <= 1}
        onclick={(e) => {
          set(1, e);
        }}>{minText}</button
      ><button
        type="button"
        class="step"
        aria-label={downName}
        disabled={value <= 1}
        onclick={(e) => {
          set(clamp(value - 1, 1, max), e);
        }}>&minus;</button
      ><input
        bind:this={field}
        type="number"
        min="1"
        {max}
        inputmode="numeric"
        aria-label={name}
        {value}
        oninput={onInput}
        onchange={onCommit}
      /><button
        type="button"
        class="step"
        aria-label={upName}
        disabled={value >= max}
        onclick={(e) => {
          set(clamp(value + 1, 1, max), e);
        }}>+</button
      ><button
        type="button"
        aria-label={maxName}
        disabled={value >= max}
        onclick={(e) => {
          set(max, e);
        }}>{maxText}</button
      ></span
    ></span
  >&#32;<span class="of">{ofText}</span>&#32;{#if sum}<span class="sum">= {sum}</span
    >{/if}</span
>

<style>
  .take {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }

  .pickqty {
    display: flex;
    flex-wrap: wrap;
    flex-direction: row;
    align-items: center;
    gap: 8px;
  }

  .lbl {
    font-size: var(--t-data);
    font-weight: 650;
    color: var(--gold-soft);
  }

  /* The count and its two ends as one box, off `.numbox` in `NumberField.svelte`
     at the shipped field's 30 px and the compact control's 8 px radius. */
  .qgroup {
    display: inline-flex;
    align-items: stretch;
    height: 30px;
    border: 1px solid var(--field-line);
    border-radius: 8px;
    background: var(--bg2);
    overflow: hidden;
  }

  .qgroup:focus-within {
    border-color: var(--gold);
    outline: var(--focus-ring);
  }

  .qgroup input {
    width: 48px;
    height: 100%;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--txt);
    font: 600 var(--t-data)/1 var(--mono);
    text-align: center;
    -moz-appearance: textfield;
    appearance: textfield;
  }

  .qgroup input::-webkit-inner-spin-button,
  .qgroup input::-webkit-outer-spin-button {
    appearance: none;
    margin: 0;
  }

  /* The box draws the focus. */
  .qgroup input:focus {
    outline: none;
  }

  .qgroup button {
    border: 0;
    background: transparent;
    color: var(--muted);
    min-width: 34px;
    padding: 0 8px;
    font: 600 var(--t-data)/1 var(--ui);
    cursor: pointer;
    transition: 0.14s;
  }

  .qgroup > * + * {
    border-left: 1px solid var(--line2);
  }

  .qgroup .step {
    min-width: 0;
    width: max(30px, var(--thumb));
    padding: 0;
    font-size: var(--t-body);
  }

  .qgroup button:hover:not(:disabled) {
    background: var(--surface2);
    color: var(--gold);
  }

  .qgroup button:disabled {
    opacity: var(--disabled-opacity);
    cursor: default;
  }

  .qgroup button:focus-visible {
    outline: var(--focus-ring);
    outline-offset: -2px;
  }

  .of {
    font: 600 var(--t-data)/1 var(--mono);
    color: var(--muted);
  }

  .sum {
    font-size: var(--t-data);
    color: var(--muted2);
  }

  /* The thumb target: each part is 44 px tall inside the box's border
     (DESIGN.md, "The Phone-First Rule"). */
  @media screen and (max-width: 600px), screen and (pointer: coarse) {
    .qgroup {
      height: auto;
    }

    .qgroup button,
    .qgroup input {
      min-height: max(34px, var(--thumb));
    }

    .qgroup button:not(.step) {
      min-width: 44px;
    }

    /* 16 px: a smaller field makes iOS zoom the page on focus (as `RollSelect.svelte`). */
    .qgroup input {
      width: 44px;
      font-size: var(--t-body);
    }
  }
</style>
