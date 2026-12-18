import { expect, test } from '../fixtures/test';
import { openStoredCampaign, pastMidnightEvents, rolandBanks } from '../fixtures/saved_campaigns';

// The Devourer Below after The Midnight Masks ended past midnight (coding guidelines §3): the
// setup preview names the discard the players do by hand, and the game asks for it as it starts.

test('the by-hand discard of a game set up past midnight', async ({ page }) => {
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

  const asked = page.getByRole('dialog', {
    name: 'Each player discards 2 random cards from their opening hand.',
  });
  await expect(asked.getByRole('button', { name: /Done at the table/ })).toBeVisible();
});
