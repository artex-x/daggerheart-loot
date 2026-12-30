<script lang="ts">
  /* The shell of the eighteen roll pages (DESIGN.md, "The Roll Page Rule"). The `h1` names the
     job, «Бросок»; up to 760 px it is read, not drawn, the picker row (the mode picker and
     «Ещё») comes first. Up to 999 px the controls follow and one line holds «Бросок N» and
     «Настроить», which folds the rest. From 761 px: the head with the modes; from 1000 px the
     control pane beside the results. The DOM
     differs by band: both at once would draw every field and id twice. */
  import { tick, untrack } from 'svelte';
  import type { Snippet } from 'svelte';
  import Button from './Button.svelte';
  import HelpBox from './HelpBox.svelte';
  import HelpItem from './HelpItem.svelte';
  import Icon from './Icon.svelte';
  import ModeRow from './ModeRow.svelte';
  import MoreMenu from './MoreMenu.svelte';
  import NoData from './NoData.svelte';
  import PageHead from './PageHead.svelte';
  import Panel from './Panel.svelte';
  import PickerRow from './PickerRow.svelte';
  import PinItem from './PinItem.svelte';
  import RecordHost from './RecordHost.svelte';
  import StatusRegion from './StatusRegion.svelte';
  import type { Index } from '../lib/data.js';
  import type { Help } from '../lib/help.js';
  import { nameOf } from '../lib/i18n.js';
  import type { IconName } from '../lib/icons.js';
  import type { Record_ } from '../lib/types.js';
  import type { AppState } from '../state/app.svelte.js';

  /** An action on the whole result, «Вся база»'s set actions: an item of «Ещё» up to 760 px,
   *  a button of the results line from 761 px. */
  interface SetAction {
    icon: IconName;
    label: string;
    run: () => void;
    /** Opens a sheet: the button draws the caret. */
    sheet?: boolean;
    disabled?: boolean;
  }

  interface Props {
    app: AppState;
    index: Index | null;
    /** The line under the heading: drawn from 1000 px, read below. */
    sub: string;
    help: Help | null;
    /** What came up, as «Бросок N» reads it. */
    rolled: string;
    /** Whether a roll or a typed number set it: until then the line says «Строка N». */
    rolledYet?: boolean;
    /** The results line in place of «Бросок N», where the roll has no row number. */
    heading?: string | undefined;
    /** The hidden status in place of the rolled names. */
    status?: string | undefined;
    /** The actions on the whole result. */
    setActions?: readonly SetAction[];
    /** The records of the roll: a hidden status names them, since a menu opens in the
     *  results and a live region there would read the whole card again. */
    said: readonly Record_[];
    /** The closed «Настроить» while a row is narrowed: the value, lit. */
    lit?: string;
    /** The way to type a number up to 999 px: a `button` beside «Настроить», or `only` where
     *  the settings hold the number alone and the toggle itself says «Свой бросок». */
    own?: 'button' | 'only' | undefined;
    /** Copies every option, where the roll offers a choice. */
    copy?: (() => void) | undefined;
    /** Why the page has nothing to roll. */
    empty?: string | undefined;
    /** What stays on the first screen. */
    controls: Snippet;
    /** The manual entry and the rows that narrow the roll. */
    settings: Snippet;
    /** The results block; receives `openRecord` and `openSettings`, which opens «Настроить»
     *  up to 999 px and focuses its first control. */
    results: Snippet<[(r: Record_) => void, () => void]>;
  }

  const {
    app,
    index,
    sub,
    help,
    rolled,
    rolledYet = true,
    heading,
    status,
    setActions = [],
    said,
    lit = '',
    own,
    copy,
    empty,
    controls,
    settings,
    results
  }: Props = $props();

  const t = $derived(app.t);
  const narrow = $derived(app.band === 'narrow');
  /* One column with the settings folded. */
  const stacked = $derived(app.band !== 'wide');

  /* Page memory: neither is stored (docs/specs/STATE.md). */
  let cfgOpen = $state(false);
  let helpOpen = $state(false);
  let root = $state<HTMLDivElement | undefined>(undefined);
  let cfgBtn = $state<HTMLButtonElement | undefined>(undefined);

  /* Escape folds the open «Настроить» when the focus is on it or inside it, and the focus
     stays on the button. A menu, a sheet or a dialog takes the key first. */
  function onKeydown(e: KeyboardEvent): void {
    if (e.key !== 'Escape' || e.defaultPrevented || !cfgOpen) return;
    if (document.querySelector('[role="menu"], dialog[open], .dropmenu')) return;
    const at = document.activeElement;
    if (!at || !(cfgBtn?.contains(at) || document.getElementById('rp-set')?.contains(at)))
      return;
    e.preventDefault();
    cfgOpen = false;
    cfgBtn?.focus();
  }

  /* Rule 20: the control that asked for «Настроить» leaves with its plate; the focus goes to
     the panel's first control. */
  async function openSettings(): Promise<void> {
    if (stacked) cfgOpen = true;
    await tick();
    const panel = stacked ? document.getElementById('rp-set') : root?.querySelector('.rp-set');
    panel?.querySelector<HTMLElement>('button, input')?.focus();
  }

  async function typeOwn(): Promise<void> {
    cfgOpen = true;
    await tick();
    document.querySelector<HTMLElement>('#rp-set .numbox input')?.focus();
  }

  /* A band change draws another layout. The panels keep the values; only the flag of a part
     that goes resets, and a focus lost with the old DOM goes to the results line. */
  let was: AppState['band'] | null = null;
  $effect.pre(() => {
    const now = app.band;
    untrack(() => {
      const from = was;
      was = now;
      if (from === null || from === now) return;
      if (from === 'wide' || now === 'wide') cfgOpen = false;
      if (from === 'narrow' || now === 'narrow') helpOpen = false;
      const page = root;
      if (!page?.contains(document.activeElement)) return;
      void tick().then(() => {
        if (document.activeElement !== document.body) return;
        const first =
          page.querySelector<HTMLElement>('.reshead button') ??
          page.querySelector<HTMLElement>('button');
        first?.focus();
      });
    });
  });
</script>

<svelte:window onkeydown={onKeydown} />

<!-- eslint-disable @typescript-eslint/no-confusing-void-expression -- a `{@render}` tag of a
     local snippet reads as a void expression to this rule. -->
{#snippet modes()}<ModeRow {app} />{/snippet}

{#if narrow}
  <h1 class="vh">{t.jobRoll}</h1>
  {#if sub}<p class="vh">{sub}</p>{/if}
  <PickerRow>
    <ModeRow {app} />
    {#if setActions.length || copy || help || app.pinOffered()}
      <MoreMenu {app} id="rp-more" size="sm">
        {#snippet children(close: () => void)}
          {#each setActions as a (a.label)}
            <button
              type="button"
              role="menuitem"
              tabindex="-1"
              disabled={a.disabled}
              onclick={() => {
                close();
                a.run();
              }}><Icon name={a.icon} />{a.label}</button
            >
          {/each}
          {#if copy}
            {@const copyAll = copy}
            <button
              type="button"
              role="menuitem"
              tabindex="-1"
              onclick={() => {
                close();
                copyAll();
              }}><Icon name="copy" />{t.copyRoll}</button
            >
          {/if}
          <PinItem {app} onpicked={close} />
          {#if help}
            <HelpItem
              {help}
              open={helpOpen}
              onpicked={close}
              ontoggle={() => {
                helpOpen = !helpOpen;
              }}
            />
          {/if}
        {/snippet}
      </MoreMenu>
    {/if}
  </PickerRow>
  {#if help && helpOpen}
    <!-- «Закрыть» returns the focus to «Ещё», which held the item (rule 20). -->
    <HelpBox
      {help}
      close={{
        label: t.close,
        onclose: () => {
          helpOpen = false;
          document.querySelector<HTMLElement>('.pickrow .morewrap > .btn')?.focus();
        }
      }}
    />
  {/if}
{:else}
  <!-- In one column the line is read, not drawn, so the first result starts higher
       (DESIGN.md, "The First-Screen Rule"). -->
  <PageHead
    {app}
    title={t.jobRoll}
    sub={stacked ? '' : sub}
    {help}
    nav={modes}
    navBelow={stacked}
  />
  {#if stacked && sub}<p class="vh">{sub}</p>{/if}
{/if}

{#if empty}
  <NoData>{empty}</NoData>
{:else}
  <RecordHost {app} {index}>
    {#snippet children(openRecord: (r: Record_) => void)}
      <div class="rp" class:two={!stacked} bind:this={root}>
        {#if stacked}
          <div class="rp-ctrl">{@render controls()}</div>
        {:else}
          <Panel>
            <div class="rp-ctrl">{@render controls()}</div>
            <div class="rp-set">{@render settings()}</div>
          </Panel>
        {/if}
        <div class="rp-res">
          <div class="reshead">
            <h2>{heading ?? (rolledYet ? t.rollHead : t.rowHead).replace('%s', rolled)}</h2>
            {#if !narrow}
              {#each setActions as a (a.label)}
                <Button
                  size="sm"
                  caret={a.sheet === true}
                  haspopup={a.sheet ? 'dialog' : false}
                  disabled={a.disabled ?? false}
                  onclick={a.run}><Icon name={a.icon} />{a.label}</Button
                >
              {/each}
              {#if copy}
                <Button size="sm" onclick={copy}><Icon name="copy" />{t.copyRoll}</Button>
              {/if}
            {/if}
            {#if stacked}
              {#if own === 'button'}
                <Button variant="bare" size="sm" onclick={() => void typeOwn()}
                  >{t.ownRoll}</Button
                >
              {/if}
              <span class="setup">
                <Button
                  size="sm"
                  variant={lit ? 'toggle' : 'plain'}
                  expanded={cfgOpen}
                  controls={cfgOpen ? 'rp-set' : undefined}
                  bind:el={cfgBtn}
                  caret
                  onclick={() => {
                    cfgOpen = !cfgOpen;
                  }}><Icon name="tune" />{lit || (own === 'only' ? t.ownRoll : t.setUp)}</Button
                >
              </span>
            {/if}
          </div>
          {#if stacked && cfgOpen}
            <div id="rp-set" class="rp-open"><Panel>{@render settings()}</Panel></div>
          {/if}
          <StatusRegion
            text={status ?? said.map((it) => nameOf(it, app.lang)).join(', ')}
            key={said}
          />
          {@render results(openRecord, () => void openSettings())}
        </div>
      </div>
    {/snippet}
  </RecordHost>
{/if}

<style>
  .rp.two {
    display: grid;
    grid-template-columns: 320px minmax(0, 1fr);
    gap: 22px;
    align-items: start;
  }

  .rp-ctrl {
    display: flex;
    gap: 8px;
    min-width: 0;
  }

  /* In the pane the roll button takes its own line when the picker's value and it do not fit
     one. Up to 999 px the row stays one line and a long value is cut: a second line moves the
     first result past the first screen, and the select shows every name whole (DESIGN.md,
     "The Whole Message Rule" and "The First-Screen Rule"). */
  .rp.two .rp-ctrl {
    flex-wrap: wrap;
  }

  .rp-ctrl :global(.btn.primary) {
    flex: none;
    height: max(40px, var(--thumb));
  }

  .rp-ctrl > :global(.btn.primary:only-child) {
    flex: 1 1 auto;
    justify-content: center;
  }

  /* One column: the results line keeps 8 px under the dice and the roll button (DESIGN.md,
     "The 8px Gap Rule"). */
  .rp:not(.two) .reshead {
    margin-top: 8px;
  }

  .rp-set {
    margin-top: 16px;
  }

  .rp-res {
    min-width: 0;
  }

  .reshead {
    position: relative;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    min-height: max(28px, var(--thumb));
    /* Up to 760 px 4 px part the line's 40 px buttons from the first card, so the two do
       not read as one block; the first screen holds it (DESIGN.md, "The First-Screen Rule"). */
    margin: 0 0 8px;
  }

  .reshead h2 {
    margin: 0 auto 0 0;
    font-size: var(--t-control);
    font-weight: 700;
    line-height: 1.2;
  }

  .reshead :global(.btn:not(.bare)) {
    height: max(28px, var(--thumb));
  }

  .setup {
    display: inline-flex;
  }

  /* The heading, «Свой бросок» and «Настроить» on one line at 320 px. */
  @media (max-width: 340px) {
    .setup :global(svg) {
      display: none;
    }
  }

  @media (min-width: 761px) {
    /* The mode links end the head: 8 px more part their underline from the controls. */
    .rp:not(.two) {
      margin-top: 8px;
    }

    .reshead {
      min-height: max(32px, var(--thumb));
      margin-bottom: 12px;
    }

    .reshead h2 {
      font-size: var(--t-title);
    }

    .reshead :global(.btn:not(.bare)) {
      height: max(32px, var(--thumb));
    }
  }

  .rp-open {
    margin-bottom: 10px;
  }
</style>
