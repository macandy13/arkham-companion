import { expect, test } from '../fixtures/test';
import {
  childrenOfBloodInterludeDueEvents,
  fakeSeeker,
  interludeDueEvents,
  openStoredCampaign,
  rolandBanks,
} from '../fixtures/saved_campaigns';

// The interlude dialog (coding guidelines §3): the E2E build's test campaign after The Gathering,
// and Children of Blood's Friends in Low Places after New Horizons.

test('the decision of an interlude', async ({ page }) => {
  await openStoredCampaign(page, 'Interlude – Roland and Fake Seeker', (id) =>
    interludeDueEvents(id, [rolandBanks, fakeSeeker]),
  );
  await page.getByRole('button', { name: 'Read the interlude A Sleepless Night' }).click();

  const dialog = page.getByRole('dialog', { name: 'A Sleepless Night' });
  await expect(
    dialog.getByRole('group', { name: 'How do the investigators spend the night?' }),
  ).toBeVisible();
});

test("Friends in Low Places, Children of Blood's interlude: what the lead tells Charlie Kane", async ({
  page,
}) => {
  await openStoredCampaign(page, 'Children of Blood – Roland and Fake Seeker', (id) =>
    childrenOfBloodInterludeDueEvents(id, [rolandBanks, fakeSeeker]),
  );
  await page.getByRole('button', { name: 'Read the interlude Friends in Low Places' }).click();

  const dialog = page.getByRole('dialog', { name: 'Friends in Low Places' });
  await expect(
    dialog.getByRole('group', { name: 'The lead investigator decides what to tell Charlie Kane.' }),
  ).toBeVisible();
});
