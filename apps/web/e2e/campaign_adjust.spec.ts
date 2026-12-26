import { expect, test } from './fixtures/test';
import { startCampaign } from './fixtures/wizard';

// Journey: between scenarios the players bring an investigator's column of the campaign log in
// line with the table, a counter at a time in the − / + bubble a tap on it opens, as on the board:
// the XP a card gave and they spent on an upgrade, then a mental trauma; the column shows it, and
// Undo takes the last step back out.
test("correct an investigator's column on the campaign log page", async ({ page }) => {
  await test.step('Start a campaign with Fake Seeker alone and read its log', async () => {
    await startCampaign(page, 'Fake Seeker');
    await page.goto('/#/');
    await page.getByRole('button', { name: /^More for / }).click();
    await page.getByRole('button', { name: 'Read the log' }).click();
  });

  const column = page.getByRole('region', { name: 'Investigators' }).getByRole('listitem').first();
  await test.step('Fake Seeker earns 3 XP and spends 2 of them in the experience bubble', async () => {
    await column.getByRole('button', { name: /^Fake Seeker · Experience/ }).click();
    const bubble = page.getByRole('complementary', { name: 'Fake Seeker · Experience' });
    for (let i = 0; i < 3; i++)
      await bubble.getByRole('button', { name: 'Raise Experience earned by 1' }).click();
    for (let i = 0; i < 2; i++)
      await bubble.getByRole('button', { name: 'Raise Experience spent by 1' }).click();
    await expect(column).toContainText('3 earned, 2 spent');
    await page.keyboard.press('Escape');
    await expect(bubble).toBeHidden();
  });

  await test.step('Fake Seeker takes 1 mental trauma in its bubble', async () => {
    await column.getByRole('button', { name: /^Fake Seeker · Mental trauma/ }).click();
    await page
      .getByRole('complementary', { name: 'Fake Seeker · Mental trauma' })
      .getByRole('button', { name: 'Raise Mental trauma by 1' })
      .click();
    await expect(column.getByRole('img', { name: '1 trauma' })).toHaveCount(1);
    await page.keyboard.press('Escape');
  });

  await test.step('Undo takes the mental trauma back out of the log', async () => {
    await page
      .getByRole('status', { name: 'Written into the log' })
      .getByRole('button', { name: 'Undo' })
      .click();
    await expect(column.getByRole('img', { name: '1 trauma' })).toHaveCount(0);
    await expect(column).toContainText('3 earned, 2 spent');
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
    await expect(notes.getByRole('button', { name: 'Doubt: 1, change' })).toBeVisible();
  });

  await test.step('Count Doubt up to 2 in the bubble its count opens', async () => {
    await notes.getByRole('button', { name: 'Doubt: 1, change' }).click();
    await page
      .getByRole('complementary', { name: 'Doubt' })
      .getByRole('button', { name: 'Raise Doubt by 1' })
      .click();
    await expect(notes.getByRole('button', { name: 'Doubt: 2, change' })).toBeVisible();
    await page.keyboard.press('Escape');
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
