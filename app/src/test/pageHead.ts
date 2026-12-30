/* The page head from 761 px: its «Ещё», which holds the pin. */
import { screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';

/** Returns «Ещё» of the page head. */
export function headMore(): HTMLElement {
  return within(document.querySelector<HTMLElement>('.page-head') as HTMLElement).getByRole(
    'button',
    { name: 'Ещё' }
  );
}

/** Opens «Ещё» of the page head and returns its pin item. */
export async function pinItem(name = 'Открывать при запуске'): Promise<HTMLElement> {
  await userEvent.click(headMore());
  return screen.getByRole('menuitem', { name });
}
