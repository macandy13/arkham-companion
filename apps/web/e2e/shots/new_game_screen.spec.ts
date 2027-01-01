import { ownPacks } from '../fixtures/settings';
import { expect, test } from '../fixtures/test';

// Situations in the new game wizard, each photographed as it ends; corner cases are in
// `e2e/states/` (coding guidelines §3).

test("a new campaign's first step from a collection of finished campaigns: Night of the Zealot's cover with its key art, its Return to version, Brethren of Ash's, and Children of Blood without key art", async ({
  page,
}) => {
  // Only finished campaigns' packs, so a scenario or campaign added later changes no picture.
  await ownPacks(page, ['core', 'rtnotz', 'core_2026', 'cob']);
  await page.goto('/#/new');
  await page.getByRole('link', { name: 'New campaign' }).click();

  await expect(page.getByRole('radio', { name: 'Night of the Zealot', exact: true })).toBeChecked();
  for (const name of ['Return to the Night of the Zealot', 'Brethren of Ash', 'Children of Blood'])
    await expect(page.getByRole('radio', { name })).toBeVisible();
  await expect(page.getByRole('radio')).toHaveCount(4);
});

test("a quick game's first step with Return to The Gathering after The Devourer Below", async ({
  page,
}) => {
  // Only finished campaigns' packs, so a scenario added later changes no picture.
  await ownPacks(page, ['core', 'rtnotz', 'core_2026', 'cob']);
  await page.goto('/#/new?mode=quick');

  const returnTo = page.getByRole('radio', { name: 'Return to The Gathering' });
  await returnTo.click();

  await expect(returnTo).toBeChecked();
  await expect(returnTo).toBeInViewport();
});

test('the setup step of New Horizons: the difficulty, then when the investigators search', async ({
  page,
}) => {
  await page.goto('/#/new?mode=quick');
  await page.getByRole('radio', { name: 'New Horizons' }).click();
  await page.getByRole('button', { name: 'Next' }).click();

  const searchTime = page.getByRole('group', {
    name: 'When do the investigators search the facility?',
  });
  await expect(searchTime.getByRole('radio', { name: 'During the day' })).toBeChecked();
  await searchTime.getByRole('radio', { name: 'After dark' }).check();

  await expect(searchTime.getByRole('radio', { name: 'After dark' })).toBeChecked();
});

test('the investigator picker with its filter menu open, a cycle picked by its name', async ({
  page,
}) => {
  await page.goto('/#/new');
  await page.getByRole('link', { name: 'One scenario', exact: true }).first().click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();

  await page.getByRole('button', { name: 'Filters' }).click();
  await page.getByRole('button', { name: 'Seeker', exact: true }).click();
  await page.getByLabel('Cycle').selectOption({ label: 'Core Set' });

  await expect(page.getByRole('list', { name: 'Investigators' })).toContainText('Fake Seeker');
});

test('the detail sheet of an investigator, with the traits and abilities their card prints', async ({
  page,
}) => {
  await page.goto('/#/new');
  await page.getByRole('link', { name: 'One scenario', exact: true }).first().click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();

  await page.getByRole('button', { name: /Roland Banks/ }).click();

  const sheet = page.getByRole('dialog', { name: 'Roland Banks' });
  await expect(sheet.getByRole('region', { name: 'Card text' })).toContainText('Invented. Traits.');
});

test('the summary of a quick game with two investigators', async ({ page }) => {
  await page.goto('/#/new');
  await page.getByRole('link', { name: 'One scenario', exact: true }).first().click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('radio', { name: 'Hard' }).check();
  await page.getByRole('button', { name: 'Next' }).click();
  const portraits = page.getByRole('list', { name: 'Investigators' });
  for (const name of ['Roland Banks', 'Fake Seeker']) {
    await portraits.getByRole('button', { name: new RegExp(name) }).click();
    await page.getByRole('button', { name: 'Select', exact: true }).click();
  }

  await page.getByRole('button', { name: 'Next' }).click();

  const summary = page.getByRole('region', { name: 'Summary' });
  await expect(summary).toContainText('Hard');
  // Roland's card has a picture, so his portrait shows; the Fake Seeker's has none: their initial.
  await expect(summary.locator('picture[data-picture="shown"]')).toHaveCount(1);
});

test('the summary of The Circle Undone: the team, and the missing person each member plays in the prologue', async ({
  page,
}) => {
  await page.goto('/#/new');
  await page.getByRole('link', { name: 'New campaign' }).click();
  await page.getByRole('radio', { name: 'The Circle Undone', exact: true }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  const portraits = page.getByRole('list', { name: 'Investigators' });
  for (const name of ['Roland Banks', 'Fake Seeker']) {
    await portraits.getByRole('button', { name: new RegExp(name) }).click();
    await page.getByRole('button', { name: 'Select', exact: true }).click();
  }
  await page.getByRole('button', { name: 'Next' }).click();

  await page
    .getByRole('group', { name: 'Fake Seeker' })
    .getByRole('radio', { name: 'Penny White' })
    .check();

  await expect(
    page.getByRole('group', { name: 'Fake Seeker' }).getByRole('radio', { name: 'Penny White' }),
  ).toBeChecked();
});
