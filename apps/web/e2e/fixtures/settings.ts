import type { Page } from '@playwright/test';
import {
  DEFAULT_SETTINGS,
  type InvestigatorPlace,
  SETTINGS_STORAGE_KEY,
  type Settings,
} from '../../src/settings/settings';

/** Stores the default settings with `changes` before the page loads, as if set in Settings. */
async function storeSettings(page: Page, changes: Partial<Settings>): Promise<void> {
  const stored = JSON.stringify({ ...DEFAULT_SETTINGS, ...changes });
  await page.addInitScript(
    ({ key, value }) => {
      localStorage.setItem(key, value);
    },
    { key: SETTINGS_STORAGE_KEY, value: stored },
  );
}

/**
 * Stores the default settings with `packCodes` as the player's collection before the page
 * loads, as if they had ticked those packs in Settings. A picture of the wizard's first step
 * owns only finished campaigns' packs, so a scenario or campaign added later, which the wizard
 * would offer too, leaves the picture alone.
 */
export async function ownPacks(page: Page, packCodes: readonly string[]): Promise<void> {
  await storeSettings(page, { ownedPacks: packCodes });
}

/**
 * Stores the default settings with story text shown from the official guide (`Settings.storyText`)
 * before the page loads, as if the players had turned it on in Settings.
 */
export async function showStoryText(page: Page): Promise<void> {
  await storeSettings(page, { storyText: 'guide' });
}

/**
 * Stores the default settings with the investigators kept at `place` on a screen held sideways
 * (`Settings.investigatorPlace`) before the page loads, as if the players had picked it in Settings.
 */
export async function placeInvestigators(page: Page, place: InvestigatorPlace): Promise<void> {
  await storeSettings(page, { investigatorPlace: place });
}

/**
 * Stores the default settings with what the game did and refusals told on pages rather than
 * pinned to the table as notes (`Settings.changesShown`) before the page loads, as if the players
 * had picked "Show as page" in Settings.
 */
export async function showChangesAsPages(page: Page): Promise<void> {
  await storeSettings(page, { changesShown: 'page' });
}
