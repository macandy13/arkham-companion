import { type ResolutionStep, type ScenarioResolutions } from '@arkham/engine';
import { vengeanceVictoryAndPoison } from '../the_forgotten_age/resolution_steps';
import { harbingersFate } from '../the_forgotten_age/harbinger';
import { HEART_OF_THE_ELDERS_PART_TWO_RESOLUTIONS } from './part_two_cards';

/** Translation key prefix for the steps the players do by hand. */
const byHandKeyPrefix = 'scenario.heartOfTheEldersPartTwo.resolution';

/** What every ending of Part 2 reads; the vengeance includes the jungle watches' cards, as they are there now. */
const endOfScenario: readonly ResolutionStep[] = [
  harbingersFate(`${byHandKeyPrefix}.harbinger`),
  ...vengeanceVictoryAndPoison(byHandKeyPrefix),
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
