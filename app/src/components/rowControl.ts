/** Returns the control of the row that holds a record: its body button, or its tile. */
export function rowControl(id: string): HTMLElement | null {
  const row = [...document.querySelectorAll<HTMLElement>('[data-row]')].find(
    (r) => r.getAttribute('data-row') === id
  );
  return row?.querySelector<HTMLElement>('button.row-main, .tile') ?? null;
}
