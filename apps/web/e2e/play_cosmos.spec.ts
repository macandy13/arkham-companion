import { expect, test } from './fixtures/test';
import { readNewLocation } from './fixtures/location_pages';
import { blackThroneOnRolandsTurnExport, resumeImportedGame } from './fixtures/saved_games';

// Journey: in Before the Black Throne, Roland Banks spends his 2 clues on the act's action to draw
// two cards from the Cosmos. The tray shows both with their instructions and whether they can connect; he picks the
// Cosmic Gate, which connects next to any revealed location, so the dialog lowers and the free
// sides of the Cosmic Ingress light up on the map. A tap on the slot above puts the Gate there, and the act's page comes back.
test('draw from the Cosmos and connect the drawn location', async ({ page, pictureOf }) => {
  pictureOf(page.getByRole('region', { name: 'Map' }));
  const cosmos = page.getByRole('figure', { name: 'The Cosmos' });

  await test.step("Resume Before the Black Throne on Roland Banks' turn", async () => {
    await resumeImportedGame(
      page,
      'Into the Cosmos',
      blackThroneOnRolandsTurnExport('Into the Cosmos'),
    );
  });

  await test.step("Take the act's action and spend both clues", async () => {
    await page
      .getByRole('region', { name: 'Act' })
      .getByRole('button', { name: 'The Cosmos Beckons' })
      .click();
    await page
      .getByRole('dialog', { name: 'The Cosmos Beckons' })
      .getByRole('button', { name: 'Action · The Cosmos Beckons' })
      .click();
    await page.getByRole('button', { name: 'Raise the Count' }).click();
    await page.getByRole('button', { name: 'Done' }).click();
  });

  await test.step('The tray shows both drawn cards; pick the Cosmic Gate', async () => {
    const tray = page.getByRole('list', { name: 'Answers' });
    await expect(tray.getByRole('listitem')).toHaveCount(2);
    const gate = tray.getByRole('listitem').filter({ hasText: 'Cosmic Gate' });
    await expect(gate).toContainText('connect next to any revealed location');
    await expect(gate).toContainText('Can connect');
    await tray.getByRole('button', { name: /Cosmic Gate/ }).click();
  });

  await test.step('The free sides of the Cosmic Ingress light up; tap the slot above', async () => {
    await expect(cosmos.locator('[data-answer]')).toHaveCount(4);
    await cosmos.getByRole('button', { name: 'Above', exact: true }).click();
    await expect(cosmos.locator('[data-answer]')).toHaveCount(0);
    await expect(cosmos.getByRole('group', { name: 'Cosmic Gate', exact: true })).toBeVisible();
  });

  await test.step("Read the Gate's page, then close the act's page, back after the action", async () => {
    await readNewLocation(page, 'Cosmic Gate');
    const act = page.getByRole('dialog', { name: 'The Cosmos Beckons' });
    await act.getByRole('button', { name: 'Close' }).click();
    await expect(act).toBeHidden();
  });
});
