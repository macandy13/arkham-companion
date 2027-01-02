import { expect, test, waitUntilSettled } from './fixtures/test';
import {
  midnightMasksForTwoExport,
  pilesFilledExport,
  resumeImportedGame,
} from './fixtures/saved_games';

// The landscape tablets the play screen is laid out for (M3.9): the larger one the other specs run
// on (playwright.config.ts) and the smaller one, where the room runs out first.
const tablets = [
  { width: 1180, height: 820 },
  { width: 1024, height: 768 },
];

for (const viewport of tablets) {
  test(`the play screen fits a ${viewport.width} × ${viewport.height} tablet`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await resumeImportedGame(page, 'Piles filled', pilesFilledExport('Piles filled'));

    const victory = page.getByRole('button', { name: 'Victory display, 2 victory points' });
    const agenda = page.getByRole('region', { name: 'Agenda' });
    await expect(victory).toBeVisible();
    const victoryBox = await victory.boundingBox();
    const agendaBox = await agenda.boundingBox();
    // The header's places stay in one row, so the map keeps the height a second row would take.
    expect(victoryBox!.y).toBeLessThan(agendaBox!.y + agendaBox!.height);
    const widths = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(widths.scrollWidth).toBe(widths.clientWidth);
  });
}

// Journey: two investigators share the foot of the table. Only Roland, whose turn it is, has his
// panel there; the players zoom into Arkham, which runs on dimmed under the header and the
// controls, drag it from a gap between them, and tap the Fake Seeker's portrait to see their numbers.
test('look at the other investigator over a map that runs on under the header and the controls', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'a phone swipes between the panels');
  await resumeImportedGame(page, 'Two in Arkham', midnightMasksForTwoExport('Two in Arkham'));
  const investigators = page.getByRole('region', { name: 'Investigators' });
  const roland = investigators.getByRole('region', { name: 'Roland Banks' });
  const seeker = investigators.getByRole('region', { name: 'Fake Seeker' });
  const southside = page.getByRole('figure', { name: 'Arkham' }).locator('[data-location]').last();
  const northside = page.getByRole('figure', { name: 'Arkham' }).locator('[data-location]').first();

  await test.step('Only Roland Banks, whose turn it is, has his panel at the foot', async () => {
    await expect(roland).toBeVisible();
    await expect(seeker).toHaveCount(0);
  });

  await test.step('Zoomed in, the map runs on under the panel', async () => {
    // Each zoom and the drag below come to rest first, so every run ends on the same stretch of map.
    await page.getByRole('button', { name: 'Zoom in' }).click();
    await waitUntilSettled(page);
    await page.getByRole('button', { name: 'Zoom in' }).click();
    await waitUntilSettled(page);
    const panelTop = (await roland.boundingBox())!.y;
    await expect
      .poll(async () => {
        const tile = (await southside.boundingBox())!;
        return tile.y + tile.height > panelTop;
      })
      .toBe(true);
  });

  await test.step('A drag from the gap between the panel and the turn dock moves the map', async () => {
    const before = (await southside.boundingBox())!.y;
    const panel = (await roland.boundingBox())!;
    const gap = { x: panel.x + panel.width + 40, y: panel.y + panel.height / 2 };
    await page.mouse.move(gap.x, gap.y);
    await page.mouse.down();
    await page.mouse.move(gap.x, gap.y - 80, { steps: 5 });
    // A finger that rests before it lifts, or the map glides on by as much as the last step was fast.
    await waitUntilSettled(page);
    await page.mouse.move(gap.x, gap.y - 81);
    await page.mouse.up();
    await expect.poll(async () => (await southside.boundingBox())!.y).toBeLessThan(before - 40);
  });

  await test.step('Dragged down from a gap in the status row, the map runs on under the header', async () => {
    const before = (await northside.boundingBox())!.y;
    const round = (await page.getByRole('heading', { name: 'Round 1' }).boundingBox())!;
    const gap = { x: round.x + round.width + 40, y: round.y + round.height / 2 };
    await page.mouse.move(gap.x, gap.y);
    await page.mouse.down();
    await page.mouse.move(gap.x, gap.y + 30, { steps: 5 });
    await waitUntilSettled(page);
    await page.mouse.move(gap.x, gap.y + 31);
    await page.mouse.up();
    await expect.poll(async () => (await northside.boundingBox())!.y).toBeGreaterThan(before + 15);
    expect((await northside.boundingBox())!.y).toBeLessThan(round.y);
  });

  await test.step('A tap on the Fake Seeker’s portrait brings their panel up', async () => {
    await investigators.getByRole('button', { name: 'Show Fake Seeker' }).click();
    await expect(seeker).toBeVisible();
    await expect(roland).toHaveCount(0);
  });
});

// Journey: the players like the investigator beside the map rather than under it. They pick "On the
// right" in Settings, opened from the game's menu, and come back to the panel and the turn dock in a
// column at the table's right, though Arkham's map would leave them the foot.
test('move the investigators from the foot of the table to its right in Settings', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'a phone has a layout of its own');
  await resumeImportedGame(page, 'Two in Arkham', midnightMasksForTwoExport('Two in Arkham'));
  const map = page.getByRole('figure', { name: 'Arkham' });
  const roland = page
    .getByRole('region', { name: 'Investigators' })
    .getByRole('region', { name: 'Roland Banks', exact: true });

  await test.step('Roland Banks stands under the map', async () => {
    const mapBox = (await map.boundingBox())!;
    expect((await roland.boundingBox())!.y).toBeGreaterThan(mapBox.y + mapBox.height / 2);
  });

  await test.step('Pick "On the right" in Settings and go back to the game', async () => {
    await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('link', { name: 'Settings' }).click();
    await page
      .getByRole('group', { name: 'Investigators' })
      .getByRole('radio', { name: 'On the right' })
      .check();
    await page.getByRole('link', { name: 'Back' }).click();
  });

  await test.step('Roland Banks stands right of the map', async () => {
    await expect(roland).toBeVisible();
    const mapBox = (await map.boundingBox())!;
    expect((await roland.boundingBox())!.x).toBeGreaterThan(mapBox.x + mapBox.width / 2);
  });
});
