import { expect, test } from './fixtures/test';
import { headerSlots } from './fixtures/game_regions';
import { dragTo } from './fixtures/drag';
import { readNewLocation } from './fixtures/location_pages';
import {
  naomiInPlayExport,
  resumeImportedGame,
  studyCluesTakenExport,
  twoGhoulPriestsExport,
} from './fixtures/saved_games';

// Journey: The Barrier asks for its clues only as the round ends, from the investigators in the
// Hallway – in a game whose setup put two Ghoul Priests aside, so the act's reverse side cannot
// tell which one spawns and asks the players to do it by hand.
test('advance the act at the end of the round', async ({ page, pictureOf }) => {
  pictureOf(headerSlots(page));
  const act = page.getByRole('region', { name: 'Act' });

  await test.step('Import a game at act 2 with two Ghoul Priests set aside', async () => {
    await resumeImportedGame(page, 'Two Ghoul Priests', twoGhoulPriestsExport('Two Ghoul Priests'));
  });

  await test.step('Read the 3 clues Roland Banks holds in the Hallway on The Barrier, which has no Advance button', async () => {
    await expect(act.getByText('The Barrier')).toBeVisible();
    await expect(act.getByRole('img', { name: 'Clues 3 / 3' })).toBeVisible();
    await expect(act.getByRole('button', { name: 'Advance', exact: true })).toHaveCount(0);
  });

  await test.step('End the turn and play on through the enemy and upkeep phases', async () => {
    await page.getByRole('button', { name: 'End turn' }).click();
    await page.getByRole('button', { name: 'Next' }).click();
    await page.getByRole('button', { name: 'Next' }).click();
  });

  await test.step('As the round ends, spend the clues and advance', async () => {
    await page.getByRole('button', { name: 'Spend the clues and advance' }).click();
    await expect(act.getByText('What Have You Done?')).toBeVisible();
  });

  await test.step('Read what the upkeep and the act did, then the jobs at the table', async () => {
    const changes = page.getByRole('dialog', { name: 'What the game did' });
    await expect(
      changes.getByRole('checkbox', { name: /Roland Banks gains 1 resource \(upkeep phase\)/ }),
    ).toBeChecked();
    await expect(
      changes.getByRole('checkbox', { name: /Lita Chantler spawns at Parlor \(The Barrier\)/ }),
    ).toBeChecked();
    await changes.getByRole('button', { name: 'Continue' }).click();
    const atTheTable = page.getByRole('dialog', { name: 'At the table' });
    await expect(atTheTable).toContainText('Draw 1 card');
    await expect(atTheTable).toContainText(
      'The Barrier: spawning the enemy was skipped, as the game does not hold exactly one copy of Ghoul Priest.',
    );
    await atTheTable.getByRole('button', { name: 'Continue' }).click();
    await readNewLocation(page, 'Parlor');
    await expect(page.getByRole('dialog')).toBeHidden();
  });
});

// Journey: advance act 1 by dragging one of Roland Banks' clues onto it, as its button would.
test('advance the act by dragging a clue onto it', async ({ page, pictureOf }) => {
  pictureOf(headerSlots(page));
  const act = page.getByRole('region', { name: 'Act' });

  await test.step("Import a game on Roland Banks' first turn, holding the 2 clues Trapped needs", async () => {
    await resumeImportedGame(page, 'Study clues', studyCluesTakenExport('Study clues'));
    await expect(act.getByRole('img', { name: 'Clues 2 / 2' })).toBeVisible();
  });

  await test.step("Drag a clue off Roland Banks' card onto Trapped", async () => {
    await dragTo(
      page,
      page.getByRole('region', { name: 'Roland Banks' }).locator('[data-drag="clues"]'),
      act,
    );
    await expect(act.getByText('The Barrier')).toBeVisible();
  });
});

// Journey: Roland Banks, the only investigator, ends the round's last turn holding the 2 clues
// Trapped needs. As clues advance an act only during a turn, End asks first: the players advance.
test('asked to advance the act as the last turn of the round ends', async ({ page }) => {
  const act = page.getByRole('region', { name: 'Act' });
  const question = page.getByRole('dialog', { name: 'Advance Trapped first?' });

  await test.step("Import a game on Roland Banks' first turn, holding the 2 clues Trapped needs", async () => {
    await resumeImportedGame(page, 'Last turn', studyCluesTakenExport('Last turn'));
    await expect(act.getByRole('img', { name: 'Clues 2 / 2' })).toBeVisible();
  });

  await test.step('End the turn: the app asks whether to advance Trapped first', async () => {
    await page.getByRole('button', { name: 'End turn' }).click();
    await expect(question).toContainText('The group holds the 2 clues it needs.');
  });

  await test.step('Advance: The Barrier is the act and the turn still runs', async () => {
    await question.getByRole('button', { name: 'Advance' }).click();
    await expect(act.getByText('The Barrier')).toBeVisible();
    await expect(page.getByRole('button', { name: 'End turn' })).toBeVisible();
  });
});

// Journey: Trapped advances in a game started in the app, so the players read its back first: the
// dialog shows the reverse side before the game runs any of it, Continue lets the game put its
// locations into play while Trapped stays the act, the players put a doom on the agenda by hand
// from the lowered dialog's board, and Done turns to The Barrier.
test('read the back of the act as it advances, then turn to the next act', async ({ page }) => {
  const act = page.getByRole('region', { name: 'Act' });
  const back = page.getByRole('dialog', { name: 'The act Trapped advances' });

  await test.step("Import a game on Roland Banks' first turn, holding the 2 clues Trapped needs", async () => {
    await resumeImportedGame(
      page,
      'Reverse side',
      studyCluesTakenExport('Reverse side', { readsReverseSides: true }),
    );
    await expect(act.getByRole('img', { name: 'Clues 2 / 2' })).toBeVisible();
  });

  await test.step('Advance Trapped: its back opens to read, the Hallway not in play yet', async () => {
    await act.getByRole('button', { name: 'Advance', exact: true }).click();
    await expect(back.getByRole('button', { name: 'Continue' })).toBeVisible();
    await expect(back.getByText('Each investigator lights a lantern.')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Map' }).getByText('Hallway')).toHaveCount(0);
  });

  await test.step('Continue: the game runs the back, Trapped still the act', async () => {
    await back.getByRole('button', { name: 'Continue' }).click();
    await expect(back.getByRole('button', { name: 'Keep this card' })).toBeVisible();
    await expect(back.getByRole('group', { name: 'Done by the app' })).toBeVisible();
    await expect(act.getByText('The Barrier')).toHaveCount(0);
  });

  await test.step('Lower its page and put a doom on the agenda by hand meanwhile', async () => {
    await back.getByRole('button', { name: 'Lower to reach the board' }).click();
    await page.getByRole('region', { name: 'Agenda' }).locator('[data-card="agenda"]').dblclick();
    const bubble = page.getByRole('complementary', { name: "What's Going On?!" });
    await bubble.getByRole('button', { name: 'Add doom' }).click();
    await expect(page.getByRole('img', { name: 'Doom 1 / 3' })).toBeVisible();
    await page.keyboard.press('Escape');
    await back.getByRole('button', { name: 'Raise the dialog' }).click();
  });

  await test.step('Done turns to The Barrier', async () => {
    await back.getByRole('button', { name: 'Done' }).click();
    await expect(back).toBeHidden();
    await expect(act.getByText('The Barrier')).toBeVisible();
    await expect(page.getByRole('img', { name: 'Doom 1 / 3' })).toBeVisible();
  });
});

// Journey: an objective the app leaves to the players. They advance Trapped by hand from its full
// card, then end the scenario from the menu with the resolution they reached at the table, and the
// resolution dialog opens on it as after any other ending.
test('advance the act by hand and end the scenario with a resolution', async ({ page }) => {
  const act = page.getByRole('region', { name: 'Act' });

  await test.step('Import a game on act 1, Trapped', async () => {
    await resumeImportedGame(page, 'By hand', studyCluesTakenExport('By hand'));
    await expect(act.getByText('Trapped')).toBeVisible();
  });

  await test.step('Advance Trapped by hand from its full card, confirming it', async () => {
    await act.getByRole('button', { name: 'Trapped' }).click();
    await page
      .getByRole('dialog', { name: 'Trapped' })
      .getByRole('button', { name: 'Advance Trapped by hand' })
      .click();
    const confirm = page.getByRole('alertdialog', { name: 'Advance Trapped by hand?' });
    await confirm.getByRole('button', { name: 'Advance' }).click();
    await expect(act.getByText('The Barrier')).toBeVisible();
  });

  await test.step('Read what the act did, then a page for each location it put into play', async () => {
    const changes = page.getByRole('dialog', { name: 'What the game did' });
    await expect(
      changes.getByRole('checkbox', { name: /Attic enters play \(Trapped\)/ }),
    ).toBeChecked();
    await changes.getByRole('button', { name: 'Continue' }).click();
    await readNewLocation(page, 'Hallway', 'Continue');
    await readNewLocation(page, 'Attic', 'Continue');
    await readNewLocation(page, 'Cellar', 'Continue');
    await readNewLocation(page, 'Parlor');
  });

  await test.step('End the scenario from the menu with Resolution 2', async () => {
    await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('button', { name: 'End the scenario' }).click();
    const end = page.getByRole('alertdialog', { name: 'End the scenario with which resolution?' });
    await end.getByRole('radio', { name: 'Resolution 2' }).check();
    await end.getByRole('button', { name: 'End the scenario' }).click();
  });

  await test.step('The resolution dialog opens on Resolution 2', async () => {
    const dialog = page.locator('#resolution');
    await expect(dialog.getByRole('heading', { name: 'The scenario is over' })).toBeVisible();
    await expect(dialog.getByRole('radio', { name: 'Resolution 2 from the game' })).toBeChecked();
  });
});

// Journey: a card names the act that comes next, and another sends the act deck back. The players
// advance Trapped straight to act 3 from its Advance pill's menu, then reset the deck to Trapped.
test('advance the act to a chosen act, then reset the act deck', async ({ page, pictureOf }) => {
  pictureOf(headerSlots(page));
  const act = page.getByRole('region', { name: 'Act' });

  await test.step('Import a game on act 1, Trapped', async () => {
    await resumeImportedGame(page, 'Advance to', studyCluesTakenExport('Advance to'));
    await expect(act.getByText('Trapped')).toBeVisible();
  });

  await test.step("Advance Trapped to What Have You Done? from its Advance pill's menu", async () => {
    await act.getByRole('button', { name: 'Trapped' }).click();
    const card = page.getByRole('dialog', { name: 'Trapped' });
    await card.getByRole('button', { name: 'Advance Trapped to…' }).click();
    await card.getByRole('button', { name: 'Advance to What Have You Done? (3a)' }).click();
    const confirm = page.getByRole('alertdialog', {
      name: 'Advance Trapped to What Have You Done? (3a)?',
    });
    await confirm.getByRole('button', { name: 'Advance' }).click();
    await expect(act.getByText('What Have You Done?')).toBeVisible();
    await page
      .getByRole('dialog', { name: 'What the game did' })
      .getByRole('button', { name: 'Continue' })
      .click();
    await readNewLocation(page, 'Hallway', 'Continue');
    await readNewLocation(page, 'Attic', 'Continue');
    await readNewLocation(page, 'Cellar', 'Continue');
    await readNewLocation(page, 'Parlor');
  });

  await test.step('Reset the act deck to Trapped', async () => {
    await act.getByRole('button', { name: 'What Have You Done?' }).click();
    const card = page.getByRole('dialog', { name: 'What Have You Done?' });
    await card.getByRole('button', { name: 'Advance What Have You Done? to…' }).click();
    await card.getByRole('button', { name: 'Reset the act deck to Trapped (1a)' }).click();
    const confirm = page.getByRole('alertdialog', { name: 'Reset the act deck to Trapped (1a)?' });
    await confirm.getByRole('button', { name: 'Reset' }).click();
    await expect(act.getByText('Trapped')).toBeVisible();
  });
});

// Journey: Smoke and Mirrors. Naomi O'Bannion's codex entry says she is interrogated, so the players
// put her beneath Augurs of Flame from her card, where she lies fanned at the act's corner.
test('put an interrogated suspect beneath the act', async ({ page }) => {
  const naomi = page.getByRole('img', { name: /^Naomi O'Bannion/ }).first();
  const act = page.getByRole('region', { name: 'Act' });

  await test.step("Import a game of Smoke and Mirrors with Naomi O'Bannion in play, nothing beneath the act yet", async () => {
    await resumeImportedGame(page, 'Interrogation', naomiInPlayExport('Interrogation'));
    await expect(naomi).toBeVisible();
    await expect(act.getByRole('button', { name: /^Beneath the act/ })).toHaveCount(0);
  });

  await test.step('Move her beneath the act from her card', async () => {
    await naomi.click();
    const details = page.getByRole('dialog', { name: "Naomi O'Bannion" });
    await details.getByRole('button', { name: "Move Naomi O'Bannion to…" }).click();
    // No card of this game names the act's underside, so the menu keeps it behind More places.
    await details.getByRole('button', { name: 'More places…' }).click();
    await details.getByRole('button', { name: 'Beneath the act' }).click();
    await expect(page.getByRole('img', { name: /^Naomi O'Bannion/ })).toHaveCount(0);
  });

  await test.step('She lies fanned at the act, and a tap there shows her', async () => {
    await act.getByRole('button', { name: 'Beneath the act, 1 card' }).click();
    const pile = page.getByRole('dialog', { name: 'Beneath the act (1)' });
    await expect(pile.getByRole('region', { name: "Naomi O'Bannion" })).toBeVisible();
  });
});
