import { byHand, victoryXp, type ResolutionStep, type ScenarioResolutions } from '@arkham/engine';
import { harbingersFate } from '../the_forgotten_age/harbinger';
import { FORGOTTEN_AGE_STORY } from '../the_forgotten_age/story';
import { HEART_OF_THE_ELDERS_PART_TWO_RESOLUTIONS } from './part_two_cards';

/** Translation key prefix for the steps the players do by hand. */
const byHandKeyPrefix = 'scenario.heartOfTheEldersPartTwo.resolution';

/**
 * What every ending of Part 2 reads: whether the Harbinger of Valusia is still alive and its
 * damage, the vengeance in the victory
 * display raising Yig's Fury (the jungle watches' cards included, as they are there now), the
 * victory points as experience, and each investigator who had a Poisoned weakness in their threat
 * area at the end, or as they left the game, adding it to their deck (by hand: the app keeps no
 * decks).
 */
const endOfScenario: readonly ResolutionStep[] = [
  harbingersFate(`${byHandKeyPrefix}.harbinger`),
  { kind: 'addVengeance', key: FORGOTTEN_AGE_STORY.yigsFury },
  victoryXp(),
  byHand(`${byHandKeyPrefix}.poisoned`),
];

/**
 * Heart of the Elders, Part 2's resolutions: R1 (Alejandro rescued) and R2 (Alejandro missing)
 * from act 2 differ only in their story; with no resolution the guide reads one of them by the
 * same log entry, so all three read the same steps.
 */
export const heartOfTheEldersPartTwoResolutions: ScenarioResolutions = {
  none: endOfScenario,
  byId: {
    [HEART_OF_THE_ELDERS_PART_TWO_RESOLUTIONS.rescuedAlejandro]: endOfScenario,
    [HEART_OF_THE_ELDERS_PART_TWO_RESOLUTIONS.alejandroMissing]: endOfScenario,
  },
};
