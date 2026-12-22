import type { Locator, Page } from '@playwright/test';

/**
 * Drags `piece` (a pawn, an enemy, a token off a count) with the mouse to the middle of `target`,
 * in steps, as a player's finger would. A piece that just moved still glides to its place
 * (`useGlides`), so the drag waits until it has arrived and grabs it there. A location's tile is
 * aimed at by its outline (its first `rect`): the box of its group takes in the whole card scan
 * its art window crops, which reaches far below a landscape tile.
 */
export async function dragTo(page: Page, piece: Locator, target: Locator): Promise<void> {
  await piece.evaluate((element) =>
    Promise.all(element.getAnimations().map((animation) => animation.finished)),
  );
  const from = await piece.boundingBox();
  const outline = target.locator(':scope > rect').first();
  const to = await ((await outline.count()) > 0 ? outline : target).boundingBox();
  if (!from || !to) throw new Error('the piece or its target is not on screen');
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 10 });
  await page.mouse.up();
}
