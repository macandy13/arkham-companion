import { expect, test } from './fixtures/test';

// Journey: the new game wizard from the entry points to a started game.
test('start a new game', async ({ page }) => {
  const portraits = page.getByRole('list', { name: 'Investigators' });
  const search = page.getByRole('searchbox', { name: 'Search by name' });

  await test.step('Choose a quick game', async () => {
    await page.goto('/#/new');
    await expect(page.getByRole('heading', { level: 1, name: 'New game' })).toBeVisible();
    await page.getByRole('link', { name: 'One scenario', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Scenario' })).toBeVisible();
  });

  await test.step('Choose the scenario', async () => {
    await page.getByRole('radio', { name: 'The Gathering', exact: true }).check();
    await page.getByRole('button', { name: 'Next: Setup' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Setup' })).toBeVisible();
  });

  await test.step('Pick the difficulty', async () => {
    await page.getByRole('radio', { name: 'Hard' }).check();
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(portraits.getByRole('listitem')).toHaveCount(3);
  });

  await test.step('Search for an investigator by name', async () => {
    await search.fill('guardian');
    await expect(portraits.getByRole('listitem')).toHaveCount(1);
    await expect(portraits).toContainText('Fake Guardian');
  });

  await test.step('Seat the guardian', async () => {
    await portraits.getByRole('button', { name: /Fake Guardian/ }).click();
    await page.getByRole('button', { name: 'Select', exact: true }).click();
    await expect(portraits.getByRole('button', { name: /Fake Guardian.*Seat 1/ })).toBeVisible();
  });

  await test.step('Filter by class and seat the seeker', async () => {
    await search.clear();
    await page.getByRole('button', { name: 'Filters' }).click();
    await page.getByRole('button', { name: 'Seeker', exact: true }).click();
    await page.getByRole('button', { name: 'Filters (1 set)' }).click();
    // The seated guardian stays first, whatever the filters.
    await expect(portraits.getByRole('listitem')).toHaveText([/Fake Guardian/, /Fake Seeker/]);
    await portraits.getByRole('button', { name: /Fake Seeker/ }).click();
    await page.getByRole('button', { name: 'Select', exact: true }).click();
    await expect(page.getByText('Fake Guardian and Fake Seeker')).toBeVisible();
  });

  await test.step('Make the seeker the lead investigator', async () => {
    await portraits.getByRole('button', { name: /Fake Seeker/ }).click();
    await page.getByRole('button', { name: 'Make lead investigator' }).click();
    await expect(page.getByText('Fake Seeker and Fake Guardian')).toBeVisible();
  });

  await test.step('Reload: the choices are kept', async () => {
    await page.reload();
    await expect(page.getByText('Fake Seeker and Fake Guardian')).toBeVisible();
  });

  await test.step('Go back to the setup', async () => {
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('radio', { name: 'Hard' })).toBeChecked();
  });

  await test.step('Review the summary', async () => {
    await page.getByRole('button', { name: 'Next' }).click();
    await page.getByRole('button', { name: 'Next' }).click();
    const summary = page.getByRole('region', { name: 'Summary' });
    await expect(summary).toContainText('Hard');
    await expect(page.getByRole('listitem').filter({ hasText: 'Fake Guardian' })).toBeVisible();
    await expect(page.getByRole('listitem').filter({ hasText: 'Fake Seeker' })).toBeVisible();
  });

  await test.step('Start the game', async () => {
    await page.getByRole('button', { name: 'Start game' }).click();
    await expect(page).toHaveURL(/#\/game\/.+/);
    await expect(page.getByRole('toolbar', { name: 'Zoom' })).toBeVisible();
  });
});

// Journey: a campaign from the wizard to its first game, then back to it from the home screen
// through its campaign log.
test('start a campaign and resume it from its log', async ({ page }) => {
  await test.step('Choose a new campaign', async () => {
    await page.goto('/#/new');
    await page.getByRole('link', { name: 'New campaign' }).click();
    await expect(
      page.getByRole('radio', { name: 'Night of the Zealot', exact: true }),
    ).toBeChecked();
  });

  await test.step('Pick the difficulty and the team', async () => {
    await page.getByRole('button', { name: 'Next: Setup' }).click();
    await page.getByRole('radio', { name: 'Hard' }).check();
    await page.getByRole('button', { name: 'Next' }).click();
    await page
      .getByRole('list', { name: 'Investigators' })
      .getByRole('button', { name: /Fake Seeker/ })
      .click();
    await page.getByRole('button', { name: 'Select', exact: true }).click();
    await page.getByRole('button', { name: 'Next' }).click();
  });

  await test.step('Start the campaign with its first scenario', async () => {
    await page.getByRole('button', { name: 'Start game' }).click();
    await expect(page).toHaveURL(/#\/game\/.+/);
  });

  let gameUrl = '';
  await test.step('The home screen lists the campaign', async () => {
    gameUrl = page.url();
    await page.goto('/#/');
    const shelf = page.getByRole('list', { name: 'Your games' });
    await expect(shelf).toContainText('Night of the Zealot – Fake Seeker');
    await expect(shelf).toContainText('Chapter 1: The Gathering');
    await shelf.getByRole('button', { name: 'More for Night of the Zealot – Fake Seeker' }).click();
    await shelf.getByRole('button', { name: 'Read the log' }).click();
    await expect(page).toHaveURL(/#\/campaign\/.+/);
  });

  await test.step('The log shows the team and continues the first scenario', async () => {
    await expect(page.getByRole('heading', { name: 'Night of the Zealot' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Investigators', exact: true })).toContainText(
      'Fake Seeker',
    );
    await page.getByRole('link', { name: 'Continue The Gathering' }).click();
    await expect(page).toHaveURL(gameUrl);
  });
});

test('start The Circle Undone: the team picks the missing persons who play the prologue', async ({
  page,
}) => {
  await test.step('Choose The Circle Undone and its team', async () => {
    await page.goto('/#/new');
    await page.getByRole('link', { name: 'New campaign' }).click();
    await page.getByRole('radio', { name: 'The Circle Undone', exact: true }).click();
    await page.getByRole('button', { name: 'Next: Setup' }).click();
    await page.getByRole('button', { name: 'Next' }).click();
    await page
      .getByRole('list', { name: 'Investigators' })
      .getByRole('button', { name: /Fake Seeker/ })
      .click();
    await page.getByRole('button', { name: 'Select', exact: true }).click();
    await page.getByRole('button', { name: 'Next' }).click();
  });

  await test.step('Pick Valentino Rivas for the prologue', async () => {
    const seat = page.getByRole('group', { name: 'Fake Seeker' });
    await expect(seat.getByRole('radio', { name: 'Gavriella Mizrah' })).toBeChecked();
    await seat.getByRole('radio', { name: 'Valentino Rivas' }).check();
  });

  await test.step('Start: Valentino plays the prologue, the campaign keeps its team', async () => {
    await page.getByRole('button', { name: 'Start game' }).click();
    await expect(page).toHaveURL(/#\/game\/.+/);
    await expect(page.getByRole('main')).toContainText('Valentino Rivas');
    await page.goto('/#/');
    await expect(page.getByRole('list', { name: 'Your games' })).toContainText(
      'The Circle Undone – Fake Seeker',
    );
  });
});

// Journey: The Forgotten Age opens with a prologue whose supply shop comes before The Untamed
// Wilds, so starting it lands on its campaign log, which offers the prologue before the game.
test('start The Forgotten Age: its log offers the prologue with the supplies first', async ({
  page,
}) => {
  await test.step('Choose The Forgotten Age and its team, then start it', async () => {
    await page.goto('/#/new');
    await page.getByRole('link', { name: 'New campaign' }).click();
    await page.getByRole('radio', { name: 'The Forgotten Age', exact: true }).click();
    await page.getByRole('button', { name: 'Next: Setup' }).click();
    await page.getByRole('button', { name: 'Next' }).click();
    await page
      .getByRole('list', { name: 'Investigators' })
      .getByRole('button', { name: /Fake Seeker/ })
      .click();
    await page.getByRole('button', { name: 'Select', exact: true }).click();
    await page.getByRole('button', { name: 'Next' }).click();
    await page.getByRole('button', { name: 'Start game' }).click();
  });

  await test.step('The campaign log offers the prologue, not The Untamed Wilds', async () => {
    await expect(page).toHaveURL(/#\/campaign\/.+/);
    await expect(page.getByRole('link', { name: 'Continue The Untamed Wilds' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Read the interlude Prologue' }).click();
  });

  await test.step('After its story, the prologue sells Fake Seeker the supplies', async () => {
    await page
      .getByRole('dialog', { name: 'Prologue' })
      .getByRole('button', { name: 'Next' })
      .click();
    const shop = page.getByRole('dialog', { name: 'Into the campaign log' });
    await expect(
      shop.getByRole('group', { name: /Fake Seeker: 10 of 10 supply points left/ }),
    ).toBeVisible();
  });
});

// Journey: The Dunwich Legacy's prologue lets the players choose which missing professor to look
// for first, so starting it lands on its campaign log, and the scenario they chose is set up next.
test('start The Dunwich Legacy: its prologue picks The House Always Wins to play first', async ({
  page,
  pictureOf,
}) => {
  // Only the next scenario's button: the log's Scenarios sheet grows with every scenario the
  // campaign gains, and a new scenario shouldn't redraw this flow's picture.
  pictureOf(page.getByRole('button', { name: 'Set up The House Always Wins' }));
  await test.step('Choose The Dunwich Legacy and its team, then start it', async () => {
    await page.goto('/#/new');
    await page.getByRole('link', { name: 'New campaign' }).click();
    await page.getByRole('radio', { name: 'The Dunwich Legacy', exact: true }).click();
    await page.getByRole('button', { name: 'Next: Setup' }).click();
    await page.getByRole('button', { name: 'Next' }).click();
    await page
      .getByRole('list', { name: 'Investigators' })
      .getByRole('button', { name: /Fake Seeker/ })
      .click();
    await page.getByRole('button', { name: 'Select', exact: true }).click();
    await page.getByRole('button', { name: 'Next' }).click();
    await page.getByRole('button', { name: 'Start game' }).click();
  });

  await test.step('The prologue asks which professor to look for first', async () => {
    await expect(page).toHaveURL(/#\/campaign\/.+/);
    await page.getByRole('button', { name: 'Read the interlude Prologue' }).click();
    await page.getByRole('radio', { name: /^Dr\. Francis Morgan/ }).check();
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(
      page
        .getByRole('dialog', { name: 'Into the campaign log' })
        .getByText('Play The House Always Wins next.'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Write into the log' }).click();
  });

  await test.step('The campaign log sets The House Always Wins up next', async () => {
    await expect(page.getByRole('button', { name: 'Set up The House Always Wins' })).toBeVisible();
  });
});
