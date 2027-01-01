import { expect, test } from './fixtures/test';
import { readNewLocation } from './fixtures/location_pages';
import {
  ghoulMinionToSpawnExport,
  ghoulPriestInCellarExport,
  houseOpenedExport,
  onTheRoadExport,
  resumeImportedGame,
  downtownVersionAsideExport,
  studyCluesTakenExport,
  roomsInFrontExport,
} from './fixtures/saved_games';
import { startQuickGame } from './fixtures/wizard';
import { dragTo } from './fixtures/drag';
import { takeTheWounds } from './fixtures/wounds';

// Journey: read the map – the one location a new game starts with, then a game further on whose
// map has several locations and the connections between them, zoomed in, panned and fitted again.
test('read the map', async ({ page, pictureOf }) => {
  pictureOf(page.getByRole('region', { name: 'Map' }));
  await test.step('Start a quick game', async () => {
    await page.goto('/#/new');
    await startQuickGame(page);
    await expect(page.getByRole('heading', { name: 'Setup' })).toBeVisible();
  });

  await test.step('Find the Study on its map', async () => {
    const studyMap = page.getByRole('figure', { name: 'Study' });
    await expect(studyMap.getByRole('group', { name: 'Study' })).toBeVisible();
  });

  await test.step('Import a game in which act 1 opened the house', async () => {
    await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));
  });

  await test.step('Read the house: Roland Banks in the Hallway, which connects to the other rooms', async () => {
    // Act 1 removed the Study from the game, so its map has nothing left to show.
    await expect(page.getByRole('figure', { name: 'Study' })).toBeHidden();
    const house = page.getByRole('figure', { name: 'House' });
    for (const room of ['Hallway', 'Attic', 'Cellar', 'Parlor']) {
      await expect(house.getByRole('group', { name: room })).toBeVisible();
    }
    for (const room of ['Attic', 'Cellar', 'Parlor']) {
      await expect(house.getByRole('img', { name: `Hallway – ${room}` })).toBeAttached();
    }
    const hallway = house.getByRole('group', { name: 'Hallway' });
    await expect(hallway.getByRole('img', { name: 'Roland Banks' })).toBeVisible();
    await expect(hallway.getByRole('img', { name: 'Shroud 1' })).toBeVisible();
    await expect(hallway.getByRole('img', { name: 'Clues 0' })).toBeVisible();
  });

  await test.step('Zoom in on the Hallway, pan it to the right, then fit the whole house again', async () => {
    const hallway = page
      .getByRole('figure', { name: 'House' })
      .getByRole('group', { name: 'Hallway' });
    const fittedWidth = (await hallway.boundingBox())?.width ?? 0;
    await page.getByRole('button', { name: 'Zoom in' }).click();
    await page.getByRole('button', { name: 'Zoom in' }).click();
    await expect
      .poll(async () => (await hallway.boundingBox())?.width ?? 0)
      .toBeGreaterThan(1.5 * fittedWidth);
    const zoomed = await hallway.boundingBox();
    if (!zoomed) throw new Error('the Hallway is not on screen');
    await page.mouse.move(zoomed.x + zoomed.width / 2, zoomed.y + zoomed.height / 2);
    await page.mouse.down();
    await page.mouse.move(zoomed.x + zoomed.width / 2 + 60, zoomed.y + zoomed.height / 2, {
      steps: 5,
    });
    await page.mouse.up();
    await expect
      .poll(async () => Math.round((await hallway.boundingBox())?.x ?? 0))
      .toBeGreaterThan(Math.round(zoomed.x) + 30);
    await page.getByRole('button', { name: 'Fit map' }).click();
    await expect
      .poll(async () => Math.round((await hallway.boundingBox())?.width ?? 0))
      .toBe(Math.round(fittedWidth));
  });
});

// Journey: move by dragging the pawn of the investigator whose turn it is, to a connected
// location, which costs one of his actions; to one that is not, which only a card allows; and back,
// made free as a card's move.
test('move on the map', async ({ page, pictureOf }) => {
  pictureOf(page.getByRole('region', { name: 'Map' }));
  const house = page.getByRole('figure', { name: 'House' });
  const room = (name: string) => house.getByRole('group', { name });

  await test.step('Import a game in which Roland Banks, on their turn, stands in the Hallway', async () => {
    await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));
    await expect(room('Hallway').getByRole('img', { name: 'Roland Banks' })).toBeVisible();
  });

  await test.step('Drag Roland Banks to the Attic, which connects to the Hallway: his move action', async () => {
    await expect(page.getByRole('list', { name: '3 actions left' })).toBeVisible();
    await dragTo(page, room('Hallway').getByRole('img', { name: 'Roland Banks' }), room('Attic'));
    await readNewLocation(page, 'Attic');
    await takeTheWounds(page, 'Attic');
    await expect(room('Attic').getByRole('img', { name: 'Roland Banks' })).toBeVisible();
    await expect(room('Hallway').getByRole('img', { name: 'Roland Banks' })).toBeHidden();
    await expect(page.getByRole('list', { name: '2 actions left' })).toBeVisible();
  });

  await test.step('Drag Roland Banks to the Cellar, which does not: the app asks whether a card moves him, and Cancel leaves him in the Attic', async () => {
    await dragTo(page, room('Attic').getByRole('img', { name: 'Roland Banks' }), room('Cellar'));
    const anyway = page.getByRole('alertdialog', { name: 'Move Roland Banks to Cellar anyway?' });
    await expect(anyway.getByText('Cellar is not connected to Attic')).toBeVisible();
    await anyway.getByRole('button', { name: 'Cancel' }).click();
    await expect(anyway).toBeHidden();
    await expect(room('Attic').getByRole('img', { name: 'Roland Banks' })).toBeVisible();
  });

  await test.step('Drag him back to the Hallway, and make that move free: he keeps his 2 actions', async () => {
    await dragTo(page, room('Attic').getByRole('img', { name: 'Roland Banks' }), room('Hallway'));
    const notice = page.getByText('Roland Banks moved to Hallway, for 1 action.');
    await expect(notice).toBeVisible();
    await expect(page.getByRole('list', { name: '1 action left' })).toBeVisible();
    await page.getByRole('button', { name: 'Make free' }).click();
    await expect(notice).toBeHidden();
    await expect(room('Hallway').getByRole('img', { name: 'Roland Banks' })).toBeVisible();
    await expect(page.getByRole('list', { name: '2 actions left' })).toBeVisible();
  });
});

// Journey: move an enemy by dragging it as a card instruction says: to a location with no
// connection, then to the investigator's, where it engages them, and away again, which
// disengages it.
test('move an enemy on the map', async ({ page, pictureOf }) => {
  pictureOf(page.getByRole('region', { name: 'Map' }));
  const house = page.getByRole('figure', { name: 'House' });
  const room = (name: string) => house.getByRole('group', { name });
  const priest = (name: string) => room(name).getByRole('img', { name: /^Ghoul Priest/ });

  await test.step('Import a game in which the Ghoul Priest lurks in the Cellar', async () => {
    await resumeImportedGame(
      page,
      'The Ghoul Priest is out',
      ghoulPriestInCellarExport('The Ghoul Priest is out'),
    );
    await expect(priest('Cellar')).toBeVisible();
  });

  await test.step('Drag it to the Parlor, which the Cellar does not connect to', async () => {
    await dragTo(page, priest('Cellar'), room('Parlor'));
    await expect(priest('Parlor')).toBeVisible();
    await expect(priest('Cellar')).toBeHidden();
  });

  await test.step('Drag it to the Hallway, where it engages Roland Banks', async () => {
    await dragTo(page, priest('Parlor'), room('Hallway'));
    await expect(
      room('Hallway').getByRole('img', { name: 'Ghoul Priest, engaged with Roland Banks' }),
    ).toBeVisible();
  });

  await test.step('Drag it to the Attic, which disengages it', async () => {
    await dragTo(page, priest('Hallway'), room('Attic'));
    await expect(room('Attic').getByRole('img', { name: 'Ghoul Priest' })).toBeVisible();
  });
});

// Journey: act on an enemy from its token on the map: the Ghoul Priest in the Cellar offers only
// card effects, as Roland Banks is elsewhere; dragged to the Hallway it engages Roland Banks, and a tap on it
// there fights it as an action, whose test follows in the same dialog; once it is answered the
// details come back.
test('fight an enemy from the map', async ({ page }) => {
  const house = page.getByRole('figure', { name: 'House' });
  const room = (name: string) => house.getByRole('group', { name });
  const priest = (name: string) => room(name).getByRole('img', { name: /^Ghoul Priest/ });
  const details = page.getByRole('dialog', { name: 'Ghoul Priest' });

  await test.step('Import a game in which the Ghoul Priest lurks in the Cellar', async () => {
    await resumeImportedGame(
      page,
      'The Ghoul Priest is out',
      ghoulPriestInCellarExport('The Ghoul Priest is out'),
    );
    await expect(priest('Cellar')).toBeVisible();
  });

  await test.step('Tap it in the Cellar: away from Roland Banks, it offers only card effects', async () => {
    await priest('Cellar').click();
    await expect(details.getByRole('button', { name: 'Deal 1 damage' })).toBeVisible();
    await expect(details.getByRole('button', { name: 'Fight · 1 action' })).toBeHidden();
    await details.getByRole('button', { name: 'Close' }).click();
  });

  await test.step('Drag it to the Hallway, where it engages Roland Banks', async () => {
    await dragTo(page, priest('Cellar'), room('Hallway'));
    await expect(
      room('Hallway').getByRole('img', { name: 'Ghoul Priest, engaged with Roland Banks' }),
    ).toBeVisible();
  });

  await test.step('Tap it in the Hallway and fight it as an action: the test follows in the same dialog', async () => {
    await priest('Hallway').click();
    await details.getByRole('button', { name: 'Fight · 1 action' }).click();
    const fight = page.getByRole('dialog', { name: 'Fight Ghoul Priest' });
    await expect(fight.getByRole('img', { name: 'Health 5 of 5' })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(1);
  });

  await test.step('Report the fight as passed: the details come back with the damage dealt', async () => {
    const fight = page.getByRole('dialog', { name: 'Fight Ghoul Priest' });
    await fight.getByRole('radio', { name: 'Passed' }).check();
    await fight.getByRole('button', { name: 'Done' }).click();
    await expect(details.getByRole('img', { name: 'Health 4 of 5' })).toBeVisible();
  });
});

// Journey: play from a location's details: Roland Banks moves from the Hallway to the Attic as an
// action, which reveals it, and takes a clue there as a card grants it; the next clue they take
// is dragged off the Attic's clue count onto their card, and one goes back from the card onto
// the Attic, as a card tells them to place one there.
test('move and take a clue from the location details', async ({ page, pictureOf }) => {
  pictureOf(page.getByRole('region', { name: 'Map' }));
  const house = page.getByRole('figure', { name: 'House' });
  const room = (name: string) => house.getByRole('group', { name });
  const details = (name: string) => page.getByRole('dialog', { name });

  await test.step('Import a game in which Roland Banks, on their turn, stands in the Hallway', async () => {
    await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));
    await expect(room('Hallway').getByRole('img', { name: 'Roland Banks' })).toBeVisible();
  });

  await test.step('Tap the Attic and move Roland Banks there as an action', async () => {
    await room('Attic').click();
    await expect(details('Attic')).toContainText('Unrevealed');
    await details('Attic').getByRole('button', { name: 'Move here · 1 action' }).click();
    await readNewLocation(page, 'Attic');
    await takeTheWounds(page, 'Attic');
    await expect(room('Attic').getByRole('img', { name: 'Roland Banks' })).toBeVisible();
    await expect(room('Attic').getByRole('img', { name: /^Shroud/ })).toBeVisible();
  });

  let clues = 0;
  await test.step('Tap the Attic again and take one of its clues without a test', async () => {
    clues = Number(
      await room('Attic')
        .getByRole('img', { name: /^Clues/ })
        .textContent(),
    );
    await room('Attic').click();
    await expect(details('Attic').getByRole('img', { name: 'The card of Attic' })).toBeVisible();
    await details('Attic').getByRole('button', { name: 'Take a clue, no test' }).click();
    await details('Attic').getByRole('button', { name: 'Close' }).click();
    await expect(room('Attic').getByRole('img', { name: `Clues ${clues - 1}` })).toBeVisible();
  });

  await test.step("Drag another of the Attic's clues onto Roland Banks' card beside the map", async () => {
    await dragTo(
      page,
      room('Attic').getByRole('img', { name: `Clues ${clues - 1}` }),
      page.getByRole('region', { name: 'Roland Banks', exact: true }),
    );
    await expect(room('Attic').getByRole('img', { name: `Clues ${clues - 2}` })).toBeVisible();
  });

  await test.step("Drag a clue off Roland Banks' card back onto the Attic, as a card tells them to place one", async () => {
    await dragTo(
      page,
      page.getByRole('region', { name: 'Roland Banks' }).locator('[data-drag="clues"]'),
      room('Attic'),
    );
    await expect(room('Attic').getByRole('img', { name: `Clues ${clues - 1}` })).toBeVisible();
  });
});

// Journey: doom a card effect places on a location, moves on, and takes off again, dragged
// between the token pool in the header and the map.
test('move doom between the token pool and the map', async ({ page, pictureOf }) => {
  pictureOf(page.getByRole('region', { name: 'Map' }));
  const house = page.getByRole('figure', { name: 'House' });
  const room = (name: string) => house.getByRole('group', { name });
  const pool = page.getByRole('region', { name: 'Tokens' });
  const agendaDoom = page
    .getByRole('region', { name: 'Agenda' })
    .getByRole('img', { name: /^Doom/ });

  await test.step('Import a game in which the house is open', async () => {
    await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));
    await expect(agendaDoom).toHaveAccessibleName(/^Doom 0/);
  });

  await test.step('Drag a doom off the token pool onto the Hallway, as a card places it there', async () => {
    await dragTo(page, pool.getByRole('img', { name: 'Doom from the pool' }), room('Hallway'));
    await expect(room('Hallway').getByRole('img', { name: 'Doom 1' })).toBeVisible();
    await expect(agendaDoom).toHaveAccessibleName(/^Doom 1/);
  });

  await test.step('Drag it on from the Hallway to the Attic', async () => {
    await dragTo(page, room('Hallway').getByRole('img', { name: 'Doom 1' }), room('Attic'));
    await expect(room('Attic').getByRole('img', { name: 'Doom 1' })).toBeVisible();
    await expect(room('Hallway').getByRole('img', { name: /^Doom/ })).toHaveCount(0);
    await expect(agendaDoom).toHaveAccessibleName(/^Doom 1/);
  });

  await test.step('Drag it off the Attic back onto the token pool', async () => {
    await dragTo(page, room('Attic').getByRole('img', { name: 'Doom 1' }), pool);
    await expect(room('Attic').getByRole('img', { name: /^Doom/ })).toHaveCount(0);
    await expect(agendaDoom).toHaveAccessibleName(/^Doom 0/);
  });
});

// Journey: doom a cultist gains, dragged from the token pool onto an enemy on the map, then moved
// off it onto its location.
test('move doom onto and off an enemy', async ({ page, pictureOf }) => {
  pictureOf(page.getByRole('region', { name: 'Map' }));
  const house = page.getByRole('figure', { name: 'House' });
  const room = (name: string) => house.getByRole('group', { name });
  const priest = room('Cellar').getByRole('img', { name: /^Ghoul Priest/ });
  const pool = page.getByRole('region', { name: 'Tokens' });

  await test.step('Import a game in which the Ghoul Priest lurks in the Cellar', async () => {
    await resumeImportedGame(
      page,
      'The Ghoul Priest is out',
      ghoulPriestInCellarExport('The Ghoul Priest is out'),
    );
    await expect(priest).toHaveAccessibleName('Ghoul Priest');
  });

  await test.step('Drag a doom off the token pool onto the Ghoul Priest, as a card makes it gain one', async () => {
    await dragTo(page, pool.getByRole('img', { name: 'Doom from the pool' }), priest);
    await expect(priest).toHaveAccessibleName('Ghoul Priest, Doom 1');
  });

  await test.step('Drag the doom off the Ghoul Priest onto the Cellar', async () => {
    await dragTo(
      page,
      room('Cellar').locator('[data-marker="doom"] > [data-part="grip"]'),
      room('Cellar'),
    );
    await expect(priest).toHaveAccessibleName('Ghoul Priest');
    await expect(room('Cellar').getByRole('img', { name: 'Doom 1' })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
});

// Journey: keep the map in step with the table: reveal a location a card turned over from its
// details, put doom on it in the token bubble a double tap on its tile opens, and place a clue a
// card adds to the Hallway the same way, then a horror, which a location holds only by card text.
test('correct a location from its details and its bubble', async ({ page, pictureOf }) => {
  // The bubble opens above the Hallway, out over the header.
  pictureOf(
    page
      .getByRole('region', { name: 'Map' })
      .or(page.getByRole('complementary', { name: 'Hallway' })),
  );
  const house = page.getByRole('figure', { name: 'House' });
  const room = (name: string) => house.getByRole('group', { name });
  const details = (name: string) => page.getByRole('dialog', { name });
  const bubble = (name: string) => page.getByRole('complementary', { name });

  await test.step('Import a game in which Roland Banks, on their turn, stands in the Hallway', async () => {
    await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));
    await expect(room('Attic').getByRole('img', { name: 'Unrevealed' })).toBeVisible();
  });

  await test.step('Open the Attic’s details and reveal it', async () => {
    await room('Attic').getByRole('button', { name: 'Details of Attic' }).click();
    await details('Attic').getByRole('button', { name: 'Reveal' }).click();
    await details('Attic').getByRole('button', { name: 'Close' }).click();
    await expect(room('Attic').getByRole('img', { name: /^Shroud/ })).toBeVisible();
  });

  await test.step('Put a doom on the Attic in its bubble', async () => {
    await room('Attic').dblclick();
    await bubble('Attic').getByRole('button', { name: 'Add doom' }).click();
    await expect(room('Attic').getByRole('img', { name: 'Doom 1' })).toBeVisible();
    await page.keyboard.press('Escape');
  });

  await test.step('Add a clue to the Hallway in its bubble', async () => {
    await room('Hallway').dblclick();
    await bubble('Hallway').getByRole('button', { name: 'Add a clue' }).click();
    await expect(room('Hallway').getByRole('img', { name: 'Clues 1' })).toBeVisible();
  });

  await test.step('Place a horror on the Hallway, as Curtain Call places one on a location', async () => {
    await bubble('Hallway')
      .getByRole('group', { name: 'Tokens to place' })
      .getByRole('button', { name: 'Add horror' })
      .click();
    await expect(bubble('Hallway').getByRole('region', { name: 'Horror' })).toContainText('1');
    await expect(room('Hallway').getByRole('img', { name: '1 horror' })).toBeVisible();
  });
});

// Journey: a card swaps an investigator and an enemy (Ethereal Slip), from the enemy's details.
test('swap Roland Banks with a Ghoul Minion as a card says', async ({ page, pictureOf }) => {
  pictureOf(page.getByRole('region', { name: 'Map' }));
  const house = page.getByRole('figure', { name: 'House' });
  const room = (name: string) => house.getByRole('group', { name, exact: true });
  const minion = (where: string) => room(where).getByRole('img', { name: /^Ghoul Minion/ });
  const details = page.getByRole('dialog', { name: 'Ghoul Minion' });

  await test.step('Resume a game and spawn its Ghoul Minion in the Attic', async () => {
    await resumeImportedGame(page, 'Spawning', ghoulMinionToSpawnExport('Spawning'));
    await page.getByRole('dialog').getByRole('button', { name: 'Attic' }).click();
    await expect(minion('Attic')).toBeVisible();
  });

  await test.step('Tap it and open its ways to swap places: Roland Banks, in the Hallway, is one', async () => {
    await minion('Attic').click();
    await details.getByRole('button', { name: 'Ways to swap places' }).click();
    await expect(
      details.getByRole('button', { name: 'Swap places with Roland Banks' }),
    ).toBeVisible();
  });

  await test.step('Swap them: Roland Banks stands in the Attic, the Ghoul Minion in the Hallway', async () => {
    await details.getByRole('button', { name: 'Swap places with Roland Banks' }).click();
    await readNewLocation(page, 'Attic');
    await takeTheWounds(page, 'Attic');
    await expect(room('Attic').getByRole('img', { name: 'Roland Banks' })).toBeVisible();
    await expect(minion('Hallway')).toBeVisible();
  });
});

// Journey: a card puts a set-aside location into play where the players choose – open the
// set-aside cards on the scenario card, tap Put into play on the Attic, then tap a free place.
test('put the set-aside Attic into play below the Study', async ({ page, pictureOf }) => {
  pictureOf(page.getByRole('region', { name: 'Map' }));
  await test.step('Resume a game with the Study alone on the map and open the set-aside cards', async () => {
    await resumeImportedGame(page, 'Study clues taken', studyCluesTakenExport('Study clues taken'));
    await page
      .getByRole('region', { name: 'Scenario' })
      .getByRole('button', { name: /^Set aside, / })
      .click();
  });

  await test.step('Choose the Attic and tap Put into play: the free places beside the Study show', async () => {
    const dialog = page.getByRole('dialog', { name: /^Set aside/ });
    await dialog.getByRole('button', { name: 'Attic', exact: true }).click();
    await dialog.getByRole('button', { name: 'Put into play' }).click();
    await expect(
      page.getByRole('dialog', { name: /Tap the free place where Attic goes/ }),
    ).toBeVisible();
  });

  await test.step('Tap the free place below the Study: the Attic goes there', async () => {
    await page.getByRole('button', { name: 'Free place below Study' }).click();
    await expect(page.getByRole('group', { name: 'Attic' })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Free place/ })).toHaveCount(0);
  });
});

// Journey: a card puts a set-aside location into play in front of an investigator (The Witching
// Hour's woods) – with rooms already in front of Roland Banks and Daisy Walker, put the Parlor
// into play and tap the end of Daisy Walker's lane.
test('put the set-aside Parlor into play in front of Daisy Walker', async ({ page, pictureOf }) => {
  pictureOf(page.getByRole('region', { name: 'Map' }));
  const lane = (name: string) => page.getByRole('group', { name: `In front of ${name}` });
  await test.step('Resume a game with rooms in front of each investigator and choose the Parlor', async () => {
    await resumeImportedGame(page, 'Rooms in front', roomsInFrontExport('Rooms in front'));
    await page
      .getByRole('region', { name: 'Scenario' })
      .getByRole('button', { name: /^Set aside, / })
      .click();
    const dialog = page.getByRole('dialog', { name: /^Set aside/ });
    await dialog.getByRole('button', { name: 'Parlor', exact: true }).click();
    await dialog.getByRole('button', { name: 'Put into play' }).click();
  });

  await test.step('Each lane ends in a free place named after its investigator', async () => {
    await expect(
      lane('Roland Banks').getByRole('button', { name: 'In front of Roland Banks' }),
    ).toBeVisible();
    await expect(
      lane('Daisy Walker').getByRole('button', { name: 'In front of Daisy Walker' }),
    ).toBeVisible();
  });

  await test.step('Tap the end of Daisy Walker’s lane: the Parlor goes in front of her', async () => {
    await lane('Daisy Walker').getByRole('button', { name: 'In front of Daisy Walker' }).click();
    await expect(page.getByRole('group', { name: 'Parlor' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'In front of Daisy Walker' })).toHaveCount(0);
  });
});

// Journey: a card removes a location from play – open the Hallway's details, tap Remove and send
// Roland Banks, who stands there, to the Attic as the Hallway leaves the map.
test('remove the Hallway, moving Roland Banks to the Attic', async ({ page, pictureOf }) => {
  pictureOf(page.getByRole('region', { name: 'Map' }));
  const house = page.getByRole('figure', { name: 'House' });
  const room = (name: string) => house.getByRole('group', { name });
  const details = page.getByRole('dialog', { name: 'Hallway' });

  await test.step('Import a game in which Roland Banks stands in the Hallway and open it', async () => {
    await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));
    await room('Hallway').click();
  });

  await test.step('Tap Remove: the places for what stands there list the connected ones first', async () => {
    await details.getByRole('button', { name: 'Remove Hallway, moving what is there to…' }).click();
    await expect(
      details.getByRole('list', { name: 'Remove Hallway, moving what is there to…' }),
    ).toContainText('Move everything to Attic');
  });

  await test.step('Move everything to the Attic: Roland Banks stands there, the Hallway is gone', async () => {
    await details.getByRole('button', { name: 'Move everything to Attic' }).click();
    await readNewLocation(page, 'Attic');
    await takeTheWounds(page, 'Attic');
    await expect(room('Attic').getByRole('img', { name: 'Roland Banks' })).toBeVisible();
    await expect(room('Hallway')).toHaveCount(0);
  });
});

// Journey: a card has the players move the placement of locations (The Doom of Eztli's act 2, Magic and Science) –
// open the Parlor, tap Reposition, then drag its tile onto the free place right of the Cellar.
test('move the Parlor to another place on the map', async ({ page, pictureOf }) => {
  pictureOf(page.getByRole('region', { name: 'Map' }));
  const house = page.getByRole('figure', { name: 'House' });
  const room = (name: string) => house.getByRole('group', { name });
  const top = async (name: string) => (await room(name).boundingBox())?.y ?? 0;

  await test.step('Import a game in which the house is open and open the Parlor', async () => {
    await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));
    await room('Parlor').click();
  });

  await test.step('Tap Reposition: the details close and the free places beside the rooms show', async () => {
    await page
      .getByRole('dialog', { name: 'Parlor' })
      .getByRole('button', { name: 'Move Parlor to another place on the map' })
      .click();
    await expect(
      page.getByRole('dialog', { name: /Tap the free place Parlor moves to/ }),
    ).toBeVisible();
  });

  await test.step('Drag the Parlor onto the free place right of the Cellar: it lies there now', async () => {
    await dragTo(
      page,
      room('Parlor').locator(':scope > rect').first(),
      page.getByRole('button', { name: 'Free place right of Cellar' }),
    );
    await expect(page.getByRole('button', { name: /^Free place/ })).toHaveCount(0);
    await expect.poll(() => top('Parlor')).toBeCloseTo(await top('Cellar'), 0);
  });
});

// Journey: a card fills the Hallway with smoke for the rest of the scenario – open its details, tap Remind,
// type "Smoke-filled" until the players remove it, then remove the reminder once the card says it ends.
test('remind of the smoke-filled Hallway and remove the reminder', async ({ page }) => {
  const details = page.getByRole('dialog', { name: 'Hallway' });
  const remind = page.getByRole('dialog', { name: 'Remind of Hallway' });
  const reminders = details.getByRole('region', { name: 'Reminders' });

  await test.step('Import a game in which the house is open and open the Hallway', async () => {
    await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));
    await page
      .getByRole('figure', { name: 'House' })
      .getByRole('group', { name: 'Hallway' })
      .click();
  });

  await test.step('Tap Remind and type "Smoke-filled" until we remove it', async () => {
    await details.getByRole('button', { name: 'Put a reminder on Hallway' }).click();
    await remind.getByRole('textbox', { name: 'Your words' }).fill('Smoke-filled');
    await remind.getByRole('button', { name: 'Remind' }).click();
  });

  await test.step('The Hallway’s page lists "Smoke-filled" until we remove it', async () => {
    await expect(remind).toHaveCount(0);
    await expect(reminders.getByRole('listitem')).toHaveText(['Smoke-filledUntil we remove it']);
  });

  await test.step('Remove it: the Hallway has no reminder left', async () => {
    await reminders.getByRole('button', { name: 'Remove the reminder “Smoke-filled”' }).click();
    await expect(reminders).toHaveCount(0);
  });
});

// Journey: the reminder a card leaves on the Hallway stays in view on the map – remind of
// "Smoke-filled" from its details, close them, and read it as a pill on the Hallway's tile.
test('see the smoke-filled Hallway on the map', async ({ page, pictureOf }) => {
  pictureOf(page.getByRole('region', { name: 'Map' }));
  const hallway = page
    .getByRole('figure', { name: 'House' })
    .getByRole('group', { name: 'Hallway' });
  const details = page.getByRole('dialog', { name: 'Hallway' });
  const remind = page.getByRole('dialog', { name: 'Remind of Hallway' });

  await test.step('Import a game in which the house is open and remind of "Smoke-filled" on the Hallway', async () => {
    await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));
    await hallway.click();
    await details.getByRole('button', { name: 'Put a reminder on Hallway' }).click();
    await remind.getByRole('textbox', { name: 'Your words' }).fill('Smoke-filled');
    await remind.getByRole('button', { name: 'Remind' }).click();
  });

  await test.step('Close the details: the Hallway’s tile carries the pill "Smoke-filled"', async () => {
    await details.getByRole('button', { name: 'Close' }).click();
    await expect(hallway.getByRole('listitem', { name: 'Reminder: Smoke-filled' })).toBeVisible();
  });
});

// Journey: a card gives the Ghoul Priest Retaliate until the end of the round; the players remind
// of it from the enemy's details, close them, and see the bookmark on its token on the map.
test('see a reminder on the Ghoul Priest’s token on the map', async ({ page, pictureOf }) => {
  pictureOf(page.getByRole('region', { name: 'Map' }));
  const priest = page
    .getByRole('figure', { name: 'House' })
    .getByRole('group', { name: 'Cellar' })
    .getByRole('img', { name: /^Ghoul Priest/ });
  const details = page.getByRole('dialog', { name: 'Ghoul Priest' });
  const remind = page.getByRole('dialog', { name: 'Remind of Ghoul Priest' });

  await test.step('Import a game in which the Ghoul Priest lurks in the Cellar and open its details', async () => {
    await resumeImportedGame(
      page,
      'The Ghoul Priest is out',
      ghoulPriestInCellarExport('The Ghoul Priest is out'),
    );
    await priest.click();
  });

  await test.step('Remind of "Gains Retaliate"', async () => {
    await details.getByRole('button', { name: 'Put a reminder on Ghoul Priest' }).click();
    await remind.getByRole('textbox', { name: 'Your words' }).fill('Gains Retaliate');
    await remind.getByRole('button', { name: 'Remind' }).click();
  });

  await test.step('Close the details: the Ghoul Priest’s token carries a bookmark', async () => {
    await details.getByRole('button', { name: 'Close' }).click();
    await expect(priest).toHaveAccessibleName('Ghoul Priest, 1 reminder');
    await expect(page.locator('#map [data-marker="reminders"]')).toBeVisible();
  });
});

// Journey: the players remind of the Ghoul Priest's whole text rather than pick the sentence that
// lasts; the reminder will end when its text says, at the end of the round. It ends on the Remind
// dialog with the whole text picked.
test('remind of the Ghoul Priest’s whole text, picked first', async ({ page }) => {
  const remind = page.getByRole('dialog', { name: 'Remind of Ghoul Priest' });
  const wholeText =
    'Whole text Mock text for the screenshots, not the printed card. Each investigator at its location gets -1 Willpower until the end of the round.';

  await test.step('Import a game in which the Ghoul Priest lurks in the Cellar and tap Remind in its details', async () => {
    await resumeImportedGame(
      page,
      'The Ghoul Priest is out',
      ghoulPriestInCellarExport('The Ghoul Priest is out'),
    );
    await page
      .getByRole('figure', { name: 'House' })
      .getByRole('group', { name: 'Cellar' })
      .getByRole('img', { name: /^Ghoul Priest/ })
      .click();
    await page
      .getByRole('dialog', { name: 'Ghoul Priest' })
      .getByRole('button', { name: 'Put a reminder on Ghoul Priest' })
      .click();
  });

  await test.step('The whole text comes first and is picked', async () => {
    await expect(remind.getByRole('radio', { name: wholeText })).toBeChecked();
  });
});

// Journey: a card replaces a location with its set-aside version: Downtown's First Bank of Arkham
// gives way to Arkham Asylum, which comes in unrevealed in its place and is revealed there. It ends
// on Downtown's details, whose Adjust group now offers the set-aside bank back.
test('swap Downtown for its set-aside version and reveal it', async ({ page }) => {
  const arkham = page.getByRole('figure', { name: 'Arkham' });
  const downtown = arkham.getByRole('group', { name: 'Downtown' });
  const details = page.getByRole('dialog', { name: 'Downtown' });

  await test.step('Import a game whose Downtown has its other version set aside', async () => {
    await resumeImportedGame(
      page,
      'Downtown version aside',
      downtownVersionAsideExport('Downtown version aside'),
    );
    await expect(downtown.getByRole('img', { name: 'Unrevealed' })).toBeVisible();
  });

  await test.step('Open Downtown’s details and swap it for its set-aside version', async () => {
    await downtown.getByRole('button', { name: 'Details of Downtown' }).click();
    await details.getByRole('button', { name: 'Swap for the set-aside Downtown' }).click();
    await expect(details.getByRole('button', { name: 'Reveal' })).toBeVisible();
  });

  await test.step('Reveal it: Arkham Asylum’s shroud 4 shows, and Swap offers the bank back', async () => {
    await details.getByRole('button', { name: 'Reveal' }).click();
    await expect(details.getByRole('img', { name: 'Shroud 4' })).toBeVisible();
    await expect(
      details.getByRole('button', { name: 'Swap for the set-aside Downtown' }),
    ).toBeVisible();
  });
});

// Journey: drive down Old Innsmouth Road in Horror in High Gear. As the investigation phase ends,
// Roland Banks picks where his car drives on; the road location it reaches is revealed and puts a
// new one ahead of it, and as the round ends the empty road behind him leaves the map, which fits
// the three road locations left.
test('drive on down the road', async ({ page, pictureOf }) => {
  pictureOf(page.getByRole('region', { name: 'Map' }));
  const road = page.getByRole('figure', { name: 'Old Innsmouth Road' });
  const place = (name: string) => road.getByRole('group', { name, exact: true });
  const car = "Thomas Dawson's Car with Roland Banks in it";

  await test.step('Import a game in which Roland Banks’ first turn is over, his car at Cliffside Road', async () => {
    await resumeImportedGame(page, 'On the road', onTheRoadExport('On the road'));
    await expect(place('Cliffside Road').getByRole('button', { name: car })).toBeVisible();
    await expect(place('Old Innsmouth Road')).toHaveCount(3);
  });

  await test.step('End the investigation phase: Roland Banks drives on to the road ahead, Dimly Lit Road, whose Road 1 puts one more ahead', async () => {
    await page.getByRole('button', { name: 'Next' }).click();
    await page
      .getByRole('dialog', { name: 'Which location does Pedal to the Metal affect?' })
      .getByRole('button', { name: 'Old Innsmouth Road 2' })
      .click();
    await page
      .getByRole('dialog', { name: 'What the game did' })
      .getByRole('button', { name: 'Continue' })
      .click();
    await readNewLocation(page, 'Dimly Lit Road', 'Continue');
    await readNewLocation(page, 'Old Innsmouth Road');
    await expect(place('Dimly Lit Road').getByRole('button', { name: car })).toBeVisible();
    await expect(place('Old Innsmouth Road')).toHaveCount(3);
  });

  await test.step('Play the enemy phase and the upkeep: as the round ends, the road more than one location behind Roland Banks leaves the map', async () => {
    const upkeep = page.getByRole('dialog', { name: 'Upkeep phase' });
    // The answer ended the investigation phase, so the first Next only runs the enemy phase's
    // steps, which find no enemy and show nothing (#3405); the second goes on to the upkeep.
    await page.getByRole('button', { name: 'Next' }).click();
    await page.getByRole('button', { name: 'Next' }).click();
    await upkeep.getByRole('button', { name: 'Done' }).click();
    await expect(upkeep).toBeHidden();
    await expect(place('Cliffside Road')).toBeVisible();
    await expect(place('Dimly Lit Road').getByRole('button', { name: car })).toBeVisible();
    await expect(place('Old Innsmouth Road')).toHaveCount(1);
  });
});
