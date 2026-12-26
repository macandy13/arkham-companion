import type { ResolutionStep, ScenarioResolutions } from '@arkham/engine';
import { CIRCLE_STORY } from '../the_circle_undone/story';
import {
  MEMENTOS,
  spellCast,
  upgradeDecks,
  victoryXp,
  witchingHourResolutions,
} from '../the_witching_hour/resolutions';
import { RETURN_TO_THE_WITCHING_HOUR_RESOLUTIONS } from './cards';

/** "Mementos Discovered": Mesmerizing Flute and Strange Incantation; each investigator earns 3 bonus experience. */
const fluteAndIncantation: readonly ResolutionStep[] = [
  {
    kind: 'addToList',
    key: CIRCLE_STORY.mementosDiscovered,
    names: [MEMENTOS.mesmerizingFlute, MEMENTOS.strangeIncantation],
  },
  { kind: 'awardXp', to: 'each', amount: 3 },
];

/**
 * Return to The Witching Hour's resolutions: The Witching Hour's, and R5, which the new act 4
 * advances to. The witches finish their spell, and Erynn asks to meet the investigators, which the
 * later Return to scenarios check.
 */
export const returnToTheWitchingHourResolutions: ScenarioResolutions = {
  ...witchingHourResolutions,
  byId: {
    ...witchingHourResolutions.byId,
    [RETURN_TO_THE_WITCHING_HOUR_RESOLUTIONS.erynnWantsToMeet]: [
      spellCast,
      {
        kind: 'record',
        key: CIRCLE_STORY.erynnWantsToMeet,
        value: { kind: 'flag', value: true },
      },
      ...fluteAndIncantation,
      victoryXp,
      upgradeDecks,
    ],
  },
};
