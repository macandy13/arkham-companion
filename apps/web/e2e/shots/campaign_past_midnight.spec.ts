import { expect, SAME_ON_A_PHONE, test } from '../fixtures/test';
import { openStoredCampaign, pastMidnightEvents, rolandBanks } from '../fixtures/saved_campaigns';

// The Devourer Below after The Midnight Masks ended past midnight (coding guidelines §3): the
// setup preview names the discard the players do by hand, and the game asks for it at the table
// as it starts, after the opening hands.

test('the by-hand discard of a game set up past midnight', async ({ page, isMobile }) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  await openStoredCampaign(page, 'Zealot – past midnight', (id) =>
    pastMidnightEvents(id, [rolandBanks]),
  );
  await page.getByRole('button', { name: 'Set up The Devourer Below' }).click();
  const preview = page.getByRole('dialog', { name: 'Set up The Devourer Below' });
  await expect(preview).toContainText('It was past midnight.');
  await expect(preview).toContainText(
    'Each player discards 2 random cards from their opening hand.',
  );
  await preview.getByRole('button', { name: 'Start game' }).click();
  // The opening hands come first: the discard is from them.
  const atTheTable = page.getByRole('dialog', { name: 'At the table' });
  await atTheTable
    .filter({ has: page.getByRole('group', { name: 'Roland Banks' }) })
    .getByRole('button', { name: 'Done' })
    .click();

  await expect(
    atTheTable.getByRole('checkbox', {
      name: 'Each player discards 2 random cards from their opening hand.',
    }),
  ).toBeVisible();
});
