<script lang="ts" module>
  /* Each mode draws its own panel (App.svelte), so a pick that leaves the lit mode mounts
     the row again with the old control gone; the new row takes the focus back (DESIGN.md,
     "The Head Order Rule"). */
  let pressed = false;
</script>

<script lang="ts">
  /* The modes of the eighteen roll sections: the Core rules, the alternate tables, the whole
     catalog and the fifteen supplements (docs/specs/FEATURES.md, "Chrome"). Up to 760 px one
     picker that names the lit mode, in the picker row of the roll page; from 761 px the four
     underlined controls of the page head, the fourth one «Дополнения» opening the same sheet.
     Not `Chip`, whose button form is a pressed toggle; the look is its link form. Each control
     carries `data-section`, the canonical key the route contract reads
     (`tests/app/contracts.js`). */
  import { tick } from 'svelte';
  import Icon from './Icon.svelte';
  import PickerButton from './PickerButton.svelte';
  import Sheet from './Sheet.svelte';
  import SheetLinks from './SheetLinks.svelte';
  import { SECTION_LABEL } from '../lib/dict.js';
  import { sectionHash } from '../lib/hash.js';
  import { SUPPLEMENTS, isSupplement, modeOf } from '../lib/nav.js';
  import type { Section } from '../lib/types.js';
  import type { AppState } from '../state/app.svelte.js';

  const { app }: { app: AppState } = $props();

  const t = $derived(app.t);
  const narrow = $derived(app.band === 'narrow');
  const mode = $derived<Section>(modeOf(app.section) ?? 'roll/std');
  const supplement = $derived(isSupplement(mode) ? mode : null);
  const current = $derived(t[SECTION_LABEL[mode]]);
  const pickLabel = $derived(t.rollPick.replace('%s', current));

  const OWN: [Section, 'pageStd' | 'pageAlt' | 'pageCatalog'][] = [
    ['roll/std', 'pageStd'],
    ['roll/alt', 'pageAlt'],
    ['roll/catalog', 'pageCatalog']
  ];

  const links = (list: readonly Section[]) =>
    list.map((s) => ({
      href: app.href(sectionHash(s)),
      label: t[SECTION_LABEL[s]],
      current: s === mode
    }));

  let picking = $state(false);
  /* The control that opens the sheet: the picker, or from 761 px the supplements button. */
  let picker = $state<HTMLButtonElement | undefined>(undefined);
  let button = $state<HTMLButtonElement | undefined>(undefined);
  let row = $state<HTMLElement | undefined>(undefined);

  $effect(() => {
    if (!pressed || !row) return;
    const target = narrow
      ? picker
      : supplement
        ? button
        : row.querySelector<HTMLElement>('a[aria-current="page"]');
    if (!target) return;
    pressed = false;
    const active = document.activeElement;
    if (!active || active === document.body) target.focus();
  });

  /* The sheet scrolls at a short window: the open mode may start below the fold. */
  $effect(() => {
    if (!picking) return;
    document
      .querySelector<HTMLElement>('dialog.sheet [aria-current="page"]')
      ?.scrollIntoView({ block: 'nearest' });
  });

  /* Rule 20: both ways out of the sheet end at the control that opened it. A pick closes the
     sheet with no `close` event; a pick into another mode mounts the row again, and the new
     row takes the focus (`pressed`). */
  function close(): void {
    picking = false;
    void tick().then(() => {
      (narrow ? picker : button)?.focus();
    });
  }

  function pick(href: string): void {
    if (href !== app.href(sectionHash(mode))) pressed = true;
    close();
  }

  /* A press on a link that leaves the lit mode: only that one mounts the row again. */
  function press(to: Section): void {
    if (to !== mode) pressed = true;
  }
</script>

<nav class="modes" class:narrow aria-label={t.modesLabel} bind:this={row}>
  {#if narrow}
    <PickerButton
      bind:el={picker}
      label={pickLabel}
      name={current}
      section={sectionHash(mode)}
      onclick={() => {
        picking = true;
      }}
    />
  {:else}
    <div class="modes-in">
      {#each OWN as [s, key] (s)}
        <a
          class="mode"
          class:on={s === mode}
          href={app.href(sectionHash(s))}
          data-section={sectionHash(s)}
          onclick={() => {
            press(s);
          }}
          aria-current={s === mode ? 'page' : undefined}>{t[key]}</a
        >
      {/each}
      <button
        type="button"
        class="mode sup"
        class:on={supplement !== null}
        bind:this={button}
        data-section={supplement ? sectionHash(supplement) : undefined}
        aria-current={supplement ? 'page' : undefined}
        aria-haspopup="dialog"
        onclick={() => {
          picking = true;
        }}><span>{supplement ? current : t.grpSupplements}</span><Icon name="chevron" /></button
      >
    </div>
  {/if}
  {#if picking}
    <Sheet {app} label={pickLabel} title={t.jobRoll} onclose={close}>
      <SheetLinks links={links(OWN.map(([s]) => s))} onpick={pick} />
      <SheetLinks caption={t.grpSupplements} links={links(SUPPLEMENTS)} onpick={pick} />
    </Sheet>
  {/if}
</nav>

<style>
  /* Up to 760 px the picker takes the free width of the picker row. */
  .narrow {
    display: flex;
    align-items: center;
    min-width: 0;
    flex: 1 1 auto;
  }

  /* The links' box in the page head (DESIGN.md, "The Head Order Rule"). */
  .modes-in {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 8px;
  }

  .mode {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    min-width: var(--thumb);
    min-height: max(32px, var(--thumb));
    text-decoration: none;
    border: 0;
    border-bottom: 2px solid transparent;
    background: none;
    color: var(--muted);
    padding: 0 6px;
    font: inherit;
    font-size: var(--t-small);
    font-weight: 600;
    text-align: center;
    transition: 0.15s;
    cursor: pointer;
  }

  .mode:hover {
    color: var(--txt);
  }

  /* The current place: a gold underline, never a fill (DESIGN.md, "The Seal Rule"). */
  .mode.on {
    color: var(--gold-soft);
    border-bottom-color: var(--gold);
  }

  @media (forced-colors: active) {
    .mode {
      border-bottom-color: Canvas;
    }

    .mode.on {
      border-bottom-color: Highlight;
    }
  }

  @media print {
    .modes {
      display: none !important;
    }
  }
</style>
