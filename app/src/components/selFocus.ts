/* Where the focus goes around the selection mode (docs/specs/FEATURES.md, rule 20). The
 * mode's controls sit in the page and in the bar, by the layout band, so each caller finds
 * them in the document. */
import { tick } from 'svelte';

const find = (selector: string): HTMLElement | null =>
  document.querySelector<HTMLElement>(selector);

/** Moves the focus to «Все», in the page or in the bar, after «Выбрать» opened the mode. */
export function focusSelAll(): void {
  (find('.selall input') ?? document.getElementById('main'))?.focus();
}

/** Returns the control that opens the page's mode: «Выбрать», or «Взять предметы» of a
 *  players' link. */
export const selStart = (): HTMLElement | null =>
  find('button.selmode:not(:disabled), .selstart > .btn');

/** Returns the bar's «В список», or the «Ещё» that holds it. */
export const barAdd = (): HTMLElement | null =>
  find('.selbarwrap .seldrop > .btn, .selbarwrap .morewrap > .btn');

/** Returns the bar's control that stays while an action runs: «Все», or, up to 760 px, the
 *  «Ещё» or the «Отмена» that takes its place at zero ticks. */
export const barRest = (): HTMLElement | null =>
  find(
    '.selbarwrap .selall input, .selbarwrap .morewrap > .btn, .selbarwrap .selcancel > .btn'
  );

/** Moves the focus to `barRest` when the pressed control `at` turned off or left. */
export async function restAfter(at: Element | null): Promise<void> {
  await tick();
  if (at && (!at.isConnected || at.matches(':disabled'))) barRest()?.focus();
}
