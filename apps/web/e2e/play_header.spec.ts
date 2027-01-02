import { expect, test, type Page } from './fixtures/test';
import {
  houseOpenedExport,
  resumeImportedGame,
  twoDecksExport,
  wagesOfSinStartedExport,
} from './fixtures/saved_games';
import { startQuickGame } from './fixtures/wizard';
import { readPinnedNotes } from './fixtures/pinned_notes';

// Journey: run the game clock from the header and the status row – read the agenda's doom and the
// act's clues, correct the doom in the agenda's token bubble, move on a phase, see why a step is refused, write a note in the game log, go back to a step from the game log and take a step back,
// then back the game up from the menu.
test('play the phases from the header', async ({ page }) => {
  await test.step('Start a quick game', async () => {
    await page.goto('/#/new');
    await startQuickGame(page);
    await expect(page.getByRole('heading', { name: 'Setup' })).toBeVisible();
  });

  await test.step('Read the agenda and the act', async () => {
    await expect(
      page.getByRole('region', { name: 'Agenda' }).getByRole('img', { name: 'Doom 0 / 3' }),
    ).toBeVisible();
    await expect(
      page.getByRole('region', { name: 'Act' }).getByRole('img', { name: 'Clues 0 / 2' }),
    ).toBeVisible();
  });

  await test.step('Put doom on the agenda from the bubble a double tap on it opens', async () => {
    await page.getByRole('region', { name: 'Agenda' }).locator('[data-card="agenda"]').dblclick();
    const bubble = page.getByRole('complementary', { name: "What's Going On?!" });
    await bubble.getByRole('button', { name: 'Add doom' }).click();
    await expect(page.getByRole('img', { name: 'Doom 1 / 3' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(bubble).toBeHidden();
  });

  await test.step('Move on to the investigation phase', async () => {
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByRole('heading', { name: 'Round 1' })).toBeVisible();
    await expect(
      page.getByRole('list', { name: 'Phases' }).locator('[aria-current="step"]'),
    ).toHaveText('Investigation');
  });

  await test.step('Try to move on before anyone took a turn', async () => {
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByRole('dialog', { name: 'Not possible' })).toContainText(
      'First Fake Seeker must take a turn.',
    );
  });

  await test.step('Dismiss the reason', async () => {
    await page.getByRole('button', { name: 'OK', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Not possible' })).toBeHidden();
  });

  await test.step('Write a note of the table into the game log', async () => {
    await page.getByRole('button', { name: 'Game log' }).click();
    const log = page.getByRole('dialog', { name: 'Game log' });
    await log
      .getByRole('textbox', { name: 'Write a note in the game log' })
      .fill('Roland found the relic');
    await log.getByRole('button', { name: 'Write' }).click();
    await expect(log.getByText('Note: Roland found the relic')).toBeInViewport();
    await page.keyboard.press('Escape');
    await expect(log).toBeHidden();
  });

  await test.step('Read the game log and go back to right after the doom correction', async () => {
    await page.getByRole('button', { name: 'Game log' }).click();
    const log = page.getByRole('dialog', { name: 'Game log' });
    await expect(log.getByRole('heading', { name: 'Round 1 · Investigation' })).toBeVisible();
    await log
      .getByRole('listitem')
      // The step, not the Setup section around it.
      .filter({ hasText: "1 doom on What's Going On?!", hasNot: page.getByRole('heading') })
      .getByRole('button', { name: 'Go back here' })
      .click();
    await page
      .getByRole('alertdialog', { name: 'Go back to this step?' })
      .getByRole('button', { name: 'Go back here' })
      .click();
    await expect(log).toBeHidden();
    await expect(page.getByRole('heading', { name: 'Setup' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Doom 1 / 3' })).toBeVisible();
  });

  await test.step('Undo the doom correction', async () => {
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(page.getByRole('img', { name: 'Doom 0 / 3' })).toBeVisible();
  });

  await test.step('Back up the game from the menu', async () => {
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Menu' }).click();
    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('button', { name: 'Export' })
      .click();
    expect((await download).suggestedFilename()).toMatch(/\.arkham\.json$/);
  });
});

/**
 * The parts of the play screen that show the saved game: the header's places, the status row (named
 * by its round), the map and the investigators. The notices about the last step (what it drew or
 * skipped) are left out: they belong to the session that played it, not to the saved game (#711).
 */
const shownGame = (page: Page, round: string) =>
  page.getByRole('region', {
    name: new RegExp(`^(Encounter deck|Agenda|Act|Scenario|Victory|${round}|Map|Investigators)$`),
  });

/** The phase the status row's phase track marks as the current one. */
const currentPhase = (page: Page) =>
  page.getByRole('list', { name: 'Phases' }).locator('[aria-current="step"]');

// Journey, continued: play The Gathering on through two full rounds from Roland Banks' first turn,
// and reload the page once round 2's mythos phase has drawn, the riskiest moment to lose the tab:
// the game comes back exactly as it was. What the game does by itself, the mythos phase's doom,
// is pinned to the agenda as a note; the upkeep's resource is ticked at the table.
test(
  'play two rounds and reload in the middle of the mythos phase',
  { tag: '@flow' },
  async ({ page }) => {
    await test.step('Resume the game on Roland Banks’ first turn, the house open', async () => {
      await resumeImportedGame(
        page,
        'Two rounds',
        houseOpenedExport('Two rounds', { atTable: true }),
      );
      await expect(page.getByRole('heading', { name: 'Round 1' })).toBeVisible();
      await expect(currentPhase(page)).toHaveText('Investigation');
    });

    await test.step('End the turn and play on through the enemy and upkeep phases', async () => {
      await page.getByRole('button', { name: 'End turn' }).click();
      for (const phase of ['Enemy', 'Upkeep']) {
        await page.getByRole('button', { name: 'Next' }).click();
        await expect(currentPhase(page)).toHaveText(phase);
      }
    });

    await test.step('The upkeep lists Roland Banks’ readying, draw, resource and hand size, and gives the resource he ticked once Done', async () => {
      const upkeep = page.getByRole('dialog', { name: 'Upkeep phase' });
      const resources = page
        .getByRole('region', { name: 'Roland Banks' })
        .locator('[data-stat="resources"] data');
      await expect(upkeep.getByRole('group', { name: 'Roland Banks' }).locator('label')).toHaveText(
        [
          'Ready your exhausted cards',
          'Draw 1 card',
          'Gain 1 resource',
          'Discard down to your hand size of 8 cards',
        ],
      );
      await upkeep.getByRole('checkbox', { name: 'Gain 1 resource' }).check();
      await expect(resources).toHaveText('5');
      await upkeep.getByRole('button', { name: 'Done' }).click();
      await expect(upkeep).toBeHidden();
      await expect(resources).toHaveText('6');
    });

    await test.step('Start round 2: its doom is pinned to the agenda before Dissonant Voices, drawn for Roland Banks, who resolves it', async () => {
      await page.getByRole('button', { name: 'Next' }).click();
      await expect(page.getByRole('heading', { name: 'Round 2', exact: true })).toBeVisible();
      await expect(currentPhase(page)).toHaveText('Mythos');
      const revelation = page.getByRole('dialog', { name: 'Revelation of Dissonant Voices' });
      await expect(revelation).toHaveCount(0);
      await readPinnedNotes(page, /Round 2, Mythos/, "1 doom on What's Going On?!");
      await expect(revelation.getByRole('group', { name: 'Done by the app' })).toHaveCount(0);
      await revelation.getByRole('button', { name: 'Resolve' }).click();
      await expect(revelation).toBeHidden();
      await expect(page.getByRole('dialog', { name: 'What the game did' })).toHaveCount(0);
      await expect(
        page
          .getByRole('region', { name: 'Roland Banks' })
          .getByRole('list', { name: 'Threat area' }),
      ).toContainText('Dissonant Voices');
    });

    await test.step('Reload: the game comes back exactly as it was', async () => {
      const before = await shownGame(page, 'Round 2').allInnerTexts();
      expect(before).toHaveLength(8);
      await page.reload();
      await expect(shownGame(page, 'Round 2')).toHaveText(before, { useInnerText: true });
      await expect(currentPhase(page)).toHaveText('Mythos');
    });

    await test.step('Play round 2: Roland Banks’ turn, then the enemy and upkeep phases', async () => {
      await page.getByRole('button', { name: 'Next' }).click();
      await expect(currentPhase(page)).toHaveText('Investigation');
      await page.getByRole('button', { name: 'Start turn' }).click();
      await page.getByRole('button', { name: 'End turn' }).click();
      for (const phase of ['Enemy', 'Upkeep']) {
        await page.getByRole('button', { name: 'Next' }).click();
        await expect(currentPhase(page)).toHaveText(phase);
      }
    });

    await test.step('Round 3 begins once the upkeep is done, after a warning that Roland Banks’ resource is not ticked', async () => {
      const upkeep = page.getByRole('dialog', { name: 'Upkeep phase' });
      await upkeep.getByRole('button', { name: 'Done' }).click();
      await expect(upkeep.getByRole('alert')).toHaveText(
        'Roland Banks gains no resource this round. Tick it, or press Done again to go on without it.',
      );
      await upkeep.getByRole('checkbox', { name: 'Gain 1 resource' }).check();
      await expect(upkeep.getByRole('alert')).toHaveCount(0);
      await upkeep.getByRole('button', { name: 'Done' }).click();
      await expect(upkeep).toBeHidden();
      await page.getByRole('button', { name: 'Next' }).click();
      await expect(page.getByRole('heading', { name: 'Round 3', exact: true })).toBeVisible();
      await expect(
        page.getByRole('complementary', { name: 'Round 3, Mythos' }).getByRole('button', {
          name: "1 doom on What's Going On?!",
        }),
      ).toBeVisible();
    });
  },
);

// Journey: card text that lasts for everyone has no card to sit on – open the status row's
// Reminders, remind of "Time 3" on the table until we remove it, and read it in the list, which
// the button's count follows.
test('remind of a lasting effect on the table from the status row', async ({ page }) => {
  const reminders = page.getByRole('dialog', { name: 'Reminders' });
  const remind = page.getByRole('dialog', { name: 'New reminder' });

  await test.step('Import a game in which the house is open and open the Reminders', async () => {
    await resumeImportedGame(page, 'The house is open', houseOpenedExport('The house is open'));
    await page.getByRole('button', { name: 'Reminders', exact: true }).click();
    await expect(reminders.getByText(/^No reminders\./)).toBeVisible();
  });

  await test.step('Remind of "Time 3" on the table until we remove it', async () => {
    await reminders.getByRole('button', { name: 'Remind…' }).click();
    await expect(remind.getByRole('radio', { name: 'Table' })).toBeChecked();
    await remind.getByRole('textbox', { name: 'Your words' }).fill('Time 3');
    await remind.getByRole('button', { name: 'Remind' }).click();
  });

  await test.step('The list shows it under Table, and the button counts 1', async () => {
    await expect(reminders.getByRole('region', { name: 'Table' }).getByRole('listitem')).toHaveText(
      ['Time 3Until we remove it'],
    );
    await expect(page.getByRole('button', { name: 'Reminders, 1 reminder' })).toBeAttached();
  });
});

// Journey: a scenario with three encounter decks, or with two agendas and acts at once, fills the
// header – on every tablet its cards shrink to one row, so the map keeps its height.
test('keep a crowded header to one row on a tablet', async ({ page }) => {
  const tablets = [
    { width: 744, height: 1133 },
    { width: 1024, height: 768 },
    { width: 1180, height: 820 },
  ];
  const lowerEdges = () =>
    page
      .locator('#board > header > section:not([data-pool])')
      .evaluateAll((places) =>
        places.map((place) => Math.round(place.getBoundingClientRect().bottom)),
      );

  for (const { game, file } of [
    { game: 'Three encounter decks', file: wagesOfSinStartedExport('Three encounter decks') },
    { game: 'Two agendas and acts', file: twoDecksExport('Two agendas and acts') },
  ])
    await test.step(`${game}: the places stand on one line, none off the screen`, async () => {
      await page.goto('/');
      await resumeImportedGame(page, game, file);
      for (const tablet of tablets) {
        await page.setViewportSize(tablet);
        await expect.poll(async () => new Set(await lowerEdges()).size).toBe(1);
        const overflow = await page
          .locator('#board > header')
          .evaluate((header) => header.scrollWidth - header.clientWidth);
        expect(overflow).toBe(0);
      }
    });
});
