import type { ResolutionStep, ScenarioResolutions } from '@arkham/engine';
import { FORGOTTEN_AGE_STORY } from '../the_forgotten_age/story';
import { HEART_OF_THE_ELDERS_PART_TWO_RESOLUTIONS } from './part_two_cards';

/** Translation key prefix for the steps the players do by hand. */
const byHandKeyPrefix = 'scenario.heartOfTheEldersPartTwo.resolution';

/**
 * What every ending of Part 2 reads: whether the Harbinger of Valusia is still alive and its
 * damage (by hand: the app records no number beside a sentence), the vengeance in the victory
 * display raising Yig's Fury (the jungle watches' cards included, as they are there now), the
 * victory points as experience, and each Poisoned weakness added to its investigator's deck (by
 * hand: the app keeps no decks).
 */
const endOfScenario: readonly ResolutionStep[] = [
  { kind: 'byHand', textKey: `${byHandKeyPrefix}.harbinger` },
  { kind: 'addVengeance', key: FORGOTTEN_AGE_STORY.yigsFury },
  { kind: 'awardXp', to: 'each', amount: 0, victoryDisplay: true },
  { kind: 'byHand', textKey: `${byHandKeyPrefix}.poisoned` },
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
