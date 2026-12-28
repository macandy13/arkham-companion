import { expect, test } from './fixtures/test';
import {
  ghoulMinionToSpawnExport,
  hardInvestigationOpenExport,
  investigationOpenExport,
  minionAttackingExport,
  resumeImportedGame,
} from './fixtures/saved_games';

// Journey: the game asks the players something (here the result of Roland Banks' investigation), they
// draw a chaos token for the test in the decision dialog and answer it, which gives the board back.
test('answer a decision in its dialog', async ({ page }) => {
  const decision = page.getByRole('dialog', { name: 'Investigate Hallway' });

  await test.step('Resume a game whose investigation waits for its result', async () => {
    await resumeImportedGame(page, 'Investigating', investigationOpenExport('Investigating'));
    await expect(decision.getByText('Intellect test (1)')).toBeVisible();
  });

  await test.step('Draw a token and see the calculation', async () => {
    await decision.getByRole('button', { name: 'Draw a token' }).click();
    await expect(decision.getByRole('status')).toBeVisible();
  });

  await test.step('Done answers the outcome the draw picked', async () => {
    await expect(decision.getByRole('radio', { checked: true })).toHaveCount(1);
    await decision.getByRole('button', { name: 'Done' }).click();
    await expect(decision).toBeHidden();
  });
});

// Journey: a player card makes Roland Banks redraw the token his investigation revealed (Wendy
// Adams' "return it to the bag and reveal a new one"): he taps the token in the strip, picks
// Redraw, and the test resolves with the token that came out in its place.
test('redraw a drawn token as a card says', async ({ page }) => {
  const decision = page.getByRole('dialog', { name: 'Investigate Hallway' });
  const drawn = decision.getByRole('list', { name: 'Tokens drawn' });

  await test.step('Resume a game whose investigation waits for its result, and draw', async () => {
    await resumeImportedGame(page, 'Investigating', investigationOpenExport('Investigating'));
    await decision.getByRole('button', { name: 'Draw a token' }).click();
    await expect(decision.getByRole('status')).toBeVisible();
  });

  await test.step('Tap the token: what a card can do to it opens in a bubble over it', async () => {
    await drawn
      .getByRole('button', { name: /^Change / })
      .first()
      .click();
    await expect(decision.getByRole('region', { name: /^What a card does to / })).toBeVisible();
  });

  await test.step('Redraw it: a new token takes its place and the test resolves again', async () => {
    await decision.getByRole('button', { name: 'Redraw' }).click();
    await expect(decision.getByRole('region', { name: /^What a card does to / })).toBeHidden();
    await expect(drawn.getByRole('listitem').first()).toBeVisible();
    await expect(decision.getByRole('status')).toBeVisible();
  });
});

// Journey: on Hard, The Gathering's cultist token says "Reveal another token". Roland Banks draws
// for his investigation and swaps the token for a cultist, as a card lets him: one more token
// comes out next to it, and the test resolves with both.
test('a cultist that says "Reveal another token" brings out one more', async ({ page }) => {
  const decision = page.getByRole('dialog', { name: 'Investigate Hallway' });
  const drawn = decision.getByRole('list', { name: 'Tokens drawn' });

  await test.step('Resume a Hard game whose investigation waits for its result, and draw', async () => {
    await resumeImportedGame(page, 'Investigating', hardInvestigationOpenExport('Investigating'));
    await decision.getByRole('button', { name: 'Draw a token' }).click();
    await expect(drawn.getByRole('listitem')).toHaveCount(1);
  });

  await test.step('Replace the token with a cultist: another token comes out after it', async () => {
    await drawn
      .getByRole('button', { name: /^Change / })
      .first()
      .click();
    await decision.getByRole('button', { name: 'Replace', exact: true }).click();
    await decision.getByRole('button', { name: 'Replace with Cultist' }).click();
    await expect(drawn.getByRole('listitem')).toHaveCount(2);
    await expect(decision.getByRole('status')).toBeVisible();
  });
});

// Journey: a decision waits, but the board needs a correction first – the players lower the dialog
// out of the way, boost Roland Banks' intellect in its bubble on his card, as a card in play does,
// and raise the decision again with the boost in its test.
test('lower a decision to correct the board first', async ({ page }) => {
  const decision = page.getByRole('dialog', { name: 'Investigate Hallway' });
  const roland = page.getByRole('region', { name: 'Roland Banks' });

  await test.step('Resume a game whose investigation waits for its result', async () => {
    await resumeImportedGame(page, 'Investigating', investigationOpenExport('Investigating'));
    await expect(decision.getByText('Intellect test (1)')).toBeVisible();
  });

  await test.step('Lower the decision with its grab handle', async () => {
    await decision.getByRole('button', { name: 'Lower to reach the board' }).click();
    await expect(decision.getByRole('button', { name: 'Raise the dialog' })).toBeVisible();
  });

  await test.step("Boost Roland Banks' intellect in the bubble on his card", async () => {
    await roland.getByRole('button', { name: /^Intellect/ }).dblclick();
    await page
      .getByRole('complementary', { name: 'Roland Banks · Intellect boost' })
      .getByRole('button', { name: 'Raise the Intellect boost' })
      .click();
  });

  await test.step('Raise the decision again, its intellect 4', async () => {
    await decision.getByRole('button', { name: 'Raise the dialog' }).click();
    await expect(decision.getByRole('button', { name: 'Lower to reach the board' })).toBeVisible();
    await expect(decision.getByRole('button', { name: 'Intellect 4' })).toBeVisible();
  });
});

// Journey: the Ghoul Minion is about to attack in the enemy phase, a player window of the rules, and
// a reaction defeats it – the players lower the question, defeat it on the board, and nothing is
// left to answer.
test('defeat an enemy on the board before its attack is dealt', async ({ page }) => {
  const attack = page.getByRole('dialog', { name: 'Ghoul Minion attacks' });
  const minion = page.locator('#map').getByRole('img', { name: /^Ghoul Minion/ });

  await test.step('Resume a game whose Ghoul Minion attacks Roland Banks', async () => {
    await resumeImportedGame(page, 'Attacked', minionAttackingExport('Attacked'));
    await expect(attack).toBeVisible();
  });

  await test.step('Lower the attack and open the Ghoul Minion on the map', async () => {
    await attack.getByRole('button', { name: 'Lower to reach the board' }).click();
    await minion.click();
  });

  await test.step('Defeat it: it leaves the map and its attack is no longer asked', async () => {
    const details = page.getByRole('dialog', { name: 'Ghoul Minion', exact: true });
    await details.getByRole('button', { name: /^Defeat/ }).click();
    await expect(minion).toBeHidden();
    await expect(attack).toBeHidden();
  });
});

// Journey: a Ghoul Minion spawns at any empty location, so the game asks where. The players pick
// on the map: the dialog lowers and the empty rooms light up; a tap on the Hallway, where Roland
// Banks stands, brings the question back, and a tap on the Attic answers it.
test('pick the answer to a decision on the map', async ({ page, pictureOf }) => {
  pictureOf(page.getByRole('region', { name: 'Map' }));
  const decision = page.getByRole('dialog', { name: 'Where does Ghoul Minion spawn?' });
  const house = page.getByRole('figure', { name: 'House' });
  const room = (name: string) => house.getByRole('group', { name, exact: true });

  await test.step('Resume a game whose Ghoul Minion waits to spawn', async () => {
    await resumeImportedGame(page, 'Spawning', ghoulMinionToSpawnExport('Spawning'));
    await expect(decision.getByRole('button', { name: 'Attic' })).toBeVisible();
  });

  await test.step('Pick on the map: the dialog lowers and the empty rooms light up', async () => {
    await decision.getByRole('button', { name: 'Pick on the map' }).click();
    await expect(decision.getByRole('button', { name: 'Raise the dialog' })).toBeVisible();
    await expect(room('Attic')).toHaveAttribute('data-pickable', 'true');
    await expect(room('Hallway')).not.toHaveAttribute('data-pickable');
  });

  await test.step('Tap the Hallway, which it cannot spawn in: the question comes back', async () => {
    await room('Hallway').click();
    await expect(decision.getByRole('button', { name: 'Lower to reach the board' })).toBeVisible();
  });

  await test.step('Pick again and tap the Attic: the Ghoul Minion spawns there', async () => {
    await decision.getByRole('button', { name: 'Pick on the map' }).click();
    await room('Attic').click();
    await expect(decision).toBeHidden();
    await expect(room('Attic').getByRole('img', { name: /^Ghoul Minion/ })).toBeVisible();
  });
});
