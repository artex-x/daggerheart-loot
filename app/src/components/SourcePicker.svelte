<script lang="ts">
  /* The source select of the homebrew import's «Куда» rows and of the bulk move (m15, m24):
     the default source first, then the named sources by creation, then the caller's own
     options; with `section`, a second select of the chosen named source's sections, «Без
     раздела» first. Each select has its visible label (docs/specs/FEATURES.md,
     "Consistency rules", rule 15). Extracted on its second use; static, so the move panel
     draws at once. */
  import type { Snippet } from 'svelte';
  import PickSelect from './PickSelect.svelte';
  import type { BookRow } from '../lib/homebrew.js';
  import type { AppState } from '../state/app.svelte.js';

  interface Props {
    app: AppState;
    id: string;
    /** The source select's visible label. */
    label: Snippet;
    books: readonly BookRow[];
    /** The chosen option: `''` the default source, a source id, or an `extra` value. */
    value: string;
    /** The default source's option. */
    home: string;
    /** A named source's option from its name; the name itself when absent. */
    held?: ((name: string) => string) | undefined;
    /** Options after the named sources, in order. */
    extra?: readonly { value: string; label: string }[];
    onchange: (value: string) => void;
    /** The section select, drawn while a named source is chosen. */
    section?:
      | {
          label: string;
          /** `''` for no section. */
          value: string;
          none: string;
          onchange: (key: string) => void;
        }
      | undefined;
    /** The id of a line under the selects that describes them. */
    describedby?: string | undefined;
    /** The label beside the select, as the import's «Куда» rows draw it. */
    inline?: boolean;
  }

  const {
    app,
    id,
    label,
    books,
    value,
    home,
    held,
    extra = [],
    onchange,
    section,
    describedby,
    inline = false
  }: Props = $props();

  const t = $derived(app.t);
  const named = (v: { en?: string; ru?: string }): string =>
    (app.lang === 'ru' ? v.ru || v.en : v.en || v.ru) ?? '';
  const sorted = $derived(
    [...books].sort(
      (a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id)
    )
  );
  const chosen = $derived(sorted.find((b) => b.id === value));
  const options = $derived([
    { id: '', name: home },
    ...sorted.map((b) => ({
      id: b.id,
      name: held ? held(named(b.content)) : named(b.content)
    })),
    ...extra.map((o) => ({ id: o.value, name: o.label }))
  ]);
</script>

<div class="pick" class:inline>
  <span class="col">
    <label class="lbl" for={id}>{@render label()}</label>
    <PickSelect
      {app}
      {id}
      {value}
      {options}
      count={sorted.length}
      find={t.hbFindSources}
      {describedby}
      {onchange}
    />
  </span>
  {#if section && chosen}
    {@const sections = chosen.content.sections ?? []}
    <span class="col">
      <label class="lbl" for={id + '-section'}>{section.label}</label>
      <PickSelect
        {app}
        id={id + '-section'}
        value={section.value}
        options={[
          { id: '', name: section.none },
          ...sections.map((s) => ({ id: s.key, name: named(s) }))
        ]}
        count={sections.length}
        find={t.hbFindSections}
        {describedby}
        onchange={section.onchange}
      />
    </span>
  {/if}
</div>

<style>
  .pick {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 10px 14px;
  }

  .col {
    display: grid;
    gap: 6px;
    min-width: 0;
    flex: 1 1 220px;
  }

  .lbl {
    font-size: var(--t-data);
    color: var(--muted);
    overflow-wrap: anywhere;
  }

  /* The box fills its column (`tokens.css` draws it). */
  .pick :global(.pickwrap) {
    justify-self: stretch;
    min-width: 0;
  }

  .pick :global(select) {
    width: 100%;
    min-width: 0;
  }

  /* m15's `.srcrow`: the row's name, then its select, wrapping under it on a phone. */
  .pick.inline .col {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    flex: 1 1 100%;
  }

  .pick.inline .lbl {
    flex: 1 1 200px;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 8px;
    color: var(--txt);
  }

  /* A long option text never widens the select past its row. */
  .pick.inline :global(select),
  .pick.inline :global(.pickwrap) {
    flex: 1 1 220px;
    width: auto;
    min-width: 0;
  }
</style>
