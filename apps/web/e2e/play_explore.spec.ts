import { expect, test } from './fixtures/test';
import { seatQuickGame } from './fixtures/wizard';

// Journey: in The Untamed Wilds, the Fake Seeker explores the jungle from the Expedition Camp –
// open the exploration deck from the header and explore for him; the two treacheries he finds
// first are done by hand (the first attached to the camp from its page, which lowers for the map pick), then he finds the Path of Thorns, which waits in its own notice until the
// players put it on a free place below the camp, and he stands there, the path connected to the camp.
test('explore the jungle from the Expedition Camp', { tag: '@flow' }, async ({ page }) => {
  await test.step('Start The Untamed Wilds with the Fake Seeker', async () => {
    await page.goto('/#/new');
    await page.getByRole('link', { name: 'One scenario', exact: true }).click();
    await page.getByRole('radio', { name: 'The Untamed Wilds', exact: true }).check();
    await seatQuickGame(page, ['Fake Seeker']);
  });

  await test.step('Open the exploration deck from the header and explore', async () => {
    await page.getByRole('button', { name: '10 cards left in the Exploration deck' }).click();
    await page
      .getByRole('dialog', { name: 'Exploration deck' })
      .getByRole('button', { name: 'Explore for Fake Seeker' })
      .click();
  });

  await test.step('He finds Low on Supplies first: Attach lowers its page for the map pick', async () => {
    const byHand = page.getByRole('dialog', { name: 'Do Low on Supplies by hand' });
    await byHand.getByRole('button', { name: 'Attach to a location' }).click();
    await expect(page.getByRole('status', { name: 'Choose a location to attach to' })).toHaveText(
      /Tap the location Low on Supplies is attached to/,
    );
    await expect(byHand).toHaveAttribute('data-lowered', 'true');
  });

  await test.step('Tap the Expedition Camp: the card lies on it, the page rises for Done', async () => {
    const camp = page.getByRole('group', { name: 'Expedition Camp' });
    await camp.click();
    await expect(camp.getByText('Low on Supplies')).toBeVisible();
    const byHand = page.getByRole('dialog', { name: 'Do Low on Supplies by hand' });
    await expect(byHand).not.toHaveAttribute('data-lowered');
    await byHand.getByRole('button', { name: 'Done' }).click();
  });

  await test.step('He explores again', async () => {
    await page.getByRole('button', { name: '9 cards left in the Exploration deck' }).click();
    await page
      .getByRole('dialog', { name: 'Exploration deck' })
      .getByRole('button', { name: 'Explore for Fake Seeker' })
      .click();
  });

  await test.step('then Snake Bite, done by hand too, and explores a third time', async () => {
    await page
      .getByRole('dialog', { name: 'Do Snake Bite by hand' })
      .getByRole('button', { name: 'Done' })
      .click();
    await page.getByRole('button', { name: '8 cards left in the Exploration deck' }).click();
    await page
      .getByRole('dialog', { name: 'Exploration deck' })
      .getByRole('button', { name: 'Explore for Fake Seeker' })
      .click();
  });

  await test.step('He finds the Path of Thorns: put it into play from its notice', async () => {
    const found = page.getByRole('status', { name: 'Location found' });
    await expect(found).toHaveText(
      /Fake Seeker found Path of Thorns: put it into play on the map, then Fake Seeker moves there/,
    );
    await found.getByRole('button', { name: 'Put into play' }).click();
    await expect(page.getByRole('status', { name: 'Choose a place on the map' })).toHaveText(
      /Tap the free place where Path of Thorns goes/,
    );
  });

  await test.step('Tap the free place below the camp: the Fake Seeker stands on the path', async () => {
    await page.getByRole('button', { name: 'Free place below Expedition Camp' }).click();
    const path = page.getByRole('group', { name: 'Path of Thorns' });
    await expect(path.getByRole('img', { name: 'Fake Seeker, lead investigator' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Expedition Camp – Path of Thorns' })).toHaveCount(
      1,
    );
    await expect(page.getByRole('status', { name: 'Location found' })).toHaveCount(0);
  });
});
