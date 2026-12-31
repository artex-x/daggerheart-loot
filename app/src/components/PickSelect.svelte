<script lang="ts">
  /* A choice from a list that grows with the reader's data («Источник», «Раздел», «Комплект»):
     a native select, and from `LIST_SEARCH_AT` of the reader's entries a button that opens the
     «В список» panel with a search box. The panel moves the focus to the chosen row, not to the
     search box, so a phone keyboard stays closed (docs/specs/FEATURES.md, "Consistency rules",
     rule 21). */
  import { tick } from 'svelte';
  import Icon from './Icon.svelte';
  import ListRows from './ListRows.svelte';
  import { focusBack, openOverlay } from './overlay.js';
  import { LIST_SEARCH_AT } from '../lib/lists.js';
  import type { AppState } from '../state/app.svelte.js';

  interface Props {
    app: AppState;
    /** The control's id, which the field's `<label>` names. */
    id: string;
    value: string;
    /** Every option in order, the empty and `?` ones included. */
    options: readonly { id: string; name: string }[];
    /** The reader's own entries: from `LIST_SEARCH_AT` the panel takes the select's place. */
    count: number;
    /** The option or row that starts a new entry; a choice of it reports `value`. */
    create?: { value: string; option: string; row: string } | undefined;
    /** The panel's search box: name and placeholder. */
    find: string;
    invalid?: boolean;
    describedby?: string | undefined;
    onchange: (value: string) => void;
  }

  const {
    app,
    id,
    value,
    options,
    count,
    create,
    find,
    invalid = false,
    describedby,
    onchange
  }: Props = $props();

  let open = $state(false);
  let query = $state('');
  let wrap = $state<HTMLDivElement | undefined>(undefined);
  let box = $state<HTMLDivElement | undefined>(undefined);
  let button = $state<HTMLButtonElement | undefined>(undefined);

  /* An open panel stays a panel while another device takes entries away. */
  const long = $derived(count >= LIST_SEARCH_AT || open);
  const chosen = $derived(options.find((o) => o.id === value)?.name ?? '');
  const described = $derived(describedby ? `${id}-val ${describedby}` : `${id}-val`);

  const rows = (): HTMLElement[] => [
    ...(box?.querySelectorAll<HTMLElement>('.lrow, .lnew') ?? [])
  ];

  async function show(): Promise<void> {
    query = '';
    open = true;
    await tick();
    (box?.querySelector<HTMLElement>('[aria-current]') ?? rows()[0])?.focus();
  }

  function close(): void {
    open = false;
  }

  /* The field's own label: its press reaches the button as a click, which closes the panel. */
  const onLabel = (target: EventTarget | null): boolean =>
    target instanceof Node && [...(button?.labels ?? [])].some((l) => l.contains(target));

  /* A panel held open below the threshold turns back into the select as it closes. */
  function leave(): void {
    close();
    focusBack(button);
    if (count < LIST_SEARCH_AT) {
      void tick().then(() => {
        focusBack(document.getElementById(id));
      });
    }
  }

  function choose(next: string): void {
    leave();
    /* A second report of the chosen source would clear its section. */
    if (next !== value) onchange(next);
  }

  $effect(() => {
    if (!open || !box || !button) return;
    return openOverlay(box, button, 'start');
  });

  /* The keys stop here: a form around the control takes Enter as a save and Escape as a
     cancel, and a dialog closes on Escape. */
  function onkeydown(e: KeyboardEvent): void {
    if (!open) return;
    const all = rows();
    const search = e.target instanceof HTMLInputElement;
    const at = all.indexOf(e.target as HTMLElement);
    let to: HTMLElement | undefined;
    if (e.key === 'Escape') {
      leave();
    } else if (e.key === 'ArrowDown') {
      to = all[search ? 0 : Math.min(at + 1, all.length - 1)];
    } else if (search) {
      if (e.key !== 'Enter') return;
      /* A blank query has no match: its first row would clear the choice. */
      if (query.trim()) box?.querySelector<HTMLElement>('.lrow')?.click();
    } else if (e.key === 'ArrowUp') {
      if (at === 0) to = box?.querySelector<HTMLElement>('.pickq') ?? undefined;
      else to = all[at < 0 ? all.length - 1 : at - 1];
    } else if (e.key === 'Home') {
      to = all[0];
    } else if (e.key === 'End') {
      to = all.at(-1);
    } else return;
    e.preventDefault();
    e.stopPropagation();
    to?.focus();
  }

  /* A target that left the document was inside the panel, or the same flush removed it. */
  function onDocumentClick(e: MouseEvent): void {
    if (!open || !(e.target instanceof Node) || !e.target.isConnected) return;
    if (!wrap?.contains(e.target) && !onLabel(e.target)) close();
  }

  /* The press would move the focus out and close the panel, and its click would open it again. */
  function onDocumentMousedown(e: MouseEvent): void {
    if (open && onLabel(e.target)) e.preventDefault();
  }

  function onfocusout(e: FocusEvent): void {
    const to = e.relatedTarget;
    if (open && to instanceof Node && !wrap?.contains(to)) close();
  }
</script>

<svelte:document onclick={onDocumentClick} onmousedown={onDocumentMousedown} />

{#if long}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="pickwrap" bind:this={wrap} {onkeydown} {onfocusout}>
    <button
      type="button"
      class="picksel"
      {id}
      bind:this={button}
      aria-expanded={open}
      aria-describedby={described}
      onclick={() => {
        if (open) leave();
        else void show();
      }}><span class="val" id={id + '-val'}>{chosen}</span><Icon name="chevron" /></button
    >
    {#if open}
      <!-- A press on the panel's own space keeps the focus inside, also in a dialog. -->
      <div class="dropmenu long" tabindex="-1" bind:this={box}>
        <ListRows
          {app}
          lists={options}
          mode="pick"
          idBase={id}
          {find}
          checked={(o: { id: string }) => o.id === value}
          {query}
          onquery={(q: string) => {
            query = q;
          }}
          onpick={(o: { id: string }) => {
            choose(o.id);
          }}
          newLabel={create?.row}
          onnew={create
            ? () => {
                choose(create.value);
              }
            : undefined}
        />
      </div>
    {/if}
  </div>
{:else}
  <select
    {id}
    {value}
    aria-invalid={invalid || undefined}
    aria-describedby={describedby}
    onchange={(e) => {
      onchange(e.currentTarget.value);
    }}
  >
    {#each options as o (o.id)}
      <option value={o.id}>{o.name}</option>
    {/each}
    {#if create}
      <option value={create.value}>{create.option}</option>
    {/if}
  </select>
{/if}

<style>
  .pickwrap {
    justify-self: start;
    min-width: min(12rem, 100%);
    max-width: 100%;
  }

  /* The closed box is the select's (`tokens.css`); a long name wraps and the box grows. */
  .picksel {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    height: auto;
    min-height: max(38px, var(--thumb));
    padding-block: 4px;
    text-align: left;
    cursor: pointer;
  }

  .val {
    flex: 1 1 auto;
    min-width: 0;
    overflow-wrap: anywhere;
  }
</style>
