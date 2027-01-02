import { expect, SAME_ON_A_PHONE, test } from '../fixtures/test';
import { stepInvestigatorCounter } from '../fixtures/counter_bubble';
import { inventedStory } from '../fixtures/mock_guide';
import {
  fakeSeeker,
  cityOfArchivesNextEvents,
  forgottenAgeStartedEvents,
  openStoredCampaign,
  restlessNightsDueEvents,
} from '../fixtures/saved_campaigns';
import { showStoryText } from '../fixtures/settings';

// With story text on, the end of a Forgotten Age scenario and its interludes show their passages
// cut out of the campaign guide, here the mock guide of invented text (fixtures/mock_guide.ts).

test('the story passage of a resolution, from the campaign guide', async ({
  page,
  pictureOf,
  isMobile,
}) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  await showStoryText(page);
  await openStoredCampaign(page, 'Story – Fake Seeker', (id) =>
    forgottenAgeStartedEvents(id, [fakeSeeker]),
  );
  await page.getByRole('button', { name: 'Set up The Untamed Wilds' }).click();
  const setup = page.getByRole('dialog', { name: 'Set up The Untamed Wilds' });
  await setup.getByRole('button', { name: 'Next' }).click();
  await expect(setup.getByRole('blockquote')).toContainText(inventedStory('Scenario I'));
  await setup.getByRole('button', { name: 'Next' }).click();
  await setup.getByRole('button', { name: 'Start game' }).click();
  await page
    .getByRole('dialog', { name: 'At the table' })
    .getByRole('button', { name: 'Done' })
    .click();
  await stepInvestigatorCounter(page, 'Fake Seeker', 'sanity', 'Take horror', 8);
  const dialog = page.locator('#resolution');
  pictureOf(dialog);
  await dialog.getByRole('button', { name: 'Next' }).click();

  const passage = dialog.getByRole('figure');
  await expect(passage.getByRole('blockquote')).toContainText(
    inventedStory('If no resolution was reached'),
  );
  await expect(
    passage.getByRole('link', { name: 'The Forgotten Age campaign guide, page 5.' }),
  ).toBeVisible();
});

test('an interlude walks through the guide’s sections, each followed by what it asks', async ({
  page,
  pictureOf,
  isMobile,
}) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  await showStoryText(page);
  await openStoredCampaign(page, 'Story – Fake Seeker', (id) =>
    restlessNightsDueEvents(id, [fakeSeeker]),
  );
  await page.getByRole('button', { name: 'Read the interlude Restless Nights' }).click();
  const dialog = page.locator('#interlude');

  await expect(dialog.getByRole('link', { name: /campaign guide, page 7/ })).toBeVisible();
  const sleep = dialog.getByRole('group').filter({ hasText: 'Restful Sleep' });
  await expect(sleep.getByRole('blockquote')).toBeHidden();
  await sleep.getByText('Restful Sleep', { exact: true }).click();
  await expect(sleep.getByRole('blockquote')).toContainText(inventedStory('Restful Sleep'));

  await dialog.getByRole('button', { name: 'Next' }).click();
  await expect(dialog.getByText('Tossing and Turning', { exact: true })).toBeVisible();
  await expect(dialog.getByRole('group', { name: 'Pick one' })).toBeVisible();
  pictureOf(dialog);
});

test('a scenario’s intro reads its sections before the setup, each answer picking the next', async ({
  page,
  pictureOf,
  isMobile,
}) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  await showStoryText(page);
  await openStoredCampaign(page, 'Story – Fake Seeker', (id) =>
    cityOfArchivesNextEvents(id, [fakeSeeker]),
  );
  await page.getByRole('button', { name: 'Set up The City of Archives' }).click();
  const dialog = page.getByRole('dialog', { name: 'Set up The City of Archives' });
  const resist = dialog.getByRole('radio', { name: 'Refuse and resist captivity.' });
  pictureOf(dialog);
  await dialog.getByRole('button', { name: 'Next' }).click();

  await expect(dialog.getByRole('blockquote')).toContainText(inventedStory('Intro 1'));
  await resist.check();
  await dialog.getByRole('button', { name: 'Next' }).click();
  await expect(dialog.getByRole('blockquote')).toContainText(inventedStory('Intro 3'));
  await dialog.getByRole('button', { name: 'Next' }).click();
  await expect(dialog.getByRole('button', { name: 'Start game' })).toBeEnabled();
  await expect(resist).toHaveCount(0);

  await dialog.getByRole('button', { name: 'Back' }).click();
  await dialog.getByRole('button', { name: 'Back' }).click();
  await expect(dialog.getByRole('blockquote')).toContainText(inventedStory('Intro 1'));
  await expect(resist).toBeChecked();
});
