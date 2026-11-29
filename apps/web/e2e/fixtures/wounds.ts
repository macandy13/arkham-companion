import type { Page } from '@playwright/test';
import { expect } from './test';

/**
 * Takes the damage and horror `card` deals, as asked, with nothing for assets: the dialog
 * "Damage and horror from <card>" starts at the full amounts, so Done places all of it
 * (entering the Attic, "take 1 horror").
 */
export async function takeTheWounds(page: Page, card: string): Promise<void> {
  const wounds = page.getByRole('dialog', { name: `Damage and horror from ${card}` });
  await wounds.getByRole('button', { name: 'Done' }).click();
  await expect(wounds).toBeHidden();
}
