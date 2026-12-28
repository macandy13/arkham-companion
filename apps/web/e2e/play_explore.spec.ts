import { expect, test } from './fixtures/test';
import { seatQuickGame } from './fixtures/wizard';

// Journey: in The Untamed Wilds, the Fake Seeker explores the jungle from the Expedition Camp –
// open the exploration deck from the header and explore for him; he resolves the Low on Supplies
// he finds first, losing 2 resources, passes the Snake Bite after it, then he finds the Path
// of Thorns, which waits in its own notice until the players put it on a free place below the
// camp, and he stands there, the path connected to the camp.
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

  await test.step('He finds Low on Supplies first and chooses to lose 2 resources', async () => {
    await page
      .getByRole('dialog', { name: 'Revelation of Low on Supplies' })
      .getByRole('button', { name: 'Resolve' })
      .click();
    await page.getByRole('button', { name: 'Each investigator loses 2 resources' }).click();
    await page
      .getByRole('dialog', { name: 'What the game did' })
      .getByRole('button', { name: 'Done' })
      .click();
  });

  await test.step('He explores again', async () => {
    await page.getByRole('button', { name: '9 cards left in the Exploration deck' }).click();
    await page
      .getByRole('dialog', { name: 'Exploration deck' })
      .getByRole('button', { name: 'Explore for Fake Seeker' })
      .click();
  });

  await test.step('then Snake Bite: he passes its agility test, and explores a third time', async () => {
    await page
      .getByRole('dialog', { name: 'Revelation of Snake Bite' })
      .getByRole('button', { name: 'Resolve' })
      .click();
    const snakeBite = page.getByRole('dialog', { name: 'Test for Snake Bite' });
    await snakeBite.getByRole('radio', { name: 'Passed' }).check();
    await snakeBite.getByRole('button', { name: 'Done' }).click();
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

// Journey: in The Untamed Wilds, the Fake Seeker explores in his own turn – the exploration deck's
// Explore is the agenda's Explore action, so it costs him one of his three actions.
test('explore in his turn for one of his actions', { tag: '@flow' }, async ({ page }) => {
  await test.step('Start The Untamed Wilds with the Fake Seeker and start his turn', async () => {
    await page.goto('/#/new');
    await page.getByRole('link', { name: 'One scenario', exact: true }).click();
    await page.getByRole('radio', { name: 'The Untamed Wilds', exact: true }).check();
    await seatQuickGame(page, ['Fake Seeker']);
    await page.getByRole('button', { name: 'Next' }).click();
    await page
      .getByRole('region', { name: 'Next turn' })
      .getByRole('button', { name: /^Start turn · / })
      .click();
    await expect(page.getByRole('list', { name: '3 actions left' })).toBeVisible();
  });

  await test.step('Explore for him from the exploration deck: two actions are left', async () => {
    await page.getByRole('button', { name: '10 cards left in the Exploration deck' }).click();
    await page
      .getByRole('dialog', { name: 'Exploration deck' })
      .getByRole('button', { name: 'Explore for Fake Seeker' })
      .click();
    await expect(page.getByRole('list', { name: '2 actions left' })).toBeVisible();
  });
});
