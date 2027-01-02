import { expect, SAME_ON_A_PHONE, test } from '../fixtures/test';
import type { Locator, Page } from '@playwright/test';
import {
  atticRevealedExport,
  cluesToShareExport,
  extraplanarVisionsExport,
  breachesOnHallwayExport,
  colouredKeysExport,
  floodedHouseExport,
  frozenInFearOnAgendaExport,
  inTheFishingVesselExport,
  litaInTheParlorExport,
  barriersInHouseExport,
  cosmicGatePickedExport,
  cosmosDrawnExport,
  fogOnHallwayExport,
  gatheringStartedForTwoExport,
  emptySpaceLaidExport,
  ghoulPriestEngagedExhaustedExport,
  ghoulPriestExhaustedExport,
  ghoulPriestInCellarExport,
  lockedDoorOnRivertownExport,
  midnightMasksForTwoExport,
  midnightMasksStartedExport,
  wagesOfSinStartedExport,
  rolandHurtExport,
  dissonantVoicesReminderExport,
  rolandThreatenedExport,
  rolandWithAlliesExport,
  rolandWithOneAllyExport,
  rolandWithAlliesEngagedExport,
  houseOpenedExport,
  pathOfThornsFoundExport,
  investigationOpenExport,
  keysPlacedExport,
  labAssistantControlledExport,
  mythosDrawnExport,
  mythosDrawnStepsExport,
  pilesFilledExport,
  twoGhoulsOnTopExport,
  pitViperDefeatedExport,
  pursuitFilledExport,
  twoDecksExport,
  victoryEarnedExport,
  studyCluesTakenExport,
  maskedHunterTurnedExport,
  resumeImportedGame,
  roomsInFrontExport,
  beforeFourthMythosExport,
} from '../fixtures/saved_games';
import { headerSlots } from '../fixtures/game_regions';
import { dragTo } from '../fixtures/drag';
import { readNewLocation } from '../fixtures/location_pages';
import { takeTheWounds } from '../fixtures/wounds';
import { placeInvestigators, showChangesAsPages } from '../fixtures/settings';
import { readPinnedNotes } from '../fixtures/pinned_notes';

/** Why a table skin or card style is pictured on the tablet only: it is a look, not a layout. */
const ONE_PICTURE_PER_LOOK =
  'A table or card style looks the same on a phone; one picture of each is enough.';

// The game screen's main situations, each photographed as it ends; its corner cases are
// checked by their DOM alone in `e2e/states/game_screen.spec.ts` (coding guidelines §3).

test('the house map with Roland Banks in the Hallway', async ({ page }) => {
  await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));

  const hallway = page
    .getByRole('figure', { name: 'House' })
    .getByRole('group', { name: 'Hallway' });
  await expect(hallway.getByRole('img', { name: 'Roland Banks' })).toBeVisible();
});

// The house map would leave the investigators the foot of the table; the players keep them on the
// right instead (Settings, "Investigators").
test('the house map with Roland Banks in a column on its right, where the players keep him', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'A phone has a layout of its own.');
  await placeInvestigators(page, 'side');
  await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));

  const hallway = page
    .getByRole('figure', { name: 'House' })
    .getByRole('group', { name: 'Hallway' });
  await expect(hallway.getByRole('img', { name: 'Roland Banks' })).toBeVisible();
});

// Zoomed in as far as the map goes, its tiles are drawn wide enough to reach the near level
// (ML.6b): each tile lays itself out like its card, the art on top, the shroud and clues under
// it, and the Hallway's card text on the page below; the mock catalog prints none for the others.
test('the house map zoomed in to the near level, each tile laid out like its card', async ({
  page,
  pictureOf,
  isMobile,
}) => {
  test.skip(
    isMobile,
    'a phone rarely zooms a tile to the near level; its location mode prints the text',
  );
  pictureOf(page.getByRole('region', { name: 'Map' }));
  await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));
  const house = page.getByRole('figure', { name: 'House' });
  const hallway = house.getByRole('group', { name: 'Hallway' });

  // Three presses zoom as far as the map goes (`MAX_ZOOM`). The tile's first rect is measured,
  // as the group's box takes in the whole scan its art crops.
  const tile = hallway.locator('rect').first();
  await zoomInAndSettle(house, tile);
  await zoomInAndSettle(house, tile);
  await zoomInAndSettle(house, tile);

  await expect(hallway.getByRole('region', { name: 'Card text' })).toContainText(
    'Mock text for the screenshots',
  );
});

test('the rooms in front of Roland Banks and Daisy Walker, each in their own lane', async ({
  page,
}) => {
  await resumeImportedGame(page, 'Rooms in front', roomsInFrontExport('Rooms in front'));

  await expect(page.getByRole('group', { name: 'In front of Daisy Walker' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Attic' })).toBeVisible();
});

test('Roland Banks controlling a Laboratory Assistant, their hand size of 10 a counter on their card', async ({
  page,
}) => {
  await resumeImportedGame(
    page,
    'Laboratory Assistant',
    labAssistantControlledExport('Laboratory Assistant'),
  );

  const roland = page.getByRole('region', { name: 'Roland Banks' });
  await expect(roland.getByRole('img', { name: 'Hand size 10' })).toBeVisible();
});

test('Roland Banks with two allies in slim rows side by side, the Fake Hound one wound from defeat', async ({
  page,
  pictureOf,
}) => {
  await resumeImportedGame(page, 'Two allies', rolandWithAlliesExport('Two allies'));

  const roland = page.getByRole('region', { name: 'Roland Banks' });
  pictureOf(roland);
  const allies = roland.getByRole('list', { name: 'Allies and assets' });
  await expect(allies.getByRole('img', { name: '1 of 3 health left' })).toBeVisible();
  await expect(allies.getByRole('img', { name: '1 of 2 sanity left' })).toBeVisible();
  await expect(
    allies.getByRole('button', { name: 'Put an ally or asset into play' }),
  ).toBeVisible();
});

test('Roland Banks with one ally, its name and health and sanity in full beside the portrait', async ({
  page,
  pictureOf,
}) => {
  await resumeImportedGame(page, 'One ally', rolandWithOneAllyExport('One ally'));

  const roland = page.getByRole('region', { name: 'Roland Banks' });
  pictureOf(roland);
  const allies = roland.getByRole('list', { name: 'Allies and assets' });
  const name = allies.getByRole('button', { name: 'Read Fake Hound' });
  await expect(name).toHaveText('Fake Hound');
  // A name cut short to an ellipsis would scroll wider than its box.
  expect(await name.evaluate((button) => button.scrollWidth <= button.clientWidth)).toBe(true);
  await expect(allies.getByRole('img', { name: '2 of 3 health left' })).toBeVisible();
});

test('the allies to put into play, opened from the + after Roland Banks’ allies', async ({
  page,
  pictureOf,
  isMobile,
}) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  await resumeImportedGame(page, 'Two allies', rolandWithAlliesExport('Two allies'));

  await page
    .getByRole('region', { name: 'Roland Banks' })
    .getByRole('button', { name: 'Put an ally or asset into play' })
    .click();

  const dialog = page.getByRole('dialog', { name: 'Into play for Roland Banks' });
  pictureOf(dialog);
  await expect(dialog.getByRole('button', { name: 'Fake Constable' })).toBeVisible();
});

test('the Attic’s connections ticked in the menu its line opens, the Parlor connected as a card connects them', async ({
  page,
}) => {
  await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));
  await page.getByRole('figure', { name: 'House' }).getByRole('group', { name: 'Attic' }).click();
  const details = page
    .getByRole('dialog', { name: 'Attic' })
    .or(page.getByRole('region', { name: 'Attic' }));

  // The line on a tablet, the pencil beside the × on a phone.
  await details
    .getByRole('region', { name: 'Connected to' })
    .getByRole('button')
    .or(details.getByRole('button', { name: 'Change connections' }))
    .click();
  const connections = details.getByRole('list', { name: 'Change connections' });
  await connections.getByRole('button', { name: 'Parlor' }).click();

  await expect(connections.getByRole('button', { name: 'Parlor' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await connections.scrollIntoViewIfNeeded();
});

test('Roland Banks’ card opened whole from its art, to read its abilities', async ({ page }) => {
  await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));

  await page
    .getByRole('region', { name: 'Roland Banks' })
    .getByRole('button', { name: "Show Roland Banks's card" })
    .click();

  const card = page.getByRole('dialog', { name: 'Roland Banks' });
  await expect(card.getByRole('heading', { name: 'Roland Banks' })).toBeVisible();
  await expect(card.getByRole('button', { name: 'Combat 4' })).toBeVisible();
});

test('Roland Banks with four treacheries and the Ghoul Priest, scrolled on to the Ghoul Priest', async ({
  page,
}) => {
  await resumeImportedGame(
    page,
    'Roland Banks threatened',
    rolandThreatenedExport('Roland Banks threatened'),
  );

  const roland = page.getByRole('region', { name: 'Roland Banks' });
  const threatArea = roland.getByRole('list', { name: 'Threat area' });
  const ghoulPriest = threatArea.getByRole('listitem', {
    name: 'Ghoul Priest, 3 of 5 health left, 2 damage',
  });
  await expect(threatArea.getByRole('listitem')).toHaveCount(5);
  await expect(ghoulPriest).not.toBeInViewport({ ratio: 1 });

  // A photograph lies turned a little, so a hair of its corner reaches past the strip's edge.
  const wholeButItsCorner = { ratio: 0.95 };
  // How many cards a press moves on by depends on how many fit beside the panel.
  await expect(async () => {
    await roland.getByRole('button', { name: 'Later cards in the threat area' }).click();
    await expect(ghoulPriest).toBeInViewport({ ...wholeButItsCorner, timeout: 1_000 });
  }).toPass();
});

test('the Hallway’s details on Roland Banks’ turn, its upright card beside the page', async ({
  page,
}) => {
  await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));

  await page.getByRole('figure', { name: 'House' }).getByRole('group', { name: 'Hallway' }).click();

  // A dialog on a tablet, the location mode in place of the map on a phone.
  const details = page
    .getByRole('dialog', { name: 'Hallway' })
    .or(page.getByRole('region', { name: 'Hallway' }));
  // An upright card in the dialog; on the phone the map's tile, a group, since its strips are buttons.
  await expect(details.getByLabel('The card of Hallway')).toBeVisible();
  await expect(details.getByRole('button', { name: 'Investigate · 1 action' })).toBeVisible();
});

test('the Hallway’s upright card without its picture, Obscuring Fog raising its shroud by 2', async ({
  page,
  pictureOf,
  isMobile,
}) => {
  test.skip(
    isMobile,
    'A phone opens the location in its location mode, whose card is the map’s tile.',
  );
  // Without its picture the details show our drawing of the card.
  await page.route('**/bundles/cards/**', (route) => route.abort());
  await resumeImportedGame(page, 'Fog in the Hallway', fogOnHallwayExport('Fog in the Hallway'));

  await page.getByRole('figure', { name: 'House' }).getByRole('group', { name: 'Hallway' }).click();

  const card = page.getByRole('dialog', { name: 'Hallway' }).getByLabel('The card of Hallway');
  pictureOf(card);
  await expect(card.getByLabel('Shroud 3, printed 1')).toBeVisible();
});

test('the unrevealed Parlor’s upright card without its picture', async ({
  page,
  pictureOf,
  isMobile,
}) => {
  test.skip(
    isMobile,
    'A phone opens the location in its location mode, whose card is the map’s tile.',
  );
  // Without its picture the details show our drawing of the card.
  await page.route('**/bundles/cards/**', (route) => route.abort());
  await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));

  await page.getByRole('figure', { name: 'House' }).getByRole('group', { name: 'Parlor' }).click();

  const card = page.getByRole('dialog', { name: 'Parlor' }).getByLabel('The card of Parlor');
  pictureOf(card);
  await expect(card.getByText('Unrevealed')).toBeVisible();
});

test('the Attic revealed as Roland Banks enters it, its card beside the page with what it prints', async ({
  page,
}) => {
  await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));
  const house = page.getByRole('figure', { name: 'House' });

  await dragTo(
    page,
    house.getByRole('group', { name: 'Hallway' }).getByRole('img', { name: 'Roland Banks' }),
    house.getByRole('group', { name: 'Attic' }),
  );

  // The Attic's page comes before the horror it asks Roland Banks to take.
  const attic = page.getByRole('dialog', { name: 'Attic' });
  await expect(attic.locator('hgroup > p')).toHaveText('Round 1, Investigation · revealed');
  await expect(attic.getByRole('region', { name: 'Card text' })).toContainText(
    'A mock effect after you enter the Attic',
  );
});

test('Trapped’s full card offline, its story printed on its page above its objective', async ({
  page,
  pictureOf,
  isMobile,
}) => {
  test.skip(isMobile, 'A phone opens the act in its detail view, which prints no text yet.');
  // Without its picture the details show our drawing of the card, which prints the card's text.
  await page.route('**/bundles/cards/**', (route) => route.abort());
  await resumeImportedGame(page, 'Trapped', studyCluesTakenExport('Trapped'));

  await page.getByRole('region', { name: 'Act' }).getByRole('button', { name: 'Trapped' }).click();

  const card = page.getByRole('dialog', { name: 'Trapped' }).locator('[data-part="subject"]');
  pictureOf(card);
  await expect(card.locator('blockquote')).toHaveText(
    "A mock story for the screenshots, not the printed card's, told above its objective.",
  );
  await expect(card.getByText('Objective', { exact: true })).toBeVisible();
});

test.describe('each table with its own playmat', () => {
  test.use({ realPlaymats: true });

  test('the house map on the From the deep table', async ({ page, pictureOf, isMobile }) => {
    test.skip(isMobile, ONE_PICTURE_PER_LOOK);
    pictureOf(page.getByRole('region', { name: 'Map' }));
    await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));

    await expect(page.getByRole('region', { name: 'Roland Banks', exact: true })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-skin', 'deep');
  });

  test('the house map on the parchment table', async ({ page, pictureOf, isMobile }) => {
    test.skip(isMobile, ONE_PICTURE_PER_LOOK);
    pictureOf(page.getByRole('region', { name: 'Map' }));
    await page.goto('/#/settings');
    await page.getByRole('radio', { name: 'Parchment' }).check();
    await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));

    await expect(page.getByRole('region', { name: 'Roland Banks', exact: true })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });

  for (const { skin, code } of [
    { skin: 'Night and brass', code: 'nightAndBrass' },
    { skin: 'The Stars Are Right', code: 'stars' },
    { skin: 'Sunken R’lyeh', code: 'rlyeh' },
  ]) {
    test(`the house map on the ${skin} table`, async ({ page, pictureOf, isMobile }) => {
      test.skip(isMobile, ONE_PICTURE_PER_LOOK);
      pictureOf(page.getByRole('region', { name: 'Map' }));
      await page.goto('/#/settings');
      await page.getByRole('radio', { name: skin }).check();
      await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));

      await expect(page.getByRole('region', { name: 'Roland Banks', exact: true })).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('data-skin', code);
    });
  }
});

test('the house map in the card pictures style, the clues left on each card', async ({
  page,
  pictureOf,
  isMobile,
}) => {
  test.skip(isMobile, ONE_PICTURE_PER_LOOK);
  pictureOf(page.getByRole('region', { name: 'Map' }));
  await page.goto('/#/settings');
  await page.getByLabel('Card style').selectOption('Card pictures');
  await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));

  const hallway = page
    .getByRole('figure', { name: 'House' })
    .getByRole('group', { name: 'Hallway' });
  await expect(hallway.getByRole('img', { name: 'Clues 0' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-card-theme', 'pictures');
  await expect(page.locator('[data-card="scenario"]')).toHaveAttribute('data-picture', 'shown');
});

test('Roland Banks’ boosted skills on his card picture, the printed skill icons left uncovered', async ({
  page,
  pictureOf,
  isMobile,
}) => {
  test.skip(isMobile, ONE_PICTURE_PER_LOOK);
  const roland = page.getByRole('region', { name: 'Roland Banks', exact: true });
  const card = page.getByRole('dialog', { name: 'Roland Banks' }).getByRole('article');
  pictureOf(card);
  await page.goto('/#/settings');
  await page.getByLabel('Card style').selectOption('Card pictures');
  await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));

  await roland.getByRole('button', { name: /^Combat/ }).dblclick();
  const bubble = page.getByRole('complementary', { name: 'Roland Banks · Combat boost' });
  await bubble.getByRole('button', { name: 'Raise the Combat boost' }).click();
  await bubble.getByRole('button', { name: 'Raise the Combat boost' }).click();
  await page.keyboard.press('Escape');

  await roland.getByRole('button', { name: "Show Roland Banks's card" }).click();

  await expect(card.getByRole('button', { name: 'Combat 6, boosted +2' })).toBeVisible();
  await expect(card).toHaveAttribute('data-picture', 'shown');
});

test('the house map in the Eldritch card style', async ({ page, pictureOf, isMobile }) => {
  test.skip(isMobile, ONE_PICTURE_PER_LOOK);
  pictureOf(page.getByRole('region', { name: 'Map' }));
  await page.goto('/#/settings');
  await page.getByLabel('Card style').selectOption('Eldritch');
  await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));

  await expect(page.getByRole('region', { name: 'Roland Banks', exact: true })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-card-theme', 'eldritch');
});

test('the Ghoul Priest in the Cellar, its token cut from the card art', async ({
  page,
  pictureOf,
}) => {
  pictureOf(page.getByRole('region', { name: 'Map' }));
  await resumeImportedGame(
    page,
    'The Ghoul Priest is out',
    ghoulPriestInCellarExport('The Ghoul Priest is out'),
  );

  const cellar = page.getByRole('figure', { name: 'House' }).getByRole('group', { name: 'Cellar' });
  const priest = cellar.getByRole('img', { name: /^Ghoul Priest/ });
  await expect(priest.locator('[data-part="avatar"]')).toHaveAttribute('data-picture', 'shown');
});

test('the Ghoul Priest exhausted in the Cellar, its picture greyed on its side in a grey ring', async ({
  page,
  pictureOf,
}) => {
  pictureOf(page.getByRole('region', { name: 'Map' }));
  await resumeImportedGame(
    page,
    'The Ghoul Priest is exhausted',
    ghoulPriestExhaustedExport('The Ghoul Priest is exhausted'),
  );

  const cellar = page.getByRole('figure', { name: 'House' }).getByRole('group', { name: 'Cellar' });
  const priest = cellar.getByRole('img', { name: 'Ghoul Priest, exhausted' });
  await expect(priest.locator('[data-part="avatar"]')).toHaveAttribute('data-picture', 'shown');
});

test('the Ghoul Priest exhausted while engaged with Roland Banks, its card grey in his threat area', async ({
  page,
  pictureOf,
}) => {
  const roland = page.getByRole('region', { name: 'Roland Banks' });
  pictureOf(roland.getByRole('list', { name: 'Threat area' }));
  await resumeImportedGame(
    page,
    'The Ghoul Priest is exhausted, engaged',
    ghoulPriestEngagedExhaustedExport('The Ghoul Priest is exhausted, engaged'),
  );

  await expect(
    roland
      .getByRole('list', { name: 'Threat area' })
      .getByRole('listitem', { name: /^Ghoul Priest, .*exhausted$/ }),
  ).toBeVisible();
});

test('empty space right of the Attic and the Cellar, as facedown cards in the Cosmos', async ({
  page,
  pictureOf,
}) => {
  pictureOf(page.getByRole('region', { name: 'Map' }));
  await resumeImportedGame(page, 'Empty space', emptySpaceLaidExport('Empty space'));

  const house = page.getByRole('figure', { name: 'House' });
  await expect(house.getByRole('img', { name: 'Empty space' })).toHaveCount(2);
});

test('the two cards drawn from the Cosmos as a tray, each with its instruction and whether it can connect', async ({
  page,
  pictureOf,
  isMobile,
}) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  const tray = page.getByRole('dialog', { name: 'Which drawn location do you put into play?' });
  pictureOf(tray);
  await resumeImportedGame(page, 'Cosmos drawn', cosmosDrawnExport('Cosmos drawn'));

  await expect(tray.getByRole('listitem')).toHaveCount(2);
  await expect(tray.getByText('Can connect')).toHaveCount(2);
});

test('the free sides of the Cosmic Ingress lit on the map for the Cosmic Gate to connect', async ({
  page,
  pictureOf,
}) => {
  pictureOf(page.getByRole('region', { name: 'Map' }));
  await resumeImportedGame(page, 'Cosmic Gate', cosmicGatePickedExport('Cosmic Gate'));

  const cosmos = page.getByRole('figure', { name: 'The Cosmos' });
  await expect(cosmos.locator('[data-answer]')).toHaveCount(4);
});

test('the Attic revealed, its forced horror, Victory 1 and a reminder as pills under its name', async ({
  page,
  pictureOf,
}) => {
  pictureOf(page.getByRole('region', { name: 'Map' }));
  await resumeImportedGame(
    page,
    'The Attic is revealed',
    atticRevealedExport('The Attic is revealed'),
  );

  const attic = page.getByRole('figure', { name: 'House' }).getByRole('group', { name: 'Attic' });
  const pills = attic.getByRole('list', { name: 'Abilities and reminders' });
  await expect(
    pills.getByRole('img', { name: 'Forced: after you enter it, take 1 horror' }),
  ).toBeVisible();
  await expect(pills.getByRole('img', { name: 'Victory 1' })).toBeVisible();
  await expect(pills.getByRole('listitem', { name: 'Reminder: Smoke-filled' })).toBeVisible();
});

test('the Attic cleared of its clues, its Victory 1 pill turned brass with a check', async ({
  page,
  pictureOf,
  isMobile,
}) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  const attic = page.getByRole('figure', { name: 'House' }).getByRole('group', { name: 'Attic' });
  pictureOf(attic);
  await resumeImportedGame(page, 'Victory earned', victoryEarnedExport('Victory earned'));

  await expect(
    attic
      .getByRole('list', { name: 'Abilities and reminders' })
      .getByRole('img', { name: 'Victory 1, cleared' }),
  ).toBeVisible();
});

test('Obscuring Fog attached to the Hallway, named on a strip tucked under the tile’s foot', async ({
  page,
  pictureOf,
}) => {
  pictureOf(page.getByRole('region', { name: 'Map' }));
  await resumeImportedGame(page, 'Fog in the Hallway', fogOnHallwayExport('Fog in the Hallway'));

  const hallway = page
    .getByRole('figure', { name: 'House' })
    .getByRole('group', { name: 'Hallway' });
  const strips = hallway.getByRole('list', { name: 'Attached' }).getByRole('listitem');
  await expect(strips).toHaveCount(1);
  await expect(strips).toContainText('Obscuring Fog');
  await expect(strips.getByRole('img', { name: 'Shroud +2' })).toBeVisible();
  await expect(
    strips.getByRole('img', {
      name: 'Forced: after a successful investigation, discard this card',
    }),
  ).toBeVisible();
});

test('a doom and a horror in a row on the Hallway’s foot, Obscuring Fog’s strip below them', async ({
  page,
  pictureOf,
}) => {
  pictureOf(page.getByRole('region', { name: 'Map' }));
  await resumeImportedGame(page, 'Fog in the Hallway', fogOnHallwayExport('Fog in the Hallway'));
  const hallway = page
    .getByRole('figure', { name: 'House' })
    .getByRole('group', { name: 'Hallway' });
  const bubble = page.getByRole('complementary', { name: 'Hallway' });

  await hallway.dblclick();
  await bubble.getByRole('button', { name: 'Add doom' }).click();
  await bubble
    .getByRole('group', { name: 'Tokens to place' })
    .getByRole('button', { name: 'Add horror' })
    .click();
  await page.keyboard.press('Escape');

  await expect(hallway.getByRole('img', { name: 'Doom 1' })).toBeVisible();
  await expect(hallway.getByRole('img', { name: '1 horror' })).toBeVisible();
});

test('2 breaches beside a doom on the Hallway’s foot, a violet rift on each token', async ({
  page,
  pictureOf,
}) => {
  pictureOf(page.getByRole('region', { name: 'Map' }));
  await resumeImportedGame(
    page,
    'Breaches in the Hallway',
    breachesOnHallwayExport('Breaches in the Hallway'),
  );

  await expect(
    page
      .getByRole('figure', { name: 'House' })
      .getByRole('group', { name: 'Hallway' })
      .getByRole('img', { name: '2 breaches' }),
  ).toBeVisible();
});

test('the blue key on the Hallway, a face-down key on the Attic and the green key with Roland Banks', async ({
  page,
  pictureOf,
}) => {
  pictureOf(page.getByRole('region', { name: 'Map' }));
  await resumeImportedGame(page, 'Coloured keys', colouredKeysExport('Coloured keys'));
  const house = page.getByRole('figure', { name: 'House' });

  await expect(
    house.getByRole('group', { name: 'Hallway' }).getByRole('img', { name: 'Blue key' }),
  ).toBeVisible();
  await expect(
    house.getByRole('group', { name: 'Attic' }).getByRole('img', { name: 'Face-down key' }),
  ).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Roland Banks' }).getByRole('img', { name: 'Green key' }),
  ).toBeVisible();
});

test('the Hallway fully flooded and the Attic partially, water nearly to the top of the art or to its middle', async ({
  page,
  pictureOf,
}) => {
  pictureOf(page.getByRole('region', { name: 'Map' }));
  await resumeImportedGame(page, 'A flooded house', floodedHouseExport('A flooded house'));
  const house = page.getByRole('figure', { name: 'House' });

  await expect(
    house.getByRole('group', { name: 'Hallway' }).getByRole('img', { name: 'Fully flooded' }),
  ).toBeVisible();
  await expect(
    house.getByRole('group', { name: 'Attic' }).getByRole('img', { name: 'Partially flooded' }),
  ).toBeVisible();
});

test('Lita Chantler standing in the Parlor with 2 clues, under a Ghoul Minion, as a pale-ringed token', async ({
  page,
  pictureOf,
  isMobile,
}) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  const parlor = page.getByRole('figure', { name: 'House' }).getByRole('group', { name: 'Parlor' });
  pictureOf(parlor);
  await resumeImportedGame(page, 'Lita in the Parlor', litaInTheParlorExport('Lita in the Parlor'));

  await expect(parlor.getByRole('button', { name: 'Lita Chantler, 2 clues' })).toBeVisible();
});

test('Roland Banks in the Fishing Vessel at Churning Waters, two unrevealed islands above it and three below', async ({
  page,
  pictureOf,
  isMobile,
}) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  pictureOf(page.getByRole('region', { name: 'Map' }));
  await resumeImportedGame(
    page,
    'In the Fishing Vessel',
    inTheFishingVesselExport('In the Fishing Vessel'),
  );

  await expect(
    page
      .getByRole('figure', { name: 'Devil Reef' })
      .getByRole('button', { name: 'Fishing Vessel with Roland Banks in it' }),
  ).toBeVisible();
});

test('2 barriers between the Hallway and the Attic and 1 between the Hallway and the Parlor, each a resource token on a dashed line', async ({
  page,
  pictureOf,
}) => {
  pictureOf(page.getByRole('region', { name: 'Map' }));
  await resumeImportedGame(
    page,
    'Barriers in the house',
    barriersInHouseExport('Barriers in the house'),
  );
  const house = page.getByRole('figure', { name: 'House' });

  await expect(
    house.getByRole('img', { name: '2 barriers between Hallway and Attic' }),
  ).toBeVisible();
  await expect(
    house.getByRole('img', { name: '1 barrier between Hallway and Parlor' }),
  ).toBeVisible();
});

test('the Hallway’s details with Obscuring Fog attached, on a strip under its card’s foot on a phone', async ({
  page,
}) => {
  await resumeImportedGame(page, 'Fog in the Hallway', fogOnHallwayExport('Fog in the Hallway'));
  await page.getByRole('figure', { name: 'House' }).getByRole('group', { name: 'Hallway' }).click();
  // A dialog on a tablet, the location mode in place of the map on a phone.
  const details = page
    .getByRole('dialog', { name: 'Hallway' })
    .or(page.getByRole('region', { name: 'Hallway' }));

  await expect(details.getByRole('button', { name: 'Read Obscuring Fog' })).toBeVisible();
});

test('Obscuring Fog read from the Hallway’s details, its game text printed on its card', async ({
  page,
}) => {
  await resumeImportedGame(page, 'Fog in the Hallway', fogOnHallwayExport('Fog in the Hallway'));
  await page.getByRole('figure', { name: 'House' }).getByRole('group', { name: 'Hallway' }).click();
  // A dialog on a tablet, the location mode in place of the map on a phone.
  const details = page
    .getByRole('dialog', { name: 'Hallway' })
    .or(page.getByRole('region', { name: 'Hallway' }));

  await details.getByRole('button', { name: 'Read Obscuring Fog' }).click();

  await expect(
    page
      .getByRole('dialog', { name: 'Obscuring Fog' })
      .getByText('Mock text for the screenshots, not the printed card.'),
  ).toBeVisible();
});

test('the house map in the Night and brass card style', async ({ page, pictureOf, isMobile }) => {
  test.skip(isMobile, ONE_PICTURE_PER_LOOK);
  pictureOf(page.getByRole('region', { name: 'Map' }));
  await page.goto('/#/settings');
  await page.getByLabel('Card style').selectOption('Night and brass');
  await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));

  await expect(page.getByRole('region', { name: 'Roland Banks', exact: true })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-card-theme', 'nightAndBrass');
});

test("the play screen's menu open: the game's own entries, then All games and Settings, no table skins", async ({
  page,
}) => {
  await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));

  await page.getByRole('button', { name: 'Menu' }).click();

  const menu = page.getByRole('navigation', { name: 'Main' });
  await expect(menu.getByRole('link', { name: 'Settings' })).toBeVisible();
});

test('the game log after two rounds, scrolled to the newest step under its round and phase, what the app tells the players above', async ({
  page,
  isMobile,
}) => {
  await resumeImportedGame(page, 'Two rounds', mythosDrawnStepsExport('Two rounds'));

  // A phone keeps the log in the header's menu.
  if (isMobile) await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'Game log' }).click();

  const log = page.getByRole('dialog', { name: 'Game log' });
  const newestRound = log.getByRole('listitem', { name: 'Round 3 · Investigation' });
  await expect(newestRound.getByRole('heading')).toBeInViewport();
  await expect(newestRound.getByRole('listitem').last()).toBeInViewport();
  await expect(log.getByRole('combobox', { name: 'What the app tells you' })).toHaveValue(
    'display',
  );
  const mythos = log.getByRole('listitem', { name: 'Round 3 · Mythos' });
  // The line alone, without "(mythos phase)" after it.
  await expect(
    mythos.getByRole('listitem').filter({ hasText: /^1 doom on What's Going On\?!$/ }),
  ).toBeVisible();
});

test("the upkeep on one page: Roland Banks' readying, draw, resource and hand size to tick", async ({
  page,
  pictureOf,
  isMobile,
}) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  pictureOf(page.getByRole('dialog', { name: 'Upkeep phase' }));
  await resumeImportedGame(
    page,
    'The house is open',
    houseOpenedExport('The house is open', { atTable: true }),
  );

  await page.getByRole('button', { name: 'End turn' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();

  const upkeep = page.getByRole('dialog', { name: 'Upkeep phase' });
  await expect(upkeep.getByRole('group', { name: 'Roland Banks' }).locator('label')).toHaveText([
    'Ready your exhausted cards',
    'Draw 1 card',
    'Gain 1 resource',
    'Discard down to your hand size of 8 cards',
  ]);
});

test("the upkeep's warning on Done with Roland Banks' resource unticked", async ({
  page,
  pictureOf,
}) => {
  pictureOf(page.getByRole('dialog', { name: 'Upkeep phase' }));
  await resumeImportedGame(
    page,
    'The house is open',
    houseOpenedExport('The house is open', { atTable: true }),
  );
  await page.getByRole('button', { name: 'End turn' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();

  const upkeep = page.getByRole('dialog', { name: 'Upkeep phase' });
  await upkeep.getByRole('checkbox', { name: 'Ready your exhausted cards' }).check();
  await upkeep.getByRole('checkbox', { name: 'Draw 1 card' }).check();
  await upkeep.getByRole('button', { name: 'Done' }).click();

  await expect(upkeep.getByRole('alert')).toHaveText(
    'Roland Banks gains no resource this round. Tick it, or press Done again to go on without it.',
  );
});

test('the opening hands at the table as The Gathering starts, asked once for each investigator', async ({
  page,
  pictureOf,
  isMobile,
}) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  pictureOf(page.getByRole('dialog', { name: 'At the table' }));
  await resumeImportedGame(page, 'Just set up', gatheringStartedForTwoExport('Just set up'));

  const atTheTable = page.getByRole('dialog', { name: 'At the table' });
  const openingHand = [
    'Draw your opening hand of 5 cards set aside each weakness you draw, draw another, and shuffle the weaknesses back once your hand is set',
    'Take a mulligan if you like set aside any of them, draw as many again, then shuffle them back',
  ];
  await expect(
    atTheTable.getByRole('group', { name: 'Each investigator' }).locator('label'),
  ).toHaveText(openingHand);
});

test('Roland Banks’ willpower test before a token is drawn, the draw button in its place', async ({
  page,
}) => {
  await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));

  await page
    .getByRole('region', { name: 'Roland Banks' })
    .getByRole('button', { name: /^Willpower/ })
    .click();
  const test = page.getByRole('dialog', { name: /^Skill test/ });

  await expect(test.getByRole('button', { name: 'Draw a token' })).toBeVisible();
});

test('Roland Banks playing a card, 3 of his 5 resources tapped to pay it', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));

  await page
    .getByRole('region', { name: 'Roland Banks' })
    .getByRole('button', { name: 'Play a card' })
    .click();
  const sheet = page.getByRole('dialog', { name: 'Play a card' });
  await sheet.getByRole('button', { name: 'resource 3' }).click();

  await expect(sheet.getByRole('button', { name: 'Play · pay 3' })).toBeEnabled();
});

test('Roland Banks’ health bubble, opened by a double tap on his heart', async ({ page }) => {
  await resumeImportedGame(page, 'Roland Banks hurt', rolandHurtExport('Roland Banks hurt'));

  await page
    .getByRole('region', { name: 'Roland Banks' })
    .getByRole('img', { name: '6/9' })
    .dblclick();

  await expect(
    page
      .getByRole('complementary', { name: 'Roland Banks · Health' })
      .getByRole('button', { name: 'Heal damage' }),
  ).toBeEnabled();
});

test('the refusal of moving on during Roland Banks’ turn, a red note pinned to Next', async ({
  page,
}) => {
  await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));

  await page.getByRole('button', { name: 'Next' }).click();

  await expect(page.getByRole('complementary', { name: 'Not possible' })).toContainText(
    'Finish Roland Banks’s turn first.',
  );
});

test('the refusal of moving on during Roland Banks’ turn, a small page centred over the board', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  await showChangesAsPages(page);
  await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));

  await page.getByRole('button', { name: 'Next' }).click();

  await expect(page.getByRole('dialog', { name: 'Not possible' })).toContainText(
    'Finish Roland Banks’s turn first.',
  );
});

test('the refusal at the foot of the map once the players keep the board free', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  await showChangesAsPages(page);
  await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));
  await page.getByRole('button', { name: 'Next' }).click();
  const refusal = page.getByRole('dialog', { name: 'Not possible' });

  await refusal.getByRole('checkbox', { name: 'Show as notification' }).check();

  // Beside the board, the map's controls take a tap again.
  // A trial tap fails while a modal page covers the board.
  await page.getByRole('button', { name: 'Next' }).click({ trial: true });
  await expect(refusal.getByRole('checkbox', { name: 'Show as notification' })).toBeChecked();
});

test('the decision dialog asking for the result of an investigation, a token drawn', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  await resumeImportedGame(page, 'Investigating', investigationOpenExport('Investigating'));
  const decision = page.getByRole('dialog', { name: 'Investigate Hallway' });

  await decision.getByRole('button', { name: 'Draw a token' }).click();

  await expect(decision.getByRole('status')).toBeVisible();
});

test('Roland Banks spending a resource while the investigation decision is lowered, his resource bubble on the table', async ({
  page,
}) => {
  await resumeImportedGame(page, 'Investigating', investigationOpenExport('Investigating'));
  const decision = page.getByRole('dialog', { name: 'Investigate Hallway' });
  const roland = page.getByRole('region', { name: 'Roland Banks' });

  await decision.getByRole('button', { name: 'Lower to reach the board' }).click();
  await roland.locator('[data-stat="resources"] dd > *').dblclick();
  const bubble = page.getByRole('complementary', { name: 'Roland Banks · Resources' });
  await bubble.getByRole('button', { name: 'Spend a resource' }).click();

  await expect(bubble.getByText('4', { exact: true })).toBeVisible();
});

test('the investigation decision lowered to reach the board, its title left in a strip along the bottom', async ({
  page,
}) => {
  await resumeImportedGame(page, 'Investigating', investigationOpenExport('Investigating'));
  const decision = page.getByRole('dialog', { name: 'Investigate Hallway' });

  await decision.getByRole('button', { name: 'Lower to reach the board' }).click();

  await expect(decision.getByRole('button', { name: 'Draw a token' })).toBeHidden();
});

test("the Ghoul Priest's details opened from its card on Roland Banks' turn, both Frozen in Fear raising the fight to 3 actions", async ({
  page,
}) => {
  await resumeImportedGame(
    page,
    'Roland Banks threatened',
    rolandThreatenedExport('Roland Banks threatened'),
  );
  const roland = page.getByRole('region', { name: 'Roland Banks' });
  await roland.getByRole('button', { name: 'Later cards in the threat area' }).click();

  await roland.getByRole('button', { name: 'Details of Ghoul Priest' }).click();

  const details = page.getByRole('dialog', { name: 'Ghoul Priest' });
  await expect(details.getByRole('button', { name: 'Fight · 3 actions' })).toBeVisible();
  await expect(details.getByRole('button', { name: 'Defeat' })).toBeVisible();
});

test("the Ghoul Priest's rarer corrections opened behind ⋮ More on a phone, Mark evaded by Roland Banks among them", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'a tablet or computer shows every pill in the row');
  await resumeImportedGame(
    page,
    'Roland Banks threatened',
    rolandThreatenedExport('Roland Banks threatened'),
  );
  const roland = page.getByRole('region', { name: 'Roland Banks' });
  await roland.getByRole('button', { name: 'Later cards in the threat area' }).click();
  await roland.getByRole('button', { name: 'Details of Ghoul Priest' }).click();

  const details = page.getByRole('dialog', { name: 'Ghoul Priest' });
  await details.getByRole('button', { name: 'More ways to adjust Ghoul Priest' }).click();

  const tray = details.getByRole('complementary', { name: 'More ways to adjust Ghoul Priest' });
  await expect(tray.getByRole('button', { name: 'Mark evaded by Roland Banks' })).toBeVisible();
  await expect(tray.getByRole('button', { name: 'Put a reminder on Ghoul Priest' })).toBeVisible();
});

test('a reminder put on the Ghoul Priest from its ⋮ More tray on a phone, listed on its page', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'a tablet or computer shows Remind in the row');
  await resumeImportedGame(
    page,
    'Roland Banks threatened',
    rolandThreatenedExport('Roland Banks threatened'),
  );
  const roland = page.getByRole('region', { name: 'Roland Banks' });
  await roland.getByRole('button', { name: 'Later cards in the threat area' }).click();
  await roland.getByRole('button', { name: 'Details of Ghoul Priest' }).click();
  const details = page.getByRole('dialog', { name: 'Ghoul Priest' });
  await details.getByRole('button', { name: 'More ways to adjust Ghoul Priest' }).click();
  await details.getByRole('button', { name: 'Put a reminder on Ghoul Priest' }).click();

  const remind = page.getByRole('dialog', { name: 'Remind of Ghoul Priest', exact: true });
  await remind.getByRole('textbox', { name: 'Your words' }).fill('Cannot be evaded this round.');
  await expect(remind.getByRole('radio', { name: 'Your own words' })).toBeChecked();
  await remind.getByRole('button', { name: 'Remind', exact: true }).click();
  await expect(remind).toHaveCount(0);

  await expect(details.getByText('Cannot be evaded this round.')).toBeVisible();
});

test('a reminder on the Ghoul Priest that comes back when it attacks, read from the words, the rarer moments in a menu', async ({
  page,
  isMobile,
  pictureOf,
}) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  pictureOf(page.getByRole('dialog', { name: 'Remind of Ghoul Priest', exact: true }));
  await resumeImportedGame(
    page,
    'Roland Banks threatened',
    rolandThreatenedExport('Roland Banks threatened'),
  );
  const roland = page.getByRole('region', { name: 'Roland Banks' });
  await roland.getByRole('button', { name: 'Later cards in the threat area' }).click();
  await roland.getByRole('button', { name: 'Details of Ghoul Priest' }).click();
  const details = page.getByRole('dialog', { name: 'Ghoul Priest' });
  await details.getByRole('button', { name: 'Put a reminder on Ghoul Priest' }).click();
  const remind = page.getByRole('dialog', { name: 'Remind of Ghoul Priest', exact: true });

  await remind
    .getByRole('textbox', { name: 'Your words' })
    .fill('After Ghoul Priest attacks: Roland takes 1 more horror.');

  await expect(remind.getByRole('radio', { name: 'Attacks' })).toBeChecked();
  await expect(remind.getByRole('combobox', { name: 'More moments' })).toContainText('Evaded');
});

test('the reminder on Dissonant Voices coming back as Roland Banks ends his turn, asking what then', async ({
  page,
  pictureOf,
  isMobile,
}) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  pictureOf(page.getByRole('dialog', { name: 'At the table' }));
  await resumeImportedGame(
    page,
    'Dissonant Voices reminder',
    dissonantVoicesReminderExport('Dissonant Voices reminder'),
  );
  await page.getByRole('button', { name: 'End turn' }).click();
  const due = page.getByRole('dialog', { name: 'At the table' });

  await expect(due.getByText('Turn end')).toBeVisible();
  await expect(due.getByRole('button', { name: 'Ask again next time' })).toBeVisible();
});

test("the Ghoul Priest's ways to fight opened from its details: as an action, without one, or by card effect", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  await resumeImportedGame(
    page,
    'Roland Banks threatened',
    rolandThreatenedExport('Roland Banks threatened'),
  );
  const roland = page.getByRole('region', { name: 'Roland Banks' });
  await roland.getByRole('button', { name: 'Later cards in the threat area' }).click();
  await roland.getByRole('button', { name: 'Details of Ghoul Priest' }).click();
  const details = page.getByRole('dialog', { name: 'Ghoul Priest' });

  await details.getByRole('button', { name: 'Ways to fight' }).click();

  await expect(
    details.getByRole('button', { name: 'Fight by card effect · Roland Banks' }),
  ).toBeVisible();
});

test("the Ghoul Priest's details with Handcuffs attached, fanned over the page's bottom edge", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  await resumeImportedGame(
    page,
    'Roland Banks threatened',
    rolandThreatenedExport('Roland Banks threatened'),
  );
  const roland = page.getByRole('region', { name: 'Roland Banks' });
  await roland.getByRole('button', { name: 'Later cards in the threat area' }).click();
  await roland.getByRole('button', { name: 'Details of Ghoul Priest' }).click();
  const details = page.getByRole('dialog', { name: 'Ghoul Priest' });

  await details.getByRole('button', { name: 'Attach a card' }).click();
  await page
    .getByRole('dialog', { name: 'Attach a card to Ghoul Priest' })
    .getByRole('button', { name: 'Handcuffs' })
    .click();

  const attached = details.getByRole('region', { name: 'Attached' });
  await expect(attached.getByRole('button', { name: 'Read Handcuffs' })).toBeVisible();
});

test('the cards to attach to the Ghoul Priest, opened from its details', async ({
  page,
  pictureOf,
  isMobile,
}) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  pictureOf(page.getByRole('dialog', { name: 'Attach a card to Ghoul Priest' }));
  await resumeImportedGame(
    page,
    'Roland Banks threatened',
    rolandThreatenedExport('Roland Banks threatened'),
  );
  const roland = page.getByRole('region', { name: 'Roland Banks' });
  await roland.getByRole('button', { name: 'Later cards in the threat area' }).click();
  await roland.getByRole('button', { name: 'Details of Ghoul Priest' }).click();

  await page
    .getByRole('dialog', { name: 'Ghoul Priest' })
    .getByRole('button', { name: 'Attach a card' })
    .click();

  await expect(
    page
      .getByRole('dialog', { name: 'Attach a card to Ghoul Priest' })
      .getByRole('button', { name: 'Handcuffs' }),
  ).toBeVisible();
});

test("Frozen in Fear's details in Roland Banks' threat area, its text box blank until the end of the turn", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  await resumeImportedGame(
    page,
    'Roland Banks threatened',
    rolandThreatenedExport('Roland Banks threatened'),
  );
  const roland = page.getByRole('region', { name: 'Roland Banks' });
  await roland.getByRole('button', { name: 'Read Frozen in Fear' }).first().click();
  const details = page.getByRole('dialog', { name: 'Frozen in Fear' });

  await details.getByRole('button', { name: 'Blank until the end of the turn' }).click();

  await expect(
    details.getByText('Its text box counts as blank until the end of the turn.'),
  ).toBeVisible();
});

test("Frozen in Fear's details with its Move to menu open: the encounter deck, set aside, the victory display, out of the game, then More places for the act or agenda", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  await resumeImportedGame(
    page,
    'Roland Banks threatened',
    rolandThreatenedExport('Roland Banks threatened'),
  );
  const roland = page.getByRole('region', { name: 'Roland Banks' });
  await roland.getByRole('button', { name: 'Read Frozen in Fear' }).first().click();
  const details = page.getByRole('dialog', { name: 'Frozen in Fear' });

  await details.getByRole('button', { name: 'Move Frozen in Fear to…' }).click();

  await expect(details.getByRole('button', { name: 'Into the victory display' })).toBeVisible();
  await expect(details.getByRole('button', { name: 'More places…' })).toBeVisible();
});

test('Frozen in Fear moved next to the agenda deck, fanned beside the agenda as Tough Crowd lies', async ({
  page,
  isMobile,
  pictureOf,
}) => {
  pictureOf(headerSlots(page));
  await resumeImportedGame(
    page,
    'Roland Banks threatened',
    rolandThreatenedExport('Roland Banks threatened'),
  );
  const roland = page.getByRole('region', { name: 'Roland Banks' });
  await roland.getByRole('button', { name: 'Read Frozen in Fear' }).first().click();
  const details = page.getByRole('dialog', { name: 'Frozen in Fear' });
  await details.getByRole('button', { name: 'Move Frozen in Fear to…' }).click();
  // No card of this game puts a card next to the agenda deck, so the menu keeps it behind More places.
  await details.getByRole('button', { name: 'More places…' }).click();

  await details.getByRole('button', { name: 'Next to the agenda deck' }).click();
  // A phone's compact header shows the deck alone, and a tap expands the header on its piles.
  if (isMobile) await page.getByRole('region', { name: 'Encounter deck' }).click();

  const pile = page
    .getByRole('region', { name: 'Agenda' })
    .getByRole('button', { name: 'Next to the agenda deck, 1 card' });
  // The phone's expanded header shows one card at a time, the deck first.
  await pile.scrollIntoViewIfNeeded();
  await expect(pile).toBeVisible();
});

test('Frozen in Fear attached to the agenda, fanned at its corner and tucked under the details it opens', async ({
  page,
  isMobile,
  pictureOf,
}) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  pictureOf(headerSlots(page));
  await resumeImportedGame(
    page,
    'Frozen in Fear on the agenda',
    frozenInFearOnAgendaExport('Frozen in Fear on the agenda'),
  );

  await page
    .getByRole('region', { name: 'Agenda' })
    .getByRole('button', { name: /^1 card attached to / })
    .click();

  await expect(
    page
      .getByRole('dialog', { name: "What's Going On?!" })
      .getByRole('button', { name: 'Read Frozen in Fear' }),
  ).toBeVisible();
});

test('the header with its piles fanned: seven cards discarded, the set-aside cards on the scenario card, the Ghoul Priest in the victory display, the token pool beside it', async ({
  page,
  isMobile,
  pictureOf,
}) => {
  pictureOf(headerSlots(page));
  await resumeImportedGame(page, 'Piles filled', pilesFilledExport('Piles filled'));
  // A phone's compact header shows the deck alone, and a tap expands the header on its piles.
  if (isMobile) await page.getByRole('region', { name: 'Encounter deck' }).click();

  await expect(
    page.getByRole('button', { name: /^Encounter discard pile, 7 cards, .* on top$/ }),
  ).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Scenario' }).getByRole('button', { name: /^Set aside, / }),
  ).toBeVisible();
  await expect(
    page
      .getByRole('region', { name: 'Victory' })
      .getByRole('button', { name: 'Victory display, 2 victory points' }),
  ).toBeVisible();
});

test('the victory display opened on its total, the Ghoul Priest in it and the Attic without clues listed under it', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  await resumeImportedGame(page, 'Victory earned', victoryEarnedExport('Victory earned'));
  const pile = page
    .getByRole('region', { name: 'Victory' })
    .getByRole('button', { name: 'Victory display, 3 victory points' });
  await pile.scrollIntoViewIfNeeded();

  await pile.click();

  const dialog = page.getByRole('dialog', { name: 'Victory display: 3 victory points' });
  await expect(dialog.getByRole('button', { name: 'Ghoul Priest', exact: true })).toBeVisible();
  await expect(dialog.getByRole('heading', { name: 'Locations without clues' })).toBeVisible();
  await expect(dialog.getByText('Attic')).toBeVisible();
});

test('the victory display in The Untamed Wilds with a Pit Viper in it: its 1 vengeance point on a second disc', async ({
  page,
  isMobile,
  pictureOf,
}) => {
  pictureOf(headerSlots(page));
  await resumeImportedGame(
    page,
    'Pit Viper defeated',
    pitViperDefeatedExport('Pit Viper defeated'),
  );
  // A phone's compact header shows the deck alone, and a tap expands the header on its piles.
  if (isMobile) await page.getByRole('region', { name: 'Encounter deck' }).click();

  const pile = page
    .getByRole('region', { name: 'Victory' })
    .getByRole('button', { name: 'Victory display, 0 victory points, 1 vengeance point' });
  await pile.scrollIntoViewIfNeeded();
  await expect(pile).toBeVisible();
});

test('the pursuit area in The Depths of Yoth left of the encounter deck, Yig and a Pit Warden fanned in it', async ({
  page,
  isMobile,
  pictureOf,
}) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  pictureOf(headerSlots(page));
  await resumeImportedGame(page, 'Enemies in pursuit', pursuitFilledExport('Enemies in pursuit'));

  const pile = page
    .getByRole('region', { name: 'Pursuit' })
    .getByRole('button', { name: 'Pursuit area, 2 enemies' });
  await pile.scrollIntoViewIfNeeded();
  await expect(pile).toBeVisible();
});

test(
  'Crypt Chill drawn for Roland Banks, asking whether its revelation resolves',
  { tag: '@shot' },
  async ({ page, isMobile }) => {
    test.skip(isMobile, SAME_ON_A_PHONE);
    await resumeImportedGame(page, 'Two mythos draws', mythosDrawnExport('Two mythos draws'));
    await page.getByRole('button', { name: 'Start turn' }).click();
    const deck = page.getByRole('region', { name: 'Encounter deck' });
    await deck.getByRole('button', { name: '24 cards left in the encounter deck' }).click();

    await page.getByRole('button', { name: 'Draw for Roland Banks' }).click();

    const revelation = page.getByRole('dialog', { name: 'Revelation of Crypt Chill' });
    await expect(revelation.getByRole('button', { name: 'Resolve' })).toBeVisible();
    await expect(revelation.getByRole('button', { name: 'Cancel revelation' })).toBeVisible();
  },
);

test(
  'the Ghoul Minion drawn for Roland Banks before it spawns, Hand over to Daisy Walker beside it',
  { tag: '@shot' },
  async ({ page, isMobile }) => {
    test.skip(isMobile, SAME_ON_A_PHONE);
    await resumeImportedGame(
      page,
      'Two ghouls',
      twoGhoulsOnTopExport('Two ghouls', { atTable: true }),
    );

    await page.getByRole('button', { name: 'Next' }).click();
    // The mythos phase's doom comes first, pinned to the agenda.
    await readPinnedNotes(page, /Mythos/, /doom/);

    const minion = page.getByRole('dialog', { name: 'Ghoul Minion' });
    await expect(minion.getByRole('button', { name: 'Hand over to Daisy Walker' })).toBeVisible();
    await expect(minion.getByRole('button', { name: 'Done' })).toBeVisible();
  },
);

// A pick on the map is the strip a dialog lowers to, naming the job (MO.4a): the map stays free.
test(
  'the set-aside Ghoul Priest about to spawn, the strip at the foot asking for its location',
  { tag: '@shot' },
  async ({ page, isMobile }) => {
    test.skip(isMobile, SAME_ON_A_PHONE);
    await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));
    await page
      .getByRole('region', { name: 'Scenario' })
      .getByRole('button', { name: /^Set aside, / })
      .click();
    const setAside = page.getByRole('dialog', { name: /^Set aside/ });
    await setAside.getByRole('button', { name: 'Ghoul Priest', exact: true }).click();
    await setAside.getByRole('button', { name: 'Spawn' }).click();

    await expect(
      page.getByRole('dialog', { name: 'Tap the location where Ghoul Priest spawns' }),
    ).toBeVisible();
  },
);

// A location an Explore found is a page of its own until it is placed (MO.4b).
test(
  'the Path of Thorns Roland Banks found by exploring, its page asking to put it into play',
  { tag: '@shot' },
  async ({ page, isMobile }) => {
    test.skip(isMobile, SAME_ON_A_PHONE);
    await resumeImportedGame(page, 'Path found', pathOfThornsFoundExport('Path found'));

    const found = page.getByRole('dialog', { name: 'Path of Thorns' });
    await expect(found.getByRole('button', { name: 'Put into play' })).toBeVisible();
  },
);

// A pawn dragged to a connected location spends an action: the move is a note pinned to the
// location it went to, with Undo and Make free on it (MT.5b).
test(
  'Roland Banks dragged back from the Attic to the Hallway, a note there telling the action it cost',
  { tag: '@shot' },
  async ({ page }) => {
    await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));
    const house = page.getByRole('figure', { name: 'House' });
    const roland = (room: string) =>
      house.getByRole('group', { name: room }).getByRole('img', { name: 'Roland Banks' });
    await dragTo(page, roland('Hallway'), house.getByRole('group', { name: 'Attic' }));
    await readNewLocation(page, 'Attic');
    await takeTheWounds(page, 'Attic');
    await dragTo(page, roland('Attic'), house.getByRole('group', { name: 'Hallway' }));
    // The pointer let go over the Hallway, where the note is pinned, would hold it.
    await page.mouse.move(0, 0);

    const note = page.getByRole('complementary', { name: /Investigation/ });
    await expect(note.getByRole('button', { name: 'Make free' })).toBeVisible();
    await expect(note).toContainText('Roland Banks moved to Hallway, for 1 action.');
  },
);

// With "Show as page" the move is a page of its own, with Make free beside Done (MO.4c).
test(
  'Roland Banks dragged back from the Attic to the Hallway, the page telling the action it cost',
  { tag: '@shot' },
  async ({ page, isMobile }) => {
    test.skip(isMobile, SAME_ON_A_PHONE);
    await showChangesAsPages(page);
    await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));
    const house = page.getByRole('figure', { name: 'House' });
    const roland = (room: string) =>
      house.getByRole('group', { name: room }).getByRole('img', { name: 'Roland Banks' });
    await dragTo(page, roland('Hallway'), house.getByRole('group', { name: 'Attic' }));
    await readNewLocation(page, 'Attic');
    await takeTheWounds(page, 'Attic');
    await dragTo(page, roland('Attic'), house.getByRole('group', { name: 'Hallway' }));

    const move = page.getByRole('dialog', { name: 'Move' });
    await expect(move.getByRole('button', { name: 'Make free' })).toBeVisible();
  },
);

test(
  'The encounter deck searched for Ghoul cards, the matches with a draw for Roland Banks',
  { tag: '@shot' },
  async ({ page, isMobile }) => {
    test.skip(isMobile, SAME_ON_A_PHONE);
    await resumeImportedGame(page, 'Search the deck', studyCluesTakenExport('Search the deck'));
    const encounter = page.getByRole('region', { name: 'Encounter deck' });
    await encounter.getByRole('button', { name: /cards? left in the encounter deck$/ }).click();

    await page
      .getByRole('dialog', { name: 'Encounter deck' })
      .getByRole('tab', { name: /^Search · / })
      .click();
    const search = page.getByRole('dialog', { name: 'Encounter deck' });
    await search.getByRole('searchbox', { name: 'Name or trait' }).fill('ghoul');

    await expect(search.getByRole('button', { name: 'Draw for Roland Banks' })).toBeVisible();
    await expect(search.getByRole('button', { name: 'Shuffle the deck' })).toBeVisible();
  },
);

test(
  'The encounter deck’s top two cards turned over on the Draw tab, the pile beside them',
  { tag: '@shot' },
  async ({ page, isMobile }) => {
    test.skip(isMobile, SAME_ON_A_PHONE);
    await resumeImportedGame(page, 'Top cards', studyCluesTakenExport('Top cards'));
    const encounter = page.getByRole('region', { name: 'Encounter deck' });
    await encounter.getByRole('button', { name: /cards? left in the encounter deck$/ }).click();
    const deck = page.getByRole('dialog', { name: 'Encounter deck' });

    await deck.getByRole('button', { name: /^Turn over the next card/ }).click();
    await deck.getByRole('button', { name: /^Turn over the next card/ }).click();

    await expect(deck.getByRole('button', { name: /^Leave the 2 cards looked at/ })).toBeVisible();
  },
);

test(
  'The encounter deck in the header with its top card face up and 2 looked at, after the Draw tab',
  { tag: '@shot' },
  async ({ page, isMobile }) => {
    await resumeImportedGame(page, 'Looked at', studyCluesTakenExport('Looked at'));
    const encounter = page.getByRole('region', { name: 'Encounter deck' });
    // The phone's compact header opens its detail view on a tap first, where the card takes taps.
    if (isMobile) await encounter.click();
    await encounter.getByRole('button', { name: /cards? left in the encounter deck/ }).click();
    const deck = page.getByRole('dialog', { name: 'Encounter deck' });
    await deck.getByRole('button', { name: /^Turn over the next card/ }).click();
    await deck.getByRole('button', { name: /^Turn over the next card/ }).click();

    await deck.getByRole('button', { name: 'Close' }).click();

    await expect(encounter.getByText('2 looked at')).toBeVisible();
  },
);

test(
  'A Time counter added on the scenario card and raised to 1 in its bubble',
  { tag: '@shot' },
  async ({ page, isMobile }) => {
    test.skip(isMobile, SAME_ON_A_PHONE);
    await resumeImportedGame(page, 'Scenario counter', studyCluesTakenExport('Scenario counter'));
    const scenario = page.getByRole('region', { name: 'Scenario' });
    await scenario.getByRole('heading').getByRole('button').click();
    const card = page.getByRole('dialog').filter({
      has: page.getByRole('button', { name: 'Add a counter' }),
    });

    await card.getByRole('button', { name: 'Add a counter' }).click();
    await page.getByLabel('Counter name').fill('Time');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await card.getByRole('button', { name: 'Time: 0, change' }).click();
    await page.getByRole('button', { name: 'Raise Time by 1' }).click();

    await expect(card.getByRole('button', { name: 'Time: 1, change' })).toBeVisible();
  },
);

test('Roland Banks’s whole card turned to Draw a weakness, the basic weaknesses to pick from', async ({
  page,
}) => {
  await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));

  await page.getByRole('button', { name: "Show Roland Banks's card" }).click();
  await page.getByRole('button', { name: 'Draw a weakness' }).click();

  await expect(
    page
      .getByRole('dialog', { name: 'Draw a weakness' })
      .getByRole('button', { name: 'Back to the card' }),
  ).toBeVisible();
});

test('The Barrier opened as a full card, its picture over our drawing', async ({
  page,
  isMobile,
  pictureOf,
}) => {
  await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));
  const act = page.getByRole('region', { name: 'Act' });

  await act.getByRole('button', { name: 'The Barrier' }).click();

  // A dialog on a tablet; on a phone the expanded header, which shows the act in full in its place.
  const card = isMobile ? act : page.getByRole('dialog', { name: 'The Barrier' });
  const face = card.locator('[data-card="act"]');
  pictureOf(face);
  await expect(card.getByRole('img', { name: 'Clues 0 / 3' })).toBeInViewport();
  // Shown whole, the card shows its picture in the Exact card theme too.
  await expect(face).toHaveAttribute('data-picture', 'shown');
  await expect(face.locator('img')).toBeVisible();
});

test('Trapped’s back as it advances, with Done and Keep this card', async ({
  page,
  isMobile,
  pictureOf,
}) => {
  await resumeImportedGame(
    page,
    'Reverse side',
    studyCluesTakenExport('Reverse side', { atTable: true }),
  );
  // A phone's compact header hides the act's plate; its detail view shows the act in full.
  if (isMobile) await page.getByRole('region', { name: 'Act' }).click();

  await page
    .getByRole('region', { name: 'Act' })
    .getByRole('button', { name: 'Advance', exact: true })
    .click();

  const back = page.getByRole('dialog', { name: 'The act Trapped advances' });
  await back.getByRole('button', { name: 'Continue' }).click();
  pictureOf(back);
  // The back's picture, which the players read the story and instructions from.
  await expect(back.locator('[data-part="subject"][data-picture="shown"]')).toBeVisible();
  await expect(back.getByRole('button', { name: 'Done' })).toBeVisible();
});

test('Trapped’s back to read as it turns over, before the game runs it', async ({
  page,
  isMobile,
  pictureOf,
}) => {
  await resumeImportedGame(
    page,
    'Reverse side',
    studyCluesTakenExport('Reverse side', { atTable: true }),
  );
  // A phone's compact header hides the act's plate; its detail view shows the act in full.
  if (isMobile) await page.getByRole('region', { name: 'Act' }).click();

  await page
    .getByRole('region', { name: 'Act' })
    .getByRole('button', { name: 'Advance', exact: true })
    .click();

  const back = page.getByRole('dialog', { name: 'The act Trapped advances' });
  pictureOf(back);
  await expect(back.locator('[data-part="subject"][data-picture="shown"]')).toBeVisible();
  await expect(back.getByRole('button', { name: 'Continue' })).toBeVisible();
});

test('The Masked Hunter on the back of Predator or Prey? stands upright beside the page with its text', async ({
  page,
  pictureOf,
}) => {
  await resumeImportedGame(page, 'Masked Hunter', maskedHunterTurnedExport('Masked Hunter'));

  const back = page.getByRole('dialog', { name: 'The agenda Predator or Prey? advances' });
  pictureOf(back);
  await expect(back).toHaveAttribute('data-shell', 'beside');
  await expect(back.getByText('Mock text of The Masked Hunter for the screenshots')).toBeVisible();
});

test('On a phone the expanded Barrier opens full screen to read from a tap', async ({
  page,
  isMobile,
  pictureOf,
}) => {
  test.skip(!isMobile, 'On a tablet the act opens its details, which show it whole.');
  await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));
  const act = page.getByRole('region', { name: 'Act' });
  await act.getByRole('button', { name: 'The Barrier' }).click();

  await act.getByRole('button', { name: 'The Barrier', exact: true }).click();

  const zoom = page.getByRole('dialog', { name: 'The Barrier' });
  const face = zoom.locator('figure[data-card="act"]');
  pictureOf(face);
  await expect(face).toHaveAttribute('data-picture', 'shown');
});

test('The Barrier’s details show its picture whole, and its button asks before it turns it over', async ({
  page,
  pictureOf,
  isMobile,
}) => {
  test.skip(
    isMobile,
    'On a phone the expanded header shows the act in full, with no dialog to read it from.',
  );
  await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));
  await page
    .getByRole('region', { name: 'Act' })
    .getByRole('button', { name: 'The Barrier' })
    .click();
  const details = page.getByRole('dialog', { name: 'The Barrier' });
  await expect(details.locator('[data-card="act"][data-picture]')).toBeVisible();

  // A tap on the card itself turns nothing, so no slip of the finger spoils the act's back.
  await details.locator('[data-part="subject"]').click();
  await details.getByRole('button', { name: 'Look at the other side' }).click();

  const question = page.getByRole('alertdialog', {
    name: 'Look at the other side of The Barrier?',
  });
  pictureOf(question);
  await expect(question).toContainText('Its back tells what happens when it advances.');
});

test('The Barrier’s back shows in place once the players said yes', async ({
  page,
  pictureOf,
  isMobile,
}) => {
  test.skip(
    isMobile,
    'On a phone the expanded header shows the act in full, with no dialog to read it from.',
  );
  await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));
  await page
    .getByRole('region', { name: 'Act' })
    .getByRole('button', { name: 'The Barrier' })
    .click();
  const details = page.getByRole('dialog', { name: 'The Barrier' });
  await details.getByRole('button', { name: 'Look at the other side' }).click();
  await page
    .getByRole('alertdialog', { name: 'Look at the other side of The Barrier?' })
    .getByRole('button', { name: 'Look at the other side' })
    .click();

  await expect(details.getByRole('button', { name: 'Back to the side in play' })).toBeVisible();
  const back = details.locator('[data-part="subject"]');
  pictureOf(back);
  await expect(back).toHaveAttribute('data-picture', 'shown');
  // The details stay the one dialog: no card zoom opens over them.
  await expect(page.getByRole('dialog')).toHaveCount(1);
});

test('two agenda decks and two act decks side by side in the header', async ({
  page,
  pictureOf,
}) => {
  pictureOf(headerSlots(page));
  await resumeImportedGame(page, 'Two decks', twoDecksExport('Two decks'));

  await expect(page.getByRole('region', { name: 'Agenda · deck 2' })).toContainText(
    /They.re Getting Out!/,
  );
  await expect(page.getByRole('region', { name: 'Act · deck 2' })).toContainText(
    'What Have You Done?',
  );
});

test('The Midnight Masks’ Cultist deck beside the encounter deck in the header, its five cultists left', async ({
  page,
  pictureOf,
  isMobile,
}) => {
  test.skip(isMobile, 'A phone’s compact header leaves the scenario’s own decks out.');
  pictureOf(headerSlots(page));
  await resumeImportedGame(
    page,
    'The Midnight Masks started',
    midnightMasksStartedExport('The Midnight Masks started'),
  );

  await expect(
    page
      .getByRole('region', { name: 'Cultist deck' })
      .getByRole('button', { name: '5 cards left in the Cultist deck' }),
  ).toBeVisible();
});

test('The Wages of Sin’s Spectral encounter deck beside the encounter deck in the header, its discard pile empty', async ({
  page,
  pictureOf,
  isMobile,
}) => {
  test.skip(isMobile, 'A phone’s compact header leaves a second encounter deck out.');
  pictureOf(headerSlots(page));
  await resumeImportedGame(
    page,
    'The Wages of Sin started',
    wagesOfSinStartedExport('The Wages of Sin started'),
  );

  const spectral = page.getByRole('region', { name: 'Spectral' });
  await expect(
    spectral.getByRole('button', { name: '20 cards left in the Spectral encounter deck' }),
  ).toBeVisible();
  await expect(spectral.getByRole('button', { name: 'Spectral discard pile' })).toBeDisabled();
});

test('The Gathering’s reference card opened to read', async ({ page, isMobile }) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));
  const scenario = page.getByRole('region', { name: 'Scenario' });

  await scenario.getByRole('button', { name: 'The Gathering' }).click();

  await expect(
    page
      .getByRole('dialog', { name: 'The Gathering' })
      .getByRole('list', { name: 'Chaos tokens' })
      .getByText('-1. On a failure, take 1 horror.'),
  ).toBeInViewport();
});

test('the skull key on the Hallway’s foot, the cultist key beside the Ghoul Priest, the tablet key with Roland Banks', async ({
  page,
}) => {
  await resumeImportedGame(page, 'Keys placed', keysPlacedExport('Keys placed'));
  const house = page.getByRole('figure', { name: 'House' });

  await expect(
    house.getByRole('group', { name: 'Hallway' }).getByRole('img', { name: 'Skull key' }),
  ).toBeVisible();
  await expect(house.getByRole('img', { name: /^Ghoul Priest.*Cultist key/ })).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Roland Banks' }).getByRole('img', { name: 'Tablet key' }),
  ).toBeVisible();
});

test('the Hallway’s details on Roland Banks’ turn, the skull key on it to take without an action', async ({
  page,
}) => {
  await resumeImportedGame(page, 'Keys placed', keysPlacedExport('Keys placed'));

  await page.getByRole('figure', { name: 'House' }).getByRole('group', { name: 'Hallway' }).click();

  const details = page
    .getByRole('dialog', { name: 'Hallway' })
    .or(page.getByRole('region', { name: 'Hallway' }));
  await expect(
    details.getByRole('button', { name: 'Take the keys here, no action' }),
  ).toBeEnabled();
});

test('the scenario page listing where each key is: set aside, on a card or with Roland Banks', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  await resumeImportedGame(page, 'Keys placed', keysPlacedExport('Keys placed'));
  const scenario = page.getByRole('region', { name: 'Scenario' });
  await scenario.getByRole('button', { name: 'The Gathering' }).click();

  const card = page.getByRole('dialog', { name: 'The Gathering' });
  await expect(
    card.getByRole('region', { name: 'Keys' }).getByText('controlled by Roland Banks'),
  ).toBeInViewport();
  await expect(card.getByRole('button', { name: 'Move the Elder Thing key to' })).toBeVisible();
});

test(
  'the chaos bag in its own dialog, the elder sign sealed on Roland Banks',
  { tag: '@shot' },
  async ({ page }) => {
    await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));
    const bag = await openChaosBag(page);
    await bag.getByRole('tab', { name: 'In the bag · 16' }).click();

    await bag.getByRole('button', { name: 'Add a token' }).click();
    await bag.getByRole('button', { name: 'Add a Bless token' }).click();
    await expect(bag.getByRole('tab', { name: 'In the bag · 17' })).toBeVisible();
    await bag.getByRole('button', { name: /^Elder Sign/ }).click();
    await bag.getByRole('button', { name: 'Seal Elder Sign on Roland Banks' }).click();

    await bag.getByRole('tab', { name: 'Sealed · 1' }).click();
    const sealed = bag.getByRole('list', { name: 'Sealed' });
    await expect(sealed).toHaveText(/Elder Sign on Roland Banks/);
    await sealed.scrollIntoViewIfNeeded();
  },
);

test('the chaos bag opened on Draw, a ? token to pull one', { tag: '@shot' }, async ({ page }) => {
  await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));
  const bag = await openChaosBag(page);

  await expect(bag.getByRole('tab', { name: 'Draw' })).toHaveAttribute('aria-selected', 'true');
  await expect(bag.getByRole('button', { name: /^Pull a token/ })).toBeVisible();
});

test(
  'three chaos tokens pulled one by one outside a skill test, the newest largest',
  { tag: '@shot' },
  async ({ page }) => {
    await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));
    const bag = await openChaosBag(page);

    const next = bag.getByRole('button', { name: /^Pull a token/ });
    await next.click();
    await next.click();
    await next.click();

    const pulled = bag.getByRole('list', { name: 'Pulled tokens' });
    await expect(pulled.getByRole('listitem')).toHaveCount(3);
    await pulled.scrollIntoViewIfNeeded();
  },
);

test(
  'a Cultist token added to the chaos bag as a card says, the Skull tapped to seal or remove it',
  { tag: '@shot' },
  async ({ page }) => {
    await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));
    const bag = await openChaosBag(page);
    await bag.getByRole('tab', { name: 'In the bag · 16' }).click();

    await bag.getByRole('button', { name: 'Add a token' }).click();
    await bag.getByRole('button', { name: 'Add a Cultist token' }).click();
    await expect(bag.getByRole('tab', { name: 'In the bag · 17' })).toBeVisible();
    await bag.getByRole('button', { name: 'Skull' }).first().click();

    const remove = bag.getByRole('button', { name: 'Remove a Skull token' });
    await expect(remove).toBeVisible();
    await remove.scrollIntoViewIfNeeded();
  },
);

test(
  'the dashed token at the end of the chaos bag tray opened, the tokens to add in its menu',
  { tag: '@shot' },
  async ({ page }) => {
    await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));
    const bag = await openChaosBag(page);
    await bag.getByRole('tab', { name: 'In the bag · 16' }).click();

    await bag.getByRole('button', { name: 'Add a token' }).click();

    const addable = bag.getByRole('list', { name: 'Tokens to add' });
    await expect(addable.getByRole('button', { name: 'Add a Cultist token' })).toBeVisible();
    await addable.scrollIntoViewIfNeeded();
  },
);

test('the attack of opportunity Roland Banks provokes by taking a resource', async ({ page }) => {
  await resumeImportedGame(
    page,
    'Roland Banks threatened',
    rolandThreatenedExport('Roland Banks threatened'),
  );

  await page
    .getByRole('region', { name: 'Roland Banks' })
    .getByRole('button', { name: 'Take a resource' })
    .click();

  const attack = page.getByRole('dialog', { name: 'Attack of opportunity by Ghoul Priest' });
  await expect(
    attack.getByText('Roland Banks takes a resource: Ghoul Priest attacks first'),
  ).toBeVisible();
});

test('who pays the 4 clues to advance Trapped, Daisy Walker 3 and Roland Banks 1', async ({
  page,
  isMobile,
}) => {
  await resumeImportedGame(page, 'Clues to share', cluesToShareExport('Clues to share'));
  // A phone's compact header hides the act's plate; its detail view shows the act in full.
  if (isMobile) await page.getByRole('region', { name: 'Act' }).click();

  await page
    .getByRole('region', { name: 'Act' })
    .getByRole('button', { name: 'Advance', exact: true })
    .click();
  const dialog = page.getByRole('dialog', { name: 'Who pays the clues?' });
  for (const token of [
    'clue 3 of Roland Banks',
    'clue 2 of Roland Banks',
    'clue 2 of Daisy Walker',
    'clue 3 of Daisy Walker',
  ])
    await dialog.getByRole('button', { name: token }).click();

  await expect(dialog.getByText(/^4 of 4 clues chosen/)).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Pay', exact: true })).toBeEnabled();
});

test('Arkham in The Midnight Masks, Easttown, the Graveyard and Northside with their new symbols', async ({
  page,
  pictureOf,
  isMobile,
}) => {
  test.skip(isMobile, 'a phone draws Arkham at the far level, without the symbols');
  pictureOf(page.getByRole('region', { name: 'Map' }));
  await resumeImportedGame(
    page,
    'The Midnight Masks started',
    midnightMasksStartedExport('The Midnight Masks started'),
  );
  const map = page.locator('#map');

  for (const symbol of ['moon', 'hourglass', 'T']) {
    await expect(
      map.getByRole('img', { name: `Connection symbol: ${symbol}`, exact: true }),
    ).toBeVisible();
  }
});

// Arkham's nine locations fitted to a phone draw each tile so small that it shows only what still
// reads there: the name and discs larger, Roland Banks as a dot, no connection symbols (ML.5).
test('Arkham in The Midnight Masks on a phone, its tiles at the far level: larger names and discs, Roland Banks a dot', async ({
  page,
  pictureOf,
  isMobile,
}) => {
  test.skip(!isMobile, 'a tablet or computer draws Arkham at the middle level');
  pictureOf(page.getByRole('region', { name: 'Map' }));
  await resumeImportedGame(
    page,
    'The Midnight Masks started',
    midnightMasksStartedExport('The Midnight Masks started'),
  );
  const map = page.locator('#map');

  await expect(map.getByRole('img', { name: 'Shroud 1' })).toBeVisible();
  await expect(map.getByRole('img', { name: /^Roland Banks/ })).toBeVisible();
  await expect(map.getByRole('img', { name: 'Connection symbol: moon', exact: true })).toHaveCSS(
    'opacity',
    '0',
  );
});

// Arkham fitted to a phone draws its tiles at the far level, where each pawn is a dot in its
// investigator's class colour: Roland Banks a guardian's blue ringed for his turn, the Fake Seeker
// a seeker's orange beside him (ML.5b). A tablet fits Arkham at the middle level and can't zoom out
// past the fit.
test('Arkham for two on a phone: Roland Banks and the Fake Seeker as dots in their class colours', async ({
  page,
  pictureOf,
  isMobile,
}) => {
  test.skip(!isMobile, 'a tablet or computer draws Arkham at the middle level');
  pictureOf(page.getByRole('region', { name: 'Map' }));
  await resumeImportedGame(
    page,
    'The Midnight Masks for two',
    midnightMasksForTwoExport('The Midnight Masks for two'),
  );
  const map = page.getByRole('figure', { name: 'Arkham' });

  await expect(map.getByRole('img', { name: /^Roland Banks/ })).toHaveAttribute(
    'data-class',
    'guardian',
  );
  await expect(map.getByRole('img', { name: /^Fake Seeker/ })).toHaveAttribute(
    'data-class',
    'seeker',
  );
});

test('a Locked Door on Rivertown, its strip crossing out investigating there', async ({
  page,
  pictureOf,
}) => {
  pictureOf(page.getByRole('region', { name: 'Map' }));
  await resumeImportedGame(
    page,
    'Locked Door on Rivertown',
    lockedDoorOnRivertownExport('Locked Door on Rivertown'),
  );

  const rivertown = page
    .getByRole('figure', { name: 'Arkham' })
    .getByRole('group', { name: 'Rivertown' });
  const strips = rivertown.getByRole('list', { name: 'Attached' }).getByRole('listitem');
  await expect(strips).toContainText('Locked Door');
  await expect(strips.getByRole('img', { name: 'Can’t be investigated' })).toBeVisible();
});

test('the chaos bag in the cardboard token set', async ({ page }) => {
  await page.goto('/#/settings');
  await page.getByRole('radio', { name: 'Cardboard' }).click();
  await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));
  const bag = await openChaosBag(page);
  await bag.getByRole('tab', { name: 'In the bag · 16' }).click();
  await bag.scrollIntoViewIfNeeded();
  await expect(page.locator('html')).toHaveAttribute('data-token-set', 'cardboard');
});

test('Extraplanar Visions asking Roland Banks for a skill and the cards in his hand after committing', async ({
  page,
}) => {
  await resumeImportedGame(page, 'Visions', extraplanarVisionsExport('Visions'));
  const decision = page.getByRole('dialog').filter({ hasText: 'Intellect' });

  await decision.getByRole('button', { name: 'Intellect' }).click();
  await decision
    .getByRole('button', { name: 'Lower the Cards in hand after committing' })
    .last()
    .click();

  await expect(decision.getByRole('button', { name: 'Done' })).toBeVisible();
});

test('the token pool ending on the chaos bag as a pile of tokens, on a phone tapped open', async ({
  page,
  isMobile,
  pictureOf,
}) => {
  pictureOf(headerSlots(page));
  await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));
  const pool = page.getByRole('region', { name: 'Tokens' });

  // The phone's compact header shows the pool small; a tap expands the header on it.
  if (isMobile) await pool.click();

  await expect(page.getByRole('button', { name: 'Chaos bag, 16 tokens' })).toBeVisible();
  await expect(pool.getByRole('img', { name: 'Doom from the pool' })).toBeInViewport();
});

// The current phase is named larger than the others, so a glance at the row finds it; a phone
// names only the current one.
test('the status row in the investigation phase, its name larger than the other phases on a wide screen', async ({
  page,
  pictureOf,
}) => {
  const status = page.getByRole('region', { name: /^Round \d+$/ });
  pictureOf(status);
  await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));

  await expect(
    status.getByRole('list', { name: 'Phases' }).locator('[aria-current="step"]'),
  ).toHaveText('Investigation');
});

test('a new reminder for the table from the status row, its words typed, until removed', async ({
  page,
  pictureOf,
  isMobile,
}) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  pictureOf(page.getByRole('dialog', { name: 'New reminder' }));
  await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));
  await page.getByRole('button', { name: 'Reminders', exact: true }).click();
  await page
    .getByRole('dialog', { name: 'Reminders' })
    .getByRole('button', { name: 'Remind…' })
    .click();
  const remind = page.getByRole('dialog', { name: 'New reminder' });

  await remind.getByRole('textbox', { name: 'Your words' }).fill('Time 3');

  await expect(remind.getByRole('radio', { name: 'Table' })).toBeChecked();
});

test('the menu’s End the scenario asking with which resolution, Resolution 2 picked', async ({
  page,
  pictureOf,
  isMobile,
}) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  pictureOf(page.getByRole('alertdialog', { name: 'End the scenario with which resolution?' }));
  await resumeImportedGame(page, 'By hand', studyCluesTakenExport('By hand'));
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'End the scenario' }).click();
  const end = page.getByRole('alertdialog', { name: 'End the scenario with which resolution?' });

  await end.getByRole('radio', { name: 'Resolution 2' }).check();

  await expect(end.getByRole('button', { name: 'End the scenario' })).toBeVisible();
});

test('the end of the scenario adding up the experience: the Ghoul Priest and the cleared Attic, plus the resolution’s bonus', async ({
  page,
  pictureOf,
  isMobile,
}) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  const resolution = page.locator('#resolution');
  pictureOf(resolution);
  await resumeImportedGame(page, 'Victory earned', victoryEarnedExport('Victory earned'));
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'End the scenario' }).click();
  const end = page.getByRole('alertdialog', { name: 'End the scenario with which resolution?' });
  await end.getByRole('radio', { name: 'Resolution 2' }).check();
  await end.getByRole('button', { name: 'End the scenario' }).click();

  await resolution.getByRole('button', { name: 'Next' }).click();

  const sum = resolution.getByRole('table', { name: 'Experience' });
  await expect(sum.getByRole('row', { name: 'Ghoul Priest 2' })).toBeVisible();
  await expect(sum.getByRole('row', { name: 'Attic 1' })).toBeVisible();
  await expect(sum.getByRole('row', { name: 'Experience each 5' })).toBeVisible();
});

/**
 * Presses `map`'s Zoom in once and waits until `measured`, drawn on that map, keeps its width: a
 * press during the zoom's animation zooms from wherever it got to, which would leave the picture
 * somewhere different each run.
 */
async function zoomInAndSettle(map: Locator, measured: Locator): Promise<void> {
  await map.getByRole('button', { name: 'Zoom in' }).click();
  let last = -1;
  await expect
    .poll(
      async () => {
        const width = Math.round((await measured.boundingBox())?.width ?? 0);
        const still = width === last;
        last = width;
        return still;
      },
      { intervals: [250] },
    )
    .toBe(true);
}

/** Opens the chaos bag from the bag at the end of the token pool and returns its region. */
async function openChaosBag(page: Page): Promise<Locator> {
  await page.getByRole('button', { name: /^Chaos bag, \d+ tokens?$/ }).click();
  return page.getByRole('dialog', { name: 'Chaos bag' }).getByRole('region', { name: 'Chaos bag' });
}

test('the Ghoul Priest’s attack placed, 1 damage moved onto the Fake Hound’s last health', async ({
  page,
  pictureOf,
}) => {
  await resumeImportedGame(
    page,
    'Allies attacked',
    rolandWithAlliesEngagedExport('Allies attacked'),
  );
  await page
    .getByRole('region', { name: 'Roland Banks' })
    .getByRole('button', { name: 'Take a resource' })
    .click();
  await page
    .getByRole('dialog', { name: 'Attack of opportunity by Ghoul Priest' })
    .getByRole('button', { name: 'Done' })
    .click();

  const placing = page.getByRole('dialog', { name: 'Place the damage and horror' });
  await placing.getByRole('button', { name: 'More damage on Fake Hound' }).click();

  pictureOf(placing);
  await expect(placing.getByRole('img', { name: '1 damage stays on them' })).toBeVisible();
});

// What the game did by itself, with no question left, is a note pinned where it happened (MT.1):
// the mythos phase's doom on a paper slip under the agenda, the agenda ringed, held by the pointer
// on it, as it would close by itself after a few seconds.
test(
  'the mythos phase’s doom pinned to the agenda as a note, held by the pointer',
  { tag: '@shot' },
  async ({ page, pictureOf }) => {
    // On a phone the note is smaller, hanging under the header row (MT.2).
    const note = page.getByRole('complementary', { name: 'Round 4, Mythos' });
    pictureOf(page.locator('[data-slot="agenda"]').or(note));
    await resumeImportedGame(page, 'Pinned doom', beforeFourthMythosExport('Pinned doom'));
    await page.getByRole('button', { name: 'Next' }).click();
    await page
      .getByRole('dialog', { name: "Does the agenda What's Going On?! advance?" })
      .getByRole('button', { name: 'Not until the end of the phase (a card stops it)' })
      .click();

    await note.hover();

    await expect(note.getByRole('button')).toHaveText("1 doom on What's Going On?!");
  },
);

// A hunter's move is pinned to the enemy with a dashed trail from the location it left, outlined
// faintly there (MT.3): the Ghoul Priest hunting from the Cellar into the Hallway, held by the
// pointer.
test(
  'the Ghoul Priest’s hunt pinned to it, a trail from the Cellar it left',
  { tag: '@shot' },
  async ({ page, pictureOf, isMobile }) => {
    test.skip(isMobile, SAME_ON_A_PHONE);
    const note = page.getByRole('complementary', { name: 'Round 1, Enemy' });
    const house = page.getByRole('figure', { name: 'House' });
    pictureOf(house.getByRole('group', { name: /^(Hallway|Cellar)$/ }).or(note));
    await resumeImportedGame(page, 'Priest hunts', ghoulPriestInCellarExport('Priest hunts'));
    await page.getByRole('button', { name: 'End turn' }).click();
    await page.getByRole('button', { name: 'Next' }).click();
    await page
      .getByRole('dialog', { name: /Ghoul Priest attacks/ })
      .getByRole('button', { name: 'Done' })
      .click();

    await note.hover();

    await expect(note.getByRole('button')).toContainText('Ghoul Priest moves to Hallway');
  },
);
