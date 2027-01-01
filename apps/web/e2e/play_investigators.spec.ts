import { expect, test } from './fixtures/test';
import { readNewLocation } from './fixtures/location_pages';
import { dragTo } from './fixtures/drag';
import { stepInvestigatorCounter } from './fixtures/counter_bubble';
import { takeTheWounds } from './fixtures/wounds';
import {
  ghoulPriestInCellarExport,
  houseOpenedExport,
  inTheParlorExport,
  resumeImportedGame,
  rolandSurroundedExport,
  rolandThreatenedExport,
} from './fixtures/saved_games';
import { startQuickGame } from './fixtures/wizard';

// Journey: take an investigator's turn from the turn dock under the map – start it, see their
// actions, investigate, and end it, as the players do on the table.
test('take a turn from the turn dock', async ({ page, pictureOf }) => {
  pictureOf(page.getByRole('region', { name: /^(Next turn|Turn · .*|Investigators)$/ }));
  const bar = page.getByRole('region', { name: 'Investigators' });
  const turn = page.getByRole('region', { name: /^Turn · / });

  await test.step('Start a quick game in the investigation phase', async () => {
    await page.goto('/#/new');
    await startQuickGame(page);
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByRole('heading', { name: 'Round 1' })).toBeVisible();
  });

  await test.step('Start the turn', async () => {
    await page
      .getByRole('region', { name: 'Next turn' })
      .getByRole('button', { name: /^Start turn · / })
      .click();
    await expect(turn.getByRole('list', { name: '3 actions left' })).toBeVisible();
  });

  await test.step('Investigate and report the test as passed', async () => {
    await turn.getByRole('button', { name: 'Investigate' }).click();
    const decision = page.getByRole('dialog', { name: 'Investigate Study' });
    await decision.getByRole('radio', { name: 'Passed' }).check();
    await decision.getByRole('button', { name: 'Done' }).click();
    await expect(decision).toBeHidden();
    await expect(turn.getByRole('list', { name: '2 actions left' })).toBeVisible();
  });

  await test.step('End the turn', async () => {
    await turn.getByRole('button', { name: 'End turn' }).click();
    await expect(bar.getByText(/^Turn taken · /)).toBeVisible();
  });
});

// Journey: the play action pays the card's cost: tap the resources it costs on the play sheet, and
// the card is played with them spent, one action gone.
test('play a card and pay its cost', async ({ page, pictureOf }) => {
  pictureOf(page.getByRole('region', { name: 'Investigators' }));
  const roland = page.getByRole('region', { name: 'Roland Banks', exact: true });
  const turn = page.getByRole('region', { name: 'Turn · Roland Banks' });
  const resources = roland.locator('[data-stat="resources"] data');

  await test.step('Resume a game on Roland Banks’ turn with 5 resources', async () => {
    await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));
    await expect(resources).toHaveText('5');
  });

  await test.step('Play a card and tap the 3 resources it costs', async () => {
    await turn.getByRole('button', { name: 'Play a card' }).click();
    const sheet = page.getByRole('dialog', { name: 'Play a card' });
    await sheet.getByRole('button', { name: 'resource 3' }).click();
    await expect(sheet.getByText('Pays 3 · 2 left')).toBeVisible();
    await sheet.getByRole('button', { name: 'Play · pay 3' }).click();
    await expect(sheet).toBeHidden();
  });

  await test.step('The 3 resources are spent with the action', async () => {
    await expect(resources).toHaveText('2');
    await expect(turn.getByRole('list', { name: '2 actions left' })).toBeVisible();
  });
});

// Journey: change a counter on the investigator's card in place: a double tap on Roland Banks'
// resources opens their − / + bubble, a step gains one while the bubble stays on the counter for
// the next step, and a press beside it closes it.
test('gain a resource from the counter bubble', async ({ page, pictureOf }) => {
  pictureOf(page.getByRole('region', { name: 'Investigators' }));
  const roland = page.getByRole('region', { name: 'Roland Banks' });
  const resources = roland.locator('[data-stat="resources"] data');

  await test.step('Resume a game with Roland Banks holding 5 resources', async () => {
    await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));
    await expect(resources).toHaveText('5');
  });

  await test.step('Double tap the resources and gain one in the bubble', async () => {
    await roland.getByRole('img', { name: '5', exact: true }).dblclick();
    const bubble = page.getByRole('complementary', { name: 'Roland Banks · Resources' });
    await bubble.getByRole('button', { name: 'Gain a resource' }).click();
    await expect(bubble.getByRole('status')).toHaveText('6');
    await expect(resources).toHaveText('6');
  });

  await test.step('The bubble still stands over the resources, ready for the next step', async () => {
    const bubble = await page
      .getByRole('complementary', { name: 'Roland Banks · Resources' })
      .boundingBox();
    const token = await roland.getByRole('img', { name: '6', exact: true }).boundingBox();
    if (!bubble || !token) throw new Error('the bubble or the resources are not on the screen');
    const tokenCentre = token.x + token.width / 2;
    expect(tokenCentre).toBeGreaterThanOrEqual(bubble.x);
    expect(tokenCentre).toBeLessThanOrEqual(bubble.x + bubble.width);
    expect(bubble.y + bubble.height).toBeLessThanOrEqual(token.y);
  });

  await test.step('Press beside the bubble to close it', async () => {
    await page.getByRole('heading', { name: 'Round 1' }).click();
    await expect(page.getByRole('complementary', { name: /^Roland Banks · / })).toBeHidden();
  });
});

// Journey: resign through the card that offers it, the Parlor's "[action] Resign.", from the turn row.
test('resign at the Parlor', async ({ page }) => {
  const roland = page.getByRole('region', { name: 'Roland Banks' });

  await test.step('Resume a game with Roland Banks in the Parlor on their turn', async () => {
    await resumeImportedGame(page, 'In the Parlor', inTheParlorExport('In the Parlor'));
    await expect(roland.getByText(/^Turn · Parlor/)).toBeVisible();
  });

  await test.step('Resign', async () => {
    await roland.getByRole('button', { name: 'Resign · Parlor' }).click();
    await expect(roland.getByText('Resigned')).toBeVisible();
  });
});

// Journey: a fight started from an engaged enemy's photograph in the threat area. The players lower
// its question, pay a resource for a card on Roland Banks' panel, which the strip leaves free, and
// raise the question again.
test('pay a resource during a fight started from the threat area', async ({ page }) => {
  const roland = page.getByRole('region', { name: 'Roland Banks', exact: true });
  const fight = page.getByRole('dialog', { name: 'Fight Ghoul Priest' });

  await test.step('Open the engaged Ghoul Priest and fight it', async () => {
    await resumeImportedGame(page, 'Surrounded', rolandSurroundedExport('Surrounded'));
    await roland
      .getByRole('list', { name: 'Threat area' })
      .getByRole('button', { name: /Ghoul Priest/ })
      .click();
    await page
      .getByRole('dialog', { name: 'Ghoul Priest' })
      .getByRole('button', { name: 'Fight · 1 action' })
      .click();
    await expect(fight.getByRole('button', { name: 'Draw a token' })).toBeVisible();
  });

  await test.step('Lower the question: it lies over the panel, not on it', async () => {
    await fight.getByRole('button', { name: 'Lower to reach the board' }).click();
    await expect(fight.getByRole('heading', { name: 'Fight Ghoul Priest' })).toBeInViewport();
    const strip = (await fight.boundingBox())!;
    expect(strip.y + strip.height).toBeLessThanOrEqual((await roland.boundingBox())!.y + 1);
  });

  await test.step('Spend a resource on the panel', async () => {
    await stepInvestigatorCounter(page, 'Roland Banks', 'resources', 'Spend a resource', 1);
  });

  await test.step('Raise the question again', async () => {
    await fight.getByRole('button', { name: 'Raise the dialog' }).click();
    await expect(fight.getByRole('button', { name: 'Draw a token' })).toBeVisible();
  });
});

// Journey: the resource action under an engaged enemy: the Ghoul Priest attacks first, as every
// action but fight and evade provokes it, and only then does Roland Banks gain the resource.
test('take a resource while the Ghoul Priest is engaged', async ({ page, pictureOf }) => {
  pictureOf(page.getByRole('region', { name: 'Investigators' }));
  const roland = page.getByRole('region', { name: 'Roland Banks' });
  const resources = roland.locator('[data-stat="resources"] data');

  await test.step('Resume a game with the Ghoul Priest engaged with Roland Banks', async () => {
    await resumeImportedGame(
      page,
      'Roland threatened',
      rolandThreatenedExport('Roland threatened'),
    );
    await expect(resources).toHaveText('5');
  });

  await test.step('Take a resource: the Ghoul Priest attacks first', async () => {
    await roland.getByRole('button', { name: 'Take a resource' }).click();
    const attack = page.getByRole('dialog', { name: 'Attack of opportunity by Ghoul Priest' });
    await expect(
      attack.getByText('Roland Banks takes a resource: Ghoul Priest attacks first'),
    ).toBeVisible();
    await expect(resources).toHaveText('5');
    await attack.getByRole('button', { name: 'Done' }).click();
  });

  await test.step('Then the resource arrives and the action is spent', async () => {
    await expect(resources).toHaveText('6');
    await expect(roland.getByRole('list', { name: '2 actions left' })).toBeVisible();
  });
});

// Journey: tokens a card deals or gives, dragged off the header's token pool: damage and horror onto
// Roland Banks' card, a resource for them, and damage onto the Ghoul Priest; then the damage healed
// by dragging it back onto the pool.
test('take damage, horror and resources from the token pool and heal it back', async ({ page }) => {
  const pool = page.getByRole('region', { name: 'Tokens' });
  const roland = page.getByRole('region', { name: 'Roland Banks', exact: true });
  const resources = roland.locator('[data-stat="resources"] data');
  const priest = page
    .getByRole('figure', { name: 'House' })
    .getByRole('group', { name: 'Cellar' })
    .getByRole('img', { name: /^Ghoul Priest/ });

  await test.step('Import a game in which the Ghoul Priest lurks in the Cellar', async () => {
    await resumeImportedGame(
      page,
      'The Ghoul Priest is out',
      ghoulPriestInCellarExport('The Ghoul Priest is out'),
    );
    await expect(roland.getByRole('img', { name: '9/9' })).toBeVisible();
  });

  await test.step('Drag a damage and a horror onto Roland Banks, as a treachery deals them', async () => {
    await dragTo(page, pool.getByRole('img', { name: 'Damage from the pool' }), roland);
    await expect(roland.getByRole('img', { name: '8/9' })).toBeVisible();
    await dragTo(page, pool.getByRole('img', { name: 'Horror from the pool' }), roland);
    await expect(roland.getByRole('img', { name: '4/5' })).toBeVisible();
  });

  await test.step('Drag a resource onto Roland Banks, as a card gives one', async () => {
    const before = Number(await resources.textContent());
    await dragTo(page, pool.getByRole('img', { name: 'Resource from the pool' }), roland);
    await expect(resources).toHaveText(String(before + 1));
  });

  await test.step('Drag a damage onto the Ghoul Priest', async () => {
    await dragTo(page, pool.getByRole('img', { name: 'Damage from the pool' }), priest);
    await expect(priest).toHaveAccessibleName('Ghoul Priest, 1 damage');
  });

  await test.step('Heal them again: drag the damage off Roland Banks and the Ghoul Priest back to the pool', async () => {
    await dragTo(page, roland.locator('[data-stat="health"] [data-drag]'), pool);
    await expect(roland.getByRole('img', { name: '9/9' })).toBeVisible();
    await dragTo(page, page.locator('#map [data-marker="damage"] > [data-part="grip"]'), pool);
    await expect(priest).toHaveAccessibleName('Ghoul Priest');
  });
});

// Journey: an investigator draws a weakness enemy from their deck: the players pick it on the
// page the whole card turns to with "Draw a weakness", the card closes, it waits on its page as
// every drawn enemy does, and on Done it spawns engaged with them, in their threat area.
test('draw a weakness enemy from the deck', async ({ page, pictureOf }) => {
  pictureOf(page.getByRole('region', { name: 'Investigators' }));
  const seeker = page.getByRole('region', { name: 'Fake Seeker' });

  await test.step('Start a quick game', async () => {
    await page.goto('/#/new');
    await startQuickGame(page);
  });

  await test.step('Open Fake Seeker’s whole card and pick Fake Stalker', async () => {
    await seeker.getByRole('button', { name: "Show Fake Seeker's card" }).click();
    await page.getByRole('button', { name: 'Draw a weakness' }).click();
    const picker = page.getByRole('dialog', { name: 'Draw a weakness' });
    await picker.getByRole('searchbox', { name: 'Search weaknesses' }).fill('stalker');
    await picker.getByRole('button', { name: 'Fake Stalker' }).click();
    await expect(picker).toBeHidden();
  });

  await test.step('Fake Stalker waits on its page until Done', async () => {
    const stalker = page.getByRole('dialog', { name: 'Fake Stalker' });
    await expect(stalker.getByText(/drawn for Fake Seeker/)).toBeVisible();
    await stalker.getByRole('button', { name: 'Done' }).click();
  });

  await test.step('Fake Stalker is engaged with Fake Seeker', async () => {
    await expect(
      seeker.getByRole('list', { name: 'Threat area' }).getByText('Fake Stalker'),
    ).toBeVisible();
  });
});

// Journey: an investigator draws a weakness treachery the app runs no rules of: it waits on its
// by-hand page with its text, the players keep its lasting part in view as a reminder on Fake
// Seeker, open his willpower test and give him 1 horror with one tap each (the card's tests and
// wounds aren't read), put it into his threat area with one tap, and the page stays open until they tap Done.
// It ends on that page.
test('do a drawn weakness treachery by hand', async ({ page }) => {
  const seeker = page.getByRole('region', { name: 'Fake Seeker' });
  const byHand = page.getByRole('dialog', { name: 'Do Fake Paranoia by hand' });
  const remind = page.getByRole('dialog', { name: 'Remind of Fake Paranoia' });

  await test.step('Start a quick game and draw Fake Paranoia from Fake Seeker’s whole card', async () => {
    await page.goto('/#/new');
    await startQuickGame(page);
    await seeker.getByRole('button', { name: "Show Fake Seeker's card" }).click();
    await page.getByRole('button', { name: 'Draw a weakness' }).click();
    const picker = page.getByRole('dialog', { name: 'Draw a weakness' });
    await picker.getByRole('searchbox', { name: 'Search weaknesses' }).fill('paranoia');
    await picker.getByRole('button', { name: 'Fake Paranoia' }).click();
  });

  await test.step('Its by-hand page lists its text as the job to do', async () => {
    await expect(byHand.getByRole('checkbox', { name: /Discard 3 resources/ })).toBeVisible();
  });

  await test.step('Remind of its last line on Fake Seeker until the end of the round', async () => {
    await byHand.getByRole('button', { name: 'Put a reminder on Fake Paranoia' }).click();
    await remind.getByRole('radio', { name: 'Fake Seeker' }).check();
    await remind.getByRole('radio', { name: /^Line 2/ }).check();
    await remind.getByRole('button', { name: 'Remind' }).click();
    await expect(remind).toHaveCount(0);
  });

  await test.step('The page waits for Done, Fake Seeker carries the reminder', async () => {
    await expect(byHand.getByRole('button', { name: 'Done' })).toBeVisible();
    await expect(seeker.getByRole('img', { name: /reminder/ })).toBeVisible();
  });

  await test.step('One tap opens Fake Seeker’s willpower test, as its revelation prints', async () => {
    await byHand.getByRole('button', { name: 'Willpower test (3)' }).click();
    const calculator = page.getByRole('dialog', { name: 'Skill test' });
    await expect(calculator.getByRole('region', { name: 'Difficulty' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(calculator).toHaveCount(0);
    await expect(byHand).toBeVisible();
  });

  await test.step('One tap gives Fake Seeker the 1 horror a failed test deals', async () => {
    await byHand.getByRole('button', { name: 'Fake Seeker takes 1 horror' }).click();
    await expect(byHand).toBeVisible();
  });

  await test.step('Move to… puts it into Fake Seeker’s threat area, which its text never names', async () => {
    await byHand.getByRole('button', { name: 'Move Fake Paranoia to…' }).click();
    await byHand.getByRole('button', { name: "Into Fake Seeker's threat area" }).click();
    await expect(
      seeker.getByRole('list', { name: 'Threat area' }).getByText('Fake Paranoia'),
    ).toBeVisible();
  });
});

// Journey: a card effect moves Roland Banks (Astral Travel, Shortcut) – from his whole card the players
// pick the destination on the map, to a connected room and then to one that isn't, with no action
// spent.
test('move an investigator by a card effect to any location', async ({ page, pictureOf }) => {
  pictureOf(page.getByRole('region', { name: 'Map' }));
  const roland = page.getByRole('region', { name: 'Roland Banks' });
  const house = page.getByRole('figure', { name: 'House' });

  /** Opens Roland's whole card and starts a move by card effect. */
  const moveRolandByCard = async () => {
    await roland.getByRole('button', { name: "Show Roland Banks's card" }).click();
    await page.getByRole('button', { name: 'Move by card effect' }).click();
    await expect(
      page.getByRole('dialog', { name: /Tap the location Roland Banks moves to/ }),
    ).toBeVisible();
  };

  await test.step('Resume a game with the house open, Roland in the Hallway', async () => {
    await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));
    await expect(
      house.getByRole('group', { name: 'Hallway' }).getByRole('img', { name: 'Roland Banks' }),
    ).toBeVisible();
  });

  await test.step('Move him by card effect to the Attic', async () => {
    await moveRolandByCard();
    await house.getByRole('group', { name: 'Attic' }).click();
    await readNewLocation(page, 'Attic');
    await takeTheWounds(page, 'Attic');
    await expect(
      house.getByRole('group', { name: 'Attic' }).getByRole('img', { name: 'Roland Banks' }),
    ).toBeVisible();
  });

  await test.step('Move him on to the Cellar, which the Attic does not connect to', async () => {
    await moveRolandByCard();
    // The prompt to choose floats over the foot of the map, here the Cellar's middle: tap its top.
    await house.getByRole('group', { name: 'Cellar' }).click({ position: { x: 40, y: 20 } });
    await readNewLocation(page, 'Cellar');
    await takeTheWounds(page, 'Cellar');
    await expect(
      house.getByRole('group', { name: 'Cellar' }).getByRole('img', { name: 'Roland Banks' }),
    ).toBeVisible();
    await expect(
      page.getByRole('dialog', { name: /Tap the location Roland Banks moves to/ }),
    ).toHaveCount(0);
  });
});

// Journey: a card effect has Roland Banks investigate a location he isn't at (In the Know): moved to
// the Attic, the players start the test from the ways to investigate in the Hallway's details, and its decision asks for the
// Hallway's shroud.
test('investigate another location by a card effect', async ({ page }) => {
  const house = page.getByRole('figure', { name: 'House' });
  const room = (name: string) => house.getByRole('group', { name });

  await test.step('Resume a game with the house open and move Roland to the Attic', async () => {
    await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));
    await page
      .getByRole('region', { name: 'Roland Banks' })
      .getByRole('button', { name: "Show Roland Banks's card" })
      .click();
    await page.getByRole('button', { name: 'Move by card effect' }).click();
    await room('Attic').click();
    await readNewLocation(page, 'Attic');
    await takeTheWounds(page, 'Attic');
    await expect(room('Attic').getByRole('img', { name: 'Roland Banks' })).toBeVisible();
  });

  await test.step('Investigate the Hallway by card effect from its details', async () => {
    await room('Hallway').getByRole('button', { name: 'Details of Hallway' }).click();
    const hallway = page.getByRole('dialog', { name: 'Hallway' });
    await hallway.getByRole('button', { name: 'Ways to investigate' }).click();
    await hallway
      .getByRole('button', { name: 'Investigate by card effect · Roland Banks' })
      .click();
    await expect(
      page.getByRole('dialog', { name: 'Investigate Hallway' }).getByText('Intellect test (1)'),
    ).toBeVisible();
  });
});
