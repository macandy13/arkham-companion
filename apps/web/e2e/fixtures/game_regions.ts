import type { Locator, Page } from '@playwright/test';

/**
 * The play screen's header slots, from the chaos bag to the token pool: the subject of a picture
 * about the header (`pictureOf`), so it leaves out the map and the investigators below it. The
 * header itself has no role to find it by, as a `<header>` inside `<main>` is no landmark.
 */
export function headerSlots(page: Page): Locator {
  return page.getByRole('region', {
    name: /^(Chaos bag|Encounter deck|Cultist deck|Agenda|Act|Scenario|Victory|Token pool)( · deck \d+)?$/,
  });
}
