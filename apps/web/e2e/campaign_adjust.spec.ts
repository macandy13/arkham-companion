import { expect, test } from './fixtures/test';
import { startCampaign } from './fixtures/wizard';

// Journey: between scenarios the players bring an investigator's column of the campaign log in
// line with the table: the XP a card gave and they spent on an upgrade, and a mental trauma; the
// column shows it, and Undo takes it back out.
test('adjust an investigator on the campaign log page', async ({ page }) => {
  await test.step('Start a campaign with Fake Seeker alone and read its log', async () => {
    await startCampaign(page, 'Fake Seeker');
    await page.goto('/#/');
    await page.getByRole('button', { name: /^More for / }).click();
    await page.getByRole('button', { name: 'Read the log' }).click();
  });

  const dialog = page.getByRole('dialog', { name: 'Fake Seeker' });
  await test.step('Adjust Fake Seeker: 3 XP earned, 2 of them spent, 1 mental trauma', async () => {
    await page.getByRole('button', { name: 'Adjust Fake Seeker' }).click();
    const raise = (label: string) =>
      dialog
        .getByRole('region', { name: label })
        .getByRole('button', { name: /^Raise/ })
        .click();
    for (let i = 0; i < 3; i++) await raise('Experience earned');
    for (let i = 0; i < 2; i++) await raise('Experience spent');
    await raise('Mental trauma');
    await dialog.getByRole('button', { name: 'Done' }).click();
    await expect(dialog).toBeHidden();
  });

  const column = page.getByRole('region', { name: 'Investigators' }).getByRole('listitem').first();
  await test.step('The column shows 1 unspent XP of 3 earned and the trauma', async () => {
    await expect(column).toContainText('3 earned, 2 spent');
    await expect(column.getByRole('img', { name: '1 trauma' })).toHaveCount(1);
  });

  await test.step('Undo takes the changes back out of the log', async () => {
    await page
      .getByRole('status', { name: 'Written into the log' })
      .getByRole('button', { name: 'Undo' })
      .click();
    await expect(column).toContainText('0 earned, 0 spent');
  });
});

// Journey: between scenarios a card tells the players to record a line in the campaign log, and
// they keep a tally of their own; they write both under the campaign notes, count the tally up,
// write a cultist who got away into that sheet and strike the line out again.
test('write, count and strike out notes on the campaign log page', async ({ page }) => {
  await test.step('Start a campaign with Fake Seeker alone and read its log', async () => {
    await startCampaign(page, 'Fake Seeker');
    await page.goto('/#/');
    await page.getByRole('button', { name: /^More for / }).click();
    await page.getByRole('button', { name: 'Read the log' }).click();
  });

  const notes = page.getByRole('region', { name: 'Campaign Notes' });
  const entry = notes.getByRole('textbox', { name: 'New entry' });
  await test.step('Write the line "We found the key" and start the tally "Doubt"', async () => {
    await entry.fill('We found the key');
    await notes.getByRole('button', { name: 'Write' }).click();
    await expect(notes.getByRole('listitem')).toHaveText(['We found the key']);
    await entry.fill('Doubt');
    await notes.getByRole('button', { name: 'Tally' }).click();
    await expect(notes.getByRole('listitem').last()).toContainText('Doubt: 1');
  });

  await test.step('Count Doubt up to 2', async () => {
    await notes.getByRole('button', { name: 'Raise Doubt by 1' }).click();
    await expect(notes.getByRole('listitem').last()).toContainText('Doubt: 2');
  });

  await test.step('Write "Herman Collins" under Cultists Who Got Away', async () => {
    await notes.getByRole('combobox', { name: 'Write in' }).selectOption('Cultists Who Got Away');
    await entry.fill('Herman Collins');
    await notes.getByRole('button', { name: 'Write' }).click();
    await expect(page.getByRole('region', { name: 'Cultists Who Got Away' })).toContainText(
      'Herman Collins',
    );
    await notes.getByRole('combobox', { name: 'Write in' }).selectOption('Campaign Notes');
  });

  await test.step('Strike out the line again', async () => {
    await notes.getByRole('button', { name: 'Strike out “We found the key”' }).click();
    await expect(notes).not.toContainText('We found the key');
  });
});
