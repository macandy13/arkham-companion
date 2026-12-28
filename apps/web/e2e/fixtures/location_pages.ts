import type { Page } from '@playwright/test';
import { expect } from './test';

/**
 * Reads the step dialog's page for `location`, which the step put into play or revealed (MO.7),
 * and turns on with `close`: Continue to the step's next page, Done on its last.
 */
export async function readNewLocation(
  page: Page,
  location: string,
  close: 'Continue' | 'Done' = 'Done',
): Promise<void> {
  const locationPage = page.getByRole('dialog', { name: location });
  await expect(locationPage.locator('hgroup > p')).toHaveText(/ · (revealed|put into play)$/);
  await locationPage.getByRole('button', { name: close }).click();
}
