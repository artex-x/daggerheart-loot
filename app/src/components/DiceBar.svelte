<script lang="ts">
  /* The five roll buttons of the Core rules page. All five are the same action with a
     different number of d12, and a die is an action rather than a choice, so each has a gold
     line, none a gold fill, and none is lit (DESIGN.md, "The Seal Rule"): you pick by the
     rarity you are rolling for, which is the caption. */
  import Die from './Die.svelte';
  import type { DiceChoice } from '../lib/std.js';

  interface Props {
    dice: DiceChoice[];
    /** What each rarity is called, already in the language on screen. */
    rarityName: (key: string) => string;
    /** The group's name, drawn over the dice. */
    rollWord: string;
    onroll: (n: number) => void;
  }

  const { dice, rarityName, rollWord, onroll }: Props = $props();

  const caption = (d: DiceChoice): string => d.rarities.map(rarityName).join(' - ');
  const count = (d: DiceChoice): string => `${String(d.n)}d12`;
  const hint = (d: DiceChoice): string => `${rollWord} ${count(d)} - ${caption(d)}`;
</script>

<div class="dicewrap" role="group" aria-labelledby="dice-word">
  <span class="lbl" id="dice-word">{rollWord}</span>
  <div class="dicebar">
    {#each dice as d (d.n)}
      <button
        type="button"
        class="die"
        title={hint(d)}
        onclick={() => {
          onroll(d.n);
        }}
      >
        <span class="d"><Die faces={12} />{count(d)}</span>
        <small>{caption(d)}</small>
      </button>
    {/each}
  </div>
</div>

<style>
  .dicewrap {
    flex: 1 1 auto;
    min-width: 0;
  }

  /* `Field`'s caption in the pane; a tight line over the dice up to 999 px. */
  .lbl {
    display: block;
    font-size: var(--t-label);
    font-weight: 650;
    letter-spacing: 0.1em;
    line-height: 1.2;
    text-transform: uppercase;
    color: var(--muted2);
    margin: 0 0 8px;
  }

  /* Two columns in the pane, the fifth die over both. */
  .dicebar {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }

  /* A visible action: a gold line, never a gold fill (DESIGN.md, "The Seal Rule"). */
  .die {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    min-width: 0;
    min-height: 64px;
    padding: 4px 2px;
    border: 1px solid rgb(var(--gold-rgb) / 55%);
    border-radius: var(--r-sm);
    background: var(--surface);
    color: var(--txt);
    text-align: center;
    transition: 0.15s;
    cursor: pointer;
  }

  .die:last-child {
    grid-column: 1 / -1;
  }

  .die:hover {
    border-color: var(--gold);
    background: var(--surface2);
  }

  .d {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: var(--t-title);
    font-weight: 700;
    line-height: 1.2;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .d :global(.dieicon) {
    width: auto;
    height: 20px;
    fill: none;
    color: var(--gold);
  }

  small {
    min-width: 0;
    font-size: var(--t-data);
    font-weight: 400;
    line-height: 1.2;
    color: var(--muted);
  }

  @media (max-width: 999px) {
    .lbl {
      margin-bottom: 4px;
    }

    .dicebar {
      grid-template-columns: repeat(5, minmax(0, 1fr));
    }

    .die {
      gap: 0;
      min-height: 52px;
    }

    .die:last-child {
      grid-column: auto;
    }
  }

  /* Three dice over two: each keeps its rarities on the first screen of a phone. On its side
     a phone keeps the one row, so the first result starts above the job bar. */
  @media (max-width: 760px) and (min-height: 481px), (max-width: 559px) {
    .dicebar {
      grid-template-columns: repeat(6, minmax(0, 1fr));
    }

    .die {
      grid-column: span 2;
      min-height: 44px;
      padding-block: 1px 2px;
    }

    .d {
      line-height: 1.1;
    }

    .die:nth-child(n + 4) {
      grid-column: span 3;
    }

    .d :global(.dieicon) {
      display: none;
    }
  }
</style>
