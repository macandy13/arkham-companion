import { expect, type Page } from '@playwright/test';

/**
 * Runs the quick-game wizard from the `/new` landing page, seating the named investigators of the
 * invented catalog in order, and ends on the game route. Flows that only need "a started game"
 * use it; the wizard's own journey is spelled out step by step in `new_game.spec.ts`.
 */
export async function startQuickGame(
  page: Page,
  investigators: readonly string[] = ['Fake Seeker'],
): Promise<void> {
  await page.getByRole('link', { name: 'One scenario', exact: true }).first().click();
  await seatQuickGame(page, investigators);
}

/**
 * Runs the wizard from its first step (where the home screen's "One scenario" leads, or New
 * campaign), seating the named investigators of the invented catalog in order, and ends on the
 * game route with the opening hands drawn: the game opens asking for them at the table, and Done
 * puts that dialog away. Both wizards take the same steps: past the scenario or campaign, past the
 * setup.
 */
export async function seatQuickGame(page: Page, investigators: readonly string[]): Promise<void> {
  // Past the scenario, then past the setup.
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  for (const name of investigators) {
    await page.getByRole('list', { name: 'Investigators' }).getByRole('button', { name }).click();
    await page.getByRole('button', { name: 'Select', exact: true }).click();
  }
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(page).toHaveURL(/#\/game\/.+/);
  await page
    .getByRole('dialog', { name: 'At the table' })
    .getByRole('button', { name: 'Done' })
    .click();
}

/**
 * Starts a campaign from the `/new` landing page with the wizard's defaults (Night of the Zealot,
 * Standard) and `investigator` of the invented catalog alone, and ends on its first game's route.
 * Flows that only need "a started campaign" use it; the campaign wizard's own journey is spelled
 * out in `new_game.spec.ts`.
 */
export async function startCampaign(page: Page, investigator: string): Promise<void> {
  await page.goto('/#/new');
  await page.getByRole('link', { name: 'New campaign' }).click();
  await seatQuickGame(page, [investigator]);
}
