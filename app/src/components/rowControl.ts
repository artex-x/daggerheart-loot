/** Returns the control of the row that holds a record: its body button, or its tile. */
export function rowControl(id: string): HTMLElement | null {
  const row = [...document.querySelectorAll<HTMLElement>('[data-row], [data-entry]')].find(
    (r) => (r.dataset['row'] ?? r.dataset['entry']) === id
  );
  return (
    row?.querySelector<HTMLElement>('button.row-main, .tile') ??
    row?.querySelector<HTMLElement>('button.cbody') ??
    null
  );
}
