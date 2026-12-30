import { expect, SAME_ON_A_PHONE, test } from '../fixtures/test';

// Situations on the settings screen, each photographed as it ends; corner cases are in
// `e2e/states/` (coding guidelines §3).

test('the settings with nothing owned yet', async ({ page, pictureOf, isMobile }) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  await page.goto('/#/settings');

  const nothingOwned = page.getByRole('link', { name: /campaign/ }).getByText('Nothing ticked yet');
  await expect(nothingOwned).toBeVisible();
  // Not the campaign count beside it, so a campaign added later changes no picture.
  pictureOf(nothingOwned);
});

test('the collection, the Core Set ticked', async ({ page, pictureOf, isMobile }) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  await page.goto('/#/settings/collection');

  await page.getByRole('checkbox', { name: 'Core Set', exact: true }).check();

  await expect(page.getByRole('group', { name: 'Night of the Zealot' })).toContainText('Core Set');
  // Only the first two campaigns' packs, so a campaign added later changes no picture.
  pictureOf(page.getByRole('group', { name: /^(Night of the Zealot|Brethren of Ash)$/ }));
});

test('the screen kept on while nobody touches it', async ({ page, pictureOf, isMobile }) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  await page.goto('/#/settings');

  const screenRow = page.getByRole('region', { name: 'Screen' });
  await expect(screenRow.getByRole('radio', { name: 'Stays on' })).toBeChecked();
  await screenRow.scrollIntoViewIfNeeded();
  pictureOf(screenRow);
});
