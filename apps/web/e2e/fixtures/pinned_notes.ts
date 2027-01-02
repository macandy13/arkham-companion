import { expect, type Page } from '@playwright/test';

/**
 * Reads the notes pinned to the table under `kicker` ("Round 2, Mythos", "Not possible") and
 * moves on, as a player tapping the table does (MT.4): the notes close at a tap anywhere off them, and whatever
 * waited for them (the question that followed the mythos phase's doom) comes next. Each tap moves
 * on by one wave, so it taps until the last wave is gone. `text`, when given, is a line one of the
 * first wave's notes must show.
 */
export async function readPinnedNotes(
  page: Page,
  kicker: RegExp,
  text?: string | RegExp,
): Promise<void> {
  const notes = page.getByRole('complementary', { name: kicker });
  await expect(
    text === undefined ? notes.first() : notes.getByRole('button', { name: text }),
  ).toBeVisible();
  await expect(async () => {
    if ((await notes.count()) > 0) await page.locator('body').dispatchEvent('pointerdown');
    await expect(notes).toHaveCount(0, { timeout: 500 });
  }).toPass();
}
