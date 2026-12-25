import type { Page } from '@playwright/test';
import { DEFAULT_SETTINGS, SETTINGS_STORAGE_KEY } from '../../src/settings/settings';

/**
 * Stores the default settings with `packCodes` as the player's collection before the page
 * loads, as if they had ticked those packs in Settings. A picture of the wizard's first step
 * owns only finished campaigns' packs, so a scenario or campaign added later, which the wizard
 * would offer too, leaves the picture alone.
 */
export async function ownPacks(page: Page, packCodes: readonly string[]): Promise<void> {
  const stored = JSON.stringify({ ...DEFAULT_SETTINGS, ownedPacks: packCodes });
  await page.addInitScript(
    ({ key, value }) => {
      localStorage.setItem(key, value);
    },
    { key: SETTINGS_STORAGE_KEY, value: stored },
  );
}
