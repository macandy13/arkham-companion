import { expect, SAME_ON_A_PHONE, test } from '../fixtures/test';
import { stepInvestigatorCounter } from '../fixtures/counter_bubble';
import {
  fakeGuardian,
  fakeSeeker,
  gatheringWonSteps,
  openStoredCampaignSteps,
} from '../fixtures/saved_campaigns';
import { startCampaign } from '../fixtures/wizard';

// Situations on the campaign log, each photographed as it ends; corner cases are in
// `e2e/states/` (coding guidelines §3).

test('the log of a campaign just started', async ({ page }) => {
  await startCampaign(page, 'Fake Seeker');

  await page.goto('/#/');
  await page.getByRole('button', { name: /^More for / }).click();
  await page.getByRole('button', { name: 'Read the log' }).click();

  await expect(page.getByRole('region', { name: 'Scenarios' })).toContainText('The Gathering');
});

test('the game log of The Gathering, read from the campaign log', async ({ page, pictureOf }) => {
  const log = page.getByRole('dialog', { name: 'Game log' });
  pictureOf(log);
  // The log shows when each step was stored; a fixed clock keeps that time in the picture.
  await page.clock.setFixedTime(new Date('2026-10-31T20:00:00Z'));
  await startCampaign(page, 'Fake Seeker');

  await page.goto('/#/');
  await page.getByRole('button', { name: /^More for / }).click();
  await page.getByRole('button', { name: 'Read the log' }).click();
  await page.getByRole('button', { name: 'Game log of The Gathering' }).click();

  await expect(log).toContainText('The scenario begins');
});

test('the history of the campaign log, with the victory points behind The Gathering’s experience', async ({
  page,
  pictureOf,
}) => {
  const history = page.getByRole('dialog', { name: 'Campaign log history' });
  pictureOf(history);
  await openStoredCampaignSteps(page, 'Sunday with Kim', (id) =>
    gatheringWonSteps(id, [fakeSeeker, fakeGuardian]),
  );

  await page.getByRole('banner').getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'History' }).click();

  await expect(history).toContainText(
    'Fake Seeker, Fake Guardian each earn 6 experience: 4 victory points (Ghoul Priest 2, Attic 1, Cellar 1) + 2 from the resolution',
  );
});

test('a table note stuck on Cultists Who Got Away, beside a name the players wrote', async ({
  page,
  pictureOf,
}) => {
  const away = page.getByRole('region', { name: 'Cultists Who Got Away' });
  pictureOf(away);
  await startCampaign(page, 'Fake Seeker');
  await page.goto('/#/');
  await page.getByRole('button', { name: /^More for / }).click();
  await page.getByRole('button', { name: 'Read the log' }).click();

  await away
    .getByRole('textbox', { name: 'New name on Cultists Who Got Away' })
    .fill('Herman Collins');
  await away.getByRole('button', { name: 'Write' }).click();
  await away.getByRole('button', { name: 'Note on Cultists Who Got Away' }).click();
  const line = away.getByRole('textbox', {
    name: 'New line on the table note on Cultists Who Got Away',
  });
  await line.fill('Ruth fled towards the docks');
  await line.press('Enter');
  await away.getByRole('button', { name: 'Note on Cultists Who Got Away' }).click();

  await expect(
    away.getByRole('complementary', { name: 'Table note on Cultists Who Got Away' }),
  ).toHaveText(/Ruth fled towards the docks/);
});

test('the resolution of a game its only investigator lost to horror', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  await startCampaign(page, 'Fake Seeker');
  await expect(page.getByRole('region', { name: 'Fake Seeker' })).toBeVisible();
  await stepInvestigatorCounter(page, 'Fake Seeker', 'sanity', 'Take horror', 8);

  await expect(page.getByRole('dialog', { name: 'The scenario is over' })).toBeVisible();
});

test('what the resolution writes into the log, the jobs at the table to tick off', async ({
  page,
  pictureOf,
  isMobile,
}) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  const dialog = page.locator('#resolution');
  pictureOf(dialog);
  await startCampaign(page, 'Fake Seeker');
  await expect(page.getByRole('region', { name: 'Fake Seeker' })).toBeVisible();
  await stepInvestigatorCounter(page, 'Fake Seeker', 'sanity', 'Take horror', 8);
  await dialog.getByRole('button', { name: 'Next' }).click();

  await expect(
    dialog.getByRole('group', { name: 'At the table' }).getByRole('checkbox'),
  ).not.toHaveCount(0);
});

test('the setup preview of The Midnight Masks', async ({ page, isMobile }) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  await startCampaign(page, 'Fake Seeker');
  await expect(page.getByRole('region', { name: 'Fake Seeker' })).toBeVisible();
  await stepInvestigatorCounter(page, 'Fake Seeker', 'sanity', 'Take horror', 8);
  const dialog = page.locator('#resolution');
  await dialog.getByRole('button', { name: 'Next' }).click();
  await dialog.getByRole('button', { name: 'Write into the log' }).click();
  await page.getByRole('button', { name: 'OK' }).click();
  await page.getByRole('button', { name: 'Set up The Midnight Masks' }).click();

  const preview = page.getByRole('dialog', { name: 'Set up The Midnight Masks' });
  await expect(preview.getByRole('region', { name: 'From the campaign log' })).toContainText(
    'The investigators start at Your House',
  );
  await expect(preview.getByRole('button', { name: 'Start game' })).toBeEnabled();
});

test('the campaign log on the scenario card, with a recorded line and a Supplies tally', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  await startCampaign(page, 'Fake Seeker');
  const scenario = page.getByRole('region', { name: 'Scenario' });
  await scenario.getByRole('heading').getByRole('button').click();
  const card = page.getByRole('dialog', { name: /The Gathering/ });

  await card.getByRole('button', { name: 'Write a line in the campaign log' }).click();
  await page.getByLabel('Line', { exact: true }).fill('We found the key');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await card.getByRole('button', { name: 'Add a tally' }).click();
  await page.getByLabel('Name of the tally').fill('Supplies');
  await page.getByRole('button', { name: 'Add', exact: true }).click();

  await expect(card.getByRole('button', { name: 'Supplies: 0, change' })).toBeVisible();
});

test('a line to write in the campaign log, asked from the scenario card', async ({
  page,
  isMobile,
  pictureOf,
}) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  pictureOf(page.getByRole('alertdialog', { name: 'Write a line in the campaign log' }));
  await startCampaign(page, 'Fake Seeker');
  const scenario = page.getByRole('region', { name: 'Scenario' });
  await scenario.getByRole('heading').getByRole('button').click();
  await page
    .getByRole('dialog', { name: /The Gathering/ })
    .getByRole('button', { name: 'Write a line in the campaign log' })
    .click();

  await page.getByLabel('Line', { exact: true }).fill('We found the key');

  await expect(
    page.getByRole('alertdialog', { name: 'Write a line in the campaign log' }),
  ).toBeVisible();
});

test("the experience bubble of an investigator's column on the log page, with 1 experience earned", async ({
  page,
  pictureOf,
  isMobile,
}) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  const bubble = page.getByRole('complementary', { name: 'Fake Seeker · Experience' });
  pictureOf(bubble);
  await startCampaign(page, 'Fake Seeker');
  await page.goto('/#/');
  await page.getByRole('button', { name: /^More for / }).click();
  await page.getByRole('button', { name: 'Read the log' }).click();
  await page.getByRole('button', { name: /^Fake Seeker · Experience/ }).click();
  await bubble.getByRole('button', { name: 'Raise Experience earned by 1' }).click();

  await expect(bubble.getByRole('region', { name: 'Experience earned' })).toContainText('1');
});

test('the campaign notes with a line and a tally the players wrote on the log page', async ({
  page,
  pictureOf,
  isMobile,
}) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  const notes = page.getByRole('region', { name: 'Campaign Notes' });
  pictureOf(notes);
  await startCampaign(page, 'Fake Seeker');
  await page.goto('/#/');
  await page.getByRole('button', { name: /^More for / }).click();
  await page.getByRole('button', { name: 'Read the log' }).click();
  const entry = notes.getByRole('textbox', { name: 'New entry' });
  await entry.fill('We found the key');
  await notes.getByRole('button', { name: 'Write' }).click();
  await expect(notes.getByRole('listitem')).toHaveText(['We found the key']);
  await entry.fill('Doubt');
  await notes.getByRole('button', { name: 'Tally' }).click();
  await page.getByRole('button', { name: 'OK' }).click();

  // The written notice slides away after OK; the picture waits until it is gone.
  await expect(page.getByRole('button', { name: 'Undo' })).toBeHidden();
  await expect(notes.getByRole('button', { name: 'Doubt: 1, change' })).toBeVisible();
});

test("The Forgotten Age's investigator column, its supplies on a line of their own", async ({
  page,
  pictureOf,
  isMobile,
}) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  const investigators = page.locator('#campaign-investigators');
  pictureOf(investigators);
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
  await page.getByRole('button', { name: 'Read the interlude Prologue' }).click();
  await page
    .getByRole('dialog', { name: 'Prologue' })
    .getByRole('button', { name: 'Next' })
    .click();
  const shop = page.getByRole('dialog', { name: 'Into the campaign log' });
  for (const supply of ['Canteen', 'Compass', 'Binoculars']) {
    await shop.getByRole('checkbox', { name: new RegExp(`^${supply}`) }).check();
  }
  await page.getByRole('button', { name: 'Write into the log' }).click();
  // Writing the interlude leaves the page scrolled down to the next scenario's button.
  await investigators.scrollIntoViewIfNeeded();

  await expect(investigators).toContainText('Canteen');
});
