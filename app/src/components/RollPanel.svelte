<script lang="ts">
  /* A roll on one list of records: pick a number, or let the dice pick it, and
     read what came up.

     Whole tables (Wondrous, Dread, The Dragon's Vault and the other supplements
     of `ROLL_TABLE` in lib/rollTables.ts) roll here directly; Vault of Ages, Communities,
     Many Worlds Tavern and Formidable Flasks roll inside a part of one, and pass a `picker` that
     chooses which part. Core rules and the alternate tables roll several cards at
     once and get their own panels; what they share with this one is the number
     field and the result card.

     The rows are a prop rather than a table name, because the picker callers do
     not have a table name to give - their rows are a slice. A caller passes the
     whole table: the panel drops the rungs of an upgrade line itself (`rollPool`). */
  import Button from './Button.svelte';
  import Die from './Die.svelte';
  import Field from './Field.svelte';
  import NumberField from './NumberField.svelte';
  import RollPage from './RollPage.svelte';
  import RollResult from './RollResult.svelte';
  import { helpFor } from '../lib/help.js';
  import { pick, rollLabel as rollLabelFor, rollPool } from '../lib/roll.js';
  import type { AppState } from '../state/app.svelte.js';
  import type { Record_ } from '../lib/types.js';
  import type { Snippet } from 'svelte';

  interface Props {
    app: AppState;
    /** The section, which is what the help panel is written against. */
    section: string;
    /** What this roll picks from, already narrowed by any picker above. */
    rows: readonly Record_[];
    /** The choice beside the roll button, where the section has one. */
    picker?: Snippet;
  }

  const { app, section, rows, picker }: Props = $props();

  const t = $derived(app.t);
  const index = $derived(app.index);
  const pool = $derived(rollPool(rows));
  const max = $derived(pool.length);

  /* Kept per section for the tab (docs/specs/STATE.md): no number goes to another one. */
  const n = $derived(app.rolls.one[section]?.n ?? 1);

  /* The record for whatever number is in the field, from the first paint. The
     live app opens on row one rather than on an empty panel, and a page that
     shows nothing until it is pressed reads as not having loaded. */
  const result = $derived(pool[n - 1] ?? null);

  /* The record and the index together, so the card below is reached with both
     in hand: a result exists only where an index does, and pairing them says
     that once instead of asking twice. */
  const shown = $derived(index && result ? { index, it: result } : null);

  const help = $derived(helpFor(section, app.lang));

  const rollLabel = $derived(rollLabelFor(max, t));

  function setN(v: number): void {
    app.rolls.one[section] = { n: v, part: app.rolls.one[section]?.part ?? '' };
    app.rolls.done[section] = true;
  }

  function roll(): void {
    setN(pick(max, app.env.random));
  }
</script>

<RollPage
  {app}
  {index}
  sub=""
  {help}
  rolled={String(n)}
  rolledYet={app.rolls.done[section] === true}
  own="only"
  said={shown ? [shown.it] : []}
  empty={max === 0 ? t.noData : undefined}
>
  {#snippet controls()}
    <!-- The picker comes first, because it decides what the number means: on Vault of Ages
         the range is the chosen section's length, not the book's. -->
    {@render picker?.()}
    <Button variant="primary" onclick={roll}>
      <!-- Beside a picker the button keeps one width for every part: the die's slot is as
           wide as the widest die, the text as two digits. The widest text is generated content,
           so that the button's text is its label alone. -->
      {#if picker}
        <span class="slot"><Die faces={max} /></span><span
          class="count"
          data-widest={rollLabelFor(99, t)}><span>{rollLabel}</span></span
        >
      {:else}
        <Die faces={max} />{rollLabel}
      {/if}
    </Button>
  {/snippet}

  {#snippet settings()}
    <Field label="{t.rollLabelFor} (1-{max})">
      <NumberField
        value={n}
        min={1}
        {max}
        label={t.rollResult}
        stepDownLabel={t.stepDown}
        stepUpLabel={t.stepUp}
        onchange={setN}
      />
    </Field>
  {/snippet}

  {#snippet results(openRecord)}
    {#if shown}
      <!-- The result is the record card itself, as the live app draws it: a roll
           that produced a name and nothing else would send the reader to another
           page to find out what they got. -->
      <div class="results" data-primary>
        <!-- Keyed on the record, not the panel: without this Svelte patches the
             existing card in place on every roll, and the previous artwork sits
             on screen until the new <img> decodes - live rebuilds #view.innerHTML
             every time, so its <img> is always brand new. Rolling the
             *same* record twice is the one case this
             still keeps the node for; the image is identical, so nothing
             visible differs. -->
        {#key shown.it}
          <RollResult {app} index={shown.index} it={shown.it} onopen={openRecord} />
        {/key}
      </div>
    {/if}
  {/snippet}
</RollPage>

<style>
  .slot {
    display: flex;
    justify-content: center;
    width: 19px;
  }

  .count {
    display: inline-grid;
    justify-items: center;
    font-variant-numeric: tabular-nums;
  }

  .count > span,
  .count::after {
    grid-area: 1 / 1;
  }

  .count::after {
    content: attr(data-widest);
    visibility: hidden;
  }

  /* The `lone` container: from a 641 px column the row face with the large picture
     (DESIGN.md, "The Roll Page Rule"). */
  .results {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    container: lone / inline-size;
  }
</style>
