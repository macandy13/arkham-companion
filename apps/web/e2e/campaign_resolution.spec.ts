import { expect, test } from './fixtures/test';
import { stepInvestigatorCounter } from './fixtures/counter_bubble';
import { startCampaign } from './fixtures/wizard';

// Journey: mid-game the players look the campaign log up from the menu and come back to the
// table; they record a line in the campaign log during a campaign's first game, which
// ends when its only investigator is driven out by horror; the players confirm the resolution the
// game reached, check what it writes into the campaign log (their line included) and write it,
// read it there, take it back with Undo and write it again. Back in the game they take its end
// back and end it again: the log has it already, so the game sends them to the log, where they set
// up the next scenario.
test('write a scenario resolution into the campaign log', async ({ page }) => {
  await test.step('Start a campaign with Fake Seeker alone', async () => {
    await startCampaign(page, 'Fake Seeker');
  });

  await test.step('The players look the campaign log up from the menu and return to the table', async () => {
    await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('link', { name: 'Campaign log' }).click();
    await expect(page).toHaveURL(/#\/campaign\/.+/);
    await expect(page.getByRole('region', { name: 'Scenarios' })).toContainText('The Gathering');
    await page.getByRole('banner').getByRole('link', { name: 'Back' }).click();
    await expect(page).toHaveURL(/#\/game\/.+/);
    await expect(page.getByRole('region', { name: 'Scenario' })).toBeVisible();
  });

  await test.step('The players record a line in the campaign log on the scenario card', async () => {
    await page
      .getByRole('region', { name: 'Scenario' })
      .getByRole('heading')
      .getByRole('button')
      .click();
    const card = page.getByRole('dialog', { name: /The Gathering/ });
    await card.getByRole('button', { name: 'Write a line in the campaign log' }).click();
    await page.getByLabel('Line', { exact: true }).fill('We found the key');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(card.getByRole('region', { name: 'Campaign log' })).toContainText(
      'We found the key',
    );
    await card.getByRole('button', { name: 'Close' }).click();
  });

  await test.step('Fake Seeker takes 8 horror, all their sanity', async () => {
    await stepInvestigatorCounter(page, 'Fake Seeker', 'sanity', 'Take horror', 8);
  });

  const dialog = page.locator('#resolution');
  await test.step('The game reached no resolution; the players confirm it', async () => {
    await expect(dialog.getByRole('heading', { name: 'The scenario is over' })).toBeVisible();
    await expect(dialog.getByRole('radio', { name: 'No resolution from the game' })).toBeChecked();
    await dialog.getByRole('button', { name: 'Next' }).click();
  });

  await test.step('The game proposes what "no resolution" writes into the log', async () => {
    await expect(dialog.getByRole('heading', { name: 'Into the campaign log' })).toBeVisible();
    await expect(dialog).toContainText('The Gathering · No resolution');
    await expect(dialog).toContainText('Your house is still standing.');
    await expect(dialog).toContainText('Fake Seeker suffers 1 mental trauma');
    await expect(dialog).toContainText('We found the key');
  });

  await test.step('Write it into the log and read it there', async () => {
    await dialog.getByRole('button', { name: 'Write into the log' }).click();
    await expect(page).toHaveURL(/#\/campaign\/.+/);
    await expect(page.getByRole('region', { name: 'Scenarios' })).toContainText('no resolution');
    await expect(page.getByRole('region', { name: 'Campaign Notes' })).toContainText(
      'Your house is still standing.',
    );
    await expect(page.getByRole('region', { name: 'Campaign Notes' })).toContainText(
      'We found the key',
    );
  });

  const written = page.getByRole('status', { name: 'Written into the log' });
  await test.step('Undo takes it back out of the log', async () => {
    await written.getByRole('button', { name: 'Undo' }).click();
    await expect(written).toBeHidden();
    await expect(page.getByRole('region', { name: 'Scenarios' })).not.toContainText(
      'no resolution',
    );
  });

  await test.step('Back in the game, the resolution waits to be written again', async () => {
    await page.getByRole('link', { name: 'Continue The Gathering' }).click();
    await expect(dialog.getByRole('heading', { name: 'The scenario is over' })).toBeVisible();
    await dialog.getByRole('button', { name: 'Next' }).click();
    await dialog.getByRole('button', { name: 'Write into the log' }).click();
    await written.getByRole('button', { name: 'OK' }).click();
    await expect(written).toBeHidden();
    await expect(page.getByRole('region', { name: 'Scenarios' })).toContainText('no resolution');
  });

  await test.step('Played on after it was written, the game sends the players to the log', async () => {
    await page.goBack();
    const inLog = page.locator('#resolution');
    await expect(inLog).toContainText('resolution is already in the campaign log');
    await inLog.getByRole('button', { name: 'Not yet' }).click();
    await page.getByRole('button', { name: 'Undo' }).click();
    await stepInvestigatorCounter(page, 'Fake Seeker', 'sanity', 'Take horror', 1);
    await inLog.getByRole('button', { name: 'Open the campaign log' }).click();
    await expect(page).toHaveURL(/#\/campaign\/.+/);
    await expect(page.getByRole('region', { name: 'Scenarios' })).toContainText('no resolution');
  });

  await test.step('Set up The Midnight Masks from the log', async () => {
    await page.getByRole('button', { name: 'Set up The Midnight Masks' }).click();
    const preview = page.getByRole('dialog', { name: 'Set up The Midnight Masks' });
    await expect(preview.getByRole('region', { name: 'Deck upgrades' })).toContainText(
      /Fake Seeker: \d+ unspent experience/,
    );
    await preview.getByRole('button', { name: 'Start game' }).click();
    await expect(page).toHaveURL(/#\/game\/.+/);
    await expect(page.getByRole('heading', { name: 'The Midnight Masks' })).toBeVisible();
  });
});
