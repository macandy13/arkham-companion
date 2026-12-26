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
