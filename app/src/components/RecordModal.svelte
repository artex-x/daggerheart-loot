<script lang="ts">
  /* A record over the page it was opened from: the same dossier the record page draws,
     actions and all, centered from 761 px and a bottom sheet with a sticky action dock up
     to 760 px and in a window of 480 px of height or less (DESIGN.md, "The Dossier Rule").
     It is one element at every width, so a window that crosses 760 px remounts nothing.

     A modal is a state, not a URL, so no route-level check can see it:
     `tests/app/states.js` and `tests/app/golden.js` both visit it.

     A native <dialog> opened with showModal() gets the focus trap, the inert
     background and Escape from the browser. */
  import type { Action } from 'svelte/action';
  import DialogClose from './DialogClose.svelte';
  import PickRow from './PickRow.svelte';
  import RecordCard from './RecordCard.svelte';
  import StatusRegion from './StatusRegion.svelte';
  import Toast from './Toast.svelte';
  import WalkNav from './WalkNav.svelte';
  import { watchBarHeight } from './barHeight.js';
  import { nameOf } from '../lib/i18n.js';
  import type { ShareBlock } from '../lib/share.js';
  import type { AppState } from '../state/app.svelte.js';
  import type { Record_ } from '../lib/types.js';
  import type { Index } from '../lib/data.js';
  import type { Walk } from './walk.js';

  interface Props {
    app: AppState;
    index: Index;
    it: Record_;
    onclose: () => void;
    /* A rung of the tier ladder swaps which record the modal is showing, the
       way the live app replaces the modal's body rather than stacking one. */
    onopen?: ((r: Record_) => void) | undefined;
    /** The live `contextNote` block, forwarded to the card row's "Copy text" -
     *  a list's own row opens the same modal and the copy has to carry the
     *  entry's note the same way the row itself does. */
    extra?: readonly ShareBlock[] | undefined;
    /** Previous and next over the page's rows, on a table and the search. */
    walk?: Walk | undefined;
  }

  /* The index is a prop rather than read off `app`: a modal is only ever opened
     from a screen that already has one, so asking again would add a branch
     nothing can take. */
  const { app, index, it, onclose, onopen, extra, walk }: Props = $props();

  let dialog = $state<HTMLDialogElement | null>(null);

  /* The dialog's own name is read at the opening; a later change of it is not (WCAG 4.1.3). */
  let walked = $state(false);
  /* A walk of one row has no steps: no arrows, and no name to announce. */
  const steps = $derived(walk && walk.total > 1 ? walk : undefined);

  /* Another record starts at its top. */
  const fromTop: Action<HTMLElement, string> = (el) => ({
    update: () => {
      el.scrollTop = 0;
      walked = true;
    }
  });

  const close = (): void => dialog?.close();

  /* Opened as a modal rather than shown: that is what makes the rest of the
     page inert to a screen reader as well as to the mouse. The flag follows
     `showModal()`: the top layer stacks in entry order, so a toast shown
     first would sit under the dialog's backdrop. The close button takes the
     focus: `showModal()` alone gives it to the card whenever the card scrolls
     (docs/specs/FEATURES.md, "Records"). */
  $effect(() => {
    if (!dialog) return;
    dialog.showModal();
    dialog.querySelector<HTMLElement>('.dlg-x')?.focus();
    app.dialogOpen = true;
    const release = app.env.router.layer(close);
    return () => {
      app.dialogOpen = false;
      release();
    };
  });

  /* Over the sheet the toast floats over the action dock, not over its buttons (`Toast`). */
  const dock = (el: HTMLElement): (() => void) | undefined =>
    watchBarHeight(el, '--dock-h', el.closest('dialog') as HTMLDialogElement);

  /* Every way this dialog closes - the close button, the backdrop, Escape -
     ends in the browser firing the dialog's own "close" event, so one handler
     on it reaches all three paths. `app.menuFor` is folded first, matching the
     live app's own order (`S.menuFor = ''` ahead of `closeModal()`): without
     it, the card's add-to-list menu, left open when the modal closes, is
     still `open` the next time this same record's modal is shown. */
  function handleClose(): void {
    app.menuFor = '';
    onclose();
  }
</script>

<!-- Pressing the backdrop closes it, as pressing `.modal-back` does in the live
     app. The backdrop is not an element, so that press arrives on the dialog
     itself; anything inside the card arrives on the card. Escape is the
     browser's, and reaches `close` the same way. -->
<dialog
  bind:this={dialog}
  aria-label={nameOf(it, app.lang)}
  data-record={it.id}
  onclose={handleClose}
  onclick={(e) => {
    if (e.target === dialog) close();
  }}
>
  <div class="modal-card" class:walks={steps} use:fromTop={it.id}>
    <!-- close() rather than a method="dialog" form: it is the same thing to a
         browser, and it is one call rather than a submission nobody submits.
         Escape reaches the same place, because the browser fires `close`. -->
    <div class="modal-head">
      {#if steps}<WalkNav t={app.t} walk={steps} />{/if}
      <DialogClose label={app.t.close} onclick={close} />
    </div>

    <RecordCard
      dossier
      {it}
      {index}
      lang={app.lang}
      artBroken={app.artBroken(it.id)}
      {onopen}
      pageLink
      onartfail={(bad: string) => {
        app.markArtBroken(bad);
      }}
      manage={app.isOwnItem(it)}
      {dock}
    >
      {#snippet pick()}
        <!-- The row toasts through `app.say`; the toast is drawn inside this dialog while
             it is open (Toast.svelte). -->
        {#key it.id}<PickRow {app} {it} {index} {extra} inModal />{/key}
      {/snippet}
    </RecordCard>
  </div>
  {#if steps}<StatusRegion text={walked ? nameOf(it, app.lang) : ''} key={it.id} />{/if}
  <Toast {app} inDialog />
</dialog>

<style>
  /* off `.modal` and `.modal-back` in style.css. A native dialog fills the top
     layer itself, so the fixed positioning and the padding move onto it and the
     backdrop layer becomes ::backdrop. */
  dialog[open] {
    position: fixed;
    inset: 0;
    z-index: 100;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 18px;
    width: 100%;
    height: 100%;
    max-width: none;
    max-height: none;
    border: 0;
    background: none;
    overflow: hidden;
  }

  dialog::backdrop {
    background: var(--scrim);
  }

  .modal-card {
    position: relative;
    z-index: 2;
    width: min(var(--dossier-w), 100%);
    max-height: 88vh;
    padding: 24px;
    overflow: auto;
    background: linear-gradient(180deg, var(--surface2), var(--surface));
    border: 1px solid var(--line);
    border-radius: var(--r);
    box-shadow: var(--shadow);
    animation: pop 0.22s cubic-bezier(0.2, 0.8, 0.3, 1) both;
  }

  /* The card fades itself in on a page. Here the modal is what arrives, and two
     entrances at once read as a stutter - as `.modal-card .card` says. */
  .modal-card :global(.card) {
    animation: none;
  }

  @keyframes pop {
    from {
      opacity: 0;
      transform: translateY(10px) scale(0.985);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }

  /* No height, so the card starts under the padding; sticky, so a long text does not take
     the close away. `top` counts from the card's content box: 12 px under its edge. */
  .modal-head {
    position: sticky;
    top: -12px;
    z-index: 3;
    display: flex;
    justify-content: flex-end;
    /* The box has no height, so a centered control would stand half above the card. */
    align-items: flex-start;
    gap: 8px;
    height: 0;
    margin: -12px -12px 12px 0;
  }

  .modal-head :global(.dlg-x) {
    background: var(--surface);
  }

  /* On the middle line of the taller «Закрыть». */
  .modal-head :global(.walk) {
    height: max(40px, var(--thumb));
    align-items: center;
  }

  .modal-card :global(.card-name) {
    padding-right: 112px;
  }

  .modal-card.walks :global(.card-name) {
    padding-right: calc(112px + 2 * (max(32px, var(--thumb)) + 8px));
  }

  /* The bottom sheet; its dock is `RecordCard`'s. */
  @media (max-width: 760px), (max-height: 480px) {
    dialog[open] {
      padding: 0;
      align-items: flex-end;
    }

    .modal-card {
      width: min(var(--dossier-w), 100%);
      max-height: min(92dvh, 100%);
      padding: 0;
      /* A keyboard focus stops above the sticky dock (WCAG 2.4.11). */
      scroll-padding-bottom: var(--dock-h, 0px);
      background: var(--surface);
      border-width: 1px 0 0;
      border-radius: var(--r) var(--r) 0 0;
    }

    .modal-head {
      top: 0;
      align-items: center;
      height: auto;
      margin: 0;
      padding: 8px 16px;
      background: var(--surface);
    }

    .modal-card :global(.card-name),
    .modal-card.walks :global(.card-name) {
      padding-right: 0;
    }

    .modal-card :global(.card.dossier) {
      padding: 0 16px;
    }
  }

  /* The live app hid `#modal` unconditionally under print
     media (`git show 23c00a6^:style.css`); this component carried no equivalent rule
     at all, so a page printed while a record was open printed the dialog
     over it. `!important` for the same reason Toast.svelte's rule needs
     it - nothing here guarantees this is always the highest-specificity
     rule touching `dialog`. */
  @media print {
    dialog {
      display: none !important;
    }
  }
</style>
