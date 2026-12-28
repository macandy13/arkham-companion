import { expect, test } from './fixtures/test';
import { headerSlots } from './fixtures/game_regions';
import {
  beforeFourthMythosExport,
  houseOpenedExport,
  mythosDrawnExport,
  twoGhoulsOnTopExport,
  resumeImportedGame,
  wagesOfSinStartedExport,
} from './fixtures/saved_games';

// Journey: a player card tells Roland Banks to draw from the encounter deck on his turn – open the
// encounter dialog from the header, draw for him, resolve the revelation of the treachery he drew,
// answer its test and see where the card went. A reload while the test waits loses nothing. The
// players saw the card in its dialogs, so no slip tells it again.
test('draw an encounter card for Roland Banks on his turn', { tag: '@flow' }, async ({ page }) => {
  await test.step('Resume a game after two mythos phases and start Roland Banks’ turn', async () => {
    await resumeImportedGame(page, 'Two mythos draws', mythosDrawnExport('Two mythos draws'));
    await page.getByRole('button', { name: 'Start turn' }).click();
  });

  await test.step('Open the encounter dialog from the deck and draw for Roland Banks', async () => {
    await page.getByRole('button', { name: '24 cards left in the encounter deck' }).click();
    await page
      .getByRole('dialog', { name: 'Encounter deck' })
      .getByRole('button', { name: 'Draw for Roland Banks' })
      .click();
  });

  await test.step('Crypt Chill is drawn: the players resolve its revelation', async () => {
    await expect(
      page.getByRole('button', { name: '23 cards left in the encounter deck' }),
    ).toBeVisible();
    await page
      .getByRole('dialog', { name: 'Revelation of Crypt Chill' })
      .getByRole('button', { name: 'Resolve' })
      .click();
  });

  await test.step('Roland Banks passes its willpower test', async () => {
    const cryptChill = page.getByRole('dialog', { name: 'Test for Crypt Chill' });
    await page.reload();
    await cryptChill.getByRole('radio', { name: 'Passed' }).check();
    await cryptChill.getByRole('button', { name: 'Done' }).click();
  });

  await test.step('Crypt Chill resolves: the discard pile says where it went, no slip tells it again', async () => {
    await expect(
      page.getByRole('button', {
        name: 'Encounter discard pile, 2 cards, Crypt Chill on top',
      }),
    ).toBeVisible();
    await expect(
      page.getByRole('status').filter({ hasText: 'Crypt Chill for Roland Banks' }),
    ).toHaveCount(0);
  });
});

// Journey: Roland Banks holds a Ward of Protection and plays it on the Crypt Chill he draws – the
// players cancel its revelation, so no test starts and the card goes to the discard pile.
test(
  'cancel the revelation of the Crypt Chill Roland Banks draws',
  { tag: '@flow' },
  async ({ page, pictureOf }) => {
    pictureOf(headerSlots(page));
    await test.step('Resume a game after two mythos phases and draw for Roland Banks', async () => {
      await resumeImportedGame(page, 'Two mythos draws', mythosDrawnExport('Two mythos draws'));
      await page.getByRole('button', { name: 'Start turn' }).click();
      await page.getByRole('button', { name: '24 cards left in the encounter deck' }).click();
      await page
        .getByRole('dialog', { name: 'Encounter deck' })
        .getByRole('button', { name: 'Draw for Roland Banks' })
        .click();
    });

    await test.step('Crypt Chill asks before its revelation: cancel it', async () => {
      const revelation = page.getByRole('dialog', { name: 'Revelation of Crypt Chill' });
      await revelation.getByRole('button', { name: 'Cancel revelation' }).click();
      await expect(revelation).toBeHidden();
    });

    await test.step('No test starts, and Crypt Chill lies on the discard pile', async () => {
      await expect(page.getByRole('dialog', { name: 'Test for Crypt Chill' })).toHaveCount(0);
      await expect(
        page.getByRole('button', { name: 'Encounter discard pile, 2 cards, Crypt Chill on top' }),
      ).toBeVisible();
    });
  },
);

// Journey: a card effect the app leaves to the players shuffles the encounter discard pile back
// into the encounter deck – open the discard pile and shuffle it in; the deck counts 25 cards, not 24.
test('shuffle the encounter discard pile back into the encounter deck', async ({ page }) => {
  await test.step('Resume a game after two mythos phases and open the discard pile', async () => {
    await resumeImportedGame(page, 'Two mythos draws', mythosDrawnExport('Two mythos draws'));
    await expect(
      page.getByRole('button', { name: '24 cards left in the encounter deck' }),
    ).toBeVisible();
    await page
      .getByRole('button', { name: 'Encounter discard pile, 1 card, Dissonant Voices on top' })
      .click();
  });

  await test.step('Shuffle the discard pile into the encounter deck', async () => {
    await page
      .getByRole('dialog', { name: 'Encounter deck' })
      .getByRole('button', { name: 'Shuffle the discard pile into the encounter deck' })
      .click();
    await page.keyboard.press('Escape');
  });

  await test.step('The discard pile is empty and the deck holds 25 cards', async () => {
    await expect(
      page.getByRole('button', { name: 'Encounter discard pile', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: '25 cards left in the encounter deck' }),
    ).toBeVisible();
  });
});

// Journey: Dissonant Voices was discarded, but a revelation the app left to the players puts it
// into Roland Banks' threat area – open the discard pile, where it lies on top, and move it there.
test('move Dissonant Voices from the discard pile into Roland Banks’ threat area', async ({
  page,
}) => {
  await test.step('Resume a game after two mythos phases and open the discard pile', async () => {
    await resumeImportedGame(page, 'Two mythos draws', mythosDrawnExport('Two mythos draws'));
    await page
      .getByRole('button', { name: 'Encounter discard pile, 1 card, Dissonant Voices on top' })
      .click();
  });

  await test.step('Put Dissonant Voices, the top card, into Roland Banks’ threat area', async () => {
    const pile = page.getByRole('dialog', { name: 'Encounter deck' });
    await pile.getByRole('button', { name: 'Move Dissonant Voices to…' }).click();
    await pile.getByRole('button', { name: "Into Roland Banks's threat area" }).click();
  });

  await test.step('Roland Banks’ threat area holds it, and the discard pile is empty', async () => {
    await expect(
      page.getByRole('button', { name: 'Encounter discard pile', exact: true }),
    ).toBeVisible();
    await expect(
      page
        .getByRole('region', { name: 'Roland Banks' })
        .getByRole('list', { name: 'Threat area' })
        .getByRole('listitem')
        .filter({ hasText: 'Dissonant Voices' }),
    ).toBeVisible();
  });
});

// Journey: a card tells the players to attach a treachery to a location the app leaves to them –
// open the discard pile, pick Attach to a location in Dissonant Voices' Move menu, then tap the
// Hallway.
test('attach Dissonant Voices from the discard pile to the Hallway', async ({
  page,
  pictureOf,
}) => {
  pictureOf(page.getByRole('region', { name: 'Map' }));
  const hallway = page
    .getByRole('figure', { name: 'House' })
    .getByRole('group', { name: 'Hallway' });

  await test.step('Resume a game after two mythos phases and open the discard pile', async () => {
    await resumeImportedGame(page, 'Two mythos draws', mythosDrawnExport('Two mythos draws'));
    await page
      .getByRole('button', { name: 'Encounter discard pile, 1 card, Dissonant Voices on top' })
      .click();
  });

  await test.step('Pick Attach to a location: the map asks for the location', async () => {
    const pile = page.getByRole('dialog', { name: 'Encounter deck' });
    await pile.getByRole('button', { name: 'Move Dissonant Voices to…' }).click();
    await pile.getByRole('button', { name: 'Attach to a location' }).click();
    await expect(page.getByRole('status', { name: 'Choose a location to attach to' })).toHaveText(
      /Tap the location Dissonant Voices is attached to/,
    );
  });

  await test.step('Tap the Hallway: Dissonant Voices lies on it, and the discard pile is empty', async () => {
    await hallway.click();
    await expect(hallway.getByText('Dissonant Voices')).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Encounter discard pile', exact: true }),
    ).toBeVisible();
  });
});

// Journey: a card effect spawns the set-aside Ghoul Priest at a location the players choose – open
// the set-aside cards on the scenario card, tap Spawn, then tap the Attic on the map.
test('spawn the set-aside Ghoul Priest in the Attic', async ({ page, pictureOf }) => {
  pictureOf(page.getByRole('region', { name: 'Map' }));
  const attic = page.getByRole('figure', { name: 'House' }).getByRole('group', { name: 'Attic' });

  await test.step('Resume a game with the house open and open the set-aside cards', async () => {
    await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));
    await page
      .getByRole('region', { name: 'Scenario' })
      .getByRole('button', { name: /^Set aside, / })
      .click();
  });

  await test.step('Choose the Ghoul Priest and tap Spawn', async () => {
    const dialog = page.getByRole('dialog', { name: /^Set aside/ });
    await dialog.getByRole('button', { name: 'Ghoul Priest', exact: true }).click();
    await dialog.getByRole('button', { name: 'Spawn' }).click();
    await expect(page.getByRole('status', { name: 'Choose a spawn location' })).toHaveText(
      /Tap the location where Ghoul Priest spawns/,
    );
  });

  await test.step('Tap the Attic: the Ghoul Priest spawns there', async () => {
    await attic.click();
    await expect(attic.getByRole('img', { name: /^Ghoul Priest/ })).toBeVisible();
    await expect(page.getByRole('status', { name: 'Choose a spawn location' })).toHaveCount(0);
  });
});

// Journey: the mythos phase places the agenda's third doom and asks whether it advances; the
// players answer first, then the page tells the doom.
test('see what the mythos phase did once the question it raises is answered', async ({
  page,
  pictureOf,
}) => {
  pictureOf(page.getByRole('dialog', { name: 'What the game did' }));
  await test.step('Resume a game in the upkeep of round 3 and go on to the mythos phase', async () => {
    await resumeImportedGame(page, 'Fourth mythos', beforeFourthMythosExport('Fourth mythos'));
    await page.getByRole('button', { name: 'Next' }).click();
  });

  await test.step('Answer the agenda’s question; then the doom is told', async () => {
    const question = page.getByRole('dialog', {
      name: "Does the agenda What's Going On?! advance?",
    });
    await question
      .getByRole('button', { name: 'Not until the end of the phase (a card stops it)' })
      .click();
    await expect(question).toBeHidden();
    await expect(
      page
        .getByRole('dialog', { name: 'What the game did' })
        .getByRole('checkbox', { name: /1 doom on What's Going On\?!/ }),
    ).toBeChecked();
  });
});

// Journey: the mythos phase of a two-player game draws a ghoul for each investigator and spawns both
// engaged without a question; after the doom it placed, each card has a page of its own, beside the
// card, naming whom it was drawn for, the last one with Done.
test('read each card the mythos phase drew on its own page', async ({ page, pictureOf }) => {
  pictureOf(page.getByRole('dialog', { name: 'Ravenous Ghoul' }));
  await test.step('Resume a two-player game in the upkeep and go on to the mythos phase', async () => {
    await resumeImportedGame(page, 'Two ghouls', twoGhoulsOnTopExport('Two ghouls'));
    await page.getByRole('button', { name: 'Next' }).click();
  });

  await test.step('The first page tells the doom; Continue turns to the Ghoul Minion', async () => {
    const changes = page.getByRole('dialog', { name: 'What the game did' });
    await expect(changes.getByRole('list', { name: 'Page 1 of 3' })).toBeVisible();
    await changes.getByRole('button', { name: 'Continue' }).click();
  });

  await test.step('The Ghoul Minion was drawn for Roland Banks and spawned engaged with him', async () => {
    const minion = page.getByRole('dialog', { name: 'Ghoul Minion' });
    await expect(minion).toContainText('drawn for Roland Banks');
    await expect(
      minion.getByRole('checkbox', { name: /Ghoul Minion: engaged with Roland Banks/ }),
    ).toBeChecked();
    await minion.getByRole('button', { name: 'Continue' }).click();
  });

  await test.step('The Ravenous Ghoul, drawn for Daisy Walker, is the last page', async () => {
    const ravenous = page.getByRole('dialog', { name: 'Ravenous Ghoul' });
    await expect(ravenous).toContainText('drawn for Daisy Walker');
    await expect(
      ravenous.getByRole('checkbox', { name: /Ravenous Ghoul: engaged with Daisy Walker/ }),
    ).toBeChecked();
    await expect(ravenous.getByRole('list', { name: 'Page 3 of 3' })).toBeVisible();
    await expect(ravenous.getByRole('button', { name: 'Done' })).toBeVisible();
  });
});

// Journey: the agenda would advance by doom in the mythos phase, and a card the players play
// (Mystifying Song) stops it until the end of the phase: they answer so, and the agenda stays.
test('hold the agenda with a card as it would advance', async ({ page, pictureOf }) => {
  pictureOf(headerSlots(page));
  await test.step('Resume a game in the upkeep of round 3 and go on to the mythos phase', async () => {
    await resumeImportedGame(page, 'Agenda held', beforeFourthMythosExport('Agenda held'));
    await page.getByRole('button', { name: 'Next' }).click();
  });

  await test.step('Answer that a card stops the agenda until the end of the phase', async () => {
    const question = page.getByRole('dialog', {
      name: "Does the agenda What's Going On?! advance?",
    });
    await question
      .getByRole('button', { name: 'Not until the end of the phase (a card stops it)' })
      .click();
    await expect(question).toBeHidden();
    await page
      .getByRole('dialog', { name: 'What the game did' })
      .getByRole('button', { name: 'Done' })
      .click();
  });

  await test.step("The agenda What's Going On?! stays, and the game log says why", async () => {
    await expect(page.getByRole('region', { name: 'Agenda' })).toContainText("What's Going On?!");
    await page.getByRole('button', { name: 'Game log' }).click();
    const log = page.getByRole('dialog', { name: 'Game log' });
    await expect(log).toContainText('The agenda cannot advance by doom until the end of the phase');
    await page.keyboard.press('Escape');
    await expect(log).toBeHidden();
  });
});

// Journey: in the enemy phase the Ravenous Ghoul engaged with Roland Banks attacks: the screen asks
// about the attack at once, Roland Banks takes it, the ghoul exhausts and the round goes on.
test('take the attack of an engaged enemy in the enemy phase', async ({ page }) => {
  const roland = page.getByRole('region', { name: 'Roland Banks' });

  await test.step('Resume a game with the Ravenous Ghoul engaged with Roland Banks', async () => {
    await resumeImportedGame(page, 'Ghoul engaged', mythosDrawnExport('Ghoul engaged'));
    await page.getByRole('button', { name: 'Start turn' }).click();
    await page.getByRole('button', { name: 'End turn' }).click();
  });

  await test.step('The enemy phase asks about the Ravenous Ghoul’s attack', async () => {
    await page.getByRole('button', { name: 'Next' }).click();
    const attack = page.getByRole('dialog', { name: 'Ravenous Ghoul attacks' });
    await expect(attack).toBeVisible();
    await attack.getByRole('button', { name: 'Done' }).click();
    await expect(attack).toBeHidden();
  });

  await test.step('Roland Banks took 1 damage and 1 horror, and the round goes on to the upkeep', async () => {
    await expect(roland.getByRole('img', { name: '8/9' })).toBeVisible();
    await expect(roland.getByRole('img', { name: '4/5' })).toBeVisible();
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(
      page.getByRole('list', { name: 'Phases' }).locator('[aria-current="step"]'),
    ).toHaveText('Upkeep');
  });
});

// Journey: in The Wages of Sin a card tells the players to discard the top card of the Spectral
// encounter deck – search that deck beside the encounter deck for Trapped Spirits and discard it,
// its top card: being Spectral, it goes to the Spectral discard pile, not the standard one.
test(
  'discard Trapped Spirits off the Spectral encounter deck onto the Spectral discard pile',
  { tag: '@flow' },
  async ({ page, isMobile }) => {
    test.skip(isMobile, 'A phone’s compact header leaves a second encounter deck out.');
    await test.step('Resume The Wages of Sin and search the Spectral encounter deck', async () => {
      await resumeImportedGame(
        page,
        'The Wages of Sin started',
        wagesOfSinStartedExport('The Wages of Sin started'),
      );
      await page
        .getByRole('button', { name: '20 cards left in the Spectral encounter deck' })
        .click();
      await page
        .getByRole('dialog', { name: 'Spectral encounter deck' })
        .getByRole('tab', { name: 'Search · 20' })
        .click();
      await page
        .getByRole('dialog', { name: 'Spectral encounter deck' })
        .getByRole('searchbox', { name: 'Name or trait' })
        .fill('Trapped Spirits');
    });

    await test.step('Discard Trapped Spirits, the top card', async () => {
      await page
        .getByRole('dialog', { name: 'Spectral encounter deck' })
        .getByRole('button', { name: 'Discard Trapped Spirits' })
        .click();
    });

    await test.step('The Spectral discard pile holds it', async () => {
      await expect(
        page.getByRole('button', { name: '19 cards left in the Spectral encounter deck' }),
      ).toBeVisible();
      await expect(
        page.getByRole('button', {
          name: 'Spectral discard pile, 1 card, Trapped Spirits on top',
        }),
      ).toBeVisible();
    });
  },
);
