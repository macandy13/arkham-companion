import type { Locator, Page } from '@playwright/test';

/**
 * The play screen's header slots, from the pursuit area or the encounter deck to the token pool with the chaos bag: the subject of a picture
 * about the header (`pictureOf`), so it leaves out the map and the investigators below it. The
 * header itself has no role to find it by, as a `<header>` inside `<main>` is no landmark.
 */
export function headerSlots(page: Page): Locator {
  return page.getByRole('region', {
    name: /^(Pursuit|Encounter deck|Cultist deck|Agenda|Act|Scenario|Victory|Tokens)( · deck \d+)?$/,
  });
}
